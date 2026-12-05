import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, type ViewStyle } from 'react-native';

import { CachedSvg } from '@/components/CachedSvg';
import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';
import {
  SIGNUP_FRAMES,
  sceneColours,
  type SignupLayer,
  type SignupSceneKey,
} from '@/theme/signupScene';
import { SIGNUP_LAYERS } from '@/theme/signupScenes.generated';
import { useTheme } from '@/theme/ThemeProvider';

// The canvas's keyframes eased as CSS's ease-in-out, a stretch at a time.
const EASE = Easing.bezier(0.42, 0, 0.58, 1);

type AnimatedTransform = Animated.WithAnimatedObject<ViewStyle>['transform'];

// A sign-up scene's moving parts (the canvas's loops: the buddies' bob, the bulbs, the neon, the
// steam, the lamp, the sparkles, the balloons): each drawn once in its own small picture over the
// still scene and moved whole on the native driver, only transform and opacity (loopGuard.test.ts).
// They run only while the screen is on top with the app in front (useLoopActive); with reduce
// motion they stand still. Nothing here reads the step's state: the scene's layers are fixed.
export function SceneMotion({ scene, scale }: { scene: SignupSceneKey; scale: number }) {
  const { scheme } = useTheme();
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const layers = SIGNUP_LAYERS[scene];
  const xmls = useMemo(
    () => layers.map((l) => sceneColours(l.svg, scheme, scene)),
    [layers, scheme, scene],
  );
  return (
    <>
      {layers.map((layer, i) => (
        <Moving key={i} layer={layer} xml={xmls[i] ?? layer.svg} s={scale} go={active && !reduce} />
      ))}
    </>
  );
}

function Moving({
  layer,
  xml,
  s,
  go,
}: {
  layer: SignupLayer;
  xml: string;
  s: number;
  go: boolean;
}) {
  const [v] = useState(() => new Animated.Value(0));
  const frames = SIGNUP_FRAMES[layer.kind];
  useEffect(() => {
    if (!go) return undefined;
    // From keyframe to keyframe, each stretch eased; the loop starts again from the first.
    const steps = frames.times.slice(1).map((t, i) =>
      Animated.timing(v, {
        toValue: i + 1,
        duration: (t - (frames.times[i] ?? 0)) * layer.ms,
        easing: EASE,
        useNativeDriver: true,
      }),
    );
    const run = Animated.sequence([
      Animated.delay(layer.delay),
      Animated.loop(Animated.sequence(steps)),
    ]);
    run.start();
    return () => {
      run.stop();
      v.setValue(0);
    };
  }, [go, v, frames, layer.ms, layer.delay]);

  const input = frames.times.map((_, i) => i);
  const at = (out: readonly number[]) =>
    v.interpolate({ inputRange: input, outputRange: [...out] });
  const transform: Record<string, Animated.AnimatedInterpolation<string | number>>[] = [];
  if (frames.y) transform.push({ translateY: at(frames.y.map((y) => y * s)) });
  if (frames.rotate) {
    transform.push({
      rotate: v.interpolate({
        inputRange: input,
        outputRange: frames.rotate.map((d) => `${d}deg`),
      }),
    });
  }
  if (frames.scale) transform.push({ scale: at(frames.scale) });
  const [x, y, w, h] = layer.box;
  const origin = layer.origin;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: 'absolute', left: x * s, top: y * s, width: w * s, height: h * s },
        origin ? { transformOrigin: [(origin[0] - x) * s, (origin[1] - y) * s, 0] } : null,
        { transform: transform as unknown as AnimatedTransform },
        frames.opacity ? { opacity: at(frames.opacity) } : null,
      ]}
    >
      <CachedSvg xml={xml} width={w * s} height={h * s} />
    </Animated.View>
  );
}
