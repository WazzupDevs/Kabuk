import { textKey } from '@/lib/svgKey';
import { FX, type FxLayer, fxTree, insideCuts, placeOf, stillSvg } from '@/theme/capsuleFx';
import { type WholeMove, wholeMove } from '@/theme/capsuleSkia';

// Measuring (docs/decisions/kapsul-hareket-yontemi.md → Stres): a capsule's drawing as sprites, the
// same for every way that draws them from pictures (one Skia canvas, the native player): each
// still layer and each picture of a motion inside a clip one picture made once, each moving layer
// its pivot and curves (theme/capsuleSkia.ts → wholeMove, the picture way's own numbers).

export type SpriteImage = { key: string; xml: string; w: number; h: number };

// `win`: a picture of a motion inside its clip, shown while its clock (every `ms`) is in [from, to).
export type SpriteNode =
  | {
      k: 'img';
      img: string;
      x: number;
      y: number;
      w: number;
      h: number;
      win: { ms: number; from: number; to: number } | null;
    }
  | { k: 'move'; move: WholeMove; kids: SpriteNode[] };

export type SpriteScene = { size: number; nodes: SpriteNode[]; images: SpriteImage[] };

function imageOf(images: Map<string, SpriteImage>, xml: string, w: number, h: number): string {
  const key = `${Math.round(w * 100)}x${Math.round(h * 100)}:${textKey(xml)}`;
  if (!images.has(key)) images.set(key, { key, xml, w, h });
  return key;
}

const scenes = new Map<string, SpriteScene>();

export function spriteScene(xml: string, size: number, ratio: number): SpriteScene {
  const id = `${size}|${ratio}|${xml}`;
  const hit = scenes.get(id);
  if (hit) return hit;
  const images = new Map<string, SpriteImage>();
  const tree = fxTree(xml);
  let nodes: SpriteNode[];
  if (!tree) {
    nodes = [
      {
        k: 'img',
        img: imageOf(images, stillSvg(xml), size, size),
        x: 0,
        y: 0,
        w: size,
        h: size,
        win: null,
      },
    ];
  } else {
    const place = placeOf(tree.box, size, size);
    const walk = (layers: readonly FxLayer[]): SpriteNode[] =>
      layers.flatMap((l): SpriteNode[] => {
        if (l.kind === 'still') {
          return [
            {
              k: 'img',
              img: imageOf(images, l.xml, size, size),
              x: 0,
              y: 0,
              w: size,
              h: size,
              win: null,
            },
          ];
        }
        if (l.kind === 'inside') {
          const ms = FX[l.fx]?.ms ?? 1000;
          return insideCuts(l, place, ratio).map((c) => ({
            k: 'img',
            img: imageOf(images, c.xml, c.crop.width, c.crop.height),
            x: c.crop.left,
            y: c.crop.top,
            w: c.crop.width,
            h: c.crop.height,
            win: { ms, from: c.from, to: c.to },
          }));
        }
        const kids = walk(l.layers);
        const move = wholeMove(l, place);
        return move ? [{ k: 'move', move, kids }] : kids;
      });
    nodes = walk(tree.layers);
  }
  const scene = { size, nodes, images: [...images.values()] };
  scenes.set(id, scene);
  return scene;
}
