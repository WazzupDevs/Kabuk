-- Mekan akışı: reactions, quotes, the last reply and no more 24 hours (docs/SPEC_V4.md §4.Y; the
-- owner's calls, 30 Kasım and 1 Aralık, docs/decisions/akis-ifade-alinti.md).
--
-- - A like is one of seven reactions (like, love, haha, wow, cute, sad, angry). Still one per
--   person per post or reply; another reaction replaces the first. The page carries the count, the
--   reader's own reaction and the three most given kinds; never who (rules 4 and 5).
-- - A post may quote another visible post of the same feed (never a reply, and a reply never
--   quotes). The quote shows the quoted author's display name and photo and the text, as the feed
--   itself does to the same readers; when the reader can no longer see it (deleted, hidden, a
--   block either way, muted) the page says only that it is gone. Each post carries how many
--   visible posts quote it.
-- - The page carries a post's newest visible reply (name and text) for the row's preview.
-- - Posts no longer expire: they stay until their author deletes them (or the account goes). The
--   hourly job clears idle rate rows and removes deleted posts for good a day after their delete.
--
-- Lock order (rule 10) is unchanged: table_sessions → venue_post_rate → venue_post_like_rate →
-- venue_posts → venue_post_likes → venue_post_reports → reports. A quote takes the quoted row's
-- key share through its foreign key, as a reply does its post's.

-- 1. Columns --------------------------------------------------------------------------------------
alter table public.venue_post_likes
  add column kind text not null default 'like'
    check (kind in ('like', 'love', 'haha', 'wow', 'cute', 'sad', 'angry'));

alter table public.venue_posts
  add column quote_id uuid references public.venue_posts (id) on delete set null,
  -- Kept when the quoted row itself goes (account deletion): the quote then reads as gone.
  add column quoted boolean not null default false,
  add constraint venue_posts_quote_check check (quote_id is null or quoted),
  add constraint venue_posts_quote_post_check check (quote_id is null or parent_id is null);

create index venue_posts_quote_idx on public.venue_posts (quote_id) where quote_id is not null;

-- 2. Visible: no day limit any more ---------------------------------------------------------------
create or replace function private.visible_venue_post(target_user_id uuid, target_post_id uuid)
returns public.venue_posts
language sql
stable
security definer
set search_path = ''
as $$
  select p.* from public.venue_posts p
  left join public.venue_posts parent on parent.id = p.parent_id
  where p.id = target_post_id
    and p.deleted_at is null
    and (private.venue_chat_session(target_user_id, p.venue_id)).id is not null
    and not private.is_blocked_between(target_user_id, p.author_user_id)
    and (p.hidden_at is null or p.author_user_id = target_user_id)
    and (
      p.parent_id is null
      or (
        parent.deleted_at is null
        and not private.is_blocked_between(target_user_id, parent.author_user_id)
        and (parent.hidden_at is null or parent.author_user_id = target_user_id)
      )
    );
$$;

-- A post, reply or quoted post the reader may see in a row they already see: not deleted, not
-- hidden (unless theirs), no block either way, not a muted identity.
create function private.venue_post_shown(target_user_id uuid, p public.venue_posts)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p.id is not null
    and p.deleted_at is null
    and (p.hidden_at is null or p.author_user_id = target_user_id)
    and not private.is_blocked_between(target_user_id, p.author_user_id)
    and not exists (
      select 1 from public.venue_chat_mutes mu
      where mu.user_id = target_user_id and mu.muted_user_id = p.author_user_id and mu.profiled
    );
$$;

revoke all on function private.venue_post_shown(uuid, public.venue_posts)
  from public, anon, authenticated;

-- The three most given reactions of a post, most first (ties in the bar's order).
create function private.venue_post_top_reactions(target_post_id uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(kind order by n desc, ord), '{}')
  from (
    select l.kind, count(*) as n,
           array_position(array['like', 'love', 'haha', 'wow', 'cute', 'sad', 'angry'], l.kind)
             as ord
    from public.venue_post_likes l
    where l.post_id = target_post_id
    group by l.kind
    order by n desc, ord
    limit 3
  ) top;
$$;

revoke all on function private.venue_post_top_reactions(uuid) from public, anon, authenticated;

-- 3. Write ----------------------------------------------------------------------------------------
drop function public.venue_feed_post_once(uuid, uuid, text, integer, integer, integer, uuid, uuid);

create function public.venue_feed_post_once(
  target_user_id uuid,
  target_venue_id uuid,
  new_body text,
  min_interval_ms integer,
  window_seconds integer,
  window_max integer,
  reply_to uuid default null,
  new_client_id uuid default null,
  quote_of uuid default null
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
        or (prior.quote_id is not null and prior.quote_id <> quote_of) then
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
    (venue_id, session_id, author_user_id, parent_id, body, client_id, quote_id, quoted)
  values (target_venue_id, ts.id, target_user_id, reply_to, new_body, new_client_id, quote_of,
          quote_of is not null)
  returning * into made;
  post_id := made.id;
  replayed := false;
  return next;
end;
$$;

-- The reader's reaction on a visible post or reply: set (a new kind replaces the old) or taken
-- back. The same call again changes nothing. Returns the post's venue and whether anything changed.
drop function public.venue_feed_like(uuid, uuid, boolean, integer, integer);

create function public.venue_feed_like(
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
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  select * into ts from public.table_sessions s
  where s.id = (private.venue_chat_session(target_user_id, p.venue_id)).id
    and s.status = 'active' and s.expires_at > now()
  for no key update;
  if ts.id is null then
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

-- 4. Read -----------------------------------------------------------------------------------------
drop function public.venue_feed_page_for(uuid, uuid, timestamptz, integer);

create function public.venue_feed_page_for(
  target_user_id uuid,
  target_venue_id uuid,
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
  replies integer,
  quotes integer,
  last_reply_name text,
  last_reply_photo_path text,
  last_reply_body text,
  last_reply_created_at timestamptz,
  quote_id uuid,
  quote_display_name text,
  quote_photo_path text,
  quote_body text,
  quote_created_at timestamptz,
  quote_gone boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, pr.display_name,
         case when pr.photo_hidden_at is null then pr.photo_path else null end,
         p.body, p.created_at, p.author_user_id = target_user_id,
         (select count(*)::integer from public.venue_post_likes l where l.post_id = p.id),
         mine.kind is not null,
         mine.kind,
         private.venue_post_top_reactions(p.id),
         (select count(*)::integer from public.venue_posts r
          where r.parent_id = p.id and private.venue_post_shown(target_user_id, r)),
         (select count(*)::integer from public.venue_posts qq
          where qq.quote_id = p.id and private.venue_post_shown(target_user_id, qq)),
         lr.display_name,
         case when lr.photo_hidden_at is null then lr.photo_path end,
         lr.body,
         lr.created_at,
         case when q_shown then q.id end,
         case when q_shown then qpr.display_name end,
         case when q_shown and qpr.photo_hidden_at is null then qpr.photo_path end,
         case when q_shown then q.body end,
         case when q_shown then q.created_at end,
         p.quoted and not coalesce(q_shown, false)
  from public.venue_posts p
  join public.profiles pr on pr.id = p.author_user_id
  left join public.venue_post_likes mine
    on mine.post_id = p.id and mine.user_id = target_user_id
  left join lateral (
    select rpr.display_name, rpr.photo_path, rpr.photo_hidden_at, r.body, r.created_at
    from public.venue_posts r
    join public.profiles rpr on rpr.id = r.author_user_id
    where r.parent_id = p.id and private.venue_post_shown(target_user_id, r)
    order by r.created_at desc
    limit 1
  ) lr on true
  left join public.venue_posts q on q.id = p.quote_id
  left join public.profiles qpr on qpr.id = q.author_user_id
  cross join lateral (
    select q.id is not null and private.venue_post_shown(target_user_id, q) as q_shown
  ) qs
  where p.venue_id in (select private.venue_chat_venues(target_venue_id))
    and (private.venue_chat_session(target_user_id, target_venue_id)).id is not null
    and p.parent_id is null
    and (before is null or p.created_at < before)
    and p.deleted_at is null
    and (p.hidden_at is null or p.author_user_id = target_user_id)
    and not private.is_blocked_between(target_user_id, p.author_user_id)
    and not exists (
      select 1 from public.venue_chat_mutes mu
      where mu.user_id = target_user_id and mu.muted_user_id = p.author_user_id and mu.profiled
    )
  order by p.created_at desc
  limit least(greatest(page_size, 1), 100);
$$;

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
  top_reactions text[]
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
         private.venue_post_top_reactions(r.id)
  from public.venue_posts r
  join public.profiles pr on pr.id = r.author_user_id
  left join public.venue_post_likes mine
    on mine.post_id = r.id and mine.user_id = target_user_id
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

-- The own posts, now all of them (no day limit).
create or replace function public.venue_feed_mine_for(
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
  replies integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.venue_id, v.name, p.body, p.created_at,
         (select count(*)::integer from public.venue_post_likes l where l.post_id = p.id),
         (select count(*)::integer from public.venue_posts r
          where r.parent_id = p.id and private.venue_post_shown(target_user_id, r))
  from public.venue_posts p
  join public.venues v on v.id = p.venue_id
  where p.author_user_id = target_user_id
    and p.parent_id is null
    and (before is null or p.created_at < before)
    and p.deleted_at is null
  order by p.created_at desc
  limit least(greatest(page_size, 1), 100);
$$;

-- 5. The hourly job: idle rate rows, and deleted posts gone for good --------------------------------
-- A post its author deleted (deleted_at) is gone for every reader at once; the job then removes the
-- row itself after keep_hours, with its replies and reactions (cascade), so its words, author and
-- venue are not kept (docs/legal/hesap-silme.md). The report copies keep their own (30 days). A
-- quote of it reads as gone (quote_id set null, quoted kept). Live posts are never deleted.
select cron.unschedule('delete-old-venue-posts');
drop function private.delete_old_venue_posts(integer);

create function private.delete_old_venue_feed(keep_hours integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted integer;
begin
  -- The rate rows first (rule 10: they come before the posts), and only the ones nobody holds.
  delete from public.venue_post_rate
  where user_id in (
    select r.user_id from public.venue_post_rate r
    where r.last_sent_at < now() - make_interval(hours => keep_hours)
    for update skip locked
  );
  delete from public.venue_post_like_rate
  where user_id in (
    select r.user_id from public.venue_post_like_rate r
    where r.window_started_at < now() - make_interval(hours => keep_hours)
    for update skip locked
  );
  -- No reader's call reaches a deleted post (visible_venue_post), so nothing waits on these rows.
  delete from public.venue_posts
  where id in (
    select x.id from public.venue_posts x
    where x.deleted_at < now() - make_interval(hours => keep_hours)
    for update skip locked
  );
  get diagnostics deleted = row_count;
  return deleted;
end;
$$;

revoke all on function private.delete_old_venue_feed(integer) from public, anon, authenticated;

select cron.schedule(
  'delete-old-venue-feed', '19 * * * *', 'select private.delete_old_venue_feed(24)'
);

-- 6. Grants: service role only ---------------------------------------------------------------------
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.venue_feed_post_once(uuid, uuid, text, integer, integer, integer, uuid, uuid, uuid)',
    'public.venue_feed_like(uuid, uuid, boolean, integer, integer, text)',
    'public.venue_feed_page_for(uuid, uuid, timestamptz, integer)',
    'public.venue_feed_replies_for(uuid, uuid, timestamptz, integer)',
    'public.venue_feed_mine_for(uuid, timestamptz, integer)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;
