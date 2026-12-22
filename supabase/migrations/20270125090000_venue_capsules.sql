-- Zaman kapsülü (deneme özelliği `time_capsule`; docs/SPEC_V4.md §4.AK, docs/decisions/zaman-kapsulu.md;
-- the owner's decision, 22 Aralık): a person leaves a confession, a question or a prediction at a
-- venue; people who come after them open it and answer. No name, nick, photo or capsule look goes
-- with a capsule or an answer, to anyone.
--
-- Reads and writes go through the venue-capsule Edge Function (service role); the rows reach no
-- client (no policy, no grant). Numbers come from pure/timeCapsule.ts as parameters.
--
-- Privacy (rules 4 and 5):
-- - A capsule opens only to a check-in that began after its writer's own check-in ended, never to
--   someone who was there with its writer on that visit (checking in again does not help), and not to
--   a check-in begun while its writer is there again: it never says that someone just got up.
-- - Times leave the server as whole days in Türkiye, never as an hour.
-- - Being nameless is a third identity: a block made from a capsule or an answer has its own scope
--   ('capsule'). It hides that person's capsules and answers only; their nick's and their profile's
--   messages stay (seeing them vanish would name the writer). It closes contact like a block on an
--   anonymous identity: an existing friendship and its DM stay. The other way round, a block on a
--   nick or a profile hides no capsule.
-- - The writer of a capsule gets its answers and never who wrote them; a hidden, reported or blocked
--   answer is simply not in the list.
--
-- Lock order (rule 10): table_sessions → venue_capsule_rate → venue_capsules → venue_capsule_opens →
-- venue_capsule_answers → venue_capsule_reports → reports. The daily delete picks its rows with
-- skip locked.

-- 1. Tables ---------------------------------------------------------------------------------------
create table public.venue_capsules (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  -- The check-in it was written at: it is sealed until that ends. A capsule goes long before its
  -- check-in is deleted (30 days, 90 days).
  session_id uuid not null references public.table_sessions (id) on delete cascade,
  author_user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('confession', 'question', 'prediction')),
  body text not null check (char_length(body) between 1 and 200),
  -- The app's own id for this capsule: sent again, it is the same capsule.
  client_id uuid not null,
  created_at timestamptz not null default now(),
  hidden_at timestamptz,
  unique (author_user_id, client_id)
);

create index venue_capsules_venue_idx on public.venue_capsules (venue_id, created_at);
create index venue_capsules_session_idx on public.venue_capsules (session_id);
create index venue_capsules_created_idx on public.venue_capsules (created_at);

alter table public.venue_capsules enable row level security;
revoke all on table public.venue_capsules from anon, authenticated;

-- Who was shown which capsule, and who broke its seal: only its reader may answer, an unopened one
-- comes first, and one once shown goes on waiting whatever its writer does.
create table public.venue_capsule_opens (
  capsule_id uuid not null references public.venue_capsules (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  opened_at timestamptz,
  primary key (capsule_id, user_id)
);

create index venue_capsule_opens_user_idx on public.venue_capsule_opens (user_id);

alter table public.venue_capsule_opens enable row level security;
revoke all on table public.venue_capsule_opens from anon, authenticated;

create table public.venue_capsule_answers (
  id uuid primary key default gen_random_uuid(),
  capsule_id uuid not null references public.venue_capsules (id) on delete cascade,
  author_user_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 200),
  created_at timestamptz not null default now(),
  -- The capsule's writer has read it.
  seen boolean not null default false,
  -- Taken back: gone for everyone, its writer does not answer the same capsule again.
  deleted_at timestamptz,
  hidden_at timestamptz,
  unique (capsule_id, author_user_id)
);

create index venue_capsule_answers_author_idx
  on public.venue_capsule_answers (author_user_id);

alter table public.venue_capsule_answers enable row level security;
revoke all on table public.venue_capsule_answers from anon, authenticated;

-- One report per reporter per capsule or answer; what a person reported is gone for them.
create table public.venue_capsule_reports (
  id uuid primary key default gen_random_uuid(),
  capsule_id uuid not null references public.venue_capsules (id) on delete cascade,
  answer_id uuid references public.venue_capsule_answers (id) on delete cascade,
  reporter_user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique nulls not distinct (capsule_id, answer_id, reporter_user_id)
);

create index venue_capsule_reports_answer_idx on public.venue_capsule_reports (answer_id);
create index venue_capsule_reports_reporter_idx on public.venue_capsule_reports (reporter_user_id);

alter table public.venue_capsule_reports enable row level security;
revoke all on table public.venue_capsule_reports from anon, authenticated;

-- How many capsules and answers one person sent in the running day: counted apart, so taking one back
-- gives no new right.
create table public.venue_capsule_rate (
  user_id uuid primary key references auth.users (id) on delete cascade,
  window_started_at timestamptz not null default now(),
  capsules integer not null default 0,
  answers integer not null default 0
);

alter table public.venue_capsule_rate enable row level security;
revoke all on table public.venue_capsule_rate from anon, authenticated;

-- Who was where together (waiting_capsules).
create index table_sessions_user_created_idx on public.table_sessions (user_id, created_at);

-- A report keeps its copy after the capsule's end.
alter table public.reports drop constraint reports_target_type_check;
alter table public.reports
  add constraint reports_target_type_check
    check (target_type in (
      'room', 'dm', 'profile', 'history', 'venue_chat', 'room_message', 'kibrit_paper',
      'district_chat', 'venue_post', 'venue_capsule', 'venue_capsule_answer'
    )),
  add column venue_capsule_id uuid references public.venue_capsules (id) on delete set null,
  add column venue_capsule_answer_id uuid
    references public.venue_capsule_answers (id) on delete set null;

create index reports_venue_capsule_id_idx on public.reports (venue_capsule_id);
create index reports_venue_capsule_answer_id_idx on public.reports (venue_capsule_answer_id);

-- 2. The nameless identity's block ----------------------------------------------------------------
alter table public.blocks drop constraint blocks_scope_check;
alter table public.blocks
  add constraint blocks_scope_check
    check (scope in ('account', 'anonymous', 'profiled', 'capsule'));

-- Contact, as 20270105090000 has it; a block from a capsule leaves an existing friendship alone too
-- (ending it would name the writer).
create or replace function private.is_blocked_between(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks
    where ((blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
      and (scope not in ('anonymous', 'capsule') or not private.are_friends(a, b))
  );
$$;

-- 3. Helpers --------------------------------------------------------------------------------------
create function private.capsule_block_hides(viewer uuid, author uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks b
    where b.blocker_id = viewer and b.blocked_id = author and b.scope in ('account', 'capsule')
  );
$$;

revoke all on function private.capsule_block_hides(uuid, uuid) from public, anon, authenticated;

-- Whole days in Türkiye since then: 0 is today.
create function private.days_ago(at_time timestamptz)
returns integer
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Istanbul')::date
    - (at_time at time zone 'Europe/Istanbul')::date;
$$;

revoke all on function private.days_ago(timestamptz) from public, anon, authenticated;

-- A capsule this person may read now, whether or not it still takes answers: young enough, not
-- hidden, not theirs, not reported by them, its writer not blocked here.
create function private.readable_capsule(target_user_id uuid, target_capsule_id uuid, keep_days integer)
returns public.venue_capsules
language sql
stable
security definer
set search_path = ''
as $$
  select c.* from public.venue_capsules c
  where c.id = target_capsule_id
    and c.author_user_id <> target_user_id
    and c.hidden_at is null
    and c.created_at > now() - make_interval(days => keep_days)
    and not private.capsule_block_hides(target_user_id, c.author_user_id)
    and not exists (
      select 1 from public.venue_capsule_reports r
      where r.capsule_id = c.id and r.answer_id is null and r.reporter_user_id = target_user_id
    );
$$;

revoke all on function private.readable_capsule(uuid, uuid, integer)
  from public, anon, authenticated;

-- The capsules waiting for this check-in, the next one first: never opened by this person, then the
-- least answered, then the oldest. Its writer's check-in ended before this one began. One this person
-- was already shown goes on waiting whatever its writer does (its vanishing would say they are
-- back); any other waits only if
-- - the two were never at the venue together on the writer's visit (their check-ins there within a
--   day of the capsule, renewed ones too), and
-- - its writer was not there again as this check-in began.
create function private.waiting_capsules(
  ts public.table_sessions,
  keep_days integer,
  max_answers integer
)
returns setof public.venue_capsules
language sql
stable
security definer
set search_path = ''
as $$
  select c.* from public.venue_capsules c
  join public.table_sessions w on w.id = c.session_id
  cross join lateral (
    select count(*) > 0 as shown, count(o.opened_at) > 0 as opened
    from public.venue_capsule_opens o
    where o.capsule_id = c.id and o.user_id = ts.user_id
  ) known
  cross join lateral (
    select count(*) as total,
      coalesce(bool_or(a.author_user_id = ts.user_id), false) as mine
    from public.venue_capsule_answers a
    where a.capsule_id = c.id
  ) answers
  where c.venue_id in (select private.venue_chat_venues(ts.venue_id))
    and (private.readable_capsule(ts.user_id, c.id, keep_days)).id is not null
    and least(coalesce(w.ended_at, w.expires_at), w.expires_at) <= ts.created_at
    and not answers.mine
    and answers.total < max_answers
    and (known.shown or not exists (
      select 1 from public.table_sessions theirs
      where theirs.user_id = c.author_user_id
        and theirs.venue_id in (select private.venue_chat_venues(ts.venue_id))
        and least(coalesce(theirs.ended_at, theirs.expires_at), theirs.expires_at)
          > c.created_at - interval '1 day'
        and (
          (
            theirs.created_at <= ts.created_at
            and least(coalesce(theirs.ended_at, theirs.expires_at), theirs.expires_at)
              > ts.created_at
          )
          or (
            theirs.created_at < c.created_at + interval '1 day'
            and exists (
              select 1 from public.table_sessions own
              where own.user_id = ts.user_id
                and own.venue_id in (select private.venue_chat_venues(ts.venue_id))
                and own.created_at
                  < least(coalesce(theirs.ended_at, theirs.expires_at), theirs.expires_at)
                and least(coalesce(own.ended_at, own.expires_at), own.expires_at)
                  > theirs.created_at
            )
          )
        )
    ))
  order by
    known.opened,
    answers.total, c.created_at, c.id;
$$;

revoke all on function private.waiting_capsules(public.table_sessions, integer, integer)
  from public, anon, authenticated;

-- The person's counter, locked, its day begun anew once it is over.
create function private.lock_capsule_rate(target_user_id uuid)
returns public.venue_capsule_rate
language sql
security definer
set search_path = ''
as $$
  insert into public.venue_capsule_rate as r (user_id) values (target_user_id)
  on conflict (user_id) do update set
    window_started_at = case when r.window_started_at <= now() - interval '1 day'
      then now() else r.window_started_at end,
    capsules = case when r.window_started_at <= now() - interval '1 day' then 0 else r.capsules end,
    answers = case when r.window_started_at <= now() - interval '1 day' then 0 else r.answers end
  returning r.*;
$$;

revoke all on function private.lock_capsule_rate(uuid) from public, anon, authenticated;

-- 4. Leave and open (service role) ----------------------------------------------------------------
-- The body is trimmed and filtered in the Edge Function (pure/timeCapsule.ts).
create function public.venue_capsule_leave(
  target_user_id uuid,
  target_venue_id uuid,
  new_kind text,
  new_body text,
  new_client_id uuid,
  keep_days integer,
  max_live integer,
  max_daily integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  ts public.table_sessions;
  prior public.venue_capsules;
  rate public.venue_capsule_rate;
  live integer;
  made uuid;
begin
  select * into ts from public.table_sessions s
  where s.user_id = target_user_id and s.venue_id = target_venue_id
    and s.status = 'active' and s.expires_at > now()
  for no key update;
  if ts.id is null then
    raise exception using errcode = 'P0001', message = 'no_active_table';
  end if;

  -- Sent before (its answer lost): the same capsule. Read after the check-in's lock.
  select * into prior from public.venue_capsules c
  where c.author_user_id = target_user_id and c.client_id = new_client_id;
  if prior.id is not null then
    if prior.session_id <> ts.id or prior.body <> new_body or prior.kind <> new_kind then
      raise exception using errcode = 'P0001', message = 'client_id_reused';
    end if;
    return prior.id;
  end if;

  rate := private.lock_capsule_rate(target_user_id);
  select count(*) into live from public.venue_capsules c
  where c.author_user_id = target_user_id
    and c.created_at > now() - make_interval(days => keep_days);
  if live >= max_live or rate.capsules >= max_daily then
    raise exception using errcode = 'P0001', message = 'rate_limited';
  end if;

  insert into public.venue_capsules
    (venue_id, session_id, author_user_id, kind, body, client_id)
  values (target_venue_id, ts.id, target_user_id, new_kind, new_body, new_client_id)
  returning id into made;
  update public.venue_capsule_rate r set capsules = r.capsules + 1
  where r.user_id = target_user_id;
  return made;
end;
$$;

-- The next capsule waiting at the venue: its id, kind and age, not its words. No row without a live
-- check-in there or with nothing waiting.
-- What it shows it writes down (waiting_capsules); the same call again shows the same.
create function public.venue_capsule_waiting(
  target_user_id uuid,
  target_venue_id uuid,
  keep_days integer,
  max_answers integer
)
returns table (id uuid, kind text, days_ago integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.venue_capsules;
begin
  select w.* into c
  from public.table_sessions s
  cross join lateral private.waiting_capsules(s, keep_days, max_answers) w
  where s.user_id = target_user_id and s.venue_id = target_venue_id
    and s.status = 'active' and s.expires_at > now()
  limit 1;
  if c.id is null then
    return;
  end if;
  if not exists (
    select 1 from public.venue_capsule_opens o
    where o.capsule_id = c.id and o.user_id = target_user_id
  ) then
    -- Taken back in this very moment: nothing to show.
    perform 1 from public.venue_capsules x where x.id = c.id for key share;
    if not found then
      return;
    end if;
    insert into public.venue_capsule_opens (capsule_id, user_id)
    values (c.id, target_user_id)
    on conflict do nothing;
  end if;
  return query select c.id, c.kind, private.days_ago(c.created_at);
end;
$$;

-- Breaks the seal: the words of one waiting capsule. The same call again reads the same.
create function public.venue_capsule_open(
  target_user_id uuid,
  target_capsule_id uuid,
  keep_days integer,
  max_answers integer
)
returns table (id uuid, kind text, body text, days_ago integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  ts public.table_sessions;
  c public.venue_capsules;
begin
  select * into ts from public.table_sessions s
  where s.user_id = target_user_id and s.status = 'active' and s.expires_at > now()
  for no key update;
  if ts.id is null then
    raise exception using errcode = 'P0001', message = 'no_active_table';
  end if;
  -- Its writer taking it back meanwhile waits, or is seen here.
  perform 1 from public.venue_capsules x where x.id = target_capsule_id for key share;
  select w.* into c from private.waiting_capsules(ts, keep_days, max_answers) w
  where w.id = target_capsule_id;
  if c.id is null then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  insert into public.venue_capsule_opens as o (capsule_id, user_id, opened_at)
  values (c.id, target_user_id, now())
  on conflict (capsule_id, user_id) do update set opened_at = coalesce(o.opened_at, now());
  return query select c.id, c.kind, c.body, private.days_ago(c.created_at);
end;
$$;

-- The one answer of a person who opened it. The same words again are the same answer; other words
-- are not written (client_id_reused). A capsule that filled up meanwhile is not_found.
create function public.venue_capsule_answer(
  target_user_id uuid,
  target_capsule_id uuid,
  new_body text,
  keep_days integer,
  max_answers integer,
  max_daily integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ts public.table_sessions;
  c public.venue_capsules;
  prior public.venue_capsule_answers;
  rate public.venue_capsule_rate;
begin
  select * into ts from public.table_sessions s
  where s.user_id = target_user_id and s.status = 'active' and s.expires_at > now()
  for no key update;
  if ts.id is null then
    raise exception using errcode = 'P0001', message = 'no_active_table';
  end if;
  rate := private.lock_capsule_rate(target_user_id);
  -- Two people taking the last place wait here.
  perform 1 from public.venue_capsules x where x.id = target_capsule_id for no key update;

  select * into prior from public.venue_capsule_answers a
  where a.capsule_id = target_capsule_id and a.author_user_id = target_user_id;
  if prior.id is not null then
    if prior.body <> new_body or prior.deleted_at is not null then
      raise exception using errcode = 'P0001', message = 'client_id_reused';
    end if;
    return;
  end if;

  select w.* into c from private.waiting_capsules(ts, keep_days, max_answers) w
  where w.id = target_capsule_id;
  if c.id is null or not exists (
    select 1 from public.venue_capsule_opens o
    where o.capsule_id = c.id and o.user_id = target_user_id and o.opened_at is not null
  ) then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  if rate.answers >= max_daily then
    raise exception using errcode = 'P0001', message = 'rate_limited';
  end if;
  insert into public.venue_capsule_answers (capsule_id, author_user_id, body)
  values (c.id, target_user_id, new_body);
  update public.venue_capsule_rate r set answers = r.answers + 1
  where r.user_id = target_user_id;
end;
$$;

-- 5. Read (service role) --------------------------------------------------------------------------
-- The answers one person may read: the capsule's writer, or someone who answered it. Newest first.
create function public.venue_capsule_answers_for(
  target_user_id uuid,
  target_capsule_id uuid,
  keep_days integer
)
returns table (id uuid, body text, days_ago integer, from_me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.body, private.days_ago(a.created_at), a.author_user_id = target_user_id
  from public.venue_capsule_answers a
  join public.venue_capsules c on c.id = a.capsule_id
  where c.id = target_capsule_id
    and c.created_at > now() - make_interval(days => keep_days)
    and (
      c.author_user_id = target_user_id
      or (
        (private.readable_capsule(target_user_id, c.id, keep_days)).id is not null
        and exists (
          select 1 from public.venue_capsule_answers own
          where own.capsule_id = c.id and own.author_user_id = target_user_id
        )
      )
    )
    and a.deleted_at is null
    and (a.hidden_at is null or a.author_user_id = target_user_id)
    and not private.capsule_block_hides(target_user_id, a.author_user_id)
    and not exists (
      select 1 from public.venue_capsule_reports r
      where r.answer_id = a.id and r.reporter_user_id = target_user_id
    )
  order by a.created_at desc, a.id;
$$;

-- The caller's own capsules, newest first, with the venue's name (only their writer reads it, rule
-- 4), the count of answers they may read and how many of those came since they last looked. Sealed
-- while the check-in it was written at goes on. No check-in needed.
create function public.venue_capsules_mine(target_user_id uuid, keep_days integer)
returns table (
  id uuid,
  kind text,
  body text,
  venue_name text,
  days_ago integer,
  sealed boolean,
  answers integer,
  fresh integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.kind, c.body, v.name, private.days_ago(c.created_at),
    s.status = 'active' and s.expires_at > now(),
    seen.total, seen.fresh
  from public.venue_capsules c
  join public.venues v on v.id = c.venue_id
  join public.table_sessions s on s.id = c.session_id
  cross join lateral (
    select count(*)::integer as total,
      (count(*) filter (where not a.seen))::integer as fresh
    from public.venue_capsule_answers a
    where a.capsule_id = c.id and a.deleted_at is null and a.hidden_at is null
      and not private.capsule_block_hides(target_user_id, a.author_user_id)
      and not exists (
        select 1 from public.venue_capsule_reports r
        where r.answer_id = a.id and r.reporter_user_id = target_user_id
      )
  ) seen
  where c.author_user_id = target_user_id
    and c.created_at > now() - make_interval(days => keep_days)
  order by c.created_at desc, c.id;
$$;

-- The writer read these answers; one that arrived while they were being read stays new.
create function public.venue_capsule_seen(
  target_user_id uuid,
  target_capsule_id uuid,
  answer_ids uuid[]
)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.venue_capsule_answers a set seen = true
  where a.id in (
    select x.id from public.venue_capsule_answers x
    join public.venue_capsules c on c.id = x.capsule_id
    where c.id = target_capsule_id and c.author_user_id = target_user_id
      and x.id = any (answer_ids) and not x.seen
    order by x.id
    for no key update of x
  );
$$;

-- 6. Take back, report, block (service role) ------------------------------------------------------
-- The caller's own capsule, gone with its answers (a report keeps its copy).
create function public.venue_capsule_delete(target_user_id uuid, target_capsule_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.venue_capsules c
  where c.id = target_capsule_id and c.author_user_id = target_user_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
end;
$$;

create function public.venue_capsule_answer_delete(target_user_id uuid, target_answer_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.venue_capsule_answers a set deleted_at = now()
  where a.id = target_answer_id and a.author_user_id = target_user_id and a.deleted_at is null;
  if not found then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
end;
$$;

-- Another's capsule the caller opened, or (with an answer) an answer the caller may read; no row
-- otherwise.
create function private.capsule_target(
  target_user_id uuid,
  target_capsule_id uuid,
  target_answer_id uuid,
  keep_days integer
)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when target_answer_id is null then (
      select c.author_user_id
      from private.readable_capsule(target_user_id, target_capsule_id, keep_days) c
      where exists (
        select 1 from public.venue_capsule_opens o
        where o.capsule_id = c.id and o.user_id = target_user_id and o.opened_at is not null
      )
    )
    else (
      select a.author_user_id from public.venue_capsule_answers a
      where a.id = target_answer_id and a.author_user_id <> target_user_id
        and exists (
          select 1
          from public.venue_capsule_answers_for(target_user_id, target_capsule_id, keep_days) f
          where f.id = a.id
        )
    )
  end;
$$;

revoke all on function private.capsule_target(uuid, uuid, uuid, integer)
  from public, anon, authenticated;

-- A report of a capsule, or of one answer on it. The copy holds the capsule and, for an answer, that
-- answer, each with its day only; no name (there was none). The answer is the same whatever happened. Enough different
-- reporters hide it from everyone but its writer.
create function public.safety_report_venue_capsule(
  target_user_id uuid,
  target_capsule_id uuid,
  new_reason text,
  keep_days integer,
  hide_after integer,
  target_answer_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  author uuid;
  c public.venue_capsules;
  a public.venue_capsule_answers;
  added integer;
  reporters integer;
begin
  author := private.capsule_target(target_user_id, target_capsule_id, target_answer_id, keep_days);
  if author is null then
    return;
  end if;
  select * into c from public.venue_capsules x where x.id = target_capsule_id for no key update;
  if c.id is null then
    return;
  end if;
  if target_answer_id is not null then
    select * into a from public.venue_capsule_answers x
    where x.id = target_answer_id and x.capsule_id = c.id
    for no key update;
    if a.id is null then
      return;
    end if;
  end if;

  insert into public.venue_capsule_reports (capsule_id, answer_id, reporter_user_id)
  values (c.id, target_answer_id, target_user_id)
  on conflict do nothing;
  get diagnostics added = row_count;
  if added = 0 then
    return;
  end if;

  insert into public.reports (reporter_id, reported_user_id, reason, target_type,
                              venue_capsule_id, venue_capsule_answer_id, messages_snapshot)
  values (
    target_user_id, author, new_reason,
    case when target_answer_id is null then 'venue_capsule' else 'venue_capsule_answer' end,
    c.id, target_answer_id,
    jsonb_build_array(jsonb_build_object(
      'body', c.body, 'kind', c.kind, 'day', (c.created_at at time zone 'Europe/Istanbul')::date,
      'reported', target_answer_id is null
    )) || case when target_answer_id is null then '[]'::jsonb else
      jsonb_build_array(jsonb_build_object(
        'body', a.body, 'day', (a.created_at at time zone 'Europe/Istanbul')::date,
        'reported', true
      )) end
  );

  select count(*) into reporters from public.venue_capsule_reports r
  where r.capsule_id = c.id and r.answer_id is not distinct from target_answer_id;
  if reporters >= hide_after then
    if target_answer_id is null then
      update public.venue_capsules x set hidden_at = now()
      where x.id = c.id and x.hidden_at is null;
    else
      update public.venue_capsule_answers x set hidden_at = now()
      where x.id = a.id and x.hidden_at is null;
    end if;
  end if;
end;
$$;

-- The nameless writer of a capsule or an answer, blocked as such. `label` names the row in
-- Engellenenler; it says nothing about the person.
create function public.safety_block_venue_capsule(
  target_user_id uuid,
  target_capsule_id uuid,
  label text,
  keep_days integer,
  target_answer_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  author uuid;
begin
  author := private.capsule_target(target_user_id, target_capsule_id, target_answer_id, keep_days);
  if author is null then
    return;
  end if;
  insert into public.blocks (blocker_id, blocked_id, blocked_alias, scope)
  values (target_user_id, author, label, 'capsule')
  on conflict (blocker_id, blocked_id, scope) do nothing;
end;
$$;

-- 7. Moderation (§4.AF): the moderator's hide knows the two new kinds --------------------------------
create or replace function public.moderation_hide(
  target_user_id uuid,
  target_kind text,
  target_id uuid,
  target_report_id uuid default null,
  new_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  place uuid;
  closed integer;
begin
  perform private.require_moderator(target_user_id);
  if target_kind not in (
    'venue_post', 'venue_chat', 'district_chat', 'venue_capsule', 'venue_capsule_answer'
  ) then
    raise exception using errcode = 'P0001', message = 'bad_request';
  end if;

  -- A report given with the hide must be about this very row.
  if target_report_id is not null and not exists (
    select 1 from public.reports r
    where r.id = target_report_id and (
      (target_kind = 'venue_post' and r.venue_post_id = target_id)
      or (target_kind = 'venue_chat' and r.venue_chat_message_id = target_id)
      or (target_kind = 'district_chat' and r.district_chat_message_id = target_id)
      or (target_kind = 'venue_capsule' and r.venue_capsule_id = target_id
        and r.target_type = 'venue_capsule')
      or (target_kind = 'venue_capsule_answer' and r.venue_capsule_answer_id = target_id)
    )
  ) then
    raise exception using errcode = 'P0001', message = 'bad_request';
  end if;

  if target_kind = 'venue_post' then
    update public.venue_posts set hidden_at = now()
    where id = target_id and hidden_at is null and deleted_at is null
    returning venue_id into place;
  elsif target_kind = 'venue_chat' then
    update public.venue_chat_messages set hidden_at = now()
    where id = target_id and hidden_at is null
    returning venue_id into place;
  elsif target_kind = 'district_chat' then
    update public.district_chat_messages set hidden_at = now()
    where id = target_id and hidden_at is null
    returning room_id into place;
  elsif target_kind = 'venue_capsule' then
    update public.venue_capsules set hidden_at = now()
    where id = target_id and hidden_at is null
    returning venue_id into place;
  else
    update public.venue_capsule_answers set hidden_at = now()
    where id = target_id and hidden_at is null and deleted_at is null
    returning capsule_id into place;
  end if;

  -- The open reports on the row, locked in id order, then closed.
  perform 1 from public.reports r
  where r.status = 'open' and (
      (target_kind = 'venue_post' and r.venue_post_id = target_id)
      or (target_kind = 'venue_chat' and r.venue_chat_message_id = target_id)
      or (target_kind = 'district_chat' and r.district_chat_message_id = target_id)
      or (target_kind = 'venue_capsule' and r.venue_capsule_id = target_id
        and r.target_type = 'venue_capsule')
      or (target_kind = 'venue_capsule_answer' and r.venue_capsule_answer_id = target_id)
    )
  order by r.id
  for update;
  update public.reports r set status = 'reviewed'
  where r.status = 'open' and (
      (target_kind = 'venue_post' and r.venue_post_id = target_id)
      or (target_kind = 'venue_chat' and r.venue_chat_message_id = target_id)
      or (target_kind = 'district_chat' and r.district_chat_message_id = target_id)
      or (target_kind = 'venue_capsule' and r.venue_capsule_id = target_id
        and r.target_type = 'venue_capsule')
      or (target_kind = 'venue_capsule_answer' and r.venue_capsule_answer_id = target_id)
    );
  get diagnostics closed = row_count;

  -- Logged whenever something changed: the row was hidden or a report on it was closed (a row
  -- already hidden by reports still has its reports closed, on the record).
  if place is not null or closed > 0 then
    insert into public.moderation_actions (moderator_id, action, target_type, target_id, report_id, note)
    values (target_user_id, 'hide', target_kind, target_id, target_report_id, new_note);
  end if;
  return place;
end;
$$;

-- 8. Clean-up -------------------------------------------------------------------------------------
-- A capsule goes with its opens, answers and report marks after its 30 days (reports keep their own
-- copy for theirs).
create function private.delete_old_venue_capsules(keep_days integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted integer;
begin
  delete from public.venue_capsules
  where id in (
    select x.id from public.venue_capsules x
    where x.created_at <= now() - make_interval(days => keep_days)
    for update skip locked
  );
  get diagnostics deleted = row_count;
  return deleted;
end;
$$;

revoke all on function private.delete_old_venue_capsules(integer) from public, anon, authenticated;

select cron.schedule(
  'delete-old-venue-capsules', '31 * * * *', 'select private.delete_old_venue_capsules(30)'
);

-- 9. Grants: service role only ---------------------------------------------------------------------
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.venue_capsule_leave(uuid, uuid, text, text, uuid, integer, integer, integer)',
    'public.venue_capsule_waiting(uuid, uuid, integer, integer)',
    'public.venue_capsule_open(uuid, uuid, integer, integer)',
    'public.venue_capsule_answer(uuid, uuid, text, integer, integer, integer)',
    'public.venue_capsule_answers_for(uuid, uuid, integer)',
    'public.venue_capsules_mine(uuid, integer)',
    'public.venue_capsule_seen(uuid, uuid, uuid[])',
    'public.venue_capsule_delete(uuid, uuid)',
    'public.venue_capsule_answer_delete(uuid, uuid)',
    'public.safety_report_venue_capsule(uuid, uuid, text, integer, integer, uuid)',
    'public.safety_block_venue_capsule(uuid, uuid, text, integer, uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;
