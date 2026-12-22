import { createHmac } from 'node:crypto'
import { expect, test } from 'vitest'
import { fromSlack } from '../supabase/functions/slack/verify'
import { checkGuide, emailText, type Guide } from '../src/live/prep'
import { checkMatches } from '../src/live/match'
import { checkPicks, type Pick } from '../src/live/find'
import { pool } from '../src/world/profiles'
import { checkAfterNo } from '../src/live/after-no'
import { checkSubmission, wrongFigures, type Submission } from '../src/live/submit'
import { checkHire, invoiceText, type Hire } from '../src/live/hire'
import { approvalBlocks } from '../src/live/slack'

const guide: Guide = { cares: [{ point: 'Finding deals', quoteId: 'i2' }], questions: ['Why?'], ask: ['What next?'], emailSubject: 'Wednesday', emailBody: 'Hi Maya' }
const quotes = [{ id: 'i2', at: '1', who: 'Priya', body: 'x' }]

test('a guide with an invented source is refused', () => {
  expect(checkGuide(guide, quotes)).toEqual([])
  expect(checkGuide({ ...guide, cares: [{ point: 'x', quoteId: 'i99' }] }, quotes)).toEqual(['No quote called i99'])
  expect(checkGuide({ ...guide, cares: [] }, quotes)).toEqual(['No points with a source'])
})

test('Slack shows every character of a long email', () => {
  const body = emailText({ ...guide, emailBody: 'word '.repeat(2000) })
  const blocks = approvalBlocks([{ id: 'm', fingerprint: 'f', channel: 'email', to: 'Maya', subject: 's', body }]) as { type: string; text?: { text: string } }[]
  expect(blocks.filter((b) => b.type === 'section').slice(1).map((b) => b.text!.text).join('')).toBe(body)
})

test('only fresh, correctly signed Slack requests get in', async () => {
  const now = 1_800_000_000_000
  const at = String(now / 1000)
  const sign = (body: string, secret = 'secret') => `v0=${createHmac('sha256', secret).update(`v0:${at}:${body}`).digest('hex')}`
  expect(await fromSlack('a=1', at, sign('a=1'), 'secret', now)).toBe(true)
  expect(await fromSlack('a=2', at, sign('a=1'), 'secret', now)).toBe(false)
  expect(await fromSlack('a=1', at, sign('a=1', 'other'), 'secret', now)).toBe(false)
  expect(await fromSlack('a=1', at, sign('a=1'), 'secret', now + 301_000)).toBe(false)
  expect(await fromSlack('a=1', at, sign('a=1', ' '), '', now)).toBe(false)
  expect(await fromSlack('a=1', 'soon', sign('a=1'), 'secret', now)).toBe(false)
  expect(await fromSlack('a=1', at, null, 'secret', now)).toBe(false)
})

test('a batch button names every draft it approves, within the limit Slack sets', () => {
  const drafts = Array.from({ length: 5 }, (_, i) => ({ id: `${i}`.repeat(36), fingerprint: 'f'.repeat(32), channel: 'recruiter site', to: 'x', subject: 's', body: 'b' }))
  const actions = approvalBlocks(drafts, 'intro').at(-1) as { elements: { value: string }[] }
  expect(actions.elements[0]!.value.split(',')).toEqual(drafts.map((d) => `${d.id}:${d.fingerprint}`))
  expect(actions.elements[0]!.value.length).toBeLessThan(2000)
})

test('a pick must be a real person, once, with words from their own profile', () => {
  const maya = pool.find((p) => p.name === 'Maya Torres')!
  const pick: Pick = { profileId: maya.id, score: 90, why: 'x', evidence: 'build my own pipeline', subject: 's', body: 'b' }
  expect(checkPicks([pick], pool)).toEqual([])
  expect(checkPicks([{ ...pick, evidence: 'won an award' }], pool)).toHaveLength(1)
  expect(checkPicks([{ ...pick, profileId: 'p-999' }], pool)).toHaveLength(1)
  expect(checkPicks([pick, pick], pool)).toHaveLength(1)
  expect(checkPicks([], pool)).toHaveLength(1)
})

test('matching covers every opening that passed and cites a real quote', () => {
  const note = { openingId: 'r-01', fit: 80, why: 'x', objection: 'y', quoteId: 'c1' }
  expect(checkMatches([note], ['r-01'], ['c1'])).toEqual([])
  expect(checkMatches([note], ['r-01', 'r-02'], ['c1'])).toHaveLength(1)
  expect(checkMatches([{ ...note, quoteId: 'c99' }], ['r-01'], ['c1'])).toHaveLength(1)
  expect(checkMatches([{ ...note, openingId: 'r-07' }], ['r-01'], ['c1'])).toHaveLength(2)
})

test('a submission cannot use a held-back quote or change a figure', () => {
  const quotes = [{ id: 'c2', at: '03:40', who: 'Maya', body: 'I closed 31 new dental groups and finished at 118 percent.' }]
  const s: Submission = { subject: 's', opening: 'Hi', claims: [{ text: 'Closed 31 groups, at 118% of quota', quoteId: 'c2' }], doubt: { text: 'x', quoteId: 'c2' }, clips: [{ quoteId: 'c2', shows: 'x' }] }
  expect([...checkSubmission(s, ['c2']), ...wrongFigures(s.claims, quotes)]).toEqual([])
  expect(checkSubmission({ ...s, doubt: { text: 'x', quoteId: 'c5' } }, ['c2'])).toHaveLength(1)
  expect(wrongFigures([{ text: 'Closed 41 groups', quoteId: 'c2' }], quotes)).toEqual(['41 is not in quote c2'])
})

test('a lesson comes from what the client wrote, and personal remarks stay out of the candidate email', () => {
  const mail = { subject: 's', body: 'b' }
  const reply = [{ id: 'n2', body: 'She was a bit intense.' }]
  const answer = { lesson: { text: 'x', quoteId: 'n2' }, held: [{ phrase: 'a bit intense', why: 'x' }], toCandidate: mail, toClient: mail }
  expect(checkAfterNo(answer, reply)).toEqual([])
  expect(checkAfterNo({ ...answer, lesson: { text: 'x', quoteId: 'n9' } }, reply)).toHaveLength(1)
  expect(checkAfterNo({ ...answer, toClient: { subject: '', body: 'b' } }, reply)).toHaveLength(1)
  expect(checkAfterNo({ ...answer, toCandidate: { subject: 's', body: 'They found you a bit intense.' } }, reply)).toHaveLength(1)
  expect(checkAfterNo({ ...answer, held: [{ phrase: 'rude', why: 'x' }] }, reply)).toHaveLength(1)
})

test('every hiring term must be in the part it cites, and code works out the money', () => {
  const agreement = [
    { id: 'a1', body: 'Quillmark will employ Maya Torres from March 1, 2027.' }, { id: 'a2', body: 'Her base salary is $130,000 a year.' },
    { id: 'a3', body: 'At target she will earn $260,000 a year.' }, { id: 'a4', body: 'The fee is 18 percent of base salary.' },
    { id: 'a5', body: 'Paid 30, 60 and 90 days after her first day.' },
  ]
  const hire: Hire = {
    payer: { value: 'Quillmark', quoteId: 'a1' }, baseSalary: { value: 130000, quoteId: 'a2' }, percent: { value: 18, quoteId: 'a4' },
    start: { value: '2027-03-01', quoteId: 'a1' }, daysAfterStart: { value: [30, 60, 90], quoteId: 'a5' }, email: { subject: 's', body: 'b' },
  }
  expect(checkHire(hire, agreement)).toEqual([])
  expect(checkHire({ ...hire, baseSalary: { value: 260000, quoteId: 'a3' } }, agreement)).toHaveLength(1)
  expect(checkHire({ ...hire, percent: { value: 20, quoteId: 'a4' } }, agreement)).toHaveLength(1)
  expect(checkHire({ ...hire, start: { value: '2027-03-02', quoteId: 'a1' } }, agreement)).toHaveLength(1)
  expect(checkHire({ ...hire, start: { value: 'soon', quoteId: 'a1' } }, agreement)).toHaveLength(1)
  expect(checkHire({ ...hire, email: { subject: 's', body: 'You owe $7,800' } }, agreement)).toHaveLength(1)
  expect(invoiceText(hire)).toContain('Fee: $23,400 in 3 payments\n- $7,800 due March 31, 2027\n- $7,800 due April 30, 2027\n- $7,800 due May 30, 2027')
})
