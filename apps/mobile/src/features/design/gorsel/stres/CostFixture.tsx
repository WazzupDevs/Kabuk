import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { T } from '@/aura/kit';
import { spriteCost } from '@/components/capsulePlayer/NativeFx';
import { ACCESSORY_ART } from '@/theme/capsuleAccessories';
import { lookPop } from '@/theme/capsuleLook';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACING } from '@/theme/tokens';

// Measuring (docs/decisions/kapsul-hareket-yontemi.md): the native player's pictures of each moving
// accessory at three sizes, made on the JavaScript thread (as a new look in Süsle makes them):
// the mean of drawing and of reading the pixels, in ms.
const SIZES = [56, 120, 240];

export function CostFixture() {
  const theme = useTheme();
  const [rows, setRows] = useState<string[]>([]);
  useEffect(() => {
    const timer = setTimeout(() => {
      const ids = Object.keys(ACCESSORY_ART).filter((id) =>
        lookPop(`c:pembe e:koyu x:${id}`).includes(' data-fx="'),
      );
      const out: string[] = [];
      for (const size of SIZES) {
        // A size the app does not use, so that no picture is already made.
        const at = size + 0.25;
        const sum = [0, 0];
        for (const id of ids) {
          const c = spriteCost(lookPop(`c:pembe e:koyu x:${id}`), at, at);
          for (let i = 0; i < 2; i++) sum[i] = (sum[i] ?? 0) + (c[i] ?? 0);
        }
        out.push(`${size}: ${sum.map((v) => (v / ids.length).toFixed(0)).join(' / ')}`);
      }
      setRows(out);
    }, 3000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.canvas }}
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      testID="maliyet"
    >
      {rows.map((r) => (
        <View key={r} style={{ padding: SPACING[3] }}>
          <T v="body">{r}</T>
        </View>
      ))}
    </ScrollView>
  );
}
