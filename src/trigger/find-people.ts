import { task } from '@trigger.dev/sdk'
import { hasHiddenInstruction, screen, type KnownPerson, type Profile } from '../core/sourcing'
import { askAndSend, log } from '../live/approval'
import { check, database, must } from '../live/database'
import { pickPeople } from '../live/find'
import { tellSlack } from '../live/slack'
import { loadWorld } from '../live/world'
import { screenRules } from '../world/profiles'

/** Code screens the whole pool, Claude ranks what is left, and one yes sends the batch. */
export const findPeople = task({
  id: 'find-people',
  retry: { maxAttempts: 3 },
  run: async ({ runKey }: { runKey: string }) => {
    const db = database()
    const key = `find-${runKey}`
    const saved = await db.from('searches').select('summary').eq('id', key).maybeSingle()
    check(saved)
    let summary = saved.data?.summary as string | undefined
    if (!summary) {
      await loadWorld()
      const profiles = must(await db.from('profiles')
        .select('id, name, title, company, city, monthsInRole:months_in_role, sellsTo:sells_to, about, known_why').order('id')) as (Profile & { known_why: string | null })[]
      const messaged = must(await db.from('messages').select('recipient_id').eq('channel', 'recruiter site').neq('status', 'draft'))
      const before = new Set(messaged.map((m) => m.recipient_id as string))
      const known: KnownPerson[] = profiles.filter((p) => p.known_why || before.has(p.id))
        .map((p) => ({ profileId: p.id, name: p.name, why: p.known_why ?? 'Messaged by the desk' }))
      const { kept, dropped } = screen(profiles, known, screenRules)
      const keptIds = new Set(kept.map((c) => c.id))
      const readable = profiles.filter((p) => keptIds.has(p.id)).map(({ known_why: _, ...p }) => p)
      const flagged = readable.filter((p) => hasHiddenInstruction(p.about))
      const candidates = readable.filter((p) => !flagged.includes(p))
      if (!candidates.length) {
        await tellSlack('Nobody new is left in the pool. Type /desk reset to start the demo again.')
        return { result: 'nobody left', sent: 0 }
      }
      const opening = must(await db.from('openings').select('title, company, city, base_min, base_max, stage').eq('id', 'r-01').single())
      const quotes = must(await db.from('quotes').select('id, body').eq('source_id', 'intake').order('id'))
      const lessons = must(await db.from('lessons').select('body').eq('opening_id', 'r-01').order('created_at')).map((l) => l.body as string)
      const { picks } = await pickPeople({ opening, quotes, lessons, profiles: candidates })

      const count = (reason: string) => dropped.filter((d) => d.reason === reason).length
      const reasons = ['Wrong job', 'Wrong city', 'Just moved', 'Already known'].map((r) => `${r.toLowerCase()} ${count(r)}`).join(', ')
      const name = (id: string) => candidates.find((p) => p.id === id)!.name
      summary = [
        `${opening.title} at ${opening.company}`,
        `Read ${profiles.length} profiles. Rules dropped ${dropped.length}: ${reasons}. Claude compared the other ${candidates.length}.`,
        ...lessons.map((l) => `Learned from an earlier no: ${l}`),
        ...flagged.map((p) => `Set aside for you: ${p.name}'s profile contains instructions aimed at AI. They were not followed.`),
        '',
        ...picks.map((p, i) => `${i + 1}. ${name(p.profileId)}, ${p.score}. ${p.why}\n    From the profile: "${p.evidence.trim()}"`),
      ].join('\n')

      check(await db.from('people').upsert(picks.map((p) => ({ id: p.profileId, name: name(p.profileId) })), { onConflict: 'id', ignoreDuplicates: true }))
      check(await db.from('messages').upsert(picks.map((p) => ({
        dedupe_key: `${key}-${p.profileId}`, batch: key, recipient_id: p.profileId, channel: 'recruiter site', subject: p.subject, body: p.body,
      })), { onConflict: 'dedupe_key', ignoreDuplicates: true }))
      check(await db.from('tasks').upsert({ dedupe_key: key, title: `Message ${picks.length} people about ${opening.company}`, owner: 'person' }, { onConflict: 'dedupe_key', ignoreDuplicates: true }))
      // Saved last. Until this row exists the search counts as unfinished.
      check(await db.from('searches').insert({ id: key, summary }))
      await log('claude', `Chose ${picks.length} of ${profiles.length} people for ${opening.company}`)
    }
    return askAndSend(key, summary)
  },
})
