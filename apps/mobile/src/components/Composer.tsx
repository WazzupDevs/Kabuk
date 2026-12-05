import { forwardRef, type ReactNode, useEffect, useRef, useState } from 'react';
import { Pressable, Text as RNText, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  LayoutAnimationConfig,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { tr } from '@/i18n/tr';
import { haptic, noteTyping } from '@/lib/haptics';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { CapIcon, type CapIconName } from '@/aura/CapIcon';
import { useKit } from '@/aura/kit';
import { MOTION } from '@/theme/aura';
import { KIT, KIT_TYPE } from '@/theme/auraKit';
import { CHAT_LOOK } from '@/theme/chatLook';
import { DM } from '@/theme/dm';
import { gradientStyle } from '@/theme/gradient';
import { typeStyle, useTheme } from '@/theme/ThemeProvider';
import { VENUE } from '@/theme/venue';
import { ICON, SPACING, TOUCH } from '@/theme/tokens';
import { useLabOff } from '@/lib/drawLab';

import type { ChatQuote } from './ChatBubble';
import { useChatEnd } from './ChatScreen';
import { useChatKind } from './chatKind';
import { IconButton } from './IconButton';
import { usePressScale } from './motion';
import { Text } from './Text';
import { Loader } from './Loader';
import { boxShadowParts, shadowParts } from './NativeShadow';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  maxLength: number;
  onSend: () => void;
  // The send button's name for screen readers and tests ("Gönder").
  sendLabel: string;
  sendDisabled?: boolean;
  sending?: boolean;
  // A compact row over the field: the venue chat's "Profilimle yaz" switch.
  above?: ReactNode;
  // Aşama 8 · Saha: the message being answered, as a strip over the field, with a ×.
  replyTo?: ChatQuote;
  onCancelReply?: () => void;
  inputTestID?: string;
  sendTestID?: string;
  // iskelet.md → 5.5 (the DM): one capsule, the send button inside it at the right, shown only
  // once there is something to send.
  capsule?: boolean;
  // Inside a card (Mekan's venue chat card, iskelet.md → 5.11): the capsule without the bar's own
  // padding round it.
  flush?: boolean;
  // The DM's message edit (docs/SPEC_V4.md §4.X): the send button turns into a tick and the stream
  // does not follow the press.
  editing?: boolean;
};

// The message bar of a chat screen (v45: .dbar): it floats at the bottom over the chat's wallpaper, a
// raised pill field and a round send button, both on a soft shadow; the button fills with the accent
// once there is something to send. Over a chat's stream the field and the button are the tab bar's
// liquid glass (the owner's call, 27 Ekim); a sent message flies off with the arrow.
// The field and the send button 44, as the bar's rounds (the owner's call, 2 Kasım, 13.2).
const SIZE = KIT.size.composerField;
const SEND = KIT.size.composerSend;
// The arrow's flight: out to the right, then back in from the left.
const FLY_OUT_MS = 150;
const FLY_IN_MS = 230;
export const Composer = forwardRef<TextInput, Props>(function Composer(
  {
    value,
    onChangeText,
    placeholder,
    maxLength,
    onSend,
    sendLabel,
    sendDisabled,
    sending,
    above,
    replyTo,
    onCancelReply,
    inputTestID,
    sendTestID,
    capsule,
    flush,
    editing,
  },
  ref,
) {
  if (capsule) {
    return (
      <CapsuleBar
        flush={flush}
        editing={editing}
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        maxLength={maxLength}
        onSend={onSend}
        sendLabel={sendLabel}
        sendDisabled={sendDisabled}
        sending={sending}
        above={above}
        replyTo={replyTo}
        onCancelReply={onCancelReply}
        inputTestID={inputTestID}
        sendTestID={sendTestID}
      />
    );
  }
  return (
    <PillBar
      ref={ref}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      maxLength={maxLength}
      onSend={onSend}
      sendLabel={sendLabel}
      sendDisabled={sendDisabled}
      sending={sending}
      above={above}
      replyTo={replyTo}
      onCancelReply={onCancelReply}
      inputTestID={inputTestID}
      sendTestID={sendTestID}
    />
  );
});

type BarProps = Omit<Props, 'capsule' | 'flush'>;

// The field and the round send button beside it (the masa, venue and district chats).
const PillBar = forwardRef<TextInput, BarProps>(function PillBar(
  {
    value,
    onChangeText,
    placeholder,
    maxLength,
    onSend,
    sendLabel,
    sendDisabled,
    sending,
    above,
    replyTo,
    onCancelReply,
    inputTestID,
    sendTestID,
  },
  ref,
) {
  const theme = useTheme();
  const { colors, shape } = theme;
  const k = useKit();
  // The field's and the send button's soft shadows natively (NativeShadow.tsx).
  const shadowOff = useLabOff('golge');
  const fieldShadow = shadowParts(
    shadowOff,
    CHAT_LOOK.composer[k.scheme].shadow || undefined,
    CHAT_LOOK.composer[k.scheme].inset || undefined,
    SIZE / 2,
    true,
    KIT.size.edge,
  );
  const sendShadow = shadowParts(
    shadowOff,
    DM[k.scheme].sendShadow || undefined,
    undefined,
    SEND / 2,
  );
  const pressScale = usePressScale();
  const inactive = sendDisabled || sending;
  // Nothing to send (U25 `.send.off`); while sending it keeps its colour and shows the loader.
  const off = !!sendDisabled && !sending;
  const followEnd = useChatEnd();
  const [flights, setFlights] = useState(0);
  return (
    <View
      style={{
        // skall tuvali (skall.css → `.composer`): 8 16 18.
        paddingHorizontal: shape.screenPadding,
        paddingTop: above ? SPACING[1] : SPACING[2],
        paddingBottom: SPACING[4] + SPACING[0.5],
        gap: SPACING[1.5],
      }}
    >
      {above}
      {replyTo ? <ReplyStrip quote={replyTo} onCancel={onCancelReply} /> : null}
      <View className="flex-row items-end gap-2">
        <View
          className="flex-1 justify-center"
          style={{
            // skall tuvali (skall.css → `.composer`): the field on the float shadow, the round
            // send button beside it.
            // docs/design/aura → Dm (`.glass.field`): 54 high, round, frosted.
            minHeight: SIZE,
            borderRadius: SIZE / 2,
            // A still surface, not live glass: the message passing under it bent its colour into
            // the field (the owner's call, 2 Kasım, 13.3; every chat, 13.5).
            // In the light theme a solid white: the half-clear glass let the wallpaper's picture
            // through under the words (audit M15-20).
            ...gradientStyle(CHAT_LOOK.composer[k.scheme].fill),
            borderWidth: KIT.size.edge,
            borderColor: CHAT_LOOK.composer[k.scheme].edge,
            boxShadow: fieldShadow.boxShadow,
            paddingHorizontal: KIT.size.fieldPadX,
          }}
        >
          {fieldShadow.node}
          <TextInput
            ref={ref}
            testID={inputTestID}
            value={value}
            onChangeText={(text) => {
              // No touch while the person types (K-30).
              noteTyping();
              onChangeText(text);
            }}
            accessibilityLabel={placeholder}
            selectionColor={colors.accent}
            maxLength={maxLength}
            multiline
            // The canvas's field type (skall.css → `.field`: 14/20, 600). Android's extra font
            // padding would sit the line low in the pill.
            style={[
              typeStyle(theme, 'body'),
              {
                color: colors.text,
                paddingVertical: SPACING[2.5],
                // The hint drawn over it starts at the field's edge: so does the text.
                paddingHorizontal: 0,
                maxHeight: SPACING[16] * 2,
                includeFontPadding: false,
                textAlignVertical: 'center',
              },
            ]}
          />
          {/* The hint is drawn by the app, in the app's type: Android drew the field's own hint in
              another face (the owner's report, 27 Ekim). */}
          {value.length === 0 ? (
            <View
              pointerEvents="none"
              className="absolute inset-0 justify-center"
              style={{ paddingHorizontal: KIT.size.fieldPadX }}
            >
              <Text variant="body" color={colors.placeholder}>
                {placeholder}
              </Text>
            </View>
          ) : null}
        </View>
        <Pressable
          testID={sendTestID}
          accessibilityRole="button"
          accessibilityLabel={sendLabel}
          accessibilityState={{ disabled: !!inactive, busy: !!sending }}
          disabled={inactive}
          onPress={() => {
            haptic('sent');
            setFlights((n) => n + 1);
            onSend();
            // The stream goes to its end with the message (every chat).
            followEnd?.();
          }}
        >
          {({ pressed }) => (
            <View
              style={[
                {
                  width: SEND,
                  height: SEND,
                  borderRadius: SEND / 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  // docs/design/aura → Dm (`.send`): the ink's round button; with nothing to send
                  // passive (U25, `.send.off`; the owner's call, 2 Kasım, rapor §12.2).
                  backgroundColor: off ? DM[k.scheme].sendOff : DM[k.scheme].send,
                  boxShadow: off ? undefined : sendShadow.boxShadow,
                },
                pressScale(pressed),
              ]}
            >
              {off ? null : sendShadow.node}
              {sending ? (
                <Loader kind="meet" size={ICON.lg} delay={0} />
              ) : (
                <FlyingArrow flights={flights} off={off} />
              )}
            </View>
          )}
        </Pressable>
      </View>
    </View>
  );
});

// iskelet.md → 5.5: the DM's message bar is one glass capsule (52), the field filling it and the
// send button inside it at the right, a 38 green round with a white arrow up. With nothing to send
// it is not there; once there is, it grows from 0.4 to 1 on springs.pop (at once with reduce
// motion). A still surface as the pill field (the message passing under it would bend its colour).
const CAPSULE = KIT.size.composerCapsule;
const SEND_IN = KIT.size.composerSendIn;
const SEND_INSET = KIT.size.composerSendInset;

const CapsuleBar = forwardRef<TextInput, BarProps & { flush?: boolean }>(function CapsuleBar(
  {
    flush,
    value,
    onChangeText,
    placeholder,
    maxLength,
    onSend,
    sendLabel,
    sendDisabled,
    sending,
    above,
    replyTo,
    onCancelReply,
    inputTestID,
    sendTestID,
    editing,
  },
  ref,
) {
  const theme = useTheme();
  const { colors } = theme;
  const k = useKit();
  // The DM's bar (tuval Dm, theme/dm.ts): 14 from the sides, the glass 78 % white with its top light
  // and shadow, the words 16/500 20 in, the hint in its own grey. In Mekan's card (`flush`) as it
  // was.
  const dm = !flush;
  // The group chats' field (yeni arayüz tuvali, MekanSohbet, MasaSohbet, SemtSohbet `.fld`): a plain
  // white (dark: the surface) instead of the glass.
  const kind = useChatKind();
  // One composer in every chat (the owner's call, 19 Kasım): the plain fill, the send always there.
  const look = CHAT_LOOK.composer[k.scheme];
  // In Mekan's card (`flush`, tuval Mekan, theme/venue.ts): a sunk green field 44 high, no edge and
  // no shadow, the words 14/600 16 in, the send round 36 always there, 6 from the right.
  const card = VENUE.chat.field;
  const cardLook = VENUE[k.scheme];
  const height = flush ? card.height : CAPSULE;
  const shadowOff = useLabOff('golge');
  const capsuleShadow = shadowParts(
    shadowOff,
    flush ? undefined : look.shadow || undefined,
    flush ? undefined : look.inset || undefined,
    height / 2,
    true,
    KIT.size.edge,
  );
  const followEnd = useChatEnd();
  // The send always there in the group chats (MekanSohbet, MasaSohbet, SemtSohbet `.snd`), the
  // disabled grey with nothing to send. The DM's (DmSohbet, DmKlavye `.cmp`): none with nothing to
  // send, the field across the bar; 52 in the ink once there is something, grown in. An edit keeps
  // its tick (DmDuzenle), grey while the words are unchanged.
  const always = true;
  const dmBar = kind === 'dm' && !flush;
  const dmOff = dmBar && !!editing && !!sendDisabled && !sending;
  const dmHidden = false;
  const shown = true;
  const padLeft = dm ? DM.composer.padLeft : card.padLeft;
  const send = flush ? card.send : SEND_IN;
  const sendRight = flush ? card.padRight : SEND_INSET;
  const sendBottom = flush ? (card.height - card.send) / 2 : SEND_INSET;
  const sendButton = (
    <SendIn
      dm={dm}
      side={dm ? DM.composer.send : send}
      shown={shown}
      sending={!!sending}
      disabled={!!sendDisabled || !!sending}
      off={(always && !flush && !!sendDisabled && !sending) || dmOff}
      steady={!dmBar}
      label={sendLabel}
      testID={sendTestID}
      confirm={editing}
      onPress={() => {
        haptic('sent');
        onSend();
        // The stream goes to its end with the message (every chat); an edit leaves it be.
        if (!editing) followEnd?.();
      }}
    />
  );
  return (
    <View
      style={{
        paddingHorizontal: flush ? 0 : DM.composer.side,
        paddingTop: flush ? 0 : above ? SPACING[1] : SPACING[2],
        // DmSohbet `.cmp`: 46 over the board's foot, its 34 the system's (ChatScreen pads that).
        paddingBottom: flush ? 0 : dmBar ? DM.composer.bottom : SPACING[4] + SPACING[0.5],
        gap: dm ? DM.composer.gap : SPACING[1.5],
      }}
    >
      {above}
      {replyTo ? (
        dm ? (
          // Yeni arayüz tuvali, DmYanit `.eb`: the edit's strip, for the answered message.
          <DmStrip
            testID="reply-strip"
            icon="reply"
            title={tr.chat.replyingTo(replyTo.name)}
            text={replyTo.text}
            closeLabel={tr.chat.cancelReply}
            closeTestID="reply-cancel"
            onClose={onCancelReply}
          />
        ) : (
          <ReplyStrip quote={replyTo} onCancel={onCancelReply} />
        )
      ) : null}
      {/* DmBos, DmKlavye `.cmp`: the field and the send beside it, 8 apart, in the field's
          middle while it is one line. */}
      <View
        style={
          dm
            ? {
                flexDirection: 'row',
                alignItems: 'flex-end',
                gap: DM.composer.gap,
              }
            : null
        }
      >
        <View
          style={{
            flex: dm ? 1 : undefined,
            minHeight: height,
            borderRadius: height / 2,
            justifyContent: 'center',
            ...(dm ? gradientStyle(look.fill) : { backgroundColor: cardLook.field }),
            borderWidth: dm ? KIT.size.edge : 0,
            borderColor: dm ? look.edge : undefined,
            boxShadow: capsuleShadow.boxShadow,
            paddingLeft: padLeft,
            // The words stop short of the send button's place, shown or not.
            paddingRight: dm ? padLeft : send + 2 * sendRight,
          }}
        >
          {capsuleShadow.node}
          <TextInput
            ref={ref}
            testID={inputTestID}
            value={value}
            onChangeText={(text) => {
              // No touch while the person types (K-30).
              noteTyping();
              onChangeText(text);
            }}
            accessibilityLabel={placeholder}
            selectionColor={colors.accent}
            maxLength={maxLength}
            multiline
            style={[
              dm ? KIT_TYPE.msgDm : KIT_TYPE.chatField,
              {
                color: colors.text,
                paddingVertical: dm
                  ? (CAPSULE - (KIT_TYPE.msgDm.lineHeight ?? 0)) / 2
                  : (card.height - FIELD_LINE) / 2,
                paddingHorizontal: 0,
                maxHeight: SPACING[16] * 2,
                includeFontPadding: false,
                textAlignVertical: 'center',
              },
            ]}
          />
          {value.length === 0 ? (
            <View
              pointerEvents="none"
              className="absolute inset-0 justify-center"
              style={{ paddingLeft: padLeft }}
            >
              <RNText
                numberOfLines={dm ? undefined : 2}
                adjustsFontSizeToFit={!dm}
                style={
                  dm
                    ? [KIT_TYPE.msgDm, { color: DM[k.scheme].hint }]
                    : [KIT_TYPE.chatField, { color: cardLook.hint }]
                }
              >
                {placeholder}
              </RNText>
            </View>
          ) : null}
          {dm ? null : (
            <View style={{ position: 'absolute', right: sendRight, bottom: sendBottom }}>
              {sendButton}
            </View>
          )}
        </View>
        {dm && !dmHidden ? (
          <View style={{ height: height, justifyContent: 'center' }}>{sendButton}</View>
        ) : null}
      </View>
    </View>
  );
});

// The strip over the DM's message bar (yeni arayüz tuvali, DmYanit and DmDuzenle `.eb`): a glass
// strip 20 round, its icon (20) in the ink, the title (13/700) over one line of the message
// (13/500, muted), a × (36) at the right.
function DmStrip({
  icon,
  title,
  text,
  closeLabel,
  closeTestID,
  onClose,
  testID,
}: {
  icon: CapIconName;
  title: string;
  text: string;
  closeLabel: string;
  closeTestID: string;
  onClose?: () => void;
  testID: string;
}) {
  const { c, scheme } = useKit();
  const look = DM[scheme].strip;
  const S = DM.strip;
  const shadow = shadowParts(
    useLabOff('golge'),
    look.shadow || undefined,
    look.inset || undefined,
    S.radius,
    true,
    KIT.size.edge,
  );
  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: S.gap,
        paddingLeft: S.padLeft,
        paddingRight: S.padRight,
        paddingVertical: S.padY,
        borderRadius: S.radius,
        ...gradientStyle(look.fill),
        borderWidth: KIT.size.edge,
        borderColor: look.edge,
        boxShadow: shadow.boxShadow,
      }}
    >
      {shadow.node}
      <CapIcon name={icon} color={c.ink} soft={1} size={S.icon} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <RNText style={[KIT_TYPE.stripTitle, { color: c.ink }]}>{title}</RNText>
        {/* An excerpt of the message: one line. */}
        <RNText style={[KIT_TYPE.stripText, { color: DM[scheme].stripMuted }]} numberOfLines={1}>
          {text}
        </RNText>
      </View>
      {onClose ? (
        <Pressable
          testID={closeTestID}
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          hitSlop={(TOUCH.min - S.close) / 2}
          style={{
            width: S.close,
            height: S.close,
            borderRadius: S.close / 2,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <CapIcon name="close" color={DM[scheme].stripMuted} soft={1} size={S.x} />
        </Pressable>
      ) : null}
    </View>
  );
}

// The capsule's send button: hidden while there is nothing to send, grown on springs.pop when
// there is.
function SendIn({
  dm,
  side,
  shown,
  sending,
  disabled,
  off = false,
  steady = false,
  label,
  testID,
  confirm,
  onPress,
}: {
  // The DM's (tuval Dm): the paper plane 22. Otherwise Mekan's card's (tuval Mekan): the arrow 16.
  dm: boolean;
  side: number;
  shown: boolean;
  sending: boolean;
  disabled: boolean;
  // Shown with nothing to send: the disabled grey and its ink (`.snd`: --disabled, --on-disabled).
  off?: boolean;
  // Always there (the group chats'): drawn at its size from the first frame, no growing in.
  steady?: boolean;
  label: string;
  testID?: string;
  // The arrow is a tick (a message being edited).
  confirm?: boolean;
  onPress: () => void;
}) {
  const reduce = useReduceMotion();
  const from = MOTION.messageIn.sendFromScale;
  // Shown from the first frame, it is drawn at its size: a first value under its rest is written
  // back by React on every redraw (ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS), and a DM built ahead on
  // the DM surface kept its send small (the owner's report, 25 Kasım). It grows in only when it
  // comes later.
  const scale = useSharedValue(shown ? 1 : from);
  const seen = useSharedValue(shown ? 1 : 0);
  const wasShown = useRef(shown);
  useEffect(() => {
    const before = wasShown.current;
    wasShown.current = shown;
    if (!shown) {
      seen.set(0);
      scale.set(from);
      return;
    }
    seen.set(1);
    if (before) return;
    scale.set(reduce || steady || !dm ? 1 : withSpring(1, MOTION.springs.pop));
  }, [shown, reduce, from, scale, seen, steady, dm]);
  const style = useAnimatedStyle(() => ({
    opacity: seen.get(),
    transform: [{ scale: scale.get() }],
  }));
  const pressScale = usePressScale();
  const { scheme } = useKit();
  const labOff = useLabOff('golge');
  // Both sends are the ink round of the app's primary buttons: Mekan's card's was the prominent
  // green until the owner's report (30 Kasım: "diğer butonlarla alakasız").
  const sendShadow = boxShadowParts(labOff, DM[scheme].sendShadow || undefined, side / 2);
  const arrow = dm ? DM.composer.arrow : VENUE.chat.field.arrow;
  // Yeni arayüz tuvali (DmKlavye, DmDuzenle `.snd`): the DM's send the ink round, its paper plane
  // (22) and the edit's tick in the ground's colour.
  const ink = off ? DM[scheme].sendOffInk : DM[scheme].sendInk;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy: sending }}
      accessibilityElementsHidden={!shown}
      importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
      disabled={disabled || !shown}
      onPress={onPress}
    >
      {({ pressed }) => (
        <Animated.View style={style}>
          <View
            style={[
              {
                width: side,
                height: side,
                borderRadius: side / 2,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: off ? DM[scheme].sendOff : DM[scheme].send,
                boxShadow: off ? undefined : sendShadow.boxShadow,
              },
              pressScale(pressed),
            ]}
          >
            {off ? null : sendShadow.node}
            {sending ? (
              <Loader kind="meet" size={ICON.md} delay={0} label={null} />
            ) : (
              // The motion table's A4 4.2 and 4.3: the arrow and the edit's tick change places, the
              // old one fading, the new one popping in; at once with reduce motion. The icon drawn
              // with the button stands still.
              <LayoutAnimationConfig skipEntering skipExiting>
                <Animated.View
                  key={confirm ? 'tick' : 'arrow'}
                  entering={reduce ? undefined : sendIconIn}
                  exiting={reduce ? undefined : sendIconOut}
                >
                  {/* The curling arrow in every chat, Mekan's card too (the owner's pick, 5 Aralık). */}
                  {!confirm ? (
                    <SendArrow color={ink} size={dm ? DM.composer.plane : arrow} />
                  ) : (
                    <Svg
                      width={dm ? DM.composer.plane : arrow}
                      height={dm ? DM.composer.plane : arrow}
                      viewBox="0 0 24 24"
                    >
                      <Path
                        d={TICK}
                        fill="none"
                        stroke={ink}
                        strokeWidth={dm ? TICK_STROKE_DM : ARROW_STROKE_CARD}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Svg>
                  )}
                </Animated.View>
              </LayoutAnimationConfig>
            )}
          </View>
        </Animated.View>
      )}
    </Pressable>
  );
}
// A4 4.2: the new icon pops from tab.iconPopFrom on springs.pop, tab.iconInDelay after the old one
// starts fading over tab.oldIconOutMs.
const sendIconIn = () => {
  'worklet';
  const t = MOTION.tab;
  return {
    initialValues: { opacity: 0, transform: [{ scale: t.iconPopFrom }] },
    animations: {
      opacity: withDelay(t.iconInDelay, withTiming(1, { duration: 0 })),
      transform: [{ scale: withDelay(t.iconInDelay, withSpring(1, MOTION.springs.pop)) }],
    },
  };
};
const sendIconOut = () => {
  'worklet';
  return {
    initialValues: { opacity: 1 },
    animations: { opacity: withTiming(0, { duration: MOTION.tab.oldIconOutMs }) },
  };
};
// The edit's confirm tick (DmDuzenle `.snd`: its stroke 3).
const TICK = 'M5 12.6l4.6 4.6L19 7.6';
const TICK_STROKE_DM = 3;
const ARROW_STROKE_CARD = 2.8;
// The card's field's line (KIT_TYPE.chatField: 14 on 18).
const FIELD_LINE = 18;

// The message being answered, over the message bar: a bar on the left, the name and one line.
type DraftProps = Omit<Props, 'value' | 'onChangeText' | 'onSend' | 'sendDisabled'> & {
  // What a draft would send (trimmed, within the limit), or null.
  prepare: (raw: string) => string | null;
  // Nothing can be sent now, whatever is typed (the venue chat before its identity is known).
  blocked?: boolean;
  // Each change of the draft, for what follows typing ("yazıyor").
  onDraftChange?: (text: string) => void;
  // Sends the prepared text; `clear` empties the bar: at once, or once the server took it. Typed
  // on meanwhile, the bar keeps the new text (audit CHAT-13).
  onSend: (body: string, clear: () => void) => void;
  // A message being edited (docs/SPEC_V4.md §4.X): the field holds its text under a strip with a
  // ×; the draft typed before comes back when it ends. Nothing else about the bar changes.
  edit?: { id: string; text: string; onCancel: () => void };
};

// The message bar holding what is typed itself (performance audit, 28 Ekim): with the draft on the
// chat screen, every key drew the whole screen again with its hundred messages; here a key draws
// the bar only.
export function DraftComposer({
  prepare,
  blocked,
  onDraftChange,
  onSend,
  edit,
  ...props
}: DraftProps) {
  const [draft, setDraft] = useState('');
  const body = prepare(draft);
  // Starting, switching and leaving an edit: the typed draft is put aside and comes back.
  const [editId, setEditId] = useState<string | null>(null);
  const [aside, setAside] = useState('');
  const wantId = edit?.id ?? null;
  if (wantId !== editId) {
    setEditId(wantId);
    if (edit) {
      if (editId === null) setAside(draft);
      setDraft(edit.text);
    } else {
      setDraft(aside);
    }
  }
  const input = useRef<TextInput>(null);
  useEffect(() => {
    if (editId) input.current?.focus();
  }, [editId]);
  return (
    <Composer
      {...props}
      ref={input}
      editing={!!edit}
      sendLabel={edit ? tr.dm.saveEdit : props.sendLabel}
      above={edit ? <EditStrip text={edit.text} onCancel={edit.onCancel} /> : props.above}
      value={draft}
      onChangeText={(text) => {
        setDraft(text);
        onDraftChange?.(text);
      }}
      sendDisabled={!body || !!blocked || (!!edit && body === edit.text)}
      onSend={() => {
        if (!body || blocked) return;
        const sent = draft;
        onSend(body, () => setDraft((now) => (now === sent ? '' : now)));
      }}
    />
  );
}

// The motion table's A4 4.1: the strip arrives once the message's menu has closed (dissolve.outMs),
// in dissolve.inMs on the arrive curve, rising dissolve.rise.
const editStripIn = () => {
  'worklet';
  const d = MOTION.dissolve;
  const arrive = Easing.bezier(...MOTION.curves.arrive);
  return {
    initialValues: { opacity: 0, transform: [{ translateY: d.rise }] },
    animations: {
      opacity: withDelay(d.outMs, withTiming(1, { duration: d.inMs, easing: arrive })),
      transform: [
        { translateY: withDelay(d.outMs, withTiming(0, { duration: d.inMs, easing: arrive })) },
      ],
    },
  };
};
// A4 4.3: saved or given up, it fades out in dissolve.outMs on the leave curve.
const editStripOut = () => {
  'worklet';
  return {
    initialValues: { opacity: 1 },
    animations: {
      opacity: withTiming(0, {
        duration: MOTION.dissolve.outMs,
        easing: Easing.bezier(...MOTION.curves.leave),
      }),
    },
  };
};

// The message being edited, over the message bar (docs/SPEC_V4.md §4.X; the motion table's A4 4.1
// and 4.3; still with reduce motion).
function EditStrip({ text, onCancel }: { text: string; onCancel: () => void }) {
  const reduce = useReduceMotion();
  // DmDuzenle `.eb`: the pencil, the title over the old text, a × at the right.
  return (
    <Animated.View
      entering={reduce ? undefined : editStripIn}
      exiting={reduce ? undefined : editStripOut}
    >
      <DmStrip
        testID="edit-strip"
        icon="edit"
        title={tr.dm.editing}
        text={text}
        closeLabel={tr.dm.cancelEdit}
        closeTestID="edit-cancel"
        onClose={onCancel}
      />
    </Animated.View>
  );
}

function ReplyStrip({ quote, onCancel }: { quote: ChatQuote; onCancel?: () => void }) {
  const { colors, shape } = useTheme();
  return (
    <View
      testID="reply-strip"
      className="flex-row items-center"
      style={{
        gap: SPACING[2],
        paddingLeft: SPACING[3],
        borderRadius: shape.radius.md,
        borderLeftWidth: SPACING[1],
        borderLeftColor: quote.color ?? colors.violet,
        backgroundColor: colors.raised,
      }}
    >
      <View className="flex-1" style={{ paddingVertical: SPACING[1.5] }}>
        <Text variant="label" color={quote.color ?? colors.violet}>
          {tr.chat.replyingTo(quote.name)}
        </Text>
        {/* An excerpt of the answered message: one line. */}
        <Text variant="fine" tone="text" numberOfLines={1}>
          {quote.text}
        </Text>
      </View>
      {onCancel ? (
        <IconButton
          icon="close"
          label={tr.chat.cancelReply}
          onPress={onCancel}
          testID="reply-cancel"
        />
      ) : null}
    </View>
  );
}

// The send arrow; each send (`flights`) it flies out to the right and comes back in from the left.
// Still with reduce motion.
function FlyingArrow({ flights, off }: { flights: number; off: boolean }) {
  const reduce = useReduceMotion();
  const x = useSharedValue(0);
  const fade = useSharedValue(1);
  useEffect(() => {
    if (flights === 0 || reduce) return;
    const out = { duration: FLY_OUT_MS, easing: Easing.in(Easing.quad) };
    const back = { duration: FLY_IN_MS, easing: Easing.out(Easing.back(1.6)) };
    x.set(
      withSequence(
        withTiming(SPACING[6], out),
        withTiming(-SPACING[6], { duration: 0 }),
        withTiming(0, back),
      ),
    );
    fade.set(withSequence(withTiming(0, out), withTiming(1, back)));
  }, [flights, reduce, x, fade]);
  const style = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [{ translateX: x.value }],
  }));
  return (
    <Animated.View style={style}>
      <SendGlyph off={off} />
    </Animated.View>
  );
}

// Aura v65 `.send`: the capsule family's send icon in the ink button's own colour (on-feature);
// on the passive button its ink (`.send.off`).
function SendGlyph({ off }: { off: boolean }) {
  const { scheme } = useKit();
  return (
    <SendArrow color={off ? DM[scheme].sendOffInk : DM[scheme].sendInk} size={DM.composer.plane} />
  );
}

// The send's icon (the owner's pick, 5 Aralık, variant 6): an arrow curling up and out to the right,
// like a throw; our own drawing on the 24 grid.
const SEND_CURVE = 'M4 18c3-7 8-10.5 15-11';
const SEND_HEAD = 'M14.5 3.8 19.6 7l-3.4 4.9';
const SEND_STROKE = 2.6;
function SendArrow({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={SEND_CURVE}
        fill="none"
        stroke={color}
        strokeWidth={SEND_STROKE}
        strokeLinecap="round"
      />
      <Path
        d={SEND_HEAD}
        fill="none"
        stroke={color}
        strokeWidth={SEND_STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
