// Telefondan telefona (deneme özelliği `phone_to_phone`): the scene two phones lying side by side
// draw together. It is a function of the shared time only (@shared/clockSync.ts): nothing is sent
// between the phones, each draws its own side of the same moment.
//
// Lengths are dp from the seam, the line where the two phones touch: x is below zero on the left
// phone, above on the right one; `up` is the height over the ground.

export const SCENE_MS = 18_000;
// Between the two pictures: both phones' frames, about 7 mm. What crosses is out of sight there, so
// it comes in on the other phone when a real thing would.
export const SEAM_GAP = 44;

export type SeamSide = 'left' | 'right';
export type Pose = { x: number; up: number; turn: number; sx: number; sy: number };

// The hops below are written small and drawn this much larger: a kanki about as tall as a thumb.
export const SCENE_SCALE = 1.4;

type Hop = { from: number; to: number; x0: number; x1: number; high: number };

// A kanki stands where its last hop ended; the last one ends where the first began, so the scene
// goes round without a jump.
const KANKI_A: readonly Hop[] = [
  { from: 700, to: 1_000, x0: -110, x1: -110, high: 14 },
  { from: 3_100, to: 3_400, x0: -110, x1: -110, high: 14 },
  { from: 6_300, to: 6_800, x0: -110, x1: -70, high: 30 },
  { from: 7_000, to: 7_900, x0: -70, x1: 70, high: 110 },
  { from: 9_600, to: 10_500, x0: 70, x1: -70, high: 110 },
  { from: 11_300, to: 11_800, x0: -70, x1: -120, high: 30 },
  { from: 13_300, to: 13_800, x0: -120, x1: -110, high: 30 },
  { from: 16_800, to: 17_100, x0: -110, x1: -110, high: 14 },
];
const KANKI_B: readonly Hop[] = [
  { from: 1_900, to: 2_200, x0: 110, x1: 110, high: 14 },
  { from: 4_300, to: 4_600, x0: 110, x1: 110, high: 24 },
  { from: 7_800, to: 8_300, x0: 110, x1: 170, high: 40 },
  { from: 8_600, to: 9_800, x0: 170, x1: -130, high: 210 },
  { from: 10_600, to: 11_100, x0: -130, x1: -180, high: 40 },
  { from: 11_900, to: 13_200, x0: -180, x1: 110, high: 210 },
  { from: 13_900, to: 14_200, x0: 110, x1: 110, high: 14 },
];

// The ball waits at a kanki's hand, flies over the seam, leaves on the right and rolls back in.
const HAND = 66;
const AWAY = 620;
const BALL: readonly Hop[] = [
  { from: 1_000, to: 1_900, x0: -HAND, x1: HAND, high: 150 },
  { from: 2_200, to: 3_100, x0: HAND, x1: -HAND, high: 150 },
  { from: 3_400, to: 4_300, x0: -HAND, x1: HAND, high: 190 },
  { from: 4_600, to: 6_000, x0: HAND, x1: AWAY, high: 230 },
  { from: 14_300, to: 16_800, x0: AWAY, x1: -HAND, high: 0 },
];
export const BALL_R = 15 * SCENE_SCALE;

const WIND_MS = 140;
const SETTLE_MS = 260;

function place(hops: readonly Hop[], t: number): { x: number; up: number; p: number; dir: number } {
  'worklet';
  let x = hops[0]?.x0 ?? 0;
  for (const h of hops) {
    if (t < h.from) break;
    if (t < h.to) {
      const p = (t - h.from) / (h.to - h.from);
      return {
        x: SCENE_SCALE * (h.x0 + (h.x1 - h.x0) * p),
        up: SCENE_SCALE * 4 * h.high * p * (1 - p),
        p,
        dir: Math.sign(h.x1 - h.x0),
      };
    }
    x = h.x1;
  }
  return { x: SCENE_SCALE * x, up: 0, p: -1, dir: 0 };
}

// How pressed a standing kanki is: before it leaves the ground and just after it lands.
function pressed(hops: readonly Hop[], t: number): number {
  'worklet';
  let most = 0;
  for (const h of hops) {
    const wind = h.from - t;
    const settle = t - h.to;
    const deep = Math.min(1, 0.35 + h.high / 200);
    if (wind > 0 && wind < WIND_MS) most = Math.max(most, deep * (1 - wind / WIND_MS));
    if (settle >= 0 && settle < SETTLE_MS) {
      most = Math.max(most, deep * (1 - settle / SETTLE_MS));
    }
  }
  return most;
}

function kanki(hops: readonly Hop[], t: number, phase: number): Pose {
  'worklet';
  const at = place(hops, t);
  if (at.p >= 0) {
    // Leaning into the jump, upright again as it lands; a little longer while it is fast.
    const fast = Math.abs(1 - 2 * at.p);
    return {
      x: at.x,
      up: at.up,
      turn: at.dir * 14 * Math.sin(Math.PI * at.p),
      sx: 1 - 0.08 * fast,
      sy: 1 + 0.1 * fast,
    };
  }
  // Breathing: whole breaths in a scene, so its end meets its start.
  const breath = 0.018 * Math.sin((2 * Math.PI * 9 * t) / SCENE_MS + phase);
  const press = pressed(hops, t);
  return { x: at.x, up: 0, turn: 0, sx: 1 + 0.2 * press - breath, sy: 1 - 0.24 * press + breath };
}

function ball(t: number): Pose {
  'worklet';
  const at = place(BALL, t);
  // It turns as far as it goes, as a ball on the ground does.
  return { x: at.x, up: at.up, turn: (at.x / BALL_R) * (180 / Math.PI), sx: 1, sy: 1 };
}

export type SeamActor = 'a' | 'b' | 'ball';

export function sceneTime(shared: number): number {
  'worklet';
  return ((shared % SCENE_MS) + SCENE_MS) % SCENE_MS;
}

export function actorAt(actor: SeamActor, shared: number): Pose {
  'worklet';
  const t = sceneTime(shared);
  if (actor === 'a') return kanki(KANKI_A, t, 0);
  if (actor === 'b') return kanki(KANKI_B, t, 2);
  return ball(t);
}

// A place in the scene on one phone's own picture, from its left edge.
export function onScreen(x: number, side: SeamSide, width: number): number {
  'worklet';
  return side === 'left' ? width + SEAM_GAP / 2 + x : x - SEAM_GAP / 2;
}

// Sayaç: the digits of the shared time, from tens of seconds to milliseconds. The last one runs too
// fast to read on the screen; a photo of both phones stops it.
export function counterDigit(shared: number, index: number): number {
  'worklet';
  const ms = ((Math.floor(shared) % 100_000) + 100_000) % 100_000;
  return Math.floor(ms / Math.pow(10, 4 - index)) % 10;
}
