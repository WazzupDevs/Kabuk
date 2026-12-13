-- Mekanın haftası (deneme özelliği `venue_week`, docs/decisions/deneme-ozellikleri.md): a venue's
-- most played games of the last 7 days, as counts only. A game is one room's one finished game
-- (its players' game_results rows share the room and the moment). A game played fewer than twice
-- there is left out, so the list never speaks of one table's one game; test bots' games are left
-- out. Nothing here names a person, an account, a check-in or a table. Read-only, set search_path
-- '' (rule 1); the app shows it only where the flag is on.

create index if not exists game_results_completed_idx on public.game_results (completed_at);

create function public.venue_week_games(target_venue_id uuid)
returns table (concept text, plays integer)
language sql
stable
security definer
set search_path = ''
as $$
  with games as (
    select distinct g.room_id, g.completed_at, g.concept
    from public.game_results g
    join public.rooms r on r.id = g.room_id
    where r.venue_id = target_venue_id
      and g.completed_at >= now() - interval '7 days'
      and not exists (select 1 from private.test_bots b where b.user_id = g.user_id)
  )
  select concept, count(*)::integer as plays
  from games
  group by concept
  having count(*) >= 2
  order by plays desc, concept
  limit 3;
$$;

revoke all on function public.venue_week_games(uuid) from public, anon;
grant execute on function public.venue_week_games(uuid) to authenticated;
