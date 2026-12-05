-- Block from a venue feed post or reply and from a district chat message (C+, K-01; proje
-- sahibinin kararı, 4 Aralık; docs/decisions/engelleme.md). Like the venue chat's block: only what
-- the caller can see, never oneself; the block names the identity met there. A feed post is
-- always profiled; a district message names its own identity. Answers whether it wrote, which
-- the Edge Function never tells the caller. Lock order: pair lock → friendships (rule 10).

create function public.safety_block_venue_post(target_user_id uuid, target_post_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.venue_posts;
  shown text;
begin
  select * into p from private.visible_venue_post(target_user_id, target_post_id);
  if p.id is null or p.author_user_id = target_user_id then
    return false;
  end if;
  select display_name into shown from public.profiles where id = p.author_user_id;
  perform private.lock_pair(target_user_id, p.author_user_id);
  if private.are_friends(target_user_id, p.author_user_id) then
    perform private.remove_friend(target_user_id, p.author_user_id);
  end if;
  perform private.add_block(target_user_id, p.author_user_id, coalesce(shown, ''), true);
  return true;
end;
$$;
revoke all on function public.safety_block_venue_post(uuid, uuid) from public, anon, authenticated;

create function public.safety_block_district_chat(target_user_id uuid, target_message_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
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
  if private.are_friends(target_user_id, m.sender_user_id) then
    perform private.remove_friend(target_user_id, m.sender_user_id);
  end if;
  perform private.add_block(target_user_id, m.sender_user_id, coalesce(shown, m.sender_alias),
                            m.profiled);
  return true;
end;
$$;
revoke all on function public.safety_block_district_chat(uuid, uuid) from public, anon, authenticated;
