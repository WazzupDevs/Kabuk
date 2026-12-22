// Ortak kanki (deneme özelliği `shared_kanki`, docs/decisions/ortak-kanki.md): the kanki two friends
// share in their DM. Its head comes from one's film kind, what it holds from the other's song kind,
// its two colours from both, its name from the two moods. It grows with the nights both sat
// profiled together; never from a capsule, a nick or an anonymous night (rule 4).
import {
  type FilmKind,
  isFilmKind,
  isSongKind,
  type Mood,
  moodOf,
  type SongKind,
} from './kimya.ts';

// The nights each stage starts at.
export const KANKI_STAGES = [
  { key: 'chick', nights: 0 },
  { key: 'little', nights: 3 },
  { key: 'pal', nights: 10 },
  { key: 'legend', nights: 25 },
] as const;
export type KankiStage = (typeof KANKI_STAGES)[number]['key'];

export type SharedKankiEgg = { state: 'egg'; ownReady: boolean; friendReady: boolean };
export type SharedKankiBorn = {
  state: 'born';
  // The head's film and the held song.
  film: FilmKind;
  song: SongKind;
  // Whose film it is; the song is the other's.
  ownFilm: boolean;
  // The name's words: the film's side first, so both phones write the same name.
  moods: [Mood, Mood];
  nights: number;
  // They sat together tonight: it is happy.
  tonight: boolean;
};
export type SharedKanki = SharedKankiEgg | SharedKankiBorn;

export type SharedKankiRow = {
  born: boolean;
  viewer_ready: boolean;
  friend_ready: boolean;
  viewers_film: boolean | null;
  own_film_kind: string | null;
  own_song_kind: string | null;
  friend_film_kind: string | null;
  friend_song_kind: string | null;
  nights: number;
  tonight: boolean;
};

export function toSharedKanki(row: SharedKankiRow): SharedKanki {
  const { own_film_kind: of, own_song_kind: os, friend_film_kind: ff, friend_song_kind: fs } = row;
  if (
    !row.born ||
    !isFilmKind(of) ||
    !isSongKind(os) ||
    !isFilmKind(ff) ||
    !isSongKind(fs)
  ) {
    return { state: 'egg', ownReady: row.viewer_ready, friendReady: row.friend_ready };
  }
  const ownFilm = row.viewers_film === true;
  const own = moodOf(of, os);
  const friend = moodOf(ff, fs);
  return {
    state: 'born',
    film: ownFilm ? of : ff,
    song: ownFilm ? fs : os,
    ownFilm,
    moods: ownFilm ? [own, friend] : [friend, own],
    nights: row.nights,
    tonight: row.tonight,
  };
}

export type KankiGrowth = {
  stage: KankiStage;
  // The next stage and the night it comes; null at the last.
  next: { stage: KankiStage; nights: number } | null;
  // How far to the next, 0 to 1 (1 at the last).
  progress: number;
};

export function kankiGrowth(nights: number): KankiGrowth {
  let i = 0;
  KANKI_STAGES.forEach((s, at) => {
    if (nights >= s.nights) i = at;
  });
  const now = KANKI_STAGES[i] ?? KANKI_STAGES[0];
  const next = KANKI_STAGES[i + 1];
  return {
    stage: now.key,
    next: next ? { stage: next.key, nights: next.nights } : null,
    progress: next ? Math.max(0, Math.min(1, nights / next.nights)) : 1,
  };
}

// "Joker Rose"; two of the same mood are said once.
export function kankiName(moods: readonly [Mood, Mood]): string {
  const word = (m: Mood) => m.charAt(0).toUpperCase() + m.slice(1);
  return moods[0] === moods[1] ? word(moods[0]) : `${word(moods[0])} ${word(moods[1])}`;
}

// Its mood, from the conversation both already see: happy for a while after a message and
// on a night they sat together, asleep
// after two days without one, else awake (also before the first message).
export type KankiMood = 'awake' | 'happy' | 'sleep';
export const KANKI_HAPPY_MS = 10 * 60_000;
export const KANKI_SLEEP_MS = 2 * 86_400_000;

export function kankiMood(lastMessageAt: number | null, tonight: boolean, now: number): KankiMood {
  if (tonight) return 'happy';
  if (lastMessageAt === null) return 'awake';
  const age = now - lastMessageAt;
  if (age < KANKI_HAPPY_MS) return 'happy';
  return age >= KANKI_SLEEP_MS ? 'sleep' : 'awake';
}
