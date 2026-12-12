import type { VenueChatMessage } from '@shared/venueChat.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { roomKeys } from '@/features/rooms/queries';
import { venueChatKeys, type VenueChatPage } from '@/features/venueChat/queries';
import { goOffline } from '@/lib/offline';

import VenueChatScreen from '../../../../app/(app)/venue-chat/index';
import { CHECK_IN, ME, MINUTE, SATURDAY_EVENING, VENUE_ID, iso, seedPeople } from './tableSample';

// The crowded venue chat for measuring how the moving faces and balloons draw (`olcum/kalabalik`;
// docs/decisions/kapsul-hareket-yontemi.md): 30 anonymous people, each with moving pack
// accessories, a third of them in a full set (their balloons move too), 60 messages; off the
// network (lib/offline.ts), the clock on a Saturday evening.
const COLORS = ['mor', 'pembe', 'mercan', 'hardal', 'nane', 'turkuaz', 'gok', 'lavanta', 'seftali'];
const SINGLE = [
  'kuzeyisigi',
  'ejderboynuzu',
  'ejdernefesi',
  'alevsac',
  'simsekbulutu',
  'kelebekgozluk',
  'gokkusagiatki',
  'yildiztozu',
  'neongozluk',
  'kalpbaloncuk',
  'kistakimi',
  'rocktakimi',
  'astronottakimi',
  'korsantakimi',
];
const SETS = [
  'x:yapraktaci x:yaprakmaske x:ayisigigozleri x:sihirliflut x:yaprakyakasi x:ormanteni',
  'x:golgebasligi x:tilkimaskesi x:simsekgozler x:dumanpecesi x:gecepelerini x:geceteni',
  'x:aydiademi x:yaprakmaske x:ayisigigozleri x:ormanrunleri x:hayatagaci x:ormanteni',
  'x:shurikentokasi x:tilkimaskesi x:simsekgozler x:klanisareti x:kunaikolyesi x:geceteni',
];
const PEOPLE = 30;
const MESSAGES = 60;
const BODIES = [
  'Vampir için iki kişi lazım, gelen?',
  'Biz geliyoruz',
  'Kafeteryadayız, cam kenarı',
  'Kim Signum oynar',
  'Bugün kalabalık',
  'Haha tamam',
  'Masa kurdum, Teyp adında, gelin',
  'Bir kişi daha lazım',
];

// `full`: faces and set balloons; `faces`: moving faces, no set; `plain`: nothing moves.
export type Crowd = 'full' | 'faces' | 'plain';

export function lookOf(n: number, crowd: Crowd): string {
  const color = `c:${COLORS[n % COLORS.length]} e:klasik`;
  if (crowd === 'plain') return `${color} h:korsan`;
  if (crowd === 'full' && n % 3 === 0) return `${color} ${SETS[(n / 3) % SETS.length]}`;
  return `${color} x:${SINGLE[n % SINGLE.length]}`;
}

function message(n: number, crowd: Crowd): VenueChatMessage {
  const who = (n * 7) % PEOPLE;
  return {
    id: `olcum-${n}`,
    profiled: false,
    senderAlias: `sol-k${String(who).padStart(2, '0')}`,
    displayName: null,
    photoUrl: null,
    body: BODIES[n % BODIES.length] ?? '',
    createdAt: iso(-(MESSAGES - n) * MINUTE),
    fromMe: false,
    replyTo: null,
    reactions: [],
    senderKey: `olcum-k${who}`,
    senderLook: lookOf(who, crowd),
  };
}

function chat(crowd: Crowd): VenueChatPage {
  return {
    messages: Array.from({ length: MESSAGES }, (_, n) => message(n, crowd)),
    identity: CHECK_IN.identity,
    calls: [],
  };
}

export function KalabalikFixture({ crowd = 'full' }: { crowd?: Crowd }) {
  const [client] = useState(() => {
    goOffline();
    Date.now = () => SATURDAY_EVENING;
    const c = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    seedPeople(c, 1);
    c.setQueryData(roomKeys.currentAt(VENUE_ID), null);
    c.setQueryData(roomKeys.myRequest, null);
    c.setQueryData(venueChatKeys.page(VENUE_ID, ME), chat(crowd));
    return c;
  });
  return (
    <QueryClientProvider client={client}>
      <VenueChatScreen />
    </QueryClientProvider>
  );
}
