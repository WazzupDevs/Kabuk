import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { readPregame } from '@shared/gameFrame.ts';
import {
  impostorCount,
  readSahtekarResult,
  readSahtekarState,
  SAHTEKAR_GAME,
  type SahtekarGameResult,
  type SahtekarGamePhase,
  type SahtekarGameState,
  type SahtekarView,
} from '@shared/sahtekarGame.ts';
import { upperTr } from '@shared/trText.ts';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';

import { confirmGameExit } from '@/features/games/gameExit';
import { useAdvanceClock } from '@/features/games/useAdvanceClock';
import { roomKeys, type TablePerson } from '@/features/rooms/queries';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { roomsApi, sahtekarApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { haptic } from '@/lib/haptics';
import { GameLogo } from '@/motion/GameLogo';
import { Tap } from '@/motion/Tap';
import { Burst, Enter, FlipCard, Run, Sway } from '@/motion/VampirMotion';
import { KROT_STAGE as S, KROT_STAGE_TYPE as T } from '@/theme/krotStage';
import { DarkGameScope } from '@/theme/ThemeProvider';

import { Face, type Faces, nameOf } from '../riso/RisoParts';
import { KROT_LOGO, krotCizgi } from './krotCizgi';
import { announceRole } from './KrotParts';
import {
  Backdrop,
  CHAT_ICON,
  FlowerDial,
  Foot,
  Hud,
  MAX_FONT,
  Panel,
  PillSticker,
  RoundSticker,
  Stamp,
  StickerBtn,
  Sunflower,
  useStage,
  WordBox,
} from './KrotStage';
import {
  krotGuessLine,
  krotRoleShown,
  krotViewKey,
  krotViewsOf,
  krotVisibleView,
} from './krotView';

type Room = {
  id: string;
  concept: string | null;
  game_state: unknown;
  owner_session_id: string;
};

// What of Krot the table shows now: its Kimler oynuyor page, the running game, or the end of the
// last one (until the person goes back to the table). Null: none of them.
export type KrotMode = 'pregame' | 'play' | 'end' | null;

export function krotMode(room: Room): KrotMode {
  if (room.concept === 'sahtekar' && readSahtekarState(room.game_state)) return 'play';
  if (readPregame(room.game_state)?.concept === 'sahtekar') return 'pregame';
  if (readSahtekarResult(room.game_state)) return 'end';
  return null;
}

// Each phase's whole time (the sunflower's ring).
const PHASE_SECONDS: Record<SahtekarGamePhase, number> = {
  role: SAHTEKAR_GAME.roleSeconds,
  clue: SAHTEKAR_GAME.clueSeconds,
  vote: SAHTEKAR_GAME.voteSeconds,
  result: SAHTEKAR_GAME.resultSeconds,
  guess: SAHTEKAR_GAME.guessSeconds,
};

// Krot at the table (docs/SPEC_V4.md §4.F "Adım 4.6.3"; the sunset garden, the owner's design, 28
// Kasım): Kimler oynuyor, the role card, the clues, the vote, Sonuç, Son şans and the end. A
// watcher or someone out of it may go back to the table (`onHide`).
export function KrotGame({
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
      <StatusBar style="light" />
      <KrotScreens room={room} me={me} people={people} profiles={profiles} onHide={onHide} />
    </DarkGameScope>
  );
}

function KrotScreens({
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
  const faces = useMemo<Faces>(
    () => ({ me, people: new Map(people.map((p) => [p.sessionId, p])), profiles }),
    [me, people, profiles],
  );
  const mode = krotMode(room);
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
      // Out of the game: its role is no longer this phone's (rule 3).
      queryClient.removeQueries({ queryKey: krotViewsOf(room.id) });
      onHide();
    },
    onSettled: reread,
  });
  const chat = () => router.push({ pathname: '/room-chat/[id]', params: { id: room.id } });
  // No game running: no role kept on the phone.
  useEffect(() => {
    if (mode !== 'play') queryClient.removeQueries({ queryKey: krotViewsOf(room.id) });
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
    const result = readSahtekarResult(room.game_state);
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
  const state = readSahtekarState(room.game_state);
  if (mode !== 'play' || !state) return null;
  const playing = state.seats.includes(me) && !state.gone.includes(me);
  const sheet = owner
    ? { title: tr.krot.endTitle, body: tr.krot.endBody, confirm: tr.krot.endGame }
    : playing
      ? { title: tr.krot.leaveTitle, body: tr.krot.leaveBody, confirm: tr.krot.exit }
      : { title: tr.krot.watchTitle, body: tr.krot.watchBody, confirm: tr.krot.backToTable };
  const exitGame = () =>
    confirmGameExit({
      copy: sheet,
      danger: owner || playing,
      testID: 'krot-exit-confirm',
      run: () => (owner ? endGame.mutateAsync() : playing ? leaveGame.mutateAsync() : onHide()),
    });
  return <Play roomId={room.id} state={state} faces={faces} owner={owner} onExit={exitGame} />;
}

// The page under every screen: the night's ground, the garden, then the screen's parts.
function Page({ testID, children }: { testID: string; children: ReactNode }) {
  return (
    <View testID={testID} style={{ flex: 1, backgroundColor: S.ground }}>
      <Backdrop />
      {children}
    </View>
  );
}

// The server's clock: when the phase's time is up any phone moves it on (sahtekar/advance,
// idempotent; its failure is not felt); while the phase stays, again every few seconds.
function useAdvance(roomId: string, state: SahtekarGameState) {
  useAdvanceClock(roomId, state.endsAt, state.step, () => sahtekarApi.advance(roomId));
}

// What only this phone may know of its role (sahtekar/view, rule 3), kept for the game and this
// table session: a player's word, an impostor's category, a watcher's word and impostors. Whoever
// left the game asks no more, its kept answer is dropped and nothing of it is drawn
// (`krotVisibleView`).
function useView(roomId: string, state: SahtekarGameState, me: string) {
  const queryClient = useQueryClient();
  const gone = state.gone.includes(me);
  useEffect(() => {
    if (gone) queryClient.removeQueries({ queryKey: krotViewsOf(roomId) });
  }, [gone, roomId, queryClient]);
  const query = useQuery({
    queryKey: krotViewKey(roomId, state.gameNo, me),
    queryFn: () => sahtekarApi.view(roomId),
    staleTime: Infinity,
    enabled: !gone,
  });
  return {
    data: krotVisibleView(query.data, state, me),
    error: gone ? null : query.isError ? query.error : null,
  };
}

type Shared = {
  roomId: string;
  state: SahtekarGameState;
  faces: Faces;
  close: { label: string; onPress: () => void; testID: string };
  view: SahtekarView | undefined;
  viewError: string | null;
  endsAt: number;
  // "Rolüm" held: the role card over the screen.
  peeking: boolean;
  onPeek: (on: boolean) => void;
};

function Play({
  roomId,
  state,
  faces,
  owner,
  onExit,
}: {
  roomId: string;
  state: SahtekarGameState;
  faces: Faces;
  owner: boolean;
  onExit: () => void;
}) {
  useAdvance(roomId, state);
  const me = faces.me;
  const view = useView(roomId, state, me);
  // The vote's time running out is felt once, on every phone (hapticMoments → timeUp).
  const wasVote = useRef(state.phase === 'vote');
  useEffect(() => {
    if (wasVote.current && state.phase === 'result') haptic('timeUp');
    wasVote.current = state.phase === 'vote';
  }, [state.phase]);
  // A new phase draws a new screen: "Rolüm" held over the change may never hear its finger lift, so
  // the card closes with every step (it shows only while held).
  const [peeking, setPeeking] = useState(false);
  const [peekStep, setPeekStep] = useState(state.step);
  if (peekStep !== state.step) {
    setPeekStep(state.step);
    setPeeking(false);
  }
  const peek = (on: boolean) => {
    setPeeking(on);
    if (on) {
      haptic('selection');
      announceRole(view.data);
    }
  };
  const guessing = state.phase === 'guess' && state.caught.includes(me);
  const shared: Shared = {
    roomId,
    state,
    faces,
    close: { label: owner ? tr.krot.endGame : tr.krot.exit, onPress: onExit, testID: 'krot-exit' },
    view: view.data,
    viewError: view.error ? errorMessage(view.error) : null,
    endsAt: Date.parse(state.endsAt),
    peeking,
    onPeek: peek,
  };
  if (state.phase === 'role') return <RoleScreen key={state.step} {...shared} />;
  if (state.phase === 'clue') return <ClueScreen {...shared} />;
  if (state.phase === 'vote') return <VoteScreen key={state.step} {...shared} />;
  if (guessing) return <GuessScreen key={state.step} {...shared} />;
  if (state.phase === 'guess') return <WaitGuessScreen {...shared} />;
  return <ResultScreen {...shared} />;
}

// "Rolüm" at the top right, held to see one's role (none for whoever left).
function MyRole({ shared }: { shared: Shared }) {
  return (
    <PillSticker
      cream
      label={tr.krot.myRoleShort}
      a11y={tr.krot.myRole}
      testID="krot-my-role"
      onHold={shared.onPeek}
    />
  );
}

// The role card's face for this phone's view: the role's picture, the word or "Sahtekarsın", the
// category, its note; while it is on its way or failed, those words.
function RoleFace({
  view,
  failed,
  faces,
}: {
  view: SahtekarView | undefined;
  failed: string | null;
  faces: Faces;
}) {
  const c = S.size.card;
  const role = view?.role ?? null;
  const art =
    role === 'impostor'
      ? krotCizgi.impostor
      : role === 'watcher'
        ? krotCizgi.watcher
        : krotCizgi.player;
  const kick =
    role === 'impostor'
      ? tr.krot.kickImpostor
      : role === 'watcher'
        ? tr.krot.kickWatcher
        : tr.krot.kickWord;
  const big =
    role === 'impostor'
      ? tr.krot.youAreImpostor
      : view && (view.role === 'player' || view.role === 'watcher')
        ? upperTr(view.word)
        : (failed ?? tr.krot.loading);
  const note =
    view?.role === 'impostor'
      ? tr.krot.impostorNote
      : view?.role === 'watcher'
        ? tr.krot.watcherNote(view.impostorSeats.map((s) => nameOf(faces, s)))
        : view?.role === 'player'
          ? tr.krot.wordNote
          : null;
  return (
    <View style={[styles.card, { width: c.width, height: c.height }]}>
      <Image source={art} style={{ width: c.width, height: c.height }} />
      <View style={styles.faceWords}>
        {role ? (
          <View style={styles.kick}>
            <Text maxFontSizeMultiplier={1} style={[T.tag, { color: S.cream }]}>
              {kick}
            </Text>
          </View>
        ) : null}
        <Text
          maxFontSizeMultiplier={1}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[T.role, { color: S.cream }]}
        >
          {big}
        </Text>
        {view && view.role !== null ? (
          <View style={styles.catChip}>
            <Text maxFontSizeMultiplier={1} style={[T.tag, { color: S.ink }]}>
              {tr.krot.category(view.category)}
            </Text>
          </View>
        ) : null}
      </View>
      {note ? (
        <View style={styles.faceNote}>
          <Text
            maxFontSizeMultiplier={1}
            style={[T.roleNote, { color: S.cream, textAlign: 'center' }]}
          >
            {note}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function CardBack({ hold }: { hold: boolean }) {
  const c = S.size.card;
  return (
    <View style={[styles.card, { width: c.width, height: c.height }]}>
      <Image source={krotCizgi.back} style={{ width: c.width, height: c.height }} />
      {hold ? (
        <View style={styles.holdRow}>
          <Sway ms={1600} scale={[1, 1.08]}>
            <View style={styles.holdChip}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={[T.btnSmall, { color: S.ink }]}>
                {tr.krot.hold}
              </Text>
            </View>
          </Sway>
        </View>
      ) : null}
    </View>
  );
}

// "Rolüm" held: the role card over the screen, the scene dimmed under it.
function Peek({ shared }: { shared: Shared }) {
  if (!shared.peeking) return null;
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: S.noteGround }]}
    >
      <RoleFace view={shared.view} failed={shared.viewError} faces={shared.faces} />
    </View>
  );
}

function ErrorLine({ error }: { error: unknown }) {
  return (
    <Text
      maxFontSizeMultiplier={MAX_FONT}
      style={[T.small, { color: S.cream, textAlign: 'center' }]}
    >
      {errorMessage(error)}
    </Text>
  );
}

// Rolünü gör (the design's 2): the card held to turn it, then Hazırım beside who is ready. The
// role is shown before Hazırım. A watcher has no Hazırım.
function RoleScreen(shared: Shared) {
  const { roomId, state, faces, close, view } = shared;
  const { k } = useStage();
  const queryClient = useQueryClient();
  const me = faces.me;
  const open = state.seats.filter((s) => !state.gone.includes(s));
  const playing = open.includes(me);
  const [holding, setHolding] = useState(false);
  const [seen, setSeen] = useState(false);
  const [bursts, setBursts] = useState(0);
  const ready = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => sahtekarApi.ready(roomId, state.step),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) }),
  });
  const mine = state.ready.includes(me);
  // Seen only once the face held a role: a press while it is still on its way, or failed, does not
  // count; the answer arriving under the finger does.
  if (holding && !seen && krotRoleShown(view)) setSeen(true);
  const hold = (on: boolean) => {
    setHolding(on);
    if (on) {
      setBursts((n) => n + 1);
      haptic('selection');
      announceRole(view);
    }
  };
  const c = S.size.card;
  return (
    <Page testID="krot-role">
      <Hud
        exitLabel={close.label}
        onExit={close.onPress}
        exitTestID={close.testID}
        middle={<PillSticker label={tr.krot.phase.role} />}
      />
      <FlowerDial endsAt={shared.endsAt} total={PHASE_SECONDS.role} />
      <Enter delay={100} style={[styles.titleBlock, { top: 272 * k }]}>
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.titleBig, { color: S.white, textAlign: 'center' }]}
        >
          {tr.krot.phase.role}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.note, { color: S.note, textAlign: 'center' }]}
        >
          {tr.krot.holdNote}
        </Text>
      </Enter>
      <View style={[styles.cardSpot, { top: 344 * k }]}>
        <Enter delay={200} from={{ y: 120, scale: 0.7, rotate: -14 }}>
          <Sway ms={3200} run={!holding} y={[0, -8]} rotate={[-1.5, 1.5]}>
            <View style={styles.center}>
              <Burst at={bursts} size={c.width * 1.3} color={S.gold} />
              <Tap
                testID="krot-card"
                accessibilityLabel={tr.krot.holdLabel}
                sink={false}
                onHold={hold}
              >
                <FlipCard
                  open={holding}
                  width={c.width}
                  height={c.height}
                  back={<CardBack hold />}
                  face={<RoleFace view={view} failed={shared.viewError} faces={faces} />}
                />
              </Tap>
            </View>
          </Sway>
        </Enter>
      </View>
      {playing ? (
        <Foot>
          <View style={styles.readyRow}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.status, { color: S.white }]}>
              {tr.krot.readyCount(state.ready.length, open.length)}
            </Text>
            <View style={styles.dots}>
              {open.map((s) => (
                <View
                  key={s}
                  style={[
                    styles.dot,
                    { backgroundColor: state.ready.includes(s) ? S.mint : S.pipOff },
                  ]}
                />
              ))}
            </View>
          </View>
          {ready.error ? <ErrorLine error={ready.error} /> : null}
          <StickerBtn
            testID="krot-ready"
            label={tr.krot.ready}
            disabled={!seen || mine}
            loading={ready.isPending}
            onPress={() => ready.mutate()}
          />
        </Foot>
      ) : null}
    </Page>
  );
}

// A person's tile in the grids (the clues, the vote): the face, the name, a tag under it.
function SeatTile({
  faces,
  sid,
  name,
  fill,
  ink,
  tag,
  lift,
  dim,
  badge,
  stamp,
  onPress,
  label,
  selected,
}: {
  faces: Faces;
  sid: string;
  name: string;
  fill: string;
  ink: string;
  tag?: { label: string; fill: string; ink: string };
  lift?: boolean;
  dim?: boolean;
  badge?: string;
  stamp?: string;
  onPress?: () => void;
  label?: string;
  selected?: boolean;
}) {
  const body = (
    <View
      style={[
        styles.tile,
        {
          backgroundColor: fill,
          opacity: dim ? 0.6 : 1,
          boxShadow: `0 ${lift ? 8 : 5}px 0 ${S.ink}`,
        },
      ]}
    >
      {badge ? (
        <View style={styles.badge}>
          <Text maxFontSizeMultiplier={1} style={[T.tag, { color: S.ink }]}>
            {badge}
          </Text>
        </View>
      ) : null}
      <View style={styles.tileFace}>
        <Face faces={faces} sid={sid} size={S.size.tileFace} />
      </View>
      <Text
        maxFontSizeMultiplier={1}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[T.name, { color: ink }]}
      >
        {name}
      </Text>
      {tag ? (
        <View style={[styles.tag, { backgroundColor: tag.fill }]}>
          <Text maxFontSizeMultiplier={1} style={[T.tag, { color: tag.ink }]}>
            {tag.label}
          </Text>
        </View>
      ) : null}
      {stamp ? (
        <View style={styles.tileStamp}>
          <Text maxFontSizeMultiplier={1} style={[T.tag, { color: S.cream }]}>
            {stamp}
          </Text>
        </View>
      ) : null}
    </View>
  );
  const box = lift ? (
    <Sway ms={1600} y={[-4, -8]} rotate={[-1.5, 1.5]}>
      {body}
    </Sway>
  ) : (
    body
  );
  return (
    <View style={styles.cell}>
      {onPress ? (
        <Tap
          testID={`krot-seat-${sid}`}
          accessibilityLabel={label ?? name}
          accessibilityState={{ selected: !!selected }}
          onPress={onPress}
        >
          {box}
        </Tap>
      ) : (
        <View accessible accessibilityLabel={label ?? name}>
          {box}
        </View>
      )}
    </View>
  );
}

// İpucu turu (the design's 3 and 4): the speaker's face in the sunflower with their seconds, whose
// turn and who is next, everyone in the clue order with who spoke, speaks, is next or waits; the
// word and the category in the foot, the speaker's Söyledim; "Rolüm" held to see one's role.
function ClueScreen(shared: Shared) {
  const { roomId, state, faces, close, view } = shared;
  const { k } = useStage();
  const queryClient = useQueryClient();
  const me = faces.me;
  const speaker = state.speaker;
  const mine = speaker === me;
  const said = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => sahtekarApi.said(roomId, state.step),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) }),
  });
  const turn = speaker ? state.seats.indexOf(speaker) : -1;
  const gridTop = 362 * k;
  return (
    <Page testID={mine ? 'krot-clue-mine' : 'krot-clue'}>
      <Hud
        exitLabel={close.label}
        onExit={close.onPress}
        exitTestID={close.testID}
        middle={<PillSticker label={tr.krot.phase.clue(state.round, SAHTEKAR_GAME.clueRounds)} />}
        right={<MyRole shared={shared} />}
      />
      <Sunflower faces={faces} sid={speaker} endsAt={shared.endsAt} total={PHASE_SECONDS.clue} />
      <Enter delay={200} style={[styles.titleBlock, { top: 276 * k }]}>
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[T.title, { color: S.white, textAlign: 'center' }]}
        >
          {mine ? tr.krot.yourTurn : speaker ? tr.krot.speaking(nameOf(faces, speaker)) : ''}
        </Text>
        {state.next ? (
          <View style={styles.nextChip}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.chip, { color: S.white }]}>
              {tr.krot.next}
              <Text style={{ color: S.gold }}>{nameOf(faces, state.next)}</Text>
            </Text>
          </View>
        ) : null}
      </Enter>
      <View style={[styles.grid, { top: gridTop }]}>
        {state.seats.map((sid, i) => {
          const out = state.gone.includes(sid);
          const on = sid === speaker;
          const done = turn >= 0 && i < turn;
          const tag = out
            ? { label: tr.krot.gone, fill: S.tagDark, ink: S.note }
            : on
              ? { label: mine ? tr.krot.yourTurn : tr.krot.speakingNow, fill: S.ink, ink: S.gold }
              : done
                ? { label: tr.krot.spoke, fill: S.mint, ink: S.ink }
                : sid === state.next
                  ? { label: tr.krot.upNext, fill: S.tagDark, ink: S.gold }
                  : { label: tr.krot.waiting, fill: S.tagDark, ink: S.note };
          return (
            <SeatTile
              key={sid}
              faces={faces}
              sid={sid}
              name={nameOf(faces, sid)}
              fill={on ? S.gold : done ? S.tileDone : S.tile}
              ink={on ? S.ink : S.white}
              tag={tag}
              lift={on}
              dim={out}
            />
          );
        })}
      </View>
      <Foot>
        <WordBoxes view={view} />
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.small, { color: S.note, textAlign: 'center' }]}
        >
          {mine ? tr.krot.sayOne : tr.krot.listen}
        </Text>
        {said.error ? <ErrorLine error={said.error} /> : null}
        {mine ? (
          <StickerBtn
            testID="krot-said"
            label={tr.krot.said}
            loading={said.isPending}
            onPress={() => said.mutate()}
          />
        ) : null}
      </Foot>
      <Peek shared={shared} />
    </Page>
  );
}

// The word (a player's, a watcher's) and the category; an impostor has only the category.
function WordBoxes({ view }: { view: SahtekarView | undefined }) {
  if (!view || view.role === null) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {view.role === 'player' || view.role === 'watcher' ? (
        <WordBox
          cream
          label={view.role === 'player' ? tr.krot.yourWord : tr.krot.word}
          word={upperTr(view.word)}
        />
      ) : null}
      <WordBox label={tr.krot.categoryLabel} word={view.category} />
    </View>
  );
}

// Oylama (the design's 5): the secret vote; the chosen lifted and stamped "Şüpheli", who voted
// badged, one's own tile off; how many voted and the vote.
function VoteScreen(shared: Shared) {
  const { roomId, state, faces, close } = shared;
  const { k } = useStage();
  const queryClient = useQueryClient();
  const me = faces.me;
  const open = state.seats.filter((s) => !state.gone.includes(s));
  const playing = open.includes(me);
  const voted = state.voted.includes(me);
  const [sel, setSel] = useState<string[]>([]);
  const vote = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (targets: string[]) => sahtekarApi.vote(roomId, state.step, targets),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) }),
  });
  const choose = (sid: string) => {
    setSel((now) =>
      now.includes(sid)
        ? now.filter((s) => s !== sid)
        : state.impostors === 1
          ? [sid]
          : [...now, sid].slice(-state.impostors),
    );
    haptic('selection');
  };
  const canChoose = playing && !voted && !vote.isPending;
  const full = sel.length === state.impostors;
  return (
    <Page testID="krot-vote">
      <Hud
        exitLabel={close.label}
        onExit={close.onPress}
        exitTestID={close.testID}
        middle={<PillSticker label={tr.krot.phase.vote} />}
        right={<MyRole shared={shared} />}
      />
      <FlowerDial endsAt={shared.endsAt} total={PHASE_SECONDS.vote} />
      <Enter
        delay={150}
        style={{ position: 'absolute', left: S.size.side, right: S.size.side, top: 300 * k }}
      >
        <Panel style={styles.headPanel}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.title, { color: S.white }]}>
              {tr.krot.whoIs}
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.small, { color: S.note }]}>
              {tr.krot.secretVote}
            </Text>
          </View>
          <View style={styles.goldChip}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.chip, { color: S.ink }]}>
              {tr.krot.pickSuspects(state.impostors)}
            </Text>
          </View>
        </Panel>
      </Enter>
      <View style={[styles.grid, { top: 384 * k }]}>
        {state.seats.map((sid) => {
          const gone = state.gone.includes(sid);
          const self = sid === me;
          const on = sel.includes(sid);
          return (
            <SeatTile
              key={sid}
              faces={faces}
              sid={sid}
              name={nameOf(faces, sid)}
              label={self ? tr.krot.selfSeat : nameOf(faces, sid)}
              fill={on ? S.gold : self ? S.tileMe : S.tile}
              ink={on ? S.ink : S.white}
              lift={on}
              dim={gone || self}
              badge={state.voted.includes(sid) ? tr.krot.votedMark : undefined}
              stamp={on ? tr.krot.suspect : undefined}
              selected={on}
              onPress={canChoose && !self && !gone ? () => choose(sid) : undefined}
            />
          );
        })}
      </View>
      <Foot>
        <View style={styles.readyRow}>
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.status, { color: S.white }]}>
            {tr.krot.votedCount(state.voted.length, open.length)}
          </Text>
          <View style={styles.dots}>
            {open.map((s) => (
              <View
                key={s}
                style={[
                  styles.dot,
                  { backgroundColor: state.voted.includes(s) ? S.mint : S.pipOff },
                ]}
              />
            ))}
          </View>
        </View>
        {vote.error ? <ErrorLine error={vote.error} /> : null}
        {playing ? (
          <StickerBtn
            testID="krot-vote-submit"
            label={
              full
                ? tr.krot.voteFor(sel.map((s) => nameOf(faces, s)))
                : tr.krot.pickSuspects(state.impostors)
            }
            disabled={!full || voted}
            loading={vote.isPending}
            onPress={() => vote.mutate(sel)}
          />
        ) : null}
      </Foot>
      <Peek shared={shared} />
    </Page>
  );
}

// Sonuç (the design's 6): the votes as bars, most first; "Yakalandı" over the caught impostors,
// "Kaçtı" over those who got away; who guesses now, or that the impostor won.
function ResultScreen(shared: Shared) {
  const { state, faces, close } = shared;
  const { k } = useStage();
  const caught = state.caught.length > 0;
  const voted = state.seats.filter((s) => (state.tally[s] ?? 0) > 0 || state.escaped.includes(s));
  const rows = [...voted].sort((a, b) => (state.tally[b] ?? 0) - (state.tally[a] ?? 0));
  const most = Math.max(1, ...rows.map((s) => state.tally[s] ?? 0));
  const names = state.caught.map((s) => nameOf(faces, s));
  return (
    <Page testID="krot-result">
      <Hud
        exitLabel={close.label}
        onExit={close.onPress}
        exitTestID={close.testID}
        middle={<PillSticker label={tr.krot.phase.result} />}
        right={<MyRole shared={shared} />}
      />
      <Enter
        delay={150}
        style={{ position: 'absolute', left: S.size.side, right: S.size.side, top: 296 * k }}
      >
        <Panel tint={S.foot} style={{ padding: 14, gap: 12 }}>
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.title, { color: S.white }]}>
            {tr.krot.votes}
          </Text>
          {rows.map((sid, i) => {
            const n = state.tally[sid] ?? 0;
            const isCaught = state.caught.includes(sid);
            const escaped = state.escaped.includes(sid);
            return (
              <Enter
                key={sid}
                delay={200 + i * 100}
                from={{ y: 0, scale: 0.9 }}
                style={styles.barRow}
              >
                <View style={styles.rowFace}>
                  <Face faces={faces} sid={sid} size={S.size.smallFace + 10} />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT}
                    numberOfLines={1}
                    style={[T.label, { color: S.white }]}
                  >
                    {nameOf(faces, sid)}
                  </Text>
                  <View style={styles.barTrack}>
                    <View
                      style={{
                        width: `${(n / most) * 100}%`,
                        height: '100%',
                        backgroundColor: state.accused.includes(sid) ? S.gold : S.btnOffInk,
                      }}
                    />
                  </View>
                </View>
                <Text
                  maxFontSizeMultiplier={1}
                  style={[T.count, { color: S.white, width: 26, textAlign: 'right' }]}
                >
                  {String(n)}
                </Text>
                {isCaught || escaped ? (
                  <View style={styles.rowStamp}>
                    <Stamp
                      label={isCaught ? tr.krot.caught : tr.krot.escaped}
                      color={isCaught ? S.mint : S.gold}
                    />
                  </View>
                ) : null}
              </Enter>
            );
          })}
        </Panel>
      </Enter>
      <Foot>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Sway ms={1400} rotate={[-6, 6]} y={[0, -6]}>
            <View style={styles.moleBadge}>
              <Image source={krotCizgi.mole} style={{ width: 36, height: 28 }} />
            </View>
          </Sway>
          <View style={{ flex: 1, gap: 2 }}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.status, { color: S.white }]}>
              {caught ? tr.krot.lastChance : tr.krot.impostorWon}
            </Text>
            {caught ? (
              <Text maxFontSizeMultiplier={MAX_FONT} style={[T.small, { color: S.note }]}>
                {tr.krot.guessingWho(names)}
              </Text>
            ) : null}
          </View>
        </View>
      </Foot>
      <Peek shared={shared} />
    </Page>
  );
}

// Son şans for everyone but the caught (the design's 8): the caught impostors' faces over the
// mole's hill, that they guess together now; one's word and the category in the foot.
function WaitGuessScreen(shared: Shared) {
  const { state, faces, close, view } = shared;
  const { k } = useStage();
  const names = state.caught.map((s) => nameOf(faces, s));
  return (
    <Page testID="krot-guess-wait">
      <Hud
        exitLabel={close.label}
        onExit={close.onPress}
        exitTestID={close.testID}
        middle={<PillSticker label={tr.krot.lastChance} tint={S.gold} />}
        right={<MyRole shared={shared} />}
      />
      <FlowerDial endsAt={shared.endsAt} total={PHASE_SECONDS.guess} low={5} />
      <View style={[styles.cardSpot, { top: 300 * k }]}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {state.caught.map((sid, i) => (
            <Enter key={sid} delay={300 + i * 150} from={{ y: 60, scale: 0.8 }}>
              <View style={styles.bigFace}>
                <Face faces={faces} sid={sid} size={S.size.bigFace} />
              </View>
            </Enter>
          ))}
        </View>
        <Image source={krotCizgi.hill} style={{ width: 180, height: 74, marginTop: -26 }} />
        <View style={{ marginTop: -20 }}>
          <Stamp
            label={state.caught.length > 1 ? tr.krot.bothCaught : tr.krot.caught}
            color={S.mint}
          />
        </View>
      </View>
      <Enter delay={400} style={[styles.titleBlock, { top: 486 * k }]}>
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.titleBig, { color: S.white, textAlign: 'center' }]}
        >
          {state.caught.length > 1
            ? tr.krot.impostorsGuessing
            : tr.krot.oneGuessing(names[0] ?? '')}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.note, { color: S.note, textAlign: 'center' }]}
        >
          {tr.krot.guessingWho(names)}
        </Text>
      </Enter>
      <Foot>
        <WordBoxes view={view} />
      </Foot>
      <Peek shared={shared} />
    </Page>
  );
}

// Son şans (the design's 7): the caught impostors write the word; the mole peeking over its hill,
// the category; the field and Tahmini gönder in the foot, rising with the keyboard.
function GuessScreen(shared: Shared) {
  const { roomId, state, close } = shared;
  const { k, footBottom } = useStage();
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const guess = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => sahtekarApi.guess(roomId, state.step, text.trim()),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) }),
  });
  const send = () => {
    if (text.trim() && !guess.isPending) guess.mutate();
  };
  return (
    <Page testID="krot-guess">
      <Hud
        exitLabel={close.label}
        onExit={close.onPress}
        exitTestID={close.testID}
        middle={<PillSticker label={tr.krot.lastChance} tint={S.gold} />}
      />
      <FlowerDial endsAt={shared.endsAt} total={PHASE_SECONDS.guess} low={5} />
      <View style={[styles.cardSpot, { top: 290 * k }]}>
        <View style={{ width: 112, height: 90, overflow: 'hidden', alignItems: 'center' }}>
          <Enter delay={300} from={{ y: 70, scale: 1 }}>
            <Image source={krotCizgi.mole} style={{ width: 100, height: 79 }} />
          </Enter>
        </View>
        <Image source={krotCizgi.hill} style={{ width: 180, height: 74, marginTop: -30 }} />
      </View>
      <Enter delay={400} style={[styles.titleBlock, { top: 470 * k }]}>
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.titleBig, { color: S.white, textAlign: 'center' }]}
        >
          {tr.krot.guessTitle}
        </Text>
        <View style={styles.catPill}>
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.chip, { color: S.white }]}>
            {tr.krot.category(state.category)}
          </Text>
        </View>
      </Enter>
      <KeyboardStickyView
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}
        offset={{ opened: footBottom - 8 }}
      >
        <View style={{ paddingBottom: footBottom, paddingHorizontal: S.size.side }}>
          <Panel
            tint={S.foot}
            radius={S.size.footRadius}
            style={{ padding: S.size.footPad, gap: 10 }}
          >
            <TextInput
              testID="krot-guess-field"
              accessibilityLabel={tr.krot.word}
              placeholder={tr.krot.guessField}
              placeholderTextColor={S.btnOffInk}
              value={text}
              onChangeText={setText}
              autoFocus
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={GUESS_MAX}
              returnKeyType="send"
              onSubmitEditing={send}
              maxFontSizeMultiplier={MAX_FONT}
              selectionColor={S.gold}
              cursorColor={S.ink}
              style={[T.field, styles.field]}
            />
            {guess.error ? <ErrorLine error={guess.error} /> : null}
            <StickerBtn
              testID="krot-guess-send"
              label={tr.krot.guessSend}
              disabled={!text.trim()}
              loading={guess.isPending}
              onPress={send}
            />
          </Panel>
        </View>
      </KeyboardStickyView>
    </Page>
  );
}
// The server takes at most this many characters (functions/sahtekar → guess).
const GUESS_MAX = 60;

// Kimler oynuyor (the design's 1): the game's moving logo, the rules; the players, the watchers
// with "Gözlemci ol", how it plays; the owner's Oyunu başlat once three play.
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
  const [footH, setFootH] = useState(120);
  const picks = readPregame(state)?.picks ?? {};
  const everyone = [...faces.people.keys()];
  const watchers = everyone.filter((s) => picks[s] === 'obs');
  const players = everyone.filter((s) => picks[s] !== 'obs');
  const watching = picks[faces.me] === 'obs';
  const enough = players.length >= SAHTEKAR_GAME.minPlayers;
  const reread = () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) });
  const pick = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => roomsApi.pick(roomId, watching ? null : 'obs'),
    onSettled: reread,
  });
  const start = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => sahtekarApi.start(roomId),
    onSettled: reread,
  });
  const failed = pick.error ?? start.error ?? closeError;
  const chips = tr.krot.rules(impostorCount(Math.max(players.length, SAHTEKAR_GAME.minPlayers)));
  const person = (s: string, i: number) => (
    <Enter key={s} delay={300 + i * 50} from={{ y: 0, scale: 0.8 }} style={styles.person}>
      <View style={styles.personFace}>
        <Face faces={faces} sid={s} size={S.size.rowFace} />
      </View>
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
    <Page testID="krot-pregame">
      <Hud
        exitLabel={owner ? tr.krot.endGame : tr.krot.backToTable}
        onExit={closing ? undefined : onClose}
        exitTestID="krot-pregame-close"
        right={
          <RoundSticker label={tr.games.chat} onPress={onChat}>
            {CHAT_ICON}
          </RoundSticker>
        }
      />
      <View style={{ position: 'absolute', left: 0, right: 0, top: 80 * k }}>
        <GameLogo art={KROT_LOGO} k={k} label={tr.krot.name} />
      </View>
      <Enter delay={1100} style={[styles.chips, { top: 300 * k }]}>
        {chips.map((c, i) => (
          <View
            key={c}
            style={[styles.ruleChip, i === chips.length - 1 ? { backgroundColor: S.brick } : null]}
          >
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.chip, { color: S.white }]}>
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
          top: 342 * k,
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
            <View style={styles.head}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={[T.section, { color: S.white }]}>
                {tr.games.players}
              </Text>
              <Text maxFontSizeMultiplier={MAX_FONT} style={[T.eyebrow, { color: S.note }]}>
                {tr.games.count(players.length)}
              </Text>
            </View>
            <View style={styles.people}>{players.map(person)}</View>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.small, { color: S.cream }]}>
              {tr.krot.twoImpostors}
            </Text>
            <View style={styles.watchBox}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text maxFontSizeMultiplier={MAX_FONT} style={[T.section, { color: S.white }]}>
                  {tr.games.watchers}
                </Text>
                <Text maxFontSizeMultiplier={MAX_FONT} style={[T.small, { color: S.note }]}>
                  {tr.krot.watchersNote}
                </Text>
              </View>
              <StickerBtn
                small
                tone="cream"
                testID="krot-watch"
                label={watching ? tr.krot.playToo : tr.games.watch}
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
                {tr.krot.how}
              </Text>
            </View>
          </ScrollView>
        </Panel>
      </View>
      <Foot onLayout={(e) => setFootH(Math.round(e.nativeEvent.layout.height))}>
        {failed ? <ErrorLine error={failed} /> : null}
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.small, { color: enough ? S.soft : S.cream, textAlign: 'center' }]}
        >
          {!enough
            ? tr.krot.needs(SAHTEKAR_GAME.minPlayers)
            : owner
              ? tr.games.hintOwner
              : tr.games.hintGuest}
        </Text>
        {owner ? (
          <StickerBtn
            testID="krot-start"
            label={tr.krot.start}
            disabled={!enough}
            loading={start.isPending}
            onPress={() => start.mutate()}
          />
        ) : null}
      </Foot>
    </Page>
  );
}

const CONFETTI = Array.from({ length: 14 }, (_, i) => ({
  x: (i * 29 + 8) % 384,
  ms: 4000 + (i % 4) * 900,
  delay: i * 470,
  color: S.confetti[i % S.confetti.length],
}));

// Oyun sonu (the design's 9): the winning side's card with its ribbon, why, the word with its
// category, the impostors (tagged Yakalandı or Kaçtı), "Doğru oy verenler"; Masaya dön and the
// owner's Yeniden oyna. An impostor who left keeps their role hidden: "Sahtekar oyundan çıktı".
// The guess is never kept (§4.F).
function End({
  roomId,
  result,
  faces,
  owner,
  onBack,
  onChat,
}: {
  roomId: string;
  result: SahtekarGameResult;
  faces: Faces;
  owner: boolean;
  onBack: () => void;
  onChat: () => void;
}) {
  const { k, height, footBottom } = useStage();
  const queryClient = useQueryClient();
  const again = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => roomsApi.openGame(roomId, 'sahtekar', true),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) }),
  });
  const impostors = result.impostorSeats;
  const won =
    result.winner === 'table'
      ? tr.krot.tableWon
      : result.winner === 'impostors'
        ? tr.krot.impostorWon
        : tr.krot.impostorLeft;
  const guess = krotGuessLine(result.guessedRight);
  const guessLine = guess ? tr.krot[guess] : null;
  const w = S.size.win;
  const card =
    result.winner === 'table'
      ? krotCizgi.tableWon
      : result.winner === 'impostors'
        ? krotCizgi.impostorWon
        : null;
  return (
    <Page testID="krot-end">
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
        exitLabel={tr.krot.exit}
        onExit={onBack}
        exitTestID="krot-end-close"
        middle={<PillSticker label={tr.krot.over} />}
        right={
          <RoundSticker label={tr.games.chat} onPress={onChat}>
            {CHAT_ICON}
          </RoundSticker>
        }
      />
      {card ? (
        <View style={[styles.cardSpot, { top: 100 * k }]}>
          <Enter delay={200} from={{ y: -60, scale: 0.6, rotate: -14 }}>
            <View style={{ transform: [{ rotate: '-4deg' }], alignItems: 'center' }}>
              <Image source={card} style={{ width: w.width, height: w.height }} />
              <Enter delay={800} from={{ y: 0, scale: 0.2 }} style={[styles.ribbon, { top: 152 }]}>
                <Text
                  accessibilityRole="header"
                  maxFontSizeMultiplier={1}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[T.ribbon, { color: S.ink }]}
                >
                  {won}
                </Text>
              </Enter>
            </View>
          </Enter>
        </View>
      ) : (
        <Enter delay={200} style={[styles.titleBlock, { top: 180 * k }]}>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={MAX_FONT}
            style={[T.titleBig, { color: S.cream, textAlign: 'center' }]}
          >
            {won}
          </Text>
        </Enter>
      )}
      <ScrollView
        style={{
          position: 'absolute',
          left: S.size.side,
          right: S.size.side,
          top: 340 * k,
          bottom: footBottom + S.size.btn + 12,
        }}
        contentContainerStyle={{ gap: 12, paddingBottom: 8 }}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        overScrollMode="never"
      >
        <Enter delay={1000} style={{ alignItems: 'center', gap: 8 }}>
          {guessLine ? (
            <Text
              maxFontSizeMultiplier={MAX_FONT}
              style={[T.status, { color: S.soft, textAlign: 'center' }]}
            >
              {guessLine}
            </Text>
          ) : null}
          <View style={styles.wordChip}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.label, { color: S.ink }]}>
              {tr.krot.endWord(upperTr(result.word))}
              <Text style={{ color: S.soil }}>{` · ${result.category}`}</Text>
            </Text>
          </View>
        </Enter>
        <Enter delay={1100}>
          <Panel tint={S.foot} style={{ padding: 14, gap: 14 }}>
            {impostors.length > 0 ? (
              <>
                <Text maxFontSizeMultiplier={MAX_FONT} style={[T.section, { color: S.white }]}>
                  {impostors.length > 1 ? tr.krot.impostors : tr.krot.impostor}
                </Text>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  {impostors.map((sid) => {
                    const isCaught = result.caught.includes(sid);
                    return (
                      <View key={sid} style={styles.impostor}>
                        <View style={styles.rowFace}>
                          <Face faces={faces} sid={sid} size={S.size.tileFace} />
                        </View>
                        <Text
                          maxFontSizeMultiplier={1}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          style={[T.label, { color: S.white, flex: 1 }]}
                        >
                          {nameOf(faces, sid)}
                        </Text>
                        <View style={styles.impStamp}>
                          <Stamp
                            label={isCaught ? tr.krot.caught : tr.krot.escaped}
                            color={isCaught ? S.mint : S.gold}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              </>
            ) : null}
            {result.rightVoters.length > 0 ? (
              <View style={styles.head}>
                <Text maxFontSizeMultiplier={MAX_FONT} style={[T.section, { color: S.white }]}>
                  {tr.krot.rightVoters}
                </Text>
                <View style={{ flexDirection: 'row' }}>
                  {result.rightVoters.map((sid, i) => (
                    <View key={sid} style={[styles.miniFace, { marginLeft: i === 0 ? 0 : -6 }]}>
                      <Face faces={faces} sid={sid} size={S.size.smallFace} />
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </Panel>
        </Enter>
      </ScrollView>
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
            tone="forest"
            flex={1}
            testID="krot-back"
            label={tr.krot.backToTable}
            onPress={onBack}
          />
          {owner ? (
            <StickerBtn
              flex={1}
              testID="krot-again"
              label={tr.krot.again}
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
  center: { alignItems: 'center', justifyContent: 'center' },
  titleBlock: { position: 'absolute', left: 20, right: 20, alignItems: 'center', gap: 6 },
  cardSpot: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  card: { borderRadius: S.size.card.radius, overflow: 'hidden', boxShadow: `0 8px 0 ${S.ink}` },
  faceWords: { position: 'absolute', left: 0, right: 0, top: 150, alignItems: 'center', gap: 3 },
  kick: {
    paddingHorizontal: 8,
    paddingVertical: 1,
    borderRadius: 8,
    backgroundColor: S.noteGround,
  },
  catChip: {
    height: 26,
    paddingHorizontal: 12,
    borderRadius: 13,
    backgroundColor: S.cream,
    borderWidth: 2,
    borderColor: S.ink,
    justifyContent: 'center',
  },
  faceNote: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 12,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: S.noteGround,
  },
  holdRow: { position: 'absolute', left: 0, right: 0, bottom: 22, alignItems: 'center' },
  holdChip: {
    height: 34,
    paddingHorizontal: 16,
    borderRadius: 17,
    backgroundColor: S.gold,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    justifyContent: 'center',
  },
  readyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dots: {
    flexDirection: 'row',
    gap: 4,
    flexShrink: 1,
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: S.ink },
  nextChip: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: S.sticker,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 ${S.size.drop}px 0 ${S.ink}`,
    justifyContent: 'center',
  },
  grid: {
    position: 'absolute',
    left: S.size.side,
    right: S.size.side,
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 12,
    columnGap: 8,
  },
  cell: { width: '23%', flexGrow: 1 },
  tile: {
    height: 96,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 4,
  },
  tileFace: {
    width: S.size.tileFace,
    height: S.size.tileFace,
    borderRadius: S.size.tileFace / 2,
    overflow: 'hidden',
  },
  tag: { height: 16, paddingHorizontal: 7, borderRadius: 8, justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -9,
    right: -5,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: S.mint,
    borderWidth: 2,
    borderColor: S.ink,
    justifyContent: 'center',
    zIndex: 2,
  },
  tileStamp: {
    position: 'absolute',
    bottom: -12,
    alignSelf: 'center',
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 11,
    backgroundColor: S.soil,
    borderWidth: 2,
    borderColor: S.ink,
    justifyContent: 'center',
  },
  headPanel: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  goldChip: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 15,
    backgroundColor: S.gold,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    justifyContent: 'center',
  },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowFace: { width: 38, height: 38, borderRadius: 19, overflow: 'hidden' },
  barTrack: {
    height: 16,
    borderRadius: 8,
    backgroundColor: S.pipOff,
    borderWidth: 2,
    borderColor: S.ink,
    overflow: 'hidden',
  },
  rowStamp: { position: 'absolute', right: 34, top: -6 },
  moleBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: S.soil,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bigFace: {
    width: 84,
    height: 84,
    borderRadius: 42,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: S.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catPill: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 15,
    backgroundColor: S.tileDone,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    justifyContent: 'center',
  },
  field: {
    height: 50,
    borderRadius: 25,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    backgroundColor: S.cream,
    paddingHorizontal: 16,
    paddingVertical: 0,
    color: S.ink,
  },
  chips: {
    position: 'absolute',
    left: 10,
    right: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 4,
  },
  ruleChip: {
    height: S.size.chip,
    paddingHorizontal: 6,
    borderRadius: S.size.chip / 2,
    backgroundColor: S.sticker,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 ${S.size.drop}px 0 ${S.ink}`,
    justifyContent: 'center',
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  people: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  person: { width: '25%', alignItems: 'center', gap: 4, paddingHorizontal: 2 },
  personFace: {
    width: S.size.rowFace,
    height: S.size.rowFace,
    borderRadius: S.size.rowFace / 2,
    overflow: 'hidden',
  },
  watchBox: {
    padding: 12,
    borderRadius: 18,
    backgroundColor: S.noteGround,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  confetti: { width: 10, height: 14, borderRadius: 3, borderWidth: 2, borderColor: S.ink },
  ribbon: {
    position: 'absolute',
    left: -46,
    right: -46,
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
  wordChip: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: S.cream,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    justifyContent: 'center',
  },
  impostor: {
    flex: 1,
    padding: 10,
    borderRadius: 18,
    backgroundColor: S.brick,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  impStamp: { position: 'absolute', right: -6, top: -14 },
  miniFace: {
    width: S.size.smallFace,
    height: S.size.smallFace,
    borderRadius: S.size.smallFace / 2,
    overflow: 'hidden',
  },
});
