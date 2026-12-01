import { type ReactNode } from 'react';
import { Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { Loader } from '@/components/Loader';
import { Face, type Faces } from '@/features/games/riso/RisoParts';
import { useSecondsLeft } from '@/features/games/useSecondsLeft';
import { tr } from '@/i18n/tr';
import { Tap } from '@/motion/Tap';
import { Enter, Run, Sway } from '@/motion/VampirMotion';
import { gradientStyle } from '@/theme/gradient';
import { KAUPHOLL_STAGE as S, KAUPHOLL_STAGE_TYPE as T } from '@/theme/kauphollStage';
import { ICON } from '@/theme/tokens';

import { kauphollCizgi } from './kauphollCizgi';

// Kaupholl's Nordic market hall (the owner's design, 28 Kasım; the Kaupholl artifact's eight
// screens): the carved woodcut hall full screen behind everything, the night through its arched
// window (the stars and the mountains, two ribbons of northern lights, the snow), two lanterns
// swinging before the arch; over it the top bar, the coin timer, the panels and the foot. Every size
// is the design's on a 390-wide phone, scaled by the width.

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
    `linear-gradient(180deg, ${f[0]} 0%, ${f[1]} 10%, ${f[2]} 30%, ${f[3]} 100%)`,
  );
};

const FLAKES = Array.from({ length: 12 }, (_, i) => ({
  x: 10 + i * 22,
  size: i % 3 === 0 ? 5 : 3,
  ms: 6000 + (i % 4) * 1500,
  delay: ((i * 700) % 5000) | 0,
}));

// The scene: the night in the window, the hall over it, the lanterns, the fade under the parts.
export function Backdrop() {
  const { width, k } = useStage();
  const z = S.size;
  const w = z.sky.width * k;
  const hallH = z.hall.height * k;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: S.ground }]} />
      <View
        style={{
          position: 'absolute',
          left: z.sky.left * k,
          top: z.sky.top * k,
          width: w,
          height: z.sky.height * k,
          overflow: 'hidden',
          borderTopLeftRadius: w / 2,
          borderTopRightRadius: w / 2,
          backgroundColor: S.night,
        }}
      >
        <Image
          source={kauphollCizgi.sky}
          style={{
            position: 'absolute',
            left: 0,
            top: z.sky.imgTop * k,
            width: w,
            height: z.sky.img * k,
          }}
        />
        <Sway
          ms={9000}
          x={[-24 * k, 20 * k]}
          opacity={[0.7, 1]}
          style={{ position: 'absolute', left: -30 * k, top: 18 * k }}
        >
          <Image source={kauphollCizgi.aurora} style={{ width: 340 * k, height: 88 * k }} />
        </Sway>
        <Sway
          ms={13000}
          x={[30 * k, -16 * k]}
          opacity={[0.45, 0.8]}
          style={{ position: 'absolute', left: -20 * k, top: 66 * k }}
        >
          <Image
            source={kauphollCizgi.aurora}
            style={{ width: 320 * k, height: 70 * k, transform: [{ scaleX: -1 }] }}
          />
        </Sway>
        {FLAKES.map((f) => (
          <Run
            key={f.x}
            ms={f.ms}
            delay={f.delay}
            y={[-20, z.sky.height * k + 20]}
            style={{ position: 'absolute', left: f.x * k, top: 0 }}
          >
            <View style={[styles.flake, { width: f.size, height: f.size }]} />
          </Run>
        ))}
      </View>
      <Image
        source={kauphollCizgi.hall}
        style={{ position: 'absolute', left: 0, top: 0, width, height: hallH }}
      />
      {/* The planks go on below the drawing: its lower part again. */}
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: hallH - 2,
          bottom: 0,
          overflow: 'hidden',
        }}
      >
        <Image
          source={kauphollCizgi.hall}
          style={{ position: 'absolute', left: 0, top: -z.hall.below * k, width, height: hallH }}
        />
      </View>
      {z.lanterns.map((x, i) => (
        <Sway
          key={x}
          ms={i === 0 ? 4200 : 4800}
          delay={i === 0 ? 0 : 1100}
          rotate={[-5, 5]}
          style={{
            position: 'absolute',
            left: x * k,
            top: z.lantern.top * k,
            transformOrigin: 'top',
          }}
        >
          <Image
            source={kauphollCizgi.lantern}
            style={{ width: z.lantern.width * k, height: z.lantern.height * k }}
          />
        </Sway>
      ))}
      <View
        style={[{ position: 'absolute', left: 0, right: 0, top: z.fadeTop * k, bottom: 0 }, fade()]}
      />
    </View>
  );
}

// A round sticker in the top bar (the close, the chat).
export function RoundSticker({
  label,
  onPress,
  testID,
  children,
}: {
  label: string;
  onPress?: () => void;
  testID?: string;
  children: ReactNode;
}) {
  return (
    <Tap testID={testID} accessibilityLabel={label} onPress={onPress} style={styles.round}>
      {children}
    </Tap>
  );
}

// A pill sticker (the question's number, the end).
export function PillSticker({ label, testID }: { label: string; testID?: string }) {
  return (
    <View testID={testID} style={styles.pill}>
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
export const CLOSE_ICON = icon('M6 6l12 12M18 6L6 18', 18);
export const CHAT_ICON = icon(
  'M4 6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-6l-5 4v-4a2 2 0 0 1-2-2z',
  20,
  2.6,
);

// The top bar: the close at the left, the middle's pill, the right's sticker (the timer or chat).
export function Hud({
  exitLabel,
  onExit,
  exitTestID,
  middle,
  right,
}: {
  exitLabel: string;
  onExit?: () => void;
  exitTestID: string;
  middle?: ReactNode;
  right?: ReactNode;
}) {
  const { insets } = useStage();
  return (
    <Enter from={{ y: 10, scale: 0.6 }} style={[styles.hud, { top: insets.top + 6 }]}>
      {onExit ? (
        <RoundSticker label={exitLabel} onPress={onExit} testID={exitTestID}>
          {CLOSE_ICON}
        </RoundSticker>
      ) : (
        <View style={{ width: S.size.hud }} />
      )}
      {middle ?? <View />}
      {right ?? <View style={{ width: S.size.hud }} />}
    </Enter>
  );
}

// The coin timer at the top right: the seconds on a gold coin, the ink ring running down round it,
// red in its last seconds.
export function CoinTimer({
  endsAt,
  total,
  low: lowAt = S.motion.lowSeconds,
}: {
  endsAt: number;
  total: number;
  low?: number;
}) {
  const left = useSecondsLeft(endsAt);
  const low = left <= lowAt;
  const side = S.size.timer;
  const r = 23;
  const c = 2 * Math.PI * r;
  const off = c * (1 - Math.max(0, Math.min(1, left / total)));
  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={tr.games.clockLabel(left)}
      style={{ width: side, height: side }}
    >
      <Svg width={side} height={side} viewBox="0 0 52 52" style={StyleSheet.absoluteFill}>
        <Circle cx={26} cy={26} r={23} fill={S.coin} stroke={S.ink} strokeWidth={3} />
        <Circle cx={26} cy={26} r={17} fill={S.coinFace} stroke={S.coinEdge} strokeWidth={2} />
        <Circle
          cx={26}
          cy={26}
          r={r}
          fill="none"
          stroke={low ? S.red : S.ink}
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={off}
          transform="rotate(-90 26 26)"
        />
      </Svg>
      <Text
        maxFontSizeMultiplier={1}
        style={[
          T.secs,
          {
            position: 'absolute',
            left: 0,
            top: 0,
            width: side,
            height: side,
            textAlign: 'center',
            textAlignVertical: 'center',
            color: S.coinInk,
          },
        ]}
      >
        {String(left)}
      </Text>
    </View>
  );
}

// A panel over the scene.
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

// The question's paper (cream, ink edge, hard drop).
export function Paper({ style, children }: { style?: object; children: ReactNode }) {
  return (
    <View
      style={[
        {
          backgroundColor: S.cream,
          borderRadius: 18,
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
  tone?: 'gold' | 'cream';
  testID?: string;
  small?: boolean;
  flex?: number;
}) {
  const off = disabled && !loading;
  const fill = off ? S.btnOff : tone === 'cream' ? S.cream : S.gold;
  const ink = off ? S.btnOffInk : S.paperInk;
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

// The foot: a panel over the navigation bar; its height is measured for the room above it.
export function Foot({
  onLayout,
  children,
}: {
  onLayout?: (e: { nativeEvent: { layout: { height: number } } }) => void;
  children: ReactNode;
}) {
  const { footBottom } = useStage();
  return (
    <View
      onLayout={onLayout}
      style={{ position: 'absolute', left: S.size.side, right: S.size.side, bottom: footBottom }}
    >
      <Enter delay={250}>
        <Panel
          tint={S.foot}
          radius={S.size.footRadius}
          style={{ padding: S.size.footPad, gap: 10 }}
        >
          {children}
        </Panel>
      </Enter>
    </View>
  );
}

// A round face with the ink edge (a player, a stake, a chip).
export function RingFace({
  faces,
  sid,
  size,
  dim,
  edge = 2,
}: {
  faces: Faces;
  sid: string;
  size: number;
  dim?: boolean;
  edge?: number;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: edge,
        borderColor: S.ink,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: dim ? 0.55 : 1,
      }}
    >
      <Face faces={faces} sid={sid} size={size - edge * 2} />
    </View>
  );
}

// The drawn coin.
export function Coin({ size }: { size: number }) {
  return <Image source={kauphollCizgi.coin} style={{ width: size, height: size }} />;
}

// A coin's empty place on a slice.
export function Hole({ size }: { size: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2,
        borderStyle: 'dashed',
        borderColor: S.hole,
      }}
    />
  );
}

// The odds' badge on a slice.
export function Odds({ odds, won }: { odds: number; won?: boolean }) {
  return (
    <View style={[styles.odds, { backgroundColor: won ? S.mint : S.gold }]}>
      <Text maxFontSizeMultiplier={1} style={[T.odds, { color: S.paperInk }]}>
        {tr.kaupholl.times(odds)}
      </Text>
    </View>
  );
}

// The connection lost (KaupholHata): over everything but the bar, "Yeniden dene".
export function ErrorCover({ retrying, onRetry }: { retrying: boolean; onRetry: () => void }) {
  return (
    <View
      pointerEvents="box-none"
      style={[StyleSheet.absoluteFill, { justifyContent: 'center', zIndex: 30 }]}
    >
      <Panel
        tint={S.foot}
        style={{ marginHorizontal: 24, padding: 20, alignItems: 'center', gap: 14 }}
      >
        <Text
          accessibilityRole="alert"
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.section, { color: S.white, textAlign: 'center' }]}
        >
          {tr.kaupholl.connection}
        </Text>
        <StickerBtn
          small
          tone="cream"
          testID="kaupholl-retry"
          label={tr.common.retry}
          loading={retrying}
          onPress={onRetry}
        />
      </Panel>
    </View>
  );
}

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
    justifyContent: 'center',
    flexShrink: 1,
  },
  flake: { borderRadius: 3, backgroundColor: S.snow, opacity: 0.85 },
  odds: {
    width: S.size.odds.width,
    height: S.size.odds.height,
    borderRadius: S.size.odds.height / 2,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
