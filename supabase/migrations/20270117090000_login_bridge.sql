-- Firebase phone sign-in (docs/decisions/firebase-sms.md). The login function asks Supabase for a
-- code to the number Firebase verified; the Send SMS Hook keeps the code in this row instead of
-- sending an SMS, and the login function reads it, verifies it and deletes the row in the same call.
-- The number is named only by its HMAC key (_shared/loginBridge.ts). Service role only: RLS on, no
-- policy, no grant to the client's roles (rule 1, rule 2). Lock order (rule 10): written alone, no
-- other lock held; a stale row (over 2 minutes) is deleted by the next login call.
create table public.login_bridge_codes (
  phone_key text primary key check (phone_key ~ '^[0-9a-f]{64}$'),
  otp text check (otp ~ '^[0-9]{4,10}$'),
  created_at timestamptz not null default now()
);
alter table public.login_bridge_codes enable row level security;
revoke all on table public.login_bridge_codes from anon, authenticated;

-- One Firebase sign-in (its uid and auth_time, as an HMAC key) opens one session: a token copied or
-- kept after it is refused. Deleted by the next login call after 20 minutes. Same closure and lock
-- order as above.
create table public.login_used_signins (
  signin_key text primary key check (signin_key ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
alter table public.login_used_signins enable row level security;
revoke all on table public.login_used_signins from anon, authenticated;
