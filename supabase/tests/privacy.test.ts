// G-02 (docs/decisions/karar-belgesi.md, docs/decisions/gizlilik-testleri.md): one sweep over
// everything a phone can see. Four accounts live one evening at the same venue: Ada sits with her
// profile and owns the table, Bora sits at it anonymously, Cem is at the venue but not at the
// table, Deniz is signed in elsewhere. Every Edge Function answer each of them gets, every row and
// read RPC the client roles can reach, and every Realtime payload on the channels they may join is
// searched for what rules 4, 9, 11 and 12 keep back: another account's id, phone, birth date,
// gender, an anonymous person's real name and profile id, the profiled person's nick, and any
// profile id outside the table it went to while the table lasted. The per-feature tests say what
// each answer holds; this one says that nothing else leaks next to it.
import { randomUUID } from 'node:crypto';

import type { RealtimeChannel } from '@supabase/supabase-js';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { GENDERS } from '../functions/_shared/pure/gender.ts';
import { sessionChannel, venueChannel } from '../functions/_shared/pure/rooms.ts';
import { venueChatChannel } from '../functions/_shared/pure/venueChat.ts';
import { deleteFixtureVenues, insertFixtureVenues } from './fixtures/venues.ts';
import { onboarded, setTestPhoto } from './helpers.ts';
import { type Client, deleteUserByPhone, invoke, sql, userIdOf } from './local.ts';
import { backdate, checkIn, FIXTURE_VENUE, TABLE_PHONES } from './people.ts';

let venue: Record<string, string> = {};

beforeAll(async () => {
  await deleteFixtureVenues(sql);
  venue = await insertFixtureVenues(sql);
});

afterEach(async () => {
  for (const phone of TABLE_PHONES.slice(0, 4)) await deleteUserByPhone(phone);
});

afterAll(async () => {
  await deleteFixtureVenues(sql);
  await sql.end();
});

type Name = 'ada' | 'bora' | 'cem' | 'deniz';

type Account = {
  name: Name;
  client: Client;
  userId: string;
  publicId: string;
  nick: string;
  displayName: string;
  phoneDigits: string;
  birthDate: string;
  sessionId: string | null;
};

const PEOPLE: { name: Name; displayName: string; birthDate: string; gender: string }[] = [
  { name: 'ada', displayName: 'Ada Profilli', birthDate: '1990-02-03', gender: 'female' },
  { name: 'bora', displayName: 'Bora Gizli', birthDate: '1991-04-05', gender: 'male' },
  { name: 'cem', displayName: 'Cem Gizli', birthDate: '1992-06-07', gender: 'unspecified' },
  { name: 'deniz', displayName: 'Deniz Uzak', birthDate: '1993-08-09', gender: 'female' },
];

async function signUp(n: number): Promise<Account> {
  const p = PEOPLE[n];
  const phone = TABLE_PHONES[n];
  if (!p || !phone) throw new Error(`no person ${n}`);
  const client = await onboarded(phone, {
    displayName: p.displayName,
    birthDate: p.birthDate,
    gender: p.gender as (typeof GENDERS)[number],
  });
  const userId = await userIdOf(client);
  const [row] = await sql<{ public_id: string; capsule_nick: string }[]>`
    select public_id, capsule_nick from public.profiles where id = ${userId}
  `;
  if (!row?.capsule_nick) throw new Error('no nick');
  return {
    name: p.name,
    client,
    userId,
    publicId: row.public_id,
    nick: row.capsule_nick,
    displayName: p.displayName,
    phoneDigits: phone.slice(3),
    birthDate: p.birthDate,
    sessionId: null,
  };
}

// What may reach a viewer besides what is always kept back: the profile ids and the names of
// people who never sit with their profile it is owed now.
type Owed = Partial<Record<Name, { ids?: Name[]; names?: Name[] }>>;

// One thing a viewer saw: where from, and its text.
type Seen = { viewer: Name; where: string; text: string };

const GENDER_KEYS = /"(gender|birth_date|birthDate|phone|user_id|userId|other_user_id)"\s*:/;

// Everything in `seen` that another account must not have shown the viewer.
function leaks(all: Account[], seen: Seen[], owed: Owed): string[] {
  const found: string[] = [];
  for (const s of seen) {
    const say = (what: string) => found.push(`${s.viewer} ← ${s.where}: ${what}`);
    const own = all.find((a) => a.name === s.viewer);
    if (!own) throw new Error(`unknown viewer ${s.viewer}`);
    for (const other of all) {
      if (other.name === s.viewer) continue;
      if (s.text.includes(other.userId)) say(`${other.name}'s account id`);
      if (s.text.includes(other.phoneDigits)) say(`${other.name}'s phone`);
      if (s.text.includes(other.birthDate)) say(`${other.name}'s birth date`);
      // Ada sits and writes with her profile: her nick names her anonymous self.
      if (other.name === 'ada' && s.text.includes(other.nick)) say("ada's nick");
      // Bora, Cem and Deniz never sit or write with their profile: their name would undo the
      // nick. The one road that names them is a feed reaction, to the post's owner (3 Aralık).
      const owedNames = owed[s.viewer]?.names ?? [];
      if (other.name !== 'ada' && s.text.includes(other.displayName)) {
        if (!owedNames.includes(other.name)) say(`${other.name}'s name`);
      }
      const owedIds = owed[s.viewer]?.ids ?? [];
      if (s.text.includes(other.publicId) && !owedIds.includes(other.name)) {
        say(`${other.name}'s profile id`);
      }
    }
    // Rule 12 and rule 11: no answer carries a gender or a birth date as a field, not even one's own.
    const key = GENDER_KEYS.exec(s.text);
    if (key && !(key[1] === 'user_id' && onlyOwn(s.text, own.userId))) say(`field ${key[1]}`);
    for (const g of GENDERS) if (s.text.includes(`"${g}"`)) say(`gender value ${g}`);
  }
  return found;
}

// A user_id column the viewer reads of its own rows (RLS keeps the rest away) is its own id.
function onlyOwn(text: string, ownId: string): boolean {
  const ids = [...text.matchAll(/"(?:user_id)"\s*:\s*"([0-9a-f-]{36})"/g)].map((m) => m[1]);
  return ids.every((id) => id === ownId);
}

// Every relation and read RPC the client roles reach (pinned in the second test below), read the
// way the app could: each relation's granted columns, each RPC with the table's and venue's ids.
async function readEverything(viewer: Account, roomId: string, venueId: string): Promise<Seen[]> {
  const seen: Seen[] = [];
  const columns = await sql<{ table_name: string; cols: string }[]>`
    select table_name, string_agg(column_name, ',' order by column_name) as cols
    from information_schema.column_privileges
    where table_schema = 'public' and grantee = 'authenticated' and privilege_type = 'SELECT'
    group by table_name order by table_name
  `;
  for (const { table_name, cols } of columns) {
    const { data, error } = await viewer.client
      .from(table_name as 'rooms')
      .select(cols)
      .limit(500);
    expect(error, `${table_name}: ${error?.message}`).toBeNull();
    seen.push({ viewer: viewer.name, where: `table ${table_name}`, text: JSON.stringify(data) });
  }
  const rpcs: [string, Record<string, unknown>][] = [
    ['explore_venues', { event_days: 7 }],
    ['my_blocks', {}],
    ['my_history_friends', {}],
    ['my_incoming_requests', {}],
    ['my_sent_requests', {}],
    ['my_sent_venue_chat_requests', {}],
    ['room_chat_extras', { target_room_id: roomId }],
    ['room_exit_removed', { target_room_id: roomId }],
    ['room_member_profiles', { target_room_id: roomId }],
    ['table_people', { target_room_id: roomId }],
    ['table_vote_counts', { target_room_id: roomId }],
    ['venue_chat_page', { target_venue_id: venueId, before: null, page_size: 50 }],
    ['venue_tables', { target_venue_id: venueId }],
  ];
  for (const [fn, args] of rpcs) {
    const { data, error } = await viewer.client.rpc(fn as 'venue_tables', args as never);
    // A refusal is an answer too: its text is searched like the rest.
    seen.push({ viewer: viewer.name, where: `rpc ${fn}`, text: JSON.stringify({ data, error }) });
  }
  return seen;
}

// Listens to a channel for the rest of the test and keeps every payload, presence included.
async function listen(
  viewer: Account,
  topic: string,
  seen: Seen[],
  open: RealtimeChannel[],
): Promise<string> {
  const channel = viewer.client.channel(topic, { config: { private: true } });
  const keep = (what: string, payload: unknown) =>
    seen.push({
      viewer: viewer.name,
      where: `realtime ${topic} ${what}`,
      text: JSON.stringify(payload),
    });
  channel.on('broadcast', { event: '*' }, (msg) => keep('broadcast', msg));
  channel.on('presence', { event: 'sync' }, () => keep('presence', channel.presenceState()));
  const status = await new Promise<string>((resolve) => {
    const timer = setTimeout(() => resolve('TIMED_OUT'), 8000);
    channel.subscribe((s) => {
      if (s === 'SUBSCRIBED' || s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') {
        clearTimeout(timer);
        resolve(s);
      }
    });
  });
  if (status === 'SUBSCRIBED') open.push(channel);
  else await viewer.client.removeChannel(channel);
  return status;
}

describe('privacy sweep (G-02)', { timeout: 240_000 }, () => {
  it('lets no answer, readable row or Realtime payload carry what the rules keep back', async () => {
    const all: Account[] = [];
    for (let n = 0; n < PEOPLE.length; n++) all.push(await signUp(n));
    const [ada, bora, cem, deniz] = all as [Account, Account, Account, Account];
    const venueId = venue[FIXTURE_VENUE];
    if (!venueId) throw new Error('no venue');

    const seen: Seen[] = [];
    const call = async (who: Account, fn: string, body: Record<string, unknown>) => {
      const res = await invoke(who.client, fn, body);
      const action = typeof body.action === 'string' ? body.action : '';
      seen.push({ viewer: who.name, where: `${fn}/${action}`, text: JSON.stringify(res.body) });
      return res;
    };
    const ok = async (who: Account, fn: string, body: Record<string, unknown>) => {
      const res = await call(who, fn, body);
      expect(
        res.status,
        `${who.name} ${fn}/${String(body.action)}: ${JSON.stringify(res.body)}`,
      ).toBe(200);
      return res.body as Record<string, unknown>;
    };

    // Ada checks in with her profile (a photo, set-identity); Bora and Cem stay anonymous.
    await setTestPhoto(ada.client);
    for (const p of [ada, bora, cem]) p.sessionId = await checkIn(p.client, venue);
    await ok(ada, 'checkin', { action: 'set-identity', anonymous: false });

    const open: RealtimeChannel[] = [];
    try {
      for (const p of [ada, bora, cem]) {
        expect(await listen(p, venueChannel(venueId), seen, open)).toBe('SUBSCRIBED');
        expect(await listen(p, venueChatChannel(venueId), seen, open)).toBe('SUBSCRIBED');
        expect(await listen(p, sessionChannel(p.sessionId ?? ''), seen, open)).toBe('SUBSCRIBED');
      }

      // The table: in the lobby, Bora asks, Ada reads the request and lets him in.
      const { roomId } = (await ok(ada, 'rooms', { action: 'create' })) as { roomId: string };
      const { requestId } = (await ok(bora, 'rooms', { action: 'request-join', roomId })) as {
        requestId: string;
      };
      await call(ada, 'rooms', { action: 'request-profile', requestId });
      await ok(ada, 'rooms', { action: 'respond', requestId, accept: true });
      // The room's channels open to the people at the table only once they sit.
      for (const p of [ada, bora]) {
        for (const kind of ['room', 'messages', 'game', 'presence']) {
          expect(await listen(p, `${kind}:${roomId}`, seen, open)).toBe('SUBSCRIBED');
        }
      }

      // Both write at the table and in the venue chat, Ada in the feed (a feed post is always
      // profiled, so Bora and Cem only read it and react); each reads them back.
      await ok(ada, 'chat', { action: 'send', roomId, body: 'Merhaba masa' });
      await ok(bora, 'chat', { action: 'send', roomId, body: 'Selam' });
      const adaLine = (await ok(ada, 'venue-chat', {
        action: 'send',
        venueId,
        body: 'Profilimle yazıyorum',
        identity: 'profiled',
        clientId: randomUUID(),
      })) as { messageId: string };
      const boraLine = (await ok(bora, 'venue-chat', {
        action: 'send',
        venueId,
        body: 'Gizli yazıyorum',
        identity: 'anonymous',
        clientId: randomUUID(),
      })) as { messageId: string };
      const { postId } = (await ok(ada, 'venue-feed', {
        action: 'post',
        venueId,
        body: 'Akışa bir not',
      })) as { postId: string };
      await ok(cem, 'venue-feed', { action: 'like', postId });

      for (const p of [ada, bora, cem]) {
        await call(p, 'venue-chat', { action: 'page', venueId });
        await call(p, 'venue-feed', { action: 'page', venueId });
        await call(p, 'venue-feed', { action: 'replies', postId });
        await call(p, 'profile', { action: 'get', venueChatMessageId: adaLine.messageId });
        await call(p, 'profile', { action: 'get', venueChatMessageId: boraLine.messageId });
        await call(p, 'profile', { action: 'get', venuePostId: postId });
      }
      await call(ada, 'venue-feed', { action: 'reactions', postId });
      // Deniz is not at the venue: everything asked of it answers as for a stranger.
      await call(deniz, 'venue-chat', { action: 'page', venueId });
      await call(deniz, 'venue-feed', { action: 'page', venueId });
      await call(deniz, 'profile', { action: 'get', venueChatMessageId: adaLine.messageId });
      await call(deniz, 'profile', { action: 'get', venuePostId: postId });
      await call(deniz, 'profile', { action: 'get', publicId: bora.publicId });

      // While the table lasts, Ada's profile id goes to the people at it (Bora), and only there.
      // Cem's like names him to Ada, the post's owner, in its reactions list (docs/SPEC_V4.md §4.Y).
      const during: Owed = { bora: { ids: ['ada'] }, ada: { names: ['cem'] } };
      for (const p of all) seen.push(...(await readEverything(p, roomId, venueId)));
      // The sweep is not empty: the channels carried broadcasts, and a planted leak is caught.
      const heard = seen.filter(
        (x) => x.where.startsWith('realtime') && x.where.endsWith('broadcast'),
      );
      expect(heard.length).toBeGreaterThan(0);
      const planted: Seen[] = [
        {
          viewer: 'cem',
          where: 'probe',
          text: JSON.stringify({ id: bora.userId, gender: 'male' }),
        },
        { viewer: 'deniz', where: 'probe', text: JSON.stringify({ p: ada.publicId, n: ada.nick }) },
      ];
      expect(leaks(all, planted, during)).toEqual([
        "cem ← probe: bora's account id",
        'cem ← probe: field gender',
        'cem ← probe: gender value male',
        "deniz ← probe: ada's nick",
        "deniz ← probe: ada's profile id",
      ]);
      expect(leaks(all, seen, during)).toEqual([]);
      seen.length = 0;

      // The table ends after the 3-minute pair rule; the history, the one-sided "Arkadaş ekle"
      // and every list are read again. Nobody is owed a profile id now.
      await backdate(roomId, 5);
      await ok(ada, 'rooms', { action: 'end' });
      const [history] = await sql<{ id: string }[]>`
        select id from public.play_history where user_id = ${bora.userId} and room_id = ${roomId}
      `;
      if (!history) throw new Error('no history row');
      await call(bora, 'friends', { action: 'add-from-room', historyId: history.id });
      await call(bora, 'friends', { action: 'request', venueChatMessageId: adaLine.messageId });
      for (const p of all) {
        for (const action of ['list', 'incoming', 'sent', 'notifications']) {
          await call(p, 'friends', { action });
        }
        await call(p, 'venue-feed', { action: 'mine' });
      }
      for (const p of all) seen.push(...(await readEverything(p, roomId, venueId)));
      // Bora's request from the venue chat opens his name to Ada, its receiver (rule 4).
      expect(leaks(all, seen, { ada: { names: ['cem', 'bora'] } })).toEqual([]);
    } finally {
      for (const channel of open) await channel.unsubscribe();
    }
  });

  it('shows the blocked side the same before and after a block (rule 5, C+)', async () => {
    const all: Account[] = [];
    for (let n = 0; n < 2; n++) all.push(await signUp(n));
    const [ada, bora] = all as [Account, Account];
    const venueId = venue[FIXTURE_VENUE];
    if (!venueId) throw new Error('no venue');
    await setTestPhoto(ada.client);
    for (const p of all) p.sessionId = await checkIn(p.client, venue);
    expect(
      (await invoke(ada.client, 'checkin', { action: 'set-identity', anonymous: false })).status,
    ).toBe(200);

    const must = async (who: Account, fn: string, body: Record<string, unknown>) => {
      const res = await invoke(who.client, fn, body);
      expect(res.status, `${fn}/${String(body.action)}: ${JSON.stringify(res.body)}`).toBe(200);
      return res.body as Record<string, string>;
    };
    await must(ada, 'rooms', { action: 'create' });
    const adaLine = await must(ada, 'venue-chat', {
      action: 'send',
      venueId,
      body: 'Profilimle yazıyorum',
      identity: 'profiled',
    });
    const boraLine = await must(bora, 'venue-chat', {
      action: 'send',
      venueId,
      body: 'Gizli yazıyorum',
      identity: 'anonymous',
    });
    const post = await must(ada, 'venue-feed', { action: 'post', venueId, body: 'Akışa bir not' });
    await must(bora, 'venue-feed', { action: 'like', postId: post.postId });
    await must(bora, 'friends', { action: 'request', venueChatMessageId: adaLine.messageId });

    // Everything Bora reads of Ada's side; a signed photo link changes on every read.
    const view = async () => {
      const parts: unknown[] = [];
      parts.push(await invoke(bora.client, 'venue-chat', { action: 'page', venueId }));
      parts.push(await invoke(bora.client, 'venue-feed', { action: 'page', venueId }));
      parts.push(await invoke(bora.client, 'profile', { action: 'get', venuePostId: post.postId }));
      parts.push(
        await invoke(bora.client, 'profile', {
          action: 'get',
          venueChatMessageId: adaLine.messageId,
        }),
      );
      parts.push(await invoke(bora.client, 'friends', { action: 'sent' }));
      parts.push(await bora.client.rpc('venue_tables', { target_venue_id: venueId }));
      return JSON.stringify(parts).replace(/token=[^"&\\]+/g, 'token=…');
    };
    const before = await view();
    expect(before).toContain('Profilimle yazıyorum');

    // Ada blocks Bora's anonymous identity. Bora's view does not change: her messages, her post
    // and its profile, her table in the lobby and his request, still waiting.
    expect(
      await invoke(ada.client, 'safety', {
        action: 'block',
        venueChatMessageId: boraLine.messageId,
      }),
    ).toEqual({ status: 200, body: { ok: true } });
    expect(await view()).toEqual(before);
  });

  it('pins what the client roles can read: a new readable relation or RPC joins the sweep', async () => {
    const relations = await sql<{ name: string }[]>`
      select table_name as name from information_schema.column_privileges
      where table_schema = 'public' and grantee in ('anon', 'authenticated')
        and privilege_type = 'SELECT'
      group by table_name order by table_name
    `;
    expect(relations.map((r) => r.name)).toEqual([
      'blocks',
      'cards',
      'dm_thread_prefs',
      'game_events',
      'game_results',
      'join_requests',
      'messages',
      'my_join_requests',
      'play_history',
      'profiles',
      'rooms',
      'table_sessions',
      'universities',
      'venue_spots',
      'venues',
    ]);
    const rpcs = await sql<{ name: string }[]>`
      select p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and (has_function_privilege('authenticated', p.oid, 'execute')
          or has_function_privilege('anon', p.oid, 'execute'))
      order by 1
    `;
    // dm_messages_page is read between friends only; dm.test and dmManage.test sweep it.
    expect(rpcs.map((r) => r.name)).toEqual([
      'dm_messages_page',
      'explore_venues',
      'my_blocks',
      'my_history_friends',
      'my_incoming_requests',
      'my_sent_requests',
      'my_sent_venue_chat_requests',
      'remote_match_for',
      'room_chat_extras',
      'room_exit_removed',
      'room_member_profiles',
      'table_people',
      'table_vote_counts',
      'venue_buddy_lively',
      'venue_chat_page',
      'venue_tables',
      'venue_week_games',
    ]);
  });
});
