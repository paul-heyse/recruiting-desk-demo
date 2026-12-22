-- Made by scripts/seed-sql.ts. Everyone here is invented.
insert into companies (id, name) values
  ('tallowbrook', 'Tallowbrook'),
  ('brightledger', 'Brightledger')
on conflict (id) do nothing;

insert into people (id, name, company_id) values
  ('priya', 'Priya Raman', 'tallowbrook'),
  ('maya', 'Maya Torres', 'brightledger')
on conflict (id) do nothing;

insert into roles (id, company_id, title, city) values
  ('tallowbrook-ae', 'tallowbrook', 'Founding Account Executive', 'New York')
on conflict (id) do nothing;

insert into sources (id, title, happened_on) values
  ('intake', 'Call with Priya Raman', '2027-01-04'),
  ('first-call', 'Call with Maya Torres', '2027-01-07')
on conflict (id) do nothing;

insert into quotes (id, source_id, at, who, body) values
  ('i1', 'intake', '02:10', 'Priya Raman', 'We sell scheduling software to dental groups. The buyer is usually whoever owns the group.'),
  ('i2', 'intake', '04:35', 'Priya Raman', 'There is no marketing team. This person has to find their own deals for at least the first year.'),
  ('i3', 'intake', '07:52', 'Priya Raman', 'Three days a week in the New York office. That one is not flexible.'),
  ('i4', 'intake', '11:20', 'Priya Raman', 'I would love someone who has sold to dentists, but a sharp person can learn that.'),
  ('i5', 'intake', '14:05', 'Priya Raman', 'Base is 120 to 140, and it doubles at target.'),
  ('i6', 'intake', '16:48', 'Priya Raman', 'What worries me is people who only ever worked inbound leads.'),
  ('c1', 'first-call', '01:15', 'Maya Torres', 'I was the first sales hire in New York, so there was no pipeline when I got there.'),
  ('c2', 'first-call', '03:40', 'Maya Torres', 'I closed 31 new dental groups last year and finished at 118 percent of quota.'),
  ('c3', 'first-call', '05:22', 'Maya Torres', 'About 80 percent of those I found myself. Cold calls, conferences, asking dentists who else I should meet.'),
  ('c4', 'first-call', '08:05', 'Maya Torres', 'I want to stay in New York. My family is here.'),
  ('c5', 'first-call', '09:30', 'Maya Torres', 'I need a base of at least 120. Below that it does not make sense to move.'),
  ('c6', 'first-call', '10:48', 'Maya Torres', 'Seed or Series A. Brightledger got big and I miss building.'),
  ('c7', 'first-call', '13:10', 'Maya Torres', 'The hard one was a 40-practice group. The owner said no twice. I went back with his own no-show numbers and he signed.'),
  ('c8', 'first-call', '15:02', 'Maya Torres', 'Tallowbrook sounds interesting. I have seen their product in two offices.')
on conflict (id) do nothing;

