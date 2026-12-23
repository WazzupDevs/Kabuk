-- Sign-in hardening (docs/decisions/giris-guvenligi.md).
--
-- Accounts are opened and entered with a code sent to the number, never with a password. Auth still
-- takes a password at its public sign-up endpoint and keeps it on an unconfirmed account, so whoever
-- signs a number up first could later enter the account its owner confirmed. The trigger drops any
-- password at the moment the number is confirmed.
--
-- Ban: refused once the code proves the number, no longer when a code is asked for. The sign-up hook
-- answers anyone holding the public key, so a refusal there told strangers who is banned.
--
-- A number does not change: Auth would send the new number's code to the old one, and the ban
-- (record_banned_phone) names the account's number.

-- Sign-up hook: Turkish mobile numbers only. What it answers follows from the number alone.
create or replace function private.before_user_created(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  phone text := regexp_replace(coalesce(event -> 'user' ->> 'phone', ''), '[^0-9]', '', 'g');
begin
  if phone !~ '^905[0-9]{9}$' then
    return jsonb_build_object(
      'error', jsonb_build_object('http_code', 403, 'message', 'signup_not_allowed')
    );
  end if;

  return '{}'::jsonb;
end;
$$;

-- Service role only: the login function asks after Firebase has verified the number.
create function public.phone_is_banned(target_phone text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.banned_phones
    where phone_hash = private.phone_hash(regexp_replace(target_phone, '[^0-9]', '', 'g'))
  );
$$;

revoke all on function public.phone_is_banned(text) from public, anon, authenticated;
grant execute on function public.phone_is_banned(text) to service_role;

-- Reads banned_phones without a lock and writes only the row Auth is updating (rule 10).
create function private.guard_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(new.phone, '') <> coalesce(old.phone, '')
    or coalesce(new.phone_change, '') not in ('', coalesce(old.phone_change, ''))
  then
    raise exception 'phone_change_not_allowed';
  end if;

  if old.phone_confirmed_at is null and new.phone_confirmed_at is not null then
    if public.phone_is_banned(coalesce(new.phone, '')) then
      raise exception 'signup_not_allowed';
    end if;
    new.encrypted_password := '';
  end if;

  return new;
end;
$$;

revoke all on function private.guard_auth_user() from public, anon, authenticated;

create trigger guard_auth_user
  before update on auth.users
  for each row
  when (
    old.phone is distinct from new.phone
    or old.phone_change is distinct from new.phone_change
    or old.phone_confirmed_at is distinct from new.phone_confirmed_at
  )
  execute function private.guard_auth_user();

-- Accounts from before the trigger: no password, no session opened with one, no number change under
-- way. The load test sets its accounts' password again on every run (scripts/load/run.ts).
delete from auth.sessions s
using auth.mfa_amr_claims c
where c.session_id = s.id and c.authentication_method = 'password';

update auth.users set encrypted_password = '' where coalesce(encrypted_password, '') <> '';
update auth.users set phone_change = '', phone_change_token = ''
where coalesce(phone_change, '') <> '';
