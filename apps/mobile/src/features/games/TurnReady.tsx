import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { Glass, T } from '@/aura/kit';
import { Avatar } from '@/components/Avatar';
import { Text } from '@/components/Text';
import { usePressScale } from '@/components/motion';
import { tr } from '@/i18n/tr';
import { useTheme } from '@/theme/ThemeProvider';
import type { PaletteKey } from '@/theme/tokens';
import { DIAL, dialLit, dialTickOn, WAIT_COLORS } from '@/theme/waits';

const START = 196;
const WAIT = 152;
// The smallest the circle gets on a short screen; below it the stage's middle scrolls instead.
const TURN_CIRCLE_MIN = 112;
const MIN_CIRCLE = TURN_CIRCLE_MIN;
const HINT_WIDTH = 300;

export type TurnStat = { label: string; value: number; tone: PaletteKey };

type Props = {
  // The finished turn: "2. tur bitti", who played it, its points and counts.
  summary?: { eyebrow: string; alias: string; title: string; points: string; stats: TurnStat[] };
  // The describing table sees "Başla"; the other one the countdown.
  describing: boolean;
  // The describing table's alias, for "… hazırlanıyor".
  describingAlias: string;
  secondsLeft: number;
  totalSeconds: number;
  onStart?: () => void;
  starting?: boolean;
  // Tabu's lines by default; other timed games pass their own.
  hint?: string;
  waitingHint?: string;
  testID?: string;
};

// Between turns (canvas: Aşama 6 · Oyunlar → Tur hazır): the last turn's summary, then a big
// "Başla" on the describing table, or "… hazırlanıyor" with the countdown on the other one. The
// circle takes the height that is left, up to its full size: on a 320 × 640 screen it shrinks
// rather than lying over the summary or the game above it (CLAUDE.md → Ekran davranışı).
export function TurnReady({
  summary,
  describing,
  describingAlias,
  secondsLeft,
  totalSeconds,
  onStart,
  starting,
  hint = tr.games.turnReadyHint,
  waitingHint = tr.games.turnReadyWaitingHint,
  testID,
}: Props) {
  const { colors, shape } = useTheme();
  const pressScale = usePressScale();
  return (
    <View className="justify-center gap-3" style={{ flexGrow: 1 }} testID={testID}>
      {summary ? (
        <Glass sm pad="pad">
          <View className="gap-3">
            <Text variant="overline" tone="muted">
              {summary.eyebrow}
            </Text>
            <View className="flex-row items-center gap-3">
              <Avatar kind="table" alias={summary.alias} size="md" />
              <T v="h3" style={{ flex: 1 }}>
                {summary.title}
              </T>
              <Text variant="score">{summary.points}</Text>
            </View>
            <View
              className="flex-row pt-2"
              style={{ borderTopWidth: shape.stroke.hairline, borderTopColor: colors.divider }}
            >
              {summary.stats.map((s) => (
                <View
                  key={s.label}
                  className="flex-1 items-center"
                  accessible
                  accessibilityLabel={`${s.label} ${s.value}`}
                >
                  <Text variant="score" color={colors[s.tone]}>
                    {String(s.value)}
                  </Text>
                  <T v="stamp">{s.label}</T>
                </View>
              ))}
            </View>
          </View>
        </Glass>
      ) : null}
      {describing ? (
        <>
          <Pressable
            testID="turn-start"
            accessibilityRole="button"
            accessibilityLabel={tr.games.turnReadyStartLabel}
            accessibilityState={{ disabled: !!starting, busy: !!starting }}
            disabled={starting}
            onPress={onStart}
            style={circle(START)}
          >
            {({ pressed }) => (
              <View
                className="flex-1 items-center justify-center"
                style={[
                  {
                    borderRadius: shape.radius.pill,
                    backgroundColor: colors.accent,
                    opacity: starting ? 0.6 : 1,
                  },
                  pressScale(pressed && !starting),
                ]}
              >
                <Text
                  variant="hero"
                  tone="onAccent"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.5}
                >
                  {tr.games.turnReadyStart}
                </Text>
              </View>
            )}
          </Pressable>
          <T v="body" strong center>
            {tr.games.turnReadyYou}
          </T>
          <View className="self-center" style={{ maxWidth: HINT_WIDTH }}>
            <T v="fine" center>
              {hint}
            </T>
          </View>
        </>
      ) : (
        <>
          <View
            testID="turn-countdown"
            accessibilityRole="timer"
            accessibilityLabel={tr.games.turnReadySeconds(secondsLeft)}
            className="items-center justify-center"
            style={circle(WAIT)}
          >
            <CapsuleDial lit={dialLit(secondsLeft, totalSeconds)} />
            <Text variant="hero" tabular numberOfLines={1} adjustsFontSizeToFit>
              {String(secondsLeft)}
            </Text>
          </View>
          <T v="h3" center>
            {tr.games.turnReadyWaiting(describingAlias)}
          </T>
          <View className="self-center" style={{ maxWidth: HINT_WIDTH }}>
            <T v="fine" center>
              {waitingHint}
            </T>
          </View>
        </>
      )}
    </View>
  );
}

// The seconds' dial (the owner's pick, 1 Aralık; tuval BekHepsi 8A, "Kapsül kadranı"): twelve
// capsule ticks in the mark's colours round the number, going out one by one as the time runs, the
// first at the top, clockwise. Drawn to the circle's size.
function CapsuleDial({ lit }: { lit: number }) {
  const t = DIAL.tick;
  const mid = DIAL.box / 2;
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${DIAL.box} ${DIAL.box}`}
      style={StyleSheet.absoluteFill}
    >
      {Array.from({ length: DIAL.ticks }, (_, i) => (
        <Rect
          key={i}
          x={t.x}
          y={t.y}
          width={t.w}
          height={t.h}
          rx={t.r}
          fill={WAIT_COLORS[i % WAIT_COLORS.length]}
          opacity={dialTickOn(i, lit) ? 1 : DIAL.dim}
          transform={`rotate(${(360 / DIAL.ticks) * i} ${mid} ${mid})`}
        />
      ))}
    </Svg>
  );
}

// A circle that takes the column's free height, square, between MIN_CIRCLE and `size`.
function circle(size: number) {
  return {
    flex: 1,
    aspectRatio: 1,
    alignSelf: 'center' as const,
    minHeight: MIN_CIRCLE,
    maxHeight: size,
  };
}

// The Tabu counts for the summary: Doğru, Tabu, Pas.
export function tabuStats(correct: number, taboo: number, pass: number): TurnStat[] {
  return [
    { label: tr.games.statCorrect, value: correct, tone: 'success' },
    { label: tr.games.statTaboo, value: taboo, tone: 'danger' },
    { label: tr.games.statPass, value: pass, tone: 'muted' },
  ];
}
