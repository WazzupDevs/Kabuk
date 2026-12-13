-- Sign-in and connection records (auth.audit_log_entries: when, from which IP, which number) are
-- kept at most 2 years, as the privacy policy and the KVKK notice say (KVKK package,
-- docs/decisions/kvkk-saklama.md). Nothing deleted them before. Supabase Auth only appends rows
-- and no user action locks them, so the job picks them without a row lock (no UPDATE grant on the
-- auth table is needed, only DELETE, as for auth.sessions in 20260924120000_profiles_and_bans.sql).

create function private.auth_audit_keep()
returns interval
language sql
immutable
set search_path = ''
as $$ select interval '2 years' $$;

revoke all on function private.auth_audit_keep() from public, anon, authenticated;

create function private.delete_old_auth_audit(batch integer default 5000, max_batches integer default 20)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
  total integer := 0;
begin
  for i in 1..max_batches loop
    delete from auth.audit_log_entries d
    where d.id in (
      select a.id from auth.audit_log_entries a
      where a.created_at <= now() - private.auth_audit_keep()
      limit batch
    );
    get diagnostics n = row_count;
    total := total + n;
    exit when n < batch;
  end loop;
  return total;
end;
$$;

revoke all on function private.delete_old_auth_audit(integer, integer) from public, anon, authenticated;

-- Hourly, up to 100,000 rows a run: token refreshes write a row about every hour per signed-in
-- phone, so a daily slice would fall behind.
select cron.schedule('delete-old-auth-audit', '47 * * * *', $$select private.delete_old_auth_audit()$$);
