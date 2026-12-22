import { buddyMood, venueBuddy } from '@shared/venueBuddy.ts';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { T, useKit } from '@/aura/kit';
import { MoodBuddy } from '@/aura/MoodBuddy';
import { tr } from '@/i18n/tr';
import { Tap } from '@/motion';
import { VENUE } from '@/theme/venue';
import { VENUE_BUDDY } from '@/theme/venueBuddy';

import { useVenueLively } from './venueBuddyData';

const P = VENUE_BUDDY.peek;

// Mekanın kankisi on Mekan (deneme özelliği `venue_buddy`, docs/SPEC_V4.md §4.AJ): the venue's own
// capsule behind the table card's top edge, at the right of the venue's name, and its mood in words
// under the name. A press opens Saklambaç.
export function VenueBuddyPeek({
  venueId,
  hasTable,
  ready,
}: {
  venueId: string;
  // Any table the person sees in the lobby, or their own.
  hasTable: boolean;
  // The lobby has been read: before it the buddy would wake up on every opening.
  ready: boolean;
}) {
  const { scheme } = useKit();
  const buddy = useMemo(() => venueBuddy(venueId, tr.venueBuddy.names), [venueId]);
  const lively = useVenueLively(venueId);
  if (!ready) return null;
  const mood = buddyMood({ hasTable, lively });
  const status = tr.venueBuddy.status[mood](buddy.name);
  const open = () => router.push({ pathname: '/venue-buddy', params: { mood } });
  return (
    <>
      <View style={{ marginTop: P.statusTop, alignItems: 'flex-start' }}>
        <Tap
          testID="venue-buddy-status"
          accessibilityLabel={tr.venueBuddy.open(status)}
          onPress={open}
        >
          <T v="fine" color={VENUE[scheme].stripSub}>
            {status}
          </T>
        </Tap>
      </View>
      {/* The press covers what stands over the card's edge: Android gives no touch outside the row. */}
      <View
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', right: 0, bottom: 0 }}
      >
        <Tap
          testID="venue-buddy"
          sink={false}
          onPress={open}
          style={{ width: P.width, height: P.rowMin }}
        >
          <View
            pointerEvents="none"
            style={{ position: 'absolute', right: 0, bottom: -(VENUE.gaps.card + P.sink) }}
          >
            <MoodBuddy
              key={mood}
              buddy={buddy}
              face={mood}
              height={P.height}
              sleepColor={scheme === 'dark' ? VENUE_BUDDY.sleep.pageDark : VENUE_BUDDY.sleep.page}
            />
          </View>
        </Tap>
      </View>
    </>
  );
}
