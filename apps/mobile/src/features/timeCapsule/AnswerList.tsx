import type { CapsuleAnswer } from '@shared/timeCapsule.ts';
import { useRef } from 'react';
import { View } from 'react-native';

import { CapIcon } from '@/aura/CapIcon';
import { T, useKit } from '@/aura/kit';
import { EmptyState } from '@/components/EmptyState';
import { useLoaderHold } from '@/components/Loader';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { openMenu, Tap } from '@/motion';
import { TIME_CAPSULE_LOOK } from '@/theme/timeCapsule';

import { useCapsuleAnswers } from './queries';
import type { CapsuleActions } from './useCapsuleActions';

const A = TIME_CAPSULE_LOOK.answer;

// The answers on a capsule, one block each: the reader's own on the soft green ("Senin cevabın"),
// the others nameless with their day; the ⋮ takes back the own one, reports or blocks another's.
export function AnswerList({
  capsuleId,
  actions,
  heading,
}: {
  capsuleId: string;
  actions: CapsuleActions;
  // "3 cevap" over them.
  heading?: boolean;
}) {
  const query = useCapsuleAnswers(capsuleId, true);
  const loading = useLoaderHold(query.isPending);
  if (loading) return <EmptyState kind="loading" body={tr.common.loading} compact />;
  if (!query.data) {
    return (
      <EmptyState
        kind="error"
        compact
        body={errorMessage(query.error)}
        error={query.error}
        action={{
          label: tr.common.retry,
          onPress: () => void query.refetch(),
          loading: query.isRefetching,
        }}
      />
    );
  }
  return (
    <View style={{ gap: A.between }}>
      {heading ? (
        <T v="venueCardTitle" accessibilityRole="header">
          {tr.timeCapsule.answers(query.data.length)}
        </T>
      ) : null}
      {query.data.map((answer) => (
        <Answer key={answer.id} answer={answer} capsuleId={capsuleId} actions={actions} />
      ))}
    </View>
  );
}

function Answer({
  answer,
  capsuleId,
  actions,
}: {
  answer: CapsuleAnswer;
  capsuleId: string;
  actions: CapsuleActions;
}) {
  const { c, tags } = useKit();
  const more = useRef<View>(null);
  const own = answer.fromMe;
  const ink = own ? tags.green.fg : c.ink;
  return (
    <View
      testID={own ? 'time-capsule-answer-own' : 'time-capsule-answer'}
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: A.between,
        borderRadius: A.radius,
        paddingHorizontal: A.padX,
        paddingVertical: A.padY,
        backgroundColor: own ? tags.green.bg : c.raisedRound,
      }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: A.gap }}>
        <T v="fine" color={own ? ink : undefined}>
          {own ? tr.timeCapsule.ownAnswer : tr.timeCapsule.day(answer.daysAgo)}
        </T>
        <T v="body" color={ink}>
          {answer.body}
        </T>
      </View>
      <View ref={more} collapsable={false}>
        <Tap
          testID="time-capsule-answer-more"
          accessibilityLabel={tr.timeCapsule.answerOptions}
          hitSlop={A.more / 2}
          onPress={() =>
            openMenu(more.current, actions.menu({ capsuleId, answerId: answer.id }, own))
          }
          style={{
            width: A.more,
            height: A.more,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <CapIcon name="more" color={own ? ink : c.muted} size={A.moreIcon} />
        </Tap>
      </View>
    </View>
  );
}
