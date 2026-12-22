import { REPORT_REASONS, type ReportReason } from '@shared/chat.ts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { ReportModal } from '@/features/chat/ReportModal';
import { tr } from '@/i18n/tr';
import { track } from '@/lib/analytics';
import { venueCapsuleApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { confirm } from '@/lib/overlayStore';
import { showToast } from '@/lib/toastStore';
import { MenuItem } from '@/motion';

import { timeCapsuleKeys } from './queries';

// What is acted on: a capsule, or with `answerId` one answer on it.
type Target = { capsuleId: string; answerId?: string };

// "Şikayet et", "Engelle" and "Sil" of a capsule and of an answer. `onGone`: the capsule itself is
// no longer the reader's to see (its page closes). `sheet`: the reasons, drawn once by the screen.
export function useCapsuleActions(onGone: () => void) {
  const queryClient = useQueryClient();
  const [reporting, setReporting] = useState<Target | null>(null);
  const settle = (target: Target) => {
    void queryClient.invalidateQueries({ queryKey: timeCapsuleKeys.all });
    if (!target.answerId) onGone();
  };
  const report = useMutation({
    meta: FEEL_ERROR,
    mutationFn: ({ target, reason }: { target: Target; reason: ReportReason }) =>
      venueCapsuleApi.report(target.capsuleId, reason, target.answerId),
    onSuccess: (_data, { target }) => {
      setReporting(null);
      showToast(tr.safety.reportSent);
      settle(target);
    },
  });
  // Asked first; a thrown error leaves the dialog open (lib/overlayStore → confirm).
  const askBlock = (target: Target) =>
    confirm({
      title: tr.timeCapsule.blockTitle,
      note: tr.timeCapsule.blockBody,
      icon: 'block',
      tone: 'danger',
      confirmLabel: tr.safety.blockConfirm,
      confirmIcon: 'block',
      cancelLabel: tr.common.cancel,
      testID: 'time-capsule-block-confirm',
      onConfirm: async () => {
        await venueCapsuleApi.block(target.capsuleId, target.answerId);
        track('block_created', {});
        void queryClient.invalidateQueries({ queryKey: ['blocks'] });
        showToast(tr.timeCapsule.blocked);
        settle(target);
      },
    });
  const askDelete = (target: Target) =>
    confirm({
      title: target.answerId ? tr.timeCapsule.deleteAnswerTitle : tr.timeCapsule.deleteTitle,
      note: target.answerId ? tr.timeCapsule.deleteAnswerBody : tr.timeCapsule.deleteBody,
      icon: 'trash',
      tone: 'danger',
      confirmLabel: tr.timeCapsule.delete,
      confirmIcon: 'trash',
      cancelLabel: tr.common.cancel,
      testID: 'time-capsule-delete-confirm',
      onConfirm: async () => {
        if (target.answerId) await venueCapsuleApi.removeAnswer(target.answerId);
        else await venueCapsuleApi.remove(target.capsuleId);
        // The own answer gone, the others' are no longer the reader's to see either: the page closes.
        settle({ capsuleId: target.capsuleId });
      },
    });

  return {
    // The ⋮ menu's rows (openMenu).
    menu: (target: Target, own: boolean) =>
      own ? (
        <MenuItem
          testID="time-capsule-delete"
          cap="trash"
          negative
          label={tr.timeCapsule.delete}
          onPress={() => askDelete(target)}
        />
      ) : (
        <>
          <MenuItem
            testID="time-capsule-report"
            cap="report"
            negative
            label={tr.safety.report}
            onPress={() => setReporting(target)}
          />
          <MenuItem
            testID="time-capsule-block"
            cap="block"
            negative
            label={tr.safety.block}
            onPress={() => askBlock(target)}
          />
        </>
      ),
    sheet: (
      <ReportModal
        reasons={REPORT_REASONS}
        visible={reporting !== null}
        pending={report.isPending}
        error={report.error}
        onReport={(reason) => reporting && report.mutate({ target: reporting, reason })}
        onClose={() => setReporting(null)}
      />
    ),
  };
}

export type CapsuleActions = ReturnType<typeof useCapsuleActions>;
