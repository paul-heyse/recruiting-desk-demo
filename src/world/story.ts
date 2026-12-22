/**
 * Maya's story. The Claude results in this file were prepared in advance, so the
 * walkthrough runs with no accounts. The live system replaces them with real calls.
 */
import type { Message } from '../core/rules'

export interface Quote { id: string; at: string; who: string; text: string }

export const intakeCall: Quote[] = [
  { id: 'i1', at: '02:10', who: 'Priya Raman', text: 'We sell scheduling software to dental groups. The buyer is usually whoever owns the group.' },
  { id: 'i2', at: '04:35', who: 'Priya Raman', text: 'There is no marketing team. This person has to find their own deals for at least the first year.' },
  { id: 'i3', at: '07:52', who: 'Priya Raman', text: 'Three days a week in the New York office. That one is not flexible.' },
  { id: 'i4', at: '11:20', who: 'Priya Raman', text: 'I would love someone who has sold to dentists, but a sharp person can learn that.' },
  { id: 'i5', at: '14:05', who: 'Priya Raman', text: 'Base is 120 to 140, and it doubles at target.' },
  { id: 'i6', at: '16:48', who: 'Priya Raman', text: 'What worries me is people who only ever worked inbound leads.' },
]

export const brief = {
  must: [
    { text: 'Closes deals end to end', source: 'i1' },
    { text: 'Finds their own deals, without a marketing team', source: 'i2' },
    { text: 'In the New York office three days a week', source: 'i3' },
  ],
  nice: [{ text: 'Has sold to dental groups', source: 'i4' }],
  pay: { text: '$120,000 to $140,000 base, double at target', source: 'i5' },
  worry: { text: 'Experience that was mostly inbound leads', source: 'i6' },
}

export interface Ranked { profileId: string; score: number; why: string }

/** Claude's ranking of the finalists, from the full profiles the script opened. */
export const ranking: Ranked[] = [
  { profileId: 'p-001', score: 94, why: 'Sells to dental groups and was the first New York seller, building pipeline alone.' },
  { profileId: 'p-004', score: 86, why: 'Dental groups, and once founded a scheduling app. Mid-market deals may be larger than these.' },
  { profileId: 'p-007', score: 83, why: 'Used to working without marketing. Clinics are close to dental groups.' },
  { profileId: 'p-002', score: 81, why: 'Joined at seed as the second seller. Owner-operated clinics are a similar buyer.' },
  { profileId: 'p-005', score: 77, why: 'Built outbound for New York, but has only sold to hotels.' },
  { profileId: 'p-008', score: 74, why: 'Knows dentists well. Single practices are smaller deals than groups.' },
  { profileId: 'p-003', score: 58, why: 'Strong dental record, but works inbound leads, which is what Priya worries about.' },
  { profileId: 'p-006', score: 49, why: 'Law firms only, and no sign of building pipeline alone.' },
]

/** Claude suggests messaging people at or above this score. */
export const messageCutoff = 70

const outreach = (id: string, to: string, line: string): Message => ({
  id, to, channel: 'recruiter site', status: 'draft', subject: 'First New York seller at Tallowbrook',
  body: `Hi ${to.split(' ')[0]}, ${line} Tallowbrook makes scheduling software for dental groups and is hiring its first Account Executive in New York. Base is $120,000 to $140,000, doubling at target, with three days a week in the office. Would a 20-minute call this week be useful?`,
})

export const outreachDrafts: Message[] = [
  outreach('m-001', 'Maya Torres', 'you built the New York pipeline at Brightledger from nothing, which is the job here.'),
  outreach('m-004', 'Marcus Feld', 'you sell to dental groups and you have built a scheduling product yourself, which is a rare pair.'),
  outreach('m-007', 'Hana Okafor', 'you sell to regional clinic groups without much marketing help, and this role starts the same way.'),
  outreach('m-002', 'Theo Lindgren', 'you joined Copperfold early and sold straight to owners, which is how these deals work.'),
  outreach('m-005', 'Ines Caldeira', 'you built outbound for Kitewell in New York, and this company needs exactly that done.'),
  outreach('m-008', 'Rafe Donnelly', 'you already know how dentists buy, and these are larger groups of them.'),
]

export const firstCall: Quote[] = [
  { id: 'c1', at: '01:15', who: 'Maya Torres', text: 'I was the first sales hire in New York, so there was no pipeline when I got there.' },
  { id: 'c2', at: '03:40', who: 'Maya Torres', text: 'I closed 31 new dental groups last year and finished at 118 percent of quota.' },
  { id: 'c3', at: '05:22', who: 'Maya Torres', text: 'About 80 percent of those I found myself. Cold calls, conferences, asking dentists who else I should meet.' },
  { id: 'c4', at: '08:05', who: 'Maya Torres', text: 'I want to stay in New York. My family is here.' },
  { id: 'c5', at: '09:30', who: 'Maya Torres', text: 'I need a base of at least 120. Below that it does not make sense to move.' },
  { id: 'c6', at: '10:48', who: 'Maya Torres', text: 'Seed or Series A. Brightledger got big and I miss building.' },
  { id: 'c7', at: '13:10', who: 'Maya Torres', text: 'The hard one was a 40-practice group. The owner said no twice. I went back with his own no-show numbers and he signed.' },
  { id: 'c8', at: '15:02', who: 'Maya Torres', text: 'Tallowbrook sounds interesting. I have seen their product in two offices.' },
]

export const transcriptFix = { heard: 'Talo Brook', known: 'Tallowbrook', quote: 'c8' }

export const wantsFacts = [
  { label: 'City', value: 'New York', source: 'c4' },
  { label: 'Base pay', value: 'At least $120,000', source: 'c5' },
  { label: 'Company stage', value: 'Seed or Series A', source: 'c6' },
  { label: 'Kind of job', value: 'Closing, with a pipeline to build', source: 'c1' },
  { label: 'Travel', value: 'Unknown, so Claude will ask', source: null },
]

export const matchNotes: Record<string, { fit: number; chance: number; objection: string }> = {
  Tallowbrook: { fit: 93, chance: 70, objection: 'None serious. They may ask about selling a second product to the same buyer.' },
  Quillmark: { fit: 85, chance: 55, objection: 'They sell to clinics, not dentists, so show how fast she learns a buyer.' },
  Nettlefield: { fit: 74, chance: 45, objection: 'About 30% travel, which she has not been asked about.' },
  'Osprey Loom': { fit: 62, chance: 30, objection: 'They want experience selling to manufacturers.' },
}

export const claims = [
  { text: 'First sales hire in New York at Brightledger, starting with no pipeline', source: 'c1' },
  { text: 'Closed 31 new dental groups last year, at 118% of quota', source: 'c2' },
  { text: 'Found about 80% of those deals herself', source: 'c3' },
  { text: 'Won back a 40-practice group that had said no twice', source: 'c7' },
]

export const clips = [
  { id: 'k1', from: '05:22', to: '05:49', job: 'Answers the doubt about inbound leads', source: 'c3' },
  { id: 'k2', from: '13:10', to: '13:58', job: 'Shows how she handles an owner who says no', source: 'c7' },
  { id: 'k3', from: '01:15', to: '01:38', job: 'Shows she has started from zero before', source: 'c1' },
]

export const submissionMessage: Message = {
  id: 'm-101', to: 'Priya Raman, Tallowbrook', channel: 'marketplace', status: 'draft', subject: 'Maya Torres for Founding Account Executive',
  body: 'Maya was the first sales hire in New York at Brightledger and started with no pipeline. Last year she closed 31 new dental groups and finished at 118% of quota. She found about 80% of those deals herself, so this is not an inbound record. One was a 40-practice group whose owner had said no twice. She wants to stay in New York, needs a base of at least $120,000, and is looking for a company at your stage.',
}

export const prep = {
  when: 'Wednesday, January 13, 11:00 to 11:45 AM',
  who: 'Priya Raman, co-founder, Tallowbrook',
  cares: [
    { text: 'Whether you find your own deals. She said there is no marketing team and will not be for a year.', source: 'i2' },
    { text: 'People who only worked inbound leads. Have your 80% figure ready, and how you did it.', source: 'i6' },
    { text: 'Owners as buyers. The 40-practice story fits here.', source: 'i1' },
  ],
  questions: ['How did you build your first 90 days in New York?', 'Tell me about a deal you lost, and what you changed.', 'Which ten dental groups would you call first for us?'],
  ask: ['What has stopped groups from signing so far?', 'What would make you say, in six months, that this hire worked?'],
}

export const prepMessage: Message = {
  id: 'm-201', to: 'Maya Torres', channel: 'email', status: 'draft', subject: 'Your interview with Tallowbrook on Wednesday',
  body: 'Hi Maya, you are confirmed with Priya Raman on Wednesday, January 13 at 11:00 AM, at their New York office. The attached two-page guide covers what she cares about, three questions to expect and two worth asking. I am free Tuesday after 3:00 PM if you would like to run through it.',
}

export const rejection = {
  from: 'Priya Raman',
  exact: 'We liked Maya a lot. We are going with someone who has already sold scheduling software. Honestly, one of us also felt she was a bit intense.',
  reason: 'Another candidate had closer product experience',
  share: 'They liked her, and chose someone who had already sold scheduling software.',
  hold: '“A bit intense” is one person’s impression, so it is kept private and marked for you to judge.',
}

export const rejectionMessage: Message = {
  id: 'm-301', to: 'Maya Torres', channel: 'email', status: 'draft', subject: 'News from Tallowbrook, and an idea',
  body: 'Hi Maya, Tallowbrook has decided to go with someone who had already sold scheduling software. They told me they liked you a lot. I know that is still disappointing. There is another role I think suits you: Senior Account Executive at Quillmark, a Series A company in New York selling to regional clinic groups, with a base of $125,000 to $135,000 and about 10% travel. Would the travel be all right, and shall I put you forward?',
}

export const hire = {
  company: 'Quillmark',
  baseSalary: 130000,
  percent: 18,
  start: '2027-03-01',
  daysAfterStart: [30, 60, 90],
}

export const safetyMessage: Message = {
  id: 'm-401', to: 'Quillmark accounts team', channel: 'email', status: 'draft', subject: 'Second installment for Maya Torres',
  body: 'Hello, a friendly reminder that the second installment of $7,800 for Maya Torres is due on April 30. Please let me know if you need anything from us.',
}
