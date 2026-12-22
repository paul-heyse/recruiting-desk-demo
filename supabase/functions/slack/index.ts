import { createClient } from 'npm:@supabase/supabase-js@2'
import { fromSlack } from './verify.ts'

const env = (name: string) => Deno.env.get(name) ?? ''
const db = createClient(env('SUPABASE_URL'), JSON.parse(env('SUPABASE_SECRET_KEYS'))['default'], { auth: { persistSession: false } })
const reply = (text: string) => Response.json({ response_type: 'ephemeral', text })

/** Starts a job once for each command. Slack's own id for the command is the key, so a repeat does nothing. */
async function start(job: string, payload: object, key: string): Promise<string | null> {
  const started = await fetch(`https://api.trigger.dev/api/v1/tasks/${job}/trigger`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env('TRIGGER_SECRET_KEY')}`, 'content-type': 'application/json' },
    body: JSON.stringify({ payload, options: { idempotencyKey: key } }),
  })
  return started.ok ? null : `The job did not start (${started.status}).`
}

/** Books an invented interview, exactly as a calendar event would. */
async function bookInterview(command: string): Promise<Response> {
  const at = new Date(Date.now() + 5 * 86_400_000)
  while ([0, 6].includes(at.getUTCDay())) at.setUTCDate(at.getUTCDate() + 1) // nobody interviews at a weekend
  at.setUTCHours(16, 0, 0, 0)
  const { data, error } = await db.from('interviews').upsert({
    calendar_event_id: `demo-${command}`, person_id: 'maya', role_id: 'tallowbrook-ae', interviewer_id: 'priya',
    starts_at: at.toISOString(), ends_at: new Date(at.getTime() + 45 * 60_000).toISOString(), place: 'Tallowbrook, New York office',
  }, { onConflict: 'calendar_event_id' }).select('id').single()
  if (error) return reply(`That did not work: ${error.message}`)
  const problem = await start('interview-prep', { interviewId: data.id }, `interview-${data.id}`)
  if (problem) return reply(problem)
  await db.from('activity').insert({ actor: 'outside', what: 'An interview was booked for Maya Torres' })
  return reply('Interview booked for Maya Torres. The prep guide will be here in about a minute.')
}

const dollars = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: cents % 100 ? 2 : 0 })

/** Stands in for the bank. The database decides what the money is for. */
async function deposit(text: string, command: string): Promise<Response> {
  const [, amount, payer] = text.match(/^deposit \$?([\d,]+(?:\.\d{2})?)(?: from (.{1,60}))?$/i) ?? []
  const cents = Math.round(Number(amount?.replace(/,/g, '')) * 100)
  if (!(cents > 0 && cents < 1e9)) return reply('Try /desk deposit 7800, or /desk deposit 7800 from Pinecourt')
  const { data, error } = await db.rpc('record_deposit', { p_id: command, p_payer: payer?.trim() ?? 'Quillmark', p_amount_cents: cents })
  return reply(error ? `That did not work: ${error.message}` : data)
}

/** Everything still open, and who owes the next step. */
async function status(): Promise<Response> {
  const [tasks, installments, activity] = await Promise.all([
    db.from('tasks').select('title, owner, due').eq('status', 'open').order('due', { nullsFirst: true }).order('title').limit(20),
    db.from('installments').select('number, amount_cents, due, deposit_id').order('number'),
    db.from('activity').select('what').order('id', { ascending: false }).limit(5),
  ])
  const problem = tasks.error ?? installments.error ?? activity.error
  if (problem) return reply(`That did not work: ${problem.message}`)
  const part = (title: string, lines: string[]) => [`*${title}*`, ...(lines.length ? lines : ['Nothing']), ''].join('\n')
  const mine = (owner: string) => tasks.data!.filter((t) => t.owner === owner).map((t) => `• ${t.title}${t.due ? `, due ${t.due}` : ''}`)
  return reply([
    part('Waiting for a person', mine('person')),
    part('The desk is watching', mine('claude')),
    part('Payments', installments.data!.map((i) => `• ${i.number}: ${dollars(i.amount_cents)}, ${i.deposit_id ? 'paid' : `due ${i.due}`}`)),
    part('Latest', activity.data!.map((a) => `• ${a.what}`)),
  ].join('\n'))
}

async function run(text: string, command: string): Promise<Response> {
  if (text === 'interview') return bookInterview(command)
  if (text === 'find') return reply(await start('find-people', { runKey: command }, `find-${command}`) ?? 'Searching 300 invented people for the Tallowbrook job. Results will be here in about a minute.')
  if (text === 'match') return reply(await start('match-openings', { runKey: command, personId: 'maya' }, `match-${command}`) ?? 'Checking 40 openings for Maya Torres. Results will be here in about a minute.')
  if (text === 'submit') return reply(await start('submit-candidate', { runKey: command }, `submit-${command}`) ?? 'Writing up Maya Torres for Tallowbrook. The draft will be here in about a minute.')
  if (text === 'no') return reply(await start('after-no', { runKey: command }, `no-${command}`) ?? 'Tallowbrook has passed on Maya Torres. The replies will be here in about a minute.')
  if (text === 'hire') return reply(await start('record-hire', { runKey: command }, `hire-${command}`) ?? 'Quillmark has hired Maya Torres. The fee and payment dates will be here in about a minute.')
  if (/^deposit\b/i.test(text)) return deposit(text, command)
  if (text === 'status') return status()
  if (text === 'reset') {
    const { error } = await db.rpc('reset_demo')
    return reply(error ? `That did not work: ${error.message}` : 'The demo is back to its starting point. Older buttons in this channel no longer do anything.')
  }
  return reply('Try /desk find, match, submit, interview, no, hire, deposit 7800, status or reset')
}

interface Click { user: { id: string; username?: string }; actions: { action_id: string; value: string }[]; response_url: string }

async function answer(click: Click): Promise<Response> {
  const action = click.actions[0]
  const drafts = (action?.value ?? '').split(',').map((d) => d.split(':'))
  const id = drafts[0]?.[0]
  const tell = (text: string) => fetch(click.response_url, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ response_type: 'ephemeral', replace_original: false, text }),
  })
  const approved = action?.action_id === 'approve'
  if (!id || (!approved && action?.action_id !== 'decline')) return new Response()
  if (approved) {
    for (const [message, fingerprint] of drafts) {
      const { error } = await db.rpc('approve_message', { p_message: message, p_fingerprint: fingerprint, p_by: click.user.username ?? click.user.id })
      if (error) { await tell(error.message); return new Response() } // the job is not woken, so nothing goes out
    }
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
  return run(form.get('text')?.trim() ?? '', form.get('trigger_id') ?? '')
})
