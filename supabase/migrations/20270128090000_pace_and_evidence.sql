-- Bulgular F19, F20, F22 (docs/decisions/konum-hizi.md).

-- 1. Check-in pace ----------------------------------------------------------------------------------
-- The position is the phone's own claim. What it may claim is bounded: check-ins an hour, venues a
-- day and the speed between two of them. Read from the check-ins kept anyway; nothing new is stored.
-- The caller asks for it only where the location is checked (not at an open venue, not for the
-- review account, not on the dev project). A visit whose check-in was renewed counts once
-- (created_at stays the same).
create function private.check_checkin_pace(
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
    where ts.user_id = target_user_id and ts.created_at > now() - interval '1 hour'
  ) >= hourly_max then
    raise exception using errcode = 'P0001', message = 'rate_limited';
  end if;
  if (
    select count(distinct ts.venue_id) from public.table_sessions ts
    where ts.user_id = target_user_id and ts.created_at > now() - interval '1 day'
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
revoke all on function private.check_checkin_pace(uuid, uuid, integer, integer, integer)
  from public, anon, authenticated;

-- start_table_session with the pace checked first, in one transaction: the person's profile is
-- locked (rule 10: profiles come first), so check-ins sent at once are counted one after another.
-- The same check-in sent again (new_checkin_key) returns the one it made, whatever the pace.
create function public.start_paced_table_session(
  target_user_id uuid,
  target_venue_id uuid,
  consent_version text,
  hourly_max integer,
  daily_venues integer,
  max_kmh integer,
  accuracy_m real default null,
  new_spot_id uuid default null,
  new_checkin_key uuid default null
)
returns public.table_sessions
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.profiles where id = target_user_id for no key update;
  if new_checkin_key is null or not exists (
    select 1 from public.table_sessions ts
    where ts.user_id = target_user_id and ts.status = 'active' and ts.expires_at > now()
      and ts.checkin_key = new_checkin_key and ts.venue_id = target_venue_id
      and ts.spot_id is not distinct from new_spot_id
  ) then
    perform private.check_checkin_pace(
      target_user_id, target_venue_id, hourly_max, daily_venues, max_kmh
    );
  end if;
  return public.start_table_session(
    target_user_id, target_venue_id, consent_version, accuracy_m, new_spot_id, new_checkin_key
  );
end;
$$;
revoke all on function public.start_paced_table_session(
  uuid, uuid, text, integer, integer, integer, real, uuid, uuid
) from public, anon, authenticated;
grant execute on function public.start_paced_table_session(
  uuid, uuid, text, integer, integer, integer, real, uuid, uuid
) to service_role;

-- 2. District changes -------------------------------------------------------------------------------
-- The same claim: a person is found in a new district a few times a day at most. Leaving every
-- district (null) is free, coming back to the same one is not a change. last_district_id has no
-- foreign key: a second one to districts would make the running function's embed ambiguous.
-- Over the limit the person is in no district (the old one must not stay, nor its open session) and
-- the call answers false.
alter table public.user_districts
  add column last_district_id uuid,
  add column changes smallint not null default 0,
  add column changes_since timestamptz not null default now();
update public.user_districts set last_district_id = district_id;

drop function public.district_set(uuid, uuid);
create function public.district_set(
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
    known.changes := 0;
    known.changes_since := now();
  end if;
  if target_district_id is not null and known.last_district_id is distinct from target_district_id
  then
    if daily_max is not null and known.changes >= daily_max then
      allowed := false;
      target_district_id := null;
    else
      known.changes := known.changes + 1;
    end if;
  end if;
  update public.user_districts
  set district_id = target_district_id, located_at = now(),
      last_district_id = coalesce(target_district_id, known.last_district_id),
      changes = known.changes, changes_since = known.changes_since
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
revoke all on function public.district_set(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.district_set(uuid, uuid, integer) to service_role;

-- 3. A table's report says which lines the reported person and the reporter wrote ---------------------
-- By the account, not the check-in: a person who checked in again wrote under both.
create or replace function public.safety_report(target_user_id uuid, target_room_id uuid, new_reason text, target_session_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  p record;
  seat public.room_members;
  reported uuid;
  snapshot jsonb;
  report_id uuid;
begin
  select * into p from private.room_phone(target_user_id, target_room_id);
  select * into seat from public.room_members
  where room_id = target_room_id and session_id = p.session_id and left_at is null;
  if target_session_id is null or target_session_id = p.session_id or not exists (
    select 1 from public.room_members rm
    where rm.room_id = target_room_id and rm.session_id = target_session_id
  ) then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  select user_id into reported from public.table_sessions where id = target_session_id;

  select coalesce(jsonb_agg(jsonb_build_object(
           'alias', last50.sender_alias, 'body', last50.body, 'created_at', last50.created_at,
           'from', case last50.user_id
                     when target_user_id then 'reporter'
                     when reported then 'reported'
                     else 'other'
                   end
         ) order by last50.created_at), '[]'::jsonb)
  into snapshot
  from (
    select ts.user_id, m.sender_alias, m.body, m.created_at
    from public.messages m
    join public.table_sessions ts on ts.id = m.session_id
    where m.room_id = target_room_id and m.created_at >= seat.joined_at
    order by m.created_at desc
    limit 50
  ) last50;

  insert into public.reports (reporter_id, reported_user_id, room_id, reason, messages_snapshot)
  values (target_user_id, reported, target_room_id, new_reason, snapshot)
  returning id into report_id;
  return report_id;
end;
$$;

-- The same from a play history (safety/report and safety/block with a report).
create or replace function private.history_report(reporter uuid, h public.play_history, new_reason text, reported_photo_path text, photo bytea)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.profiles;
  snapshot jsonb;
begin
  if h.other_profiled then
    select * into p from public.profiles where id = h.other_user_id;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'alias', last50.sender_alias, 'body', last50.body, 'created_at', last50.created_at,
           'from', case last50.user_id
                     when reporter then 'reporter'
                     when h.other_user_id then 'reported'
                     else 'other'
                   end
         ) order by last50.created_at), '[]'::jsonb)
  into snapshot
  from (
    select ts.user_id, m.sender_alias, m.body, m.created_at
    from public.messages m
    join public.table_sessions ts on ts.id = m.session_id
    where m.room_id = h.room_id
      and m.created_at >= coalesce(h.started_at, '-infinity')
      and m.created_at <= h.played_at
    order by m.created_at desc
    limit 50
  ) last50;

  insert into public.reports (reporter_id, reported_user_id, room_id, reason, target_type,
                              history_id, context, messages_snapshot, profile_snapshot,
                              photo_copy)
  values (
    reporter, h.other_user_id, h.room_id, new_reason, 'history', h.id,
    jsonb_build_object('played_at', h.played_at, 'concept', h.concept, 'mode', h.mode,
                       'own_alias', h.own_alias, 'other_alias', h.other_alias,
                       'other_headcount', h.other_headcount, 'other_profiled', h.other_profiled,
                       'reveal_mutual', h.reveal_mutual),
    snapshot,
    case when p.id is not null then
      jsonb_build_object('display_name', p.display_name, 'bio', p.bio, 'photo_path', p.photo_path)
    end,
    case when p.photo_path is not null and p.photo_path = reported_photo_path then photo end
  );

  if p.id is not null then
    perform private.hide_photo_if_reported(p.id);
  end if;
end;
$$;
