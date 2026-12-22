import {
  isPlayer,
  KANKICIZ,
  KANKICIZ_SLOTS,
  type KankicizAnswer,
  type KankicizBuild,
  type KankicizSlot,
  makersOf,
  roundsFor,
  tellerOf,
} from '@shared/kankiciz.ts';
import { readPregame } from '@shared/gameFrame.ts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Btn } from '@/aura/kit';
import { CachedSvg } from '@/components/CachedSvg';
import { Loader } from '@/components/Loader';
import { confirmGameExit } from '@/features/games/gameExit';
import {
  GameLobby,
  LobbyCard,
  LobbyPeople,
  type LobbyPerson,
  LobbyRules,
  LobbyWatchers,
} from '@/features/games/GameLobby';
import { useAdvanceClock } from '@/features/games/useAdvanceClock';
import { roomKeys, type TablePerson } from '@/features/rooms/queries';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { kankicizApi, probeConnection, roomsApi } from '@/lib/api';
import { noteSuccess, useConnection } from '@/lib/connection';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { haptic } from '@/lib/haptics';
import { KIT } from '@/theme/auraKit';
import { KANKICIZ_FIXED as F, KANKICIZ_UI as U } from '@/theme/kankiciz';
import { LOBBY } from '@/theme/lobby';
import { RISO } from '@/theme/riso';

import { Face, type Faces, nameOf } from '../riso/RisoParts';
import { ErrorCover } from '../sprengja/SprengjaParts';
import {
  Clock,
  Easel,
  Forbidden,
  MadeCards,
  Say,
  SlotTabs,
  SlotTiles,
  Studio,
  StudioBar,
  useSmall,
  useTones,
  WhoIsReady,
} from './KankicizParts';
import {
  chosenCount,
  EMPTY_BUILD,
  type KankicizTable,
  kankicizMode,
  podiumOf,
  readKankicizResult,
  readKankicizState,
  scoreRows,
  standingXml,
} from './kankicizView';

type Room = {
  id: string;
  concept: string | null;
  game_state: unknown;
  owner_session_id: string;
};

// What this phone alone may see of a round (kankiciz/view, rule 3): the secret kanki for the
// teller and the watchers, the person's own finished one for a maker; kept per step, and dropped
// when no game runs or the person leaves it.
const viewsOf = (roomId: string) => ['kankiciz-view', roomId] as const;
export const kankicizViewKey = (roomId: string, gameNo: number, step: number, me: string) =>
  [...viewsOf(roomId), gameNo, step, me] as const;
export type KankicizSeen = Pick<KankicizAnswer, 'view'>;

// Kankimi Çiz at the table (docs/SPEC_V4.md §4.F "Adım 4.6.11", docs/decisions/kankimi-ciz.md; the
// trial draw_buddy): Oyuncular, a round (the teller sees the secret kanki, the others make it), the
// round's end and the game's end. A watcher or someone out of it may go back to the table (`onHide`).
export function KankicizGame({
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
  const faces: Faces = { me, people: new Map(people.map((p) => [p.sessionId, p])), profiles };
  const mode = kankicizMode(room);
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
      // Out of the game: what it showed this phone is no longer the person's (rule 3).
      queryClient.removeQueries({ queryKey: viewsOf(room.id) });
      onHide();
    },
    onSettled: reread,
  });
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
      />
    );
  }
  if (mode === 'end') {
    const result = readKankicizResult(room.game_state);
    return result ? (
      <End roomId={room.id} result={result} faces={faces} owner={owner} onBack={onHide} />
    ) : null;
  }
  const state = readKankicizState(room.game_state);
  if (mode !== 'play' || !state) return null;
  const playing = isPlayer(state, me);
  const words = tr.kankiciz;
  const exit = owner
    ? { title: words.endTitle, body: words.endBody, confirm: words.endGame }
    : playing
      ? { title: words.leaveTitle, body: words.leaveBody, confirm: words.exit }
      : { title: words.watchExitTitle, body: words.watchExitBody, confirm: words.backToTable };
  return (
    <Play
      roomId={room.id}
      state={state}
      faces={faces}
      loading={people.length === 0}
      exit={{
        label: exit.confirm,
        onPress: () =>
          confirmGameExit({
            copy: exit,
            danger: owner || playing,
            testID: 'kankiciz-exit-confirm',
            run: () =>
              owner ? endGame.mutateAsync() : playing ? leaveGame.mutateAsync() : onHide(),
          }),
      }}
    />
  );
}

// ------------------------------------------------------------------ the running game

type Shared = {
  roomId: string;
  state: KankicizTable;
  faces: Faces;
  exit: { label: string; onPress: () => void };
};

function Play(props: Shared & { loading: boolean }) {
  const { roomId, state, loading, faces } = props;
  const queryClient = useQueryClient();
  // A build closes a few seconds after the clock on the screen (graceSeconds): what the phones send
  // at the end still counts.
  useAdvanceClock(roomId, state.phase === 'over' ? null : state.closesAt, state.step, () =>
    kankicizApi.advance(roomId, state.step),
  );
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
  if (loading) return <Waiting {...props} />;
  const makes =
    state.phase === 'build' && isPlayer(state, faces.me) && tellerOf(state) !== faces.me;
  return (
    <View style={{ flex: 1 }}>
      {state.phase === 'reveal' ? (
        <Reveal {...props} />
      ) : makes ? (
        <Build key={state.step} {...props} />
      ) : (
        <Tell {...props} />
      )}
      {offline ? <ErrorCover retrying={retrying} onRetry={retry} /> : null}
    </View>
  );
}

const roundLine = (state: KankicizTable, faces: Faces): string => {
  const teller = tellerOf(state);
  return tr.kankiciz.line(
    state.round + 1,
    state.rounds,
    teller === faces.me ? null : nameOf(faces, teller),
  );
};

function Waiting({ state, exit }: Shared) {
  return (
    <Studio
      testID="kankiciz-loading"
      top={<StudioBar close={exit} line={tr.kankiciz.lineRound(state.round + 1, state.rounds)} />}
      stage={
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Loader />
        </View>
      }
    >
      {null}
    </Studio>
  );
}

// This phone's own view of the round.
function useSeen(roomId: string, state: KankicizTable, me: string) {
  const queryKey = kankicizViewKey(roomId, state.gameNo, state.step, me);
  const query = useQuery({
    queryKey,
    queryFn: async (): Promise<KankicizSeen> => ({ view: (await kankicizApi.view(roomId)).view }),
    staleTime: Infinity,
  });
  return { query, queryKey };
}

// The teller, the watchers, and who left the game while the others build.
function Tell({ roomId, state, faces, exit }: Shared) {
  const c = useTones();
  const { query } = useSeen(roomId, state, faces.me);
  const view = query.data?.view;
  const out = state.gone.includes(faces.me);
  const target = !out && view && 'target' in view ? view.target : null;
  const teller = tellerOf(state) === faces.me;
  const words = tr.kankiciz;
  const title = out ? words.outTitle : teller ? words.tellTitle : words.watchTitle;
  const note = out ? words.outNote : teller ? words.tellNote : words.watchNote;
  return (
    <Studio
      testID={teller ? 'kankiciz-tell' : 'kankiciz-watch'}
      top={
        <StudioBar
          close={exit}
          line={roundLine(state, faces)}
          right={<Clock endsAt={Date.parse(state.endsAt)} />}
        />
      }
      stage={<Easel kanki={target} label={words.secret} />}
      foot={
        query.isError && !target && !out ? (
          <Btn
            block
            testID="kankiciz-view-retry"
            label={tr.common.retry}
            loading={query.isFetching}
            onPress={() => void query.refetch()}
          />
        ) : undefined
      }
    >
      <View>
        <Say type="heading" header>
          {title}
        </Say>
        <Say type="body" color={c.muted}>
          {query.isError && !target && !out ? errorMessage(query.error) : note}
        </Say>
      </View>
      {target ? <Forbidden target={target} /> : null}
      <WhoIsReady faces={faces} sids={makersOf(state)} ready={state.done} />
    </Studio>
  );
}

// At the end of the time every phone sends what its person has: a little apart from each other, and
// again until it is in or the round is closed. Nobody pressed, so a failure is not felt.
const SEND_SPREAD_MS = 800;
const SEND_AGAIN_MS = 900;
function useSendAtEnd(
  state: KankicizTable,
  waiting: boolean,
  build: KankicizBuild,
  send: (build: KankicizBuild) => Promise<unknown>,
) {
  const latest = useRef({ build, send });
  useEffect(() => {
    latest.current = { build, send };
  });
  const ends = Date.parse(state.endsAt);
  const closes = Date.parse(state.closesAt);
  useEffect(() => {
    if (!waiting) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const go = (first: boolean) => {
      if (stopped || Date.now() >= closes) return;
      if (first) haptic('timeUp');
      void latest.current
        .send(latest.current.build)
        .catch(() => undefined)
        .finally(() => {
          if (!stopped) timer = setTimeout(() => go(false), SEND_AGAIN_MS);
        });
    };
    timer = setTimeout(
      () => go(true),
      Math.max(0, ends - Date.now()) + Math.random() * SEND_SPREAD_MS,
    );
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [waiting, ends, closes]);
}

// A maker: their kanki on the easel, the five slots, eight parts of each. "Bitirdim" sends it once;
// what is not finished in time is sent as it stands.
function Build({ roomId, state, faces, exit }: Shared) {
  const c = useTones();
  const queryClient = useQueryClient();
  const { query, queryKey } = useSeen(roomId, state, faces.me);
  const [slot, setSlot] = useState<KankicizSlot>('c');
  const [mine, setMine] = useState<KankicizBuild>(EMPTY_BUILD);
  const seen = query.data?.view;
  const sent = seen?.role === 'maker' ? seen.build : null;
  const done = sent !== null || state.done.includes(faces.me);
  const send = async (build: KankicizBuild) => {
    const answer = await kankicizApi.submit(roomId, state.step, build);
    // A late one (applied: false) answers with the next step's view: not this one's.
    if (answer.room.step === state.step) {
      queryClient.setQueryData<KankicizSeen>(queryKey, { view: answer.view });
    }
    void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) });
  };
  const finish = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => send(mine),
  });
  useSendAtEnd(state, !done && !finish.isPending, mine, send);
  const top = (
    <StudioBar
      close={exit}
      line={roundLine(state, faces)}
      right={<Clock endsAt={Date.parse(state.endsAt)} />}
    />
  );
  const stage = <Easel kanki={sent ?? mine} label={tr.kankiciz.mine} />;
  if (done) {
    return (
      <Studio testID="kankiciz-sent" top={top} stage={stage}>
        <View>
          <Say type="heading" header>
            {tr.kankiciz.sentTitle}
          </Say>
          <Say type="body" color={c.muted}>
            {tr.kankiciz.sentNote}
          </Say>
        </View>
        <WhoIsReady faces={faces} sids={makersOf(state)} ready={state.done} />
      </Studio>
    );
  }
  return (
    <Studio
      testID="kankiciz-build"
      top={top}
      stage={stage}
      foot={
        <View style={{ gap: U.smallGap }}>
          {finish.error ? (
            <Say type="small" center color={KIT.danger}>
              {errorMessage(finish.error)}
            </Say>
          ) : null}
          <Btn
            block
            testID="kankiciz-done"
            label={tr.kankiciz.done(chosenCount(mine), KANKICIZ_SLOTS.length)}
            loading={finish.isPending}
            onPress={() => finish.mutate()}
          />
        </View>
      }
    >
      <SlotTabs slot={slot} build={mine} onPick={setSlot} />
      <SlotTiles
        slot={slot}
        build={mine}
        options={state.options}
        onPick={(id) => {
          haptic('selection');
          setMine((was) => ({ ...was, [slot]: id }));
        }}
      />
    </Studio>
  );
}

// ------------------------------------------------------------------ the round's end

function Reveal({ roomId, state, faces, exit }: Shared) {
  const queryClient = useQueryClient();
  const ready = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => kankicizApi.ready(roomId, state.step),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) }),
  });
  const { reveal } = state;
  if (!reveal) return null;
  const top = Math.max(0, ...Object.values(reveal.hits));
  const made = Object.entries(reveal.builds)
    .map(([sid, build]) => {
      const hits = reveal.hits[sid] ?? 0;
      return { sid, build, hits, points: state.points[sid] ?? 0, best: top > 0 && hits === top };
    })
    .sort((a, b) => b.hits - a.hits);
  const active = state.seats.filter((s) => isPlayer(state, s));
  const mineReady = state.ready.includes(faces.me);
  const teller = tellerOf(state);
  const told = teller === faces.me;
  const words = tr.kankiciz;
  const count = words.readyCount(
    active.filter((s) => state.ready.includes(s)).length,
    active.length,
  );
  return (
    <Studio
      testID="kankiciz-reveal"
      top={<StudioBar close={exit} line={words.lineDone(state.round + 1, state.rounds)} />}
      stage={<Easel kanki={reveal.target} label={words.secret} caption={words.secretWas} />}
      foot={
        isPlayer(state, faces.me) && !mineReady ? (
          <View style={{ gap: U.smallGap }}>
            {ready.error ? (
              <Say type="small" center color={KIT.danger}>
                {errorMessage(ready.error)}
              </Say>
            ) : null}
            <Btn
              block
              testID="kankiciz-ready"
              label={words.ready}
              loading={ready.isPending}
              onPress={() => ready.mutate()}
            />
          </View>
        ) : (
          <View style={{ minHeight: KIT.size.btn, justifyContent: 'center' }}>
            <Say type="row" center>
              {count}
            </Say>
          </View>
        )
      }
    >
      <MadeCards faces={faces} made={made} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: U.smallGap }}>
        <Face faces={faces} sid={teller} size={U.face} />
        <View style={{ flex: 1 }}>
          {top > 0 ? (
            <>
              <Say type="strong">
                {told ? words.toldWellYou : words.toldWell(nameOf(faces, teller))}
              </Say>
              <Say type="body">{told ? words.toldNoteYou : words.toldNote}</Say>
            </>
          ) : (
            <Say type="body">{words.toldNone}</Say>
          )}
        </View>
        {top > 0 ? <Say type="points">{words.gain(state.points[teller] ?? 0)}</Say> : null}
      </View>
    </Studio>
  );
}

// ------------------------------------------------------------------ Oyuncular

function Pregame({
  roomId,
  state,
  faces,
  owner,
  onClose,
  closing,
  closeError,
}: {
  roomId: string;
  state: unknown;
  faces: Faces;
  owner: boolean;
  onClose: () => void;
  closing: boolean;
  closeError: unknown;
}) {
  const queryClient = useQueryClient();
  const picks = readPregame(state)?.picks ?? {};
  const everyone = [...faces.people.keys()];
  const watchers = everyone.filter((s) => picks[s] === 'obs');
  const players = everyone.filter((s) => picks[s] !== 'obs');
  const watching = picks[faces.me] === 'obs';
  const reread = () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) });
  const pick = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => roomsApi.pick(roomId, watching ? null : 'obs'),
    onSettled: reread,
  });
  const start = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => kankicizApi.start(roomId),
    onSettled: reread,
  });
  const person = (s: string): LobbyPerson => ({
    key: s,
    face: <Face faces={faces} sid={s} size={LOBBY.people.face} />,
    name: nameOf(faces, s),
    me: s === faces.me,
    owner: faces.people.get(s)?.owner,
  });
  const words = tr.kankiciz;
  const rounds = roundsFor(Math.max(KANKICIZ.minPlayers, players.length));
  return (
    <GameLobby
      testID="kankiciz-pregame"
      game="kankiciz"
      poster={require('../../../../assets/game-poster/g-kankiciz.webp')}
      name={words.name}
      close={{
        label: owner ? words.endGame : words.backToTable,
        onPress: onClose,
        loading: closing,
        testID: 'kankiciz-pregame-close',
      }}
      onChat={() => router.push({ pathname: '/room-chat/[id]', params: { id: roomId } })}
      chips={[
        words.rounds(rounds),
        words.buildTime(KANKICIZ.buildSeconds),
        words.parts(KANKICIZ_SLOTS.length),
      ]}
      foot={{
        owner,
        warning:
          players.length < KANKICIZ.minPlayers
            ? words.needs(KANKICIZ.minPlayers)
            : players.length > KANKICIZ.maxPlayers
              ? words.tooMany(KANKICIZ.maxPlayers)
              : null,
        error: pick.error ?? start.error ?? closeError,
        start: {
          label: words.start,
          testID: 'kankiciz-start',
          loading: start.isPending,
          onPress: () => start.mutate(),
        },
      }}
    >
      <LobbyCard title={words.players} count={words.count(players.length, rounds)}>
        <LobbyPeople people={players.map(person)} />
      </LobbyCard>
      <LobbyWatchers
        note={words.watchersNote}
        watching={watching}
        loading={pick.isPending}
        onPress={() => pick.mutate()}
        testID="kankiciz-watch-pick"
        people={watchers.map(person)}
      />
      <LobbyRules text={words.how} />
    </GameLobby>
  );
}

// ------------------------------------------------------------------ the end

function wonTitle(winners: readonly string[], faces: Faces): string {
  const words = tr.kankiciz;
  const others = winners.filter((s) => s !== faces.me).map((s) => nameOf(faces, s));
  const [a, b] = others;
  if (winners.length > 2) return words.wonMany(winners.length);
  if (others.length < winners.length) return a ? words.wonTwoYou(a) : words.wonYou;
  if (a && b) return words.wonTwo(a, b);
  return a ? words.wonOne(a) : words.nobody;
}

function End({
  roomId,
  result,
  faces,
  owner,
  onBack,
}: {
  roomId: string;
  result: KankicizTable;
  faces: Faces;
  owner: boolean;
  onBack: () => void;
}) {
  const c = useTones();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const again = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => roomsApi.openGame(roomId, 'kankiciz', true),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) }),
  });
  const words = tr.kankiciz;
  const rows = scoreRows(result);
  const mine = rows.find((r) => r.sid === faces.me);
  return (
    <Studio
      testID="kankiciz-end"
      top={
        <View style={{ alignItems: 'center', paddingTop: insets.top > 0 ? U.gap : U.side }}>
          <Say type="win" center fit header>
            {wonTitle(result.winners ?? [], faces)}
          </Say>
          {mine ? (
            <Say type="body" center color={c.stageMuted}>
              {words.total(mine.score, result.fulls[faces.me] ?? 0)}
            </Say>
          ) : null}
        </View>
      }
      stage={<Podium result={result} />}
      foot={
        <View style={{ gap: U.smallGap }}>
          {again.error ? (
            <Say type="small" center color={KIT.danger}>
              {errorMessage(again.error)}
            </Say>
          ) : null}
          <View style={{ flexDirection: 'row', gap: U.smallGap }}>
            <Btn
              testID="kankiciz-back"
              label={words.backToTable}
              fill={c.soft}
              tint={c.ink}
              onPress={onBack}
              style={{ flex: 1 }}
            />
            {owner ? (
              <Btn
                testID="kankiciz-again"
                label={words.again}
                loading={again.isPending}
                onPress={() => again.mutate()}
                style={{ flex: 1 }}
              />
            ) : null}
          </View>
        </View>
      }
    >
      {rows.map((r) => (
        <View
          key={r.sid}
          accessible
          accessibilityLabel={`${words.place(r.place, nameOf(faces, r.sid))}, ${words.points(r.score)}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: U.smallGap }}
        >
          <Face faces={faces} sid={r.sid} size={U.faceRow} />
          <Say type="row" style={{ flex: 1 }}>
            {nameOf(faces, r.sid)}
          </Say>
          <Say type="title">{String(r.score)}</Say>
        </View>
      ))}
    </Studio>
  );
}

// The first three on their steps, each with the best kanki they made.
function Podium({ result }: { result: KankicizTable }) {
  const small = useSmall();
  const P = U.podium;
  const heights = small ? P.small : P.wide;
  return (
    <View
      style={{
        flex: 1,
        marginTop: RISO.gap,
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'center',
        gap: P.gap,
      }}
    >
      {podiumOf(scoreRows(result)).map(({ row, step }): ReactNode => (
        <View
          key={row.sid}
          style={{ flex: 1, maxWidth: P.max, height: '100%', justifyContent: 'flex-end' }}
        >
          <View
            style={{
              flexShrink: 1,
              height: small ? P.kanki.small : P.kanki.wide,
              marginBottom: -P.sink,
            }}
          >
            <CachedSvg
              xml={standingXml(result.best[row.sid]?.build ?? EMPTY_BUILD)}
              width="100%"
              height="100%"
            />
          </View>
          <View
            style={{
              height: heights[step],
              backgroundColor: F.paper,
              borderTopLeftRadius: P.radius,
              borderTopRightRadius: P.radius,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Say type="rank" color={F.ink} style={{ lineHeight: heights[step] }}>
              {String(row.place)}
            </Say>
          </View>
        </View>
      ))}
    </View>
  );
}
