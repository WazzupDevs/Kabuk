import type { ImageSourcePropType } from 'react-native';

import type { GameLogoArt } from '@/motion/GameLogo';
import { KAUPHOLL_STAGE as S } from '@/theme/kauphollStage';

// Kaupholl's Nordic market hall (the owner's woodcut set, 28 Kasım): the hall and the night through
// its window, the lantern, the question card, the coin and its pouch, the price tag, the chest and
// the winner's frame (its photo disc cut clear, the photo drawn behind it). Words, numbers and
// names are drawn by code.
export const kauphollCizgi = {
  sky: require('../../../../assets/kaupholl/cizgi/gokyuzu.webp'),
  aurora: require('../../../../assets/kaupholl/cizgi/aurora.webp'),
  hall: require('../../../../assets/kaupholl/cizgi/salon.webp'),
  lantern: require('../../../../assets/kaupholl/cizgi/fener.webp'),
  back: require('../../../../assets/kaupholl/cizgi/kart-arka.webp'),
  front: require('../../../../assets/kaupholl/cizgi/kart-on.webp'),
  coin: require('../../../../assets/kaupholl/cizgi/jeton.webp'),
  pouch: require('../../../../assets/kaupholl/cizgi/kese.webp'),
  tag: require('../../../../assets/kaupholl/cizgi/etiket.webp'),
  chest: require('../../../../assets/kaupholl/cizgi/sandik.webp'),
  winner: require('../../../../assets/kaupholl/cizgi/kazanan.webp'),
} satisfies Record<string, ImageSourcePropType>;

// The pre-game page's moving logo: the market balance behind, the carved wordmark in front.
export const KAUPHOLL_LOGO: GameLogoArt = {
  emblem: require('../../../../assets/kaupholl/cizgi/logo-amblem.webp'),
  word: require('../../../../assets/kaupholl/cizgi/logo-yazi.webp'),
  height: 220,
  emblemBox: { x: 120, y: 0, size: 150 },
  wordBox: { x: 50, y: 122, width: 290, height: 93 },
  rays: S.rays,
  spark: S.coin,
  outline: S.ink,
  sparks: [
    { x: 96, y: 40, size: 14 },
    { x: 280, y: 30, size: 12 },
    { x: 300, y: 104, size: 10 },
    { x: 70, y: 100, size: 10 },
  ],
};
