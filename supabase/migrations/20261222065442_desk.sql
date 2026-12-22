-- The desk's tables and the rules nobody can skip, the worker included.
-- Only the server key can reach any of this. There are no policies for browser keys.

create table sources (
  id text primary key,
  title text not null,
  happened_on date not null
);

create table quotes (
  id text primary key,
  source_id text not null references sources,
  at text not null,
  who text not null,
  body text not null
);

create table companies (id text primary key, name text not null unique);

create table people (
  id text primary key,
  name text not null,
  company_id text references companies,
  invented boolean not null default true check (invented)
);

create table roles (
  id text primary key,
  company_id text not null references companies,
  title text not null,
  city text not null
);

create table interviews (
  id uuid primary key default gen_random_uuid(),
  calendar_event_id text not null unique,
  person_id text not null references people,
  role_id text not null references roles,
  interviewer_id text not null references people,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  place text not null
);

create table guides (
  interview_id uuid primary key references interviews on delete cascade,
  content jsonb not null,
  model text not null,
  created_at timestamptz not null default now()
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text not null unique,
  recipient_id text not null references people,
  channel text not null check (channel in ('email')),
  subject text not null,
  body text not null,
  status text not null default 'draft' check (status in ('draft', 'sending', 'sent', 'unknown')),
  proof text,
  resume_url text,
  -- A fingerprint of everything the recipient would see.
  fingerprint text not null generated always as
    (md5(recipient_id || chr(31) || channel || chr(31) || subject || chr(31) || body)) stored,
  created_at timestamptz not null default now(),
  check (status <> 'sent' or length(trim(coalesce(proof, ''))) > 0)
);

create table approvals (
  message_id uuid primary key references messages on delete cascade,
  fingerprint text not null,
  approved_by text not null,
  approved_at timestamptz not null default now()
);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text not null unique,
  title text not null,
  owner text not null check (owner in ('claude', 'person')),
  due date,
  status text not null default 'open' check (status in ('open', 'done')),
  proof text,
  constraint done_needs_proof check (status <> 'done' or length(trim(coalesce(proof, ''))) > 0)
);

create table activity (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor text not null check (actor in ('outside', 'code', 'claude', 'person')),
  what text not null
);

create index on quotes (source_id);
create index on people (company_id);
create index on roles (company_id);
create index on interviews (person_id);
create index on interviews (role_id);
create index on interviews (interviewer_id);
create index on messages (recipient_id);

create function guard_message() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then raise exception 'A message starts as a draft.'; end if;
    return new;
  end if;
  if old.status <> 'draft' and
     (new.recipient_id, new.channel, new.subject, new.body) is distinct from
     (old.recipient_id, old.channel, old.subject, old.body) then
    raise exception 'A message cannot change once it is on its way.';
  end if;
  if new.status is distinct from old.status then
    if old.status = 'draft' and new.status = 'sending' then
      if not exists (select 1 from approvals a where a.message_id = new.id) then
        raise exception 'Nobody has approved this message.';
      end if;
      -- Hashed again here: generated columns are not filled in yet when this trigger runs.
      if not exists (
        select 1 from approvals a where a.message_id = new.id and a.fingerprint =
          md5(new.recipient_id || chr(31) || new.channel || chr(31) || new.subject || chr(31) || new.body)
      ) then
        raise exception 'The text changed after it was approved.';
      end if;
    elsif not (old.status = 'sending' and new.status in ('sent', 'unknown'))
      and not (old.status = 'unknown' and new.status = 'sent') then
      raise exception 'A message cannot go from % to %.', old.status, new.status;
    end if;
  end if;
  return new;
end $$;

create trigger guard_message before insert or update on messages for each row execute function guard_message();

/** Approves the exact text the person saw, and nothing newer. */
create function approve_message(p_message uuid, p_fingerprint text, p_by text) returns void
language plpgsql set search_path = public as $$
begin
  perform 1 from messages where id = p_message and status = 'draft' and fingerprint = p_fingerprint for update;
  if not found then raise exception 'That is not the current draft. Look at it again.'; end if;
  insert into approvals (message_id, fingerprint, approved_by) values (p_message, p_fingerprint, p_by)
  on conflict (message_id) do update
    set fingerprint = excluded.fingerprint, approved_by = excluded.approved_by, approved_at = now();
end $$;

/** Hands a message to exactly one sender. A second caller gets nothing back. */
create function claim_message(p_message uuid) returns setof messages
language sql set search_path = public as $$
  update messages set status = 'sending' where id = p_message and status = 'draft' returning *;
$$;

do $$
declare t text;
begin
  foreach t in array array['sources','quotes','companies','people','roles','interviews','guides','messages','approvals','tasks','activity'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- Browser keys get nothing at all. The server key gets what the worker needs and cannot forge an approval row.
revoke all on all tables in schema public from anon, authenticated, service_role;
revoke execute on function guard_message(), approve_message(uuid, text, text), claim_message(uuid) from public, anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;
revoke insert, update on approvals from service_role;
alter function approve_message(uuid, text, text) security definer;
grant execute on function approve_message(uuid, text, text), claim_message(uuid) to service_role;
