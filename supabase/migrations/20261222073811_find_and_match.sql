-- Finding people and matching openings, by the same approval rules.

create table profiles (
  id text primary key,
  name text not null,
  title text not null,
  company text not null,
  city text not null,
  months_in_role int not null,
  sells_to text not null,
  about text not null,
  known_why text,
  invented boolean not null default true check (invented)
);

create table openings (
  id text primary key,
  title text not null,
  company text not null,
  city text not null,
  remote boolean not null,
  base_min int not null,
  base_max int not null check (base_max >= base_min),
  stage text not null,
  family text not null,
  travel_percent int not null,
  source text not null
);

/** What a candidate said they want. An empty column means nobody has asked yet. */
create table wants (
  person_id text primary key references people,
  city text not null,
  family text not null,
  min_base int,
  stages text[],
  max_travel_percent int
);

create table searches (
  id text primary key,
  summary text not null,
  created_at timestamptz not null default now()
);

alter table messages add column batch text;
update messages set batch = dedupe_key;
alter table messages alter column batch set not null;
create index on messages (batch);
alter table messages drop constraint messages_channel_check;
alter table messages add constraint messages_channel_check check (channel in ('email', 'recruiter site'));

alter table profiles enable row level security;
alter table openings enable row level security;
alter table wants enable row level security;
alter table searches enable row level security;
revoke all on profiles, openings, wants, searches from anon, authenticated, service_role;
grant select, insert, update on profiles, openings, wants to service_role;
grant select, insert on searches to service_role;

/** Clears what the demo did and keeps the invented world, so it can be shown again. */
create function reset_demo() returns void language sql security definer set search_path = public as $$
  truncate messages, approvals, tasks, activity, guides, interviews, searches;
$$;
revoke execute on function reset_demo() from public, anon, authenticated;
grant execute on function reset_demo() to service_role;
