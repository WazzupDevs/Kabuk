import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import { create } from 'zustand';

import { supabase } from '@/lib/supabase';

// The server's one yes or no on whether the venue has been playing (venue_buddy_lively; it changes
// at most every ten minutes, so it is asked no oftener).
const TEN_MINUTES = 600_000;

export const venueBuddyKey = (venueId: string) => ['venueBuddy', venueId] as const;

export function useVenueLively(venueId: string): boolean {
  const lively = useQuery({
    queryKey: venueBuddyKey(venueId),
    staleTime: TEN_MINUTES,
    refetchInterval: TEN_MINUTES,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('venue_buddy_lively', {
        target_venue_id: venueId,
      });
      if (error) throw error;
      return data;
    },
  });
  // Not read yet, or an error: the mood the lobby alone gives.
  return lively.data ?? false;
}

// Saklambaç's best run, on this phone only (a new key name, never renamed).
const BEST_KEY = 'skall.venueBuddy.best.v1';

const useBestStore = create<{ best: number }>(() => ({ best: 0 }));
void AsyncStorage.getItem(BEST_KEY)
  .then((raw) => {
    const best = Number(raw ?? 0);
    if (Number.isInteger(best) && best > 0) useBestStore.setState({ best });
  })
  .catch(() => undefined);

export function useBest(): number {
  return useBestStore((s) => s.best);
}

export function saveBest(run: number): void {
  if (run <= useBestStore.getState().best) return;
  useBestStore.setState({ best: run });
  void AsyncStorage.setItem(BEST_KEY, String(run)).catch(() => undefined);
}
