// The profile's mood (docs/SPEC_V4.md §4.AI, "kimya"): the favourite film's kind and the favourite
// song's kind make one of a hundred moods, each with its own English one-word name (the owner's
// table, 15 Aralık). The kinds come from the catalogues' genres when a favourite is picked; the
// mood is never stored, it follows from the two kinds.

export const FILM_KINDS = ['dr', 'sc', 'gr', 'km', 'rm', 'ak', 'kr', 'bk', 'an', 'bg'] as const;
export const SONG_KINDS = ['po', 'ro', 'ar', 'tu', 'rp', 'el', 'sl', 'cz', 'kl', 'in'] as const;
export type FilmKind = (typeof FILM_KINDS)[number];
export type SongKind = (typeof SONG_KINDS)[number];

// Rows: film kinds in FILM_KINDS order; columns: song kinds in SONG_KINDS order.
export const MOODS = [
  // Dram
  [
    'daydream',
    'tempest',
    'requiem',
    'exile',
    'concrete',
    'neon',
    'ember',
    'haze',
    'moonlight',
    'drifter',
  ],
  // Suç
  [
    'joker',
    'wolf',
    'rogue',
    'outlaw',
    'hustler',
    'shadow',
    'cobra',
    'baron',
    'godfather',
    'fugitive',
  ],
  // Gerilim
  [
    'mirror',
    'scorpion',
    'scar',
    'enigma',
    'ambush',
    'signal',
    'widow',
    'labyrinth',
    'checkmate',
    'owl',
  ],
  // Komedi
  [
    'confetti',
    'prankster',
    'clown',
    'acrobat',
    'parrot',
    'disco',
    'candy',
    'trickster',
    'puppet',
    'rabbit',
  ],
  // Romantik
  [
    'rose',
    'blaze',
    'heartbreak',
    'devotion',
    'graffiti',
    'aurora',
    'velvet',
    'merlot',
    'swan',
    'polaroid',
  ],
  // Aksiyon
  [
    'rocket',
    'gladiator',
    'saber',
    'raider',
    'boxer',
    'turbo',
    'panther',
    'agent',
    'samurai',
    'rider',
  ],
  // Korku
  [
    'zombie',
    'bat',
    'banshee',
    'nightmare',
    'skull',
    'virus',
    'witch',
    'raven',
    'phantom',
    'werewolf',
  ],
  // Bilimkurgu
  [
    'galaxy',
    'meteor',
    'eclipse',
    'nomad',
    'cyborg',
    'laser',
    'nebula',
    'astronaut',
    'orbit',
    'alien',
  ],
  // Animasyon
  [
    'rainbow',
    'dragon',
    'sparrow',
    'fable',
    'raccoon',
    'pixel',
    'teddy',
    'fox',
    'ballerina',
    'kite',
  ],
  // Belgesel
  [
    'flash',
    'volcano',
    'cassette',
    'caravan',
    'reporter',
    'satellite',
    'lighthouse',
    'gramophone',
    'compass',
    'atlas',
  ],
] as const;
export type Mood = (typeof MOODS)[number][number];

export function moodOf(film: FilmKind, song: SongKind): Mood {
  return MOODS[FILM_KINDS.indexOf(film)]?.[SONG_KINDS.indexOf(song)] ?? 'daydream';
}

export function isFilmKind(v: unknown): v is FilmKind {
  return typeof v === 'string' && (FILM_KINDS as readonly string[]).includes(v);
}
export function isSongKind(v: unknown): v is SongKind {
  return typeof v === 'string' && (SONG_KINDS as readonly string[]).includes(v);
}

// TMDB's movie genres (ids are stable across languages). A film has several; the most telling one
// wins, in this order: animation and documentary say most about a film, drama least.
const FILM_GENRE_ORDER: [number[], FilmKind][] = [
  [[16], 'an'], // Animation
  [[99], 'bg'], // Documentary
  [[27], 'kr'], // Horror
  [[878, 14], 'bk'], // Science Fiction, Fantasy
  [[80], 'sc'], // Crime
  [[10749], 'rm'], // Romance
  [[35], 'km'], // Comedy
  [[53, 9648], 'gr'], // Thriller, Mystery
  [[28, 12, 10752, 37], 'ak'], // Action, Adventure, War, Western
  [[10751], 'an'], // Family
  [[36, 10402], 'bg'], // History, Music
];

// A film without any of these (only Drama, TV Movie, or none) is Dram.
export function filmKindOf(genreIds: readonly number[]): FilmKind {
  for (const [ids, kind] of FILM_GENRE_ORDER) {
    if (ids.some((id) => genreIds.includes(id))) return kind;
  }
  return 'dr';
}

// Apple's primary genre name for a song (English or Turkish, the TR store). Checked in this order;
// a song none of these name is Pop.
const SONG_GENRE_ORDER: [RegExp, SongKind][] = [
  [/arabesk|arabesque/, 'ar'],
  [/halk|folk|türkü|turku/, 'tu'],
  [/hip.?hop|rap/, 'rp'],
  [/electro|elektro|dance|house|techno|trance/, 'el'],
  [/r&b|soul|funk|gospel/, 'sl'],
  [/jazz|caz|blues/, 'cz'],
  [/classic|klasik|sanat|soundtrack|film|opera|instrumental|enstrümantal/, 'kl'],
  [/altern|indie/, 'in'],
  [/rock|metal|punk|grunge/, 'ro'],
];

export function songKindOf(primaryGenre: string | null): SongKind {
  const g = (primaryGenre ?? '').toLocaleLowerCase('tr');
  for (const [re, kind] of SONG_GENRE_ORDER) if (re.test(g)) return kind;
  return 'po';
}

// The mood's colour: each picture's dominant colour, mixed like paint (docs/SPEC_V4.md §4.AI).
export type Rgb = [number, number, number];

function hsv([r, g, b]: Rgb): { h: number; s: number; v: number } {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max / 255 };
}

// Pixels as RGBA bytes (a small copy of the picture): weighted by how coloured and how bright each
// is, binned by hue (20°); the fullest bin's weighted mean. A grey picture gives its mean.
export function dominantColor(rgba: Uint8Array | Uint8ClampedArray): Rgb {
  const bins = Array.from({ length: 18 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  let all = { n: 0, r: 0, g: 0, b: 0 };
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const px: Rgb = [rgba[i] ?? 0, rgba[i + 1] ?? 0, rgba[i + 2] ?? 0];
    if ((rgba[i + 3] ?? 0) < 128) continue;
    all = { n: all.n + 1, r: all.r + px[0], g: all.g + px[1], b: all.b + px[2] };
    const { h, s, v } = hsv(px);
    const w = s * v;
    if (w < 0.12) continue;
    const bin = bins[Math.min(17, Math.floor(h / 20))];
    if (!bin) continue;
    bin.w += w;
    bin.r += px[0] * w;
    bin.g += px[1] * w;
    bin.b += px[2] * w;
  }
  const top = bins.reduce((a, b) => (b.w > a.w ? b : a));
  if (top.w > 0) return [top.r / top.w, top.g / top.w, top.b / top.w].map(Math.round) as Rgb;
  if (all.n === 0) return [128, 128, 128];
  return [all.r / all.n, all.g / all.n, all.b / all.n].map(Math.round) as Rgb;
}

function hsl([r, g, b]: Rgb): { h: number; s: number; l: number } {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { h: hsv([r, g, b]).h, s, l };
}

function fromHsl(h: number, s: number, l: number): Rgb {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  return [r + m, g + m, b + m].map((v) => Math.round(v * 255)) as Rgb;
}

// Paint-like: the channels' geometric mean (two paints darken and meet), then lifted to a glow:
// its own hue, the fuller of the two colours' saturation a little more (at most 0.85), lightness
// 0.62.
// "#RRGGBB" → Rgb, and an Rgb with an alpha as CSS.
export function fromHex(c: string): Rgb {
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
}
export function withAlpha([r, g, b]: Rgb, a: number): string {
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export function mixColor(a: Rgb, b: Rgb): Rgb {
  const mixed = [0, 1, 2].map((i) => Math.round(Math.sqrt((a[i] ?? 0) * (b[i] ?? 0)))) as Rgb;
  const s = Math.min(0.85, Math.max(hsl(a).s, hsl(b).s) * 1.15);
  return fromHsl(hsl(mixed).h, s, 0.62);
}

export function hex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}
