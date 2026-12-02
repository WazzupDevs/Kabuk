import { type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Btn, Round } from '@/aura/kit';
import { Screen } from '@/components/Screen';
import { SignupScene, useSceneScale } from '@/components/SignupScene';
import { tr } from '@/i18n/tr';
import { SIGNUP_STEPS, SIGNUP_TOTAL, type SignupStep as Step, stepNumber } from '@/lib/signupSteps';
import { SIGNUP, SIGNUP_TYPE } from '@/theme/signup';
import {
  SCENE_CARD,
  SCENE_CUT,
  SCENE_DEVICE,
  SCENE_PHONE,
  SCENE_LAYOUT,
  type SceneLayout,
  type SceneStep,
  type SignupSceneKey,
} from '@/theme/signupScene';
import { SPACING } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

import { ErrorLine } from './ErrorLine';
import { SIGNUP_FONT_SCALE, useSignupLook } from './look';

type Action = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
};

type Props = {
  // The step this screen is (its bar and "n/7"); none for a one-time question outside sign-up
  // (the gender gate, new consents, under 18).
  step?: Step;
  // The step's scene and where its part lies in it (theme/signupScene.ts).
  scene: SignupSceneKey;
  layout: SceneStep;
  // Drawn over the scene in its coordinates (the name on the neon sign, the age on the cake).
  sceneLayer?: ReactNode;
  title: string;
  // The line under the title (`.kd`); a node where a part of it is a link (the code's number).
  body?: ReactNode;
  onBack?: () => void;
  action: Action;
  // The quiet button under the main one (KayitFoto's "Fotoğrafsız bitir").
  secondary?: Action;
  // The step's own foot in place of the buttons (Fotoğraf's shutter).
  foot?: ReactNode;
  // A line at the foot, over the buttons (KayitOnay `.nt2`).
  footnote?: string;
  // An error the step shows under its fields.
  error?: string | null;
  children?: ReactNode;
  testID?: string;
};

// The top row's own height under the safe area (Screen: the bar's top room, the row, 4 under it).
const ROW_FOOT = SIGNUP.barTop + SIGNUP.topRow + SPACING[1];

// One sign-up step (kayıt tuvali, KayitProto; the owner's approval, 1 Aralık): the step's scene edge
// to edge behind it, cut under the top row (the round back button, the seven-part step bar and
// "n/7"); the title, the line under it and the step's fields lie on a thing in the scene (a paper, a
// name card, a phone's screen) or on its ground; the buttons at the foot rise with the keyboard. The
// bar is decoration: a screen reader hears "Adım 2/7".
export function SignupStep({
  step,
  scene,
  layout,
  sceneLayer,
  title,
  body,
  onBack,
  action,
  secondary,
  foot: ownFoot,
  footnote,
  error,
  children,
  testID,
}: Props) {
  const look = useSignupLook();
  const { scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const s = useSceneScale();
  const place: SceneLayout = SCENE_LAYOUT[layout];
  const n = step ? stepNumber(step) : 0;
  const topRow = !!step || !!onBack;
  const rowFoot = insets.top + (topRow ? ROW_FOOT : SIGNUP.contentTopBare);
  const device = place.holder === 'device' ? place.device : undefined;

  // Where the step's part starts: the thing's top in the scene, below the top row.
  const partTop = device
    ? place.at * s + SCENE_DEVICE.frame + SCENE_DEVICE.notchTop
    : place.titleOnScene
      ? rowFoot + SIGNUP.contentTop
      : place.at * s + (place.holder === 'ground' ? 0 : SPACING[6]);
  const padTop = Math.max(SIGNUP.contentTop, partTop - rowFoot);
  // A phone's screen: the step's part and buttons inside its frame.
  const inset = device
    ? {
        marginLeft: device.left * s + SCENE_DEVICE.frame + SCENE_DEVICE.pad - SIGNUP.side,
        marginRight: device.right * s + SCENE_DEVICE.frame + SCENE_DEVICE.pad - SIGNUP.side,
      }
    : null;

  const top = topRow ? (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: SIGNUP.rowGap,
        minHeight: SIGNUP.topRow,
        paddingRight: SIGNUP.side - SIGNUP.barSide,
      }}
    >
      {onBack ? <Round icon="back" label={tr.common.back} onPress={onBack} /> : null}
      {step ? (
        <>
          <View
            accessible
            accessibilityLabel={tr.signup.stepLabel(n, SIGNUP_TOTAL)}
            style={{ flex: 1, flexDirection: 'row', gap: SIGNUP.step.gap }}
          >
            {SIGNUP_STEPS.map((st, i) => (
              <View
                key={st}
                style={{
                  flex: 1,
                  height: SIGNUP.step.height,
                  borderRadius: SIGNUP.step.radius,
                  backgroundColor: i < n ? look.stepDone : look.stepTrack,
                }}
              />
            ))}
          </View>
          <Text
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            maxFontSizeMultiplier={SIGNUP_FONT_SCALE}
            style={[SIGNUP_TYPE.stepCount, { color: look.muted }]}
          >
            {`${n}/${SIGNUP_TOTAL}`}
          </Text>
        </>
      ) : null}
    </View>
  ) : undefined;

  const buttons = ownFoot ?? (
    <>
      {footnote ? (
        <Text
          maxFontSizeMultiplier={SIGNUP_FONT_SCALE}
          style={[SIGNUP_TYPE.foot, { color: look.muted, textAlign: 'center' }]}
        >
          {footnote}
        </Text>
      ) : null}
      <Btn
        block
        testID={action.testID}
        label={action.label}
        onPress={action.onPress}
        disabled={action.disabled}
        loading={action.loading}
      />
      {secondary ? (
        <Btn
          block
          variant="ghost"
          testID={secondary.testID}
          label={secondary.label}
          onPress={secondary.onPress}
          disabled={secondary.disabled}
          loading={secondary.loading}
        />
      ) : null}
    </>
  );
  const foot = inset ? (
    <View style={[inset, { gap: SIGNUP.footGap, marginBottom: SCENE_DEVICE.pad }]}>{buttons}</View>
  ) : (
    buttons
  );

  const heading = (
    <Text
      accessibilityRole="header"
      maxFontSizeMultiplier={SIGNUP_FONT_SCALE}
      style={[
        device ? SIGNUP_TYPE.titleSmall : SIGNUP_TYPE.title,
        { color: look.ink, maxWidth: place.titleWidth ? place.titleWidth * s : undefined },
      ]}
    >
      {title}
    </Text>
  );
  const line = body ? (
    <Text
      maxFontSizeMultiplier={SIGNUP_FONT_SCALE}
      style={[SIGNUP_TYPE.body, { color: look.muted, marginTop: SIGNUP.titleGap }]}
    >
      {body}
    </Text>
  ) : null;
  const rest = (
    <>
      {children}
      {error ? <ErrorLine text={error} /> : null}
    </>
  );

  let part: ReactNode;
  if (place.holder === 'paper' || place.holder === 'pin') {
    // The doorman's paper (a clip on it) or the name card (a pin on it): the app's card.
    part = (
      <View
        style={{
          backgroundColor: scheme === 'dark' ? CARD.dark : CARD.light,
          borderRadius: CARD.radius,
          paddingHorizontal: CARD.padX,
          paddingTop: CARD.padTop,
          paddingBottom: CARD.padBottom,
          boxShadow: scheme === 'dark' ? undefined : CARD.shadow,
        }}
      >
        {place.holder === 'paper' ? (
          <View style={{ position: 'absolute', top: -CARD.clip.h / 2, alignSelf: 'center' }}>
            <View
              style={{
                width: CARD.clip.w,
                height: CARD.clip.h,
                borderRadius: CARD.clip.radius,
                backgroundColor: look.ink,
              }}
            />
          </View>
        ) : (
          <View
            style={{
              position: 'absolute',
              top: -CARD.pin / 2,
              alignSelf: 'center',
              width: CARD.pin,
              height: CARD.pin,
              borderRadius: CARD.pin / 2,
              backgroundColor: CARD.pinColour,
            }}
          />
        )}
        {heading}
        {line}
        {rest}
      </View>
    );
  } else if (place.titleOnScene) {
    // The title under the top row, over the scene; the fields at the thing's height (the calendar,
    // the tickets, the camera's line).
    part = (
      <>
        {heading}
        <View style={{ marginTop: Math.max(SPACING[4], place.at * s - partTop - TITLE_LINE) }}>
          {line}
          {rest}
        </View>
      </>
    );
  } else {
    part = (
      <View style={inset ?? undefined}>
        {heading}
        {line}
        {rest}
      </View>
    );
  }

  return (
    <Screen
      plain
      top={top}
      footer={foot}
      side={SIGNUP.side}
      barSide={SIGNUP.barSide}
      barTop={SIGNUP.barTop}
      padTop={padTop}
      backdrop={
        <>
          <SignupScene scene={scene} cut={rowFoot + SCENE_CUT.gap}>
            {sceneLayer}
          </SignupScene>
          {device ? <Device device={device} top={place.at * s} bottom={insets.bottom} /> : null}
        </>
      }
    >
      <View testID={testID} collapsable={false} style={{ flexGrow: 1 }}>
        {part}
      </View>
    </Screen>
  );
}

// A phone in the scene (KayitProto: the buddy's phone, the lock screen): its frame and screen, the
// step's part laid on the screen.
function Device({
  device,
  top,
  bottom,
}: {
  device: { left: number; right: number };
  top: number;
  bottom: number;
}) {
  const s = useSceneScale();
  const { scheme } = useTheme();
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: device.left * s,
        right: device.right * s,
        top,
        bottom: bottom + SPACING[2],
        borderRadius: SCENE_DEVICE.radius,
        padding: SCENE_DEVICE.frame,
        backgroundColor: scheme === 'dark' ? DEVICE.frameDark : DEVICE.frame,
        boxShadow: DEVICE.shadow,
      }}
    >
      <View
        style={{
          flex: 1,
          borderRadius: SCENE_DEVICE.screenRadius,
          backgroundColor: scheme === 'dark' ? DEVICE.screenDark : DEVICE.screen,
          alignItems: 'center',
        }}
      >
        <View
          style={{
            marginTop: DEVICE.notch.top,
            width: DEVICE.notch.w,
            height: DEVICE.notch.h,
            borderRadius: DEVICE.notch.h / 2,
            backgroundColor: scheme === 'dark' ? DEVICE.frameDark : DEVICE.frame,
          }}
        />
      </View>
    </View>
  );
}

// The title's own line (SIGNUP_TYPE.title).
const TITLE_LINE = SIGNUP_TYPE.title.lineHeight;
const CARD = SCENE_CARD;
const DEVICE = SCENE_PHONE;
