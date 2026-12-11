import { describe, expect, it } from 'vitest';

import {
  applicationsQuery,
  parseApplications,
  parseUsageArgs,
  type UsageCounts,
  type UsageStats,
  usageReport,
  wranglerError,
} from './usage.ts';

const counts = (over: Partial<UsageCounts> = {}): UsageCounts => ({
  new_accounts: 0,
  active: 0,
  checkins: 0,
  checkin_people: 0,
  tables: 0,
  games: 0,
  ...over,
});

const stats: UsageStats = {
  generated_at: '2026-12-11T19:40:12.000Z',
  tz: 'Europe/Istanbul',
  accounts: 40,
  windows: {
    day: counts({ active: 5, checkins: 7, checkin_people: 4 }),
    week: counts({ active: 12, new_accounts: 3, checkins: 30 }),
    month: counts({ active: 20, new_accounts: 9, checkins: 80, tables: 25, games: 11 }),
  },
  weeks: [{ week: '2026-12-07', ...counts({ active: 12, checkins: 30 }) }],
  venues: [{ name: 'Kadıköy Kafe', checkins: 18, people: 9 }],
};

describe('parseUsageArgs', () => {
  it('reads the defaults and the flags', () => {
    expect(parseUsageArgs([])).toEqual({ weeks: 8, venues: 10, site: true, json: false });
    expect(parseUsageArgs(['--weeks', '4', '--venues', '0', '--no-site', '--json'])).toEqual({
      weeks: 4,
      venues: 0,
      site: false,
      json: true,
    });
  });

  it('refuses unknown flags and out-of-range numbers', () => {
    expect(parseUsageArgs(['--weeks'])).toBeNull();
    expect(parseUsageArgs(['--weeks', '13'])).toBeNull();
    expect(parseUsageArgs(['--venues', '-1'])).toBeNull();
    expect(parseUsageArgs(['--phones'])).toBeNull();
  });
});

describe('applications', () => {
  it('asks D1 for counts only', () => {
    const q = applicationsQuery(new Date('2026-12-11T00:00:00.000Z'));
    expect(q).toContain("created_at >= '2026-12-04T00:00:00.000Z'");
    expect(q).toContain("created_at >= '2026-11-11T00:00:00.000Z'");
    for (const column of ['venue_name', 'contact_name', 'phone', 'email', 'district']) {
      expect(q).not.toMatch(new RegExp(`\\b${column}\\b`));
    }
  });

  it('parses wrangler --json output', () => {
    const out = JSON.stringify([
      { results: [{ total: 6, week: 2, month: 5, unmailed: 0 }], success: true, meta: {} },
    ]);
    expect(parseApplications(out)).toEqual({ total: 6, week: 2, month: 5, unmailed: 0 });
    expect(parseApplications('not json')).toBeNull();
    expect(parseApplications('[]')).toBeNull();
    expect(parseApplications(JSON.stringify([{ results: [{ total: 'x' }] }]))).toBeNull();
  });
});

describe('wranglerError', () => {
  it('picks the error line without colours', () => {
    const stderr =
      '\u001b[33m▲ [WARNING]\u001b[0m Proxy detected\n\u001b[31m✘ [ERROR]\u001b[0m Not logged in.\n\nmore\n';
    expect(wranglerError(stderr)).toBe('✘ [ERROR] Not logged in.');
    expect(wranglerError('one\ntwo\n')).toBe('two');
    expect(wranglerError('')).toBeUndefined();
  });
});

describe('usageReport', () => {
  it('prints the windows, the weeks, the venues and the applications', () => {
    const text = usageReport(stats, { total: 6, week: 2, month: 5, unmailed: 1 });
    expect(text).toContain('Toplam hesap: 40');
    expect(text).toMatch(/Aktif kişi\s+5\s+12\s+20/);
    expect(text).toContain('Günlük aktif / aylık aktif: %25');
    expect(text).toContain('30 günde aktif olan hesap: 20 (%50)');
    expect(text).toContain('2026-12-07');
    expect(text).toMatch(/Kadıköy Kafe\s+18\s+9/);
    expect(text).toContain('Toplam: 6 · son 7 gün: 2 · son 30 gün: 5');
    expect(text).toContain('E-postası gitmemiş: 1');
  });

  it('says when D1 could not be read, and stays quiet when it was skipped', () => {
    expect(usageReport(stats, null, 'not logged in')).toContain('Okunamadı: not logged in');
    expect(usageReport(stats, undefined)).not.toContain('Pilot mekan');
  });

  it('copes with an empty project', () => {
    const empty: UsageStats = {
      ...stats,
      accounts: 0,
      windows: { day: counts(), week: counts(), month: counts() },
      weeks: [],
      venues: [],
    };
    const text = usageReport(empty, undefined);
    expect(text).toContain('Günlük aktif / aylık aktif: -');
    expect(text).not.toContain('en çok check-in');
  });
});
