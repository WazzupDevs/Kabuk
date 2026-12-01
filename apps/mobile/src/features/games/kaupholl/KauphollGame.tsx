import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { readPregame } from '@shared/gameFrame.ts';
import {
  activeSeats,
  fewQuestions,
  formatTrNumber,
  isPlayer,
  KAUPHOLL,
  type KauphollAnswer,
  type KauphollCoins,
  type KauphollPhase,
  type KauphollSlice,
  type KauphollView,
} from '@shared/kaupholl.ts';
import { upperTr } from '@shared/trText.ts';
import { router } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { confirmGameExit } from '@/features/games/gameExit';
import { useAdvanceClock } from '@/features/games/useAdvanceClock';
import { useTimeUp } from '@/features/games/useSecondsLeft';
import { roomKeys, type TablePerson } from '@/features/rooms/queries';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { ApiError, kauphollApi, probeConnection, roomsApi } from '@/lib/api';
import { noteSuccess, useConnection } from '@/lib/connection';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { haptic } from '@/lib/haptics';
import { GameLogo } from '@/motion/GameLogo';
import { Tap } from '@/motion/Tap';
import { Enter, FlipCard, Run, Sway } from '@/motion/VampirMotion';
import { KAUPHOLL_STAGE as S, KAUPHOLL_STAGE_TYPE as T } from '@/theme/kauphollStage';
import { DarkGameScope } from '@/theme/ThemeProvider';

import { Face, type Faces, nameOf } from '../riso/RisoParts';
import { KAUPHOLL_LOGO, kauphollCizgi } from './kauphollCizgi';
import {
  Backdrop,
  CHAT_ICON,
  Coin,
  CoinTimer,
  ErrorCover,
  Foot,
  Hole,
  Hud,
  MAX_FONT,
  Odds,
  Panel,
  Paper,
  PillSticker,
  RingFace,
  RoundSticker,
  StickerBtn,
  useStage,
} from './KauphollStage';
import {
  chipCounts,
  coinsLeft,
  editGuess,
  endWords,
  formatGuess,
  guessValue,
  type KauphollTable,
  type Lane,
  laneSettle,
  laneStart,
  laneSubmit,
  type LaneSend,
  rawOf,
  readKauphollResult,
  readKauphollState,
  scoreRows,
  stakesOn,
  summaryWords,
  tapSlot,
} from './kauphollView';

type Room = {
  id: string;
  concept: string | null;
  game_state: unknown;
  owner_session_id: string;
};

// What of Kaupholl the table shows now: its Oyuncular page, the running game, or the end of the
// last finished one (until the person goes back to the table). A game left half way has no end:
// the table tells it (kauphollAbandoned, KaupholYarida). Null: none of them.
export type KauphollMode = 'pregame' | 'play' | 'end' | null;

export function kauphollMode(room: Room): KauphollMode {
  if (room.concept === 'kaupholl' && readKauphollState(room.game_state)) return 'play';
  if (readPregame(room.game_state)?.concept === 'kaupholl') return 'pregame';
  if (readKauphollResult(room.game_state)) return 'end';
  return null;
}

// Each phase's whole time (the coin timer's ring).
const PHASE_SECONDS: Record<KauphollPhase, number> = {
  card: KAUPHOLL.cardSeconds,
  guess: KAUPHOLL.guessSeconds,
  board: KAUPHOLL.betSeconds,
  answer: KAUPHOLL.pauseSeconds,
  summary: KAUPHOLL.pauseSeconds,
  over: 1,
};

// The timer turns red in a phase's last ten seconds, a short phase's last third.
const lowAt = (total: number) => (total > 20 ? S.motion.lowSeconds : Math.ceil(total / 3));

// The caller's own guess (kaupholl/view, rule 3): only this phone's, kept per step.
const viewsOf = (roomId: string) => ['kaupholl-view', roomId] as const;
export const kauphollViewKey = (roomId: string, step: number, me: string) =>
  [...viewsOf(roomId), step, me] as const;
type ViewAnswer = { room: unknown; view: KauphollView };

// Kaupholl at the table (docs/SPEC_V4.md §4.F "Adım 4.6.10", K-87; its look K-94, the Nordic market
// hall): Oyuncular, the closed card, the question, the guess, the board, the answer, the end of a
// question and the end. A watcher or someone out of it may go back to the table (`onHide`).
export function KauphollGame({
  room,
  me,
  people,
  profiles,
  onHide,
}: {
  room: Room;
  me: string;
  people: readonly TablePerson[];
  profiles: ReadonlyMap<string, string> | undefined;
  onHide: () => void;
}) {
  return (
    <DarkGameScope>
      <KauphollScreens room={room} me={me} people={people} profiles={profiles} onHide={onHide} />
    </DarkGameScope>
  );
}

function KauphollScreens({
  room,
  me,
  people,
  profiles,
  onHide,
}: {
  room: Room;
  me: string;
  people: readonly TablePerson[];
  profiles: ReadonlyMap<string, string> | undefined;
  onHide: () => void;
}) {
  const owner = room.owner_session_id === me;
  const faces: Faces = {
    me,
    people: new Map(people.map((p) => [p.sessionId, p])),
    profiles,
  };
  const mode = kauphollMode(room);
  const queryClient = useQueryClient();
  const reread = () => {
    void queryClient.invalidateQueries({ queryKey: roomKeys.room(room.id) });
    void queryClient.invalidateQueries({ queryKey: roomKeys.people(room.id) });
  };
  const endGame = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => roomsApi.endGame(room.id),
    onSettled: reread,
  });
  const leaveGame = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => roomsApi.leaveGame(room.id),
    onSuccess: () => {
      // Out of the game: its guess is no longer this phone's (rule 3).
      queryClient.removeQueries({ queryKey: viewsOf(room.id) });
      onHide();
    },
    onSettled: reread,
  });
  const chat = () => router.push({ pathname: '/room-chat/[id]', params: { id: room.id } });
  // No game running: nothing of it kept on the phone.
  useEffect(() => {
    if (mode !== 'play') queryClient.removeQueries({ queryKey: viewsOf(room.id) });
  }, [mode, room.id, queryClient]);

  if (mode === 'pregame') {
    return (
      <Pregame
        roomId={room.id}
        state={room.game_state}
        faces={faces}
        owner={owner}
        onClose={() => (owner ? endGame.mutate() : onHide())}
        closing={endGame.isPending}
        closeError={endGame.error}
        onChat={chat}
      />
    );
  }
  if (mode === 'end') {
    const result = readKauphollResult(room.game_state);
    if (!result) return null;
    return (
      <End
        roomId={room.id}
        result={result}
        faces={faces}
        owner={owner}
        onBack={onHide}
        onChat={chat}
      />
    );
  }
  const state = readKauphollState(room.game_state);
  if (mode !== 'play' || !state) return null;
  if (state.phase === 'over') {
    return (
      <End
        roomId={room.id}
        result={state}
        faces={faces}
        owner={owner}
        onBack={onHide}
        onChat={chat}
      />
    );
  }
  const playing = isPlayer(state, me);
  const sheet = owner
    ? { title: tr.kaupholl.endTitle, body: tr.kaupholl.endBody, confirm: tr.kaupholl.endGame }
    : playing
      ? { title: tr.kaupholl.leaveTitle, body: tr.kaupholl.leaveBody, confirm: tr.kaupholl.exit }
      : {
          title: tr.kaupholl.watchTitle,
          body: tr.kaupholl.watchBody,
          confirm: tr.kaupholl.backToTable,
        };
  const exitGame = () =>
    confirmGameExit({
      copy: sheet,
      danger: owner || playing,
      testID: 'kaupholl-exit-confirm',
      run: () => (owner ? endGame.mutateAsync() : playing ? leaveGame.mutateAsync() : onHide()),
    });
  return (
    <Play
      roomId={room.id}
      state={state}
      faces={faces}
      owner={owner}
      loading={people.length === 0}
      onExit={exitGame}
    />
  );
}

// ------------------------------------------------------------------ the server's clock

// When the phase's time is up any phone moves it on (kaupholl/advance, idempotent; its failure is
// not felt); while the phase stays (an early advance answers `unchanged`), again every few seconds.
// A time pulled back (the last one waited for left) starts it again (E-5).
function useAdvance(roomId: string, state: KauphollTable) {
  useAdvanceClock(roomId, state.endsAt, state.step, () => kauphollApi.advance(roomId, state.step));
}

// One scope's sending (kauphollView → Lane): at most one request on its way, the last change
// waiting behind it. A press waits for the answer of the request that carries it. `seq_conflict`
// is not an error: the phone asks the server's state (`recover`) and goes on from its seq. A reset
// (the connection came back) drops what waits; an answer to a request from before it is ignored.
function useLane<T>({
  send,
  seqOf,
  recover,
}: {
  send: (s: LaneSend<T>) => Promise<KauphollAnswer>;
  seqOf: (answer: KauphollAnswer) => number;
  recover: () => Promise<number>;
}) {
  const lane = useRef<Lane<T>>(laneStart<T>(0));
  const waiters = useRef<Waiter[]>([]);
  const gen = useRef(0);
  const [busy, setBusy] = useState(false);
  const run = (s: LaneSend<T>, ws: Waiter[]) => {
    const g = gen.current;
    setBusy(true);
    send(s).then(
      (answer) => {
        if (g !== gen.current) return;
        ws.forEach((w) => w.resolve(answer));
        settle(seqOf(answer));
      },
      (err: unknown) => {
        if (g !== gen.current) return;
        if (err instanceof ApiError && err.code === 'seq_conflict') {
          void recover()
            .catch(() => 0)
            .then((seq) => {
              if (g !== gen.current) return;
              ws.forEach((w) => w.resolve(null));
              settle(seq);
            });
          return;
        }
        ws.forEach((w) => w.reject(err));
        settle(0);
      },
    );
  };
  const settle = (serverSeq: number) => {
    const r = laneSettle(lane.current, serverSeq);
    lane.current = r.lane;
    if (r.send) {
      const ws = waiters.current;
      waiters.current = [];
      run(r.send, ws);
    } else {
      setBusy(false);
    }
  };
  const submit = (payload: T, lock: boolean) =>
    new Promise<KauphollAnswer | null>((resolve, reject) => {
      const r = laneSubmit(lane.current, payload, lock);
      lane.current = r.lane;
      if (r.send) run(r.send, [{ resolve, reject }]);
      else if (r.lane.busy) waiters.current.push({ resolve, reject });
      else resolve(null);
    });
  // The server's seq as the phone last read it, while nothing is on its way.
  const sync = (seq: number) => {
    if (!lane.current.busy && seq > lane.current.seq) lane.current = { ...lane.current, seq };
  };
  const reset = (seq: number) => {
    gen.current += 1;
    lane.current = laneStart<T>(seq);
    waiters.current.forEach((w) => w.resolve(null));
    waiters.current = [];
    setBusy(false);
  };
  const idle = () => !lane.current.busy;
  return { submit, sync, reset, idle, busy };
}
type Waiter = {
  resolve: (answer: KauphollAnswer | null) => void;
  reject: (err: unknown) => void;
};

// The connection came back (or the screen was opened again): what was waiting is dropped and the
// phone goes on from the server's state.
function useBackOnline(onBack: () => void) {
  const offline = useConnection((s) => s.offline);
  const was = useRef(offline);
  useEffect(() => {
    if (was.current && !offline) onBack();
    was.current = offline;
  }, [offline, onBack]);
  return offline;
}

// The table as the phone knows it now, and its own placement.
function useSettle(roomId: string) {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) });
}

// ------------------------------------------------------------------ the page's parts

// The page under every screen: the hall and its night, then the screen's parts.
function Page({
  testID,
  cover,
  children,
}: {
  testID: string;
  cover?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View testID={testID} style={{ flex: 1, backgroundColor: S.ground }}>
      <Backdrop />
      {children}
      {cover}
    </View>
  );
}

// The foot's measured height, for the room the parts above it keep.
function useFootRoom(): [number, (e: { nativeEvent: { layout: { height: number } } }) => void] {
  const [h, setH] = useState(90);
  return [h, (e) => setH(Math.round(e.nativeEvent.layout.height))];
}

// What lies between a screen's picture and its foot: still while it fits, scrolling when it does
// not (a short phone, the largest text).
function Body({
  top,
  footH,
  gap = 12,
  children,
}: {
  top: number;
  footH: number;
  gap?: number;
  children: ReactNode;
}) {
  const { k, footBottom } = useStage();
  return (
    <ScrollView
      style={{
        position: 'absolute',
        left: S.size.side,
        right: S.size.side,
        top: top * k,
        bottom: footBottom + footH + 10,
      }}
      contentContainerStyle={{ gap, paddingBottom: 6 }}
      bounces={false}
      overScrollMode="never"
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

function ErrorLine({ error }: { error: unknown }) {
  return error ? (
    <Text maxFontSizeMultiplier={MAX_FONT} style={[T.small, styles.center, { color: S.red }]}>
      {errorMessage(error)}
    </Text>
  ) : null;
}

// "Herkes bekleniyor" where the foot's buttons were.
function WaitLine({ text = tr.kaupholl.waiting }: { text?: string }) {
  return (
    <View style={{ height: S.size.btn, justifyContent: 'center' }}>
      <Text maxFontSizeMultiplier={MAX_FONT} style={[T.section, styles.center, { color: S.soft }]}>
        {text}
      </Text>
    </View>
  );
}

function Title({ title, note, header }: { title: string; note?: string; header?: boolean }) {
  return (
    <Enter delay={200} style={{ alignItems: 'center', gap: 4 }}>
      <Text
        accessibilityRole={header ? 'header' : undefined}
        maxFontSizeMultiplier={MAX_FONT}
        style={[T.title, styles.center, { color: S.white }]}
      >
        {title}
      </Text>
      {note ? (
        <Text maxFontSizeMultiplier={MAX_FONT} style={[T.status, styles.center, { color: S.soft }]}>
          {note}
        </Text>
      ) : null}
    </Enter>
  );
}

// ------------------------------------------------------------------ the running game

type Shared = {
  roomId: string;
  state: KauphollTable;
  faces: Faces;
  hud: ReactNode;
  playing: boolean;
  offline: boolean;
  cover: ReactNode;
  timeUp: boolean;
  // This phone's guess locked by time's end (the board's "Kesinleşti").
  autoLocked: boolean;
};

function Play({
  roomId,
  state,
  faces,
  owner,
  loading,
  onExit,
}: {
  roomId: string;
  state: KauphollTable;
  faces: Faces;
  owner: boolean;
  loading: boolean;
  onExit: () => void;
}) {
  useAdvance(roomId, state);
  const me = faces.me;
  const queryClient = useQueryClient();
  const offline = useConnection((s) => s.offline);
  const [retrying, setRetrying] = useState(false);
  const retry = () => {
    setRetrying(true);
    void probeConnection()
      .then((ok) => {
        if (ok) noteSuccess();
        return queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) });
      })
      .finally(() => setRetrying(false));
  };
  // The guess's and the board's time running out is felt once, on every phone (timeUp); a guess
  // written but not locked when the guess's time ran out is "Kesinleşti" on the board.
  const was = useRef({ phase: state.phase, endsAt: state.endsAt, chip: state.chips[me] });
  const [autoStep, setAutoStep] = useState<number | null>(null);
  useEffect(() => {
    const before = was.current;
    if (
      before.phase !== state.phase &&
      (before.phase === 'guess' || before.phase === 'board') &&
      Date.now() >= Date.parse(before.endsAt)
    ) {
      haptic('timeUp');
    }
    if (before.phase === 'guess' && state.phase === 'board' && before.chip === 'written') {
      setAutoStep(state.step);
    }
    was.current = { phase: state.phase, endsAt: state.endsAt, chip: state.chips[me] };
  }, [state.phase, state.endsAt, state.step, state.chips, me]);

  const endsAt = Date.parse(state.endsAt);
  const timeUp = useTimeUp(endsAt);
  const summary = state.phase === 'summary';
  const hud = (
    <Hud
      exitLabel={owner ? tr.kaupholl.endGame : tr.kaupholl.exit}
      onExit={onExit}
      exitTestID="kaupholl-exit"
      middle={
        <PillSticker
          label={
            summary
              ? tr.kaupholl.roundOver(state.round + 1, state.rounds)
              : tr.kaupholl.question(state.round + 1, state.rounds)
          }
        />
      }
      right={
        <CoinTimer
          key={state.step}
          endsAt={endsAt}
          total={PHASE_SECONDS[state.phase]}
          low={lowAt(PHASE_SECONDS[state.phase])}
        />
      }
    />
  );
  const shared: Shared = {
    roomId,
    state,
    faces,
    hud,
    playing: isPlayer(state, me),
    offline,
    cover: offline ? <ErrorCover retrying={retrying} onRetry={retry} /> : null,
    timeUp,
    autoLocked: autoStep === state.step,
  };
  if (loading) return <CardLoading {...shared} />;
  if (state.phase === 'card') return <CardScreen {...shared} />;
  if (state.phase === 'guess') return <GuessScreen key={state.step} {...shared} />;
  if (state.phase === 'board') return <BoardScreen key={state.step} {...shared} />;
  if (state.phase === 'answer') return <AnswerScreen {...shared} />;
  return <SummaryScreen {...shared} />;
}

// ------------------------------------------------------------------ the card

// The question card hanging from its peg, swaying: its carved back, or (open) the question on its
// parchment front. `flip` turns it open once it is drawn (the card just opened).
function HangingCard({
  state,
  open,
  flip,
  dim,
  busy,
}: {
  state: KauphollTable;
  open: boolean;
  flip?: boolean;
  dim?: boolean;
  busy?: boolean;
}) {
  const { k } = useStage();
  const c = S.size.card;
  const w = c.width * k;
  const h = c.height * k;
  const [shown, setShown] = useState(open && !flip);
  useEffect(() => {
    if (open && !shown) {
      const t = setTimeout(() => setShown(true), 250);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [open, shown]);
  const card = state.card;
  const front = (
    <View style={{ width: w, height: h }}>
      <Image source={kauphollCizgi.front} style={{ width: w, height: h }} />
      <View
        style={[styles.cardLabel, { top: 40 * k, left: 30 * k, right: 30 * k, height: 34 * k }]}
      >
        <Text maxFontSizeMultiplier={1} style={[T.label, { color: S.coinInk }]}>
          {tr.kaupholl.question(state.round + 1, state.rounds)}
        </Text>
      </View>
      <View
        style={{
          position: 'absolute',
          left: 32 * k,
          right: 32 * k,
          top: 96 * k,
          bottom: 44 * k,
          justifyContent: 'center',
          alignItems: 'center',
          gap: 16 * k,
        }}
      >
        <Text
          maxFontSizeMultiplier={1}
          adjustsFontSizeToFit
          numberOfLines={6}
          style={[T.cardQuestion, styles.center, { color: S.paperInk }]}
        >
          {card?.text ?? ''}
        </Text>
        {card?.unit ? (
          <View style={styles.unitChip}>
            <Text maxFontSizeMultiplier={1} style={[T.label, { color: S.coinFace }]}>
              {tr.kaupholl.cardUnit(card.unit)}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
  const back = (
    <View style={{ width: w, height: h }}>
      <Image source={kauphollCizgi.back} style={{ width: w, height: h }} />
      {busy ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <View style={styles.busyDot}>
            <Text maxFontSizeMultiplier={1} style={[T.label, { color: S.white }]}>
              {tr.common.loading}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={
        open && card ? tr.kaupholl.cardOpen(card.text, card.unit) : tr.kaupholl.cardClosed
      }
      style={{
        position: 'absolute',
        left: ((S.size.design - c.width) / 2) * k,
        top: c.top * k,
        width: w,
        height: h + 30 * k,
        opacity: dim ? 0.5 : 1,
      }}
    >
      <Sway ms={5000} rotate={[-2, 2]} style={{ flex: 1, transformOrigin: 'top' }}>
        <Svg width={w} height={40 * k} viewBox="0 0 240 40" style={{ position: 'absolute' }}>
          <Path d="M60 40L120 6L180 40" fill="none" stroke={S.ink} strokeWidth={3} />
          <Circle cx={120} cy={6} r={6} fill={S.boardEdge} stroke={S.ink} strokeWidth={3} />
        </Svg>
        <View style={{ position: 'absolute', top: 30 * k }}>
          <FlipCard open={shown} width={w} height={h} back={back} face={front} />
        </View>
      </Sway>
    </View>
  );
}

// The faces of who plays this question, under the card.
function PeopleRow({ faces, state }: { faces: Faces; state: KauphollTable }) {
  return (
    <View style={styles.peopleRow}>
      {activeSeats(state).map((sid, i) => (
        <Enter key={sid} delay={250 + i * 50} from={{ y: 0, scale: 0.6 }}>
          <RingFace faces={faces} sid={sid} size={S.size.peopleFace} edge={2.5} />
        </Enter>
      ))}
    </View>
  );
}

// The table's people or the caller's guess on their way (KaupholYukleniyor): the card's back with
// its waiting mark, "Kartı aç" off.
function CardLoading(shared: Shared) {
  const [footH, onFoot] = useFootRoom();
  return (
    <Page testID="kaupholl-loading">
      <HangingCard state={shared.state} open={false} busy />
      {shared.hud}
      <Body top={500} footH={footH}>
        <Title title={tr.kaupholl.openTitle} />
      </Body>
      <Foot onLayout={onFoot}>
        <StickerBtn label={tr.kaupholl.open} disabled />
      </Foot>
    </Page>
  );
}

// Soru kartı kapalı: any player opens the card; nobody in 10 seconds, the server opens it.
function CardScreen({ roomId, state, faces, hud, playing, offline, cover }: Shared) {
  const settle = useSettle(roomId);
  const [footH, onFoot] = useFootRoom();
  const reveal = useMutation({
    mutationFn: () => kauphollApi.reveal(roomId, state.step),
    onSettled: settle,
  });
  return (
    <Page testID="kaupholl-card" cover={cover}>
      <HangingCard state={state} open={false} dim={offline} />
      {hud}
      <Body top={500} footH={footH} gap={18}>
        <Title
          title={tr.kaupholl.openTitle}
          note={playing ? tr.kaupholl.openNote : tr.kaupholl.watcherNote}
        />
        <PeopleRow faces={faces} state={state} />
      </Body>
      <Foot onLayout={onFoot}>
        {playing ? (
          <>
            <ErrorLine error={reveal.error} />
            <Sway ms={2400} delay={1000} y={[0, -4]}>
              <StickerBtn
                testID="kaupholl-open"
                label={tr.kaupholl.open}
                disabled={offline}
                loading={reveal.isPending}
                onPress={() => reveal.mutate()}
              />
            </Sway>
          </>
        ) : (
          <WaitLine text={tr.kaupholl.watcherNote} />
        )}
      </Foot>
    </Page>
  );
}

// ------------------------------------------------------------------ the guess

// The guess: the open card first with "Tahmin yaz"; the keypad; once sent the number on its tag,
// who has written, "Tahmini değiştir" and "Kesinleştir"; once locked "Herkes bekleniyor". The guess
// goes one request at a time (useLane); only "Kesinleştir" is felt when it fails.
function GuessScreen(shared: Shared) {
  const { roomId, state, faces, playing, offline } = shared;
  const me = faces.me;
  const queryClient = useQueryClient();
  const key = kauphollViewKey(roomId, state.step, me);
  const view = useQuery({
    queryKey: key,
    queryFn: () => kauphollApi.view(roomId),
    staleTime: Infinity,
    enabled: playing,
  });
  const mine = view.data?.view.role === 'player' ? view.data.view.guess : null;
  const keep = (answer: KauphollAnswer) => {
    queryClient.setQueryData<ViewAnswer>(key, { room: answer.room, view: answer.view });
    void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) });
  };
  const lane = useLane<number>({
    send: (s) =>
      kauphollApi.guess(roomId, state.step, s.seq, s.payload, s.lock).then((answer) => {
        keep(answer);
        return answer;
      }),
    seqOf: (answer) => (answer.view.role === 'player' ? (answer.view.guess?.seq ?? 0) : 0),
    recover: () =>
      view
        .refetch()
        .then((r) => (r.data?.view.role === 'player' ? (r.data.view.guess?.seq ?? 0) : 0)),
  });
  const serverSeq = mine?.seq ?? 0;
  useEffect(() => lane.sync(serverSeq), [lane, serverSeq]);
  useBackOnline(() => {
    lane.reset(0);
    void view.refetch();
  });

  const [editing, setEditing] = useState(false);
  const [raw, setRaw] = useState('');
  const [tooLong, setTooLong] = useState(false);
  const send = useMutation({
    mutationFn: (value: number) => lane.submit(value, false),
    onSuccess: (answer) => {
      if (answer?.view.role === 'player' && answer.view.guess) setEditing(false);
    },
  });
  const lock = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (value: number) => lane.submit(value, true),
  });
  const timeUp = shared.timeUp;
  const decimals = state.card?.decimals ?? 0;

  if (!playing) return <GuessWatch {...shared} />;
  if (view.isPending) return <CardLoading {...shared} />;
  if (view.isError) {
    return (
      <QuestionPage {...shared}>
        <ErrorLine error={view.error} />
        <StickerBtn tone="cream" label={tr.common.retry} onPress={() => void view.refetch()} />
      </QuestionPage>
    );
  }
  if (!mine && !editing && !timeUp) {
    return (
      <OpenCard
        {...shared}
        foot={
          <StickerBtn
            testID="kaupholl-write"
            label={tr.kaupholl.write}
            onPress={() => {
              setRaw('');
              setEditing(true);
            }}
          />
        }
      />
    );
  }
  if (editing || !mine) {
    const value = guessValue(raw);
    const submit = () => {
      if (value !== null && !send.isPending && !timeUp) send.mutate(value);
    };
    return (
      <WriteScreen
        {...shared}
        raw={timeUp && mine ? rawOf(mine.value) : raw}
        decimals={decimals}
        tooLong={tooLong}
        off={timeUp || offline}
        note={timeUp ? (mine ? tr.kaupholl.timeUpGuess : tr.kaupholl.timeUpNoGuess) : null}
        onKey={(key) =>
          // Each press on the latest number, however fast the presses come.
          setRaw((prev) => {
            const text = formatGuess(prev);
            const next = editGuess(prev, key === 'back' ? text.slice(0, -1) : text + key, decimals);
            setTooLong(next.tooLong);
            return next.raw;
          })
        }
        send={
          timeUp ? (
            <WaitLine />
          ) : (
            <>
              <ErrorLine error={send.error} />
              <StickerBtn
                testID="kaupholl-send"
                label={tr.kaupholl.send}
                disabled={value === null || offline}
                loading={send.isPending}
                onPress={submit}
              />
            </>
          )
        }
      />
    );
  }
  const locked = mine.locked || timeUp;
  return (
    <SentScreen
      {...shared}
      value={formatTrNumber(mine.value)}
      locked={locked}
      foot={
        locked ? (
          <WaitLine />
        ) : (
          <>
            <ErrorLine error={lock.error} />
            <View style={styles.footRow}>
              <StickerBtn
                flex={1}
                tone="cream"
                testID="kaupholl-change"
                label={tr.kaupholl.change}
                disabled={lock.isPending}
                onPress={() => {
                  setRaw(rawOf(mine.value));
                  setTooLong(false);
                  setEditing(true);
                }}
              />
              <StickerBtn
                flex={1}
                testID="kaupholl-lock"
                label={tr.kaupholl.lock}
                disabled={offline}
                loading={lock.isPending}
                onPress={() => lock.mutate(mine.value)}
              />
            </View>
          </>
        )
      }
    />
  );
}

// The question on its paper under the bar: the question, "Cevap: <birim>" and a note at its right.
function QuestionStrip({ state, note }: { state: KauphollTable; note?: string }) {
  return (
    <Enter delay={80}>
      <Paper style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: 12, gap: 6 }}>
        <Text maxFontSizeMultiplier={MAX_FONT} style={[T.question, { color: S.paperInk }]}>
          {state.card?.text ?? ''}
        </Text>
        <View style={styles.between}>
          {state.card?.unit ? (
            <View style={styles.unitChipSmall}>
              <Text maxFontSizeMultiplier={1} style={[T.chip, { color: S.coinFace }]}>
                {tr.kaupholl.cardUnit(state.card.unit)}
              </Text>
            </View>
          ) : (
            <View />
          )}
          {note ? (
            <Text
              maxFontSizeMultiplier={MAX_FONT}
              style={[T.chip, { color: S.paperNote, flexShrink: 1, textAlign: 'right' }]}
            >
              {note}
            </Text>
          ) : null}
        </View>
      </Paper>
    </Enter>
  );
}

// The guess's screens under the bar: the question, then what follows it, one under the other (a
// long question pushes the rest down); still while it fits, scrolling when it does not.
function Column({ footH, children }: { footH: number; children: ReactNode }) {
  const { k, footBottom } = useStage();
  return (
    <View style={[styles.topBlock, { top: 106 * k, bottom: footBottom + footH + 12, gap: 10 }]}>
      {children}
    </View>
  );
}

// Who has written (none, written, locked; never their number) beside the counts.
function ChipsBar({ faces, state }: { faces: Faces; state: KauphollTable }) {
  const n = chipCounts(state);
  return (
    <Panel tint={S.strip} radius={28} style={styles.chipsBar}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {activeSeats(state).map((sid) => {
          const chip = state.chips[sid] ?? 'none';
          const word =
            chip === 'locked'
              ? tr.kaupholl.chipLocked
              : chip === 'written'
                ? tr.kaupholl.chipWritten
                : tr.kaupholl.chipNone;
          return (
            <View
              key={sid}
              accessible
              accessibilityLabel={tr.kaupholl.chipLabel(nameOf(faces, sid), word)}
            >
              <RingFace faces={faces} sid={sid} size={S.size.chip} dim={chip === 'none'} />
              {chip === 'locked' ? (
                <View style={[styles.chipMark, { backgroundColor: S.mint }]}>
                  <Svg width={8} height={8} viewBox="0 0 24 24">
                    <Path
                      d="M5 12.5l4.5 4.5L19 7.5"
                      fill="none"
                      stroke={S.ink}
                      strokeWidth={5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </View>
              ) : chip === 'written' ? (
                <View style={[styles.chipMark, { backgroundColor: S.gold }]} />
              ) : null}
            </View>
          );
        })}
      </View>
      <Text
        maxFontSizeMultiplier={MAX_FONT}
        style={[T.chip, { color: S.soft, flexShrink: 1, textAlign: 'right' }]}
      >
        {tr.kaupholl.wrote(n.written, n.players, n.locked)}
      </Text>
    </Panel>
  );
}

// The question's page (the view's error).
function QuestionPage({ children, ...shared }: Shared & { children: ReactNode }) {
  const [footH, onFoot] = useFootRoom();
  return (
    <Page testID="kaupholl-question" cover={shared.cover}>
      {shared.hud}
      <Column footH={footH}>
        <QuestionStrip state={shared.state} />
        <Title title={tr.kaupholl.writeTitle} note={tr.kaupholl.writeLine} />
      </Column>
      <Foot onLayout={onFoot}>{children}</Foot>
    </Page>
  );
}

// Soru açıldı: the card turns open on its peg, the time begun; the player's "Tahmin yaz".
function OpenCard({ foot, ...shared }: Shared & { foot: ReactNode }) {
  const [footH, onFoot] = useFootRoom();
  return (
    <Page testID="kaupholl-open-card" cover={shared.cover}>
      <HangingCard state={shared.state} open flip dim={shared.offline} />
      {shared.hud}
      <Body top={500} footH={footH} gap={18}>
        <Title title={tr.kaupholl.openedTitle} note={tr.kaupholl.openedLine} />
        <PeopleRow faces={shared.faces} state={shared.state} />
      </Body>
      <Foot onLayout={onFoot}>{foot}</Foot>
    </Page>
  );
}

// A watcher's guess phase: the question and who has written; nothing to press (E-3).
function GuessWatch(shared: Shared) {
  const [footH, onFoot] = useFootRoom();
  return (
    <Page testID="kaupholl-watch" cover={shared.cover}>
      {shared.hud}
      <Column footH={footH}>
        <QuestionStrip state={shared.state} />
        <ChipsBar faces={shared.faces} state={shared.state} />
        <Title title={shared.timeUp ? tr.kaupholl.timeUp : tr.kaupholl.writeTitle} />
      </Column>
      <Foot onLayout={onFoot}>
        <WaitLine text={tr.kaupholl.watcherNote} />
      </Foot>
    </Page>
  );
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'back'] as const;

// Tahmin yaz: the question, who has written, the field with its unit and "En çok 6 hane", the
// carved keypad (a comma only for a question with a decimal, T-1) and "Tahmini gönder". Dots are
// drawn between thousands; a number too wide for the field shrinks. Once the time is up the keypad
// is off and the recorded guess stands.
function WriteScreen({
  raw,
  decimals,
  tooLong,
  off,
  note,
  onKey,
  send,
  ...shared
}: Shared & {
  raw: string;
  decimals: 0 | 1;
  tooLong: boolean;
  off: boolean;
  note: string | null;
  onKey: (key: (typeof KEYS)[number]) => void;
  send: ReactNode;
}) {
  const { state } = shared;
  const { k } = useStage();
  const [footH, onFoot] = useFootRoom();
  const text = formatGuess(raw);
  const press = (key: (typeof KEYS)[number]) => {
    haptic('selection');
    onKey(key);
  };
  const rows = [KEYS.slice(0, 3), KEYS.slice(3, 6), KEYS.slice(6, 9), KEYS.slice(9, 12)];
  // The keys share the room left under the field, at most the design's height.
  const [room, setRoom] = useState(0);
  const keyH = Math.min(S.size.key * k, Math.max(0, (room - 36) / 4));
  return (
    <Page testID="kaupholl-write-screen" cover={shared.cover}>
      {shared.hud}
      <Column footH={footH}>
        <QuestionStrip state={state} note={tr.kaupholl.writeLine} />
        <ChipsBar faces={shared.faces} state={state} />
        <View>
          <View style={[styles.field, { opacity: off ? 0.7 : 1 }]}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.label, { color: S.paperNote }]}>
              {tr.kaupholl.fieldLabel}
            </Text>
            <View style={[styles.between, { alignItems: 'flex-end' }]}>
              <Text
                testID="kaupholl-field"
                accessibilityLabel={tr.kaupholl.fieldLabel}
                maxFontSizeMultiplier={1}
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[T.field, { color: text ? S.paperInk : S.btnOffInk, flexShrink: 1 }]}
              >
                {text || '0'}
              </Text>
              <Text maxFontSizeMultiplier={MAX_FONT} style={[T.label, { color: S.paperNote }]}>
                {state.card?.unit ?? ''}
              </Text>
            </View>
          </View>
          <Text
            maxFontSizeMultiplier={MAX_FONT}
            style={[T.chip, { color: tooLong ? S.red : S.note, textAlign: 'right', marginTop: 6 }]}
          >
            {note ?? tr.kaupholl.maxDigits}
          </Text>
        </View>
        <View
          style={{ flex: 1, gap: 12 }}
          onLayout={(e) => setRoom(Math.round(e.nativeEvent.layout.height))}
        >
          {rows.map((row, r) => (
            <View key={r} style={styles.keyRow}>
              {row.map((key, i) => {
                if (key === ',' && decimals === 0) return <View key={key} style={{ flex: 1 }} />;
                return (
                  <Enter
                    key={key}
                    delay={200 + (r * 3 + i) * 30}
                    from={{ y: 16, scale: 0.8 }}
                    style={{ flex: 1 }}
                  >
                    <Tap
                      accessibilityLabel={key === 'back' ? tr.kaupholl.erase : key}
                      disabled={off}
                      onPress={() => press(key)}
                      style={[
                        styles.key,
                        { height: keyH, backgroundColor: key === 'back' ? S.keyBack : S.key },
                      ]}
                    >
                      {key === 'back' ? (
                        <Svg width={26} height={20} viewBox="0 0 26 20">
                          <Path
                            d="M8 2h15v16H8L2 10zM12 7l6 6M18 7l-6 6"
                            fill="none"
                            stroke={S.cream}
                            strokeWidth={2.6}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </Svg>
                      ) : (
                        <Text maxFontSizeMultiplier={1} style={[T.key, { color: S.cream }]}>
                          {key}
                        </Text>
                      )}
                    </Tap>
                  </Enter>
                );
              })}
            </View>
          ))}
        </View>
      </Column>
      <Foot onLayout={onFoot}>{send}</Foot>
    </Page>
  );
}

// Gönderildi, kesinleşti: the number on the hanging price tag ("Kesinleşti" stamped once locked),
// who has written (none, written, locked; never their number) and the foot.
function SentScreen({
  value,
  locked,
  foot,
  ...shared
}: Shared & { value: string; locked: boolean; foot: ReactNode }) {
  const { state, faces } = shared;
  const { k } = useStage();
  const [footH, onFoot] = useFootRoom();
  const n = chipCounts(state);
  const g = S.size.tag;
  return (
    <Page testID={locked ? 'kaupholl-locked' : 'kaupholl-sent'} cover={shared.cover}>
      <Enter
        delay={100}
        from={{ y: -60, scale: 1, rotate: -14 }}
        style={{
          position: 'absolute',
          left: ((S.size.design - g.width) / 2) * k,
          top: 92 * k,
          width: g.width * k,
          height: g.height * k,
        }}
      >
        <Sway ms={4000} delay={900} rotate={[-3, 3]} style={{ flex: 1, transformOrigin: 'top' }}>
          <Image source={kauphollCizgi.tag} style={{ width: g.width * k, height: g.height * k }} />
          <View
            style={{
              position: 'absolute',
              left: 14 * k,
              right: 14 * k,
              top: 130 * k,
              height: 130 * k,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text maxFontSizeMultiplier={1} style={[T.label, { color: S.paperNote }]}>
              {tr.kaupholl.yourGuess}
            </Text>
            <Text
              maxFontSizeMultiplier={1}
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[T.tagValue, { color: S.paperInk }]}
            >
              {value}
            </Text>
            <Text maxFontSizeMultiplier={1} style={[T.section, { color: S.paperNote }]}>
              {state.card?.unit ?? ''}
            </Text>
          </View>
          {locked ? (
            <View style={{ position: 'absolute', right: -40 * k, top: 250 * k }}>
              <Enter from={{ y: 0, scale: 2.4, rotate: -20 }}>
                <View style={styles.stamp}>
                  <Text maxFontSizeMultiplier={1} style={[T.stamp, { color: S.stamp }]}>
                    {tr.kaupholl.lockedTag}
                  </Text>
                </View>
              </Enter>
            </View>
          ) : null}
        </Sway>
      </Enter>
      {shared.hud}
      <Body top={410} footH={footH}>
        <Title
          title={
            shared.timeUp
              ? tr.kaupholl.timeUp
              : locked
                ? tr.kaupholl.lockedTitle
                : tr.kaupholl.sentTitle
          }
        />
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.status, styles.center, { color: S.coinFace }]}
        >
          {shared.timeUp
            ? tr.kaupholl.lockedTag
            : tr.kaupholl.wrote(n.written, n.players, n.locked)}
        </Text>
        <Panel style={styles.grid}>
          {activeSeats(state).map((sid) => {
            const chip = state.chips[sid] ?? 'none';
            const word =
              chip === 'locked'
                ? tr.kaupholl.chipLocked
                : chip === 'written'
                  ? tr.kaupholl.chipWritten
                  : tr.kaupholl.chipNone;
            return (
              <View
                key={sid}
                accessible
                accessibilityLabel={tr.kaupholl.chipLabel(nameOf(faces, sid), word)}
                style={[
                  styles.gridCell,
                  {
                    backgroundColor:
                      chip === 'locked' ? S.locked : chip === 'written' ? S.written : S.well,
                  },
                ]}
              >
                <RingFace faces={faces} sid={sid} size={S.size.rowFaceSmall} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    maxFontSizeMultiplier={1}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[T.label, { color: S.white }]}
                  >
                    {nameOf(faces, sid)}
                  </Text>
                  <Text
                    maxFontSizeMultiplier={1}
                    style={[
                      T.tag,
                      { color: chip === 'locked' ? S.mint : chip === 'written' ? S.gold : S.note },
                    ]}
                  >
                    {word}
                  </Text>
                </View>
              </View>
            );
          })}
        </Panel>
        {locked ? null : (
          <Text
            maxFontSizeMultiplier={MAX_FONT}
            style={[T.small, styles.center, { color: S.soft }]}
          >
            {tr.kaupholl.toBoard}
          </Text>
        )}
      </Body>
      <Foot onLayout={onFoot}>{foot}</Foot>
    </Page>
  );
}

// ------------------------------------------------------------------ the board

// One slice on its plank: the guess and who wrote it (or "Hepsinden küçük"), the others' coins,
// this phone's two places, the odds. On the answer: the winner green with "Kazandı", those past the
// answer struck out and dimmed, every coin on it.
function SliceRow({
  faces,
  slice,
  unit,
  stakes,
  mineOnIt,
  myGuess,
  tag,
  mark,
  height,
  onPress,
  disabled,
}: {
  faces: Faces;
  slice: KauphollSlice;
  unit: string;
  stakes: { sid: string; n: number }[];
  mineOnIt: number | null;
  myGuess: boolean;
  tag?: string;
  mark: 'win' | 'over' | 'plain';
  height: number;
  onPress?: () => void;
  disabled?: boolean;
}) {
  const smaller = slice.value === null;
  const value = smaller ? tr.kaupholl.smaller : formatTrNumber(slice.value ?? 0);
  const who = slice.authors.map((s) => nameOf(faces, s)).join(', ');
  const won = mark === 'win';
  const over = mark === 'over';
  const answered = mineOnIt === null;
  const coins = stakes.reduce((a, s) => a + s.n, 0);
  const fill = won ? S.rowWon : mineOnIt ? S.rowPicked : myGuess && !answered ? S.rowMine : S.row;
  const body = (
    <View style={[styles.row, { height, backgroundColor: fill, opacity: over ? 0.38 : 1 }]}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        {smaller ? (
          <>
            <Text
              maxFontSizeMultiplier={1}
              numberOfLines={1}
              style={[T.section, { color: S.cream }]}
            >
              {tr.kaupholl.smaller}
            </Text>
            {answered ? null : (
              <Text maxFontSizeMultiplier={1} numberOfLines={1} style={[T.tag, { color: S.note }]}>
                {tr.kaupholl.smallerNote}
              </Text>
            )}
          </>
        ) : (
          <>
            <View style={styles.valueLine}>
              <Text
                maxFontSizeMultiplier={1}
                numberOfLines={1}
                style={[
                  T.value,
                  { color: S.cream, textDecorationLine: over ? 'line-through' : 'none' },
                ]}
              >
                {value}
              </Text>
              <Text maxFontSizeMultiplier={1} style={[T.unit, { color: S.note }]}>
                {unit}
              </Text>
              {won ? (
                <View style={[styles.miniTag, { backgroundColor: S.mint }]}>
                  <Text maxFontSizeMultiplier={1} style={[T.tag, { color: S.mintInk }]}>
                    {tr.kaupholl.won}
                  </Text>
                </View>
              ) : tag || (myGuess && !answered) ? (
                <View style={[styles.miniTag, { backgroundColor: S.mint }]}>
                  <Text maxFontSizeMultiplier={1} style={[T.tag, { color: S.mintInk }]}>
                    {tag ?? tr.kaupholl.mine}
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={styles.authors}>
              {answered
                ? null
                : slice.authors.map((sid) => (
                    <View key={sid} style={styles.authorFace}>
                      <Face faces={faces} sid={sid} size={S.size.author} />
                    </View>
                  ))}
              <Text
                maxFontSizeMultiplier={1}
                numberOfLines={1}
                style={[T.name, { color: won ? S.rowWonNote : S.note, flexShrink: 1 }]}
              >
                {who}
              </Text>
            </View>
          </>
        )}
      </View>
      {answered ? (
        <View style={styles.coinRow}>
          {Array.from({ length: Math.min(coins, 5) }, (_, i) => (
            <Coin key={i} size={S.size.coinSmall} />
          ))}
          {coins > 5 ? (
            <Text maxFontSizeMultiplier={1} style={[T.gain, { color: S.coin }]}>
              {`+${coins - 5}`}
            </Text>
          ) : null}
        </View>
      ) : (
        <>
          <View style={styles.stakes}>
            {stakes
              .filter((s) => s.sid !== faces.me)
              .map((s) => (
                <View
                  key={s.sid}
                  accessible
                  accessibilityLabel={tr.kaupholl.stake(nameOf(faces, s.sid), s.n)}
                >
                  <RingFace faces={faces} sid={s.sid} size={S.size.stake} />
                  {s.n > 1 ? (
                    <View style={styles.stakeBadge}>
                      <Text maxFontSizeMultiplier={1} style={[T.tag, { color: S.coinInk }]}>
                        {String(s.n)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ))}
          </View>
          <View style={styles.coinRow}>
            {[0, 1].map((i) =>
              i < (mineOnIt ?? 0) ? (
                <Enter key={i} from={{ y: -26, scale: 1.3 }}>
                  <Coin size={S.size.slot} />
                </Enter>
              ) : (
                <Hole key={i} size={S.size.slot} />
              ),
            )}
          </View>
        </>
      )}
      <Odds odds={slice.odds} won={won} />
    </View>
  );
  const label = tr.kaupholl.sliceLabel(value, who, slice.odds);
  return onPress ? (
    <Tap
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
    >
      {body}
    </Tap>
  ) : (
    <View accessible accessibilityLabel={label}>
      {body}
    </View>
  );
}

// The board's wooden frame.
function BoardFrame({ dim, children }: { dim?: boolean; children: ReactNode }) {
  return (
    <View style={[styles.board, { opacity: dim ? 0.5 : 1 }]}>
      <ScrollView
        contentContainerStyle={{ gap: 6 }}
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </View>
  );
}

// Tahta: the slices from "Hepsinden küçük" up, everyone's coins live; a press puts a coin on a
// slice (kauphollView → tapSlot). Each change goes on its own, one request at a time (useLane);
// "Yatırdım" locks the placement, 0 or 1 coin too, and only it is felt when it fails.
function BoardScreen(shared: Shared) {
  const { roomId, state, faces, playing, offline } = shared;
  const me = faces.me;
  const { k, footBottom } = useStage();
  const [footH, onFoot] = useFootRoom();
  const settle = useSettle(roomId);
  const server = state.bets[me]?.step === state.step ? state.bets[me] : undefined;
  // The placement the latest answer returned: the room's state may come a moment later.
  const [answered, setAnswered] = useState<{
    coins: KauphollCoins;
    seq: number;
    locked: boolean;
  } | null>(null);
  const known =
    answered && (!server || answered.seq >= server.seq)
      ? answered
      : server
        ? { coins: server.coins, seq: server.seq, locked: server.locked }
        : null;
  const [local, setLocal] = useState<KauphollCoins | null>(null);
  const lane = useLane<KauphollCoins>({
    send: (s) =>
      kauphollApi.bet(roomId, state.step, s.seq, s.payload, s.lock).then((answer) => {
        const b = answer.room.bets[me];
        if (b && b.step === state.step) {
          setAnswered({ coins: [b.coins[0], b.coins[1]], seq: b.seq, locked: b.locked });
        }
        settle();
        return answer;
      }),
    seqOf: (answer) => {
      const b = answer.room.bets[me];
      return b && b.step === state.step ? b.seq : 0;
    },
    recover: () => {
      settle();
      return kauphollApi.view(roomId).then((r) => {
        const b = r.room.bets[me];
        return b && b.step === state.step ? b.seq : 0;
      });
    },
  });
  const serverSeq = known?.seq ?? 0;
  useEffect(() => lane.sync(serverSeq), [lane, serverSeq]);
  useBackOnline(() => {
    lane.reset(0);
    setLocal(null);
    settle();
  });
  const done = () => {
    if (lane.idle()) setLocal(null);
  };
  const place = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (coins: KauphollCoins) => lane.submit(coins, true),
    onSettled: done,
  });
  const coins: KauphollCoins = local ?? known?.coins ?? [null, null];
  const timeUp = shared.timeUp;
  const locked = !!known?.locked || timeUp || place.isSuccess;
  const board = state.board;
  const myGuess = board?.find((s) => s.authors.includes(me))?.pos ?? null;
  const tap = (pos: number) => {
    const next = tapSlot(coins, pos);
    setLocal(next);
    haptic('selection');
    void lane.submit(next, false).then(done, done);
  };
  const left = coinsLeft(coins);
  const title = timeUp ? tr.kaupholl.timeUp : tr.kaupholl.betTitle;
  const line = timeUp ? tr.kaupholl.timeUpBet : locked ? tr.kaupholl.waiting : tr.kaupholl.rule;
  return (
    <Page testID="kaupholl-board" cover={shared.cover}>
      {shared.hud}
      <Enter delay={80} style={[styles.topBlock, { top: 110 * k }]}>
        <Paper style={{ paddingHorizontal: 14, paddingVertical: 10 }}>
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.paperTitle, { color: S.paperInk }]}>
            {title}
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.note, { color: S.paperNote }]}>
            {state.card?.text ?? ''}
          </Text>
        </Paper>
      </Enter>
      <View
        style={{
          position: 'absolute',
          left: 10,
          right: 10,
          top: 190 * k,
          bottom: footBottom + footH + 40,
        }}
      >
        <BoardFrame dim={offline}>
          {(board ?? []).map((slice, i) => (
            <Enter key={slice.pos} delay={100 + i * 60} from={{ y: 0, scale: 0.9 }}>
              <SliceRow
                faces={faces}
                slice={slice}
                unit={state.card?.unit ?? ''}
                stakes={stakesOn(slice.pos, state.bets, state.seats, { sid: me, coins })}
                mineOnIt={coins.filter((p) => p === slice.pos).length}
                myGuess={slice.pos === myGuess}
                tag={
                  slice.pos === myGuess && shared.autoLocked && left === KAUPHOLL.coins
                    ? tr.kaupholl.lockedTag
                    : undefined
                }
                mark="plain"
                height={S.size.row}
                onPress={playing ? () => tap(slice.pos) : undefined}
                disabled={locked || offline}
              />
            </Enter>
          ))}
        </BoardFrame>
      </View>
      <View style={[styles.ruleLine, { bottom: footBottom + footH + 12 }]}>
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.label, styles.center, { color: S.coinFace }]}
        >
          {line}
        </Text>
      </View>
      <Foot onLayout={onFoot}>
        {playing ? (
          <>
            <ErrorLine error={place.error} />
            <View style={styles.footRow}>
              <View
                accessible
                accessibilityLabel={tr.kaupholl.coinsLeft(left, locked)}
                style={{ width: S.size.wallet.width, height: S.size.wallet.height }}
              >
                <Image
                  source={kauphollCizgi.pouch}
                  style={{ position: 'absolute', left: 2, top: -4, width: 60, height: 69 }}
                />
                {Array.from({ length: left }, (_, i) => (
                  <View key={i} style={{ position: 'absolute', left: 8 + i * 22, top: -8 }}>
                    <Coin size={S.size.wallet.coin} />
                  </View>
                ))}
              </View>
              <StickerBtn
                flex={1}
                testID="kaupholl-bet-done"
                label={tr.kaupholl.betDone}
                disabled={locked || offline}
                loading={place.isPending}
                onPress={() => place.mutate(coins)}
              />
            </View>
          </>
        ) : (
          <WaitLine text={tr.kaupholl.watcherNote} />
        )}
      </Foot>
    </Page>
  );
}

// ------------------------------------------------------------------ the answer

// Hazırım beside who is ready; a watcher sees only the count.
function ReadyFoot({ roomId, state, faces, playing, offline }: Shared) {
  const settle = useSettle(roomId);
  const ready = useMutation({
    mutationFn: () => kauphollApi.ready(roomId, state.step),
    onSettled: settle,
  });
  const active = activeSeats(state);
  const mine = state.ready.includes(faces.me);
  return (
    <>
      <ErrorLine error={ready.error} />
      <View style={styles.between}>
        <Text maxFontSizeMultiplier={MAX_FONT} style={[T.label, { color: S.soft }]}>
          {tr.kaupholl.readyCount(state.ready.length, active.length)}
        </Text>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {active.map((sid) => (
            <RingFace
              key={sid}
              faces={faces}
              sid={sid}
              size={S.size.readyFace}
              dim={!state.ready.includes(sid)}
            />
          ))}
        </View>
      </View>
      {playing ? (
        <StickerBtn
          testID="kaupholl-ready"
          label={tr.kaupholl.ready}
          disabled={mine || offline}
          loading={ready.isPending}
          onPress={() => ready.mutate()}
        />
      ) : null}
    </>
  );
}

// Cevap: the answer on the hall's gold sign (counting up to it), its note, the board with
// "Kazandı" on the winner and those past it struck out; with no guess the question and "Kimse
// tahmin yazmadı".
function AnswerScreen(shared: Shared) {
  const { state, faces } = shared;
  const { k, footBottom } = useStage();
  const [footH, onFoot] = useFootRoom();
  const answer = state.answer;
  const answerText = answer ? formatTrNumber(answer.value, answer.decimals) : '';
  const board = state.board;
  const sign = (
    <Enter
      delay={100}
      from={{ y: -50, scale: 0.7 }}
      style={[styles.topBlock, { left: 30, right: 30, top: 104 * k }]}
    >
      <View style={styles.sign}>
        <Text maxFontSizeMultiplier={1} style={[T.label, { color: S.coinInk }]}>
          {tr.kaupholl.answer}
        </Text>
        <View style={styles.valueLine}>
          <Text
            maxFontSizeMultiplier={1}
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[T.answer, { color: S.paperInk, flexShrink: 1 }]}
          >
            {answerText}
          </Text>
          <Text maxFontSizeMultiplier={1} style={[T.answerUnit, { color: S.paperInk }]}>
            {answer?.unit ?? ''}
          </Text>
        </View>
        {answer?.note ? (
          <Text
            maxFontSizeMultiplier={MAX_FONT}
            style={[T.small, styles.center, { color: S.coinInk }]}
          >
            {answer.note}
          </Text>
        ) : null}
      </View>
    </Enter>
  );
  if (state.noGuesses || !board) {
    return (
      <Page testID="kaupholl-answer-none" cover={shared.cover}>
        {sign}
        {shared.hud}
        <Body top={270} footH={footH} gap={16}>
          <Paper style={{ padding: 14 }}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.question, { color: S.paperInk }]}>
              {state.card?.text ?? ''}
            </Text>
          </Paper>
          <Title title={tr.kaupholl.noGuesses} />
        </Body>
        <Foot onLayout={onFoot}>
          <ReadyFoot {...shared} />
        </Foot>
      </Page>
    );
  }
  return (
    <Page testID="kaupholl-answer" cover={shared.cover}>
      {sign}
      {shared.hud}
      <View
        style={{
          position: 'absolute',
          left: 10,
          right: 10,
          top: 262 * k,
          bottom: footBottom + footH + 10,
        }}
      >
        <BoardFrame dim={shared.offline}>
          {board.map((slice, i) => {
            const mark: 'win' | 'over' | 'plain' =
              state.winner === null
                ? 'plain'
                : slice.pos === state.winner
                  ? 'win'
                  : slice.pos > state.winner
                    ? 'over'
                    : 'plain';
            return (
              <Enter key={slice.pos} delay={300 + i * 60} from={{ y: 0, scale: 0.95 }}>
                <SliceRow
                  faces={faces}
                  slice={slice}
                  unit={state.card?.unit ?? ''}
                  stakes={stakesOn(slice.pos, state.bets, state.seats)}
                  mineOnIt={null}
                  myGuess={slice.authors.includes(faces.me)}
                  mark={mark}
                  height={S.size.rowAnswer}
                />
              </Enter>
            );
          })}
        </BoardFrame>
      </View>
      <Foot onLayout={onFoot}>
        <ReadyFoot {...shared} />
      </Foot>
    </Page>
  );
}

// ------------------------------------------------------------------ the end of a question

const BURST = [
  { x: -70, y: -60, ms: 2200, d: 900 },
  { x: -30, y: -90, ms: 2600, d: 1200 },
  { x: 20, y: -100, ms: 2400, d: 1000 },
  { x: 60, y: -70, ms: 2800, d: 1400 },
  { x: -90, y: -20, ms: 2500, d: 1700 },
  { x: 90, y: -30, ms: 2300, d: 1900 },
];

// One row of the scores: the place, the face, the name, this question's gain and "+3 tahmin".
function ScoreRow({
  faces,
  rank,
  sid,
  total,
  gain,
  bonus,
  lead,
  height,
}: {
  faces: Faces;
  rank: number;
  sid: string;
  total: number;
  gain?: number;
  bonus?: boolean;
  lead?: boolean;
  height: number;
}) {
  const me = sid === faces.me;
  return (
    <View
      style={[
        styles.scoreRow,
        { height, backgroundColor: lead ? S.rowLeadTint : me ? S.rowMeTint : S.well },
      ]}
    >
      <Text
        maxFontSizeMultiplier={1}
        style={[T.label, { width: 18, color: S.note, textAlign: 'center' }]}
      >
        {String(rank)}
      </Text>
      <RingFace faces={faces} sid={sid} size={S.size.rowFace} />
      <Text
        maxFontSizeMultiplier={1}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[T.rowName, { color: S.white, flex: 1 }]}
      >
        {nameOf(faces, sid)}
      </Text>
      {bonus ? (
        <View style={[styles.miniTag, { backgroundColor: S.mint }]}>
          <Text maxFontSizeMultiplier={1} style={[T.tag, { color: S.mintInk }]}>
            {tr.kaupholl.bonus}
          </Text>
        </View>
      ) : null}
      {gain ? (
        <Text maxFontSizeMultiplier={1} style={[T.gain, { color: S.gold }]}>
          {tr.kaupholl.gain(gain)}
        </Text>
      ) : null}
      <Text
        maxFontSizeMultiplier={1}
        style={[T.count, { minWidth: 30, textAlign: 'right', color: lead ? S.mint : S.cream }]}
      >
        {String(total)}
      </Text>
    </View>
  );
}

// Soru sonu: the chest with coins bursting from it, who wrote the winning guess (or "Hepsinden
// küçük kazandı"), the answer, the scores with this question's gain and "+3 tahmin"; Hazırım.
function SummaryScreen(shared: Shared) {
  const { state, faces } = shared;
  const { k } = useStage();
  const [footH, onFoot] = useFootRoom();
  const answer = state.answer;
  const answerText = answer ? formatTrNumber(answer.value, answer.decimals) : '';
  const words = summaryWords(state);
  const name = (sid: string) => nameOf(faces, sid);
  let title: string;
  let line: string;
  switch (words.kind) {
    case 'none':
      title = tr.kaupholl.noGuesses;
      line = tr.kaupholl.noneLine(answerText);
      break;
    case 'smaller':
      title = tr.kaupholl.smallerWon;
      line = tr.kaupholl.smallerLine(answerText);
      break;
    case 'guess': {
      const a = words.authors;
      const who =
        a.kind === 'one'
          ? name(a.sid)
          : a.kind === 'two'
            ? tr.kaupholl.twoNames(name(a.sids[0]), name(a.sids[1]))
            : a.kind === 'many'
              ? tr.kaupholl.people(a.sids.length)
              : '';
      title = tr.kaupholl.winGuess(who);
      line = tr.kaupholl.winLine(formatTrNumber(words.value), answer?.unit ?? '', answerText);
      break;
    }
  }
  const c = S.size.chest;
  return (
    <Page testID="kaupholl-summary" cover={shared.cover}>
      <Enter
        delay={100}
        from={{ y: 40, scale: 0.6 }}
        style={{
          position: 'absolute',
          left: ((S.size.design - c.width) / 2) * k,
          top: 96 * k,
          width: c.width * k,
          height: c.height * k,
        }}
      >
        {BURST.map((b) => (
          <Run
            key={b.x}
            ms={b.ms}
            delay={b.d}
            x={[0, b.x * k]}
            y={[0, b.y * k]}
            rotate={[0, 260]}
            style={{ position: 'absolute', left: 60 * k, top: 50 * k }}
          >
            <Coin size={S.size.coinBurst} />
          </Run>
        ))}
        <Image source={kauphollCizgi.chest} style={{ width: c.width * k, height: c.height * k }} />
      </Enter>
      {shared.hud}
      <View style={[styles.topBlock, { top: 246 * k }]}>
        <Enter delay={300} style={{ alignItems: 'center', gap: 6 }}>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={MAX_FONT}
            style={[T.title, styles.center, { color: S.white }]}
          >
            {title}
          </Text>
          <View style={styles.lineChip}>
            <Text
              maxFontSizeMultiplier={MAX_FONT}
              style={[T.chip, styles.center, { color: S.coinFace }]}
            >
              {line}
            </Text>
          </View>
        </Enter>
      </View>
      <Body top={340} footH={footH}>
        <Panel style={{ padding: 10, gap: 6 }}>
          {scoreRows(state).map((r, i) => (
            <Enter key={r.sid} delay={450 + i * 70} from={{ y: 0, scale: 0.95 }}>
              <ScoreRow
                faces={faces}
                rank={i + 1}
                sid={r.sid}
                total={r.total}
                gain={r.gain}
                bonus={r.bonus}
                height={S.size.rowScore}
              />
            </Enter>
          ))}
        </Panel>
      </Body>
      <Foot onLayout={onFoot}>
        <ReadyFoot {...shared} />
      </Foot>
    </Page>
  );
}

// ------------------------------------------------------------------ Oyuncular

// Oyuncular: the moving logo, the game's chips, the players, the watchers with "Gözlemci ol", how it
// plays; the owner's few-questions warning (the number never shown) and "Oyunu başlat" for 3 to 6
// players. A start refused for want of questions keeps the page open and says so (felt).
function Pregame({
  roomId,
  state,
  faces,
  owner,
  onClose,
  closing,
  closeError,
  onChat,
}: {
  roomId: string;
  state: unknown;
  faces: Faces;
  owner: boolean;
  onClose: () => void;
  closing: boolean;
  closeError: unknown;
  onChat: () => void;
}) {
  const { k, footBottom } = useStage();
  const queryClient = useQueryClient();
  const [footH, onFoot] = useFootRoom();
  const picks = readPregame(state)?.picks ?? {};
  const everyone = [...faces.people.keys()];
  const watchers = everyone.filter((s) => picks[s] === 'obs');
  const players = everyone.filter((s) => picks[s] !== 'obs');
  const watching = picks[faces.me] === 'obs';
  const enough = players.length >= KAUPHOLL.minPlayers;
  const fits = players.length <= KAUPHOLL.maxPlayers;
  const reread = () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) });
  const pool = useQuery({
    queryKey: ['kaupholl-pool', roomId],
    queryFn: () => kauphollApi.pool(roomId),
    enabled: owner,
    staleTime: Infinity,
  });
  const pick = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => roomsApi.pick(roomId, watching ? null : 'obs'),
    onSettled: reread,
  });
  const start = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => kauphollApi.start(roomId),
    onSettled: () => {
      reread();
      void queryClient.invalidateQueries({ queryKey: ['kaupholl-pool', roomId] });
    },
  });
  const startCode = start.error instanceof ApiError ? start.error.code : null;
  const failed =
    pick.error ?? (startCode === 'questions_exhausted' ? null : start.error) ?? closeError;
  const tooMany = !fits || startCode === 'too_many_players';
  const warning = !enough
    ? tr.kaupholl.needs(KAUPHOLL.minPlayers)
    : tooMany
      ? tr.kaupholl.tooMany(KAUPHOLL.maxPlayers)
      : owner && startCode === 'questions_exhausted'
        ? tr.errors.questions_exhausted
        : owner && pool.data && fewQuestions(pool.data.unused)
          ? tr.kaupholl.fewQuestions
          : null;
  const chips = [
    tr.kaupholl.questions(KAUPHOLL.questions),
    tr.kaupholl.guessTime(KAUPHOLL.guessSeconds),
    tr.kaupholl.betTime(KAUPHOLL.betSeconds),
    tr.kaupholl.coinsChip(KAUPHOLL.coins),
  ];
  const person = (s: string, i: number) => (
    <Enter key={s} delay={300 + i * 50} from={{ y: 0, scale: 0.8 }} style={styles.person}>
      <RingFace faces={faces} sid={s} size={S.size.personFace} edge={2.5} />
      <Text
        maxFontSizeMultiplier={1}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[T.name, { color: S.white }]}
      >
        {nameOf(faces, s)}
      </Text>
    </Enter>
  );
  return (
    <Page testID="kaupholl-pregame">
      <Hud
        exitLabel={owner ? tr.kaupholl.endGame : tr.kaupholl.backToTable}
        onExit={closing ? undefined : onClose}
        exitTestID="kaupholl-pregame-close"
        right={
          <RoundSticker label={tr.games.chat} onPress={onChat}>
            {CHAT_ICON}
          </RoundSticker>
        }
      />
      <View style={{ position: 'absolute', left: 0, right: 0, top: 62 * k }}>
        <GameLogo art={KAUPHOLL_LOGO} k={k} label={tr.kaupholl.name} />
      </View>
      <Enter delay={900} style={[styles.topBlock, { top: 280 * k, alignItems: 'center' }]}>
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.label, { color: S.cream }, styles.tagline]}
        >
          {tr.table.gameCards.kaupholl.sub}
        </Text>
      </Enter>
      <Enter delay={1100} style={[styles.chips, { top: 316 * k }]}>
        {chips.map((c, i) => (
          <View
            key={c}
            style={[styles.ruleChip, i === chips.length - 1 ? { backgroundColor: S.gold } : null]}
          >
            <Text
              maxFontSizeMultiplier={MAX_FONT}
              style={[T.chip, { color: i === chips.length - 1 ? S.paperInk : S.white }]}
            >
              {c}
            </Text>
          </View>
        ))}
      </Enter>
      <View
        style={{
          position: 'absolute',
          left: S.size.side,
          right: S.size.side,
          top: 354 * k,
          bottom: footBottom + footH + 10,
        }}
      >
        <Panel style={{ flex: 1, overflow: 'hidden' }}>
          <ScrollView
            contentContainerStyle={{ padding: 14, gap: 12 }}
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
            overScrollMode="never"
          >
            <View style={styles.between}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={[T.section, { color: S.white }]}>
                {tr.games.players}
              </Text>
              <Text maxFontSizeMultiplier={MAX_FONT} style={[T.chip, { color: S.note }]}>
                {tr.games.count(players.length)}
              </Text>
            </View>
            <View style={styles.people}>{players.map(person)}</View>
            <View style={styles.watchBox}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text maxFontSizeMultiplier={MAX_FONT} style={[T.section, { color: S.white }]}>
                  {tr.games.watchers}
                </Text>
                <Text maxFontSizeMultiplier={MAX_FONT} style={[T.small, { color: S.note }]}>
                  {tr.kaupholl.watchersNote}
                </Text>
              </View>
              <StickerBtn
                small
                tone="cream"
                testID="kaupholl-watch"
                label={watching ? tr.games.play : tr.games.watch}
                loading={pick.isPending}
                onPress={() => pick.mutate()}
              />
            </View>
            {watchers.length > 0 ? <View style={styles.people}>{watchers.map(person)}</View> : null}
            <View style={{ gap: 6 }}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={[T.section, { color: S.white }]}>
                {tr.games.how}
              </Text>
              <Text maxFontSizeMultiplier={MAX_FONT} style={[T.small, { color: S.soft }]}>
                {tr.kaupholl.how}
              </Text>
            </View>
          </ScrollView>
        </Panel>
      </View>
      <Foot onLayout={onFoot}>
        {failed && !tooMany ? <ErrorLine error={failed} /> : null}
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.small, styles.center, { color: warning ? S.cream : S.soft }]}
        >
          {warning ?? (owner ? tr.games.hintOwner : tr.games.hintGuest)}
        </Text>
        {owner ? (
          <StickerBtn
            testID="kaupholl-start"
            label={tr.kaupholl.start}
            disabled={!enough || !fits}
            loading={start.isPending}
            onPress={() => start.mutate()}
          />
        ) : null}
      </Foot>
    </Page>
  );
}

// ------------------------------------------------------------------ Oyun sonu

const RAIN = Array.from({ length: 14 }, (_, i) => ({
  x: 8 + i * 27,
  size: i % 3 === 0 ? 22 : 15,
  ms: 4000 + (i % 4) * 900,
  delay: ((i * 450) % 4000) | 0,
}));

// "Can, sen ve Ece": a sentence starts in capitals.
function capitalFirst(s: string): string {
  return s.length > 0 ? upperTr(s.charAt(0)) + s.slice(1) : s;
}

// The winners' photos in the frame's disc: one fills it, two or three share it.
function WinnerPhotos({ faces, sids, size }: { faces: Faces; sids: string[]; size: number }) {
  if (sids.length === 1) return <Face faces={faces} sid={sids[0] as string} size={size} />;
  const shown = sids.slice(0, 3);
  const each = shown.length === 2 ? size * 0.56 : size * 0.46;
  return (
    <View style={[styles.photos, { width: size, height: size, backgroundColor: S.sticker }]}>
      {shown.map((sid, i) => (
        <View key={sid} style={{ marginLeft: i === 0 ? 0 : -each * 0.3 }}>
          <RingFace faces={faces} sid={sid} size={each} />
        </View>
      ))}
    </View>
  );
}

// Oyun sonu: coins raining, the winner's photo behind the laurel frame with the points on its
// ribbon, who won, the scores; Masaya dön, and the owner's Yeniden oyna. When nobody scored there is
// no winner (T-2): "Kazanan yok" alone, no frame, everyone's 0 below.
function End({
  roomId,
  result,
  faces,
  owner,
  onBack,
  onChat,
}: {
  roomId: string;
  result: KauphollTable;
  faces: Faces;
  owner: boolean;
  onBack: () => void;
  onChat: () => void;
}) {
  const { k, height } = useStage();
  const queryClient = useQueryClient();
  const [footH, onFoot] = useFootRoom();
  const again = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => roomsApi.openGame(roomId, 'kaupholl', true),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) }),
  });
  const me = faces.me;
  const words = endWords(result, me);
  const named = (sid: string) => (sid === me ? tr.kaupholl.you : nameOf(faces, sid));
  let title: string;
  let note: string | null = null;
  let heroes: string[] = [];
  let points = 0;
  switch (words.kind) {
    case 'nobody':
      title = tr.kaupholl.nobody;
      break;
    case 'one':
      title = words.you ? tr.kaupholl.wonYou : tr.kaupholl.wonOne(nameOf(faces, words.sid));
      heroes = [words.sid];
      points = words.points;
      break;
    case 'two': {
      const others = words.sids.filter((s) => s !== me);
      title = words.you
        ? tr.kaupholl.wonTwoYou(nameOf(faces, others[0] ?? ''))
        : tr.kaupholl.wonTwo(nameOf(faces, words.sids[0]), nameOf(faces, words.sids[1]));
      note = words.you ? tr.kaupholl.twoYouLine(words.points) : tr.kaupholl.twoLine(words.points);
      heroes = words.sids;
      points = words.points;
      break;
    }
    case 'many':
      title = tr.kaupholl.wonMany(words.sids.length);
      note = capitalFirst(tr.kaupholl.manyLine(words.sids.map(named), words.you));
      heroes = words.sids;
      points = words.points;
      break;
  }
  const winners = new Set(result.winners ?? []);
  const rows = scoreRows(result);
  const w = S.size.win;
  const photo = w.photo * k;
  const frameTop = 104 * k;
  const titleTop = heroes.length > 0 ? frameTop + 262 * k : 180 * k;
  return (
    <Page testID="kaupholl-end">
      {heroes.length > 0
        ? RAIN.map((c) => (
            <Run
              key={c.x}
              ms={c.ms}
              delay={c.delay}
              y={[-40, height]}
              rotate={[0, 540]}
              style={{ position: 'absolute', left: c.x * k, top: 0 }}
            >
              <Coin size={c.size} />
            </Run>
          ))
        : null}
      <Hud
        exitLabel={tr.kaupholl.exit}
        onExit={onBack}
        exitTestID="kaupholl-end-close"
        middle={<PillSticker label={tr.kaupholl.over(result.rounds)} />}
        right={
          <RoundSticker label={tr.games.chat} onPress={onChat}>
            {CHAT_ICON}
          </RoundSticker>
        }
      />
      {heroes.length > 0 ? (
        <Enter
          delay={200}
          from={{ y: -80, scale: 0.7, rotate: -10 }}
          style={{
            position: 'absolute',
            left: ((S.size.design - w.width) / 2) * k,
            top: frameTop,
            width: w.width * k,
            height: w.height * k,
          }}
        >
          <View
            style={{
              position: 'absolute',
              left: 58 * k,
              top: 48 * k,
              width: photo,
              height: photo,
              borderRadius: photo / 2,
              overflow: 'hidden',
            }}
          >
            <WinnerPhotos faces={faces} sids={heroes} size={photo} />
          </View>
          <Image
            source={kauphollCizgi.winner}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: w.width * k,
              height: w.height * k,
            }}
          />
          <Enter
            delay={1000}
            from={{ y: 0, scale: 0.2 }}
            style={[styles.ribbon, { left: 64 * k, right: 64 * k, top: 173 * k, height: 34 * k }]}
          >
            <Text
              maxFontSizeMultiplier={1}
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[T.ribbon, { color: S.cream }]}
            >
              {tr.kaupholl.pointsLine(points)}
            </Text>
          </Enter>
        </Enter>
      ) : null}
      <View style={[styles.topBlock, { top: titleTop }]}>
        <Enter delay={600} style={{ alignItems: 'center', gap: 4 }}>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={MAX_FONT}
            style={[T.title, styles.center, { color: S.white }]}
          >
            {title}
          </Text>
          {note ? (
            <Text
              maxFontSizeMultiplier={MAX_FONT}
              style={[T.status, styles.center, { color: S.soft }]}
            >
              {note}
            </Text>
          ) : null}
        </Enter>
      </View>
      <Body top={heroes.length > 0 ? 410 : 250} footH={footH}>
        <Panel style={{ padding: 10, gap: 6 }}>
          {rows.map((r, i) => (
            <Enter key={r.sid} delay={700 + i * 70} from={{ y: 12, scale: 1 }}>
              <ScoreRow
                faces={faces}
                rank={i + 1}
                sid={r.sid}
                total={r.total}
                lead={winners.has(r.sid)}
                height={S.size.rowEnd}
              />
            </Enter>
          ))}
        </Panel>
      </Body>
      <Foot onLayout={onFoot}>
        <ErrorLine error={again.error} />
        <View style={styles.footRow}>
          <StickerBtn
            flex={1}
            tone="cream"
            testID="kaupholl-back"
            label={tr.kaupholl.backToTable}
            onPress={onBack}
          />
          {owner ? (
            <StickerBtn
              flex={1}
              testID="kaupholl-again"
              label={tr.kaupholl.again}
              loading={again.isPending}
              onPress={() => again.mutate()}
            />
          ) : null}
        </View>
      </Foot>
    </Page>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  footRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  topBlock: { position: 'absolute', left: S.size.side + 2, right: S.size.side + 2 },
  cardLabel: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  unitChip: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: S.paperInk,
    justifyContent: 'center',
  },
  unitChipSmall: {
    height: 22,
    paddingHorizontal: 10,
    borderRadius: 11,
    backgroundColor: S.paperInk,
    justifyContent: 'center',
  },
  busyDot: {
    paddingHorizontal: 14,
    height: 32,
    borderRadius: 16,
    backgroundColor: S.foot,
    justifyContent: 'center',
  },
  peopleRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 10 },
  chipsBar: {
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  chipMark: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: S.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: {
    height: 84,
    borderRadius: 22,
    backgroundColor: S.cream,
    borderWidth: 3,
    borderColor: S.ink,
    boxShadow: `0 5px 0 ${S.ink}, inset 0 0 0 3px ${S.gold}`,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  keyRow: { flexDirection: 'row', gap: 12 },
  key: {
    borderRadius: 18,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 4px 0 ${S.ink}`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stamp: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: S.stamp,
    backgroundColor: S.stampGround,
    justifyContent: 'center',
    transform: [{ rotate: '-12deg' }],
  },
  grid: { padding: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gridCell: {
    width: '48.5%',
    height: 48,
    paddingHorizontal: 8,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: S.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  board: {
    flex: 1,
    padding: 10,
    borderRadius: 24,
    backgroundColor: S.board,
    borderWidth: 3,
    borderColor: S.ink,
    boxShadow: `0 5px 0 ${S.ink}, inset 0 0 0 3px ${S.boardEdge}`,
  },
  row: {
    borderRadius: S.size.rowRadius,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 4px 0 ${S.ink}`,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
  },
  valueLine: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  miniTag: {
    alignSelf: 'center',
    height: 18,
    paddingHorizontal: 7,
    borderRadius: 9,
    justifyContent: 'center',
    marginLeft: 4,
  },
  authors: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  authorFace: {
    width: S.size.author,
    height: S.size.author,
    borderRadius: S.size.author / 2,
    overflow: 'hidden',
  },
  stakes: { flexDirection: 'row', gap: 3 },
  stakeBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: S.coin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  ruleLine: { position: 'absolute', left: S.size.side, right: S.size.side },
  sign: {
    minHeight: 138,
    borderRadius: 24,
    backgroundColor: S.gold,
    borderWidth: 3,
    borderColor: S.ink,
    boxShadow: `0 6px 0 ${S.ink}`,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  scoreRow: {
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: S.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  lineChip: {
    minHeight: 28,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 14,
    backgroundColor: S.sticker,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 4px 0 ${S.ink}`,
    justifyContent: 'center',
  },
  tagline: {
    textShadowColor: S.ink,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 0.01,
  },
  chips: {
    position: 'absolute',
    left: 10,
    right: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  ruleChip: {
    height: 26,
    paddingHorizontal: 9,
    borderRadius: 13,
    backgroundColor: S.sticker,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 4px 0 ${S.ink}`,
    justifyContent: 'center',
  },
  people: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  person: { width: '33.3%', alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  watchBox: {
    padding: 12,
    borderRadius: 18,
    backgroundColor: S.watchGround,
    borderWidth: 2,
    borderColor: S.watchEdge,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  photos: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  ribbon: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
