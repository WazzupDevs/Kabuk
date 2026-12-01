import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { KauphollGame, kauphollViewKey } from '@/features/games/kaupholl/KauphollGame';
import { goOffline } from '@/lib/offline';

import {
  ME,
  MINUTE,
  SATURDAY_EVENING,
  memberProfiles,
  seedPeople,
  tablePeople,
} from './tableSample';

// Kaupholl for the visual gate (`oyun/kaupholl/…`): the game's own component with the room's
// state as a prop over an own query client; off the network (lib/offline.ts), so every action does
// nothing; the clock on a Saturday evening. Seven at the table: six playing, one watching. The
// question is the sample deck's (content/kaupholl-questions.sample.json): real questions never
// enter the repo (K-87).
// - `lobi`: the pre-game page, one watcher.
// - `kart`: the closed card. `soru`: the open card, no guess yet.
// - `gonderildi`: the person's guess sent; `kesin`: locked.
// - `tahta`: the board, others' coins on it.
// - `cevap`: the answer, the 60 slice won. `sonu`: the end of the question.
// - `son`: the end of the game, one winner.
export type KauphollFixturePhase =
  'lobi' | 'kart' | 'soru' | 'gonderildi' | 'kesin' | 'tahta' | 'cevap' | 'sonu' | 'son';

const PEOPLE = 7;
const ROOM_ID = 'gorsel-kaupholl';
const people = tablePeople(PEOPLE);
const sid = (i: number) => people[i]?.sessionId ?? '';
const SEATS = people.slice(0, 6).map((p) => p.sessionId);
const at = (minutes: number) => new Date(SATURDAY_EVENING + minutes * MINUTE).toISOString();

const CARD = { text: 'Örnek soru 2: bu sahte destede kaç birim var?', unit: 'birim', decimals: 0 };
const BOARD = [
  { pos: 0, value: null, authors: [], odds: 6 },
  { pos: 1, value: 45, authors: [sid(1)], odds: 4 },
  { pos: 2, value: 58, authors: [ME], odds: 2 },
  { pos: 3, value: 60, authors: [sid(2), sid(4)], odds: 2 },
  { pos: 4, value: 70, authors: [sid(3)], odds: 4 },
  { pos: 5, value: 85, authors: [sid(5)], odds: 6 },
];
const bet = (coins: [number | null, number | null], step: number, locked = false) => ({
  coins,
  locked,
  seq: 1,
  step,
  sent: true,
});
const SCORES1 = { [ME]: 6, [sid(1)]: 2, [sid(2)]: 0, [sid(3)]: 4, [sid(4)]: 0, [sid(5)]: 3 };
const SCORES2 = { [ME]: 6, [sid(1)]: 6, [sid(2)]: 5, [sid(3)]: 4, [sid(4)]: 7, [sid(5)]: 3 };

const BASE = {
  gameNo: 1,
  phase: 'card',
  step: 6,
  endsAt: at(0.12),
  round: 1,
  rounds: 5,
  seats: SEATS,
  gone: [],
  card: null as typeof CARD | null,
  chips: {} as Record<string, string>,
  board: null as typeof BOARD | null,
  bets: {} as Record<string, ReturnType<typeof bet>>,
  answer: null as { value: number; unit: string; decimals: number; note: string } | null,
  winner: null as number | null,
  noGuesses: false,
  points: {} as Record<string, number>,
  scores: SCORES1,
  ready: [] as string[],
  winners: null as string[] | null,
};
const CHIPS = {
  [ME]: 'written',
  [sid(1)]: 'locked',
  [sid(2)]: 'written',
  [sid(3)]: 'locked',
  [sid(4)]: 'none',
  [sid(5)]: 'none',
};
const ANSWER = {
  value: 63,
  unit: 'birim',
  decimals: 0,
  note: 'Örnek açıklama 2: gerçek bir bilgi değildir.',
};
const ANSWER_BETS = (step: number) => ({
  [ME]: bet([2, 2], step, true),
  [sid(1)]: bet([3, 3], step, true),
  [sid(2)]: bet([2, 3], step, true),
  [sid(3)]: bet([4, null], step, true),
  [sid(4)]: bet([3, 3], step, true),
  [sid(5)]: bet([5, 5], step, true),
});

const STATES = {
  kart: { ...BASE, gameNo: 2, step: 6 },
  soru: { ...BASE, gameNo: 3, phase: 'guess', step: 7, endsAt: at(0.6), card: CARD },
  gonderildi: {
    ...BASE,
    gameNo: 4,
    phase: 'guess',
    step: 8,
    endsAt: at(0.5),
    card: CARD,
    chips: CHIPS,
  },
  kesin: {
    ...BASE,
    gameNo: 5,
    phase: 'guess',
    step: 9,
    endsAt: at(0.4),
    card: CARD,
    chips: { ...CHIPS, [ME]: 'locked' },
  },
  tahta: {
    ...BASE,
    gameNo: 6,
    phase: 'board',
    step: 10,
    endsAt: at(0.3),
    card: CARD,
    board: BOARD,
    bets: {
      [sid(1)]: bet([3, 3], 10),
      [sid(2)]: bet([2, 3], 10),
      [sid(3)]: bet([4, null], 10),
      [sid(4)]: bet([3, 3], 10),
    },
  },
  cevap: {
    ...BASE,
    gameNo: 7,
    phase: 'answer',
    step: 11,
    endsAt: at(0.15),
    card: CARD,
    board: BOARD,
    bets: ANSWER_BETS(11),
    answer: ANSWER,
    winner: 3,
    ready: [sid(1), sid(2), sid(4)],
  },
  sonu: {
    ...BASE,
    gameNo: 8,
    phase: 'summary',
    step: 12,
    endsAt: at(0.15),
    card: CARD,
    board: BOARD,
    bets: ANSWER_BETS(12),
    answer: ANSWER,
    winner: 3,
    points: { [ME]: 0, [sid(1)]: 4, [sid(2)]: 5, [sid(3)]: 0, [sid(4)]: 7, [sid(5)]: 0 },
    scores: SCORES2,
    ready: [sid(1), sid(2)],
  },
};

const END = {
  lastGame: {
    concept: 'kaupholl',
    kaupholl: {
      ...BASE,
      gameNo: 9,
      phase: 'over',
      step: 30,
      round: 4,
      scores: { [ME]: 15, [sid(1)]: 12, [sid(2)]: 11, [sid(3)]: 9, [sid(4)]: 17, [sid(5)]: 6 },
      winners: [sid(4)],
    },
  },
};

// The person's own guess (kaupholl/view) for the guess phases.
const VIEWS: Partial<Record<keyof typeof STATES, { value: number; locked: boolean } | null>> = {
  soru: null,
  gonderildi: { value: 58, locked: false },
  kesin: { value: 58, locked: true },
};

// Each state its own client: the pre-game page drops the kept guesses (no game running).
export function KauphollFixture({ phase }: { phase: KauphollFixturePhase }) {
  return <FixtureState key={phase} phase={phase} />;
}

function FixtureState({ phase }: { phase: KauphollFixturePhase }) {
  const [client] = useState(() => {
    goOffline();
    Date.now = () => SATURDAY_EVENING;
    const c = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    seedPeople(c, PEOPLE);
    for (const [name, guess] of Object.entries(VIEWS)) {
      const s = STATES[name as keyof typeof STATES];
      c.setQueryData(kauphollViewKey(ROOM_ID, s.step, ME), {
        room: s,
        view: {
          role: 'player',
          guess: guess ? { value: guess.value, seq: 1, locked: guess.locked } : null,
          bet: null,
        },
      });
    }
    return c;
  });
  const playing = phase !== 'lobi' && phase !== 'son';
  const room = {
    id: ROOM_ID,
    owner_session_id: ME,
    concept: playing ? 'kaupholl' : null,
    game_state: playing
      ? STATES[phase]
      : phase === 'son'
        ? END
        : { pregame: { concept: 'kaupholl', picks: { [sid(6)]: 'obs' } } },
  };
  return (
    <QueryClientProvider client={client}>
      <KauphollGame
        room={room}
        me={ME}
        people={people}
        profiles={memberProfiles(PEOPLE)}
        onHide={() => undefined}
      />
    </QueryClientProvider>
  );
}
