import { task } from '@trigger.dev/sdk'
import { askAndSend, log } from '../live/approval'
import { check, database, must } from '../live/database'
import type { Quote } from '../live/prep'
import { submissionText, writeSubmission } from '../live/submit'
import { loadWorld } from '../live/world'

/** Presents Maya to Tallowbrook. What she said in confidence never reaches Claude here. */
export const submitCandidate = task({
  id: 'submit-candidate',
  retry: { maxAttempts: 3 },
  run: async ({ runKey }: { runKey: string }) => {
    const db = database()
    const key = `submit-${runKey}`
    const saved = await db.from('searches').select('summary').eq('id', key).maybeSingle()
    check(saved)
    let summary = saved.data?.summary as string | undefined
    if (!summary) {
      await loadWorld()
      const opening = must(await db.from('openings').select('title, company, city, stage').eq('id', 'r-01').single())
      const asked = must(await db.from('quotes').select('id, body').eq('source_id', 'intake').order('id'))
      const all = must(await db.from('quotes').select('id, at, who, body, private').eq('source_id', 'first-call').order('id')) as (Quote & { private: boolean })[]
      const quotes = all.filter((q) => !q.private).map(({ private: _, ...q }) => q)
      const submission = await writeSubmission({ opening, asked, candidate: 'Maya Torres', hiringManager: 'Priya Raman', quotes })
      summary = [
        `Maya Torres for ${opening.title} at ${opening.company}`,
        `Every claim below was checked against her recorded call, figures included. ${all.length - quotes.length} things she said in confidence were held back.`,
        '',
        ...submission.claims.map((c) => {
          const quote = quotes.find((q) => q.id === c.quoteId)!
          return `${c.text}\n    ${quote.at}: "${quote.body}"`
        }),
      ].join('\n')
      check(await db.from('messages').upsert({
        dedupe_key: key, batch: key, recipient_id: 'priya', channel: 'email', subject: submission.subject, body: submissionText(submission, quotes),
      }, { onConflict: 'dedupe_key', ignoreDuplicates: true }))
      check(await db.from('tasks').upsert({ dedupe_key: key, title: `Present Maya Torres to ${opening.company}`, owner: 'person' }, { onConflict: 'dedupe_key', ignoreDuplicates: true }))
      check(await db.from('searches').insert({ id: key, summary }))
      await log('claude', `Wrote Maya Torres's submission to ${opening.company}`)
    }
    return askAndSend(key, summary)
  },
})
