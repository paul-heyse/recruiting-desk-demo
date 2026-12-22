import { wait } from '@trigger.dev/sdk'
import { check, database, must } from './database'
import { deliver } from './mail'
import { askInSlack, closeInSlack, type Draft } from './slack'

type Row = Omit<Draft, 'to'> & { status: string; dedupe_key: string; recipient: { name: string } }

export const log = async (actor: 'code' | 'claude' | 'person', what: string) =>
  check(await database().from('activity').insert({ actor, what }))

/**
 * Shows the drafts under one key in Slack, waits, and sends each approved one once.
 * Safe to run again: it reads what is already saved and repeats nothing that may have gone out.
 */
export async function askAndSend(key: string, intro?: string): Promise<{ result: string; sent: number }> {
  const db = database()
  const rows = must(await db.from('messages')
    .select('id, fingerprint, channel, subject, body, status, dedupe_key, recipient:people!recipient_id(name)')
    .eq('batch', key).order('created_at').order('id')) as unknown as Row[]
  for (const row of rows.filter((r) => r.status === 'sending')) {
    // An earlier attempt stopped between sending and hearing back, so nobody knows. A person checks.
    check(await db.from('messages').update({ status: 'unknown' }).eq('id', row.id))
    await log('code', `Could not confirm the message to ${row.recipient.name}`)
  }
  const drafts = rows.filter((r) => r.status === 'draft').map((r) => ({ ...r, to: r.recipient.name }))
  if (!drafts.length) return { result: 'already handled', sent: 0 }

  const token = await wait.createToken({ timeout: '3d', idempotencyKey: key })
  // The link that resumes this run stays in the database. Slack never sees it.
  check(await db.from('messages').update({ resume_url: token.url }).in('id', drafts.map((d) => d.id)))
  const asked = await askInSlack(drafts, intro)
  const answer = await wait.forToken<{ approved: boolean }>(token)
  if (!answer.ok || !answer.output.approved) {
    await closeInSlack(asked, answer.ok ? 'Not sent. The drafts are kept.' : 'Nobody answered in three days, so nothing was sent.')
    return { result: 'not sent', sent: 0 }
  }

  const lines: string[] = []
  let sent = 0
  for (const draft of drafts) {
    // The answer only wakes this run. The database decides whether there is a valid approval.
    const [claimed] = must(await db.rpc('claim_message', { p_message: draft.id })) as { subject: string; body: string }[]
    if (!claimed) continue
    let proof: string
    try {
      proof = await deliver({ key: draft.dedupe_key, channel: draft.channel, to: draft.to, subject: claimed.subject, body: claimed.body })
    } catch (error) {
      check(await db.from('messages').update({ status: 'unknown' }).eq('id', draft.id))
      await log('code', `Could not confirm the message to ${draft.to}: ${String(error)}`)
      lines.push(`${draft.to}: not confirmed. Check before anyone tries again.`)
      continue
    }
    check(await db.from('messages').update({ status: 'sent', proof }).eq('id', draft.id))
    await log('code', `Sent the message to ${draft.to}. ${proof}`)
    lines.push(`Sent to ${draft.to}. ${proof}`)
    sent++
  }
  if (sent === drafts.length) check(await db.from('tasks').update({ status: 'done', proof: lines.join('\n') }).eq('dedupe_key', key))
  await closeInSlack(asked, lines.join('\n') || 'These were already handled.')
  return { result: sent === drafts.length ? 'sent' : 'check', sent }
}
