import { describe, expect, it } from 'vitest';

import {
  dominantColor,
  FILM_KINDS,
  filmKindOf,
  hex,
  isFilmKind,
  isSongKind,
  mixColor,
  MOODS,
  moodOf,
  SONG_KINDS,
  songKindOf,
} from './kimya.ts';

describe('moods', () => {
  it('is a 10 × 10 table of different names', () => {
    expect(MOODS).toHaveLength(FILM_KINDS.length);
    for (const row of MOODS) expect(row).toHaveLength(SONG_KINDS.length);
    const all = MOODS.flat();
    expect(new Set(all).size).toBe(100);
    for (const m of all) expect(m).toMatch(/^[a-z]+$/);
  });

  it('crosses the film row with the song column', () => {
    expect(moodOf('sc', 'tu')).toBe('outlaw');
    expect(moodOf('rm', 'po')).toBe('rose');
    expect(moodOf('sc', 'ro')).toBe('wolf');
    expect(moodOf('bg', 'in')).toBe('atlas');
  });

  it('knows its kinds', () => {
    expect(isFilmKind('sc')).toBe(true);
    expect(isFilmKind('po')).toBe(false);
    expect(isSongKind('po')).toBe(true);
    expect(isSongKind(null)).toBe(false);
  });
});

describe('filmKindOf', () => {
  it('takes the most telling genre', () => {
    expect(filmKindOf([18, 80])).toBe('sc'); // Drama, Crime: Goodfellas
    expect(filmKindOf([18, 10749])).toBe('rm');
    expect(filmKindOf([16, 35, 10751])).toBe('an');
    expect(filmKindOf([28, 878])).toBe('bk');
    expect(filmKindOf([53, 80])).toBe('sc');
    expect(filmKindOf([28, 12])).toBe('ak');
    expect(filmKindOf([99, 10402])).toBe('bg');
  });

  it('is Dram without a telling genre', () => {
    expect(filmKindOf([18])).toBe('dr');
    expect(filmKindOf([10770])).toBe('dr');
    expect(filmKindOf([])).toBe('dr');
  });
});

describe('songKindOf', () => {
  it("reads Apple's TR store genres", () => {
    expect(songKindOf('Halk')).toBe('tu');
    expect(songKindOf('Arabesque')).toBe('ar');
    expect(songKindOf('Turkish Pop')).toBe('po');
    expect(songKindOf('Rock')).toBe('ro');
    expect(songKindOf('Hip-Hop/Rap')).toBe('rp');
    expect(songKindOf('Electronic')).toBe('el');
    expect(songKindOf('R&B/Soul')).toBe('sl');
    expect(songKindOf('Jazz')).toBe('cz');
    expect(songKindOf('Classical')).toBe('kl');
    expect(songKindOf('Türk Sanat Müziği')).toBe('kl');
    expect(songKindOf('Alternative')).toBe('in');
    expect(songKindOf('Metal')).toBe('ro');
  });

  it('is Pop otherwise', () => {
    expect(songKindOf('Worldwide')).toBe('po');
    expect(songKindOf(null)).toBe('po');
  });
});

describe('colours', () => {
  const pixels = (...px: [number, number, number][]) =>
    new Uint8Array(px.flatMap(([r, g, b]) => [r, g, b, 255]));

  it('finds the fullest coloured hue', () => {
    const c = dominantColor(pixels([200, 40, 40], [210, 50, 40], [20, 20, 200], [0, 0, 0]));
    expect(c[0]).toBeGreaterThan(190);
    expect(c[2]).toBeLessThan(60);
  });

  it('gives a grey picture its mean', () => {
    expect(dominantColor(pixels([100, 100, 100], [200, 200, 200]))).toEqual([150, 150, 150]);
    expect(dominantColor(new Uint8Array())).toEqual([128, 128, 128]);
  });

  it('mixes two colours into a lit third', () => {
    const blue: [number, number, number] = [0x5e, 0x73, 0xa8];
    const peach: [number, number, number] = [0xf6, 0xc9, 0xa9];
    const m = mixColor(blue, peach);
    expect(hex(m)).toMatch(/^#[0-9A-F]{6}$/);
    // Neither input: a new colour, lit to the glow's lightness.
    expect(hex(m)).not.toBe(hex(blue));
    expect(hex(m)).not.toBe(hex(peach));
    const l = (Math.max(...m) + Math.min(...m)) / 2 / 255;
    expect(l).toBeCloseTo(0.62, 1);
  });
});
