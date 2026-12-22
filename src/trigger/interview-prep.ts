import { task } from '@trigger.dev/sdk'
import { askAndSend, log } from '../live/approval'
import { check, database, must } from '../live/database'
import { emailText, writeGuide, type Quote } from '../live/prep'

interface Row {
  starts_at: string
  place: string
  person: { id: string; name: string }
  interviewer: { name: string }
  role: { title: string; company: { name: string } }
}

/** A booked interview becomes a guide, a draft, a question in Slack and, after a yes, one email. */
export const interviewPrep = task({
  id: 'interview-prep',
  // Each step below checks what is already saved, so a retry carries on and repeats nothing.
  retry: { maxAttempts: 3 },
  run: async ({ interviewId }: { interviewId: string }) => {
    const db = database()
    const key = `prep-${interviewId}`
    const saved = await db.from('messages').select('id').eq('dedupe_key', key).maybeSingle()
    check(saved)
    if (!saved.data) {
      const interview = must(await db.from('interviews')
        .select('starts_at, place, person:people!person_id(id, name), interviewer:people!interviewer_id(name), role:roles(title, company:companies(name))')
        .eq('id', interviewId).single()) as unknown as Row
      const when = new Date(interview.starts_at).toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short', timeZone: 'America/New_York' })
      const quotes: Quote[] = must(await db.from('quotes').select('id, at, who, body').eq('who', interview.interviewer.name).eq('source_id', 'intake').order('id'))
      const { guide, model } = await writeGuide({
        candidate: interview.person.name, interviewer: interview.interviewer.name,
        role: interview.role.title, company: interview.role.company.name, when, place: interview.place, quotes,
      })
      check(await db.from('guides').upsert({ interview_id: interviewId, content: guide, model }))
      check(await db.from('tasks').upsert(
        { dedupe_key: key, title: `Send ${interview.person.name} the prep guide`, owner: 'person', due: interview.starts_at.slice(0, 10) },
        { onConflict: 'dedupe_key', ignoreDuplicates: true }))
      check(await db.from('messages').insert({
        dedupe_key: key, batch: key, recipient_id: interview.person.id, channel: 'email', subject: guide.emailSubject, body: emailText(guide),
      }))
      await log('claude', `Wrote the prep guide for ${interview.person.name} from ${quotes.length} quotes`)
    }
    return askAndSend(key)
  },
})
