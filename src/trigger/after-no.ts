import { task } from '@trigger.dev/sdk'
import { handleNo } from '../live/after-no'
import { askAndSend, log } from '../live/approval'
import { check, database, must } from '../live/database'
import { loadWorld } from '../live/world'

/** A client's no becomes two honest emails and, once they are approved, a lesson the next search reads. */
export const afterNo = task({
  id: 'after-no',
  retry: { maxAttempts: 3 },
  run: async ({ runKey }: { runKey: string }) => {
    const db = database()
    const key = `no-${runKey}`
    const saved = await db.from('searches').select('summary, lesson').eq('id', key).maybeSingle()
    check(saved)
    let work = saved.data as { summary: string; lesson: { text: string; quoteId: string } } | null
    if (!work) {
      await loadWorld()
      const opening = must(await db.from('openings').select('title, company, city, stage').eq('id', 'r-01').single())
      const asked = must(await db.from('quotes').select('id, body').eq('source_id', 'intake').order('id'))
      const reply = must(await db.from('quotes').select('id, body').eq('source_id', 'client-no').order('id')) as { id: string; body: string }[]
      const answer = await handleNo({ opening, asked, candidate: 'Maya Torres', client: 'Priya Raman', reply })
      work = {
        lesson: answer.lesson,
        summary: [
          `${opening.company} passed on Maya Torres`,
          `Priya wrote: "${reply.map((r) => r.body).join(' ')}"`,
          '',
          ...answer.held.map((h) => `Kept from Maya: "${h.phrase}". ${h.why}`),
          `If you approve, the next search will also use this: ${answer.lesson.text}`,
        ].join('\n'),
      }
      check(await db.from('messages').upsert([
        { dedupe_key: `${key}-maya`, batch: key, recipient_id: 'maya', channel: 'email', ...answer.toCandidate },
        { dedupe_key: `${key}-priya`, batch: key, recipient_id: 'priya', channel: 'email', ...answer.toClient },
      ], { onConflict: 'dedupe_key', ignoreDuplicates: true }))
      check(await db.from('tasks').upsert({ dedupe_key: key, title: `Answer the no from ${opening.company}`, owner: 'person' }, { onConflict: 'dedupe_key', ignoreDuplicates: true }))
      check(await db.from('searches').insert({ id: key, ...work }))
      await log('claude', `Drafted the replies to ${opening.company}'s no`)
    }
    const outcome = await askAndSend(key, work.summary)
    if (outcome.sent) {
      check(await db.from('lessons').upsert({ id: key, opening_id: 'r-01', body: work.lesson.text, quote_id: work.lesson.quoteId }, { onConflict: 'id', ignoreDuplicates: true }))
      await log('code', `The next search will use: ${work.lesson.text}`)
    }
    return outcome
  },
})
