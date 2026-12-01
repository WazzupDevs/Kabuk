import type { ColorScheme as Scheme } from './tokens';

// The progress pill (the owner's call, 22 Kasım; its look the owner's pick, 1 Aralık: tuval
// OrtHepsi 8A, three capsules, theme/waits.ts → PROGRESS_CAPSULES): one shared part for every "n of
// all" on a screen (components/ProgressPill.tsx); the set balloon's count was its first. Here the
// capsules' empty track.
export const PROGRESS_PILL = {
  light: { track: 'rgba(3, 27, 11, 0.06)' },
  dark: { track: 'rgba(255, 255, 255, 0.08)' },
} as const satisfies Record<Scheme, { track: string }>;
