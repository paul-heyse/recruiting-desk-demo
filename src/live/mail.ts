import { Resend } from 'resend'

/**
 * Candidates are invented, so no mail ever goes to one. Everything is redirected
 * to the one inbox in DEMO_INBOX, and the subject says who it was meant for.
 * Without a mail key nothing leaves at all and the proof says so.
 */
export async function deliver(mail: { key: string; channel: string; to: string; subject: string; body: string }): Promise<string> {
  if (mail.channel === 'recruiter site') return `Simulated on the pretend recruiter site, ${mail.key}`
  const { RESEND_API_KEY, DEMO_INBOX } = process.env
  if (!RESEND_API_KEY || !DEMO_INBOX) return `Simulated delivery ${mail.key}`
  const { data, error } = await new Resend(RESEND_API_KEY).emails.send(
    { from: 'Recruiting desk demo <onboarding@resend.dev>', to: DEMO_INBOX, subject: `[Demo, for ${mail.to}] ${mail.subject}`, text: mail.body },
    { idempotencyKey: mail.key },
  )
  if (error) throw new Error(`${error.name}: ${error.message}`)
  return `Email ${data.id}`
}
