import { type ReactNode, useState } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import { type LayoutChangeEvent, View } from 'react-native';

import { Badge, T, useKit } from '@/aura/kit';
import { Tap } from '@/motion';
import { LiveShine } from '@/motion/LiveShine';
import { TabGrow, TabLine, TabWord } from '@/motion/TabPager';
import { KIT, KIT_TYPE } from '@/theme/auraKit';
import { VENUE } from '@/theme/venue';

// "Masalar  Akış" as title words side by side (ifade tuvali, Mekan · Masalar / Akış anahtarı, C;
// the owner's pick, 2 Aralık): the shown one in the ink, the other quiet; a press shows it, as a
// swipe across the pages does (TabPager). Also Keşfet's Mekan | Semt (the live dot before Semt),
// Aktiviteler's and Mesajlar's tabs (İstekler's count after it; the owner's call, 2 Aralık).
export function ViewSwitch<V extends string>({
  value,
  options,
  onChange,
  onReselect,
  position,
  line,
  accessibilityLabel,
}: {
  value: V;
  options: readonly {
    value: V;
    label: string;
    testID: string;
    lead?: ReactNode;
    badge?: number;
    // Live words: a light glides over them (Keşfet's Semt; canlılık noktası M, 2 Aralık).
    live?: boolean;
  }[];
  onChange: (next: V) => void;
  // A press on the shown word: its page goes to its top (X's way, 2 Aralık).
  onReselect?: () => void;
  // The pages' row (TabPager): the words brighten and dim with the finger, not only once let go.
  position?: SharedValue<number>;
  // Words over a line (Mekan · Masalar / Akış anahtarı, A; Mekan's, the owner's pick, 2 Aralık):
  // smaller words, the shown one's green line under it on a hairline, following the finger.
  line?: boolean;
  accessibilityLabel: string;
}) {
  const { c } = useKit();
  const S = VENUE.viewSwitch;
  if (line) {
    return (
      <LineSwitch
        value={value}
        options={options}
        onChange={onChange}
        onReselect={onReselect}
        position={position}
        accessibilityLabel={accessibilityLabel}
      />
    );
  }
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={{ height: S.height, flexDirection: 'row', alignItems: 'center', gap: S.gap }}
    >
      {options.map((o, i) => {
        const on = o.value === value;
        const ink = position ? c.ink : on ? c.ink : c.muted;
        const word = o.live ? (
          <View style={position || on ? null : { opacity: S.quiet }}>
            <LiveShine text={o.label} style={KIT_TYPE.title} color={ink} light={c.link} />
          </View>
        ) : (
          <T v="title" color={ink} style={position || on ? null : { opacity: S.quiet }}>
            {o.label}
          </T>
        );
        return (
          <Tap
            key={o.value}
            testID={o.testID}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.label}
            feel="selection"
            onPress={() => {
              if (!on) onChange(o.value);
              else onReselect?.();
            }}
            style={{
              height: S.height,
              flexDirection: 'row',
              alignItems: 'center',
              gap: S.inner,
            }}
          >
            {o.lead}
            {position ? (
              <TabWord position={position} index={i} quiet={S.quietInk}>
                {word}
              </TabWord>
            ) : (
              word
            )}
            {o.badge ? <Badge count={o.badge} /> : null}
          </Tap>
        );
      })}
    </View>
  );
}

type Option<V> = {
  value: V;
  label: string;
  testID: string;
  lead?: ReactNode;
  badge?: number;
  live?: boolean;
};

function LineSwitch<V extends string>({
  value,
  options,
  onChange,
  onReselect,
  position,
  accessibilityLabel,
}: {
  value: V;
  options: readonly Option<V>[];
  onChange: (next: V) => void;
  onReselect?: () => void;
  position?: SharedValue<number>;
  accessibilityLabel: string;
}) {
  const { c } = useKit();
  const S = VENUE.viewSwitch;
  const L = VENUE.viewSwitchLine;
  // Each word's place on the row, for the line to run between them.
  const [boxes, setBoxes] = useState<{ x: number; w: number }[]>([]);
  const index = options.findIndex((o) => o.value === value);
  const ready = boxes.length === options.length && boxes.every(Boolean);
  // With the pages' row the shown word grows and the line stretches between the words (sekme
  // başlığı E; every screen's, the owner's pick, 12 Aralık).
  const live = position ? L.lively : undefined;
  const xs = boxes.map((b) => b?.x ?? 0);
  // The lively line is as wide as the grown word.
  const rest = boxes.map((b) => b?.w ?? 0);
  const ws = rest.map((w) => w * (live?.grow ?? 1));
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={{
        // The hairline across the page, as wide as the page.
        alignSelf: 'stretch',
        height: L.height,
        borderBottomWidth: KIT.size.hair,
        borderBottomColor: c.hair,
      }}
    >
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: L.gap }}>
        {options.map((o, i) => {
          const on = o.value === value;
          const ink = position ? c.ink : on ? c.ink : c.muted;
          const row = {
            height: L.height,
            flexDirection: 'row',
            alignItems: 'center',
            gap: S.inner,
          } as const;
          // One weight for both: a word turning bold when its page settles grew wider, and the
          // line under it opened and shut once (the owner's report, 2 Aralık).
          const word = o.live ? (
            <LiveShine
              text={o.label}
              style={{ ...KIT_TYPE.h3, ...KIT_TYPE.strong }}
              color={ink}
              light={c.link}
            />
          ) : (
            <T v="h3" strong color={ink}>
              {o.label}
            </T>
          );
          return (
            <View
              key={o.value}
              onLayout={(e: LayoutChangeEvent) => {
                const { x, width } = e.nativeEvent.layout;
                setBoxes((now) => {
                  if (now[i]?.x === x && now[i]?.w === width) return now;
                  const next = now.slice();
                  next[i] = { x, w: width };
                  return next;
                });
              }}
            >
              <Tap
                testID={o.testID}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={o.label}
                feel="selection"
                onPress={() => {
                  if (!on) onChange(o.value);
                  else onReselect?.();
                }}
              >
                {position && live ? (
                  <TabGrow position={position} index={i} grow={live.grow} widths={rest} style={row}>
                    {o.lead}
                    <TabWord position={position} index={i} quiet={S.quietInk}>
                      {word}
                    </TabWord>
                    {o.badge ? <Badge count={o.badge} /> : null}
                  </TabGrow>
                ) : (
                  <View style={row}>
                    {o.lead}
                    {word}
                    {o.badge ? <Badge count={o.badge} /> : null}
                  </View>
                )}
              </Tap>
            </View>
          );
        })}
      </View>
      <TabLine
        position={position}
        index={index}
        ready={ready}
        xs={xs}
        ws={ws}
        height={live?.line ?? L.line}
        lead={live?.lead}
        color={c.link}
        bottom={-KIT.size.hair}
      />
    </View>
  );
}
