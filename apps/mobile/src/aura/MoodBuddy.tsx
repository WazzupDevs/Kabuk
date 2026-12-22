import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { type BuddyFace, buddyLook, type VenueBuddy } from '@shared/venueBuddy.ts';

import { CachedSvg } from '@/components/CachedSvg';
import { loopMove, swing } from '@/components/capsulePlayer/loopKit';
import { NativeLoop } from '@/components/capsulePlayer/NativeLoop';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { VENUE_BUDDY } from '@/theme/venueBuddy';

import { Buddy, FIG_RATIO, figXml } from './Buddy';
import { T } from './kit';

const BREATH_MS = 3600;
const HOP_MS = 1240;
const CONFETTI_MS = 1300;

// The venue's buddy in one of its moods (deneme özelliği `venue_buddy`): asleep it breathes with a
// few z's rising, awake it floats and blinks as every buddy does (Buddy), partying it hops under
// confetti; surprised (woken for the game) it stands still. All on the player's clock (NativeLoop),
// still with reduce motion.
export function MoodBuddy({
  buddy,
  face,
  height,
  sleepColor,
}: {
  buddy: VenueBuddy;
  face: BuddyFace;
  height: number;
  // The z's colour on the ground it stands on.
  sleepColor: string;
}) {
  const reduce = useReduceMotion();
  const width = height * FIG_RATIO;
  const look = buddyLook(buddy, face);
  const foot = useMemo(() => [width / 2, height] as const, [width, height]);
  const move = useMemo(
    () =>
      face === 'party'
        ? loopMove({
            ms: HOP_MS,
            ease: 'sine',
            origin: foot,
            y: swing(0, -height * 0.12),
            rotate: swing(-4, 4),
          })
        : loopMove({
            ms: BREATH_MS,
            ease: 'sine',
            origin: foot,
            scaleX: swing(1, 1.04),
            scaleY: swing(1, 0.95),
          }),
    [face, foot, height],
  );
  if (face === 'awake') return <Buddy look={look} height={height} shadow={false} />;
  const figure = <CachedSvg xml={figXml(look)} width={width} height={height} />;
  return (
    <View style={{ width, height }}>
      {face === 'surprised' ? figure : <NativeLoop move={move}>{figure}</NativeLoop>}
      {reduce ? null : face === 'asleep' ? (
        <Zs height={height} color={sleepColor} />
      ) : face === 'party' ? (
        <Confetti height={height} />
      ) : null}
    </View>
  );
}

function Zs({ height, color }: { height: number; color: string }) {
  const moves = useMemo(
    () =>
      [0, 1, 2].map((i) =>
        loopMove({
          ms: BREATH_MS,
          ease: 'linear',
          delay: (i * BREATH_MS) / 3,
          times: [0, 0.25, 0.7, 1],
          x: [0, -height * 0.05, -height * 0.12, -height * 0.16],
          y: [0, -height * 0.07, -height * 0.2, -height * 0.27],
          opacity: [0, 1, 0.6, 0],
        }),
      ),
    [height],
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {moves.map((move, i) => (
        <NativeLoop
          key={i}
          move={move}
          style={{ position: 'absolute', left: height * 0.12, top: height * 0.22 }}
        >
          <T v="mapName" color={color}>
            z
          </T>
        </NativeLoop>
      ))}
    </View>
  );
}

const PIECE = { width: 6, height: 10, borderRadius: 3 };

function Confetti({ height }: { height: number }) {
  const pieces = useMemo(
    () =>
      VENUE_BUDDY.confetti.map((color, i) => ({
        color,
        left: `${16 + i * 15}%` as const,
        move: loopMove({
          ms: CONFETTI_MS,
          ease: 'linear',
          delay: i * 230,
          times: [0, 0.2, 1],
          origin: [PIECE.width / 2, PIECE.height / 2],
          x: [0, (i - 2) * height * 0.03, (i - 2) * height * 0.13],
          y: [height * 0.18, height * 0.08, -height * (i % 2 ? 0.28 : 0.15)],
          rotate: [0, 40, 200],
          opacity: [0, 1, 0],
        }),
      })),
    [height],
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map(({ color, left, move }) => (
        <NativeLoop
          key={color}
          move={move}
          style={{ position: 'absolute', left, top: height * 0.18 }}
        >
          <View style={[PIECE, { backgroundColor: color }]} />
        </NativeLoop>
      ))}
    </View>
  );
}
