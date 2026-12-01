import { View } from 'react-native';
import { create } from 'zustand';

import { Av, T, useKit } from '@/aura/kit';
import { tr } from '@/i18n/tr';
import { Tap } from '@/motion';
import { VENUE_FEED_COLORS, VENUE_FEED_LOOK } from '@/theme/venueFeed';

import { FeedLine } from '@/components/FeedArt';

// The new posts held back while the reader is down the feed (ifade tuvali, AkisYeni 1): how many,
// the first three writers' faces, and what a press does (shows them and goes to the top). Kept in
// a small store, not in the screen's state (CLAUDE.md â†’ Ã‡izim bÃ¼tÃ§esi): only the pill reads it.
type Held = {
  // The newest post the reader has been shown; the ones over it are held.
  seenTop: string | null;
  count: number;
  faces: { name: string; photoUrl: string | null }[];
  release: (() => void) | null;
};
export const useFeedHeld = create<Held>(() => ({
  seenTop: null,
  count: 0,
  faces: [],
  release: null,
}));

const FACES = 3;

// Over the page under the pinned switch, at `top` from the screen's top.
export function FeedPill({ top }: { top: number }) {
  const held = useFeedHeld();
  const { scheme } = useKit();
  if (held.count === 0 || !held.release) return null;
  const L = VENUE_FEED_LOOK.pill;
  const colors = VENUE_FEED_COLORS[scheme];
  const label = tr.venueFeed.newPosts(held.count);
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', top: top + L.top, left: 0, right: 0, alignItems: 'center' }}
    >
      <Tap
        testID="venue-feed-new-posts"
        accessibilityLabel={label}
        onPress={held.release}
        style={{
          height: L.height,
          borderRadius: L.height / 2,
          paddingLeft: L.padLeft,
          paddingRight: L.padRight,
          flexDirection: 'row',
          alignItems: 'center',
          gap: L.gap,
          backgroundColor: colors.pillBg,
          boxShadow: colors.pillShadow,
        }}
      >
        <View style={{ flexDirection: 'row' }}>
          {held.faces.slice(0, FACES).map((f, i) => (
            <View
              // The order of the writers is the list's; their names may repeat.
              key={i}
              style={{
                marginLeft: i === 0 ? 0 : -L.overlap,
                borderRadius: L.face,
                borderWidth: L.ring,
                borderColor: colors.pillBg,
              }}
            >
              <Av name={f.name} photoUrl={f.photoUrl} size="roomFace" />
            </View>
          ))}
        </View>
        <T v="fine" strong color={colors.pillInk}>
          {label}
        </T>
        <FeedLine name="up" color={colors.pillArrow} size={L.arrow} />
      </Tap>
    </View>
  );
}
