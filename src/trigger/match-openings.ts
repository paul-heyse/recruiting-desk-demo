import { task } from '@trigger.dev/sdk'
import { checkRole, type Role, type Wants } from '../core/matching'
import { askAndSend, log } from '../live/approval'
import { check, database, must } from '../live/database'
import { matchOpenings } from '../live/match'
import { list, type Quote } from '../live/prep'
import { loadWorld } from '../live/world'

/** Code checks every opening against what the candidate said. Claude explains the ones that pass. */
export const matchCandidate = task({
  id: 'match-openings',
  retry: { maxAttempts: 3 },
  run: async ({ runKey, personId }: { runKey: string; personId: string }) => {
    const db = database()
    const key = `match-${runKey}`
    const saved = await db.from('searches').select('summary').eq('id', key).maybeSingle()
    check(saved)
    let summary = saved.data?.summary as string | undefined
    if (!summary) {
      await loadWorld()
      const person = must(await db.from('people').select('name').eq('id', personId).single())
      const wants = must(await db.from('wants')
        .select('city, family, minBase:min_base, stages, maxTravelPercent:max_travel_percent').eq('person_id', personId).single()) as Wants
      const openings = must(await db.from('openings')
        .select('id, title, company, city, remote, baseMin:base_min, baseMax:base_max, stage, family, travelPercent:travel_percent, source').order('id')) as Role[]
      const checked = openings.map((opening) => ({ opening, check: checkRole(wants, opening) }))
      const passed = checked.filter((c) => c.check.result !== 'no').map((c) => c.opening)
      if (!passed.length) return { result: 'no openings fit', sent: 0 }
      const questions = [...new Set(checked.flatMap((c) => (c.check.result === 'ask' ? c.check.questions.map((q) => `${c.opening.company}: ${q}`) : [])))]
      const quotes: Quote[] = must(await db.from('quotes').select('id, at, who, body').eq('who', person.name).order('id'))
      const { notes, subject, body } = await matchOpenings({ candidate: person.name, quotes, openings: passed })

      const opening = (id: string) => passed.find((o) => o.id === id)!
      const quote = (id: string) => quotes.find((q) => q.id === id)!
      summary = [
        `Openings for ${person.name}`,
        `Checked ${openings.length} openings. ${passed.length} fit what ${person.name.split(' ')[0]} said on the call.`,
        '',
        ...notes.map((n, i) => `${i + 1}. ${opening(n.openingId).company}, ${opening(n.openingId).title}, ${n.fit}. ${n.why}\n    ${person.name.split(' ')[0]} at ${quote(n.quoteId).at}: "${quote(n.quoteId).body}"\n    Likely objection: ${n.objection}`),
      ].join('\n')
      check(await db.from('messages').upsert({
        dedupe_key: key, batch: key, recipient_id: personId, channel: 'email', subject,
        body: questions.length ? `${body.trim()}\n\n${list('Before we go further', questions)}` : body.trim(),
      }, { onConflict: 'dedupe_key', ignoreDuplicates: true }))
      check(await db.from('tasks').upsert({ dedupe_key: key, title: `Send ${person.name} ${passed.length} openings`, owner: 'person' }, { onConflict: 'dedupe_key', ignoreDuplicates: true }))
      check(await db.from('searches').insert({ id: key, summary }))
      await log('claude', `Matched ${person.name} to ${passed.length} of ${openings.length} openings`)
    }
    return askAndSend(key, summary)
  },
})
