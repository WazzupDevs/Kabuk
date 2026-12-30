-- Mekan akışı · kendi gönderine ifade her yerden (proje sahibinin kararı, 17 Aralık; Profil →
-- Gönderiler; docs/decisions/ifade-listesi.md; rule 4 and 10).
--
-- A reaction on someone else's post still needs a live check-in at its feed. On one's own post or
-- reply (not deleted) it is given, changed and taken back wherever the author is: the own posts are
-- read away from the venue. Nothing else changes: the same rate limit, no push for one's own
-- action. Lock order (rule 10): with a check-in, table_sessions → venue_post_like_rate →
-- venue_posts → venue_post_likes as before; on one's own post away from it, the same without the
-- check-in.
create or replace function public.venue_feed_like(
  target_user_id uuid,
  target_post_id uuid,
  liked boolean,
  window_seconds integer,
  window_max integer,
  new_kind text default 'like'
)
returns table (post_venue_id uuid, changed boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  ts public.table_sessions;
  rate public.venue_post_like_rate;
  p public.venue_posts;
  moved integer;
begin
  if new_kind not in ('like', 'love', 'haha', 'wow', 'cute', 'sad', 'angry') then
    raise exception using errcode = 'P0001', message = 'bad_request';
  end if;
  p := private.visible_venue_post(target_user_id, target_post_id);
  if p.id is null then
    -- One's own post, read away from the venue (Profil → Gönderiler); a reply only while its post
    -- is there. A hidden own post takes it too: its author still sees it (visible_venue_post).
    select * into p from public.venue_posts x
    where x.id = target_post_id and x.author_user_id = target_user_id and x.deleted_at is null
      and (x.parent_id is null or exists (
        select 1 from public.venue_posts q where q.id = x.parent_id and q.deleted_at is null
      ));
    if p.id is null then
      raise exception using errcode = 'P0001', message = 'not_found';
    end if;
  end if;
  select * into ts from public.table_sessions s
  where s.id = (private.venue_chat_session(target_user_id, p.venue_id)).id
    and s.status = 'active' and s.expires_at > now()
  for no key update;
  if ts.id is null and p.author_user_id <> target_user_id then
    raise exception using errcode = 'P0001', message = 'no_active_table';
  end if;

  insert into public.venue_post_like_rate (user_id, window_started_at, count)
  values (target_user_id, '-infinity', 0)
  on conflict (user_id) do nothing;
  select * into rate from public.venue_post_like_rate r where r.user_id = target_user_id
  for update;
  if now() - rate.window_started_at < make_interval(secs => window_seconds)
    and rate.count >= window_max then
    raise exception using errcode = 'P0001', message = 'rate_limited';
  end if;

  select * into p from public.venue_posts x
  where x.id = target_post_id and x.deleted_at is null
  for key share;
  if p.id is null then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  if liked then
    insert into public.venue_post_likes (post_id, user_id, kind)
    values (p.id, target_user_id, new_kind)
    on conflict (post_id, user_id) do update set kind = excluded.kind
      where public.venue_post_likes.kind <> excluded.kind;
  else
    delete from public.venue_post_likes l where l.post_id = p.id and l.user_id = target_user_id;
  end if;
  get diagnostics moved = row_count;
  -- Only a real change counts: the same call again (a retry) is never refused for the first.
  if moved > 0 then
    update public.venue_post_like_rate r
    set window_started_at = case
          when now() - r.window_started_at >= make_interval(secs => window_seconds) then now()
          else r.window_started_at
        end,
        count = case
          when now() - r.window_started_at >= make_interval(secs => window_seconds) then 1
          else r.count + 1
        end
    where r.user_id = target_user_id;
  end if;
  post_venue_id := p.venue_id;
  changed := moved > 0;
  return next;
end;
$$;
