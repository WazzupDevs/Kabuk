import type { SignumKind, SignumSeat, SignumState, SignumView } from '@shared/signum.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { SignumGame } from '@/features/games/signum/SignumGame';
import { goOffline } from '@/lib/offline';
import { signumViewKey } from '@/lib/signumGame';

import {
  ME,
  MINUTE,
  SATURDAY_EVENING,
  memberProfiles,
  seedPeople,
  tablePeople,
} from './tableSample';

// Signum for the visual gate (`oyun/signum/…`): the game's own component with the room's state as a
// prop over an own query client; off the network (lib/offline.ts), so every action does nothing; the
// clock on a Saturday evening. Eight at the table, four a team (the sample's most).
// - `lobi`: the pre-game page, Mor's captain approved, one yet to choose, one watcher.
// - `rol`: the role cards, the person Mor's captain, four ready.
// - `ipucu`: Mor's clue, the person its captain (the key's colours).
// - `bekle`: Mor's clue on its way, the person a Mor guesser.
// - `tahmin`: Mor guessing DENİZ 2, three of the team's marks on the board, the person a guesser.
// - `rakip`: Pembe guessing MÜZİK 2, the person a Mor guesser watching.
// - `kara`: the end, Mor opened the black card.
// - `son`: the end, Mor opened all its cards.
export type SignumFixturePhase =
  'lobi' | 'rol' | 'ipucu' | 'bekle' | 'tahmin' | 'rakip' | 'kara' | 'son';

const PEOPLE = 8;
const ROOM_ID = 'gorsel-signum';
const people = tablePeople(PEOPLE);
const sid = (i: number) => people[i]?.sessionId ?? '';
const at = (minutes: number) => new Date(SATURDAY_EVENING + minutes * MINUTE).toISOString();

const WORDS: [string, SignumKind][] = [
  ['balık', 'a'],
  ['kale', 'n'],
  ['roket', 'b'],
  ['ayna', 'a'],
  ['limon', 'b'],
  ['köprü', 'n'],
  ['çapa', 'a'],
  ['tren', 'b'],
  ['maske', 'x'],
  ['bulut', 'n'],
  ['kartal', 'b'],
  ['saat', 'a'],
  ['yıldız', 'n'],
  ['piyano', 'b'],
  ['midye', 'a'],
  ['orman', 'n'],
  ['kilit', 'b'],
  ['harita', 'a'],
  ['mum', 'n'],
  ['zeytin', 'b'],
  ['taç', 'a'],
  ['buz', 'b'],
  ['kapı', 'a'],
  ['elma', 'n'],
  ['yelken', 'a'],
];
const KEY = WORDS.map(([, k]) => k);
const board = (opened: number[]) =>
  WORDS.map(([word, kind], i) => ({ word, open: opened.includes(i) ? kind : null }));

// The person is Mor's captain where `captain`, else a Mor guesser with sid(1) the captain.
const seats = (captain: boolean): SignumSeat[] =>
  people.map((_, i) => ({
    sid: sid(i),
    team: i < 4 ? 'a' : 'b',
    role: i === (captain ? 0 : 1) || i === 4 ? 'captain' : 'guesser',
  }));

const BASE: SignumState = {
  gameNo: 1,
  phase: 'guess',
  step: 6,
  endsAt: at(0.8),
  starter: 'a',
  turn: 'a',
  seats: seats(false),
  ready: [],
  board: board([3, 4, 5, 10, 11, 15, 19, 20]),
  clue: { word: 'DENİZ', n: 2 },
  guessesLeft: 3,
  winner: null,
  reason: null,
  key: null,
};

const STATES: Record<Exclude<SignumFixturePhase, 'lobi' | 'kara' | 'son'>, SignumState> = {
  rol: {
    ...BASE,
    phase: 'role',
    step: 1,
    endsAt: at(0.4),
    seats: seats(true),
    ready: [sid(2), sid(5), sid(7)],
    board: board([]),
    clue: null,
    guessesLeft: null,
  },
  ipucu: {
    ...BASE,
    phase: 'clue',
    step: 5,
    endsAt: at(1.2),
    seats: seats(true),
    clue: null,
    guessesLeft: null,
  },
  bekle: { ...BASE, phase: 'clue', step: 4, endsAt: at(1.05), clue: null, guessesLeft: null },
  tahmin: BASE,
  rakip: {
    ...BASE,
    step: 8,
    turn: 'b',
    endsAt: at(0.65),
    board: board([0, 3, 4, 5, 9, 10, 11, 13, 14, 15, 19, 20]),
    clue: { word: 'MÜZİK', n: 2 },
    guessesLeft: 2,
  },
};

const OVER = (reason: 'black' | 'cards'): SignumState => ({
  ...BASE,
  phase: 'over',
  endsAt: null,
  winner: reason === 'black' ? 'b' : 'a',
  reason,
  key: KEY,
  board:
    reason === 'black'
      ? board([3, 4, 5, 8, 10, 11, 15, 19, 20])
      : board([0, 2, 3, 4, 5, 6, 9, 10, 11, 13, 14, 15, 17, 19, 20, 21, 22, 24]),
});

const marks = { [sid(2)]: 0, [sid(3)]: 0, [ME]: 14 };
const CAPTAIN: SignumView = { role: 'captain', team: 'a', channel: 'c-a', key: KEY, marks: {} };
const GUESSER: SignumView = { role: 'guesser', team: 'a', channel: 'c-a', marks, mySeq: 0 };

export function SignumFixture({ phase }: { phase: SignumFixturePhase }) {
  const [client] = useState(() => {
    goOffline();
    Date.now = () => SATURDAY_EVENING;
    const c = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    seedPeople(c, PEOPLE);
    for (const [name, s] of Object.entries(STATES)) {
      const captain = name === 'rol' || name === 'ipucu';
      c.setQueryData(signumViewKey(ROOM_ID, ME, s.gameNo, s.step), {
        room: s,
        view: captain ? CAPTAIN : GUESSER,
      });
    }
    return c;
  });
  const playing = phase !== 'lobi' && phase !== 'kara' && phase !== 'son';
  const picks = Object.fromEntries(
    people.map((p, i) => [p.sessionId, i === 7 ? 'obs' : i === 6 ? null : i < 4 ? 'a' : 'b']),
  );
  const room = {
    id: ROOM_ID,
    owner_session_id: ME,
    concept: playing ? 'signum' : null,
    game_state: playing
      ? STATES[phase]
      : phase === 'lobi'
        ? {
            pregame: {
              concept: 'signum',
              picks: Object.fromEntries(Object.entries(picks).filter(([, v]) => v !== null)),
              signum: {
                candidates: { a: [], b: [sid(5)] },
                offers: { a: null, b: null },
                captains: { a: sid(1), b: null },
              },
            },
          }
        : { lastGame: { concept: 'signum', signum: OVER(phase === 'kara' ? 'black' : 'cards') } },
  };
  return (
    <QueryClientProvider client={client}>
      <SignumGame
        key={phase}
        room={room}
        me={ME}
        people={people}
        profiles={memberProfiles(PEOPLE)}
        onHide={() => undefined}
      />
    </QueryClientProvider>
  );
}
