import { createClient } from 'npm:@supabase/supabase-js@2'
import { fromSlack } from './verify.ts'

const env = (name: string) => Deno.env.get(name) ?? ''
const db = createClient(env('SUPABASE_URL'), JSON.parse(env('SUPABASE_SECRET_KEYS'))['default'], { auth: { persistSession: false } })
const reply = (text: string) => Response.json({ response_type: 'ephemeral', text })

/** /desk interview: books an invented interview, exactly as a calendar event would. */
async function bookInterview(eventId: string): Promise<Response> {
  const start = new Date(Date.now() + 5 * 86_400_000)
  while ([0, 6].includes(start.getUTCDay())) start.setUTCDate(start.getUTCDate() + 1) // nobody interviews at a weekend
  start.setUTCHours(16, 0, 0, 0)
  const { data, error } = await db.from('interviews').upsert({
    calendar_event_id: eventId, person_id: 'maya', role_id: 'tallowbrook-ae', interviewer_id: 'priya',
    starts_at: start.toISOString(), ends_at: new Date(start.getTime() + 45 * 60_000).toISOString(), place: 'Tallowbrook, New York office',
  }, { onConflict: 'calendar_event_id' }).select('id').single()
  if (error) return reply(`That did not work: ${error.message}`)
  const started = await fetch('https://api.trigger.dev/api/v1/tasks/interview-prep/trigger', {
    method: 'POST',
    headers: { authorization: `Bearer ${env('TRIGGER_SECRET_KEY')}`, 'content-type': 'application/json' },
    body: JSON.stringify({ payload: { interviewId: data.id }, options: { idempotencyKey: `interview-${data.id}` } }),
  })
  if (!started.ok) return reply(`The interview is saved, but the job did not start (${started.status}).`)
  await db.from('activity').insert({ actor: 'outside', what: 'An interview was booked for Maya Torres' })
  return reply('Interview booked for Maya Torres. The prep guide will be here in about a minute.')
}

interface Click { user: { id: string; username?: string }; actions: { action_id: string; value: string }[]; response_url: string }

async function answer(click: Click): Promise<Response> {
  const action = click.actions[0]
  const [id, fingerprint] = (action?.value ?? '').split(':')
  const tell = (text: string) => fetch(click.response_url, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ response_type: 'ephemeral', replace_original: false, text }),
  })
  const approved = action?.action_id === 'approve'
  if (!id || (!approved && action?.action_id !== 'decline')) return new Response()
  if (approved) {
    const { error } = await db.rpc('approve_message', { p_message: id, p_fingerprint: fingerprint, p_by: click.user.username ?? click.user.id })
    if (error) { await tell(error.message); return new Response() }
  }
  const { data } = await db.from('messages').select('resume_url').eq('id', id).single()
  const resumed = data?.resume_url && await fetch(data.resume_url, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ approved }),
  })
  if (!resumed || !resumed.ok) await tell('Your answer is saved, but the job did not pick it up. Press the button again.')
  return new Response()
}

Deno.serve(async (request) => {
  const body = await request.text()
  const signed = await fromSlack(body, request.headers.get('x-slack-request-timestamp'), request.headers.get('x-slack-signature'), env('SLACK_SIGNING_SECRET'))
  if (!signed) return new Response('Not from Slack', { status: 401 })
  const form = new URLSearchParams(body)
  const payload = form.get('payload')
  if (payload) return answer(JSON.parse(payload))
  if (form.get('text')?.trim() === 'interview') return bookInterview(`demo-${form.get('trigger_id')}`)
  return reply('Try /desk interview')
})
