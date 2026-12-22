import {
  hitsOf,
  type KankicizBuild,
  type KankicizParts,
  type KankicizState,
  pointsFor,
} from '@shared/kankiciz.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import {
  KankicizGame,
  type KankicizSeen,
  kankicizViewKey,
} from '@/features/games/kankiciz/KankicizGame';
import { goOffline } from '@/lib/offline';

import {
  ME,
  MINUTE,
  SATURDAY_EVENING,
  memberProfiles,
  seedPeople,
  tablePeople,
} from './tableSample';

// Kankimi Çiz for the visual gate (`oyun/kankiciz/…`): the game's own component with the room's
// state as a prop over an own query client, off the network; the clock on a Saturday evening.
// - `lobi`: the pre-game page.
// - `yap`: making it, `hazir`: made and waiting, `anlat`: the person telling.
// - `sonuc`: the round's end at a table of four; `kalabalik`: of eight.
// - `son`: the end, the person won.
export type KankicizFixturePhase =
  'lobi' | 'yap' | 'hazir' | 'anlat' | 'sonuc' | 'kalabalik' | 'son';

const ROOM_ID = 'gorsel-kankiciz';
const at = (seconds: number) => new Date(SATURDAY_EVENING + (seconds * MINUTE) / 60).toISOString();

const TARGET: KankicizParts = { c: 'turkuaz', e: 'kasli', h: 'korsan', m: 'biyik', n: 'pelerin' };
const MADE: readonly KankicizBuild[] = [
  TARGET,
  { c: 'turkuaz', e: 'mutlu', h: 'korsan', m: 'biyik', n: 'atki' },
  { c: 'gok', e: 'kasli', h: 'silindir', m: 'kalinbiyik', n: 'pelerin' },
  { c: 'nane', e: 'sert', h: 'kovboy', m: null, n: null },
  { c: 'turkuaz', e: 'kasli', h: 'fotr', m: 'biyik', n: 'boa' },
  { c: 'mor', e: 'koyu', h: 'cadi', m: 'dil', n: 'kravat' },
  { c: 'turkuaz', e: 'yildiz', h: 'korsan', m: 'atnali', n: 'can' },
];

function stateOf(phase: KankicizFixturePhase): KankicizState & { gameNo: number } {
  const seats = tablePeople(phase === 'kalabalik' ? 8 : 4).map((p) => p.sessionId);
  const teller = phase === 'anlat' ? ME : (seats[1] ?? ME);
  const makers = seats.filter((s) => s !== teller);
  const builds = Object.fromEntries(makers.map((s, i) => [s, MADE[i] ?? TARGET]));
  const hits = Object.fromEntries(makers.map((s) => [s, hitsOf(builds[s] ?? TARGET, TARGET)]));
  const ends = phase === 'sonuc' || phase === 'kalabalik';
  const best = Object.fromEntries(makers.map((s) => [s, { build: builds[s] ?? TARGET, hits: 3 }]));
  return {
    gameNo: 1,
    phase: phase === 'son' ? 'over' : ends ? 'reveal' : 'build',
    step: 3,
    round: 1,
    rounds: seats.length,
    endsAt: at(41),
    closesAt: at(44),
    seats,
    gone: [],
    tellers: [seats[2] ?? ME, teller, ...seats.slice(2)],
    options: {
      c: ['mercan', 'gok', 'nane', 'turkuaz', 'lacivert', 'yesil', 'mor', 'hardal'],
      e: ['sert', 'mutlu', 'kasli', 'koyu', 'uykulu', 'yildiz', 'saskin', 'panda'],
      h: ['kovboy', 'cadi', 'fotr', 'silindir', 'denizci', 'korsan', 'kask', 'tac'],
      m: ['kalinbiyik', 'kivrik', 'dahibiyik', 'vampir', 'biyik', 'keci', 'sakiz', 'dil'],
      n: ['papyon', 'pelerin', 'atki', 'buyupelerin', 'can', 'zincir', 'kravat', 'madalya'],
    },
    done: phase === 'hazir' ? [ME, seats[2] ?? ''] : makers.slice(phase === 'yap' ? 1 : 0, 2),
    reveal: ends ? { target: TARGET, builds, hits } : null,
    points: {
      ...Object.fromEntries(makers.map((s) => [s, pointsFor(hits[s] ?? 0)])),
      [teller]: 5,
    },
    scores: Object.fromEntries(seats.map((s, i) => [s, [16, 9, 13, 11][i] ?? 6])),
    best,
    fulls: { [ME]: 1 },
    ready: ends ? seats.slice(2, 4) : [],
    winners: phase === 'son' ? [ME] : null,
  };
}

export function KankicizFixture({ phase }: { phase: KankicizFixturePhase }) {
  const people = tablePeople(phase === 'kalabalik' ? 8 : 4);
  const state = stateOf(phase);
  const [client] = useState(() => {
    goOffline();
    Date.now = () => SATURDAY_EVENING;
    const c = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    seedPeople(c, people.length);
    const seen: KankicizSeen = {
      view:
        phase === 'anlat'
          ? { role: 'teller', target: TARGET }
          : { role: 'maker', build: phase === 'hazir' ? TARGET : null },
    };
    c.setQueryData(kankicizViewKey(ROOM_ID, state.gameNo, state.step, ME), seen);
    return c;
  });
  const running = phase !== 'lobi' && phase !== 'son';
  const room = {
    id: ROOM_ID,
    owner_session_id: ME,
    concept: running ? 'kankiciz' : null,
    game_state: running
      ? state
      : phase === 'son'
        ? { gameNo: 1, lastGame: { concept: 'kankiciz', abandoned: false, kankiciz: state } }
        : { pregame: { concept: 'kankiciz', picks: {} } },
  };
  return (
    <QueryClientProvider client={client}>
      <KankicizGame
        room={room}
        me={ME}
        people={people}
        profiles={memberProfiles(people.length)}
        onHide={() => undefined}
      />
    </QueryClientProvider>
  );
}
