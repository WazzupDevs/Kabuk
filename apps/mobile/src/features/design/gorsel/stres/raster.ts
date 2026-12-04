import type { SkImage } from '@shopify/react-native-skia';
import { PixelRatio } from 'react-native';

import type { SpriteImage } from './scene';

// Measuring: a sprite's picture made once by Skia on a surface off the screen, at the screen's
// pixels (as RasterSvg.tsx); kept as a Skia image (one canvas) or as PNG text (the native player).
type SkiaLib = typeof import('@shopify/react-native-skia');
let lib: SkiaLib | null | undefined;
export function skia(): SkiaLib | null {
  if (lib !== undefined) return lib;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const l = require('@shopify/react-native-skia') as SkiaLib;
    lib = typeof l.Skia === 'object' && l.Skia !== null ? l : null;
  } catch {
    lib = null;
  }
  return lib;
}

const images = new Map<string, SkImage | null>();

export function spriteImage(img: SpriteImage): SkImage | null {
  const hit = images.get(img.key);
  if (hit !== undefined) return hit;
  const l = skia();
  let made: SkImage | null = null;
  if (l) {
    const ratio = PixelRatio.get();
    const pw = Math.max(1, Math.round(img.w * ratio));
    const ph = Math.max(1, Math.round(img.h * ratio));
    const svg = l.Skia.SVG.MakeFromString(img.xml);
    const surface = l.Skia.Surface.Make(pw, ph);
    if (svg && surface) {
      const canvas = surface.getCanvas();
      canvas.scale(pw / img.w, ph / img.h);
      canvas.drawSvg(svg, img.w, img.h);
      made = surface.makeImageSnapshot().makeNonTextureImage();
      surface.dispose();
    }
  }
  images.set(img.key, made);
  return made;
}

export function spriteBase64(img: SpriteImage): string | null {
  return spriteImage(img)?.encodeToBase64() ?? null;
}
