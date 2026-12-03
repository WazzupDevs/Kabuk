-- Phone notifications of the venue feed (docs/SPEC_V4.md §4.Y, §4.AB; docs/decisions/bildirimler.md,
-- the owner's decision of 3 December). A reply, a reply to a reply, a quote and a reaction go to the
-- owner of the post or reply they are on, only while the owner is checked in at that venue (at any
-- campus of a university): the writer's name and photo still reach only the people at the venue
-- (rule 4). Not from a muted identity, not across a block either way, never one's own. A reaction's
-- notification is updated at most once in 15 minutes (push_marks). Who left which reaction on a post
-- or reply goes to its owner only, in that notification and in the post's reaction list (rule 4
-- changes: nobody else ever sees it). Lock order (rule 10): push_marks is written alone, no other
-- lock held.

-- 1. "Akış" in the app's notification settings ------------------------------------------------------
alter table public.profiles add column notify_feed boolean not null default true;
grant select (notify_feed) on public.profiles to authenticated;

-- 2. When a notification of a group last went to an account (a reaction's, every 15 minutes) -------
create table public.push_marks (
  user_id uuid not null references auth.users (id) on delete cascade,
  group_key text not null check (char_length(group_key) between 1 and 200),
  sent_at timestamptz not null default now(),
  primary key (user_id, group_key)
);
alter table public.push_marks enable row level security;
revoke all on table public.push_marks from anon, authenticated;

-- True, and marked, when the group's last notification went at least `min_seconds` ago (or never).
create function public.push_mark_due(target_user_id uuid, target_group text, min_seconds integer)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with marked as (
    insert into public.push_marks (user_id, group_key, sent_at)
    values (target_user_id, target_group, now())
    on conflict (user_id, group_key) do update set sent_at = now()
      where public.push_marks.sent_at <= now() - make_interval(secs => min_seconds)
    returning 1
  )
  select exists (select 1 from marked);
$$;
revoke all on function public.push_mark_due(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.push_mark_due(uuid, text, integer) to service_role;

-- The outbox's job also takes away marks older than a day (skip locked, rule 10).
create or replace function private.delete_old_push_outbox()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_outbox
  where id in (
    select id from public.push_outbox
    where expires_at <= now()
    for update skip locked
  );
  delete from public.push_marks
  where (user_id, group_key) in (
    select user_id, group_key from public.push_marks
    where sent_at <= now() - interval '1 day'
    for update skip locked
  );
$$;

-- 3. Who a new post or reply notifies ---------------------------------------------------------------
-- The owner of the reply it answers (`answer`), of the post it replies to (`reply`) and of the post it
-- quotes (`quote`); one row per owner, the first of these. Only an owner checked in at the feed who
-- sees both the own post and the new one (no block either way, the writer's identity not muted), and
-- never the writer.
create function public.push_feed_targets(target_post_id uuid)
returns table (recipient_id uuid, role text, owner_post_id uuid, owner_body text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (t.uid) t.uid, t.role, t.post_id, t.body
  from public.venue_posts np
  cross join lateral (
    select a.author_user_id as uid, 'answer'::text as role, a.id as post_id, a.body, 1 as ord
    from public.venue_posts a where a.id = np.answer_id
    union all
    select r.author_user_id, 'reply', r.id, r.body, 2
    from public.venue_posts r where r.id = np.parent_id
    union all
    select q.author_user_id, 'quote', q.id, q.body, 3
    from public.venue_posts q where q.id = np.quote_id
  ) t
  where np.id = target_post_id
    and np.deleted_at is null
    and np.hidden_at is null
    and t.uid <> np.author_user_id
    and (private.visible_venue_post(t.uid, t.post_id)).id is not null
    and (private.visible_venue_post(t.uid, np.id)).id is not null
    and private.venue_post_shown(t.uid, np)
  order by t.uid, t.ord;
$$;
revoke all on function public.push_feed_targets(uuid) from public, anon, authenticated;
grant execute on function public.push_feed_targets(uuid) to service_role;

-- 4. Who left which reaction, to the owner only ------------------------------------------------------
-- The reactions on the reader's own post or reply, newest first, each with the reactor's profile as
-- the feed shows it (rule 4: only while the reader is checked in at the feed). Not the reader's own,
-- not across a block, not a muted identity. `total`: all of them, for "ve 3 kişi". Empty for anyone
-- but the author. `reactor_id` stays on the server (the Edge Function never returns it).
create function public.venue_feed_reactions_for(
  target_user_id uuid,
  target_post_id uuid,
  page_size integer
)
returns table (
  reactor_id uuid,
  display_name text,
  photo_path text,
  kind text,
  created_at timestamptz,
  total bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.user_id, pr.display_name,
         case when pr.photo_hidden_at is null then pr.photo_path end,
         l.kind, l.created_at, count(*) over ()
  from public.venue_posts p
  join public.venue_post_likes l on l.post_id = p.id
  join public.profiles pr on pr.id = l.user_id
  where p.id = target_post_id
    and p.author_user_id = target_user_id
    and (private.visible_venue_post(target_user_id, p.id)).id is not null
    and l.user_id <> target_user_id
    and pr.display_name is not null
    and not private.is_blocked_between(target_user_id, l.user_id)
    and not exists (
      select 1 from public.venue_chat_mutes mu
      where mu.user_id = target_user_id and mu.muted_user_id = l.user_id and mu.profiled
    )
  order by l.created_at desc, l.user_id
  limit greatest(page_size, 0);
$$;
revoke all on function public.venue_feed_reactions_for(uuid, uuid, integer)
  from public, anon, authenticated;
grant execute on function public.venue_feed_reactions_for(uuid, uuid, integer) to service_role;

-- The owner a reaction notifies: the author of the post or reply, checked in at the feed, not the
-- reactor, whose reaction is still there and shown to the owner. With the post the tap opens (the
-- post itself, or the post a reply is under) and the owner's text.
create function public.push_feed_reaction_target(target_post_id uuid, actor_id uuid)
returns table (recipient_id uuid, open_post_id uuid, owner_body text, is_reply boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.author_user_id, coalesce(p.parent_id, p.id), p.body, p.parent_id is not null
  from public.venue_posts p
  where p.id = target_post_id
    and p.author_user_id <> actor_id
    and exists (
      select 1 from public.venue_feed_reactions_for(p.author_user_id, p.id, 1000) r
      where r.reactor_id = actor_id
    );
$$;
revoke all on function public.push_feed_reaction_target(uuid, uuid) from public, anon, authenticated;
grant execute on function public.push_feed_reaction_target(uuid, uuid) to service_role;

-- 5. Checked again at push/fetch ---------------------------------------------------------------------
-- The posts the reader still sees (checked in at the feed, not deleted, no block, not muted).
create function public.push_feed_posts_shown(target_user_id uuid, target_post_ids uuid[])
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.venue_posts p
  where p.id = any (target_post_ids)
    and (private.visible_venue_post(target_user_id, p.id)).id is not null
    and private.venue_post_shown(target_user_id, p);
$$;
revoke all on function public.push_feed_posts_shown(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.push_feed_posts_shown(uuid, uuid[]) to service_role;

-- The people a notification names whom the reader no longer sees: a block either way, a muted
-- profiled identity.
create function public.push_feed_people_hidden(target_user_id uuid, people uuid[])
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id from unnest(people) as u (id)
  where private.is_blocked_between(target_user_id, u.id)
    or exists (
      select 1 from public.venue_chat_mutes mu
      where mu.user_id = target_user_id and mu.muted_user_id = u.id and mu.profiled
    );
$$;
revoke all on function public.push_feed_people_hidden(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.push_feed_people_hidden(uuid, uuid[]) to service_role;

-- 6. A block takes away the reactions between the two -----------------------------------------------
-- The owner now reads who reacted; a reaction left before a block would otherwise count on the page
-- and be missing from the owner's list, telling the owner of the block (rule 5). Deferred to the end
-- of the blocking transaction, after every lock its path took (rule 10: venue_post_likes comes late).
create function private.drop_reactions_on_block()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.venue_post_likes l
  using public.venue_posts p
  where p.id = l.post_id
    and (
      (l.user_id = new.blocker_id and p.author_user_id = new.blocked_id)
      or (l.user_id = new.blocked_id and p.author_user_id = new.blocker_id)
    );
  return null;
end;
$$;
revoke all on function private.drop_reactions_on_block() from public, anon, authenticated;

create constraint trigger blocks_drop_reactions
after insert on public.blocks
deferrable initially deferred
for each row execute function private.drop_reactions_on_block();

-- The blocks already there.
delete from public.venue_post_likes l
using public.venue_posts p, public.blocks b
where p.id = l.post_id
  and (
    (l.user_id = b.blocker_id and p.author_user_id = b.blocked_id)
    or (l.user_id = b.blocked_id and p.author_user_id = b.blocker_id)
  );
