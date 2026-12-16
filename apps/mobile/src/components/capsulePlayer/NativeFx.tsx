import type { SkImage } from '@shopify/react-native-skia';
import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { type ReactNode, useEffect, useState } from 'react';
import { PixelRatio, Platform, View } from 'react-native';
import {
  createWorkletRuntime,
  runOnRuntimeAsync,
  type WorkletRuntime,
} from 'react-native-worklets';

import { useLoopActive } from '@/components/Loader';
import { nativeCapsulesOn } from '@/lib/motionLimits';

import { stillOf, useFxMoving } from '../fxMotion';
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
  style: { width: number; height: number; position?: 'absolute'; left?: number; top?: number };
};
type SpriteModule = {
  putSpritePixels?: (key: string, width: number, height: number, pixels: Uint8Array) => void;
  spritesSettled?: () => Promise<void>;
  dropSprites?: (keys: string[]) => void;
  setSpriteMode?: (fps: number, one: boolean, merge: boolean) => void;
  // 0.17.0: the scene read by the player off the main thread, ahead of its first view. A build
  // without it reads the scene as the view first draws, as before.
  warmSpriteScene?: (scene: string) => Promise<void>;
};

// The player only where the installed build has it (an update reaching an older build runs this
// code without it): its module's functions there, and its view.
type Player = Required<Omit<SpriteModule, 'warmSpriteScene'>> &
  Pick<SpriteModule, 'warmSpriteScene'>;
function playerModule(): Player | null {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 29) return null;
  const m = requireOptionalNativeModule<SpriteModule>('SkallGlass');
  if (!m?.putSpritePixels || !m.spritesSettled || !m.dropSprites || !m.setSpriteMode) return null;
  return m as Player;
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

// Whether `xml` is drawn by the player: every moving drawing where the player is (the owner's call,
// 4 Aralık; the measuring route turns it off with `&yerel=0`).
export function useNativeFx(xml: string): boolean {
  const moving = useFxMoving(xml);
  return !!NativeView && moving && nativeCapsulesOn() !== false;
}

// Whether the player is here and on (Süsle's stage keeps its canvas under the player's view then).
export function playerOn(): boolean {
  return !!NativeView && nativeCapsulesOn() !== false;
}

// A picture at the screen's pixels, made by Skia off the screen.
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

// The pictures are drawn on a thread of their own (a worklet runtime; Skia draws there as it does
// for its own video loading), the JavaScript thread only hands their pixels on: a new look never
// holds it (Telegram makes its stickers' frames off the frame's thread too). Where that thread
// cannot be made, they are drawn here.
type Job = { xml: string; w: number; h: number; pw: number; ph: number };
type Drawn = { w: number; h: number; px: Uint8Array } | null;

function drawJobs(
  sk: SkiaLib['Skia'],
  jobs: readonly Job[],
  colorType: number,
  alphaType: number,
): Drawn[] {
  'worklet';
  return jobs.map((j) => {
    const svg = sk.SVG.MakeFromString(j.xml);
    const surface = sk.Surface.Make(j.pw, j.ph);
    if (!svg || !surface) return null;
    const canvas = surface.getCanvas();
    canvas.scale(j.pw / j.w, j.ph / j.h);
    canvas.drawSvg(svg, j.w, j.h);
    const image = surface.makeImageSnapshot();
    const px = image.readPixels(0, 0, { width: j.pw, height: j.ph, colorType, alphaType });
    image.dispose();
    surface.dispose();
    return px instanceof Uint8Array ? { w: j.pw, h: j.ph, px } : null;
  });
}

let runtime: WorkletRuntime | null | undefined;
function drawThread(): WorkletRuntime | null {
  if (runtime !== undefined) return runtime;
  try {
    runtime = createWorkletRuntime({ name: 'capsule-sprites' });
  } catch {
    runtime = null;
  }
  return runtime;
}

function drawn(jobs: Job[]): Promise<Drawn[]> {
  const l = skia();
  if (!l) return Promise.resolve(jobs.map(() => null));
  const at = threadBad ? null : drawThread();
  const colorType = l.ColorType.RGBA_8888 as number;
  const alphaType = l.AlphaType.Premul as number;
  if (at) {
    return runOnRuntimeAsync(at, drawJobs, l.Skia, jobs, colorType, alphaType).catch(() =>
      drawJobs(l.Skia, jobs, colorType, alphaType),
    );
  }
  return Promise.resolve(drawJobs(l.Skia, jobs, colorType, alphaType));
}

// Measuring (gorsel route → olcum/buyuk): how long making a drawing's pictures and giving them
// takes on the JavaScript thread, nothing kept: [drawing, reading and giving] in ms.
export function spriteCost(xml: string, width: number, height: number): [number, number] {
  const l = skia();
  const start = performance.now();
  const made = spriteScene(xml, width, height, PixelRatio.get()).images.map(spritePicture);
  const drawn = performance.now();
  for (const m of made) {
    if (!m || !l) continue;
    m.readPixels(0, 0, {
      width: m.width(),
      height: m.height(),
      colorType: l.ColorType.RGBA_8888,
      alphaType: l.AlphaType.Premul,
    });
    m.dispose();
  }
  return [drawn - start, performance.now() - drawn];
}

// The pictures the player holds: each given once, kept while a drawing on the screen uses it, the
// unused ones beyond KEEP let go (oldest first).
const KEEP = 240;
const sent = new Map<string, Promise<void>>();
const done = new Set<string>();
const users = new Map<string, number>();

// After a second: a screen built again lets its old drawings go before its new ones take the same
// pictures (React runs every cleanup before the new effects).
let letting = false;
function letGoSoon(): void {
  if (letting || sent.size <= KEEP) return;
  letting = true;
  setTimeout(() => {
    letting = false;
    letGo();
  }, 1000);
}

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

// What went wrong making pictures, for the test builds' frame counter (JankPill): pictures made,
// those drawn again on this thread (the picture thread gave none, or an empty one where this
// thread drew something), and those that could not be made at all.
const stats = { made: 0, again: 0, failed: 0 };
export function spriteStats(): { made: number; again: number; failed: number } {
  return { ...stats };
}

// Whether a picture's pixels draw anything (its alpha, sampled).
function hasInk(px: Uint8Array): boolean {
  const step = Math.max(4, Math.floor(px.length / 4 / 4096) * 4);
  for (let i = 3; i < px.length; i += step) if (px[i] !== 0) return true;
  return false;
}

// The picture thread's picture, or (when it gave none, or an empty one) the same drawn on this
// thread: on a phone where the picture thread's pictures came empty, every moving drawing was an
// empty view (the ticket's capsule, the empty states' scenes; 9 Aralık). A picture empty both ways
// draws nothing by itself and is given as it is. Null: it could not be made.
let threadBad = false;
function checked(first: Drawn, job: Job): Drawn {
  if (first && hasInk(first.px)) {
    stats.made += 1;
    return first;
  }
  const l = skia();
  const here = l
    ? (drawJobs(l.Skia, [job], l.ColorType.RGBA_8888 as number, l.AlphaType.Premul as number)[0] ??
      null)
    : null;
  if (!here) {
    stats.failed += 1;
    return null;
  }
  if (hasInk(here.px)) {
    stats.again += 1;
    threadBad = true;
  } else stats.made += 1;
  return here;
}

// A drawing's pictures the player does not hold yet: drawn off this thread, their pixels given (the
// player cuts them off this thread too), ready once it holds them all.
function give(scene: SpriteScene): Promise<void> {
  const waits: Promise<void>[] = [];
  const mine: SpriteImage[] = [];
  for (const img of scene.images) {
    const hit = sent.get(img.key);
    if (hit) waits.push(hit);
    else if (native) mine.push(img);
  }
  if (mine.length > 0 && native) {
    const player = native;
    const ratio = PixelRatio.get();
    const jobs = mine.map((img) => ({
      xml: img.xml,
      w: img.w,
      h: img.h,
      pw: Math.max(1, Math.round(img.w * ratio)),
      ph: Math.max(1, Math.round(img.h * ratio)),
    }));
    const made: SpriteImage[] = [];
    const p = drawn(jobs)
      .then((out) => {
        out.forEach((first, i) => {
          const img = mine[i];
          const job = jobs[i];
          if (!img || !job) return;
          const d = checked(first, job);
          if (!d) return;
          player.putSpritePixels(img.key, d.w, d.h, d.px);
          made.push(img);
        });
        return player.spritesSettled();
      })
      .then(() => {
        for (const img of made) done.add(img.key);
        // A picture that could not be made is asked for again by the next drawing that needs it;
        // until then its drawing stays on its still picture (never an empty view).
        for (const img of mine) if (!done.has(img.key)) sent.delete(img.key);
      });
    for (const img of mine) sent.set(img.key, p);
    waits.push(p);
  }
  return Promise.all(waits).then(() => undefined);
}

// The scenes cut so far, the newest few (a capsule's is some tens of kilobytes of text).
const SCENES_KEPT = 32;
const scenes = new Map<string, SpriteScene>();
function sceneKey(xml: string, width: number, height: number, ratio: number): string {
  return `${width}|${height}|${ratio}|${xml}`;
}
function sceneOf(xml: string, width: number, height: number, ratio: number): SpriteScene {
  const key = sceneKey(xml, width, height, ratio);
  const hit = scenes.get(key);
  if (hit) return hit;
  const made = spriteScene(xml, width, height, ratio);
  scenes.set(key, made);
  if (scenes.size > SCENES_KEPT) {
    const oldest = scenes.keys().next().value;
    if (oldest !== undefined) scenes.delete(oldest);
  }
  return made;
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
// circle (a capsule's face). `waiting`: what stands in its place until then, its still picture's
// views when not given (FxSvg gives the whole canvas's still drawing where it has one: the
// picture's views were the profile ticket's first frames, some 100 ms, 5 Aralık). It moves while
// its screen is on top with the app in front. `under`: see NativeScene. `on` false: no scene is cut and no
// picture made, only what is under stays (a still drawing in a place a moving one may take).
export function NativeFx({
  xml,
  width,
  height,
  round = false,
  waiting,
  under,
  on = true,
}: {
  xml: string;
  width: number;
  height: number;
  round?: boolean;
  waiting?: ReactNode;
  under?: (shown: boolean) => ReactNode;
  on?: boolean;
}) {
  // The scene is cut after the first frames (a capsule's took the JavaScript thread some 60 ms
  // in the frames the profile opened with, 5 Aralık), its still picture standing in meanwhile;
  // once cut it is kept, so a drawing shown again has it at once.
  const ratio = PixelRatio.get();
  const key = sceneKey(xml, width, height, ratio);
  const [made, setMade] = useState<{ key: string; scene: SpriteScene } | null>(null);
  const cut = made?.key === key ? made.scene : (scenes.get(key) ?? null);
  const scene = on ? cut : null;
  useEffect(() => {
    if (cut || !on) return undefined;
    const id = setTimeout(() => setMade({ key, scene: sceneOf(xml, width, height, ratio) }), 0);
    return () => clearTimeout(id);
  }, [cut, on, key, xml, width, height, ratio]);
  return (
    <NativeScene
      scene={scene}
      width={width}
      height={height}
      round={round}
      {...(under ? { under } : null)}
      waiting={
        under ? null : (waiting ?? <FxPicture xml={stillOf(xml)} width={width} height={height} />)
      }
    />
  );
}

// Whether the player is here (Android 10 and later, a build that has it).
export const hasPlayer = !!NativeView;

// A scene of pictures and moves drawn by the player, one view: `waiting` stands in its place until
// the player holds its pictures (once for each picture, whatever shows it); `scene` null: not cut
// yet. It moves while its screen is on top with the app in front, unless `held`. `under`:
// drawn under the player's view and kept there whatever the scene, told whether the player's view
// is over it (Süsle's stage: its one canvas stays in the tree, the player's view comes and goes
// over it, so no change of look shows an empty frame; `waiting` is not used with it).
export function NativeScene({
  scene,
  width,
  height,
  round = false,
  held = false,
  waiting,
  under,
}: {
  scene: SpriteScene | null;
  width: number;
  height: number;
  round?: boolean;
  held?: boolean;
  waiting: ReactNode;
  under?: (shown: boolean) => ReactNode;
}) {
  const [ready, setReady] = useState<SpriteScene | null>(() =>
    scene && given(scene) ? scene : null,
  );
  const playing = useLoopActive() && !held;
  useEffect(() => {
    if (!scene) return undefined;
    use(scene, 1);
    let live = true;
    if (!given(scene)) {
      void give(scene)
        // Read by the player before its view comes (a scene that cannot be is read by the view).
        .then(() => native?.warmSpriteScene?.(sceneText(scene)).catch(() => undefined))
        .then(() => {
          if (live && given(scene)) setReady(scene);
        });
    }
    return () => {
      live = false;
      use(scene, -1);
      letGoSoon();
    };
  }, [scene]);
  if (under) {
    const shown = !!NativeView && !!scene && (ready === scene || given(scene));
    return (
      <View style={{ width, height }}>
        {under(shown)}
        {NativeView && scene && shown ? (
          <NativeView
            scene={sceneText(scene)}
            round={round}
            playing={playing}
            style={{ position: 'absolute', left: 0, top: 0, width, height }}
          />
        ) : null}
      </View>
    );
  }
  if (!NativeView) return <View style={{ width, height }} />;
  if (!scene || (ready !== scene && !given(scene))) return waiting;
  return (
    <NativeView
      scene={sceneText(scene)}
      round={round}
      playing={playing}
      style={{ width, height }}
    />
  );
}
