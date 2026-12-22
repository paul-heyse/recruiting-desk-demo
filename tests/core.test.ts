import { expect, test } from 'vitest'
import { feeCents, matchDeposit, schedule, type Deposit } from '../src/core/money'
import { approve, closeTask, edit, isApproved, send, type Message, type Outbox } from '../src/core/rules'

const draft: Message = { id: 'm', to: 'Maya', channel: 'email', subject: 'Hi', body: 'Hello', status: 'draft' }
const box: Outbox = { messages: [draft], approvals: [] }

test('an unapproved message cannot be sent', () => {
  expect(send(box, 'm')).toMatchObject({ ok: false, reason: 'Nobody has approved this message.' })
})

test('editing an approved message cancels the approval, and approving again restores it', () => {
  const edited = edit(approve(box, 'm', 'You').value, 'm', 'Hello!').value
  expect(isApproved(edited, 'm')).toBe(false)
  expect(send(edited, 'm').ok).toBe(false)
  expect(send(approve(edited, 'm', 'You').value, 'm').ok).toBe(true)
})

test('changing the recipient also cancels the approval', () => {
  const ok = approve(box, 'm', 'You').value
  expect(isApproved({ ...ok, messages: [{ ...draft, to: 'Someone else' }] }, 'm')).toBe(false)
})

test('a message goes out once', () => {
  const sent = send(approve(box, 'm', 'You').value, 'm').value
  expect(send(sent, 'm')).toMatchObject({ ok: false, reason: 'Already sent once. It will not go out again.' })
  expect(edit(sent, 'm', 'x').ok).toBe(false)
  expect(approve(sent, 'm', 'You').ok).toBe(false)
})

test('a task needs proof to close', () => {
  const task = { id: 't', title: 'Send prep', owner: 'Claude', due: 'Jan 12', status: 'open' } as const
  expect(closeTask(task, ' ').ok).toBe(false)
  expect(closeTask(task, 'Email m-201').value.status).toBe('done')
})

const plan = schedule(feeCents(130000, 18), '2027-03-01', [30, 60, 90])
const deposit: Deposit = { id: 'd1', amountCents: 780000, date: '2027-03-31', from: 'Quillmark', status: 'cleared' }

test('installments add up and fall on the right days', () => {
  expect(plan.map((i) => i.due)).toEqual(['2027-03-31', '2027-04-30', '2027-05-30'])
  expect(schedule(100001, '2027-03-01', [1, 2, 3]).reduce((s, i) => s + i.amountCents, 0)).toBe(100001)
})

test('only a cleared, exact deposit from the right payer lands an installment', () => {
  expect(matchDeposit(plan, deposit, 'Quillmark')).toEqual({ kind: 'landed', installment: 1 })
  expect(matchDeposit(plan, { ...deposit, status: 'pending' }, 'Quillmark').kind).toBe('waiting')
  expect(matchDeposit(plan, { ...deposit, amountCents: 708000 }, 'Quillmark')).toMatchObject({ kind: 'question', reason: 'Expected $7,800, received $7,080.' })
  expect(matchDeposit(plan, { ...deposit, from: 'Pinecourt' }, 'Quillmark').kind).toBe('question')
  const landed = plan.map((i) => (i.number === 1 ? { ...i, depositId: 'd1' } : i))
  expect(matchDeposit(landed, deposit, 'Quillmark').kind).toBe('question')
})
