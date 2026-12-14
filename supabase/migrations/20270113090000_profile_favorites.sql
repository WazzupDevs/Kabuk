-- The profile's favourite film and song (docs/SPEC_V4.md §4.AH; the owner's pick, 14 Aralık:
-- docs/decisions/profil-favoriler.md). Part of the profile (rule 4): seen where the bio is. The
-- film comes from TMDB, the song from Apple's catalogue; only the profile function writes them,
-- from the catalogue's own record (rule 1). Not granted to authenticated: they reach phones only
-- through the profile function, like the photo and the cover.
alter table public.profiles
  add column fav_film_id integer,
  add column fav_film_title text,
  add column fav_film_year smallint,
  add column fav_film_poster_path text,
  add column fav_song_id bigint,
  add column fav_song_title text,
  add column fav_song_artist text,
  add column fav_song_art_path text,
  add column fav_song_url text,
  add constraint profiles_fav_film_whole check (
    (fav_film_id is null) = (fav_film_title is null)
  ),
  add constraint profiles_fav_song_whole check (
    (fav_song_id is null) = (fav_song_title is null)
    and (fav_song_id is null) = (fav_song_url is null)
  ),
  add constraint profiles_fav_song_url check (fav_song_url ~ '^https://music\.apple\.com/'),
  -- The pictures are the catalogue's, kept by catalogue id in the photo bucket (no account in them).
  add constraint profiles_fav_film_poster_path check (fav_film_poster_path ~ '^m/f[0-9]+\.jpg$'),
  add constraint profiles_fav_song_art_path check (fav_song_art_path ~ '^m/s[0-9]+\.jpg$');

-- The catalogue search's limit: written alone, no other lock held (rule 10).
create table public.media_search_rate (
  user_id uuid primary key references auth.users (id) on delete cascade,
  window_started_at timestamptz not null,
  count integer not null
);
alter table public.media_search_rate enable row level security;
revoke all on table public.media_search_rate from anon, authenticated;

create function public.media_search_rate_hit(
  target_user_id uuid,
  window_seconds integer,
  window_max integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  rate public.media_search_rate;
begin
  insert into public.media_search_rate (user_id, window_started_at, count)
  values (target_user_id, '-infinity', 0)
  on conflict (user_id) do nothing;
  select * into rate from public.media_search_rate where user_id = target_user_id for update;
  if now() - rate.window_started_at >= make_interval(secs => window_seconds) then
    update public.media_search_rate set window_started_at = now(), count = 1
    where user_id = target_user_id;
  elsif rate.count >= window_max then
    raise exception using errcode = 'P0001', message = 'rate_limited';
  else
    update public.media_search_rate set count = count + 1 where user_id = target_user_id;
  end if;
end;
$$;
revoke all on function public.media_search_rate_hit(uuid, integer, integer)
  from public, anon, authenticated;
grant execute on function public.media_search_rate_hit(uuid, integer, integer) to service_role;
