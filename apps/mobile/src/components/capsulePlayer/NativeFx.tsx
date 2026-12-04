import type { SkImage } from '@shopify/react-native-skia';
import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { PixelRatio, Platform, View } from 'react-native';

import { useLoopActive } from '@/components/Loader';
import { nativeCapsulesOn } from '@/lib/motionLimits';

import { stillOf, useFxMoving } from '../FxSvg';
import { FxPicture } from '../RasterSvg';
import { type SpriteImage, type SpriteScene, spriteScene } from './scene';

// The native player (skall-glass → CapsuleSpriteView.kt; docs/decisions/kapsul-hareket-yontemi.md →
// Stres testi): a moving drawing's pictures made once by Skia and given to the player, its layers
// and curves once; while it moves nothing goes between JavaScript and the player, a frame only
// turns, moves and fades the platform's own layers (RenderNode, Android 10 and later). Where the
// player is not (iOS, Android 9 and earlier) the drawing is FxSvg's, as before.

type NativeProps = {
  scene: string;
  round: boolean;
  playing: boolean;
  style: { width: number; height: number };
};
type SpriteModule = {
  putSprites?: (sprites: Record<string, string>) => Promise<void>;
  dropSprites?: (keys: string[]) => void;
  setSpriteMode?: (fps: number, one: boolean, merge: boolean) => void;
};

// The player only where the installed build has it (an update reaching an older build runs this
// code without it): its module's functions there, and its view.
function playerModule(): Required<SpriteModule> | null {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 29) return null;
  const m = requireOptionalNativeModule<SpriteModule>('SkallGlass');
  if (!m?.putSprites || !m.dropSprites || !m.setSpriteMode) return null;
  return m as Required<SpriteModule>;
}
const native = playerModule();
const NativeView = (() => {
  if (!native) return null;
  try {
    return requireNativeView<NativeProps>('SkallGlass', 'CapsuleSpriteView');
  } catch {
    return null;
  }
})();

// Measuring: the player's clock and still pictures (gorsel route: `&fps=`, `&bir=1`, `&birles=1`).
export function setSpriteMode(fps: number, one: boolean, merge: boolean): void {
  native?.setSpriteMode(fps, one, merge);
}

// Where the player draws the moving drawings (the owner's call, 4 Aralık: the chats first).
const PlayerHere = createContext(false);

export function NativeFxScope({ children }: { children: ReactNode }) {
  return <PlayerHere.Provider value>{children}</PlayerHere.Provider>;
}

// Whether `xml` is drawn by the player here: a moving drawing inside NativeFxScope where the player
// is (the measuring route: every one with `&yerel=1`, none with `&yerel=0`).
export function useNativeFx(xml: string): boolean {
  const here = useContext(PlayerHere);
  const moving = useFxMoving(xml);
  const measuring = nativeCapsulesOn();
  return !!NativeView && moving && (measuring ?? here);
}

// A picture at the screen's pixels as PNG text, made by Skia off the screen.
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

export function spritePicture(img: SpriteImage): SkImage | null {
  const l = skia();
  if (!l) return null;
  const ratio = PixelRatio.get();
  const pw = Math.max(1, Math.round(img.w * ratio));
  const ph = Math.max(1, Math.round(img.h * ratio));
  const svg = l.Skia.SVG.MakeFromString(img.xml);
  const surface = l.Skia.Surface.Make(pw, ph);
  if (!svg || !surface) return null;
  const canvas = surface.getCanvas();
  canvas.scale(pw / img.w, ph / img.h);
  canvas.drawSvg(svg, img.w, img.h);
  const made = surface.makeImageSnapshot().makeNonTextureImage();
  surface.dispose();
  return made;
}

function spritePng(img: SpriteImage): string | null {
  const made = spritePicture(img);
  if (!made) return null;
  const png = made.encodeToBase64();
  made.dispose();
  return png;
}

// The pictures the player holds: each given once, kept while a drawing on the screen uses it, the
// unused ones beyond KEEP let go (oldest first).
const KEEP = 240;
const sent = new Map<string, Promise<void>>();
const done = new Set<string>();
const users = new Map<string, number>();

function letGo(): void {
  if (sent.size <= KEEP) return;
  const drop: string[] = [];
  for (const key of sent.keys()) {
    if (sent.size - drop.length <= KEEP) break;
    if ((users.get(key) ?? 0) > 0 || !done.has(key)) continue;
    drop.push(key);
  }
  if (drop.length === 0) return;
  for (const key of drop) {
    sent.delete(key);
    done.delete(key);
  }
  native?.dropSprites(drop);
}

function use(scene: SpriteScene, by: 1 | -1): void {
  for (const img of scene.images) {
    const n = (users.get(img.key) ?? 0) + by;
    if (n > 0) users.set(img.key, n);
    else users.delete(img.key);
  }
}

function given(scene: SpriteScene): boolean {
  return scene.images.every((img) => done.has(img.key));
}

function give(scene: SpriteScene): Promise<void> {
  const out: Record<string, string> = {};
  const waits: Promise<void>[] = [];
  for (const img of scene.images) {
    const hit = sent.get(img.key);
    if (hit) {
      waits.push(hit);
      continue;
    }
    const png = spritePng(img);
    if (png) out[img.key] = png;
  }
  const keys = Object.keys(out);
  if (keys.length > 0) {
    if (!native) return Promise.resolve();
    const p = native.putSprites(out).then(() => {
      for (const key of keys) done.add(key);
    });
    for (const key of keys) sent.set(key, p);
    waits.push(p);
  }
  return Promise.all(waits).then(() => undefined);
}

const texts = new WeakMap<SpriteScene, string>();
function sceneText(scene: SpriteScene): string {
  const hit = texts.get(scene);
  if (hit !== undefined) return hit;
  const made = JSON.stringify({ nodes: scene.nodes });
  texts.set(scene, made);
  return made;
}

// A moving drawing drawn by the player (only where useNativeFx says so): its still picture until
// the player holds its pictures (once for each picture, whatever shows it). `round`: cut to the
// circle (a capsule's face). It moves while its screen is on top with the app in front.
export function NativeFx({
  xml,
  width,
  height,
  round = false,
}: {
  xml: string;
  width: number;
  height: number;
  round?: boolean;
}) {
  const scene = useMemo(
    () => spriteScene(xml, width, height, PixelRatio.get()),
    [xml, width, height],
  );
  const [ready, setReady] = useState<SpriteScene | null>(() => (given(scene) ? scene : null));
  const playing = useLoopActive();
  useEffect(() => {
    use(scene, 1);
    let live = true;
    if (!given(scene)) {
      void give(scene).then(() => {
        if (live) setReady(scene);
      });
    }
    return () => {
      live = false;
      use(scene, -1);
      letGo();
    };
  }, [scene]);
  if (!NativeView) return <View style={{ width, height }} />;
  if (ready !== scene && !given(scene)) {
    return <FxPicture xml={stillOf(xml)} width={width} height={height} />;
  }
  return (
    <NativeView
      scene={sceneText(scene)}
      round={round}
      playing={playing}
      style={{ width, height }}
    />
  );
}
