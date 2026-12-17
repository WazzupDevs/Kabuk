// The profile's favourite film and song (docs/SPEC_V4.md §4.AH): what the profile function takes
// from TMDB (films) and Apple's catalogue (songs). Phones never reach either: the search, the
// pictures and the record all come through the profile function, so the catalogues see neither a
// phone's address nor who searched. Pure: parsing and paths only, the function does the fetching.

export type FavoriteKind = 'film' | 'song';

export const MEDIA_QUERY_MIN = 2;
export const MEDIA_QUERY_MAX = 60;
export const MEDIA_RESULTS_MAX = 10;
// A search is a fetch from a paid catalogue: per account at most this many in a window.
export const MEDIA_SEARCH_WINDOW_SECONDS = 60;
export const MEDIA_SEARCH_WINDOW_MAX = 15;
// The kept picture: a catalogue's JPEG, at most this big.
export const MEDIA_ART_MAX_BYTES = 400 * 1024;

export const TMDB_API = 'https://api.themoviedb.org/3';
export const TMDB_IMAGES = 'https://image.tmdb.org/t/p';
export const ITUNES_API = 'https://itunes.apple.com';

// A search result as the phone gets it: `thumb` is a small picture as a data URL (no catalogue
// address reaches the phone).
export type MediaHit = {
  id: number;
  title: string;
  // The film's year or the song's artist.
  sub: string | null;
  thumb: string | null;
};

// The record kept on the profile, taken from the catalogue (never from what the phone sent).
export type FilmRecord = {
  id: number;
  title: string;
  year: number | null;
  posterPath: string | null;
  // TMDB's genre ids (the mood's film kind, docs/SPEC_V4.md §4.AI).
  genreIds: number[];
  // The kimya's facts (§4.AI.1); only the details answer has them, a search answer gives null.
  runtime: number | null;
  rating: number | null;
  votes: number | null;
  // A Turkish film: its original language or its country of origin.
  turkish: boolean;
  // TMDB's keyword names (the details answer with append_to_response=keywords).
  keywords: string[];
};
export type SongRecord = {
  id: number;
  title: string;
  artist: string | null;
  url: string;
  artUrl: string | null;
  // Apple's primary genre name (the mood's song kind).
  genre: string | null;
  // The release year (the kimya's era, §4.AI.1).
  year: number | null;
};

const str = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() !== '' ? v.trim() : null;
const int = (v: unknown): number | null =>
  typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : null;

// A TMDB key is either the short v3 key (a query parameter) or the long read token (a header).
export function tmdbAuth(key: string): { header?: string; param?: string } {
  return key.includes('.') ? { header: `Bearer ${key}` } : { param: key };
}

export function tmdbYear(date: unknown): number | null {
  const d = str(date);
  const m = d ? /^(\d{4})-/.exec(d) : null;
  return m ? Number(m[1]) : null;
}

// A search answer names the genres by id (genre_ids), the details answer as objects (genres).
function genreIds(r: Record<string, unknown>): number[] {
  const raw = Array.isArray(r.genre_ids)
    ? r.genre_ids
    : Array.isArray(r.genres)
      ? r.genres.map((g) =>
          typeof g === 'object' && g !== null ? (g as { id?: unknown }).id : null,
        )
      : [];
  return raw.map(int).filter((id): id is number => id !== null);
}

// One film of a TMDB search or details answer; adult titles never.
export function parseTmdbFilm(raw: unknown): FilmRecord | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const id = int(r.id);
  const title = str(r.title);
  if (!id || !title || r.adult === true) return null;
  const poster = str(r.poster_path);
  return {
    id,
    title,
    year: tmdbYear(r.release_date),
    posterPath: poster && /^\/[A-Za-z0-9_-]+\.jpg$/.test(poster) ? poster : null,
    genreIds: genreIds(r),
    runtime: int(r.runtime),
    rating:
      typeof r.vote_average === 'number' && r.vote_average >= 0 && r.vote_average <= 10
        ? Math.round(r.vote_average * 10) / 10
        : null,
    votes:
      typeof r.vote_count === 'number' && Number.isSafeInteger(r.vote_count) && r.vote_count >= 0
        ? r.vote_count
        : null,
    turkish:
      r.original_language === 'tr' ||
      (Array.isArray(r.origin_country) && r.origin_country.includes('TR')),
    keywords: keywordNames(r.keywords),
  };
}

// The details answer's keywords: { keywords: [{ id, name }] }; at most 50 names.
function keywordNames(raw: unknown): string[] {
  const list = (raw as { keywords?: unknown } | null)?.keywords;
  if (!Array.isArray(list)) return [];
  return list
    .map((k) => (typeof k === 'object' && k !== null ? str((k as { name?: unknown }).name) : null))
    .filter((n): n is string => n !== null)
    .slice(0, 50);
}

export function parseTmdbSearch(raw: unknown): FilmRecord[] {
  const results = (raw as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) return [];
  return results
    .map(parseTmdbFilm)
    .filter((f): f is FilmRecord => f !== null)
    .slice(0, MEDIA_RESULTS_MAX);
}

export function tmdbImage(posterPath: string, size: 'w92' | 'w342'): string {
  return `${TMDB_IMAGES}/${size}${posterPath}`;
}

// Apple's song page: music.apple.com only, without the tracking parameter. Plain text (pure/ has
// no URL class).
const APPLE_MUSIC = /^https:\/\/music\.apple\.com\/[A-Za-z0-9_\-./%~]*(\?[A-Za-z0-9_\-.=&%]*)?$/;
export function appleMusicUrl(raw: unknown): string | null {
  const s = str(raw);
  if (!s || !APPLE_MUSIC.test(s)) return null;
  const [path, query] = s.split('?') as [string, string | undefined];
  const kept = (query ?? '').split('&').filter((p) => p !== '' && !p.startsWith('uo='));
  return kept.length > 0 ? `${path}?${kept.join('&')}` : path;
}

// Apple's artwork at another size: its URL names the size (…/100x100bb.jpg).
const APPLE_ART =
  /^(https:\/\/[a-z0-9-]+\.mzstatic\.com\/[A-Za-z0-9_\-./%]*\/)\d+x\d+bb\.(jpg|png)$/;
export function appleArt(raw: unknown, px: number): string | null {
  const s = str(raw);
  const m = s ? APPLE_ART.exec(s) : null;
  return m ? `${m[1]}${px}x${px}bb.jpg` : null;
}

// One song of an Apple search or lookup answer; explicit tracks never.
export function parseAppleSong(raw: unknown): SongRecord | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (r.wrapperType !== 'track' || r.kind !== 'song') return null;
  if (r.trackExplicitness === 'explicit') return null;
  const id = int(r.trackId);
  const title = str(r.trackName);
  const url = appleMusicUrl(r.trackViewUrl);
  if (!id || !title || !url) return null;
  return {
    id,
    title,
    artist: str(r.artistName),
    url,
    artUrl: str(r.artworkUrl100),
    genre: str(r.primaryGenreName),
    year: tmdbYear(r.releaseDate),
  };
}

export function parseAppleSearch(raw: unknown): SongRecord[] {
  const results = (raw as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) return [];
  return results
    .map(parseAppleSong)
    .filter((s): s is SongRecord => s !== null)
    .slice(0, MEDIA_RESULTS_MAX);
}

// The kept picture's path in the photo bucket: by catalogue id, nothing of the account.
export function mediaArtPath(kind: FavoriteKind, id: number): string {
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error('not an id');
  return `m/${kind === 'film' ? 'f' : 's'}${id}.jpg`;
}

export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}
