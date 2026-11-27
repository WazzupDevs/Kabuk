import { useMutation, useQueryClient } from '@tanstack/react-query';
import { readPregame } from '@shared/gameFrame.ts';
import {
  readVampirResult,
  readVampirState,
  sideOf,
  VAMPIR,
  type VampirResult,
  type VampirRole,
  wonGame,
} from '@shared/vampir.ts';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { PICTURE_FILL } from '@/aura/RisoPicture';
import { confirmGameExit } from '@/features/games/gameExit';
import { roomKeys, type TablePerson } from '@/features/rooms/queries';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { roomsApi, vampirApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { Enter, Run, Sway } from '@/motion/VampirMotion';
import { VAMPIR_STAGE as S, VAMPIR_TYPE as T } from '@/theme/vampir';

import { ROLE_ART } from './roleArt';
import { Confetti, type Faces, Face, nameOf } from './VampirParts';
import { GamePage, VampirPlay } from './VampirPlay';
import {
  Backdrop,
  BlurPanel,
  CLOSE_ICON,
  Hud,
  PillSticker,
  RoundSticker,
  StickerBtn,
  type TileLook,
  useStage,
} from './VampirStage';

const MAX_FONT = 1.15;

type Room = {
  id: string;
  concept: string | null;
  game_state: unknown;
  owner_session_id: string;
};

// What of Vampir Köylü the table shows now: its pre-game page, the running game, or the end of the
// last one (until the person goes back to the table). Null: none of them.
export type VampirMode = 'pregame' | 'play' | 'end' | null;

export function vampirMode(room: Room): VampirMode {
  if (room.concept === 'vampir' && readVampirState(room.game_state)) return 'play';
  if (readPregame(room.game_state)?.concept === 'vampir') return 'pregame';
  if (readVampirResult(room.game_state)) return 'end';
  return null;
}

// The game's number now (the running one's, or the last one's): the person's "Masaya dön" is
// remembered for it.
export function gameNoOf(state: unknown): number {
  return typeof state === 'object' && state !== null && 'gameNo' in state
    ? Number((state as { gameNo: unknown }).gameNo) || 0
    : 0;
}

// Vampir Köylü at the table (docs/SPEC_V4.md §4.F "Adım 4.6.6"): the pre-game page, the game and its
// end. Everyone at the table is taken into it; a watcher or someone out of it may go back to the
// table (`onHide`), which then offers to look in again.
export function VampirGame({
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
  const mode = vampirMode(room);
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
        onChat={() => router.push({ pathname: '/room-chat/[id]', params: { id: room.id } })}
      />
    );
  }

  if (mode === 'end') {
    const result = readVampirResult(room.game_state);
    if (!result) return null;
    return <End roomId={room.id} result={result} faces={faces} owner={owner} onBack={onHide} />;
  }

  const state = readVampirState(room.game_state);
  if (mode !== 'play' || !state) return null;
  const playing = state.seats.includes(me) && !state.gone.includes(me);
  const sheet = owner
    ? { title: tr.vampir.endTitle, body: tr.vampir.endBody, confirm: tr.vampir.endConfirm }
    : playing
      ? { title: tr.vampir.leaveTitle, body: tr.vampir.leaveBody, confirm: tr.vampir.leaveConfirm }
      : { title: tr.vampir.watchTitle, body: tr.vampir.watchBody, confirm: tr.vampir.watchConfirm };
  const exitGame = () =>
    confirmGameExit({
      copy: sheet,
      danger: owner || playing,
      testID: 'vampir-exit-confirm',
      run: () => (owner ? endGame.mutateAsync() : playing ? leaveGame.mutateAsync() : onHide()),
    });
  return (
    <View style={{ flex: 1 }}>
      <VampirPlay roomId={room.id} state={state} faces={faces} owner={owner} onExit={exitGame} />
    </View>
  );
}

const FAN: readonly VampirRole[] = ['doktor', 'gozcu', 'vampir', 'soytari', 'koylu'];

// The pre-game page (the design's 1): the role cards fanned over the night sky, the name and its
// two chips; in the panel the players, the watchers with "Gözlemci ol" and how it plays; the owner's
// "Oyunu başlat" once five play. The close at the left, the table's chat at the right.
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
  const queryClient = useQueryClient();
  const { k, footBottom } = useStage();
  const picks = readPregame(state)?.picks ?? {};
  const everyone = [...faces.people.keys()];
  const watchers = everyone.filter((s) => picks[s] === 'obs');
  const players = everyone.filter((s) => picks[s] !== 'obs');
  const watching = picks[faces.me] === 'obs';
  const enough = players.length >= VAMPIR.minPlayers;
  const reread = () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) });
  const pick = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => roomsApi.pick(roomId, watching ? null : 'obs'),
    onSettled: reread,
  });
  const start = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => vampirApi.start(roomId),
    onSettled: reread,
  });
  const failed = pick.error ?? start.error ?? closeError;
  const hint = !enough
    ? tr.vampir.needs(VAMPIR.minPlayers)
    : owner
      ? tr.games.hintOwner
      : tr.games.hintGuest;
  const pad = S.size.footPad;
  const footH = pad * 2 + S.size.outline * 2 + 18 + (owner ? 10 + S.size.btn : 0);
  const f = S.size.fan;
  return (
    <View testID="vampir-pregame" style={{ flex: 1, backgroundColor: S.light.night.ground }}>
      <StatusBar style="light" />
      <Backdrop light="night" bare />
      <Hud
        light="night"
        exitLabel={owner ? tr.vampir.closePage : tr.vampir.backToTable}
        onExit={closing ? undefined : onClose}
        exitIcon={CLOSE_ICON}
        right={
          <RoundSticker label={tr.games.chat} light="night" onPress={onChat}>
            <Svg width={20} height={20} viewBox="0 0 24 24">
              <Path
                d="M4 6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-6l-5 4v-4a2 2 0 0 1-2-2z"
                fill="none"
                stroke={S.white}
                strokeWidth={2.6}
                strokeLinejoin="round"
              />
            </Svg>
          </RoundSticker>
        }
      />
      <View pointerEvents="none" style={[styles.fanRow, { top: 100 * k, height: 140 * k }]}>
        {FAN.map((role, i) => {
          const off = i - 2;
          return (
            <View
              key={role}
              style={{
                position: 'absolute',
                top: Math.abs(off) * 8 * k,
                zIndex: 5 - Math.abs(off),
                transform: [{ translateX: off * 34 * k }, { rotate: `${off * 16}deg` }],
              }}
            >
              <Enter delay={150 + Math.abs(off) * 120} from={{ y: 80, scale: 0.7 }}>
                <View
                  style={[
                    styles.fanCard,
                    { width: f.width * k, height: f.height * k, borderRadius: f.radius },
                  ]}
                >
                  <Image source={ROLE_ART[role]} style={PICTURE_FILL} resizeMode="cover" />
                </View>
              </Enter>
            </View>
          );
        })}
      </View>
      <Enter delay={500} style={[styles.name, { top: 258 * k }]}>
        <Text
          maxFontSizeMultiplier={MAX_FONT}
          style={[T.logo, { color: S.white, textAlign: 'center' }]}
        >
          {tr.vampir.name}
        </Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {tr.vampir.rules.map((c) => (
            <View key={c} style={styles.chip}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={[T.chip, { color: S.ink }]}>
                {c}
              </Text>
            </View>
          ))}
        </View>
      </Enter>
      <BlurPanel
        light="night"
        top={Math.round(350 * k)}
        bottom={footBottom + footH + 10}
        side={S.size.panelSide}
        radius={S.size.panelRadius}
        tint={S.light.night.panel}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          overScrollMode="never"
          contentContainerStyle={styles.list}
        >
          <View style={styles.sectionHead}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.section, { color: S.white }]}>
              {tr.games.players}
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.note, { color: S.light.night.note }]}>
              {tr.games.count(players.length)}
            </Text>
          </View>
          <View style={styles.people}>
            {players.map((sid, i) => (
              <Enter
                key={sid}
                delay={300 + i * 50}
                from={{ y: 10, scale: 0.6 }}
                style={styles.person}
              >
                <Face faces={faces} sid={sid} size="md" />
                <Text
                  maxFontSizeMultiplier={MAX_FONT}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                  style={[T.sub, { color: S.white }]}
                >
                  {nameOf(faces, sid)}
                </Text>
              </Enter>
            ))}
          </View>
          <View style={styles.watchRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={[T.hud, { color: S.white }]}>
                {tr.games.watchers}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT}
                style={[T.body, { color: S.light.night.note }]}
              >
                {tr.vampir.watchersNote}
              </Text>
            </View>
            <StickerBtn
              small
              light="night"
              tone="cream"
              testID="vampir-watch"
              label={watching ? tr.games.play : tr.games.watch}
              loading={pick.isPending}
              onPress={() => pick.mutate()}
            />
          </View>
          {watchers.length > 0 ? (
            <View style={styles.people}>
              {watchers.map((sid) => (
                <View key={sid} style={styles.person}>
                  <Face faces={faces} sid={sid} size="sm" dim />
                  <Text
                    maxFontSizeMultiplier={MAX_FONT}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                    style={[T.sub, { color: S.light.night.note }]}
                  >
                    {nameOf(faces, sid)}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
          <View style={{ gap: 6 }}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.hud, { color: S.white }]}>
              {tr.games.how}
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT} style={[T.note, { color: S.light.night.note }]}>
              {tr.vampir.how}
            </Text>
          </View>
        </ScrollView>
      </BlurPanel>
      <BlurPanel
        light="night"
        bottom={footBottom}
        side={S.size.footSide}
        radius={S.size.footRadius}
        tint={S.light.night.foot}
      >
        <View style={{ padding: pad, gap: 10 }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT}
            numberOfLines={2}
            style={[
              T.note,
              { color: failed || !enough ? S.pinkSoft : S.light.night.note, textAlign: 'center' },
            ]}
          >
            {failed ? errorMessage(failed) : hint}
          </Text>
          {owner ? (
            <StickerBtn
              testID="vampir-start"
              light="night"
              label={tr.vampir.start}
              disabled={!enough}
              loading={start.isPending}
              onPress={() => start.mutate()}
            />
          ) : null}
        </View>
      </BlurPanel>
    </View>
  );
}

// The end (the design's 9): the winning side's own card spinning in over its light (a red night for
// the vampires, the dawn otherwise) with its ribbon; in the panel who won, the person's own line and
// every card turned to its role, the winners' in gold; confetti for the winners; "Masaya dön", and
// the owner's "Yeniden oyna".
function End({
  roomId,
  result,
  faces,
  owner,
  onBack,
}: {
  roomId: string;
  result: VampirResult;
  faces: Faces;
  owner: boolean;
  onBack: () => void;
}) {
  const queryClient = useQueryClient();
  const { k, insets } = useStage();
  const myRole = result.roles[faces.me];
  const won = myRole ? wonGame(myRole, result.winner) : false;
  const again = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => roomsApi.openGame(roomId, 'vampir', true),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) }),
  });
  const dead = new Set(result.dead.map((d) => d.sid));
  const line = !myRole
    ? undefined
    : tr.vampir.mine(
        tr.vampir.roles[myRole].name,
        result.winner === 'j'
          ? myRole === 'soytari'
            ? tr.vampir.lineFooledAll
            : tr.vampir.lineJesterWon
          : myRole === 'soytari'
            ? tr.vampir.lineJesterLost
            : won
              ? tr.vampir.lineWon
              : tr.vampir.lineLost,
      );
  const light = result.winner === 'v' ? 'night' : 'dawn';
  // Those who left are not at the table (K-78: their role stays closed).
  const looks: TileLook[] = result.seats.flatMap((s) => {
    const role = result.roles[s];
    if (!role) return [];
    const win = wonGame(role, result.winner);
    return [
      {
        sid: s,
        name: nameOf(faces, s),
        fill: win ? S.gold : dead.has(s) ? S.tileDead : S.light[light].tile,
        ink: win ? S.ink : S.white,
        dead: dead.has(s),
        lift: win,
        tag: { label: tr.vampir.roles[role].name, fill: S.role[role] },
      },
    ];
  });
  const winRole: VampirRole =
    result.winner === 'v' ? 'vampir' : result.winner === 'j' ? 'soytari' : 'koylu';
  const side =
    result.winner === 'j' ? tr.vampir.roles.soytari.name : tr.vampir.teams[sideOf(winRole)];
  const ribbon = result.winner === 'v' ? S.pink : result.winner === 'j' ? S.amber : S.gold;
  const w = S.size.win;
  return (
    <View testID="vampir-end" style={{ flex: 1 }}>
      <GamePage
        light={light}
        pill={<PillSticker light={light} label={tr.vampir.over} />}
        onExit={onBack}
        faces={faces}
        looks={looks}
        words={{
          title: tr.vampir.won[result.winner],
          note: line,
          titleInk: result.winner === 'v' ? S.pinkSoft : S.gold,
        }}
        hero={
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 50 * k,
              top: insets.top + 64,
              width: w.width * k,
              height: w.height * k,
            }}
          >
            <Run
              ms={18000}
              rotate={[0, 360]}
              style={{ position: 'absolute', left: -70 * k, top: -50 * k }}
            >
              <Svg width={260 * k} height={260 * k} viewBox="0 0 168 168">
                {Array.from({ length: 16 }, (_, i) => (
                  <Path
                    key={i}
                    d="M84 84 L80 4 L88 4 Z"
                    fill={result.winner === 'v' ? S.burst.vampir : S.burst.village}
                    transform={`rotate(${i * 22.5} 84 84)`}
                  />
                ))}
              </Svg>
            </Run>
            <Enter delay={200} from={{ y: 60, scale: 0.6, rotate: -60 }}>
              <View style={{ transform: [{ rotate: '-4deg' }] }}>
                <Sway ms={4000} y={[0, -6]}>
                  <View
                    style={[
                      styles.winCard,
                      { width: w.width * k, height: w.height * k, borderRadius: w.radius },
                    ]}
                  >
                    <Image source={ROLE_ART[winRole]} style={PICTURE_FILL} resizeMode="cover" />
                  </View>
                  <Enter
                    delay={900}
                    from={{ y: 0, scale: 0.2 }}
                    style={[styles.ribbon, { top: (w.height - 42) * k }]}
                  >
                    <Svg
                      width="100%"
                      height={34}
                      viewBox="0 0 164 34"
                      preserveAspectRatio="none"
                      style={StyleSheet.absoluteFill}
                    >
                      <Path
                        d="M0 8h16v22H0l6-11z"
                        fill={S.deep}
                        stroke={S.ink}
                        strokeWidth={2.5}
                        strokeLinejoin="round"
                      />
                      <Path
                        d="M164 8h-16v22h16l-6-11z"
                        fill={S.deep}
                        stroke={S.ink}
                        strokeWidth={2.5}
                        strokeLinejoin="round"
                      />
                      <Rect
                        x={12}
                        y={2}
                        width={140}
                        height={26}
                        rx={6}
                        fill={ribbon}
                        stroke={S.ink}
                        strokeWidth={2.5}
                      />
                    </Svg>
                    <Text
                      maxFontSizeMultiplier={1}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={[T.btnSmall, { color: S.ink, marginTop: -6, paddingHorizontal: 18 }]}
                    >
                      {side}
                    </Text>
                  </Enter>
                </Sway>
              </View>
            </Enter>
          </View>
        }
        error={again.error ? errorMessage(again.error) : null}
        foot={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <StickerBtn
                testID="vampir-back"
                light={light}
                tone="cream"
                label={tr.vampir.backToTable}
                onPress={onBack}
              />
            </View>
            {owner ? (
              <View style={{ flex: 1 }}>
                <StickerBtn
                  testID="vampir-again"
                  light={light}
                  label={tr.vampir.again}
                  loading={again.isPending}
                  onPress={() => again.mutate()}
                />
              </View>
            ) : null}
          </View>
        }
      />
      {won ? <Confetti /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fanRow: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  fanCard: {
    overflow: 'hidden',
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 ${S.size.drop}px 0 ${S.ink}`,
  },
  name: { position: 'absolute', left: 20, right: 20, alignItems: 'center', gap: 10 },
  chip: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: S.cream,
    borderWidth: 2,
    borderColor: S.ink,
    justifyContent: 'center',
  },
  list: { padding: 14, paddingBottom: 24, gap: 14 },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  people: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  person: { width: '20%', alignItems: 'center', gap: 4 },
  watchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 18,
    backgroundColor: S.edge,
    borderWidth: 2,
    borderColor: S.edge,
  },
  winCard: {
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: S.ink,
    boxShadow: `0 7px 0 ${S.ink}`,
  },
  ribbon: {
    position: 'absolute',
    left: -22,
    right: -22,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
