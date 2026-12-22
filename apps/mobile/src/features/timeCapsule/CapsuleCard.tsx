import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Btn, T } from '@/aura/kit';
import { tr } from '@/i18n/tr';
import { useFeature } from '@/lib/features';
import { TIME_CAPSULE_LOOK } from '@/theme/timeCapsule';

import { CapsuleArt, Night } from './CapsuleArt';
import { LeaveSheet } from './LeaveSheet';
import { useWaitingCapsule } from './queries';

const L = TIME_CAPSULE_LOOK;

// "Zaman kapsülü" on Mekan (deneme özelliği `time_capsule`), between the venue chat and the lobby:
// a capsule left by someone who has gone waits to be opened. With none waiting (or while it is not
// known) only "Kapsül bırak"; the card keeps its height either way.
export function CapsuleCard({ venueId, sessionId }: { venueId: string; sessionId: string }) {
  const on = useFeature('time_capsule');
  const waiting = useWaitingCapsule(venueId, sessionId).data ?? null;
  const [leaving, setLeaving] = useState(false);
  if (!on) return null;
  const C = L.card;
  return (
    <View
      testID="time-capsule-card"
      style={{ marginTop: C.top, borderRadius: C.radius, overflow: 'hidden' }}
    >
      <Night ground={C.ground} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: C.gap, padding: C.pad }}>
        <View style={{ transform: [{ rotate: C.artTurn }] }}>
          <CapsuleArt kind={waiting?.kind ?? 'confession'} height={C.art} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="venueCardTitle" color={L.ink} accessibilityRole="header">
            {tr.timeCapsule.title}
          </T>
          <T v="fine" color={L.note} style={{ marginTop: C.noteTop }}>
            {waiting ? tr.timeCapsule.cardWaiting : tr.timeCapsule.cardEmpty}
          </T>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: C.buttonsGap,
              marginTop: C.buttonsTop,
            }}
          >
            {waiting ? (
              <Btn
                sm
                testID="time-capsule-open"
                label={tr.timeCapsule.open}
                fill={L.bright.fill}
                tint={L.bright.ink}
                onPress={() =>
                  router.push({
                    pathname: '/time-capsule/[id]',
                    params: {
                      id: waiting.id,
                      kind: waiting.kind,
                      days: String(waiting.daysAgo),
                      venueId,
                    },
                  })
                }
              />
            ) : null}
            <Btn
              sm
              testID="time-capsule-leave"
              label={tr.timeCapsule.leave}
              fill={waiting ? L.clear.fill : L.bright.fill}
              tint={waiting ? L.clear.ink : L.bright.ink}
              onPress={() => setLeaving(true)}
            />
          </View>
        </View>
      </View>
      {leaving ? <LeaveSheet venueId={venueId} onClose={() => setLeaving(false)} /> : null}
    </View>
  );
}
