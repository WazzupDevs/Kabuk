-- The anonymous nick's prefix follows the gender (the owner's call, 18 Kasım; docs/decisions/
-- yeni-tuval.md → P2): male "terra-", female "luna-", unspecified or not yet asked "sol-"; the rest
-- ("ab12", "ab123") as before. Rule 12 changes: the nick tells every reader the writer's gender.
-- The database sets the prefix on every write of the nick or the gender (profiles_nick_prefix), so
-- a gender asked later (account/set-gender) or corrected (admin:set-gender) renames the nick, and
-- the nick's rest is what is unique and never given again: "terra-ab12" and "luna-ab12" are one
-- nick. Existing nicks keep their rest and take the prefix. Messages, seats and history keep the
-- nick they were written with. Lock order (rule 10): the trigger touches only the row being written.

-- The rest after the prefix: unique among accounts, and checked against the retired ones.
create unique index profiles_capsule_nick_rest on public.profiles ((split_part(capsule_nick, '-', 2)))
  where capsule_nick is not null;
create index retired_capsule_nicks_rest on public.retired_capsule_nicks ((split_part(nick, '-', 2)));

create function private.capsule_nick_prefix(g text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case g when 'male' then 'terra-' when 'female' then 'luna-' else 'sol-' end;
$$;
revoke all on function private.capsule_nick_prefix(text) from public, anon, authenticated;

create function private.set_capsule_nick_prefix()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.capsule_nick is not null then
    new.capsule_nick := private.capsule_nick_prefix(new.gender) || split_part(new.capsule_nick, '-', 2);
  end if;
  return new;
end;
$$;
revoke all on function private.set_capsule_nick_prefix() from public, anon, authenticated;

alter table public.profiles drop constraint profiles_capsule_nick_check;

create trigger profiles_nick_prefix
before insert or update of capsule_nick, gender on public.profiles
for each row execute function private.set_capsule_nick_prefix();

-- Existing nicks: the prefix of their gender.
update public.profiles set capsule_nick = capsule_nick where capsule_nick is not null;

alter table public.profiles add constraint profiles_capsule_nick_check
  check (capsule_nick ~ '^(terra|luna|sol)-[abcdefghkmnprstuvyz]{2}[0-9]{2,3}$');

-- assign and refresh: a retired nick is matched by its rest.
create or replace function public.assign_capsule_identity(
  target_user_id uuid,
  new_nick text,
  new_look text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  assigned text;
begin
  update public.profiles
  set capsule_nick = new_nick, capsule_look = coalesce(capsule_look, new_look)
  where id = target_user_id and capsule_nick is null
  returning capsule_nick into assigned;
  if assigned is null then
    -- Already has one (or no profile).
    return (select capsule_nick from public.profiles where id = target_user_id);
  end if;
  if exists (
    select 1 from public.retired_capsule_nicks
    where split_part(nick, '-', 2) = split_part(assigned, '-', 2)
  ) then
    raise exception using errcode = 'P0001', message = 'nick_taken';
  end if;
  return assigned;
end;
$$;

create or replace function public.refresh_capsule_nick(
  target_user_id uuid,
  new_nick text,
  min_days integer
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.profiles;
  old_nick text;
begin
  select * into p from public.profiles where id = target_user_id for no key update;
  if p.id is null or p.capsule_nick is null then
    raise exception using errcode = 'P0001', message = 'onboarding_required';
  end if;
  if p.capsule_nick_changed_at is not null
    and p.capsule_nick_changed_at > now() - make_interval(days => min_days) then
    raise exception using errcode = 'P0001', message = 'nick_refresh_too_soon';
  end if;
  old_nick := p.capsule_nick;
  update public.profiles
  set capsule_nick = new_nick, capsule_nick_changed_at = now()
  where id = target_user_id
  returning * into p;
  insert into public.retired_capsule_nicks (nick) values (old_nick)
  on conflict (nick) do nothing;
  -- After both writes: a retired nick (the old one included, if the random pick gave its rest
  -- again) is not given.
  if exists (
    select 1 from public.retired_capsule_nicks
    where split_part(nick, '-', 2) = split_part(p.capsule_nick, '-', 2)
  ) then
    raise exception using errcode = 'P0001', message = 'nick_taken';
  end if;
  return p;
end;
$$;
