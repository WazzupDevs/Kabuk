-- "Oyuncu aranıyor" (docs/SPEC_V4.md §4.AG): the owner of a table in the lobby calls for players;
-- the venue chat shows an unnamed line ("Bir masa Tabu için oyuncu arıyor") that takes the reader
-- to the lobby. The line says no more than the lobby already shows the same reader: no name, no
-- person, only the lobby's game tag (rule 4). It is read with the chat's page, never stored as a
-- message and never in a Realtime payload (the chat's data-free broadcast announces it).
--
-- - rooms.call_at: when the table last called; rooms.call_ends_at: until when the call stands.
--   A call stands TABLE_CALL.ttl and a table calls again only TABLE_CALL.cooldown after its last
--   call (passed in from _shared/pure/tableCall.ts); ending it early does not shorten the wait.
-- - Lock order (rule 10): only the table's row (private.owned_open_room, `for no key update`), as
--   rooms_set_visibility.

alter table public.rooms
  add column call_at timestamptz,
  add column call_ends_at timestamptz;

-- The owner's call: `calling` true starts it (the same call again changes nothing), false ends it.
-- Only a table in the lobby with a free seat calls (room_not_available, table_full); a second call
-- within the cooldown is rate_limited. Returns the table's row (lobbyChanged needs its venue).
create function public.rooms_call(
  target_user_id uuid,
  target_room_id uuid,
  calling boolean,
  ttl_seconds integer,
  cooldown_seconds integer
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
  if not calling then
    if r.call_ends_at is not null and r.call_ends_at > now() then
      update public.rooms set call_ends_at = now() where id = r.id returning * into r;
    end if;
    return r;
  end if;
  if r.call_ends_at is not null and r.call_ends_at > now() then
    return r;
  end if;
  if r.visibility <> 'open' then
    raise exception using errcode = 'P0001', message = 'room_not_available';
  end if;
  if r.phones >= private.max_table_phones() then
    raise exception using errcode = 'P0001', message = 'table_full';
  end if;
  if r.call_at is not null and r.call_at > now() - make_interval(secs => cooldown_seconds) then
    raise exception using errcode = 'P0001', message = 'rate_limited';
  end if;
  update public.rooms
  set call_at = now(),
      call_ends_at = now() + make_interval(secs => ttl_seconds)
  where id = r.id
  returning * into r;
  return r;
end;
$$;

revoke all on function public.rooms_call(uuid, uuid, boolean, integer, integer)
  from public, anon, authenticated;
grant execute on function public.rooms_call(uuid, uuid, boolean, integer, integer)
  to service_role;

-- The calls the reader's venue chat shows: only the tables of the reader's own venue (a
-- university's chat spans its campuses, its lobby does not), and only those its lobby shows the
-- reader (venue_tables): in the lobby, its owner checked in, not the reader's own table, not a
-- table that removed the reader, not a table that declined the reader or let the request run out;
-- with a free seat and the call standing. Nothing names a person.
create function public.venue_chat_calls_for(target_user_id uuid, target_venue_id uuid)
returns table (room_id uuid, game_tag text, called_at timestamptz, ends_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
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
      where rm.room_id = r.id and rm.removed_at is not null and ts.user_id = target_user_id
    )
    -- As the lobby: a request of the reader's that was declined or ran out hides the table (rule 5).
    and not exists (
      select 1 from public.join_requests jr
      where jr.room_id = r.id
        and jr.requester_session_id = me.session_id
        and not jr.as_member
        and jr.status <> 'accepted'
        and jr.expires_at <= now()
    )
  order by r.call_at desc
  limit 20;
$$;

revoke all on function public.venue_chat_calls_for(uuid, uuid) from public, anon, authenticated;
grant execute on function public.venue_chat_calls_for(uuid, uuid) to service_role;
