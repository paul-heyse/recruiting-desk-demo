import { createHmac } from 'node:crypto'
import { expect, test } from 'vitest'
import { fromSlack } from '../supabase/functions/slack/verify'
import { checkGuide, emailText, type Guide } from '../src/live/prep'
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
  const blocks = approvalBlocks({ id: 'm', fingerprint: 'f', to: 'Maya', subject: 's', body }) as { type: string; text?: { text: string } }[]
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
