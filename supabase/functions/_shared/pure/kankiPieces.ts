// The 3D pieces a kanki wears (docs/SPEC_V4.md §4.AP): seven slots, one piece in each. The worn ones
// are tokens of the capsule look ("k:<id>"), like the pack accessories ("x:<id>", gifts.ts): they go
// wherever the look goes (the table seat, the chats, the lobby card) and never with the profile
// (rule 4). An app that does not know the token draws the 2D capsule. The drawings are the app's
// (apps/mobile/src/kanki3d/atelier); a piece it draws and this list lacks is dropped on a save.

export const KANKI_SLOTS = ['head', 'face', 'ears', 'neck', 'outfit', 'eyes', 'color'] as const;
export type KankiSlot = (typeof KANKI_SLOTS)[number];

export const KANKI_PIECES: Readonly<Record<KankiSlot, readonly string[]>> = {
  head: [
    'cap',
    'bucket',
    'flower-crown',
    'frog',
    'helmet',
    'fedora',
    'top-hat',
    'cowboy',
    'pirate',
    'beanie',
    'santa',
    'party',
    'chef',
    'crown',
    'witch',
    'graduate',
    'straw',
    'cat-ears',
    'headphones',
    'bow',
    'unicorn',
    'crystal-crown',
    'fish-bowl',
    'fairy-crown',
  ],
  face: [
    'cat-eye',
    'monocle',
    'pixel',
    'neon-visor',
    'snorkel',
    'sunglasses',
    'round',
    'hearts',
    'stars',
    'aviator',
    'ski',
    'eye-patch',
    'anaglyph',
    'cherry',
    'sakura',
    'flame',
    'butterfly',
    'fairy-glasses',
  ],
  ears: ['earmuffs', 'elf-ears'],
  neck: [
    'bandana',
    'heart-chain',
    'diamond',
    'tie',
    'medal',
    'scarf',
    'bow-tie',
    'pearls',
    'chain',
    'bell',
    'evil-eye',
    'drops',
    'fairy-necklace',
  ],
  outfit: ['puffer', 'leather-jacket', 'raincoat', 'hoodie', 'overalls', 'fairy-wings'],
  eyes: ['ocean', 'amber', 'cat-pupils', 'heart-pupils', 'galaxy-eyes', 'fairy-eyes'],
  color: ['sunset', 'cotton-candy', 'aurora', 'galaxy', 'pearl', 'fairy-skin'],
};

export const KANKI_TOKEN = 'k';

const SLOT_OF: ReadonlyMap<string, KankiSlot> = new Map(
  KANKI_SLOTS.flatMap((slot) => KANKI_PIECES[slot].map((id) => [id, slot] as const)),
);

// Known pieces only, the first one of each slot, in the slots' order.
export function tidyPieces(ids: readonly string[]): string[] {
  const worn = new Map<KankiSlot, string>();
  for (const id of ids) {
    const slot = SLOT_OF.get(id);
    if (slot && !worn.has(slot)) worn.set(slot, id);
  }
  return KANKI_SLOTS.flatMap((slot) => worn.get(slot) ?? []);
}

// The pieces a look code wears.
export function piecesOf(look: string | null): string[] {
  return tidyPieces(
    (look ?? '')
      .split(/\s+/)
      .flatMap((t) => (t.startsWith(`${KANKI_TOKEN}:`) ? [t.slice(KANKI_TOKEN.length + 1)] : [])),
  );
}

// The look with these pieces on in place of the ones it has.
export function withPieces(look: string, ids: readonly string[]): string {
  const rest = look.split(/\s+/).filter((t) => t !== '' && !t.startsWith(`${KANKI_TOKEN}:`));
  return [...rest, ...tidyPieces(ids).map((id) => `${KANKI_TOKEN}:${id}`)].join(' ');
}
