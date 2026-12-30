-- Mekan akışı · ifade bırakanlar (proje sahibinin kararı, 17 Aralık; tuval IfadeListesi;
-- docs/SPEC_V4.md §4.Y; rule 4's feed paragraph, rule 5 and 10).
--
--   * The author of a post or reply reads who left which reaction on it wherever they are: the
--     list no longer needs a check-in at the feed (the profile's own posts are read away from the
--     venue). Nobody else reads it. The reaction push still goes only while checked in
--     (push_feed_reaction_target keeps venue_feed_reactions_for and its check-in).
--   * Each row carries the person's name, age (the function hands the birth date to the edge
--     function, which sends only the age), photo, reaction and time; no account id, no profile id.
--     A random key per reaction (venue_post_likes.ref) names the row; the author asks the person
--     to be friends with it, as from a post (a venue chat request named after the post's feed).
--   * A row says whether the two are friends and carries the author's own waiting press (the
--     "Gönderdiğin" row, taken back with friends/withdraw), never what became of the request.
--
-- Lock order (rule 10): the reaction and its post are read without a lock; then pair lock →
-- friend_presses → friend_requests → friendships, as friends_request_venue_post.

-- 1. A key per reaction ------------------------------------------------------------------------------
alter table public.venue_post_likes add column ref uuid not null default gen_random_uuid();
create unique index venue_post_likes_ref_key on public.venue_post_likes (ref);

-- 2. The author's list, anywhere ---------------------------------------------------------------------
create function public.venue_feed_own_reactions(
  target_user_id uuid,
  target_post_id uuid,
  page_size integer
)
returns table (
  ref uuid,
  display_name text,
  photo_path text,
  birth_date date,
  kind text,
  created_at timestamptz,
  friend boolean,
  sent_id uuid,
  total bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.ref, pr.display_name,
         case when pr.photo_hidden_at is null then pr.photo_path end,
         pr.birth_date, l.kind,
         -- Past a day only the day (private.feed_time). Read away from the venue, only the day always:
         -- a reaction needs a check-in, so the minute would tell that a named person is there now.
         case when (private.venue_chat_session(target_user_id, p.venue_id)).id is not null
           then private.feed_time(l.created_at, false)
           else date_trunc('day', l.created_at, 'Europe/Istanbul') end,
         private.are_friends(target_user_id, l.user_id),
         (select fp.id from public.friend_presses fp
          where fp.from_user_id = target_user_id and fp.to_user_id = l.user_id
            and fp.source <> 'history' and fp.hidden_at is null),
         count(*) over ()
  from public.venue_posts p
  join public.venue_post_likes l on l.post_id = p.id
  join public.profiles pr on pr.id = l.user_id
  where p.id = target_post_id
    and p.author_user_id = target_user_id
    and p.deleted_at is null
    and l.user_id <> target_user_id
    and pr.display_name is not null
    and not private.block_hides(target_user_id, l.user_id, true)
    and not exists (
      select 1 from public.venue_chat_mutes mu
      where mu.user_id = target_user_id and mu.muted_user_id = l.user_id and mu.profiled
    )
  order by l.created_at desc, l.user_id
  limit greatest(page_size, 0);
$$;
revoke all on function public.venue_feed_own_reactions(uuid, uuid, integer)
  from public, anon, authenticated;
grant execute on function public.venue_feed_own_reactions(uuid, uuid, integer) to service_role;

-- 3. "Ekle" on a row: a request as from a post -------------------------------------------------------
-- Every way it is swallowed (not the author's reaction, a deleted post, a block, an earlier
-- decline, the daily limit) answers ok and looks like a waiting press (rule 5).
create function public.friends_request_venue_reaction(
  target_user_id uuid,
  target_ref uuid,
  daily_max integer
)
returns table (outcome text, other_user_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  other_id uuid;
  post_venue_id uuid;
  answered uuid;
  sent_today integer;
  venue_name text;
  my_name text;
  their_name text;
  press_id uuid;
  new_id uuid;
begin
  select l.user_id, p.venue_id into other_id, post_venue_id
  from public.venue_post_likes l
  join public.venue_posts p on p.id = l.post_id
  where l.ref = target_ref
    and p.author_user_id = target_user_id
    and p.deleted_at is null
    and l.user_id <> target_user_id;
  if other_id is null then
    return query select 'ok'::text, null::uuid;
    return;
  end if;
  perform private.lock_pair(target_user_id, other_id);
  if private.are_friends(target_user_id, other_id) then
    return query select 'already_friends'::text, null::uuid;
    return;
  end if;

  -- The feed's name (the university's for a campus of one), never a campus.
  select coalesce(u.name, v.name) into venue_name
  from public.venues v left join public.universities u on u.id = v.university_id
  where v.id = post_venue_id;
  select display_name into my_name from public.profiles where id = target_user_id;
  select display_name into their_name from public.profiles where id = other_id;
  press_id := private.friend_press(target_user_id, other_id, 'venue_chat', null,
                                   their_name, true, venue_name);

  -- Only a request this press may answer (private.answered_request): one that waits from an
  -- anonymous seat stays waiting, or the press would tie that nick to the name on the reaction.
  perform private.lock_presses(target_user_id, other_id);
  answered := private.answered_request(target_user_id, other_id, null, true);
  if answered is not null then
    perform private.make_friends(target_user_id, other_id, 'request', answered);
    return query select 'friendship_created'::text, other_id;
    return;
  end if;

  if private.is_blocked_between(target_user_id, other_id) then
    return query select 'ok'::text, null::uuid;
    return;
  end if;

  select (select count(*) from public.friend_requests
          where from_user_id = target_user_id and source = 'venue_chat'
            and created_at > now() - interval '1 day')
       + (select count(*) from public.friend_presses
          where from_user_id = target_user_id and source <> 'history'
            and withdrawn_at > now() - interval '1 day')
  into sent_today;
  if sent_today >= daily_max
     or private.friend_withdrawn_today(target_user_id, other_id) then
    return query select 'ok'::text, null::uuid;
    return;
  end if;

  insert into public.friend_requests (from_user_id, to_user_id, source, venue_chat_context)
  values (target_user_id, other_id, 'venue_chat',
          jsonb_build_object('venueName', venue_name, 'fromName', my_name, 'toName', their_name))
  on conflict (from_user_id, to_user_id) do nothing
  returning id into new_id;
  if new_id is null then
    return query select 'ok'::text, null::uuid;
    return;
  end if;
  update public.friend_presses set requested_at = now() where id = press_id;
  return query select 'request_created'::text, other_id;
end;
$$;
revoke all on function public.friends_request_venue_reaction(uuid, uuid, integer)
  from public, anon, authenticated;
grant execute on function public.friends_request_venue_reaction(uuid, uuid, integer)
  to service_role;
