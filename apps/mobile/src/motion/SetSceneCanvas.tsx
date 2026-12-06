import {
  Canvas,
  Circle,
  FilterMode,
  Group,
  Image,
  LinearGradient,
  MipmapMode,
  Rect,
  rect,
  Skia,
  type SkImage,
  vec,
} from '@shopify/react-native-skia';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { InteractionManager, PixelRatio } from 'react-native';
import {
  cancelAnimation,
  Easing,
  type SharedValue,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';

import {
  type MotionTable,
  motionTable,
  SCENE_BOX,
  type ScenePart,
  type SceneSprite,
  type SetScene,
  tableAt,
} from './setScene';

// A set's scene on one Skia canvas (setScene.ts). Read only through LazyScene's lazy import, so
// the app's launch never loads Skia for it. Every picture is made once, off the screen, at the
// screen's pixels, a few a turn after the screen has settled; until then the card shows its ground.
// A frame runs on the UI thread: one clock, each moving picture's place, turn, scale and fade read
// from its motion's table. The clock stands still off the screen, in the background and with reduce
// motion (the scene is then drawn as it stands).

export const SHARP = { filter: FilterMode.Linear, mipmap: MipmapMode.None };
// The clock's one run: six hours of milliseconds, straight.
const RUN = 6 * 60 * 60 * 1000;
// Pictures made a turn of the JavaScript thread.
const BATCH = 16;

function picture(part: ScenePart, unit: number, ratio: number): SkImage | null {
  const pw = Math.max(1, Math.round(part.w * unit * ratio));
  const ph = Math.max(1, Math.round(part.h * unit * ratio));
  const svg = Skia.SVG.MakeFromString(part.xml);
  const surface = Skia.Surface.Make(pw, ph);
  if (!svg || !surface) {
    svg?.dispose();
    surface?.dispose();
    return null;
  }
  const canvas = surface.getCanvas();
  canvas.scale(pw / part.w, ph / part.h);
  canvas.drawSvg(svg, part.w, part.h);
  const made = surface.makeImageSnapshot().makeNonTextureImage();
  surface.dispose();
  svg.dispose();
  return made;
}

export type Pictures = { stills: (SkImage | null)[]; sprites: (SkImage | null)[] };

// The scene's pictures at this width, made in turns; null until all are.
export function usePictures(scene: SetScene, unit: number): Pictures | null {
  const [made, setMade] = useState<{ scene: SetScene; unit: number; pictures: Pictures } | null>(
    null,
  );
  useEffect(() => {
    let live = true;
    const ratio = PixelRatio.get();
    const parts: ScenePart[] = [...scene.stills, ...scene.sprites];
    const images: (SkImage | null)[] = [];
    const step = () => {
      if (!live) return;
      for (let n = 0; n < BATCH && images.length < parts.length; n++) {
        const part = parts[images.length];
        images.push(part ? picture(part, unit, ratio) : null);
      }
      if (images.length < parts.length) {
        setTimeout(step, 0);
        return;
      }
      setMade({
        scene,
        unit,
        pictures: {
          stills: images.slice(0, scene.stills.length),
          sprites: images.slice(scene.stills.length),
        },
      });
    };
    const task = InteractionManager.runAfterInteractions(step);
    return () => {
      live = false;
      task.cancel();
      // Let go a moment later: the canvas may still draw this frame with them.
      setTimeout(() => images.forEach((i) => i?.dispose()), 500);
    };
  }, [scene, unit]);
  return made && made.scene === scene && made.unit === unit ? made.pictures : null;
}

function Mover({
  sprite,
  image,
  table,
  clock,
}: {
  sprite: SceneSprite;
  image: SkImage;
  table: MotionTable;
  clock: SharedValue<number>;
}) {
  const transform = useDerivedValue(() => {
    const at = clock.value / table.ms + table.phase;
    const c = at - Math.floor(at);
    return [
      { translateX: table.tx ? tableAt(table.tx, c) : 0 },
      { translateY: table.ty ? tableAt(table.ty, c) : 0 },
      { rotate: table.rotate ? tableAt(table.rotate, c) : 0 },
      { scale: table.scale ? tableAt(table.scale, c) : 1 },
    ];
  });
  const opacity = useDerivedValue(() => {
    if (!table.opacity) return 1;
    const at = clock.value / table.ms + table.phase;
    return tableAt(table.opacity, at - Math.floor(at));
  });
  const moved = (
    <Group transform={transform} origin={vec(sprite.ox, sprite.oy)}>
      <Image
        image={image}
        x={sprite.x}
        y={sprite.y}
        width={sprite.w}
        height={sprite.h}
        fit="fill"
        sampling={SHARP}
        opacity={opacity}
      />
    </Group>
  );
  if (!sprite.clip) return moved;
  const [x, y, w, h] = sprite.clip;
  return <Group clip={rect(x, y, w, h)}>{moved}</Group>;
}

export function SceneCanvas({
  scene,
  width,
  fallback,
}: {
  scene: SetScene;
  width: number;
  // Drawn in its place until its pictures are made (a still drawing of the same thing).
  fallback?: ReactNode;
}) {
  const box = scene.box ?? SCENE_BOX;
  const unit = width / box.width;
  const height = box.height * unit;
  const pictures = usePictures(scene, unit);
  const clock = useSceneClock(pictures !== null);

  if (!pictures) return fallback ?? null;
  return (
    <Canvas style={{ width, height }} pointerEvents="none">
      <Group transform={[{ scale: unit }]}>
        <SceneLayer scene={scene} pictures={pictures} clock={clock} />
      </Group>
    </Canvas>
  );
}

// The scenes' one clock: it runs while the screen is in front, motion is not reduced and there is
// something to move.
export function useSceneClock(ready: boolean): SharedValue<number> {
  const active = useLoopActive();
  const reduce = useReduceMotion();
  const on = active && !reduce && ready;
  const clock = useSharedValue(0);
  useEffect(() => {
    if (!on) return;
    clock.value = withTiming(clock.value + RUN, { duration: RUN, easing: Easing.linear });
    return () => cancelAnimation(clock);
  }, [on, clock]);
  return clock;
}

// A scene's pictures in its own units, back to front, inside whichever canvas holds it.
export function SceneLayer({
  scene,
  pictures,
  clock,
}: {
  scene: SetScene;
  pictures: Pictures;
  clock: SharedValue<number>;
}) {
  const tables = useMemo(
    () =>
      scene.sprites.map((s) => {
        const motion = scene.motions[s.m];
        return motion ? motionTable(motion, s.k) : null;
      }),
    [scene],
  );
  return (
    <>
      {scene.order.map((item, i) => {
        if ('s' in item) {
          const part = scene.stills[item.s];
          const image = pictures.stills[item.s];
          if (!part || !image) return null;
          return (
            <Image
              key={i}
              image={image}
              x={part.x}
              y={part.y}
              width={part.w}
              height={part.h}
              fit="fill"
              sampling={SHARP}
            />
          );
        }
        const sprite = scene.sprites[item.m];
        const image = pictures.sprites[item.m];
        const table = tables[item.m];
        if (!sprite || !image || !table) return null;
        return <Mover key={i} sprite={sprite} image={image} table={table} clock={clock} />;
      })}
    </>
  );
}

// A stage's pictures: every picture is made once for the stage's life and kept (the pieces of a set
// share most of theirs: the halo, the bare capsule), so a scene shown before is there at once.
// Until a new scene's pictures are made the one before stays.
type Shown = { scene: SetScene; pictures: Pictures };
function useStagePictures(scene: SetScene | null, unit: number): Shown | null {
  const kept = useRef(new Map<string, SkImage | null>());
  const [shown, setShown] = useState<Shown | null>(null);
  useEffect(() => {
    if (!scene || unit <= 0) return undefined;
    let live = true;
    const ratio = PixelRatio.get();
    const parts: ScenePart[] = [...scene.stills, ...scene.sprites];
    const name = (part: ScenePart) => `${unit} ${part.w} ${part.h} ${part.xml}`;
    let next = 0;
    const step = () => {
      if (!live) return;
      for (let n = 0; n < BATCH && next < parts.length; next++) {
        const part = parts[next];
        if (!part || kept.current.has(name(part))) continue;
        kept.current.set(name(part), picture(part, unit, ratio));
        n++;
      }
      if (next < parts.length) {
        setTimeout(step, 0);
        return;
      }
      const images = parts.map((part) => kept.current.get(name(part)) ?? null);
      setShown({
        scene,
        pictures: {
          stills: images.slice(0, scene.stills.length),
          sprites: images.slice(scene.stills.length),
        },
      });
    };
    const task = InteractionManager.runAfterInteractions(step);
    return () => {
      live = false;
      task.cancel();
    };
  }, [scene, unit]);
  useEffect(() => {
    const all = kept.current;
    return () => {
      // Let go a moment later: the canvas may still draw this frame with them.
      setTimeout(() => all.forEach((i) => i?.dispose()), 500);
    };
  }, []);
  return scene ? shown : null;
}

// Scenes by their own number, so one scene's movers are never handed another's tables.
const numbers = new WeakMap<SetScene, number>();
let count = 0;
function numberOf(scene: SetScene): number {
  let n = numbers.get(scene);
  if (n === undefined) {
    n = ++count;
    numbers.set(scene, n);
  }
  return n;
}

export type StageGround = { colors: readonly string[]; positions: readonly number[] };
export type StageRing = { size: number; ink: string; line: number };

// A whole stage as one picture on one canvas: its ground (a 135° gradient, as CSS draws it), thin
// rings round a middle, and a scene in its room. A frame moves the scene's pictures; the ground and
// the rings are part of the same drawing, no view lies under or over it. `fallback` stands in the
// room only until the first scene's pictures are made. No scene: the ground and the rings alone.
export function StageCanvas({
  scene,
  width,
  height,
  room,
  ground,
  rings,
  fallback,
}: {
  scene: SetScene | null;
  width: number;
  height: number;
  // The scene's room: its top and its height; the scene is as tall, in the stage's middle.
  room: { top: number; height: number };
  ground: StageGround;
  rings: readonly StageRing[];
  fallback?: ReactNode;
}) {
  const box = scene?.box ?? SCENE_BOX;
  const unit = room.height / box.height;
  const shown = useStagePictures(scene, unit);
  const clock = useSceneClock(shown !== null);
  // CSS's 135°: through the middle, towards the bottom right, as long as the box's two sides
  // along it.
  const reach = (width + height) / 4;
  const mid = { x: width / 2, y: room.top + room.height / 2 };
  return (
    <>
      <Canvas style={{ width, height }} pointerEvents="none">
        <Rect x={0} y={0} width={width} height={height}>
          <LinearGradient
            start={vec(width / 2 - reach, height / 2 - reach)}
            end={vec(width / 2 + reach, height / 2 + reach)}
            colors={[...ground.colors]}
            positions={[...ground.positions]}
          />
        </Rect>
        {rings.map((ring, i) => (
          <Circle
            key={i}
            cx={mid.x}
            cy={mid.y}
            r={(room.height * ring.size) / 2}
            color={ring.ink}
            style="stroke"
            strokeWidth={ring.line}
          />
        ))}
        {shown ? (
          <Group
            key={numberOf(shown.scene)}
            transform={[
              { translateX: mid.x - (box.width * unit) / 2 },
              { translateY: room.top },
              { scale: unit },
            ]}
          >
            <SceneLayer scene={shown.scene} pictures={shown.pictures} clock={clock} />
          </Group>
        ) : null}
      </Canvas>
      {scene && !shown ? fallback : null}
    </>
  );
}
