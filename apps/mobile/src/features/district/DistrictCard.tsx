import { APP_NAME } from '@shared/brand.ts';
import { secondsUntil } from '@shared/district.ts';
import { upperTr } from '@shared/trText.ts';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Image, type ImageSourcePropType, StyleSheet, View } from 'react-native';

import { CapIcon } from '@/aura/CapIcon';
import { Btn, T, useKit } from '@/aura/kit';
import { DriftPattern } from '@/motion/DriftPattern';
import { LiveShine } from '@/motion/LiveShine';
import { LogoPattern } from '@/motion/LogoPattern';
import { KIT, KIT_TYPE } from '@/theme/auraKit';
import { boxShadowParts, shadowParts } from '@/components/NativeShadow';
import { SkeletonBlock } from '@/components/Skeleton';
import { Wordmark } from '@/components/Wordmark';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { useLabOff } from '@/lib/drawLab';
import { useNarrow } from '@/lib/useNarrow';
import { useNow } from '@/lib/useNow';
import { EXPLORE } from '@/theme/explore';
import { gradientStyle } from '@/theme/gradient';
import { SEMT } from '@/theme/semt';
import { useTheme } from '@/theme/ThemeProvider';

import { districtScreen, useEnterDistrict } from './flow';
import { RISO } from './parts';
import { useDistrictState } from './queries';

// The buddy standing beside the gate (assets/riso/buddies).
const BUDDY = require('../../../assets/riso/buddies/riso_1a80a9.webp') as ImageSourcePropType;

// Keşfet's Semte Git card (SemteGitKesfet, GaleriSemteGit; docs/SPEC_V4.md §4.V): the question
// waiting ([Semte Git]), Geçit closed for today (the locked door, the time to 00:00), in the room
// (the time left, [Odaya dön]), outside the districts (no button), loading and error. The screen's
// one featured card (docs/design/iskelet.md → 5.1; tuval Kesfet): the ink ground, the live green
// dot, the gate a sticker turned a little with a buddy beside it, the prominent button. It stands in
// Keşfet's Semt tab, under the tab's heading (the owner's call, 26 Kasım).
export function DistrictCard() {
  const state = useDistrictState();
  const enter = useEnterDistrict({ replace: false });
  const now = useNow(30_000);
  const warn = useKit().c.warn;
  if (state.isPending) return <CardSkeleton />;
  if (!state.data) {
    return (
      <Frame door={RISO.door}>
        <Title>{tr.district.card.errorTitle}</Title>
        <Note>{tr.district.card.errorNote}</Note>
        <CardButton
          label={tr.common.retry}
          soft
          loading={state.isFetching}
          onPress={() => void state.refetch()}
        />
      </Frame>
    );
  }
  const s = state.data;
  const goOpen = (ref: string) => {
    const to = districtScreen(s, ref);
    if (to) router.push({ pathname: to, params: { ref } });
    else enter.mutate(ref);
  };
  // The districts anyone may enter wherever they are (Skall Semti): no position, each its own card
  // under the district's (the owner's call, 2 Aralık; before, a second button on this card). Not
  // while in a room: its card's [Odaya dön] is the way.
  const withOpen = (card: ReactNode) => (
    <View style={{ gap: EXPLORE.semtCards.gap }}>
      {card}
      {s.openDistricts.map((d) => (
        <OpenCard
          key={d.ref}
          name={d.name}
          testID={`district-card-open-${d.ref}`}
          loading={enter.isPending && enter.variables === d.ref}
          onPress={() => goOpen(d.ref)}
        />
      ))}
    </View>
  );
  const hm = (iso: string) => {
    const left = secondsUntil(iso, new Date(now));
    const minutes = Math.ceil(left / 60);
    return [Math.floor(minutes / 60), minutes % 60] as const;
  };
  if (s.session) {
    const grace = Date.parse(s.session.endsAt) <= now;
    const [h, m] = hm(s.session.endsAt);
    return (
      <Scene
        room
        open={s.openDistricts.some((d) => d.ref === s.session?.district.ref)}
        name={s.session.district.name}
        title={tr.district.card.inRoom(s.session.district.name)}
        meta={grace ? tr.district.continueChip : tr.district.leftAmount(h, m)}
        metaWord={grace ? undefined : tr.district.leftWord}
      >
        <CardButton
          label={tr.district.card.backToRoom}
          testID="district-card-room"
          onPress={() => router.push('/district/room')}
        />
      </Scene>
    );
  }
  if (s.located === 'outside') {
    return withOpen(
      <Frame door={RISO.doorLocked} still>
        <Title>{tr.district.card.outsideTitle}</Title>
        <Note>{tr.district.card.outsideNote}</Note>
      </Frame>,
    );
  }
  if (s.gate === 'failed') {
    const [h, m] = hm(s.retryAt ?? s.opensAt);
    return withOpen(
      <Frame door={RISO.doorLocked} still>
        <Title>{tr.district.card.closedTitle}</Title>
        <Note>{tr.district.card.closedNote}</Note>
        <Meta text={tr.district.card.opensIn(h, m)} />
      </Frame>,
    );
  }
  const go = () => {
    const to = districtScreen(s);
    if (to) router.push(to);
    else enter.mutate();
  };
  return withOpen(
    <Scene
      name={s.district?.name ?? null}
      title={tr.district.card.openTitle(s.district?.name ?? null)}
      note={tr.district.card.openNote}
    >
      <CardButton
        label={tr.district.card.go}
        testID="district-card-go"
        loading={enter.isPending && enter.variables === undefined}
        onPress={go}
      />
      {enter.isError ? (
        <T v="fine" color={warn}>
          {errorMessage(enter.error)}
        </T>
      ) : null}
    </Scene>,
  );
}

// Skall Semti's card (the owner's pick, 2 Aralık, C "Tam desen"): the skall pattern filling the
// card, a veil from the left, on it the wordmark and the rest of the name ("Semti"), the note that
// no position is asked, the button. Its size is the district card's.
function OpenCard({
  name,
  loading,
  onPress,
  testID,
}: {
  name: string;
  loading: boolean;
  onPress: () => void;
  testID: string;
}) {
  const { scheme } = useKit();
  const k = EXPLORE.scene;
  const o = EXPLORE.semtCards.open;
  const p = EXPLORE.special.pattern;
  // "Skall Semti": the wordmark says the first word.
  const rest = name.toLocaleLowerCase('tr').startsWith(APP_NAME.toLocaleLowerCase('tr'))
    ? name.slice(APP_NAME.length).trim()
    : null;
  return (
    <View
      testID={`${testID}-card`}
      style={{
        minHeight: k.minHeight,
        borderRadius: k.radius,
        overflow: 'hidden',
        backgroundColor: p.ground[scheme],
      }}
    >
      <LogoPattern
        look={{ ...p, cols: o.cols, rows: o.rows, ground: p.ground[scheme], ink: p.ink[scheme] }}
      />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, gradientStyle(o.veil[scheme])]} />
      <View style={{ flex: 1, padding: k.pad, alignItems: 'flex-start' }}>
        {rest !== null ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: o.logoGap }}>
            <Wordmark height={o.logo} />
            {rest ? (
              <T v="semtTitle" color={o.title[scheme]}>
                {rest}
              </T>
            ) : null}
          </View>
        ) : (
          <T v="semtTitle" color={o.title[scheme]}>
            {name}
          </T>
        )}
        <View style={{ marginTop: k.noteTop }}>
          <T v="semtNote" color={o.note[scheme]}>
            {tr.district.card.openNoteAnywhere}
          </T>
        </View>
        <View style={{ flexGrow: 1 }} />
        <CardButton
          label={tr.district.card.goOpen(name)}
          testID={testID}
          loading={loading}
          onPress={onPress}
        />
      </View>
    </View>
  );
}

// The card (the owner's pick, 2 Aralık, A "Ad deseni"; before, the gate's New Year scene): the
// district's own name in tilted rows drifting over its green ground, a veil from the left, on it
// the words (the eyebrow, the title, its line or the time left in the room, the button at the
// foot). In the room the eyebrow is pink.
function Scene({
  room,
  open,
  name,
  title,
  note,
  meta,
  metaWord,
  children,
}: {
  room?: boolean;
  // In the room of a district anyone may enter (Skall Semti): its own card's skall pattern and
  // inks behind the words (the owner's ask, 2 Aralık); a district's room keeps its green.
  open?: boolean;
  // The district's name, the pattern's word (none known: "Semt").
  name: string | null;
  title: string;
  note?: string;
  // The time in bold, then its word (KesfetSemtIcerde `.tm`: `<b>1 sa 24 dk</b> kaldı`).
  meta?: string;
  metaWord?: string;
  children: ReactNode;
}) {
  const { scheme } = useKit();
  const k = EXPLORE.scene;
  const d = EXPLORE.semtCards.district;
  const o = EXPLORE.semtCards.open;
  const p = EXPLORE.special.pattern;
  const eyebrow = room ? k.roomEyebrow : d.eyebrow[scheme];
  const ink = open
    ? { title: o.title[scheme], note: o.note[scheme], meta: o.note[scheme] }
    : { title: d.title[scheme], note: d.note[scheme], meta: d.meta[scheme] };
  return (
    <View
      testID="district-card"
      style={{
        minHeight: k.minHeight,
        borderRadius: k.radius,
        overflow: 'hidden',
        backgroundColor: open ? p.ground[scheme] : d.ground[scheme],
      }}
    >
      {open ? (
        <LogoPattern
          look={{ ...p, cols: o.cols, rows: o.rows, ground: p.ground[scheme], ink: p.ink[scheme] }}
        />
      ) : (
        <DriftPattern
          look={d.pattern}
          item={
            <T v="fine" strong color={d.ink[scheme]}>
              {name ?? tr.district.card.patternWord}
            </T>
          }
        />
      )}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, gradientStyle((open ? o.veil : d.veil)[scheme])]}
      />
      <View style={{ flex: 1, padding: k.pad, alignItems: 'flex-start' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: k.eyebrowGap }}>
          <LiveShine
            text={upperTr(room ? tr.district.card.roomEyebrow : tr.district.card.sceneEyebrow)}
            style={KIT_TYPE.kesfetEyebrow}
            color={eyebrow}
            light={room ? k.roomDot : KIT.liveShine.light[scheme]}
          />
        </View>
        <View style={{ marginTop: k.titleTop }}>
          <T v="semtTitle" color={ink.title}>
            {title}
          </T>
        </View>
        {note ? (
          <View style={{ marginTop: k.noteTop }}>
            <T v="semtNote" color={ink.note}>
              {note}
            </T>
          </View>
        ) : null}
        {meta ? (
          <View
            style={{
              marginTop: k.metaTop,
              flexDirection: 'row',
              alignItems: 'center',
              gap: k.metaGap,
            }}
          >
            <CapIcon name="clock" color={eyebrow} size={k.metaIcon} />
            <T v="semtMeta" strong={metaWord !== undefined} color={metaWord ? ink.title : ink.meta}>
              {meta}
            </T>
            {metaWord ? (
              <T v="semtMeta" color={ink.meta}>
                {metaWord}
              </T>
            ) : null}
          </View>
        ) : null}
        <View style={{ flexGrow: 1 }} />
        {children}
      </View>
    </View>
  );
}
// The card's inks: the board's on the ink ground (tuval Kesfet), the theme's feature card in the
// dark scheme (not drawn on the board).
function useCardInk(): { eyebrow: string; title: string; note: string } {
  const { scheme } = useKit();
  const { colors } = useTheme();
  const d = EXPLORE[scheme].district;
  return d
    ? { eyebrow: d.eyebrow, title: d.title, note: d.note }
    : { eyebrow: SEMT.eyebrow.light, title: colors.onFeature, note: colors.featureMuted };
}

function Title({ children }: { children: ReactNode }) {
  return (
    <T v="districtTitle" color={useCardInk().title}>
      {children}
    </T>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <T v="districtNote" color={useCardInk().note}>
      {children}
    </T>
  );
}

// The card's ground: the board's deep green to the ink with its glow at the top right, its shadow
// and top light; the dark scheme's feature colour.
function Ground({ children, testID }: { children: ReactNode; testID: string }) {
  const { scheme } = useKit();
  const { colors } = useTheme();
  const d = EXPLORE[scheme].district;
  const c = EXPLORE.district;
  const shadow = shadowParts(useLabOff('golge'), d?.shadow, d?.inset, c.radius);
  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: c.gap,
        padding: c.pad,
        borderRadius: c.radius,
        boxShadow: shadow.boxShadow,
        ...(d ? gradientStyle(d.ground) : { backgroundColor: colors.feature }),
      }}
    >
      {shadow.node}
      {d ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: c.radius, overflow: 'hidden' },
            gradientStyle(d.glow),
          ]}
        />
      ) : null}
      {children}
    </View>
  );
}

// `.sg-card` on the ink: the words on the left, the gate and its buddy on the right. `still`: the
// gate is shut (outside the districts, Geçit closed), the dot does not beat.
function Frame({
  door,
  still,
  children,
}: {
  door: ImageSourcePropType;
  still?: boolean;
  children: ReactNode;
}) {
  const ink = useCardInk();
  const c = EXPLORE.district;
  return (
    <Ground testID="district-card">
      <View style={{ flex: 1, minWidth: 0, gap: c.lineGap }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: c.eyebrowGap }}>
          {still ? (
            <T v="districtEyebrow" color={ink.eyebrow}>
              {upperTr(tr.district.eyebrow)}
            </T>
          ) : (
            <LiveShine
              text={upperTr(tr.district.eyebrow)}
              style={KIT_TYPE.districtEyebrow}
              color={ink.eyebrow}
              light={KIT.white}
            />
          )}
        </View>
        {children}
      </View>
      <Sticker source={door} />
    </Ground>
  );
}

// The gate as a sticker (a white edge, turned a little) and a buddy standing over its lower left.
// At 320 dp or the largest text the gate is drawn smaller, so the words keep their room.
function Sticker({ source }: { source: ImageSourcePropType }) {
  const { scheme } = useKit();
  const k = useNarrow() ? EXPLORE.district.narrowArt : 1;
  const c = EXPLORE.district;
  const d = {
    ...c.door,
    width: c.door.width * k,
    height: c.door.height * k,
    radius: c.door.radius * k,
  };
  const shadow = boxShadowParts(
    useLabOff('golge'),
    EXPLORE[scheme].district?.doorShadow ?? SEMT.card.door.shadow,
    d.radius,
  );
  return (
    <View accessible={false} style={{ width: c.art.width * k, height: c.art.height * k }}>
      <View
        style={{
          width: d.width,
          height: d.height,
          borderRadius: d.radius,
          borderWidth: d.edge,
          borderColor: SEMT.card.stickerEdge,
          backgroundColor: SEMT.card.stickerEdge,
          boxShadow: shadow.boxShadow,
          transform: [{ rotate: d.tilt }],
        }}
      >
        {shadow.node}
        <View style={{ flex: 1, borderRadius: d.radius - d.edge, overflow: 'hidden' }}>
          <Image
            source={source}
            fadeDuration={0}
            resizeMode="cover"
            style={{ width: d.width - d.edge * 2, height: d.height - d.edge * 2 }}
          />
        </View>
      </View>
      <Image
        source={BUDDY}
        fadeDuration={0}
        resizeMode="contain"
        style={{
          position: 'absolute',
          left: c.buddy.left * k,
          bottom: c.buddy.bottom * k,
          width: c.buddy.width * k,
          height: c.buddy.height * k,
        }}
      />
    </View>
  );
}

// `.sg-meta`: the clock and the time.
function Meta({ text }: { text: string }) {
  const ink = useCardInk();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: SEMT.card.meta.gap,
      }}
    >
      <CapIcon name="clock" color={ink.eyebrow} size={SEMT.card.meta.icon} />
      <T v="fine" strong color={ink.title}>
        {text}
      </T>
    </View>
  );
}

function CardButton({
  label,
  onPress,
  loading,
  soft,
  testID,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  soft?: boolean;
  testID?: string;
}) {
  return (
    <View style={{ flexDirection: 'row', marginTop: EXPLORE.district.buttonTop }}>
      <Btn
        sm
        variant={soft ? 'glassy' : 'primary'}
        label={label}
        loading={loading}
        testID={testID}
        onPress={onPress}
        look={{ padLeft: EXPLORE.scene.buttonPadX, padRight: EXPLORE.scene.buttonPadX }}
      />
    </View>
  );
}

// "Kart · yükleniyor": the blanks where the words go and the gate's place, on the card's own
// ground: capsules in the mark's colours, breathing in turn (BekHepsi 6C, components/Skeleton).
function CardSkeleton() {
  const c = SEMT.card;
  const art = EXPLORE.district;
  return (
    <Ground testID="district-card-loading">
      <View
        accessible
        accessibilityLabel={tr.district.card.loading}
        style={{ flex: 1, gap: c.skeleton.gap }}
      >
        <SkeletonBlock
          tone={0}
          width={c.skeleton.eyebrow.width}
          height={c.skeleton.eyebrow.height}
        />
        <SkeletonBlock tone={1} width={c.skeleton.title.width} height={c.skeleton.title.height} />
        <SkeletonBlock tone={2} width={c.skeleton.line.width} height={c.skeleton.line.height} />
        <SkeletonBlock
          tone={0}
          row={3}
          shape
          width={c.skeleton.button.width}
          height={c.skeleton.button.height}
          style={{ marginTop: art.buttonTop }}
        />
      </View>
      <SkeletonBlock
        tone={1}
        row={1}
        shape
        width={art.door.width}
        height={art.door.height}
        radius={art.door.width / 2}
      />
    </Ground>
  );
}
