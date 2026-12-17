import { createLru } from '../../lib/lru';
import { textKey } from '../../lib/svgKey';
import { FX, type FxLayer, fxTree, insideCuts, placeOf, stillSvg } from '../../theme/capsuleFx';
import { type WholeMove, wholeMove } from '../../theme/capsuleSkia';

// A moving drawing (a capsule, a set balloon's ornament) as sprites, for the native player
// (NativeFx.tsx) and the stress test's one Skia canvas (docs/decisions/kapsul-hareket-yontemi.md):
// each still layer and each picture of a motion inside a clip one picture made once, each moving
// layer its pivot and curves (theme/capsuleSkia.ts → wholeMove, the picture way's own numbers).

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

export type SpriteScene = {
  width: number;
  height: number;
  nodes: SpriteNode[];
  images: SpriteImage[];
};

export function imageOf(
  images: Map<string, SpriteImage>,
  xml: string,
  w: number,
  h: number,
): string {
  const key = `${Math.round(w * 100)}x${Math.round(h * 100)}:${textKey(xml)}`;
  if (!images.has(key)) images.set(key, { key, xml, w, h });
  return key;
}

const scenes = createLru<SpriteScene>(400);

export function spriteScene(
  xml: string,
  width: number,
  height: number,
  ratio: number,
): SpriteScene {
  const id = `${width}x${height}|${ratio}|${xml}`;
  const hit = scenes.get(id);
  if (hit) return hit;
  const images = new Map<string, SpriteImage>();
  const tree = fxTree(xml);
  let nodes: SpriteNode[];
  if (!tree) {
    nodes = [
      {
        k: 'img',
        img: imageOf(images, stillSvg(xml), width, height),
        x: 0,
        y: 0,
        w: width,
        h: height,
        win: null,
      },
    ];
  } else {
    const place = placeOf(tree.box, width, height);
    const walk = (layers: readonly FxLayer[]): SpriteNode[] =>
      layers.flatMap((l): SpriteNode[] => {
        if (l.kind === 'still') {
          return [
            {
              k: 'img',
              img: imageOf(images, l.xml, width, height),
              x: 0,
              y: 0,
              w: width,
              h: height,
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
  const scene = { width, height, nodes, images: [...images.values()] };
  scenes.set(id, scene);
  return scene;
}
