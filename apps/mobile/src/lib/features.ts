import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { create } from 'zustand';

import { type Feature, isFeature } from '@shared/features.ts';

export { FEATURES, type Feature } from '@shared/features.ts';

// Deneme özellikleri (the owner's call, 13 Aralık 2026, docs/decisions/deneme-ozellikleri.md): each
// new roadmap feature stands behind one flag. Test builds (preview, development, E2E) have every
// flag on; the production build has none. On a test build Ayarlar → Deneme özellikleri turns each
// one off for this phone only, to see the app without it.
export const FEATURE_BUILD =
  Updates.channel === 'preview' || __DEV__ || process.env.EXPO_PUBLIC_APP_ENV === 'e2e';

// The phone's own "off" list; a new key name, never renamed (CLAUDE.md → Proje).
const STORAGE_KEY = 'skall.features.off.v1';

type FeatureState = { off: readonly Feature[] };

const useFeatureStore = create<FeatureState>(() => ({ off: [] }));

if (FEATURE_BUILD) {
  void AsyncStorage.getItem(STORAGE_KEY)
    .then((raw) => {
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      useFeatureStore.setState({
        off: parsed.filter((v): v is Feature => typeof v === 'string' && isFeature(v)),
      });
    })
    .catch(() => undefined);
}

// Read in a component: only the parts that read a flag redraw when it changes.
export function useFeature(feature: Feature): boolean {
  const off = useFeatureStore((s) => s.off.includes(feature));
  return FEATURE_BUILD && !off;
}

export function useFeaturesOff(): readonly Feature[] {
  return useFeatureStore((s) => s.off);
}

export function setFeature(feature: Feature, on: boolean): void {
  const current = useFeatureStore.getState().off;
  const off = on ? current.filter((f) => f !== feature) : [...current, feature];
  useFeatureStore.setState({ off });
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(off)).catch(() => undefined);
}
