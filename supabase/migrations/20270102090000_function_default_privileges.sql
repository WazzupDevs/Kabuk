-- G-01 (docs/decisions/karar-belgesi.md): a new function is closed until its migration opens it.
-- Every migration already revokes and grants each function by name (CLAUDE.md → Değişmez kurallar
-- 1); this closes the default under them, so a function that forgets its grant stays closed to the
-- client instead of open. Existing functions keep their grants (nothing here touches them), so
-- installed builds are unaffected.
--
-- Postgres gives EXECUTE to PUBLIC on every new function by a global default, which a per-schema
-- rule cannot take back: it is revoked for the role that runs the migrations, in every schema.
-- Supabase adds anon and authenticated in public by a per-schema default: revoked there.
-- service_role keeps its default (the Edge Functions call through it).
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
