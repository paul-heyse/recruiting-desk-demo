async function call(method: string, body: object): Promise<{ channel: string; ts: string }> {
  const response = await fetch(`https://slack.com/api/${method}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.SLACK_BOT_TOKEN}`, 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  })
  const result = (await response.json()) as { ok: boolean; error?: string; channel: string; ts: string }
  if (!result.ok) throw new Error(`Slack ${method}: ${result.error}`)
  return result
}

const plain = (text: string) => ({ type: 'plain_text', text })

export interface Draft { id: string; fingerprint: string; channel: string; to: string; subject: string; body: string }

/** Slack allows 3,000 characters a block, so long text is split and never cut. */
const text = (body: string) => (body.match(/[\s\S]{1,2900}/g) ?? []).map((part) => ({ type: 'section', text: plain(part) }))

/** One question about one draft or several. The buttons carry the fingerprint of every draft shown. */
export function approvalBlocks(drafts: Draft[], intro = ''): object[] {
  const value = drafts.map((d) => `${d.id}:${d.fingerprint}`).join(',')
  const many = drafts.length > 1
  return [
    ...text(intro),
    ...drafts.flatMap((d) => [
      { type: 'header', text: plain(`${d.channel === 'email' ? 'Email' : 'Message'} to ${d.to}`) },
      { type: 'section', text: plain(d.subject) },
      ...text(d.body),
    ]),
    {
      type: 'actions',
      elements: [
        { type: 'button', style: 'primary', action_id: 'approve', value, text: plain(many ? `Approve and send all ${drafts.length}` : 'Approve and send') },
        { type: 'button', action_id: 'decline', value, text: plain(many ? 'Send none' : 'Do not send') },
      ],
    },
  ]
}

export const askInSlack = (drafts: Draft[], intro?: string) =>
  call('chat.postMessage', {
    channel: process.env.SLACK_CHANNEL_ID, blocks: approvalBlocks(drafts, intro),
    text: `${drafts.map((d) => d.to).join(', ')}: waiting for your approval`,
  })

export const tellSlack = (body: string) =>
  call('chat.postMessage', { channel: process.env.SLACK_CHANNEL_ID, text: body, blocks: text(body) })

export const closeInSlack = (at: { channel: string; ts: string }, body: string) =>
  call('chat.update', { channel: at.channel, ts: at.ts, text: body, blocks: text(body) })
