import { requireNativeModule, requireNativeView } from 'expo';
import { useEffect, useMemo, useState } from 'react';
import { PixelRatio, Platform, View } from 'react-native';

import { lookSvg } from '@/theme/capsuleLook';

import { spriteBase64 } from './raster';
import { type SpriteScene, spriteScene } from './scene';

// Measuring (docs/decisions/kapsul-hareket-yontemi.md → Stres): a capsule drawn by the native
// player (skall-glass → CapsuleSpriteView.kt): its pictures made once and given to the player, its
// layers and curves once; nothing goes between JavaScript and the player while it moves.
type NativeProps = { scene: string; style: { width: number; height: number } };
const NativeView =
  Platform.OS === 'android'
    ? requireNativeView<NativeProps>('SkallGlass', 'CapsuleSpriteView')
    : null;
type SpriteModule = {
  putSprites: (sprites: Record<string, string>) => Promise<void>;
  setSpriteMode: (fps: number, one: boolean, trim: boolean, merge: boolean) => void;
};
const native = () => requireNativeModule<SpriteModule>('SkallGlass');

export function setSpriteMode(fps: number, one: boolean, trim: boolean, merge: boolean): void {
  if (Platform.OS === 'android') native().setSpriteMode(fps, one, trim, merge);
}

const sent = new Map<string, Promise<void>>();

function send(scene: SpriteScene): Promise<void> {
  const out: Record<string, string> = {};
  const waits: Promise<void>[] = [];
  for (const img of scene.images) {
    const hit = sent.get(img.key);
    if (hit) {
      waits.push(hit);
      continue;
    }
    const b64 = spriteBase64(img);
    if (b64) out[img.key] = b64;
  }
  if (Object.keys(out).length > 0) {
    const p = native().putSprites(out);
    for (const key of Object.keys(out)) sent.set(key, p);
    waits.push(p);
  }
  return Promise.all(waits).then(() => undefined);
}

export function NativeCapsule({ look, size }: { look: string; size: number }) {
  const scene = useMemo(
    () => spriteScene(lookSvg(look, 'av'), size, PixelRatio.get()),
    [look, size],
  );
  const json = useMemo(() => JSON.stringify({ nodes: scene.nodes }), [scene]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    void send(scene).then(() => {
      if (live) setReady(true);
    });
    return () => {
      live = false;
    };
  }, [scene]);
  if (!NativeView || !ready) return <View style={{ width: size, height: size }} />;
  return <NativeView scene={json} style={{ width: size, height: size }} />;
}
