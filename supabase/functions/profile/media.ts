// The favourite film and song's catalogues (docs/SPEC_V4.md §4.AH): TMDB and Apple, reached only
// from here. The search's small pictures go to the phone as data URLs and the kept picture is
// copied into the photo bucket by catalogue id, so no phone ever loads from either catalogue.
import type { Db as SupabaseClient } from '../_shared/auth.ts';
import type { Favorites } from '../_shared/pure/api/profile.ts';
import type { Database } from '../_shared/pure/database.ts';
import { AppError } from '../_shared/pure/errors.ts';
import {
  appleArt,
  type FavoriteKind,
  type FilmRecord,
  isJpeg,
  ITUNES_API,
  MEDIA_ART_MAX_BYTES,
  mediaArtPath,
  type MediaHit,
  parseAppleSearch,
  parseAppleSong,
  parseTmdbFilm,
  parseTmdbSearch,
  type SongRecord,
  TMDB_API,
  tmdbAuth,
  tmdbImage,
} from '../_shared/pure/favorites.ts';
import { ageOn, istanbulToday, parseIsoDate } from '../_shared/pure/age.ts';
import { filmKindOf, isFilmKind, isSongKind, songKindOf } from '../_shared/pure/kimya.ts';
import {
  isTheme,
  isTrait,
  isTurkishSong,
  type KimyaFacts,
  type KimyaView,
  kimyaView,
  themeOf,
} from '../_shared/pure/kimyaName.ts';
import { PHOTO_BUCKET, PHOTO_URL_SECONDS } from '../_shared/pure/profile.ts';
import { reachablePhotoUrl } from '../_shared/photos.ts';

type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

const TIMEOUT_MS = 5000;

function dataUrl(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return `data:image/jpeg;base64,${btoa(bin)}`;
}
// Local tests point these at a stand-in (supabase/tests); hosted projects use the real ones.
const tmdbBase = () => Deno.env.get('TMDB_BASE_URL') ?? TMDB_API;
const itunesBase = () => Deno.env.get('ITUNES_BASE_URL') ?? ITUNES_API;

function unavailable(): AppError {
  return new AppError('media_unavailable', 'The catalogue cannot be reached now.');
}

async function getJson(url: URL, headers: Record<string, string> = {}): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw unavailable();
  }
  if (res.status === 404) return null;
  if (!res.ok) {
    await res.body?.cancel();
    throw unavailable();
  }
  try {
    return await res.json();
  } catch {
    throw unavailable();
  }
}

async function getImage(url: string): Promise<Uint8Array | null> {
  try {
    const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
    const declared = Number(res.headers.get('content-length') ?? '0');
    if (!res.ok || !res.body || declared > MEDIA_ART_MAX_BYTES) {
      await res.body?.cancel();
      return null;
    }
    // Read only up to the limit: a body past it is dropped mid-way.
    const parts: Uint8Array[] = [];
    let size = 0;
    for await (const part of res.body) {
      size += part.length;
      if (size > MEDIA_ART_MAX_BYTES) return null;
      parts.push(part);
    }
    const bytes = new Uint8Array(size);
    let at = 0;
    for (const part of parts) {
      bytes.set(part, at);
      at += part.length;
    }
    return isJpeg(bytes) ? bytes : null;
  } catch {
    return null;
  }
}

function tmdb(path: string, params: Record<string, string>): Promise<unknown> {
  const key = Deno.env.get('TMDB_API_KEY');
  if (!key) throw unavailable();
  const url = new URL(`${tmdbBase()}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const auth = tmdbAuth(key);
  if (auth.param) url.searchParams.set('api_key', auth.param);
  return getJson(url, auth.header ? { Authorization: auth.header } : {});
}

function itunes(path: string, params: Record<string, string>): Promise<unknown> {
  const url = new URL(`${itunesBase()}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return getJson(url);
}

// Film names and posters in English, whatever the phone's language (owner, 17 Dec 2026): the
// search still finds a film by its Turkish name (TMDB searches translated titles too).
const TMDB_LANGUAGE = 'en-US';

async function searchFilms(q: string): Promise<FilmRecord[]> {
  return parseTmdbSearch(
    await tmdb('/search/movie', { query: q, language: TMDB_LANGUAGE, include_adult: 'false' }),
  );
}

async function searchSongs(q: string): Promise<SongRecord[]> {
  return parseAppleSearch(
    await itunes('/search', {
      term: q,
      media: 'music',
      entity: 'song',
      country: 'TR',
      explicit: 'No',
      limit: '25',
    }),
  );
}

// The same search again within a few minutes is answered from here (the catalogues limit how
// often our servers may ask; Apple's is shared by every account).
const CACHE_MS = 5 * 60 * 1000;
const CACHE_MAX = 200;
const cache = new Map<string, { at: number; hits: MediaHit[] }>();

export async function searchMedia(kind: FavoriteKind, q: string): Promise<MediaHit[]> {
  const key = `${kind}:${q.toLocaleLowerCase('tr')}`;
  const kept = cache.get(key);
  if (kept && Date.now() - kept.at < CACHE_MS) return kept.hits;
  const hits = await fetchHits(kind, q);
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(key, { at: Date.now(), hits });
  return hits;
}

async function fetchHits(kind: FavoriteKind, q: string): Promise<MediaHit[]> {
  if (kind === 'film') {
    const films = await searchFilms(q);
    return await Promise.all(
      films.map(async (f) => {
        const bytes = f.posterPath ? await getImage(tmdbImage(f.posterPath, 'w92')) : null;
        return {
          id: f.id,
          title: f.title,
          sub: f.year ? String(f.year) : null,
          thumb: bytes ? dataUrl(bytes) : null,
        };
      }),
    );
  }
  const songs = await searchSongs(q);
  return await Promise.all(
    songs.map(async (s) => {
      const art = appleArt(s.artUrl, 120);
      const bytes = art ? await getImage(art) : null;
      return { id: s.id, title: s.title, sub: s.artist, thumb: bytes ? dataUrl(bytes) : null };
    }),
  );
}

// Copies the picture into the bucket once (the same film on many profiles is one file); null when
// the catalogue has none or it cannot be fetched now.
async function keepArt(
  db: SupabaseClient,
  kind: FavoriteKind,
  id: number,
  source: string | null,
  // A pick writes its picture again: a film's kept poster may be an older (Turkish) one.
  fresh = false,
): Promise<string | null> {
  if (!source) return null;
  const path = mediaArtPath(kind, id);
  const bucket = db.storage.from(PHOTO_BUCKET);
  const kept = async () => {
    const existing = await bucket.list('m', { search: path.slice(2), limit: 1 });
    return !existing.error && existing.data.some((o) => o.name === path.slice(2));
  };
  if (!fresh && (await kept())) return path;
  const bytes = await getImage(source);
  // A fresh pick whose download fails keeps the picture already there.
  if (!bytes) return fresh && (await kept()) ? path : null;
  const up = await bucket.upload(path, bytes, { contentType: 'image/jpeg', upsert: true });
  if (up.error) throw new Error(`storage upload failed (${up.error.message})`);
  return path;
}

// The kept picture of a favourite nobody has any more is removed (by catalogue id, shared by every
// account that picks the same film or song). A pick that lands meanwhile is caught on either side:
// the remover counts again after removing and keeps the picture again from the catalogue, and the
// picker checks its picture after its own update (ensureArt).
export async function dropUnusedArt(db: SupabaseClient, path: string | null): Promise<void> {
  if (!path) return;
  const users = () =>
    db
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq(path.startsWith('m/f') ? 'fav_film_poster_path' : 'fav_song_art_path', path);
  const before = await users();
  if (before.error || before.count !== 0) return;
  await db.storage.from(PHOTO_BUCKET).remove([path]);
  const after = await users();
  if (!after.error && after.count !== 0) await keepAgain(db, path);
}

// The picture at its path exists, or is kept again from the catalogue.
export async function ensureArt(db: SupabaseClient, path: string | null): Promise<void> {
  if (!path || (await artExists(db, path))) return;
  await keepAgain(db, path);
}

async function artExists(db: SupabaseClient, path: string): Promise<boolean> {
  const name = path.slice(2);
  const { data, error } = await db.storage.from(PHOTO_BUCKET).list('m', { search: name, limit: 1 });
  return !error && data.some((o) => o.name === name);
}

// The path names the catalogue record (m/f<id>.jpg, m/s<id>.jpg): fetched again, its picture kept.
async function keepAgain(db: SupabaseClient, path: string): Promise<void> {
  const m = /^m\/([fs])(\d+)\.jpg$/.exec(path);
  if (!m) return;
  try {
    await favoriteColumns(db, m[1] === 'f' ? 'film' : 'song', Number(m[2]));
  } catch {
    // The catalogue is out of reach: the picture comes back at the next pick.
  }
}

// The columns for the favourite, from the catalogue's own record.
export async function favoriteColumns(
  db: SupabaseClient,
  kind: FavoriteKind,
  id: number,
  // Only a person's pick (set-favorite) writes the film's poster again.
  fresh = false,
): Promise<ProfileUpdate> {
  if (kind === 'film') {
    const film = parseTmdbFilm(
      await tmdb(`/movie/${id}`, { language: TMDB_LANGUAGE, append_to_response: 'keywords' }),
    );
    if (!film || film.id !== id) throw new AppError('not_found', 'No such film.');
    const poster = await keepArt(
      db,
      'film',
      id,
      film.posterPath ? tmdbImage(film.posterPath, 'w342') : null,
      fresh,
    );
    return {
      fav_film_id: film.id,
      fav_film_title: film.title,
      fav_film_year: film.year,
      fav_film_poster_path: poster,
      fav_film_kind: filmKindOf(film.genreIds),
      fav_film_runtime: film.runtime,
      fav_film_rating: film.rating,
      fav_film_votes: film.votes,
      fav_film_native: film.turkish,
      fav_film_theme: themeOf(film.keywords),
    };
  }
  const answer = (await itunes('/lookup', { id: String(id), country: 'TR', entity: 'song' })) as {
    results?: unknown[];
  } | null;
  const song = (answer?.results ?? []).map(parseAppleSong).find((s) => s?.id === id) ?? null;
  if (!song) throw new AppError('not_found', 'No such song.');
  const art = await keepArt(db, 'song', id, appleArt(song.artUrl, 600));
  return {
    fav_song_id: song.id,
    fav_song_title: song.title,
    fav_song_artist: song.artist,
    fav_song_art_path: art,
    fav_song_url: song.url,
    fav_song_kind: songKindOf(song.genre),
    fav_song_year: song.year,
    fav_song_native: isTurkishSong(song.title, song.artist, song.genre),
  };
}

export function clearedColumns(kind: FavoriteKind): ProfileUpdate {
  return kind === 'film'
    ? {
        fav_film_id: null,
        fav_film_title: null,
        fav_film_year: null,
        fav_film_poster_path: null,
        fav_film_kind: null,
        fav_film_runtime: null,
        fav_film_rating: null,
        fav_film_votes: null,
        fav_film_native: null,
        fav_film_theme: null,
      }
    : {
        fav_song_id: null,
        fav_song_title: null,
        fav_song_artist: null,
        fav_song_art_path: null,
        fav_song_url: null,
        fav_song_kind: null,
        fav_song_year: null,
        fav_song_native: null,
      };
}

// With what the kimya is worked out from (§4.AI.1): the birth date and the test's sides stay on
// the server, only the kimya's view goes out.
export const FAVORITE_COLUMNS =
  'fav_film_title, fav_film_year, fav_film_poster_path, fav_film_kind, fav_song_title, fav_song_artist, fav_song_art_path, fav_song_url, fav_song_kind, fav_film_runtime, fav_film_rating, fav_film_votes, fav_film_native, fav_film_theme, fav_song_year, fav_song_native';

// Read with the favourites only to work the kimya out; neither goes out as such.
export const KIMYA_PRIVATE_COLUMNS = 'kimya_traits, birth_date';

type FavoriteRow = {
  fav_film_title: string | null;
  fav_film_year: number | null;
  fav_film_poster_path: string | null;
  fav_film_kind: string | null;
  fav_song_title: string | null;
  fav_song_artist: string | null;
  fav_song_art_path: string | null;
  fav_song_url: string | null;
  fav_song_kind: string | null;
  fav_film_runtime: number | null;
  fav_film_rating: number | null;
  fav_film_votes: number | null;
  fav_film_native: boolean | null;
  fav_film_theme: string | null;
  fav_song_year: number | null;
  fav_song_native: boolean | null;
  kimya_traits: string[] | null;
  birth_date: string | null;
};

// The facts a kimya needs: both favourites with their kinds; otherwise none.
export function kimyaFactsOf(row: FavoriteRow): KimyaFacts | null {
  if (!row.fav_film_title || !row.fav_song_title) return null;
  if (!isFilmKind(row.fav_film_kind) || !isSongKind(row.fav_song_kind)) return null;
  const born = row.birth_date ? parseIsoDate(row.birth_date) : null;
  return {
    filmKind: row.fav_film_kind,
    songKind: row.fav_song_kind,
    filmYear: row.fav_film_year,
    songYear: row.fav_song_year,
    filmRuntime: row.fav_film_runtime,
    filmRating: row.fav_film_rating === null ? null : Number(row.fav_film_rating),
    filmVotes: row.fav_film_votes,
    filmNative: row.fav_film_native === true,
    songNative: row.fav_song_native === true,
    filmTheme: isTheme(row.fav_film_theme) ? row.fav_film_theme : null,
    age: born ? ageOn(born, istanbulToday(new Date())) : null,
    traits: (row.kimya_traits ?? []).filter(isTrait),
  };
}

export function currentYear(): number {
  return istanbulToday(new Date()).year;
}

async function signed(db: SupabaseClient, path: string | null): Promise<string | null> {
  if (!path) return null;
  const s = await db.storage.from(PHOTO_BUCKET).createSignedUrl(path, PHOTO_URL_SECONDS);
  if (s.error) return null;
  return reachablePhotoUrl(s.data.signedUrl);
}

export async function favoritesOf(db: SupabaseClient, row: FavoriteRow): Promise<Favorites> {
  const [posterUrl, artUrl] = await Promise.all([
    signed(db, row.fav_film_poster_path),
    signed(db, row.fav_song_art_path),
  ]);
  return {
    film: row.fav_film_title
      ? {
          title: row.fav_film_title,
          year: row.fav_film_year,
          posterUrl,
          kind: isFilmKind(row.fav_film_kind) ? row.fav_film_kind : null,
        }
      : null,
    song:
      row.fav_song_title && row.fav_song_url
        ? {
            title: row.fav_song_title,
            artist: row.fav_song_artist,
            artUrl,
            url: row.fav_song_url,
            kind: isSongKind(row.fav_song_kind) ? row.fav_song_kind : null,
          }
        : null,
    kimya: kimyaOf(row),
  };
}

function kimyaOf(row: FavoriteRow): KimyaView | null {
  const facts = kimyaFactsOf(row);
  return facts ? kimyaView(facts, currentYear()) : null;
}
