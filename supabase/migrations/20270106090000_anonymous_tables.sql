-- Y-02, AN-01/02/03 (docs/decisions/karar-belgesi.md): everyone sits at a table with the
-- check-in's identity, anonymous or profiled, whatever the gender; the gender only gives the nick
-- its prefix (rule 12). A profiled seat still needs a visible photo. No gender_required: every
-- account has a gender (Y-04).
create or replace function private.table_seat(target_session_id uuid)
returns table (alias text, profiled boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s public.table_sessions;
  p public.profiles;
  seated boolean;
begin
  select * into s from public.table_sessions where id = target_session_id;
  select * into p from public.profiles where id = s.user_id;
  seated := s.identity_mode = 'profiled';
  if seated and not public.has_profile_photo(s.user_id) then
    raise exception using errcode = 'P0001', message = 'photo_required';
  end if;
  return query
    select case when seated then p.display_name else p.capsule_nick end, seated;
end;
$$;
