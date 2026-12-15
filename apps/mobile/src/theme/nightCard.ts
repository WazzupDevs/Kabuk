// Gece Kartı (deneme özelliği `night_card`, docs/SPEC_V4.md §4.AJ): the story-sized card (9:16)
// drawn on the phone. The splash's ink with the launch curtain's glow, the logo's two colours for
// the accents and white letters: the same in both schemes, as a shared picture should be.
import { BRAND, LAUNCH_LIGHT } from './brand';
import { RADIUS_SCALE } from './auraKit';
import { SPACING } from './tokens';

export const NIGHT_CARD = {
  // Width : height of a story.
  ratio: 9 / 16,
  // The card's share of the sheet's width in the sheet (the rest is the sheet's own room).
  widthShare: 0.72,
  ground: `linear-gradient(160deg, ${LAUNCH_LIGHT.glow} 0%, ${BRAND.ink} 62%, ${BRAND.ink} 100%)`,
  ink: BRAND.white,
  quiet: 'rgba(255, 255, 255, 0.72)',
  accent: BRAND.pink,
  won: BRAND.orange,
  line: 'rgba(255, 255, 255, 0.16)',
  radius: RADIUS_SCALE[2],
  pad: SPACING[5],
  gap: SPACING[3],
  rowGap: SPACING[1],
  // The capsule: a share of the card's width.
  faceShare: 0.42,
  wordmark: 22,
} as const;
