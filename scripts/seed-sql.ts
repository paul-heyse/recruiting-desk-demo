/** Prints the invented world as SQL, so the database and the walkthrough tell the same story. */
import { firstCall, intakeCall } from '../src/world/story'

const q = (s: string) => `'${s.replaceAll("'", "''")}'`
const rows = (table: string, columns: string, values: string[][]) =>
  `insert into ${table} (${columns}) values\n${values.map((v) => `  (${v.map(q).join(', ')})`).join(',\n')}\non conflict (id) do nothing;\n`

console.log([
  '-- Made by scripts/seed-sql.ts. Everyone here is invented.',
  rows('companies', 'id, name', [['tallowbrook', 'Tallowbrook'], ['brightledger', 'Brightledger']]),
  rows('people', 'id, name, company_id', [['priya', 'Priya Raman', 'tallowbrook'], ['maya', 'Maya Torres', 'brightledger']]),
  rows('roles', 'id, company_id, title, city', [['tallowbrook-ae', 'tallowbrook', 'Founding Account Executive', 'New York']]),
  rows('sources', 'id, title, happened_on', [['intake', 'Call with Priya Raman', '2027-01-04'], ['first-call', 'Call with Maya Torres', '2027-01-07']]),
  rows('quotes', 'id, source_id, at, who, body', [
    ...intakeCall.map((x) => [x.id, 'intake', x.at, x.who, x.text]),
    ...firstCall.map((x) => [x.id, 'first-call', x.at, x.who, x.text]),
  ]),
].join('\n'))
