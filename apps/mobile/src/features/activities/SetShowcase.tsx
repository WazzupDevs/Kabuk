import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { Btn, Round, Sec, T, Tag, useKit } from '@/aura/kit';
import { CachedSvg } from '@/components/CachedSvg';
import { Screen } from '@/components/Screen';
import { tr } from '@/i18n/tr';
import { Tap } from '@/motion';
import { CoverRound } from '@/motion/TopBar';
import { AURA } from '@/theme/aura';
import { KIT } from '@/theme/auraKit';
import { SET_PROMO } from '@/theme/setPromo';
import { SET_SHOWCASE as S, SET_TILE_VIEW } from '@/theme/setShowcase';
import { SPACING } from '@/theme/tokens';

import { SetBalloon } from './SetBalloon';
import { YILBASI_SET } from './setShowcase/yilbasiSet';
import { LazyStage } from './LazyScene';

// A set's showcase (the accessory canvas → VitrinYilbasi; the owner's approval, 6 Aralık), opened
// from the set's card in Aktiviteler: the chosen thing on the stage (the whole set, one of its
// seven pieces on the bare capsule, or its chat balloon as two messages), the set's name, its nine
// tiles, the chosen one's row, and the buying bar. Buying is not open: both buttons are disabled
// and there is no price (the owner's call). The chosen thing moves on the stage as on the set's
// own board (the owner's call, 6 Aralık); the tiles stand still.

const KEYS = [
  'set',
  'balloon',
  'hat',
  'eyes',
  'glasses',
  'cheeks',
  'scarf',
  'colour',
  'coat',
] as const;
type Key = (typeof KEYS)[number];
type Piece = Exclude<Key, 'balloon'>;

// A drawing in a cut of the capsule's box; made once for each cut.
const made = new Map<string, string>();
function art(key: Piece, view: string): string {
  const name = `${key} ${view}`;
  const hit = made.get(name);
  if (hit !== undefined) return hit;
  const xml = `<svg viewBox="${view}">${YILBASI_SET.art[key] ?? ''}</svg>`;
  made.set(name, xml);
  return xml;
}

// The chosen one, read only by what shows it (the stage, the two tiles whose ring changes, the row,
// the buying bar): choosing draws those, never the page.
const usePick = create<{ picked: Key }>(() => ({ picked: 'set' }));
const pick = (picked: Key) => usePick.setState({ picked });

export function SetShowcase() {
  // The whole set again the next time the showcase opens.
  useEffect(() => () => pick('set'), []);
  const w = tr.activities.showcase;
  return (
    <Screen
      plain
      side={0}
      padTop={0}
      edges={['left', 'right', 'bottom']}
      footer={
        <>
          <T v="fine" center>
            {w.soon}
          </T>
          <View style={{ flexDirection: 'row', gap: SPACING[2] }}>
            <BuyOne />
            <View style={{ flex: 1 }}>
              <Btn label={w.buySet} block disabled testID="set-showcase-buy-set" />
            </View>
          </View>
        </>
      }
    >
      <View style={{ flexGrow: 1 }}>
        <Stage />
        <View
          style={{ paddingHorizontal: SPACING[5], paddingTop: SPACING[4], gap: SPACING[3] }}
          testID="set-showcase"
        >
          <View style={{ gap: SPACING[1], alignItems: 'flex-start' }}>
            <Tag
              label={tr.activities.setCard.tag}
              colors={{ bg: SET_PROMO.tag.ground, fg: SET_PROMO.tag.ink }}
            />
            <T v="title" accessibilityRole="header">
              {tr.activities.setCard.title}
            </T>
            <T v="fine">{w.sub}</T>
          </View>
          <Sec title={w.pieces} />
          <Tiles />
          <Detail />
        </View>
      </View>
    </Screen>
  );
}

// "Tek al": only for a piece (the whole set and its balloon are not bought one by one).
function BuyOne() {
  const piece = usePick((s) => s.picked !== 'set' && s.picked !== 'balloon');
  if (!piece) return null;
  return (
    <View style={{ flex: 1 }}>
      <Btn
        label={tr.activities.showcase.buyOne}
        variant="glassy"
        block
        disabled
        testID="set-showcase-buy-one"
      />
    </View>
  );
}

// The stage, one picture on one canvas (motion/SetSceneCanvas.tsx → StageCanvas): the set's night
// under the status bar too, two rings at the capsule's middle, the chosen thing over them with its
// motions (its halo breathing at the rings' middle). Choosing changes what the canvas draws; no
// view is laid under or over the drawing but the back button and, for the balloon, the chat. The
// stage takes the room the page leaves; the drawing is as tall as that room.
function Stage() {
  const insets = useSafeAreaInsets();
  const picked = usePick((s) => s.picked);
  // The stage's size, known once it is laid out (the canvas draws in numbers).
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const top = insets.top + S.stage.back + S.stage.top;
  const chat = picked === 'balloon';
  const room = size ? { top, height: Math.max(1, size.height - top - S.stage.bottom) } : null;
  return (
    <View
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        const next = { width: Math.round(width), height: Math.round(height) };
        if (!size || size.width !== next.width || size.height !== next.height) setSize(next);
      }}
      style={{
        flexGrow: 1,
        minHeight: S.stage.minHeight + insets.top,
        overflow: 'hidden',
        backgroundColor: S.stage.under,
      }}
    >
      <StatusBar style="light" />
      {size && room ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}>
          <LazyStage
            scene={chat ? null : (YILBASI_SET.scenes[picked] ?? null)}
            width={size.width}
            height={size.height}
            room={room}
            ground={S.stage.ground}
            rings={S.rings}
            fallback={
              chat ? null : (
                <View
                  style={{
                    position: 'absolute',
                    left: 0,
                    width: size.width,
                    top: room.top,
                    height: room.height,
                    alignItems: 'center',
                  }}
                >
                  <View style={{ height: '100%', aspectRatio: S.box.width / S.box.height }}>
                    <CachedSvg xml={art(picked, S.box.view)} width="100%" height="100%" />
                  </View>
                </View>
              )
            }
          />
        </View>
      ) : null}
      {chat ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: S.chat.side,
            right: S.chat.side,
            top: insets.top + S.stage.back + S.stage.chatTop,
            bottom: S.stage.chatBottom,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ChatPreview />
        </View>
      ) : null}
      {/* Over a picture, as every bar's round over a cover: a see-through disc behind it. */}
      <View style={{ position: 'absolute', left: SPACING[4], top: insets.top + S.stage.back }}>
        <CoverRound side={KIT.size.topBtn}>
          <Round
            glassy
            icon="back"
            side={KIT.size.topBtn}
            label={tr.common.back}
            onPress={() => router.back()}
            testID="set-showcase-back"
          />
        </CoverRound>
      </View>
    </View>
  );
}

// The set's balloon as it is in a chat: one writer's two messages on the scheme's chat ground, the
// top's ornaments on the first, the gift on the last.
function ChatPreview() {
  const { c, scheme } = useKit();
  const w = tr.activities.showcase;
  return (
    <View
      style={{
        width: '100%',
        maxWidth: S.chat.maxWidth,
        borderRadius: S.chat.radius,
        paddingHorizontal: S.chat.padX,
        paddingTop: S.chat.padTop,
        paddingBottom: S.chat.padBottom,
        backgroundColor: AURA[scheme].ground,
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: SPACING[2],
      }}
    >
      <View
        style={{
          width: S.chat.avatar,
          height: S.chat.avatar,
          borderRadius: S.chat.avatar / 2,
          overflow: 'hidden',
          backgroundColor: S.avatarGround,
        }}
      >
        <CachedSvg xml={art('set', S.avatarView)} width={S.chat.avatar} height={S.chat.avatar} />
      </View>
      <View style={{ flexShrink: 1, alignItems: 'flex-start', gap: SPACING[1] }}>
        <T v="dmSub" color={c.muted} lines={1}>
          {w.nick}
        </T>
        <SetBalloon text={w.line1} part="first" />
        <SetBalloon text={w.line2} part="last" />
      </View>
    </View>
  );
}

// Nine tiles in two rows, all on the screen at once: the whole set, its balloon, its seven pieces.
// Each is drawn once; choosing draws only the two whose ring changes.
function Tiles() {
  const { width } = useWindowDimensions();
  const t = S.tiles;
  const side = Math.floor((width - 2 * SPACING[5] - (t.columns - 1) * t.gap) / t.columns);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.gap }}>
      {KEYS.map((key) => (
        <Tile key={key} name={key} side={side} />
      ))}
    </View>
  );
}

function Tile({ name, side }: { name: Key; side: number }) {
  const { c } = useKit();
  const chosen = usePick((s) => s.picked === name);
  const t = S.tiles;
  return (
    <Tap
      testID={`set-showcase-tile-${name}`}
      accessibilityLabel={tr.activities.showcase.items[name].name}
      accessibilityState={{ selected: chosen }}
      onPress={() => pick(name)}
      style={{
        width: side,
        height: side,
        borderRadius: t.radius,
        overflow: 'hidden',
        backgroundColor: c.raised,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {name === 'balloon' ? (
        <View style={{ transform: [{ scale: 0.7 }] }}>
          <SetBalloon text="Aa" part="first" />
        </View>
      ) : (
        <CachedSvg xml={art(name, SET_TILE_VIEW[name])} width={side} height={side} />
      )}
      {chosen ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: t.radius,
            borderWidth: t.ring,
            borderColor: c.ink,
          }}
        />
      ) : null}
    </Tap>
  );
}

// The chosen one's row: its name, its slot, a line on what it is. As tall for every choice (the
// longest note's room), so the stage keeps its height from one choice to the next.
function Detail() {
  const { c } = useKit();
  const { name, slot, note } = tr.activities.showcase.items[usePick((s) => s.picked)];
  const d = S.detail;
  return (
    <View
      style={{
        borderRadius: d.radius,
        paddingHorizontal: d.padX,
        paddingVertical: d.padY,
        gap: SPACING[1],
        backgroundColor: c.raised,
      }}
    >
      <View
        style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACING[2] }}
      >
        <T v="h3" ink>
          {name}
        </T>
        <Tag label={slot} />
      </View>
      {/* The longest note holds the room, unseen: the row is as tall for every choice. */}
      <View>
        <View style={{ opacity: 0 }} accessibilityElementsHidden importantForAccessibility="no">
          <T v="fine">{tr.activities.showcase.items.balloon.note}</T>
        </View>
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0 }}>
          <T v="fine">{note}</T>
        </View>
      </View>
    </View>
  );
}
