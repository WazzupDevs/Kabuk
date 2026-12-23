-- A person who deletes the account and comes back, and the feed's old times (docs/decisions/donen-hesap.md,
-- akis-ifade-alinti.md). Then small corrections to 20270127090000 and 20270128090000.

-- 1. What outlives a deleted account --------------------------------------------------------------
-- Only the keyed hash of the number (private.phone_hash), never the number: on an open report about
-- the account, until the report closes or goes (30 days), and with each block placed on it, 30 days.
-- An account that never finished sign-up leaves nothing, and an under-18 date at sign-up takes what an
-- earlier account of the number left (rule 11: forget_number).
alter table public.reports add column reported_phone_hash text;
-- The person came back after the report: the photos it copied are not the new account's.
alter table public.reports add column reported_returned boolean not null default false;
create index reports_reported_phone_hash_idx on public.reports (reported_phone_hash)
  where reported_phone_hash is not null;

create table public.kept_blocks (
  -- The block's own id: Engellenenler shows and lifts it as before.
  id uuid primary key,
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_phone_hash text not null,
  blocked_alias text not null,
  scope text not null,
  created_at timestamptz not null,
  -- 25 to 30 days, each row its own: two identities of one person must not leave the list together.
  expires_at timestamptz not null default now() + interval '30 days' - random() * interval '5 days',
  unique (blocker_id, blocked_phone_hash, scope)
);
create index kept_blocks_phone_hash_idx on public.kept_blocks (blocked_phone_hash);
alter table public.kept_blocks enable row level security;
revoke all on table public.kept_blocks from anon, authenticated;

create function private.keep_safety_of_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  hash text;
  blockers uuid[];
begin
  if coalesce(old.phone, '') = '' or not exists (
    select 1 from public.profiles where id = old.id and birth_date is not null
  ) or not (
    exists (select 1 from public.blocks where blocked_id = old.id)
    or exists (select 1 from public.reports where reported_user_id = old.id and status = 'open')
  ) then
    return old;
  end if;
  hash := private.phone_hash(old.phone);

  -- A blocker whose account is being deleted right now is passed over, never waited for.
  select array_agg(u.id) into blockers from (
    select id from auth.users
    where id in (select blocker_id from public.blocks where blocked_id = old.id)
    for key share skip locked
  ) u;
  insert into public.kept_blocks (id, blocker_id, blocked_phone_hash, blocked_alias, scope, created_at)
  select b.id, b.blocker_id, hash, b.blocked_alias, b.scope, b.created_at
  from public.blocks b where b.blocked_id = old.id and b.blocker_id = any (blockers)
  on conflict do nothing;
  -- The reports are not written here: a row this transaction has already written fails its other keys
  -- when the cascade takes the table or the message it names. The hash is handed to the cascade's own
  -- update of the row (keep_reported_phone).
  perform set_config('masa.deleted_phones', (
    coalesce(nullif(current_setting('masa.deleted_phones', true), ''), '{}')::jsonb
      || jsonb_build_object(old.id, hash)
  )::text, true);
  return old;
end;
$$;
revoke all on function private.keep_safety_of_deleted() from public, anon, authenticated;
create trigger keep_safety_of_deleted
  before delete on auth.users
  for each row execute function private.keep_safety_of_deleted();

create function private.keep_reported_phone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.reported_phone_hash :=
    nullif(current_setting('masa.deleted_phones', true), '')::jsonb ->> old.reported_user_id::text;
  return new;
end;
$$;
revoke all on function private.keep_reported_phone() from public, anon, authenticated;
create trigger reports_keep_phone
  before update of reported_user_id on public.reports
  for each row
  when (old.status = 'open' and old.reported_user_id is not null and new.reported_user_id is null)
  execute function private.keep_reported_phone();

-- The same number finishes sign-up again: the blocks and the open reports name the new account.
-- Nothing tells either side.
create function private.restore_safety_of_returning()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_phone text;
  hash text;
  blockers uuid[];
begin
  select phone into user_phone from auth.users where id = new.id;
  if coalesce(user_phone, '') = '' then
    return null;
  end if;
  hash := private.phone_hash(user_phone);

  -- As above: a blocker who is leaving takes the kept rows along.
  select array_agg(u.id) into blockers from (
    select id from auth.users
    where id in (select blocker_id from public.kept_blocks where blocked_phone_hash = hash)
    for key share skip locked
  ) u;
  with back as (
    delete from public.kept_blocks
    where blocked_phone_hash = hash and blocker_id = any (blockers)
    returning *
  )
  insert into public.blocks (id, blocker_id, blocked_id, blocked_alias, scope, created_at)
  select back.id, back.blocker_id, new.id, back.blocked_alias, back.scope, back.created_at
  from back where back.expires_at > now() and back.blocker_id <> new.id
  on conflict do nothing;
  update public.reports
  set reported_user_id = new.id, reported_phone_hash = null, reported_returned = true
  where reported_phone_hash = hash;
  return null;
end;
$$;
revoke all on function private.restore_safety_of_returning() from public, anon, authenticated;
create trigger restore_safety_of_new
  after insert on public.profiles
  for each row when (new.birth_date is not null)
  execute function private.restore_safety_of_returning();
create trigger restore_safety_of_completed
  after update of birth_date on public.profiles
  for each row when (old.birth_date is null and new.birth_date is not null)
  execute function private.restore_safety_of_returning();

-- An under-18 date at sign-up (rule 11): nothing of the number stays, from an earlier account either.
create function public.forget_number(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  hash text;
begin
  select private.phone_hash(phone) into hash from auth.users
  where id = target_user_id and coalesce(phone, '') <> '';
  delete from public.kept_blocks where blocked_phone_hash = hash;
  update public.reports set reported_phone_hash = null where reported_phone_hash = hash;
end;
$$;
revoke all on function public.forget_number(uuid) from public, anon, authenticated;
grant execute on function public.forget_number(uuid) to service_role;

-- A closed report needs the hash no longer.
create function private.forget_reported_phone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.reported_phone_hash := null;
  return new;
end;
$$;
revoke all on function private.forget_reported_phone() from public, anon, authenticated;
create trigger reports_forget_phone
  before update on public.reports
  for each row when (new.status <> 'open' and new.reported_phone_hash is not null)
  execute function private.forget_reported_phone();

create function private.delete_expired_kept_blocks()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.kept_blocks where id in (
    select id from public.kept_blocks where expires_at <= now() for update skip locked
  );
$$;
revoke all on function private.delete_expired_kept_blocks() from public, anon, authenticated;
select cron.schedule(
  'delete-expired-kept-blocks', '41 * * * *', 'select private.delete_expired_kept_blocks()'
);

-- Engellenenler: the caller's blocks, those on a deleted account too, so that the list does not say
-- who left or came back.
create function public.my_blocks()
returns table (id uuid, blocked_alias text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select b.id, b.blocked_alias, b.created_at from public.blocks b
  where b.blocker_id = (select auth.uid())
  union all
  select k.id, k.blocked_alias, k.created_at from public.kept_blocks k
  where k.blocker_id = (select auth.uid()) and k.expires_at > now()
  order by created_at desc;
$$;
revoke all on function public.my_blocks() from public, anon;
grant execute on function public.my_blocks() to authenticated;

create or replace function public.safety_unblock(target_user_id uuid, target_block_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with removed as (
    delete from public.blocks
    where blocker_id = target_user_id and id = target_block_id
    returning 1
  ), kept as (
    delete from public.kept_blocks
    where blocker_id = target_user_id and id = target_block_id
    returning 1
  )
  select exists (select 1 from removed) or exists (select 1 from kept);
$$;

-- A ban from a report whose account is gone.
create or replace function public.moderation_report_target(
  target_user_id uuid,
  target_report_id uuid,
  new_action text,
  new_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.reports;
begin
  perform private.require_moderator(target_user_id);
  if new_action not in ('remove_photo', 'ban', 'dismiss') then
    raise exception using errcode = 'P0001', message = 'bad_request';
  end if;

  select * into r from public.reports where id = target_report_id for update;
  if r.id is null then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  if new_action <> 'dismiss' then
    if r.reported_user_id is null and (new_action <> 'ban' or r.reported_phone_hash is null) then
      raise exception using errcode = 'P0001', message = 'not_found';
    end if;
    if private.is_moderator(r.reported_user_id) then
      raise exception using errcode = 'P0001', message = 'forbidden';
    end if;
  end if;
  if new_action = 'remove_photo'
    and (r.reported_returned or (r.photo_copy is null and r.cover_copy is null)) then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;

  if new_action = 'dismiss' then
    update public.reports set status = 'reviewed' where id = r.id;
  elsif new_action = 'ban' and r.reported_user_id is not null then
    perform public.record_banned_phone(r.reported_user_id);
  elsif new_action = 'ban' then
    -- The account is gone: its number is banned. Signed in again but not through sign-up yet (after
    -- it the report names the new account): that account goes too.
    insert into public.banned_phones (phone_hash) values (r.reported_phone_hash)
    on conflict (phone_hash) do nothing;
    select u.id into r.reported_user_id
    from auth.users u
    left join public.profiles p on p.id = u.id
    where p.birth_date is null and coalesce(u.phone, '') <> ''
      and private.phone_hash(u.phone) = r.reported_phone_hash
    limit 1;
  end if;
  insert into public.moderation_actions (moderator_id, action, target_type, report_id, note)
  values (target_user_id, new_action, r.target_type, r.id, new_note);
  return case when new_action = 'dismiss' then null else r.reported_user_id end;
end;
$$;

-- Tables open while 20270127090000 went out: a seat its owner's block ended (one transaction, so the
-- block and the seat's end carry the same time) is marked as a block marks it now.
update public.room_members m set blocked_out = true
from public.rooms r, public.table_sessions owner, public.table_sessions gone, public.blocks b
where r.id = m.room_id and r.status <> 'closed'
  and owner.id = r.owner_session_id and gone.id = m.session_id
  and b.blocker_id = owner.user_id and b.blocked_id = gone.user_id
  and m.left_at = b.created_at and m.removed_at is null;

-- 2. The feed's old times ---------------------------------------------------------------------------
-- After a day others read only the day (00:00 in Istanbul) of a post or a reply; its author reads the
-- time. Pages go on from a post (`before_id`); `before` alone, the installed apps' way, compares the
-- time the reader was given, so that it cannot be searched for the exact one.
create function private.feed_time(at timestamptz, own boolean)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select case
    when own or at >= now() - interval '1 day' then at
    else date_trunc('day', at, 'Europe/Istanbul')
  end;
$$;
revoke all on function private.feed_time(timestamptz, boolean) from public, anon, authenticated;

drop function public.venue_feed_page_for(uuid, uuid, timestamptz, integer);
CREATE FUNCTION public.venue_feed_page_for(target_user_id uuid, target_venue_id uuid, before timestamp with time zone DEFAULT NULL::timestamp with time zone, page_size integer DEFAULT 30, before_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(id uuid, display_name text, photo_path text, body text, created_at timestamp with time zone, from_me boolean, likes integer, liked boolean, my_reaction text, top_reactions text[], replies integer, quotes integer, last_reply_name text, last_reply_photo_path text, last_reply_body text, last_reply_created_at timestamp with time zone, quote_id uuid, quote_display_name text, quote_photo_path text, quote_body text, quote_created_at timestamp with time zone, quote_gone boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.id, pr.display_name,
         case when pr.photo_hidden_at is null then pr.photo_path else null end,
         p.body,
         private.feed_time(p.created_at, p.author_user_id = target_user_id),
         p.author_user_id = target_user_id,
         (select count(*)::integer from public.venue_post_likes l where l.post_id = p.id),
         mine.kind is not null,
         mine.kind,
         private.venue_post_top_reactions(p.id),
         (select count(*)::integer from public.venue_posts r
          where r.parent_id = p.id and private.venue_post_shown(target_user_id, r)),
         (select count(*)::integer from public.venue_posts qq
          where qq.quote_id = p.id and private.venue_post_shown(target_user_id, qq)),
         lr.display_name,
         case when lr.photo_hidden_at is null then lr.photo_path end,
         lr.body,
         private.feed_time(lr.created_at, lr.author_user_id = target_user_id),
         case when q_shown then q.id end,
         case when q_shown then qpr.display_name end,
         case when q_shown and qpr.photo_hidden_at is null then qpr.photo_path end,
         case when q_shown then q.body end,
         case when q_shown then private.feed_time(q.created_at, q.author_user_id = target_user_id) end,
         p.quoted and not coalesce(q_shown, false)
  from public.venue_posts p
  join public.profiles pr on pr.id = p.author_user_id
  left join public.venue_post_likes mine
    on mine.post_id = p.id and mine.user_id = target_user_id
  left join lateral (
    select rpr.display_name, rpr.photo_path, rpr.photo_hidden_at, r.body, r.created_at,
           r.author_user_id
    from public.venue_posts r
    join public.profiles rpr on rpr.id = r.author_user_id
    where r.parent_id = p.id and private.venue_post_shown(target_user_id, r)
    order by r.created_at desc
    limit 1
  ) lr on true
  left join public.venue_posts q on q.id = p.quote_id
  left join public.profiles qpr on qpr.id = q.author_user_id
  left join public.venue_posts cur
    on cur.id = before_id and cur.parent_id is null
    and cur.venue_id in (select private.venue_chat_venues(target_venue_id))
  cross join lateral (
    select q.id is not null and private.venue_post_shown(target_user_id, q) as q_shown
  ) qs
  where p.venue_id in (select private.venue_chat_venues(target_venue_id))
    and (private.venue_chat_session(target_user_id, target_venue_id)).id is not null
    and p.parent_id is null
    and case
      when cur.id is not null then (p.created_at, p.id) < (cur.created_at, cur.id)
      else before is null or (
        p.created_at < before + interval '1 day'
        and private.feed_time(p.created_at, p.author_user_id = target_user_id) < before
      )
    end
    and p.deleted_at is null
    and (p.hidden_at is null or p.author_user_id = target_user_id)
    and not private.block_hides(target_user_id, p.author_user_id, true)
    and not exists (
      select 1 from public.venue_chat_mutes mu
      where mu.user_id = target_user_id and mu.muted_user_id = p.author_user_id and mu.profiled
    )
  order by p.created_at desc, p.id desc
  limit least(greatest(page_size, 1), 100);
$function$;

revoke all on function public.venue_feed_page_for(uuid, uuid, timestamptz, integer, uuid)
  from public, anon, authenticated;
grant execute on function public.venue_feed_page_for(uuid, uuid, timestamptz, integer, uuid)
  to service_role;

drop function public.venue_feed_replies_for(uuid, uuid, timestamptz, integer);
CREATE FUNCTION public.venue_feed_replies_for(target_user_id uuid, target_post_id uuid, before timestamp with time zone DEFAULT NULL::timestamp with time zone, page_size integer DEFAULT 30, before_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(id uuid, display_name text, photo_path text, body text, created_at timestamp with time zone, from_me boolean, likes integer, liked boolean, my_reaction text, top_reactions text[], answer_id uuid, answer_display_name text, answer_body text, answer_gone boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select r.id, pr.display_name,
         case when pr.photo_hidden_at is null then pr.photo_path else null end,
         r.body,
         private.feed_time(r.created_at, r.author_user_id = target_user_id),
         r.author_user_id = target_user_id,
         (select count(*)::integer from public.venue_post_likes l where l.post_id = r.id),
         mine.kind is not null,
         mine.kind,
         private.venue_post_top_reactions(r.id),
         case when a_shown then a.id end,
         case when a_shown then apr.display_name end,
         case when a_shown then a.body end,
         r.answered and not coalesce(a_shown, false)
  from public.venue_posts r
  join public.profiles pr on pr.id = r.author_user_id
  left join public.venue_post_likes mine
    on mine.post_id = r.id and mine.user_id = target_user_id
  left join public.venue_posts a on a.id = r.answer_id
  left join public.profiles apr on apr.id = a.author_user_id
  left join public.venue_posts cur on cur.id = before_id and cur.parent_id = target_post_id
  cross join lateral (
    select a.id is not null and private.venue_post_shown(target_user_id, a) as a_shown
  ) ans
  where r.parent_id = target_post_id
    and (private.visible_venue_post(target_user_id, target_post_id)).id is not null
    and not exists (
      select 1 from public.venue_posts parent
      join public.venue_chat_mutes mu
        on mu.user_id = target_user_id and mu.muted_user_id = parent.author_user_id
        and mu.profiled
      where parent.id = target_post_id
    )
    and case
      when cur.id is not null then (r.created_at, r.id) < (cur.created_at, cur.id)
      else before is null or (
        r.created_at < before + interval '1 day'
        and private.feed_time(r.created_at, r.author_user_id = target_user_id) < before
      )
    end
    and r.deleted_at is null
    and (r.hidden_at is null or r.author_user_id = target_user_id)
    and not private.block_hides(target_user_id, r.author_user_id, true)
    and not exists (
      select 1 from public.venue_chat_mutes mu
      where mu.user_id = target_user_id and mu.muted_user_id = r.author_user_id and mu.profiled
    )
  order by r.created_at desc, r.id desc
  limit least(greatest(page_size, 1), 100);
$function$;

revoke all on function public.venue_feed_replies_for(uuid, uuid, timestamptz, integer, uuid)
  from public, anon, authenticated;
grant execute on function public.venue_feed_replies_for(uuid, uuid, timestamptz, integer, uuid)
  to service_role;

-- 3. Corrections ------------------------------------------------------------------------------------
-- A block ends what waits at the blocker's own table only: at another's table the owner would see
-- the requests go and know that somebody there just blocked. A block that came back with a returning
-- account (above) is not a new one and ends nothing.
create or replace function private.end_requests_on_block()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.join_requests set status = 'declined', responded_at = now()
  where id in (
    select jr.id
    from public.table_sessions ts
    join public.rooms r on r.owner_session_id = ts.id and r.status <> 'closed'
    join public.join_requests jr on jr.room_id = r.id and jr.status = 'pending'
    where ts.user_id = new.blocker_id and ts.status = 'active'
    for update of jr skip locked
  );
  update public.table_invites set status = 'expired', responded_at = now()
  where id in (
    select ti.id from public.table_invites ti
    where ti.to_user_id = new.blocker_id and ti.status = 'pending'
    for update skip locked
  );
  return null;
end;
$$;
drop trigger blocks_end_requests on public.blocks;
create trigger blocks_end_requests
  after insert on public.blocks
  for each row when (new.created_at >= now())
  execute function private.end_requests_on_block();

-- A table the caller was blocked out of does not count, as one it was removed from does not.
create or replace function public.venue_buddy_lively(target_venue_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with hour as (
    select date_bin('10 minutes', now(), timestamptz '2000-01-01') as ends
  ), games as (
    select distinct g.room_id, g.completed_at, g.concept
    from public.game_results g
    cross join hour
    join public.rooms r on r.id = g.room_id
    where r.venue_id = target_venue_id
      and g.completed_at >= hour.ends - interval '1 hour'
      and g.completed_at < hour.ends
      and not exists (select 1 from private.test_bots b where b.user_id = g.user_id)
      and not exists (
        select 1 from public.room_members rm
        join public.table_sessions ts on ts.id = rm.session_id
        where rm.room_id = r.id
          and (rm.removed_at is not null or rm.blocked_out)
          and ts.user_id = (select auth.uid())
      )
  )
  select exists (
    select 1 from public.table_sessions ts
    where ts.user_id = (select auth.uid())
      and ts.venue_id = target_venue_id
      and ts.status = 'active'
      and ts.expires_at > now()
  ) and (select count(*) from games) >= 2;
$$;

-- Check-ins at a venue without a location check do not count towards the pace.
create or replace function private.check_checkin_pace(
  target_user_id uuid,
  target_venue_id uuid,
  hourly_max integer,
  daily_venues integer,
  max_kmh integer
)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  last record;
  km double precision;
begin
  if (
    select count(distinct ts.created_at) from public.table_sessions ts
    join public.venues v on v.id = ts.venue_id
    where ts.user_id = target_user_id and not v.open_checkin
      and ts.created_at > now() - interval '1 hour'
  ) >= hourly_max then
    raise exception using errcode = 'P0001', message = 'rate_limited';
  end if;
  if (
    select count(distinct ts.venue_id) from public.table_sessions ts
    join public.venues v on v.id = ts.venue_id
    where ts.user_id = target_user_id and not v.open_checkin
      and ts.created_at > now() - interval '1 day'
      and ts.venue_id <> target_venue_id
  ) >= daily_venues then
    raise exception using errcode = 'P0001', message = 'rate_limited';
  end if;

  select v.location, ts.created_at into last
  from public.table_sessions ts
  join public.venues v on v.id = ts.venue_id
  where ts.user_id = target_user_id and not v.open_checkin
    and ts.created_at > now() - interval '1 day'
  order by ts.created_at desc
  limit 1;
  if last.created_at is not null then
    select extensions.st_distance(v.location, last.location) / 1000 into km
    from public.venues v where v.id = target_venue_id;
    -- The first 5 km are free: neighbouring venues, a campus and its gate.
    if km - 5 > max_kmh * extract(epoch from now() - last.created_at) / 3600 then
      raise exception using errcode = 'P0001', message = 'too_far';
    end if;
  end if;
end;
$$;

-- The day's limit counts different districts: going back to one of them is free.
alter table public.user_districts add column day_districts uuid[] not null default '{}';
update public.user_districts set day_districts = array[last_district_id]
where last_district_id is not null and changes > 0;
alter table public.user_districts drop column changes, drop column last_district_id;
create function private.forget_day_districts()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.user_districts set day_districts = '{}' where user_id in (
    select user_id from public.user_districts
    where changes_since <= now() - interval '1 day' and day_districts <> '{}'
    for update skip locked
  );
$$;
revoke all on function private.forget_day_districts() from public, anon, authenticated;
select cron.schedule('forget-day-districts', '43 * * * *', 'select private.forget_day_districts()');
create or replace function public.district_set(
  target_user_id uuid,
  target_district_id uuid,
  daily_max integer default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.district_sessions;
  known public.user_districts;
  allowed boolean := true;
begin
  insert into public.user_districts (user_id) values (target_user_id) on conflict do nothing;
  select * into known from public.user_districts where user_id = target_user_id for update;
  if known.changes_since <= now() - interval '1 day' then
    known.day_districts := '{}';
    known.changes_since := now();
  end if;
  if target_district_id is not null and not target_district_id = any (known.day_districts) then
    if daily_max is not null and cardinality(known.day_districts) >= daily_max then
      allowed := false;
      target_district_id := null;
    else
      known.day_districts := known.day_districts || target_district_id;
    end if;
  end if;
  update public.user_districts
  set district_id = target_district_id, located_at = now(),
      day_districts = known.day_districts, changes_since = known.changes_since
  where user_id = target_user_id;

  select * into s from public.district_sessions
  where user_id = target_user_id and status = 'open'
  for no key update;
  if s.id is not null and s.district_id is distinct from target_district_id
     and not coalesce((select d.open from public.districts d where d.id = s.district_id), false)
  then
    update public.district_sessions set status = 'closed', closed_at = now() where id = s.id;
  end if;
  return allowed;
end;
$$;
