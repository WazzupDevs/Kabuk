// "Sitedeki kankini getir" (deneme özelliği `site_kanki`, docs/decisions/site-kanki.md): the kanki
// made on skall.world as a five-character code ("K4M7T"), read here into a capsule look. The code is
// the look itself: the site stores and sends nothing, and the app asks no server. The site's half is
// web/kanki.js → KT.kod; scripts/site/kankiCode.test.ts holds the two together.

// The site's choices in the code's order. A code already given must keep its meaning: add at the end
// of a list only (at most SITE_SLOT_SIZE in each), never reorder or remove.
export const SITE_KANKI = {
  renk: ['krem', 'yesil', 'pembe', 'kehribar', 'teal', 'lavanta'],
  goz: ['normal', 'mutlu', 'goz-kirp', 'uykulu'],
  bas: ['bos', 'fiyonk', 'tac', 'cicek', 'hale', 'bere'],
  yuz: ['bos', 'burun', 'gozluk', 'yanak'],
  boyun: ['bos', 'atki', 'papyon', 'kolye'],
} as const;

type SiteSlot = keyof typeof SITE_KANKI;
export type SiteKanki = { [S in SiteSlot]: (typeof SITE_KANKI)[S][number] };
const SLOTS = ['renk', 'goz', 'bas', 'yuz', 'boyun'] as const satisfies readonly SiteSlot[];

// What each choice is in the app's catalog: only free parts (a pack accessory's part would be dropped
// by the server, gifts.ts → retiredParts; the test checks it). Empty: nothing is worn.
const IN_APP: { [S in SiteSlot]: Record<(typeof SITE_KANKI)[S][number], string> } = {
  renk: {
    krem: 'c:krem',
    yesil: 'c:yesil',
    pembe: 'c:pembe',
    kehribar: 'c:hardal',
    teal: 'c:turkuaz',
    lavanta: 'c:lavanta',
  },
  goz: { normal: 'e:klasik', mutlu: 'e:mutlu', 'goz-kirp': 'e:kirp', uykulu: 'e:uykulu' },
  bas: {
    bos: '',
    fiyonk: 'h:fiyonk',
    tac: 'h:prensestac',
    cicek: 'h:cicek',
    hale: 'h:hale',
    bere: 'h:berefr',
  },
  yuz: { bos: '', burun: 'm:kirmiziburun', gozluk: 'f:yuvarlak', yanak: 'm:allik' },
  boyun: { bos: '', atki: 'n:yilbasiatki', papyon: 'n:papyon', kolye: 'n:elmas' },
};

// Letter, digit, letter, digit, letter: no word can come out, and nothing reads as something else
// (no vowels, no 0 or 1).
const LETTERS = 'BCDFGHJKLMNPRSTVWXYZ';
const DIGITS = '23456789';
export const SITE_CODE_LENGTH = 5;
const ALPHABETS = [LETTERS, DIGITS, LETTERS, DIGITS, LETTERS] as const;
const SPACE = 512_000;
const SITE_SLOT_SIZE = 8;
// The check: a mistyped code is almost never another kanki.
const CHECK = 13;
// Spreads neighbouring looks over the whole space; INVERSE undoes it (mod SPACE).
const SPREAD = 196_613;
const INVERSE = 105_677;

export function siteKankiCode(kanki: SiteKanki): string {
  let value = 0;
  for (const slot of SLOTS) {
    const at = (SITE_KANKI[slot] as readonly string[]).indexOf(kanki[slot]);
    value = value * SITE_SLOT_SIZE + Math.max(at, 0);
  }
  let left = ((value * CHECK + (value % CHECK)) * SPREAD) % SPACE;
  let code = '';
  for (const alphabet of [...ALPHABETS].reverse()) {
    code = (alphabet[left % alphabet.length] ?? '') + code;
    left = Math.floor(left / alphabet.length);
  }
  return code;
}

// What was typed or pasted, as the code's own characters: capitals, no spaces or dashes.
export function cleanSiteCode(typed: string): string {
  return typed
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, SITE_CODE_LENGTH);
}

export function readSiteKanki(typed: string): SiteKanki | null {
  const code = cleanSiteCode(typed);
  if (code.length !== SITE_CODE_LENGTH) return null;
  let spread = 0;
  for (const [i, alphabet] of ALPHABETS.entries()) {
    const at = alphabet.indexOf(code.charAt(i));
    if (at < 0) return null;
    spread = spread * alphabet.length + at;
  }
  const checked = (spread * INVERSE) % SPACE;
  let value = Math.floor(checked / CHECK);
  if (value >= SITE_SLOT_SIZE ** SLOTS.length || value % CHECK !== checked % CHECK) return null;
  const out: Partial<Record<SiteSlot, string>> = {};
  for (const slot of [...SLOTS].reverse()) {
    const id = (SITE_KANKI[slot] as readonly string[])[value % SITE_SLOT_SIZE];
    if (id === undefined) return null;
    out[slot] = id;
    value = Math.floor(value / SITE_SLOT_SIZE);
  }
  return out as SiteKanki;
}

function inApp<S extends SiteSlot>(slot: S, kanki: SiteKanki): string {
  return IN_APP[slot][kanki[slot]];
}

// The capsule look the code brings (capsule.ts → a look code), or null when it is no code of ours.
export function siteKankiLook(typed: string): string | null {
  const kanki = readSiteKanki(typed);
  if (!kanki) return null;
  const parts = [
    inApp('renk', kanki),
    inApp('goz', kanki),
    inApp('bas', kanki),
    inApp('yuz', kanki),
    inApp('boyun', kanki),
  ];
  return parts.filter((part) => part !== '').join(' ');
}
