import { type CupRound, cupRound, MORE_FROM } from '@shared/cupGame.ts';
import { type BuddyMood, venueBuddy } from '@shared/venueBuddy.ts';
import { useEffect, useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CupStage } from '@/aura/CupStage';
import { Btn, Round, T, useKit } from '@/aura/kit';
import { ScreenStatusBar } from '@/components/StatusScrim';
import { tr } from '@/i18n/tr';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { KIT } from '@/theme/auraKit';
import { gradientStyle } from '@/theme/gradient';
import { sceneCss } from '@/theme/sceneGradient';
import { SPACING } from '@/theme/tokens';
import { VENUE_BUDDY } from '@/theme/venueBuddy';

import { saveBest, useBest } from './venueBuddyData';

const W = VENUE_BUDDY;
const MS = W.ms;

// idle: the buddy on the table, "Oyna". waking: a sleeping one is up. show: it is seen under its
// cup; cover: the cup comes down; mix: the cups go round; pick: the person's turn; found, close:
// the right cup is up, then down for the next round; missed: a wrong one is up; over: the buddy
// shows where it was, "Bir daha".
type Step =
  'idle' | 'waking' | 'show' | 'cover' | 'mix' | 'pick' | 'found' | 'close' | 'missed' | 'over';

type Game = { step: Step; no: number; round: CupRound | null; picked: number };

const START: Game = { step: 'idle', no: 0, round: null, picked: -1 };

function nextRound(no: number): Game {
  return { step: 'show', no, round: cupRound(no), picked: -1 };
}

// Saklambaç with the venue's buddy (deneme özelliği `venue_buddy`, docs/SPEC_V4.md §4.AJ), for the
// person waiting for a table: it hides under a cup, the cups go round, the person finds it; each
// find makes the next round quicker, a miss ends the run. Nothing leaves the phone.
export function VenueBuddyGame({
  venueId,
  mood,
  onBack,
  onTable,
}: {
  venueId: string;
  mood: BuddyMood;
  onBack: () => void;
  // The person has a table now: the way to it.
  onTable?: () => void;
}) {
  const { scheme } = useKit();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduce = useReduceMotion();
  const best = useBest();
  const buddy = useMemo(() => venueBuddy(venueId, tr.venueBuddy.names), [venueId]);
  const [game, setGame] = useState<Game>(START);
  const { step, no, round, picked } = game;
  const swapMs = (round?.swapMs ?? 0) * (reduce ? MS.calmer : 1);
  const swaps = round?.swaps.length ?? 0;

  useEffect(() => {
    const go = (ms: number, next: (g: Game) => Game) => {
      const timer = setTimeout(() => setGame(next), ms);
      return () => clearTimeout(timer);
    };
    const to = (s: Step) => (g: Game) => ({ ...g, step: s });
    switch (step) {
      case 'waking':
        return go(MS.wake, () => nextRound(1));
      case 'show':
        return go(MS.show, to('cover'));
      case 'cover':
        return go(MS.cover, to('mix'));
      case 'mix':
        return go(swaps * swapMs + MS.settle, to('pick'));
      case 'found':
        return go(MS.found, to('close'));
      case 'close':
        return go(MS.cover, (g) => nextRound(g.no + 1));
      case 'missed':
        return go(MS.missed, to('over'));
      default:
        return undefined;
    }
  }, [step, no, swaps, swapMs]);

  const pick = (cup: number) => {
    if (step !== 'pick' || !round) return;
    const right = cup === round.home;
    if (right) saveBest(no);
    setGame({ ...game, step: right ? 'found' : 'missed', picked: cup });
  };
  const play = () =>
    setGame(step === 'idle' && mood === 'asleep' ? { ...START, step: 'waking' } : nextRound(1));

  const found = step === 'found' || step === 'close' ? no : Math.max(0, no - 1);
  const waiting = step === 'idle' || step === 'over';
  const [title, note] = words(step, no, found, best, buddy.name, mood);
  const home = round?.home ?? -1;
  const up =
    step === 'show'
      ? [home]
      : step === 'found' || step === 'missed'
        ? [picked]
        : step === 'over'
          ? [picked, home]
          : [];
  const hiddenFace =
    step === 'show' || step === 'cover'
      ? 'awake'
      : step === 'found' || step === 'close' || step === 'over'
        ? 'party'
        : null;

  const S = W.stage;
  const foot = Math.max(insets.bottom, SPACING[4]) + SPACING[3];
  const headTop = insets.top + SPACING[2];
  const headFoot = headTop + KIT.size.topBtn + SPACING[8];
  // As large as the phone allows, over the button and under the words.
  const room = height - headFoot - WORDS_ROOM - foot - KIT.size.btn - SPACING[4];
  const scale = Math.min(
    S.maxScale,
    (width - 2 * SPACING[3]) / S.width,
    Math.max(0.5, room / (S.height - LEG_HIDDEN)),
  );
  // On a tall phone the table stands higher, not at the foot of an empty sky.
  const rise = Math.max(0, room - (S.height - LEG_HIDDEN) * scale) * RISE;
  return (
    <View style={[{ flex: 1, overflow: 'hidden' }, gradientStyle(sceneCss(W.ground[scheme]))]}>
      <ScreenStatusBar style="light" />
      <Stars />
      <View
        style={{
          position: 'absolute',
          left: (width - S.width * scale) / 2,
          bottom: foot + KIT.size.btn + SPACING[4] - LEG_HIDDEN * scale + rise,
        }}
      >
        <CupStage
          scale={scale}
          buddy={buddy}
          face={step === 'idle' ? mood : step === 'waking' ? 'surprised' : null}
          round={round}
          roundNo={no}
          mixing={step !== 'show' && step !== 'cover'}
          swapMs={swapMs}
          hiddenFace={hiddenFace}
          up={up}
          pickable={step === 'pick'}
          cupLabel={tr.venueBuddy.cup}
          onPick={pick}
        />
      </View>
      <View
        style={{
          marginTop: headTop,
          paddingHorizontal: SPACING[4],
          minHeight: KIT.size.topBtn,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Round
          icon="back"
          glassy={false}
          side={KIT.size.topBtn}
          color={W.title}
          label={tr.common.back}
          onPress={onBack}
          testID="venue-buddy-back"
        />
        {onTable ? (
          <Btn
            sm
            testID="venue-buddy-table"
            label={tr.venueBuddy.tableReady}
            onPress={onTable}
            fill={W.button.fill}
            tint={W.button.ink}
          />
        ) : round && step !== 'over' ? (
          <View
            style={{
              height: KIT.size.btnSm,
              borderRadius: KIT.size.btnSm / 2,
              paddingHorizontal: SPACING[3],
              justifyContent: 'center',
              backgroundColor: W.pill,
            }}
          >
            <T v="fine" color={W.title} tabular testID="venue-buddy-count">
              {tr.venueBuddy.count(found)}
            </T>
          </View>
        ) : null}
      </View>
      <View
        style={{ marginTop: SPACING[8], paddingHorizontal: SPACING[5], gap: SPACING[1] }}
        pointerEvents="none"
      >
        <T
          v="title"
          center
          color={W.title}
          lines={1}
          fit
          accessibilityLiveRegion="polite"
          testID="venue-buddy-title"
        >
          {title}
        </T>
        {note ? (
          <T v="body" center color={W.note}>
            {note}
          </T>
        ) : null}
      </View>
      {waiting ? (
        <View style={{ position: 'absolute', left: SPACING[5], right: SPACING[5], bottom: foot }}>
          <Btn
            block
            testID="venue-buddy-play"
            label={
              step === 'over'
                ? tr.venueBuddy.again
                : mood === 'asleep'
                  ? tr.venueBuddy.wake
                  : tr.venueBuddy.play
            }
            onPress={play}
            fill={W.button.fill}
            tint={W.button.ink}
          />
        </View>
      ) : null}
    </View>
  );
}

// The title's and the note's room, and how much of the table's leg may stand behind the button.
const WORDS_ROOM = 72;
const LEG_HIDDEN = 60;
// The share of the room left over that goes under the table.
const RISE = 0.45;

function words(
  step: Step,
  no: number,
  found: number,
  best: number,
  name: string,
  mood: BuddyMood,
): [string, string | null] {
  const B = tr.venueBuddy;
  switch (step) {
    case 'idle':
      return [name, B.intro[mood]];
    case 'waking':
      return [B.woken, null];
    case 'show':
    case 'cover':
      return [B.show, no === MORE_FROM ? B.moreCups : null];
    case 'mix':
      return [B.mixing, null];
    case 'pick':
      return [B.where, B.pick];
    case 'found':
    case 'close':
      return [B.found[(no - 1) % B.found.length] ?? '', null];
    case 'missed':
      return [B.notHere, null];
    case 'over':
      return found > 0
        ? [B.score(found), found >= best ? B.newBest : B.best(best)]
        : [B.wasHere, best > 0 ? B.best(best) : B.tryAgain];
  }
}

function Stars() {
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
    >
      {W.stars.map((s, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: s.left,
            top: s.top,
            width: s.size,
            height: s.size,
            borderRadius: s.size / 2,
            backgroundColor: W.star,
            opacity: s.dim ? 0.45 : 0.85,
          }}
        />
      ))}
    </View>
  );
}
