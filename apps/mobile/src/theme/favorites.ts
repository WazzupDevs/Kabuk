// The favourite film and song (docs/SPEC_V4.md §4.AH; tuval profilfilm: YonKose "Yön D", Duzenle,
// FilmSec; 390 × 844). Heights, corners and type are the shared base's (docs/decisions/temel.md):
// the board's 9 px kicker is the scale's 10, its 11/13 name the 11 line.

// The favourite film is on (the owner's call, 15 Aralık; off from 14 Aralık, docs/SPEC_V4.md
// §4.AH). Off would mean no film row in Profili düzenle, no film poster on a profile (the song
// alone, Yön D still) and no TMDB line in Ayarlar.
export const FAVORITE_FILM_ON = true;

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
  // The mood's bridge (§4.AI; tuval KimyaKopru, KimyaIsik; the owner's pick, 15 Aralık: in the
  // posters' place). Drawn on the board's 312 × 200 and shrunk to the photo's height; the icon
  // and the type keep their own sizes. Each picture is laid three times, ever sharper and
  // narrower, so the two melt into each other at the neck.
  bridge: {
    boardW: 312,
    boardH: 200,
    // Room kept between the photo and the bridge when the screen is narrow.
    besidePhoto: 16,
    // The pinched shape on the board.
    shape:
      'M24 0 H112 C138 0 144 26 156 26 C168 26 174 0 200 0 H288 Q312 0 312 24 V176 Q312 200 288 200 H200 C174 200 168 174 156 174 C144 174 138 200 112 200 H24 Q0 200 0 176 V24 Q0 0 24 0 Z',
    // Each picture's band (board units): the film from the left edge, the song to the right one.
    picW: 206,
    songX: 106,
    // How strongly the neck takes the mixed colour's hue, glows in it, and how dark the feet get
    // (kimyaShader; the blur's levels are there too).
    mix: { tint: 0.85, glow: 0.75, shade: 0.6 },
    // The pictures stay as they are on their own sides; at the neck they bend with the shape's
    // edges (the owner's call): the dip's half width and depth on the board, deepened by bend.
    neck: { w: 44, d: 26, bend: 1.8 },
    halo: { x: 96, y: 30, w: 120, h: 140, blur: 34, opacity: 0.45 },
    shadow: { dy: 14, blur: 22 },
    strip: 84,
    // App sizes: the icon in the middle of the neck, the titles at the feet (the name on the
    // person's name's line: KimyaBridge).
    icon: 32,
    glowNear: 0.5,
    glowFar: 2,
    titleIn: 7,
    titleW: 64,
    titleLines: 3,
    // Room round the canvas for the shadow and the halo.
    pad: 44,
  },
  // The shape laid under the picture and the icon's cut (any opaque colour), the icon's white.
  ink: {
    solid: '#000000',
    glyph: '#FFFFFF',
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
    // The bridge: its dark ground, the picture's stand-in colour until it comes, the feet's strip,
    // the shadow.
    bridgeGround: '#141414',
    bridgeFilm: '#56688C',
    bridgeSong: '#E08A56',
    bridgeStrip: 'rgba(0, 0, 0, 0.6)',
    bridgeShadow: 'rgba(3, 27, 11, 0.22)',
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
    // The bridge: its dark ground, the picture's stand-in colour until it comes, the feet's strip,
    // the shadow.
    bridgeGround: '#141414',
    bridgeFilm: '#56688C',
    bridgeSong: '#E08A56',
    bridgeStrip: 'rgba(0, 0, 0, 0.6)',
    bridgeShadow: 'rgba(0, 0, 0, 0.45)',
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
