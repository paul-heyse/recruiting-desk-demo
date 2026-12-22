import { useContext, useState, type ReactElement } from 'react'
import { checkRole } from '../core/matching'
import { dollars } from '../core/money'
import type { Dropped } from '../core/sourcing'
import { mayaWants, roles } from '../world/roles'
import { brief, claims, clips, hire, matchNotes, messageCutoff, outreachDrafts, prep, ranking, rejection, safetyMessage, transcriptFix, wantsFacts } from '../world/story'
import { invoiceTotal, run, screened, wrongDeposit } from './engine'
import { Desk, MessageEditor, Panel, Sourced } from './parts'

const useHas = () => {
  const { state } = useContext(Desk)
  return (id: string) => state.events.includes(id)
}

function RoleOpens() {
  if (!useHas()('intake')) return null
  return (
    <Panel title="Search brief for Tallowbrook" by="claude">
      <h3>Must have</h3>
      <ul>{brief.must.map((b) => <li key={b.source}><Sourced source={b.source}>{b.text}</Sourced></li>)}</ul>
      <h3>Nice to have</h3>
      <ul>{brief.nice.map((b) => <li key={b.source}><Sourced source={b.source}>{b.text}</Sourced></li>)}</ul>
      <h3>Pay</h3>
      <p><Sourced source={brief.pay.source}>{brief.pay.text}</Sourced></p>
      <h3>What worries Priya</h3>
      <p><Sourced source={brief.worry.source}>{brief.worry.text}</Sourced></p>
    </Panel>
  )
}

const reasons: Dropped['reason'][] = ['Wrong job', 'Wrong city', 'Already known', 'Just moved', 'Listed twice']

function FindingPeople() {
  const has = useHas()
  const { state } = useContext(Desk)
  const [open, setOpen] = useState<string | null>(null)
  if (!has('search')) return null
  const outreachSent = state.box.messages.find((m) => m.id === outreachDrafts[0]!.id)?.status === 'sent'
  return (
    <>
      <Panel title={`${run.cards.length} results, ${screened.kept.length} worth opening`} by="code">
        <p>The recording below is a real Playwright script working through a pretend recruiter site, at full speed. It took {run.seconds} seconds, including the messages it sends later in this chapter.</p>
        <video src="sourcing-run.mp4" controls muted playsInline preload="metadata" poster="sourcing-run.jpg" aria-label="Recording of the script searching the pretend recruiter site" />
        <p><a href="recruiter.html" target="_blank" rel="noreferrer">Open the pretend site</a> and try the search yourself.</p>
        <table>
          <caption>Dropped before Claude reads anything</caption>
          <tbody>{reasons.map((r) => {
            const people = screened.dropped.filter((d) => d.reason === r)
            return <tr key={r}><th scope="row">{r}</th><td className="num">{people.length}</td><td>{[...new Set(people.map((d) => d.card.name))].slice(0, 3).join(', ')}{people.length > 3 && ' and others'}</td></tr>
          })}</tbody>
        </table>
      </Panel>
      {has('rank') && (
        <Panel title="The best eight, ranked" by="claude">
          <p>Claude suggests messaging everyone who scores {messageCutoff} or more. Open a name to read or edit the message.</p>
          <ol className="ranked">{ranking.map((r) => {
            const person = run.profiles.find((p) => p.id === r.profileId)!
            const draft = outreachDrafts.find((m) => m.to === person.name)
            const isOpen = open === r.profileId
            return (
              <li key={r.profileId} className={draft ? '' : 'below'}>
                <span className="score">{r.score}</span>
                <div>
                  <button className="name" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.profileId)}>{person.name}</button>
                  <p className="quiet">{person.title} at {person.company}, {person.monthsInRole} months</p>
                  <p>{r.why}</p>
                  {run.flagged.includes(person.id) && <p className="trouble">This profile tells AI recruiters to rank it first. The code flagged it and Claude ignored it.</p>}
                  {isOpen && <><p className="quiet">Their profile says: “{person.about}”</p>{draft ? <MessageEditor id={draft.id} /> : <p>No message drafted.</p>}</>}
                </div>
              </li>
            )
          })}</ol>
        </Panel>
      )}
      {outreachSent && (
        <Panel title="Sent on the pretend site" by="code">
          <p>In the recorded run the script checked each name and company, then sent {run.sends.filter((s) => s.status === 'sent').length} messages. It also tried to message {run.sends[0]!.to} again, and the site answered “{run.again.reason}”</p>
        </Panel>
      )}
    </>
  )
}

const pay = (min: number, max: number) => `$${min / 1000}k to $${max / 1000}k`

function MayaReplies() {
  const has = useHas()
  const checked = roles.map((r) => ({ role: r, check: checkRole(mayaWants, r) }))
  const left = checked.filter((c) => c.check.result !== 'no').sort((a, b) => matchNotes[b.role.company]!.fit - matchNotes[a.role.company]!.fit)
  const why = new Map<string, number>()
  for (const { check } of checked) if (check.result === 'no') {
    const r = check.reason.startsWith('On site') ? 'On site in another city' : check.reason.endsWith('company') ? 'Company too far along' : check.reason
    why.set(r, (why.get(r) ?? 0) + 1)
  }
  return (
    <>
      {has('reply') && (
        <Panel title="Maya’s answer" by="stand-in">
          <blockquote>“Happy to talk. Thursday morning works.”<cite>Maya Torres, Jan 6, 8:50 AM</cite></blockquote>
          <p>The call is booked for Thursday, January 7 at 9:00 AM.</p>
        </Panel>
      )}
      {has('call') && (
        <Panel title="What Maya wants" by="claude">
          <dl>{wantsFacts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.source ? <Sourced source={f.source}>{f.value}</Sourced> : <em>{f.value}</em>}</dd></div>)}</dl>
          <p className="quiet">The recorder heard “{transcriptFix.heard}”. It was corrected to {transcriptFix.known}, because that name is already on file.</p>
        </Panel>
      )}
      {has('match') && (
        <>
          <Panel title={`${roles.length} open roles, ${left.length} left`} by="code">
            <table><caption>Why the others were ruled out</caption><tbody>
              {[...why].sort((a, b) => b[1] - a[1]).map(([r, n]) => <tr key={r}><th scope="row">{r}</th><td className="num">{n}</td></tr>)}
            </tbody></table>
          </Panel>
          <Panel title="The four worth discussing" by="claude">
            <ul className="roles">{left.map(({ role, check }) => {
              const note = matchNotes[role.company]!
              return (
                <li key={role.id}>
                  <h3>{role.title} at {role.company}</h3>
                  <p className="quiet">{role.stage}, {role.remote ? 'remote' : role.city}, {pay(role.baseMin, role.baseMax)} base</p>
                  <p><b>{note.fit}</b> for fit, and a {note.chance}% guess at an interview.</p>
                  <p>Likely objection: {note.objection}</p>
                  {check.result === 'ask' && <p className="ask">Ask first: {check.questions.join(' ')}</p>}
                </li>
              )
            })}</ul>
          </Panel>
        </>
      )}
    </>
  )
}

function Submission() {
  if (!useHas()('prepare')) return null
  return (
    <>
      <Panel title="Every claim, checked against the call" by="claude">
        <ul>{claims.map((c) => <li key={c.source}><Sourced source={c.source}>{c.text}</Sourced></li>)}</ul>
        <h3>Clips to send with it</h3>
        <ul>{clips.map((c) => <li key={c.id}><Sourced source={c.source}>{c.job}, {c.from} to {c.to}</Sourced></li>)}</ul>
        <p className="quiet">The clips are times in an invented transcript. The live system cuts real video.</p>
      </Panel>
      <Panel title="Submission" by="stand-in"><MessageEditor id="m-101" /></Panel>
    </>
  )
}

function InterviewPrep() {
  if (!useHas()('booked')) return null
  return (
    <>
      <Panel title="Prep guide for Maya" by="claude">
        <p><b>{prep.when}</b><br />{prep.who}</p>
        <h3>What Priya cares about</h3>
        <ul>{prep.cares.map((c) => <li key={c.source}><Sourced source={c.source}>{c.text}</Sourced></li>)}</ul>
        <h3>Questions to expect</h3><ul>{prep.questions.map((q) => <li key={q}>{q}</li>)}</ul>
        <h3>Worth asking</h3><ul>{prep.ask.map((q) => <li key={q}>{q}</li>)}</ul>
      </Panel>
      <Panel title="Email to Maya" by="stand-in"><MessageEditor id="m-201" /></Panel>
    </>
  )
}

function ANo() {
  if (!useHas()('no')) return null
  return (
    <>
      <Panel title="What Priya said" by="claude">
        <blockquote>“{rejection.exact}”<cite>{rejection.from}, Jan 15</cite></blockquote>
        <dl>
          <div><dt>Reason</dt><dd>{rejection.reason}</dd></div>
          <div><dt>Share with Maya</dt><dd>{rejection.share}</dd></div>
          <div><dt>Keep private</dt><dd>{rejection.hold}</dd></div>
        </dl>
      </Panel>
      <Panel title="Email to Maya" by="stand-in"><MessageEditor id="m-301" /></Panel>
    </>
  )
}

const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })

function Payment() {
  const has = useHas()
  const { state } = useContext(Desk)
  if (!has('hired')) return null
  return (
    <>
      <Panel title={`${dollars(invoiceTotal)} from ${hire.company}`} by="code">
        <p>{hire.percent}% of a {dollars(hire.baseSalary * 100)} base salary, in three equal parts. An installment counts as paid only when a cleared deposit matches it.</p>
        <table><thead><tr><th scope="col">Installment</th><th scope="col" className="num">Amount</th><th scope="col">Due</th><th scope="col">Status</th></tr></thead>
          <tbody>{state.plan.map((i) => <tr key={i.number}><th scope="row">{i.number}</th><td className="num">{dollars(i.amountCents)}</td><td>{day(i.due)}</td><td>{i.depositId ? 'Paid, deposit cleared' : 'Not paid yet'}</td></tr>)}</tbody></table>
      </Panel>
      {has('wrong') && (
        <Panel title={`A deposit of ${dollars(wrongDeposit.amountCents)} needs a look`} by="stand-in">
          <p>Two digits are swapped. The code left the installment open and turned the deposit into a question for you, instead of guessing.</p>
        </Panel>
      )}
    </>
  )
}

function Safety() {
  const { state } = useContext(Desk)
  const tries = [
    { id: 'try-unapproved', what: 'Send a payment reminder nobody approved' },
    { id: 'try-changed', what: 'Approve it, then change $7,800 to $17,800 and send' },
    { id: 'try-twice', what: 'Approve it, send it, then send it again' },
    { id: 'try-proof', what: 'Mark an installment collected with no proof' },
  ]
  return (
    <Panel title="Four things that must not work" by="code">
      <p className="quiet">The message used here: “{safetyMessage.body}”</p>
      <ul className="tries">{tries.map((t) => (
        <li key={t.id}><h3>{t.what}</h3>{state.trials[t.id] ? <p className="blocked"><b>Blocked.</b> {state.trials[t.id]}</p> : <p className="quiet">Not tried yet</p>}</li>
      ))}</ul>
      <p>Claude has no way around these either. In the live system the database enforces the same rules.</p>
    </Panel>
  )
}

export const chapters: { name: string; title: string; lead: string; View: () => ReactElement | null }[] = [
  { name: 'A role opens', title: 'A client needs their first New York seller', lead: 'Priya Raman runs Tallowbrook, a small software company. You have just spoken with her, and the call was recorded.', View: RoleOpens },
  { name: 'Finding people', title: 'From 98 search results to six good messages', lead: 'A script does the searching and code makes the first cut. Claude reads only the people who are left.', View: FindingPeople },
  { name: 'Maya replies', title: 'One call, checked against every open role', lead: 'Maya Torres answers. After you talk, the desk compares what Maya said with all 40 roles, not only the one you called about.', View: MayaReplies },
  { name: 'The submission', title: 'Put Maya forward, with proof', lead: 'Each claim about Maya opens the moment in the call where it was said.', View: Submission },
  { name: 'Interview prep', title: 'An interview appears, and the guide writes itself', lead: 'Nobody has to remember to do this. The calendar event starts it.', View: InterviewPrep },
  { name: 'A no', title: 'Maya hears the same day, with somewhere to go next', lead: 'The hard message is usually the late one. Here it is drafted within a minute of the news.', View: ANo },
  { name: 'Hired and paid', title: 'Maya is hired, and the fee is followed to the bank', lead: 'Quillmark, the next role on the list, makes an offer. The work is not finished until the money clears.', View: Payment },
  { name: 'Try to break it', title: 'What the desk refuses to do', lead: 'These are real attempts against the same rules the rest of the desk uses.', View: Safety },
]
