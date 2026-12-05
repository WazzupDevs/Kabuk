import { type ComponentType, useMemo, useState } from 'react';
import { Dimensions, ScrollView, View } from 'react-native';

import { NativeFx } from '@/components/capsulePlayer/NativeFx';
import { FxMoves, FxSvg } from '@/components/FxSvg';
import { LookAvatar } from '@/components/LookAvatar';
import { useSkiaKit } from '@/components/skiaInside';
import { lookSvg } from '@/theme/capsuleLook';
import { useTheme } from '@/theme/ThemeProvider';

import { lookOf } from '../kalabalikFixture';
import type { Cell } from './StresCanvas';

// Measuring (docs/decisions/kapsul-hareket-yontemi.md → Stres): `count` moving capsules in a grid
// that scrolls, drawn one way:
// - `svg`: today's way (FxSvg; with the gate's `&resim=1`, its pictures as images);
// - `skia`: each capsule its own Skia canvas (FxSkia → SkiaWhole, the profile's);
// - `tek`: all of them on one Skia canvas, recorded again every frame (StresCanvas.tsx);
// - `yerel`: each capsule a native view of RenderNodes on one clock (CapsuleSpriteView.kt).
export type StresWay = 'svg' | 'skia' | 'tek' | 'yerel';

const SIZE = 56;
const COLUMNS = 6;
const GAP = 8;

function cellsOf(count: number, width: number): { cells: Cell[]; height: number } {
  const step = width / COLUMNS;
  const cells = Array.from({ length: count }, (_, n) => ({
    x: (n % COLUMNS) * step + (step - SIZE) / 2,
    y: Math.floor(n / COLUMNS) * (SIZE + GAP) + GAP,
    look: lookOf(n, 'full'),
  }));
  const rows = Math.ceil(count / COLUMNS);
  // Taller than the screen, so that there is always something to scroll.
  return {
    cells,
    height: Math.max(rows * (SIZE + GAP) + GAP, Dimensions.get('window').height * 2),
  };
}

export function StresFixture({ way, count }: { way: StresWay; count: number }) {
  const theme = useTheme();
  const width = Dimensions.get('window').width;
  const { cells, height } = useMemo(() => cellsOf(count, width), [count, width]);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.canvas }}
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      testID="stres"
    >
      <FxMoves>
        <View style={{ width, height }}>
          {way === 'tek' ? (
            <Tek cells={cells} width={width} height={height} />
          ) : (
            cells.map((c, i) => (
              <View key={i} style={{ position: 'absolute', left: c.x, top: c.y }}>
                <One way={way} look={c.look} />
              </View>
            ))
          )}
        </View>
      </FxMoves>
    </ScrollView>
  );
}

function One({ way, look }: { way: StresWay; look: string }) {
  if (way === 'yerel') {
    return <NativeFx xml={lookSvg(look, 'av')} width={SIZE} height={SIZE} round />;
  }
  if (way === 'skia') return <SkiaOne look={look} />;
  return <LookAvatar look={look} size={SIZE} />;
}

function SkiaOne({ look }: { look: string }) {
  const kit = useSkiaKit('always');
  const xml = useMemo(() => lookSvg(look, 'av'), [look]);
  if (!kit) return <View style={{ width: SIZE, height: SIZE }} />;
  return (
    <View style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, overflow: 'hidden' }}>
      <FxSvg xml={xml} width={SIZE} height={SIZE} whole={kit.Whole} />
    </View>
  );
}

// The one canvas, read lazily (Skia only when this way is measured).
function Tek(props: { cells: Cell[]; width: number; height: number }) {
  const [Canvas] = useState<ComponentType<{
    cells: readonly Cell[];
    size: number;
    width: number;
    height: number;
  }> | null>(() => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      return (require('./StresCanvas') as typeof import('./StresCanvas')).StresCanvas;
    } catch {
      return null;
    }
  });
  return Canvas ? <Canvas {...props} size={SIZE} /> : null;
}
