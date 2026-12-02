import { VENUE_POST_REACTIONS, type VenuePostReaction } from '@shared/venueFeed.ts';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { useKit } from '@/aura/kit';
import { ReactionFaces } from '@/components/ReactionBar';
import { tr } from '@/i18n/tr';
import { haptic } from '@/lib/haptics';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { type MenuAnchor, measureMenuAnchor, Tap } from '@/motion';
import { Layer } from '@/motion/menuLayer';
import { DM } from '@/theme/dm';
import { VENUE_FEED_LOOK } from '@/theme/venueFeed';

import { FeedFace } from '@/components/FeedArt';

// The seven faces over a held "Beğen" (ifade tuvali; docs/SPEC_V4.md §4.Y): it opens over the
// button, a face pressed (or slid to and let go) gives that reaction, the reader's own one is
// marked and pressing it takes it back. A tap outside, back or a scroll closes it. Kept out of the
// screen's state (CLAUDE.md → Çizim bütçesi): the screen says where and what, the host draws it in
// the app's layer. `owner`: the screen whose host draws it (the feed and a post's replies each have
// one, and both may be in the stack).
type Open = {
  owner: string;
  anchor: MenuAnchor;
  current: VenuePostReaction | null;
  onPick: (kind: VenuePostReaction | null) => void;
};
const useBar = create<{ open: Open | null }>(() => ({ open: null }));

export function openReactBar(
  owner: string,
  view: View | null,
  current: VenuePostReaction | null,
  onPick: (kind: VenuePostReaction | null) => void,
): void {
  haptic('selection');
  measureMenuAnchor(view, (anchor) =>
    useBar.setState({ open: { owner, anchor, current, onPick } }),
  );
}

export function closeReactBar(): void {
  if (useBar.getState().open) useBar.setState({ open: null });
}

const FACES = {
  items: VENUE_POST_REACTIONS,
  face: (kind: VenuePostReaction) => <FeedFace kind={kind} size={VENUE_FEED_LOOK.bar.face} alive />,
  label: (kind: VenuePostReaction) => tr.venueFeed.reactWith(tr.venueFeed.reactions[kind]),
  // The faces act out their feeling themselves: the bar does not sway them.
  still: true,
};

export function ReactBarHost({ owner }: { owner: string }) {
  const open = useBar((s) => (s.open?.owner === owner ? s.open : null));
  return (
    <Layer visible={open !== null} onBack={closeReactBar} fade>
      {open ? <Bar open={open} /> : null}
    </Layer>
  );
}

function Bar({ open }: { open: Open }) {
  const { scheme } = useKit();
  const reduce = useReduceMotion();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const L = VENUE_FEED_LOOK.bar;
  const S = DM.pick;
  const look = DM[scheme].pick;
  const count = VENUE_POST_REACTIONS.length;
  const width = count * S.slot + (count - 1) * S.gap + 2 * S.pad;
  const height = S.slot + 2 * S.pad;
  const left = Math.max(L.side, Math.min(open.anchor.x - S.pad, window.width - width - L.side));
  const over = open.anchor.y - height - L.above;
  const top = over >= insets.top + L.side ? over : open.anchor.y + open.anchor.height + L.above;
  const pick = (kind: VenuePostReaction) => {
    closeReactBar();
    open.onPick(kind === open.current ? null : kind);
  };
  return (
    <View style={StyleSheet.absoluteFill}>
      {/* The press's area is its child's: a full-window box, not an absolute one (zero high). */}
      <View style={StyleSheet.absoluteFill}>
        <Tap
          testID="venue-feed-react-close"
          sink={false}
          accessibilityLabel={tr.common.close}
          onPress={closeReactBar}
        >
          <View style={{ width: window.width, height: window.height }} />
        </Tap>
      </View>
      <View
        accessibilityRole="menu"
        accessibilityLabel={tr.venueFeed.reactionsLabel}
        style={{
          position: 'absolute',
          left,
          top,
          width,
          height,
          padding: S.pad,
          borderRadius: L.radius,
          backgroundColor: look.fill,
          boxShadow: look.shadow,
        }}
      >
        <ReactionFaces
          current={open.current}
          onPick={pick}
          reduce={reduce}
          look={look}
          faces={FACES}
        />
      </View>
    </View>
  );
}
