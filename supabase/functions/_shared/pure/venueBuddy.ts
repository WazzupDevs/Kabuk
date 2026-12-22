// Mekanın kankisi (deneme özelliği `venue_buddy`, docs/SPEC_V4.md §4.AJ): each venue has one capsule
// of its own, the same for everyone there, drawn from the venue's id alone. Its mood says only
// whether the venue is empty, has a table or has been playing; never how many (rule 4).

export type BuddyMood = 'asleep' | 'awake' | 'party';
export type BuddyFace = BuddyMood | 'surprised';

// Catalog part ids (content/capsule-catalog.json; venueBuddy.test.ts checks each is there). None
// is the game's cup yellow.
export const BUDDY_COLORS = [
  'mor',
  'pembe',
  'mercan',
  'nane',
  'turkuaz',
  'gok',
  'seftali',
  'yesil',
];
export const BUDDY_HATS = [
  'ascisapka',
  'bandanak',
  'berefr',
  'kasket',
  'kovboy',
  'silindir',
  'fotr',
  'terssapka',
  'kulaklik',
  'bere',
  'barista',
  'hasir',
  'denizci',
  'anten',
];
const OPEN_EYES = ['klasik', 'koyu'];

export type VenueBuddy = { name: string; color: string; hat: string; eyes: string };

// FNV-1a: the same number for the same text on every phone.
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function pick(list: readonly string[], venueId: string, what: string): string {
  return list[hash(`${what}:${venueId}`) % list.length] ?? '';
}

// `names`: the app's list (tr.venueBuddy.names).
export function venueBuddy(venueId: string, names: readonly string[]): VenueBuddy {
  return {
    name: pick(names, venueId, 'name'),
    color: pick(BUDDY_COLORS, venueId, 'color'),
    hat: pick(BUDDY_HATS, venueId, 'hat'),
    eyes: pick(OPEN_EYES, venueId, 'eyes'),
  };
}

const FACES: Record<Exclude<BuddyFace, 'awake'>, string> = {
  asleep: 'e:uykulu',
  party: 'e:mutlu m:kahkaha',
  surprised: 'e:saskin',
};

// Its look code (capsule.ts → normalizeLook) with the mood's face.
export function buddyLook(buddy: VenueBuddy, face: BuddyFace): string {
  const eyes = face === 'awake' ? `e:${buddy.eyes} m:gulumse` : FACES[face];
  return `c:${buddy.color} ${eyes} h:${buddy.hat}`;
}

// `hasTable`: a table in the lobby the person already reads, or their own. `lively`: the server's
// yes or no (venue_buddy_lively). With no table in sight it sleeps whatever the server says: a party
// over an empty lobby would tell of a table hidden from this person (rule 5).
export function buddyMood({ hasTable, lively }: { hasTable: boolean; lively: boolean }): BuddyMood {
  if (!hasTable) return 'asleep';
  return lively ? 'party' : 'awake';
}

export function isBuddyMood(value: unknown): value is BuddyMood {
  return value === 'asleep' || value === 'awake' || value === 'party';
}
