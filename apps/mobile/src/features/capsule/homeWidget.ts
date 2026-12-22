import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import { tr } from '@/i18n/tr';

import { hoursText, posesKey, poseSvg, WIDGET_POSES } from './homePoses';

// The home screen widget's phone side (modules/skall-widget; docs/SPEC_V4.md §4.AJ). A build from
// before it has no such module, nor has iOS: everything here is then nothing.
type SkallWidget = {
  setEnabled(on: boolean): void;
  key(): string | null;
  save(
    key: string,
    pictures: Record<string, string>,
    hours: string,
    labels: Record<string, string>,
  ): Promise<void>;
  clear(): void;
  canPin(): boolean;
  pin(): boolean;
};

const native =
  Platform.OS === 'android' ? requireOptionalNativeModule<SkallWidget>('SkallWidget') : null;

export const hasHomeWidget = native !== null;

export function setHomeWidgetOn(on: boolean): void {
  native?.setEnabled(on);
}

export function canPinKanki(): boolean {
  return native?.canPin() ?? false;
}

export function pinKanki(): boolean {
  return native?.pin() ?? false;
}

export function forgetHomeKanki(): void {
  native?.clear();
}

// The picture's side: a 2 × 2 card on a dense screen.
const SIDE = 480;

// The look's four pictures, made once and given to the widget; nothing when it has them already.
// Skia is read only here (as components/skiaInside.ts does). `live`: false once the account or the
// look changed meanwhile.
export async function drawHomeKanki(look: string, live: () => boolean): Promise<void> {
  const key = posesKey(look);
  if (!native || native.key() === key) return;
  const { Skia } = await import('@shopify/react-native-skia');
  const pictures: Record<string, string> = {};
  for (const pose of WIDGET_POSES) {
    const svg = Skia.SVG.MakeFromString(poseSvg(look, pose));
    const surface = svg ? Skia.Surface.Make(SIDE, SIDE) : null;
    if (!svg || !surface) throw new Error(`home widget: ${pose} not drawn`);
    surface.getCanvas().drawSvg(svg, SIDE, SIDE);
    surface.flush();
    const image = surface.makeImageSnapshot();
    pictures[pose] = image.encodeToBase64();
    image.dispose();
    surface.dispose();
    svg.dispose();
  }
  if (live()) await native.save(key, pictures, hoursText(), tr.homeWidget.poses);
}
