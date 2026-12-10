import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, View, type ViewStyle } from 'react-native';

import { CachedSvg } from '@/components/CachedSvg';
import { loopMove } from '@/components/capsulePlayer/loopKit';
import { hasPlayer, NativeScene } from '@/components/capsulePlayer/NativeFx';
import {
  imageOf,
  type SpriteImage,
  type SpriteNode,
  type SpriteScene,
} from '@/components/capsulePlayer/scene';
import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';
import {
  type EmptySceneId,
  FRAMES,
  SCENE_H,
  SCENE_W,
  type SceneLayer,
  type SceneMove,
  sceneLayers,
} from '@/theme/emptyScenes';
import { useTheme } from '@/theme/ThemeProvider';

export type { EmptySceneId };

// The board's keyframes eased as CSS's ease-in-out, a stretch at a time.
const EASE = Easing.bezier(0.42, 0, 0.58, 1);

type AnimatedTransform = Animated.WithAnimatedObject<ViewStyle>['transform'];

type Props = {
  scene: EmptySceneId;
  // The box it is drawn in; the scene keeps its own shape inside it, in the middle.
  width: number;
  height: number;
  testID?: string;
};

// The scene for the player (components/capsulePlayer): each layer one picture, a moving one under
// its move (the board's keyframes, each stretch eased; a delay is where on the shared clock it
// starts), about its own turning point or its box's middle.
function playerScene(layers: readonly SceneLayer[], s: number): SpriteScene {
  const images = new Map<string, SpriteImage>();
  const nodes = layers.map((layer): SpriteNode => {
    const [x, y, w, h] = layer.box;
    const img: SpriteNode = {
      k: 'img',
      img: imageOf(images, layer.svg, w * s, h * s),
      x: x * s,
      y: y * s,
      w: w * s,
      h: h * s,
      win: null,
    };
    const move = layer.move;
    if (!move) return img;
    const f = FRAMES[move.kind];
    const origin = move.origin ?? [x + w / 2, y + h / 2];
    return {
      k: 'move',
      move: loopMove({
        ms: move.ms,
        delay: move.delay,
        times: f.times,
        origin: [origin[0] * s, origin[1] * s],
        x: f.x?.map((v) => v * s),
        y: f.y?.map((v) => v * s),
        rotate: f.rotate,
        scale: f.scale,
        opacity: f.opacity,
      }),
      kids: [img],
    };
  });
  return { width: SCENE_W * s, height: SCENE_H * s, nodes, images: [...images.values()] };
}

// An empty, error or offline state's drawn scene (theme/emptyScenes.ts). Where the player is
// (Android 10 and later; docs/decisions/kapsul-hareket-yontemi.md → "Kalan döngüler") the whole
// scene is one view: its layers pictures made once off the screen's thread, the moving ones moved
// by the player's clock. Elsewhere its layers are drawn once each (CachedSvg) and the moving ones
// moved whole on the native driver (loopGuard.test.ts), only transform and opacity. The motions
// run only while the screen is on top with the app in front (useLoopActive); with reduce motion
// the scene stands still.
export function EmptyScene({ scene, width, height, testID }: Props) {
  const { scheme } = useTheme();
  const layers = sceneLayers(scene, scheme);
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const go = active && !reduce;
  const s = Math.min(width / SCENE_W, height / SCENE_H);
  const played = useMemo(
    () => (hasPlayer && !reduce ? playerScene(layers, s) : null),
    [layers, s, reduce],
  );
  const drawn = layers.map((layer, i) =>
    layer.move ? (
      <Moving key={i} layer={layer} move={layer.move} s={s} go={go && !played} />
    ) : (
      <View key={i} style={place(layer, s)}>
        <CachedSvg xml={layer.svg} width={layer.box[2] * s} height={layer.box[3] * s} />
      </View>
    ),
  );
  return (
    <View
      testID={testID}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ width, height }}
    >
      <View
        style={{
          position: 'absolute',
          left: (width - SCENE_W * s) / 2,
          top: (height - SCENE_H * s) / 2,
          width: SCENE_W * s,
          height: SCENE_H * s,
        }}
      >
        {played ? (
          <NativeScene scene={played} width={SCENE_W * s} height={SCENE_H * s} waiting={drawn} />
        ) : (
          drawn
        )}
      </View>
    </View>
  );
}

function place(layer: SceneLayer, s: number) {
  const [x, y, w, h] = layer.box;
  return {
    position: 'absolute' as const,
    left: x * s,
    top: y * s,
    width: w * s,
    height: h * s,
  };
}

function Moving({
  layer,
  move,
  s,
  go,
}: {
  layer: SceneLayer;
  move: SceneMove;
  s: number;
  go: boolean;
}) {
  const [v] = useState(() => new Animated.Value(0));
  const frames = FRAMES[move.kind];
  useEffect(() => {
    if (!go) return undefined;
    // From keyframe to keyframe, each stretch eased; the loop starts again from the first.
    const steps = frames.times.slice(1).map((t, i) =>
      Animated.timing(v, {
        toValue: i + 1,
        duration: (t - (frames.times[i] ?? 0)) * move.ms,
        easing: EASE,
        useNativeDriver: true,
      }),
    );
    const run = Animated.sequence([
      Animated.delay(move.delay ?? 0),
      Animated.loop(Animated.sequence(steps)),
    ]);
    run.start();
    return () => {
      run.stop();
      v.setValue(0);
    };
  }, [go, v, frames, move.ms, move.delay]);

  const input = frames.times.map((_, i) => i);
  const at = (out: readonly number[]) =>
    v.interpolate({ inputRange: input, outputRange: [...out] });
  const transform: Record<string, Animated.AnimatedInterpolation<string | number>>[] = [];
  if (frames.x) transform.push({ translateX: at(frames.x.map((x) => x * s)) });
  if (frames.y) transform.push({ translateY: at(frames.y.map((y) => y * s)) });
  if (frames.rotate)
    transform.push({
      rotate: v.interpolate({
        inputRange: input,
        outputRange: frames.rotate.map((d) => `${d}deg`),
      }),
    });
  if (frames.scale) transform.push({ scale: at(frames.scale) });
  const [bx, by] = layer.box;
  const origin = move.origin;
  return (
    <Animated.View
      style={[
        place(layer, s),
        origin ? { transformOrigin: [(origin[0] - bx) * s, (origin[1] - by) * s, 0] } : null,
        { transform: transform as unknown as AnimatedTransform },
        frames.opacity ? { opacity: at(frames.opacity) } : null,
      ]}
    >
      <CachedSvg xml={layer.svg} width={layer.box[2] * s} height={layer.box[3] * s} />
    </Animated.View>
  );
}
