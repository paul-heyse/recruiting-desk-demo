-- A hire, its fee, and the money arriving. Only the bank's word marks an installment as paid.

insert into companies (id, name) values ('quillmark', 'Quillmark') on conflict (id) do nothing;
insert into people (id, name, company_id) values ('quillmark-accounts', 'Quillmark accounts team', 'quillmark') on conflict (id) do nothing;
insert into sources (id, title, happened_on) values ('agreement', 'Signed agreement with Quillmark', '2027-02-08') on conflict (id) do nothing;
insert into quotes (id, source_id, at, who, body) values
  ('a1', 'agreement', '1', 'Quillmark, in writing', 'Quillmark will employ Maya Torres as Senior Account Executive from March 1, 2027.'),
  ('a2', 'agreement', '2', 'Quillmark, in writing', 'Her base salary is $130,000 a year.'),
  ('a3', 'agreement', '3', 'Quillmark, in writing', 'At target she will earn $260,000 a year.'),
  ('a4', 'agreement', '4', 'Quillmark, in writing', 'The recruiting fee is 18 percent of first-year base salary.'),
  ('a5', 'agreement', '5', 'Quillmark, in writing', 'The fee is paid in three equal installments, 30, 60 and 90 days after her first day.'),
  ('a6', 'agreement', '6', 'Quillmark, in writing', 'Quillmark pays the fee itself, through its accounts team.')
on conflict (id) do nothing;

alter table searches add column terms jsonb;

create table placements (
  id text primary key,
  person_id text not null references people,
  payer text not null unique,
  fee_cents int not null check (fee_cents > 0),
  created_at timestamptz not null default now()
);

create table deposits (
  id text primary key,
  payer text not null,
  amount_cents int not null check (amount_cents > 0),
  outcome text not null,
  arrived_at timestamptz not null default now()
);

create table installments (
  placement_id text not null references placements,
  number int not null,
  amount_cents int not null check (amount_cents > 0),
  due date not null,
  deposit_id text unique references deposits,
  primary key (placement_id, number)
);
create index on placements (person_id);

alter table placements enable row level security;
alter table deposits enable row level security;
alter table installments enable row level security;
revoke all on placements, deposits, installments from anon, authenticated, service_role;
-- The worker can look, and that is all. Both ways of changing these tables are the functions below.
grant select on placements, deposits, installments to service_role;

create function in_dollars(p_cents int) returns text language sql immutable set search_path = public as $$
  select '$' || case when p_cents % 100 = 0 then to_char(p_cents / 100, 'FM999,999,990') else to_char(p_cents / 100.0, 'FM999,999,990.00') end;
$$;

/** Saves a hire with its installments, once. The installments have to add up to the fee. */
create function record_placement(p_id text, p_person text, p_payer text, p_fee_cents int, p_plan jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if (select sum((i->>'amount_cents')::int) from jsonb_array_elements(p_plan) i) is distinct from p_fee_cents then
    raise exception 'The installments do not add up to the fee.';
  end if;
  insert into placements (id, person_id, payer, fee_cents) values (p_id, p_person, p_payer, p_fee_cents) on conflict do nothing;
  if not found then return; end if;
  insert into installments (placement_id, number, amount_cents, due)
    select p_id, (i->>'number')::int, (i->>'amount_cents')::int, (i->>'due')::date from jsonb_array_elements(p_plan) i;
  insert into tasks (dedupe_key, title, owner, due)
    select p_id || '-' || number, 'Collect installment ' || number || ' from ' || p_payer || ', ' || in_dollars(amount_cents), 'claude', due
    from installments where placement_id = p_id;
end $$;

/** A cleared deposit pays the next installment only if the payer and the amount are exactly right. */
create function record_deposit(p_id text, p_payer text, p_amount_cents int) returns text
language plpgsql security definer set search_path = public as $$
declare
  place placements;
  next installments;
  answer text;
begin
  select outcome into answer from deposits where id = p_id;
  if found then return answer; end if;
  select * into place from placements where lower(payer) = lower(p_payer) for update;
  if found then
    select * into next from installments where placement_id = place.id and deposit_id is null order by number limit 1;
  end if;
  answer := case
    when place.id is null then 'Nobody called ' || p_payer || ' owes the desk a fee.'
    when next.number is null then 'Every installment from ' || place.payer || ' has already been paid.'
    when next.amount_cents <> p_amount_cents then 'Expected ' || in_dollars(next.amount_cents) || ', received ' || in_dollars(p_amount_cents) || '.'
  end;
  if answer is null then
    answer := 'Installment ' || next.number || ' is paid: ' || in_dollars(p_amount_cents) || ' from ' || place.payer || '.';
    insert into deposits (id, payer, amount_cents, outcome) values (p_id, place.payer, p_amount_cents, answer);
    update installments set deposit_id = p_id where placement_id = place.id and number = next.number;
    update tasks set status = 'done', proof = 'Cleared deposit of ' || in_dollars(p_amount_cents) where dedupe_key = place.id || '-' || next.number;
  else
    answer := answer || ' It is not counted, and there is now a task for a person to look into it.';
    insert into deposits (id, payer, amount_cents, outcome) values (p_id, p_payer, p_amount_cents, answer);
    insert into tasks (dedupe_key, title, owner) values ('deposit-' || p_id, 'Look into ' || in_dollars(p_amount_cents) || ' from ' || p_payer, 'person');
  end if;
  insert into activity (actor, what) values ('code', answer);
  return answer;
end $$;

revoke execute on function in_dollars(int), record_placement(text, text, text, int, jsonb), record_deposit(text, text, int) from public, anon, authenticated;
grant execute on function record_placement(text, text, text, int, jsonb), record_deposit(text, text, int) to service_role;

create or replace function reset_demo() returns void language sql security definer set search_path = public as $$
  truncate messages, approvals, tasks, activity, guides, interviews, searches, lessons, placements, installments, deposits;
$$;
