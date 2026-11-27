import type { VampirState, VampirView } from '@shared/vampir.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { VampirGame } from '@/features/games/vampir/VampirGame';
import { goOffline } from '@/lib/offline';

import {
  ME,
  MINUTE,
  SATURDAY_EVENING,
  memberProfiles,
  seedPeople,
  tablePeople,
} from './tableSample';

// Vampir Köylü for the visual gate (`oyun/vampir/…`): the game's own component (VampirGame, the
// table screen's) with the room's state as a prop over an own query client; off the network
// (lib/offline.ts), so every action does nothing; the clock on a Saturday evening.
// - `lobi`: the pre-game page, seven players and one watcher, the person the owner.
// - `rol`: the role card dealt, two ready; the person a vampire with one mate.
// - `gece`: the second night, the person a vampire choosing, the mate's pick on its card.
// - `sabah`: the second morning, one died in the night.
// - `gunduz`: the second day, the person the owner (Oylamaya geç).
// - `oylama`: the second day's vote: one died the first night, four of the six living voted (the
//   votes are open, K-78), the person (a villager) has not yet.
// - `eleme`: the vote's verdict, one voted out.
// - `son`: the end, the villagers won, every role open.
export type VampirFixturePhase =
  'lobi' | 'rol' | 'gece' | 'sabah' | 'gunduz' | 'oylama' | 'eleme' | 'son';

const PEOPLE = 8;
const ROOM_ID = 'gorsel-vampir';
const people = tablePeople(PEOPLE);
const sid = (i: number) => people[i]?.sessionId ?? '';
const WATCHER = sid(7);
const SEATS = people.slice(0, 7).map((p) => p.sessionId);
const at = (minutes: number) => new Date(SATURDAY_EVENING + minutes * MINUTE).toISOString();

const BASE: VampirState = {
  gameNo: 1,
  phase: 'vote',
  step: 7,
  endsAt: at(0.6),
  round: 2,
  seats: SEATS,
  dead: [{ sid: sid(5), when: 'night', round: 1 }],
  gone: [],
  ready: [],
  acted: 0,
  votes: {},
  victim: null,
  out: null,
  winner: null,
};

const STATES: Record<Exclude<VampirFixturePhase, 'lobi' | 'son'>, VampirState> = {
  rol: {
    ...BASE,
    phase: 'role',
    step: 1,
    round: 1,
    dead: [],
    ready: [sid(2), sid(4)],
    endsAt: at(0.35),
  },
  gece: { ...BASE, phase: 'night', step: 5, acted: 2, endsAt: at(0.3) },
  sabah: {
    ...BASE,
    phase: 'morning',
    step: 6,
    endsAt: at(0.08),
    victim: sid(6),
    dead: [...BASE.dead, { sid: sid(6), when: 'night', round: 2 }],
  },
  gunduz: { ...BASE, phase: 'day', step: 6, endsAt: at(1.6) },
  oylama: {
    ...BASE,
    votes: { [sid(1)]: sid(3), [sid(2)]: sid(3), [sid(4)]: sid(2), [sid(6)]: sid(3) },
  },
  eleme: {
    ...BASE,
    phase: 'verdict',
    step: 8,
    endsAt: at(0.08),
    votes: { [sid(1)]: sid(3), [sid(2)]: sid(3), [sid(4)]: sid(2), [sid(6)]: sid(3) },
    out: sid(3),
    dead: [...BASE.dead, { sid: sid(3), when: 'vote', round: 2 }],
  },
};

const VILLAGER: VampirView = {
  role: 'koylu',
  mates: [],
  pick: null,
  matePicks: {},
  seen: [],
  lastSave: null,
};
const VAMPIRE: VampirView = {
  role: 'vampir',
  mates: [sid(4)],
  pick: null,
  matePicks: { [sid(4)]: sid(2) },
  seen: [],
  lastSave: null,
};

const END = {
  lastGame: {
    concept: 'vampir',
    vampir: {
      winner: 'k',
      roles: {
        [ME]: 'koylu',
        [sid(1)]: 'doktor',
        [sid(2)]: 'gozcu',
        [sid(3)]: 'vampir',
        [sid(4)]: 'vampir',
        [sid(5)]: 'koylu',
        [sid(6)]: 'soytari',
      },
      seats: SEATS,
      dead: [
        { sid: sid(5), when: 'night', round: 1 },
        { sid: sid(3), when: 'vote', round: 2 },
        { sid: sid(4), when: 'vote', round: 3 },
      ],
      gone: [],
      round: 3,
    },
  },
};

export function VampirFixture({ phase }: { phase: VampirFixturePhase }) {
  const [client] = useState(() => {
    goOffline();
    Date.now = () => SATURDAY_EVENING;
    const c = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    seedPeople(c, PEOPLE);
    for (const s of Object.values(STATES)) {
      c.setQueryData(
        ['vampirView', ROOM_ID, s.gameNo, s.step],
        s.phase === 'role' || s.phase === 'night' ? VAMPIRE : VILLAGER,
      );
    }
    return c;
  });
  const playing = phase !== 'lobi' && phase !== 'son';
  const room = {
    id: ROOM_ID,
    owner_session_id: ME,
    concept: playing ? 'vampir' : null,
    game_state: playing
      ? STATES[phase]
      : phase === 'son'
        ? END
        : { pregame: { concept: 'vampir', picks: { [WATCHER]: 'obs' } } },
  };
  return (
    <QueryClientProvider client={client}>
      <VampirGame
        room={room}
        me={ME}
        people={people}
        profiles={memberProfiles(PEOPLE)}
        onHide={() => undefined}
      />
    </QueryClientProvider>
  );
}
