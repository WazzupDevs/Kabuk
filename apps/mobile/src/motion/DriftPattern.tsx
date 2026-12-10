import { type ReactNode, useMemo } from 'react';
import { View } from 'react-native';

import { loopMove, swing } from '@/components/capsulePlayer/loopKit';
import { NativeLoop } from '@/components/capsulePlayer/NativeLoop';

// A pattern of one small thing repeated in tilted rows, every other row moved back, drifting slowly
// along its rows and back (Keşfet's district card, the owner's pick, 2 Aralık, A: the district's
// own name). Drawn once; only the rows' block moves, on the player's clock (NativeLoop). Still with reduce
// motion, and only while its screen is in view.
export function DriftPattern({
  item,
  look,
}: {
  item: ReactNode;
  look: {
    gapX: number;
    gapY: number;
    cols: number;
    rows: number;
    stagger: number;
    tilt: number;
    drift: number;
    ms: number;
  };
}) {
  // Along its rows and back, `ms` each way, on the player's clock (NativeLoop).
  const move = useMemo(
    () => loopMove({ ms: 2 * look.ms, ease: 'sine', x: swing(0, -look.drift) }),
    [look.ms, look.drift],
  );
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <View style={{ transform: [{ rotate: `${look.tilt}deg` }] }}>
        <NativeLoop move={move} style={{ gap: look.gapY }}>
          {Array.from({ length: look.rows }, (_, r) => (
            <View
              key={r}
              style={{
                flexDirection: 'row',
                gap: look.gapX,
                marginLeft: r % 2 ? -look.stagger : 0,
              }}
            >
              {Array.from({ length: look.cols }, (_, c) => (
                <View key={c}>{item}</View>
              ))}
            </View>
          ))}
        </NativeLoop>
      </View>
    </View>
  );
}
