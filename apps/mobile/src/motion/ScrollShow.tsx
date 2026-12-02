import { type ReactNode, useState } from 'react';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle } from 'react-native-reanimated';

import { ramp } from './scrollMath';
import { useScreenScroll } from './ScrollScreen';

// Something that comes in once the screen has scrolled past `from` (Akış's "Yaz" once its field has
// gone under the pinned switch; the owner's call, 2 Aralık): it fades in over `span` on the UI
// thread, and takes touches and the screen reader only while it is there (a switch at the
// crossing, so nothing draws again on the way).
export function ScrollShow({
  from,
  span,
  children,
}: {
  from: number;
  span: number;
  children: ReactNode;
}) {
  const scroll = useScreenScroll();
  const [on, setOn] = useState(false);
  useAnimatedReaction(
    () => (scroll ? scroll.y.get() >= from : false),
    (now, before) => {
      if (now !== before) runOnJS(setOn)(now);
    },
    [from],
  );
  const style = useAnimatedStyle(() => ({
    opacity: scroll ? ramp(scroll.y.get(), from, from + span) : 0,
  }));
  return (
    <Animated.View
      pointerEvents={on ? 'auto' : 'none'}
      accessibilityElementsHidden={!on}
      importantForAccessibility={on ? 'auto' : 'no-hide-descendants'}
      style={style}
    >
      {children}
    </Animated.View>
  );
}
