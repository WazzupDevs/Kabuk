import { describe, expect, it } from 'vitest';

import {
  appleArt,
  appleMusicUrl,
  isJpeg,
  mediaArtPath,
  MEDIA_RESULTS_MAX,
  parseAppleSearch,
  parseAppleSong,
  parseTmdbFilm,
  parseTmdbSearch,
  tmdbAuth,
  tmdbImage,
  tmdbYear,
} from './favorites.ts';

const song = {
  wrapperType: 'track',
  kind: 'song',
  trackId: 1440857781,
  trackName: 'Şarkı',
  artistName: 'Sanatçı',
  trackExplicitness: 'notExplicit',
  trackViewUrl: 'https://music.apple.com/tr/album/x/1440857000?i=1440857781&uo=4',
  artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Music/v4/ab/cd/source/100x100bb.jpg',
  primaryGenreName: 'Halk',
  releaseDate: '2009-05-01T07:00:00Z',
};

describe('favourite film (TMDB)', () => {
  it('takes the id, title, year and poster; never an adult title', () => {
    expect(
      parseTmdbFilm({
        id: 603,
        title: 'Matrix',
        release_date: '1999-03-30',
        poster_path: '/a1B_c.jpg',
        genres: [{ id: 28 }, { id: 878 }],
      }),
    ).toEqual({
      id: 603,
      title: 'Matrix',
      year: 1999,
      posterPath: '/a1B_c.jpg',
      genreIds: [28, 878],
      runtime: null,
      rating: null,
      votes: null,
      turkish: false,
      keywords: [],
    });
    expect(parseTmdbFilm({ id: 3, title: 'Z', genre_ids: [18, 80, 'x'] })?.genreIds).toEqual([
      18, 80,
    ]);
    expect(parseTmdbFilm({ id: 1, title: 'X', adult: true })).toBeNull();
    expect(parseTmdbFilm({ id: 1, title: '  ' })).toBeNull();
    expect(parseTmdbFilm({ id: -1, title: 'X' })).toBeNull();
    // A poster path that is not TMDB's own shape is dropped.
    expect(parseTmdbFilm({ id: 2, title: 'Y', poster_path: '/../x.jpg' })?.posterPath).toBeNull();
    expect(tmdbYear('')).toBeNull();
  });

  it('takes the kimya facts from the details answer', () => {
    const film = parseTmdbFilm({
      id: 769,
      title: 'GoodFellas',
      runtime: 145,
      vote_average: 8.456,
      vote_count: 13000,
      original_language: 'en',
      origin_country: ['US'],
      keywords: { keywords: [{ id: 1, name: 'mafia' }, { id: 2, name: 'friendship' }, { id: 3 }] },
    });
    expect(film).toMatchObject({
      runtime: 145,
      rating: 8.5,
      votes: 13000,
      turkish: false,
      keywords: ['mafia', 'friendship'],
    });
    expect(parseTmdbFilm({ id: 1, title: 'X', origin_country: ['TR'] })?.turkish).toBe(true);
    expect(parseTmdbFilm({ id: 1, title: 'X', original_language: 'tr' })?.turkish).toBe(true);
    expect(parseTmdbFilm({ id: 1, title: 'X', vote_average: 11 })?.rating).toBeNull();
  });

  it('lists at most ten', () => {
    const results = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, title: `F${i}` }));
    expect(parseTmdbSearch({ results })).toHaveLength(MEDIA_RESULTS_MAX);
    expect(parseTmdbSearch(null)).toEqual([]);
  });

  it('sends the key as TMDB wants it', () => {
    expect(tmdbAuth('abc123')).toEqual({ param: 'abc123' });
    expect(tmdbAuth('eyJ.a.b')).toEqual({ header: 'Bearer eyJ.a.b' });
    expect(tmdbImage('/p.jpg', 'w342')).toBe('https://image.tmdb.org/t/p/w342/p.jpg');
  });
});

describe('favourite song (Apple)', () => {
  it('takes a clean song; never an explicit one', () => {
    expect(parseAppleSong(song)).toEqual({
      id: 1440857781,
      title: 'Şarkı',
      artist: 'Sanatçı',
      url: 'https://music.apple.com/tr/album/x/1440857000?i=1440857781',
      artUrl: song.artworkUrl100,
      genre: 'Halk',
      year: 2009,
    });
    expect(parseAppleSong({ ...song, trackExplicitness: 'explicit' })).toBeNull();
    expect(parseAppleSong({ ...song, kind: 'music-video' })).toBeNull();
    expect(parseAppleSearch({ results: [song, { wrapperType: 'artist' }] })).toHaveLength(1);
  });

  it('links to Apple Music only', () => {
    expect(appleMusicUrl('https://evil.example/x')).toBeNull();
    expect(appleMusicUrl('http://music.apple.com/x')).toBeNull();
    expect(appleMusicUrl('not a url')).toBeNull();
    expect(parseAppleSong({ ...song, trackViewUrl: 'https://itunes.apple.com/x' })).toBeNull();
  });

  it('asks Apple for the artwork at another size, from its own hosts only', () => {
    expect(appleArt(song.artworkUrl100, 600)).toBe(
      'https://is1-ssl.mzstatic.com/image/thumb/Music/v4/ab/cd/source/600x600bb.jpg',
    );
    expect(appleArt('https://evil.example/100x100bb.jpg', 600)).toBeNull();
    expect(appleArt('https://is1-ssl.mzstatic.com/x.jpg', 600)).toBeNull();
  });
});

describe('kept pictures', () => {
  it('are kept by catalogue id, nothing of the account', () => {
    expect(mediaArtPath('film', 603)).toBe('m/f603.jpg');
    expect(mediaArtPath('song', 1440857781)).toBe('m/s1440857781.jpg');
    expect(() => mediaArtPath('film', 0)).toThrow();
  });

  it('are JPEGs', () => {
    expect(isJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(isJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
  });
});
