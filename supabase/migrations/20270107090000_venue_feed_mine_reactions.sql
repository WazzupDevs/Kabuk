-- The own posts (profile → Gönderiler) drawn as the feed draws them (the owner's ask, 6 Aralık): each
-- post also carries the author's own reaction, its top three reactions and how many shown posts
-- quote it, the same three the feed's page gives. Still read only by the author (rule 4); nothing
-- new reaches anyone else.
drop function public.venue_feed_mine_for(uuid, timestamptz, integer);

create function public.venue_feed_mine_for(
  target_user_id uuid,
  before timestamptz default null,
  page_size integer default 30
)
returns table (
  id uuid,
  venue_id uuid,
  venue_name text,
  body text,
  created_at timestamptz,
  likes integer,
  replies integer,
  my_reaction text,
  top_reactions text[],
  quotes integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.venue_id, v.name, p.body, p.created_at,
         (select count(*)::integer from public.venue_post_likes l where l.post_id = p.id),
         (select count(*)::integer from public.venue_posts r
          where r.parent_id = p.id and private.venue_post_shown(target_user_id, r)),
         mine.kind,
         private.venue_post_top_reactions(p.id),
         (select count(*)::integer from public.venue_posts qq
          where qq.quote_id = p.id and private.venue_post_shown(target_user_id, qq))
  from public.venue_posts p
  join public.venues v on v.id = p.venue_id
  left join public.venue_post_likes mine
    on mine.post_id = p.id and mine.user_id = target_user_id
  where p.author_user_id = target_user_id
    and p.parent_id is null
    and (before is null or p.created_at < before)
    and p.deleted_at is null
  order by p.created_at desc
  limit least(greatest(page_size, 1), 100);
$$;

revoke all on function public.venue_feed_mine_for(uuid, timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.venue_feed_mine_for(uuid, timestamptz, integer) to service_role;
