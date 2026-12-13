-- A new report's phone notification to the moderators (docs/SPEC_V4.md §4.AF, §4.AB; the owner's
-- plan, 10 December). After a call that may have written a report (a report, a block or a friend
-- removal with a report), the Edge Function asks who to tell: every moderator but the reporter, and
-- only when that call wrote a report just now that is still open. The report is claimed once
-- (push_marks, under the reporter, `report:<id>`): a repeated or swallowed report writes nothing and
-- tells nobody, and the same report never tells twice. The notification names no one: only how many
-- reports are open (rule 4: no account, profile or check-in id, no reason, no content).
--
-- Lock order (rule 10): reports are only read; push_marks is written alone, no other lock held.

create function public.push_moderation_targets(target_reporter uuid)
returns table (recipient_id uuid, open_count integer)
language sql
security definer
set search_path = ''
as $$
  with fresh as (
    select r.id from public.reports r
    where r.reporter_id = target_reporter
      and r.status = 'open'
      and r.created_at > now() - interval '30 seconds'
    order by r.created_at desc
    limit 1
  ),
  claimed as (
    insert into public.push_marks (user_id, group_key)
    select target_reporter, 'report:' || fresh.id from fresh
    on conflict (user_id, group_key) do nothing
    returning 1
  )
  select m.user_id,
         (select count(*)::integer from public.reports o where o.status = 'open')
  from public.moderators m
  where m.user_id <> target_reporter
    and exists (select 1 from claimed);
$$;

revoke all on function public.push_moderation_targets(uuid) from public, anon, authenticated;
grant execute on function public.push_moderation_targets(uuid) to service_role;
