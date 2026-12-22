import type { CapsuleAnswer } from '@shared/timeCapsule.ts';
import { type QueryClient, useQuery } from '@tanstack/react-query';

import { venueCapsuleApi } from '@/lib/api';
import { useFeature } from '@/lib/features';

export const timeCapsuleKeys = {
  all: ['timeCapsule'] as const,
  waitingAll: ['timeCapsule', 'waiting'] as const,
  // By the check-in: another visit opens other capsules.
  waiting: (sessionId: string) => ['timeCapsule', 'waiting', sessionId] as const,
  mine: ['timeCapsule', 'mine'] as const,
  answers: (capsuleId: string) => ['timeCapsule', 'answers', capsuleId] as const,
};

// The capsule waiting at the venue for this check-in, or null.
export function useWaitingCapsule(venueId: string, sessionId: string) {
  const on = useFeature('time_capsule');
  return useQuery({
    queryKey: timeCapsuleKeys.waiting(sessionId),
    enabled: on,
    queryFn: async () => (await venueCapsuleApi.waiting(venueId)).capsule,
  });
}

// The caller's own capsules, newest first; read away from the venue too.
export function useOwnCapsules() {
  const on = useFeature('time_capsule');
  return useQuery({
    queryKey: timeCapsuleKeys.mine,
    enabled: on,
    queryFn: async () => (await venueCapsuleApi.mine()).capsules,
  });
}

// The answers on a capsule the caller left (the server marks them read) or answered.
export function useCapsuleAnswers(capsuleId: string, enabled: boolean) {
  return useQuery({
    queryKey: timeCapsuleKeys.answers(capsuleId),
    enabled,
    queryFn: async () => (await venueCapsuleApi.answers(capsuleId)).answers,
  });
}

// The answer's own response carries every answer: no second read.
export function keepAnswers(client: QueryClient, capsuleId: string, answers: CapsuleAnswer[]) {
  client.setQueryData(timeCapsuleKeys.answers(capsuleId), answers);
}
