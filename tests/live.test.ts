import { createHmac } from 'node:crypto'
import { expect, test } from 'vitest'
import { fromSlack } from '../supabase/functions/slack/verify'
import { checkGuide, emailText, type Guide } from '../src/live/prep'
import { checkMatches } from '../src/live/match'
import { checkPicks, type Pick } from '../src/live/find'
import { pool } from '../src/world/profiles'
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
