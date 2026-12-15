-- Kanki izleri (deneme özelliği `capsule_marks`, docs/decisions/deneme-ozellikleri.md): at a
-- table's end a person leaves one kind word on a seat they shared at least 3 minutes with (a
-- play_history row of their own): Güldürdü, Centilmen, Usta or Blöfçü. One per row, never taken
-- back, at most 20 a day. The giver gets the same answer whatever happens (a block, a deleted
-- account, the day's limit), so nothing about the other side is learnt (rule 5).
--
-- The receiver sees only the totals per word on their own profile, and only of the marks left
-- before today (Türkiye's day): a word never shows up right after a table, so it never says who
-- left it. Who left a mark goes to nobody; the rows reach no client (no policy, no grant).
--
-- Locks (rule 10): only an insert, after play_history (its row is read without a lock; the insert
-- takes the foreign key's key share on it). Rows go with the history row (on delete cascade) and
-- with either account.

create table public.capsule_marks (
  id uuid primary key default gen_random_uuid(),
  history_id uuid not null unique references public.play_history (id) on delete cascade,
  giver_user_id uuid not null references auth.users (id) on delete cascade,
  receiver_user_id uuid not null references auth.users (id) on delete cascade,
  mark text not null check (mark in ('funny', 'fair', 'master', 'bluff')),
  created_at timestamptz not null default now()
);

create index capsule_marks_receiver_idx on public.capsule_marks (receiver_user_id, mark);
create index capsule_marks_giver_idx on public.capsule_marks (giver_user_id, created_at);

alter table public.capsule_marks enable row level security;
revoke all on table public.capsule_marks from anon, authenticated;

-- One mark on one's own history row (friends/mark). Silent: the answer is the same whatever
-- happens. A row older than a day is not marked: the word is for the table just ended.
create function public.capsule_mark_give(
  target_user_id uuid,
  target_history_id uuid,
  new_mark text,
  daily_max integer default 20
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  h public.play_history;
begin
  if new_mark not in ('funny', 'fair', 'master', 'bluff') then
    raise exception 'bad_request' using errcode = 'P0001';
  end if;
  select * into h from private.own_history(target_user_id, target_history_id);
  if h.id is null
    or h.other_user_id is null
    or h.played_at < now() - interval '1 day'
    or private.is_blocked_between(target_user_id, h.other_user_id)
    or (
      select count(*) from public.capsule_marks m
      where m.giver_user_id = target_user_id and m.created_at >= now() - interval '1 day'
    ) >= daily_max
  then
    return;
  end if;
  insert into public.capsule_marks (history_id, giver_user_id, receiver_user_id, mark)
  values (h.id, target_user_id, h.other_user_id, new_mark)
  on conflict (history_id) do nothing;
end;
$$;

-- The own totals per word, of the marks left before today in Türkiye (friends/marks).
create function public.capsule_marks_of(target_user_id uuid)
returns table (mark text, total integer)
language sql
stable
security definer
set search_path = ''
as $$
  select m.mark, count(*)::integer
  from public.capsule_marks m
  where m.receiver_user_id = target_user_id
    and m.created_at < (date_trunc('day', now() at time zone 'Europe/Istanbul')
      at time zone 'Europe/Istanbul')
  group by m.mark
  order by count(*) desc, m.mark;
$$;

revoke all on function public.capsule_mark_give(uuid, uuid, text, integer) from public, anon, authenticated;
revoke all on function public.capsule_marks_of(uuid) from public, anon, authenticated;
grant execute on function public.capsule_mark_give(uuid, uuid, text, integer) to service_role;
grant execute on function public.capsule_marks_of(uuid) to service_role;
