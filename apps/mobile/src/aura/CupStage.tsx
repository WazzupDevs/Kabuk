import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { cupPaths, type CupRound } from '@shared/cupGame.ts';
import { type BuddyFace, buddyLook, type VenueBuddy } from '@shared/venueBuddy.ts';

import { CachedSvg } from '@/components/CachedSvg';
import { Tap } from '@/motion/Tap';
import { placesOf, VENUE_BUDDY } from '@/theme/venueBuddy';

import { figXml } from './Buddy';
import { MoodBuddy } from './MoodBuddy';

const S = VENUE_BUDDY.stage;
const GO = Easing.inOut(Easing.quad);
const OUT = Easing.out(Easing.sin);
const BACK = Easing.in(Easing.sin);
const LIFT = Easing.bezier(0.3, 1.3, 0.5, 1);

// Saklambaç's table (deneme özelliği `venue_buddy`): the space scene's table with the venue's buddy
// on it, or the round's cups with the buddy under one. The whole shuffle is given to the UI thread
// at once, so a busy JavaScript thread never makes a swap stumble. `scale`: the phone's share of
// the stage's own units.
export function CupStage({
  scale,
  buddy,
  face,
  round,
  roundNo,
  mixing,
  swapMs,
  hiddenFace,
  up,
  pickable,
  cupLabel,
  onPick,
}: {
  scale: number;
  buddy: VenueBuddy;
  // The buddy standing on the table by itself; null while the cups are out.
  face: BuddyFace | null;
  round: CupRound | null;
  // Names the round: its cups start at their places again.
  roundNo: number;
  // The cups have started going round (and stay where they end).
  mixing: boolean;
  swapMs: number;
  // The buddy in sight under its cup; null while the cup covers it.
  hiddenFace: BuddyFace | null;
  // The lifted cups.
  up: readonly number[];
  pickable: boolean;
  cupLabel: (place: number) => string;
  onPick: (cup: number) => void;
}) {
  const paths = useMemo(() => (round ? cupPaths(round) : []), [round]);
  const places = placesOf(round?.cups ?? 3);
  const homePath = round ? paths[round.home] : undefined;
  const homePlace = homePath?.[mixing ? homePath.length - 1 : 0] ?? 0;
  const home = places.at[homePlace];
  const H = S.hidden;
  return (
    <View style={{ width: S.width * scale, height: S.height * scale }}>
      <View style={{ position: 'absolute', left: 0, top: S.tableTop * scale }}>
        <CachedSvg
          xml={VENUE_BUDDY.tableXml}
          width={S.table.width * scale}
          height={S.table.height * scale}
        />
      </View>
      {face ? (
        <View
          style={{ position: 'absolute', left: S.buddy.x * scale, top: S.buddy.y * scale }}
          accessible={false}
        >
          <MoodBuddy
            key={face}
            buddy={buddy}
            face={face}
            height={S.buddy.height * scale}
            sleepColor={VENUE_BUDDY.sleep.night}
          />
        </View>
      ) : null}
      {hiddenFace && home ? (
        <View
          accessible={false}
          style={{
            position: 'absolute',
            left: (home.x + (S.cup.width - H.width * places.scale) / 2) * scale,
            // Its feet just inside the cup's foot (a cup is scaled about its middle).
            top:
              (home.y +
                (S.cup.height * (1 + places.scale)) / 2 -
                (H.foot + H.height) * places.scale) *
              scale,
          }}
        >
          <CachedSvg
            xml={figXml(buddyLook(buddy, hiddenFace))}
            width={H.width * places.scale * scale}
            height={H.height * places.scale * scale}
          />
        </View>
      ) : null}
      {round
        ? paths.map((path, cup) => (
            <Cup
              key={`${roundNo}-${cup}`}
              cup={cup}
              path={path}
              round={round}
              scale={scale}
              mixing={mixing}
              swapMs={swapMs}
              up={up.includes(cup)}
              pickable={pickable}
              label={cupLabel((path[mixing ? path.length - 1 : 0] ?? 0) + 1)}
              onPick={() => onPick(cup)}
            />
          ))
        : null}
    </View>
  );
}

function Cup({
  cup,
  path,
  round,
  scale,
  mixing,
  swapMs,
  up,
  pickable,
  label,
  onPick,
}: {
  cup: number;
  path: readonly number[];
  round: CupRound;
  scale: number;
  mixing: boolean;
  swapMs: number;
  up: boolean;
  pickable: boolean;
  label: string;
  onPick: () => void;
}) {
  const places = placesOf(round.cups);
  const start = places.at[path[0] ?? 0];
  const x = useSharedValue(start?.x ?? 0);
  const y = useSharedValue(start?.y ?? 0);
  const s = useSharedValue<number>(places.scale);
  const lift = useSharedValue(0);

  useEffect(() => {
    lift.set(withTiming(up ? 1 : 0, { duration: VENUE_BUDDY.ms.lift, easing: LIFT }));
  }, [up, lift]);

  useEffect(() => {
    if (!mixing) return;
    const half = swapMs / 2;
    const xs: number[] = [];
    const ys: number[] = [];
    const ss: number[] = [];
    round.swaps.forEach((_, i) => {
      const from = places.at[path[i] ?? 0];
      const to = places.at[path[i + 1] ?? 0];
      if (!from || !to) return;
      const moved = from !== to;
      // Of the two, the one drawn later goes by in front.
      const other = moved ? partnerOf(round, i, cup) : cup;
      const front = cup > other;
      const pass = !moved ? 0 : front ? S.pass.front : S.pass.back;
      const size = !moved ? 0 : front ? S.pass.grow : -S.pass.shrink;
      xs.push(to.x);
      ys.push((from.y + to.y) / 2 + pass, to.y);
      ss.push(places.scale * (1 + size), places.scale);
    });
    const there = { duration: half, easing: OUT };
    const back = { duration: half, easing: BACK };
    const twoHalves = (v: number, i: number) => withTiming(v, i % 2 ? back : there);
    x.set(withSequence(...xs.map((v) => withTiming(v, { duration: swapMs, easing: GO }))));
    y.set(withSequence(...ys.map(twoHalves)));
    s.set(withSequence(...ss.map(twoHalves)));
  }, [mixing, swapMs, round, path, places, cup, x, y, s]);

  const place = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.get() * scale },
      { translateY: y.get() * scale },
      { scale: s.get() },
    ],
  }));
  const raised = useAnimatedStyle(() => ({
    transform: [
      { translateY: lift.get() * S.cup.lift * scale },
      { rotate: `${lift.get() * S.cup.tilt}deg` },
    ],
  }));
  const size = { width: S.cup.width * scale, height: S.cup.height * scale };
  return (
    <Reanimated.View
      pointerEvents={pickable ? 'auto' : 'none'}
      style={[styles.cup, size, place]}
      accessibilityElementsHidden={!pickable}
      importantForAccessibility={pickable ? 'auto' : 'no-hide-descendants'}
    >
      <Reanimated.View style={raised}>
        <Tap
          testID={`cup-${cup}`}
          accessibilityLabel={label}
          disabled={!pickable}
          feel="selection"
          onPress={onPick}
        >
          <CachedSvg xml={VENUE_BUDDY.cupXml} width={size.width} height={size.height} />
        </Tap>
      </Reanimated.View>
    </Reanimated.View>
  );
}

// The cup that changes places with `cup` in a step.
function partnerOf(round: CupRound, step: number, cup: number): number {
  const paths = cupPaths(round);
  const from = paths[cup]?.[step];
  const to = paths[cup]?.[step + 1];
  return paths.findIndex((p) => p[step] === to && p[step + 1] === from);
}

const styles = StyleSheet.create({ cup: { position: 'absolute', left: 0, top: 0 } });
