import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import Reanimated, {
  Easing as ReEasing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { T } from '@/aura/kit';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { CARD_TOP, lookGround, lookStage, lookStand, STAND } from '@/theme/capsuleLook';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACING } from '@/theme/tokens';

import { BEAT, type Channel, type Move, sample } from './motion';
import { playerOn } from '@/components/capsulePlayer/NativeFx';
import { FxSvg, readFxAhead } from '@/components/FxSvg';
import { type SkiaKit, useSkiaKit, useWholeKit } from '@/components/skiaInside';
import {
  LOOK_WAIT_MS,
  lookPasses,
  stagePasses,
  TEXTURE_WAIT_MS,
  TILE_WAIT_MS,
} from '@/capsule/stageGate';
import {
  type ArtNeed,
  type CapsuleArt,
  useArt,
  useArtsReady,
  useArtsTextured,
} from '@/capsule/useArt';
import { createLru } from '@/lib/lru';
import type { FxInside, FxPlace } from '@/theme/capsuleFx';
import { useLabOff } from '@/lib/drawLab';
import { boxShadowParts } from '@/components/NativeShadow';

// The stage (v46 `.ced-fig` in `.ced-ring`): the circle (48) 6 in from the left, with CARD_TOP over
// it for what stands over the head (Alev saç, Ejder boynuzu: lookStage), the head free to rise
// over it.
const STAGE = { width: 60, height: 49 + CARD_TOP, circle: 48, left: 6, top: CARD_TOP } as const;
// The feet the capsule moves about (`.cp-b`: transform-origin 24px 48px), as a share of the stage's
// height (the stage's middle across).
const FEET_Y = (48 + STAGE.top) / STAGE.height;
// Standing out of its circle (`stand`: lookStand): the whole body, drawn STAND_SCALE of the
// circle's unit so that it is as tall as the circle with its head's room was, its feet on the
// circle's foot.
const STAND_SCALE = 0.84;
const STAND_FEET_Y = (STAND.feet + STAND.top) / STAND.height;
function standUnit(size: number): number {
  return (size / STAGE.circle) * STAND_SCALE;
}
const BUBBLE_MS = 340;

export type Play = { move: Move; key: number };

// lookStage's drawing for a look and a feeling, made once: the look shown and the ones read ahead are
// the same texts.
const pops = createLru<string>(32);
function popOf(look: string, feeling: string, stand = false): string {
  const key = `${stand ? 's' : 'c'}|${feeling}|${look}`;
  const hit = pops.get(key);
  if (hit !== undefined) return hit;
  const made = stand ? lookStand(look, feeling) : lookStage(look, feeling);
  pops.set(key, made);
  return made;
}

// The room the stage keeps over its circle for what stands over the head (a circle `size` across).
export function stageHeadroom(size: number): number {
  return (STAGE.top * size) / STAGE.circle;
}

// The figure's box for the circle's diameter `size`.
function figureOf(size: number, stand = false): { width: number; height: number } {
  if (stand) {
    const unit = standUnit(size);
    return { width: STAND.width * unit, height: STAND.height * unit };
  }
  const unit = size / STAGE.circle;
  return { width: STAGE.width * unit, height: STAGE.height * unit };
}

// Reads a look ahead, in idle time, as the stage will draw it (with no feeling, at the circle's
// diameter `size`; `moving` in FxMoves with motion; `prepare`: Skia's, when it draws), so that
// choosing it has nothing left to read (Kapsülünü süsle: the options next to the chosen one).
export function readStageAhead(
  look: string,
  size: number,
  moving: boolean,
  prepare?: (layer: FxInside, place: FxPlace) => void,
  still?: (xml: string, width: number, height: number) => void,
  stand = false,
): void {
  const { width, height } = figureOf(size, stand);
  readFxAhead(popOf(look, '', stand), width, height, moving, prepare, still);
}

// What the whole canvas needs to draw a look (with `feeling`'s face, '' for none) as the stage
// draws it (FxSkia.tsx → lookNeed: itself made in the queue, the list of its plans and pictures):
// read ahead by Süsle, waited for by the stage.
export function stageNeed(
  look: string,
  size: number,
  moving: boolean,
  needOf: SkiaKit['lookNeed'],
  feeling = '',
  stand = false,
): ArtNeed {
  const { width, height } = figureOf(size, stand);
  return needOf(popOf(look, feeling, stand), width, height, moving);
}

// The plans and pictures a look's need lists, once it is made.
export function neededBy(art: CapsuleArt | undefined): ArtNeed[] | null {
  return art?.kind === 'needs' ? art.needs : null;
}

// The capsule large in its circle (skall tuvali, KapsulSusle): a tap on it shows the next feeling
// (the face, a little move and the things around it, for a moment), the circle beats once. A part
// put on makes it jump, "Karıştır" wobble (the owner's call, 27 Ekim); the new look takes the old
// one's place at once, never fading in over it (the owner's report, 22 Kasım: two accessories
// showed mixed for a moment). The feeling's name rises in a bubble at the circle's top right. No motion with
// reduce motion: the face and the look still change.
export function CapsuleStage({
  look,
  feeling,
  play,
  beat,
  size,
  label,
  hint,
  onPress,
  testID,
  ring: ringWidth,
  ringColor,
  behind,
  warm = false,
  tiles = null,
  stand = false,
}: {
  look: string;
  // The feeling's id ('' for none) and its name in the bubble.
  feeling: { id: string; name: string; key: number } | null;
  play: Play | null;
  // Each new value beats the circle.
  beat: number;
  // The circle's diameter.
  size: number;
  label: string;
  // Over the circle until the first tap ("Kafama dokun").
  hint: string | null;
  onPress: () => void;
  testID?: string;
  // The surface ring around the circle (6 unless given), and its colour.
  ring?: number;
  // Drawn behind the disc, centred on it (Süsle's aura rings: they move and scale with it).
  behind?: ReactNode;
  ringColor?: string;
  // Skia's drawing context made ahead while Skia draws (FxSkia.tsx → SkiaWarm): after the screen's
  // slide in, before the first motion inside a clip needs it.
  warm?: boolean;
  // The strip's tiles on the screen for `look` (Kapsülünü süsle): a new look waits for them too, up
  // to TILE_WAIT_MS (capsule/stageGate.ts).
  tiles?: readonly ArtNeed[] | null;
  // Standing on its feet with no circle, ring or shadow round it (Süsle's wardrobe): its feet at
  // the foot of the box the circle had.
  stand?: boolean;
}) {
  const { colors, shape } = useTheme();
  const shadowOff = useLabOff('golge');
  const reduce = useReduceMotion();
  // The one choice of the Skia drawing (components/skiaInside.ts): undefined while it is off, and
  // then the drawing is the pictures' as it always was.
  const skia = useSkiaKit();
  const inside = skia?.painter;
  const Warm = warm ? skia?.Warm : undefined;
  // The whole capsule on one canvas while its switch is on (theme/capsuleSkia.ts → capsuleWholeOn).
  const wholeKit = useWholeKit();
  const whole = wholeKit?.Whole;
  const needOf = wholeKit?.lookNeed;
  const unit = size / STAGE.circle;
  const ring = ringWidth ?? SPACING[1.5];
  // The disc's soft shadow natively (NativeShadow.tsx): it beats on every change.
  const discShadow = boxShadowParts(shadowOff, shape.shadow.card, size / 2 + ring, true, ring);

  // While the whole canvas draws, a new look comes once its pictures are made (capsule/prepQueue.ts,
  // asked for first) or LOOK_WAIT_MS has passed: until then the look shown stays, and the move
  // starts with it.
  const [shownLook, setShownLook] = useState(look);
  const coming = look !== shownLook;
  const comingFeeling = feeling?.id ?? '';
  // What the look needs (read in the queue, never here), then its plans and pictures.
  const comingNeed = useMemo(
    () =>
      coming && needOf
        ? stageNeed(look, size, !reduce && !playerOn(), needOf, comingFeeling, stand)
        : null,
    [coming, needOf, look, size, reduce, comingFeeling, stand],
  );
  const comingList = useArt(comingNeed);
  const comingNeeds = neededBy(comingList);
  const comingMade = useArtsReady(comingNeeds);
  // A look whose list could not be made (its job threw: capsule/useArt.ts → made) is not waited
  // for: its canvas draws it the picture way.
  const comingFailed = comingList?.kind === 'none';
  const comingMadeAll = comingNeed === null || comingFailed || (comingNeeds !== null && comingMade);
  // Its pictures' copies on the GPU, waited for up to TEXTURE_WAIT_MS once they are made
  // (capsule/stageGate.ts → lookPasses).
  const comingTextured = useArtsTextured(coming && comingMadeAll ? comingNeeds : null);
  const [textureOverdueFor, setTextureOverdueFor] = useState<string | null>(null);
  useEffect(() => {
    if (!coming || !comingMadeAll) return undefined;
    const timer = setTimeout(() => setTextureOverdueFor(look), TEXTURE_WAIT_MS);
    return () => clearTimeout(timer);
  }, [coming, comingMadeAll, look]);
  const comingReady = lookPasses(comingMadeAll, comingTextured, textureOverdueFor === look);
  // The tiles on the screen, asked for in the same turn as the look's pictures (first).
  const tilesReady = useArtsReady(coming && needOf ? tiles : null);
  const [overdueFor, setOverdueFor] = useState<string | null>(null);
  const [lookOverdueFor, setLookOverdueFor] = useState<string | null>(null);
  useEffect(() => {
    if (!coming) return undefined;
    const tiles = setTimeout(() => setOverdueFor(look), TILE_WAIT_MS);
    const own = setTimeout(() => setLookOverdueFor(look), LOOK_WAIT_MS);
    return () => {
      clearTimeout(tiles);
      clearTimeout(own);
    };
  }, [coming, look]);
  const waiting =
    coming && !stagePasses(comingReady, tilesReady, overdueFor === look, lookOverdueFor === look);
  if (coming && !waiting) {
    setShownLook(look);
    setOverdueFor(null);
    setLookOverdueFor(null);
    setTextureOverdueFor(null);
  }
  const [shownPlay, setShownPlay] = useState(play);
  if (!waiting && play !== shownPlay) setShownPlay(play);
  // The move playing (0 → 1 over its length), about the feet: the pivot is set by moving there and
  // back, since transformOrigin did not hold on Android.
  const t = useSharedValue(1);
  const curves = useMemo(() => {
    if (!shownPlay) return null;
    const of = (c: Channel) => sample(shownPlay.move, c, stand ? standUnit(size) : unit);
    return { tx: of('tx'), ty: of('ty'), rot: of('rot'), sx: of('sx'), sy: of('sy') };
  }, [shownPlay, unit, stand, size]);
  useEffect(() => {
    if (!shownPlay || reduce) return;
    t.set(0);
    t.set(withTiming(1, { duration: shownPlay.move.ms, easing: ReEasing.linear }));
  }, [shownPlay, reduce, t]);
  const pivot = stand
    ? (STAND_FEET_Y - 0.5) * STAND.height * standUnit(size)
    : (FEET_Y - 0.5) * STAGE.height * unit;
  const moveStyle = useAnimatedStyle(() => {
    if (!curves) return {};
    const v = (c: { inputRange: number[]; outputRange: number[] }) =>
      interpolate(t.value, c.inputRange, c.outputRange, Extrapolation.CLAMP);
    return {
      transform: [
        { translateY: pivot },
        { translateX: v(curves.tx) },
        { translateY: v(curves.ty) },
        { rotate: `${v(curves.rot)}deg` },
        { scaleX: v(curves.sx) },
        { scaleY: v(curves.sy) },
        { translateY: -pivot },
      ],
    };
  });

  // The circle's beat.
  const beating = useSharedValue(1);
  const beatCurve = useMemo(() => sample(BEAT, 'sx'), []);
  useEffect(() => {
    if (beat === 0 || reduce) return;
    beating.set(0);
    beating.set(withTiming(1, { duration: BEAT.ms, easing: ReEasing.linear }));
  }, [beat, reduce, beating]);
  const beatStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: interpolate(
          beating.value,
          beatCurve.inputRange,
          beatCurve.outputRange,
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));

  const xml = useMemo(
    () => popOf(shownLook, feeling?.id ?? '', stand),
    [shownLook, feeling?.id, stand],
  );
  const box = size + ring * 2;
  const stood = figureOf(size, true);
  const figure = stand
    ? {
        position: 'absolute' as const,
        left: (box - stood.width) / 2,
        top: box - STAND_FEET_Y * stood.height,
        ...stood,
      }
    : {
        position: 'absolute' as const,
        left: -STAGE.left * unit,
        top: -STAGE.top * unit,
        ...figureOf(size),
      };

  const draw = (text: string) => (
    <FxSvg
      xml={text}
      width={figure.width}
      height={figure.height}
      {...(inside ? { inside } : null)}
      {...(whole ? { whole } : null)}
      steady
    />
  );

  return (
    <View style={{ paddingTop: STAGE.top * unit, alignItems: 'center' }}>
      {Warm ? <Warm /> : null}
      <View style={{ width: size + ring * 2 }}>
        {behind ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: ring + size / 2,
              height: 0,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {behind}
          </View>
        ) : null}
        <Pressable
          testID={testID}
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onPress}
        >
          <Reanimated.View
            style={[
              stand
                ? { width: box, height: box }
                : {
                    width: box,
                    height: box,
                    borderRadius: shape.radius.pill,
                    borderWidth: ring,
                    borderColor: ringColor ?? colors.surface,
                    backgroundColor: lookGround(shownLook),
                    boxShadow: discShadow.boxShadow,
                  },
              beatStyle,
            ]}
          >
            {stand ? null : discShadow.node}
            <Reanimated.View style={[figure, moveStyle]}>{draw(xml)}</Reanimated.View>
          </Reanimated.View>
        </Pressable>
        {feeling ? (
          <Bubble key={feeling.key} text={feeling.name} reduce={reduce} top={-STAGE.top * unit} />
        ) : hint ? (
          <Bubble text={hint} reduce top={-STAGE.top * unit} />
        ) : null}
      </View>
    </View>
  );
}

// v46 `.ced-bub` (left 74% of the circle, at the stage's top): a white bubble at the circle's top
// right, its tail at the bottom left; it pops in
// (scale .5 → 1, .34s cubic-bezier(.34,1.56,.64,1)).
function Bubble({ text, reduce, top }: { text: string; reduce: boolean; top: number }) {
  const { colors, shape } = useTheme();
  // Its soft shadow natively (NativeShadow.tsx): the bubble pops in.
  const shadow = boxShadowParts(useLabOff('golge'), shape.shadow.sheet, [
    shape.radius.lg,
    shape.radius.lg,
    shape.radius.lg,
    SPACING[1],
  ]);
  const [shown] = useState(() => new Animated.Value(reduce ? 1 : 0));
  useEffect(() => {
    if (reduce) return undefined;
    const anim = Animated.timing(shown, {
      toValue: 1,
      duration: BUBBLE_MS,
      easing: Easing.bezier(0.34, 1.56, 0.64, 1),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [reduce, shown]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top,
        left: '74%',
        paddingHorizontal: SPACING[3],
        paddingVertical: SPACING[1.5],
        borderRadius: shape.radius.lg,
        borderBottomLeftRadius: SPACING[1],
        backgroundColor: colors.surface,
        boxShadow: shadow.boxShadow,
        opacity: shown.interpolate({
          inputRange: [0, 1],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        }),
        transformOrigin: '0% 100%',
        transform: [
          { scale: shown.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) },
          { translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [SPACING[1.5], 0] }) },
        ],
      }}
    >
      {shadow.node}
      <T v="fine" ink>
        {text}
      </T>
    </Animated.View>
  );
}
