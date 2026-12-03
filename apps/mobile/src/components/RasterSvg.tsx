import { useEffect, useState } from 'react';
import { Image, PixelRatio, View } from 'react-native';

import { createLru } from '@/lib/lru';
import { rasterOn } from '@/lib/motionLimits';
import { textKey } from '@/lib/svgKey';

import { CachedSvg } from './CachedSvg';

// Measuring (docs/decisions/kapsul-hareket-yontemi.md): an SVG drawn once into a picture by Skia
// on a surface off the screen, and shown as one image view. react-native-svg keeps an Android
// object for every element of the drawing (a moving capsule: hundreds); this keeps one. Skia is
// read only when this way is on (the import is lazy, once).
type SkiaLib = typeof import('@shopify/react-native-skia');
let lib: SkiaLib | null = null;
let loading: Promise<SkiaLib | null> | null = null;
function loadSkia(): Promise<SkiaLib | null> {
  // A require, not import(): the measuring bundle (Metro --no-dev) does not split chunks.
  loading ??= Promise.resolve().then(() => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const l = require('@shopify/react-native-skia') as SkiaLib;
      lib = typeof l.Skia === 'object' && l.Skia !== null ? l : null;
    } catch {
      lib = null;
    }
    return lib;
  });
  return loading;
}

const KEEP = 400;
const made = createLru<string>(KEEP);
const waiting = new Map<string, Promise<string | null>>();

function keyOf(xml: string, width: number, height: number): string {
  return `${width}x${height}:${textKey(xml)}`;
}

// The picture as a PNG address, made now (Skia read): null when the drawing does not read.
function draw(l: SkiaLib, xml: string, width: number, height: number): string | null {
  const ratio = PixelRatio.get();
  const pw = Math.max(1, Math.round(width * ratio));
  const ph = Math.max(1, Math.round(height * ratio));
  const svg = l.Skia.SVG.MakeFromString(xml);
  const surface = l.Skia.Surface.Make(pw, ph);
  if (!svg || !surface) return null;
  const canvas = surface.getCanvas();
  canvas.scale(pw / width, ph / height);
  canvas.drawSvg(svg, width, height);
  const image = surface.makeImageSnapshot();
  const data = image.encodeToBase64();
  image.dispose();
  surface.dispose();
  return `data:image/png;base64,${data}`;
}

function picture(xml: string, width: number, height: number): Promise<string | null> {
  const key = keyOf(xml, width, height);
  const hit = made.get(key);
  if (hit !== undefined) return Promise.resolve(hit);
  let p = waiting.get(key);
  if (!p) {
    p = loadSkia().then((l) => {
      let uri: string | null = null;
      try {
        uri = l ? draw(l, xml, width, height) : null;
      } catch {
        uri = null;
      }
      if (uri) made.set(key, uri);
      waiting.delete(key);
      return uri;
    });
    waiting.set(key, p);
  }
  return p;
}

function RasterPicture({ xml, width, height }: { xml: string; width: number; height: number }) {
  const key = keyOf(xml, width, height);
  const [uri, setUri] = useState<string | null>(() => made.get(key) ?? null);
  useEffect(() => {
    if (uri !== null) return undefined;
    let live = true;
    void picture(xml, width, height).then((u) => {
      if (live && u) setUri(u);
    });
    return () => {
      live = false;
    };
  }, [uri, xml, width, height]);
  if (uri === null) return <View style={{ width, height }} />;
  return <Image source={{ uri, width, height }} style={{ width, height }} fadeDuration={0} />;
}

// What FxSvg draws a picture with: the image way while it is on (measuring), else CachedSvg.
export function FxPicture({ xml, width, height }: { xml: string; width: number; height: number }) {
  return rasterOn() ? (
    <RasterPicture xml={xml} width={width} height={height} />
  ) : (
    <CachedSvg xml={xml} width={width} height={height} />
  );
}
