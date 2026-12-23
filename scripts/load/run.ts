// Load test (docs/decisions/yuk-testi.md): many accounts spend an evening at one venue the way the
// app does, and the run reports where the server starts to break. Each account is one phone: its
// own client and Realtime connection, check-in, the lobby and its own session channel, a table
// (the owner opens it, the others ask to sit and are accepted), the table's channels (Postgres
// Changes on rooms and messages, presence), the room check the app makes, and table chat. At the
// end everyone leaves.
//
// Local stack or the hosted dev project only; never the pilot. The accounts are load accounts
// (+90 555 97 xxxxx, plan.ts) made with the Auth admin API and signed in with a password that is
// new on every run, so no SMS is sent and no code is kept. That needs SUPABASE_SECRET_KEY in the
// shell (as `pnpm admin:*`; never in a file); locally it is read from `supabase status`.
//
//   pnpm load                    # run (USERS, TABLE_SIZE, RAMP_SECONDS, MINUTES, … in plan.ts)
//   pnpm load cleanup            # delete every load account, as "Hesabımı sil" does
//
// Dev project: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY and VENUE (Keşfet's
// name). Optional OUT (a JSON report file).

import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';

import {
  createClient,
  FunctionsHttpError,
  type RealtimeChannel,
  type SupabaseClient,
} from '@supabase/supabase-js';

import { APP_BUILD_HEADER } from '../../supabase/functions/_shared/pure/appVersion.ts';
import {
  CURRENT_KVKK_VERSION,
  CURRENT_LOCATION_CONSENT_VERSION,
  CURRENT_TERMS_VERSION,
} from '../../supabase/functions/_shared/pure/consent.ts';
import type { Database } from '../../supabase/functions/_shared/pure/database.ts';
import { isDevProjectUrl, isLocalUrl } from '../../supabase/functions/_shared/pure/devProject.ts';
import {
  BROADCAST,
  inboxChannel,
  lobbyReadDelay,
  messagesChannel,
  ROOM_CHECK_SECONDS,
  sessionChannel,
  venueChannel,
} from '../../supabase/functions/_shared/pure/rooms.ts';
import { deleteAccount } from '../admin/account.ts';
import { markdownTable } from '../latency/stats.ts';
import {
  groupTables,
  isLoadPhone,
  loadPhone,
  readConfig,
  startTimes,
  windowBroken,
  type Window,
} from './plan.ts';

const LOCAL_PUBLISHABLE_KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
const WINDOW_MS = 30_000;

type Json = Record<string, unknown>;

const url = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const isLocal = isLocalUrl(url);
if (!isLocal && !isDevProjectUrl(url)) {
  console.error(`load: refusing ${url}; only the local stack and the dev project are allowed.`);
  process.exit(1);
}

function localStatus(name: string): string | undefined {
  const out = execSync('pnpm -s supabase status -o env', { encoding: 'utf8' });
  return new RegExp(`^${name}="?(.*?)"?$`, 'm').exec(out)?.[1];
}

const publishableKey =
  process.env.SUPABASE_PUBLISHABLE_KEY ?? (isLocal ? LOCAL_PUBLISHABLE_KEY : undefined);
const secretKey = process.env.SUPABASE_SECRET_KEY ?? (isLocal ? localStatus('SECRET_KEY') : '');
if (!publishableKey || !secretKey) {
  console.error('load: the dev project needs SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY.');
  process.exit(1);
}
const admin = createClient<Database>(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const now = () => performance.now();
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const jitter = (ms: number) => ms * (0.75 + Math.random() * 0.5);

// ---- Measurements ----------------------------------------------------------------------------

const t0 = Date.now();
const samples = new Map<string, number[]>();
const errors = new Map<string, number>();
const windows: (Window & { people: number; sockets: number })[] = [];
let people = 0;
let sockets = 0;
let peakSockets = 0;

function windowNow() {
  const i = Math.floor((Date.now() - t0) / WINDOW_MS);
  while (windows.length <= i) windows.push({ calls: 0, errors: 0, people, sockets });
  const w = windows[i];
  if (!w) throw new Error('no window');
  w.people = Math.max(w.people, people);
  w.sockets = Math.max(w.sockets, sockets);
  return w;
}

function sample(step: string, ms: number) {
  samples.set(step, [...(samples.get(step) ?? []), ms]);
}

function fail(step: string, err: unknown) {
  const code = /"code":"([a-z_]+)"/.exec(String(err))?.[1] ?? /\b(\d{3})\b/.exec(String(err))?.[1];
  const key = `${step}: ${code ?? String(err).slice(0, 60)}`;
  errors.set(key, (errors.get(key) ?? 0) + 1);
}

async function timed<T>(step: string, work: () => Promise<T>): Promise<T> {
  const start = now();
  const w = windowNow();
  w.calls += 1;
  try {
    const result = await work();
    sample(step, now() - start);
    return result;
  } catch (err) {
    w.errors += 1;
    fail(step, err);
    throw err;
  }
}

// ---- One phone -------------------------------------------------------------------------------

type Phone = {
  index: number;
  client: SupabaseClient<Database>;
  userId: string;
  sessionId: string;
  roomId: string | null;
  channels: RealtimeChannel[];
};

async function call(phone: Pick<Phone, 'client'>, fn: string, body: Json): Promise<Json> {
  return timed(`${fn}/${String(body.action)}`, async () => {
    const { data, error } = await phone.client.functions.invoke(fn, { body });
    if (error instanceof FunctionsHttpError) {
      const text = await (error.context as Response).text();
      throw new Error(`${fn}/${String(body.action)} ${error.context.status}: ${text}`);
    }
    if (error) throw error;
    return (data ?? {}) as Json;
  });
}

async function query<T>(step: string, run: () => PromiseLike<{ data: T; error: unknown }>) {
  return timed(step, async () => {
    const { data, error } = await run();
    if (error) throw new Error(JSON.stringify(error));
    return data;
  });
}

// Subscribes like lib/realtime.ts: a private channel; measures the time to SUBSCRIBED.
function subscribe(phone: Phone, channel: RealtimeChannel, step: string): Promise<void> {
  const start = now();
  phone.channels.push(channel);
  return new Promise((resolve) => {
    let settled = false;
    channel.subscribe((status) => {
      if (settled) return;
      if (status === 'SUBSCRIBED') {
        settled = true;
        windowNow().calls += 1;
        sample(`realtime ${step}`, now() - start);
        resolve();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        settled = true;
        const w = windowNow();
        w.calls += 1;
        w.errors += 1;
        fail(`realtime ${step}`, status);
        resolve();
      }
    });
  });
}

async function signIn(index: number, password: string): Promise<Phone> {
  const client = createClient<Database>(url, publishableKey ?? '', {
    auth: { persistSession: false, autoRefreshToken: true },
    global: { headers: { [APP_BUILD_HEADER]: process.env.APP_BUILD ?? '1000000' } },
  });
  const signedIn = await timed('auth/password', async () => {
    const res = await client.auth.signInWithPassword({ phone: loadPhone(index), password });
    if (res.error) throw res.error;
    return res.data;
  });
  const phone: Phone = {
    index,
    client,
    userId: signedIn.user.id,
    sessionId: '',
    roomId: null,
    channels: [],
  };
  await call(phone, 'account', {
    action: 'complete-onboarding',
    termsVersion: CURRENT_TERMS_VERSION,
    kvkkVersion: CURRENT_KVKK_VERSION,
    displayName: `Yuk ${index}`,
    birthDate: '1998-04-12',
    gender: 'female',
  });
  // One WebSocket per phone, as the app has.
  sockets += 1;
  peakSockets = Math.max(peakSockets, sockets);
  await subscribe(
    phone,
    client.channel(inboxChannel(phone.userId), { config: { private: true } }),
    'inbox',
  );
  return phone;
}

type Venue = { venue_id: string; name: string; lat: number; lng: number; spotId: string | null };

async function findVenue(phone: Phone): Promise<Venue> {
  const venues = (await query('rpc/explore_venues', () =>
    phone.client.rpc('explore_venues', {}),
  )) as unknown as Omit<Venue, 'spotId'>[];
  const wanted = process.env.VENUE;
  const venue = wanted ? venues.find((v) => v.venue_id === wanted || v.name === wanted) : venues[0];
  if (!venue) throw new Error(`venue "${wanted ?? ''}" not found among the active venues`);
  const spots = await query('venue_spots', () =>
    phone.client
      .from('venue_spots')
      .select('id')
      .eq('venue_id', venue.venue_id)
      .eq('is_active', true)
      .order('sort')
      .limit(1),
  );
  return { ...venue, spotId: spots?.[0]?.id ?? null };
}

async function checkIn(phone: Phone, venue: Venue): Promise<void> {
  const res = await call(phone, 'checkin', {
    action: 'check-in',
    venueId: venue.venue_id,
    lat: venue.lat,
    lng: venue.lng,
    accuracyM: 10,
    locationConsentVersion: CURRENT_LOCATION_CONSENT_VERSION,
    ...(venue.spotId ? { spotId: venue.spotId } : {}),
  });
  phone.sessionId = String(res.sessionId);
  people += 1;
  // The lobby, paced as Mekan does (lobbyReadDelay): a phone at its table has Mekan off screen
  // and does not read; one on Mekan reads after the random wait, changes heard meanwhile share it.
  let lobbyTimer: ReturnType<typeof setTimeout> | null = null;
  let lobbyReadAt: number | null = null;
  const lobby = phone.client
    .channel(venueChannel(venue.venue_id), { config: { private: true } })
    .on('broadcast', { event: BROADCAST.lobbyChanged }, () => {
      if (phone.roomId !== null || lobbyTimer) return;
      lobbyTimer = setTimeout(
        () => {
          lobbyTimer = null;
          lobbyReadAt = Date.now();
          void query('rpc/venue_tables', () =>
            phone.client.rpc('venue_tables', { target_venue_id: venue.venue_id }),
          ).catch(() => {});
        },
        lobbyReadDelay(Date.now(), lobbyReadAt, Math.random()),
      );
    });
  await subscribe(phone, lobby, 'venue');
  await subscribe(
    phone,
    phone.client.channel(sessionChannel(phone.sessionId), { config: { private: true } }),
    'session',
  );
}

// Message delivery: the sender notes its token; the first other phone that hears it measures.
const sentAt = new Map<string, number>();
const heard = new Map<string, number>();

async function joinTableChannels(phone: Phone, roomId: string): Promise<void> {
  phone.roomId = roomId;
  const room = phone.client
    .channel(`room:${roomId}`, { config: { private: true } })
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
      () => {},
    );
  const messages = phone.client
    .channel(messagesChannel(roomId), { config: { private: true } })
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages', filter: `room_id=eq.${roomId}` },
      (payload: { new?: { body?: string } }) => {
        const token = /#(\S+)$/.exec(payload.new?.body ?? '')?.[1];
        const at = token ? sentAt.get(token) : undefined;
        if (token && at !== undefined) {
          const n = (heard.get(token) ?? 0) + 1;
          heard.set(token, n);
          if (n === 1) sample('mesaj ulaşma (gönder → ilk telefon)', now() - at);
        }
        // The app reads the page again on every new message.
        void query('messages (sayfa)', () =>
          phone.client
            .from('messages')
            .select('id, body, created_at')
            .eq('room_id', roomId)
            .order('created_at', { ascending: false })
            .limit(50),
        ).catch(() => {});
      },
    );
  const presence = phone.client.channel(`presence:${roomId}`, {
    config: { private: true, presence: { key: phone.sessionId } },
  });
  await Promise.all([
    subscribe(phone, room, 'room'),
    subscribe(phone, messages, 'messages'),
    subscribe(phone, presence, 'presence').then(() => presence.track({})),
  ]);
}

async function acceptAll(owner: Phone, roomId: string, expected: number): Promise<void> {
  let accepted = 0;
  const until = Date.now() + 60_000;
  while (accepted < expected && Date.now() < until) {
    const waiting = await query('join_requests', () =>
      owner.client
        .from('join_requests')
        .select('id')
        .eq('room_id', roomId)
        .eq('status', 'pending')
        .gt('expires_at', new Date().toISOString())
        .order('created_at'),
    ).catch(() => []);
    for (const request of waiting ?? []) {
      await call(owner, 'rooms', { action: 'respond', requestId: request.id, accept: true })
        .then(() => (accepted += 1))
        .catch(() => {});
    }
    if (accepted < expected) await sleep(1000);
  }
}

// ---- One table -------------------------------------------------------------------------------

let stopArrivals = false;

async function runTable(indexes: number[], password: string, venue: Venue, minutes: number) {
  const arrived = await Promise.allSettled(
    indexes.map(async (i) => {
      const phone = await signIn(i, password);
      await checkIn(phone, venue);
      return phone;
    }),
  );
  const phones = arrived.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  const [owner, ...guests] = phones;
  if (!owner) return;
  try {
    const { roomId } = (await call(owner, 'rooms', { action: 'create', open: true })) as {
      roomId: string;
    };
    await joinTableChannels(owner, roomId);
    const requests = Promise.allSettled(
      guests.map((g) => call(g, 'rooms', { action: 'request-join', roomId })),
    );
    await acceptAll(owner, roomId, guests.length);
    await requests;
    await Promise.allSettled(guests.map((g) => joinTableChannels(g, roomId)));
  } catch {
    // The table failed to form; its phones still leave below.
  }

  const seated = phones.filter((p) => p.roomId !== null);
  const until = Date.now() + minutes * 60_000;
  await Promise.allSettled(seated.map((phone) => evening(phone, until)));
  await Promise.allSettled(guests.map((g) => g.roomId && leaveTable(g)));
  if (owner.roomId) await call(owner, 'rooms', { action: 'end' }).catch(() => {});
  await Promise.allSettled(phones.map(leaveVenue));
}

async function evening(phone: Phone, until: number) {
  const roomId = phone.roomId;
  if (!roomId) return;
  const chatEvery = readConfig(process.env).chatEverySeconds * 1000;
  let nextChat = Date.now() + jitter(chatEvery);
  let nextCheck = Date.now() + ROOM_CHECK_SECONDS * 1000;
  while (Date.now() < until) {
    if (Date.now() >= nextCheck) {
      nextCheck = Date.now() + ROOM_CHECK_SECONDS * 1000;
      await query('rooms (durum)', () =>
        phone.client.from('rooms').select('id, status, owner_session_id').eq('id', roomId),
      ).catch(() => {});
    }
    if (Date.now() >= nextChat) {
      nextChat = Date.now() + jitter(chatEvery);
      const token = randomUUID().slice(0, 8);
      sentAt.set(token, now());
      await call(phone, 'chat', { action: 'send', roomId, body: `yük testi #${token}` }).catch(
        () => {},
      );
    }
    await sleep(250);
  }
}

async function leaveTable(phone: Phone) {
  await call(phone, 'rooms', { action: 'leave', roomId: phone.roomId }).catch(() => {});
}

async function leaveVenue(phone: Phone) {
  await call(phone, 'checkin', { action: 'leave' }).catch(() => {});
  await phone.client.removeAllChannels();
  people -= 1;
  sockets -= 1;
}

// ---- Accounts --------------------------------------------------------------------------------

async function loadAccounts(): Promise<Map<string, string>> {
  const byPhone = new Map<string, string>();
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const u of data.users) if (isLoadPhone(u.phone)) byPhone.set(u.phone ?? '', u.id);
    if (data.users.length < 1000) return byPhone;
  }
}

// Every account exists, signed in by this run's new password only.
async function prepare(users: number, password: string) {
  const existing = await loadAccounts();
  for (let i = 1; i <= users; i += 1) {
    const phone = loadPhone(i);
    const id = existing.get(phone.slice(1));
    let account = id;
    if (!account) {
      const made = await admin.auth.admin.createUser({ phone, phone_confirm: true });
      if (made.error) throw new Error(`${phone}: ${made.error.message}`);
      account = made.data.user.id;
    }
    // Set after the number is confirmed: confirming drops any password (private.guard_auth_user).
    const res = await admin.auth.admin.updateUserById(account, { password });
    if (res.error) throw new Error(`${phone}: ${res.error.message}`);
  }
}

async function cleanup() {
  const accounts = await loadAccounts();
  for (const [phone, id] of accounts) {
    await deleteAccount(admin, id);
    console.log(`deleted +${phone}`);
  }
  console.log(`${accounts.size} load accounts deleted on ${url}`);
}

// ---- Run -------------------------------------------------------------------------------------

function report(config: ReturnType<typeof readConfig>, brokeAt: number | null) {
  const stepOrder = [...samples.keys()].sort();
  const lines = [
    `# Yük testi — ${new Date(t0).toISOString()}`,
    '',
    `Hedef: ${url} · ${config.users} hesap, masa başına ${config.tableSize}, ` +
      `${config.rampSeconds} sn'de geliş, ${config.minutes} dk kalış, ` +
      `${config.chatEverySeconds} sn'de bir masa mesajı`,
    `En yüksek eşzamanlı Realtime bağlantısı: ${peakSockets}`,
    brokeAt === null
      ? 'Kırılma yok: hiçbir 30 sn diliminde hata oranı sınırı geçmedi.'
      : `Kırılma: ${brokeAt}. sn civarında, o an mekanda ${windows[Math.floor(brokeAt / 30)]?.people ?? '?'} kişi.`,
    '',
    '## Gecikme (ms)',
    markdownTable(stepOrder.map((step) => ({ step, samples: samples.get(step) ?? [] }))),
    '',
    '## 30 sn dilimleri',
    '| Sn | Mekanda | Bağlantı | Çağrı | Hata | Hata % |',
    '| ---: | ---: | ---: | ---: | ---: | ---: |',
    ...windows.map(
      (w, i) =>
        `| ${i * 30} | ${w.people} | ${w.sockets} | ${w.calls} | ${w.errors} | ` +
        `${w.calls ? ((100 * w.errors) / w.calls).toFixed(1) : '0.0'} |`,
    ),
    '',
    '## Hatalar',
    errors.size === 0
      ? 'Yok.'
      : [...errors.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([k, n]) => `- ${k} × ${n}`)
          .join('\n'),
  ];
  return lines.join('\n');
}

async function run() {
  const config = readConfig(process.env);
  const password = `${randomUUID()}Aa1!`;
  console.log(`load: preparing ${config.users} accounts on ${url}`);
  await prepare(config.users, password);

  const scout = await signIn(1, password);
  const venue = await findVenue(scout);
  await scout.client.removeAllChannels();
  sockets -= 1;
  console.log(
    `load: venue ${venue.name}; ${config.users} phones arrive over ${config.rampSeconds} s`,
  );

  let brokeAt: number | null = null;
  const watch = setInterval(() => {
    const i = Math.floor((Date.now() - t0) / WINDOW_MS) - 1;
    const w = windows[i];
    if (w && brokeAt === null && windowBroken(w, config.stopErrorRate)) {
      brokeAt = i * 30;
      stopArrivals = true;
      console.log(`load: window at ${brokeAt}s broke (${w.errors}/${w.calls}); no new arrivals`);
    }
    console.log(
      `load: ${Math.round((Date.now() - t0) / 1000)}s · mekanda ${people} · bağlantı ${sockets}`,
    );
  }, 10_000);

  const tables = groupTables(config.users, config.tableSize);
  const starts = startTimes(tables.length, config.rampSeconds);
  const t1 = Date.now();
  await Promise.allSettled(
    tables.map(async (table, i) => {
      await sleep((starts[i] ?? 0) - (Date.now() - t1));
      if (stopArrivals) return;
      await runTable(table, password, venue, config.minutes);
    }),
  );
  clearInterval(watch);

  const text = report(config, brokeAt);
  console.log(`\n${text}`);
  if (process.env.OUT) {
    writeFileSync(
      process.env.OUT,
      JSON.stringify(
        { config, brokeAt, peakSockets, windows, errors: Object.fromEntries(errors), report: text },
        null,
        2,
      ),
    );
  }
  process.exit(0);
}

const command = process.argv[2] ?? 'run';
(command === 'cleanup' ? cleanup() : run()).catch((err: unknown) => {
  console.error(`load: ${String(err)}`);
  process.exit(1);
});
