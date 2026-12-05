import { clockText, nextIstanbulMidnight, secondsUntil } from '@shared/district.ts';
import { upperTr } from '@shared/trText.ts';
import { useQueryClient } from '@tanstack/react-query';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { Btn } from '@/aura/kit';
import { Countdown, Foot, GecitClosedScene, ScenePage } from '@/features/district/parts';
import { districtKeys, useDistrictState } from '@/features/district/queries';
import { tr } from '@/i18n/tr';
import { useNow } from '@/lib/useNow';
import { SEMT } from '@/theme/semt';

// GecitKapali (docs/SPEC_V4.md §4.V; the owner's calls, 8 Kasım): no right answer (it goes to no
// phone), "Kankin seninle gurur duyuyor." instead; the time to the next question (state.retryAt, an
// hour after the wrong answer, never past 00:00 Istanbul), sa:dk:sn each second.
export default function DistrictClosedScreen() {
  const queryClient = useQueryClient();
  const state = useDistrictState();
  // An open district (Skall Semti) being entered: carried back to the gate.
  const { ref } = useLocalSearchParams<{ ref?: string }>();
  const now = useNow(1000);
  const next =
    state.data?.retryAt ?? state.data?.opensAt ?? nextIstanbulMidnight(new Date(now)).toISOString();
  const left = secondsUntil(next, new Date(now));
  // When the next question is due: the state again, and the question comes.
  useEffect(() => {
    if (left === 0) void queryClient.invalidateQueries({ queryKey: districtKeys.state });
  }, [left, queryClient]);
  const gate = state.data?.gate;
  if (gate === 'question' || gate === 'passed') {
    return (
      <Redirect
        href={{
          pathname: gate === 'question' ? '/district/gate' : '/district/open',
          ...(ref ? { params: { ref } } : {}),
        }}
      />
    );
  }
  const h = Math.floor(left / 3600);
  const m = Math.floor((left % 3600) / 60);
  const s = left % 60;
  const back = () => router.navigate('/explore');
  return (
    // The back arrow at the left as every Semt page has (the owner's call, 5 Aralık: not an X).
    <ScenePage
      onClose={back}
      testID="district-closed"
      centered
      scene={<GecitClosedScene label={tr.district.closed.sceneLabel} />}
      title={tr.district.closed.title}
      body={tr.district.closed.body}
      footer={
        <Foot>
          <Btn
            block
            label={tr.district.backToExplore}
            testID="district-back-explore"
            onPress={back}
          />
        </Foot>
      }
    >
      <View style={{ marginTop: SEMT.scene.countdownTop }}>
        <Countdown
          eyebrow={upperTr(tr.district.closed.until)}
          clock={clockText(left)}
          label={tr.district.closed.timerLabel(h, m, s)}
        />
      </View>
    </ScenePage>
  );
}
