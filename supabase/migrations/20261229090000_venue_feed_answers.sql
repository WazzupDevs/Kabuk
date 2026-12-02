-- Mekan akışı: a reply to a reply (docs/SPEC_V4.md §4.Y; the owner's call, 2 Aralık,
-- docs/decisions/akis-yanitlar.md, ifade tuvali "Akış · Yanıta yanıt").
--
-- The replies stay one list under their post (no nesting): a reply may name another reply of the
-- same post it answers (`answer_id`). The replies' page shows over its words whose reply it
-- answers (the display name and the text, as the page itself shows that reply to the same
-- reader); when the reader can no longer see it (deleted, hidden, a block either way, muted) the
-- page says only that it is gone. No notification, no mention (rules 4 and 5).
--
-- Lock order (rule 10) is unchanged: table_sessions → venue_post_rate → venue_post_like_rate →
-- venue_posts → venue_post_likes → venue_post_reports → reports. The answered reply is read
-- without a lock; the insert takes its key share through the foreign key, as a reply does its
-- post's and a quote the quoted post's.

-- 1. Columns --------------------------------------------------------------------------------------
alter table public.venue_posts
  add column answer_id uuid references public.venue_posts (id) on delete set null,
  -- Kept when the answered row itself goes (deleted for good, account deletion): it then reads
  -- as gone.
  add column answered boolean not null default false,
  add constraint venue_posts_answer_check check (answer_id is null or answered),
  add constraint venue_posts_answer_reply_check check (not answered or parent_id is not null);

create index venue_posts_answer_idx on public.venue_posts (answer_id);

-- 2. Write ----------------------------------------------------------------------------------------
drop function public.venue_feed_post_once(
  uuid, uuid, text, integer, integer, integer, uuid, uuid, uuid
);

create function public.venue_feed_post_once(
  target_user_id uuid,
  target_venue_id uuid,
  new_body text,
  min_interval_ms integer,
  window_seconds integer,
  window_max integer,
  reply_to uuid default null,
  new_client_id uuid default null,
  quote_of uuid default null,
  answer_of uuid default null
)
returns table (post_id uuid, replayed boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  ts public.table_sessions;
  rate public.venue_post_rate;
  prior public.venue_posts;
  parent public.venue_posts;
  quoted_post public.venue_posts;
  answered_post public.venue_posts;
  p public.profiles;
  made public.venue_posts;
begin
  select * into ts from public.table_sessions s
  where s.user_id = target_user_id and s.venue_id = target_venue_id
    and s.status = 'active' and s.expires_at > now()
  for no key update;
  if ts.id is null then
    raise exception using errcode = 'P0001', message = 'no_active_table';
  end if;

  -- Sent before (its answer lost): the same post, nothing new. Read after the check-in's lock, so
  -- a send running at the same time has finished.
  if new_client_id is not null then
    select * into prior from public.venue_posts x
    where x.author_user_id = target_user_id and x.client_id = new_client_id;
    if prior.id is not null then
      if prior.session_id <> ts.id or prior.body <> new_body
        or prior.parent_id is distinct from reply_to
        or (prior.quoted is distinct from (quote_of is not null))
        or (prior.quote_id is not null and prior.quote_id <> quote_of)
        or (prior.answered is distinct from (answer_of is not null))
        or (prior.answer_id is not null and prior.answer_id <> answer_of) then
        raise exception using errcode = 'P0001', message = 'client_id_reused';
      end if;
      post_id := prior.id;
      replayed := true;
      return next;
      return;
    end if;
  end if;

  -- Everyone writes with their profile, whatever the check-in's identity.
  select * into p from public.profiles where id = target_user_id;
  if p.display_name is null then
    raise exception using errcode = 'P0001', message = 'onboarding_required';
  end if;
  if not public.has_profile_photo(target_user_id) then
    raise exception using errcode = 'P0001', message = 'photo_required';
  end if;

  -- A reply answers a post of the same feed the writer sees, never another reply.
  if reply_to is not null then
    if quote_of is not null then
      raise exception using errcode = 'P0001', message = 'bad_request';
    end if;
    parent := private.visible_venue_post(target_user_id, reply_to);
    if parent.id is null or parent.parent_id is not null
      or private.venue_chat_scope(parent.venue_id)
        is distinct from private.venue_chat_scope(target_venue_id) then
      raise exception using errcode = 'P0001', message = 'reply_unavailable';
    end if;
  end if;

  -- A reply may name another reply of the same post it answers: one the writer sees and has not
  -- muted. Only a reply does.
  if answer_of is not null then
    if reply_to is null then
      raise exception using errcode = 'P0001', message = 'bad_request';
    end if;
    answered_post := private.visible_venue_post(target_user_id, answer_of);
    if answered_post.id is null or answered_post.parent_id is distinct from reply_to
      or not private.venue_post_shown(target_user_id, answered_post) then
      raise exception using errcode = 'P0001', message = 'reply_unavailable';
    end if;
  end if;

  -- A quote is of a post (never a reply) of the same feed the writer sees and has not muted.
  if quote_of is not null then
    quoted_post := private.visible_venue_post(target_user_id, quote_of);
    if quoted_post.id is null or quoted_post.parent_id is not null
      or not private.venue_post_shown(target_user_id, quoted_post)
      or private.venue_chat_scope(quoted_post.venue_id)
        is distinct from private.venue_chat_scope(target_venue_id) then
      raise exception using errcode = 'P0001', message = 'quote_unavailable';
    end if;
  end if;

  insert into public.venue_post_rate (user_id, window_started_at, count, last_sent_at)
  values (target_user_id, '-infinity', 0, '-infinity')
  on conflict (user_id) do nothing;
  select * into rate from public.venue_post_rate r where r.user_id = target_user_id for update;
  if now() - rate.last_sent_at < make_interval(secs => min_interval_ms / 1000.0) then
    raise exception using errcode = 'P0001', message = 'too_soon';
  end if;
  if now() - rate.window_started_at >= make_interval(secs => window_seconds) then
    update public.venue_post_rate r
    set window_started_at = now(), count = 1, last_sent_at = now()
    where r.user_id = target_user_id;
  elsif rate.count >= window_max then
    raise exception using errcode = 'P0001', message = 'rate_limited';
  else
    update public.venue_post_rate r
    set count = r.count + 1, last_sent_at = now()
    where r.user_id = target_user_id;
  end if;

  insert into public.venue_posts
    (venue_id, session_id, author_user_id, parent_id, body, client_id, quote_id, quoted,
     answer_id, answered)
  values (target_venue_id, ts.id, target_user_id, reply_to, new_body, new_client_id, quote_of,
          quote_of is not null, answer_of, answer_of is not null)
  returning * into made;
  post_id := made.id;
  replayed := false;
  return next;
end;
$$;

-- 3. Read -----------------------------------------------------------------------------------------
-- The replies, each with the reply it answers as the reader may see it now (name and text), or
-- only that it is gone.
drop function public.venue_feed_replies_for(uuid, uuid, timestamptz, integer);

create function public.venue_feed_replies_for(
  target_user_id uuid,
  target_post_id uuid,
  before timestamptz default null,
  page_size integer default 30
)
returns table (
  id uuid,
  display_name text,
  photo_path text,
  body text,
  created_at timestamptz,
  from_me boolean,
  likes integer,
  liked boolean,
  my_reaction text,
  top_reactions text[],
  answer_id uuid,
  answer_display_name text,
  answer_body text,
  answer_gone boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, pr.display_name,
         case when pr.photo_hidden_at is null then pr.photo_path else null end,
         r.body, r.created_at, r.author_user_id = target_user_id,
         (select count(*)::integer from public.venue_post_likes l where l.post_id = r.id),
         mine.kind is not null,
         mine.kind,
         private.venue_post_top_reactions(r.id),
         case when a_shown then a.id end,
         case when a_shown then apr.display_name end,
         case when a_shown then a.body end,
         r.answered and not coalesce(a_shown, false)
  from public.venue_posts r
  join public.profiles pr on pr.id = r.author_user_id
  left join public.venue_post_likes mine
    on mine.post_id = r.id and mine.user_id = target_user_id
  left join public.venue_posts a on a.id = r.answer_id
  left join public.profiles apr on apr.id = a.author_user_id
  cross join lateral (
    select a.id is not null and private.venue_post_shown(target_user_id, a) as a_shown
  ) ans
  where r.parent_id = target_post_id
    and (private.visible_venue_post(target_user_id, target_post_id)).id is not null
    and not exists (
      select 1 from public.venue_posts parent
      join public.venue_chat_mutes mu
        on mu.user_id = target_user_id and mu.muted_user_id = parent.author_user_id
        and mu.profiled
      where parent.id = target_post_id
    )
    and (before is null or r.created_at < before)
    and r.deleted_at is null
    and (r.hidden_at is null or r.author_user_id = target_user_id)
    and not private.is_blocked_between(target_user_id, r.author_user_id)
    and not exists (
      select 1 from public.venue_chat_mutes mu
      where mu.user_id = target_user_id and mu.muted_user_id = r.author_user_id and mu.profiled
    )
  order by r.created_at desc
  limit least(greatest(page_size, 1), 100);
$$;

-- 4. Grants: service role only ---------------------------------------------------------------------
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.venue_feed_post_once(uuid, uuid, text, integer, integer, integer, uuid, uuid, uuid, uuid)',
    'public.venue_feed_replies_for(uuid, uuid, timestamptz, integer)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;
