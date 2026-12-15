-- Uzak Masa (deneme özelliği remote_table; docs/SPEC_V4.md §4.AI, docs/decisions/deneme-ozellikleri.md):
-- a table's owner looks for a table in another venue to play Signum against. Each table is one
-- team; inside a table everything stays face to face, between the two only game actions travel.
--
-- - remote_searches: the one table waiting for an opponent at a time per table (the owner's
--   "Uzak rakip ara"). A search is matched on request: the next owner who asks from another venue
--   takes the oldest waiting table (no pg_cron). Closed to clients.
-- - remote_matches: two matched tables, room_a < room_b. The game lives in room_b, the host; the
--   guest table room_a's people are game_players of the host table's game, team 'b' (Pembe), the
--   host's team 'a' (Mor). game_no is the host's game that is the match's. Closed to clients.
-- - What the other table sees: only what the lobby shows (name, icon, phone count) through
--   remote_match_for; never a venue, a place or a person. The guest reads the host's open Signum
--   state through it too (the key only once the game is over, as at any table). Session ids (a
--   check-in's pseudonym) of the opposing table are in that open state's seats.
-- - No chat between the tables and no play_history: the guest people are not room_members of the
--   host table, so no pair between the two tables is ever written.
-- - Realtime: match:{id}, data-free and server-only, says that the host's game moved (the guest's
--   phones read again); the members of either table listen while the match is active.
--
-- Locks (rule 10): check-in → the two tables by id (room_a, then room_b: the guest, then the host)
-- → remote_searches → remote_matches → room_members → game_players → game_secrets. A guest's game
-- action takes its check-in, then both tables by id. A guest leaving its table (any road) holds the
-- guest table and its room_members row and takes the host table after it (ascending ids; the one
-- exception to rooms → room_members) before stamping its game_players row. A table closing (any
-- road) holds itself; a closing guest takes the host table, then remote_matches; a closing host
-- takes remote_matches. Nothing that holds the host table ever waits for the guest's.
--
-- Rule 3 (one game a table): while the host plays the match's game, the guest table starts no
-- game or pre-game page of its own and moves into no table, nor takes one in (game_in_progress).
-- Rule 5: a block between the two tables' people is checked again under both tables' locks.

-- 1. Tables ---------------------------------------------------------------------------------------
create table public.remote_searches (
  room_id uuid primary key references public.rooms (id) on delete cascade,
  venue_id uuid not null references public.venues (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index remote_searches_created_idx on public.remote_searches (created_at);
create index remote_searches_venue_idx on public.remote_searches (venue_id);

alter table public.remote_searches enable row level security;
revoke all on table public.remote_searches from anon, authenticated;

create table public.remote_matches (
  id uuid primary key default gen_random_uuid(),
  room_a uuid not null references public.rooms (id) on delete cascade,
  room_b uuid not null references public.rooms (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'ended')),
  game_no integer,
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  check (room_a < room_b)
);

create index remote_matches_room_a_idx on public.remote_matches (room_a);
create index remote_matches_room_b_idx on public.remote_matches (room_b);
create unique index remote_matches_active_a on public.remote_matches (room_a)
  where status = 'active';
create unique index remote_matches_active_b on public.remote_matches (room_b)
  where status = 'active';

alter table public.remote_matches enable row level security;
revoke all on table public.remote_matches from anon, authenticated;

-- The active match a table is in, read without a lock.
create function private.remote_match_of(target_room_id uuid)
returns public.remote_matches
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.remote_matches
  where status = 'active' and (room_a = target_room_id or room_b = target_room_id)
  limit 1;
$$;

-- 2. Searching, matching, ending -----------------------------------------------------------------
-- The caller's table, read without a lock: an active check-in seated at it.
create function private.remote_seat_read(target_user_id uuid, target_room_id uuid)
returns table (session_id uuid, room public.rooms)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s public.table_sessions;
  r public.rooms;
begin
  select * into s from public.table_sessions
  where user_id = target_user_id and status = 'active' and expires_at > now();
  if s.id is null then
    raise exception using errcode = 'P0001', message = 'no_active_table';
  end if;
  select * into r from public.rooms where id = target_room_id;
  if r.id is null or r.status = 'closed' or not exists (
    select 1 from public.room_members rm
    where rm.room_id = r.id and rm.session_id = s.id and rm.left_at is null
  ) then
    raise exception using errcode = 'P0001', message = 'not_in_room';
  end if;
  return query select s.id, r;
end;
$$;

-- Whether any person of one table has a block with any person of the other (rule 5: no contact).
create function private.remote_blocked(room_x uuid, room_y uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.room_members mx
    join public.table_sessions sx on sx.id = mx.session_id
    join public.room_members my on my.room_id = room_y and my.left_at is null
    join public.table_sessions sy on sy.id = my.session_id
    where mx.room_id = room_x and mx.left_at is null
      and private.is_blocked_between(sx.user_id, sy.user_id)
  );
$$;

-- remote/search: the owner of an open table with no game and two phones or more. A table waiting
-- in another venue (the oldest, no block between the two tables' people) is matched at once;
-- otherwise this table waits. Locks: check-in → both tables by id → remote_searches →
-- remote_matches. Returns the table's remote state ('searching' or 'matched').
create function public.remote_search(target_user_id uuid, target_room_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.table_sessions;
  seat record;
  other uuid;
  r public.rooms;
  o public.rooms;
begin
  s := private.active_session_for_update(target_user_id);
  select * into seat from private.remote_seat_read(target_user_id, target_room_id);
  if (private.remote_match_of(target_room_id)).id is not null then
    return 'matched';
  end if;
  -- A candidate, read without a lock (rule 10: both tables are then locked by id and read again).
  select rs.room_id into other
  from public.remote_searches rs
  join public.rooms x on x.id = rs.room_id
  where rs.room_id <> target_room_id
    and rs.venue_id <> (seat.room).venue_id
    and x.status <> 'closed' and x.concept is null
    and not private.remote_blocked(target_room_id, rs.room_id)
  order by rs.created_at
  limit 1;

  perform 1 from public.rooms
  where id in (target_room_id, coalesce(other, target_room_id))
  order by id
  for update;
  select * into r from public.rooms where id = target_room_id;
  if r.status = 'closed' or not exists (
    select 1 from public.room_members rm
    where rm.room_id = r.id and rm.session_id = s.id and rm.left_at is null
  ) then
    raise exception using errcode = 'P0001', message = 'not_in_room';
  end if;
  if s.id <> r.owner_session_id then
    raise exception using errcode = 'P0001', message = 'not_owner';
  end if;
  if r.concept is not null or r.game_state ? 'pregame' then
    raise exception using errcode = 'P0001', message = 'game_in_progress';
  end if;
  if r.phones < 2 then
    raise exception using errcode = 'P0001', message = 'not_enough_players';
  end if;
  if (private.remote_match_of(r.id)).id is not null then
    return 'matched';
  end if;

  if other is not null then
    select * into o from public.rooms where id = other;
    if o.status <> 'closed' and o.concept is null and not (o.game_state ? 'pregame')
       and o.phones >= 2 and o.venue_id <> r.venue_id
       and (private.remote_match_of(o.id)).id is null
       and exists (select 1 from public.remote_searches where room_id = o.id)
       -- Rule 5, again under both tables' locks: a block found now leaves this table waiting.
       and not private.remote_blocked(r.id, o.id) then
      delete from public.remote_searches where room_id in (r.id, o.id);
      insert into public.remote_matches (room_a, room_b)
      values (least(r.id, o.id), greatest(r.id, o.id));
      -- Both tables' people read their table again (Postgres Changes of rooms).
      update public.rooms set last_activity_at = now() where id in (r.id, o.id);
      return 'matched';
    end if;
  end if;

  insert into public.remote_searches (room_id, venue_id)
  values (r.id, r.venue_id)
  on conflict (room_id) do nothing;
  update public.rooms set last_activity_at = now() where id = r.id;
  return 'searching';
end;
$$;

-- remote/cancel: the owner of either table stops the search or ends the match; a running game of
-- the match ends with it, abandoned (no result). Locks: check-in → both tables by id →
-- remote_searches → remote_matches → game_players (private.end_game).
create function public.remote_cancel(target_user_id uuid, target_room_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.table_sessions;
  m public.remote_matches;
  r public.rooms;
  host public.rooms;
begin
  s := private.active_session_for_update(target_user_id);
  perform private.remote_seat_read(target_user_id, target_room_id);
  m := private.remote_match_of(target_room_id);
  perform 1 from public.rooms
  where id in (target_room_id, coalesce(m.room_a, target_room_id), coalesce(m.room_b, target_room_id))
  order by id
  for update;
  select * into r from public.rooms where id = target_room_id;
  if s.id <> r.owner_session_id then
    raise exception using errcode = 'P0001', message = 'not_owner';
  end if;
  delete from public.remote_searches where room_id = r.id;
  select * into m from public.remote_matches where id = m.id and status = 'active' for update;
  if m.id is not null then
    update public.remote_matches set status = 'ended', ended_at = now() where id = m.id;
    select * into host from public.rooms where id = m.room_b;
    if host.concept = 'signum' and private.current_game_no(host.game_state) = m.game_no then
      perform private.end_game(host.id, true);
    end if;
    update public.rooms set last_activity_at = now() where id in (m.room_a, m.room_b);
  else
    update public.rooms set last_activity_at = now() where id = r.id;
  end if;
  return 'none';
end;
$$;

-- What a table's people read of its remote state (client RPC, read only): none, searching, or the
-- match with the opponent table as the lobby shows it (name, icon, phone count; never a venue or a
-- person), whether this table hosts the game, and for the guest the host's id and its open Signum
-- state of the match's game (running or just over).
create function public.remote_match_for(target_room_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m public.remote_matches;
  o public.rooms;
  host public.rooms;
  game jsonb;
begin
  if not private.is_room_member(target_room_id) then
    return jsonb_build_object('state', 'none');
  end if;
  m := private.remote_match_of(target_room_id);
  if m.id is null then
    return jsonb_build_object(
      'state',
      case when exists (select 1 from public.remote_searches where room_id = target_room_id)
           then 'searching' else 'none' end
    );
  end if;
  select * into o from public.rooms
  where id = case when m.room_a = target_room_id then m.room_b else m.room_a end;
  select * into host from public.rooms where id = m.room_b;
  if m.room_a = target_room_id and m.game_no is not null then
    if host.concept = 'signum' and private.current_game_no(host.game_state) = m.game_no then
      game := host.game_state;
    elsif host.game_state -> 'lastGame' -> 'signum' ->> 'gameNo' = m.game_no::text then
      game := jsonb_build_object(
        'gameNo', m.game_no,
        'lastGame', jsonb_build_object(
          'concept', 'signum',
          'abandoned', host.game_state -> 'lastGame' -> 'abandoned',
          'signum', host.game_state -> 'lastGame' -> 'signum'
        )
      );
    end if;
  end if;
  return jsonb_build_object(
    'state', 'matched',
    'matchId', m.id,
    'host', m.room_b = target_room_id,
    'hostRoomId', case when m.room_a = target_room_id then m.room_b end,
    'gameNo', m.game_no,
    'playing', coalesce(host.concept = 'signum' and private.current_game_no(host.game_state) = m.game_no, false),
    'game', game,
    'opponent', jsonb_build_object('name', o.name, 'icon', o.icon, 'phones', o.phones)
  );
end;
$$;

-- 3. Starting the match's Signum -----------------------------------------------------------------
-- What remote/start decides from, without a lock: the match, the two tables' people with an
-- active check-in (the host's are Mor, the guest's Pembe) and the host's game number.
create function public.remote_start_read(target_user_id uuid, target_room_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  seat record;
  m public.remote_matches;
  host public.rooms;
begin
  select * into seat from private.remote_seat_read(target_user_id, target_room_id);
  if seat.session_id <> (seat.room).owner_session_id then
    raise exception using errcode = 'P0001', message = 'not_owner';
  end if;
  m := private.remote_match_of(target_room_id);
  if m.id is null then
    raise exception using errcode = 'P0001', message = 'room_not_available';
  end if;
  select * into host from public.rooms where id = m.room_b;
  return jsonb_build_object(
    'matchId', m.id,
    'hostRoomId', m.room_b,
    'gameNo', private.current_game_no(host.game_state),
    'teams', jsonb_build_object(
      'a', (select coalesce(jsonb_agg(rm.session_id::text order by rm.session_id), '[]'::jsonb)
            from public.room_members rm
            join public.table_sessions ts on ts.id = rm.session_id and ts.status = 'active'
            where rm.room_id = m.room_b and rm.left_at is null),
      'b', (select coalesce(jsonb_agg(rm.session_id::text order by rm.session_id), '[]'::jsonb)
            from public.room_members rm
            join public.table_sessions ts on ts.id = rm.session_id and ts.status = 'active'
            where rm.room_id = m.room_a and rm.left_at is null)
    ),
    'now', clock_timestamp()
  );
end;
$$;

-- remote/start: the owner of either table, with the first state and secret the Edge Function dealt
-- (pure/signum.ts → startGame; each team's captain drawn at random). Under both tables' locks the
-- match must be active, neither table in a game or on a pre-game page, the people the ones read
-- (else { ok: false }: read again), two or more a team and twelve at most; the state is checked as
-- signum_start checks it. The game goes to the host table; the guest's people play in it as Pembe.
create function public.remote_start(
  target_user_id uuid,
  target_room_id uuid,
  read_teams jsonb,
  new_state jsonb,
  new_secret jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.table_sessions;
  m public.remote_matches;
  r public.rooms;
  host public.rooms;
  guest public.rooms;
  no integer;
  starter text := new_state ->> 'starter';
  now_teams jsonb;
begin
  s := private.active_session_for_update(target_user_id);
  perform private.remote_seat_read(target_user_id, target_room_id);
  m := private.remote_match_of(target_room_id);
  if m.id is null then
    raise exception using errcode = 'P0001', message = 'room_not_available';
  end if;
  perform 1 from public.rooms where id in (m.room_a, m.room_b) order by id for update;
  select * into m from public.remote_matches where id = m.id for update;
  select * into r from public.rooms where id = target_room_id;
  select * into host from public.rooms where id = m.room_b;
  select * into guest from public.rooms where id = m.room_a;
  if m.status <> 'active' then
    raise exception using errcode = 'P0001', message = 'room_not_available';
  end if;
  if s.id <> r.owner_session_id then
    raise exception using errcode = 'P0001', message = 'not_owner';
  end if;
  -- Rule 5: a block between the two tables' people now (someone sat down since the match) looks as
  -- a match that is gone.
  if host.status = 'closed' or guest.status = 'closed' or private.remote_blocked(guest.id, host.id)
  then
    raise exception using errcode = 'P0001', message = 'room_not_available';
  end if;
  if host.concept is not null or guest.concept is not null
     or host.game_state ? 'pregame' or guest.game_state ? 'pregame' then
    raise exception using errcode = 'P0001', message = 'game_in_progress';
  end if;
  now_teams := jsonb_build_object(
    'a', (select coalesce(jsonb_agg(rm.session_id::text order by rm.session_id), '[]'::jsonb)
          from public.room_members rm
          join public.table_sessions ts on ts.id = rm.session_id and ts.status = 'active'
          where rm.room_id = host.id and rm.left_at is null),
    'b', (select coalesce(jsonb_agg(rm.session_id::text order by rm.session_id), '[]'::jsonb)
          from public.room_members rm
          join public.table_sessions ts on ts.id = rm.session_id and ts.status = 'active'
          where rm.room_id = guest.id and rm.left_at is null)
  );
  if now_teams is distinct from read_teams then
    return jsonb_build_object('ok', false);
  end if;
  if jsonb_array_length(now_teams -> 'a') < (private.signum_config() ->> 'minTeamSize')::integer
     or jsonb_array_length(now_teams -> 'b') < (private.signum_config() ->> 'minTeamSize')::integer
  then
    raise exception using errcode = 'P0001', message = 'not_enough_players';
  end if;
  if jsonb_array_length(now_teams -> 'a') + jsonb_array_length(now_teams -> 'b')
     > (private.signum_config() ->> 'maxPlayers')::integer then
    raise exception using errcode = 'P0001', message = 'too_many_players';
  end if;
  no := private.current_game_no(host.game_state) + 1;

  -- As signum_start (`is not false`: a missing or malformed field refuses too).
  if ((new_state -> 'gameNo') is distinct from to_jsonb(no)
     or new_state ->> 'phase' is distinct from 'role'
     or (new_state -> 'step') is distinct from '1'::jsonb
     or (new_state -> 'ready') is distinct from '[]'::jsonb
     or new_state ->> 'turn' is distinct from starter
     or jsonb_typeof(new_state -> 'endsAt') is distinct from 'string'
     or (new_state ->> 'endsAt') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$'
     or starter not in ('a', 'b')
     or exists (
       select 1 from jsonb_array_elements(new_state -> 'board') t
       where (t -> 'open') is distinct from 'null'::jsonb
     )
     or (select count(distinct t ->> 'word') from jsonb_array_elements(new_state -> 'board') t) <> 25
     or (select count(distinct x ->> 'sid') from jsonb_array_elements(new_state -> 'seats') x)
        <> jsonb_array_length(new_state -> 'seats')
     -- The seats are the two tables' people: the host's Mor, the guest's Pembe.
     or exists (
       (select x ->> 'sid', x ->> 'team' from jsonb_array_elements(new_state -> 'seats') x)
       except
       (select t, 'a' from jsonb_array_elements_text(now_teams -> 'a') t
        union all
        select t, 'b' from jsonb_array_elements_text(now_teams -> 'b') t)
     )
     or jsonb_array_length(new_state -> 'seats')
        <> jsonb_array_length(now_teams -> 'a') + jsonb_array_length(now_teams -> 'b')
     -- One captain a team.
     or (select count(*) from jsonb_array_elements(new_state -> 'seats') x
         where x ->> 'role' = 'captain' and x ->> 'team' = 'a') <> 1
     or (select count(*) from jsonb_array_elements(new_state -> 'seats') x
         where x ->> 'role' = 'captain' and x ->> 'team' = 'b') <> 1
     or exists (
       select 1 from jsonb_array_elements(new_state -> 'seats') x
       where coalesce(x ->> 'role', '') not in ('captain', 'guesser')
     )
     or exists (
       select 1 from jsonb_array_elements(new_state -> 'board') t
       where not exists (
         select 1 from public.cards c
         where c.deck = 'signum' and c.is_active and c.word = t ->> 'word'
       )
     )
     or (select count(*) from jsonb_array_elements_text(new_secret -> 'key') k where k = starter) <> 9
     or (select count(*) from jsonb_array_elements_text(new_secret -> 'key') k
         where k = case starter when 'a' then 'b' else 'a' end) <> 8
     or (select count(*) from jsonb_array_elements_text(new_secret -> 'key') k where k = 'n') <> 7
     or (select count(*) from jsonb_array_elements_text(new_secret -> 'key') k where k = 'x') <> 1
     or (new_secret -> 'channels' ->> 'a') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or (new_secret -> 'channels' ->> 'b') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or (new_secret -> 'channels' ->> 'a') = (new_secret -> 'channels' ->> 'b')
     or jsonb_typeof(new_secret -> 'marks') is distinct from 'object'
     or jsonb_typeof(new_secret -> 'actions') is distinct from 'object'
  ) is not false then
    raise exception using errcode = 'P0001', message = 'bad_request';
  end if;
  perform private.signum_check_write(new_state, new_secret);

  delete from public.table_votes where room_id in (host.id, guest.id);
  insert into public.game_players (room_id, game_no, session_id, team, role, seat_order)
  select host.id, no, (x ->> 'sid')::uuid, x ->> 'team', x ->> 'role',
         (row_number() over (order by random()))::smallint
  from jsonb_array_elements(new_state -> 'seats') x;
  -- The match's game number before the host's state (its row already locked): the broadcast of the
  -- state's change (remote_on_game_state) knows the game as the match's.
  update public.remote_matches set game_no = no where id = m.id;
  update public.rooms
  set concept = 'signum', game_state = new_state, last_activity_at = now()
  where id = host.id;
  insert into public.game_secrets (room_id, game_no, concept, secret)
  values (host.id, no, 'signum', (new_secret - 'rev') || '{"rev": 0}'::jsonb);
  update public.rooms set last_activity_at = now() where id = guest.id;
  return jsonb_build_object('ok', true);
end;
$$;

-- 4. Signum seats for the guest ------------------------------------------------------------------
-- The guest table of an active match whose running game (the host's, game_no) is target's.
create function private.remote_guest_room(target_room_id uuid, target_game_no integer)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.room_a from public.remote_matches m
  where m.status = 'active' and m.room_b = target_room_id and m.game_no = target_game_no
  limit 1;
$$;

-- As before (20261128090000_signum.sql), and a guest of the host's remote game too: seated at the
-- guest table with an active check-in, only while the host's state is the match's game, running
-- (signum_read) or just over with no pre-game page since (signum_read_ended). Never the host's
-- pre-game page (signum_pregame_read: its members' session ids) or anything after it (rule 4).
create or replace function private.signum_seat_read(target_user_id uuid, target_room_id uuid)
returns table (room public.rooms, session_id uuid, is_owner boolean, team text, role text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s public.table_sessions;
  r public.rooms;
  gp public.game_players;
  guest uuid;
begin
  select * into s from public.table_sessions
  where user_id = target_user_id and status = 'active' and expires_at > now();
  if s.id is null then
    raise exception using errcode = 'P0001', message = 'no_active_table';
  end if;
  select * into r from public.rooms where id = target_room_id;
  if r.id is not null and (
    r.concept = 'signum'
    or (r.concept is null and not coalesce(r.game_state ? 'pregame', false)
        and r.game_state -> 'lastGame' -> 'signum' ->> 'gameNo'
            = private.current_game_no(r.game_state)::text)
  ) then
    guest := private.remote_guest_room(r.id, private.current_game_no(r.game_state));
  end if;
  if r.id is null or r.status = 'closed' or not exists (
    select 1 from public.room_members rm
    where rm.session_id = s.id and rm.left_at is null
      and (rm.room_id = r.id or rm.room_id = guest)
  ) then
    raise exception using errcode = 'P0001', message = 'not_in_room';
  end if;
  if r.concept = 'signum' then
    select * into gp from public.game_players g
    where g.room_id = r.id and g.game_no = private.current_game_no(r.game_state)
      and g.session_id = s.id and g.left_at is null;
  end if;
  return query select r, s.id, s.id = r.owner_session_id, gp.team, gp.role;
end;
$$;

-- What signum_commit locks: the check-in and the table (private.room_phone), or for a guest of the
-- remote game the check-in and both tables by id (the guest's first), checked seated at the guest's.
create function private.signum_phone(target_user_id uuid, target_room_id uuid)
returns table (session_id uuid, is_leader boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.table_sessions;
  r public.rooms;
  guest uuid;
begin
  select * into r from public.rooms where id = target_room_id;
  if r.id is not null then
    guest := private.remote_guest_room(r.id, private.current_game_no(r.game_state));
  end if;
  if guest is null then
    return query select p.session_id, p.is_leader
      from private.room_phone(target_user_id, target_room_id) p;
    return;
  end if;
  s := private.active_session_for_update(target_user_id);
  perform 1 from public.rooms where id in (guest, target_room_id) order by id for update;
  select * into r from public.rooms where id = target_room_id;
  if r.status = 'closed' then
    raise exception using errcode = 'P0001', message = 'not_in_room';
  end if;
  if exists (
    select 1 from public.room_members rm
    where rm.room_id = target_room_id and rm.session_id = s.id and rm.left_at is null
  ) then
    return query select s.id, s.id = r.owner_session_id;
    return;
  end if;
  if not exists (
    select 1 from public.room_members rm
    join public.rooms g on g.id = rm.room_id and g.status <> 'closed'
    where rm.room_id = guest and rm.session_id = s.id and rm.left_at is null
  ) then
    raise exception using errcode = 'P0001', message = 'not_in_room';
  end if;
  return query select s.id, false;
end;
$$;

-- signum_commit as before (20261128090000_signum.sql), its phone through private.signum_phone.
create or replace function public.signum_commit(
  target_user_id uuid,
  target_room_id uuid,
  read_state jsonb,
  read_rev integer,
  seat_team text,
  seat_role text,
  player_action boolean,
  new_state jsonb,
  new_secret jsonb,
  notify_team text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p record;
  r public.rooms;
  sec jsonb;
  seat record;
  ends timestamptz;
begin
  select * into p from private.signum_phone(target_user_id, target_room_id);
  select * into r from public.rooms where id = target_room_id;
  if r.concept is distinct from 'signum' or r.game_state is distinct from read_state then
    return jsonb_build_object('ok', false);
  end if;
  select gs.secret into sec from public.game_secrets gs
  where gs.room_id = r.id and gs.game_no = private.current_game_no(r.game_state)
  for update;
  if sec is null or coalesce((sec ->> 'rev')::integer, 0) <> read_rev then
    return jsonb_build_object('ok', false);
  end if;
  select * into seat from private.signum_seat_locked(r, p.session_id);
  if coalesce(seat.team, '') <> seat_team or coalesce(seat.role, '') <> seat_role then
    return jsonb_build_object('ok', false);
  end if;
  ends := (read_state ->> 'endsAt')::timestamptz;
  if player_action and ends is not null and clock_timestamp() >= ends then
    return jsonb_build_object('ok', false);
  end if;
  if not player_action and (ends is null or clock_timestamp() < ends) then
    raise exception using errcode = 'P0001', message = 'bad_request';
  end if;
  if (new_state -> 'gameNo') is distinct from to_jsonb(private.current_game_no(r.game_state)) then
    raise exception using errcode = 'P0001', message = 'bad_request';
  end if;
  perform private.signum_check_write(new_state, new_secret);

  update public.game_secrets
  set secret = (new_secret - 'rev') || jsonb_build_object('rev', read_rev + 1)
  where room_id = r.id and game_no = private.current_game_no(r.game_state);
  if notify_team in ('a', 'b') then
    perform realtime.send(
      '{}'::jsonb, 'points', 'game_team:' || (new_secret -> 'channels' ->> notify_team), true
    );
  end if;
  if new_state is distinct from r.game_state then
    update public.rooms set game_state = new_state, last_activity_at = now()
    where id = r.id
    returning * into r;
  end if;
  if new_state ->> 'phase' = 'over' then
    perform private.signum_finish(r);
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- The team channel as before, a guest of the remote game listening from its own table.
create or replace function private.signum_team_member(channel uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.game_secrets gs
    join public.rooms r
      on r.id = gs.room_id and r.concept = 'signum'
      and private.current_game_no(r.game_state) = gs.game_no
      and r.game_state ->> 'phase' is distinct from 'over'
    join public.game_players gp
      on gp.room_id = r.id and gp.game_no = gs.game_no and gp.left_at is null
      and gs.secret -> 'channels' ->> gp.team = channel::text
    join public.table_sessions ts
      on ts.id = gp.session_id and ts.user_id = (select auth.uid())
      and ts.status = 'active' and ts.expires_at > now()
    join public.room_members rm
      on rm.session_id = gp.session_id and rm.left_at is null
      and (rm.room_id = r.id or rm.room_id = private.remote_guest_room(r.id, gs.game_no))
    where gs.concept = 'signum'
      and (gs.secret -> 'channels' ->> 'a' = channel::text
           or gs.secret -> 'channels' ->> 'b' = channel::text)
  );
$$;

-- 5. Leaving and closing -------------------------------------------------------------------------
-- Whether a table is the guest of an active match whose game the host plays now (read without a
-- lock: the paths that ask hold the guest table, and remote_start holds it too).
create function private.remote_guest_playing(target_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.remote_matches m
    join public.rooms h on h.id = m.room_b
    where m.status = 'active' and m.room_a = target_room_id and m.game_no is not null
      and h.concept = 'signum' and private.current_game_no(h.game_state) = m.game_no
  );
$$;

-- Rule 3 (one game a table): while its people play the host's game, the guest table starts no game
-- and opens no pre-game page of its own, by any road (each start path holds the table when it
-- writes this).
create function private.remote_guest_no_game()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.remote_guest_playing(new.id) then
    raise exception using errcode = 'P0001', message = 'game_in_progress';
  end if;
  return new;
end;
$$;

create trigger rooms_remote_guest_no_game
  before update of concept, game_state on public.rooms
  for each row
  when (
    (old.concept is null and new.concept is not null)
    or (not coalesce(old.game_state ? 'pregame', false)
        and coalesce(new.game_state ? 'pregame', false))
  )
  execute function private.remote_guest_no_game();

-- Nor does a table "Katıl" move the guest table into another, or another table into it, while its
-- people play (rooms_respond holds both tables when it accepts).
create function private.remote_guest_no_merge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.requester_room_id is not null and (
    private.remote_guest_playing(new.room_id) or private.remote_guest_playing(new.requester_room_id)
  ) then
    raise exception using errcode = 'P0001', message = 'game_in_progress';
  end if;
  return new;
end;
$$;

create trigger join_requests_remote_guest_no_merge
  before update of status on public.join_requests
  for each row
  when (old.status = 'pending' and new.status = 'accepted')
  execute function private.remote_guest_no_merge();

-- A guest leaving its table (any road) leaves the host's remote game too, as a person leaving the
-- host table does (game_players_signum_left then renews the team's channel and ends the game when
-- a captain or the last guesser went). The guest table and the seat are held; the host table is
-- taken after them (rule 10's exception for Uzak Masa: ascending ids, the host's last), and only
-- while the host plays the match's game.
create function private.remote_on_seat_left()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.remote_matches;
begin
  select * into m from public.remote_matches
  where status = 'active' and room_a = new.room_id and game_no is not null;
  if m.id is null or not private.remote_guest_playing(new.room_id) then
    return new;
  end if;
  perform 1 from public.rooms where id = m.room_b for update;
  update public.game_players gp
  set left_at = now()
  from public.rooms h
  where h.id = m.room_b and gp.room_id = h.id and gp.game_no = m.game_no
    and h.concept = 'signum' and private.current_game_no(h.game_state) = m.game_no
    and gp.session_id = new.session_id and gp.left_at is null;
  return new;
end;
$$;

create trigger room_members_left_remote_game
  after update of left_at on public.room_members
  for each row
  when (old.left_at is null and new.left_at is not null)
  execute function private.remote_on_seat_left();

-- A table closing (any road) stops its search and ends its match. A closing guest takes its
-- people out of the host's game first (team_empty ends it); a closing host's game has already been
-- abandoned (rooms_closing_game) and the guest people's rows are stamped here. Rule 10: the match is
-- read without a lock; a closing guest (holding its own table) takes the host table, then the
-- match; a closing host (holding its own) takes the match. Two tables closing at once: the guest
-- waits for the host table, the host never for the guest's.
create function private.remote_on_room_closed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.remote_matches;
begin
  select * into m from public.remote_matches
  where status = 'active' and (room_a = new.id or room_b = new.id);
  if m.id is not null and m.room_a = new.id then
    perform 1 from public.rooms where id = m.room_b for update;
  end if;
  delete from public.remote_searches where room_id = new.id;
  if m.id is null then
    return new;
  end if;
  select * into m from public.remote_matches where id = m.id and status = 'active' for update;
  if m.id is null then
    return new;
  end if;
  if m.room_a = new.id and m.game_no is not null then
    update public.game_players gp
    set left_at = now()
    from public.rooms h
    where h.id = m.room_b and gp.room_id = h.id and gp.game_no = m.game_no
      and h.concept = 'signum' and private.current_game_no(h.game_state) = m.game_no
      and gp.team = 'b' and gp.left_at is null;
  elsif m.room_b = new.id and m.game_no is not null then
    update public.game_players set left_at = now()
    where room_id = new.id and game_no = m.game_no and left_at is null;
  end if;
  update public.remote_matches set status = 'ended', ended_at = now() where id = m.id;
  return new;
end;
$$;

create trigger rooms_closed_remote
  after update of status on public.rooms
  for each row
  when (old.status <> 'closed' and new.status = 'closed')
  execute function private.remote_on_room_closed();

-- 6. Realtime (rule 9) ---------------------------------------------------------------------------
-- The host's game moved: the match's topic hears it, data-free (the guest's phones read again).
-- Only the match's game: its start, its moves and its end (the host's state before or after it is
-- the match's running game); never the host's own pre-game page or games after it.
create function private.remote_on_game_state()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.remote_matches;
begin
  select * into m from public.remote_matches
  where status = 'active' and room_b = new.id and game_no is not null;
  if m.id is not null and (
    (new.concept = 'signum' and private.current_game_no(new.game_state) = m.game_no)
    or (old.concept = 'signum' and private.current_game_no(old.game_state) = m.game_no)
  ) then
    perform realtime.send('{}'::jsonb, 'state', 'match:' || m.id::text, true);
  end if;
  return null;
end;
$$;

create trigger rooms_remote_game_state
  after update of game_state, concept on public.rooms
  for each row
  when (old.game_state is distinct from new.game_state or old.concept is distinct from new.concept)
  execute function private.remote_on_game_state();

-- match:{id}: the people of either table of an active match listen; only the server sends.
create function private.remote_match_member(target_match_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.remote_matches m
    where m.id = target_match_id and m.status = 'active'
      and (private.is_room_member(m.room_a) or private.is_room_member(m.room_b))
  );
$$;

create or replace function private.realtime_topic_allowed(channel_topic text, sending boolean)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  kind text := split_part(channel_topic, ':', 1);
  target text := substr(channel_topic, length(kind) + 2);
  target_id uuid;
begin
  if target !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  target_id := target::uuid;

  if kind = 'venue' then
    return not sending and exists (
      select 1 from public.table_sessions
      where user_id = (select auth.uid()) and venue_id = target_id
        and status = 'active' and expires_at > now()
    );
  elsif kind = 'venue_chat' then
    -- Only the own venue's topic (a campus of a university included): the server sends every venue
    -- chat broadcast to each campus's topic, and nobody listens on another campus's.
    return not sending and exists (
      select 1 from public.table_sessions
      where user_id = (select auth.uid()) and venue_id = target_id
        and status = 'active' and expires_at > now()
    );
  elsif kind = 'district_chat' then
    -- Only the room of the own open session (the extra time included); only the server sends.
    return not sending and exists (
      select 1 from public.district_sessions
      where user_id = (select auth.uid()) and room_id = target_id
        and status = 'open' and grace_ends_at > now()
    );
  elsif kind = 'session' then
    return not sending and exists (
      select 1 from public.table_sessions
      where id = target_id and user_id = (select auth.uid())
    );
  elsif kind in ('room', 'messages', 'game', 'presence') then
    return not sending and private.is_room_member(target_id);
  elsif kind = 'game_team' then
    -- Signum's team channel: only the server sends (data-free), only the team's players listen.
    return not sending and private.signum_team_member(target_id);
  elsif kind = 'match' then
    -- Uzak Masa: only the server sends (data-free), the two tables' people listen.
    return not sending and private.remote_match_member(target_id);
  elsif kind = 'inbox' then
    return not sending and target_id = (select auth.uid());
  elsif kind = 'dm' then
    return not sending and exists (
      select 1 from public.dm_threads
      where id = target_id and (select auth.uid()) in (user_a, user_b)
    );
  elsif kind = 'dm_typing' then
    return exists (
      select 1 from public.dm_threads t
      where t.id = target_id and (select auth.uid()) in (t.user_a, t.user_b)
        and not private.is_blocked_between(t.user_a, t.user_b)
    );
  end if;
  return false;
end;
$$;

-- 7. Grants --------------------------------------------------------------------------------------
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.remote_search(uuid, uuid)',
    'public.remote_cancel(uuid, uuid)',
    'public.remote_start_read(uuid, uuid)',
    'public.remote_start(uuid, uuid, jsonb, jsonb, jsonb)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
  foreach fn in array array[
    'private.remote_match_of(uuid)',
    'private.remote_seat_read(uuid, uuid)',
    'private.remote_blocked(uuid, uuid)',
    'private.remote_guest_room(uuid, integer)',
    'private.signum_phone(uuid, uuid)',
    'private.remote_guest_playing(uuid)',
    'private.remote_guest_no_game()',
    'private.remote_guest_no_merge()',
    'private.remote_on_seat_left()',
    'private.remote_on_room_closed()',
    'private.remote_on_game_state()',
    'private.remote_match_member(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
  end loop;
end;
$$;

revoke all on function public.remote_match_for(uuid) from public, anon;
grant execute on function public.remote_match_for(uuid) to authenticated;
