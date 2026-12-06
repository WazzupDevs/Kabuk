import { type FxMotion, type FxProp, valueAt } from '@/theme/capsuleFx';

// A set's card scene (Aktiviteler → Etkinlikler; the accessory canvas's "tanıtım kartı" boards): a
// drawing in a box, cut once into pictures: what stays still, and each thing that moves, small, with
// its motion (theme/capsuleFx.ts's kind: keyframes on a cycle). One canvas draws them in `order`
// (SetSceneCanvas.tsx); a frame moves, turns and fades the pictures, nothing is drawn again.

// A picture: its drawing (an SVG whose viewBox is its box) and its box in the scene's units.
export type ScenePart = { xml: string; x: number; y: number; w: number; h: number };

export type SceneSprite = ScenePart & {
  // The pivot of its turn and scale, in the scene's units.
  ox: number;
  oy: number;
  // How many of the scene's units one of its own is (a translate is in its own).
  k: number;
  // Its motion's place in `motions`.
  m: number;
  // The box it shows inside (a shine across a visor), in the scene's units.
  clip?: [number, number, number, number];
};

export type SetScene = {
  // Its box in its own units; the set card's 350 × 148 when it gives none.
  box?: { width: number; height: number };
  motions: FxMotion[];
  stills: ScenePart[];
  sprites: SceneSprite[];
  // What is drawn, back to front: a still picture (`s`) or a moving one (`m`).
  order: ({ s: number } | { m: number })[];
};

export const SCENE_BOX = { width: 350, height: 148 } as const;

// A motion's cycle as tables, one a property: its value at SAMPLES + 1 even steps of the cycle (the
// frame reads between two of them). The cycle starts at the motion's delay, as CSS has it.
const SAMPLES = 60;
const PROPS: readonly FxProp[] = ['tx', 'ty', 'rotate', 'scale', 'opacity'];

export type MotionTable = {
  ms: number;
  // Where the cycle stands at the clock's start (0…1).
  phase: number;
  tx: number[] | null;
  ty: number[] | null;
  rotate: number[] | null;
  scale: number[] | null;
  opacity: number[] | null;
};

export function motionTable(motion: FxMotion, k: number): MotionTable {
  const table = (prop: FxProp): number[] | null => {
    if (!motion.keys[prop]) return null;
    const unit = prop === 'tx' || prop === 'ty' ? k : prop === 'rotate' ? Math.PI / 180 : 1;
    return Array.from({ length: SAMPLES + 1 }, (_, i) => valueAt(motion, prop, i / SAMPLES) * unit);
  };
  const [tx, ty, rotate, scale, opacity] = PROPS.map(table);
  const p = -(motion.delay ?? 0) / motion.ms;
  return {
    ms: motion.ms,
    phase: p - Math.floor(p),
    tx: tx ?? null,
    ty: ty ?? null,
    rotate: rotate ?? null,
    scale: scale ?? null,
    opacity: opacity ?? null,
  };
}

// A table's value where the cycle stands (`c`: 0…1).
export function tableAt(table: number[], c: number): number {
  'worklet';
  const at = c * (table.length - 1);
  const i = Math.min(Math.floor(at), table.length - 2);
  const a = table[i] ?? 0;
  const b = table[i + 1] ?? a;
  return a + (b - a) * (at - i);
}
