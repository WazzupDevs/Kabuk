import type { GiftTier, TierPack } from '../../../../supabase/functions/_shared/pure/gifts.ts';

import type { ColorScheme as Scheme } from './tokens';

// Hediye paketleri's own colours (Aura v134 hediye.css; docs/SPEC_V4.md §4.U): each tier's colour
// (light, and `.dark.pA`), each pack's glow on Paketler, the Aktiviteler card's stage strip and the
// "can open" badge.
export const TIER_COLOR: Record<Scheme, Record<GiftTier, string>> = {
  light: { siradan: '#6E8874', nadir: '#2C63D6', destansi: '#7B5CFF', efsanevi: '#FFB547' },
  dark: { siradan: '#A3AEA8', nadir: '#7DB2FF', destansi: '#7B5CFF', efsanevi: '#FFB547' },
};
// The tier tag's ground: its colour at 16 % (`color-mix(... 16%, transparent)`).
export const TIER_TAG_ALPHA = '29';

// The result card's two glows (PaketAcilisNadirlik): the tier's colour and a second one.
export const TIER_GLOW: Record<GiftTier, readonly [string, string]> = {
  siradan: ['#6E8874', '#D6E6DA'],
  nadir: ['#2C63D6', '#2FA8E0'],
  destansi: ['#7B5CFF', '#FF4F8B'],
  efsanevi: ['#FFB547', '#FF4F8B'],
};
// The opened card's ground (tuval "Paket açılışı zemin", E · Geçit; the owner's call, 27 Kasım):
// dark in both schemes, a vortex of rings, streaks of light, a pillar and a flare, in the card's
// tier colours (TIER_GLOW, and `light` here), more of each the rarer the card. `deep` is the
// ground's middle, `level` how much is drawn (0 Sıradan … 3 Efsanevi).
export const GECIT: Record<GiftTier, { deep: string; light: string; level: 0 | 1 | 2 | 3 }> = {
  siradan: { deep: '#1E2723', light: '#E6F0E9', level: 0 },
  nadir: { deep: '#0A2160', light: '#CFE4FF', level: 1 },
  destansi: { deep: '#251060', light: '#EBDDFF', level: 2 },
  efsanevi: { deep: '#5A2C06', light: '#FFF4D6', level: 3 },
};
export const GECIT_EDGE = '#030306';

// The sparkles around the card: none for Sıradan, then 4, 8 and 14 (PaketAcilisNadirlik).
export const TIER_SPARKLES: Record<GiftTier, number> = {
  siradan: 0,
  nadir: 4,
  destansi: 8,
  efsanevi: 14,
};

// A pack's glow behind the ring and on the way to the rip (Paketler, PaketSecimGecis): its own
// colour and its second.
export const PACK_GLOW: Record<TierPack, readonly [string, string]> = {
  bronz: ['#FF7A3D', '#9A6B4E'],
  gumus: ['#A3C4AE', '#6E8874'],
  altin: ['#F2C230', '#FFB547'],
  elmas: ['#1FB5A8', '#2FA8E0'],
};
// Paketler's "Aç" in the front pack's colour (the owner's call, 7 Kasım; the preview he approved):
// its fill, its words (dark on gold) and its shadow.
export const PACK_BUTTON: Record<TierPack, { fill: string; ink: string; shadow: string }> = {
  bronz: { fill: '#B5531F', ink: '#FFFFFF', shadow: 'rgba(181,83,31,0.34)' },
  gumus: { fill: '#5E7A68', ink: '#FFFFFF', shadow: 'rgba(94,122,104,0.34)' },
  altin: { fill: '#F2C230', ink: '#3A2400', shadow: 'rgba(242,194,48,0.4)' },
  elmas: { fill: '#0F8C82', ink: '#FFFFFF', shadow: 'rgba(15,140,130,0.34)' },
};
// The rip's torn edge (PaketAcilis): a white line over a thin line in the pack's light colour.
export const RIP_EDGE = { line: '#FFFFFF', under: '#FFB27F', shade: '#000000' } as const;

// "Yakında" over a locked pack (HediyePaket `.s`): white words on a dark pill, both themes.
export const PACK_SOON = { bg: 'rgba(3,27,11,0.78)', ink: '#FFFFFF' } as const;

// The "can open" badge (GaleriHediye: 24, pink, a white ring and a halo).
export const GIFT_BADGE = {
  fill: '#FF4F8B',
  ring: '#FFFFFF',
  halo: 'rgba(255,79,139,0.30)',
  glow: 'rgba(255,79,139,0.55)',
  ink: '#FFFFFF',
} as const;

// The Aktiviteler card's stage (AktivitelerHediye): a warm strip, white words; grey when every
// accessory is owned.
export const GIFT_STAGE = {
  ready: 'linear-gradient(118deg, #2A1208 0%, #6B2F14 42%, #C9561F 78%, #FF8A4C 100%)',
  allOwned: 'linear-gradient(118deg, #1E2421 0%, #3A4440 55%, #6E8874 100%)',
  rays: 'rgba(255,220,180,0.16)',
  sun: 'radial-gradient(closest-side, rgba(255,170,110,0.55), transparent)',
  star: '#FFE2C4',
  ink: '#FFFFFF',
  eyebrow: 'rgba(255,255,255,0.72)',
  barOff: 'rgba(255,255,255,0.28)',
  round: 'rgba(255,255,255,0.18)',
  button: '#FFFFFF',
  buttonInk: '#2A1208',
  packShadow: 'rgba(20,8,2,0.45)',
} as const;

// Aktiviteler's card (docs/design/iskelet.md → 5.3; tuval Aktivite): one dark layer 170 high, 30
// round, 20 in, its title 170 wide and 8 under the eyebrow, the button at its foot; the packs stand
// out over its top edge at its right (right, top, width, turn; each its shadow): Gümüş turned -12°,
// Altın 12°, Bronz in the middle in front and bigger. `overhang`: the room over the card for them,
// 44 under the page's title. Its ground a deep green with a lighter light at its top right, its
// shadow and a faint top light.
// The card's ground and inks by scheme (the owner's ask, 24 Kasım: one dark green in both was
// out of place), in the tickets' colours (theme/profileCover.ts → TICKET_TONE): the dark scheme's
// OLED black with the tickets' violet glowing at the top right behind the packs, white words and
// the green eyebrow; the light scheme's ticket paper with its pink glowing there, the ticket's ink
// and a deep green eyebrow.
export const GIFT_CARD_TONE = {
  light: {
    ground:
      'radial-gradient(80% 110% at 100% 0%, rgba(255, 79, 139, 0.26) 0%, rgba(255, 79, 139, 0) 65%), linear-gradient(160deg, #FFFDF6 0%, #FBF3E2 100%)',
    ink: '#031B0B',
    eyebrow: '#0B783D',
    star: '#C2185B',
    barOff: 'rgba(3, 27, 11, 0.16)',
  },
  dark: {
    ground:
      'radial-gradient(80% 110% at 100% 0%, rgba(123, 92, 255, 0.5) 0%, rgba(123, 92, 255, 0) 65%), linear-gradient(160deg, #0E0A24 0%, #000000 100%)',
    ink: '#FFFFFF',
    eyebrow: '#3DDC84',
    star: '#FFFFFF',
    barOff: 'rgba(255, 255, 255, 0.28)',
  },
} as const;

export const GIFT_CARD = {
  // As tall as an event's card on the board (AktivitelerDolu `.ev`: 148; the owner's ask, 20
  // Kasım; it was 170 over the tabs).
  height: 148,
  radius: 28,
  pad: 20,
  textWidth: 170,
  titleTop: 8,
  // The packs stand only a little over the card's top (the owner's ask, 20 Kasım; they were 112
  // and 84 wide, 44 over it). The room over the card is 24: the front pack's "can open" badge
  // beats its ring out to about 23 over the card's own top, and the page's scroll cut it under the
  // tabs at 12 (the owner's report, 6 Aralık).
  overhang: 24,
  // "Paketlere bak": 16 in at its left, 14 at its right, its arrow 15. A pack ready to open: the
  // accent ring 2 round the card.
  button: { padLeft: 16, padRight: 14 },
  chevron: 15,
  ring: 2,
  shadow: '0px 18px 40px rgba(3, 27, 11, 0.28), inset 0px 1px 0px rgba(255, 255, 255, 0.12)',
  buttonInk: '#0B5A2D',
  // Small stars on the ground, so it is not bare (the owner's ask, 20 Kasım): where each stands
  // from the card's left and top, how large and how clear; the last two in the eyebrow's green.
  stars: [
    { left: 150, top: 14, size: 10, opacity: 0.5, green: false },
    { left: 196, top: 96, size: 8, opacity: 0.35, green: false },
    { left: 128, top: 118, size: 12, opacity: 0.3, green: false },
    { left: 318, top: 118, size: 9, opacity: 0.45, green: false },
    { left: 176, top: 46, size: 7, opacity: 0.6, green: true },
    { left: 226, top: 126, size: 10, opacity: 0.5, green: true },
  ],
  packs: [
    {
      pack: 'gumus',
      right: 104,
      top: 16,
      width: 68,
      turn: '-12deg',
      shadow: { y: 10, deviation: 7, color: 'rgba(0, 0, 0, 0.35)' },
    },
    {
      pack: 'altin',
      right: 8,
      top: 18,
      width: 68,
      turn: '12deg',
      shadow: { y: 10, deviation: 7, color: 'rgba(0, 0, 0, 0.35)' },
    },
    {
      pack: 'bronz',
      right: 42,
      top: -10,
      width: 90,
      turn: '0deg',
      shadow: { y: 16, deviation: 10, color: 'rgba(0, 0, 0, 0.45)' },
    },
  ],
} as const;

// The ring's floor shadow and the opened card's light (PaketKartEgme).
export const GIFT_FLOOR = {
  light: 'radial-gradient(closest-side, rgba(4,40,20,0.28), transparent)',
  dark: 'radial-gradient(closest-side, rgba(4,40,20,0.7), transparent)',
} as const;
export const CARD_LIGHT = {
  holo: 'linear-gradient(120deg, #FF4F8B, #F2C230, #3DDC84, #2FA8E0, #7B5CFF, #FF4F8B)',
  band: 'linear-gradient(105deg, transparent 32%, rgba(255,255,255,0.75) 50%, transparent 68%)',
} as const;
// The swipe hint's round finger (PaketSecimDonme, PaketAcilis).
export const FINGER = {
  fill: 'rgba(255,255,255,0.55)',
  ring: 'rgba(255,255,255,0.9)',
  arrow: '#FFFFFF',
} as const;

// A collection tile (hediye.css `.nf`, `.tile`): the frame's width by tier, the Efsanevi foil's
// colours, the corner stars.
export const TILE_FRAME: Record<GiftTier, number> = {
  siradan: 2,
  nadir: 3,
  destansi: 3,
  efsanevi: 4,
};
export const EFSANEVI_FOIL = 'linear-gradient(135deg, #FFB547, #FF4F8B 50%, #FFB547)';
// The dark side's card ground (`.dark.pA .nf`).
export const TILE_GROUND_DARK = '#151A18';

// A pack's shadow on Paketler (hediye.css `.pk`, `.dark.pA .pk`).
export const PACK_DROP: Record<
  Scheme,
  { dropShadow: { offsetX: number; offsetY: number; standardDeviation: number; color: string } }
> = {
  light: {
    dropShadow: { offsetX: 0, offsetY: 10, standardDeviation: 6, color: 'rgba(4,73,35,0.22)' },
  },
  dark: {
    dropShadow: { offsetX: 0, offsetY: 10, standardDeviation: 7, color: 'rgba(0,0,0,0.55)' },
  },
};

// Hediye paketleri's ground (the owner's call, 26 Kasım, the artifact's "B · Işın patlaması"): the
// scheme's ground, thin rays from the front pack's middle (`count` of them, each `width` degrees)
// fading out at `fade` of the reach, a glow behind the pack and a few sparks; the rays and the glow
// in the front pack's colour (`tint`). `reach` is the rays' length in the screen's widths.
export const GIFT_BACKDROP = {
  rays: { count: 20, width: 6, reach: 1.03, solid: 0.28, fade: 0.78 },
  glow: { size: 0.95, mid: 0.55, end: 0.75 },
  tint: { bronz: '#D9843F', gumus: '#A9BAC4', altin: '#E3B341', elmas: '#4FC3D8' },
  // The sparks on the board (x, y, size; 390 × 844) and how strong each is.
  sparks: [
    [52, 150, 4, 0.8],
    [330, 132, 3, 0.6],
    [300, 214, 5, 0.7],
    [70, 470, 3, 0.5],
    [338, 500, 4, 0.6],
    [40, 330, 2, 0.5],
    [352, 380, 2, 0.5],
    [120, 120, 2, 0.4],
  ],
  light: {
    ground: 'linear-gradient(180deg, #FFF8F0 0%, #F6EEE4 100%)',
    ray: 0.13,
    glow: 0.3,
    glowMid: 0.08,
    // The sparks in the pack's colour.
    spark: null,
  },
  dark: {
    ground: 'linear-gradient(180deg, #0E0B14 0%, #09080D 70%)',
    ray: 0.16,
    glow: 0.42,
    glowMid: 0.1,
    spark: 'rgba(255, 236, 214, 0.9)',
  },
} as const;

// The Efsanevi card's star bursts at the foot (the owner's call, 7 Kasım, in place of the two
// capsules): gold, pink and pale stars, white sparks, a gold glow.
export const STAR_BURST = {
  gold: '#FFB547',
  pink: '#FF4F8B',
  pale: '#FFF4D6',
  spark: '#FFFFFF',
  glow: 'rgba(255,181,71,0.85)',
  halo: 'radial-gradient(closest-side, rgba(255,181,71,0.55) 0%, rgba(255,181,71,0) 100%)',
} as const;
