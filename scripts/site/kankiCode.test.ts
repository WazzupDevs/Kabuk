import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vitest';

import { normalizeLook } from '../../supabase/functions/_shared/pure/capsule.ts';
import { isFreeLook } from '../../supabase/functions/_shared/pure/gifts.ts';
import {
  readSiteKanki,
  SITE_KANKI,
  type SiteKanki,
  siteKankiCode,
  siteKankiLook,
} from '../../supabase/functions/_shared/pure/siteKanki.ts';

// The website's half (web/kanki.js, a plain script) against the app's (pure/siteKanki.ts).
type Site = {
  kod: (kanki: SiteKanki) => string;
  RENK: { id: string }[];
  PARCA: Record<'goz' | 'bas' | 'yuz' | 'boyun', { id: string }[]>;
};
const source = readFileSync(resolve(import.meta.dirname, '../../web/kanki.js'), 'utf8');
const site = runInNewContext(`${source};KT`) as Site;

function every(): SiteKanki[] {
  const out: SiteKanki[] = [];
  for (const renk of SITE_KANKI.renk)
    for (const goz of SITE_KANKI.goz)
      for (const bas of SITE_KANKI.bas)
        for (const yuz of SITE_KANKI.yuz)
          for (const boyun of SITE_KANKI.boyun) out.push({ renk, goz, bas, yuz, boyun });
  return out;
}

describe('the kanki code of skall.world', () => {
  it('offers the same choices in the same order on both sides', () => {
    const ids = (list: { id: string }[]) => Array.from(list, (x) => x.id);
    expect(ids(site.RENK)).toEqual([...SITE_KANKI.renk]);
    for (const slot of ['goz', 'bas', 'yuz', 'boyun'] as const) {
      expect(ids(site.PARCA[slot])).toEqual([...SITE_KANKI[slot]]);
    }
  });

  it('gives every kanki its own code, the same on both sides, and reads it back', () => {
    const codes = new Set<string>();
    for (const kanki of every()) {
      const code = siteKankiCode(kanki);
      codes.add(code);
      if (site.kod(kanki) !== code) throw new Error(`the site gives another code than ${code}`);
      expect(readSiteKanki(code)).toEqual(kanki);
    }
    expect(codes.size).toBe(2304);
  });

  it('brings only what the app may wear for free', () => {
    for (const kanki of every()) {
      const look = siteKankiLook(siteKankiCode(kanki)) ?? '';
      expect(normalizeLook(look).split(' ').sort()).toEqual(look.split(' ').sort());
      expect(isFreeLook(look)).toBe(true);
    }
  });
});
