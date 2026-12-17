-- Supabase Security Advisor (17 Aralık 2026, üretimde 0.17.0'dan sonra görülen uyarılar).
--
-- 1. "Security Definer View" (CRITICAL): public.my_join_requests was a view that ran as its owner.
--    That was on purpose and safe: the requester may not read join_requests (only the side that
--    approves does, rule 5), and the view shows the requester only their own rows, with a decline
--    and a timeout alike ('pending' until expires_at, then 'unavailable'). The same read now lives in
--    a private security definer function and the view runs as the caller (security_invoker), so
--    nothing about what a phone sees changes and installed builds keep reading the same view.
create function private.my_join_requests()
returns table (
  id uuid,
  room_id uuid,
  status text,
  created_at timestamptz,
  expires_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    jr.id,
    jr.room_id,
    case
      when jr.status = 'accepted' then 'accepted'
      when jr.expires_at > now() then 'pending'
      else 'unavailable'
    end,
    jr.created_at,
    jr.expires_at
  from public.join_requests jr
  join public.table_sessions ts on ts.id = jr.requester_session_id
  where ts.user_id = (select auth.uid());
$$;

revoke all on function private.my_join_requests() from public, anon;
grant execute on function private.my_join_requests() to authenticated;

create or replace view public.my_join_requests
with (security_barrier = true, security_invoker = true)
as
  select r.id, r.room_id, r.status, r.created_at, r.expires_at
  from private.my_join_requests() r;

revoke all on public.my_join_requests from anon, authenticated;
grant select on public.my_join_requests to authenticated;

-- 2. "Duplicate Index" on friend_presses: the foreign key indexes of 20261211090000 gave
--    venue_chat_friend_presses an index on to_user_id, and 20261221090000 (the rename to
--    friend_presses) made friend_presses_to_idx on the same column. The older one goes.
drop index if exists public.venue_chat_friend_presses_to_user_id_fk_idx;
