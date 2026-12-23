-- Bulgular F2–F8, F10, F12, F15, F17, F21, F23 (docs/decisions/engelleme.md → "Sızıntı düzeltmeleri").
-- An answer that differs because of a block, an identity switch or an older request ties an anonymous
-- nick to an account (rule 4) or tells of a block (rule 5). Here each of them gets an answer that also
-- comes without one.

-- 1. A check-in's id does not outlive its identity ------------------------------------------------
-- The id is the person's handle at a table (table_people, messages, games). The one identity switch
-- therefore goes on in a new check-in row: at once, or, for a person at a table (its seat keeps its
-- identity and its id), once that seat is over, the next time the check-in acts. Same visit: venue,
-- spot, start, end and key stay. `renewed` marks the row left behind, so that counts take one visit.
alter table public.table_sessions
  add column renewal_due boolean not null default false,
  add column renewed boolean not null default false;

create function private.renew_checkin(old public.table_sessions)
returns public.table_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  created public.table_sessions;
begin
  update public.table_sessions
  set status = 'ended', ended_at = now(), renewal_due = false, renewed = true
  where id = old.id;
  insert into public.table_sessions
    (user_id, venue_id, gps_accuracy_m, created_at, expires_at, participation, spot_id, checkin_key,
     identity_mode, identity_switches)
  values
    (old.user_id, old.venue_id, old.gps_accuracy_m, old.created_at, old.expires_at,
     old.participation, old.spot_id, old.checkin_key, old.identity_mode, old.identity_switches)
  returning * into created;
  -- A capsule stays sealed until its writer leaves: it goes on with the visit.
  update public.venue_capsules set session_id = created.id where session_id = old.id;
  return created;
end;
$$;
revoke all on function private.renew_checkin(public.table_sessions) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION private.active_session_for_update(target_user_id uuid)
 RETURNS table_sessions
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  s public.table_sessions;
begin
  -- Waits here for a renewal of the same check-in; the next statement reads the row it left.
  perform 1 from public.table_sessions
  where user_id = target_user_id and status = 'active'
  for no key update;
  select * into s
  from public.table_sessions
  where user_id = target_user_id and status = 'active' and expires_at > now()
  for no key update;
  if not found then
    raise exception using errcode = 'P0001', message = 'no_active_table';
  end if;
  if s.renewal_due and private.open_room_of_session(s.id) is null then
    s := private.renew_checkin(s);
  end if;
  return s;
end;
$function$;

CREATE OR REPLACE FUNCTION public.set_checkin_identity(target_user_id uuid, new_mode text)
 RETURNS table_sessions
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  ts public.table_sessions;
begin
  if new_mode not in ('anonymous', 'profiled') then
    raise exception using errcode = 'P0001', message = 'bad_request';
  end if;
  -- Waits here for a renewal of the same check-in; the next statement reads the row it left.
  perform 1 from public.table_sessions
  where user_id = target_user_id and status = 'active'
  for no key update;
  select * into ts from public.table_sessions
  where user_id = target_user_id and status = 'active' and expires_at > now()
  for no key update;
  if ts.id is null then
    raise exception using errcode = 'P0001', message = 'no_active_table';
  end if;
  if ts.identity_mode = new_mode then
    return ts;
  end if;
  if ts.identity_switches >= 1 then
    raise exception using errcode = 'P0001', message = 'identity_switch_used';
  end if;
  if private.has_open_request(ts.id) then
    raise exception using errcode = 'P0001', message = 'request_pending';
  end if;
  if new_mode = 'profiled' and not public.has_profile_photo(target_user_id) then
    raise exception using errcode = 'P0001', message = 'photo_required';
  end if;
  update public.table_sessions
  set identity_mode = new_mode,
      identity_switches = identity_switches + 1,
      renewal_due = true
  where id = ts.id
  returning * into ts;
  if private.open_room_of_session(ts.id) is null then
    ts := private.renew_checkin(ts);
  end if;
  return ts;
end;
$function$;

CREATE OR REPLACE FUNCTION public.start_table_session(target_user_id uuid, target_venue_id uuid, consent_version text, accuracy_m real DEFAULT NULL::real, new_spot_id uuid DEFAULT NULL::uuid, new_checkin_key uuid DEFAULT NULL::uuid)
 RETURNS table_sessions
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  created public.table_sessions;
  old_session_id uuid;
begin
  perform private.check_spot(target_venue_id, new_spot_id);

  update public.profiles
  set location_consent_at = now(), location_consent_version = consent_version
  where id = target_user_id
    and location_consent_version is distinct from consent_version;

  -- Waits here for a renewal of the same check-in; the next statement reads the row it left.
  perform 1 from public.table_sessions
  where user_id = target_user_id and status = 'active'
  for no key update;
  if new_checkin_key is not null then
    select * into created from public.table_sessions
    where user_id = target_user_id
      and status = 'active'
      and checkin_key = new_checkin_key
      and venue_id = target_venue_id
      and spot_id is not distinct from new_spot_id
      and expires_at > now()
    for no key update;
    if found then
      return created;
    end if;
  end if;

  for old_session_id in
    select id from public.table_sessions
    where user_id = target_user_id and status = 'active'
    for no key update
  loop
    perform private.release_rooms_of_session(old_session_id);
    update public.table_sessions set status = 'ended', ended_at = now() where id = old_session_id;
  end loop;

  insert into public.table_sessions
    (user_id, venue_id, gps_accuracy_m, spot_id, checkin_key, expires_at, identity_mode)
  values
    (target_user_id, target_venue_id, accuracy_m, new_spot_id, new_checkin_key,
     now() + interval '4 hours',
     case
       when (select default_participation from public.profiles where id = target_user_id)
           = 'profile'
         and public.has_profile_photo(target_user_id) then 'profiled'
       else 'anonymous'
     end)
  returning * into created;

  return created;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.end_table_session(target_user_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  old_session_id uuid;
  ended boolean := false;
begin
  -- Waits here for a renewal of the same check-in; the next statement reads the row it left.
  perform 1 from public.table_sessions
  where user_id = target_user_id and status = 'active'
  for no key update;
  for old_session_id in
    select id from public.table_sessions
    where user_id = target_user_id and status = 'active'
    for no key update
  loop
    perform private.release_rooms_of_session(old_session_id);
    update public.table_sessions set status = 'ended', ended_at = now() where id = old_session_id;
    ended := true;
  end loop;
  return ended;
end;
$function$
;

-- Whether "Katıl" at this table already came back unavailable in this visit (MVP_SPEC §4.4), under
-- either id of the check-in.
create function private.refused_this_visit(target_room_id uuid, target_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.table_sessions mine
    join public.table_sessions visit
      on visit.user_id = mine.user_id and visit.created_at = mine.created_at
    join public.join_requests jr on jr.requester_session_id = visit.id
    where mine.id = target_session_id
      and jr.room_id = target_room_id
      and not jr.as_member
      and jr.status <> 'accepted'
      and jr.expires_at <= now()
  );
$$;
revoke all on function private.refused_this_visit(uuid, uuid) from public, anon, authenticated;

-- 2. Join requests ----------------------------------------------------------------------------------
-- The owner reads what waits, and only the columns the app shows: a request refused by the server
-- across a block would otherwise sit there, declined by nobody.
drop policy "join_requests: room owner reads" on public.join_requests;
create policy "join_requests: room owner reads"
  on public.join_requests for select
  to authenticated
  using (status = 'pending' and private.is_room_owner(room_id));
revoke select on table public.join_requests from authenticated;
grant select (id, room_id, requester_alias, requester_phones, requester_profiled, as_member, status,
              created_at, expires_at)
  on table public.join_requests to authenticated;

-- A seat the owner's block took away. The person reads "Masa bitti" (rule 5), so the table is gone
-- from its lobby too, as after a removal; nothing says which of the two it was.
alter table public.room_members add column blocked_out boolean not null default false;

CREATE OR REPLACE FUNCTION public.safety_block(target_user_id uuid, target_room_id uuid, target_session_id uuid DEFAULT NULL::uuid)
 RETURNS rooms
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  caller public.table_sessions;
  r public.rooms;
  target_seat public.room_members;
  blocked uuid;
begin
  select * into caller from public.table_sessions
  where user_id = target_user_id and status = 'active' and expires_at > now();
  if target_session_id is not null and caller.id is not null
    and caller.id = (select owner_session_id from public.rooms where id = target_room_id)
  then
    perform 1 from public.table_sessions
    where id in (caller.id, target_session_id)
    order by id
    for no key update;
  end if;

  caller := private.active_session_for_update(target_user_id);
  select * into r from public.rooms where id = target_room_id for update;
  if r.id is null or r.status = 'closed' or not exists (
    select 1 from public.room_members
    where room_id = r.id and session_id = caller.id and left_at is null
  ) then
    raise exception using errcode = 'P0001', message = 'not_in_room';
  end if;
  if target_session_id is null or target_session_id = caller.id then
    raise exception using errcode = 'P0001', message = 'nothing_to_block';
  end if;
  select * into target_seat from public.room_members
  where room_id = r.id and session_id = target_session_id and left_at is null;
  select user_id into blocked from public.table_sessions where id = target_session_id;
  if target_seat.id is null or blocked is null or blocked = target_user_id then
    raise exception using errcode = 'P0001', message = 'nothing_to_block';
  end if;

  perform private.add_block(target_user_id, blocked, target_seat.alias, target_seat.profiled);

  if caller.id = r.owner_session_id then
    update public.room_members set blocked_out = true where id = target_seat.id;
    return private.leave_room(r.id, target_session_id, 'removed');
  end if;
  return private.leave_room(r.id, caller.id, 'block');
end;
$function$;

CREATE OR REPLACE FUNCTION public.venue_tables(target_venue_id uuid)
 RETURNS TABLE(room_id uuid, name text, icon text, phones smallint, open boolean, intent text, game_tag text, spot_id uuid, spot_name text, waiting_since timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with me as (
    select ts.id as session_id, ts.user_id
    from public.table_sessions ts
    where ts.user_id = (select auth.uid())
      and ts.venue_id = target_venue_id
      and ts.status = 'active'
      and ts.expires_at > now()
  )
  select r.id, r.name, r.icon, r.phones, r.visibility = 'open',
         case when r.visibility = 'open' then r.intent end,
         case when r.visibility = 'open' then r.game_tag end,
         r.spot_id, sp.name,
         r.waiting_since
  from public.rooms r
  join public.table_sessions owner on owner.id = r.owner_session_id
  left join public.venue_spots sp on sp.id = r.spot_id
  cross join me
  where r.venue_id = target_venue_id
    and r.status <> 'closed'
    and owner.status = 'active'
    and owner.expires_at > now()
    and not exists (
      select 1 from public.room_members rm
      where rm.room_id = r.id and rm.session_id = me.session_id and rm.left_at is null
    )
    and not exists (
      select 1 from public.room_members rm
      join public.table_sessions ts on ts.id = rm.session_id
      where rm.room_id = r.id and (rm.removed_at is not null or rm.blocked_out)
        and ts.user_id = me.user_id
    )
    and not (r.visibility = 'open' and private.refused_this_visit(r.id, me.session_id))
  order by r.visibility = 'open' desc, r.waiting_since, r.id;
$function$;

CREATE OR REPLACE FUNCTION public.venue_chat_calls_for(target_user_id uuid, target_venue_id uuid)
 RETURNS TABLE(room_id uuid, game_tag text, called_at timestamp with time zone, ends_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with me as materialized (
    select s.id as session_id, s.venue_id
    from private.venue_chat_session(target_user_id, target_venue_id) s
    where s.id is not null
  )
  select r.id, r.game_tag, r.call_at, r.call_ends_at
  from public.rooms r
  join me on me.venue_id = r.venue_id
  join public.table_sessions owner on owner.id = r.owner_session_id
  where r.status <> 'closed'
    and r.visibility = 'open'
    and r.call_ends_at > now()
    and r.phones < private.max_table_phones()
    and owner.status = 'active'
    and owner.expires_at > now()
    and not exists (
      select 1 from public.room_members rm
      where rm.room_id = r.id and rm.session_id = me.session_id and rm.left_at is null
    )
    and not exists (
      select 1 from public.room_members rm
      join public.table_sessions ts on ts.id = rm.session_id
      where rm.room_id = r.id and (rm.removed_at is not null or rm.blocked_out)
        and ts.user_id = target_user_id
    )
    -- As the lobby: a request of the reader's that was declined or ran out hides the table (rule 5).
    and not private.refused_this_visit(r.id, me.session_id)
  order by r.call_at desc
  limit 20;
$function$;

CREATE OR REPLACE FUNCTION private.room_blocked_for(target_room_id uuid, target_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.room_members rm
    join public.table_sessions ts on ts.id = rm.session_id
    where rm.room_id = target_room_id and rm.left_at is null
      and private.is_blocked_between(ts.user_id, target_user_id)
  ) or exists (
    select 1
    from public.room_members rm
    join public.table_sessions ts on ts.id = rm.session_id
    where rm.room_id = target_room_id and (rm.removed_at is not null or rm.blocked_out)
      and ts.user_id = target_user_id
  );
$function$;

-- "Katıl" and "Bu masadayım" across a block or after a removal, the asker's own or that of a person
-- at the asking table: an ordinary request that nobody accepts. The row is declined from the start,
-- the owner hears nothing, and it counts as a request (one open, the hourly limit).
create or replace function private.request_refused(
  target_room_id uuid,
  asking_user_id uuid,
  asking_room_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from (
      select asking_user_id as user_id
      union
      select ts.user_id
      from public.room_members rm
      join public.table_sessions ts on ts.id = rm.session_id
      where rm.room_id = asking_room_id and rm.left_at is null
    ) coming
    where private.room_blocked_for(target_room_id, coming.user_id)
  );
$$;
revoke all on function private.request_refused(uuid, uuid, uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.rooms_request_join(target_user_id uuid, target_room_id uuid, ttl_seconds integer, max_per_hour integer, as_member boolean DEFAULT false)
 RETURNS join_requests
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  s public.table_sessions;
  mine public.rooms;
  r public.rooms;
  owner public.table_sessions;
  seat record;
  asked_alias text;
  asked_profiled boolean;
  asked_phones smallint := 1;
  created public.join_requests;
  refused boolean;
begin
  s := private.active_session_for_update(target_user_id);
  select * into mine from public.rooms where id = private.open_room_of_session(s.id);
  if mine.id is not null then
    if as_member then
      raise exception using errcode = 'P0001', message = 'already_in_table';
    end if;
    if mine.owner_session_id <> s.id then
      raise exception using errcode = 'P0001', message = 'not_owner';
    end if;
    select rm.alias, rm.profiled into seat from public.room_members rm
    where rm.room_id = mine.id and rm.session_id = s.id and rm.left_at is null;
    asked_alias := coalesce(mine.name, seat.alias);
    asked_profiled := seat.profiled;
    asked_phones := mine.phones;
  else
    select * into seat from private.table_seat(s.id);
    asked_alias := seat.alias;
    asked_profiled := seat.profiled;
  end if;

  -- The two tables in id order, as rooms_respond takes them (WazzupDevs/Kabuk#183): the target
  -- for no key update, the requester's own with the key share lock the request's
  -- requester_room_id takes anyway. An owner asking another table while it accepts that table's
  -- request into its own then waits instead of deadlocking, and two tables asking each other at
  -- once still do not wait on each other (no key update and key share do not conflict).
  if mine.id < target_room_id then
    perform 1 from public.rooms where id = mine.id for key share;
  end if;
  select * into r from public.rooms where id = target_room_id for no key update;
  if mine.id > target_room_id then
    perform 1 from public.rooms where id = mine.id for key share;
  end if;
  select * into owner from public.table_sessions where id = r.owner_session_id;
  if r.id is null
    or r.status = 'closed'
    or r.venue_id <> s.venue_id
    or r.id = mine.id
    or owner.status <> 'active'
    or owner.expires_at <= now()
    or r.visibility <> (case when as_member then 'private' else 'open' end)
    -- An 'unavailable' answer to "Katıl" from this table is final for this check-in (MVP_SPEC
    -- §4.4).
    or (not as_member and private.refused_this_visit(r.id, s.id))
  then
    raise exception using errcode = 'P0001', message = 'room_not_available';
  end if;

  if r.spot_id is distinct from s.spot_id then
    raise exception using errcode = 'P0001', message = 'different_spot';
  end if;
  if private.has_open_request(s.id) then
    raise exception using errcode = 'P0001', message = 'request_pending';
  end if;
  if (
    select count(*) from public.join_requests jr
    join public.table_sessions visit on visit.id = jr.requester_session_id
    where visit.user_id = s.user_id and visit.created_at = s.created_at
      and jr.created_at > now() - interval '1 hour'
  ) >= max_per_hour then
    raise exception using errcode = 'P0001', message = 'rate_limited';
  end if;
  if r.phones + asked_phones > private.max_table_phones() then
    raise exception using errcode = 'P0001', message = 'table_full';
  end if;

  refused := private.request_refused(r.id, s.user_id, mine.id);
  insert into public.join_requests
    (room_id, requester_session_id, requester_alias, requester_profiled, as_member,
     requester_room_id, requester_phones, expires_at, status, responded_at)
  values (r.id, s.id, asked_alias, asked_profiled, as_member, mine.id, asked_phones,
          now() + make_interval(secs => ttl_seconds),
          case when refused then 'declined' else 'pending' end, case when refused then now() end)
  returning * into created;
  return created;
end;
$function$;

-- An accept that fails for the asker's reasons (left, sat elsewhere, cannot sit, a block, a removal)
-- ends the request and returns it declined; the caller answers request_expired for all of them, and
-- no later accept can succeed. The owner's own reasons (table closed, visibility, table full) still raise.

CREATE OR REPLACE FUNCTION public.rooms_respond(target_user_id uuid, target_request_id uuid, accept boolean)
 RETURNS join_requests
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  jr public.join_requests;
  r public.rooms;
  w public.rooms;
  requester public.table_sessions;
  owner public.table_sessions;
  current_room uuid;
  coming smallint;
  mover record;
  locked uuid[];
  seat record;
begin
  select * into jr from public.join_requests where id = target_request_id;
  if jr.id is null then
    raise exception using errcode = 'P0001', message = 'request_not_found';
  end if;

  -- The requester's check-in, and for a "Katıl" with a table the check-ins of its people too, all
  -- in id order (read unlocked first, checked again below): a moved person checking in again,
  -- leaving or deleting the account at the same moment waits, and no seat is left behind.
  if accept then
    current_room := private.open_room_of_session(jr.requester_session_id);
  end if;
  select coalesce(array_agg(id order by id), '{}') into locked
  from (
    select ts.id from public.table_sessions ts
    where ts.id = jr.requester_session_id
       or ts.id in (
         select rm.session_id from public.room_members rm
         where rm.room_id = current_room and rm.left_at is null
       )
    order by ts.id
    for no key update
  ) held;
  select * into requester from public.table_sessions where id = jr.requester_session_id;
  perform 1 from public.rooms
  where id in (jr.room_id, coalesce(current_room, jr.room_id))
  order by id
  for update;
  select * into r from public.rooms where id = jr.room_id;
  if current_room is not null then
    select * into w from public.rooms where id = current_room;
  end if;
  perform 1 from public.room_members
  where room_id in (r.id, coalesce(w.id, r.id)) and left_at is null
  order by id
  for update;
  if accept then
    perform private.close_stale_member_rows(requester.id);
  end if;
  select * into jr from public.join_requests where id = target_request_id for update;
  select * into owner from public.table_sessions where id = r.owner_session_id;

  if jr.id is null or owner.user_id is distinct from target_user_id then
    raise exception using errcode = 'P0001', message = 'request_not_found';
  end if;
  -- The owner's table is gone (moved to another by its own "Katıl", or closed): its requests went
  -- with it.
  if r.status = 'closed' then
    raise exception using errcode = 'P0001', message = 'room_not_available';
  end if;
  if jr.status <> 'pending' or jr.expires_at <= now() then
    raise exception using errcode = 'P0001', message = 'request_expired';
  end if;
  if not accept then
    update public.join_requests set status = 'declined', responded_at = now()
    where id = jr.id returning * into jr;
    return jr;
  end if;

  if owner.status <> 'active' or owner.expires_at <= now()
    or private.open_room_of_session(requester.id) is distinct from current_room
    or r.visibility <> (case when jr.as_member then 'private' else 'open' end)
    -- Somebody sat down at the requester's table after the check-ins were locked.
    or exists (
      select 1 from public.room_members rm
      where rm.room_id = w.id and rm.left_at is null and not (rm.session_id = any (locked))
    )
  then
    raise exception using errcode = 'P0001', message = 'room_not_available';
  end if;
  if requester.status <> 'active' or requester.expires_at <= now()
    or requester.venue_id <> r.venue_id
    -- The requester is at the table it asked with, and still owns it (or at none).
    or current_room is distinct from jr.requester_room_id
    or (w.id is not null and (w.status = 'closed' or w.owner_session_id <> requester.id))
  then
    update public.join_requests set status = 'declined', responded_at = now()
    where id = jr.id returning * into jr;
    return jr;
  end if;
  -- The people who come: a moved table's people whose check-in is still on (one past its time
  -- leaves with the closing table), or the requester alone.
  coming := case
    when w.id is null then 1
    else (
      select count(*) from public.room_members rm
      join public.table_sessions ts on ts.id = rm.session_id
      where rm.room_id = w.id and rm.left_at is null
        and ts.status = 'active' and ts.expires_at > now()
    )
  end;
  if r.phones + coming > private.max_table_phones() then
    raise exception using errcode = 'P0001', message = 'table_full';
  end if;

  -- Nobody coming has a block with anybody at the table, or had their seat here taken away (K-88).
  if private.request_refused(r.id, requester.user_id, w.id) then
    update public.join_requests set status = 'declined', responded_at = now()
    where id = jr.id returning * into jr;
    return jr;
  end if;

  if w.id is not null then
    -- The moved table's own requests end first (rule 10: join_requests before the rows of the room
    -- its people leave).
    update public.join_requests set status = 'declined', responded_at = now()
    where room_id = w.id and status = 'pending';
    for mover in
      select rm.id, rm.session_id, rm.alias, rm.profiled, rm.look,
             ts.status = 'active' and ts.expires_at > now() as still_on
      from public.room_members rm
      join public.table_sessions ts on ts.id = rm.session_id
      where rm.room_id = w.id and rm.left_at is null
      order by rm.joined_at, rm.id
    loop
      update public.room_members set left_at = now() where id = mover.id;
      if mover.still_on then
        -- The seat keeps its identity, look included (K-10).
        insert into public.room_members (room_id, session_id, alias, profiled, look)
        values (r.id, mover.session_id, mover.alias, mover.profiled, mover.look);
      end if;
    end loop;
    -- Its pairs get their record before it closes, as at the end of a table: the movers' left_at
    -- is now() (audit VEN-7: people who sat together there for 20 minutes had no record of it).
    perform private.write_pair_history(w.id);
    update public.rooms set status = 'closed', closed_at = now(), phones = 0 where id = w.id;
  else
    -- A person alone sits with the check-in's identity at the accept, not at the request: one who
    -- switched to anonymous meanwhile sits anonymous (rule 4). One who cannot sit any more (a
    -- profiled identity whose photo went) finds the request gone.
    begin
      select * into seat from private.table_seat(requester.id);
    exception when sqlstate 'P0001' then
      update public.join_requests set status = 'declined', responded_at = now()
      where id = jr.id returning * into jr;
      return jr;
    end;
    insert into public.room_members (room_id, session_id, alias, profiled)
    values (r.id, requester.id, seat.alias, seat.profiled);
  end if;

  update public.rooms set phones = phones + coming, last_activity_at = now() where id = r.id;
  update public.join_requests set status = 'accepted', responded_at = now()
  where id = jr.id returning * into jr;
  return jr;
end;
$function$;

-- A new block ends every request waiting at the blocker's table and every invite waiting for the
-- blocker, whoever they are from: which one the block was about cannot be read from what is left.
-- Never waits for a lock (rule 10: the block paths may hold the pair lock already).
create function private.end_requests_on_block()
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
    join public.room_members rm on rm.session_id = ts.id and rm.left_at is null
    join public.join_requests jr on jr.room_id = rm.room_id and jr.status = 'pending'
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
revoke all on function private.end_requests_on_block() from public, anon, authenticated;
create trigger blocks_end_requests
  after insert on public.blocks
  for each row execute function private.end_requests_on_block();

-- 3. rooms/answer-invite: an invite that cannot seat its receiver for the table's reasons ends in the
-- same call (status 'expired', the caller answers invite_unavailable): neither the bell nor a second
-- try tells a block from a table that closed or filled up. A person
-- moving from another table sits down with a check-in of its new identity (1).

CREATE OR REPLACE FUNCTION public.rooms_answer_invite(target_user_id uuid, target_invite_id uuid, accept boolean)
 RETURNS TABLE(invite table_invites, left_room_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  inv public.table_invites;
  s public.table_sessions;
  r public.rooms;
  inviter public.table_sessions;
  current_room uuid;
  seat record;
begin
  select * into inv from public.table_invites where id = target_invite_id;
  if inv.id is null or inv.to_user_id is distinct from target_user_id then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  if not accept then
    update public.table_invites set status = 'declined', responded_at = now()
    where id = inv.id and status = 'pending'
    returning * into inv;
    if inv.id is null then
      select * into inv from public.table_invites where id = target_invite_id;
    end if;
    return query select inv, null::uuid;
    return;
  end if;

  s := private.active_session_for_update(target_user_id);
  current_room := private.open_room_of_session(s.id);
  perform 1 from public.rooms
  where id in (inv.room_id, coalesce(current_room, inv.room_id))
  order by id
  for update;
  perform 1 from public.room_members
  where room_id in (inv.room_id, coalesce(current_room, inv.room_id)) and left_at is null
  order by id
  for update;
  select * into inv from public.table_invites where id = target_invite_id for update;
  select * into r from public.rooms where id = inv.room_id;
  -- The inviter's check-in, read only, as rooms_respond reads the owner's.
  select * into inviter from public.table_sessions where id = inv.from_session_id;

  if current_room is not distinct from r.id and r.status <> 'closed' then
    update public.table_invites set status = 'accepted', responded_at = now()
    where id = inv.id and status = 'pending'
    returning * into inv;
    if inv.id is null then
      select * into inv from public.table_invites where id = target_invite_id;
    end if;
    return query select inv, null::uuid;
    return;
  end if;
  -- The receiver is at another venue or spot than the table: its own to change, the invite waits.
  if inv.status <> 'pending' or r.venue_id <> s.venue_id or r.spot_id is distinct from s.spot_id then
    raise exception using errcode = 'P0001', message = 'invite_unavailable';
  end if;
  if inv.expires_at <= now()
     or r.status = 'closed'
     or r.owner_session_id <> inv.from_session_id
     or inviter.status <> 'active' or inviter.expires_at <= now()
     or not private.are_friends(inviter.user_id, target_user_id)
     or r.phones >= private.max_table_phones()
     or private.room_blocked_for(r.id, target_user_id)
  then
    update public.table_invites set status = 'expired', responded_at = now()
    where id = inv.id
    returning * into inv;
    return query select inv, null::uuid;
    return;
  end if;

  select * into seat from private.table_seat(s.id);
  if current_room is not null then
    perform private.leave_room(current_room, s.id, 'invite');
    if s.renewal_due then
      s := private.renew_checkin(s);
    end if;
  end if;
  perform private.close_stale_member_rows(s.id);
  insert into public.room_members (room_id, session_id, alias, profiled)
  values (r.id, s.id, seat.alias, seat.profiled);
  update public.rooms set phones = phones + 1, last_activity_at = now() where id = r.id;
  update public.table_invites set status = 'accepted', responded_at = now()
  where id = inv.id
  returning * into inv;
  return query select inv, current_room;
end;
$function$;

-- 4. Friend requests ----------------------------------------------------------------------------------
-- The two identities a request shows: the sender's to its receiver and the receiver's to its sender.
-- From a chat or the feed both are profiled; from a play history each is the one of that table.
create function private.request_faces(fr public.friend_requests)
returns table (from_profiled boolean, to_profiled boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    fr.source = 'venue_chat' or coalesce((
      select h.other_profiled from public.play_history h
      where h.user_id = fr.to_user_id and h.encounter_id = fr.encounter_id
        and h.other_user_id = fr.from_user_id
    ), false),
    fr.source = 'venue_chat' or coalesce((
      select h.other_profiled from public.play_history h
      where h.user_id = fr.from_user_id and h.encounter_id = fr.encounter_id
        and h.other_user_id = fr.to_user_id
    ), false);
$$;
revoke all on function private.request_faces(public.friend_requests) from public, anon, authenticated;

-- Whether a waiting request shows, and can be answered: no block names an identity it shows. A
-- block on the sender's other identity changes nothing here (it would name it).
create function private.request_open(fr public.friend_requests)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not private.block_hides(fr.to_user_id, fr.from_user_id, f.from_profiled)
     and not private.block_hides(fr.from_user_id, fr.to_user_id, f.to_profiled)
  from private.request_faces(fr) f;
$$;
revoke all on function private.request_open(public.friend_requests) from public, anon, authenticated;

-- A block that no friendship outlives: on the account or on a profile, either way.
create function private.named_block_between(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks
    where ((blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
      and scope in ('account', 'profiled')
  );
$$;
revoke all on function private.named_block_between(uuid, uuid) from public, anon, authenticated;

-- The other person's waiting request that a press answers: only where both people show the same
-- identities in the request and in the press. Otherwise the press is an ordinary request and the
-- other one keeps waiting: answering it would tie a nick to a name. The caller holds the pair lock
-- and has locked the pair's presses. `pressed_encounter` is null for a chat or the feed.
create function private.answered_request(
  presser uuid,
  other uuid,
  pressed_encounter uuid,
  both_profiled boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  fr public.friend_requests;
  same boolean;
begin
  select * into fr from public.friend_requests
  where from_user_id = other and to_user_id = presser and status = 'pending'
  for update;
  if fr.id is null or private.named_block_between(presser, other)
     or not private.request_open(fr) then
    return null;
  end if;
  select fr.encounter_id is not distinct from pressed_encounter
         or (both_profiled and f.from_profiled and f.to_profiled)
    into same
  from private.request_faces(fr) f;
  return case when same then fr.id end;
end;
$$;
revoke all on function private.answered_request(uuid, uuid, uuid, boolean)
  from public, anon, authenticated;

-- Only the request that was answered turns 'accepted' (the bell names the person). The pair's other
-- waiting request goes only if it names both; one that shows a nick keeps waiting for its answer:
-- gone at this moment, it would tie the nick to the new friend.
drop function private.make_friends(uuid, uuid, text);

CREATE OR REPLACE FUNCTION private.make_friends(a uuid, b uuid, new_source text, answered uuid DEFAULT NULL::uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  created boolean;
begin
  delete from public.friend_presses
  where to_profiled
    and ((from_user_id = a and to_user_id = b) or (from_user_id = b and to_user_id = a));
  insert into public.friendships (user_a, user_b, source)
  values (least(a, b), greatest(a, b), new_source)
  on conflict do nothing;
  created := found;
  insert into public.dm_threads (user_a, user_b)
  values (least(a, b), greatest(a, b))
  on conflict do nothing;
  update public.friend_requests
  set status = 'accepted', responded_at = coalesce(responded_at, now())
  where id = answered and status = 'pending';
  delete from public.friend_requests fr
  where fr.status = 'pending'
    and ((fr.from_user_id = a and fr.to_user_id = b) or (fr.from_user_id = b and fr.to_user_id = a))
    and (select f.from_profiled and f.to_profiled from private.request_faces(fr) f);
  return created;
end;
$function$;
revoke all on function private.make_friends(uuid, uuid, text, uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.friends_request(target_user_id uuid, target_history_id uuid)
 RETURNS TABLE(outcome text, other_user_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  h public.play_history;
  answered uuid;
  press_id uuid;
  new_id uuid;
begin
  select * into h from private.own_history(target_user_id, target_history_id);
  if h.id is null then
    return query select 'ok'::text, null::uuid;
    return;
  end if;
  update public.play_history set friend_action_at = coalesce(friend_action_at, now())
  where id = h.id;

  if h.other_user_id is null then
    perform private.friend_press(target_user_id, null, 'history', h.id, h.other_alias,
                                 coalesce(h.other_profiled, false), null);
    return query select 'ok'::text, null::uuid;
    return;
  end if;
  perform private.lock_pair(target_user_id, h.other_user_id);
  if private.are_friends(target_user_id, h.other_user_id)
     and coalesce(h.other_profiled, false) then
    return query select 'already_friends'::text, null::uuid;
    return;
  end if;
  press_id := private.friend_press(target_user_id, h.other_user_id, 'history', h.id,
                                   h.other_alias, coalesce(h.other_profiled, false), null);
  -- K-75 (rule 4): a friend who sat anonymously is told apart from nobody: the press is
  -- swallowed as across a block (rule 5's silent pattern), nothing else changes.
  if private.are_friends(target_user_id, h.other_user_id) then
    return query select 'ok'::text, null::uuid;
    return;
  end if;

  perform private.lock_presses(target_user_id, h.other_user_id);
  answered := private.answered_request(target_user_id, h.other_user_id, h.encounter_id, 
    coalesce(h.other_profiled, false) and coalesce((
      select theirs.other_profiled from public.play_history theirs
      where theirs.user_id = h.other_user_id and theirs.encounter_id = h.encounter_id
        and theirs.other_user_id = target_user_id
    ), false));
  if answered is not null then
    perform private.make_friends(target_user_id, h.other_user_id, 'request', answered);
    return query select 'friendship_created'::text, h.other_user_id;
    return;
  end if;
  if private.is_blocked_between(target_user_id, h.other_user_id) then
    return query select 'ok'::text, null::uuid;
    return;
  end if;

  if private.friend_withdrawn_today(target_user_id, h.other_user_id) then
    return query select 'ok'::text, null::uuid;
    return;
  end if;
  insert into public.friend_requests (from_user_id, to_user_id, encounter_id)
  values (target_user_id, h.other_user_id, h.encounter_id)
  on conflict (from_user_id, to_user_id) do nothing
  returning id into new_id;
  if new_id is null then
    return query select 'ok'::text, null::uuid;
    return;
  end if;
  update public.friend_presses set requested_at = now() where id = press_id;
  return query select 'request_created'::text, h.other_user_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.friends_request_venue_chat(target_user_id uuid, target_message_id uuid, daily_max integer)
 RETURNS TABLE(outcome text, other_user_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  m public.venue_chat_messages;
  answered uuid;
  sent_today integer;
  venue_name text;
  my_name text;
  their_name text;
  press_id uuid;
  new_id uuid;
begin
  select * into m from private.visible_venue_chat_message(target_user_id, target_message_id);
  if m.id is null or not m.profiled or m.hidden_at is not null
     or m.sender_user_id = target_user_id then
    return query select 'ok'::text, null::uuid;
    return;
  end if;
  perform private.lock_pair(target_user_id, m.sender_user_id);
  if private.are_friends(target_user_id, m.sender_user_id) then
    return query select 'already_friends'::text, null::uuid;
    return;
  end if;

  -- The press is kept whatever happens next: the sender's list shows it as waiting.
  -- The chat's name (the university's for a campus of one), never the sender's campus.
  select coalesce(u.name, v.name) into venue_name
  from public.venues v left join public.universities u on u.id = v.university_id
  where v.id = m.venue_id;
  select display_name into my_name from public.profiles where id = target_user_id;
  select display_name into their_name from public.profiles where id = m.sender_user_id;
  press_id := private.friend_press(target_user_id, m.sender_user_id, 'venue_chat', null,
                                   their_name, true, venue_name);

  perform private.lock_presses(target_user_id, m.sender_user_id);
  answered := private.answered_request(target_user_id, m.sender_user_id, null, true);
  if answered is not null then
    perform private.make_friends(target_user_id, m.sender_user_id, 'request', answered);
    return query select 'friendship_created'::text, m.sender_user_id;
    return;
  end if;

  if private.is_blocked_between(target_user_id, m.sender_user_id) then
    return query select 'ok'::text, null::uuid;
    return;
  end if;

  -- The chats' requests of the last day, the ones taken back among them.
  select (select count(*) from public.friend_requests
          where from_user_id = target_user_id and source = 'venue_chat'
            and created_at > now() - interval '1 day')
       + (select count(*) from public.friend_presses
          where from_user_id = target_user_id and source <> 'history'
            and withdrawn_at > now() - interval '1 day')
  into sent_today;
  if sent_today >= daily_max
     or private.friend_withdrawn_today(target_user_id, m.sender_user_id) then
    return query select 'ok'::text, null::uuid;
    return;
  end if;

  insert into public.friend_requests (from_user_id, to_user_id, source, venue_chat_context)
  values (target_user_id, m.sender_user_id, 'venue_chat',
          jsonb_build_object('venueName', venue_name, 'fromName', my_name, 'toName', their_name))
  on conflict (from_user_id, to_user_id) do nothing
  returning id into new_id;
  if new_id is null then
    return query select 'ok'::text, null::uuid;
    return;
  end if;
  update public.friend_presses set requested_at = now() where id = press_id;
  return query select 'request_created'::text, m.sender_user_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.friends_request_district_chat(target_user_id uuid, target_message_id uuid, daily_max integer)
 RETURNS TABLE(outcome text, other_user_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  m public.district_chat_messages;
  answered uuid;
  sent_today integer;
  chat_name text;
  my_name text;
  their_name text;
  press_id uuid;
  new_id uuid;
begin
  select * into m from private.visible_district_chat_message(target_user_id, target_message_id);
  if m.id is null or not m.profiled or m.hidden_at is not null
     or m.sender_user_id = target_user_id then
    return query select 'ok'::text, null::uuid;
    return;
  end if;
  perform private.lock_pair(target_user_id, m.sender_user_id);
  if private.are_friends(target_user_id, m.sender_user_id) then
    return query select 'already_friends'::text, null::uuid;
    return;
  end if;

  select d.name into chat_name
  from public.district_rooms r join public.districts d on d.id = r.district_id
  where r.id = m.room_id;
  select display_name into my_name from public.profiles where id = target_user_id;
  select display_name into their_name from public.profiles where id = m.sender_user_id;
  press_id := private.friend_press(target_user_id, m.sender_user_id, 'district_chat', null,
                                   their_name, true, chat_name);

  perform private.lock_presses(target_user_id, m.sender_user_id);
  answered := private.answered_request(target_user_id, m.sender_user_id, null, true);
  if answered is not null then
    perform private.make_friends(target_user_id, m.sender_user_id, 'request', answered);
    return query select 'friendship_created'::text, m.sender_user_id;
    return;
  end if;

  if private.is_blocked_between(target_user_id, m.sender_user_id) then
    return query select 'ok'::text, null::uuid;
    return;
  end if;

  -- The chats' requests of the last day, the ones taken back among them.
  select (select count(*) from public.friend_requests
          where from_user_id = target_user_id and source = 'venue_chat'
            and created_at > now() - interval '1 day')
       + (select count(*) from public.friend_presses
          where from_user_id = target_user_id and source <> 'history'
            and withdrawn_at > now() - interval '1 day')
  into sent_today;
  if sent_today >= daily_max
     or private.friend_withdrawn_today(target_user_id, m.sender_user_id) then
    return query select 'ok'::text, null::uuid;
    return;
  end if;

  insert into public.friend_requests (from_user_id, to_user_id, source, venue_chat_context)
  values (target_user_id, m.sender_user_id, 'venue_chat',
          jsonb_build_object('venueName', chat_name, 'fromName', my_name, 'toName', their_name))
  on conflict (from_user_id, to_user_id) do nothing
  returning id into new_id;
  if new_id is null then
    return query select 'ok'::text, null::uuid;
    return;
  end if;
  update public.friend_presses set requested_at = now() where id = press_id;
  return query select 'request_created'::text, m.sender_user_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.friends_request_venue_post(target_user_id uuid, target_post_id uuid, daily_max integer)
 RETURNS TABLE(outcome text, other_user_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  p public.venue_posts;
  answered uuid;
  sent_today integer;
  venue_name text;
  my_name text;
  their_name text;
  press_id uuid;
  new_id uuid;
begin
  select * into p from private.visible_venue_post(target_user_id, target_post_id);
  if p.id is null or p.hidden_at is not null or p.author_user_id = target_user_id then
    return query select 'ok'::text, null::uuid;
    return;
  end if;
  perform private.lock_pair(target_user_id, p.author_user_id);
  if private.are_friends(target_user_id, p.author_user_id) then
    return query select 'already_friends'::text, null::uuid;
    return;
  end if;

  -- The feed's name (the university's for a campus of one), never the author's campus.
  select coalesce(u.name, v.name) into venue_name
  from public.venues v left join public.universities u on u.id = v.university_id
  where v.id = p.venue_id;
  select display_name into my_name from public.profiles where id = target_user_id;
  select display_name into their_name from public.profiles where id = p.author_user_id;
  press_id := private.friend_press(target_user_id, p.author_user_id, 'venue_chat', null,
                                   their_name, true, venue_name);

  perform private.lock_presses(target_user_id, p.author_user_id);
  answered := private.answered_request(target_user_id, p.author_user_id, null, true);
  if answered is not null then
    perform private.make_friends(target_user_id, p.author_user_id, 'request', answered);
    return query select 'friendship_created'::text, p.author_user_id;
    return;
  end if;

  if private.is_blocked_between(target_user_id, p.author_user_id) then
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
     or private.friend_withdrawn_today(target_user_id, p.author_user_id) then
    return query select 'ok'::text, null::uuid;
    return;
  end if;

  insert into public.friend_requests (from_user_id, to_user_id, source, venue_chat_context)
  values (target_user_id, p.author_user_id, 'venue_chat',
          jsonb_build_object('venueName', venue_name, 'fromName', my_name, 'toName', their_name))
  on conflict (from_user_id, to_user_id) do nothing
  returning id into new_id;
  if new_id is null then
    return query select 'ok'::text, null::uuid;
    return;
  end if;
  update public.friend_presses set requested_at = now() where id = press_id;
  return query select 'request_created'::text, p.author_user_id;
end;
$function$;

-- The answer agrees with the lists (request_open). Accepted while a block names the other identity
-- of the pair ('account' or 'profiled'), no friendship can stand: the request goes as if withdrawn,
-- for good, and the caller answers request_not_found.

CREATE OR REPLACE FUNCTION public.friends_respond(target_user_id uuid, target_request_id uuid, accept boolean)
 RETURNS TABLE(outcome text, other_user_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  fr public.friend_requests;
begin
  select * into fr from public.friend_requests
  where id = target_request_id and to_user_id = target_user_id and status = 'pending';
  if fr.id is null or not private.request_open(fr) then
    raise exception using errcode = 'P0001', message = 'request_not_found';
  end if;
  perform private.lock_pair(target_user_id, fr.from_user_id);
  perform private.lock_presses(target_user_id, fr.from_user_id);
  select * into fr from public.friend_requests
  where id = target_request_id and to_user_id = target_user_id and status = 'pending'
  for update;
  if fr.id is null or not private.request_open(fr) then
    raise exception using errcode = 'P0001', message = 'request_not_found';
  end if;

  if not accept then
    update public.friend_requests set status = 'declined', responded_at = now() where id = fr.id;
    return query select 'declined'::text, null::uuid;
    return;
  end if;
  if private.named_block_between(target_user_id, fr.from_user_id) then
    delete from public.friend_requests where id = fr.id;
    return query select 'gone'::text, null::uuid;
    return;
  end if;
  perform private.make_friends(target_user_id, fr.from_user_id, 'request', fr.id);
  return query select 'friendship_created'::text, fr.from_user_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.my_notifications(target_user_id uuid)
 RETURNS TABLE(kind text, item_id uuid, created_at timestamp with time zone, source text, history_id uuid, other_alias text, venue_name text, public_id uuid, display_name text, birth_date date, photo_path text, status text, room_name text, phones smallint, expires_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select * from (
    select 'request'::text, fr.id, fr.created_at, fr.source,
           h.id, h.other_alias,
           case when fr.source = 'venue_chat' then fr.venue_chat_context ->> 'venueName' end,
           case when fr.status = 'accepted' then p.public_id end,
           case when fr.source = 'venue_chat' or fr.status = 'accepted' then p.display_name end,
           case when fr.source = 'venue_chat' then p.birth_date end,
           case when (fr.source = 'venue_chat' or fr.status = 'accepted')
                     and p.photo_hidden_at is null then p.photo_path end,
           fr.status, null::text, null::smallint, null::timestamptz
    from public.friend_requests fr
    join public.profiles p on p.id = fr.from_user_id
    left join public.play_history h
      on fr.source = 'encounter' and h.user_id = fr.to_user_id
         and h.encounter_id = fr.encounter_id
    where fr.to_user_id = target_user_id
      and ((fr.status = 'pending' and private.request_open(fr))
           or (fr.status = 'accepted' and fr.responded_at > now() - interval '7 days'
               and private.are_friends(fr.from_user_id, fr.to_user_id)
               and not private.is_blocked_between(fr.from_user_id, fr.to_user_id)))
      and (fr.source = 'venue_chat' or h.id is not null)

    union all
    select 'accepted', fr.id, fr.responded_at, fr.source, null, null, null,
           p.public_id, p.display_name, null,
           case when p.photo_hidden_at is null then p.photo_path end,
           fr.status, null, null, null
    from public.friend_requests fr
    join public.profiles p on p.id = fr.to_user_id
    where fr.from_user_id = target_user_id
      and fr.status = 'accepted' and fr.responded_at > now() - interval '7 days'
      and private.are_friends(fr.from_user_id, fr.to_user_id)
      and not private.is_blocked_between(fr.from_user_id, fr.to_user_id)

    union all
    select 'match', null, f.created_at, f.source, null, null, null,
           p.public_id, p.display_name, null,
           case when p.photo_hidden_at is null then p.photo_path end,
           null, null, null, null
    from public.friendships f
    join public.profiles p
      on p.id = case when f.user_a = target_user_id then f.user_b else f.user_a end
    where (f.user_a = target_user_id or f.user_b = target_user_id)
      and f.source = 'room_end_mutual' and f.created_at > now() - interval '7 days'
      and not private.is_blocked_between(f.user_a, f.user_b)
      -- The caller pressed first at the encounter that matched (its latest one with both intents).
      and exists (
        select 1 from (
          select mine.created_at < theirs.created_at as first
          from public.mutual_friend_intents mine
          join public.mutual_friend_intents theirs
            on theirs.encounter_id = mine.encounter_id and theirs.user_id = p.id
          where mine.user_id = target_user_id
          order by greatest(mine.created_at, theirs.created_at) desc
          limit 1
        ) matched
        where matched.first
      )

    union all
    select 'invite', ti.id, ti.created_at, null, null, null, null,
           p.public_id, p.display_name, null,
           case when p.photo_hidden_at is null then p.photo_path end,
           case when ti.status = 'pending' and ti.expires_at <= now() then 'expired'
                else ti.status end,
           ti.room_name, ti.phones, ti.expires_at
    from public.table_invites ti
    join public.table_sessions ts on ts.id = ti.from_session_id
    join public.profiles p on p.id = ts.user_id
    where ti.to_user_id = target_user_id
      and ti.created_at > now() - interval '1 day'
      and private.are_friends(ts.user_id, ti.to_user_id)
      and not private.is_blocked_between(ts.user_id, ti.to_user_id)
  ) listed (kind, item_id, created_at, source, history_id, other_alias, venue_name, public_id,
            display_name, birth_date, photo_path, status, room_name, phones, expires_at)
  order by listed.created_at desc
  limit 100;
$function$;

CREATE OR REPLACE FUNCTION public.my_incoming_requests()
 RETURNS TABLE(request_id uuid, history_id uuid, played_at timestamp with time zone, concept text, other_alias text, other_headcount smallint, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select fr.id, h.id, h.played_at, h.concept, h.other_alias, h.other_headcount, fr.created_at
  from public.friend_requests fr
  join public.play_history h
    on h.user_id = fr.to_user_id and h.encounter_id = fr.encounter_id
  where fr.to_user_id = (select auth.uid())
    and fr.status = 'pending'
    and private.request_open(fr)
  order by fr.created_at desc;
$function$;

CREATE OR REPLACE FUNCTION public.friends_incoming_venue_chat(target_user_id uuid)
 RETURNS TABLE(request_id uuid, venue_name text, display_name text, birth_date date, photo_path text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select fr.id, fr.venue_chat_context ->> 'venueName', p.display_name, p.birth_date,
         case when p.photo_hidden_at is null then p.photo_path end, fr.created_at
  from public.friend_requests fr
  join public.profiles p on p.id = fr.from_user_id
  where fr.to_user_id = target_user_id
    and fr.source = 'venue_chat'
    and fr.status = 'pending'
    and private.request_open(fr)
  order by fr.created_at desc;
$function$;

-- The old reader (no installed app calls it): 'accepted' names a friend, so only where the row shows
-- the person's profile already.

CREATE OR REPLACE FUNCTION public.my_sent_requests()
 RETURNS TABLE(history_id uuid, played_at timestamp with time zone, concept text, other_alias text, status text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select h.id, h.played_at, h.concept, h.other_alias,
         case when h.other_user_id is not null and h.other_profiled
                   and private.are_friends(h.user_id, h.other_user_id)
              then 'accepted' else 'pending' end,
         h.friend_action_at
  from public.play_history h
  where h.user_id = (select auth.uid())
    and h.friend_action_at is not null
    and not h.reveal_mutual
    and h.available_at <= now()
  order by h.friend_action_at desc;
$function$;

-- 5. Usage counts: a renewed check-in is one visit; the tables opened with either row still count.
CREATE OR REPLACE FUNCTION public.admin_usage_stats(tz text DEFAULT 'Europe/Istanbul'::text, weeks integer DEFAULT 8, venue_limit integer DEFAULT 10)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with people as (
    select p.id, p.created_at
    from public.profiles p
    where not exists (select 1 from private.test_bots b where b.user_id = p.id)
  ),
  checkins as (
    select t.id, t.user_id, t.venue_id, t.created_at, t.renewed
    from public.table_sessions t
    join people p on p.id = t.user_id
  ),
  activity as (
    select c.user_id, c.created_at as at from checkins c
    union all
    select d.user_id, d.created_at from public.district_sessions d join people p on p.id = d.user_id
    union all
    select m.sender_user_id, m.created_at from public.dm_messages m join people p on p.id = m.sender_user_id
  ),
  opened as (
    select r.id, r.created_at
    from public.rooms r
    join checkins c on c.id = r.owner_session_id
  ),
  games as (
    select distinct g.room_id, g.completed_at
    from public.game_results g
    join people p on p.id = g.user_id
    where g.room_id is not null
  ),
  windows (name, since) as (
    values
      ('day', now() - interval '1 day'),
      ('week', now() - interval '7 days'),
      ('month', now() - interval '30 days')
  ),
  -- Weeks start on Monday in `tz`; the last one is the week running now.
  week_starts as (
    select (date_trunc('week', now() at time zone tz) - make_interval(weeks => n)) as local_start
    from generate_series(0, greatest(1, least(weeks, 12)) - 1) n
  ),
  week_bounds as (
    select local_start::date as week,
           local_start at time zone tz as since,
           (local_start + interval '7 days') at time zone tz as until
    from week_starts
  )
  select jsonb_build_object(
    'generated_at', now(),
    'tz', tz,
    'accounts', (select count(*) from people),
    'windows', (
      select jsonb_object_agg(w.name, jsonb_build_object(
        'new_accounts', (select count(*) from people p where p.created_at >= w.since),
        'active', (select count(distinct a.user_id) from activity a where a.at >= w.since),
        'checkins', (select count(*) from checkins c where not c.renewed and c.created_at >= w.since),
        'checkin_people', (select count(distinct c.user_id) from checkins c where c.created_at >= w.since),
        'tables', (select count(*) from opened t where t.created_at >= w.since),
        'games', (select count(*) from games g where g.completed_at >= w.since)
      ))
      from windows w
    ),
    'weeks', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'week', b.week,
        'new_accounts', (select count(*) from people p where p.created_at >= b.since and p.created_at < b.until),
        'active', (select count(distinct a.user_id) from activity a where a.at >= b.since and a.at < b.until),
        'checkins', (select count(*) from checkins c where not c.renewed and c.created_at >= b.since and c.created_at < b.until),
        'checkin_people', (select count(distinct c.user_id) from checkins c where c.created_at >= b.since and c.created_at < b.until),
        'tables', (select count(*) from opened t where t.created_at >= b.since and t.created_at < b.until),
        'games', (select count(*) from games g where g.completed_at >= b.since and g.completed_at < b.until)
      ) order by b.week), '[]'::jsonb)
      from week_bounds b
    ),
    'venues', (
      select coalesce(jsonb_agg(v order by v.checkins desc, v.name), '[]'::jsonb)
      from (
        select x.name, count(*) as checkins, count(distinct c.user_id) as people
        from checkins c
        join public.venues x on x.id = c.venue_id
        where not c.renewed and c.created_at >= now() - interval '30 days'
        group by x.id, x.name
        order by count(*) desc, x.name
        limit greatest(0, least(venue_limit, 50))
      ) v
    )
  );
$function$
;
