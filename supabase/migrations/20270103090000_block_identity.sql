-- C+ block model (docs/decisions/engelleme.md; analysis docs/decisions/engelleme-analizi.md, the owner's
-- decision, 4 Aralık). A block names one identity of the other account: the anonymous one or the
-- profiled one. Two kinds of check read it:
--   contact (private.is_blocked_between, unchanged): two-way and on the account, whichever identity
--   the row names. No table, join, invite, friend request, DM or push between the two accounts.
--   visibility (private.block_hides, new): one way and on the identity. Only the blocker stops seeing
--   what the blocked identity writes; the other identity stays visible to them (seeing it vanish
--   would tie the two identities together), and nothing disappears on the blocked side (seeing it
--   vanish would tell them they are blocked; rule 5).
-- A block from before this migration names the whole account (scope 'account': both identities
-- hidden, as they were): which identity it meant is not known, and guessing could open a block.
-- 'account' stays the default, the safe side; the block paths below always name the identity.
-- Moderation (reports, bans) stays on the account.

alter table public.blocks
  add column scope text not null default 'account'
  check (scope in ('account', 'anonymous', 'profiled'));
alter table public.blocks drop constraint blocks_pkey;
alter table public.blocks add primary key (blocker_id, blocked_id, scope);

-- Whether the viewer has blocked the identity that wrote something (profiled or anonymous).
create function private.block_hides(viewer uuid, author uuid, author_profiled boolean)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks b
    where b.blocker_id = viewer and b.blocked_id = author
      and b.scope in ('account', case when author_profiled then 'profiled' else 'anonymous' end)
  );
$$;

revoke all on function private.block_hides(uuid, uuid, boolean) from public, anon, authenticated;

-- One block row for the identity met; nothing when the account is already blocked whole (an old
-- row), or this identity is already blocked. Locks nothing new: the row's insert only.
create function private.add_block(
  blocker uuid,
  blocked uuid,
  alias text,
  profiled boolean
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.blocks (blocker_id, blocked_id, blocked_alias, scope)
  select blocker, blocked, alias, case when profiled then 'profiled' else 'anonymous' end
  where not exists (
    select 1 from public.blocks
    where blocker_id = blocker and blocked_id = blocked and scope = 'account'
  )
  on conflict (blocker_id, blocked_id, scope) do nothing;
$$;

revoke all on function private.add_block(uuid, uuid, text, boolean) from public, anon, authenticated;

-- Nothing is taken from the blocked side any more: a block no longer drops the two people's
-- reactions on each other's posts (the blocker's own lists leave out the blocked identity's).
drop trigger blocks_drop_reactions on public.blocks;
drop function private.drop_reactions_on_block();

-- Writers: the blocked identity of each path.

CREATE OR REPLACE FUNCTION public.safety_block(target_user_id uuid, target_room_id uuid, target_session_id uuid DEFAULT NULL::uuid)
 RETURNS rooms
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  caller public.table_sessions;
  r public.rooms;
  target_seat public.room_members;
  blocked uuid;
begin
  select * into caller from public.table_sessions
  where user_id = target_user_id and status = 'active' and expires_at > now();
  if target_session_id is not null and caller.id is not null
    and caller.id = (select owner_session_id from public.rooms where id = target_room_id)
  then
    perform 1 from public.table_sessions
    where id in (caller.id, target_session_id)
    order by id
    for no key update;
  end if;

  caller := private.active_session_for_update(target_user_id);
  select * into r from public.rooms where id = target_room_id for update;
  if r.id is null or r.status = 'closed' or not exists (
    select 1 from public.room_members
    where room_id = r.id and session_id = caller.id and left_at is null
  ) then
    raise exception using errcode = 'P0001', message = 'not_in_room';
  end if;
  if target_session_id is null or target_session_id = caller.id then
    raise exception using errcode = 'P0001', message = 'nothing_to_block';
  end if;
  select * into target_seat from public.room_members
  where room_id = r.id and session_id = target_session_id and left_at is null;
  select user_id into blocked from public.table_sessions where id = target_session_id;
  if target_seat.id is null or blocked is null or blocked = target_user_id then
    raise exception using errcode = 'P0001', message = 'nothing_to_block';
  end if;

  perform private.add_block(target_user_id, blocked, target_seat.alias, target_seat.profiled);

  if caller.id = r.owner_session_id then
    return private.leave_room(r.id, target_session_id, 'removed');
  end if;
  return private.leave_room(r.id, caller.id, 'block');
end;
$function$;

CREATE OR REPLACE FUNCTION public.safety_block_history(target_user_id uuid, target_history_id uuid, report_reason text DEFAULT NULL::text, reported_photo_path text DEFAULT NULL::text, photo bytea DEFAULT NULL::bytea)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  h public.play_history;
begin
  select * into h from private.own_history(target_user_id, target_history_id);
  if h.id is null or h.other_user_id is null then
    return false;
  end if;
  if report_reason is not null then
    perform private.history_report(target_user_id, h, report_reason, reported_photo_path, photo);
  end if;
  perform private.lock_pair(target_user_id, h.other_user_id);
  if private.are_friends(target_user_id, h.other_user_id) then
    perform private.remove_friend(target_user_id, h.other_user_id);
  end if;
  perform private.add_block(target_user_id, h.other_user_id, h.other_alias, h.other_profiled);
  return true;
end;
$function$;

CREATE OR REPLACE FUNCTION public.safety_block_venue_chat(target_user_id uuid, target_message_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  m public.venue_chat_messages;
  shown text;
begin
  select * into m from private.visible_venue_chat_message(target_user_id, target_message_id);
  if m.id is null or m.sender_user_id = target_user_id then
    return false;
  end if;
  if m.profiled then
    select display_name into shown from public.profiles where id = m.sender_user_id;
  end if;
  perform private.lock_pair(target_user_id, m.sender_user_id);
  if private.are_friends(target_user_id, m.sender_user_id) then
    perform private.remove_friend(target_user_id, m.sender_user_id);
  end if;
  perform private.add_block(target_user_id, m.sender_user_id, coalesce(shown, m.sender_alias), m.profiled);
  return true;
end;
$function$;

CREATE OR REPLACE FUNCTION public.safety_block_friend(target_user_id uuid, target_public_id uuid, report_reason text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  p public.profiles;
begin
  p := private.friend_by_public_id(target_user_id, target_public_id);
  perform public.friends_remove(target_user_id, target_public_id, report_reason);
  perform private.add_block(target_user_id, p.id, coalesce(p.display_name, ''), true);
end;
$function$;

CREATE OR REPLACE FUNCTION public.safety_block_friend_request(target_user_id uuid, target_request_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  fr public.friend_requests;
  shown text;
begin
  select * into fr from public.friend_requests
  where id = target_request_id and to_user_id = target_user_id and source = 'venue_chat';
  if fr.id is null then
    return false;
  end if;
  select display_name into shown from public.profiles where id = fr.from_user_id;
  perform private.lock_pair(target_user_id, fr.from_user_id);
  if private.are_friends(target_user_id, fr.from_user_id) then
    perform private.remove_friend(target_user_id, fr.from_user_id);
  end if;
  perform private.add_block(target_user_id, fr.from_user_id, coalesce(shown, fr.venue_chat_context ->> 'fromName', ''), true);
  return true;
end;
$function$;

-- Visibility: one way, the blocked identity only.

CREATE OR REPLACE FUNCTION private.visible_venue_chat_message(target_user_id uuid, target_message_id uuid)
 RETURNS venue_chat_messages
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select m.* from public.venue_chat_messages m
  where m.id = target_message_id
    and m.deleted_at is null
    and (private.venue_chat_session(target_user_id, m.venue_id)).id is not null
    and not private.block_hides(target_user_id, m.sender_user_id, m.profiled)
    and (m.hidden_at is null or m.sender_user_id = target_user_id);
$function$;

CREATE OR REPLACE FUNCTION private.visible_district_chat_message(target_user_id uuid, target_message_id uuid)
 RETURNS district_chat_messages
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select m.* from public.district_chat_messages m
  join public.district_sessions s
    on s.id = (private.district_open_session(target_user_id)).id
  where m.id = target_message_id
    and m.room_id = s.room_id
    and m.created_at >= s.joined_at
    and m.deleted_at is null
    and not private.block_hides(target_user_id, m.sender_user_id, m.profiled)
    and (m.hidden_at is null or m.sender_user_id = target_user_id);
$function$;

CREATE OR REPLACE FUNCTION private.visible_venue_post(target_user_id uuid, target_post_id uuid)
 RETURNS venue_posts
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.* from public.venue_posts p
  left join public.venue_posts parent on parent.id = p.parent_id
  where p.id = target_post_id
    and p.deleted_at is null
    and (private.venue_chat_session(target_user_id, p.venue_id)).id is not null
    and not private.block_hides(target_user_id, p.author_user_id, true)
    and (p.hidden_at is null or p.author_user_id = target_user_id)
    and (
      p.parent_id is null
      or (
        parent.deleted_at is null
        and not private.block_hides(target_user_id, parent.author_user_id, true)
        and (parent.hidden_at is null or parent.author_user_id = target_user_id)
      )
    );
$function$;

CREATE OR REPLACE FUNCTION private.venue_post_shown(target_user_id uuid, p venue_posts)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.id is not null
    and p.deleted_at is null
    and (p.hidden_at is null or p.author_user_id = target_user_id)
    and not private.block_hides(target_user_id, p.author_user_id, true)
    and not exists (
      select 1 from public.venue_chat_mutes mu
      where mu.user_id = target_user_id and mu.muted_user_id = p.author_user_id and mu.profiled
    );
$function$;

CREATE OR REPLACE FUNCTION public.venue_chat_page(target_venue_id uuid, before timestamp with time zone DEFAULT NULL::timestamp with time zone, page_size integer DEFAULT 50)
 RETURNS TABLE(id uuid, profiled boolean, sender_alias text, display_name text, body text, created_at timestamp with time zone, from_me boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select m.id, m.profiled,
         case when m.profiled then null else m.sender_alias end,
         case when m.profiled then p.display_name else null end,
         m.body, m.created_at, m.sender_user_id = (select auth.uid())
  from public.venue_chat_messages m
  left join public.profiles p on p.id = m.sender_user_id
  where m.venue_id in (select private.venue_chat_venues(target_venue_id))
    and (private.venue_chat_session((select auth.uid()), target_venue_id)).id is not null
    and (before is null or m.created_at < before)
    and m.deleted_at is null
    and (m.hidden_at is null or m.sender_user_id = (select auth.uid()))
    and not private.block_hides((select auth.uid()), m.sender_user_id, m.profiled)
    and not exists (
      select 1 from public.venue_chat_mutes mu
      where mu.user_id = (select auth.uid())
        and mu.muted_user_id = m.sender_user_id
        and mu.profiled = m.profiled
    )
  order by m.created_at desc
  limit least(greatest(page_size, 1), 100);
$function$;

CREATE OR REPLACE FUNCTION public.venue_chat_page_for(target_user_id uuid, target_venue_id uuid, before timestamp with time zone DEFAULT NULL::timestamp with time zone, page_size integer DEFAULT 50, after timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS TABLE(id uuid, profiled boolean, sender_alias text, display_name text, photo_path text, body text, created_at timestamp with time zone, from_me boolean, reply_to jsonb, reactions jsonb, sender_key text, sender_look text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with k as materialized (
    select private.venue_chat_sender_secret() as secret,
           (private.venue_chat_session(target_user_id, target_venue_id)).id as session_id
  )
  select m.id, m.profiled,
         case when m.profiled then null else m.sender_alias end,
         case when m.profiled then p.display_name else null end,
         case when m.profiled and p.photo_hidden_at is null then p.photo_path else null end,
         m.body, m.created_at, m.sender_user_id = target_user_id,
         private.venue_quote(target_user_id, m),
         private.venue_reaction_list(target_user_id, m.id),
         left(encode(extensions.hmac(
           'venue_chat_sender:' || m.sender_user_id::text || ':' || m.profiled::text || ':'
             || m.sender_alias || ':' || private.venue_chat_scope(m.venue_id)::text || ':'
             || ((m.created_at at time zone 'Europe/Istanbul')::date)::text,
           k.secret, 'sha256'), 'hex'), 24),
         case when m.profiled then null else m.sender_look end
  from public.venue_chat_messages m
  cross join k
  left join public.profiles p on p.id = m.sender_user_id
  where m.venue_id in (select private.venue_chat_venues(target_venue_id))
    and k.session_id is not null
    and (before is null or m.created_at < before)
    and (after is null or m.created_at >= after)
    and m.deleted_at is null
    and (m.hidden_at is null or m.sender_user_id = target_user_id)
    and not private.block_hides(target_user_id, m.sender_user_id, m.profiled)
    and not exists (
      select 1 from public.venue_chat_mutes mu
      where mu.user_id = target_user_id
        and mu.muted_user_id = m.sender_user_id
        and mu.profiled = m.profiled
    )
  order by m.created_at desc
  limit least(greatest(page_size, 1), 100);
$function$;

CREATE OR REPLACE FUNCTION public.district_chat_page_for(target_user_id uuid, before timestamp with time zone DEFAULT NULL::timestamp with time zone, page_size integer DEFAULT 50)
 RETURNS TABLE(id uuid, profiled boolean, sender_alias text, display_name text, photo_path text, body text, created_at timestamp with time zone, from_me boolean, reply_to jsonb, reactions jsonb, sender_key text, sender_look text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with k as materialized (select private.venue_chat_sender_secret() as secret),
  s as materialized (select * from private.district_open_session(target_user_id) where id is not null)
  select m.id, m.profiled,
         case when m.profiled then null else m.sender_alias end,
         case when m.profiled then p.display_name else null end,
         case when m.profiled and p.photo_hidden_at is null then p.photo_path else null end,
         m.body, m.created_at, m.sender_user_id = target_user_id,
         private.district_quote(target_user_id, m),
         private.district_reaction_list(target_user_id, m.id),
         left(encode(extensions.hmac(
           'district_chat_sender:' || m.sender_user_id::text || ':' || m.profiled::text || ':'
             || m.sender_alias || ':' || m.room_id::text,
           k.secret, 'sha256'), 'hex'), 24),
         case when m.profiled then null else m.sender_look end
  from public.district_chat_messages m
  cross join k
  join s on s.room_id = m.room_id
  left join public.profiles p on p.id = m.sender_user_id
  where m.created_at >= s.joined_at
    and (before is null or m.created_at < before)
    and m.deleted_at is null
    and (m.hidden_at is null or m.sender_user_id = target_user_id)
    and not private.block_hides(target_user_id, m.sender_user_id, m.profiled)
    and not exists (
      select 1 from public.venue_chat_mutes mu
      where mu.user_id = target_user_id
        and mu.muted_user_id = m.sender_user_id
        and mu.profiled = m.profiled
    )
  order by m.created_at desc
  limit least(greatest(page_size, 1), 100);
$function$;

CREATE OR REPLACE FUNCTION public.venue_feed_page_for(target_user_id uuid, target_venue_id uuid, before timestamp with time zone DEFAULT NULL::timestamp with time zone, page_size integer DEFAULT 30)
 RETURNS TABLE(id uuid, display_name text, photo_path text, body text, created_at timestamp with time zone, from_me boolean, likes integer, liked boolean, my_reaction text, top_reactions text[], replies integer, quotes integer, last_reply_name text, last_reply_photo_path text, last_reply_body text, last_reply_created_at timestamp with time zone, quote_id uuid, quote_display_name text, quote_photo_path text, quote_body text, quote_created_at timestamp with time zone, quote_gone boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    and not private.block_hides(target_user_id, p.author_user_id, true)
    and not exists (
      select 1 from public.venue_chat_mutes mu
      where mu.user_id = target_user_id and mu.muted_user_id = p.author_user_id and mu.profiled
    )
  order by p.created_at desc
  limit least(greatest(page_size, 1), 100);
$function$;

CREATE OR REPLACE FUNCTION public.venue_feed_replies_for(target_user_id uuid, target_post_id uuid, before timestamp with time zone DEFAULT NULL::timestamp with time zone, page_size integer DEFAULT 30)
 RETURNS TABLE(id uuid, display_name text, photo_path text, body text, created_at timestamp with time zone, from_me boolean, likes integer, liked boolean, my_reaction text, top_reactions text[], answer_id uuid, answer_display_name text, answer_body text, answer_gone boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    and not private.block_hides(target_user_id, r.author_user_id, true)
    and not exists (
      select 1 from public.venue_chat_mutes mu
      where mu.user_id = target_user_id and mu.muted_user_id = r.author_user_id and mu.profiled
    )
  order by r.created_at desc
  limit least(greatest(page_size, 1), 100);
$function$;

CREATE OR REPLACE FUNCTION public.venue_feed_reactions_for(target_user_id uuid, target_post_id uuid, page_size integer)
 RETURNS TABLE(reactor_id uuid, display_name text, photo_path text, kind text, created_at timestamp with time zone, total bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    and not private.block_hides(target_user_id, l.user_id, true)
    and not exists (
      select 1 from public.venue_chat_mutes mu
      where mu.user_id = target_user_id and mu.muted_user_id = l.user_id and mu.profiled
    )
  order by l.created_at desc, l.user_id
  limit greatest(page_size, 0);
$function$;

CREATE OR REPLACE FUNCTION public.district_person_profile_owner(target_user_id uuid, target_ref uuid)
 RETURNS TABLE(owner_id uuid, limited boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with mine as materialized (
    select * from private.district_open_session(target_user_id) where id is not null
  )
  select s.user_id, private.block_hides(target_user_id, s.user_id, true)
  from public.district_sessions s
  join mine on mine.room_id = s.room_id
  where s.people_ref = target_ref
    and s.status = 'open' and s.grace_ends_at > now() and s.day = mine.day
    and s.identity_mode = 'profiled';
$function$;

-- Feed pushes: contact stays two-way and on the account (visibility above no longer carries it).

CREATE OR REPLACE FUNCTION public.push_feed_targets(target_post_id uuid)
 RETURNS TABLE(recipient_id uuid, role text, owner_post_id uuid, owner_body text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    and not private.is_blocked_between(t.uid, np.author_user_id)
  order by t.uid, t.ord;
$function$;

CREATE OR REPLACE FUNCTION public.push_feed_reaction_target(target_post_id uuid, actor_id uuid)
 RETURNS TABLE(recipient_id uuid, open_post_id uuid, owner_body text, is_reply boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.author_user_id, coalesce(p.parent_id, p.id), p.body, p.parent_id is not null
  from public.venue_posts p
  where p.id = target_post_id
    and p.author_user_id <> actor_id
    and not private.is_blocked_between(p.author_user_id, actor_id)
    and exists (
      select 1 from public.venue_feed_reactions_for(p.author_user_id, p.id, 1000) r
      where r.reactor_id = actor_id
    );
$function$;

-- At a table (C+): a block placed away from the table (venue chat, history,
-- request) leaves both seated. The blocker no longer sees the profile of the
-- identity they blocked; the blocked person sees everything as before, and
-- the blocker still sees the other identity (rule 5).
create or replace function public.room_member_profiles(target_room_id uuid)
returns table (session_id uuid, public_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (rm.session_id) rm.session_id, p.public_id
  from public.rooms r
  join public.table_sessions me
    on me.user_id = (select auth.uid()) and me.status = 'active'
  join public.room_members rm on rm.room_id = r.id
  join public.table_sessions other on other.id = rm.session_id
  join public.profiles p on p.id = other.user_id
  where r.id = target_room_id
    and exists (
      select 1 from public.room_members mine
      where mine.room_id = r.id and mine.session_id = me.id and mine.left_at is null
    )
    and rm.profiled
    and other.user_id <> me.user_id
    and r.status in ('waiting', 'active')
    and rm.left_at is null
    and not private.block_hides(me.user_id, other.user_id, true)
  order by rm.session_id;
$$;

create or replace function private.can_view_profile(viewer uuid, target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select viewer = target
    or (not private.is_blocked_between(viewer, target) and private.are_friends(viewer, target))
    or (
      private.shares_room_with_profile(viewer, target)
      and not private.block_hides(viewer, target, true)
    );
$$;
