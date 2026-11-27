import { type ReactNode } from 'react';
import { Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { Loader } from '@/components/Loader';
import { useSecondsLeft } from '@/features/games/useSecondsLeft';
import { tr } from '@/i18n/tr';
import { Tap } from '@/motion/Tap';
import { Enter, Run, Sway } from '@/motion/VampirMotion';
import { gradientStyle } from '@/theme/gradient';
import { ICON } from '@/theme/tokens';
import { VAMPIR_STAGE as S, VAMPIR_TYPE as T } from '@/theme/vampir';

import { DIAL_ART, SCENE_ART, type SceneLight } from './roleArt';
import { Face, type Faces } from './VampirParts';

// Vampir Köylü's cartoon village (the owner's design, 27 Kasım; the artifact's nine screens): the
// painted village full screen behind everything, over it the top bar, the timer's dial, one frosted
// panel with the phase's words and the table's cards, and the frosted foot with its button. Every
// size is the design's on a 390-wide phone, scaled by the screen's width where it draws the scene.

const MAX_FONT = 1.15;
// The faces of who voted for a card along its top; more as "+N".
const MAX_VOTERS = 3;

export function useStage() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const k = width / S.size.design;
  const footH = S.size.btn + S.size.footPad * 2 + S.size.outline * 2;
  const footBottom = Math.max(insets.bottom, 10) + 16;
  return {
    width,
    height,
    k,
    insets,
    footH,
    footBottom,
    panelTop: Math.round(S.size.panelTop * k),
    panelBottom: footBottom + footH + 10,
  };
}

const fadeOf = (light: SceneLight) => {
  const f = S.light[light].fade;
  return gradientStyle(
    `linear-gradient(180deg, ${f[0]} 0%, ${f[1]} 14%, ${f[2]} 40%, ${f[3]} 100%)`,
  );
};

const BAT =
  'M17 8c-2-4-6-6-11-6 1 2 1 5 0 7-2-1-4-1-6 0 4 1 7 3 8 6 2-2 6-3 9-3s7 1 9 3c1-3 4-5 8-6-2-1-4-1-6 0-1-2-1-5 0-7-5 0-9 2-11 6z';
const STAR = 'M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0Z';
const RAYS = [
  'M84 2 L92 22 L76 22 Z',
  'M84 166 L76 146 L92 146 Z',
  'M2 84 L22 76 L22 92 Z',
  'M166 84 L146 92 L146 76 Z',
  'M26 26 L44 36 L36 44 Z',
  'M142 142 L124 132 L132 124 Z',
  'M142 26 L132 44 L124 36 Z',
  'M26 142 L36 124 L44 132 Z',
];
const NIGHT_STARS = [
  { x: 30, y: 250, s: 14, c: S.creamSoft, d: 0 },
  { x: 170, y: 108, s: 12, c: S.pinkSoft, d: 800 },
  { x: 196, y: 210, s: 16, c: S.creamSoft, d: 1600 },
  { x: 352, y: 262, s: 12, c: S.pinkSoft, d: 400 },
  { x: 150, y: 168, s: 9, c: S.creamSoft, d: 2100 },
];

// The village: the sky, the moon or the sun, the hills and the houses going by slowly, the fog, the
// branches framing it; `dusk` darkens it as the sun goes (the verdict), `talk` the day's bubbles.
export function Backdrop({
  light,
  dusk,
  talk,
  bare,
  orb = true,
}: {
  light: SceneLight;
  dusk?: boolean;
  talk?: boolean;
  // Only the sky, its stars and a small moon (the pre-game page).
  bare?: boolean;
  // Without the moon (the role card's sky, the design's 2).
  orb?: boolean;
}) {
  const { width, height, k } = useStage();
  const art = SCENE_ART[light];
  const z = { ...S.size, orb: bare ? S.size.orbSmall : S.size.orb };
  const frameW = (height * 563) / 844;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image source={art.sky} style={{ position: 'absolute', width, height }} resizeMode="cover" />
      {light === 'night'
        ? NIGHT_STARS.map((s) => (
            <Sway
              key={s.x}
              ms={2600}
              delay={s.d}
              scale={[0.6, 1.1]}
              opacity={[0.5, 1]}
              style={{ position: 'absolute', left: s.x * k, top: s.y * k }}
            >
              <Svg width={s.s} height={s.s} viewBox="0 0 20 20">
                <Path d={STAR} fill={s.c} />
              </Svg>
            </Sway>
          ))
        : null}
      {!orb ? null : light === 'night' ? (
        <Sway
          ms={5000}
          y={[0, -6]}
          rotate={[-3, 3]}
          style={{
            position: 'absolute',
            left: z.orb.left * k,
            top: z.orb.top * k,
            width: z.orb.side * k,
            height: z.orb.side * k,
          }}
        >
          <View
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              right: 0,
              bottom: 0,
              borderRadius: (z.orb.side * k) / 2,
              backgroundColor: S.pinkSoft,
              borderWidth: z.outline,
              borderColor: S.ink,
            }}
          />
          <Image
            source={art.orb}
            style={{
              position: 'absolute',
              left: ((z.orb.side - z.orb.inner) / 2) * k,
              top: ((z.orb.side - z.orb.inner) / 2) * k,
              width: z.orb.inner * k,
              height: z.orb.inner * k,
            }}
          />
        </Sway>
      ) : (
        <View
          style={{
            position: 'absolute',
            left: z.sun.left * k,
            top: z.sun.top * k,
            width: z.sun.side * k,
            height: z.sun.side * k,
          }}
        >
          <Run ms={28000} rotate={[0, 360]} style={StyleSheet.absoluteFill}>
            <Svg width={z.sun.side * k} height={z.sun.side * k} viewBox="0 0 168 168">
              {RAYS.map((d) => (
                <Path
                  key={d}
                  d={d}
                  fill={S.gold}
                  stroke={S.ink}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                />
              ))}
            </Svg>
          </Run>
          <Sway
            ms={5000}
            y={[0, -6]}
            rotate={[-3, 3]}
            style={{
              position: 'absolute',
              left: ((z.sun.side - z.sun.inner) / 2) * k,
              top: ((z.sun.side - z.sun.inner) / 2) * k,
            }}
          >
            <Image source={art.orb} style={{ width: z.sun.inner * k, height: z.sun.inner * k }} />
          </Sway>
        </View>
      )}
      {bare ? null : light === 'night' ? (
        <>
          <Run
            ms={10000}
            x={[-50, 450 * k]}
            y={[0, -20]}
            style={{ position: 'absolute', top: 150 * k }}
          >
            <Svg width={34} height={16} viewBox="0 0 34 16">
              <Path d={BAT} fill={S.bat} stroke={S.ink} strokeWidth={1.8} strokeLinejoin="round" />
            </Svg>
          </Run>
          <Run
            ms={13000}
            delay={6000}
            x={[-50, 450 * k]}
            y={[0, 10]}
            style={{ position: 'absolute', top: 196 * k }}
          >
            <Svg width={24} height={11} viewBox="0 0 34 16">
              <Path d={BAT} fill={S.bat} stroke={S.ink} strokeWidth={2} strokeLinejoin="round" />
            </Svg>
          </Run>
        </>
      ) : (
        <Run
          ms={12000}
          x={[420 * k, -60]}
          y={[0, -30]}
          style={{ position: 'absolute', top: 120 * k }}
        >
          <Svg width={22} height={10} viewBox="0 0 18 8">
            <Path
              d="M1 6 Q5 0 9 5 Q13 0 17 6"
              fill="none"
              stroke={S.ink}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          </Svg>
        </Run>
      )}
      {bare ? null : (
        <>
          <Sway
            ms={22000}
            x={[0, -12 * k]}
            style={{ position: 'absolute', left: z.hills.left * k, top: z.hills.top * k }}
          >
            <Image
              source={art.hills}
              style={{ width: z.hills.width * k, height: z.hills.height * k }}
            />
          </Sway>
          <Sway
            ms={16000}
            x={[0, -22 * k]}
            style={{ position: 'absolute', left: z.town.left * k, top: z.town.top * k }}
          >
            <Image
              source={art.town}
              style={{ width: z.town.width * k, height: z.town.height * k }}
            />
          </Sway>
          {talk ? <TalkBubbles k={k} /> : null}
          <Run
            ms={26000}
            x={[0, -z.fog.width * k]}
            style={{ position: 'absolute', left: 0, top: z.fog.top * k, flexDirection: 'row' }}
          >
            {[0, 1].map((i) => (
              <Image
                key={i}
                source={art.fog}
                style={{ width: z.fog.width * k, height: z.fog.height * k }}
              />
            ))}
          </Run>
          {dusk ? (
            <Enter delay={600} from={{ y: 0, scale: 1 }} style={StyleSheet.absoluteFill}>
              <View style={[StyleSheet.absoluteFill, { backgroundColor: S.dusk }]} />
            </Enter>
          ) : null}
          <View
            style={[
              { position: 'absolute', left: 0, right: 0, top: z.fade * k, bottom: 0 },
              fadeOf(light),
            ]}
          />
          <Sway
            ms={7000}
            rotate={[0, 0.6]}
            style={{ position: 'absolute', left: (width - frameW) / 2, top: 0 }}
          >
            <Image source={art.frame} style={{ width: frameW, height }} />
          </Sway>
        </>
      )}
    </View>
  );
}

function TalkBubbles({ k }: { k: number }) {
  const spots = [
    { x: 152, y: 168, d: 0 },
    { x: 300, y: 206, d: 1400 },
    { x: 40, y: 226, d: 2800 },
  ];
  return spots.map((s) => (
    <Sway
      key={s.x}
      ms={4200}
      delay={s.d}
      opacity={[0, 1]}
      scale={[0.6, 1]}
      y={[8, 0]}
      style={{ position: 'absolute', left: s.x * k, top: s.y * k }}
    >
      <View style={styles.bubble}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.bubbleDot} />
        ))}
      </View>
    </Sway>
  ));
}

// A frosted panel over the village: a blurred copy of the sky and its fall under it, the light's
// tint over that, the ink edge round it.
export function BlurPanel({
  light,
  top,
  bottom,
  side,
  radius,
  tint,
  children,
}: {
  light: SceneLight;
  top?: number;
  bottom?: number;
  side: number;
  radius: number;
  tint: string;
  children?: ReactNode;
}) {
  const { width, height, k } = useStage();
  const art = SCENE_ART[light];
  return (
    <View
      style={{
        position: 'absolute',
        left: side,
        right: side,
        top,
        bottom,
        borderRadius: radius,
        overflow: 'hidden',
        borderWidth: S.size.outline,
        borderColor: S.edge,
      }}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: -side,
          top: top !== undefined ? -top : undefined,
          bottom: bottom !== undefined ? -bottom : undefined,
          width,
          height,
        }}
      >
        <Image
          source={art.sky}
          blurRadius={S.size.blur}
          style={{ position: 'absolute', width, height }}
          resizeMode="cover"
        />
        <View
          style={[
            { position: 'absolute', left: 0, right: 0, top: S.size.fade * k, bottom: 0 },
            fadeOf(light),
          ]}
        />
      </View>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} />
      {children}
    </View>
  );
}

// A round sticker in the top bar (the close).
export function RoundSticker({
  label,
  light,
  onPress,
  testID,
  children,
}: {
  label: string;
  light: SceneLight;
  onPress?: () => void;
  testID?: string;
  children: ReactNode;
}) {
  return (
    <Tap
      testID={testID}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.round, { backgroundColor: S.light[light].chip }]}
    >
      {children}
    </Tap>
  );
}

// A pill sticker (the phase's name, "Rolüm", a chip).
export function PillSticker({
  light,
  label,
  icon,
  tone,
  onPress,
  onHold,
  testID,
  a11y,
}: {
  light: SceneLight;
  label: string;
  icon?: ReactNode;
  tone?: 'accent';
  onPress?: () => void;
  onHold?: (held: boolean) => void;
  testID?: string;
  a11y?: string;
}) {
  const fill = tone ? S.light[light].accent : S.light[light].chip;
  const body = (
    <>
      {icon}
      <Text
        maxFontSizeMultiplier={MAX_FONT}
        numberOfLines={1}
        style={[T.hud, { color: tone ? S.ink : S.white }]}
      >
        {label}
      </Text>
    </>
  );
  return onPress || onHold ? (
    <Tap
      testID={testID}
      accessibilityLabel={a11y ?? label}
      onPress={onPress}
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

export const BACK_ICON = (
  <Svg width={20} height={20} viewBox="0 0 24 24">
    <Path
      d="M15 6l-6 6 6 6"
      fill="none"
      stroke={S.white}
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
export const CLOSE_ICON = (
  <Svg width={18} height={18} viewBox="0 0 24 24">
    <Path
      d="M6 6l12 12M18 6L6 18"
      fill="none"
      stroke={S.white}
      strokeWidth={3}
      strokeLinecap="round"
    />
  </Svg>
);
export function MoonDot() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24">
      <Path
        d="M20 15.5A8.5 8.5 0 0 1 8.5 4a8.5 8.5 0 1 0 11.5 11.5z"
        fill={S.pink}
        stroke={S.ink}
        strokeWidth={2}
      />
    </Svg>
  );
}
export function SunDot() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={7} fill={S.gold} stroke={S.ink} strokeWidth={2.2} />
    </Svg>
  );
}

// The top bar: the close at the left, the phase's pill in the middle, the right's sticker.
export function Hud({
  light,
  exitLabel,
  onExit,
  exitIcon = BACK_ICON,
  middle,
  right,
}: {
  light: SceneLight;
  exitLabel: string;
  onExit?: () => void;
  exitIcon?: ReactNode;
  middle?: ReactNode;
  right?: ReactNode;
}) {
  const { insets } = useStage();
  return (
    <Enter from={{ y: 10, scale: 0.6 }} style={[styles.hud, { top: insets.top + 6 }]}>
      {onExit ? (
        <RoundSticker label={exitLabel} light={light} onPress={onExit} testID="vampir-exit">
          {exitIcon}
        </RoundSticker>
      ) : (
        <View style={{ width: S.size.hud }} />
      )}
      {middle ?? null}
      {right ?? <View style={{ width: S.size.hud }} />}
    </Enter>
  );
}

// The timer's dial (the owner's dial with its hole filled): the arc in it running down, the seconds
// in the middle (minutes and seconds past a minute); its last ten seconds red, the dial shaking.
export function Dial({
  endsAt,
  total,
  light,
}: {
  endsAt: number;
  total: number;
  light: SceneLight;
}) {
  const left = useSecondsLeft(endsAt);
  const { k } = useStage();
  const low = left <= 10;
  const side = S.size.dial * k;
  // The art is 136 with the dial's middle at (67, 73) and the hole's radius 39 in it.
  const art = side / 0.912;
  const g = art / 136;
  const clock =
    left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : String(left);
  const arc = 219.9;
  const color = light === 'night' ? (low ? S.lowNight : S.pinkSoft) : low ? S.lowDawn : S.gold;
  return (
    <Enter
      delay={200}
      from={{ y: 0, scale: 0.4, rotate: -40 }}
      style={{ position: 'absolute', left: 12 * k, top: 92 * k, width: side, height: side }}
    >
      <Sway
        ms={450}
        rotate={[-4, 4]}
        run={low}
        style={{
          position: 'absolute',
          left: (side - art) / 2,
          top: (side - art) / 2,
          width: art,
          height: art,
        }}
      >
        <Image source={DIAL_ART} style={{ position: 'absolute', width: art, height: art }} />
        <Svg width={art} height={art} viewBox="0 0 136 136" style={StyleSheet.absoluteFill}>
          <Circle
            cx={67}
            cy={73}
            r={35}
            fill="none"
            stroke={color}
            strokeWidth={5.5}
            strokeLinecap="round"
            strokeDasharray={arc}
            strokeDashoffset={arc * (1 - Math.max(0, Math.min(1, left / total)))}
            transform="rotate(-90 67 73)"
          />
        </Svg>
        <Text
          accessible
          accessibilityRole="timer"
          accessibilityLabel={tr.vampir.timeLeftLabel(clock)}
          maxFontSizeMultiplier={1}
          style={[
            left >= 60 ? T.dialSmall : T.dial,
            {
              position: 'absolute',
              left: 31 * g,
              top: 37 * g,
              width: 72 * g,
              height: 72 * g,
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

// The phase's words at the top of the panel; a face beside them where someone died or went out.
export function Words({
  light,
  title,
  note,
  lead,
  titleInk = S.white,
}: {
  light: SceneLight;
  title?: string;
  note?: string;
  lead?: ReactNode;
  titleInk?: string;
}) {
  return (
    <Enter delay={150} style={styles.words}>
      {lead}
      <View style={{ flex: 1, gap: 4 }}>
        {title ? (
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.title, { color: titleInk }]}>
            {title}
          </Text>
        ) : null}
        {note ? (
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.note, { color: S.light[light].note }]}>
            {note}
          </Text>
        ) : null}
      </View>
    </Enter>
  );
}

// The face of who died or went out beside the words: greyed, a red cross or the votes stamped on.
export function GoneFace({ faces, sid, votes }: { faces: Faces; sid: string; votes?: string }) {
  return (
    <Enter
      delay={400}
      from={{ y: 16, scale: 0.7 }}
      style={{ width: S.size.hero, height: S.size.hero }}
    >
      <View style={[styles.heroFace, { filter: [{ grayscale: 1 }, { brightness: 0.85 }] }]}>
        <Face faces={faces} sid={sid} size="seat" />
      </View>
      <Enter
        delay={1000}
        from={{ y: 0, scale: 2.4, rotate: -18 }}
        style={votes ? styles.votesStamp : styles.crossStamp}
      >
        {votes ? (
          <Text maxFontSizeMultiplier={1} style={[T.sub, { color: S.ink }]}>
            {votes}
          </Text>
        ) : (
          <Svg width={30} height={30} viewBox="0 0 30 30">
            <Circle cx={15} cy={15} r={13} fill={S.coral} stroke={S.ink} strokeWidth={2.5} />
            <Path
              d="M10 10l10 10M20 10L10 20"
              stroke={S.ink}
              strokeWidth={3}
              strokeLinecap="round"
            />
          </Svg>
        )}
      </Enter>
    </Enter>
  );
}

// A tie's scales beside the words.
export function TieScales() {
  return (
    <Enter delay={400} from={{ y: 16, scale: 0.7 }}>
      <Svg width={S.size.hero} height={S.size.hero} viewBox="0 0 58 58">
        <Path d="M29 8v8M10 18h38" stroke={S.ink} strokeWidth={3} strokeLinecap="round" />
        <Path
          d="M10 18l-7 16h14zM48 18l-7 16h14z"
          fill={S.gold}
          stroke={S.ink}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        <Path
          d="M22 50h14l-3-34h-8z"
          fill={S.pinkSoft}
          stroke={S.ink}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        <Circle cx={29} cy={9} r={4} fill={S.pinkSoft} stroke={S.ink} strokeWidth={2.5} />
      </Svg>
    </Enter>
  );
}

// One person's card at the table.
export type TileLook = {
  sid: string;
  name: string;
  fill: string;
  ink: string;
  sub?: string;
  subInk?: string;
  dead?: boolean;
  dim?: boolean;
  lift?: boolean;
  // Faces on its corner (the vampires who chose it) or along its top (who voted for it).
  corner?: readonly string[];
  voters?: readonly string[];
  // The end: the role's tag under the name.
  tag?: { label: string; fill: string };
};

export function SeatTile({
  faces,
  look,
  index,
  height,
  onPress,
}: {
  faces: Faces;
  look: TileLook;
  index: number;
  height: number;
  onPress?: () => void;
}) {
  const body = (
    <View
      style={[
        styles.tile,
        {
          height,
          backgroundColor: look.fill,
          boxShadow: `0 ${look.lift ? 8 : S.size.drop}px 0 ${S.ink}`,
          opacity: look.dim ? 0.55 : 1,
        },
      ]}
    >
      {look.voters && look.voters.length > 0 ? (
        <View pointerEvents="none" style={styles.voters}>
          {look.voters.slice(0, MAX_VOTERS).map((v, i) => (
            <Enter key={v} delay={i * 80} from={{ y: 0, scale: 0 }} style={styles.mini}>
              <Face faces={faces} sid={v} size="xs" />
            </Enter>
          ))}
          {look.voters.length > MAX_VOTERS ? (
            <View style={[styles.mini, styles.more]}>
              <Text maxFontSizeMultiplier={1} style={[T.more, { color: S.ink }]}>
                {`+${look.voters.length - MAX_VOTERS}`}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
      <View style={look.dead ? { opacity: 0.45, filter: [{ grayscale: 1 }] } : null}>
        <Face faces={faces} sid={look.sid} size={height >= 104 ? 'row' : 'member'} />
      </View>
      <Text
        maxFontSizeMultiplier={MAX_FONT}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={[T.name, { color: look.ink, maxWidth: '92%' }]}
      >
        {look.name}
      </Text>
      {look.tag ? (
        <View style={[styles.tag, { backgroundColor: look.tag.fill }]}>
          <Text maxFontSizeMultiplier={1} numberOfLines={1} style={[T.sub, { color: S.ink }]}>
            {look.tag.label}
          </Text>
        </View>
      ) : (
        <Text
          maxFontSizeMultiplier={1}
          numberOfLines={1}
          style={[T.sub, { color: look.subInk ?? S.pinkSoft, minHeight: 12 }]}
        >
          {look.sub ?? ''}
        </Text>
      )}
      {look.corner && look.corner.length > 0 ? (
        <Sway ms={1800} y={[0, -4]} rotate={[-6, 6]} style={styles.corner}>
          {look.corner.map((m) => (
            <View key={m} style={[styles.mini, { marginLeft: -6 }]}>
              <Face faces={faces} sid={m} size="xs" />
            </View>
          ))}
        </Sway>
      ) : null}
    </View>
  );
  return (
    <Enter delay={200 + index * 40} from={{ y: 24, scale: 0.85 }} style={{ flex: 1 }}>
      <Sway ms={1600} y={[0, -6]} rotate={[-1.5, 1.5]} run={!!look.lift}>
        {onPress ? (
          <Tap
            testID={`vampir-seat-${look.sid}`}
            accessibilityLabel={look.name}
            accessibilityState={{ selected: !!look.lift }}
            onPress={onPress}
          >
            {body}
          </Tap>
        ) : (
          <View testID={`vampir-seat-${look.sid}`} accessible accessibilityLabel={look.name}>
            {body}
          </View>
        )}
      </Sway>
    </Enter>
  );
}

// The cards in rows of four: as tall as the panel lets them, never taller than the design's.
export function SeatGrid({
  faces,
  looks,
  onChoose,
  height,
}: {
  faces: Faces;
  looks: readonly TileLook[];
  onChoose?: (sid: string) => void;
  height: number;
}) {
  const rows: TileLook[][] = [];
  for (let i = 0; i < looks.length; i += 4) rows.push(looks.slice(i, i + 4));
  const n = Math.max(rows.length, 1);
  const tile = Math.min(S.size.tileMax, (height - (n - 1) * S.size.tileRowGap) / n);
  return (
    <View style={{ gap: S.size.tileRowGap }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: S.size.tileGap }}>
          {[0, 1, 2, 3].map((c) => {
            const look = row[c];
            return look ? (
              <SeatTile
                key={look.sid}
                faces={faces}
                look={look}
                index={r * 4 + c}
                height={tile}
                onPress={onChoose ? () => onChoose(look.sid) : undefined}
              />
            ) : (
              <View key={c} style={{ flex: 1 }} />
            );
          })}
        </View>
      ))}
    </View>
  );
}

// A cartoon button: a flat fill, the ink edge and its hard drop; pressed, it sinks onto it.
export function StickerBtn({
  label,
  onPress,
  disabled,
  loading,
  tone = 'coral',
  light,
  testID,
  small,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  tone?: 'coral' | 'gold' | 'cream';
  light: SceneLight;
  testID?: string;
  small?: boolean;
}) {
  const off = disabled && !loading;
  const fill = off
    ? S.light[light].btnOff
    : tone === 'gold'
      ? S.gold
      : tone === 'cream'
        ? S.cream
        : S.coral;
  const ink = off ? S.light[light].btnOffInk : S.ink;
  const h = small ? 36 : S.size.btn;
  return (
    <Tap
      testID={testID}
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={{
        height: h,
        paddingHorizontal: small ? 14 : 18,
        borderRadius: h / 2,
        backgroundColor: fill,
        borderWidth: S.size.outline,
        borderColor: S.ink,
        boxShadow: `0 ${off ? 3 : small ? S.size.dropSmall : S.size.drop}px 0 ${S.ink}`,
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
}

// The foot's words where it has no button ("Gece geliyor").
export function FootWords({ children }: { children: string }) {
  return (
    <View style={{ height: S.size.btn, alignItems: 'center', justifyContent: 'center' }}>
      <Text
        maxFontSizeMultiplier={MAX_FONT}
        style={[T.btnSmall, { color: S.creamSoft, textAlign: 'center' }]}
      >
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hud: {
    position: 'absolute',
    left: S.size.side,
    right: S.size.side,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 3,
  },
  round: {
    width: S.size.hud,
    height: S.size.hud,
    borderRadius: S.size.hud / 2,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 ${S.size.dropSmall}px 0 ${S.ink}`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    height: S.size.pill,
    paddingHorizontal: 16,
    borderRadius: S.size.pill / 2,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 ${S.size.dropSmall}px 0 ${S.ink}`,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: 220,
  },
  words: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroFace: {
    width: S.size.hero,
    height: S.size.hero,
    borderRadius: S.size.hero / 2,
    overflow: 'hidden',
    borderWidth: S.size.outline,
    borderColor: S.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crossStamp: { position: 'absolute', right: -8, bottom: -6 },
  votesStamp: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: -10,
    height: 20,
    paddingHorizontal: 7,
    borderRadius: 10,
    backgroundColor: S.gold,
    borderWidth: 2,
    borderColor: S.ink,
    justifyContent: 'center',
  },
  tile: {
    borderTopLeftRadius: S.size.tileTop,
    borderTopRightRadius: S.size.tileTop,
    borderBottomLeftRadius: S.size.tileBottom,
    borderBottomRightRadius: S.size.tileBottom,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 6,
    gap: 2,
  },
  voters: {
    position: 'absolute',
    top: -11,
    left: 4,
    right: 4,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  mini: {
    width: S.size.mini,
    height: S.size.mini,
    marginHorizontal: -3,
    borderRadius: S.size.mini / 2,
    borderWidth: 2,
    borderColor: S.ink,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  more: { backgroundColor: S.cream },
  corner: { position: 'absolute', top: -10, right: -2, flexDirection: 'row' },
  tag: {
    height: 16,
    paddingHorizontal: 6,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: S.ink,
    justifyContent: 'center',
  },
  bubble: {
    height: 24,
    paddingHorizontal: 9,
    borderRadius: 12,
    backgroundColor: S.cream,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  bubbleDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: S.ink },
});
