import type { SignumKind, SignumState, SignumTeam } from '@shared/signum.ts';
import { Text, TextInput, View, type ViewStyle } from 'react-native';

import { Face, type Faces, nameOf } from '@/features/games/kinshi/KinshiParts';
import { tr } from '@/i18n/tr';
import { haptic } from '@/lib/haptics';
import { closedByKind } from '@/lib/signumGame';
import { Tap } from '@/motion/Tap';
import { Enter, Sway } from '@/motion/VampirMotion';
import { SIGNUM_STAGE as S, SIGNUM_TYPE as T, signumBoard, tileLook } from '@/theme/signum';

import { MAX_FONT, Panel, useStage } from './SignumStage';

// The board's geometry on this screen.
export function useSignumBoard() {
  const { width } = useStage();
  return signumBoard(width, S.size.side);
}

// The word board: 5 × 5 sticker cards. `keyMap` is the captain's own map (their view) or the over
// state's open key; nobody else has one (rule 3): a captain's closed card shows its kind's pale
// colour, an opened one its kind's dark, struck through. `pointers` are the caller's team's marks
// (tile → who), `mine` the caller's own, lifted and swaying; `fresh` the card that just opened
// turns in; `onTile` makes the closed cards pressable.
export function Board({
  state,
  keyMap,
  pointers,
  mine,
  faces,
  onTile,
  busy,
  fresh,
  tileHeight,
}: {
  state: SignumState;
  keyMap: readonly SignumKind[] | null;
  pointers: ReadonlyMap<number, readonly string[]>;
  mine: number | null;
  faces: Faces;
  onTile?: (tile: number) => void;
  busy?: boolean;
  fresh?: number | null;
  tileHeight: number;
}) {
  const b = useSignumBoard();
  const rows = [0, 1, 2, 3, 4].map((r) => state.board.slice(r * 5, r * 5 + 5));
  return (
    <View style={{ width: b.width, alignSelf: 'center', gap: S.size.rowGap }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: S.size.gap, height: tileHeight }}>
          {row.map((tile, c) => {
            const i = r * 5 + c;
            return (
              <Tile
                key={i}
                index={i}
                word={tile.word}
                open={tile.open}
                keyMap={keyMap}
                pointers={pointers.get(i) ?? []}
                mine={mine === i}
                fresh={fresh === i}
                height={tileHeight}
                faces={faces}
                onPress={tile.open === null && onTile && !busy ? () => onTile(i) : undefined}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Tile({
  index,
  word,
  open,
  keyMap,
  pointers,
  mine,
  fresh,
  height,
  faces,
  onPress,
}: {
  height: number;
  index: number;
  word: string;
  open: SignumKind | null;
  keyMap: readonly SignumKind[] | null;
  pointers: readonly string[];
  mine: boolean;
  fresh: boolean;
  faces: Faces;
  onPress?: () => void;
}) {
  const look = tileLook(open, keyMap, index);
  const paint =
    look.kind === 'open'
      ? keyMap
        ? S.tile.gone[look.key]
        : S.tile.open[look.key]
      : look.kind === 'captain'
        ? S.tile.shut[look.key]
        : mine
          ? S.tile.pointed
          : S.tile.closed;
  const struck = look.kind === 'open' && !!keyMap;
  const sunk = look.kind === 'open';
  const kindName = look.kind === 'closed' ? null : tr.signum.tileKinds[look.key];
  const label = kindName
    ? tr.signum.tileLabel(word, kindName)
    : mine
      ? tr.signum.tilePointed(word)
      : word;
  const box: ViewStyle = {
    height,
    borderRadius: S.size.tileRadius,
    backgroundColor: paint.fill,
    borderWidth: S.size.outline,
    borderColor: S.ink,
    boxShadow: `0 ${sunk ? 1 : mine ? 7 : S.size.drop}px 0 ${S.ink}`,
    transform: sunk ? [{ translateY: 3 }] : undefined,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  };
  const body = (
    <>
      {/* As written, never in capitals: the word list is measured as written (SIGNUM.tileTextPx). */}
      <Text
        maxFontSizeMultiplier={1}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          T.tile,
          {
            color: paint.ink,
            opacity: struck ? 0.7 : look.kind === 'open' && look.key === 'n' ? 0.75 : 1,
            textDecorationLine: struck ? 'line-through' : 'none',
          },
        ]}
      >
        {word}
      </Text>
      {pointers.length > 0 ? <Pointers faces={faces} sids={pointers} /> : null}
    </>
  );
  const card = onPress ? (
    <Tap
      testID={`signum-tile-${index}`}
      accessibilityLabel={label}
      accessibilityState={{ selected: mine }}
      onPress={onPress}
      style={box}
    >
      {body}
    </Tap>
  ) : (
    <View testID={`signum-tile-${index}`} accessible accessibilityLabel={label} style={box}>
      {body}
    </View>
  );
  const z = { flex: 1, zIndex: mine || pointers.length > 0 ? 2 : 0 };
  if (fresh) {
    return (
      <Enter from={{ y: -10, scale: 1.15, rotate: -8 }} style={z}>
        {card}
      </Enter>
    );
  }
  return mine ? (
    <Sway ms={1600} y={[-4, -7]} rotate={[-1.5, 1.5]} style={z}>
      {card}
    </Sway>
  ) : (
    <View style={z}>{card}</View>
  );
}

// Who of the team points at a card: their faces at its top right; more as "+N".
function Pointers({ faces, sids }: { faces: Faces; sids: readonly string[] }) {
  const max = S.size.maxPointers;
  const shown = sids.slice(0, max);
  const more = sids.length - shown.length;
  return (
    <Sway
      ms={1800}
      y={[0, -3]}
      rotate={[-6, 6]}
      style={{ position: 'absolute', right: -5, top: -10, flexDirection: 'row' }}
    >
      {shown.map((s, i) => (
        <View
          key={s}
          style={{
            marginLeft: i === 0 ? 0 : -S.size.faceOverlap,
            width: S.size.face,
            height: S.size.face,
            borderRadius: S.size.face / 2,
            overflow: 'hidden',
          }}
        >
          <Face faces={faces} sid={s} size={S.size.face} />
        </View>
      ))}
      {more > 0 ? (
        <View
          style={{
            marginLeft: -4,
            height: S.size.face,
            paddingHorizontal: 5,
            borderRadius: S.size.face / 2,
            backgroundColor: S.gold,
            borderWidth: 2,
            borderColor: S.ink,
            justifyContent: 'center',
          }}
        >
          <Text maxFontSizeMultiplier={1} style={[T.tag, { color: S.ink }]}>
            {`+${more}`}
          </Text>
        </View>
      ) : null}
    </Sway>
  );
}

// The clue at the top of the board: the captain's face, "Ece · ipucu", the word and its number in
// the team's colour; the guesses left as pips (the number and one more).
export function CluePanel({
  faces,
  captain,
  team,
  clue,
  guessesLeft,
}: {
  faces: Faces;
  captain: string | null;
  team: SignumTeam;
  clue: { word: string; n: number };
  guessesLeft: number | null;
}) {
  const { k } = useStage();
  const pips = clue.n + 1;
  const left = guessesLeft ?? 0;
  return (
    <Enter
      delay={200}
      from={{ y: -10, scale: 0.8, rotate: -4 }}
      style={{
        position: 'absolute',
        left: S.size.side,
        right: S.size.side,
        top: S.size.panelTop * k,
      }}
    >
      <Panel
        style={{
          height: S.size.clue,
          paddingHorizontal: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
        }}
      >
        {captain ? (
          <View
            style={{
              width: S.size.clueFace,
              height: S.size.clueFace,
              borderRadius: S.size.clueFace / 2,
              overflow: 'hidden',
            }}
          >
            <Face faces={faces} sid={captain} size={S.size.clueFace} />
          </View>
        ) : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT}
            numberOfLines={1}
            style={[T.eyebrow, { color: S.note }]}
          >
            {tr.signum.clueBy(captain ? nameOf(faces, captain) : tr.kinshi.left)}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text
              maxFontSizeMultiplier={1}
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[T.clue, { color: S.cream, flexShrink: 1 }]}
            >
              {clue.word}
            </Text>
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                backgroundColor: team === 'a' ? S.mor : S.pembe,
                borderWidth: S.size.outline,
                borderColor: S.ink,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                maxFontSizeMultiplier={1}
                style={[T.clueNumber, { color: team === 'a' ? S.white : S.ink }]}
              >
                {clue.n}
              </Text>
            </View>
          </View>
        </View>
        <View
          accessible
          accessibilityLabel={`${tr.signum.guessesLeft}: ${left}`}
          style={{ alignItems: 'flex-end', gap: 5 }}
        >
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.eyebrow, { color: S.note }]}>
            {tr.signum.guessesLeft}
          </Text>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {Array.from({ length: pips }, (_, i) => (
              <View
                key={i}
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 7,
                  borderWidth: 2,
                  borderColor: S.ink,
                  backgroundColor: i < left ? (team === 'a' ? S.gold : S.pembeSoft) : S.pipOff,
                }}
              />
            ))}
          </View>
        </View>
      </Panel>
    </Enter>
  );
}

// The captain's clue: the word, the number 1–4 and the legend of the cards still closed.
export function ClueInput({
  word,
  onWord,
  n,
  onN,
  disabled,
}: {
  word: string;
  onWord: (w: string) => void;
  n: number | null;
  onN: (n: number) => void;
  disabled: boolean;
}) {
  return (
    <View style={{ gap: 10 }}>
      <Text
        maxFontSizeMultiplier={MAX_FONT}
        style={[T.small, { color: S.note, textAlign: 'center' }]}
      >
        {tr.signum.clueHint}
      </Text>
      <TextInput
        testID="signum-clue-word"
        accessibilityLabel={tr.signum.clueField}
        placeholder={tr.signum.clueField}
        placeholderTextColor={S.btnOffInk}
        value={word}
        onChangeText={onWord}
        editable={!disabled}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        spellCheck={false}
        maxLength={CLUE_MAX}
        returnKeyType="done"
        maxFontSizeMultiplier={MAX_FONT}
        selectionColor={S.mor}
        cursorColor={S.ink}
        style={[
          T.field,
          {
            height: 48,
            borderRadius: 24,
            borderWidth: S.size.outline,
            borderColor: S.ink,
            backgroundColor: S.cream,
            paddingHorizontal: 16,
            paddingVertical: 0,
            color: S.ink,
          },
        ]}
      />
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={tr.signum.countLabel}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
      >
        <Text maxFontSizeMultiplier={MAX_FONT} style={[T.eyebrow, { color: S.note }]}>
          {tr.signum.countLabel}
        </Text>
        {[1, 2, 3, 4].map((v) => {
          const on = n === v;
          return (
            <View key={v} style={{ flex: 1 }}>
              <Tap
                testID={`signum-clue-n-${v}`}
                accessibilityRole="radio"
                accessibilityLabel={String(v)}
                accessibilityState={{ checked: on, disabled }}
                disabled={disabled}
                onPress={() => {
                  haptic('selection');
                  onN(v);
                }}
                style={{
                  height: 40,
                  borderRadius: 20,
                  borderWidth: S.size.outline,
                  borderColor: S.ink,
                  backgroundColor: on ? S.mor : S.btnOff,
                  boxShadow: `0 ${on ? 4 : 2}px 0 ${S.ink}`,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text maxFontSizeMultiplier={1} style={[T.btn, { color: on ? S.white : S.note }]}>
                  {v}
                </Text>
              </Tap>
            </View>
          );
        })}
      </View>
    </View>
  );
}
const CLUE_MAX = 24;

// The legend under the captain's board: each kind's closed cards.
export function Legend({ state, keyMap }: { state: SignumState; keyMap: readonly SignumKind[] }) {
  const counts = closedByKind(state, keyMap);
  const kinds: SignumKind[] = ['a', 'b', 'n', 'x'];
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 12 }}>
      {kinds.map((kd) => (
        <View key={kd} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View
            style={{
              width: 12,
              height: 12,
              borderRadius: 4,
              borderWidth: 2,
              borderColor: S.ink,
              backgroundColor: S.tile.shut[kd].fill,
            }}
          />
          <Text maxFontSizeMultiplier={MAX_FONT} style={[T.eyebrow, { color: S.note }]}>
            {tr.signum.legend(tr.signum.kinds[kd], counts[kd])}
          </Text>
        </View>
      ))}
    </View>
  );
}

// The 5 × 5 key map (the captain's role card, the end): each card's kind; `opened` dims the rest.
export function KeyMini({
  keyMap,
  width,
  cell,
}: {
  keyMap: readonly SignumKind[];
  width: number;
  cell: number;
}) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={tr.signum.keyCard}
      style={{
        width,
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 3,
        padding: 6,
        borderRadius: 12,
        backgroundColor: S.keyGround,
        borderWidth: S.size.outline,
        borderColor: S.ink,
      }}
    >
      {keyMap.map((kd, i) => (
        <View
          key={i}
          style={{
            width: (width - 12 - 2 * S.size.outline - 12) / 5,
            height: cell,
            borderRadius: 4,
            borderWidth: 1.5,
            borderColor: S.ink,
            backgroundColor: kd === 'x' ? S.ink : S.tile.open[kd].fill,
          }}
        />
      ))}
    </View>
  );
}
