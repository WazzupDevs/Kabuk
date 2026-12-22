import {
  type CapsuleKind,
  isCapsuleKind,
  type OpenedCapsule,
  prepareCapsuleText,
  TIME_CAPSULE,
} from '@shared/timeCapsule.ts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { Btn, Round, T } from '@/aura/kit';
import { loopMove, swing } from '@/components/capsulePlayer/loopKit';
import { NativeLoop } from '@/components/capsulePlayer/NativeLoop';
import { DraftComposer } from '@/components/Composer';
import { Screen } from '@/components/Screen';
import { ScreenStatusBar } from '@/components/StatusScrim';
import { AnswerList } from '@/features/timeCapsule/AnswerList';
import { CapsuleArt, CapsulePaper, KindTag, Night } from '@/features/timeCapsule/CapsuleArt';
import { LeaveSheet } from '@/features/timeCapsule/LeaveSheet';
import { keepAnswers, timeCapsuleKeys } from '@/features/timeCapsule/queries';
import { type CapsuleActions, useCapsuleActions } from '@/features/timeCapsule/useCapsuleActions';
import { SettingsPage } from '@/features/settings/SettingsParts';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { ApiError, venueCapsuleApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { haptic } from '@/lib/haptics';
import { showToast } from '@/lib/toastStore';
import { Arrive, openMenu } from '@/motion';
import { KIT } from '@/theme/auraKit';
import { TIME_CAPSULE_LOOK } from '@/theme/timeCapsule';

const L = TIME_CAPSULE_LOOK;
const FLOAT = loopMove({ ms: L.float.ms, ease: 'sine', y: swing(0, L.float.y) });

// A waiting capsule (docs/SPEC_V4.md §4.AK; the approved draft's 2nd to 4th screens): sealed on the
// night, its kind and its day; "Mührü kır" opens it on its paper with a field to answer in; after
// the answer, everyone's answers on the app's own ground. Closed without an answer it goes on
// waiting. "Başka kapsül aç" puts the next one in this page's place.
export default function TimeCapsuleScreen() {
  const { id, kind, days, venueId } = useLocalSearchParams<{
    id: string;
    kind: string;
    days: string;
    venueId: string;
  }>();
  const queryClient = useQueryClient();
  const [capsule, setCapsule] = useState<OpenedCapsule | null>(null);
  const [answered, setAnswered] = useState(false);
  const actions = useCapsuleActions(() => router.back());

  const open = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => venueCapsuleApi.open(id),
    onSuccess: (data) => {
      haptic('selection');
      setCapsule(data.capsule);
    },
    // Gone in the meantime (taken back, its last answer given): the card asks again.
    onError: () => void queryClient.invalidateQueries({ queryKey: timeCapsuleKeys.waitingAll }),
  });

  if (capsule && answered) {
    return <Answered capsule={capsule} venueId={venueId} actions={actions} />;
  }
  if (capsule) {
    return <Opened capsule={capsule} actions={actions} onAnswered={() => setAnswered(true)} />;
  }
  const sealedKind: CapsuleKind = isCapsuleKind(kind) ? kind : 'confession';
  return (
    <NightPage
      footer={
        <>
          {open.error ? <NightError error={open.error} /> : null}
          <Btn
            block
            testID="time-capsule-break"
            label={tr.timeCapsule.breakSeal}
            loadingLabel={tr.timeCapsule.breaking}
            loading={open.isPending}
            fill={L.bright.fill}
            tint={L.bright.ink}
            onPress={() => open.mutate()}
          />
          <Btn
            block
            variant="ghost"
            tint={L.ink}
            label={tr.timeCapsule.notNow}
            onPress={() => router.back()}
          />
        </>
      }
    >
      <View
        style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: L.page.gap }}
      >
        <NativeLoop move={FLOAT} style={{ marginBottom: L.page.artGap }}>
          <CapsuleArt kind={sealedKind} height={L.page.art} />
        </NativeLoop>
        <View style={{ alignItems: 'center' }}>
          <KindTag kind={sealedKind} />
        </View>
        <T v="title" color={L.ink} center accessibilityRole="header">
          {tr.timeCapsule.sealedTitle[sealedKind]}
        </T>
        <T v="body" color={L.note} center>
          {tr.timeCapsule.daysAgo(Number(days) || 0)}
        </T>
      </View>
    </NightPage>
  );
}

function NightPage({
  trailing,
  footer,
  children,
}: {
  trailing?: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <ScreenStatusBar style="light" />
      <Screen
        plain
        backdrop={<Night ground={L.page.ground} />}
        top={
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              minHeight: KIT.size.topBtn,
            }}
          >
            <Round
              icon="back"
              side={KIT.size.topBtn}
              color={L.ink}
              label={tr.common.back}
              testID="time-capsule-back"
              onPress={() => router.back()}
            />
            {trailing}
          </View>
        }
        footer={footer}
      >
        {children}
      </Screen>
    </>
  );
}

function NightError({ error }: { error: unknown }) {
  const gone = error instanceof ApiError && error.code === 'not_found';
  return (
    <T v="fine" color={L.ink} center accessibilityLiveRegion="polite">
      {gone ? tr.timeCapsule.gone : errorMessage(error)}
    </T>
  );
}

function Opened({
  capsule,
  actions,
  onAnswered,
}: {
  capsule: OpenedCapsule;
  actions: CapsuleActions;
  onAnswered: () => void;
}) {
  const queryClient = useQueryClient();
  const more = useRef<View>(null);
  const answer = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (body: string) => venueCapsuleApi.answer(capsule.id, body),
    onSuccess: ({ answers }) => {
      haptic('sent');
      keepAnswers(queryClient, capsule.id, answers);
      void queryClient.invalidateQueries({ queryKey: timeCapsuleKeys.waitingAll });
      onAnswered();
    },
  });
  return (
    <>
      <NightPage
        trailing={
          <View ref={more} collapsable={false}>
            <Round
              icon="moreV"
              side={KIT.size.topBtn}
              color={L.ink}
              label={tr.timeCapsule.options}
              testID="time-capsule-more"
              onPress={() => openMenu(more.current, actions.menu({ capsuleId: capsule.id }, false))}
            />
          </View>
        }
        footer={
          <>
            {answer.error ? <NightError error={answer.error} /> : null}
            <DraftComposer
              capsule
              flush
              inputTestID="time-capsule-answer-input"
              sendTestID="time-capsule-answer-send"
              sendLabel={tr.timeCapsule.sendAnswer}
              placeholder={tr.timeCapsule.answerPlaceholder}
              prepare={prepareCapsuleText}
              maxLength={TIME_CAPSULE.maxLength}
              sending={answer.isPending}
              onSend={(body) => {
                if (!answer.isPending) answer.mutate(body);
              }}
            />
            <T v="fine" color={L.note} center>
              {tr.timeCapsule.nameless}
            </T>
          </>
        }
      >
        <View style={{ alignItems: 'center', gap: L.page.gap }}>
          <CapsuleArt open kind={capsule.kind} height={L.page.openArt} />
          <Arrive style={{ alignSelf: 'stretch' }}>
            <CapsulePaper kind={capsule.kind} body={capsule.body} daysAgo={capsule.daysAgo} />
          </Arrive>
        </View>
      </NightPage>
      {actions.sheet}
    </>
  );
}

function Answered({
  capsule,
  venueId,
  actions,
}: {
  capsule: OpenedCapsule;
  venueId: string;
  actions: CapsuleActions;
}) {
  const more = useRef<View>(null);
  const [leaving, setLeaving] = useState(false);
  const next = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => venueCapsuleApi.waiting(venueId),
    onSuccess: ({ capsule: c }) => {
      if (!c) {
        showToast(tr.timeCapsule.noMore);
        return;
      }
      router.replace({
        pathname: '/time-capsule/[id]',
        params: { id: c.id, kind: c.kind, days: String(c.daysAgo), venueId },
      });
    },
  });
  return (
    <>
      <SettingsPage
        list
        title={tr.timeCapsule.title}
        trailing={
          <View ref={more} collapsable={false}>
            <Round
              icon="moreV"
              side={KIT.size.topBtn}
              label={tr.timeCapsule.options}
              testID="time-capsule-more"
              onPress={() => openMenu(more.current, actions.menu({ capsuleId: capsule.id }, false))}
            />
          </View>
        }
        footer={
          <>
            {next.error ? (
              <T v="fine" color={KIT.danger} center accessibilityLiveRegion="polite">
                {errorMessage(next.error)}
              </T>
            ) : null}
            <Btn
              block
              testID="time-capsule-next"
              label={tr.timeCapsule.another}
              loadingLabel={tr.common.loading}
              loading={next.isPending}
              onPress={() => next.mutate()}
            />
            <Btn
              block
              variant="ghost"
              label={tr.timeCapsule.leaveToo}
              onPress={() => setLeaving(true)}
            />
          </>
        }
      >
        <CapsulePaper small kind={capsule.kind} body={capsule.body} daysAgo={capsule.daysAgo} />
        <View style={{ marginTop: KIT.size.sheetGap }}>
          <AnswerList heading capsuleId={capsule.id} actions={actions} />
        </View>
      </SettingsPage>
      {actions.sheet}
      {leaving ? <LeaveSheet venueId={venueId} onClose={() => setLeaving(false)} /> : null}
    </>
  );
}
