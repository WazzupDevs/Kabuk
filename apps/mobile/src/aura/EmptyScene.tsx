import { useMemo } from 'react';
import { View } from 'react-native';

import { CachedSvg } from '@/components/CachedSvg';
import { loopMove } from '@/components/capsulePlayer/loopKit';
import { hasPlayer, NativeScene } from '@/components/capsulePlayer/NativeFx';
import {
  imageOf,
  type SpriteImage,
  type SpriteNode,
  type SpriteScene,
} from '@/components/capsulePlayer/scene';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { type EmptySceneId, pastelOf, pastelStillOf } from '@/theme/pastelArt';
import { PASTEL_H, PASTEL_MS, PASTEL_TIMES, PASTEL_W, type PastelNode } from '@/theme/pastelScenes';

export type { EmptySceneId };

type Props = {
  scene: EmptySceneId;
  // The box it is drawn in; the scene keeps its own shape inside it, in the middle.
  width: number;
  height: number;
  testID?: string;
};

// An empty, error or offline state's drawn scene (theme/pastelArt.ts). Where the player is
// (Android 10 and later; docs/decisions/kapsul-hareket-yontemi.md → "Kalan döngüler") its still
// parts are pictures made once off the screen's thread and its moving groups are moved by the
// player's clock, one 4 s turn; elsewhere, and with reduce motion, the scene stands still in one
// picture.
export function EmptyScene({ scene, width, height, testID }: Props) {
  const reduce = useReduceMotion();
  const s = Math.min(width / PASTEL_W, height / PASTEL_H);
  const played = useMemo(
    () => (hasPlayer && !reduce ? playerScene(pastelOf(scene), s) : null),
    [scene, s, reduce],
  );
  const still = <CachedSvg xml={pastelStillOf(scene)} width={PASTEL_W * s} height={PASTEL_H * s} />;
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
          left: (width - PASTEL_W * s) / 2,
          top: (height - PASTEL_H * s) / 2,
          width: PASTEL_W * s,
          height: PASTEL_H * s,
        }}
      >
        {played ? (
          <NativeScene scene={played} width={PASTEL_W * s} height={PASTEL_H * s} waiting={still} />
        ) : (
          still
        )}
      </View>
    </View>
  );
}

function playerScene(list: readonly PastelNode[], s: number): SpriteScene {
  const images = new Map<string, SpriteImage>();
  const walk = (ns: readonly PastelNode[]): SpriteNode[] =>
    ns.map((n): SpriteNode => {
      if (n.k === 'img') {
        const [x, y, w, h] = n.image.box;
        return {
          k: 'img',
          img: imageOf(images, n.image.svg, w * s, h * s),
          x: x * s,
          y: y * s,
          w: w * s,
          h: h * s,
          win: null,
        };
      }
      const m = n.move;
      return {
        k: 'move',
        move: loopMove({
          ms: PASTEL_MS,
          times: PASTEL_TIMES,
          ease: 'linear',
          origin: [m.origin[0] * s, m.origin[1] * s],
          x: m.x?.map((v) => v * s),
          y: m.y?.map((v) => v * s),
          rotate: m.rotate,
          scaleX: m.scaleX,
          scaleY: m.scaleY,
          opacity: m.opacity,
        }),
        kids: walk(n.kids),
      };
    });
  const nodes = walk(list);
  return { width: PASTEL_W * s, height: PASTEL_H * s, nodes, images: [...images.values()] };
}
