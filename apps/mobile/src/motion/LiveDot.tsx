import { View } from 'react-native';

import { loopMove } from '@/components/capsulePlayer/loopKit';
import { NativeLoop } from '@/components/capsulePlayer/NativeLoop';
import { KIT } from '@/theme/auraKit';
import { useTheme } from '@/theme/ThemeProvider';

const L = KIT.live;
const MID = L.box / 2;
// A turn in `ms`, evenly, on the player's clock (NativeLoop).
const TURN = loopMove({
  ms: L.ms,
  ease: 'linear',
  times: [0, 1],
  origin: [MID, MID],
  rotate: [0, 360],
});

// The live dot (the owner's pick, 30 Kasım, "Yörünge"; docs/decisions/canlilik-noktasi.md): the
// one mark that something is live there. A still core with a small moon going round it, in the
// app's green; the moon turns only while its screen is in view (useLoopActive) and rests at the
// core's right with reduce motion. On a dark card the card's own light green is passed in.
export function LiveDot({ color }: { color?: string }) {
  const { colors } = useTheme();
  const fill = color ?? colors.accent;
  return (
    <View accessible={false} style={{ width: L.box, height: L.box }}>
      <View
        style={{
          position: 'absolute',
          left: MID - L.core / 2,
          top: MID - L.core / 2,
          width: L.core,
          height: L.core,
          borderRadius: L.core / 2,
          backgroundColor: fill,
        }}
      />
      <NativeLoop
        move={TURN}
        style={{ position: 'absolute', left: 0, top: 0, width: L.box, height: L.box }}
      >
        <View
          style={{
            position: 'absolute',
            left: MID + L.orbit - L.moon / 2,
            top: MID - L.moon / 2,
            width: L.moon,
            height: L.moon,
            borderRadius: L.moon / 2,
            backgroundColor: fill,
          }}
        />
      </NativeLoop>
    </View>
  );
}
