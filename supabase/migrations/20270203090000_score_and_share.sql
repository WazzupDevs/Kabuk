-- The skall score, the permission to share a profile and the profile card in a DM
-- (docs/SPEC_V4.md §4.AL, §4.AM; the project owner's decisions, 30 Aralık 2026).

-- 1. The permission ---------------------------------------------------------------------------------
-- Off until its owner turns it on (Ayarlar → Gizlilik → "Profil paylaşımı"): with it off only the
-- owner sends their profile. The client reads its own row (profiles' RLS).
alter table public.profiles add column share_profile boolean not null default false;
grant select (share_profile) on public.profiles to authenticated;

-- 2. The score ---------------------------------------------------------------------------------------
-- A running count of its own: check-ins go after 90 days. Written only by the daily job.
create table private.profile_scores (
  user_id uuid primary key references auth.users (id) on delete cascade,
  points integer not null default 0 check (points >= 0)
);
alter table private.profile_scores enable row level security;
revoke all on table private.profile_scores from public, anon, authenticated;

-- The Istanbul days already counted: a day is counted once.
create table private.score_days (
  day date primary key,
  counted_at timestamptz not null default now()
);
alter table private.score_days enable row level security;
revoke all on table private.score_days from public, anon, authenticated;

-- Everybody starts from zero: the days up to yesterday count as done, and so do the reactions
-- given before today.
insert into private.score_days (day)
values ((now() at time zone 'Europe/Istanbul')::date - 1);

-- How many reactions of a post its author already has points for. A reaction taken back and given
-- again brings nothing, and the score never goes down.
alter table public.venue_posts add column scored_likes integer not null default 0
  check (scored_likes >= 0);
update public.venue_posts p set scored_likes = l.n
from (
  select x.id, count(*)::integer as n
  from public.venue_post_likes k
  join public.venue_posts x on x.id = k.post_id
  where k.user_id <> x.author_user_id
  group by x.id
) l
where p.id = l.id;

create index venue_post_likes_created_idx on public.venue_post_likes (created_at);

-- Once a day, after 06.00 in Istanbul, the days before today: a score that moved at once would say
-- that a person is at a venue now, or is the anonymous one at a table (rule 4). 10 for the day's
-- check-in (not at a place without a location, venues.open_checkin), 20 for each finished game (at
-- most five a day; an abandoned one writes no result), 1 for each reaction received in the feed.
-- Tried every hour until the day is counted. Posts another call holds are skipped: the difference
-- stays for the next day (three weeks of reactions are looked at again).
create function private.add_scores(as_of timestamptz default now())
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  local_now timestamp := as_of at time zone 'Europe/Istanbul';
  today date := local_now::date;
  first_day date;
  first_at timestamptz;
  today_at timestamptz := today::timestamp at time zone 'Europe/Istanbul';
begin
  if extract(hour from local_now) < 6 then
    return;
  end if;
  select max(day) + 1 into first_day from private.score_days;
  -- A gap longer than a week (the job was off) is not filled in further back.
  first_day := greatest(coalesce(first_day, today - 1), today - 7);
  if first_day >= today then
    return;
  end if;
  insert into private.score_days (day)
  select d::date from generate_series(first_day, today - 1, interval '1 day') d
  on conflict do nothing;
  if not found then
    return;
  end if;
  first_at := first_day::timestamp at time zone 'Europe/Istanbul';

  -- The rows first, before any post is held: their key to auth.users waits for an account being
  -- deleted, which itself waits for its posts.
  insert into private.profile_scores as t (user_id)
  select u.user_id from (
    select x.author_user_id as user_id
    from public.venue_post_likes k join public.venue_posts x on x.id = k.post_id
    where k.created_at >= today_at - interval '21 days' and k.created_at < today_at
    union
    select s.user_id from public.table_sessions s
    where s.created_at >= first_at and s.created_at < today_at
    union
    select g.user_id from public.game_results g
    where g.completed_at >= first_at and g.completed_at < today_at
  ) u
  order by u.user_id
  -- An update that changes nothing: the rows already there are held as well, in the same order.
  on conflict (user_id) do update set points = t.points;

  with likes as (
    select k.post_id, count(*)::integer as n
    from public.venue_post_likes k
    join public.venue_posts x on x.id = k.post_id
    where k.user_id <> x.author_user_id
      and k.created_at < today_at
      and k.post_id in (
        select recent.post_id from public.venue_post_likes recent
        where recent.created_at >= today_at - interval '21 days'
          and recent.created_at < today_at
      )
    group by k.post_id
  ), held as (
    select p.id, p.author_user_id, l.n - p.scored_likes as more, l.n
    from public.venue_posts p join likes l on l.post_id = p.id
    -- A hidden post counts on: its author is not told that it was hidden.
    where l.n > p.scored_likes and p.deleted_at is null
    order by p.id
    for no key update of p skip locked
  ), counted as (
    update public.venue_posts p set scored_likes = h.n
    from held h where p.id = h.id
    returning h.author_user_id as user_id, h.more
  ), points as (
    select c.user_id, sum(c.more)::integer as n from counted c group by c.user_id
    union all
    select s.user_id,
           10 * count(distinct (s.created_at at time zone 'Europe/Istanbul')::date)::integer
    from public.table_sessions s join public.venues v on v.id = s.venue_id
    where not v.open_checkin and s.created_at >= first_at and s.created_at < today_at
    group by s.user_id
    union all
    select g.user_id, 20 * least(count(*), 5)::integer
    from public.game_results g
    where g.completed_at >= first_at and g.completed_at < today_at
    group by g.user_id, (g.completed_at at time zone 'Europe/Istanbul')::date
  )
  insert into private.profile_scores as t (user_id, points)
  select p.user_id, sum(p.n)::integer from points p
  group by p.user_id
  order by p.user_id
  on conflict (user_id) do update set points = t.points + excluded.points;
end;
$$;
revoke all on function private.add_scores(timestamptz) from public, anon, authenticated;
select cron.schedule('add-scores', '7 * * * *', $$select private.add_scores()$$);

-- What a profile's answer says beside the badges: the score, how many friends (not who) and whether
-- the profile may be shared.
create function public.profile_counts(target_user_id uuid)
returns table (score integer, friends integer, shareable boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select s.points from private.profile_scores s where s.user_id = p.id), 0),
         (select count(*)::integer from public.friendships f where p.id in (f.user_a, f.user_b)),
         p.share_profile
  from public.profiles p where p.id = target_user_id;
$$;
revoke all on function public.profile_counts(uuid) from public, anon, authenticated;
grant execute on function public.profile_counts(uuid) to service_role;

-- 3. The profile card in a DM -----------------------------------------------------------------------
-- Whose profile a message is. No name, photo or score is kept with it: the card is read from the
-- profile each time, with the permission asked again. The body is the bare word "Profil" (an app
-- from before the card shows it).
alter table public.dm_messages
  add column is_profile boolean not null default false,
  add column shared_user_id uuid references auth.users (id) on delete set null,
  add constraint dm_messages_shared_check check (shared_user_id is null or is_profile);
create index dm_messages_shared_idx on public.dm_messages (shared_user_id)
  where shared_user_id is not null;

-- A friendship its owner ended leaves its mark on the removed side's row, also where an older decline
-- keeps the row's status: a card must close there too, and a decline alone (never friends) must not
-- close it, which would tell of the decline. Not readable by the client (the table is closed to it).
alter table public.friend_requests add column removed_at timestamptz;
update public.friend_requests set removed_at = responded_at where status = 'removed';

create or replace function private.remove_friend(remover uuid, removed uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.friendships
  where user_a = least(remover, removed) and user_b = greatest(remover, removed);

  delete from public.friend_requests
  where from_user_id = remover and to_user_id = removed and status <> 'declined';

  insert into public.friend_requests as r
    (from_user_id, to_user_id, encounter_id, status, responded_at, removed_at)
  values (removed, remover, gen_random_uuid(), 'removed', now(), now())
  on conflict (from_user_id, to_user_id) do update
    set status = case when r.status = 'declined' then r.status else 'removed' end,
        responded_at = case when r.status = 'declined' then r.responded_at else now() end,
        removed_at = now();

  delete from public.mutual_friend_intents i
  using public.play_history h
  where h.encounter_id = i.encounter_id
    and i.user_id in (remover, removed)
    and ((h.user_id = remover and h.other_user_id = removed)
      or (h.user_id = removed and h.other_user_id = remover));
end;
$$;

-- Whose profile the viewer may see through a card: a message of their own conversation, not deleted
-- and not cleared, of the sender's own profile or of one whose owner lets it be shared now. A
-- profile the viewer has blocked as profiled is hidden from them alone (rule 5: what the blocked
-- one sees does not change); a permission turned off, a deleted account and that block give the
-- same nothing, and so does a friendship its owner ended (a removal and a block alike: remove_friend
-- leaves the same row): the card does not keep open what the friendship opened.
create function private.shared_profile_owner(viewer uuid, target_message_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from public.dm_messages m
  join public.dm_threads t on t.id = m.thread_id
  join public.profiles p on p.id = m.shared_user_id
  where m.id = target_message_id
    and m.deleted_at is null
    and viewer in (t.user_a, t.user_b)
    and m.created_at > private.dm_cleared_at(t.id, viewer)
    and (p.id = m.sender_user_id or p.share_profile)
    and p.display_name is not null
    and not private.block_hides(viewer, p.id, true)
    and (
      private.are_friends(viewer, p.id)
      or not exists (
        select 1 from public.friend_requests r
        where r.from_user_id = viewer and r.to_user_id = p.id and r.removed_at is not null
      )
    );
$$;
revoke all on function private.shared_profile_owner(uuid, uuid) from public, anon, authenticated;

create function public.dm_profile_owner(target_user_id uuid, target_message_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select private.shared_profile_owner(target_user_id, target_message_id);
$$;

-- The cards of a page of messages; a message with nothing to show has no row.
create function public.dm_profile_cards(viewer uuid, message_ids uuid[])
returns table (
  message_id uuid,
  display_name text,
  birth_date date,
  bio text,
  photo_path text,
  cover_path text,
  score integer,
  own boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select x.id, p.display_name, p.birth_date, p.bio,
         case when p.photo_hidden_at is null then p.photo_path end,
         case when p.cover_hidden_at is null then p.cover_path end,
         coalesce(s.points, 0),
         p.id = viewer
  from (select distinct u.id from unnest(message_ids[1:50]) u(id)) x
  join public.profiles p on p.id = private.shared_profile_owner(viewer, x.id)
  left join private.profile_scores s on s.user_id = p.id;
$$;

-- Sends a card: the caller's own profile, or one its owner lets others share (profile_not_shared).
-- That the caller may see the profile is checked before (profile/get's own ways). The same checks,
-- limit and locks as a text (dm_send): the conversation first, then its messages.
create function public.dm_send_profile(
  target_user_id uuid,
  target_thread_id uuid,
  profile_user_id uuid,
  window_seconds integer,
  window_max integer
)
returns table (other_user_id uuid, message_id uuid, created_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  sent record;
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = profile_user_id and p.display_name is not null
      and (p.id = target_user_id or p.share_profile)
  ) then
    raise exception using errcode = 'P0001', message = 'profile_not_shared';
  end if;
  select * into sent from public.dm_send_message(
    target_user_id, target_thread_id, 'Profil', window_seconds, window_max
  );
  update public.dm_messages m set is_profile = true, shared_user_id = profile_user_id
  where m.id = sent.message_id;
  return query select sent.other_user_id, sent.message_id, sent.created_at;
end;
$$;

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.dm_profile_owner(uuid, uuid)',
    'public.dm_profile_cards(uuid, uuid[])',
    'public.dm_send_profile(uuid, uuid, uuid, integer, integer)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;

-- As before (20261220100000_dm_delete.sql); a card is not edited.
create or replace function public.dm_edit(
  target_user_id uuid,
  target_message_id uuid,
  new_body text,
  window_ms integer
)
returns table (
  thread_id uuid,
  other_user_id uuid,
  changed boolean,
  is_last boolean,
  edited_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  msg public.dm_messages;
  t public.dm_threads;
  other uuid;
  done smallint;
begin
  -- Read unlocked first (rule 10: the thread locks before its messages).
  select * into msg from public.dm_messages where id = target_message_id;
  if msg.id is null then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  select * into t from public.dm_threads
  where id = msg.thread_id and target_user_id in (user_a, user_b)
  for update;
  if t.id is null then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  other := case when t.user_a = target_user_id then t.user_b else t.user_a end;
  if private.is_blocked_between(target_user_id, other) then
    raise exception using errcode = 'P0001', message = 'not_friends';
  end if;

  select * into msg from public.dm_messages where id = target_message_id for update;
  if msg.id is null
    or msg.sender_user_id <> target_user_id
    or msg.deleted_at is not null
    -- A shared profile has no text of its own.
    or msg.is_profile
    or msg.created_at <= private.dm_cleared_at(t.id, target_user_id) then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;

  if msg.body = new_body then
    return query select t.id, other, false,
      not exists (select 1 from public.dm_messages m
                  where m.thread_id = t.id and m.created_at > msg.created_at),
      msg.edited_at;
    return;
  end if;
  -- From the send: an edit never moves created_at, so it never lengthens the window.
  if now() - msg.created_at > make_interval(secs => window_ms / 1000.0) then
    raise exception using errcode = 'P0001', message = 'edit_expired';
  end if;
  -- At most five real edits (DM_EDIT_MAX). The rows outlive the window, so the count holds.
  select coalesce(max(v.version), 0) into done
  from private.dm_message_versions v where v.message_id = msg.id;
  if done >= 5 then
    raise exception using errcode = 'P0001', message = 'edit_limit';
  end if;

  insert into private.dm_message_versions (message_id, version, body)
  values (msg.id, done + 1, msg.body);
  update public.dm_messages set body = new_body, edited_at = now() where id = msg.id;
  return query select t.id, other, true,
    not exists (select 1 from public.dm_messages m
                where m.thread_id = t.id and m.created_at > msg.created_at),
    now();
end;
$$;

-- As before; a deleted card forgets whose it was.
create or replace function public.dm_delete(target_user_id uuid, target_message_id uuid)
returns table (thread_id uuid, other_user_id uuid, changed boolean, is_last boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  msg public.dm_messages;
  t public.dm_threads;
  other uuid;
  done smallint;
  last boolean;
begin
  -- Read unlocked first (rule 10: the thread locks before its messages).
  select * into msg from public.dm_messages where id = target_message_id;
  if msg.id is null then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  select * into t from public.dm_threads
  where id = msg.thread_id and target_user_id in (user_a, user_b)
  for update;
  if t.id is null then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  other := case when t.user_a = target_user_id then t.user_b else t.user_a end;
  if private.is_blocked_between(target_user_id, other) then
    raise exception using errcode = 'P0001', message = 'not_friends';
  end if;

  select * into msg from public.dm_messages where id = target_message_id for update;
  if msg.id is null
    or msg.sender_user_id <> target_user_id
    or msg.created_at <= private.dm_cleared_at(t.id, target_user_id) then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  last := not exists (select 1 from public.dm_messages m
                      where m.thread_id = t.id and m.created_at > msg.created_at);
  if msg.deleted_at is not null then
    return query select t.id, other, false, last;
    return;
  end if;

  select coalesce(max(v.version), 0) into done
  from private.dm_message_versions v where v.message_id = msg.id;
  insert into private.dm_message_versions (message_id, version, body)
  values (msg.id, done + 1, msg.body);
  delete from public.dm_reactions where message_id = msg.id;
  update public.dm_messages set body = '', shared_user_id = null, deleted_at = now()
  where id = msg.id;
  return query select t.id, other, true, last;
end;
$$;

-- As before, with whether the message is a profile card (its content comes from dm/profiles).
drop function public.dm_messages_page(uuid, timestamptz);
create function public.dm_messages_page(target_thread_id uuid, before timestamptz default null)
returns table (
  id uuid,
  body text,
  created_at timestamptz,
  from_me boolean,
  status text,
  reply_to jsonb,
  reactions jsonb,
  edited_at timestamptz,
  deleted boolean,
  profile boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.body, m.created_at, m.sender_user_id = (select auth.uid()),
         case when m.sender_user_id = (select auth.uid())
           then private.dm_status(t.id, m.sender_user_id, m.created_at)
         end,
         private.dm_quote((select auth.uid()), m),
         private.dm_reaction_list((select auth.uid()), m.id),
         m.edited_at,
         m.deleted_at is not null,
         m.is_profile and m.deleted_at is null
  from public.dm_messages m
  join public.dm_threads t on t.id = m.thread_id
  where t.id = target_thread_id
    and (select auth.uid()) in (t.user_a, t.user_b)
    and m.created_at > private.dm_cleared_at(t.id, (select auth.uid()))
    and (before is null or m.created_at < before)
  order by m.created_at desc
  limit 50;
$$;
revoke all on function public.dm_messages_page(uuid, timestamptz) from public, anon;
grant execute on function public.dm_messages_page(uuid, timestamptz) to authenticated;

-- As before, with the newest message's card: the name only while the card may be seen.
drop function public.dm_inbox(uuid);
create function public.dm_inbox(viewer uuid)
returns table (
  thread_id uuid,
  public_id uuid,
  display_name text,
  photo_path text,
  last_body text,
  last_from_me boolean,
  last_message_at timestamptz,
  unread_count integer,
  last_status text,
  pinned_at timestamptz,
  archived boolean,
  last_deleted boolean,
  last_profile boolean,
  last_profile_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, p.public_id, p.display_name,
         case when p.photo_hidden_at is null then p.photo_path end,
         left(last.body, 80),
         last.sender_user_id = viewer,
         last.created_at,
         coalesce((
           select count(*)::integer from public.dm_messages m
           left join public.dm_reads r on r.thread_id = t.id and r.user_id = viewer
           where m.thread_id = t.id and m.sender_user_id <> viewer
             and m.created_at > greatest(coalesce(r.last_read_at, '-infinity'),
                                         coalesce(pr.cleared_at, '-infinity'))
         ), 0),
         case when last.sender_user_id = viewer
           then private.dm_status(t.id, viewer, last.created_at)
         end,
         pr.pinned_at,
         pr.archived_at is not null,
         coalesce(last.deleted_at is not null, false),
         coalesce(last.is_profile and last.deleted_at is null, false),
         case when last.is_profile then (
           select o.display_name from public.profiles o
           where o.id = private.shared_profile_owner(viewer, last.id)
         ) end
  from public.friendships f
  join public.profiles p on p.id = case when f.user_a = viewer then f.user_b else f.user_a end
  left join public.dm_threads t on t.user_a = f.user_a and t.user_b = f.user_b
  left join public.dm_thread_prefs pr on pr.thread_id = t.id and pr.user_id = viewer
  left join lateral (
    select m.id, m.body, m.sender_user_id, m.created_at, m.deleted_at, m.is_profile
    from public.dm_messages m
    where m.thread_id = t.id and m.created_at > coalesce(pr.cleared_at, '-infinity')
    order by m.created_at desc
    limit 1
  ) last on true
  where viewer in (f.user_a, f.user_b)
    and not private.is_blocked_between(f.user_a, f.user_b)
    and (pr.cleared_at is null or last.created_at is not null)
  order by coalesce(last.created_at, f.created_at) desc;
$$;
revoke all on function public.dm_inbox(uuid) from public, anon, authenticated;
grant execute on function public.dm_inbox(uuid) to service_role;

-- 4. From a card: a friend request, a block, a report --------------------------------------------
-- As from a feed post (rule 5: every refusal answers the same); it counts in the chats' shared daily
-- limit. The request names no place.
create function public.friends_request_shared_profile(
  target_user_id uuid,
  target_message_id uuid,
  daily_max integer
)
returns table (outcome text, other_user_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid;
  answered uuid;
  sent_today integer;
  my_name text;
  their_name text;
  press_id uuid;
  new_id uuid;
begin
  owner_id := private.shared_profile_owner(target_user_id, target_message_id);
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
  -- anonymous seat stays waiting, or the press would tie that nick to the name on the card.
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

-- The profiled identity, as from a feed post.
create function public.safety_block_shared_profile(target_user_id uuid, target_message_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := private.shared_profile_owner(target_user_id, target_message_id);
  shown text;
begin
  if owner_id is null or owner_id = target_user_id then
    return false;
  end if;
  select display_name into shown from public.profiles where id = owner_id;
  perform private.lock_pair(target_user_id, owner_id);
  if private.are_friends(target_user_id, owner_id) then
    perform private.remove_friend(target_user_id, owner_id);
  end if;
  perform private.add_block(target_user_id, owner_id, coalesce(shown, ''), true);
  return true;
end;
$$;

-- As safety_report_profile, for a profile seen through a card.
create function public.safety_report_shared_profile(
  target_user_id uuid,
  target_message_id uuid,
  new_reason text,
  reported_photo_path text default null,
  photo bytea default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := private.shared_profile_owner(target_user_id, target_message_id);
  p public.profiles;
begin
  if owner_id is null or owner_id = target_user_id then
    return false;
  end if;
  select * into p from public.profiles where id = owner_id for update;
  if p.id is null then
    return false;
  end if;
  insert into public.reports (reporter_id, reported_user_id, reason, target_type, profile_snapshot,
                              photo_copy)
  values (target_user_id, p.id, new_reason, 'profile',
          jsonb_build_object('display_name', p.display_name, 'bio', p.bio,
                             'photo_path', p.photo_path),
          case when p.photo_path = reported_photo_path then photo end);
  perform private.hide_photo_if_reported(p.id);
  return true;
end;
$$;

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.friends_request_shared_profile(uuid, uuid, integer)',
    'public.safety_block_shared_profile(uuid, uuid)',
    'public.safety_report_shared_profile(uuid, uuid, text, text, bytea)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;
