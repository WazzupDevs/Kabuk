import { Redirect, router } from 'expo-router';
import { type ComponentType, useEffect, useState } from 'react';
import { View } from 'react-native';

import { Btn, T } from '@/aura/kit';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { FrameMeter } from '@/features/design/DrawLabPanel';
import { tr } from '@/i18n/tr';
import { designPickerEnabled } from '@/theme/ThemeProvider';

// Ayarlar → Test sürümü → Lottie deneme (docs/decisions/lottie-deneme.md): the Tavşan buddy's
// Lottie file on Skia's Skottie, one or twelve (a full table, MAX_TABLE_PHONES) at once, with the
// JS and screen frame meter. Test builds only; production redirects away. The Skia part is read by
// a lazy import, once, so nothing of it is read at the app's launch.
type Stage = ComponentType<{ count: number }>;
// Kept in an object: a component given to useState would be called as its initial value.
type Loaded = { Stage: Stage } | 'failed';
let loaded: Loaded | null = null;
let loading: Promise<Loaded> | null = null;

function load(): Promise<Loaded> {
  loading ??= import('@/features/design/lottieLab').then(
    (mod): Loaded => (mod.skiaReady() ? { Stage: mod.LottieStage } : 'failed'),
    (): Loaded => 'failed',
  );
  return loading.then((l) => {
    loaded = l;
    return l;
  });
}

const COUNTS = [1, 12] as const;

export default function LottieLabScreen() {
  const d = tr.design.lottieLab;
  const [count, setCount] = useState<(typeof COUNTS)[number]>(1);
  const [kit, setKit] = useState<Loaded | null>(loaded);
  useEffect(() => {
    if (kit !== null) return undefined;
    let live = true;
    void load().then((l) => {
      if (live) setKit(l);
    });
    return () => {
      live = false;
    };
  }, [kit]);
  if (!designPickerEnabled) return <Redirect href="/" />;
  return (
    <Screen>
      <ScreenHeader title={d.title} onBack={() => router.back()} />
      <View className="mt-3 gap-4">
        <View className="flex-row gap-2">
          {COUNTS.map((n) => (
            <Btn
              key={n}
              sm
              variant={n === count ? 'primary' : 'glassy'}
              label={n === 1 ? d.one : d.twelve}
              testID={`lottie-lab-count-${n}`}
              onPress={() => setCount(n)}
            />
          ))}
        </View>
        <FrameMeter />
        {kit === null || kit === 'failed' ? (
          <T v="fine">{kit === null ? d.loading : d.failed}</T>
        ) : (
          <kit.Stage count={count} />
        )}
      </View>
    </Screen>
  );
}
