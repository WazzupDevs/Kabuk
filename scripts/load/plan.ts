// The load test's plan and verdict (scripts/load/run.ts, docs/decisions/yuk-testi.md): which
// account sits at which table, when each starts, and when a window of the run counts as broken.
// Pure, tested in plan.test.ts.

// Load accounts' numbers: +90 555 97 xxxxx. The test bots use +90 555 99 (private.test_bots), the
// local test numbers +90 555 000 00xx; no SMS ever goes to these (password sign-in).
export const LOAD_PHONE_PREFIX = '+9055597';
export const MAX_USERS = 2000;

export function loadPhone(index: number): string {
  if (!Number.isInteger(index) || index < 1 || index > MAX_USERS)
    throw new Error(`load account index ${index} is out of 1–${MAX_USERS}`);
  return `${LOAD_PHONE_PREFIX}${String(index).padStart(5, '0')}`;
}

export function isLoadPhone(phone: string | undefined): boolean {
  // Auth stores phones without the plus.
  const digits = (phone ?? '').replace(/^\+/, '');
  return /^9055597\d{5}$/.test(digits);
}

export type Config = {
  users: number;
  tableSize: number;
  rampSeconds: number;
  minutes: number;
  chatEverySeconds: number;
  stopErrorRate: number;
};

const int = (raw: string | undefined, fallback: number) => {
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`not a number: ${raw}`);
  return n;
};

// USERS (accounts, default 50), TABLE_SIZE (phones per table, 2–12, default 4), RAMP_SECONDS
// (all accounts arrive over this, default 120), MINUTES (how long each stays, default 5),
// CHAT_EVERY_SECONDS (one table chat message per person, default 20), STOP_ERROR_RATE (a window
// over it stops new arrivals, default 0.2).
export function readConfig(env: Record<string, string | undefined>): Config {
  const config: Config = {
    users: int(env.USERS, 50),
    tableSize: int(env.TABLE_SIZE, 4),
    rampSeconds: int(env.RAMP_SECONDS, 120),
    minutes: int(env.MINUTES, 5),
    chatEverySeconds: int(env.CHAT_EVERY_SECONDS, 20),
    stopErrorRate: int(env.STOP_ERROR_RATE, 0.2),
  };
  if (!Number.isInteger(config.users) || config.users < 2 || config.users > MAX_USERS)
    throw new Error(`USERS must be 2–${MAX_USERS}`);
  if (!Number.isInteger(config.tableSize) || config.tableSize < 2 || config.tableSize > 12)
    throw new Error('TABLE_SIZE must be 2–12 (MAX_TABLE_PHONES)');
  if (config.rampSeconds < 0) throw new Error('RAMP_SECONDS must be 0 or more');
  if (config.minutes <= 0) throw new Error('MINUTES must be more than 0');
  // chat_send allows one message a second per person.
  if (config.chatEverySeconds < 2) throw new Error('CHAT_EVERY_SECONDS must be 2 or more');
  if (config.stopErrorRate <= 0 || config.stopErrorRate > 1)
    throw new Error('STOP_ERROR_RATE must be in (0, 1]');
  return config;
}

// Tables of tableSize in account order; the first of each is its owner. A remainder of one joins
// the previous table (a table of one would play nothing), up to 12 phones.
export function groupTables(users: number, tableSize: number): number[][] {
  const tables: number[][] = [];
  for (let i = 1; i <= users; i += tableSize) {
    const table: number[] = [];
    for (let j = i; j < Math.min(i + tableSize, users + 1); j += 1) table.push(j);
    tables.push(table);
  }
  const last = tables[tables.length - 1];
  const previous = tables[tables.length - 2];
  if (last && previous && last.length === 1 && previous.length < 12) {
    previous.push(...last);
    tables.pop();
  }
  return tables;
}

// When each table starts, in ms from the run's start: spread evenly over the ramp, so the number
// of people at the venue climbs steadily (a table arrives together, like friends).
export function startTimes(tables: number, rampSeconds: number): number[] {
  if (tables <= 1) return [0];
  const step = (rampSeconds * 1000) / (tables - 1);
  return Array.from({ length: tables }, (_, i) => Math.round(i * step));
}

export type Window = { calls: number; errors: number };

// A window breaks when enough calls failed; too few calls say nothing.
export function windowBroken(window: Window, stopErrorRate: number, minCalls = 20): boolean {
  return window.calls >= minCalls && window.errors / window.calls > stopErrorRate;
}
