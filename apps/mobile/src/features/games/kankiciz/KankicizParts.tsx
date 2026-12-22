import {
  forbiddenWords,
  KANKICIZ_SLOTS,
  type KankicizBuild,
  type KankicizOptions,
  type KankicizParts,
  type KankicizSlot,
  partName,
} from '@shared/kankiciz.ts';
import type { ReactNode } from 'react';
import { ScrollView, Text, type TextStyle, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CapIcon } from '@/aura/CapIcon';
import { CachedSvg } from '@/components/CachedSvg';
import { Tap } from '@/motion/Tap';
import { useSecondsLeft } from '@/features/games/useSecondsLeft';
import { tr } from '@/i18n/tr';
import {
  KANKICIZ_COLORS,
  KANKICIZ_FIXED as F,
  KANKICIZ_TYPE as KT,
  KANKICIZ_UI as U,
} from '@/theme/kankiciz';
import { RISO } from '@/theme/riso';
import { useTheme } from '@/theme/ThemeProvider';

import { Face, type Faces, nameOf } from '../riso/RisoParts';
import { kankiXml, tileXml } from './kankicizView';

// The parts Kankimi Çiz's screens are made of (docs/decisions/kankimi-ciz.md; theme/kankiciz.ts):
// the yellow studio with its bar and easel, the white lower part, the slots' tabs and tiles, the
// forbidden words, who is ready, the round's cards.

const MAX_FONT = 1.3;

export function useTones() {
  return KANKICIZ_COLORS[useTheme().scheme];
}

export function useSmall(): boolean {
  return useWindowDimensions().height < U.smallHeight;
}

export function Say({
  type,
  color,
  center,
  fit,
  header,
  style,
  children,
}: {
  type: keyof typeof KT;
  color?: string;
  center?: boolean;
  // One line, smaller when it does not fit (never cut).
  fit?: boolean;
  header?: boolean;
  style?: TextStyle;
  children: ReactNode;
}) {
  const c = useTones();
  return (
    <Text
      accessibilityRole={header ? 'header' : undefined}
      maxFontSizeMultiplier={MAX_FONT}
      numberOfLines={fit ? 1 : undefined}
      adjustsFontSizeToFit={fit}
      style={[KT[type], { color: color ?? c.ink, textAlign: center ? 'center' : undefined }, style]}
    >
      {children}
    </Text>
  );
}

// The studio over the lower part. The lower part is as tall as what it holds and scrolls only when
// the screen is too low for it (the largest text); its button stays under it.
export function Studio({
  testID,
  top,
  stage,
  children,
  foot,
}: {
  testID: string;
  top: ReactNode;
  stage: ReactNode;
  children: ReactNode;
  foot?: ReactNode;
}) {
  const c = useTones();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <View testID={testID} style={{ flex: 1, backgroundColor: c.bg }}>
      <View
        style={{
          flexGrow: 1,
          flexShrink: 1,
          flexBasis: 0,
          // However much the lower part holds, the kanki stays readable: that part scrolls.
          minHeight: height * U.stageShare,
          backgroundColor: c.stage,
          paddingTop: insets.top + RISO.barTop,
          paddingHorizontal: U.stageSide,
        }}
      >
        {top}
        {stage}
      </View>
      <View
        style={{
          flexShrink: 1,
          paddingTop: U.gap,
          paddingBottom: insets.bottom + U.side,
          gap: U.gap,
        }}
      >
        <ScrollView
          bounces={false}
          overScrollMode="never"
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0, flexShrink: 1 }}
          contentContainerStyle={{
            paddingHorizontal: U.side,
            // Room for the ready ticks, which reach under their faces.
            paddingBottom: U.ready.out + U.ready.ring,
            gap: U.gap,
          }}
        >
          {children}
        </ScrollView>
        {foot ? <View style={{ paddingHorizontal: U.side }}>{foot}</View> : null}
      </View>
    </View>
  );
}

export function StudioBar({
  close,
  line,
  right,
}: {
  close: { label: string; onPress: () => void };
  line: string;
  right?: ReactNode;
}) {
  const c = useTones();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: U.barGap }}>
      <Tap
        testID="kankiciz-exit"
        accessibilityLabel={close.label}
        onPress={close.onPress}
        hitSlop={4}
        style={{
          width: U.round,
          height: U.round,
          borderRadius: U.round / 2,
          backgroundColor: c.card,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <CapIcon name="close" color={c.ink} size={U.roundIcon} />
      </Tap>
      <View style={{ flex: 1 }}>
        <Say type="title" fit header>
          {tr.kankiciz.name}
        </Say>
        <Say type="small" fit color={c.stageMuted}>
          {line}
        </Say>
      </View>
      {right}
    </View>
  );
}

// The round's time: alone it is drawn again every second.
export function Clock({ endsAt }: { endsAt: number }) {
  const left = useSecondsLeft(endsAt);
  return (
    <View
      accessibilityRole="timer"
      accessible
      accessibilityLabel={tr.games.clockLabel(left)}
      style={{
        height: U.round,
        paddingHorizontal: U.clockPadX,
        borderRadius: U.round / 2,
        backgroundColor: left <= RISO.lowSeconds ? F.clockLow : F.ink,
        justifyContent: 'center',
      }}
    >
      <Text
        maxFontSizeMultiplier={1}
        style={[KT.clock, { color: F.white, fontVariant: ['tabular-nums'] }]}
      >
        {tr.games.clock(left)}
      </Text>
    </View>
  );
}

// The easel: the paper fills the height the studio has left, the kanki fills the paper.
export function Easel({
  kanki,
  label,
  caption,
}: {
  // Null: an empty paper (the secret is not read yet, or is not the person's to see).
  kanki: KankicizBuild | null;
  label: string;
  caption?: string;
}) {
  const c = useTones();
  const small = useSmall();
  const E = U.easel;
  return (
    <View style={{ flex: 1, marginTop: U.gap, alignItems: 'center' }}>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', top: 0, bottom: 0, width: E.width, maxWidth: '100%' }}
      >
        <Svg width="100%" height="100%" viewBox="0 0 300 300" preserveAspectRatio="none">
          <Path d={E.legs} stroke={c.wood} strokeWidth={E.legWidth} strokeLinecap="round" />
          <Path d={E.rail} stroke={c.wood} strokeWidth={E.railWidth} strokeLinecap="round" />
        </Svg>
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
        style={{
          flex: 1,
          width: small ? E.paper.small : E.paper.wide,
          marginBottom: E.below,
          borderRadius: E.radius,
          backgroundColor: F.paper,
          transform: [{ rotate: E.turn }],
          boxShadow: `0px ${E.drop}px 0px ${F.paperShadow}`,
          alignItems: 'center',
          paddingTop: E.padTop,
          paddingBottom: E.padBottom,
        }}
      >
        <View
          style={{
            position: 'absolute',
            top: 0,
            width: E.clip.width,
            height: E.clip.height,
            backgroundColor: c.wood,
            borderBottomLeftRadius: E.radius,
            borderBottomRightRadius: E.radius,
          }}
        />
        {kanki ? (
          <View style={{ flex: 1, alignSelf: 'stretch' }}>
            <CachedSvg xml={kankiXml(kanki)} width="100%" height="100%" own />
          </View>
        ) : null}
      </View>
      {caption ? (
        <View
          style={{
            position: 'absolute',
            left: 0,
            bottom: E.label.bottom,
            backgroundColor: F.ink,
            borderRadius: E.label.radius,
            paddingVertical: E.label.padY,
            paddingHorizontal: E.label.padX,
          }}
        >
          <Say type="tab" color={F.white}>
            {caption}
          </Say>
        </View>
      ) : null}
    </View>
  );
}

function Tick({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 12 12">
      <Path
        d="M2 6.5l2.8 2.8L10 3.4"
        stroke={color}
        strokeWidth={2.4}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function SlotTabs({
  slot,
  build,
  onPick,
}: {
  slot: KankicizSlot;
  build: KankicizBuild;
  onPick: (slot: KankicizSlot) => void;
}) {
  const c = useTones();
  return (
    <View style={{ flexDirection: 'row', gap: U.tab.gap }}>
      {KANKICIZ_SLOTS.map((s) => {
        const on = s === slot;
        const done = build[s] !== null;
        const ink = on ? c.onInk : c.ink;
        return (
          <View key={s} style={{ flex: 1 }}>
            <Tap
              testID={`kankiciz-tab-${s}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={tr.kankiciz.slotLabel(tr.kankiciz.slots[s], done)}
              onPress={() => onPick(s)}
              style={{
                height: U.tab.height,
                borderRadius: U.tab.radius,
                backgroundColor: on ? c.on : undefined,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: U.tab.gap,
              }}
            >
              {done && !on ? <Tick color={ink} size={U.tab.tick} /> : null}
              <Say type="tab" fit color={ink} style={{ flexShrink: 1 }}>
                {tr.kankiciz.slots[s]}
              </Say>
            </Tap>
          </View>
        );
      })}
    </View>
  );
}

function Tile({
  xml,
  name,
  on,
  color,
  height,
  onPress,
}: {
  xml: string;
  name: string;
  on: boolean;
  // A colour: its ring stands off the tile's edge by a line of the ground.
  color: boolean;
  height: number;
  onPress: () => void;
}) {
  const c = useTones();
  const T = U.tile;
  return (
    <View style={{ flex: 1 }}>
      <Tap
        accessibilityLabel={name}
        accessibilityState={{ selected: on }}
        onPress={onPress}
        style={{
          height,
          borderRadius: T.radius,
          backgroundColor: c.tile,
          overflow: 'hidden',
        }}
      >
        <CachedSvg xml={xml} width="100%" height="100%" />
        {on ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: T.radius,
              boxShadow: `inset 0px 0px 0px ${T.ring}px ${c.ink}${
                color ? `, inset 0px 0px 0px ${T.inner}px ${c.bg}` : ''
              }`,
            }}
          />
        ) : null}
      </Tap>
    </View>
  );
}

const ROWS = [
  [0, 1, 2, 3],
  [4, 5, 6, 7],
] as const;

export function SlotTiles({
  slot,
  build,
  options,
  onPick,
}: {
  slot: KankicizSlot;
  build: KankicizBuild;
  options: KankicizOptions;
  onPick: (id: string) => void;
}) {
  const height = useSmall() ? U.tile.small : U.tile.wide;
  return (
    <View style={{ gap: U.smallGap }}>
      {ROWS.map((row) => (
        <View key={row[0]} style={{ flexDirection: 'row', gap: U.smallGap }}>
          {row.map((i) => {
            const id = options[slot][i];
            return id === undefined ? null : (
              <Tile
                key={i}
                xml={tileXml(build, slot, id)}
                name={partName(slot, id)}
                on={build[slot] === id}
                color={slot === 'c'}
                height={height}
                onPress={() => onPick(id)}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

export function Forbidden({ target }: { target: KankicizParts }) {
  const c = useTones();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: U.smallGap }}>
      {forbiddenWords(target).map((word) => (
        <View
          key={word}
          style={{
            minHeight: U.ban.height,
            paddingHorizontal: U.ban.padX,
            borderRadius: U.ban.radius,
            backgroundColor: c.ban,
            justifyContent: 'center',
          }}
        >
          <Say type="strong" color={c.banInk}>
            {word}
          </Say>
        </View>
      ))}
    </View>
  );
}

// The makers' faces, a tick on those who are done, and how many they are.
export function WhoIsReady({
  faces,
  sids,
  ready,
}: {
  faces: Faces;
  sids: readonly string[];
  ready: readonly string[];
}) {
  const c = useTones();
  const R = U.ready;
  return (
    <View
      style={{
        borderTopWidth: U.line,
        borderTopColor: c.line,
        paddingTop: U.gap,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: U.smallGap,
      }}
    >
      {sids.map((sid) => {
        const done = ready.includes(sid);
        return (
          <View
            key={sid}
            accessible
            accessibilityLabel={tr.kankiciz.personReady(nameOf(faces, sid), done)}
          >
            <Face faces={faces} sid={sid} size={U.face} />
            {done ? (
              <View
                style={{
                  position: 'absolute',
                  right: -R.out,
                  bottom: -R.out,
                  width: R.size,
                  height: R.size,
                  borderRadius: R.size / 2,
                  backgroundColor: F.tick,
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: `0px 0px 0px ${R.ring}px ${c.bg}`,
                }}
              >
                <Tick color={F.white} size={R.tick} />
              </View>
            ) : null}
          </View>
        );
      })}
      <Say type="row" style={{ flexShrink: 1 }}>
        {tr.kankiciz.readyCount(sids.filter((s) => ready.includes(s)).length, sids.length)}
      </Say>
    </View>
  );
}

export type Made = {
  sid: string;
  build: KankicizBuild;
  hits: number;
  points: number;
  best: boolean;
};

// What everyone made: three cards in a row, four when there are more than three makers.
export function MadeCards({ faces, made }: { faces: Faces; made: readonly Made[] }) {
  const small = useSmall();
  const M = U.made;
  const many = made.length > M.perRow;
  const perRow = many ? M.manyPerRow : M.perRow;
  const height = many ? M.many : small ? M.small : M.wide;
  const rows = Array.from({ length: Math.ceil(made.length / perRow) }, (_, i) =>
    made.slice(i * perRow, (i + 1) * perRow),
  );
  return (
    <View style={{ gap: U.smallGap }}>
      {rows.map((row) => (
        <View key={row[0]?.sid} style={{ flexDirection: 'row', gap: U.smallGap }}>
          {row.map((m) => (
            <MadeCard key={m.sid} made={m} name={nameOf(faces, m.sid)} height={height} />
          ))}
          {Array.from({ length: rows.length > 1 ? perRow - row.length : 0 }, (_, i) => (
            <View key={i} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}

function MadeCard({ made, name, height }: { made: Made; name: string; height: number }) {
  const c = useTones();
  const M = U.made;
  const ink = made.best ? F.ink : c.tileInk;
  const right = made.hits === KANKICIZ_SLOTS.length;
  const note = right ? tr.kankiciz.exact : tr.kankiciz.right(made.hits);
  return (
    <View
      accessible
      accessibilityLabel={`${tr.kankiciz.madeBy(name)}, ${note}, ${tr.kankiciz.gain(made.points)}`}
      style={{
        flex: 1,
        borderRadius: M.radius,
        backgroundColor: made.best ? F.best : c.tile,
        paddingVertical: M.padY,
        paddingHorizontal: M.padX,
        alignItems: 'center',
      }}
    >
      <CachedSvg xml={kankiXml(made.build)} width={height * U.ratio} height={height} />
      <Say type="name" fit color={ink}>
        {name}
      </Say>
      <Say type="points" color={ink}>
        {tr.kankiciz.gain(made.points)}
      </Say>
      <Say type="small" fit color={ink}>
        {note}
      </Say>
    </View>
  );
}
