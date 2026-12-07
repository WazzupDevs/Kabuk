-- Sign-in and connection records (auth.audit_log_entries: when, from which IP, which number) are
-- kept at most 2 years, as the privacy policy and the KVKK notice say (KVKK package,
-- docs/decisions/kvkk-saklama.md). Nothing deleted them before. Supabase Auth writes the rows; no
-- user action locks them, the job still takes them `skip locked`.

create function private.auth_audit_keep()
returns interval
language sql
immutable
set search_path = ''
as $$ select interval '2 years' $$;

revoke all on function private.auth_audit_keep() from public, anon, authenticated;

create function private.delete_old_auth_audit(batch integer default 5000)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  with picked as materialized (
    select a.id from auth.audit_log_entries a
    where a.created_at <= now() - private.auth_audit_keep()
    limit batch
    for update skip locked
  )
  delete from auth.audit_log_entries d
  using picked p
  where d.id = p.id;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function private.delete_old_auth_audit(integer) from public, anon, authenticated;

select cron.schedule('delete-old-auth-audit', '47 3 * * *', $$select private.delete_old_auth_audit()$$);
