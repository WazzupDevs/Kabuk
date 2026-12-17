import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  CHEMISTRY_MAX,
  CHEMISTRY_MIN,
  chemistryPercent,
  isTone,
  isTurkishSong,
  KIMYA_ROUND,
  type KimyaFacts,
  kimyaView,
  pickRound,
  rankTraits,
  signatureOf,
  themeOf,
  toneOf,
  TONES,
  TRAIT_FREQUENCY,
  TRAITS,
} from './kimyaName.ts';

const base: KimyaFacts = {
  filmKind: 'sc',
  songKind: 'po',
  filmYear: 2012,
  songYear: 2016,
  filmRuntime: 120,
  filmRating: 7.1,
  filmVotes: 3000,
  filmNative: false,
  songNative: false,
  filmTheme: null,
  age: 36,
  traits: [],
};
const NOW = 2026;

describe('themeOf', () => {
  it('takes the theme most keywords name', () => {
    expect(themeOf(['revenge', 'gangster', 'murder'])).toBe('crimson');
    expect(themeOf(['friendship', 'road trip', 'best friend'])).toBe('loyal');
  });
  it('gives the earlier theme on a tie and null without one', () => {
    expect(themeOf(['revenge', 'friendship'])).toBe('crimson');
    expect(themeOf(['based on novel', 'new york city'])).toBeNull();
  });
});

describe('toneOf', () => {
  it('is Timeless when film and song are 25 years apart', () => {
    expect(toneOf({ ...base, filmYear: 1972, songYear: 2008, filmTheme: 'crimson' }, NOW)).toBe(
      'timeless',
    );
  });
  it('follows a side chosen twice, before the theme', () => {
    expect(
      toneOf({ ...base, filmTheme: 'crimson', traits: ['dream', 'dream', 'chaos'] }, NOW),
    ).toBe('lucid');
  });
  it('follows a single side that agrees with the theme', () => {
    expect(
      toneOf({ ...base, filmTheme: 'lonely', traits: ['solitude', 'ease', 'chaos'] }, NOW),
    ).toBe('lonely');
  });
  it('takes the theme when the answers do not lean', () => {
    expect(toneOf({ ...base, filmTheme: 'warm', traits: ['dream', 'ease', 'chaos'] }, NOW)).toBe(
      'warm',
    );
  });
  it('is Old Soul when both came out before the person was born', () => {
    expect(toneOf({ ...base, filmYear: 1979, songYear: 1985, age: 27 }, NOW)).toBe('oldsoul');
  });
  it('reads the film standing: Legendary, Hidden, Epic', () => {
    expect(toneOf({ ...base, filmRating: 8.6, filmVotes: 20000 }, NOW)).toBe('legendary');
    expect(toneOf({ ...base, filmVotes: 120 }, NOW)).toBe('hidden');
    expect(toneOf({ ...base, filmRuntime: 178 }, NOW)).toBe('epic');
  });
  it('is Nostalgic when either came out in the teenage years', () => {
    expect(toneOf({ ...base, age: 29 }, NOW)).toBe('nostalgic');
  });
  it('reads the age only, never more of the birth date', () => {
    // Only the age decides: the birth year is taken as the age gives it.
    const at = (age: number) => toneOf({ ...base, filmYear: 2016, songYear: 2016, age }, NOW);
    expect(at(30)).toBe('nostalgic');
    expect(at(31)).toBe('digital');
    expect(at(41)).toBe('digital');
  });
  it('is Native for a Turkish film and song', () => {
    expect(toneOf({ ...base, age: null, filmNative: true, songNative: true }, NOW)).toBe('native');
  });
  it('falls to the era', () => {
    const era = (filmYear: number, songYear: number) =>
      toneOf({ ...base, age: null, filmYear, songYear }, NOW);
    expect(era(2024, 2025)).toBe('fresh');
    expect(era(2012, 2016)).toBe('digital');
    expect(era(2003, 2006)).toBe('electric');
    expect(era(1994, 1997)).toBe('retro');
    expect(era(1984, 1987)).toBe('vintage');
  });
  it('is always one of the tones, with missing facts too', () => {
    const t = toneOf(
      {
        ...base,
        filmYear: null,
        songYear: null,
        filmRuntime: null,
        filmRating: null,
        filmVotes: null,
        age: null,
      },
      NOW,
    );
    expect(isTone(t)).toBe(true);
  });
});

describe('rankTraits', () => {
  it('counts a rare side more', () => {
    expect(TRAIT_FREQUENCY.dream).toBeLessThan(TRAIT_FREQUENCY.mystery);
    expect(rankTraits(['mystery', 'dream'])).toEqual(['dream', 'mystery']);
    expect(rankTraits(['mystery', 'mystery', 'dream'])[0]).toBe('mystery');
  });
});

describe('signature and view', () => {
  it('gives two sides each for film and song and at most three of the person', () => {
    const s = signatureOf({ ...base, traits: ['dream', 'chaos', 'ease'] });
    expect(s.film).toHaveLength(2);
    expect(s.song).toHaveLength(2);
    expect(s.own).toHaveLength(3);
    expect(signatureOf(base).own).toEqual([]);
  });
  it('carries the essence and a tone key the name writes', () => {
    const v = kimyaView(base, NOW);
    expect(v.essence).toBe('joker');
    expect(TONES[v.tone].length).toBeGreaterThan(0);
  });
});

describe('chemistryPercent', () => {
  it('is highest for the same kimya and stays in range', () => {
    const same = chemistryPercent(base, base, NOW);
    const other = chemistryPercent(
      base,
      { ...base, filmKind: 'an', songKind: 'kl', filmYear: 1975, songYear: 1980 },
      NOW,
    );
    expect(same).toBe(CHEMISTRY_MAX);
    expect(other).toBeLessThan(same);
    expect(other).toBeGreaterThanOrEqual(CHEMISTRY_MIN);
  });
  it('is symmetric', () => {
    const b = { ...base, songKind: 'ro' as const, traits: ['chaos' as const] };
    expect(chemistryPercent(base, b, NOW)).toBe(chemistryPercent(b, base, NOW));
  });
});

describe('pickRound', () => {
  const ids = ['q001', 'q002', 'q003', 'q004', 'q005', 'q006'];
  it('picks three distinct, leaving out the last round', () => {
    const r = pickRound(ids, ['q001', 'q002', 'q003'], () => 0);
    expect(r).toHaveLength(KIMYA_ROUND);
    expect(new Set(r).size).toBe(KIMYA_ROUND);
    expect(r.some((id) => ['q001', 'q002', 'q003'].includes(id))).toBe(false);
  });
  it('uses the whole pool when too few are left', () => {
    expect(pickRound(['q001', 'q002', 'q003'], ['q001'], () => 0)).toHaveLength(3);
  });
});

describe('isTurkishSong', () => {
  it('reads the genre or Turkish letters', () => {
    expect(isTurkishSong('Holigan', 'Athena', 'Türkçe Pop')).toBe(true);
    expect(isTurkishSong('Şımarık', 'Tarkan', 'Pop')).toBe(true);
    expect(isTurkishSong('Yellow', 'Coldplay', 'Alternative')).toBe(false);
  });
});

describe('content/kimya-sorular.json', () => {
  const pool = JSON.parse(
    readFileSync(join(__dirname, '../../../../content/kimya-sorular.json'), 'utf8'),
  ) as { traits: Record<string, string>; questions: { options: { trait: string }[] }[] };
  it('names the same sides as the code', () => {
    expect(Object.keys(pool.traits)).toEqual([...TRAITS]);
  });
  it('matches the frequencies the scoring weighs', () => {
    const count = Object.fromEntries(TRAITS.map((t) => [t, 0])) as Record<string, number>;
    for (const q of pool.questions)
      for (const o of q.options) count[o.trait] = (count[o.trait] ?? 0) + 1;
    expect(count).toEqual(TRAIT_FREQUENCY);
  });
});
