-- Usernames (docs/SPEC_V4.md §4.AN; the owner's call, 30 Aralık).
--
-- - A name is optional. Only its owner and the owner's friends ever read it; no other answer, table,
--   chat, feed or Realtime payload carries it, and none puts it beside the anonymous nick (rule 4).
-- - It is found only by its whole text, a limited number of times a day. An unknown name, a switched
--   off one and a named block answer alike.
-- - A find gives the finder a random reference (username_finds.ref), good for a day; a friend request
--   is asked with it. The name itself asks nothing, or requests would be a way around the limit.
-- - A block of an anonymous identity does not hide the name: "not found" would say whose nick it is.
--   The request is swallowed instead, like everywhere (private.is_blocked_between).
-- - A name that is left (changed, or its account deleted) is held for 30 days, tied to nobody.

create table private.usernames (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  -- username.ts writes it: lower case ASCII letters, digits, underscore, single dots inside.
  name text not null unique check (name ~ '^[a-z0-9_]+(\.[a-z0-9_]+)*$' and length(name) <= 20),
  findable boolean not null default true,
  changed_at timestamptz not null default now()
);

create table private.username_holds (
  name text primary key,
  held_until timestamptz not null
);

create table private.username_finds (
  ref uuid primary key default gen_random_uuid(),
  viewer_id uuid not null references public.profiles (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  found_at timestamptz not null default now()
);
create index username_finds_viewer_idx on private.username_finds (viewer_id);
create index username_finds_owner_idx on private.username_finds (owner_id);

create table private.username_rate (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('find', 'check')),
  window_started_at timestamptz not null default now(),
  count integer not null default 0,
  primary key (user_id, kind)
);

alter table private.usernames enable row level security;
alter table private.username_holds enable row level security;
alter table private.username_finds enable row level security;
alter table private.username_rate enable row level security;
revoke all on table private.usernames, private.username_holds, private.username_finds,
  private.username_rate from public, anon, authenticated;

create function private.hold_username()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.name = old.name then
    return null;
  end if;
  insert into private.username_holds (name, held_until)
  values (old.name, now() + interval '30 days')
  on conflict (name) do update set held_until = excluded.held_until;
  return null;
end;
$$;
create trigger usernames_hold
  after update of name or delete on private.usernames
  for each row execute function private.hold_username();

-- False when the day's limit is reached. The profile is held first (rule 10: profiles before all):
-- the rows written after this one point at it, and an account being deleted takes these with it.
create function private.username_rate_hit(target_user_id uuid, new_kind text, daily_max integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  rate private.username_rate;
begin
  perform 1 from public.profiles where id = target_user_id for key share;
  if not found then
    return false;
  end if;
  insert into private.username_rate (user_id, kind) values (target_user_id, new_kind)
  on conflict (user_id, kind) do nothing;
  select * into rate from private.username_rate
  where user_id = target_user_id and kind = new_kind
  for update;
  if rate.window_started_at <= now() - interval '1 day' then
    update private.username_rate set window_started_at = now(), count = 1
    where user_id = target_user_id and kind = new_kind;
  elsif rate.count >= daily_max then
    return false;
  else
    update private.username_rate set count = count + 1
    where user_id = target_user_id and kind = new_kind;
  end if;
  return true;
end;
$$;

create function private.username_taken(target_user_id uuid, target_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.usernames
                 where name = target_name and user_id <> target_user_id)
      or exists (select 1 from private.username_holds
                 where name = target_name and held_until > now());
$$;

-- "Bu ad boşta.": free, taken or rate_limited.
create function public.username_check(target_user_id uuid, target_name text, daily_max integer)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.username_rate_hit(target_user_id, 'check', daily_max) then
    return 'rate_limited';
  end if;
  return case when private.username_taken(target_user_id, target_name) then 'taken' else 'free' end;
end;
$$;

-- Kaydet: the name and "Adımla bulunabileyim" together: ok, taken, too_soon or rate_limited. The same
-- name again changes only the switch, whatever the day. `refused`: a reserved or rude name
-- (username.ts), answered like a taken one.
create function public.username_set(
  target_user_id uuid,
  new_name text,
  new_findable boolean,
  refused boolean,
  change_days integer,
  daily_max integer
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  mine private.usernames;
begin
  if not private.username_rate_hit(target_user_id, 'check', daily_max) then
    return 'rate_limited';
  end if;
  select * into mine from private.usernames where user_id = target_user_id for update;
  if mine.name = new_name then
    update private.usernames set findable = new_findable where user_id = target_user_id;
    return 'ok';
  end if;
  if mine.changed_at > now() - make_interval(days => change_days) then
    return 'too_soon';
  end if;
  if refused or private.username_taken(target_user_id, new_name) then
    return 'taken';
  end if;
  begin
    insert into private.usernames (user_id, name, findable)
    values (target_user_id, new_name, new_findable)
    on conflict (user_id) do update
      set name = excluded.name, findable = excluded.findable, changed_at = now();
    -- The one who had the name may have let it go while this insert waited for them.
    if exists (select 1 from private.username_holds
               where name = new_name and held_until > now()) then
      raise unique_violation;
    end if;
  exception when unique_violation then
    return 'taken';
  end;
  return 'ok';
end;
$$;

create function public.username_of(target_user_id uuid)
returns table (name text, findable boolean, changed_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select u.name, u.findable, u.changed_at from private.usernames u where u.user_id = target_user_id;
$$;

-- "Arkadaş ekle": found, not_found or rate_limited. `friend_public_id` only for a friend (friends see
-- each other's profile id); `requested` is the finder's own press, which "Gönderdiğin" lists too.
create function public.username_find(viewer uuid, target_name text, daily_max integer)
returns table (
  outcome text,
  ref uuid,
  display_name text,
  photo_path text,
  friend_public_id uuid,
  requested boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.profiles;
  new_ref uuid;
begin
  if not private.username_rate_hit(viewer, 'find', daily_max) then
    return query select 'rate_limited'::text, null::uuid, null::text, null::text, null::uuid, false;
    return;
  end if;
  select pr.* into p
  from private.usernames u join public.profiles pr on pr.id = u.user_id
  where u.name = target_name and u.findable and u.user_id <> viewer
    and pr.display_name is not null
    and not private.named_block_between(viewer, u.user_id);
  if p.id is null then
    return query select 'not_found'::text, null::uuid, null::text, null::text, null::uuid, false;
    return;
  end if;
  insert into private.username_finds (viewer_id, owner_id) values (viewer, p.id)
  returning username_finds.ref into new_ref;
  return query
    select 'found'::text, new_ref, p.display_name,
           case when p.photo_hidden_at is null then p.photo_path end,
           case when private.are_friends(viewer, p.id) then p.public_id end,
           exists (select 1 from public.friend_presses f
                   where f.from_user_id = viewer and f.to_user_id = p.id
                     and f.source <> 'history' and f.to_profiled and f.hidden_at is null);
end;
$$;

-- A friend request to a person seen by name and photo outside a venue (a profile card, a username):
-- as from a feed post (rule 5: every refusal answers the same); it counts in the chats' shared daily
-- limit and names no place.
create function private.request_named(target_user_id uuid, owner_id uuid, daily_max integer)
returns table (outcome text, other_user_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  answered uuid;
  sent_today integer;
  my_name text;
  their_name text;
  press_id uuid;
  new_id uuid;
begin
  if owner_id is null or owner_id = target_user_id then
    return query select 'ok'::text, null::uuid;
    return;
  end if;
  perform private.lock_pair(target_user_id, owner_id);
  if private.are_friends(target_user_id, owner_id) then
    return query select 'already_friends'::text, null::uuid;
    return;
  end if;

  select display_name into my_name from public.profiles where id = target_user_id;
  select display_name into their_name from public.profiles where id = owner_id;
  press_id := private.friend_press(target_user_id, owner_id, 'venue_chat', null,
                                   their_name, true, null);

  -- Only a request this press may answer (private.answered_request): one that waits from an
  -- anonymous seat stays waiting, or the press would tie that nick to the name seen here.
  perform private.lock_presses(target_user_id, owner_id);
  answered := private.answered_request(target_user_id, owner_id, null, true);
  if answered is not null then
    perform private.make_friends(target_user_id, owner_id, 'request', answered);
    return query select 'friendship_created'::text, owner_id;
    return;
  end if;

  if private.is_blocked_between(target_user_id, owner_id) then
    return query select 'ok'::text, null::uuid;
    return;
  end if;

  select (select count(*) from public.friend_requests
          where from_user_id = target_user_id and source = 'venue_chat'
            and created_at > now() - interval '1 day')
       + (select count(*) from public.friend_presses
          where from_user_id = target_user_id and source <> 'history'
            and withdrawn_at > now() - interval '1 day')
  into sent_today;
  if sent_today >= daily_max
     or private.friend_withdrawn_today(target_user_id, owner_id) then
    return query select 'ok'::text, null::uuid;
    return;
  end if;

  insert into public.friend_requests (from_user_id, to_user_id, source, venue_chat_context)
  values (target_user_id, owner_id, 'venue_chat',
          jsonb_build_object('venueName', null, 'fromName', my_name, 'toName', their_name))
  on conflict (from_user_id, to_user_id) do nothing
  returning id into new_id;
  if new_id is null then
    return query select 'ok'::text, null::uuid;
    return;
  end if;
  update public.friend_presses set requested_at = now() where id = press_id;
  return query select 'request_created'::text, owner_id;
end;
$$;

create or replace function public.friends_request_shared_profile(
  target_user_id uuid,
  target_message_id uuid,
  daily_max integer
)
returns table (outcome text, other_user_id uuid)
language sql
security definer
set search_path = ''
as $$
  select * from private.request_named(
    target_user_id, private.shared_profile_owner(target_user_id, target_message_id), daily_max);
$$;

create function public.friends_request_username(
  target_user_id uuid,
  target_ref uuid,
  daily_max integer
)
returns table (outcome text, other_user_id uuid)
language sql
security definer
set search_path = ''
as $$
  select * from private.request_named(
    target_user_id,
    (select f.owner_id from private.username_finds f
     where f.ref = target_ref and f.viewer_id = target_user_id
       and f.found_at > now() - interval '1 day'),
    daily_max);
$$;

create function private.forget_old_usernames()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.username_holds where name in (
    select name from private.username_holds where held_until <= now() for update skip locked);
  delete from private.username_finds where ref in (
    select ref from private.username_finds where found_at <= now() - interval '1 day'
    for update skip locked);
  delete from private.username_rate where (user_id, kind) in (
    select user_id, kind from private.username_rate
    where window_started_at <= now() - interval '1 day' for update skip locked);
end;
$$;
select cron.schedule('forget-old-usernames', '51 * * * *', 'select private.forget_old_usernames()');

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'private.hold_username()',
    'private.username_rate_hit(uuid, text, integer)',
    'private.username_taken(uuid, text)',
    'private.request_named(uuid, uuid, integer)',
    'private.forget_old_usernames()',
    'public.username_check(uuid, text, integer)',
    'public.username_set(uuid, text, boolean, boolean, integer, integer)',
    'public.username_of(uuid)',
    'public.username_find(uuid, text, integer)',
    'public.friends_request_shared_profile(uuid, uuid, integer)',
    'public.friends_request_username(uuid, uuid, integer)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    if fn like 'public.%' then
      execute format('grant execute on function %s to service_role', fn);
    end if;
  end loop;
end;
$$;
