-- Ortak kanki (deneme özelliği `shared_kanki`, docs/decisions/ortak-kanki.md; the owner's call,
-- 22 Aralık): two friends share one small kanki that lives in their DM. It is born once from the two
-- kimyas (docs/SPEC_V4.md §4.AI): one's film kind and the other's song kind. Before both have a
-- kimya it is an egg and nothing is written.
--
-- Rule 4: it never comes from a capsule or a nick, and it grows only with the nights BOTH sat
-- profiled at the same table (the two play_history rows of the encounter both other_profiled).
-- A night one of them sat anonymously is never counted: a growing kanki would tell the other who
-- that anonymous person was.
--
-- Once born it keeps its look whatever happens to the favourites. It goes with the friendship (and
-- so with either account): on delete cascade.
--
-- Locks (rule 10): only an insert, whose foreign key takes a key share on the friendships row;
-- play_history and profiles are read without a lock. It comes after friendships, beside dm_threads.

create table public.shared_kankis (
  user_a uuid not null,
  user_b uuid not null,
  -- Whose film it was; the song is the other's.
  film_from_a boolean not null,
  -- The kinds it was born from (profiles.fav_film_kind, fav_song_kind of each).
  film_kind_a text not null,
  song_kind_a text not null,
  film_kind_b text not null,
  song_kind_b text not null,
  born_at timestamptz not null default now(),
  primary key (user_a, user_b),
  foreign key (user_a, user_b) references public.friendships (user_a, user_b) on delete cascade
);

-- No client reads or writes it: the dm function answers from shared_kanki_meet.
alter table public.shared_kankis enable row level security;
revoke all on table public.shared_kankis from anon, authenticated;

-- The nights two people sat profiled together, each at least 3 minutes (a play_history pair). A
-- night runs to six in the morning in Türkiye, so one that passes midnight counts once.
create function private.profiled_nights(one uuid, other uuid)
returns table (nights integer, tonight boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select count(distinct n.night)::int,
    coalesce(bool_or(n.night = ((now() at time zone 'Europe/Istanbul') - interval '6 hours')::date), false)
  from (
    select ((h.played_at at time zone 'Europe/Istanbul') - interval '6 hours')::date as night
    from public.play_history h
    join public.play_history o
      on o.encounter_id = h.encounter_id and o.user_id = other and o.other_user_id = one
    where h.user_id = one
      and h.other_user_id = other
      and h.other_profiled
      and o.other_profiled
      and h.available_at <= now()
  ) n;
$$;

revoke all on function private.profiled_nights(uuid, uuid) from public, anon, authenticated;

-- The viewer's side of the conversation's kanki; born here on the first look once both have a
-- kimya. The same call twice answers the same. Not a member, no longer friends or blocked:
-- not_friends, as a message.
create function public.shared_kanki_meet(viewer uuid, target_thread_id uuid)
returns table (
  born boolean,
  viewer_ready boolean,
  friend_ready boolean,
  viewers_film boolean,
  own_film_kind text,
  own_song_kind text,
  friend_film_kind text,
  friend_song_kind text,
  nights integer,
  tonight boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.dm_threads;
  k public.shared_kankis;
  a record;
  b record;
  is_a boolean;
begin
  select * into t from public.dm_threads d
  where d.id = target_thread_id and viewer in (d.user_a, d.user_b);
  if t.id is null or private.is_blocked_between(t.user_a, t.user_b) then
    raise exception using errcode = 'P0001', message = 'not_friends';
  end if;
  is_a := t.user_a = viewer;

  select * into k from public.shared_kankis s where s.user_a = t.user_a and s.user_b = t.user_b;
  if k.user_a is null then
    select p.fav_film_kind as film, p.fav_song_kind as song,
      coalesce(p.fav_film_title is not null and p.fav_song_title is not null
        and p.fav_film_kind is not null and p.fav_song_kind is not null, false) as ready
      into a from public.profiles p where p.id = t.user_a;
    select p.fav_film_kind as film, p.fav_song_kind as song,
      coalesce(p.fav_film_title is not null and p.fav_song_title is not null
        and p.fav_film_kind is not null and p.fav_song_kind is not null, false) as ready
      into b from public.profiles p where p.id = t.user_b;
    if not (a.ready and b.ready) then
      return query select false,
        case when is_a then a.ready else b.ready end,
        case when is_a then b.ready else a.ready end,
        null::boolean, null::text, null::text, null::text, null::text, 0, false;
      return;
    end if;
    -- Lock order (rule 10): friendships, then the kanki. A friendship ended in between: none.
    perform 1 from public.friendships f
    where f.user_a = t.user_a and f.user_b = t.user_b
    for key share;
    if not found then
      raise exception using errcode = 'P0001', message = 'not_friends';
    end if;
    insert into public.shared_kankis
      (user_a, user_b, film_from_a, film_kind_a, song_kind_a, film_kind_b, song_kind_b)
    values
      (t.user_a, t.user_b, random() < 0.5, a.film, a.song, b.film, b.song)
    on conflict on constraint shared_kankis_pkey do nothing;
    -- The other member's look may have made it first.
    select * into k from public.shared_kankis s where s.user_a = t.user_a and s.user_b = t.user_b;
  end if;

  return query select true, true, true,
    k.film_from_a = is_a,
    case when is_a then k.film_kind_a else k.film_kind_b end,
    case when is_a then k.song_kind_a else k.song_kind_b end,
    case when is_a then k.film_kind_b else k.film_kind_a end,
    case when is_a then k.song_kind_b else k.song_kind_a end,
    p.nights, p.tonight
  from private.profiled_nights(t.user_a, t.user_b) p;
end;
$$;

revoke all on function public.shared_kanki_meet(uuid, uuid) from public, anon, authenticated;
grant execute on function public.shared_kanki_meet(uuid, uuid) to service_role;
