import { type ReactNode } from 'react';
import { Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { Loader } from '@/components/Loader';
import { Face, type Faces } from '@/features/games/riso/RisoParts';
import { useSecondsLeft } from '@/features/games/useSecondsLeft';
import { tr } from '@/i18n/tr';
import { Tap } from '@/motion/Tap';
import { Enter, Run, Sway } from '@/motion/VampirMotion';
import { gradientStyle } from '@/theme/gradient';
import { KROT_STAGE as S, KROT_STAGE_TYPE as T } from '@/theme/krotStage';
import { ICON } from '@/theme/tokens';

import { krotCizgi } from './krotCizgi';

// Krot's sunset garden (the owner's design, 28 Kasım; the Krot artifact's nine screens): the
// painted garden full screen behind everything, the sun setting behind the hills, the clouds
// drifting, a mole peeking from its hill, fireflies; over it the top bar, the sunflower timer, the
// forest panels and the foot. Every size is the design's on a 390-wide phone, scaled by the width.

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

const FLIES = [
  { x: 40, y: 290, ms: 3000, d: 0 },
  { x: 120, y: 320, ms: 4000, d: 1000 },
  { x: 260, y: 300, ms: 3500, d: 500 },
  { x: 340, y: 330, ms: 4200, d: 1600 },
  { x: 200, y: 280, ms: 3800, d: 2200 },
];
const RAY_COUNT = 16;
function raysPath(r: number) {
  const step = (Math.PI * 2) / RAY_COUNT;
  let d = '';
  for (let i = 0; i < RAY_COUNT; i++) {
    const a = i * step;
    const b = a + step * 0.42;
    d += `M${r} ${r}L${r + r * Math.cos(a)} ${r + r * Math.sin(a)}L${r + r * Math.cos(b)} ${r + r * Math.sin(b)}Z`;
  }
  return d;
}

// The scene: the garden (its sky and hills), the sun between them, the clouds, the mole's hill.
export function Backdrop() {
  const { width, k } = useStage();
  const z = S.size;
  const skyH = z.sky.height * k;
  const skyTop = z.sky.top * k;
  const sun = z.sun.size * k;
  const rays = sun * 1.9;
  const cut = z.sun.cut * k;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: S.ground }]} />
      <Image
        source={krotCizgi.garden}
        style={{ position: 'absolute', left: 0, top: skyTop, width, height: skyH }}
      />
      <Sway
        ms={6000}
        y={[0, -4 * k]}
        style={{
          position: 'absolute',
          left: z.sun.x * k,
          top: z.sun.y * k,
          width: sun,
          height: sun,
        }}
      >
        <View style={{ position: 'absolute', left: (sun - rays) / 2, top: (sun - rays) / 2 }}>
          <Run ms={30000} rotate={[0, 360]}>
            <Svg width={rays} height={rays}>
              <Defs>
                <RadialGradient id="krotRays" cx="50%" cy="50%" r="50%">
                  <Stop offset="0.35" stopColor={S.rays} stopOpacity={0.4} />
                  <Stop offset="1" stopColor={S.rays} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Path d={raysPath(rays / 2)} fill="url(#krotRays)" />
            </Svg>
          </Run>
        </View>
        <Image source={krotCizgi.sun} style={{ width: sun, height: sun }} />
      </Sway>
      {/* The hills again over the sun's lower half: it sets behind them. */}
      <View
        style={{ position: 'absolute', left: 0, top: cut, width, height: skyH, overflow: 'hidden' }}
      >
        <Image
          source={krotCizgi.garden}
          style={{ position: 'absolute', left: 0, top: skyTop - cut, width, height: skyH }}
        />
      </View>
      <Sway
        ms={30000}
        x={[-60 * k, 0]}
        style={{ position: 'absolute', left: -40 * k, top: 6 * k, opacity: 0.92 }}
      >
        <Image
          source={krotCizgi.clouds}
          style={{ width: z.clouds.width * k, height: z.clouds.height * k * 0.64 }}
        />
      </Sway>
      <View
        style={{
          position: 'absolute',
          left: z.mole.x * k,
          top: z.mole.y * k,
          width: z.mole.width * k,
          height: (z.hill.y - z.mole.y + 8) * k,
          overflow: 'hidden',
        }}
      >
        <Sway ms={7000} y={[30 * k, 0]}>
          <Image
            source={krotCizgi.mole}
            style={{ width: z.mole.width * k, height: z.mole.height * k }}
          />
        </Sway>
      </View>
      <Image
        source={krotCizgi.hill}
        style={{
          position: 'absolute',
          left: z.hill.x * k,
          top: z.hill.y * k,
          width: z.hill.width * k,
          height: z.hill.height * k,
        }}
      />
      {FLIES.map((f) => (
        <Sway
          key={f.x}
          ms={f.ms}
          delay={f.d}
          x={[0, 6]}
          y={[0, -8]}
          opacity={[0.2, 1]}
          style={{ position: 'absolute', left: f.x * k, top: f.y * k }}
        >
          <View style={styles.fly} />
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

// A pill sticker (the phase); `onHold` makes it "Rolüm", held to see the role.
export function PillSticker({
  label,
  cream,
  tint,
  onHold,
  testID,
  a11y,
}: {
  label: string;
  cream?: boolean;
  tint?: string;
  onHold?: (on: boolean) => void;
  testID?: string;
  a11y?: string;
}) {
  const fill = cream ? S.cream : (tint ?? S.sticker);
  const body = (
    <Text
      maxFontSizeMultiplier={MAX_FONT}
      numberOfLines={1}
      style={[T.hud, { color: cream || tint ? S.ink : S.white }]}
    >
      {label}
    </Text>
  );
  return onHold ? (
    <Tap
      testID={testID}
      accessibilityLabel={a11y ?? label}
      onHold={onHold}
      style={[styles.pill, { backgroundColor: fill }]}
    >
      {body}
    </Tap>
  ) : (
    <View testID={testID} style={[styles.pill, { backgroundColor: fill }]}>
      {body}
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

// The top bar: the close at the left, the middle's pill, the right's sticker.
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

const arcOf = (left: number, total: number, r: number) => {
  const c = 2 * Math.PI * r;
  return { c, off: c * (1 - Math.max(0, Math.min(1, left / total))) };
};

// The big sunflower of the clues: the speaker's face in its middle, the ring round it running down
// the speaker's seconds, the seconds on a chip under it; red and shaking in its last ten.
export function Sunflower({
  faces,
  sid,
  endsAt,
  total,
}: {
  faces: Faces;
  sid: string | null;
  endsAt: number;
  total: number;
}) {
  const left = useSecondsLeft(endsAt);
  const { k } = useStage();
  const low = left <= S.motion.lowSeconds;
  const side = S.size.flower * k;
  const g = side / 160;
  const face = S.size.flowerFace * g;
  const { c, off } = arcOf(left, total, 38);
  return (
    <Enter
      delay={100}
      from={{ y: 0, scale: 0.3, rotate: -90 }}
      style={{
        position: 'absolute',
        left: (390 * k - side) / 2,
        top: 92 * k,
        width: side,
        height: side + 20 * g,
      }}
    >
      <View
        accessible
        accessibilityRole="timer"
        accessibilityLabel={tr.games.clockLabel(left)}
        style={{ width: side, height: side }}
      >
        <Run ms={24000} rotate={[0, 360]} style={StyleSheet.absoluteFill}>
          <Image source={krotCizgi.flower} style={{ width: side, height: side }} />
        </Run>
        <Svg width={side} height={side} viewBox="0 0 160 160" style={StyleSheet.absoluteFill}>
          <Circle cx={80} cy={80} r={38} fill="none" stroke={S.track} strokeWidth={6} />
          <Circle
            cx={80}
            cy={80}
            r={38}
            fill="none"
            stroke={low ? S.red : S.sun}
            strokeWidth={7}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={off}
            transform="rotate(-90 80 80)"
          />
        </Svg>
        {sid ? (
          <Sway
            ms={1200}
            scale={[1, 1.05]}
            style={{
              position: 'absolute',
              left: (side - face) / 2,
              top: (side - face) / 2,
              width: face,
              height: face,
              borderRadius: face / 2,
              overflow: 'hidden',
            }}
          >
            <Face faces={faces} sid={sid} size={face} />
          </Sway>
        ) : null}
      </View>
      <View style={[styles.secs, { left: side / 2 - 22, top: side - 14 * g }]}>
        <Text maxFontSizeMultiplier={1} style={[T.secs, { color: low ? S.red : S.ink }]}>
          {String(left)}
        </Text>
      </View>
    </Enter>
  );
}

// The small sunflower in the corner (the vote, the role card, Son şans): the seconds in its middle.
export function FlowerDial({
  endsAt,
  total,
  low: lowAt = S.motion.lowSeconds,
}: {
  endsAt: number;
  total: number;
  low?: number;
}) {
  const left = useSecondsLeft(endsAt);
  const { k } = useStage();
  const low = left <= lowAt;
  const side = S.size.dial * k;
  const { c, off } = arcOf(left, total, 40);
  const clock = left >= 60 ? tr.games.clock(left) : String(left);
  return (
    <Enter
      delay={100}
      from={{ y: 0, scale: 0.3, rotate: -90 }}
      style={{ position: 'absolute', left: 10 * k, top: 100 * k, width: side, height: side }}
    >
      <Sway ms={450} rotate={[-4, 4]} run={low} style={{ width: side, height: side }}>
        <Run ms={30000} rotate={[0, 360]} style={StyleSheet.absoluteFill}>
          <Image source={krotCizgi.flower} style={{ width: side, height: side }} />
        </Run>
        <Svg width={side} height={side} viewBox="0 0 160 160" style={StyleSheet.absoluteFill}>
          <Circle cx={80} cy={80} r={40} fill="none" stroke={S.track} strokeWidth={8} />
          <Circle
            cx={80}
            cy={80}
            r={40}
            fill="none"
            stroke={low ? S.red : S.sun}
            strokeWidth={8}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={off}
            transform="rotate(-90 80 80)"
          />
        </Svg>
        <Text
          accessible
          accessibilityRole="timer"
          accessibilityLabel={tr.games.clockLabel(left)}
          maxFontSizeMultiplier={1}
          style={[
            left >= 60 ? T.dial : T.dialBig,
            {
              position: 'absolute',
              left: 0,
              top: 0,
              width: side,
              height: side,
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

// A forest panel over the scene.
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
  tone?: 'gold' | 'forest' | 'cream';
  testID?: string;
  small?: boolean;
  flex?: number;
}) {
  const off = disabled && !loading;
  const fill = off ? S.btnOff : tone === 'forest' ? S.btnOff : tone === 'cream' ? S.cream : S.gold;
  const ink = off ? S.btnOffInk : tone === 'forest' ? S.cream : S.ink;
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

// The foot: a forest panel over the navigation bar; its height is measured for the room above it.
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

// A word and its label in a box (Kelimen, Kategori).
export function WordBox({ label, word, cream }: { label: string; word: string; cream?: boolean }) {
  return (
    <View style={[styles.wordBox, { backgroundColor: cream ? S.cream : S.tileDone }]}>
      <Text
        maxFontSizeMultiplier={MAX_FONT}
        style={[T.eyebrow, { color: cream ? S.soil : S.note }]}
      >
        {label}
      </Text>
      <Text
        maxFontSizeMultiplier={1}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[T.word, { color: cream ? S.ink : S.white }]}
      >
        {word}
      </Text>
    </View>
  );
}

// A stamp ("Yakalandı", "Kaçtı") tilted over a row.
export function Stamp({ label, color }: { label: string; color: string }) {
  return (
    <Enter from={{ y: 0, scale: 2.2, rotate: -30 }}>
      <View style={[styles.stamp, { borderColor: color, transform: [{ rotate: '-8deg' }] }]}>
        <Text maxFontSizeMultiplier={1} style={[T.label, { color }]}>
          {label}
        </Text>
      </View>
    </Enter>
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
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 ${S.size.drop}px 0 ${S.ink}`,
    justifyContent: 'center',
    flexShrink: 1,
  },
  fly: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: S.firefly,
    boxShadow: `0 0 8px ${S.firefly}`,
  },
  secs: {
    position: 'absolute',
    width: 44,
    height: 28,
    borderRadius: 14,
    backgroundColor: S.cream,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 ${S.size.drop}px 0 ${S.ink}`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordBox: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: S.size.outline,
    borderColor: S.ink,
  },
  stamp: {
    height: 26,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 3,
    backgroundColor: S.stamp,
    justifyContent: 'center',
  },
});
