-- Presenting a candidate, and learning from a client's no.

-- Things a candidate said in confidence. They are never given to Claude for anything a client reads.
alter table quotes add column private boolean not null default false;
update quotes set private = true where id in ('c4', 'c5', 'c8');

insert into sources (id, title, happened_on) values ('client-no', 'Email from Priya Raman', '2027-01-20') on conflict (id) do nothing;
insert into quotes (id, source_id, at, who, body) values
  ('n1', 'client-no', '1', 'Priya Raman', 'We liked Maya a lot, but we are not going ahead with her.'),
  ('n2', 'client-no', '2', 'Priya Raman', 'We now think this person needs to have worked on scheduling software before.'),
  ('n3', 'client-no', '3', 'Priya Raman', 'Honestly, one of us also felt she was a bit intense.'),
  ('n4', 'client-no', '4', 'Priya Raman', 'Please keep looking for us. The outbound side was exactly right.')
on conflict (id) do nothing;

alter table searches add column lesson jsonb;

/** What a client's decision taught the desk. Later searches read these. */
create table lessons (
  id text primary key,
  opening_id text not null references openings,
  body text not null,
  quote_id text not null references quotes,
  created_at timestamptz not null default now()
);
create index on lessons (opening_id);
create index on lessons (quote_id);
alter table lessons enable row level security;
revoke all on lessons from anon, authenticated, service_role;
grant select, insert on lessons to service_role;

create or replace function reset_demo() returns void language sql security definer set search_path = public as $$
  truncate messages, approvals, tasks, activity, guides, interviews, searches, lessons;
$$;
