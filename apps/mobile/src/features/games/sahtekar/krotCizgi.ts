import type { ImageSourcePropType } from 'react-native';

import type { GameLogoArt } from '@/motion/GameLogo';
import { KROT_STAGE as S } from '@/theme/krotStage';

// Krot's sunset garden (the owner's cartoon set, 28 Kasım): the scene's layers, the sunflower
// timer, the role cards, the end's cards and the logo. Words and names are drawn by code.
export const krotCizgi = {
  garden: require('../../../../assets/krot/cizgi/bahce.webp'),
  clouds: require('../../../../assets/krot/cizgi/bulut.webp'),
  sun: require('../../../../assets/krot/cizgi/gunes.webp'),
  hill: require('../../../../assets/krot/cizgi/tumsek.webp'),
  mole: require('../../../../assets/krot/cizgi/kostebek.webp'),
  flower: require('../../../../assets/krot/cizgi/aycicegi.webp'),
  back: require('../../../../assets/krot/cizgi/kart-arka.webp'),
  player: require('../../../../assets/krot/cizgi/kart-oyuncu.webp'),
  impostor: require('../../../../assets/krot/cizgi/kart-sahtekar.webp'),
  watcher: require('../../../../assets/krot/cizgi/kart-gozlemci.webp'),
  tableWon: require('../../../../assets/krot/cizgi/kazanan-masa.webp'),
  impostorWon: require('../../../../assets/krot/cizgi/kazanan-sahtekar.webp'),
} satisfies Record<string, ImageSourcePropType>;

// The pre-game page's moving logo (28 Kasım): the sunflower emblem behind, the wordmark in front.
export const KROT_LOGO: GameLogoArt = {
  emblem: require('../../../../assets/krot/cizgi/logo-amblem.webp'),
  word: require('../../../../assets/krot/cizgi/logo-yazi.webp'),
  height: 220,
  emblemBox: { x: 115, y: 6, size: 160 },
  wordBox: { x: 30, y: 100, width: 330, height: 115 },
  rays: S.rays,
  spark: S.gold,
  outline: S.ink,
  sparks: [
    { x: 70, y: 30, size: 14 },
    { x: 300, y: 24, size: 12 },
    { x: 330, y: 96, size: 10 },
    { x: 46, y: 104, size: 10 },
  ],
};
