import { Canvas, Group, Skia, Skottie, type SkSkottieAnimation } from '@shopify/react-native-skia';
import { useMemo, useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';
import {
  type SharedValue,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
} from 'react-native-reanimated';

import kanki from '../../../assets/lottie/kanki-tavsan.json';

// Lottie deneme (the trial, 16 Aralık, docs/decisions/lottie-deneme.md): the Tavşan buddy's Lottie
// file (made from the capsule drawing by `pnpm lottie`, scripts/lottie/) played by Skia's Skottie,
// one or twelve at once (a full table) on one canvas, each its own animation a little out of step,
// on one clock on the UI thread. Read only through lottie-lab.tsx's lazy import: nothing of it is
// read at the app's launch. Test builds only.

const JSON_TEXT = JSON.stringify(kanki);
const FPS = kanki.fr;
const FRAMES = kanki.op;
const COLUMNS = 4;
// The phase between neighbours, in frames (so that twelve are not one picture twelve times).
const STEP = 31;

// Whether Skia's native module is there (a build without it, a test: the import gives no Skia).
export function skiaReady(): boolean {
  return typeof Skia === 'object' && Skia !== null && typeof Skia.Skottie?.Make === 'function';
}

type Cell = { x: number; y: number; size: number; offset: number };

function cellsOf(count: number, width: number): { cells: Cell[]; height: number } {
  const ratio = kanki.h / kanki.w;
  if (count === 1) {
    const size = width / 2;
    return { cells: [{ x: (width - size) / 2, y: 0, size, offset: 0 }], height: size * ratio };
  }
  const size = width / COLUMNS;
  const cells = Array.from({ length: count }, (_, n) => ({
    x: (n % COLUMNS) * size,
    y: Math.floor(n / COLUMNS) * size * ratio,
    size,
    offset: (n * STEP) % FRAMES,
  }));
  return { cells, height: Math.ceil(count / COLUMNS) * size * ratio };
}

function Kanki({ cell, clock }: { cell: Cell; clock: SharedValue<number> }) {
  // Each its own animation, as twelve people's looks would be.
  const [animation] = useState<SkSkottieAnimation>(() => Skia.Skottie.Make(JSON_TEXT));
  const frame = useDerivedValue(
    () => ((clock.value / 1000) * FPS + cell.offset) % FRAMES,
    [clock, cell.offset],
  );
  const transform = useMemo(
    () => [{ translateX: cell.x }, { translateY: cell.y }, { scale: cell.size / kanki.w }],
    [cell],
  );
  return (
    <Group transform={transform}>
      <Skottie animation={animation} frame={frame} />
    </Group>
  );
}

export function LottieStage({ count }: { count: number }) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const clock = useSharedValue(0);
  useFrameCallback((f) => {
    'worklet';
    clock.value = f.timeSinceFirstFrame;
  });
  const { cells, height } = useMemo(() => cellsOf(count, width), [count, width]);
  return (
    <View onLayout={onLayout} testID={`lottie-lab-${count}`}>
      {width > 0 ? (
        <Canvas style={{ width, height }}>
          {cells.map((cell, i) => (
            <Kanki key={`${count}-${i}`} cell={cell} clock={clock} />
          ))}
        </Canvas>
      ) : null}
    </View>
  );
}
