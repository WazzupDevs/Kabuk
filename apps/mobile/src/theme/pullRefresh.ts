// Pull to refresh as numbers (v46's, kept when v46 was removed): how far the list follows the
// finger, where the indicator sits and how much of the mark it has drawn (PULL_MARK below; it
// replaced "İpte kanki", 14 Aralık: docs/decisions/yenileme-isaret.md). Every
// function is a worklet: components/PullScroll.tsx runs them on the UI thread as the finger moves
// (Reanimated), vitest runs them as plain functions.

export type PullScheme = {
  size: number;
  lockAt: number;
  restAt: number;
  stretch: number;
  fadeOver: number;
  lift: number;
  settle: { ms: number; ease: readonly [number, number, number, number]; offWhenReduced: boolean };
};

export const PULL: PullScheme = {
  size: 44,
  lockAt: 72,
  restAt: 64,
  stretch: 0.35,
  fadeOver: 30,
  lift: 26,
  settle: { ms: 450, ease: [0.2, 0.8, 0.2, 1], offWhenReduced: true },
};

// v46's `ease(t)`: cubic in and out.
export function pullEase(t: number): number {
  'worklet';
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// How far the list follows a finger pulled `d` down: all the way to the lock, then by `stretch`.
export function pullOffset(d: number, p: PullScheme): number {
  'worklet';
  if (d <= 0) return 0;
  return d < p.lockAt ? d : p.lockAt + (d - p.lockAt) * p.stretch;
}

// "Kendini çizen işaret" (the owner's pick, 14 Aralık; tuval "yenileme animasyonu", K): the mark's
// two capsules as outlines, turned as the mark is. Pulled, each outline draws itself, the second a
// little after the first, both whole at the lock; while the list refreshes a stretch of each line
// runs round its capsule and the capsules fill and empty in turn. In the drawing's units: each
// capsule `w` × `h`, their middles `gap` apart, the pair turned `turn` degrees about the middle.
export const PULL_MARK = {
  w: 11,
  h: 26,
  gap: 10,
  turn: -30,
  stroke: 2.5,
  // The drawing's box (it fits the turned pair) and the turn, both in the drawing's units.
  box: 40,
  // One turn of the refreshing loop: the line runs `laps` times round in it, the fill breathes
  // `breaths` times.
  loopMs: 3200,
  laps: 3,
  breaths: 2,
  // The running stretch, a share of the outline; the fill between none and `fill`.
  run: 0.55,
  fill: 0.7,
  // When each outline draws itself over the pull to the lock: [start, end] shares.
  draws: [
    [0, 0.85],
    [0.15, 1],
  ],
} as const;

// A capsule's outline length (a rounded rectangle whose ends are half circles).
export const PULL_MARK_OUTLINE = 2 * (PULL_MARK.h - PULL_MARK.w) + Math.PI * PULL_MARK.w;

// How much of capsule `i`'s outline is drawn at pull `y`, 0 to 1 (on v46's cubic in and out).
export function pullMarkDrawn(y: number, i: 0 | 1, p: PullScheme): number {
  'worklet';
  const [a, b] = PULL_MARK.draws[i];
  const u = Math.max(0, Math.min(1, (y / p.lockAt - a) / (b - a)));
  return pullEase(u);
}

// Capsule `i` while the list refreshes, `u` 0 to 1 through the loop: where its running stretch
// starts (the dash offset, in outline units; the second runs half a lap behind) and its fill.
export function pullMarkRun(u: number, i: 0 | 1): { offset: number; fill: number } {
  'worklet';
  const L = PULL_MARK_OUTLINE;
  const offset = -((u * PULL_MARK.laps * L + (i * L) / 2) % L);
  const fill =
    (PULL_MARK.fill / 2) * (1 + Math.sin(2 * Math.PI * PULL_MARK.breaths * u + i * Math.PI));
  return { offset, fill };
}

// The indicator at pull `y`: it fades in over the first `fadeOver` and rides at half the pull less
// `lift` (above the list's top until the pull lifts it into view).
export function pullIndicator(y: number, p: PullScheme): { opacity: number; y: number } {
  'worklet';
  return { opacity: Math.max(0, Math.min(1, y / p.fadeOver)), y: y / 2 - p.lift };
}
