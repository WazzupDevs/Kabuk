-- Usage numbers for the owner (pnpm admin:usage, docs/decisions/kullanim-rakamlari.md): accounts,
-- active people, check-ins, tables and games, as counts only. Nothing here names a person, an
-- account or a check-in; the venue list carries the venue's name and two counts. Test bots
-- (private.test_bots) are left out everywhere. Read-only; only the service role may call it (the
-- secret key on the developer's machine), never a phone (rule 1).
--
-- "Active" is the person did something the server saw: a check-in, a district session or a DM
-- sent. A venue chat message and a feed post need a check-in, so they add nobody. Check-ins live
-- 90 days after they end (private.checkin_keep), so the windows and weeks stay inside that.

create function public.admin_usage_stats(
  tz text default 'Europe/Istanbul',
  weeks integer default 8,
  venue_limit integer default 10
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with people as (
    select p.id, p.created_at
    from public.profiles p
    where not exists (select 1 from private.test_bots b where b.user_id = p.id)
  ),
  checkins as (
    select t.id, t.user_id, t.venue_id, t.created_at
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
        'checkins', (select count(*) from checkins c where c.created_at >= w.since),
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
        'checkins', (select count(*) from checkins c where c.created_at >= b.since and c.created_at < b.until),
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
        where c.created_at >= now() - interval '30 days'
        group by x.id, x.name
        order by count(*) desc, x.name
        limit greatest(0, least(venue_limit, 50))
      ) v
    )
  );
$$;

revoke all on function public.admin_usage_stats(text, integer, integer) from public, anon, authenticated;
grant execute on function public.admin_usage_stats(text, integer, integer) to service_role;
