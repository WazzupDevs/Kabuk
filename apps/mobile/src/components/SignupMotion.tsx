import { useMemo } from 'react';

import { CachedSvg } from '@/components/CachedSvg';
import { loopMove } from '@/components/capsulePlayer/loopKit';
import { NativeLoop } from '@/components/capsulePlayer/NativeLoop';
import {
  SIGNUP_FRAMES,
  sceneColours,
  type SignupLayer,
  type SignupSceneKey,
} from '@/theme/signupScene';
import { SIGNUP_LAYERS } from '@/theme/signupScenes.generated';
import { useTheme } from '@/theme/ThemeProvider';

// The canvas's keyframes eased as CSS's ease-in-out, a stretch at a time.
const EASE = [0.42, 0, 0.58, 1] as const;

// A sign-up scene's moving parts (the canvas's loops: the buddies' bob, the bulbs, the neon, the
// steam, the lamp, the sparkles, the balloons): each drawn once in its own small picture over the
// still scene and moved whole by the player's clock (NativeLoop), only transform and opacity. They
// run only while the screen is on top with the app in front; with reduce motion they stand still. Nothing here reads the step's state: the scene's layers are fixed.
export function SceneMotion({ scene, scale }: { scene: SignupSceneKey; scale: number }) {
  const { scheme } = useTheme();
  const layers = SIGNUP_LAYERS[scene];
  const xmls = useMemo(
    () => layers.map((l) => sceneColours(l.svg, scheme, scene)),
    [layers, scheme, scene],
  );
  return (
    <>
      {layers.map((layer, i) => (
        <Moving key={i} layer={layer} xml={xmls[i] ?? layer.svg} s={scale} />
      ))}
    </>
  );
}

function Moving({ layer, xml, s }: { layer: SignupLayer; xml: string; s: number }) {
  const frames = SIGNUP_FRAMES[layer.kind];
  const [x, y, w, h] = layer.box;
  const origin = layer.origin;
  const ox = origin ? (origin[0] - x) * s : (w * s) / 2;
  const oy = origin ? (origin[1] - y) * s : (h * s) / 2;
  const move = useMemo(
    () =>
      loopMove({
        ms: layer.ms,
        ease: EASE,
        times: frames.times,
        delay: layer.delay,
        origin: [ox, oy],
        y: frames.y?.map((v) => v * s),
        rotate: frames.rotate,
        scale: frames.scale,
        opacity: frames.opacity,
      }),
    [layer.ms, layer.delay, frames, ox, oy, s],
  );
  return (
    <NativeLoop
      move={move}
      plainRest
      style={{ position: 'absolute', left: x * s, top: y * s, width: w * s, height: h * s }}
    >
      <CachedSvg xml={xml} width={w * s} height={h * s} />
    </NativeLoop>
  );
}
