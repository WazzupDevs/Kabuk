import { useIsFocused } from 'expo-router';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { create } from 'zustand';

import { tr } from '@/i18n/tr';
import { KIT } from '@/theme/auraKit';
import { useLabOff } from '@/lib/drawLab';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { BRAND } from '@/theme/brand';
import { LOADER_MIN_VISIBLE_MS, LOADER_SHOW_AFTER_MS, type LoaderKind } from '@/theme/markMotion';
import { WAIT_COLORS } from '@/theme/waits';

import { CapsuleWave } from './CapsuleWave';

export type { LoaderKind };

// True where every loop holds its first frame: the visual gate's states
// (features/design/gorsel/GateState.tsx), so a loader is photographed the same on every run.
export const LoopsHeld = createContext(false);

// How many sheets are open (Sheet.tsx counts itself while mounted). The screen behind an open sheet
// keeps no loop going; what is in the sheet (`InSheetLoops`) does.
export const useSheetsOpen = create<{ count: number }>(() => ({ count: 0 }));
export const InSheetLoops = createContext(false);

// Whether a looping animation should run: its screen is focused and the app is in the
// foreground. Loops off screen, behind an open sheet and in the background stop.
export function useLoopActive(): boolean {
  const held = useContext(LoopsHeld);
  const inSheet = useContext(InSheetLoops);
  const covered = useSheetsOpen((s) => s.count > 0) && !inSheet;
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);
  const still = useLabOff('hareket');
  return !held && !covered && focused && foreground && !still;
}

type Props = {
  // The two-capsule loader a place once had (`meet` Buluş, `seesaw` Tahterevalli, `swap`
  // Kesişme, `spin` Dönüş). Every loader is the capsule wave since 1 Aralık (the owner's pick,
  // tuval BekHepsi 1C and 4A); it no longer changes the drawing.
  kind?: LoaderKind;
  size?: number;
  // One colour for the three capsules (inside a filled button); `ground` is no longer drawn.
  mono?: { color: string; ground: string };
  // Each capsule's own colour, in order.
  fills?: { a: string; b: string; overlap: string };
  onInk?: boolean;
  // Read by screen readers; null when a label next to it already says it.
  label?: string | null;
  // How long the wait runs before the loader shows (a quick answer shows none). A button shows its
  // loader at once, in place of its label.
  delay?: number;
};

// The skall loader: the capsule wave (components/CapsuleWave.tsx), a screen's, a game's and a
// row's. Shows after 300 ms; with reduce motion the capsules stand and breathe. Pair it with
// `useLoaderHold` where it replaces content, so a shown loader stays at least 600 ms.
export function Loader({
  size = KIT.size.stateLoader,
  mono,
  fills,
  onInk,
  label = tr.common.loading,
  delay = LOADER_SHOW_AFTER_MS,
}: Props) {
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const [shown, setShown] = useState(delay <= 0);
  useEffect(() => {
    if (delay <= 0) return undefined;
    const id = setTimeout(() => setShown(true), delay);
    return () => clearTimeout(id);
  }, [delay]);

  const colors: readonly [string, string, string] = mono
    ? [mono.color, mono.color, mono.color]
    : fills
      ? [fills.a, fills.b, fills.overlap]
      : onInk
        ? [WAIT_COLORS[0], WAIT_COLORS[1], BRAND.white]
        : WAIT_COLORS;

  return (
    <View
      accessible={label !== null}
      accessibilityRole={label !== null ? 'progressbar' : undefined}
      accessibilityLabel={label ?? undefined}
      style={{ width: size, height: size }}
    >
      {shown ? <CapsuleWave size={size} colors={colors} active={active} reduce={reduce} /> : null}
    </View>
  );
}

// True while `pending`, and after it for as long as a loader that showed must stay: it shows
// 300 ms into the wait and then stays at least 600 ms. A quick answer never shows one.
export function useLoaderHold(pending: boolean): boolean {
  const shownAt = useRef<number | null>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (pending) {
      if (shownAt.current !== null) return undefined;
      const id = setTimeout(() => {
        shownAt.current = Date.now();
        setShown(true);
      }, LOADER_SHOW_AFTER_MS);
      return () => clearTimeout(id);
    }
    if (shownAt.current === null) return undefined;
    const left = shownAt.current + LOADER_MIN_VISIBLE_MS - Date.now();
    const id = setTimeout(
      () => {
        shownAt.current = null;
        setShown(false);
      },
      Math.max(0, left),
    );
    return () => clearTimeout(id);
  }, [pending]);
  return pending || shown;
}
