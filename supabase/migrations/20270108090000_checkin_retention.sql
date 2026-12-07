-- A check-in and its tables are kept 90 days after it ends (the owner's call, 7 Aralık; KVKK
-- package, docs/decisions/kvkk-saklama.md): the venue, the spot, the times, the identity, the
-- location's accuracy and, through their keys, the tables it owned, its seats, join requests and
-- invites go with it. What has its own rule stays: play history (its own copy of the names; its
-- room reads as gone), friendships, DMs, reports (30 days) and the venue feed's posts, which
-- live until their author deletes them and so let go of the check-in they were written from.

-- 1. A post outlives its check-in: the key empties instead of taking the post along.
alter table public.venue_posts alter column session_id drop not null;
alter table public.venue_posts drop constraint venue_posts_session_id_fkey;
alter table public.venue_posts
  add constraint venue_posts_session_id_fkey
  foreign key (session_id) references public.table_sessions (id) on delete set null;

-- 2. The ended check-ins in the order they ended, for the job below.
create index table_sessions_ended_idx on public.table_sessions (ended_at)
  where status = 'ended';

-- The one place the 90 days are written.
create function private.checkin_keep()
returns interval
language sql
immutable
set search_path = ''
as $$ select interval '90 days' $$;

revoke all on function private.checkin_keep() from public, anon, authenticated;

-- 3. The job, one slice of 500 every 10 minutes: a run is one transaction, so a small slice keeps
-- what it holds short; a backlog goes over the next runs. A check-in is picked only `for no key
-- update` (rule 10) and rows a user action holds are skipped and taken on a later run; the delete
-- itself then takes the row's full lock, on a check-in that ended 90 days ago and that nothing
-- refers to any more. Deleting a check-in takes its rooms, their seats and the rest along by their
-- keys (table_sessions → rooms → room_members → ...), in rule 10's order.
create function private.delete_old_checkins(batch integer default 500, max_batches integer default 1)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
  total integer := 0;
begin
  for i in 1..max_batches loop
    with picked as materialized (
      select s.id from public.table_sessions s
      where s.status = 'ended' and s.ended_at <= now() - private.checkin_keep()
      order by s.ended_at
      limit batch
      for no key update skip locked
    )
    delete from public.table_sessions t
    using picked p
    where t.id = p.id;
    get diagnostics n = row_count;
    total := total + n;
    exit when n < batch;
  end loop;
  return total;
end;
$$;

revoke all on function private.delete_old_checkins(integer, integer) from public, anon, authenticated;

select cron.schedule('delete-old-checkins', '*/10 * * * *', $$select private.delete_old_checkins()$$);
