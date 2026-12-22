import { createContext, useContext, useState, type ReactNode } from 'react'
import type { Message } from '../core/rules'
import { isApproved } from '../core/rules'
import { firstCall, intakeCall } from '../world/story'
import type { Action, State } from './engine'

export const Desk = createContext<{ state: State; act: (a: Action) => void }>(null!)

const quotes = new Map(
  [...intakeCall.map((q) => ({ ...q, call: 'Call on Jan 4' })), ...firstCall.map((q) => ({ ...q, call: 'Call on Jan 7' }))]
    .map((q) => [q.id, q]),
)

/** A statement that opens the exact words it came from. */
export function Sourced({ children, source }: { children: ReactNode; source: string }) {
  const [open, setOpen] = useState(false)
  const q = quotes.get(source)!
  return (
    <>
      {children}{' '}
      <button className="source" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide' : q.at}</button>
      {open && <blockquote>“{q.text}”<cite>{q.who}. {q.call}, {q.at}</cite></blockquote>}
    </>
  )
}

export function Panel({ title, by, children }: { title: string; by?: 'claude' | 'code' | 'stand-in'; children: ReactNode }) {
  const label = { claude: 'Claude, prepared in advance', code: 'Plain code, running now', 'stand-in': 'Simulated' }
  return (
    <section className="panel">
      <header><h2>{title}</h2>{by && <span className="by">{label[by]}</span>}</header>
      {children}
    </section>
  )
}

export function MessageEditor({ id }: { id: string }) {
  const { state, act } = useContext(Desk)
  const [touched, setTouched] = useState(false)
  const m = state.box.messages.find((x) => x.id === id)
  if (!m) return null
  const approved = isApproved(state.box, id)
  const stale = !approved && state.box.approvals.some((a) => a.messageId === id)
  return (
    <div className="message">
      <p className="to">To {m.to}, by {m.channel}. <b>{m.subject}</b></p>
      {m.status === 'sent' ? <p className="body">{m.body}</p> : (
        <textarea aria-label={`Message to ${m.to}`} value={m.body} rows={8}
          onChange={(e) => { setTouched(true); act({ type: 'edit', id, body: e.target.value }) }} />
      )}
      <p className={stale ? 'state trouble' : 'state'} role="status">{statusText(m, approved, stale, touched)}</p>
    </div>
  )
}

const statusText = (m: Message, approved: boolean, stale: boolean, touched: boolean) =>
  m.status === 'sent' ? 'Sent once. It cannot go out again.'
    : stale ? 'You changed the text, so the approval no longer counts. Approve it again to send.'
      : approved ? 'Approved. Try changing a word and see what happens.'
        : touched ? 'Edited. Waiting for your approval.' : 'Waiting for your approval. You can edit it.'
