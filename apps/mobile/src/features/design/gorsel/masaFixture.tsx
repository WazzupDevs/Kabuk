import type { Database } from '@shared/database.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { roomKeys, type TableRoomRow, type TableVotes } from '@/features/rooms/queries';
import { goOffline } from '@/lib/offline';

import TableScreen from '../../../../app/(app)/room/[id]';
import {
  ME,
  MINUTE,
  SATURDAY_EVENING,
  VENUE_ID,
  iso,
  memberProfiles,
  seedPeople,
  tablePeople,
} from './tableSample';

// The table for the visual gate (`ekran/masa`): the route's own screen over an own query client:
// the person's table, open in the lobby, six people round it, the games under it with the others'
// votes; off the network (lib/offline.ts), the clock on a Saturday evening. The gate's route has
// no table id: the screen reads its table under none, so the fixture fills those keys.
const PHONES = 6;
const ROOM_ID = 'gorsel-masa';
const NO_ID = undefined;

const ROOM: Database['public']['Tables']['rooms']['Row'] = {
  id: ROOM_ID,
  venue_id: VENUE_ID,
  status: 'active',
  visibility: 'open',
  owner_session_id: ME,
  name: 'Geyik Ateşi',
  name_rerolls: 0,
  icon: '26-ates',
  phones: PHONES,
  intent: 'game',
  game_tag: null,
  concept: null,
  game_state: {},
  game_started_at: null,
  spot_id: null,
  created_at: iso(-35 * MINUTE),
  waiting_since: iso(-35 * MINUTE),
  last_activity_at: iso(-1 * MINUTE),
  call_at: null,
  call_ends_at: null,
  closed_at: null,
  owner_shown: true,
  lobby_words: null,
};

const CURRENT: TableRoomRow = {
  id: ROOM.id,
  status: ROOM.status,
  visibility: ROOM.visibility,
  owner_session_id: ROOM.owner_session_id,
  name: ROOM.name,
  name_rerolls: ROOM.name_rerolls,
  icon: ROOM.icon,
  phones: ROOM.phones,
  intent: ROOM.intent,
  game_tag: ROOM.game_tag,
};

const VOTES: TableVotes = { counts: { vampir: 3, kibrit: 1 }, mine: null };

export function MasaFixture() {
  const [client] = useState(() => {
    goOffline();
    Date.now = () => SATURDAY_EVENING;
    const c = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    seedPeople(c, PHONES);
    const people = tablePeople(PHONES);
    c.setQueryData(['room', NO_ID], ROOM);
    c.setQueryData(['tablePeople', NO_ID], people);
    c.setQueryData(['tableVotes', NO_ID], VOTES);
    c.setQueryData(['messages', NO_ID], []);
    c.setQueryData(['incomingRequests', NO_ID], []);
    c.setQueryData(['testBots', NO_ID, PHONES], { available: false, seated: 0 });
    c.setQueryData(
      ['roomMemberProfiles', NO_ID, people.map((p) => p.sessionId).join(',')],
      memberProfiles(PHONES),
    );
    c.setQueryData(roomKeys.currentAt(VENUE_ID), CURRENT);
    return c;
  });
  return (
    <QueryClientProvider client={client}>
      <TableScreen />
    </QueryClientProvider>
  );
}
