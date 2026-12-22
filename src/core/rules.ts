/**
 * The rules nobody can talk their way past, Claude included.
 * In the live system the database enforces these. Here they are plain functions
 * so the walkthrough obeys the same rules and the tests can pin them down.
 */
export interface Message {
  id: string
  to: string
  channel: 'recruiter site' | 'email' | 'marketplace'
  subject: string
  body: string
  status: 'draft' | 'sent'
}

export interface Approval {
  messageId: string
  /** Fingerprint of the exact text that was approved. */
  fingerprint: string
  by: string
}

export interface Task {
  id: string
  title: string
  owner: 'Claude' | 'You'
  due: string
  status: 'open' | 'done'
  proof?: string
}

export interface Outbox {
  messages: Message[]
  approvals: Approval[]
}

export type Outcome<T> = { ok: true; value: T } | { ok: false; value: T; reason: string }

/** A short, stable fingerprint (FNV-1a) of everything the recipient would see. */
export function fingerprint(m: Pick<Message, 'to' | 'channel' | 'subject' | 'body'>): string {
  let h = 0x811c9dc5
  for (const ch of JSON.stringify([m.to, m.channel, m.subject, m.body])) {
    h ^= ch.codePointAt(0)!
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

const find = (box: Outbox, id: string) => box.messages.find((m) => m.id === id)

export function isApproved(box: Outbox, id: string): boolean {
  const m = find(box, id)
  return !!m && box.approvals.some((a) => a.messageId === id && a.fingerprint === fingerprint(m))
}

export function approve(box: Outbox, id: string, by: string): Outcome<Outbox> {
  const m = find(box, id)
  if (!m) return { ok: false, value: box, reason: 'There is no such message.' }
  if (m.status === 'sent') return { ok: false, value: box, reason: 'This message has already gone out.' }
  const approvals = box.approvals.filter((a) => a.messageId !== id)
  return { ok: true, value: { ...box, approvals: [...approvals, { messageId: id, fingerprint: fingerprint(m), by }] } }
}

export function edit(box: Outbox, id: string, body: string): Outcome<Outbox> {
  const m = find(box, id)
  if (!m) return { ok: false, value: box, reason: 'There is no such message.' }
  if (m.status === 'sent') return { ok: false, value: box, reason: 'A sent message cannot be edited.' }
  return { ok: true, value: { ...box, messages: box.messages.map((x) => (x.id === id ? { ...x, body } : x)) } }
}

export function send(box: Outbox, id: string): Outcome<Outbox> {
  const m = find(box, id)
  if (!m) return { ok: false, value: box, reason: 'There is no such message.' }
  if (m.status === 'sent') return { ok: false, value: box, reason: 'Already sent once. It will not go out again.' }
  if (!box.approvals.some((a) => a.messageId === id)) {
    return { ok: false, value: box, reason: 'Nobody has approved this message.' }
  }
  if (!isApproved(box, id)) {
    return { ok: false, value: box, reason: 'The text changed after it was approved, so that approval no longer counts.' }
  }
  return { ok: true, value: { ...box, messages: box.messages.map((x) => (x.id === id ? { ...x, status: 'sent' } : x)) } }
}

export function closeTask(task: Task, proof: string): Outcome<Task> {
  if (!proof.trim()) return { ok: false, value: task, reason: 'A task cannot close without proof.' }
  return { ok: true, value: { ...task, status: 'done', proof } }
}
