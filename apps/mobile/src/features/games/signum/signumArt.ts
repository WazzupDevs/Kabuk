import type { ImageSourcePropType } from 'react-native';

import type { GameLogoArt } from '@/motion/GameLogo';
import { SIGNUM_STAGE as S } from '@/theme/signum';

// Signum's stormy harbour (the owner's cartoon set, 28 Kasım): the scene's layers, the timer's
// porthole, the role cards and the end's cards. Words, the key map and the board are drawn by code.
const art = (name: string): ImageSourcePropType => ASSETS[name] as ImageSourcePropType;
const ASSETS: Record<string, ImageSourcePropType> = {
  deniz: require('../../../../assets/signum/cizgi/deniz.webp'),
  bulut: require('../../../../assets/signum/cizgi/bulut.webp'),
  dalga: require('../../../../assets/signum/cizgi/dalga.webp'),
  'fener-mor': require('../../../../assets/signum/cizgi/fener-mor.webp'),
  'fener-pembe': require('../../../../assets/signum/cizgi/fener-pembe.webp'),
  tekne: require('../../../../assets/signum/cizgi/tekne.webp'),
  simsek: require('../../../../assets/signum/cizgi/simsek.webp'),
  lomboz: require('../../../../assets/signum/cizgi/lomboz.webp'),
  'kart-arka': require('../../../../assets/signum/cizgi/kart-arka.webp'),
  'kaptan-mor': require('../../../../assets/signum/cizgi/kaptan-mor.webp'),
  'kaptan-pembe': require('../../../../assets/signum/cizgi/kaptan-pembe.webp'),
  'tahminci-mor': require('../../../../assets/signum/cizgi/tahminci-mor.webp'),
  'tahminci-pembe': require('../../../../assets/signum/cizgi/tahminci-pembe.webp'),
  kara: require('../../../../assets/signum/cizgi/kara.webp'),
  'kazanan-mor': require('../../../../assets/signum/cizgi/kazanan-mor.webp'),
  'kazanan-pembe': require('../../../../assets/signum/cizgi/kazanan-pembe.webp'),
  'logo-yazi': require('../../../../assets/signum/cizgi/logo-yazi.webp'),
  'logo-amblem': require('../../../../assets/signum/cizgi/logo-amblem.webp'),
};

export const signumArt = {
  sky: art('deniz'),
  clouds: art('bulut'),
  waves: art('dalga'),
  lighthouse: { a: art('fener-mor'), b: art('fener-pembe') },
  boat: art('tekne'),
  bolt: art('simsek'),
  porthole: art('lomboz'),
  back: art('kart-arka'),
  captain: { a: art('kaptan-mor'), b: art('kaptan-pembe') },
  guesser: { a: art('tahminci-mor'), b: art('tahminci-pembe') },
  black: art('kara'),
  winner: { a: art('kazanan-mor'), b: art('kazanan-pembe') },
};

// The pre-game page's moving logo (28 Kasım): the lighthouse emblem behind, the wordmark in front
// with the light turning from its lighthouse (the "I"). Places in the design's 390-wide box.
export const SIGNUM_LOGO: GameLogoArt = {
  emblem: art('logo-amblem'),
  word: art('logo-yazi'),
  height: 246,
  emblemBox: { x: 102, y: 10, size: 186 },
  wordBox: { x: 25, y: 112, width: 340, height: 126 },
  rays: S.gold,
  spark: S.gold,
  outline: S.ink,
  sparks: [
    { x: 70, y: 40, size: 14 },
    { x: 300, y: 30, size: 12 },
    { x: 330, y: 110, size: 10 },
    { x: 46, y: 118, size: 10 },
  ],
  beam: { x: 83, y: 44, color: S.beam, length: 260 },
};
