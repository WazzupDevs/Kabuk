import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { TEAM_MIN_PLAYERS } from '@shared/gameFrame.ts';
import {
  otherTeam,
  SIGNUM as RULES,
  type SignumAnswer,
  type SignumState,
  type SignumTeam,
  type SignumView,
} from '@shared/signum.ts';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import Svg, { Path } from 'react-native-svg';

import { Loader } from '@/components/Loader';
import { Sheet } from '@/components/Sheet';
import { confirmGameExit } from '@/features/games/gameExit';
import { Face, type Faces, nameOf } from '@/features/games/kinshi/KinshiParts';
import { useAdvanceClock } from '@/features/games/useAdvanceClock';
import { useBroadcast } from '@/features/rooms/useBroadcast';
import { roomKeys, type TablePerson } from '@/features/rooms/queries';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { roomsApi, signumApi, tabuApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { haptic } from '@/lib/haptics';
import {
  captainOf,
  endedByClock,
  guessersOf,
  keepsSignumView,
  lastSignum,
  newlyOpened,
  nextSeq,
  openedOf,
  pointersByTile,
  readSignumPage,
  readSignumState,
  seatOf,
  signumMode,
  signumViewKey,
  teamTotal,
  tilesLeftOf,
  uuidV4,
  viewForSeat,
} from '@/lib/signumGame';
import { GameLogo } from '@/motion/GameLogo';
import { Tap } from '@/motion/Tap';
import { Burst, Enter, FlipCard, Run, Sway } from '@/motion/VampirMotion';
import { SIGNUM_STAGE as S, SIGNUM_TYPE as T } from '@/theme/signum';
import { DarkGameScope } from '@/theme/ThemeProvider';

import { SIGNUM_LOGO, signumArt } from './signumArt';
import { Board, ClueInput, CluePanel, KeyMini, Legend, useSignumBoard } from './SignumParts';
import {
  Backdrop,
  CHAT_ICON,
  CHECK_ICON,
  CLOSE_ICON,
  Dial,
  EYE_ICON,
  Foot,
  HAND_ICON,
  Hud,
  KEY_ICON,
  MAX_FONT,
  Panel,
  PillSticker,
  RoundSticker,
  ScoreChips,
  Status,
  StickerBtn,
  type Turn,
  useStage,
} from './SignumStage';

export { signumMode };

// Uzak Masa (docs/SPEC_V4.md §4.AI): this table is one team (the host's Mor, the guest's Pembe);
// the other team is the other table, shown by its name only. The guest plays in the host table's
// game (`room.id` is the host's), talks in its own table's chat and goes back to its table instead
// of leaving the game; there is no "Yeniden oyna" (the owner starts again from the table).
export type SignumRemote = { guest: boolean; opponent: string; tableId: string };

type Room = {
  id: string;
  concept: string | null;
  game_state: unknown;
  owner_session_id: string;
};

// Signum at the table (docs/SPEC_V4.md §4.F "Adım 4.6.7"; the stormy harbour, the owner's design,
// 28 Kasım): the teams with the captains, the role cards, the clues and guesses on the word board,
// and the end. A watcher or someone out of it may go back to the table (`onHide`).
export function SignumGame({
  room,
  me,
  people,
  profiles,
  onHide,
  remote,
}: {
  room: Room;
  me: string;
  people: readonly TablePerson[];
  profiles: ReadonlyMap<string, string> | undefined;
  onHide: () => void;
  remote?: SignumRemote;
}) {
  return (
    <DarkGameScope>
      <StatusBar style="light" />
      <SignumScreens
        room={room}
        me={me}
        people={people}
        profiles={profiles}
        onHide={onHide}
        remote={remote}
      />
    </DarkGameScope>
  );
}

function SignumScreens({
  room,
  me,
  people,
  profiles,
  onHide,
  remote,
}: {
  room: Room;
  me: string;
  people: readonly TablePerson[];
  profiles: ReadonlyMap<string, string> | undefined;
  onHide: () => void;
  remote: SignumRemote | undefined;
}) {
  const owner = room.owner_session_id === me;
  const seats = (readSignumState(room.game_state) ?? lastSignum(room.game_state))?.seats ?? [];
  const theirs = remote ? (remote.guest ? 'a' : 'b') : null;
  const faces: Faces = {
    me,
    people: new Map(people.map((p) => [p.sessionId, p])),
    profiles,
    other: remote
      ? {
          sids: new Set(seats.filter((s) => s.team === theirs).map((s) => s.sid)),
          name: remote.opponent,
        }
      : undefined,
  };
  const mode = signumMode(room);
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
      onHide();
    },
    onSettled: reread,
  });
  const chat = () =>
    router.push({ pathname: '/room-chat/[id]', params: { id: remote?.tableId ?? room.id } });

  if (mode === 'pregame') {
    return (
      <Teams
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
    const over = lastSignum(room.game_state);
    if (!over) return null;
    return (
      <End
        roomId={room.id}
        state={over}
        faces={faces}
        owner={owner && !remote}
        onBack={onHide}
        onChat={chat}
      />
    );
  }
  const state = readSignumState(room.game_state);
  if (mode !== 'play' || !state) return null;
  // A guest of a remote game cannot leave the host table's game: back to its own table.
  const playing = !!seatOf(state, me) && !remote?.guest;
  const sheet = owner
    ? { title: tr.kinshi.endTitle, body: tr.kinshi.endBody, confirm: tr.signum.endGame }
    : playing
      ? { title: tr.kinshi.leaveTitle, body: tr.kinshi.leaveBody, confirm: tr.signum.exit }
      : { title: tr.kinshi.watchTitle, body: tr.kinshi.watchBody, confirm: tr.signum.backToTable };
  const exitGame = () =>
    confirmGameExit({
      copy: sheet,
      danger: owner || playing,
      testID: 'signum-exit-confirm',
      run: () => (owner ? endGame.mutateAsync() : playing ? leaveGame.mutateAsync() : onHide()),
    });
  return (
    <Play
      roomId={room.id}
      state={state}
      faces={faces}
      owner={owner}
      onExit={exitGame}
      onChat={chat}
    />
  );
}

// The page under every screen: the night's ground, the scene, then the screen's parts.
function Page({
  testID,
  turn,
  storm,
  bare,
  children,
}: {
  testID: string;
  turn: Turn;
  storm?: boolean;
  bare?: boolean;
  children: ReactNode;
}) {
  return (
    <View testID={testID} style={{ flex: 1, backgroundColor: S.ground }}>
      <Backdrop turn={turn} storm={storm} bare={bare} />
      {children}
    </View>
  );
}

// The caller's own view (signum/view, rule 3): a captain's key and their team's marks, a guesser's
// team marks and own seq, nothing for a watcher (who then never asks). Read again when the step
// moves and whenever the team's channel says its marks changed (game_team:{id}, data-free).
function useSignumView(roomId: string, me: string, state: SignumState, seated: boolean) {
  const queryClient = useQueryClient();
  const view = useQuery({
    queryKey: signumViewKey(roomId, me, state.gameNo, state.step),
    queryFn: () => signumApi.view(roomId),
    enabled: seated,
    // The last view stands in only while the same session's next step of the same game loads:
    // never across games or sessions, never for someone no longer seated (keepsSignumView).
    placeholderData: (previous, previousQuery) =>
      seated && keepsSignumView(previousQuery?.queryKey, roomId, me, state.gameNo)
        ? previous
        : undefined,
    select: (answer) => answer.view,
  });
  const channel = seated && view.data && view.data.role !== 'observer' ? view.data.channel : null;
  useBroadcast(channel ? `game_team:${channel}` : null, 'points', () => {
    void queryClient.invalidateQueries({ queryKey: ['signum-view', roomId] });
  });
  return view;
}

// The server's clock: when the phase's time is up any phone moves it on (signum/advance,
// idempotent); while the phase stays, again every few seconds.
function useAdvance(roomId: string, state: SignumState) {
  useAdvanceClock(
    roomId,
    state.phase === 'over' ? null : state.endsAt,
    `${state.step}:${state.phase}`,
    () => signumApi.advance(roomId, state.step),
  );
}

// A game action's answer: the caller's new view goes into its place; the table is read again
// either way. `applied: false` (stale step, phase ran out, an older mark, busy) is not an error.
function useAnswer(roomId: string, me: string) {
  const queryClient = useQueryClient();
  return {
    onSuccess: (answer: SignumAnswer) => {
      queryClient.setQueryData(signumViewKey(roomId, me, answer.room.gameNo, answer.room.step), {
        room: answer.room,
        view: answer.view,
      });
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) }),
  };
}

type Close = { label: string; onPress: () => void; testID: string };

function Play({
  roomId,
  state,
  faces,
  owner,
  onExit,
  onChat,
}: {
  roomId: string;
  state: SignumState;
  faces: Faces;
  owner: boolean;
  onExit: () => void;
  onChat: () => void;
}) {
  const me = faces.me;
  const seat = seatOf(state, me);
  useAdvance(roomId, state);
  const view = useSignumView(roomId, me, state, !!seat);

  // A clue or guess whose time ran out is felt once on every phone (hapticMoments → timeUp).
  const was = useRef({ step: state.step, phase: state.phase, endsAt: state.endsAt });
  // The tile that opened last, kept for the step it opened in (Doğru, devam).
  const board = useRef(state.board);
  const [lastOpen, setLastOpen] = useState<{ tile: number; step: number } | null>(null);
  useEffect(() => {
    const prev = was.current;
    if (prev.step !== state.step) {
      if (
        (prev.phase === 'clue' || prev.phase === 'guess') &&
        endedByClock(prev.endsAt, Date.now())
      ) {
        haptic('timeUp');
      }
      const opened = newlyOpened(board.current, state.board);
      if (opened !== null) setLastOpen({ tile: opened, step: state.step });
    }
    was.current = { step: state.step, phase: state.phase, endsAt: state.endsAt };
    board.current = state.board;
  }, [state.step, state.phase, state.endsAt, state.board]);

  const close: Close = {
    label: owner ? tr.signum.endGame : tr.signum.exit,
    onPress: onExit,
    testID: 'signum-exit',
  };
  // Only a view that matches the seat the open state gives this phone (rule 3): a view left from
  // another game or another seat is never drawn.
  const my = viewForSeat(view.data, seat);
  // A player's screen waits for their own view (a captain's key, the team's marks); a watcher's
  // needs none.
  if (seat && !my) {
    return (
      <Page testID="signum-loading" turn={state.turn}>
        <Hud exitLabel={close.label} onExit={close.onPress} exitTestID={close.testID} />
        <View style={styles.center}>
          {view.isError ? (
            <>
              <Text
                maxFontSizeMultiplier={MAX_FONT}
                style={[T.note, { color: S.soft, textAlign: 'center' }]}
              >
                {errorMessage(view.error)}
              </Text>
              <StickerBtn
                small
                label={tr.common.retry}
                loading={view.isFetching}
                onPress={() => void view.refetch()}
              />
            </>
          ) : (
            <Loader kind="seesaw" label={tr.common.loading} />
          )}
        </View>
      </Page>
    );
  }
  const mine: SignumView = seat && my ? my : { role: 'observer' };
  if (state.phase === 'role') {
    return <RoleScreen roomId={roomId} state={state} faces={faces} view={mine} close={close} />;
  }
  if (state.phase === 'clue' && mine.role === 'captain' && mine.team === state.turn) {
    return <ClueScreen roomId={roomId} state={state} faces={faces} view={mine} close={close} />;
  }
  return (
    <BoardScreen
      roomId={roomId}
      state={state}
      faces={faces}
      view={mine}
      close={close}
      onChat={onChat}
      lastOpen={lastOpen && lastOpen.step === state.step ? lastOpen.tile : null}
    />
  );
}

const ends = (state: SignumState) => (state.endsAt ? Date.parse(state.endsAt) : 0);
const totalOf = (state: SignumState) =>
  state.phase === 'clue'
    ? RULES.clueSeconds
    : state.phase === 'guess'
      ? RULES.guessSeconds
      : RULES.roleSeconds;

// The board's card height in the room between `top` and the foot: the design's 50, between 40
// and 58.
function useTileHeight(top: number, footH: number, below = 0) {
  const { height, footBottom } = useStage();
  const room = height - footBottom - footH - 14 - top - below;
  return Math.max(40, Math.min(58, Math.floor((room - S.size.rowGap * 4) / 5)));
}

// Rolünü gör (the design's 3): the scene, the title under it, the card held to turn it (the team's
// captain or guesser), Hazır: n/m and Hazırım once the card was seen. A watcher sees the back.
function RoleScreen({
  roomId,
  state,
  faces,
  view,
  close,
}: {
  roomId: string;
  state: SignumState;
  faces: Faces;
  view: SignumView;
  close: Close;
}) {
  const { k } = useStage();
  const [holding, setHolding] = useState(false);
  const [seen, setSeen] = useState(0);
  const answer = useAnswer(roomId, faces.me);
  const ready = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => signumApi.ready(roomId, state.step),
    ...answer,
  });
  const me = faces.me;
  const amReady = state.ready.includes(me);
  const player = view.role !== 'observer';
  const captain = view.role !== 'observer' ? captainOf(state, view.team) : null;
  const c = S.size.card;
  const back = (
    <View style={[styles.card, { width: c.width, height: c.height }]}>
      <Image source={signumArt.back} style={{ width: c.width, height: c.height }} />
      {player ? (
        <View style={styles.holdRow}>
          <Sway ms={1600} scale={[1, 1.08]}>
            <View style={styles.holdChip}>
              <Svg width={16} height={16} viewBox="0 0 24 24">
                <Path
                  d="M9 11V5a2 2 0 0 1 4 0v6M13 9.5a2 2 0 0 1 4 0V12M17 11a2 2 0 0 1 4 0v3a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.4L4.5 14a2 2 0 0 1 3.4-2l1.1 1.6"
                  fill="none"
                  stroke={S.ink}
                  strokeWidth={2.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
              <Text maxFontSizeMultiplier={MAX_FONT} style={[T.btnSmall, { color: S.ink }]}>
                {tr.signum.hold}
              </Text>
            </View>
          </Sway>
        </View>
      ) : null}
    </View>
  );
  const face =
    view.role === 'observer' ? (
      back
    ) : (
      <View style={[styles.card, { width: c.width, height: c.height }]}>
        <Image
          source={
            view.role === 'captain' ? signumArt.captain[view.team] : signumArt.guesser[view.team]
          }
          style={{ width: c.width, height: c.height }}
        />
        {view.role === 'captain' ? (
          <View style={[styles.faceWords, { top: 154 }]}>
            <Text maxFontSizeMultiplier={1} style={[T.role, { color: S.cream }]}>
              {tr.signum.captainWord}
            </Text>
            <KeyMini keyMap={view.key} width={124} cell={13} />
          </View>
        ) : (
          <View style={[styles.faceWords, { top: 204, left: 14, right: 14 }]}>
            <Text maxFontSizeMultiplier={1} style={[T.role, { color: S.cream }]}>
              {tr.signum.guesserWord}
            </Text>
            <View style={styles.faceTag}>
              <Text
                maxFontSizeMultiplier={1}
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[T.tag, { color: S.ink }]}
              >
                {tr.signum.guesserTag(
                  tr.signum.team[view.team],
                  captain ? nameOf(faces, captain) : tr.kinshi.left,
                )}
              </Text>
            </View>
            <Text maxFontSizeMultiplier={1} style={[T.tileSmall, styles.faceNote]}>
              {tr.signum.guesserNote}
            </Text>
          </View>
        )}
      </View>
    );
  const card = (
    <FlipCard open={player && holding} width={c.width} height={c.height} back={back} face={face} />
  );
  return (
    <Page testID={`signum-role-${view.role}`} turn="none">
      <Hud
        exitLabel={close.label}
        onExit={close.onPress}
        exitIcon={CLOSE_ICON}
        exitTestID={close.testID}
        middle={<PillSticker label={tr.signum.seeRole} />}
      />
      <Dial endsAt={ends(state)} total={RULES.roleSeconds} calm />
      <Enter delay={100} style={[styles.titleBlock, { top: 270 * k }]}>
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.title, { color: S.white, textAlign: 'center' }]}
        >
          {player ? tr.signum.seeRole : tr.signum.watching}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.note, { color: S.note, textAlign: 'center' }]}
        >
          {player ? tr.signum.holdHint : tr.signum.watchingNote}
        </Text>
      </Enter>
      <View style={[styles.cardSpot, { top: 336 * k }]}>
        <Enter delay={200} from={{ y: 120, scale: 0.7, rotate: -14 }}>
          <Sway ms={3200} run={!holding} y={[0, -8]} rotate={[-1.5, 1.5]}>
            <View style={{ alignItems: 'center', justifyContent: 'center' }}>
              <Burst at={seen} size={c.width * 1.3} color={S.gold} />
              {player ? (
                <Tap
                  testID="signum-role-card"
                  accessibilityLabel={tr.signum.holdLabel}
                  sink={false}
                  onHold={(on) => {
                    setHolding(on);
                    if (on) {
                      setSeen((n) => n + 1);
                      haptic('selection');
                    }
                  }}
                >
                  {card}
                </Tap>
              ) : (
                card
              )}
            </View>
          </Sway>
        </Enter>
      </View>
      <Foot>
        <View style={styles.readyRow}>
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.status, { color: S.white }]}>
            {tr.signum.readyCount(state.ready.length, state.seats.length)}
          </Text>
          <View
            style={{
              flexDirection: 'row',
              gap: 4,
              flexShrink: 1,
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
            }}
          >
            {state.seats.map((s) => (
              <View
                key={s.sid}
                style={[
                  styles.readyDot,
                  { backgroundColor: state.ready.includes(s.sid) ? S.mint : S.pipOff },
                ]}
              />
            ))}
          </View>
        </View>
        {ready.error ? <ErrorLine error={ready.error} /> : null}
        {player ? (
          <StickerBtn
            testID="signum-ready"
            label={amReady ? tr.signum.waitingOthers : tr.signum.ready}
            disabled={amReady || seen === 0}
            loading={ready.isPending}
            onPress={() => ready.mutate()}
          />
        ) : null}
      </Foot>
    </Page>
  );
}

function ErrorLine({ error }: { error: unknown }) {
  return (
    <Text
      maxFontSizeMultiplier={MAX_FONT}
      style={[T.small, { color: S.pembeSoft, textAlign: 'center' }]}
    >
      {errorMessage(error)}
    </Text>
  );
}

// The foot's height, measured once it is laid out (the board takes the room above it).
function useFootHeight(start: number) {
  const [h, setH] = useState(start);
  return {
    h,
    onLayout: (e: { nativeEvent: { layout: { height: number } } }) =>
      setH(Math.round(e.nativeEvent.layout.height)),
  };
}

// İpucu ver (the design's 4): the captain's board in the key's colours, the legend; the word, the
// number and İpucunu ver in the foot, rising with the keyboard. The key held at the top right shows
// the captain's role card over the board.
function ClueScreen({
  roomId,
  state,
  faces,
  view,
  close,
}: {
  roomId: string;
  state: SignumState;
  faces: Faces;
  view: Extract<SignumView, { role: 'captain' }>;
  close: Close;
}) {
  const { k, footBottom } = useStage();
  const [word, setWord] = useState('');
  const [n, setN] = useState<number | null>(null);
  const [keyHeld, setKeyHeld] = useState(false);
  const foot = useFootHeight(220);
  const answer = useAnswer(roomId, faces.me);
  const clue = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (v: { word: string; n: number; actionId: string }) =>
      signumApi.clue(roomId, state.step, v.word, v.n, v.actionId),
    ...answer,
  });
  const pointers = pointersByTile(view.marks);
  const trimmed = word.trim();
  const top = S.size.panelTop * k;
  const tile = useTileHeight(top, foot.h, 30);
  const c = S.size.card;
  return (
    <Page testID="signum-clue" turn={view.team}>
      <Hud
        exitLabel={close.label}
        onExit={close.onPress}
        exitIcon={CLOSE_ICON}
        exitTestID={close.testID}
        middle={
          <PillSticker label={tr.signum.giveClue} dot={view.team === 'a' ? S.mor : S.pembe} />
        }
        right={
          <RoundSticker
            label={tr.signum.keyHold}
            testID="signum-key-hold"
            onHold={(on) => {
              setKeyHeld(on);
              if (on) haptic('selection');
            }}
          >
            {KEY_ICON}
          </RoundSticker>
        }
      />
      <Dial endsAt={ends(state)} total={RULES.clueSeconds} />
      <ScoreChips a={tilesLeftOf(state, 'a')} b={tilesLeftOf(state, 'b')} />
      <View style={{ position: 'absolute', left: 0, right: 0, top, gap: 10 }}>
        <Board
          state={state}
          keyMap={view.key}
          pointers={pointers}
          mine={null}
          faces={faces}
          tileHeight={tile}
        />
        <Legend state={state} keyMap={view.key} />
      </View>
      <KeyboardStickyView
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}
        offset={{ opened: footBottom - 8 }}
      >
        <View
          onLayout={foot.onLayout}
          style={{ paddingBottom: footBottom, paddingHorizontal: S.size.side }}
        >
          <Panel
            tint={S.foot}
            radius={S.size.footRadius}
            style={{ padding: S.size.footPad, gap: 10 }}
          >
            <ClueInput word={word} onWord={setWord} n={n} onN={setN} disabled={clue.isPending} />
            {clue.error ? <ErrorLine error={clue.error} /> : null}
            <StickerBtn
              testID="signum-clue-send"
              label={tr.signum.sendClue}
              disabled={!trimmed || n === null}
              loading={clue.isPending}
              onPress={() =>
                n !== null ? clue.mutate({ word: trimmed, n, actionId: uuidV4() }) : undefined
              }
            />
          </Panel>
        </View>
      </KeyboardStickyView>
      {keyHeld ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: S.scrim }]}
        >
          <View style={[styles.card, { width: c.width, height: c.height }]}>
            <Image
              source={signumArt.captain[view.team]}
              style={{ width: c.width, height: c.height }}
            />
            <View style={[styles.faceWords, { top: 154 }]}>
              <Text maxFontSizeMultiplier={1} style={[T.role, { color: S.cream }]}>
                {tr.signum.keyCard}
              </Text>
              <KeyMini keyMap={view.key} width={124} cell={13} />
            </View>
          </View>
        </View>
      ) : null}
    </Page>
  );
}

// The board's screens (the design's 5, 6, 7): a clue on its way (the captain thinking), the turn's
// guessers marking a card and opening it with the second press or ending the turn, Doğru, devam,
// the other team's guess and a watcher's.
function BoardScreen({
  roomId,
  state,
  faces,
  view,
  close,
  onChat,
  lastOpen,
}: {
  roomId: string;
  state: SignumState;
  faces: Faces;
  view: SignumView;
  close: Close;
  onChat: () => void;
  lastOpen: number | null;
}) {
  const { k } = useStage();
  const me = faces.me;
  const turn = state.turn;
  const answer = useAnswer(roomId, faces.me);
  const queryClient = useQueryClient();
  const seq = useRef(0);
  const point = useMutation({
    mutationFn: (tile: number) => {
      const server = view.role === 'guesser' ? view.mySeq : 0;
      seq.current = nextSeq(seq.current, server);
      return signumApi.point(roomId, state.step, tile, seq.current);
    },
    ...answer,
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['signum-view', roomId] }),
  });
  const reveal = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (v: { tile: number; actionId: string }) =>
      signumApi.reveal(roomId, state.step, v.tile, v.actionId),
    ...answer,
  });
  const endTurn = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (actionId: string) => signumApi.endTurn(roomId, state.step, actionId),
    ...answer,
  });
  const guessing = state.phase === 'guess' && view.role === 'guesser' && view.team === turn;
  const marks = view.role !== 'observer' ? view.marks : {};
  const pointers = pointersByTile(marks);
  const markedTile = marks[me] ?? null;
  const mine = point.isPending ? point.variables : markedTile;
  const pendingOpen = reveal.isPending || endTurn.isPending;
  const captain = captainOf(state, turn);
  const captainName = captain ? nameOf(faces, captain) : tr.kinshi.left;
  const keyMap = view.role === 'captain' ? view.key : null;
  const opened = lastOpen !== null ? state.board[lastOpen] : null;
  const correct = guessing && opened && opened.open === turn ? opened.word : null;
  const onTeam = view.role !== 'observer' && view.team === turn;
  const failed = reveal.error ?? endTurn.error;
  const pickedWord = mine !== null ? (state.board[mine]?.word ?? '') : null;
  const foot = useFootHeight(guessing ? 160 : 96);
  const clueTop = S.size.panelTop * k;
  const boardTop = clueTop + S.size.clue + 14;
  const tile = useTileHeight(boardTop, foot.h);

  const status = guessing
    ? correct
      ? { title: tr.signum.correct, note: tr.signum.correctNote, mark: CHECK_ICON, tint: S.mint }
      : pickedWord
        ? { title: pickedWord, note: tr.signum.pickedNote, mark: HAND_ICON }
        : { title: tr.signum.pick, note: tr.signum.guessHint, mark: HAND_ICON }
    : state.phase === 'clue'
      ? view.role === 'observer'
        ? { title: tr.signum.watching, note: tr.signum.watchingNote, mark: HAND_ICON }
        : onTeam
          ? { title: tr.signum.guesserWord, note: tr.signum.waitHint, mark: HAND_ICON }
          : {
              title: tr.signum.turnOf[turn],
              note: tr.signum.rivalHint,
              mark: EYE_ICON,
              tint: turn === 'a' ? S.mor : S.pembe,
            }
      : onTeam
        ? {
            title: tr.signum.guessing[turn],
            note: undefined,
            mark: EYE_ICON,
            tint: turn === 'a' ? S.mor : S.pembe,
          }
        : {
            title: tr.signum.guessing[turn],
            note: tr.signum.rivalHint,
            mark: EYE_ICON,
            tint: turn === 'a' ? S.mor : S.pembe,
          };

  return (
    <Page
      testID={`signum-board-${guessing ? 'guess' : state.phase === 'clue' ? 'wait' : 'watch'}`}
      turn={turn}
    >
      <Hud
        exitLabel={close.label}
        onExit={close.onPress}
        exitIcon={CLOSE_ICON}
        exitTestID={close.testID}
        middle={<PillSticker label={tr.signum.turnOf[turn]} dot={turn === 'a' ? S.mor : S.pembe} />}
        right={
          <RoundSticker label={tr.signum.chat} onPress={onChat}>
            {CHAT_ICON}
          </RoundSticker>
        }
      />
      <Dial endsAt={ends(state)} total={totalOf(state)} />
      <ScoreChips a={tilesLeftOf(state, 'a')} b={tilesLeftOf(state, 'b')} />
      {state.phase === 'guess' && state.clue ? (
        <CluePanel
          faces={faces}
          captain={captain}
          team={turn}
          clue={state.clue}
          guessesLeft={state.guessesLeft}
        />
      ) : (
        <Enter
          delay={150}
          style={{ position: 'absolute', left: S.size.side, right: S.size.side, top: clueTop }}
        >
          <Panel
            style={{
              height: S.size.clue,
              paddingHorizontal: 12,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
            }}
          >
            {captain ? (
              <Sway ms={2400} rotate={[-3, 3]} y={[0, -2]}>
                <View style={styles.clueFace}>
                  <Face faces={faces} sid={captain} size={S.size.clueFace} />
                </View>
              </Sway>
            ) : null}
            <Text
              maxFontSizeMultiplier={MAX_FONT}
              numberOfLines={2}
              style={[T.section, { color: S.white, flex: 1 }]}
            >
              {tr.signum.thinking(captainName)}
            </Text>
            <View style={styles.dots}>
              {[0, 1, 2].map((i) => (
                <Sway key={i} ms={1200} delay={i * 150} y={[0, -5]} opacity={[0.45, 1]}>
                  <View style={styles.dot} />
                </Sway>
              ))}
            </View>
          </Panel>
        </Enter>
      )}
      <View style={{ position: 'absolute', left: 0, right: 0, top: boardTop }}>
        <Board
          state={state}
          keyMap={keyMap}
          pointers={pointers}
          mine={guessing ? mine : null}
          faces={faces}
          busy={pendingOpen}
          fresh={lastOpen}
          tileHeight={tile}
          onTile={
            guessing
              ? (t) => {
                  if (t === mine) return;
                  haptic('selection');
                  point.mutate(t);
                }
              : undefined
          }
        />
      </View>
      <FootMeasured onLayout={foot.onLayout}>
        <Status title={status.title} note={status.note} mark={status.mark} tint={status.tint} />
        {failed ? <ErrorLine error={failed} /> : null}
        {guessing ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <StickerBtn
              tone="slate"
              flex={1}
              testID="signum-end-turn"
              label={tr.signum.endTurn}
              loading={endTurn.isPending}
              disabled={reveal.isPending}
              onPress={() => endTurn.mutate(uuidV4())}
            />
            <StickerBtn
              flex={1.6}
              testID="signum-reveal"
              label={pickedWord ? tr.signum.open(pickedWord) : tr.signum.pick}
              disabled={markedTile === null || point.isPending || endTurn.isPending}
              loading={reveal.isPending}
              onPress={() =>
                markedTile !== null
                  ? reveal.mutate({ tile: markedTile, actionId: uuidV4() })
                  : undefined
              }
            />
          </View>
        ) : null}
      </FootMeasured>
    </Page>
  );
}

// The foot whose height the board needs.
function FootMeasured({
  onLayout,
  children,
}: {
  onLayout: (e: { nativeEvent: { layout: { height: number } } }) => void;
  children: ReactNode;
}) {
  const { footBottom } = useStage();
  return (
    <View
      onLayout={onLayout}
      style={{ position: 'absolute', left: S.size.side, right: S.size.side, bottom: footBottom }}
    >
      <Enter delay={250}>
        <Panel
          tint={S.foot}
          radius={S.size.footRadius}
          style={{ padding: S.size.footPad, gap: 12 }}
        >
          {children}
        </Panel>
      </Enter>
    </View>
  );
}

// Takımlar (the design's 1): the game's moving logo, the rules; Mor and Pembe with their people
// (Kaptan, Aday, Önerildi beside the names) and "Katıl"; those yet to choose, an offer to answer,
// the watchers, how it plays; the owner's Karıştır and Kaptanları seç, a player's Kaptan olurum;
// Oyunu başlat once each team has two and an approved captain.
function Teams({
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
  const [captainsOpen, setCaptainsOpen] = useState(false);
  const foot = useFootHeight(120);
  const { picks, page } = readSignumPage(state);
  const everyone = [...faces.people.keys()];
  const of = (p: 'a' | 'b' | 'obs') => everyone.filter((s) => picks[s] === p);
  const a = of('a');
  const b = of('b');
  const watchers = of('obs');
  const unpicked = everyone.filter((s) => !picks[s]);
  const mine = picks[faces.me] ?? null;
  const myTeam = mine === 'a' || mine === 'b' ? mine : null;
  const enough =
    a.length >= TEAM_MIN_PLAYERS &&
    b.length >= TEAM_MIN_PLAYERS &&
    a.length + b.length >= RULES.minPlayers;
  const captains = !!page.captains.a && !!page.captains.b;
  const reread = () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) });
  const pick = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (p: 'a' | 'b' | 'obs' | null) => roomsApi.pick(roomId, p),
    onSettled: reread,
  });
  const shuffle = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => tabuApi.shuffle(roomId),
    onSettled: reread,
  });
  const start = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => signumApi.start(roomId),
    onSettled: reread,
  });
  const volunteer = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (on: boolean) => signumApi.volunteer(roomId, on),
    onSettled: reread,
  });
  const answerOffer = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (accept: boolean) => signumApi.answerOffer(roomId, accept),
    onSettled: reread,
  });
  const failed =
    pick.error ??
    shuffle.error ??
    start.error ??
    volunteer.error ??
    answerOffer.error ??
    closeError;
  const busy = pick.isPending;
  const markOf = (s: string): string => {
    const team = picks[s];
    if (team !== 'a' && team !== 'b') return '';
    if (page.captains[team] === s) return tr.signum.captain;
    if (page.candidates[team].includes(s)) return tr.signum.candidate;
    if (page.offers[team] === s) return tr.signum.offered;
    return '';
  };
  const offered = myTeam && page.offers[myTeam] === faces.me ? myTeam : null;
  const candidate = myTeam ? page.candidates[myTeam].includes(faces.me) : false;
  const isCaptain = myTeam ? page.captains[myTeam] === faces.me : false;
  const warning = !enough
    ? tr.signum.needs(TEAM_MIN_PLAYERS)
    : !captains
      ? tr.signum.needsCaptains
      : null;
  const row = (s: string, i: number) => {
    const mark = markOf(s);
    return (
      <Enter key={s} delay={300 + i * 50} from={{ y: 0, scale: 0.9 }} style={styles.personRow}>
        <View style={styles.personFace}>
          <Face faces={faces} sid={s} size={S.size.rowFace} />
        </View>
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          numberOfLines={1}
          style={[T.name, { color: S.white, flex: 1 }]}
        >
          {nameOf(faces, s)}
        </Text>
        {mark ? (
          <Sway ms={2000} y={[0, -3]}>
            <View style={styles.markChip}>
              <Text maxFontSizeMultiplier={1} style={[T.tag, { color: S.ink }]}>
                {mark}
              </Text>
            </View>
          </Sway>
        ) : null}
      </Enter>
    );
  };
  const teamCard = (team: SignumTeam, sids: string[]) => (
    <Panel
      key={team}
      tint={team === 'a' ? S.morCard : S.pembeCard}
      radius={22}
      style={styles.teamCard}
    >
      <View style={styles.teamHead}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
          <View style={[styles.teamDot, { backgroundColor: team === 'a' ? S.mor : S.pembe }]} />
          <Text
            maxFontSizeMultiplier={MAX_FONT}
            numberOfLines={1}
            style={[T.section, { color: S.white, flexShrink: 1 }]}
          >
            {tr.signum.team[team]}
          </Text>
        </View>
        <Text maxFontSizeMultiplier={MAX_FONT} style={[T.eyebrow, { color: S.note }]}>
          {tr.signum.count(sids.length)}
        </Text>
      </View>
      {sids.map(row)}
      <View style={{ flex: 1 }} />
      {mine !== team ? (
        <StickerBtn
          small
          tone={team === 'a' ? 'mor' : 'pembe'}
          testID={`signum-join-${team}`}
          label={tr.signum.join}
          loading={pick.isPending && pick.variables === team}
          disabled={busy}
          onPress={() => pick.mutate(team)}
        />
      ) : null}
    </Panel>
  );
  return (
    <Page testID="signum-teams" turn="none" bare>
      <Hud
        exitLabel={owner ? tr.signum.endGame : tr.signum.backToTable}
        onExit={closing ? undefined : onClose}
        exitIcon={CLOSE_ICON}
        exitTestID="signum-teams-close"
        right={
          <RoundSticker label={tr.signum.chat} onPress={onChat}>
            {CHAT_ICON}
          </RoundSticker>
        }
      />
      <View style={{ position: 'absolute', left: 0, right: 0, top: 84 * k }}>
        <GameLogo art={SIGNUM_LOGO} k={k} label={tr.signum.name} />
      </View>
      <Enter delay={1100} style={[styles.chips, { top: 326 * k }]}>
        {tr.signum.rules.map((c) => (
          <View key={c} style={styles.ruleChip}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.chip, { color: S.white }]}>
              {c}
            </Text>
          </View>
        ))}
      </Enter>
      <ScrollView
        style={{
          position: 'absolute',
          left: S.size.side,
          right: S.size.side,
          top: 366 * k,
          bottom: footBottom + foot.h + 10,
        }}
        contentContainerStyle={{ gap: 12, paddingBottom: 8 }}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        overScrollMode="never"
      >
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {teamCard('a', a)}
          {teamCard('b', b)}
        </View>
        {owner ? (
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
            <StickerBtn
              small
              tone="slate"
              testID="signum-shuffle"
              label={tr.signum.shuffle}
              loading={shuffle.isPending}
              disabled={start.isPending}
              onPress={() => shuffle.mutate()}
            />
          </View>
        ) : null}
        {offered ? (
          <Panel testID="signum-offer" style={styles.box}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.section, { color: S.white }]}>
              {tr.signum.offerTitle}
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.small, { color: S.note }]}>
              {tr.signum.offerBody[offered]}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <StickerBtn
                small
                tone="slate"
                flex={1}
                testID="signum-offer-decline"
                label={tr.signum.decline}
                disabled={answerOffer.isPending}
                loading={answerOffer.isPending && answerOffer.variables === false}
                onPress={() => answerOffer.mutate(false)}
              />
              <StickerBtn
                small
                flex={1}
                testID="signum-offer-accept"
                label={tr.signum.accept}
                disabled={answerOffer.isPending}
                loading={answerOffer.isPending && answerOffer.variables === true}
                onPress={() => answerOffer.mutate(true)}
              />
            </View>
          </Panel>
        ) : null}
        <Panel style={styles.box}>
          {unpicked.length > 0 ? (
            <>
              <View style={styles.teamHead}>
                <Text maxFontSizeMultiplier={MAX_FONT} style={[T.section, { color: S.white }]}>
                  {tr.signum.unpicked}
                </Text>
                <Text maxFontSizeMultiplier={MAX_FONT} style={[T.eyebrow, { color: S.note }]}>
                  {tr.signum.count(unpicked.length)}
                </Text>
              </View>
              {unpicked.map(row)}
              <Text maxFontSizeMultiplier={MAX_FONT} style={[T.small, { color: S.note }]}>
                {tr.signum.unpickedNote}
              </Text>
              <View style={styles.rule} />
            </>
          ) : null}
          <View style={styles.teamHead}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.section, { color: S.white }]}>
              {tr.games.watchers}
            </Text>
            {mine !== 'obs' ? (
              <StickerBtn
                small
                tone="cream"
                testID="signum-watch"
                label={tr.games.watch}
                loading={pick.isPending && pick.variables === 'obs'}
                disabled={busy}
                onPress={() => pick.mutate('obs')}
              />
            ) : null}
          </View>
          {watchers.map(row)}
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.small, { color: S.note }]}>
            {tr.signum.watchersNote}
          </Text>
        </Panel>
        <Panel style={styles.box}>
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.small, { color: S.soft }]}>
            {tr.signum.how}
          </Text>
        </Panel>
      </ScrollView>
      <FootMeasured onLayout={foot.onLayout}>
        {failed ? <ErrorLine error={failed} /> : null}
        {owner || (myTeam && !isCaptain) ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {owner ? (
              <StickerBtn
                tone="slate"
                flex={1}
                testID="signum-captains"
                label={tr.signum.chooseCaptains}
                onPress={() => setCaptainsOpen(true)}
              />
            ) : (
              <StickerBtn
                tone="slate"
                flex={1}
                testID="signum-volunteer"
                label={candidate ? tr.signum.unvolunteer : tr.signum.volunteer}
                loading={volunteer.isPending}
                onPress={() => volunteer.mutate(!candidate)}
              />
            )}
            {owner ? (
              <StickerBtn
                flex={1}
                testID="signum-start"
                label={tr.signum.start}
                disabled={!!warning || shuffle.isPending}
                loading={start.isPending}
                onPress={() => start.mutate()}
              />
            ) : null}
          </View>
        ) : null}
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.small, { color: warning ? S.pembeSoft : S.note, textAlign: 'center' }]}
        >
          {warning ?? (owner ? tr.games.hintOwner : tr.games.hintGuest)}
        </Text>
      </FootMeasured>
      {owner ? (
        <CaptainsSheet
          visible={captainsOpen}
          onClose={() => setCaptainsOpen(false)}
          roomId={roomId}
          faces={faces}
          teams={{ a, b }}
          page={page}
        />
      ) : null}
    </Page>
  );
}

// Kaptanları seç (the owner's, the design's 2): each team's people with Onayla for a volunteer,
// Öner for the others, Rastgele seç for the team; the owner's own "Kaptan ol". Only the owner makes
// a captain.
function CaptainsSheet({
  visible,
  onClose,
  roomId,
  faces,
  teams,
  page,
}: {
  visible: boolean;
  onClose: () => void;
  roomId: string;
  faces: Faces;
  teams: Record<SignumTeam, string[]>;
  page: ReturnType<typeof readSignumPage>['page'];
}) {
  const queryClient = useQueryClient();
  const reread = () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) });
  const act = useMutation({
    meta: FEEL_ERROR,
    mutationFn: async (
      v:
        | { kind: 'approve'; team: SignumTeam; sid: string }
        | { kind: 'offer'; sid: string }
        | { kind: 'random'; team: SignumTeam }
        | { kind: 'self'; team: SignumTeam },
    ) => {
      if (v.kind === 'approve') return signumApi.approveCaptain(roomId, v.team, v.sid);
      if (v.kind === 'offer') return signumApi.offerCaptain(roomId, v.sid);
      if (v.kind === 'random') return signumApi.randomOffer(roomId, v.team);
      await signumApi.volunteer(roomId, true);
      return signumApi.approveCaptain(roomId, v.team, faces.me);
    },
    onSettled: reread,
  });
  const waiting = (key: string) =>
    act.isPending &&
    !!act.variables &&
    ('sid' in act.variables ? act.variables.sid : act.variables.team) === key;
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={tr.signum.chooseCaptains}
      look={{ ground: S.sheet, base: S.sheet }}
    >
      <Text maxFontSizeMultiplier={MAX_FONT} style={[T.small, { color: S.note }]}>
        {tr.signum.captainsNote}
      </Text>
      {(['a', 'b'] as const).map((team) => (
        <Panel
          key={team}
          tint={team === 'a' ? S.morCard : S.pembeCard}
          radius={20}
          style={{ padding: 12, gap: 4 }}
        >
          <View style={styles.teamHead}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={[styles.teamDot, { backgroundColor: team === 'a' ? S.mor : S.pembe }]} />
              <Text maxFontSizeMultiplier={MAX_FONT} style={[T.section, { color: S.white }]}>
                {tr.signum.team[team]}
              </Text>
            </View>
            <StickerBtn
              small
              tone="slate"
              testID={`signum-random-${team}`}
              label={tr.signum.random}
              disabled={act.isPending || teams[team].length === 0}
              loading={waiting(team) && act.variables?.kind === 'random'}
              onPress={() => act.mutate({ kind: 'random', team })}
            />
          </View>
          {teams[team].map((sid) => {
            const captain = page.captains[team] === sid;
            const candidate = page.candidates[team].includes(sid);
            const offered = page.offers[team] === sid;
            return (
              <View key={sid} style={styles.sheetRow}>
                <View style={styles.sheetFace}>
                  <Face faces={faces} sid={sid} size={S.size.sheetFace} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT}
                    numberOfLines={1}
                    style={[T.nameStrong, { color: S.white }]}
                  >
                    {nameOf(faces, sid)}
                  </Text>
                  {captain || candidate || offered ? (
                    <Text maxFontSizeMultiplier={MAX_FONT} style={[T.tag, { color: S.gold }]}>
                      {captain
                        ? tr.signum.captain
                        : candidate
                          ? tr.signum.candidate
                          : tr.signum.offered}
                    </Text>
                  ) : null}
                </View>
                {captain ? (
                  <Enter from={{ y: 0, scale: 2, rotate: -20 }}>
                    <View style={styles.markChip}>
                      <Text maxFontSizeMultiplier={1} style={[T.tag, { color: S.ink }]}>
                        {tr.signum.captain}
                      </Text>
                    </View>
                  </Enter>
                ) : candidate ? (
                  <StickerBtn
                    small
                    testID={`signum-approve-${sid}`}
                    label={tr.signum.approve}
                    disabled={act.isPending}
                    loading={waiting(sid)}
                    onPress={() => act.mutate({ kind: 'approve', team, sid })}
                  />
                ) : sid === faces.me ? (
                  <StickerBtn
                    small
                    testID="signum-self-captain"
                    label={tr.signum.becomeCaptain}
                    disabled={act.isPending}
                    loading={waiting(team) && act.variables?.kind === 'self'}
                    onPress={() => act.mutate({ kind: 'self', team })}
                  />
                ) : offered ? null : (
                  <StickerBtn
                    small
                    tone="slate"
                    testID={`signum-offer-${sid}`}
                    label={tr.signum.offer}
                    disabled={act.isPending}
                    loading={waiting(sid)}
                    onPress={() => act.mutate({ kind: 'offer', sid })}
                  />
                )}
              </View>
            );
          })}
        </Panel>
      ))}
      {act.error ? <ErrorLine error={act.error} /> : null}
      <View style={{ height: 8 }} />
    </Sheet>
  );
}

// The end (docs/SPEC_V4.md: the key opens to the table, A-7). A black card first shows Kara kart
// açıldı (the design's 8); then Oyun sonu (the design's 9).
function End({
  roomId,
  state,
  faces,
  owner,
  onBack,
  onChat,
}: {
  roomId: string;
  state: SignumState;
  faces: Faces;
  owner: boolean;
  onBack: () => void;
  onChat: () => void;
}) {
  const [result, setResult] = useState(state.reason !== 'black');
  if (!result) {
    return (
      <BlackEnd state={state} onBack={onBack} onChat={onChat} onNext={() => setResult(true)} />
    );
  }
  return (
    <Over
      roomId={roomId}
      state={state}
      faces={faces}
      owner={owner}
      onBack={onBack}
      onChat={onChat}
    />
  );
}

// Kara kart açıldı: the storm, the black card slamming in with its word, which team opened it (the
// open state does not say who: only the team), the winner.
function BlackEnd({
  state,
  onBack,
  onChat,
  onNext,
}: {
  state: SignumState;
  onBack: () => void;
  onChat: () => void;
  onNext: () => void;
}) {
  const { k, footBottom } = useStage();
  const winner = state.winner;
  const loser = winner ? otherTeam(winner) : null;
  const black = state.board.findIndex((t) => t.open === 'x');
  const word = state.board[black]?.word ?? '';
  const c = S.size.black;
  return (
    <Page testID="signum-black" turn="none" storm>
      <Hud
        exitLabel={tr.signum.exit}
        onExit={onBack}
        exitIcon={CLOSE_ICON}
        exitTestID="signum-black-close"
        right={
          <RoundSticker label={tr.signum.chat} onPress={onChat}>
            {CHAT_ICON}
          </RoundSticker>
        }
      />
      <View style={[styles.cardSpot, { top: 210 * k }]}>
        <Enter delay={200} from={{ y: -40, scale: 0.5, rotate: -30 }}>
          <Sway ms={3000} delay={1200} rotate={[-5, -2]} y={[0, -4]}>
            <View style={[styles.card, { width: c.width, height: c.height }]}>
              <Image source={signumArt.black} style={{ width: c.width, height: c.height }} />
              <View style={[styles.faceWords, { top: undefined, bottom: 34 }]}>
                <Text
                  maxFontSizeMultiplier={1}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[T.title, { color: S.cream }]}
                >
                  {word}
                </Text>
                <Text maxFontSizeMultiplier={1} style={[T.tag, { color: S.pembeSoft }]}>
                  {tr.signum.tileKinds.x}
                </Text>
              </View>
            </View>
          </Sway>
        </Enter>
      </View>
      <Enter delay={1000} style={[styles.titleBlock, { top: (210 + 300) * k }]}>
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.titleBig, { color: S.cream, textAlign: 'center' }]}
        >
          {tr.signum.blackOpened}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.note, { color: S.soft, textAlign: 'center' }]}
        >
          {loser ? tr.signum.blackBy(tr.signum.team[loser], word) : word}
        </Text>
        {winner ? (
          <View style={[styles.winChip, { backgroundColor: winner === 'a' ? S.mor : S.pembe }]}>
            <Text
              maxFontSizeMultiplier={MAX_FONT}
              style={[T.status, { color: winner === 'a' ? S.white : S.ink }]}
            >
              {`${tr.signum.winner} · ${tr.signum.team[winner]}`}
            </Text>
          </View>
        ) : null}
      </Enter>
      <Enter
        delay={1300}
        style={{ position: 'absolute', left: S.size.side, right: S.size.side, bottom: footBottom }}
      >
        <StickerBtn testID="signum-see-result" label={tr.signum.seeResult} onPress={onNext} />
      </Enter>
    </Page>
  );
}

const CONFETTI = Array.from({ length: 14 }, (_, i) => ({
  x: (i * 29 + 8) % 384,
  ms: 4000 + (i % 4) * 900,
  delay: i * 470,
  color: S.confetti[i % S.confetti.length],
}));

// Oyun sonu: the winner's card with its ribbon and the winners' faces under it, confetti, why; the
// key open with every word (the opened full, the rest pale), each team's count; Masaya dön and the
// owner's Yeniden oyna.
function Over({
  roomId,
  state,
  faces,
  owner,
  onBack,
  onChat,
}: {
  roomId: string;
  state: SignumState;
  faces: Faces;
  owner: boolean;
  onBack: () => void;
  onChat: () => void;
}) {
  const { k, height, footBottom } = useStage();
  const queryClient = useQueryClient();
  const b = useSignumBoard();
  const again = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => roomsApi.openGame(roomId, 'signum', true),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) }),
  });
  const winner = state.winner;
  const winners = winner ? state.seats.filter((s) => s.team === winner).map((s) => s.sid) : [];
  const short = (['a', 'b'] as const).find((t) =>
    state.reason === 'captain_left' ? !captainOf(state, t) : guessersOf(state, t).length === 0,
  );
  const why = winner
    ? state.reason === 'black'
      ? tr.signum.wonBlack(tr.signum.team[otherTeam(winner)])
      : tr.signum.wonCards(tr.signum.team[winner])
    : short
      ? state.reason === 'captain_left'
        ? tr.signum.captainLeft[short]
        : tr.signum.teamEmpty[short]
      : '';
  const key = state.key;
  const w = S.size.win;
  return (
    <Page testID="signum-end" turn={winner ?? 'none'}>
      {CONFETTI.map((c) => (
        <Run
          key={c.x}
          ms={c.ms}
          delay={c.delay}
          y={[-40, height]}
          rotate={[0, 540]}
          style={{ position: 'absolute', left: c.x * k, top: 0 }}
        >
          <View style={[styles.confetti, { backgroundColor: c.color }]} />
        </Run>
      ))}
      <Hud
        exitLabel={tr.signum.exit}
        onExit={onBack}
        exitIcon={CLOSE_ICON}
        exitTestID="signum-end-close"
        middle={<PillSticker label={tr.signum.over} />}
        right={
          <RoundSticker label={tr.signum.chat} onPress={onChat}>
            {CHAT_ICON}
          </RoundSticker>
        }
      />
      {winner ? (
        <View style={[styles.cardSpot, { top: 108 * k }]}>
          <Enter delay={200} from={{ y: -60, scale: 0.6, rotate: -14 }}>
            <View style={{ transform: [{ rotate: '-4deg' }], alignItems: 'center' }}>
              <Image
                source={signumArt.winner[winner]}
                style={{ width: w.width, height: w.height, borderRadius: 18 }}
              />
              <View style={[styles.faceRow, { top: w.height - 38 }]}>
                {winners.map((s, i) => (
                  <View key={s} style={[styles.winFace, { marginLeft: i === 0 ? 0 : -6 }]}>
                    <Face faces={faces} sid={s} size={S.size.winFace} />
                  </View>
                ))}
              </View>
              <Enter delay={800} from={{ y: 0, scale: 0.2 }} style={[styles.ribbon, { top: 116 }]}>
                <Text
                  maxFontSizeMultiplier={1}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[T.ribbon, { color: S.ink }]}
                >
                  {tr.signum.won(tr.signum.team[winner])}
                </Text>
              </Enter>
            </View>
          </Enter>
        </View>
      ) : (
        <Enter delay={200} style={[styles.titleBlock, { top: 160 * k }]}>
          <Text
            maxFontSizeMultiplier={MAX_FONT}
            style={[T.titleBig, { color: S.cream, textAlign: 'center' }]}
          >
            {tr.signum.noResult}
          </Text>
        </Enter>
      )}
      <View
        style={{
          position: 'absolute',
          left: S.size.side,
          right: S.size.side,
          top: 336 * k,
          gap: 12,
        }}
      >
        {why ? (
          <Text
            maxFontSizeMultiplier={MAX_FONT}
            style={[T.status, { color: S.soft, textAlign: 'center' }]}
          >
            {why}
          </Text>
        ) : null}
        {key ? (
          <Enter delay={1100}>
            <Panel tint={S.foot} style={{ padding: 12, gap: 10 }}>
              <View style={styles.teamHead}>
                <Text maxFontSizeMultiplier={MAX_FONT} style={[T.section, { color: S.white }]}>
                  {tr.signum.keyCard}
                </Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {(['a', 'b'] as const).map((t) => (
                    <Text
                      key={t}
                      maxFontSizeMultiplier={MAX_FONT}
                      style={[T.chip, { color: t === 'a' ? S.morSoft : S.pembeSoft }]}
                    >
                      {`${tr.signum.teamShort[t]} ${tr.signum.opened(openedOf(state, t), teamTotal(state, t))}`}
                    </Text>
                  ))}
                </View>
              </View>
              <View
                style={{ width: b.width - 24 - 2 * S.size.outline, alignSelf: 'center', gap: 6 }}
              >
                {[0, 1, 2, 3, 4].map((r) => (
                  <View key={r} style={{ flexDirection: 'row', gap: 5 }}>
                    {state.board.slice(r * 5, r * 5 + 5).map((t, c) => {
                      const i = r * 5 + c;
                      const kd = key[i] ?? 'n';
                      const paint = t.open ? S.tile.open[kd] : S.tile.shut[kd];
                      return (
                        <View
                          key={i}
                          accessible
                          accessibilityLabel={tr.signum.tileLabel(t.word, tr.signum.tileKinds[kd])}
                          style={[
                            styles.miniTile,
                            {
                              backgroundColor: paint.fill,
                              boxShadow: `0 ${t.open ? 3 : 1}px 0 ${S.ink}`,
                            },
                          ]}
                        >
                          <Text
                            maxFontSizeMultiplier={1}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            style={[T.tileSmall, { color: paint.ink }]}
                          >
                            {t.word}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                ))}
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 14 }}>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendBox,
                      { backgroundColor: S.soft, boxShadow: `0 2px 0 ${S.ink}` },
                    ]}
                  />
                  <Text maxFontSizeMultiplier={MAX_FONT} style={[T.eyebrow, { color: S.note }]}>
                    {tr.signum.openedLegend}
                  </Text>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[styles.legendBox, { borderStyle: 'dashed', borderColor: S.note }]}
                  />
                  <Text maxFontSizeMultiplier={MAX_FONT} style={[T.eyebrow, { color: S.note }]}>
                    {tr.signum.closedLegend}
                  </Text>
                </View>
              </View>
            </Panel>
          </Enter>
        ) : null}
      </View>
      <Enter
        delay={1300}
        style={{
          position: 'absolute',
          left: S.size.side,
          right: S.size.side,
          bottom: footBottom,
          gap: 8,
        }}
      >
        {again.error ? <ErrorLine error={again.error} /> : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <StickerBtn
            tone="slate"
            flex={1}
            testID="signum-back"
            label={tr.signum.backToTable}
            onPress={onBack}
          />
          {owner ? (
            <StickerBtn
              flex={1}
              testID="signum-again"
              label={tr.signum.again}
              loading={again.isPending}
              onPress={() => again.mutate()}
            />
          ) : null}
        </View>
      </Enter>
    </Page>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  titleBlock: { position: 'absolute', left: 20, right: 20, alignItems: 'center', gap: 4 },
  cardSpot: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  card: {
    borderRadius: S.size.card.radius,
    overflow: 'hidden',
    boxShadow: `0 8px 0 ${S.ink}`,
  },
  holdRow: { position: 'absolute', left: 0, right: 0, bottom: 22, alignItems: 'center' },
  holdChip: {
    height: 34,
    paddingHorizontal: 16,
    borderRadius: 17,
    backgroundColor: S.gold,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  faceWords: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 6 },
  faceTag: {
    height: 24,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: S.cream,
    borderWidth: 2,
    borderColor: S.ink,
    justifyContent: 'center',
    maxWidth: '100%',
  },
  faceNote: {
    color: S.cream,
    textAlign: 'center',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: S.noteGround,
    overflow: 'hidden',
  },
  readyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  readyDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: S.ink },
  clueFace: {
    width: S.size.clueFace,
    height: S.size.clueFace,
    borderRadius: S.size.clueFace / 2,
    overflow: 'hidden',
  },
  dots: {
    flexDirection: 'row',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: S.cream,
    borderWidth: 2,
    borderColor: S.ink,
  },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: S.ink },
  chips: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  ruleChip: {
    height: S.size.chip,
    paddingHorizontal: 10,
    borderRadius: S.size.chip / 2,
    backgroundColor: S.sticker,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 ${S.size.drop}px 0 ${S.ink}`,
    justifyContent: 'center',
  },
  teamCard: { flex: 1, padding: 10, gap: 6 },
  teamHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  teamDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: S.ink },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 30 },
  personFace: { width: 26, height: 26, borderRadius: 13, overflow: 'hidden' },
  markChip: {
    height: 20,
    paddingHorizontal: 7,
    borderRadius: 10,
    backgroundColor: S.gold,
    borderWidth: 2,
    borderColor: S.ink,
    justifyContent: 'center',
  },
  box: { padding: 12, gap: 8 },
  rule: { height: 1, backgroundColor: S.btnOff },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40 },
  sheetFace: { width: 30, height: 30, borderRadius: 15, overflow: 'hidden' },
  winChip: {
    marginTop: 14,
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 ${S.size.drop}px 0 ${S.ink}`,
    justifyContent: 'center',
  },
  confetti: { width: 10, height: 14, borderRadius: 3, borderWidth: 2, borderColor: S.ink },
  faceRow: { position: 'absolute', flexDirection: 'row', justifyContent: 'center' },
  winFace: { width: 24, height: 24, borderRadius: 12, overflow: 'hidden' },
  ribbon: {
    position: 'absolute',
    left: -48,
    right: -48,
    height: 42,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: S.gold,
    borderWidth: 3,
    borderColor: S.ink,
    boxShadow: `0 5px 0 ${S.ink}`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniTile: {
    flex: 1,
    height: 38,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: S.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 1,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendBox: { width: 12, height: 12, borderRadius: 4, borderWidth: 2, borderColor: S.ink },
});
