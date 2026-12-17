// The kimya's two-word name, its signature and two friends' chemistry (docs/SPEC_V4.md §4.AI.1,
// docs/decisions/kimya-derin.md; the owner's call, 17 Aralık). The name is "Tone Essence": the
// essence is the mood of the two kinds (kimya.ts → moodOf), the tone comes from the facts the
// catalogues give when a favourite is picked, from the person's age and from their answers to the
// test. Nothing of it is stored: the server works it out on every read, from columns only the
// profile function writes. Gender, place, venue, capsule, nick and kanki izleri never enter it.
import { type FilmKind, type Mood, moodOf, type SongKind } from './kimya.ts';

// The test's ten sides (content/kimya-sorular.json → traits).
export const TRAITS = [
  'adventure',
  'mystery',
  'chaos',
  'ease',
  'night',
  'warmth',
  'melancholy',
  'ambition',
  'dream',
  'solitude',
] as const;
export type Trait = (typeof TRAITS)[number];

export function isTrait(v: unknown): v is Trait {
  return typeof v === 'string' && (TRAITS as readonly string[]).includes(v);
}

// The film's theme, from TMDB's keywords (stored as its key when the film is picked).
export const THEMES = [
  'crimson',
  'tender',
  'loyal',
  'lonely',
  'midnight',
  'wandering',
  'chrome',
  'lucid',
  'warm',
  'ashen',
] as const;
export type Theme = (typeof THEMES)[number];

export function isTheme(v: unknown): v is Theme {
  return typeof v === 'string' && (THEMES as readonly string[]).includes(v);
}

// Each theme's keyword patterns (TMDB's English keyword names).
const THEME_WORDS: [Theme, RegExp][] = [
  ['crimson', /revenge|vengeance|murder|serial killer|assassin|blood/],
  ['tender', /\blove\b|romance|falling in love|first love|lovers|love affair/],
  ['loyal', /friendship|best friend|loyalty|brotherhood|buddy|camaraderie/],
  ['lonely', /loneliness|isolation|solitude|alone|outcast|recluse/],
  ['midnight', /\bnight\b|nightlife|insomnia|nocturnal|after hours|night club/],
  ['wandering', /road trip|road movie|journey|travel|quest|wanderlust|on the road/],
  ['chrome', /future|dystopia|artificial intelligence|robot|cyberpunk|android|space travel/],
  ['lucid', /dream|surreal|hallucination|subconscious|memory|time loop|alternate reality/],
  ['warm', /family|father son|mother daughter|childhood|siblings|home|parenthood/],
  ['ashen', /grief|death of|mourning|loss of|funeral|terminal illness|bereavement/],
];

// The theme the most keywords name; a tie goes to the earlier theme; none, null.
export function themeOf(keywords: readonly string[]): Theme | null {
  let best: Theme | null = null;
  let bestHits = 0;
  for (const [theme, re] of THEME_WORDS) {
    const hits = keywords.filter((k) => re.test(k.toLocaleLowerCase('en'))).length;
    if (hits > bestHits) {
      best = theme;
      bestHits = hits;
    }
  }
  return best;
}

// The tones as the name writes them: the themes, the film's standing, Native, the eras and the
// age's two. "Old Soul" is one tone written in two words.
export const TONES = {
  timeless: 'Timeless',
  crimson: 'Crimson',
  tender: 'Tender',
  loyal: 'Loyal',
  lonely: 'Lonely',
  midnight: 'Midnight',
  wandering: 'Wandering',
  chrome: 'Chrome',
  lucid: 'Lucid',
  warm: 'Warm',
  ashen: 'Ashen',
  legendary: 'Legendary',
  hidden: 'Hidden',
  epic: 'Epic',
  native: 'Native',
  fresh: 'Fresh',
  digital: 'Digital',
  electric: 'Electric',
  retro: 'Retro',
  vintage: 'Vintage',
  nostalgic: 'Nostalgic',
  oldsoul: 'Old Soul',
} as const;
export type Tone = keyof typeof TONES;

export function isTone(v: unknown): v is Tone {
  return typeof v === 'string' && Object.hasOwn(TONES, v);
}

// The test's side leans the tone: each side's own.
const TRAIT_TONE: Record<Trait, Tone> = {
  adventure: 'wandering',
  mystery: 'midnight',
  chaos: 'electric',
  ease: 'warm',
  night: 'midnight',
  warmth: 'tender',
  melancholy: 'ashen',
  ambition: 'epic',
  dream: 'lucid',
  solitude: 'lonely',
};

// How often each side is an answer in the pool (content/kimya-sorular.json, 104 questions): a rare
// side counts more, so every side has a fair chance.
export const TRAIT_FREQUENCY: Record<Trait, number> = {
  adventure: 48,
  mystery: 55,
  chaos: 48,
  ease: 47,
  night: 37,
  warmth: 45,
  melancholy: 35,
  ambition: 44,
  dream: 25,
  solitude: 32,
};

// The person's sides, strongest first, distinct: counted, over the square root of the pool's
// frequency (a rarer side wins a tie of counts; a side chosen twice still beats a rare one once).
export function rankTraits(answers: readonly Trait[]): Trait[] {
  const count = new Map<Trait, number>();
  for (const t of answers) count.set(t, (count.get(t) ?? 0) + 1);
  return [...count.entries()]
    .sort(
      (a, b) =>
        b[1] / Math.sqrt(TRAIT_FREQUENCY[b[0]]) - a[1] / Math.sqrt(TRAIT_FREQUENCY[a[0]]) ||
        TRAITS.indexOf(a[0]) - TRAITS.indexOf(b[0]),
    )
    .map(([t]) => t);
}

// What the catalogues gave for the favourites (null where they did not say).
export type KimyaFacts = {
  filmKind: FilmKind;
  songKind: SongKind;
  filmYear: number | null;
  songYear: number | null;
  // Minutes.
  filmRuntime: number | null;
  // TMDB's mean vote (0–10) and its number of votes.
  filmRating: number | null;
  filmVotes: number | null;
  filmNative: boolean;
  songNative: boolean;
  filmTheme: Theme | null;
  // The person's age in completed years (what the profile already shows): the age's tones are
  // built from it alone, so a tone tells nothing more of the birth date (rule 11).
  age: number | null;
  // The test's answers as sides; empty when skipped.
  traits: readonly Trait[];
};

export const TIMELESS_GAP_YEARS = 25;
export const LEGENDARY_RATING = 8.2;
export const LEGENDARY_VOTES = 5000;
export const HIDDEN_VOTES = 400;
export const EPIC_MINUTES = 165;
export const FRESH_YEARS = 3;
export const NOSTALGIC_FROM_AGE = 10;
export const NOSTALGIC_TO_AGE = 20;

function eraOf(year: number, currentYear: number, years: readonly number[]): Tone {
  if (years.length > 0 && years.every((y) => y > currentYear - FRESH_YEARS)) return 'fresh';
  if (year >= 2010) return 'digital';
  if (year >= 2000) return 'electric';
  if (year >= 1990) return 'retro';
  return 'vintage';
}

// The first rule that holds wins:
// 1. Timeless: film and song 25 or more years apart.
// 2. The test: a side the person chose twice or more, or one that agrees with the film's theme.
// 3. The film's theme.
// 4. Old Soul: both came out before the person was born.
// 5. The film's standing: Legendary, Hidden, Epic.
// 6. Nostalgic: either came out when the person was 10 to 20.
// 7. Native: a Turkish film and a Turkish song.
// 8. The era, which always holds.
export function toneOf(f: KimyaFacts, currentYear: number): Tone {
  const years = [f.filmYear, f.songYear].filter((y): y is number => y !== null);
  // The birth year as the age gives it (the later of the two it can be).
  const born = f.age === null ? null : currentYear - f.age;
  if (
    f.filmYear !== null &&
    f.songYear !== null &&
    Math.abs(f.filmYear - f.songYear) >= TIMELESS_GAP_YEARS
  ) {
    return 'timeless';
  }
  const ranked = rankTraits(f.traits);
  const top = ranked[0];
  if (top) {
    const twice = f.traits.filter((t) => t === top).length >= 2;
    const themeTone = f.filmTheme;
    const agreeing = ranked.find((t) => TRAIT_TONE[t] === themeTone);
    if (agreeing) return TRAIT_TONE[agreeing];
    if (twice) return TRAIT_TONE[top];
  }
  if (f.filmTheme) return f.filmTheme;
  if (born !== null && years.length === 2 && years.every((y) => y < born)) {
    return 'oldsoul';
  }
  if (
    f.filmRating !== null &&
    f.filmVotes !== null &&
    f.filmRating >= LEGENDARY_RATING &&
    f.filmVotes >= LEGENDARY_VOTES
  ) {
    return 'legendary';
  }
  if (f.filmVotes !== null && f.filmVotes < HIDDEN_VOTES) return 'hidden';
  if (f.filmRuntime !== null && f.filmRuntime > EPIC_MINUTES) return 'epic';
  if (
    born !== null &&
    years.some((y) => y - born >= NOSTALGIC_FROM_AGE && y - born <= NOSTALGIC_TO_AGE)
  ) {
    return 'nostalgic';
  }
  if (f.filmNative && f.songNative) return 'native';
  const mean =
    years.length > 0 ? Math.round(years.reduce((a, b) => a + b, 0) / years.length) : currentYear;
  return eraOf(mean, currentYear, years);
}

// The signature's stars: the film's two sides (left), the song's two (right), the person's own
// (middle, at most three; none when the test was skipped). Sides only, never an answer.
const FILM_TRAITS: Record<FilmKind, [Trait, Trait]> = {
  dr: ['melancholy', 'solitude'],
  sc: ['mystery', 'ambition'],
  gr: ['mystery', 'night'],
  km: ['ease', 'chaos'],
  rm: ['warmth', 'dream'],
  ak: ['adventure', 'ambition'],
  kr: ['night', 'chaos'],
  bk: ['dream', 'adventure'],
  an: ['dream', 'warmth'],
  bg: ['solitude', 'ambition'],
};
const SONG_TRAITS: Record<SongKind, [Trait, Trait]> = {
  po: ['ease', 'warmth'],
  ro: ['chaos', 'adventure'],
  ar: ['melancholy', 'solitude'],
  tu: ['warmth', 'melancholy'],
  rp: ['ambition', 'chaos'],
  el: ['night', 'adventure'],
  sl: ['warmth', 'night'],
  cz: ['night', 'ease'],
  kl: ['dream', 'melancholy'],
  in: ['solitude', 'dream'],
};

export const SIGNATURE_OWN_MAX = 3;

export type KimyaSignature = { film: Trait[]; song: Trait[]; own: Trait[] };

export function signatureOf(f: Pick<KimyaFacts, 'filmKind' | 'songKind' | 'traits'>) {
  return {
    film: [...FILM_TRAITS[f.filmKind]],
    song: [...SONG_TRAITS[f.songKind]],
    own: rankTraits(f.traits).slice(0, SIGNATURE_OWN_MAX),
  } satisfies KimyaSignature;
}

// What the profile carries: the name's two words as keys (the phone writes them) and the stars.
export type KimyaView = { tone: Tone; essence: Mood; signature: KimyaSignature };

export function kimyaView(f: KimyaFacts, currentYear: number): KimyaView {
  return {
    tone: toneOf(f, currentYear),
    essence: moodOf(f.filmKind, f.songKind),
    signature: signatureOf(f),
  };
}

// Two friends' chemistry (only on a friend's profile): the same essence, tone and kinds, the
// signatures' shared sides and how close their eras are, to 100; shown from 35 to 99.
export const CHEMISTRY_MIN = 35;
export const CHEMISTRY_MAX = 99;

function meanYear(f: KimyaFacts): number | null {
  const years = [f.filmYear, f.songYear].filter((y): y is number => y !== null);
  return years.length > 0 ? years.reduce((a, b) => a + b, 0) / years.length : null;
}

export function chemistryPercent(a: KimyaFacts, b: KimyaFacts, currentYear: number): number {
  const va = kimyaView(a, currentYear);
  const vb = kimyaView(b, currentYear);
  let score = 0;
  if (va.essence === vb.essence) score += 20;
  if (va.tone === vb.tone) score += 15;
  if (a.filmKind === b.filmKind) score += 10;
  if (a.songKind === b.songKind) score += 10;
  const sides = (v: KimyaView) =>
    new Set([...v.signature.film, ...v.signature.song, ...v.signature.own]);
  const sa = sides(va);
  const sb = sides(vb);
  const shared = [...sa].filter((t) => sb.has(t)).length;
  const all = new Set([...sa, ...sb]).size;
  score += all > 0 ? (35 * shared) / all : 0;
  const ya = meanYear(a);
  const yb = meanYear(b);
  if (ya !== null && yb !== null) score += 10 * Math.max(0, 1 - Math.abs(ya - yb) / 30);
  return Math.round(CHEMISTRY_MIN + ((CHEMISTRY_MAX - CHEMISTRY_MIN) * score) / 100);
}

// The test: three questions a round, a new three each time (the last round's are left out).
export const KIMYA_ROUND = 3;

// The pool's question as a phone gets it: the sides stay on the server.
export type KimyaQuestion = { id: string; text: string; options: string[] };

export function isQuestionId(v: unknown): v is string {
  return typeof v === 'string' && /^q[0-9]{3,4}$/.test(v);
}

// Picks a round from the pool's ids, leaving out the last round's when enough are left; `random`
// is in [0, 1) (Math.random, or fixed in tests).
export function pickRound(
  ids: readonly string[],
  last: readonly string[],
  random: () => number,
): string[] {
  const fresh = ids.filter((id) => !last.includes(id));
  const from = fresh.length >= KIMYA_ROUND ? [...fresh] : [...ids];
  const out: string[] = [];
  while (out.length < KIMYA_ROUND && from.length > 0) {
    const i = Math.floor(random() * from.length);
    out.push(...from.splice(i, 1));
  }
  return out;
}

// Whether a Turkish song: the TR store's genre names Turkish music, or the title or the artist is
// written with Turkish letters.
export function isTurkishSong(title: string, artist: string | null, genre: string | null): boolean {
  const g = (genre ?? '').toLocaleLowerCase('tr');
  if (/türk|turk|arabesk|halk|fantezi/.test(g)) return true;
  return /[çğıöşüÇĞİÖŞÜ]/.test(`${title} ${artist ?? ''}`);
}
