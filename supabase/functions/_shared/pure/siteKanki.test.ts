import { describe, expect, it } from 'vitest';

import { cleanSiteCode, readSiteKanki, siteKankiCode, siteKankiLook } from './siteKanki.ts';

const KANKI = { renk: 'pembe', goz: 'mutlu', bas: 'tac', yuz: 'gozluk', boyun: 'atki' } as const;

describe('siteKanki', () => {
  // A code given once keeps its meaning: these are out in the world.
  it('keeps the codes already given', () => {
    expect(siteKankiCode(KANKI)).toBe('V7Z9Y');
    expect(
      siteKankiCode({ renk: 'krem', goz: 'normal', bas: 'cicek', yuz: 'yanak', boyun: 'atki' }),
    ).toBe('T9R5N');
  });

  it('reads a code however it is typed', () => {
    const code = siteKankiCode(KANKI);
    const typed = ` ${code.slice(0, 2).toLowerCase()}-${code.slice(2).toLowerCase()} `;
    expect(cleanSiteCode(typed)).toBe(code);
    expect(readSiteKanki(typed)).toEqual(KANKI);
    expect(siteKankiLook(typed)).toBe('c:pembe e:mutlu h:prensestac f:yuvarlak n:yilbasiatki');
  });

  it('turns down what is no code', () => {
    for (const typed of ['', 'K4M7', 'AAAAA', '12345', 'K4M7I']) {
      expect(siteKankiLook(typed)).toBeNull();
    }
  });

  it('catches nearly every single mistyped character', () => {
    const code = siteKankiCode(KANKI);
    let passed = 0;
    let tried = 0;
    for (let i = 0; i < code.length; i++) {
      for (const c of i % 2 ? '23456789' : 'BCDFGHJKLMNPRSTVWXYZ') {
        if (c === code[i]) continue;
        tried++;
        if (readSiteKanki(code.slice(0, i) + c + code.slice(i + 1))) passed++;
      }
    }
    expect(passed / tried).toBeLessThan(0.05);
  });
});
