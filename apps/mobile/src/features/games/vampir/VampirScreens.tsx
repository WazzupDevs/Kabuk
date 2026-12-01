import { sideOf, type VampirRole } from '@shared/vampir.ts';
import { type ReactNode, useEffect, useState } from 'react';
import { BackHandler, Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { tr } from '@/i18n/tr';
import { haptic } from '@/lib/haptics';
import { Tap } from '@/motion/Tap';
import { Burst, Enter, FlipCard, Sway } from '@/motion/VampirMotion';
import { VAMPIR_STAGE as S, VAMPIR_TYPE as T } from '@/theme/vampir';

import { PICTURE_FILL } from '@/aura/RisoPicture';

import { ROLE_ART } from './roleArt';
import { Backdrop, BlurPanel, CLOSE_ICON, Hud, PillSticker, useStage } from './VampirStage';

const MAX_FONT = 1.15;
const STAR = 'M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0Z';

function burstOf(role: VampirRole): string {
  return role === 'vampir' ? S.burst.vampir : role === 'gozcu' ? S.burst.seer : S.burst.village;
}

// The role's face of the card: its picture, and a cream label with its name, side, what it does
// and, for a vampire, the other vampires.
function RoleFace({
  role,
  mates,
  about,
  radius,
}: {
  role: VampirRole;
  mates?: string | null;
  about?: boolean;
  radius: number;
}) {
  return (
    <View style={[styles.face, { borderRadius: radius }]}>
      <Image source={ROLE_ART[role]} style={PICTURE_FILL} resizeMode="cover" />
      <View style={styles.label}>
        <View style={styles.labelTop}>
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.role, { color: S.ink, flexShrink: 1 }]}>
            {tr.vampir.roles[role].name}
          </Text>
          <View style={[styles.side, { backgroundColor: S.role[role] }]}>
            <Text maxFontSizeMultiplier={1} numberOfLines={1} style={[T.sub, { color: S.ink }]}>
              {tr.vampir.teams[sideOf(role)]}
            </Text>
          </View>
        </View>
        {about ? (
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.body, { color: S.aboutInk }]}>
            {tr.vampir.roles[role].about}
          </Text>
        ) : null}
        {mates ? (
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.bodyStrong, { color: S.mateInk }]}>
            {mates}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function BackFace({ radius }: { radius: number }) {
  return (
    <View style={[styles.face, { borderRadius: radius }]}>
      <Image source={ROLE_ART.arka} style={PICTURE_FILL} resizeMode="cover" />
      <Sway ms={1600} scale={[0.8, 1.6]} opacity={[0.9, 0]} style={styles.hint}>
        <View style={styles.hintRing} />
      </Sway>
    </View>
  );
}

// The card held to turn it (the role card's and "Rolüm"'s): it floats; held, it turns to the role
// with a flash of the role's light behind it.
export function HoldCard({
  role,
  mates,
  open,
  onHold,
  width,
  height,
  radius,
  about,
}: {
  role: VampirRole;
  mates?: string | null;
  open: boolean;
  onHold: (held: boolean) => void;
  width: number;
  height: number;
  radius: number;
  about?: boolean;
}) {
  const [flashes, setFlashes] = useState(0);
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      <Burst at={flashes} size={width * 1.5} color={burstOf(role)} />
      <Sway ms={4500} y={[0, -8]} rotate={[-1, 1]}>
        <Tap
          testID="vampir-card"
          accessibilityLabel={tr.vampir.cardLabel}
          sink={false}
          onHold={(held) => {
            onHold(held);
            if (held) setFlashes((n) => n + 1);
          }}
          style={{ boxShadow: `0 8px 0 ${S.ink}`, borderRadius: radius }}
        >
          <FlipCard
            open={open}
            width={width}
            height={height}
            back={<BackFace radius={radius} />}
            face={<RoleFace role={role} mates={mates} about={about} radius={radius} />}
          />
        </Tap>
      </Sway>
    </View>
  );
}

// The role card's phase (the design's 2): the night sky, the card dealt to the middle, the ready
// dots and the buttons at the foot.
export function RolePhase({
  role,
  mates,
  holding,
  onHold,
  ready,
  total,
  title,
  note,
  onExit,
  right,
  foot,
  error,
}: {
  role: VampirRole | null;
  mates: string | null;
  holding: boolean;
  onHold: (held: boolean) => void;
  ready: number;
  total: number;
  title: string;
  note: string;
  onExit: () => void;
  right?: ReactNode;
  foot: ReactNode;
  error?: string | null;
}) {
  const { k, insets, footH, footBottom } = useStage();
  const c = S.size.card;
  const scale = Math.min(1, k);
  return (
    <View style={{ flex: 1 }} testID="vampir-game">
      <Backdrop light="night" bare orb={false} />
      <Hud
        light="night"
        exitLabel={tr.vampir.exit}
        onExit={onExit}
        middle={<PillSticker light="night" label={tr.vampir.seeRole} />}
        right={right}
      />
      <Enter delay={100} style={[styles.titleBlock, { top: insets.top + 64 }]}>
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.titleBig, { color: S.white, textAlign: 'center' }]}
        >
          {title}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.note, { color: S.light.night.note, textAlign: 'center' }]}
        >
          {note}
        </Text>
      </Enter>
      {role ? (
        <View
          pointerEvents="box-none"
          style={[styles.cardSpot, { top: insets.top + 140, bottom: footBottom + footH + 56 }]}
        >
          <Enter delay={200} from={{ y: 120, scale: 0.7, rotate: -14 }}>
            <HoldCard
              role={role}
              mates={mates}
              open={holding}
              onHold={onHold}
              width={c.width * scale}
              height={c.height * scale}
              radius={c.radius}
              about
            />
          </Enter>
        </View>
      ) : null}
      {error ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[styles.error, { bottom: footBottom + footH + 8 }]}
        >
          {error}
        </Text>
      ) : null}
      <BlurPanel
        light="night"
        bottom={footBottom}
        side={S.size.footSide}
        radius={S.size.footRadius}
        tint={S.light.night.foot}
      >
        <View style={{ padding: S.size.footPad, gap: 12 }}>
          <View style={styles.readyRow}>
            <View style={{ flexDirection: 'row', gap: 4, flexShrink: 1 }}>
              {Array.from({ length: total }, (_, i) => (
                <View
                  key={i}
                  style={[styles.dot, { backgroundColor: i < ready ? S.pink : S.dotOff }]}
                />
              ))}
            </View>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.count, { color: S.white }]}>
              {tr.vampir.readyCount(ready, total)}
            </Text>
          </View>
          {foot}
        </View>
      </BlurPanel>
    </View>
  );
}

// "Rolüm" (the design's 4): a sheet over the darkened game with the card to hold, the phase's time
// under it and "Kapat". A tap outside, Android's back and "Kapat" close it.
export function RoleSheet({
  role,
  mates,
  onClose,
  status,
}: {
  role: VampirRole;
  mates: string | null;
  onClose: () => void;
  status?: ReactNode;
}) {
  const { width, height, insets } = useStage();
  const [held, setHeld] = useState(false);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);
  const p = S.size.peek;
  const sheetH = Math.min(height - insets.top - 40, 640);
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 10 }]}>
      <Tap
        accessibilityLabel={tr.common.close}
        sink={false}
        onPress={onClose}
        style={[StyleSheet.absoluteFill, { width, height, backgroundColor: S.scrim }]}
      >
        <View />
      </Tap>
      <Enter
        from={{ y: 200, scale: 1 }}
        style={[styles.sheet, { height: sheetH, paddingBottom: insets.bottom + 24 }]}
      >
        <View style={styles.handle} />
        {[
          { x: 28, y: 140, s: 12, c: S.creamSoft },
          { x: width - 52, y: 190, s: 14, c: S.pinkSoft },
        ].map((s) => (
          <Sway
            key={s.x}
            ms={2600}
            scale={[0.6, 1.1]}
            opacity={[0.5, 1]}
            style={{ position: 'absolute', left: s.x, top: s.y }}
          >
            <Svg width={s.s} height={s.s} viewBox="0 0 20 20">
              <Path d={STAR} fill={s.c} />
            </Svg>
          </Sway>
        ))}
        <View style={styles.sheetTop}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.titleBig, { color: S.white }]}>
              {tr.vampir.myRole}
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.note, { color: S.light.night.note }]}>
              {tr.vampir.myRoleLabel}
            </Text>
          </View>
          <Tap
            accessibilityLabel={tr.common.close}
            onPress={onClose}
            style={[styles.round, { backgroundColor: S.light.night.chip }]}
          >
            {CLOSE_ICON}
          </Tap>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Enter delay={150} from={{ y: 40, scale: 0.85, rotate: -8 }}>
            <HoldCard
              role={role}
              mates={mates}
              open={held}
              onHold={(h) => {
                setHeld(h);
                if (h) haptic('selection');
              }}
              width={p.width}
              height={p.height}
              radius={p.radius}
            />
          </Enter>
        </View>
        {status}
        <Tap
          testID="vampir-peek-close"
          accessibilityLabel={tr.common.close}
          onPress={onClose}
          style={styles.closeBtn}
        >
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.btn, { color: S.ink }]}>
            {tr.common.close}
          </Text>
        </Tap>
      </Enter>
    </View>
  );
}

const styles = StyleSheet.create({
  face: {
    flex: 1,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: S.ink,
    backgroundColor: S.cardGround,
  },
  label: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: S.cream,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 4px 0 ${S.ink}`,
    gap: 4,
  },
  labelTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  side: {
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: S.ink,
    justifyContent: 'center',
  },
  hint: { position: 'absolute', alignSelf: 'center', top: '42%' },
  hintRing: { width: 64, height: 64, borderRadius: 32, borderWidth: 3, borderColor: S.creamSoft },
  titleBlock: { position: 'absolute', left: 24, right: 24, gap: 6, alignItems: 'center' },
  cardSpot: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  dot: { width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: S.ink },
  error: {
    position: 'absolute',
    left: 24,
    right: 24,
    textAlign: 'center',
    color: S.pinkSoft,
    ...T.note,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: S.sheet,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: S.size.outline,
    borderBottomWidth: 0,
    borderColor: S.ink,
    paddingHorizontal: 20,
    paddingTop: 28,
    gap: 16,
  },
  handle: {
    position: 'absolute',
    alignSelf: 'center',
    top: 10,
    width: 44,
    height: 6,
    borderRadius: 3,
    backgroundColor: S.handle,
  },
  sheetTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  round: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 ${S.size.dropSmall}px 0 ${S.ink}`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    height: S.size.btn,
    borderRadius: S.size.btn / 2,
    backgroundColor: S.coral,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 ${S.size.drop}px 0 ${S.ink}`,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
