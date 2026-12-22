import type { OwnCapsule } from '@shared/timeCapsule.ts';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { CapIcon } from '@/aura/CapIcon';
import { Round, T, Tag, useKit } from '@/aura/kit';
import { EmptyState } from '@/components/EmptyState';
import { useLoaderHold } from '@/components/Loader';
import { useActiveTable } from '@/features/checkin/useActiveTable';
import { SettingsPage } from '@/features/settings/SettingsParts';
import { AnswerList } from '@/features/timeCapsule/AnswerList';
import { CapsuleArt } from '@/features/timeCapsule/CapsuleArt';
import { LeaveSheet } from '@/features/timeCapsule/LeaveSheet';
import { timeCapsuleKeys, useCapsuleAnswers, useOwnCapsules } from '@/features/timeCapsule/queries';
import { type CapsuleActions, useCapsuleActions } from '@/features/timeCapsule/useCapsuleActions';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { openMenu, Tap } from '@/motion';
import { KIT } from '@/theme/auraKit';
import { TIME_CAPSULE_LOOK } from '@/theme/timeCapsule';

const O = TIME_CAPSULE_LOOK.own;
const A = TIME_CAPSULE_LOOK.answer;

// "Kapsüllerin" (docs/SPEC_V4.md §4.AK): the person's own capsules with the venue's name (which only
// they see), how many answered and, a press on one, the answers under it. Read away from the venue
// too; a new one is left only at a venue.
export default function OwnCapsulesScreen() {
  const own = useOwnCapsules();
  const venueId = useActiveTable().data?.venue_id;
  const loading = useLoaderHold(own.isPending);
  const [leaving, setLeaving] = useState(false);
  const actions = useCapsuleActions(noop);
  const list = own.data ?? [];
  return (
    <>
      <SettingsPage
        list
        title={tr.timeCapsule.mineTitle}
        trailing={
          venueId ? (
            <Round
              icon="plus"
              side={KIT.size.topBtn}
              label={tr.timeCapsule.leave}
              testID="time-capsule-new"
              onPress={() => setLeaving(true)}
            />
          ) : undefined
        }
      >
        {loading ? (
          <EmptyState page kind="loading" body={tr.common.loading} />
        ) : !own.data ? (
          <EmptyState
            page
            kind="error"
            body={errorMessage(own.error)}
            error={own.error}
            action={{
              label: tr.common.retry,
              onPress: () => void own.refetch(),
              loading: own.isRefetching,
            }}
          />
        ) : list.length === 0 ? (
          <EmptyState
            page
            kind="empty"
            riso="ownPosts"
            title={tr.timeCapsule.mineEmpty}
            body={tr.timeCapsule.mineEmptyNote}
          />
        ) : (
          <View>
            {list.map((capsule) => (
              <Row key={capsule.id} capsule={capsule} actions={actions} />
            ))}
          </View>
        )}
      </SettingsPage>
      {actions.sheet}
      {leaving && venueId ? (
        <LeaveSheet venueId={venueId} onClose={() => setLeaving(false)} />
      ) : null}
    </>
  );
}

function noop() {}

function Row({ capsule, actions }: { capsule: OwnCapsule; actions: CapsuleActions }) {
  const { c } = useKit();
  const more = useRef<View>(null);
  const [open, setOpen] = useState(false);
  const opens = capsule.answers > 0;
  const state = capsule.sealed
    ? tr.timeCapsule.stillSealed
    : capsule.fresh > 0
      ? tr.timeCapsule.freshAnswers(capsule.fresh)
      : opens
        ? tr.timeCapsule.answers(capsule.answers)
        : tr.timeCapsule.noAnswers;
  return (
    <View testID="time-capsule-own" style={{ paddingVertical: O.padY, gap: A.between }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: A.between }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Tap
            sink={false}
            disabled={!opens}
            accessibilityLabel={`${capsule.body}. ${state}`}
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen(!open)}
            style={{ flexDirection: 'row', gap: O.gap }}
          >
            <View style={{ width: O.artBox, alignItems: 'center' }}>
              <CapsuleArt kind={capsule.kind} height={O.art} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T v="settingsValue" ink>
                {capsule.body}
              </T>
              <T v="fine">{tr.timeCapsule.ownWhere(capsule.venueName, capsule.daysAgo)}</T>
              <View style={{ marginTop: O.tagTop }}>
                <Tag fit tone={capsule.fresh > 0 ? 'pink' : 'glassy'} label={state} />
              </View>
            </View>
          </Tap>
        </View>
        <View ref={more} collapsable={false}>
          <Tap
            testID="time-capsule-own-more"
            accessibilityLabel={tr.timeCapsule.options}
            hitSlop={A.more / 2}
            onPress={() => openMenu(more.current, actions.menu({ capsuleId: capsule.id }, true))}
            style={{
              width: A.more,
              height: A.more,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CapIcon name="more" color={c.muted} size={A.moreIcon} />
          </Tap>
        </View>
      </View>
      {open && opens ? <OwnAnswers capsule={capsule} actions={actions} /> : null}
    </View>
  );
}

// Reading the answers marks them read on the server: the list's "yeni cevap" is asked again.
function OwnAnswers({ capsule, actions }: { capsule: OwnCapsule; actions: CapsuleActions }) {
  const queryClient = useQueryClient();
  const { dataUpdatedAt } = useCapsuleAnswers(capsule.id, true);
  useEffect(() => {
    if (dataUpdatedAt > 0) void queryClient.invalidateQueries({ queryKey: timeCapsuleKeys.mine });
  }, [dataUpdatedAt, queryClient]);
  return <AnswerList capsuleId={capsule.id} actions={actions} />;
}
