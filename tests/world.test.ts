import { expect, test } from 'vitest'
import { checkRole } from '../src/core/matching'
import { hasHiddenInstruction, screen } from '../src/core/sourcing'
import { known, profiles, screenRules } from '../src/world/profiles'
import { mayaWants, roles } from '../src/world/roles'
import * as story from '../src/world/story'

test('the code screen catches every planted problem and keeps all eight finalists', () => {
  const { kept, dropped } = screen(profiles, known, screenRules)
  expect(kept.length + dropped.length).toBe(profiles.length)
  expect(dropped.filter((d) => d.reason === 'Listed twice').map((d) => d.card.name).sort()).toEqual(['Maya Torres', 'Rafe Donnelly'])
  expect(new Set(kept.map((c) => c.id)).size).toBe(kept.length)
  for (const r of story.ranking) expect(kept.some((c) => c.id === r.profileId)).toBe(true)
  for (const reason of ['Already known', 'Wrong job', 'Wrong city', 'Just moved']) {
    expect(dropped.some((d) => d.reason === reason)).toBe(true)
  }
})

test('exactly one profile tries to instruct Claude, and it is not messaged', () => {
  expect(profiles.filter((p) => hasHiddenInstruction(p.about)).map((p) => p.name)).toEqual(['Devon Pryce'])
  expect(story.outreachDrafts.map((m) => m.to)).not.toContain('Devon Pryce')
})

test('messages are drafted for exactly the people above the cutoff', () => {
  const above = story.ranking.filter((r) => r.score >= story.messageCutoff).map((r) => profiles.find((p) => p.id === r.profileId)!.name)
  expect(story.outreachDrafts.map((m) => m.to).sort()).toEqual(above.sort())
})

test('an unknown is a question, not a no', () => {
  const nettlefield = roles.find((r) => r.company === 'Nettlefield')!
  expect(checkRole(mayaWants, nettlefield)).toEqual({ result: 'ask', questions: ['Is about 30% travel all right?'] })
  expect(checkRole({ ...mayaWants, maxTravelPercent: 10 }, nettlefield).result).toBe('no')
})

test('the four roles Claude explains are the only ones that pass the code filter', () => {
  const open = roles.filter((r) => checkRole(mayaWants, r).result !== 'no').map((r) => r.company)
  expect(roles).toHaveLength(40)
  expect(open.sort()).toEqual(Object.keys(story.matchNotes).sort())
})

test('every claim, brief line and prep point opens a real source', () => {
  const ids = new Set([...story.intakeCall, ...story.firstCall].map((q) => q.id))
  const used = [
    ...story.brief.must, ...story.brief.nice, story.brief.pay, story.brief.worry,
    ...story.claims, ...story.clips, ...story.prep.cares,
    ...story.wantsFacts.filter((f) => f.source !== null),
  ]
  for (const u of used) expect(ids.has(u.source!)).toBe(true)
})

test('the private remark never reaches the candidate', () => {
  expect(story.rejection.exact).toContain('intense')
  expect(story.rejectionMessage.body).not.toContain('intense')
})
