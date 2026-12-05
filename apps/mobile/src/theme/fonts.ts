// The app's text is Inter (the owner's call, 5 Aralık: the closest open face to X's Chirp): five
// weights as files in assets/fonts/ with their licence (Inter-OFL.txt), as Roboto 700 for what v46
// sets in system-ui (the notice over the tab bar), not a package, so the app's dependencies stay as
// they are. The games keep Plus Jakarta Sans (their own type and Signum's measured widths), one
// import per weight (the package root would bundle every weight of the family). Every file is a JS
// asset loaded with expo-font at runtime, so it travels with an OTA update: no config plugin, no
// native change (docs/SPEC_V4.md §4.C, step 4.2).
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import type { FontSource } from 'expo-font';

import type { FontName, FontSet } from './tokens';

const FONT_ASSETS: Record<FontName, FontSource> = {
  Inter_400Regular: require('../../assets/fonts/Inter_400Regular.ttf'),
  Inter_500Medium: require('../../assets/fonts/Inter_500Medium.ttf'),
  Inter_600SemiBold: require('../../assets/fonts/Inter_600SemiBold.ttf'),
  Inter_700Bold: require('../../assets/fonts/Inter_700Bold.ttf'),
  Inter_800ExtraBold: require('../../assets/fonts/Inter_800ExtraBold.ttf'),
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  Roboto_700Bold: require('../../assets/fonts/Roboto_700Bold.ttf'),
};

// What the games draw with, loaded with the set (theme/kibrit.ts, sprengja.ts, krot.ts, riso.ts…).
const GAME_FONTS: readonly FontName[] = [
  'PlusJakartaSans_500Medium',
  'PlusJakartaSans_600SemiBold',
  'PlusJakartaSans_700Bold',
  'PlusJakartaSans_800ExtraBold',
];

// The files the theme needs, for `useFonts`.
export function fontsOf(set: FontSet): Record<string, FontSource> {
  const map: Record<string, FontSource> = {};
  for (const name of [...Object.values(set), ...GAME_FONTS]) map[name] = FONT_ASSETS[name];
  return map;
}
