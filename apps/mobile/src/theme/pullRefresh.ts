// Pull to refresh as numbers (v46's, kept when v46 was removed): how far the list follows the
// finger, where the indicator sits and how far the buddy on its rope has come down (the owner's
// pick, 1 Aralık: tuval BekHepsi 2A, "İpte kanki"; theme/waits.ts → PULL_KANKI). Every
// function is a worklet: components/PullScroll.tsx runs them on the UI thread as the finger moves
// (Reanimated), vitest runs them as plain functions.

export type PullScheme = {
  size: number;
  lockAt: number;
  restAt: number;
  stretch: number;
  fadeOver: number;
  lift: number;
  // How far above its place the buddy starts, at no pull.
  drop: number;
  settle: { ms: number; ease: readonly [number, number, number, number]; offWhenReduced: boolean };
};

export const PULL: PullScheme = {
  size: 44,
  lockAt: 72,
  restAt: 64,
  stretch: 0.35,
  fadeOver: 30,
  lift: 26,
  drop: 60,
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

// The buddy at pull `y`: how far above its place it hangs. `drop` up at the start, in place at the
// lock and past it, coming down on v46's cubic in and out.
export function pullDrop(y: number, p: PullScheme): number {
  'worklet';
  return -p.drop * (1 - pullEase(Math.max(0, Math.min(1, y / p.lockAt))));
}

// The indicator at pull `y`: it fades in over the first `fadeOver` and rides at half the pull less
// `lift` (above the list's top until the pull lifts it into view).
export function pullIndicator(y: number, p: PullScheme): { opacity: number; y: number } {
  'worklet';
  return { opacity: Math.max(0, Math.min(1, y / p.fadeOver)), y: y / 2 - p.lift };
}
