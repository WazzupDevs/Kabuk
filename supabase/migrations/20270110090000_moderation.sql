-- Moderation in the app (docs/SPEC_V4.md §4.AF, docs/decisions/moderasyon.md; the owner's decision,
-- 10 December): accounts listed in `moderators` read the report queue in the app, hide a feed post
-- or a venue or district chat message, remove a reported profile's photos, ban a reported account
-- and close a report. Every one of these writes a row of `moderation_actions`, which outlives the
-- report (reports go after 30 days) and is kept 2 years.
--
-- Lock order (CLAUDE.md rule 10): a hide locks the post or message (the update), then the reports
-- that point at it (in id order), then writes its log row; the same order as a report's hide
-- (… → venue_posts → venue_post_reports → reports). `moderators` is only read; it is written by
-- `pnpm admin:moderator` alone. `moderation_actions` is only appended, and its clean-up job picks
-- rows without a lock (nothing else updates them).

-- 1. Tables ---------------------------------------------------------------------------------------
create table public.moderators (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.moderators enable row level security;
revoke all on table public.moderators from anon, authenticated;

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  -- Kept when the moderator's account goes: the row still says what was done.
  moderator_id uuid references auth.users (id) on delete set null,
  action text not null check (action in ('hide', 'remove_photo', 'ban', 'dismiss')),
  -- What it was done to: a hidden row's kind and id; the report's kind for the others.
  target_type text not null check (char_length(target_type) between 1 and 40),
  target_id uuid,
  -- The report it answered, if any. No foreign key: the report is deleted after 30 days, the log
  -- row is not.
  report_id uuid,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);

create index moderation_actions_moderator_idx on public.moderation_actions (moderator_id);
create index moderation_actions_created_idx on public.moderation_actions (created_at);

alter table public.moderation_actions enable row level security;
revoke all on table public.moderation_actions from anon, authenticated;

-- 2. Helpers --------------------------------------------------------------------------------------
create function private.is_moderator(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select exists (select 1 from public.moderators where user_id = target_user_id) $$;

revoke all on function private.is_moderator(uuid) from public, anon, authenticated;

create function private.require_moderator(target_user_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_moderator(target_user_id) then
    raise exception using errcode = 'P0001', message = 'forbidden';
  end if;
end;
$$;

revoke all on function private.require_moderator(uuid) from public, anon, authenticated;

-- 3. Hide (service role only) ---------------------------------------------------------------------
-- Hides a feed post or reply, a venue chat message or a district chat message, as enough reports
-- would (hidden_at: nobody sees it, its author still does). Closes every open report on it and
-- writes the log row. Returns the venue (post, venue chat) or the district room (district chat) to
-- announce to, or null when there was nothing to hide (unknown, deleted or already hidden).
create function public.moderation_hide(
  target_user_id uuid,
  target_type text,
  target_id uuid,
  target_report_id uuid default null,
  new_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  place uuid;
  closed integer;
begin
  perform private.require_moderator(target_user_id);

  -- A report given with the hide must be about this very row.
  if target_report_id is not null and not exists (
    select 1 from public.reports r
    where r.id = target_report_id
      and (
        (target_type = 'venue_post' and r.venue_post_id = target_id)
        or (target_type = 'venue_chat' and r.venue_chat_message_id = target_id)
        or (target_type = 'district_chat' and r.district_chat_message_id = target_id)
      )
  ) then
    raise exception using errcode = 'P0001', message = 'bad_request';
  end if;

  if target_type = 'venue_post' then
    update public.venue_posts set hidden_at = now()
    where id = target_id and hidden_at is null and deleted_at is null
    returning venue_id into place;
  elsif target_type = 'venue_chat' then
    update public.venue_chat_messages set hidden_at = now()
    where id = target_id and hidden_at is null
    returning venue_id into place;
  elsif target_type = 'district_chat' then
    update public.district_chat_messages set hidden_at = now()
    where id = target_id and hidden_at is null
    returning room_id into place;
  else
    raise exception using errcode = 'P0001', message = 'bad_request';
  end if;

  -- The open reports on the row, locked in id order, then closed.
  perform 1 from public.reports r
  where r.status = 'open'
    and (
      (target_type = 'venue_post' and r.venue_post_id = target_id)
      or (target_type = 'venue_chat' and r.venue_chat_message_id = target_id)
      or (target_type = 'district_chat' and r.district_chat_message_id = target_id)
    )
  order by r.id
  for update;
  update public.reports r set status = 'reviewed'
  where r.status = 'open'
    and (
      (target_type = 'venue_post' and r.venue_post_id = target_id)
      or (target_type = 'venue_chat' and r.venue_chat_message_id = target_id)
      or (target_type = 'district_chat' and r.district_chat_message_id = target_id)
    );
  get diagnostics closed = row_count;

  -- Logged whenever something changed: the row was hidden or a report on it was closed (a row
  -- already hidden by reports still has its reports closed, on the record).
  if place is not null or closed > 0 then
    insert into public.moderation_actions (moderator_id, action, target_type, target_id, report_id, note)
    values (target_user_id, 'hide', target_type, target_id, target_report_id, new_note);
  end if;
  return place;
end;
$$;

revoke all on function public.moderation_hide(uuid, text, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.moderation_hide(uuid, text, uuid, uuid, text) to service_role;

-- 4. Report actions (service role only) -----------------------------------------------------------
-- The account a report is about, for a ban or a photo removal by the Edge Function, with the log
-- row. A dismissal closes the report here. A ban keeps the number here, in the same transaction
-- (record_banned_phone), so a deletion that fails afterwards leaves a number that cannot sign up
-- again; the Edge Function closes the report only after the deletion or the photo removal worked,
-- so a failure leaves it in the queue to try again. A photo removal needs a report that kept the
-- photo or the cover: the moderator removes only what it saw.
-- Raises not_found for an unknown report or one whose account is gone (or, for a photo removal,
-- one without a kept photo), forbidden for a report about a moderator (a moderator is removed with
-- admin:moderator, not banned from the app).
create function public.moderation_report_target(
  target_user_id uuid,
  target_report_id uuid,
  new_action text,
  new_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.reports;
begin
  perform private.require_moderator(target_user_id);
  if new_action not in ('remove_photo', 'ban', 'dismiss') then
    raise exception using errcode = 'P0001', message = 'bad_request';
  end if;

  select * into r from public.reports where id = target_report_id for update;
  if r.id is null then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  if new_action <> 'dismiss' then
    if r.reported_user_id is null then
      raise exception using errcode = 'P0001', message = 'not_found';
    end if;
    if private.is_moderator(r.reported_user_id) then
      raise exception using errcode = 'P0001', message = 'forbidden';
    end if;
  end if;
  if new_action = 'remove_photo' and r.photo_copy is null and r.cover_copy is null then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;

  if new_action = 'dismiss' then
    update public.reports set status = 'reviewed' where id = r.id;
  elsif new_action = 'ban' then
    perform public.record_banned_phone(r.reported_user_id);
  end if;
  insert into public.moderation_actions (moderator_id, action, target_type, report_id, note)
  values (target_user_id, new_action, r.target_type, r.id, new_note);
  return case when new_action = 'dismiss' then null else r.reported_user_id end;
end;
$$;

revoke all on function public.moderation_report_target(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.moderation_report_target(uuid, uuid, text, text) to service_role;

-- 5. Keeping the log ------------------------------------------------------------------------------
-- 2 years, like the sign-in records (docs/decisions/kvkk-saklama.md); a lawyer may set another.
create function private.delete_old_moderation_actions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  delete from public.moderation_actions where created_at <= now() - interval '2 years';
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function private.delete_old_moderation_actions() from public, anon, authenticated;

select cron.schedule(
  'delete-old-moderation-actions',
  '23 3 * * *',
  $$select private.delete_old_moderation_actions()$$
);
