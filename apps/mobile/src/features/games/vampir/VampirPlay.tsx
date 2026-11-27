import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  aliveSeats,
  nightTargets,
  VAMPIR,
  type VampirPhase,
  type VampirState,
  type VampirView,
  voteTally,
  votersFor,
} from '@shared/vampir.ts';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Loader } from '@/components/Loader';
import { useAdvanceClock } from '@/features/games/useAdvanceClock';
import { useSecondsLeft } from '@/features/games/useSecondsLeft';
import { roomKeys } from '@/features/rooms/queries';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { vampirApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { haptic } from '@/lib/haptics';
import { ICON } from '@/theme/tokens';
import { VAMPIR_STAGE as S, VAMPIR_TYPE as T } from '@/theme/vampir';

import { type SceneLight } from './roleArt';
import { type Faces, nameOf } from './VampirParts';
import { RolePhase, RoleSheet } from './VampirScreens';
import {
  Backdrop,
  BlurPanel,
  Dial,
  FootWords,
  GoneFace,
  Hud,
  MoonDot,
  PillSticker,
  SeatGrid,
  StickerBtn,
  SunDot,
  TieScales,
  type TileLook,
  useStage,
  Words,
} from './VampirStage';

const MAX_FONT = 1.15;

// Each phase's light (the owner's design, 27 Kasım): the night for the role card and the night, the
// dawn for the morning, the day and the vote; the verdict the dawn going dark.
const LIGHT_OF: Record<VampirPhase, SceneLight> = {
  role: 'night',
  night: 'night',
  morning: 'dawn',
  day: 'dawn',
  vote: 'dawn',
  verdict: 'dawn',
};
const SECONDS_OF: Record<VampirPhase, number> = {
  role: VAMPIR.roleSeconds,
  night: VAMPIR.nightSeconds,
  morning: VAMPIR.morningSeconds,
  day: VAMPIR.daySeconds,
  vote: VAMPIR.voteSeconds,
  verdict: VAMPIR.verdictSeconds,
};

const vampirKeys = {
  view: (roomId: string, gameNo: number, step: number) =>
    ['vampirView', roomId, gameNo, step] as const,
};

// What only this phone may know (vampir/view): read again with every new phase; a vampire's at
// night also with every choice someone makes (the table sees only that one more chose).
function useView(roomId: string, state: VampirState) {
  const queryClient = useQueryClient();
  const key = vampirKeys.view(roomId, state.gameNo, state.step);
  const query = useQuery({
    queryKey: key,
    queryFn: () => vampirApi.view(roomId),
    staleTime: Infinity,
    placeholderData: (previous) => previous,
  });
  const vampire = query.data?.role === 'vampir';
  const acted = state.phase === 'night' ? state.acted : 0;
  // The key is the step's; only `acted` moving reads again.
  const readAgain = useEffectEvent(() => void queryClient.invalidateQueries({ queryKey: key }));
  useEffect(() => {
    if (vampire && acted > 0) readAgain();
  }, [vampire, acted]);
  return query;
}

// The server's clock: when the phase's time is up any phone moves it on (vampir/advance,
// idempotent); while the phase stays, again every few seconds.
function useAdvance(roomId: string, state: VampirState) {
  useAdvanceClock(roomId, state.endsAt, state.step, () => vampirApi.advance(roomId));
}

// The game in the cartoon village (the owner's design, 27 Kasım; the artifact's screens 2 to 8):
// the village behind, the top bar, the dial, the panel with the phase's words and everyone's card,
// the foot with its button. "Rolüm" opens the card in a sheet.
export function VampirPlay({
  roomId,
  state,
  faces,
  owner,
  onExit,
}: {
  roomId: string;
  state: VampirState;
  faces: Faces;
  owner: boolean;
  onExit: () => void;
}) {
  const queryClient = useQueryClient();
  useAdvance(roomId, state);
  const view = useView(roomId, state);
  const my = view.data;
  const role = my?.role ?? null;
  const me = faces.me;
  const alive = aliveSeats(state);
  const amAlive = role !== null && alive.includes(me);
  const endsAt = Date.parse(state.endsAt);
  const light = LIGHT_OF[state.phase];

  // The person's own death or elimination is felt once.
  const gone = state.dead.some((d) => d.sid === me);
  const wasGone = useRef(gone);
  useEffect(() => {
    if (gone && !wasGone.current) haptic('timeUp');
    wasGone.current = gone;
  }, [gone]);

  // A choice at the table, for the night's pick or the day's vote; a new phase clears it.
  const [sel, setSel] = useState<string | null>(null);
  const [selStep, setSelStep] = useState(state.step);
  // The role card held, and whether it has been (the card is seen before "Hazırım").
  const [holding, setHolding] = useState(false);
  const [seenRole, setSeenRole] = useState(false);
  const [peek, setPeek] = useState(false);
  if (selStep !== state.step) {
    setSelStep(state.step);
    setSel(null);
    setHolding(false);
  }
  const choose = (sid: string) => {
    setSel(sid);
    haptic('selection');
  };
  const hold = (held: boolean) => {
    setHolding(held);
    if (held) {
      setSeenRole(true);
      haptic('selection');
    }
  };

  const reread = () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) });
  const ready = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => vampirApi.ready(roomId, state.step),
    onSettled: reread,
  });
  const begin = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => vampirApi.begin(roomId, state.step),
    onSettled: reread,
  });
  const pick = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (target: string) => vampirApi.pick(roomId, state.step, target),
    onSuccess: (next: VampirView) =>
      queryClient.setQueryData(vampirKeys.view(roomId, state.gameNo, state.step), next),
    onSettled: reread,
  });
  const toVote = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => vampirApi.toVote(roomId, state.step),
    onSettled: reread,
  });
  const vote = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (target: string) => vampirApi.vote(roomId, state.step, target),
    onSettled: reread,
  });
  const failed = ready.error ?? begin.error ?? pick.error ?? toVote.error ?? vote.error;
  const error = failed ? errorMessage(failed) : null;

  const deadSet = new Set(state.dead.map((d) => d.sid));
  const seated = state.seats.filter((s) => faces.people.has(s) || deadSet.has(s));
  const mates = my && my.role !== null ? my.mates : [];
  const vampire = role === 'vampir';
  const matesLine =
    vampire && mates.length > 0 ? tr.vampir.mates(mates.map((m) => nameOf(faces, m))) : null;
  const L = S.light[light];

  // A card's look: the light's fill, a vampire's mates in theirs, the dead greyed.
  const base = (sid: string): TileLook => {
    const dead = deadSet.has(sid);
    const ally = vampire && (mates.includes(sid) || sid === me);
    return {
      sid,
      name: nameOf(faces, sid),
      fill: dead ? S.tileDead : ally ? L.tileAlly : L.tile,
      ink: S.white,
      dead,
      sub: dead ? tr.vampir.gone : ally ? tr.vampir.roles.vampir.name : undefined,
      subInk: dead ? S.pinkSoft : ally ? S.pinkSoft : L.soft,
    };
  };

  // The top bar's right: "Rolüm" opening the card's sheet, or what the person is now.
  const right = !my ? null : role === null ? (
    <PillSticker light={light} label={tr.vampir.watching} />
  ) : !amAlive && state.phase !== 'role' ? (
    <PillSticker light={light} label={tr.vampir.dead} />
  ) : state.phase === 'role' ? (
    <SecondsSticker endsAt={endsAt} light={light} />
  ) : (
    <PillSticker
      light={light}
      tone="accent"
      label={tr.vampir.myRole}
      a11y={tr.vampir.myRoleLabel}
      testID="vampir-peek"
      onPress={() => {
        setPeek(true);
        haptic('selection');
      }}
    />
  );

  const sheet =
    peek && role !== null ? (
      <RoleSheet
        role={role}
        mates={matesLine}
        onClose={() => setPeek(false)}
        status={<SheetTime endsAt={endsAt} label={sheetLabel(state)} />}
      />
    ) : null;

  if (!my) {
    // The phone's own view on its way: the night with no one at the table and the loader in the
    // panel; if it cannot be read, the error in the panel with "Tekrar dene".
    return (
      <GamePage
        light="night"
        pill={<PillSticker light="night" label={tr.vampir.seeRole} />}
        onExit={onExit}
        looks={[]}
        faces={faces}
        middle={
          view.isError ? (
            <ViewError retrying={view.isFetching} onRetry={() => void view.refetch()} />
          ) : (
            <View style={styles.center}>
              <Loader kind="seesaw" size={ICON.xl} label={tr.common.loading} />
            </View>
          )
        }
      />
    );
  }

  if (state.phase === 'role') {
    if (role === null) {
      return (
        <GamePage
          light="night"
          pill={<PillSticker light="night" label={tr.vampir.seeRole} />}
          onExit={onExit}
          right={right}
          faces={faces}
          looks={seated.map(base)}
          words={{ title: tr.vampir.dealing, note: tr.vampir.dealingNote }}
        />
      );
    }
    const amReady = state.ready.includes(me);
    const allReady = seated.every((s) => state.ready.includes(s));
    const readyOff = amReady || !seenRole;
    const readyLabel = amReady ? tr.vampir.waitingOthers : tr.vampir.ready;
    return (
      <>
        <StatusBar style="light" />
        <RolePhase
          role={role}
          mates={matesLine}
          holding={holding}
          onHold={hold}
          ready={state.ready.length}
          total={seated.length}
          title={holding ? tr.vampir.roleIs(tr.vampir.roles[role].name) : tr.vampir.cardTitle}
          note={holding ? tr.vampir.roles[role].about : tr.vampir.cardNote}
          onExit={onExit}
          right={right}
          error={error}
          foot={
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {owner ? (
                <View style={{ flex: 1 }}>
                  <StickerBtn
                    testID="vampir-begin"
                    light="night"
                    tone="cream"
                    label={tr.vampir.beginNight}
                    disabled={!allReady}
                    loading={begin.isPending}
                    onPress={() => begin.mutate()}
                  />
                </View>
              ) : null}
              <View style={{ flex: 1 }}>
                <StickerBtn
                  testID="vampir-ready"
                  light="night"
                  label={readyLabel}
                  disabled={readyOff}
                  loading={ready.isPending}
                  onPress={() => ready.mutate()}
                />
              </View>
            </View>
          }
        />
      </>
    );
  }

  let title: string | undefined;
  let note: string | undefined;
  let lead: ReactNode = null;
  let looks: TileLook[] = seated.map(base);
  let onChoose: ((sid: string) => void) | undefined;
  let foot: ReactNode = null;
  let pillLabel = '';
  let pillIcon: ReactNode = <SunDot />;
  const btnTone = light === 'night' ? 'coral' : 'gold';

  if (state.phase === 'night') {
    pillIcon = <MoonDot />;
    pillLabel =
      amAlive && role !== null
        ? tr.vampir.phaseOf(tr.vampir.night(state.round), tr.vampir.roles[role].name)
        : tr.vampir.night(state.round);
    if (!amAlive || my.role === null) {
      title = my.role === null ? tr.vampir.nightGoesOn : tr.vampir.deadTalk;
      note = my.role === null ? tr.vampir.everyoneChooses : tr.vampir.deadNight;
      foot = <FootWords>{tr.vampir.nightGoesOn}</FootWords>;
    } else {
      // A vampire sees the other vampires' picks (rule 3): their faces on the card they chose.
      const pickedBy = new Map<string, string[]>();
      if (vampire) {
        for (const [v, t] of Object.entries(my.matePicks)) {
          pickedBy.set(t, [...(pickedBy.get(t) ?? []), v]);
        }
      }
      if (my.pick) {
        const chosen = my.pick;
        const seen = my.role === 'gozcu' ? my.seen.find((s) => s.sid === chosen) : undefined;
        title = seen
          ? seen.vampire
            ? tr.vampir.seerYes(nameOf(faces, chosen))
            : tr.vampir.seerNo(nameOf(faces, chosen))
          : tr.vampir.choiceOf(nameOf(faces, chosen));
        note = seen
          ? seen.vampire
            ? tr.vampir.seerYesNote
            : tr.vampir.seerNoNote
          : vampire
            ? tr.vampir.choiceVampir
            : my.role === 'doktor'
              ? tr.vampir.choiceDoktor
              : tr.vampir.choiceHidden;
        looks = seated.map((s) => {
          const b = base(s);
          return s === chosen
            ? {
                ...b,
                fill: S.coral,
                ink: S.ink,
                lift: true,
                sub: tr.vampir.yourPick,
                subInk: S.ink,
                corner: pickedBy.get(s),
              }
            : { ...b, corner: pickedBy.get(s) };
        });
        foot = <FootWords>{tr.vampir.everyoneChooses}</FootWords>;
      } else {
        const targets = nightTargets(state, me, my.role, my.mates, my.lastSave);
        title = tr.vampir.roles[my.role].ask;
        note = tr.vampir.roles[my.role].askNote;
        looks = seated.map((s) => {
          const b = base(s);
          const on = sel === s;
          const can = targets.includes(s);
          return {
            ...b,
            fill: on ? S.coral : b.fill,
            ink: on ? S.ink : b.ink,
            lift: on,
            sub: on ? tr.vampir.yourPick : b.sub,
            subInk: on ? S.ink : b.subInk,
            dim: !can && !b.dead && s !== me && !(vampire && mates.includes(s)),
            corner: pickedBy.get(s),
          };
        });
        onChoose = (sid) => {
          if (targets.includes(sid)) choose(sid);
        };
        foot = (
          <StickerBtn
            testID="vampir-pick"
            light={light}
            tone={btnTone}
            label={tr.vampir.choose}
            disabled={!sel || !targets.includes(sel)}
            loading={pick.isPending}
            onPress={() => sel && pick.mutate(sel)}
          />
        );
      }
    }
  } else if (state.phase === 'morning') {
    pillLabel = tr.vampir.morningTitle;
    // The dead person's role stays hidden until the end (K-80).
    const v = state.victim;
    title = v
      ? v === me
        ? tr.vampir.youDied
        : tr.vampir.died(nameOf(faces, v))
      : tr.vampir.nobodyDied;
    note = v ? (v === me ? tr.vampir.youDiedNote : tr.vampir.roleHidden) : tr.vampir.nobodyDiedNote;
    lead = v ? <GoneFace faces={faces} sid={v} /> : null;
    foot = <FootWords>{state.winner ? tr.vampir.result : tr.vampir.dayStarts}</FootWords>;
  } else if (state.phase === 'day') {
    pillLabel = tr.vampir.day(state.round);
    title = tr.vampir.whoIs;
    note = tr.vampir.talk;
    foot =
      role === null || !amAlive ? (
        <FootWords>{role === null ? tr.vampir.watchTalk : tr.vampir.deadWatch}</FootWords>
      ) : owner ? (
        <StickerBtn
          testID="vampir-to-vote"
          light={light}
          tone={btnTone}
          label={tr.vampir.toVote}
          loading={toVote.isPending}
          onPress={() => toVote.mutate()}
        />
      ) : (
        <FootWords>{tr.vampir.voteOpensNote}</FootWords>
      );
  } else if (state.phase === 'vote') {
    pillLabel = tr.vampir.phaseOf(tr.vampir.day(state.round), tr.vampir.voting);
    const tally = voteTally(state);
    const mine = state.votes[me];
    const canVote = amAlive && !mine;
    const living = new Set(alive);
    title = canVote
      ? tr.vampir.whoOut
      : mine
        ? tr.vampir.yourVote(nameOf(faces, mine))
        : role === null
          ? tr.vampir.voteGoesOn
          : tr.vampir.deadNoVote;
    note = canVote ? tr.vampir.voteNote : tr.vampir.everyoneVotes;
    const counts = seated.map((s) => tally[s] ?? 0);
    const max = Math.max(0, ...counts);
    const leaders = counts.filter((n) => n === max && max > 0).length;
    const chosen = canVote ? sel : (mine ?? null);
    looks = seated.map((s, i) => {
      const b = base(s);
      const n = counts[i] ?? 0;
      const lead = leaders === 1 && n === max;
      const on = chosen === s;
      return {
        ...b,
        fill: lead ? S.gold : on ? L.soft : b.fill,
        ink: lead || on ? S.ink : b.ink,
        lift: lead,
        voters: votersFor(state, s),
        sub: n > 0 ? tr.vampir.votes(n) : on ? tr.vampir.yourPick : b.sub,
        subInk: lead || on ? S.deep : n > 0 ? S.gold : b.subInk,
      };
    });
    onChoose = canVote
      ? (sid) => {
          if (living.has(sid) && sid !== me) choose(sid);
        }
      : undefined;
    foot = canVote ? (
      <StickerBtn
        testID="vampir-vote"
        light={light}
        tone={btnTone}
        label={tr.vampir.giveVote}
        disabled={!sel || sel === me}
        loading={vote.isPending}
        onPress={() => sel && vote.mutate(sel)}
      />
    ) : (
      <FootWords>{tr.vampir.voteGoesOn}</FootWords>
    );
  } else {
    pillLabel = tr.vampir.voteOver;
    // The one voted out keeps their role hidden until the end (K-80).
    const o = state.out;
    title = o ? (o === me ? tr.vampir.youOut : tr.vampir.out(nameOf(faces, o))) : tr.vampir.tie;
    note = o ? tr.vampir.roleHidden : tr.vampir.tieNote;
    lead = o ? (
      <GoneFace faces={faces} sid={o} votes={tr.vampir.votes(votersFor(state, o).length)} />
    ) : (
      <TieScales />
    );
    looks = seated.map((s) => {
      const b = base(s);
      return s === o ? { ...b, sub: tr.vampir.outTag, subInk: S.gold } : b;
    });
    foot = <FootWords>{state.winner ? tr.vampir.result : tr.vampir.nightComes}</FootWords>;
  }

  return (
    <>
      <GamePage
        light={light}
        dusk={state.phase === 'verdict'}
        talk={state.phase === 'day'}
        pill={<PillSticker light={light} label={pillLabel} icon={pillIcon} />}
        onExit={onExit}
        right={right}
        dial={{ endsAt, total: SECONDS_OF[state.phase] }}
        faces={faces}
        looks={looks}
        onChoose={onChoose}
        words={{ title, note }}
        lead={lead}
        foot={foot}
        error={error}
      />
      {sheet}
    </>
  );
}

// The role card's seconds in the top bar's right while the cards are dealt.
function SecondsSticker({ endsAt, light }: { endsAt: number; light: SceneLight }) {
  const left = useSecondsLeft(endsAt);
  return (
    <PillSticker light={light} label={String(left)} a11y={tr.vampir.timeLeftLabel(String(left))} />
  );
}

// The phase going on, under the card in "Rolüm".
function sheetLabel(state: VampirState): string {
  switch (state.phase) {
    case 'night':
      return tr.vampir.nightGoesOn;
    case 'vote':
      return tr.vampir.voteGoesOn;
    case 'morning':
      return tr.vampir.morningTitle;
    case 'verdict':
      return tr.vampir.voteOver;
    default:
      return tr.vampir.day(state.round);
  }
}

// Under the card in "Rolüm": the phase going on and its time.
function SheetTime({ endsAt, label }: { endsAt: number; label: string }) {
  const left = useSecondsLeft(endsAt);
  const clock =
    left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : `${left}`;
  return (
    <View style={styles.sheetTime}>
      <Text maxFontSizeMultiplier={MAX_FONT} style={[T.note, { color: S.light.night.note }]}>
        {tr.vampir.sheetTime(label, clock)}
      </Text>
    </View>
  );
}

// The phone's own view could not be read: the app's words and "Tekrar dene" in the panel.
function ViewError({ retrying, onRetry }: { retrying: boolean; onRetry: () => void }) {
  return (
    <View accessibilityRole="alert" style={[styles.center, { gap: 16 }]}>
      <Text
        maxFontSizeMultiplier={MAX_FONT}
        style={[T.title, { color: S.white, textAlign: 'center' }]}
      >
        {tr.common.genericError}
      </Text>
      <View style={{ alignSelf: 'stretch' }}>
        <StickerBtn
          testID="vampir-retry"
          light="night"
          tone="cream"
          label={tr.common.retry}
          loading={retrying}
          onPress={onRetry}
        />
      </View>
    </View>
  );
}

// The page: the village, the top bar, the dial, the panel (the words and the cards, or `middle`),
// the foot and an error over it.
export function GamePage({
  light,
  dusk,
  talk,
  pill,
  onExit,
  right,
  dial,
  faces,
  looks,
  onChoose,
  words,
  lead,
  middle,
  hero,
  foot,
  error,
}: {
  light: SceneLight;
  dusk?: boolean;
  talk?: boolean;
  pill: ReactNode;
  onExit: () => void;
  right?: ReactNode;
  dial?: { endsAt: number; total: number };
  faces: Faces;
  looks: readonly TileLook[];
  onChoose?: (sid: string) => void;
  words?: { title?: string; note?: string; titleInk?: string };
  lead?: ReactNode;
  middle?: ReactNode;
  // Over the village under the top bar (the end's winning card).
  hero?: ReactNode;
  foot?: ReactNode;
  error?: string | null;
}) {
  const { panelTop, panelBottom, footBottom, footH } = useStage();
  const [gridH, setGridH] = useState(0);
  return (
    <View style={{ flex: 1, backgroundColor: S.light[light].ground }} testID="vampir-game">
      <StatusBar style="light" />
      <Backdrop light={light} dusk={dusk} talk={talk} />
      <Hud light={light} exitLabel={tr.vampir.exit} onExit={onExit} middle={pill} right={right} />
      {dial ? <Dial endsAt={dial.endsAt} total={dial.total} light={light} /> : null}
      {hero}
      <BlurPanel
        light={light}
        top={panelTop}
        bottom={panelBottom}
        side={S.size.panelSide}
        radius={S.size.panelRadius}
        tint={S.light[light].panel}
      >
        <View
          style={{ flex: 1, paddingHorizontal: S.size.panelPad - S.size.panelSide, paddingTop: 12 }}
        >
          {middle ?? (
            <>
              <Words
                light={light}
                title={words?.title}
                note={words?.note}
                titleInk={words?.titleInk}
                lead={lead}
              />
              <View
                style={{ flex: 1, justifyContent: 'flex-start', paddingTop: 22, paddingBottom: 16 }}
                onLayout={(e) => setGridH(Math.round(e.nativeEvent.layout.height) - 38)}
              >
                {gridH > 0 ? (
                  <SeatGrid faces={faces} looks={looks} onChoose={onChoose} height={gridH} />
                ) : null}
              </View>
            </>
          )}
        </View>
      </BlurPanel>
      {error ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.note, styles.error, { bottom: footBottom + footH + 4 }]}
        >
          {error}
        </Text>
      ) : null}
      {foot ? (
        <BlurPanel
          light={light}
          bottom={footBottom}
          side={S.size.footSide}
          radius={S.size.footRadius}
          tint={S.light[light].foot}
        >
          <View style={{ padding: S.size.footPad }}>{foot}</View>
        </BlurPanel>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  error: { position: 'absolute', left: 24, right: 24, textAlign: 'center', color: S.pinkSoft },
  sheetTime: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: S.light.night.ground,
    borderWidth: 2,
    borderColor: S.ink,
  },
});
