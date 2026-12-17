-- The kimya deepens (docs/SPEC_V4.md §4.AI.1, docs/decisions/kimya-derin.md; the owner's call,
-- 17 Aralık): the facts the catalogues give when a favourite is picked, and the person's answers
-- to the test as sides. The name, the tone, the signature and the chemistry are worked out on every
-- read (pure/kimyaName.ts), never stored. Part of the profile like the favourites (rule 4); only
-- the profile function writes them (rule 1), none granted to authenticated. A favourite picked
-- before this has no facts until it is picked again; its tone falls to the era.
alter table public.profiles
  add column fav_film_runtime integer,
  add column fav_film_rating numeric(3, 1),
  add column fav_film_votes integer,
  add column fav_film_native boolean,
  add column fav_film_theme text,
  add column fav_song_year integer,
  add column fav_song_native boolean,
  -- The last answered round's sides (at most three); the answers themselves are not kept.
  add column kimya_traits text[],
  -- The round last given (its question ids): only these can be answered, and the next round
  -- leaves them out.
  add column kimya_round text[],
  -- Whether the round last given is still unanswered: a round is answered once.
  add column kimya_round_open boolean not null default false,
  add constraint profiles_fav_film_runtime check (
    fav_film_runtime is null or (fav_film_runtime between 1 and 1000 and fav_film_id is not null)
  ),
  add constraint profiles_fav_film_rating check (
    fav_film_rating is null or (fav_film_rating between 0 and 10 and fav_film_id is not null)
  ),
  add constraint profiles_fav_film_votes check (
    fav_film_votes is null or (fav_film_votes >= 0 and fav_film_id is not null)
  ),
  add constraint profiles_fav_film_native check (
    fav_film_native is null or fav_film_id is not null
  ),
  add constraint profiles_fav_film_theme check (
    fav_film_theme is null
    or (
      fav_film_theme in (
        'crimson', 'tender', 'loyal', 'lonely', 'midnight',
        'wandering', 'chrome', 'lucid', 'warm', 'ashen'
      )
      and fav_film_id is not null
    )
  ),
  add constraint profiles_fav_song_year check (
    fav_song_year is null or (fav_song_year between 1800 and 2200 and fav_song_id is not null)
  ),
  add constraint profiles_fav_song_native check (
    fav_song_native is null or fav_song_id is not null
  ),
  add constraint profiles_kimya_traits check (
    kimya_traits is null
    or (
      cardinality(kimya_traits) between 1 and 3
      and kimya_traits <@ array[
        'adventure', 'mystery', 'chaos', 'ease', 'night',
        'warmth', 'melancholy', 'ambition', 'dream', 'solitude'
      ]::text[]
    )
  ),
  add constraint profiles_kimya_round check (
    kimya_round is null or cardinality(kimya_round) between 1 and 3
  );

-- The test's pool (content/kimya-sorular.json, seeded): four answers, each one side. No client
-- reads it: the profile function gives a round without the sides.
create table public.kimya_questions (
  id text primary key check (id ~ '^q[0-9]{3,4}$'),
  body text not null check (char_length(body) between 1 and 200),
  options text[] not null check (cardinality(options) = 4),
  traits text[] not null check (
    cardinality(traits) = 4
    and traits <@ array[
      'adventure', 'mystery', 'chaos', 'ease', 'night',
      'warmth', 'melancholy', 'ambition', 'dream', 'solitude'
    ]::text[]
  ),
  is_active boolean not null default true
);

alter table public.kimya_questions enable row level security;
revoke all on table public.kimya_questions from anon, authenticated;
