import {
  CAPSULE_KINDS,
  type CapsuleKind,
  prepareCapsuleText,
  TIME_CAPSULE,
} from '@shared/timeCapsule.ts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { Btn, T, useKit } from '@/aura/kit';
import { Field } from '@/components/Field';
import { Sheet } from '@/components/Sheet';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { ApiError, venueCapsuleApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { haptic } from '@/lib/haptics';
import { requestKey } from '@/lib/requestKey';
import { showToast } from '@/lib/toastStore';
import { Tap } from '@/motion';
import { KIT } from '@/theme/auraKit';
import { TIME_CAPSULE_LOOK } from '@/theme/timeCapsule';

import { CapsuleArt } from './CapsuleArt';
import { timeCapsuleKeys } from './queries';

// "Kapsül bırak" (docs/SPEC_V4.md §4.AK): the kind, the words (at most 200) and "Mühürle ve bırak".
// The same press again is the same capsule (clientId); other words or another kind a new one.
// Mounted only while it is open; `onClose` once it has left the screen.
export function LeaveSheet({ venueId, onClose }: { venueId: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { c } = useKit();
  const [shown, setShown] = useState(true);
  const [kind, setKind] = useState<CapsuleKind>('confession');
  const [text, setText] = useState('');
  const attempt = useRef<{ key: string; clientId: string } | null>(null);
  const body = prepareCapsuleText(text);
  const P = TIME_CAPSULE_LOOK.pick;

  const leave = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (words: string) => {
      const key = `${kind}:${words}`;
      if (attempt.current?.key !== key) attempt.current = { key, clientId: requestKey() };
      return venueCapsuleApi.leave(venueId, kind, words, attempt.current.clientId);
    },
    onSuccess: () => {
      haptic('sent');
      void queryClient.invalidateQueries({ queryKey: timeCapsuleKeys.mine });
      showToast(tr.timeCapsule.left);
      setShown(false);
    },
  });
  const error = leave.error;

  return (
    <Sheet
      visible={shown}
      onClose={() => setShown(false)}
      onGone={onClose}
      title={tr.timeCapsule.leave}
      subtitle={tr.timeCapsule.leaveNote}
      footer={
        <View style={{ gap: KIT.size.rowGap }}>
          {error ? (
            <T v="fine" color={KIT.danger} accessibilityLiveRegion="polite">
              {error instanceof ApiError && error.code === 'rate_limited'
                ? tr.timeCapsule.leaveLimit(TIME_CAPSULE.maxDaily, TIME_CAPSULE.maxLive)
                : errorMessage(error)}
            </T>
          ) : null}
          <Btn
            block
            testID="time-capsule-seal"
            label={tr.timeCapsule.seal}
            disabled={!body}
            loading={leave.isPending}
            onPress={() => body && leave.mutate(body)}
          />
        </View>
      }
    >
      <View style={{ gap: KIT.size.sheetGap }}>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={tr.timeCapsule.kindLabel}
          style={{ flexDirection: 'row', gap: TIME_CAPSULE_LOOK.card.buttonsGap }}
        >
          {CAPSULE_KINDS.map((k) => {
            const on = k === kind;
            return (
              <View key={k} style={{ flex: 1 }}>
                <Tap
                  testID={`time-capsule-kind-${k}`}
                  feel="selection"
                  accessibilityRole="radio"
                  accessibilityLabel={tr.timeCapsule.kinds[k]}
                  accessibilityState={{ checked: on }}
                  onPress={() => setKind(k)}
                  style={{
                    alignItems: 'center',
                    gap: P.gap,
                    paddingVertical: P.padY,
                    paddingHorizontal: P.padX,
                    borderRadius: P.radius,
                    borderWidth: P.ring,
                    borderColor: on ? c.ink : P.ringOff,
                    backgroundColor: c.raisedRound,
                  }}
                >
                  <CapsuleArt kind={k} height={P.art} />
                  <T v="roomPerson" ink lines={1} fit>
                    {tr.timeCapsule.kinds[k]}
                  </T>
                </Tap>
              </View>
            );
          })}
        </View>
        <Field
          testID="time-capsule-text"
          multiline
          tall
          value={text}
          onChangeText={setText}
          maxLength={TIME_CAPSULE.maxLength}
          label={tr.timeCapsule.textLabel}
          counter={tr.timeCapsule.count([...text].length, TIME_CAPSULE.maxLength)}
          placeholder={tr.timeCapsule.placeholders[kind]}
        />
        <T v="fine">{tr.timeCapsule.leaveInfo(TIME_CAPSULE.keepDays)}</T>
      </View>
    </Sheet>
  );
}
