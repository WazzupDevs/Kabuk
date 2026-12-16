// A capsule buddy (kanki) as a looping Lottie animation, made from the capsule drawing library
// (apps/mobile/src/theme/capsuleDrawing.js; read only, nothing drawn here). The Lottie trial, 16
// Aralık (docs/decisions/lottie-deneme.md): the same file is meant for the app (Skia's Skottie),
// promo videos and the web site; `pnpm lottie` writes it for any look code.
//
// The look is cut into the library's own layers with its public `svg()` alone: each part is drawn
// on a bare capsule and what lands before and after the body is that part's back and front. The
// pieces are checked to add up to the library's whole drawing, so the file draws exactly what the
// app draws. The idle loop is the app's (theme/aura.ts → MOTION.idle; lottie.test.ts checks the
// numbers): the figure floats `floatPx` up and back on a sine curve, `floatMs` each way, and blinks
// for `blinkMs` with the eyes squashed to `blinkClosed` about the app's eye line
// (theme/capsuleLook.ts → EYE_LINE); the head part sways a little (`SWAY`, the trial's own value:
// the motion standard has no number for it).
import LOOK, { type LookParts, type LookSlot } from '../../apps/mobile/src/theme/capsuleDrawing.js';

import { type LottieShape, type Shape, shapeGroup, shapesOf } from './svgLottie.ts';

// theme/aura.ts → MOTION.idle (floatPx in dp at a figure drawn `REF_DP` tall; see FIG).
export const IDLE = { floatPx: 4, floatMs: 1300, blinkMs: 160, blinkClosed: 0.12 } as const;
// theme/capsuleLook.ts → EYE_LINE: the blink squashes the eyes about this line.
export const EYE_LINE = 20.5;
// The head part's sway: degrees each way, about a point on top of the head (drawing units).
export const SWAY = { deg: 3, pivot: [24, 12] as const, slot: 'h' as LookSlot };

// The figure's box (aura/Buddy.tsx → FIG_BOX: room for hats and antennas above the 48 × 66
// capsule), drawn `SCALE` px to a unit.
export const FIG = { x: -8, y: -16, w: 64, h: 84 } as const;
export const SCALE = 4;
// The float is `floatPx` dp on a figure this many dp tall (the trial's reference: the figure box
// drawn one dp to a unit). A figure drawn taller floats proportionally more.
export const REF_DP = FIG.h;
export const FPS = 60;

const SLOTS = ['c', 'e', 'h', 'f', 'm', 'n'] as const satisfies readonly LookSlot[];
const PART_SLOTS = ['h', 'f', 'm', 'n'] as const;

export function parseLook(code: string): LookParts {
  const out: LookParts = {};
  for (const token of code.trim().split(/\s+/)) {
    const [slot, id] = token.split(':');
    if (!slot || !id) continue;
    if (!(SLOTS as readonly string[]).includes(slot)) {
      throw new Error(`slot not handled in the trial: ${token} (gift accessories come later)`);
    }
    out[slot as LookSlot] = id;
  }
  return out;
}

function inner(look: LookParts): string {
  const svg = LOOK.svg(look, 'fig');
  const m = svg.match(/^<svg\b[^>]*>([\s\S]*)<\/svg>$/);
  if (!m) throw new Error('unexpected drawing');
  return m[1] ?? '';
}

// The drawing's pieces in its order (theme/capsuleDrawing.js → parts: the head's, face's and
// neck's backs, body, eyes, mouth, then the neck's, face's and head's fronts), each tagged with its
// slot and side.
export type Piece = { slot: LookSlot | 'body'; side: 'back' | 'front' | 'only'; svg: string };

export function pieces(look: LookParts): Piece[] {
  const c = look.c;
  const plain = inner({ c, e: 'klasik' });
  const other = inner({ c, e: 'koyu' });
  let n = 0;
  while (n < plain.length && plain[n] === other[n]) n++;
  const body = plain.slice(0, plain.lastIndexOf('>', n - 1) + 1);
  const withEyes = inner({ c, e: look.e });
  if (!withEyes.startsWith(body)) throw new Error('body not found');
  const eyes = withEyes.slice(body.length);
  const split = (slot: (typeof PART_SLOTS)[number]) => {
    const id = look[slot];
    if (!id) return { back: '', front: '' };
    const whole = inner({ c, e: look.e, [slot]: id });
    const at = whole.indexOf(body + eyes);
    if (at < 0) throw new Error(`part not found: ${slot}:${id}`);
    return { back: whole.slice(0, at), front: whole.slice(at + body.length + eyes.length) };
  };
  const [h, f, m, nk] = PART_SLOTS.map(split) as [
    ReturnType<typeof split>,
    ReturnType<typeof split>,
    ReturnType<typeof split>,
    ReturnType<typeof split>,
  ];
  if (m.back) throw new Error('a mouth part drawn behind the body: not handled');
  const out: Piece[] = [
    { slot: 'h', side: 'back', svg: h.back },
    { slot: 'f', side: 'back', svg: f.back },
    { slot: 'n', side: 'back', svg: nk.back },
    { slot: 'body', side: 'only', svg: body },
    { slot: 'e', side: 'only', svg: eyes },
    { slot: 'm', side: 'front', svg: m.front },
    { slot: 'n', side: 'front', svg: nk.front },
    { slot: 'f', side: 'front', svg: f.front },
    { slot: 'h', side: 'front', svg: h.front },
  ].filter((p) => p.svg) as Piece[];
  // The pieces must add up to the library's own drawing, character for character.
  if (out.map((p) => p.svg).join('') !== inner(look)) {
    throw new Error('the pieces do not add up to the drawing');
  }
  return out;
}

type Role = 'still' | 'blink' | 'sway';

const frames = (ms: number) => Math.round((ms / 1000) * FPS);

// The loop: up and down once (2 × floatMs), one blink late in it.
export function timing() {
  const half = frames(IDLE.floatMs);
  const loop = 2 * half;
  const blink = frames(IDLE.blinkMs);
  const blinkAt = Math.round(loop * 0.62);
  return { half, loop, blink, blinkAt };
}

// Easing.inOut(Easing.sin) as a Lottie curve (easeInOutSine's usual cubic).
const SINE = { o: { x: [0.37], y: [0] }, i: { x: [0.63], y: [1] } };

function animatedTransform(role: Role, still: boolean): LottieShape {
  const { half, loop, blink, blinkAt } = timing();
  const fixed = (v: unknown) => ({ a: 0, k: v });
  const base = {
    ty: 'tr',
    p: fixed([0, 0]),
    a: fixed([0, 0]),
    s: fixed([100, 100]),
    r: fixed(0),
    o: fixed(100),
    sk: fixed(0),
    sa: fixed(0),
  };
  if (still) return base;
  if (role === 'blink') {
    const open = [100, 100];
    const shut = [100, Math.round(IDLE.blinkClosed * 1e4) / 100];
    return {
      ...base,
      p: fixed([0, EYE_LINE]),
      a: fixed([0, EYE_LINE]),
      s: {
        a: 1,
        k: [
          { t: 0, s: open, h: 1 },
          { t: blinkAt, s: shut, h: 1 },
          { t: blinkAt + blink, s: open, h: 1 },
          { t: loop, s: open },
        ],
      },
    };
  }
  if (role === 'sway') {
    const [px, py] = SWAY.pivot;
    return {
      ...base,
      p: fixed([px, py]),
      a: fixed([px, py]),
      r: {
        a: 1,
        k: [
          { t: 0, s: [-SWAY.deg], ...SINE },
          { t: half, s: [SWAY.deg], ...SINE },
          { t: loop, s: [-SWAY.deg] },
        ],
      },
    };
  }
  return base;
}

// The roles of a piece's shapes, in drawing order: the eyes blink, the swaying slot sways.
function roleOf(piece: Piece, shape: Shape): Role {
  if (piece.slot === 'e' && /\beye\b/.test(shape.cls)) return 'blink';
  if (piece.slot === SWAY.slot) return 'sway';
  return 'still';
}

export type Lottie = Record<string, unknown> & { layers: LottieShape[] };

// `still`: the same file without its motion (the check against the drawing uses it).
export function kankiLottie(code: string, name: string, still = false): Lottie {
  const look = parseLook(code);
  const { half, loop } = timing();
  // Drawing order → runs of one role, each run a group with that role's transform.
  const runs: { role: Role; label: string; groups: LottieShape[] }[] = [];
  for (const piece of pieces(look)) {
    shapesOf(piece.svg).forEach((shape, i) => {
      const role = roleOf(piece, shape);
      const label = `${piece.slot}${piece.side === 'only' ? '' : `-${piece.side}`}`;
      const last = runs[runs.length - 1];
      const g = shapeGroup(shape, `${label} ${shape.tag} ${i + 1}`);
      if (last && last.role === role && last.label === label) last.groups.push(g);
      else runs.push({ role, label, groups: [g] });
    });
  }
  // Lottie lists the top item first: reverse the drawing order, at both levels.
  const shapes = runs.reverse().map((run) => ({
    ty: 'gr',
    nm: run.role === 'still' ? run.label : `${run.label} (${run.role})`,
    it: [...run.groups.reverse(), animatedTransform(run.role, still)],
  }));
  const x0 = -FIG.x * SCALE;
  const y0 = -FIG.y * SCALE;
  const rise = (IDLE.floatPx * FIG.h * SCALE) / REF_DP;
  return {
    v: '5.7.4',
    fr: FPS,
    ip: 0,
    op: loop,
    w: FIG.w * SCALE,
    h: FIG.h * SCALE,
    nm: name,
    ddd: 0,
    assets: [],
    meta: { g: `skall scripts/lottie (look ${code})` },
    layers: [
      {
        ddd: 0,
        ind: 1,
        ty: 4,
        nm: 'kanki',
        sr: 1,
        ks: {
          o: { a: 0, k: 100 },
          r: { a: 0, k: 0 },
          p: still
            ? { a: 0, k: [x0, y0, 0] }
            : {
                a: 1,
                k: [
                  { t: 0, s: [x0, y0, 0], ...SINE },
                  { t: half, s: [x0, y0 - rise, 0], ...SINE },
                  { t: loop, s: [x0, y0, 0] },
                ],
              },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [SCALE * 100, SCALE * 100, 100] },
        },
        ao: 0,
        shapes,
        ip: 0,
        op: loop,
        st: 0,
        bm: 0,
      },
    ],
  };
}
