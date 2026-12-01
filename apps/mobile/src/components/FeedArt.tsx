import type { VenuePostReaction } from '@shared/venueFeed.ts';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';

import { CachedSvg } from '@/components/CachedSvg';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { FEED_FACES } from '@/theme/feedFaces.generated';

// A reaction's face (ifade tuvali, Face panosu; scripts/sistem/feedFaces.ts): the heart in its
// pink round, the others the capsule buddies' faces filling a mustard round. `alive`: the reader's
// own one moves a little on its own loop (the heart beats, the others sway); the three most given
// stay still. Still with reduce motion.
export function FeedFace({
  kind,
  size,
  alive,
}: {
  kind: VenuePostReaction;
  size: number;
  alive?: boolean;
}) {
  const face = <CachedSvg xml={FEED_FACES[kind]} width={size} height={size} />;
  return alive ? <Alive beat={kind === 'like'}>{face}</Alive> : face;
}

const BEAT_MS = 1200;
const SWAY_MS = 1600;
const SWAY_DEG = 5;

// The idle loop on the native driver (loopGuard.test.ts).
function Alive({ beat, children }: { beat: boolean; children: ReactNode }) {
  const reduce = useReduceMotion();
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce) return undefined;
    const loop = Animated.loop(
      Animated.timing(t, {
        toValue: 1,
        duration: beat ? BEAT_MS : SWAY_MS,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, beat, t]);
  const transform = beat
    ? [
        {
          scale: t.interpolate({
            inputRange: [0, 0.15, 0.3, 0.45, 0.6, 1],
            outputRange: [1, 1.14, 1, 1.08, 1, 1],
          }),
        },
      ]
    : [
        {
          rotate: t.interpolate({
            inputRange: [0, 0.25, 0.75, 1],
            outputRange: ['0deg', `-${SWAY_DEG}deg`, `${SWAY_DEG}deg`, '0deg'],
          }),
        },
      ];
  return <Animated.View style={{ transform }}>{children}</Animated.View>;
}

// The feed's line icons (ifade tuvali İ4 and Q2: one 2.2 line, round joins, no filled layer).
const LINE = {
  heart:
    '<path d="M12 20.3c-.3 0-.6-.1-.8-.3C6.4 15.9 3 12.8 3 9.1 3 6.3 5.2 4.2 7.9 4.2c1.6 0 3.1.8 4.1 2.1 1-1.3 2.5-2.1 4.1-2.1 2.7 0 4.9 2.1 4.9 4.9 0 3.7-3.4 6.8-8.2 10.9-.2.2-.5.3-.8.3Z" transform="translate(12 12.2) scale(.92) translate(-12 -12)"/>',
  reply:
    '<path d="M8.6 4.2h6.8c3.3 0 5.8 2.5 5.8 5.8v1.2c0 3.3-2.5 5.8-5.8 5.8h-3.8l-4.4 3.3c-.4.3-.9 0-.9-.4v-3.1A5.8 5.8 0 0 1 2.8 11.2V10c0-3.3 2.5-5.8 5.8-5.8Z"/>',
  quote:
    '<path d="M4 10.5V9a3.5 3.5 0 0 1 3.5-3.5H18M15.5 3l2.5 2.5L15.5 8M20 13.5V15a3.5 3.5 0 0 1-3.5 3.5H6M8.5 21 6 18.5 8.5 16"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
} as const;

export type FeedLineName = keyof typeof LINE;

export function FeedLine({
  name,
  color,
  size,
}: {
  name: FeedLineName;
  color: string;
  size: number;
}) {
  const width = name === 'up' ? 3 : 2.2;
  const xml = `<svg viewBox="0 0 24 24"><g fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${LINE[name]}</g></svg>`;
  return <CachedSvg xml={xml} width={size} height={size} />;
}
