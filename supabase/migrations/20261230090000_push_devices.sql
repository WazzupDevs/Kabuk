-- Phone notifications, server (docs/SPEC_V4.md §4.AB, docs/decisions/bildirimler.md, P1).
-- A phone that registers with format 2 is given a random device key; only its SHA-256 is kept here.
-- Its pushes carry only { v: 2, kind }; what to draw (the name, the message) waits in push_outbox
-- and the phone reads it with the key (push/fetch), so it never passes through Expo or Google.
-- Both tables are closed to every client: no policy, service role only (rule 1).
-- Lock order (rule 10): push_devices and push_outbox are each written alone, no other lock held.

-- One phone per account, as profiles.push_token. key_hash null: revoked (sign-out, another
-- account took the phone's token, or an older app registered). The row stays so the daily limit on
-- new keys survives a revocation.
create table public.push_devices (
  user_id uuid primary key references auth.users (id) on delete cascade,
  key_hash text unique check (key_hash ~ '^[0-9a-f]{64}$'),
  format smallint not null check (format = 2),
  issued_on date not null,
  issued_count integer not null check (issued_count > 0),
  created_at timestamptz not null default now()
);
alter table public.push_devices enable row level security;
revoke all on table public.push_devices from anon, authenticated;

-- A new key for the account's phone, the one before it stops working; at most daily_max a day
-- (Istanbul). Written alone (rule 10).
create function public.push_device_register(
  target_user_id uuid,
  new_key_hash text,
  daily_max integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Europe/Istanbul')::date;
  issued boolean;
begin
  insert into public.push_devices (user_id, key_hash, format, issued_on, issued_count)
  values (target_user_id, new_key_hash, 2, today, 1)
  on conflict (user_id) do update
    set key_hash = excluded.key_hash,
        format = 2,
        issued_count = case when push_devices.issued_on = today
                            then push_devices.issued_count + 1 else 1 end,
        issued_on = today
    where push_devices.issued_on <> today or push_devices.issued_count < daily_max
  returning true into issued;
  if issued is null then
    raise exception using errcode = 'P0001', message = 'rate_limited';
  end if;
end;
$$;
revoke all on function public.push_device_register(uuid, text, integer)
  from public, anon, authenticated;
grant execute on function public.push_device_register(uuid, text, integer) to service_role;

-- What a format-2 phone draws: one row per notification, for its recipient only. group_key gathers
-- a conversation's messages in one card; content is pure/push.ts → PushContent (the photo as a path,
-- signed when read). A row leaves when the phone has drawn it (push/ack), when it runs out
-- (expires_at: an invite after 2 minutes, a join request after its window, the rest after 24 hours)
-- or with the account.
create table public.push_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind ~ '^[a-z_]{1,32}$'),
  group_key text not null check (length(group_key) between 1 and 100),
  content jsonb not null,
  -- Server only, never sent to a phone: the account shown and the DM carried (_shared/push.ts →
  -- PushSubject), checked again at push/fetch (a deleted or edited message, a hidden photo, a block).
  subject jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index push_outbox_user_id_created_at_idx on public.push_outbox (user_id, created_at);
create index push_outbox_expires_at_idx on public.push_outbox (expires_at);
alter table public.push_outbox enable row level security;
revoke all on table public.push_outbox from anon, authenticated;

-- Rule 10: a scheduled job picks its rows with skip locked.
create function private.delete_old_push_outbox()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_outbox
  where id in (
    select id from public.push_outbox
    where expires_at <= now()
    for update skip locked
  );
$$;
revoke all on function private.delete_old_push_outbox() from public, anon, authenticated;
select cron.schedule(
  'delete-old-push-outbox',
  '*/10 * * * *',
  $$select private.delete_old_push_outbox()$$
);
