-- The kanki's 3D pieces (docs/SPEC_V4.md §4.AP; the owner's call, 30 Aralık): tokens of the capsule
-- look ("k:<id>", kankiPieces.ts), so they go only where the anonymous identity's look goes, and
-- never with the profile (rule 4). The function writes them into the look; here a piece that is a
-- pack accessory must be owned, or already on. Locks as before: only profiles (rule 10).

-- A look at its longest: the 2D code with the pack accessories (200) and seven pieces.
alter table public.profiles
  drop constraint profiles_capsule_look_check,
  add constraint profiles_capsule_look_check check (char_length(capsule_look) between 1 and 400);
alter table public.venue_chat_mutes
  drop constraint venue_chat_mutes_look_check,
  add constraint venue_chat_mutes_look_check check (char_length(look) between 1 and 400);
alter table public.district_chat_messages
  drop constraint district_chat_messages_sender_look_check,
  add constraint district_chat_messages_sender_look_check
    check (char_length(sender_look) between 1 and 400);

create function private.look_pieces(look text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(m[1]), '{}')
  from regexp_matches(coalesce(look, ''), '(?:^|\s)k:(\S+)', 'g') m;
$$;
revoke all on function private.look_pieces(text) from public, anon, authenticated;

create or replace function public.profile_save_look(
  target_user_id uuid,
  new_look text,
  read_look text,
  target_accessory_ids text[]
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  look text;
  wanted text[] := coalesce(target_accessory_ids, '{}');
begin
  if exists (
    select 1 from unnest(wanted) w(id)
    where not exists (
      select 1 from public.user_accessories u
      where u.user_id = target_user_id and u.accessory_id = w.id
    )
  ) then
    raise exception 'not_owned';
  end if;
  -- A piece outside the packs is everyone's.
  if exists (
    select 1 from unnest(private.look_pieces(new_look)) p(id)
    join public.gift_accessories a on a.id = p.id
    where p.id <> all (private.look_pieces(read_look))
      and not exists (
        select 1 from public.user_accessories u
        where u.user_id = target_user_id and u.accessory_id = p.id
      )
  ) then
    raise exception 'not_owned';
  end if;
  if (select count(distinct id) from unnest(wanted) w(id)) <> cardinality(wanted)
     or (select count(*) from public.gift_accessories a, unnest(a.slots) s
         where a.id = any(wanted))
       <> (select count(distinct s) from public.gift_accessories a, unnest(a.slots) s
           where a.id = any(wanted)) then
    raise exception 'slot_conflict';
  end if;
  update public.profiles
  set capsule_look = private.look_with_accessories(new_look, wanted)
  where id = target_user_id and capsule_look is not distinct from nullif(read_look, '')
  returning capsule_look into look;
  return look;
end;
$$;
