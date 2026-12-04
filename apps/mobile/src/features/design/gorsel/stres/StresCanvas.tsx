import { Canvas, createPicture, Picture, Skia, type SkImage } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { PixelRatio } from 'react-native';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';

import { lookSvg } from '@/theme/capsuleLook';
import { moveMatrixAt, moveOpacityAt, type WholeMove } from '@/theme/capsuleSkia';

import { spritePicture } from '@/components/capsulePlayer/NativeFx';
import { type SpriteImage, type SpriteNode, spriteScene } from '@/components/capsulePlayer/scene';

const pictures = new Map<string, SkImage | null>();
function spriteImage(img: SpriteImage): SkImage | null {
  const hit = pictures.get(img.key);
  if (hit !== undefined) return hit;
  const made = spritePicture(img);
  pictures.set(img.key, made);
  return made;
}

// Measuring (Stres → `tek`): every capsule of the grid on one Skia canvas, its pictures made once,
// the canvas's picture recorded again on every frame on the UI thread with each layer's matrix
// (the one shared surface the proposal asks about).

// 0: a move begins (`m`), 1: it ends, 2: a picture (`i` into the images), shown while its clock
// (every `ms`, 0: always) is in [from, to).
type Op =
  | { o: 0; m: WholeMove }
  | { o: 1 }
  | {
      o: 2;
      i: number;
      x: number;
      y: number;
      w: number;
      h: number;
      ms: number;
      from: number;
      to: number;
    };

export type Cell = { x: number; y: number; look: string };

export function StresCanvas({
  cells,
  size,
  width,
  height,
}: {
  cells: readonly Cell[];
  size: number;
  width: number;
  height: number;
}) {
  const data = useMemo(() => {
    const ratio = PixelRatio.get();
    const images: SkImage[] = [];
    const at = new Map<string, number>();
    const looks = new Map<string, Op[]>();
    const opsOf = (look: string): Op[] => {
      const hit = looks.get(look);
      if (hit) return hit;
      const scene = spriteScene(lookSvg(look, 'av'), size, size, ratio);
      for (const img of scene.images) {
        if (at.has(img.key)) continue;
        const made = spriteImage(img);
        at.set(img.key, made ? images.length : -1);
        if (made) images.push(made);
      }
      const ops: Op[] = [];
      const walk = (nodes: readonly SpriteNode[]) => {
        for (const n of nodes) {
          if (n.k === 'img') {
            const i = at.get(n.img) ?? -1;
            if (i < 0) continue;
            ops.push({
              o: 2,
              i,
              x: n.x,
              y: n.y,
              w: n.w,
              h: n.h,
              ms: n.win?.ms ?? 0,
              from: n.win?.from ?? 0,
              to: n.win?.to ?? 1,
            });
          } else {
            ops.push({ o: 0, m: n.move });
            walk(n.kids);
            ops.push({ o: 1 });
          }
        }
      };
      walk(scene.nodes);
      looks.set(look, ops);
      return ops;
    };
    const placed = cells.map((c) => ({ x: c.x, y: c.y, ops: opsOf(c.look) }));
    return { images, placed };
  }, [cells, size]);

  const time = useSharedValue(0);
  useFrameCallback((f) => {
    'worklet';
    time.value = f.timestamp;
  });
  const { images, placed } = data;
  const picture = useDerivedValue(() => {
    const now = time.value;
    return createPicture(
      (canvas) => {
        const paint = Skia.Paint();
        const r = size / 2;
        const alphas: number[] = [1];
        for (const cell of placed) {
          canvas.save();
          canvas.translate(cell.x, cell.y);
          canvas.clipRRect(Skia.RRectXY(Skia.XYWHRect(0, 0, size, size), r, r), 1, true);
          for (const op of cell.ops) {
            if (op.o === 0) {
              const t = (now % op.m.ms) / op.m.ms;
              canvas.save();
              canvas.concat(moveMatrixAt(op.m, t));
              alphas.push((alphas[alphas.length - 1] ?? 1) * moveOpacityAt(op.m, t));
            } else if (op.o === 1) {
              canvas.restore();
              alphas.pop();
            } else {
              if (op.ms > 0) {
                const t = (now % op.ms) / op.ms;
                if (t < op.from || t >= op.to) continue;
              }
              const img = images[op.i];
              if (!img) continue;
              paint.setAlphaf(alphas[alphas.length - 1] ?? 1);
              canvas.drawImageRect(
                img,
                Skia.XYWHRect(0, 0, img.width(), img.height()),
                Skia.XYWHRect(op.x, op.y, op.w, op.h),
                paint,
              );
            }
          }
          canvas.restore();
        }
      },
      { width, height },
    );
  });
  return (
    <Canvas style={{ width, height }}>
      <Picture picture={picture} />
    </Canvas>
  );
}
