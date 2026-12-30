-- The feed's day count beside the "Akış" word (docs/SPEC_V4.md §4.Y; the project owner's approval,
-- 28 Aralık 2026): how many posts of the last 24 hours the reader's own page would show, so the
-- number never says more than the page does (the same venues, check-in, hidden posts, blocks and
-- mutes as venue_feed_page_for). Replies are not counted. Counted to 100: the app writes "99+".
create function public.venue_feed_today_for(target_user_id uuid, target_venue_id uuid)
returns integer
language sql
stable security definer
set search_path = ''
as $$
  select count(*)::integer
  from (
    select 1
    from public.venue_posts p
    where p.venue_id in (select private.venue_chat_venues(target_venue_id))
      and (private.venue_chat_session(target_user_id, target_venue_id)).id is not null
      and p.created_at > now() - interval '24 hours'
      and p.parent_id is null
      and p.deleted_at is null
      and (p.hidden_at is null or p.author_user_id = target_user_id)
      and not private.block_hides(target_user_id, p.author_user_id, true)
      and not exists (
        select 1 from public.venue_chat_mutes mu
        where mu.user_id = target_user_id and mu.muted_user_id = p.author_user_id and mu.profiled
      )
    limit 100
  ) shown
$$;

revoke all on function public.venue_feed_today_for(uuid, uuid) from public, anon, authenticated;
grant execute on function public.venue_feed_today_for(uuid, uuid) to service_role;
