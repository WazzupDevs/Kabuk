import { REPORT_REASONS, type ReportReason } from '@shared/chat.ts';
import type { ChatProfileView } from '@shared/api/profile.ts';
import { useMutation, type UseQueryResult } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Btn } from '@/aura/kit';
import { Banner } from '@/components/Banner';
import { EmptyState } from '@/components/EmptyState';
import { MenuItem } from '@/components/Menu';
import { Screen } from '@/components/Screen';
import { ReportModal } from '@/features/chat/ReportModal';
import { ConfirmWithReport } from '@/features/friends/ConfirmWithReport';
import { useFriends } from '@/features/friends/queries';
import { CoverProfile, FriendActs, StatusPill } from '@/features/profile/CoverProfile';
import { ProfileTopBar } from '@/features/profile/ProfileCard';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { confirm } from '@/lib/overlayStore';
import { ScrollScreen, useScrollOffset } from '@/motion';
import { SPACING } from '@/theme/tokens';
import { showToast } from '@/lib/toastStore';

// The sender of a profiled message or post, opened through it (venue chat, district chat, venue
// feed: docs/SPEC_V4.md §4.V, §4.Y), no public_id. The three routes differ only in the source's
// calls; the screen is this one. "İstek gönder" asks first, because the request shows the other
// side this account's name, age and photo.
export type SenderProfileProps = {
  view: UseQueryResult<ChatProfileView>;
  // Without it there is no request (Odadakiler's row: a request goes through a message).
  sendRequest?: () => Promise<unknown>;
  onRequested?: () => void;
  // Without it (and no mute, no block) there is no "Seçenekler".
  report?: { send: (reason: ReportReason) => Promise<unknown>; onSent?: () => void };
  // The sender's identity met there (C+, docs/decisions/engelleme.md): venue chat, district chat,
  // venue feed.
  block?: { send: (reason: ReportReason | undefined) => Promise<unknown>; onDone: () => void };
  // The feed's "Sessize al": the post goes from the reader's view, so the screen closes.
  mute?: { send: () => Promise<unknown>; onDone: () => void };
  ids: {
    screen: string;
    request?: string;
    confirm?: string;
    sent?: string;
    report?: string;
    block?: string;
  };
};

export function SenderProfileScreen({
  view,
  sendRequest,
  onRequested,
  report,
  block,
  mute,
  ids,
}: SenderProfileProps) {
  // A friend: "Arkadaşsınız" and the DM, not a request (the owner's report, 29 Ekim).
  const friends = useFriends();
  const friendId = view.data?.friendPublicId;
  const friend = friendId ? friends.data?.find((f) => f.publicId === friendId) : undefined;
  const y = useScrollOffset();
  const [sent, setSent] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [blocking, setBlocking] = useState(false);

  const request = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => (sendRequest ? sendRequest() : Promise.resolve()),
    onSuccess: () => {
      onRequested?.();
      setSent(true);
    },
  });
  // A thrown error leaves the dialog open; the Banner under the button keeps the message.
  const ask = () =>
    confirm({
      title: tr.venueChat.requestConfirmTitle,
      note: tr.venueChat.requestConfirmBody,
      icon: 'invite',
      tone: 'plain',
      confirmLabel: tr.venueChat.requestConfirm,
      cancelLabel: tr.common.cancel,
      testID: ids.confirm,
      onConfirm: async () => {
        await request.mutateAsync();
      },
    });
  const reportMutation = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (reason: ReportReason) => (report ? report.send(reason) : Promise.resolve()),
    onSuccess: () => {
      report?.onSent?.();
      setReporting(false);
      showToast(tr.safety.reportSent);
    },
  });
  const blockMutation = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (reason: ReportReason | undefined) =>
      block ? block.send(reason) : Promise.resolve(),
    onSuccess: () => {
      block?.onDone();
      setBlocking(false);
    },
  });
  const muteMutation = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => (mute ? mute.send() : Promise.resolve()),
    onSuccess: () => mute?.onDone(),
  });

  const menuRows =
    report || mute || block ? (
      <>
        {mute ? (
          <MenuItem
            cap="mute"
            label={tr.venueFeed.mute}
            onPress={() => {
              if (!muteMutation.isPending) muteMutation.mutate();
            }}
          />
        ) : null}
        {report ? (
          <MenuItem
            negative
            cap="report"
            label={tr.chat.report}
            testID={ids.report}
            onPress={() => {
              setReporting(true);
            }}
          />
        ) : null}
        {block ? (
          <MenuItem
            negative
            cap="block"
            label={tr.safety.block}
            testID={ids.block}
            onPress={() => {
              setBlocking(true);
            }}
          />
        ) : null}
      </>
    ) : undefined;

  const dialogs = (
    <>
      <ReportModal
        reasons={REPORT_REASONS}
        visible={reporting}
        pending={reportMutation.isPending}
        error={reportMutation.error}
        onReport={(reason) => reportMutation.mutate(reason)}
        onClose={() => setReporting(false)}
      />
      {block ? (
        <ConfirmWithReport
          reasons={REPORT_REASONS}
          visible={blocking}
          title={
            view.data?.displayName
              ? tr.safety.blockNamedTitle(view.data.displayName)
              : tr.venueChat.blockConfirmTitle
          }
          hint={tr.venueChat.blockConfirmBody}
          confirmLabel={tr.safety.blockConfirm}
          confirmIcon="block"
          pending={blockMutation.isPending}
          error={blockMutation.error}
          onConfirm={(reason) => blockMutation.mutate(reason)}
          onClose={() => setBlocking(false)}
        />
      ) : null}
    </>
  );

  // The page: a friend's profile's (CoverProfile, the owner's call, 27 Kasım), with the request in
  // the buttons' place.
  if (view.data) {
    const acts = friend ? (
      <FriendActs friend={friend} />
    ) : sent ? (
      <StatusPill label={tr.profile.requestSentStatus} testID={ids.sent} />
    ) : sendRequest ? (
      <View style={{ gap: SPACING[2] }}>
        {request.isError ? <Banner tone="danger" body={errorMessage(request.error)} /> : null}
        <Btn
          block
          testID={ids.request}
          icon="invite"
          label={tr.venueChat.sendRequest}
          onPress={ask}
        />
      </View>
    ) : null;
    return (
      <ScrollScreen y={y}>
        <CoverProfile profile={view.data} y={y} acts={acts} menu={menuRows} testID={ids.screen}>
          {dialogs}
        </CoverProfile>
      </ScrollScreen>
    );
  }

  return (
    <Screen
      footer={<Btn block variant="glassy" label={tr.profile.back} onPress={() => router.back()} />}
      top={<ProfileTopBar onBack={() => router.back()} />}
    >
      {view.isPending ? (
        <View className="flex-1">
          <EmptyState kind="loading" body={tr.common.loading} />
        </View>
      ) : (
        <EmptyState
          kind="empty"
          riso="hidden"
          title={tr.profile.notVisibleTitle}
          body={tr.profile.notVisible}
        />
      )}
    </Screen>
  );
}
