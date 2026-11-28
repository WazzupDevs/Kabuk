import type { SahtekarGameState, SahtekarView } from '@shared/sahtekarGame.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { KrotGame } from '@/features/games/sahtekar/KrotGame';
import { krotViewKey } from '@/features/games/sahtekar/krotView';
import { goOffline } from '@/lib/offline';

import {
  ME,
  MINUTE,
  SATURDAY_EVENING,
  memberProfiles,
  seedPeople,
  tablePeople,
} from './tableSample';

// Krot for the visual gate (`oyun/krot/…`): the game's own component with the room's state as a
// prop over an own query client; off the network (lib/offline.ts), so every action does nothing;
// the clock on a Saturday evening. Eight at the table (the sample's most), two impostors.
// - `lobi`: the pre-game page, one watcher.
// - `rol`: the role cards, three ready; the person a player.
// - `ipucu`: the first round, the third speaking; `sende`: the second round, the person speaking.
// - `oylama`: the vote, five voted.
// - `sonuc`: Sonuç, both impostors caught.
// - `sonsans`: Son şans, the person a caught impostor; `bekle`: Son şans for the others.
// - `son`: the end, the table won.
export type KrotFixturePhase =
  'lobi' | 'rol' | 'ipucu' | 'sende' | 'oylama' | 'sonuc' | 'sonsans' | 'bekle' | 'son';

const PEOPLE = 8;
const ROOM_ID = 'gorsel-krot';
const people = tablePeople(PEOPLE);
const sid = (i: number) => people[i]?.sessionId ?? '';
const SEATS = people.map((p) => p.sessionId);
const at = (minutes: number) => new Date(SATURDAY_EVENING + minutes * MINUTE).toISOString();

const BASE: SahtekarGameState = {
  gameNo: 1,
  phase: 'clue',
  step: 4,
  endsAt: at(0.33),
  seats: SEATS,
  gone: [],
  impostors: 2,
  category: 'Meyve',
  ready: [],
  round: 1,
  speaker: sid(2),
  next: sid(3),
  voted: [],
  tally: {},
  accused: [],
  caught: [],
  escaped: [],
};
const TALLY = { [sid(2)]: 5, [sid(3)]: 4, [sid(4)]: 3, [sid(6)]: 2, [sid(5)]: 1 };

const STATES: Record<Exclude<KrotFixturePhase, 'lobi' | 'son'>, SahtekarGameState> = {
  rol: {
    ...BASE,
    gameNo: 2,
    phase: 'role',
    step: 1,
    ready: [sid(1), sid(4), sid(6)],
    speaker: null,
    next: null,
    endsAt: at(0.4),
  },
  ipucu: BASE,
  sende: { ...BASE, gameNo: 3, round: 2, speaker: ME, next: sid(1), endsAt: at(0.4) },
  oylama: {
    ...BASE,
    gameNo: 4,
    phase: 'vote',
    step: 20,
    endsAt: at(1.25),
    speaker: null,
    next: null,
    voted: [sid(1), sid(2), sid(4), sid(5), sid(7)],
  },
  sonuc: {
    ...BASE,
    gameNo: 5,
    phase: 'result',
    step: 21,
    endsAt: at(0.1),
    speaker: null,
    next: null,
    tally: TALLY,
    accused: [sid(2), sid(3)],
    caught: [sid(2), sid(3)],
  },
  sonsans: {
    ...BASE,
    gameNo: 6,
    phase: 'guess',
    step: 22,
    endsAt: at(0.2),
    speaker: null,
    next: null,
    tally: { ...TALLY, [ME]: 5 },
    accused: [ME, sid(3)],
    caught: [ME, sid(3)],
  },
  bekle: {
    ...BASE,
    gameNo: 7,
    phase: 'guess',
    step: 22,
    endsAt: at(0.2),
    speaker: null,
    next: null,
    tally: TALLY,
    accused: [sid(2), sid(3)],
    caught: [sid(2), sid(3)],
  },
};

const PLAYER: SahtekarView = { role: 'player', category: 'Meyve', word: 'karpuz' };
const IMPOSTOR: SahtekarView = { role: 'impostor', category: 'Meyve' };

const END = {
  lastGame: {
    concept: 'sahtekar',
    sahtekar: {
      winner: 'table',
      word: 'karpuz',
      category: 'Meyve',
      seats: SEATS,
      gone: [],
      impostorSeats: [sid(2), sid(3)],
      tally: TALLY,
      accused: [sid(2), sid(3)],
      caught: [sid(2), sid(3)],
      guessedRight: false,
      rightVoters: [ME, sid(1), sid(4), sid(6)],
    },
  },
};

export function KrotFixture({ phase }: { phase: KrotFixturePhase }) {
  const [client] = useState(() => {
    goOffline();
    Date.now = () => SATURDAY_EVENING;
    const c = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    seedPeople(c, PEOPLE);
    for (const [name, s] of Object.entries(STATES)) {
      c.setQueryData(krotViewKey(ROOM_ID, s.gameNo, ME), name === 'sonsans' ? IMPOSTOR : PLAYER);
    }
    return c;
  });
  const playing = phase !== 'lobi' && phase !== 'son';
  const room = {
    id: ROOM_ID,
    owner_session_id: ME,
    concept: playing ? 'sahtekar' : null,
    game_state: playing
      ? STATES[phase]
      : phase === 'son'
        ? END
        : { pregame: { concept: 'sahtekar', picks: { [sid(7)]: 'obs' } } },
  };
  return (
    <QueryClientProvider client={client}>
      <KrotGame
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
