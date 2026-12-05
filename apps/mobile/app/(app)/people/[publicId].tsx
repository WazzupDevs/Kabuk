import type { ProfileView } from '@shared/api/profile.ts';
import type { Friend } from '@shared/api/friends.ts';
import { REPORT_REASONS, type ReportReason } from '@shared/chat.ts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CapIcon } from '@/aura/CapIcon';
import { Av, Btn, Glass, T, useKit } from '@/aura/kit';
import { EmptyState } from '@/components/EmptyState';
import { MenuItem } from '@/components/Menu';
import { Screen } from '@/components/Screen';
import { ReportModal } from '@/features/chat/ReportModal';
import { ConfirmWithReport } from '@/features/friends/ConfirmWithReport';
import { refreshFriends, useFriends, useMutualFriends } from '@/features/friends/queries';
import { CoverProfile, FriendActs } from '@/features/profile/CoverProfile';
import { ProfileTopBar } from '@/features/profile/ProfileCard';
import { useProfileView } from '@/features/profile/queries';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { track } from '@/lib/analytics';
import { ApiError, friendsApi, safetyApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { ScrollScreen, Tap, useScrollOffset } from '@/motion';
import { KIT, RADIUS_SCALE } from '@/theme/auraKit';
import { OTHER_PROFILE as O2, PERSON } from '@/theme/person';
import { useTheme } from '@/theme/ThemeProvider';
import { ICON, SPACING } from '@/theme/tokens';
import { showToast } from '@/lib/toastStore';

const B = PERSON;

// Another account's profile: only while the viewer may see it (a friend, or the other table of
// the current room). Anything else, including a room that just ended, reads as "not visible"
// (`not_found`, the same for a removed friend and a block: rule 5); a failed load (no connection)
// says so and offers "Tekrar dene". No capsule and no nick here, a friend's included (rule 4).
export default function PersonScreen() {
  // `from: 'dm'`: opened from the DM with this person (CHAT-6).
  const { publicId, from } = useLocalSearchParams<{ publicId: string; from?: string }>();
  const view = useProfileView(publicId);
  const friends = useFriends();
  const friend = friends.data?.find((f) => f.publicId === publicId) ?? null;
  // A failed refresh keeps what was read (audit PRO-2).
  const failed =
    view.isError &&
    !view.data &&
    !(view.error instanceof ApiError && view.error.code === 'not_found');

  if (view.data) {
    return <PersonPage profile={view.data} friend={friend} fromDm={from === 'dm'} />;
  }
  return (
    <Screen
      refreshable
      top={<ProfileTopBar onBack={() => router.back()} />}
      footer={
        !view.isPending && !failed ? (
          <Btn block label={tr.profile.back} onPress={() => router.back()} />
        ) : undefined
      }
    >
      {view.isPending ? (
        <View className="flex-1">
          <EmptyState kind="loading" body={tr.common.loading} />
        </View>
      ) : failed ? (
        <EmptyState
          kind="error"
          body={errorMessage(view.error)}
          error={view.error}
          action={{
            label: tr.common.retry,
            onPress: () => void view.refetch(),
            loading: view.isRefetching,
          }}
        />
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

// The page itself, for the route and for the visual gate's sample (gorsel/personFixture.tsx).
export function PersonPage({
  profile,
  friend,
  fromDm = false,
}: {
  profile: ProfileView;
  friend: Friend | null;
  fromDm?: boolean;
}) {
  const y = useScrollOffset();
  return (
    <ScrollScreen y={y}>
      <CoverPage profile={profile} friend={friend} fromDm={fromDm} y={y} />
    </ScrollScreen>
  );
}

// Another person's page (CoverProfile): for a friend "Mesaj" and "Arkadaşsınız" and the mutual
// friends; "Arkadaşlıktan çıkar" and "Engelle" in the menu only, as the DM's menu (5.5).
function CoverPage({
  profile,
  friend,
  fromDm,
  y,
}: {
  profile: ProfileView;
  friend: Friend | null;
  fromDm: boolean;
  y: ReturnType<typeof useScrollOffset>;
}) {
  const publicId = profile.publicId;
  const queryClient = useQueryClient();
  const [reporting, setReporting] = useState(false);
  const [ending, setEnding] = useState<'remove' | 'block' | null>(null);
  // Only on a friend's profile (rule 4); nothing while it loads, fails or is empty.
  const mutual = useMutualFriends(publicId, !!friend).data;

  const end = useMutation({
    meta: FEEL_ERROR,
    mutationFn: ({ kind, reason }: { kind: 'remove' | 'block'; reason?: ReportReason }) =>
      kind === 'remove'
        ? friendsApi.remove(publicId, reason)
        : safetyApi.blockFriend(publicId, reason),
    onSuccess: (_data, { kind, reason }) => {
      if (kind === 'block') track('block_created', {});
      if (reason) track('report_submitted', {});
      setEnding(null);
      void refreshFriends(queryClient, 'friendship');
      // The DM behind this profile is gone with the friendship: back to Mesajlar, not to it.
      if (fromDm) router.dismissTo('/messages');
      else router.back();
    },
  });
  const report = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (reason: ReportReason) => safetyApi.reportProfile(publicId, reason),
    onSuccess: () => {
      track('report_submitted', {});
      setReporting(false);
      showToast(tr.safety.reportSent);
    },
  });
  const name = profile.displayName ?? tr.profile.noName;

  return (
    <CoverProfile
      profile={profile}
      y={y}
      acts={friend ? <FriendActs friend={friend} /> : null}
      below={friend && mutual && mutual.count > 0 ? <MutualCard mutual={mutual} /> : null}
      // The DM's menu (iskelet.md → 3.5, 5.5): no "Vazgeç", Engelle red at the foot apart.
      menu={
        <>
          <MenuItem
            icon="report"
            label={tr.chat.report}
            testID="profile-report"
            onPress={() => {
              setReporting(true);
            }}
          />
          {friend ? (
            <MenuItem
              icon="person-remove-outline"
              label={tr.friends.removeFriend}
              testID="profile-remove"
              onPress={() => {
                setEnding('remove');
              }}
            />
          ) : null}
          {friend ? (
            <MenuItem
              negative
              icon="ban-outline"
              label={tr.friends.block}
              testID="profile-block"
              onPress={() => {
                setEnding('block');
              }}
            />
          ) : null}
        </>
      }
    >
      <ConfirmWithReport
        reasons={REPORT_REASONS}
        visible={ending !== null}
        title={ending === 'block' ? tr.safety.blockNamedTitle(name) : tr.friends.removeFriend}
        hint={ending === 'block' ? tr.friends.blockHint : tr.friends.removeHint}
        confirmLabel={ending === 'block' ? tr.friends.blockConfirm : tr.friends.removeConfirm}
        confirmIcon={ending === 'block' ? 'block' : undefined}
        // iskelet.md → 3.5: the person's picture over the sentence.
        picture={<Av size="lg" name={name} photoUrl={profile.photoUrl} />}
        pending={end.isPending}
        error={end.error}
        onConfirm={(reason) => ending && end.mutate({ kind: ending, reason })}
        onClose={() => setEnding(null)}
      />
      <ReportModal
        reasons={REPORT_REASONS}
        visible={reporting}
        pending={report.isPending}
        error={report.error}
        onReport={(reason) => report.mutate(reason)}
        onClose={() => setReporting(false)}
      />
    </CoverProfile>
  );
}

// tuval ProfilBaskasi `.mut`: the mutual friends on one glass row, 24 under the buttons: their faces
// over each other, "N ortak arkadaş" over their names, the chevron. Pressed, it opens the list under
// it: a face and a name a row, each opening that profile (only on a friend's profile, rule 4).
function MutualCard({
  mutual,
}: {
  mutual: {
    count: number;
    friends: { publicId: string; displayName: string | null; photoUrl: string | null }[];
  };
}) {
  const { scheme } = useTheme();
  const look = B[scheme];
  const { c } = useKit();
  const [open, setOpen] = useState(false);
  const names = mutual.friends.map((m) => m.displayName ?? tr.profile.noName);
  const faces = mutual.friends.slice(0, O2.mutual.faces);
  return (
    <Glass
      face={look.card}
      radius={RADIUS_SCALE[3]}
      style={{
        marginTop: O2.mutual.top,
        paddingHorizontal: SPACING[4],
        paddingVertical: SPACING[3],
      }}
    >
      <Tap
        testID="profile-mutual"
        accessibilityLabel={tr.profile.mutualRow(mutual.count, tr.profile.mutualNames(names))}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING[3] }}>
          <View style={{ flexDirection: 'row' }}>
            {faces.map((m, i) => (
              <View
                key={m.publicId}
                style={{
                  marginLeft: i === 0 ? 0 : -O2.mutual.overlap,
                  borderRadius: KIT.size.av.sm / 2,
                }}
              >
                <Av size="sm" name={m.displayName ?? tr.profile.noName} photoUrl={m.photoUrl} />
              </View>
            ))}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T v="body" ink>
              {tr.profile.mutualCount(mutual.count)}
            </T>
            <T v="fine" color={c.muted}>
              {tr.profile.mutualNames(names)}
            </T>
          </View>
          <CapIcon name="chevron" color={c.muted} size={ICON.sm} />
        </View>
      </Tap>
      {open ? (
        <View style={{ marginTop: SPACING[3], gap: B.mutual.rowGap }}>
          {mutual.friends.map((m) => {
            const mutualName = m.displayName ?? tr.profile.noName;
            return (
              <Tap
                key={m.publicId}
                testID={`profile-mutual-${m.publicId}`}
                accessibilityLabel={tr.profile.mutualOpen(mutualName)}
                onPress={() =>
                  router.push({ pathname: '/people/[publicId]', params: { publicId: m.publicId } })
                }
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: B.mutual.faceGap }}>
                  <Av size="list" name={mutualName} photoUrl={m.photoUrl} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T v="body" ink>
                      {mutualName}
                    </T>
                  </View>
                </View>
              </Tap>
            );
          })}
        </View>
      ) : null}
    </Glass>
  );
}
