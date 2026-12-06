-- Oyun geçmişi shows each person as they sat at the table (the owner's call, 6 Aralık; rule 4 now
-- says so): an anonymous seat by its capsule as drawn there (the seat's look, kept on the record),
-- a profiled one by its name and its profile photo. The photo is read through the friends function
-- and signed for an hour (`history_photos_for`): the person's photo of today (a replaced photo's
-- file is gone), none when it is hidden, the account is deleted or the reader has blocked that
-- identity (rule 5, block_hides). No profile id, no account id reaches the client (rule 4).

-- 1. The anonymous seat's capsule on the record. Read by its own reader (RLS: own rows once
-- available), as the nick beside it already is.
alter table public.play_history add column other_look text;
grant select (other_look) on table public.play_history to authenticated;

-- The records written before: the seat's look where the table's row still holds it.
update public.play_history h
set other_look = seat.look
from (
  select distinct on (rm.room_id, ts.user_id, rm.alias)
         rm.room_id, ts.user_id, rm.alias, rm.look
  from public.room_members rm
  join public.table_sessions ts on ts.id = rm.session_id
  where not rm.profiled and coalesce(rm.look, '') <> ''
  order by rm.room_id, ts.user_id, rm.alias, rm.joined_at desc
) seat
where not h.other_profiled
  and h.other_look is null
  and seat.room_id = h.room_id
  and seat.user_id = h.other_user_id
  and seat.alias = h.other_alias;

-- 2. The writer keeps the seat's look (a profiled seat keeps none).
create or replace function private.write_pair_history(
  target_room_id uuid,
  target_session_id uuid default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.rooms;
  played text;
  pair record;
  encounter uuid;
  written integer := 0;
  n integer;
begin
  select * into r from public.rooms where id = target_room_id;
  if r.id is null then
    return 0;
  end if;
  played := coalesce(r.concept, r.game_state -> 'lastGame' ->> 'concept', 'chat');

  for pair in
    with people as (
      select distinct on (rm.session_id) rm.session_id, rm.alias, rm.profiled, rm.look, ts.user_id
      from public.room_members rm
      join public.table_sessions ts on ts.id = rm.session_id
      where rm.room_id = r.id
        and (
          (target_session_id is not null
            and (rm.session_id = target_session_id or rm.left_at is null))
          or (target_session_id is null and (rm.left_at is null or rm.left_at = now()))
        )
      order by rm.session_id, rm.joined_at desc
    ),
    spans as (
      select rm.session_id, rm.joined_at as since, coalesce(rm.left_at, now()) as until
      from public.room_members rm
      where rm.room_id = r.id
    ),
    pairs as (
      select a.session_id as a_session, a.alias as a_alias, a.profiled as a_profiled,
             a.look as a_look, a.user_id as a_user,
             b.session_id as b_session, b.alias as b_alias, b.profiled as b_profiled,
             b.look as b_look, b.user_id as b_user
      from people a
      join people b on b.session_id > a.session_id and b.user_id <> a.user_id
      where target_session_id is null or target_session_id in (a.session_id, b.session_id)
    )
    select pairs.*, together.total, together.since
    from pairs
    cross join lateral (
      select sum(greatest(least(x.until, y.until) - greatest(x.since, y.since), interval '0'))
               as total,
             min(greatest(x.since, y.since)) filter (
               where least(x.until, y.until) > greatest(x.since, y.since)
             ) as since
      from spans x
      join spans y on y.session_id = pairs.b_session
      where x.session_id = pairs.a_session
    ) together
    where together.total >= interval '3 minutes'
  loop
    encounter := gen_random_uuid();
    insert into public.play_history (
      encounter_id, user_id, other_user_id, other_profiled, room_id, concept, mode, intent,
      own_alias, other_alias, other_headcount, started_at, played_at, available_at, friend_open,
      other_look
    )
    values
      (encounter, pair.a_user, pair.b_user, pair.b_profiled, r.id, played,
       case when played = 'tabu' then 'voice' else 'text' end, r.intent,
       pair.a_alias, pair.b_alias, 1, pair.since, now(), now(), true,
       case when pair.b_profiled then null else nullif(pair.b_look, '') end),
      (encounter, pair.b_user, pair.a_user, pair.a_profiled, r.id, played,
       case when played = 'tabu' then 'voice' else 'text' end, r.intent,
       pair.b_alias, pair.a_alias, 1, pair.since, now(), now(), true,
       case when pair.a_profiled then null else nullif(pair.a_look, '') end)
    on conflict do nothing;
    get diagnostics n = row_count;
    written := written + n;
  end loop;
  return written;
end;
$$;

-- 3. The profiled people's photos in the reader's own records: the record and the photo's path,
-- for the friends function to sign. Only the reader's own rows, only profiled seats.
create function public.history_photos_for(target_user_id uuid)
returns table (history_id uuid, photo_path text)
language sql
stable
security definer
set search_path = ''
as $$
  select h.id, p.photo_path
  from public.play_history h
  join public.profiles p on p.id = h.other_user_id
  where h.user_id = target_user_id
    and h.available_at <= now()
    and h.other_profiled
    and p.photo_path is not null
    and p.photo_hidden_at is null
    and not private.block_hides(target_user_id, h.other_user_id, true)
  order by h.played_at desc
  limit 100;
$$;

revoke all on function public.history_photos_for(uuid) from public, anon, authenticated;
grant execute on function public.history_photos_for(uuid) to service_role;
