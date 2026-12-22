-- Mekanın kankisi (deneme özelliği `venue_buddy`, docs/decisions/deneme-ozellikleri.md): whether the
-- venue has been playing, as one yes or no: at least two games ended there in an hour. No count, no
-- table, no person and no check-in is in it (rule 4). The hour ends at the last full ten minutes, so
-- the moment the answer changes does not say when a table's game ended; one game never changes it
-- (the line venue_week_games draws). Test bots' games are left out, and so are the games of a table
-- the reader was removed from (venue_tables hides it from them too, rule 5). Only for a person checked in at
-- the venue: anyone else reads false. Read-only, set search_path '' (rule 1); reads
-- game_results_completed_idx.
create function public.venue_buddy_lively(target_venue_id uuid)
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
          and rm.removed_at is not null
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

revoke all on function public.venue_buddy_lively(uuid) from public, anon;
grant execute on function public.venue_buddy_lively(uuid) to authenticated;
