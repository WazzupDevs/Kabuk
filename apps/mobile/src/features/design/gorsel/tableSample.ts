import type { ProfileView } from '@shared/api/profile.ts';
import type { QueryClient } from '@tanstack/react-query';

import { useSessionStore } from '@/features/auth/session';
import { activeTableQueryKey } from '@/features/checkin/useActiveTable';
import { profileViewKeys } from '@/features/profile/queries';
import type { TablePerson } from '@/features/rooms/queries';

// The sample world of the visual gate's venue, table and Vampir Köylü states (mekanFixture.tsx,
// masaFixture.tsx, vampirFixture.tsx): a Saturday evening at İstanbul Gelişim Üniversitesi, the
// person checked in with its capsule, the people at its table. No photographs: every profiled face
// is its letter.
export const SATURDAY_EVENING = Date.parse('2026-01-17T20:00:00+03:00');
export const MINUTE = 60_000;
export const iso = (offset: number) => new Date(SATURDAY_EVENING + offset).toISOString();

export const VENUE_ID = 'gorsel-igu';
export const VENUE_NAME = 'İstanbul Gelişim Üniversitesi';
export const ME = 'gorsel-oturum-ben';
const OWN_ID = 'gorsel-ben';
const OWN_LOOK = 'c:lavanta e:klasik';
const OWN_NICK = 'luna-pb07';

// The person's check-in as useActiveTable reads it: anonymous, 40 minutes in.
export const CHECK_IN = {
  id: ME,
  created_at: iso(-40 * MINUTE),
  expires_at: iso(200 * MINUTE),
  venue_id: VENUE_ID,
  spot_id: null,
  identity_mode: 'anonymous',
  identity_switches: 0,
  venue: { name: VENUE_NAME },
  spot: null,
  identity: { mode: 'anonymous' as const, switchUsed: false },
};

// The own profile (profile/get): its capsule for the identity toggle. The seat's identity rule
// (rule 12) reads the gender; no screen shows it.
const OWN_VIEW: ProfileView = {
  publicId: OWN_ID,
  displayName: 'Deniz',
  age: 24,
  bio: null,
  photoUrl: null,
  coverUrl: null,
  badges: [],
  capsuleNick: OWN_NICK,
  capsuleLook: OWN_LOOK,
  gender: 'female',
};

type Seat = { sid: string; name: string; look?: string; age?: number };

// The table's people in their order of arrival; the person first, its owner.
const SEATS: readonly Seat[] = [
  { sid: ME, name: OWN_NICK, look: OWN_LOOK },
  { sid: 'gorsel-oturum-elif', name: 'Elif', age: 23 },
  { sid: 'gorsel-oturum-mert', name: 'Mert', age: 25 },
  { sid: 'gorsel-oturum-nova', name: 'nova-kt31', look: 'c:mercan e:koyu' },
  { sid: 'gorsel-oturum-can', name: 'Can', age: 24 },
  { sid: 'gorsel-oturum-zeynep', name: 'Zeynep', age: 22 },
  { sid: 'gorsel-oturum-emre', name: 'Emre', age: 26 },
  { sid: 'gorsel-oturum-terra', name: 'terra-sd62', look: 'c:nane e:klasik' },
];

// The first `count` of them as table_people answers.
export function tablePeople(count: number): TablePerson[] {
  return SEATS.slice(0, count).map((s, i) => ({
    sessionId: s.sid,
    alias: s.name,
    look: s.look ?? null,
    profiled: !s.look,
    owner: i === 0,
    joinedAt: iso((-35 + i * 3) * MINUTE),
  }));
}

// The profiled others' profile ids (room_member_profiles), by table session id.
export function memberProfiles(count: number): ReadonlyMap<string, string> {
  return new Map(
    SEATS.slice(1, count).flatMap((s) => (s.look ? [] : [[s.sid, `gorsel-p-${s.name}`] as const])),
  );
}

// The own profile and the profiled people's (their letter, their age). Under the account the
// test build may be signed in with as well as under none: the check-in and the own profile are
// read by the account's id.
export function seedPeople(c: QueryClient, count: number) {
  const userId = useSessionStore.getState().session?.user.id;
  c.setQueryData(activeTableQueryKey(userId), CHECK_IN);
  c.setQueryData(['profile', userId], {
    public_id: OWN_ID,
    display_name: OWN_VIEW.displayName,
    bio: null,
    default_participation: 'anonymous',
  });
  c.setQueryData(profileViewKeys.view(OWN_ID), OWN_VIEW);
  for (const s of SEATS.slice(1, count)) {
    if (s.look) continue;
    const view: ProfileView = {
      publicId: `gorsel-p-${s.name}`,
      displayName: s.name,
      age: s.age ?? null,
      bio: null,
      photoUrl: null,
      coverUrl: null,
      badges: [],
    };
    c.setQueryData(profileViewKeys.view(view.publicId), view);
  }
}
