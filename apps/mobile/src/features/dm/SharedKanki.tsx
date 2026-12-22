import {
  kankiGrowth,
  kankiMood,
  kankiName,
  type SharedKanki as Kanki,
  type SharedKankiBorn,
  type SharedKankiEgg,
} from '@shared/sharedKanki.ts';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { View } from 'react-native';

import { Btn, T, useKit } from '@/aura/kit';
import { CachedSvg } from '@/components/CachedSvg';
import { loopMove } from '@/components/capsulePlayer/loopKit';
import { NativeLoop } from '@/components/capsulePlayer/NativeLoop';
import { Sheet } from '@/components/Sheet';
import { tr } from '@/i18n/tr';
import { dmApi } from '@/lib/api';
import { useFeature } from '@/lib/features';
import { useNow } from '@/lib/useNow';
import { Tap } from '@/motion';
import { KANKI_EGG_XML, SHARED_KANKI, sharedKankiXml } from '@/theme/sharedKanki';
import { SPACING } from '@/theme/tokens';

const S = SHARED_KANKI;
const MINUTE_MS = 60_000;
// It breathes on its feet; the egg rocks now and then.
const BREATH = loopMove({
  ms: S.breathMs,
  origin: [S.width / 2, S.height],
  scaleX: [1, 1.03, 1],
  scaleY: [1, 0.97, 1],
});
const WOBBLE = loopMove({
  ms: S.wobbleMs,
  origin: [S.width / 2, S.height],
  times: [0, 0.7, 0.76, 0.84, 0.92, 1],
  rotate: [0, 0, -7, 7, -4, 0],
});

// Ortak kanki (deneme özelliği `shared_kanki`; docs/decisions/ortak-kanki.md): the pair's kanki,
// or its egg, for the conversation on screen. An egg is asked again each time the conversation is
// opened (a kimya may have been made meanwhile).
function useSharedKanki(threadId: string, visible: boolean) {
  const on = useFeature('shared_kanki');
  const query = useQuery({
    queryKey: ['sharedKanki', threadId],
    enabled: on && visible,
    staleTime: (q) => (q.state.data?.state === 'born' ? 5 * MINUTE_MS : 0),
    queryFn: async () => (await dmApi.kanki(threadId)).kanki,
  });
  return { on, kanki: query.data, failed: query.isError && !query.data };
}

// The row under the newest message: the friend's typing dots at the left, the kanki at the right.
// Its state (the card, its mood's clock) stays here, so it draws no message again. With the flag
// off, or when the kanki cannot be read, only the dots, as without the feature.
export function SharedKankiRow({
  threadId,
  name,
  visible,
  lastMessageAt,
  onMakeKimya,
  typing,
}: {
  threadId: string;
  name: string;
  visible: boolean;
  lastMessageAt: number | null;
  onMakeKimya: () => void;
  typing: ReactNode;
}) {
  const { on, kanki, failed } = useSharedKanki(threadId, visible);
  if (!on || failed) return typing;
  return (
    <View
      style={{
        minHeight: S.row,
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
      }}
    >
      <View style={{ flexShrink: 1 }}>{typing}</View>
      {kanki ? (
        <Standing
          kanki={kanki}
          name={name}
          visible={visible}
          lastMessageAt={lastMessageAt}
          onMakeKimya={onMakeKimya}
        />
      ) : null}
    </View>
  );
}

function Standing({
  kanki,
  name,
  visible,
  lastMessageAt,
  onMakeKimya,
}: {
  kanki: Kanki;
  name: string;
  visible: boolean;
  lastMessageAt: number | null;
  onMakeKimya: () => void;
}) {
  const [open, setOpen] = useState(false);
  const now = useNow(MINUTE_MS, visible);
  const born = kanki.state === 'born' ? kanki : null;
  const xml = born
    ? sharedKankiXml(
        born.film,
        born.song,
        kankiGrowth(born.nights).stage,
        kankiMood(lastMessageAt, born.tonight, now),
      )
    : KANKI_EGG_XML;
  return (
    <>
      <Tap
        testID="shared-kanki"
        accessibilityRole="button"
        accessibilityLabel={born ? tr.dm.kanki.open(kankiName(born.moods)) : tr.dm.kanki.openEgg}
        onPress={() => setOpen(true)}
      >
        <NativeLoop move={born ? BREATH : WOBBLE} style={{ width: S.width, height: S.height }}>
          <CachedSvg xml={xml} width={S.width} height={S.height} />
        </NativeLoop>
      </Tap>
      <Sheet visible={open} onClose={() => setOpen(false)}>
        <View style={{ alignItems: 'center', gap: SPACING[2] }} testID="shared-kanki-card">
          {born ? (
            <BornCard kanki={born} name={name} />
          ) : kanki.state === 'egg' ? (
            <EggCard
              egg={kanki}
              name={name}
              onMakeKimya={() => {
                setOpen(false);
                onMakeKimya();
              }}
            />
          ) : null}
        </View>
      </Sheet>
    </>
  );
}

function BornCard({ kanki, name }: { kanki: SharedKankiBorn; name: string }) {
  const { c } = useKit();
  const growth = kankiGrowth(kanki.nights);
  const label = growth.next
    ? tr.dm.kanki.growing(kanki.nights, growth.next.nights, tr.dm.kanki.stages[growth.next.stage])
    : tr.dm.kanki.grown(kanki.nights);
  return (
    <>
      <CachedSvg
        xml={sharedKankiXml(kanki.film, kanki.song, growth.stage, 'happy')}
        width={S.card.width}
        height={S.card.height}
      />
      <T v="title" center>
        {kankiName(kanki.moods)}
      </T>
      <T center>{kanki.ownFilm ? tr.dm.kanki.ownFilm(name) : tr.dm.kanki.friendFilm(name)}</T>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={label}
        style={{
          alignSelf: 'stretch',
          height: S.card.bar,
          borderRadius: S.card.bar / 2,
          overflow: 'hidden',
          backgroundColor: c.emptyMark,
          marginTop: SPACING[2],
        }}
      >
        <View
          style={{
            width: `${Math.round(growth.progress * 100)}%`,
            height: S.card.bar,
            borderRadius: S.card.bar / 2,
            backgroundColor: c.ink,
          }}
        />
      </View>
      <T center>{label}</T>
      <T v="fine" center>
        {tr.dm.kanki.rule}
      </T>
    </>
  );
}

function EggCard({
  egg,
  name,
  onMakeKimya,
}: {
  egg: SharedKankiEgg;
  name: string;
  onMakeKimya: () => void;
}) {
  return (
    <>
      <CachedSvg xml={KANKI_EGG_XML} width={S.card.width} height={S.card.height} />
      <T v="title" center>
        {tr.dm.kanki.eggTitle}
      </T>
      <T center>
        {egg.ownReady
          ? tr.dm.kanki.eggFriend(name)
          : egg.friendReady
            ? tr.dm.kanki.eggOwn(name)
            : tr.dm.kanki.eggBoth}
      </T>
      {egg.ownReady ? null : (
        <Btn
          block
          label={tr.dm.kanki.make}
          onPress={onMakeKimya}
          testID="shared-kanki-make"
          style={{ marginTop: SPACING[2] }}
        />
      )}
    </>
  );
}
