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

/** Slack allows 3,000 characters a block, so long text is split and never cut. */
export function approvalBlocks(m: { id: string; fingerprint: string; to: string; subject: string; body: string }): object[] {
  const parts = m.body.match(/[\s\S]{1,2900}/g) ?? []
  const value = `${m.id}:${m.fingerprint}`
  return [
    { type: 'header', text: plain(`Email to ${m.to}`) },
    { type: 'section', text: plain(m.subject) },
    ...parts.map((text) => ({ type: 'section', text: plain(text) })),
    {
      type: 'actions',
      elements: [
        { type: 'button', style: 'primary', action_id: 'approve', value, text: plain('Approve and send') },
        { type: 'button', action_id: 'decline', value, text: plain('Do not send') },
      ],
    },
  ]
}

export const askInSlack = (m: Parameters<typeof approvalBlocks>[0]) =>
  call('chat.postMessage', { channel: process.env.SLACK_CHANNEL_ID, text: `Email to ${m.to} needs your approval`, blocks: approvalBlocks(m) })

export const closeInSlack = (at: { channel: string; ts: string }, text: string) =>
  call('chat.update', { ...at, text, blocks: [{ type: 'section', text: plain(text) }] })
