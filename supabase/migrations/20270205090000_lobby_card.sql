-- The open table's card (docs/SPEC_V4.md §4.AO; the owner's call, 30 Aralık).
--
-- - A table in the lobby may show who opened it, with the identity of the owner's seat (nick and
--   capsule, or name and photo), and the owner's few words. "Lobide beni göster" is the owner's own
--   choice each time the table opens; without it nothing says whose table it is.
-- - Off unless the app sends it: a table opened by an app that does not know the switch stays
--   nameless.
-- - The choice and the words end with the lobby and with the owner: a running or closed table and a
--   new owner carry neither.
-- - A reader who blocked the identity a card shows sees the table without the person and the words;
--   nobody else notices, and a nameless card stays as it is (rule 5).
-- - What is opened from the card (the profile, a request, a block, a mute, a report) is asked with
--   the table's id; no answer carries a profile id.

alter table public.rooms
  add column owner_shown boolean not null default false,
  add column lobby_words text check (char_length(lobby_words) between 1 and 40),
  -- Today's games as tags too (LOBBY_GAMES); an app that does not know one shows none.
  drop constraint rooms_game_tag_check,
  add constraint rooms_game_tag_check check (game_tag in (
    'tabu', 'sohbet', 'sahtekar', 'harf', 'sarki', 'ibre',
    'kibrit', 'signum', 'vampir', 'kaupholl', 'sprengja'
  ));

create function private.end_lobby_card()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.visibility <> 'open' or new.status = 'closed'
     or new.owner_session_id is distinct from old.owner_session_id then
    new.owner_shown := false;
    new.lobby_words := null;
  end if;
  return new;
end;
$$;
create trigger rooms_end_lobby_card
  before update on public.rooms
  for each row when (new.owner_shown or new.lobby_words is not null)
  execute function private.end_lobby_card();

drop function public.rooms_create(uuid, boolean, text, text, text);
create function public.rooms_create(
  target_user_id uuid,
  in_lobby boolean default true,
  new_intent text default null,
  new_game_tag text default null,
  new_icon text default null,
  show_owner boolean default false,
  new_words text default null
)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.table_sessions;
  seat record;
  created public.rooms;
begin
  s := private.active_session_for_update(target_user_id);
  if private.open_room_of_session(s.id) is not null then
    raise exception using errcode = 'P0001', message = 'already_in_table';
  end if;
  select * into seat from private.table_seat(s.id);

  insert into public.rooms
    (venue_id, owner_session_id, visibility, status, intent, game_tag, icon, phones, owner_shown,
     lobby_words)
  values (s.venue_id, s.id, case when in_lobby then 'open' else 'private' end, 'active', new_intent,
          new_game_tag, new_icon, 1, in_lobby and show_owner,
          case when in_lobby then new_words end)
  returning * into created;

  perform private.close_stale_member_rows(s.id);
  insert into public.room_members (room_id, session_id, alias, profiled, joined_at)
  values (created.id, s.id, seat.alias, seat.profiled, created.created_at);
  return created;
end;
$$;

drop function public.rooms_set_visibility(uuid, uuid, boolean, text, text);
create function public.rooms_set_visibility(
  target_user_id uuid,
  target_room_id uuid,
  in_lobby boolean,
  new_intent text default null,
  new_game_tag text default null,
  show_owner boolean default false,
  new_words text default null
)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.rooms;
begin
  r := private.owned_open_room(target_user_id, target_room_id);
  if (r.visibility = 'open') = in_lobby
     and (not in_lobby
          or (r.intent is not distinct from new_intent
              and r.game_tag is not distinct from new_game_tag
              and r.owner_shown = show_owner
              and r.lobby_words is not distinct from new_words)) then
    return r;
  end if;
  if in_lobby and r.visibility <> 'open' and r.phones >= private.max_table_phones() then
    raise exception using errcode = 'P0001', message = 'table_full';
  end if;
  update public.rooms
  set visibility = case when in_lobby then 'open' else 'private' end,
      waiting_since = case when in_lobby and r.visibility <> 'open' then now() else waiting_since end,
      intent = case when in_lobby then new_intent end,
      game_tag = case when in_lobby then new_game_tag end,
      owner_shown = in_lobby and show_owner,
      lobby_words = case when in_lobby then new_words end
  where id = r.id
  returning * into r;
  update public.join_requests set status = 'declined', responded_at = now()
  where room_id = r.id and status = 'pending' and as_member = in_lobby;
  return r;
end;
$$;

-- The card of an open table as this viewer may see it: none without a live check-in at its venue,
-- for the owner, or for a viewer who blocked the identity the card shows. `shown`: the owner
-- let the lobby see them; without it only a report may use the row.
create function private.lobby_card(viewer uuid, target_room_id uuid)
returns table (
  owner_id uuid,
  profiled boolean,
  alias text,
  look text,
  words text,
  shown boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select o.user_id, rm.profiled, rm.alias, case when not rm.profiled then rm.look end,
         r.lobby_words, r.owner_shown
  from public.rooms r
  join public.table_sessions o on o.id = r.owner_session_id
  join public.room_members rm
    on rm.room_id = r.id and rm.session_id = o.id and rm.left_at is null
  where r.id = target_room_id
    and r.status <> 'closed'
    and r.visibility = 'open'
    and o.status = 'active' and o.expires_at > now()
    and o.user_id <> viewer
    and exists (
      select 1 from public.table_sessions me
      where me.user_id = viewer and me.venue_id = r.venue_id
        and me.status = 'active' and me.expires_at > now()
    )
    and not exists (
      select 1 from public.room_members gone
      join public.table_sessions ts on ts.id = gone.session_id
      where gone.room_id = r.id and (gone.removed_at is not null or gone.blocked_out)
        and ts.user_id = viewer
    )
    -- Only a shown person is hidden: words or a report that went away with a block would say whose
    -- the nameless table is.
    and not (r.owner_shown and private.block_hides(viewer, o.user_id, rm.profiled));
$$;

drop function public.venue_tables(uuid);
create function public.venue_tables(target_venue_id uuid)
returns table (
  room_id uuid, name text, icon text, phones smallint, open boolean, intent text, game_tag text,
  spot_id uuid, spot_name text, waiting_since timestamptz,
  words text, opener_name text, opener_profiled boolean, opener_look text
)
language sql
stable
security definer
set search_path = ''
as $$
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
         r.waiting_since,
         card.words,
         case when card.shown then card.alias end,
         case when card.shown then card.profiled end,
         case when card.shown then card.look end
  from public.rooms r
  join public.table_sessions owner on owner.id = r.owner_session_id
  left join public.venue_spots sp on sp.id = r.spot_id
  cross join me
  left join lateral private.lobby_card(me.user_id, r.id) card
    on r.visibility = 'open' and (r.owner_shown or r.lobby_words is not null)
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
$$;
revoke all on function public.venue_tables(uuid) from public, anon;
grant execute on function public.venue_tables(uuid) to authenticated;

-- The photos of the profiled openers among these tables (rooms/opener-photos signs them).
create function public.lobby_opener_photos(viewer uuid, room_ids uuid[])
returns table (room_id uuid, photo_path text)
language sql
stable
security definer
set search_path = ''
as $$
  select ids.id, p.photo_path
  from unnest(room_ids) as ids (id)
  cross join lateral private.lobby_card(viewer, ids.id) card
  join public.profiles p on p.id = card.owner_id
  where card.shown and card.profiled and p.photo_path is not null and p.photo_hidden_at is null;
$$;

-- Whose profile opens from the card (profile/get): only a shown, profiled opener.
create function public.lobby_profile_owner(target_user_id uuid, target_room_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select card.owner_id from private.lobby_card(target_user_id, target_room_id) card
  where card.shown and card.profiled;
$$;

create function public.friends_request_lobby(
  target_user_id uuid,
  target_room_id uuid,
  daily_max integer
)
returns table (outcome text, other_user_id uuid)
language sql
security definer
set search_path = ''
as $$
  select * from private.request_named(
    target_user_id, public.lobby_profile_owner(target_user_id, target_room_id), daily_max);
$$;

-- As from a venue chat message: the identity the card shows.
create function public.safety_block_lobby(target_user_id uuid, target_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  card record;
begin
  select * into card from private.lobby_card(target_user_id, target_room_id);
  if card.owner_id is null or not card.shown then
    return false;
  end if;
  perform private.lock_pair(target_user_id, card.owner_id);
  if card.profiled and private.are_friends(target_user_id, card.owner_id) then
    perform private.remove_friend(target_user_id, card.owner_id);
  end if;
  perform private.add_block(target_user_id, card.owner_id, card.alias, card.profiled);
  return true;
end;
$$;

create function public.lobby_mute(target_user_id uuid, target_room_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  card record;
  mute_id uuid;
begin
  select * into card from private.lobby_card(target_user_id, target_room_id);
  if card.owner_id is null or not card.shown then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  insert into public.venue_chat_mutes (user_id, muted_user_id, profiled, label, look)
  values (target_user_id, card.owner_id, card.profiled, card.alias, card.look)
  on conflict (user_id, muted_user_id, profiled) do update set label = public.venue_chat_mutes.label
  returning id into mute_id;
  return mute_id;
end;
$$;

-- The words, and for a shown profiled opener the profile as safety_report_shared_profile copies it.
-- A card without its person can be reported too: the answer says nothing about whose it is.
create function public.safety_report_lobby(
  target_user_id uuid,
  target_room_id uuid,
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
  card record;
  p public.profiles;
  said jsonb;
begin
  select * into card from private.lobby_card(target_user_id, target_room_id);
  if card.owner_id is null then
    return false;
  end if;
  said := case when card.words is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object(
    'alias', case when card.shown then card.alias end, 'body', card.words, 'created_at', now(), 'from', 'reported')) end;
  if not (card.shown and card.profiled) then
    insert into public.reports (reporter_id, reported_user_id, room_id, reason, messages_snapshot)
    values (target_user_id, card.owner_id, target_room_id, new_reason, said);
    return true;
  end if;
  select * into p from public.profiles where id = card.owner_id for update;
  if p.id is null then
    return false;
  end if;
  insert into public.reports (reporter_id, reported_user_id, reason, target_type, messages_snapshot,
                              profile_snapshot, photo_copy)
  values (target_user_id, p.id, new_reason, 'profile', said,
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
    'private.end_lobby_card()',
    'private.lobby_card(uuid, uuid)',
    'public.rooms_create(uuid, boolean, text, text, text, boolean, text)',
    'public.rooms_set_visibility(uuid, uuid, boolean, text, text, boolean, text)',
    'public.lobby_opener_photos(uuid, uuid[])',
    'public.lobby_profile_owner(uuid, uuid)',
    'public.friends_request_lobby(uuid, uuid, integer)',
    'public.safety_block_lobby(uuid, uuid)',
    'public.lobby_mute(uuid, uuid)',
    'public.safety_report_lobby(uuid, uuid, text, text, bytea)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    if fn like 'public.%' then
      execute format('grant execute on function %s to service_role', fn);
    end if;
  end loop;
end;
$$;
