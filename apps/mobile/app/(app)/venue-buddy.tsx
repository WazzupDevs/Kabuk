import { isBuddyMood } from '@shared/venueBuddy.ts';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useActiveTable } from '@/features/checkin/useActiveTable';
import { useCurrentRoom } from '@/features/rooms/queries';
import { VenueBuddyGame } from '@/features/venue/VenueBuddyGame';
import { useFeature } from '@/lib/features';

// Saklambaç with the venue's buddy (deneme özelliği `venue_buddy`): from Mekan, only while checked
// in. `mood` is the one Mekan showed as it was pressed.
export default function VenueBuddyScreen() {
  const on = useFeature('venue_buddy');
  const { mood } = useLocalSearchParams<{ mood?: string }>();
  const checkIn = useActiveTable();
  const room = useCurrentRoom(checkIn.data).data;
  // Only a table that came while it was open (an accepted request); one at a table already knows.
  const [had] = useState(!!room);
  if (!on || (!checkIn.data && !checkIn.isPending)) return <Redirect href="/" />;
  if (!checkIn.data) return null;
  return (
    <VenueBuddyGame
      venueId={checkIn.data.venue_id}
      mood={isBuddyMood(mood) ? mood : 'awake'}
      onBack={() => router.back()}
      onTable={
        room && !had
          ? () => router.replace({ pathname: '/room/[id]', params: { id: room.id } })
          : undefined
      }
    />
  );
}
