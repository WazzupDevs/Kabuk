import type { VenueChatMessage } from '@shared/venueChat.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { roomKeys, type TableRoomRow, type VenueTable } from '@/features/rooms/queries';
import { venueChatKeys, type VenueChatPage } from '@/features/venueChat/queries';
import { goOffline } from '@/lib/offline';

import VenueScreen from '../../../../app/(app)/(tabs)/venue';
import {
  CHECK_IN,
  ME,
  MINUTE,
  SATURDAY_EVENING,
  VENUE_ID,
  iso,
  memberProfiles,
  seedPeople,
  tablePeople,
} from './tableSample';

// Mekan for the visual gate (`ekran/mekan`): the route's own screen, its "Masalar" view, over an
// own query client: checked in at İstanbul Gelişim Üniversitesi with no table yet ("Henüz masan
// yok"), the venue chat's last messages and the lobby's open and running tables; off the network
// (lib/offline.ts), the clock on a Saturday evening.
function table(
  n: number,
  name: string,
  icon: string,
  phones: number,
  intent: 'game' | 'chat' | null,
  gameTag: VenueTable['gameTag'],
): VenueTable {
  return {
    roomId: `gorsel-lobi-${n}`,
    name,
    icon,
    phones,
    intent,
    gameTag,
    spotId: null,
    spotName: null,
    waitingSince: iso(-n * 6 * MINUTE),
  };
}

const TABLES = {
  open: [
    table(1, 'Demli Sohbet', '23-demlik', 3, 'chat', null),
    table(2, 'Zar Kedisi', '18-tavla', 5, 'game', 'sahtekar'),
    table(3, 'Sahne Işığı', '41-mikrofon', 4, 'game', 'tabu'),
  ],
  running: [table(4, 'Disko Topu', '46-disko', 7, null, null)],
};

function message(
  n: number,
  minutesAgo: number,
  body: string,
  who: { name: string } | { nick: string; look: string },
): VenueChatMessage {
  const profiled = 'name' in who;
  return {
    id: `gorsel-mekan-${n}`,
    profiled,
    senderAlias: profiled ? null : who.nick,
    displayName: profiled ? who.name : null,
    photoUrl: null,
    body,
    createdAt: iso(-minutesAgo * MINUTE),
    fromMe: false,
    replyTo: null,
    reactions: [],
    senderKey: `gorsel-k${n}`,
    senderLook: profiled ? null : who.look,
  };
}

const CHAT: VenueChatPage = {
  calls: [],
  messages: [
    message(1, 12, 'Kütüphanenin önündeki masalar dolmuş, kafeteryadayız', { name: 'Elif' }),
    message(2, 5, 'Vampir için iki kişi lazım, gelen?', {
      nick: 'nova-kt31',
      look: 'c:mercan e:koyu',
    }),
    message(3, 2, 'Biz geliyoruz, iki kişiyiz', { name: 'Mert' }),
  ],
  identity: CHECK_IN.identity,
};

// `ekran/mekan/masali`: the person's own table, private, nine round it.
const TABLE_PHONES = 9;
const MY_TABLE: TableRoomRow = {
  id: 'gorsel-teyp',
  status: 'active',
  visibility: 'private',
  owner_session_id: ME,
  name: 'Teyp',
  name_rerolls: 0,
  icon: '41-mikrofon',
  // Full (12): the pills and the state line at their longest; nine of them in the sample.
  phones: 12,
  intent: null,
  game_tag: null,
};

export function MekanFixture({ withTable = false }: { withTable?: boolean }) {
  const [client] = useState(() => {
    goOffline();
    Date.now = () => SATURDAY_EVENING;
    const c = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    seedPeople(c, withTable ? TABLE_PHONES : 1);
    c.setQueryData(roomKeys.currentAt(VENUE_ID), withTable ? MY_TABLE : null);
    if (withTable) {
      const people = tablePeople(TABLE_PHONES);
      c.setQueryData(roomKeys.people(MY_TABLE.id), people);
      c.setQueryData(
        ['roomMemberProfiles', MY_TABLE.id, people.map((p) => p.sessionId).join(',')],
        memberProfiles(TABLE_PHONES),
      );
    }
    c.setQueryData(['venueSpots', VENUE_ID], []);
    c.setQueryData(roomKeys.venueTables(VENUE_ID), TABLES);
    c.setQueryData(roomKeys.myRequest, null);
    c.setQueryData(venueChatKeys.page(VENUE_ID, ME), CHAT);
    return c;
  });
  return (
    <QueryClientProvider client={client}>
      <VenueScreen />
    </QueryClientProvider>
  );
}
