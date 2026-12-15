-- The profile's mood (docs/SPEC_V4.md §4.AI, "kimya"; the owner's call, 15 Aralık): the favourite
-- film's and song's kinds, taken from the catalogue's genres when the favourite is picked. The mood
-- itself is not stored: it follows from the two kinds. Part of the profile like the favourites
-- (rule 4); only the profile function writes them (rule 1), not granted to authenticated. A
-- favourite picked before this has no kind until it is picked again.
alter table public.profiles
  add column fav_film_kind text,
  add column fav_song_kind text,
  add constraint profiles_fav_film_kind check (
    fav_film_kind is null
    or (
      fav_film_kind in ('dr', 'sc', 'gr', 'km', 'rm', 'ak', 'kr', 'bk', 'an', 'bg')
      and fav_film_id is not null
    )
  ),
  add constraint profiles_fav_song_kind check (
    fav_song_kind is null
    or (
      fav_song_kind in ('po', 'ro', 'ar', 'tu', 'rp', 'el', 'sl', 'cz', 'kl', 'in')
      and fav_song_id is not null
    )
  );
