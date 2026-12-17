import { useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { useEffect } from 'react';

import { districtApi } from '@/lib/api';

import { districtKeys, putDistrictState, readDistrictState } from './queries';

// Once per launch of the app (docs/SPEC_V4.md §4.V, rule 6): coming back from the background is no
// launch. Only for a person who used Semte Git before and already gave the position: nobody is asked
// here. The coordinate goes in the one call and is kept nowhere (no state, no log, no analytics).
let launched = false;

async function locateOnLaunch(queryClient: ReturnType<typeof useQueryClient>): Promise<void> {
  const permission = await Location.getForegroundPermissionsAsync();
  if (!permission.granted) return;
  const state = await queryClient.fetchQuery({
    queryKey: districtKeys.state,
    queryFn: readDistrictState,
  });
  if (state.located === 'never') return;
  const { coords, mocked } = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  const fake = mocked === true;
  const found = await districtApi.locate(coords.latitude, coords.longitude, undefined, fake);
  // Near a shared border: the district found last stays if it is one of the two (the person chose
  // it before); otherwise the one the position is inside (nobody is asked here, and the old district
  // must not stay: a person who went from Serdivan to Beylikdüzü stayed in Serdivan).
  const kept = state.district?.ref;
  const choice =
    found.candidates && kept && found.candidates.some((c) => c.ref === kept)
      ? kept
      : found.candidates
        ? found.closest
        : undefined;
  if (choice) {
    const again = await districtApi.locate(coords.latitude, coords.longitude, choice, fake);
    putDistrictState(queryClient, again.state);
    return;
  }
  putDistrictState(queryClient, found.state);
}

export function useDistrictLaunchLocate(): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (launched) return;
    launched = true;
    // No position (taken away, no signal): the district found last stays, the session goes on.
    void locateOnLaunch(queryClient).catch(() => undefined);
  }, [queryClient]);
}
