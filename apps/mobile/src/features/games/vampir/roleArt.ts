import type { VampirRole } from '@shared/vampir.ts';
import type { ImageSourcePropType } from 'react-native';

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
