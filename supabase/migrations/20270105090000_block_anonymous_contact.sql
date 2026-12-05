-- C+ revised (proje sahibinin kararı, 5 Aralık; docs/decisions/engelleme.md). A block on an
-- anonymous identity leaves an existing friendship and its DM alone: closing them would show the
-- blocker whose nick it was. New contact stays closed account-wide, silently. A block on a
-- profiled identity or on the account ends the friendship as before.
-- Lists that only show (the lobby, mutual friends, notifications of content one can see) are
-- filtered by visibility alone: a row going missing there would name the nick too.

-- Contact: any row between the two, except a row on an anonymous identity while they are friends.
create or replace function private.is_blocked_between(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks
    where ((blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
      and (scope <> 'anonymous' or not private.are_friends(a, b))
  );
$$;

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
  if m.profiled and private.are_friends(target_user_id, m.sender_user_id) then
    perform private.remove_friend(target_user_id, m.sender_user_id);
  end if;
  perform private.add_block(target_user_id, m.sender_user_id, coalesce(shown, m.sender_alias), m.profiled);
  return true;
end;
$function$;

CREATE OR REPLACE FUNCTION public.safety_block_district_chat(target_user_id uuid, target_message_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  m public.district_chat_messages;
  shown text;
begin
  select * into m from private.visible_district_chat_message(target_user_id, target_message_id);
  if m.id is null or m.sender_user_id = target_user_id then
    return false;
  end if;
  if m.profiled then
    select display_name into shown from public.profiles where id = m.sender_user_id;
  end if;
  perform private.lock_pair(target_user_id, m.sender_user_id);
  if m.profiled and private.are_friends(target_user_id, m.sender_user_id) then
    perform private.remove_friend(target_user_id, m.sender_user_id);
  end if;
  perform private.add_block(target_user_id, m.sender_user_id, coalesce(shown, m.sender_alias),
                            m.profiled);
  return true;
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
  if h.other_profiled and private.are_friends(target_user_id, h.other_user_id) then
    perform private.remove_friend(target_user_id, h.other_user_id);
  end if;
  perform private.add_block(target_user_id, h.other_user_id, h.other_alias, h.other_profiled);
  return true;
end;
$function$;

-- The lobby (rule 4): a request to join still answers `unavailable` across a block.
CREATE OR REPLACE FUNCTION public.venue_tables(target_venue_id uuid)
 RETURNS TABLE(room_id uuid, name text, icon text, phones smallint, open boolean, intent text, game_tag text, spot_id uuid, spot_name text, waiting_since timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with me as (
    select ts.id as session_id, ts.user_id
    from public.table_sessions ts
    where ts.user_id = (select auth.uid())
      and ts.venue_id = target_venue_id
      and ts.status = 'active'
      and ts.expires_at > now()
  )
  select r.id, r.name, r.icon, r.phones, r.visibility = 'open',
         case when r.visibility = 'open' then r.intent end,
         case when r.visibility = 'open' then r.game_tag end,
         r.spot_id, sp.name,
         r.waiting_since
  from public.rooms r
  join public.table_sessions owner on owner.id = r.owner_session_id
  left join public.venue_spots sp on sp.id = r.spot_id
  cross join me
  where r.venue_id = target_venue_id
    and r.status <> 'closed'
    and owner.status = 'active'
    and owner.expires_at > now()
    and not exists (
      select 1 from public.room_members rm
      where rm.room_id = r.id and rm.session_id = me.session_id and rm.left_at is null
    )
    and not exists (
      select 1 from public.room_members rm
      join public.table_sessions ts on ts.id = rm.session_id
      where rm.room_id = r.id and rm.removed_at is not null and ts.user_id = me.user_id
    )
    and not (r.visibility = 'open' and exists (
      select 1 from public.join_requests jr
      where jr.room_id = r.id
        and jr.requester_session_id = me.session_id
        and not jr.as_member
        and jr.status <> 'accepted'
        and jr.expires_at <= now()
    ))
  order by r.visibility = 'open' desc, r.waiting_since, r.id;
$function$;

-- Notifications of content the recipient sees: visibility alone (block_hides, inside).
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
    and exists (
      select 1 from public.venue_feed_reactions_for(p.author_user_id, p.id, 1000) r
      where r.reactor_id = actor_id
    );
$function$;

CREATE OR REPLACE FUNCTION public.push_feed_people_hidden(target_user_id uuid, people uuid[])
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select u.id from unnest(people) as u (id)
  where private.block_hides(target_user_id, u.id, true)
    or exists (
      select 1 from public.venue_chat_mutes mu
      where mu.user_id = target_user_id and mu.muted_user_id = u.id and mu.profiled
    );
$function$;
