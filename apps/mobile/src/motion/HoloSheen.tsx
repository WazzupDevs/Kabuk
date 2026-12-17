import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { loopMove, swing } from '@/components/capsulePlayer/loopKit';
import { NativeLoop } from '@/components/capsulePlayer/NativeLoop';
import { gradientStyle } from '@/theme/gradient';

// A holographic sheen over a ground (Keşfet's Skall Üniversitesi ticket, the owner's pick, 2
// Aralık, E): a soft band of the app's colours drifting slowly across, three times the box wide,
// on the player's clock (NativeLoop). Still with reduce motion, and only while its screen is in view.
export function HoloSheen({ css, radius, ms }: { css: string; radius: number; ms: number }) {
  const [width, setWidth] = useState(0);
  // There and back, `ms` each way, on the player's clock (NativeLoop).
  const move = useMemo(
    () => loopMove({ ms: 2 * ms, ease: 'sine', x: swing(0, -width * 2) }),
    [ms, width],
  );
  return (
    <View
      pointerEvents="none"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
        borderRadius: radius,
        overflow: 'hidden',
      }}
    >
      {width > 0 ? (
        <NativeLoop
          move={move}
          style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: width * 3 }}
        >
          <View style={[{ flex: 1 }, gradientStyle(css)]} />
        </NativeLoop>
      ) : null}
    </View>
  );
}
