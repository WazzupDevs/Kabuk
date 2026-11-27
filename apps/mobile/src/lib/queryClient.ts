import { focusManager, QueryCache, QueryClient } from '@tanstack/react-query';
import { AppState } from 'react-native';

import { noteFailure, noteSuccess } from './connection';
import { haptic, stoppedTyping } from './haptics';
import { feelingMutationCache } from './mutationHaptics';

declare module '@tanstack/react-query' {
  interface Register {
    // `feelError`: a failed press is felt (hapticMoments.ts → FEEL_ERROR).
    mutationMeta: { feelError?: boolean };
  }
}

export const QUERY_STALE_MS = 20_000;
const KEEP_MS = 24 * 60 * 60_000;

const mutationCache = feelingMutationCache(haptic, stoppedTyping);
// Every answer and every request that could not go tell the connection banner (lib/connection.ts).
mutationCache.subscribe((event) => {
  if (event.type !== 'updated') return;
  if (event.action.type === 'error') {
    noteFailure(event.action.error);
    rereadProfileOn(event.action.error);
  }
  if (event.action.type === 'success') noteSuccess();
});

// The server says the sign-up is not complete (new consents, a missing name, birth date or gender):
// the own profile is read again, so that the root layout sends the person to the step it lacks
// instead of a kept copy holding them in the app (the owner's report, 27 Kasım: check-in answered
// "Önce kaydını tamamlaman gerekiyor" with no way on).
const ONBOARDING_CODES = new Set(['onboarding_required', 'profile_required', 'gender_required']);
function rereadProfileOn(error: unknown) {
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && ONBOARDING_CODES.has(code)) {
    void queryClient.invalidateQueries({ queryKey: ['profile'] });
  }
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => {
      noteFailure(error);
      rereadProfileOn(error);
    },
    onSuccess: noteSuccess,
  }),
  mutationCache,
  // A read stays fresh for a while: coming back to the foreground or online, mounting a screen
  // again, re-reads only what is older than this. Realtime and presses invalidate (which ignores
  // staleTime); the table, the check-in and the inbox ask for 'always' on focus themselves.
  // A read no screen shows stays in memory for a day (it was 5 minutes): coming back to a screen it
  // is there at once, brought up to date behind it (docs/decisions/onbellek.md). A query that must
  // not stay keeps its own gcTime (another person's profile: 0).
  defaultOptions: { queries: { staleTime: QUERY_STALE_MS, gcTime: KEEP_MS } },
});

// React Native has no window focus: without this, queries never refetch when the app comes back to
// the foreground, and a Realtime event missed in the background (Realtime never replays) leaves
// a screen stale until the app restarts.
focusManager.setEventListener((setFocused) => {
  const subscription = AppState.addEventListener('change', (state) =>
    setFocused(state === 'active'),
  );
  return () => subscription.remove();
});
