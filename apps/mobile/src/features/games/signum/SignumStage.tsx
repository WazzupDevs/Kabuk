import type { SignumTeam } from '@shared/signum.ts';
import { type ReactNode } from 'react';
import { Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polygon, Stop } from 'react-native-svg';

import { Loader } from '@/components/Loader';
import { useSecondsLeft } from '@/features/games/useSecondsLeft';
import { tr } from '@/i18n/tr';
import { Flash } from '@/motion/StormMotion';
import { Tap } from '@/motion/Tap';
import { Enter, Run, Sway } from '@/motion/VampirMotion';
import { gradientStyle } from '@/theme/gradient';
import { SIGNUM_STAGE as S, SIGNUM_TYPE as T } from '@/theme/signum';
import { ICON } from '@/theme/tokens';

import { signumArt } from './signumArt';

// Signum's stormy harbour (the owner's design, 28 Kasım; the Signum artifact's nine screens): the
// painted sea full screen behind everything with the two lighthouses, the turn's lit and sweeping
// its light; over it the top bar, the porthole's timer, the score on the lighthouses' feet, the
// slate panels and the foot. Every size is the design's on a 390-wide phone, scaled by the width.

export const MAX_FONT = 1.15;

export function useStage() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const k = width / S.size.design;
  const footBottom = Math.max(insets.bottom, 10) + 14;
  return { width, height, k, insets, footBottom };
}

const fade = () => {
  const f = S.fade;
  return gradientStyle(
    `linear-gradient(180deg, ${f[0]} 0%, ${f[1]} 10%, ${f[2]} 32%, ${f[3]} 100%)`,
  );
};

// Rain: slanted lines falling for ever, one tall drawing moved down by its own pattern's height.
const RAIN_STEP = 17;
function Rain({ width, height, strong }: { width: number; height: number; strong: boolean }) {
  const h = height + RAIN_STEP * 4;
  const lines: number[] = [];
  for (let x = -h * 0.27; x < width + 20; x += RAIN_STEP) lines.push(x);
  return (
    <Run
      ms={550}
      y={[-RAIN_STEP * 4, 0]}
      x={[0, -RAIN_STEP]}
      style={{ position: 'absolute', left: 0, top: 0, opacity: strong ? 0.9 : 0.35 }}
    >
      <Svg width={width + 20} height={h}>
        {lines.map((x) => (
          <Line
            key={x}
            x1={x + h * 0.27}
            y1={0}
            x2={x}
            y2={h}
            stroke={S.rain}
            strokeWidth={1}
            strokeDasharray="40 30"
          />
        ))}
      </Svg>
    </Run>
  );
}

// A lighthouse's beam swinging over the sky from its lamp.
function Beam({
  x,
  y,
  k,
  from,
  to,
  ms,
}: {
  x: number;
  y: number;
  k: number;
  from: number;
  to: number;
  ms: number;
}) {
  const len = S.size.beam.length * k;
  const h = S.size.beam.height * k;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x * k - len,
        top: y * k - h / 2,
        width: len * 2,
        height: h,
      }}
    >
      <Sway ms={ms} rotate={[from, to]}>
        <Svg width={len * 2} height={h}>
          <Defs>
            <LinearGradient id="signumBeam" x1="0.5" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={S.beam} stopOpacity={0.9} />
              <Stop offset="1" stopColor={S.beam} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Polygon
            points={`${len},${h * 0.42} ${len * 2},0 ${len * 2},${h} ${len},${h * 0.58}`}
            fill="url(#signumBeam)"
          />
        </Svg>
      </Sway>
    </View>
  );
}

export type Turn = SignumTeam | 'none';

// The scene: the sea and the sky, the clouds drifting, the two lighthouses (the turn's lit, its
// beam sweeping; both half lit when it is nobody's), the boat, the waves going by, the rain; `storm`
// the black card's (heavy rain, the flash, the bolt); `bare` without the lighthouses and the boat
// (the pre-game page, where the logo stands).
export function Backdrop({ turn, storm, bare }: { turn: Turn; storm?: boolean; bare?: boolean }) {
  const { width, height, k } = useStage();
  const z = S.size;
  const la = z.lighthouseA;
  const lb = z.lighthouseB;
  const lit = (t: SignumTeam) => turn === t || turn === 'none';
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: S.ground }]} />
      <Sway
        ms={40000}
        scale={[1.04, 1.07]}
        x={[0, -5 * k]}
        style={{ position: 'absolute', left: 0, top: 0 }}
      >
        <Image source={signumArt.sky} style={{ width, height: z.sky.height * k }} />
      </Sway>
      <Flash
        ms={9000}
        peak={0.22}
        style={[StyleSheet.absoluteFill, { backgroundColor: S.flash }]}
      />
      <Sway
        ms={34000}
        x={[-50 * k, 10 * k]}
        style={{ position: 'absolute', left: -40 * k, top: 40 * k, opacity: 0.55 }}
      >
        <Image source={signumArt.clouds} style={{ width: 520 * k, height: 110 * k }} />
      </Sway>
      {bare ? null : (
        <>
          {lit('a') ? (
            <Beam x={la.x + la.lamp.x} y={la.y + la.lamp.y} k={k} from={-168} to={-108} ms={7000} />
          ) : null}
          {lit('b') ? (
            <Beam x={lb.x + lb.lamp.x} y={lb.y + lb.lamp.y} k={k} from={-72} to={-12} ms={6400} />
          ) : null}
        </>
      )}
      <Sway
        ms={26000}
        x={[-70 * k, 0]}
        style={{ position: 'absolute', left: -60 * k, top: -34 * k }}
      >
        <Image
          source={signumArt.clouds}
          style={{ width: z.clouds.width * k, height: z.clouds.height * k }}
        />
      </Sway>
      {bare ? null : (
        <>
          <Sway
            ms={3200}
            y={[0, -5 * k]}
            rotate={[-7, 6]}
            style={{ position: 'absolute', left: z.boat.x * k, top: z.boat.y * k }}
          >
            <Image
              source={signumArt.boat}
              style={{ width: z.boat.width * k, height: z.boat.height * k }}
            />
          </Sway>
          {(['a', 'b'] as const).map((t) => {
            const l = t === 'a' ? la : lb;
            return (
              <Sway
                key={t}
                ms={t === 'a' ? 6000 : 7000}
                rotate={[-0.8, 0.8]}
                style={{ position: 'absolute', left: l.x * k, top: l.y * k }}
              >
                <View style={{ opacity: lit(t) ? 1 : 0.62 }}>
                  <Image
                    source={signumArt.lighthouse[t]}
                    style={{ width: l.width * k, height: l.height * k }}
                  />
                </View>
              </Sway>
            );
          })}
        </>
      )}
      <Run
        ms={14000}
        x={[0, -z.waves.width * k]}
        style={{ position: 'absolute', left: 0, top: z.waves.y * k, flexDirection: 'row' }}
      >
        <Image
          source={signumArt.waves}
          style={{ width: z.waves.width * k, height: z.waves.height * k }}
        />
        <Image
          source={signumArt.waves}
          style={{ width: z.waves.width * k, height: z.waves.height * k }}
        />
      </Run>
      <Rain width={width} height={height * 0.45} strong={!!storm} />
      {storm ? (
        <>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: S.storm }]} />
          <Flash
            ms={4500}
            peak={0.8}
            style={[StyleSheet.absoluteFill, { backgroundColor: S.flash }]}
          />
          <Flash ms={4500} peak={1} style={{ position: 'absolute', left: 40 * k, top: 30 * k }}>
            <Image source={signumArt.bolt} style={{ width: 70 * k, height: 134 * k }} />
          </Flash>
        </>
      ) : null}
      <View
        style={[{ position: 'absolute', left: 0, right: 0, top: z.fadeTop * k, bottom: 0 }, fade()]}
      />
    </View>
  );
}

// A round sticker in the top bar (the close, the chat, the captain's key).
export function RoundSticker({
  label,
  onPress,
  onHold,
  testID,
  children,
}: {
  label: string;
  onPress?: () => void;
  onHold?: (held: boolean) => void;
  testID?: string;
  children: ReactNode;
}) {
  return (
    <Tap
      testID={testID}
      accessibilityLabel={label}
      onPress={onPress}
      onHold={onHold}
      style={styles.round}
    >
      {children}
    </Tap>
  );
}

// A pill sticker (the turn's name, the phase, a count).
export function PillSticker({
  label,
  dot,
  testID,
}: {
  label: string;
  dot?: string;
  testID?: string;
}) {
  return (
    <View testID={testID} style={styles.pill}>
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      <Text maxFontSizeMultiplier={MAX_FONT} numberOfLines={1} style={[T.hud, { color: S.white }]}>
        {label}
      </Text>
    </View>
  );
}

const icon = (d: string, w = 20, sw = 3) => (
  <Svg width={w} height={w} viewBox="0 0 24 24">
    <Path
      d={d}
      fill="none"
      stroke={S.white}
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
export const BACK_ICON = icon('M15 6l-6 6 6 6');
export const CLOSE_ICON = icon('M6 6l12 12M18 6L6 18', 18);
export const CHAT_ICON = icon(
  'M4 6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-6l-5 4v-4a2 2 0 0 1-2-2z',
  20,
  2.6,
);
export const KEY_ICON = icon('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', 20, 2.4);

// The top bar: the close at the left, the middle's pill, the right's sticker.
export function Hud({
  exitLabel,
  onExit,
  exitIcon = BACK_ICON,
  exitTestID,
  middle,
  right,
}: {
  exitLabel: string;
  onExit?: () => void;
  exitIcon?: ReactNode;
  exitTestID: string;
  middle?: ReactNode;
  right?: ReactNode;
}) {
  const { insets } = useStage();
  return (
    <Enter from={{ y: 10, scale: 0.6 }} style={[styles.hud, { top: insets.top + 6 }]}>
      {onExit ? (
        <RoundSticker label={exitLabel} onPress={onExit} testID={exitTestID}>
          {exitIcon}
        </RoundSticker>
      ) : (
        <View style={{ width: S.size.hud }} />
      )}
      {middle ?? <View />}
      {right ?? <View style={{ width: S.size.hud }} />}
    </Enter>
  );
}

// Each team's tiles left, on its lighthouse's foot.
export function ScoreChips({ a, b }: { a: number; b: number }) {
  const { k } = useStage();
  return (
    <View
      accessible
      accessibilityLabel={tr.signum.scoreLabel(a, b)}
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      {(['a', 'b'] as const).map((t) => (
        <Enter
          key={t}
          delay={300}
          style={[
            styles.chip,
            {
              left: (t === 'a' ? 150 : 280) * k,
              top: S.size.scoreTop * k,
              backgroundColor: t === 'a' ? S.mor : S.pembe,
            },
          ]}
        >
          <Text
            maxFontSizeMultiplier={MAX_FONT}
            style={[T.chip, { color: t === 'a' ? S.white : S.ink }]}
          >
            {`${tr.signum.teamShort[t]} ${t === 'a' ? a : b}`}
          </Text>
        </Enter>
      ))}
    </View>
  );
}

// The timer's porthole: the arc in its glass running down, the seconds in the middle (minutes and
// seconds past a minute); its last ten seconds red, the porthole shaking. `calm`: never red.
export function Dial({ endsAt, total, calm }: { endsAt: number; total: number; calm?: boolean }) {
  const left = useSecondsLeft(endsAt);
  const { k } = useStage();
  const low = !calm && left <= S.motion.lowSeconds;
  const side = S.size.dial * k;
  const g = side / 112;
  const clock = left >= 60 ? tr.games.clock(left) : String(left);
  const arc = 194.8;
  return (
    <Enter
      delay={200}
      from={{ y: 0, scale: 0.4, rotate: -40 }}
      style={{ position: 'absolute', left: 12 * k, top: 102 * k, width: side, height: side }}
    >
      <Sway ms={450} rotate={[-4, 4]} run={low} style={{ width: side, height: side }}>
        <Image
          source={signumArt.porthole}
          style={{ position: 'absolute', width: side, height: side }}
        />
        <Svg width={side} height={side} viewBox="0 0 112 112" style={StyleSheet.absoluteFill}>
          <Circle
            cx={56}
            cy={56}
            r={31}
            fill="none"
            stroke={low ? S.red : S.gold}
            strokeWidth={5.5}
            strokeLinecap="round"
            strokeDasharray={arc}
            strokeDashoffset={arc * (1 - Math.max(0, Math.min(1, left / total)))}
            transform="rotate(-90 56 56)"
          />
        </Svg>
        <Text
          accessible
          accessibilityRole="timer"
          accessibilityLabel={tr.games.clockLabel(left)}
          maxFontSizeMultiplier={1}
          style={[
            left >= 60 ? T.dialSmall : T.dial,
            {
              position: 'absolute',
              left: 25 * g,
              top: 25 * g,
              width: 62 * g,
              height: 62 * g,
              textAlign: 'center',
              textAlignVertical: 'center',
              color: S.white,
            },
          ]}
        >
          {clock}
        </Text>
      </Sway>
    </Enter>
  );
}

// A slate panel over the scene (the clue, the foot, the lists).
export function Panel({
  style,
  tint = S.panel,
  radius = S.size.panelRadius,
  children,
  testID,
}: {
  style?: object;
  tint?: string;
  radius?: number;
  children: ReactNode;
  testID?: string;
}) {
  return (
    <View
      testID={testID}
      style={[
        {
          backgroundColor: tint,
          borderRadius: radius,
          borderWidth: S.size.outline,
          borderColor: S.ink,
          boxShadow: `0 ${S.size.drop}px 0 ${S.ink}`,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

// A cartoon button: a flat fill, the ink edge and its hard drop; pressed, it sinks onto it.
export function StickerBtn({
  label,
  onPress,
  disabled,
  loading,
  tone = 'gold',
  testID,
  small,
  flex,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  tone?: 'gold' | 'slate' | 'cream' | 'mor' | 'pembe';
  testID?: string;
  small?: boolean;
  flex?: number;
}) {
  const off = disabled && !loading;
  const fill = off
    ? S.btnOff
    : tone === 'slate'
      ? S.btnOff
      : tone === 'cream'
        ? S.cream
        : tone === 'mor'
          ? S.mor
          : tone === 'pembe'
            ? S.pembe
            : S.gold;
  const ink = off ? S.btnOffInk : tone === 'slate' ? S.cream : tone === 'mor' ? S.white : S.ink;
  const h = small ? S.size.btnSmall : S.size.btn;
  const btn = (
    <Tap
      testID={testID}
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={{
        height: h,
        paddingHorizontal: small ? 12 : 16,
        borderRadius: h / 2,
        backgroundColor: fill,
        borderWidth: S.size.outline,
        borderColor: S.ink,
        boxShadow: `0 ${off ? 2 : small ? 3 : S.size.drop}px 0 ${S.ink}`,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {loading ? (
        <Loader kind="meet" size={ICON.md} label={null} />
      ) : (
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[small ? T.btnSmall : T.btn, { color: ink }]}
        >
          {label}
        </Text>
      )}
    </Tap>
  );
  return flex ? <View style={{ flex }}>{btn}</View> : btn;
}

// The foot: a slate panel at the bottom over the navigation bar.
export function Foot({ children, testID }: { children: ReactNode; testID?: string }) {
  const { footBottom } = useStage();
  return (
    <Enter
      delay={250}
      style={{ position: 'absolute', left: S.size.side, right: S.size.side, bottom: footBottom }}
    >
      <Panel
        testID={testID}
        tint={S.foot}
        radius={S.size.footRadius}
        style={{ padding: S.size.footPad, gap: 12 }}
      >
        {children}
      </Panel>
    </Enter>
  );
}

// A status line in the foot: its round mark, the title and the note.
export function Status({
  title,
  note,
  mark,
  tint = S.status,
}: {
  title: string;
  note?: string;
  mark: ReactNode;
  tint?: string;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40 }}>
      <View style={[styles.mark, { backgroundColor: tint }]}>{mark}</View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text maxFontSizeMultiplier={MAX_FONT} style={[T.status, { color: S.white }]}>
          {title}
        </Text>
        {note ? (
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.small, { color: S.note }]}>
            {note}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export const HAND_ICON = (
  <Svg width={22} height={22} viewBox="0 0 24 24">
    <Path
      d="M9 11V5a2 2 0 0 1 4 0v6M13 9.5a2 2 0 0 1 4 0V12M17 11a2 2 0 0 1 4 0v3a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.4L4.5 14a2 2 0 0 1 3.4-2l1.1 1.6"
      fill="none"
      stroke={S.cream}
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
export const CHECK_ICON = (
  <Svg width={20} height={20} viewBox="0 0 24 24">
    <Path
      d="M5 12.5l4.5 4.5L19 7.5"
      fill="none"
      stroke={S.ink}
      strokeWidth={3.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
export const EYE_ICON = (
  <Svg width={24} height={24} viewBox="0 0 24 24">
    <Path
      d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"
      fill="none"
      stroke={S.ink}
      strokeWidth={2.6}
      strokeLinejoin="round"
    />
    <Circle cx={12} cy={12} r={3} fill={S.ink} />
  </Svg>
);

const styles = StyleSheet.create({
  hud: {
    position: 'absolute',
    left: S.size.side + 2,
    right: S.size.side + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 3,
  },
  round: {
    width: S.size.hud,
    height: S.size.hud,
    borderRadius: S.size.hud / 2,
    backgroundColor: S.sticker,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 ${S.size.drop}px 0 ${S.ink}`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    height: S.size.pill,
    paddingHorizontal: 16,
    borderRadius: S.size.pill / 2,
    backgroundColor: S.sticker,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 ${S.size.drop}px 0 ${S.ink}`,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: S.ink,
  },
  chip: {
    position: 'absolute',
    height: S.size.chip,
    paddingHorizontal: 10,
    borderRadius: S.size.chip / 2,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 ${S.size.drop}px 0 ${S.ink}`,
    justifyContent: 'center',
  },
  mark: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: S.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
