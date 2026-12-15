// The favourite film and song (docs/SPEC_V4.md §4.AH; tuval profilfilm: YonKose "Yön D", Duzenle,
// FilmSec; 390 × 844). Heights, corners and type are the shared base's (docs/decisions/temel.md):
// the board's 9 px kicker is the scale's 10, its 11/13 name the 11 line.

// The favourite film is off for now (the owner's call, 14 Aralık): TMDB anahtarı gelince açılır,
// docs/SPEC_V4.md §4.AH. Off: no film row in Profili düzenle, no film poster on a profile (the song
// alone, Yön D still), no TMDB line in Ayarlar.
export const FAVORITE_FILM_ON = false;

export const FAVORITES = {
  // Yön D: with a favourite the photo moves to the left, 20 from the edge, the name and the bio
  // under it, left-aligned and full width; the two posters at the right, side by side.
  side: 20,
  // A poster 70 × 106 (the board's 152 row less its 12 gap, halved), 16 round, a 1.5 white edge;
  // its top 4 under the photo's. At its foot a strip darkening down, 18 over its words and 7 in,
  // the kind (capitals) over the name, 1 apart.
  poster: {
    width: 70,
    height: 106,
    radius: 16,
    edge: 1.5,
    gap: 12,
    top: 4,
    padX: 7,
    padTop: 18,
    padBottom: 7,
    nameTop: 1,
    nameLines: 3,
  },
  // Profili düzenle's "Sevdiklerin": the rows 60 high, the picture 30 × 45 (a song's 30 square),
  // 6 round, 12 before the words; the empty one in a dashed 1.5 line, its plus 14.
  row: { minHeight: 60, padY: 8, padLeft: 10, padRight: 6, gap: 12, thumbW: 30, thumbH: 45 },
  rowThumbRadius: 6,
  rowDash: 1.5,
  rowPlus: 14,
  // The picking sheet (FilmSec): a result's picture 40 × 60 (a song's 48 square), 6 round, 14
  // before the words, the row 10 above and under; the source line 14 over the sheet's foot.
  hit: { padY: 10, gap: 14, thumbW: 40, thumbH: 60, songThumb: 48, subTop: 2 },
  hitThumbRadius: 6,
  sourceTop: 14,
  // The sheet reaches this far from the screen's top whatever its results (Masa kur's 96).
  sheetTop: 96,
  // The search waits this long after the last letter (FilmSec: 300 ms).
  searchDelayMs: 300,
  light: {
    edge: 'rgba(255, 255, 255, 0.7)',
    // The poster's ground until (or without) its picture.
    fill: 'linear-gradient(160deg, #56688C 0%, #2A3448 100%)',
    songFill: 'linear-gradient(160deg, #E08A56 0%, #8C3E22 100%)',
    strip: 'linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.55) 100%)',
    kicker: 'rgba(255, 255, 255, 0.75)',
    name: '#FFFFFF',
    shadow: '0px 8px 16px rgba(3, 27, 11, 0.22)',
    thumbFill: 'rgba(3, 27, 11, 0.08)',
    rowEdge: 'rgba(3, 27, 11, 0.10)',
    rowLine: 'rgba(3, 27, 11, 0.07)',
    dash: 'rgba(3, 27, 11, 0.25)',
    pick: '#0B783D',
  },
  dark: {
    edge: 'rgba(255, 255, 255, 0.35)',
    fill: 'linear-gradient(160deg, #3A4866 0%, #1C2433 100%)',
    songFill: 'linear-gradient(160deg, #A8603A 0%, #5E2914 100%)',
    strip: 'linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.6) 100%)',
    kicker: 'rgba(255, 255, 255, 0.75)',
    name: '#FFFFFF',
    shadow: '0px 8px 16px rgba(0, 0, 0, 0.4)',
    thumbFill: 'rgba(255, 255, 255, 0.08)',
    rowEdge: 'rgba(255, 255, 255, 0.08)',
    rowLine: 'rgba(255, 255, 255, 0.06)',
    dash: 'rgba(255, 255, 255, 0.25)',
    pick: '#93EBB9',
  },
} as const;
