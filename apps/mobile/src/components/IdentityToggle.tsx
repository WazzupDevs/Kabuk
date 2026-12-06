import { upperTr } from '@shared/trText.ts';
import type { VenueChatMode } from '@shared/venueChat.ts';
import { Image as PhotoView } from 'expo-image';
import { type ReactNode, useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { CapIcon } from '@/aura/CapIcon';
import { avatarGround, useKit } from '@/aura/kit';
import { useOwnLook } from '@/features/profile/useOwnLook';
import { useOwnPhoto } from '@/features/profile/useOwnPhoto';
import { tr } from '@/i18n/tr';
import { photoCacheKey } from '@/lib/usePhoto';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { MOTION } from '@/theme/aura';
import { KIT, KIT_TYPE } from '@/theme/auraKit';
import { gradientStyle } from '@/theme/gradient';

import { LookAvatar } from './LookAvatar';

// The bare toggle's arrow: from the chosen face to the other, so it turns round (180) on the
// segmented control's spring as the choice changes (the owner's call, 6 Aralık); with reduce
// motion it turns at once. Only its rotation moves, on the UI thread.
function TurningArrow({ back, color }: { back: boolean; color: string }) {
  const still = useReduceMotion();
  const turn = useSharedValue(back ? 180 : 0);
  useEffect(() => {
    const to = back ? 180 : 0;
    turn.set(still ? to : withSpring(to, MOTION.springs.seg));
  }, [back, still, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));
  return (
    <Animated.View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={style}
    >
      <CapIcon name="forward" color={color} size={BASE.arrowIcon} />
    </Animated.View>
  );
}

const BASE = KIT.identityToggle;

// Who the viewer writes as, in the venue and the semt chat's top bar (the owner's call, 8 Kasım):
// the own capsule (anonymous) and the own photo (profiled), the chosen one raised. Tapping the other
// asks for the change (`onPick`: the screen's own flow, its sheets included); a spent change locks
// it, and a tap says so (`onLocked`). A radio group for a screen reader.
export function IdentityToggle({
  mode,
  locked,
  busy = false,
  onPick,
  onLocked,
  testID,
  size,
}: {
  mode: VenueChatMode;
  locked: boolean;
  busy?: boolean;
  onPick: (mode: VenueChatMode) => void;
  onLocked: () => void;
  testID?: string;
  // A board's own slots and rim (Mekan's bar: 36 in a 3 rim); the chats' 30 in a 2 otherwise.
  // `faceIn`: the face inside its slot; `ringIn`: the chosen slot's ring drawn inside it, so both
  // faces are one size and the toggle as tall as its rim (Mekan's bar, 40 as the round beside it,
  // the owner's call, 25 Kasım).
  // `bare` (the chats' bar, the owner's call, 6 Aralık): no track behind the faces, an arrow
  // between them, `arrowGap` on each side of it.
  size?: {
    slot: number;
    pad: number;
    faceIn?: number;
    ringIn?: boolean;
    bare?: boolean;
    arrowGap?: number;
  };
}) {
  const { c, scheme } = useKit();
  const S = size ? { ...BASE, ...size } : BASE;
  const bare = size?.bare === true;
  const arrowGap = size?.arrowGap ?? BASE.arrowGap;
  // Yeni arayüz tuvali `.tog`: the face 2 inside its 36 slot (32); the chosen slot's ring outside.
  const FACE = S.slot - S.faceIn * 2;
  // The ring's offset from the slot's edge: outside it, or on its edge inside it.
  const ringOut = S.ringIn ? 0 : -S.ring;
  const photo = useOwnPhoto();
  const look = useOwnLook();
  const capsule = look ? (
    <LookAvatar look={look} size={FACE} />
  ) : (
    <View style={{ width: FACE, height: FACE, borderRadius: FACE / 2, backgroundColor: c.hair }} />
  );
  const face = photo.url ? (
    <PhotoView
      source={{ uri: photo.url, cacheKey: photoCacheKey(photo.url) }}
      cachePolicy="memory-disk"
      transition={0}
      style={{ width: FACE, height: FACE, borderRadius: FACE / 2 }}
      accessibilityIgnoresInvertColors
    />
  ) : (
    <View
      style={[
        {
          width: FACE,
          height: FACE,
          borderRadius: FACE / 2,
          alignItems: 'center',
          justifyContent: 'center',
        },
        gradientStyle(avatarGround(photo.name, scheme)),
      ]}
    >
      <Text maxFontSizeMultiplier={1} style={[KIT_TYPE.av.sm, { color: KIT.white }]}>
        {upperTr(photo.name.trim().charAt(0)) || '?'}
      </Text>
    </View>
  );
  const slot = (value: VenueChatMode, label: string, body: ReactNode, id: string) => {
    const on = value === mode;
    return (
      <Pressable
        key={value}
        testID={testID ? `${testID}-${id}` : undefined}
        accessibilityRole="radio"
        accessibilityLabel={label}
        accessibilityState={{ checked: on, disabled: busy || (!on && locked) }}
        onPress={() => {
          if (on || busy) return;
          if (locked) onLocked();
          else onPick(value);
        }}
        hitSlop={S.pad + S.gap}
      >
        <View
          style={{
            width: S.slot,
            height: S.slot,
            borderRadius: S.slot / 2,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: on ? 1 : S.dim,
          }}
        >
          {body}
          {/* Over the face: it lies on the face's edge, no gap between them. */}
          {on ? (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: ringOut,
                top: ringOut,
                width: S.slot - ringOut * 2,
                height: S.slot - ringOut * 2,
                borderRadius: S.slot / 2 - ringOut,
                borderWidth: S.ring,
                borderColor: S.ringColor[scheme],
              }}
            />
          ) : null}
        </View>
        {!on && locked ? (
          <View
            style={{
              position: 'absolute',
              right: -S.pad,
              bottom: -S.pad,
              width: S.lock,
              height: S.lock,
              borderRadius: S.lock / 2,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: KIT.white,
            }}
          >
            <CapIcon name="lock" color={c.muted} size={S.lockIcon} />
          </View>
        ) : null}
      </Pressable>
    );
  };
  return (
    <View
      testID={testID}
      accessibilityRole="radiogroup"
      accessibilityLabel={tr.district.room.identityLabel}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: bare ? arrowGap : S.gap,
        padding: bare ? 0 : S.pad,
        borderRadius: S.slot / 2 + S.pad,
        backgroundColor: bare ? undefined : S.track[scheme],
        boxShadow: bare ? undefined : S.trackLine[scheme] || undefined,
        opacity: busy ? S.busy : 1,
      }}
    >
      {slot('anonymous', tr.district.room.anonymous, capsule, 'anonymous')}
      {bare ? <TurningArrow back={mode === 'profiled'} color={c.muted} /> : null}
      {slot('profiled', tr.district.room.profiled, face, 'profiled')}
    </View>
  );
}
