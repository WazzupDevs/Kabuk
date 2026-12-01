import { View } from 'react-native';

import { EmptyScene } from '@/aura/EmptyScene';
import { T } from '@/aura/kit';
import { VENUE_DETAIL as D } from '@/theme/venueDetail';

// A venue page's empty week (yeni arayüz tuvali, MekanDetay `.bos`): the stage's scene (BosHepsi) 150 wide, the
// title and one sentence under it, all centred; no card around it.
export function WeekEmpty({ title, body }: { title: string; body: string }) {
  return (
    <View style={{ alignItems: 'center', gap: D.empty.gap }}>
      <EmptyScene
        scene="stage"
        testID="empty-riso-venue-week"
        width={D.empty.picture}
        height={D.empty.picture * D.empty.ratio}
      />
      <T v="venueEmptyTitle" ink center>
        {title}
      </T>
      <T v="venueHint" center>
        {body}
      </T>
    </View>
  );
}
