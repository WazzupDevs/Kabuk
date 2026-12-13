import type { ModerationHideTarget } from '@shared/moderation.ts';
import { useQuery } from '@tanstack/react-query';

import { tr } from '@/i18n/tr';
import { moderationApi } from '@/lib/api';
import { confirm } from '@/lib/overlayStore';

// Whether this account moderates (docs/SPEC_V4.md §4.AF). Asked once a session and kept: the list
// changes only with `pnpm admin:moderator`. Not kept on the phone between launches (lib/keptQuery).
export function useIsModerator(): boolean {
  const { data } = useQuery({
    queryKey: ['moderation', 'me'],
    queryFn: () => moderationApi.me(),
    staleTime: Infinity,
    gcTime: Infinity,
  });
  return data?.moderator === true;
}

// The moderator's "Kaldır" on a post or a message: asks first (a thrown error leaves the dialog
// open for another try, lib/overlayStore → confirm), then `done` (the screen's toast and refresh).
// Null for anyone who does not moderate: the row is not drawn.
export function useModeratorHide(
  target: ModerationHideTarget,
  done: () => void,
): ((id: string) => void) | null {
  const moderator = useIsModerator();
  if (!moderator) return null;
  return (id: string) =>
    confirm({
      title: tr.moderation.hideTitle,
      note: tr.moderation.hideBody,
      icon: 'trash',
      tone: 'danger',
      confirmLabel: tr.moderation.hideConfirm,
      confirmIcon: 'trash',
      cancelLabel: tr.common.cancel,
      testID: 'moderation-hide-confirm',
      onConfirm: async () => {
        await moderationApi.hide(target, id);
        done();
      },
    });
}
