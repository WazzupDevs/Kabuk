-- Faz 4 step 4.6.11 (docs/SPEC_V4.md §4.F "Adım 4.6.11: Kankimi Çiz"; docs/decisions/kankimi-ciz.md):
-- one player sees a secret kanki and tells it in words, the others build it from the same parts.
-- A trial feature (`draw_buddy`): the Edge Functions refuse it on the pilot.
--
-- The game's decisions are made by _shared/pure/kankiciz.ts in the kankiciz Edge Function, as in
-- Kaupholl: it reads the game here without a lock (kankiciz_read), decides, and writes back through
-- kankiciz_commit, which under the table's lock checks that nothing changed since the read, that the
-- caller still holds the same check-in, and the phase's clock. Changed: nothing is written and the
-- function decides again.
--
-- Where what lives:
-- - rooms.game_state, open to the table (and so to Realtime): pure/kankiciz.ts → KankicizState. The
--   round's parts to choose from, who is done; the secret kanki and the builds only from the reveal.
-- - game_secrets.secret, closed to clients: every round's kanki and parts, this round's builds, the
--   write version (rev). Only kankiciz_read gives it out (to the service role).
--
-- Leaving: private.kankiciz_on_player_left below. Fewer than two players left: abandoned.
--
-- Locks (rule 10): check-in → rooms → game_players → game_secrets, as Signum's and Kaupholl's; the
-- leaving trigger runs while whoever stamps game_players.left_at holds the table, and then takes
-- game_secrets. No new table.

-- 1. The game ----------------------------------------------------------------------------------
-- In the list before the seed (content/games.json) makes it known, so rooms.concept can name it.
insert into public.games (id, name, min_players, max_players, teams, pregame)
values ('kankiciz', 'Kankimi Çiz', 3, 8, false, true)
on conflict (id) do nothing;

alter table public.game_secrets drop constraint game_secrets_concept_check;
alter table public.game_secrets
  add constraint game_secrets_concept_check
  check (concept in ('sahtekar', 'ibre', 'vampir', 'signum', 'sprengja', 'kaupholl', 'kankiciz'));

alter table public.game_results drop constraint game_results_concept_check;
alter table public.game_results
  add constraint game_results_concept_check
  check (
    concept in (
      'tabu', 'sohbet', 'sahtekar', 'harf', 'sarki', 'ibre', 'vampir', 'signum', 'sprengja',
      'kaupholl', 'kankiciz'
    )
  );
alter table public.game_results drop constraint game_results_mode_check;
alter table public.game_results
  add constraint game_results_mode_check
  check (
    mode in (
      'voice', 'text', 'cooperative', 'sahtekar', 'harf', 'sarki', 'ibre', 'vampir', 'signum',
      'sprengja', 'kaupholl', 'kankiciz'
    )
  );
-- A table's pair history names the game played there (private.write_pair_history).
alter table public.play_history drop constraint play_history_concept_check;
alter table public.play_history
  add constraint play_history_concept_check
  check (
    concept in (
      'tabu', 'sohbet', 'sahtekar', 'harf', 'sarki', 'ibre', 'vampir', 'signum', 'sprengja',
      'kibrit', 'kaupholl', 'kankiciz', 'chat'
    )
  );

-- 2. Reading a running game -----------------------------------------------------------------------
-- The caller's check-in at the table, without a lock; no_active_table, not_in_room.
create function private.kankiciz_seat_read(target_user_id uuid, target_room_id uuid)
returns table (room public.rooms, session_id uuid, is_owner boolean)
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
  return query select r, s.id, s.id = r.owner_session_id;
end;
$$;

-- What the Edge Function decides from: the open state, the secret and its version, the caller's
-- check-in and the database's clock. Service role only (the secret is in it).
create function public.kankiciz_read(target_user_id uuid, target_room_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  seat record;
  sec jsonb;
begin
  select * into seat from private.kankiciz_seat_read(target_user_id, target_room_id);
  if (seat.room).concept is distinct from 'kankiciz' or not ((seat.room).game_state ? 'phase') then
    raise exception using errcode = 'P0001', message = 'no_game';
  end if;
  select gs.secret into sec from public.game_secrets gs
  where gs.room_id = target_room_id
    and gs.game_no = private.current_game_no((seat.room).game_state);
  if sec is null then
    raise exception using errcode = 'P0001', message = 'no_game';
  end if;
  return jsonb_build_object(
    'state', (seat.room).game_state,
    'secret', sec,
    'rev', coalesce((sec ->> 'rev')::integer, 0),
    'sessionId', seat.session_id,
    'now', clock_timestamp()
  );
end;
$$;

-- Who the frame would freeze as players now (private.start_game's own condition), in order.
create function private.kankiciz_players(r public.rooms)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(rm.session_id::text order by rm.session_id::text), '[]'::jsonb)
  from public.room_members rm
  join public.table_sessions ts on ts.id = rm.session_id and ts.status = 'active'
  where rm.room_id = r.id and rm.left_at is null
    and coalesce(r.game_state -> 'pregame' -> 'picks' ->> rm.session_id::text, '') <> 'obs';
$$;

-- A last guard before anything reaches the open state: nothing of the secret's by name, the parts the
-- secret's own for this round, the kanki, the builds and the points only from the reveal.
create function private.kankiciz_check_write(st jsonb, sec jsonb)
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  phase text := st ->> 'phase';
  plan jsonb;
begin
  plan := sec -> 'plan' -> ((st ->> 'round')::integer);
  -- `is not false`: a missing or malformed field makes a check null, and null refuses too.
  if (
    st ?| array['plan', 'target', 'builds', 'secret', 'rev']
    or phase not in ('build', 'reveal', 'over')
    or plan is null
    or (st -> 'options') is distinct from (plan -> 'options')
    or (st ->> 'closesAt')::timestamptz < (st ->> 'endsAt')::timestamptz
    or (phase = 'build' and (
      (st -> 'reveal') is distinct from 'null'::jsonb
      or (st -> 'points') is distinct from '{}'::jsonb
    ))
    or (phase = 'reveal' and (st -> 'reveal' -> 'target') is distinct from (plan -> 'target'))
    or (phase <> 'over' and (st -> 'winners') is distinct from 'null'::jsonb)
  ) is not false then
    raise exception using errcode = 'P0001', message = 'bad_request';
  end if;
end;
$$;

-- The game is over: the players still in it get their result (game_results; who left got none; equal
-- points share the win), and the frame ends the game. The over state stays for the result screen in
-- game_state.lastGame.kankiciz.
create function private.kankiciz_finish(r public.rooms)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  st jsonb := r.game_state;
  no integer := private.current_game_no(r.game_state);
  done public.rooms;
begin
  insert into public.game_results (user_id, room_id, concept, mode, score, won)
  select ts.user_id, r.id, 'kankiciz', 'kankiciz',
         coalesce((st -> 'scores' ->> gp.session_id::text)::integer, 0),
         coalesce(st -> 'winners', '[]'::jsonb) ? gp.session_id::text
  from public.game_players gp
  join public.table_sessions ts on ts.id = gp.session_id
  where gp.room_id = r.id and gp.game_no = no and gp.left_at is null;
  done := private.end_game(r.id, false);
  update public.rooms
  set game_state = jsonb_set(game_state, '{lastGame,kankiciz}', st)
  where id = done.id
  returning * into done;
  return done;
end;
$$;

-- 3. Writing a decision --------------------------------------------------------------------------
-- Under the check-in's and the table's locks (private.room_phone) and the game's secret row: the open
-- state and the secret's version must be the ones the decision was made from, and the caller's
-- check-in the one it was made for. `clock`: 'before' for a build (the phase still open by
-- clock_timestamp()), 'after' for an advance (it closed), 'any' for Hazırım. Any of these changed:
-- { ok: false }, nothing written.
create function public.kankiciz_commit(
  target_user_id uuid,
  target_room_id uuid,
  read_state jsonb,
  read_rev integer,
  read_session_id uuid,
  clock text,
  new_state jsonb,
  new_secret jsonb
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
  no integer;
  closes timestamptz := (read_state ->> 'closesAt')::timestamptz;
  st jsonb;
begin
  if clock not in ('before', 'after', 'any') or closes is null then
    raise exception using errcode = 'P0001', message = 'bad_request';
  end if;
  select * into p from private.room_phone(target_user_id, target_room_id);
  select * into r from public.rooms where id = target_room_id;
  if r.concept is distinct from 'kankiciz' or r.game_state is distinct from read_state
     or p.session_id <> read_session_id then
    return jsonb_build_object('ok', false);
  end if;
  no := private.current_game_no(r.game_state);
  select gs.secret into sec from public.game_secrets gs
  where gs.room_id = r.id and gs.game_no = no
  for update;
  if sec is null or coalesce((sec ->> 'rev')::integer, 0) <> read_rev
     or (clock = 'before' and clock_timestamp() >= closes) then
    return jsonb_build_object('ok', false);
  end if;
  if clock = 'after' and clock_timestamp() < closes then
    raise exception using errcode = 'P0001', message = 'bad_request';
  end if;
  -- The decision is made on the open state; the frame's game number is the database's.
  st := (new_state - 'gameNo') || jsonb_build_object('gameNo', no);
  if (st -> 'seats') is distinct from (read_state -> 'seats')
     or (st -> 'tellers') is distinct from (read_state -> 'tellers')
     or (new_secret -> 'plan') is distinct from (sec -> 'plan') then
    raise exception using errcode = 'P0001', message = 'bad_request';
  end if;
  perform private.kankiciz_check_write(st, new_secret);

  update public.game_secrets
  set secret = (new_secret - 'rev') || jsonb_build_object('rev', read_rev + 1)
  where room_id = r.id and game_no = no;
  update public.rooms set game_state = st, last_activity_at = now()
  where id = r.id
  returning * into r;
  if st ->> 'phase' = 'over' then
    perform private.kankiciz_finish(r);
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- 4. The start -----------------------------------------------------------------------------------
-- What the start decides from, without a lock: the page, who would play (at the table with an active
-- check-in, not "Gözlemci ol"), and what everybody at the table wears, so the secret kanki is nobody's
-- (rule 4). Service role only.
create function public.kankiciz_pregame_read(target_user_id uuid, target_room_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  seat record;
begin
  select * into seat from private.kankiciz_seat_read(target_user_id, target_room_id);
  if (seat.room).game_state -> 'pregame' ->> 'concept' is distinct from 'kankiciz' then
    raise exception using errcode = 'P0001', message = 'no_game';
  end if;
  return jsonb_build_object(
    'pregame', (seat.room).game_state -> 'pregame',
    'players', private.kankiciz_players(seat.room),
    'looks', (
      select coalesce(jsonb_agg(pr.capsule_look), '[]'::jsonb)
      from public.room_members rm
      join public.table_sessions ts on ts.id = rm.session_id
      join public.profiles pr on pr.id = ts.user_id
      where rm.room_id = target_room_id and rm.left_at is null and pr.capsule_look is not null
    ),
    'isOwner', seat.is_owner,
    'now', clock_timestamp()
  );
end;
$$;

-- kankiciz/start: the owner, with the first state and secret the Edge Function dealt
-- (pure/kankiciz.ts → startGame) from the read above. Under the table's lock the page and the players
-- must be as read; the frame then freezes the players (private.start_game: 3 to 8). Changed since the
-- read: { ok: false } and the function deals again.
create function public.kankiciz_start(
  target_user_id uuid,
  target_room_id uuid,
  read_pregame jsonb,
  new_state jsonb,
  new_secret jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p record;
  r public.rooms;
  no integer;
  st jsonb;
begin
  select * into p from private.room_phone(target_user_id, target_room_id);
  select * into r from public.rooms where id = target_room_id;
  if not p.is_leader then
    raise exception using errcode = 'P0001', message = 'not_owner';
  end if;
  if r.game_state -> 'pregame' is distinct from read_pregame
     or private.kankiciz_players(r) is distinct from (
       select jsonb_agg(s order by s) from jsonb_array_elements_text(new_state -> 'seats') s
     ) then
    return jsonb_build_object('ok', false);
  end if;

  no := private.start_game(target_user_id, target_room_id, 'kankiciz');
  st := (new_state - 'gameNo') || jsonb_build_object('gameNo', no);
  -- `is not false`: a missing or malformed field makes a check null, and null refuses too.
  if (st ->> 'phase' <> 'build'
     or st -> 'step' <> '1'::jsonb
     or st -> 'round' <> '0'::jsonb
     or st -> 'gone' <> '[]'::jsonb
     or st -> 'done' <> '[]'::jsonb
     or st -> 'ready' <> '[]'::jsonb
     or new_secret -> 'builds' <> '{}'::jsonb
     or jsonb_array_length(st -> 'tellers') <> (st ->> 'rounds')::integer
     or jsonb_array_length(new_secret -> 'plan') <> (st ->> 'rounds')::integer
     or not (st -> 'seats') @> (st -> 'tellers')
     or st -> 'scores' <> (
       select jsonb_object_agg(s, 0) from jsonb_array_elements_text(st -> 'seats') s
     )
  ) is not false then
    raise exception using errcode = 'P0001', message = 'bad_request';
  end if;
  perform private.kankiciz_check_write(st, new_secret);

  update public.rooms set game_state = st, last_activity_at = now() where id = r.id;
  insert into public.game_secrets (room_id, game_no, concept, secret)
  values (r.id, no, 'kankiciz', (new_secret - 'rev') || '{"rev": 0}'::jsonb);
  return jsonb_build_object('ok', true);
end;
$$;

-- 5. Leaving -------------------------------------------------------------------------------------
-- A player leaves the game or the table (any road stamps game_players.left_at while holding the
-- table). Fewer than two left: the game is abandoned (no winner, no game_results). Otherwise the
-- leaver is gone and their build of this round drops. When the phase waited only for them, or they
-- were the round's teller, it closes now and the next advance moves on (pure/kankiciz.ts →
-- phaseDone, nextPhase).
create function private.kankiciz_on_player_left()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.rooms;
  st jsonb;
  sec jsonb;
  sid text := new.session_id::text;
  teller text;
  waiting integer;
begin
  -- The frame is ending this game (private.end_game): nobody is leaving a running one.
  if current_setting('masa.ending_game', true) = new.room_id::text then
    return new;
  end if;
  select * into r from public.rooms where id = new.room_id;
  st := r.game_state;
  if r.concept is distinct from 'kankiciz' or not (st ? 'phase') or st ->> 'phase' = 'over'
     or private.current_game_no(st) <> new.game_no
     or not (st -> 'seats') ? sid
     or (st -> 'gone') ? sid then
    return new;
  end if;
  st := jsonb_set(st, '{gone}', (st -> 'gone') || to_jsonb(sid));
  -- pure/kankiciz.ts → KANKICIZ.abandonBelow.
  if jsonb_array_length(st -> 'seats') - jsonb_array_length(st -> 'gone') < 2 then
    perform private.end_game(r.id, true);
    return new;
  end if;

  select gs.secret into sec from public.game_secrets gs
  where gs.room_id = r.id and gs.game_no = new.game_no
  for update;
  st := jsonb_set(st, '{done}', (st -> 'done') - sid);
  st := jsonb_set(st, '{ready}', (st -> 'ready') - sid);

  teller := st -> 'tellers' ->> ((st ->> 'round')::integer);
  select count(*) into waiting
  from jsonb_array_elements_text(st -> 'seats') s
  where not (st -> 'gone') ? s
    and case
      when st ->> 'phase' = 'build' then s <> teller and not (st -> 'done') ? s
      else not (st -> 'ready') ? s
    end;
  if (waiting = 0 or (st ->> 'phase' = 'build' and sid = teller))
     and clock_timestamp() < (st ->> 'closesAt')::timestamptz then
    st := st || jsonb_build_object('endsAt', clock_timestamp(), 'closesAt', clock_timestamp());
  end if;

  update public.game_secrets
  set secret = jsonb_set(sec, '{builds}', (sec -> 'builds') - sid)
    || jsonb_build_object('rev', coalesce((sec ->> 'rev')::integer, 0) + 1)
  where room_id = r.id and game_no = new.game_no;
  update public.rooms set game_state = st, last_activity_at = now() where id = r.id;
  return new;
end;
$$;

create trigger game_players_kankiciz_left
  after update of left_at on public.game_players
  for each row
  when (old.left_at is null and new.left_at is not null)
  execute function private.kankiciz_on_player_left();

-- 6. Grants --------------------------------------------------------------------------------------
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.kankiciz_read(uuid, uuid)',
    'public.kankiciz_commit(uuid, uuid, jsonb, integer, uuid, text, jsonb, jsonb)',
    'public.kankiciz_pregame_read(uuid, uuid)',
    'public.kankiciz_start(uuid, uuid, jsonb, jsonb, jsonb)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
  foreach fn in array array[
    'private.kankiciz_seat_read(uuid, uuid)',
    'private.kankiciz_players(public.rooms)',
    'private.kankiciz_check_write(jsonb, jsonb)',
    'private.kankiciz_finish(public.rooms)',
    'private.kankiciz_on_player_left()'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
  end loop;
end;
$$;
