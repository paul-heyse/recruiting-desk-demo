import { task, wait } from '@trigger.dev/sdk'
import { check, database, must } from '../live/database'
import { deliver } from '../live/mail'
import { emailText, writeGuide, type Quote } from '../live/prep'
import { askInSlack, closeInSlack } from '../live/slack'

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
    const log = async (actor: 'code' | 'claude' | 'person', what: string) => check(await db.from('activity').insert({ actor, what }))
    const key = `prep-${interviewId}`

    const interview = must(await db.from('interviews')
      .select('starts_at, place, person:people!person_id(id, name), interviewer:people!interviewer_id(name), role:roles(title, company:companies(name))')
      .eq('id', interviewId).single()) as unknown as Row
    const when = new Date(interview.starts_at).toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short', timeZone: 'America/New_York' })

    const saved = await db.from('messages').select().eq('dedupe_key', key).maybeSingle()
    check(saved)
    let message = saved.data
    if (!message) {
      const quotes: Quote[] = must(await db.from('quotes').select('id, at, who, body').eq('who', interview.interviewer.name).order('id'))
      const { guide, model } = await writeGuide({
        candidate: interview.person.name, interviewer: interview.interviewer.name,
        role: interview.role.title, company: interview.role.company.name, when, place: interview.place, quotes,
      })
      check(await db.from('guides').upsert({ interview_id: interviewId, content: guide, model }))
      message = must(await db.from('messages').insert({
        dedupe_key: key, recipient_id: interview.person.id, channel: 'email', subject: guide.emailSubject, body: emailText(guide),
      }).select().single())
      check(await db.from('tasks').upsert(
        { dedupe_key: key, title: `Send ${interview.person.name} the prep guide`, owner: 'person', due: interview.starts_at.slice(0, 10) },
        { onConflict: 'dedupe_key', ignoreDuplicates: true }))
      await log('claude', `Wrote the prep guide for ${interview.person.name} from ${quotes.length} quotes`)
    }
    if (message.status === 'sending') {
      // An earlier attempt stopped between sending and hearing back, so nobody knows. A person checks.
      check(await db.from('messages').update({ status: 'unknown' }).eq('id', message.id))
      await log('code', `Could not confirm the email to ${interview.person.name}`)
      return { result: 'unknown' }
    }
    if (message.status !== 'draft') return { result: message.status }

    const token = await wait.createToken({ timeout: '3d', idempotencyKey: key })
    // The link that resumes this run stays in the database. Slack never sees it.
    check(await db.from('messages').update({ resume_url: token.url }).eq('id', message.id))
    const asked = await askInSlack({ id: message.id, fingerprint: message.fingerprint, to: interview.person.name, subject: message.subject, body: message.body })
    const answer = await wait.forToken<{ approved: boolean }>(token)
    if (!answer.ok || !answer.output.approved) {
      await closeInSlack(asked, answer.ok ? 'Not sent. The draft is kept.' : 'Nobody answered in three days, so nothing was sent.')
      return { result: 'not sent' }
    }

    // The answer only wakes this run. The database decides whether there is a valid approval.
    const [claimed] = must(await db.rpc('claim_message', { p_message: message.id })) as { id: string; subject: string; body: string }[]
    if (!claimed) return { result: 'already handled' }
    let proof: string
    try {
      proof = await deliver({ key, to: interview.person.name, subject: claimed.subject, body: claimed.body })
    } catch (error) {
      check(await db.from('messages').update({ status: 'unknown' }).eq('id', claimed.id))
      await closeInSlack(asked, 'The mail service did not confirm the email. Check the inbox before anyone tries again.')
      await log('code', `Could not confirm the email to ${interview.person.name}: ${String(error)}`)
      return { result: 'unknown' }
    }
    check(await db.from('messages').update({ status: 'sent', proof }).eq('id', claimed.id))
    check(await db.from('tasks').update({ status: 'done', proof }).eq('dedupe_key', key))
    await log('code', `Sent the prep guide to ${interview.person.name}. ${proof}`)
    await closeInSlack(asked, `Sent to ${interview.person.name}. ${proof}`)
    return { result: 'sent', proof }
  },
})
