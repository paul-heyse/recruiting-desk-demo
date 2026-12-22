import { expect, test } from 'vitest'
import { searchSite } from '../src/recruiter/search'
import { profiles } from '../src/world/profiles'
import { advance, initial, isDone, nextStep, reduce, run, screened, steps, upTo } from '../src/desk/engine'

const finish = () => {
  let s = initial
  for (let i = 0; i < 100 && nextStep(s); i++) s = advance(s)
  return s
}

test('the whole story plays to the end', () => {
  const s = finish()
  expect(nextStep(s)).toBeUndefined()
  expect(s.box.messages.every((m) => m.status === 'sent')).toBe(true)
  expect(s.tasks.filter((t) => t.status === 'open').map((t) => t.id)).toEqual(['t-pay-2'])
  expect(s.tasks.filter((t) => t.status === 'done').every((t) => t.proof)).toBe(true)
  expect(s.plan.map((i) => i.depositId)).toEqual(['d-2', undefined, undefined])
})

test('all four attempts to break a rule are refused', () => {
  const { trials } = finish()
  expect(Object.keys(trials)).toHaveLength(4)
  for (const reason of Object.values(trials)) expect(reason).not.toContain('should not happen')
})

test('editing after approval puts approval back in front of sending', () => {
  let s = upTo(3)
  s = advance(advance(s))
  expect(nextStep(s)?.kind).toBe('send')
  s = reduce(s, { type: 'edit', id: 'm-101', body: 'Something else' })
  expect(nextStep(s)?.id).toBe('approve-submission')
  s = advance(advance(s))
  expect(s.box.messages.find((m) => m.id === 'm-101')).toMatchObject({ status: 'sent', body: 'Something else' })
})

test('jumping to a chapter leaves its first step next', () => {
  for (let c = 0; c < 8; c++) expect(nextStep(upTo(c))).toBe(steps.find((x) => x.chapter === c))
  expect(isDone(upTo(1), steps[0]!)).toBe(true)
})

test('the saved run matches the world it was recorded in', () => {
  expect(run.cards.map((c) => c.id)).toEqual(searchSite(profiles, 'Account Executive', 'New York').map((p) => p.id))
  expect(run.profiles.map((p) => p.id)).toEqual(screened.kept.map((c) => c.id))
  expect(run.flagged).toEqual(['p-006'])
  expect(run.sends.every((s) => s.status === 'sent')).toBe(true)
  expect(run.again.status).toBe('refused')
})
