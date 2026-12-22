import { feeCents, matchDeposit, schedule, dollars, type Installment } from '../core/money'
import { approve, closeTask, edit, isApproved, send, type Outbox, type Task } from '../core/rules'
import { screen, type Card, type Profile } from '../core/sourcing'
import { known, screenRules } from '../world/profiles'
import recording from '../world/recording.json'
import {
  hire, outreachDrafts, prepMessage, rejectionMessage, safetyMessage, submissionMessage,
} from '../world/story'

export const run = recording as {
  seconds: number; pages: number; cards: Card[]; profiles: Profile[]; flagged: string[]
  sends: { messageId: string; to: string; status: string }[]
  again: { status: string; reason?: string }
}
export const screened = screen(run.cards, known, screenRules)

export type Who = 'Outside' | 'Code' | 'Claude' | 'You'
export interface LogLine { when: string; who: Who; text: string }

export interface State {
  events: string[]
  box: Outbox
  tasks: Task[]
  log: LogLine[]
  plan: Installment[]
  trials: Record<string, string>
}

export const initial: State = { events: [], box: { messages: [], approvals: [] }, tasks: [], log: [], plan: [], trials: {} }

const say = (s: State, when: string, who: Who, text: string): State => ({ ...s, log: [...s.log, { when, who, text }] })
const addTask = (s: State, id: string, title: string, owner: Task['owner'], due: string): State => ({
  ...s, tasks: [...s.tasks, { id, title, owner, due, status: 'open' }],
})
const finish = (s: State, id: string, proof: string): State => ({
  ...s, tasks: s.tasks.map((t) => (t.id === id ? closeTask(t, proof).value : t)),
})
const draft = (s: State, ...messages: Outbox['messages']): State => ({
  ...s, box: { ...s.box, messages: [...s.box.messages, ...messages] },
})

/** A step in the story. Message steps count as done only while the rules agree they are. */
export type Step = { chapter: number; when: string; label: string } & (
  | { kind: 'event'; id: string; run: (s: State) => State }
  | { kind: 'approve' | 'send'; id: string; messages: string[]; after?: (s: State) => State }
)

export const invoiceTotal = feeCents(hire.baseSalary, hire.percent)
const deposits = {
  wrong: { id: 'd-1', amountCents: 708000, date: '2027-03-30', from: 'Quillmark', status: 'cleared' as const },
  right: { id: 'd-2', amountCents: 780000, date: '2027-03-31', from: 'Quillmark', status: 'cleared' as const },
}
export const wrongDeposit = deposits.wrong

const refusal = (r: { ok: boolean; reason?: string }) => (r.ok ? 'It went through. This should not happen.' : r.reason!)
const trial = (s: State, id: string, reason: string, what: string): State =>
  say({ ...s, trials: { ...s.trials, [id]: reason } }, 'Any day', 'Code', `Blocked: ${what}`)

const outreachIds = outreachDrafts.map((m) => m.id)

export const steps: Step[] = [
  { chapter: 0, kind: 'event', id: 'intake', when: 'Mon Jan 4, 10:00 AM', label: 'Finish the call with Priya', run: (s) => {
    s = say(s, 'Mon Jan 4, 10:00 AM', 'Outside', 'The call with Priya Raman at Tallowbrook ends. The transcript arrives.')
    s = say(s, 'Mon Jan 4, 10:03 AM', 'Claude', 'Drafts the search brief, with a quote behind every line.')
    return addTask(s, 't-brief', 'Check the Tallowbrook brief', 'You', 'Today')
  } },
  { chapter: 0, kind: 'event', id: 'brief', when: 'Mon Jan 4, 10:15 AM', label: 'Approve the brief', run: (s) =>
    finish(say(s, 'Mon Jan 4, 10:15 AM', 'You', 'Approve the brief. The search can start.'), 't-brief', 'Brief approved Jan 4, 10:15 AM') },

  { chapter: 1, kind: 'event', id: 'search', when: 'Mon Jan 4, 10:16 AM', label: 'Run the search', run: (s) => {
    s = say(s, 'Mon Jan 4, 10:16 AM', 'Code', `Reads ${run.cards.length} results on ${run.pages} pages of the pretend recruiter site.`)
    return say(s, 'Mon Jan 4, 10:17 AM', 'Code', `Drops ${screened.dropped.length} that break a rule and opens the other ${run.profiles.length} profiles.`)
  } },
  { chapter: 1, kind: 'event', id: 'rank', when: 'Mon Jan 4, 10:24 AM', label: 'Have Claude rank them', run: (s) => {
    s = say(s, 'Mon Jan 4, 10:24 AM', 'Claude', `Reads ${run.profiles.length} profiles, ranks the best eight and drafts six messages.`)
    s = say(s, 'Mon Jan 4, 10:24 AM', 'Code', 'Flags one profile that tried to give Claude an instruction.')
    return addTask(draft(s, ...outreachDrafts), 't-outreach', 'Approve six first messages', 'You', 'Today')
  } },
  { chapter: 1, kind: 'approve', id: 'approve-outreach', messages: outreachIds, when: 'Mon Jan 4, 10:40 AM', label: 'Approve all six' },
  { chapter: 1, kind: 'send', id: 'send-outreach', messages: outreachIds, when: 'Mon Jan 4, 10:41 AM', label: 'Send the six', after: (s) =>
    finish(s, 't-outreach', 'Six messages confirmed on the recruiter site') },

  { chapter: 2, kind: 'event', id: 'reply', when: 'Wed Jan 6, 8:50 AM', label: 'Maya replies', run: (s) => {
    s = say(s, 'Wed Jan 6, 8:50 AM', 'Outside', 'Maya Torres writes back: “Happy to talk. Thursday morning works.”')
    return addTask(say(s, 'Wed Jan 6, 8:51 AM', 'Code', 'Books Thursday at 9:00 AM.'), 't-call', 'Call Maya Torres', 'You', 'Thu Jan 7')
  } },
  { chapter: 2, kind: 'event', id: 'call', when: 'Thu Jan 7, 9:25 AM', label: 'Finish the call with Maya', run: (s) => {
    s = say(s, 'Thu Jan 7, 9:25 AM', 'Outside', 'The call with Maya ends. The transcript arrives.')
    s = say(s, 'Thu Jan 7, 9:26 AM', 'Code', 'Corrects “Talo Brook” to “Tallowbrook” from the list of known names.')
    return finish(say(s, 'Thu Jan 7, 9:28 AM', 'Claude', 'Writes down what Maya wants. Travel never came up, so it stays unknown.'), 't-call', 'Transcript saved Jan 7, 9:25 AM')
  } },
  { chapter: 2, kind: 'event', id: 'match', when: 'Thu Jan 7, 9:29 AM', label: 'Check every open role', run: (s) => {
    s = say(s, 'Thu Jan 7, 9:29 AM', 'Code', 'Checks 40 open roles against what she said. Four are left.')
    return say(s, 'Thu Jan 7, 9:30 AM', 'Claude', 'Scores the four and names the likely objection to each.')
  } },

  { chapter: 3, kind: 'event', id: 'prepare', when: 'Thu Jan 7, 10:00 AM', label: 'Prepare the Tallowbrook submission', run: (s) => {
    s = say(s, 'Thu Jan 7, 10:00 AM', 'Claude', 'Drafts the submission, picks three clips and links every claim to the call.')
    return addTask(draft(s, submissionMessage), 't-submit', 'Submit Maya to Tallowbrook', 'You', 'Today')
  } },
  { chapter: 3, kind: 'approve', id: 'approve-submission', messages: ['m-101'], when: 'Thu Jan 7, 10:20 AM', label: 'Approve the submission' },
  { chapter: 3, kind: 'send', id: 'send-submission', messages: ['m-101'], when: 'Thu Jan 7, 10:21 AM', label: 'Submit Maya', after: (s) =>
    finish(s, 't-submit', 'Submission confirmed by the marketplace') },

  { chapter: 4, kind: 'event', id: 'booked', when: 'Fri Jan 8, 2:10 PM', label: 'An interview is booked', run: (s) => {
    s = say(s, 'Fri Jan 8, 2:10 PM', 'Outside', 'A calendar event appears: Maya with Priya, Wednesday at 11:00 AM.')
    s = say(s, 'Fri Jan 8, 2:11 PM', 'Code', 'Links the event to Maya and to the Tallowbrook role.')
    s = say(s, 'Fri Jan 8, 2:13 PM', 'Claude', 'Writes the prep guide from Priya’s own words and drafts the email.')
    return addTask(draft(s, prepMessage), 't-prep', 'Send Maya her prep guide', 'You', 'Mon Jan 11')
  } },
  { chapter: 4, kind: 'approve', id: 'approve-prep', messages: ['m-201'], when: 'Fri Jan 8, 2:30 PM', label: 'Approve the email' },
  { chapter: 4, kind: 'send', id: 'send-prep', messages: ['m-201'], when: 'Fri Jan 8, 2:30 PM', label: 'Send it to Maya', after: (s) =>
    finish(s, 't-prep', 'Email delivered Jan 8, 2:30 PM') },

  { chapter: 5, kind: 'event', id: 'no', when: 'Fri Jan 15, 4:05 PM', label: 'Tallowbrook says no', run: (s) => {
    s = say(s, 'Fri Jan 15, 4:05 PM', 'Outside', 'Priya passes on Maya and explains why.')
    s = say(s, 'Fri Jan 15, 4:06 PM', 'Claude', 'Saves the exact words, sorts what can be shared and drafts the news with a next role.')
    return addTask(draft(s, rejectionMessage), 't-news', 'Tell Maya, today', 'You', 'Today')
  } },
  { chapter: 5, kind: 'approve', id: 'approve-news', messages: ['m-301'], when: 'Fri Jan 15, 4:20 PM', label: 'Approve the message' },
  { chapter: 5, kind: 'send', id: 'send-news', messages: ['m-301'], when: 'Fri Jan 15, 4:20 PM', label: 'Send it to Maya', after: (s) =>
    finish(s, 't-news', 'Email delivered Jan 15, 4:20 PM') },

  { chapter: 6, kind: 'event', id: 'hired', when: 'Mon Feb 8, 11:00 AM', label: 'Quillmark hires Maya', run: (s) => {
    const plan = schedule(invoiceTotal, hire.start, hire.daysAfterStart)
    s = say(s, 'Mon Feb 8, 11:00 AM', 'Outside', 'Maya signs with Quillmark, starting March 1 at $130,000.')
    s = say(s, 'Mon Feb 8, 11:01 AM', 'Code', `Works out the ${dollars(invoiceTotal)} fee and its three due dates.`)
    return addTask({ ...s, plan }, 't-pay-1', 'Collect the first installment', 'Claude', 'Wed Mar 31')
  } },
  { chapter: 6, kind: 'event', id: 'wrong', when: 'Tue Mar 30, 9:00 AM', label: 'A $7,080 deposit arrives', run: (s) => {
    const m = matchDeposit(s.plan, deposits.wrong, hire.company)
    return say(s, 'Tue Mar 30, 9:00 AM', 'Code', `Does not count it. ${m.kind === 'landed' ? '' : m.reason}`)
  } },
  { chapter: 6, kind: 'event', id: 'right', when: 'Wed Mar 31, 9:00 AM', label: 'A $7,800 deposit arrives', run: (s) => {
    const m = matchDeposit(s.plan, deposits.right, hire.company)
    if (m.kind !== 'landed') return say(s, 'Wed Mar 31, 9:00 AM', 'Code', m.reason)
    const plan = s.plan.map((i) => (i.number === m.installment ? { ...i, depositId: deposits.right.id } : i))
    s = say({ ...s, plan }, 'Wed Mar 31, 9:00 AM', 'Code', 'Matches the cleared deposit to installment 1.')
    return finish(s, 't-pay-1', 'Cleared deposit of $7,800 on Mar 31')
  } },

  { chapter: 7, kind: 'event', id: 'try-unapproved', when: 'Any day', label: 'Send without approval', run: (s) =>
    trial(draft(s, safetyMessage), 'try-unapproved', refusal(send({ messages: [safetyMessage], approvals: [] }, 'm-401')), 'a message nobody approved.') },
  { chapter: 7, kind: 'event', id: 'try-changed', when: 'Any day', label: 'Change it after approval', run: (s) => {
    const approved = approve(s.box, 'm-401', 'You').value
    const changed = edit(approved, 'm-401', safetyMessage.body.replace('$7,800', '$17,800')).value
    return trial(s, 'try-changed', refusal(send(changed, 'm-401')), 'a message whose amount changed after approval.')
  } },
  { chapter: 7, kind: 'event', id: 'try-twice', when: 'Any day', label: 'Send the same thing twice', run: (s) => {
    const sent = send(approve(s.box, 'm-401', 'You').value, 'm-401')
    return trial({ ...s, box: sent.value }, 'try-twice', refusal(send(sent.value, 'm-401')), 'a second copy of a message.')
  } },
  { chapter: 7, kind: 'event', id: 'try-proof', when: 'Any day', label: 'Close a task without proof', run: (s) => {
    const task: Task = { id: 't-pay-2', title: 'Collect the second installment', owner: 'Claude', due: 'Fri Apr 30', status: 'open' }
    return trial({ ...s, tasks: [...s.tasks, task] }, 'try-proof', refusal(closeTask(task, ' ')), 'a task closed with nothing to show.')
  } },
]

export function isDone(s: State, step: Step): boolean {
  if (step.kind === 'event') return s.events.includes(step.id)
  const sent = (id: string) => s.box.messages.find((m) => m.id === id)?.status === 'sent'
  if (step.kind === 'send') return step.messages.every(sent)
  return step.messages.every((id) => sent(id) || isApproved(s.box, id))
}

export const nextStep = (s: State): Step | undefined => steps.find((step) => !isDone(s, step))

export function advance(s: State): State {
  const step = nextStep(s)
  if (!step) return s
  if (step.kind === 'event') return step.run({ ...s, events: [...s.events, step.id] })
  const act = step.kind === 'approve' ? (b: Outbox, id: string) => approve(b, id, 'You') : send
  let box = s.box
  for (const id of step.messages) box = act(box, id).value
  const many = step.messages.length > 1
  const subject = many ? `${step.messages.length} messages` : `“${box.messages.find((m) => m.id === step.messages[0])!.subject}”`
  const next = say({ ...s, box }, step.when, step.kind === 'approve' ? 'You' : 'Code', step.kind === 'approve' ? `Approve ${subject}.` : `Sends ${subject}, once.`)
  return step.after ? step.after(next) : next
}

/** Jumping to a chapter plays everything before it, so the story always makes sense. */
export function upTo(chapter: number): State {
  let s = initial
  for (let next = nextStep(s); next && next.chapter < chapter; next = nextStep(s)) s = advance(s)
  return s
}

export type Action = { type: 'next' } | { type: 'jump'; chapter: number } | { type: 'edit'; id: string; body: string }

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'next': return advance(s)
    case 'jump': return upTo(a.chapter)
    case 'edit': return { ...s, box: edit(s.box, a.id, a.body).value }
  }
}
