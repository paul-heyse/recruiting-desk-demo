import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, expect, test } from 'vitest'
import { world } from '../src/live/world'

const dir = 'supabase/migrations'
let db: PGlite
let id: string
let mark: string

beforeAll(async () => {
  db = new PGlite()
  for (const role of ['anon', 'authenticated', 'service_role']) await db.exec(`create role ${role} ${role === 'service_role' ? 'bypassrls' : ''}`)
  for (const file of readdirSync(dir).sort()) await db.exec(readFileSync(`${dir}/${file}`, 'utf8'))
  await db.exec(`insert into people (id, name) values ('maya-test', 'Maya')`)
})

beforeEach(async () => {
  await db.exec('truncate messages, tasks cascade')
  const { rows } = await db.query<{ id: string; fingerprint: string }>(
    `insert into messages (dedupe_key, batch, recipient_id, channel, subject, body) values ('k', 'k', 'maya-test', 'email', 'Hi', 'Text') returning id, fingerprint`)
  id = rows[0]!.id
  mark = rows[0]!.fingerprint
})

const approve = (f = mark) => db.query('select approve_message($1, $2, $3)', [id, f, 'Tester'])
const claim = async () => (await db.query('select * from claim_message($1)', [id])).rows.length

test('nothing goes out unapproved', async () => {
  await expect(claim()).rejects.toThrow('Nobody has approved')
})

test('an approval covers only the text that was approved', async () => {
  await approve()
  await db.query(`update messages set body = 'Other text' where id = $1`, [id])
  await expect(claim()).rejects.toThrow('changed after it was approved')
  await expect(approve()).rejects.toThrow('not the current draft')
})

test('changing the text in the same step as sending is refused too', async () => {
  await approve()
  await expect(db.query(`update messages set body = 'Other', status = 'sending' where id = $1`, [id])).rejects.toThrow('changed after')
})

test('only one sender ever gets the message, and sent is final', async () => {
  await approve()
  expect(await claim()).toBe(1)
  expect(await claim()).toBe(0)
  await expect(db.query(`update messages set status = 'sent' where id = $1`, [id])).rejects.toThrow()
  await db.query(`update messages set status = 'sent', proof = 'mail-1' where id = $1`, [id])
  await expect(db.query(`update messages set status = 'draft' where id = $1`, [id])).rejects.toThrow('cannot go from')
  await expect(db.query(`update messages set body = 'x' where id = $1`, [id])).rejects.toThrow('cannot change')
})

test('a message cannot be created as already sent', async () => {
  await expect(db.query(`insert into messages (dedupe_key, batch, recipient_id, channel, subject, body, status, proof) values ('z', 'z', 'maya-test', 'email', 'a', 'b', 'sent', 'p')`)).rejects.toThrow('starts as a draft')
})

test('a task closes only with proof', async () => {
  await db.query(`insert into tasks (dedupe_key, title, owner) values ('t', 'x', 'person')`)
  await expect(db.query(`update tasks set status = 'done', proof = ' ' where dedupe_key = 't'`)).rejects.toThrow('done_needs_proof')
})

test('every table has row level security on', async () => {
  const { rows } = await db.query(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`)
  expect(rows).toEqual([])
})

test('the server key cannot write an approval directly, and browser keys can do nothing', async () => {
  await db.exec('set role service_role')
  await expect(db.query(`insert into approvals (message_id, fingerprint, approved_by) values ($1, $2, 'x')`, [id, mark])).rejects.toThrow('permission denied')
  await approve()
  expect(await claim()).toBe(1)
  await db.exec('reset role; set role anon')
  await expect(db.query('select * from messages')).rejects.toThrow('permission denied')
  await expect(approve()).rejects.toThrow('permission denied')
  await db.exec('reset role')
})

test('the invented world fits the tables, using the server key', async () => {
  await db.exec('set role service_role')
  for (const [table, rows] of Object.entries(world)) {
    const columns = Object.keys(rows[0]!).join(', ')
    await db.query(`insert into ${table} (${columns}) select ${columns} from jsonb_populate_recordset(null::${table}, $1) on conflict do nothing`, [JSON.stringify(rows)])
  }
  await db.exec('reset role')
})

test('only the exact amount from the right payer pays an installment, and the worker cannot mark one paid', async () => {
  const deposit = async (...args: [string, string, number]) => (await db.query<{ a: string }>('select record_deposit($1, $2, $3) a', args)).rows[0]!.a
  const place = (cents: number) => db.query('select record_placement($1, $2, $3, $4, $5)', ['h', 'maya-test', 'Quillmark', cents, JSON.stringify([
    { number: 1, amount_cents: 780000, due: '2027-03-31' }, { number: 2, amount_cents: 780050, due: '2027-04-30' }])])
  await db.exec('set role service_role')
  await expect(place(1)).rejects.toThrow('do not add up')
  await place(1560050)
  await place(1560050)
  expect(await deposit('d1', 'Quillmark', 708000)).toContain('Expected $7,800, received $7,080.')
  expect(await deposit('d2', 'Pinecourt', 780000)).toContain('Nobody called Pinecourt')
  expect(await deposit('d3', 'quillmark', 780000)).toContain('Installment 1 is paid')
  expect(await deposit('d3', 'Quillmark', 780000)).toContain('Installment 1 is paid')
  expect(await deposit('d4', 'Quillmark', 780000)).toContain('Expected $7,800.50')
  await expect(db.query(`update installments set deposit_id = 'd4'`)).rejects.toThrow('permission denied')
  await db.exec('reset role')
  const { rows } = await db.query('select number, deposit_id from installments order by number')
  expect(rows).toEqual([{ number: 1, deposit_id: 'd3' }, { number: 2, deposit_id: null }])
  const { rows: open } = await db.query<{ title: string }>(`select title from tasks where status = 'open' order by title`)
  expect(open.map((t) => t.title)).toEqual(['Collect installment 2 from Quillmark, $7,800.50', 'Look into $7,080 from Quillmark', 'Look into $7,800 from Pinecourt', 'Look into $7,800 from Quillmark'])
})

test('a reset clears the work and keeps the invented world', async () => {
  await db.exec('set role service_role')
  await db.query('select reset_demo()')
  await db.exec('reset role')
  const { rows } = await db.query<Record<string, number>>('select (select count(*)::int from messages) m, (select count(*)::int from profiles) p, (select count(*)::int from openings) o, (select count(*)::int from quotes) q')
  expect(rows[0]).toEqual({ m: 0, p: 300, o: 40, q: 24 })
})
