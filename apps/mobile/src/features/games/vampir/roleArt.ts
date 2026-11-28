import type { VampirRole } from '@shared/vampir.ts';
import type { ImageSourcePropType } from 'react-native';

import type { GameLogoArt } from '@/motion/GameLogo';
import { VAMPIR_STAGE } from '@/theme/vampir';

// The role cards (the owner's cartoon set, 27 Kasım: one capsule in costume a role, and the back
// every card shares).
export const ROLE_ART: Record<VampirRole | 'arka', ImageSourcePropType> = {
  arka: require('../../../../assets/vampir/cizgi/kart-arka.webp'),
  vampir: require('../../../../assets/vampir/cizgi/kart-vampir.webp'),
  doktor: require('../../../../assets/vampir/cizgi/kart-doktor.webp'),
  gozcu: require('../../../../assets/vampir/cizgi/kart-gozcu.webp'),
  koylu: require('../../../../assets/vampir/cizgi/kart-koylu.webp'),
  soytari: require('../../../../assets/vampir/cizgi/kart-soytari.webp'),
};

// The village's two lights (the owner's layers, 27 Kasım): the night (the role card and the night)
// and the dawn (the morning, the day, the vote, the verdict). Each a stack drawn back to front.
export type SceneLight = 'night' | 'dawn';
export type SceneLayers = {
  sky: ImageSourcePropType;
  orb: ImageSourcePropType;
  hills: ImageSourcePropType;
  town: ImageSourcePropType;
  fog: ImageSourcePropType;
  frame: ImageSourcePropType;
};
export const SCENE_ART: Record<SceneLight, SceneLayers> = {
  night: {
    sky: require('../../../../assets/vampir/cizgi/gokyuzu.webp'),
    orb: require('../../../../assets/vampir/cizgi/ay.webp'),
    hills: require('../../../../assets/vampir/cizgi/tepeler.webp'),
    town: require('../../../../assets/vampir/cizgi/koy.webp'),
    fog: require('../../../../assets/vampir/cizgi/sis.webp'),
    frame: require('../../../../assets/vampir/cizgi/on-plan.webp'),
  },
  dawn: {
    sky: require('../../../../assets/vampir/cizgi/gokyuzu-safak.webp'),
    orb: require('../../../../assets/vampir/cizgi/gunes.webp'),
    hills: require('../../../../assets/vampir/cizgi/tepeler-safak.webp'),
    town: require('../../../../assets/vampir/cizgi/koy-safak.webp'),
    fog: require('../../../../assets/vampir/cizgi/sis-safak.webp'),
    frame: require('../../../../assets/vampir/cizgi/on-plan-safak.webp'),
  },
};

// The timer's dial (its hole filled, so nothing shows between the dial and its middle).
export const DIAL_ART: ImageSourcePropType = require('../../../../assets/vampir/cizgi/kadran.webp');

// The pre-game page's moving logo (28 Kasım): the village emblem behind, the wordmark in front with
// its moon (the İ's dot) glowing, two bats crossing. Places in the design's 390-wide box.
export const VAMPIR_LOGO: GameLogoArt = {
  emblem: require('../../../../assets/vampir/logo/amblem.webp'),
  word: require('../../../../assets/vampir/logo/yazi.webp'),
  height: 240,
  emblemBox: { x: 107, y: 4, size: 176 },
  wordBox: { x: 50, y: 86, width: 290, height: 147 },
  rays: VAMPIR_STAGE.pinkSoft,
  spark: VAMPIR_STAGE.gold,
  outline: VAMPIR_STAGE.ink,
  sparks: [
    { x: 64, y: 30, size: 14 },
    { x: 306, y: 22, size: 12 },
    { x: 330, y: 104, size: 10 },
    { x: 40, y: 112, size: 10 },
  ],
  glow: { x: 170, y: 18, color: VAMPIR_STAGE.pink, size: 50 },
  bats: { color: VAMPIR_STAGE.bat, tops: [40, 120] },
};
