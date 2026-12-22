/** Slack signs every request. Anything unsigned, altered or older than five minutes is refused. */
export async function fromSlack(body: string, timestamp: string | null, signature: string | null, secret: string, now = Date.now()): Promise<boolean> {
  if (!secret || !timestamp || !signature || !(Math.abs(now / 1000 - Number(timestamp)) <= 300)) return false
  const hex = /^v0=([0-9a-f]{64})$/.exec(signature)?.[1]
  if (!hex) return false
  const text = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', text.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  const bytes = Uint8Array.from(hex.match(/../g)!, (b) => parseInt(b, 16))
  return crypto.subtle.verify('HMAC', key, bytes, text.encode(`v0:${timestamp}:${body}`))
}
