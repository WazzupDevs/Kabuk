import type { VenuePostReaction } from '@shared/venueFeed.ts';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { CachedSvg } from '@/components/CachedSvg';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { FEED_FACE_LAYERS, FEED_FACES } from '@/theme/feedFaces.generated';

// A reaction's face (ifade tuvali, Face panosu; scripts/sistem/feedFaces.ts): the heart in its
// pink round, the others the capsule buddies' faces filling a mustard round. `alive`, only in the
// long press's bar of seven faces (everywhere else the faces stay still): each acts its feeling out
// with its face, not by hopping or turning (the owner's call, 2 Aralık): Kahkaha's mouth opens and
// shuts in laughter with its eyes squeezed and tears coming, Kızdım's brows come down, its teeth
// grit and steam puffs, Üzüldüm's tear runs down while its lip trembles and it blinks, Bayıldım's
// heart eyes beat and little hearts rise, Vay be's eyes and mouth go wide with its brows up, Çok
// tatlı blushes. The heart (Beğen) beats. Still with reduce motion.
export function FeedFace({
  kind,
  size,
  alive,
}: {
  kind: VenuePostReaction;
  size: number;
  alive?: boolean;
}) {
  if (alive && kind === 'like') {
    return (
      <Beat size={size}>
        <CachedSvg xml={FEED_FACES.like} width={size} height={size} />
      </Beat>
    );
  }
  const layers = alive ? FEED_FACE_LAYERS[kind] : undefined;
  if (!layers) return <CachedSvg xml={FEED_FACES[kind]} width={size} height={size} />;
  return <Mimic kind={kind} size={size} layers={layers} />;
}

type Track = { at: number[]; to: number[] };
// A part's motion: moves in the drawing's units (its 30 box), a scale or a fade, about `origin`
// (the drawing's own coordinates, before its shift of -9, -8).
type PartAct = {
  origin?: [number, number];
  y?: Track;
  scale?: Track;
  scaleX?: Track;
  scaleY?: Track;
  opacity?: Track;
};
type Mime = { ms: number; parts: Record<string, PartAct> };

const LAUGH = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 1];
const BEATS = [0, 0.12, 0.24, 0.36, 0.5, 1];

// One loop each (input 0 → 1 over `ms`), on the native driver (loopGuard.test.ts).
const MIMES: Partial<Record<VenuePostReaction, Mime>> = {
  // Heart eyes beating, two little hearts rising, the cheeks warming.
  love: {
    ms: 1100,
    parts: {
      eyeL: { origin: [20, 21], scale: { at: BEATS, to: [1, 1.3, 1, 1.2, 1, 1] } },
      eyeR: { origin: [28, 21], scale: { at: BEATS, to: [1, 1.3, 1, 1.2, 1, 1] } },
      floatL: {
        y: { at: [0, 1], to: [1, -3] },
        opacity: { at: [0, 0.3, 0.8, 1], to: [0, 1, 1, 0] },
      },
      floatR: {
        y: { at: [0, 1], to: [2, -2] },
        opacity: { at: [0, 0.2, 0.7, 1], to: [0, 1, 1, 0] },
      },
      blush: { opacity: { at: [0, 0.5, 1], to: [0.6, 1, 0.6] } },
    },
  },
  // "Ha ha ha": the mouth opening and shutting three times, the eyes squeezed with it, the tears
  // of laughter coming out and running.
  haha: {
    ms: 1400,
    parts: {
      mouth: { origin: [24, 28], scaleY: { at: LAUGH, to: [1, 0.55, 1, 0.55, 1, 0.55, 1, 1] } },
      eyes: { origin: [24, 20.6], scaleY: { at: LAUGH, to: [1, 0.7, 1, 0.7, 1, 0.7, 1, 1] } },
      tears: {
        y: { at: [0, 0.2, 0.8, 1], to: [-0.5, 0, 2.5, 3] },
        opacity: { at: [0, 0.2, 0.75, 1], to: [0, 1, 1, 0] },
      },
    },
  },
  // Taken aback: the eyes and the mouth going wide, the brows shooting up, the marks flashing.
  wow: {
    ms: 1600,
    parts: {
      eyes: {
        origin: [24, 20.6],
        scale: { at: [0, 0.1, 0.55, 0.65, 1], to: [1, 1.18, 1.18, 1, 1] },
      },
      mouth: {
        origin: [24, 30.4],
        scale: { at: [0, 0.1, 0.55, 0.65, 1], to: [1, 1.5, 1.5, 1, 1] },
      },
      brows: { y: { at: [0, 0.1, 0.55, 0.65, 1], to: [0, -1.6, -1.6, 0, 0] } },
      marks: { opacity: { at: [0, 0.1, 0.55, 0.65, 1], to: [0.3, 1, 1, 0.3, 0.3] } },
    },
  },
  // Shy: the cheeks blushing deeper and fading, the smiling eyes closing a little more.
  cute: {
    ms: 1800,
    parts: {
      blush: {
        origin: [24, 28.2],
        opacity: { at: [0, 0.5, 1], to: [0.45, 1, 0.45] },
        scaleX: { at: [0, 0.5, 1], to: [1, 1.08, 1] },
      },
      eyes: { origin: [24, 20.6], scaleY: { at: [0, 0.5, 1], to: [1, 0.8, 1] } },
    },
  },
  // A tear running down the cheek, the lip trembling, a slow blink, the brows drawn up.
  sad: {
    ms: 2600,
    parts: {
      tear: {
        y: { at: [0, 0.15, 0.8, 1], to: [-0.6, 0, 4.5, 5] },
        opacity: { at: [0, 0.15, 0.7, 0.9, 1], to: [0, 1, 1, 0, 0] },
      },
      mouth: {
        origin: [24, 30.2],
        scaleY: {
          at: [0, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 1],
          to: [1, 1, 0.75, 1, 0.75, 1, 1, 1],
        },
      },
      eyes: {
        origin: [24, 21.6],
        scaleY: { at: [0, 0.82, 0.87, 0.92, 1], to: [1, 1, 0.15, 1, 1] },
      },
      brows: { y: { at: [0, 0.3, 0.7, 1], to: [0, -0.6, -0.6, 0] } },
    },
  },
  // Fuming: the brows coming down hard, the teeth gritting, the steam puffing.
  angry: {
    ms: 1400,
    parts: {
      brows: { y: { at: [0, 0.15, 0.6, 0.75, 1], to: [0, 1.2, 1.2, 0, 0] } },
      mouth: {
        origin: [24, 30.2],
        scaleX: { at: [0, 0.15, 0.25, 0.35, 0.45, 0.6, 1], to: [1, 1.1, 1, 1.1, 1, 1, 1] },
      },
      steam: {
        origin: [31.9, 12.4],
        opacity: { at: [0, 0.2, 0.4, 0.6, 0.8, 1], to: [0.3, 1, 0.3, 1, 0.3, 0.3] },
        scale: { at: [0, 0.2, 0.4, 0.6, 0.8, 1], to: [0.8, 1.2, 0.8, 1.2, 0.8, 0.8] },
      },
    },
  },
};

function useLoop(ms: number): Animated.Value {
  const reduce = useReduceMotion();
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce) return undefined;
    t.setValue(0);
    const loop = Animated.loop(
      Animated.timing(t, {
        toValue: 1,
        duration: ms,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, ms, t]);
  return t;
}

// The drawing's box and its shift (scripts/sistem/feedFaces.ts → VIEW, SHIFT).
const BOX = 30;
const SHIFT_X = 9;
const SHIFT_Y = 8;

function Mimic({
  kind,
  size,
  layers,
}: {
  kind: VenuePostReaction;
  size: number;
  layers: { base: string; parts: Record<string, string> };
}) {
  const mime = MIMES[kind];
  const t = useLoop(mime?.ms ?? 1000);
  const k = size / BOX;
  const run = (track: Track, m = 1) =>
    t.interpolate({ inputRange: track.at, outputRange: track.to.map((v) => v * m) });
  return (
    <View style={{ width: size, height: size }}>
      <CachedSvg xml={layers.base} width={size} height={size} />
      {Object.entries(layers.parts).map(([name, xml]) => {
        const act = mime?.parts[name] ?? {};
        return (
          <Animated.View
            key={name}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: size,
              height: size,
              ...(act.origin
                ? {
                    transformOrigin: [
                      (act.origin[0] - SHIFT_X) * k,
                      (act.origin[1] - SHIFT_Y) * k,
                      0,
                    ],
                  }
                : null),
              opacity: act.opacity ? run(act.opacity) : 1,
              transform: [
                ...(act.y ? [{ translateY: run(act.y, k) }] : []),
                ...(act.scale ? [{ scale: run(act.scale) }] : []),
                ...(act.scaleX ? [{ scaleX: run(act.scaleX) }] : []),
                ...(act.scaleY ? [{ scaleY: run(act.scaleY) }] : []),
              ],
            }}
          >
            <CachedSvg xml={xml} width={size} height={size} />
          </Animated.View>
        );
      })}
    </View>
  );
}

// Beğen's heart beating.
function Beat({ size, children }: { size: number; children: ReactNode }) {
  const t = useLoop(1200);
  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        transform: [
          {
            scale: t.interpolate({
              inputRange: [0, 0.15, 0.3, 0.45, 0.6, 1],
              outputRange: [1, 1.14, 1, 1.08, 1, 1],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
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
  // "Yanıtla" under a reply (ifade tuvali, Akış · Yanıta yanıt): the arrow turning back.
  answer: '<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 6 6v5"/>',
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
