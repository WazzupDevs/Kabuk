// pnpm admin:usage (docs/decisions/kullanim-rakamlari.md): the owner's usage numbers in the
// terminal. Counts only: no person, account, phone or e-mail is read or printed. The app's numbers
// come from public.admin_usage_stats (secret key); the pilot venue applications from the site's D1
// through wrangler, as counts.

export interface UsageCounts {
  new_accounts: number;
  active: number;
  checkins: number;
  checkin_people: number;
  tables: number;
  games: number;
}

export interface UsageStats {
  generated_at: string;
  tz: string;
  accounts: number;
  windows: Record<'day' | 'week' | 'month', UsageCounts>;
  weeks: (UsageCounts & { week: string })[];
  venues: { name: string; checkins: number; people: number }[];
}

export interface ApplicationCounts {
  total: number;
  week: number;
  month: number;
  unmailed: number;
}

export const USAGE_USAGE =
  'Kullanım: pnpm admin:usage [--weeks 1-12] [--venues 0-50] [--no-site] [--json]';

export interface UsageOptions {
  weeks: number;
  venues: number;
  site: boolean;
  json: boolean;
}

function intArg(args: readonly string[], name: string, min: number, max: number, fallback: number) {
  const i = args.indexOf(name);
  if (i < 0) return fallback;
  const raw = args[i + 1];
  const n = raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : NaN;
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

const KNOWN = new Set(['--weeks', '--venues', '--no-site', '--json']);

export function parseUsageArgs(args: readonly string[]): UsageOptions | null {
  for (let i = 0; i < args.length; i++) {
    const a = args[i] ?? '';
    if (!KNOWN.has(a)) return null;
    if (a === '--weeks' || a === '--venues') i++;
  }
  const weeks = intArg(args, '--weeks', 1, 12, 8);
  const venues = intArg(args, '--venues', 0, 50, 10);
  if (weeks === null || venues === null) return null;
  return { weeks, venues, site: !args.includes('--no-site'), json: args.includes('--json') };
}

// The D1 query: four counts, with the two dates written in by us (ISO strings, no user input).
export function applicationsQuery(now: Date): string {
  const since = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
  return [
    'select count(*) as total,',
    `coalesce(sum(created_at >= '${since(7)}'), 0) as week,`,
    `coalesce(sum(created_at >= '${since(30)}'), 0) as month,`,
    'coalesce(sum(emailed_at is null), 0) as unmailed',
    'from venue_applications',
  ].join(' ');
}

// `wrangler d1 execute --json` prints an array of statement results; the first row is ours.
export function parseApplications(stdout: string): ApplicationCounts | null {
  try {
    const parsed: unknown = JSON.parse(stdout);
    const first = Array.isArray(parsed) ? (parsed[0] as { results?: unknown }) : undefined;
    const row = Array.isArray(first?.results)
      ? (first.results[0] as Record<string, unknown>)
      : null;
    if (!row) return null;
    const n = (k: string) => {
      const v = Number(row[k]);
      return Number.isFinite(v) ? v : NaN;
    };
    const out = { total: n('total'), week: n('week'), month: n('month'), unmailed: n('unmailed') };
    return Object.values(out).every(Number.isFinite) ? out : null;
  } catch {
    return null;
  }
}

const ANSI_COLOUR = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');

// The line of wrangler's stderr worth showing: its error, else its last line; colours removed.
export function wranglerError(stderr: string): string | undefined {
  const lines = stderr
    .replace(ANSI_COLOUR, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const line = lines.find((l) => /ERROR|✘/.test(l)) ?? lines[lines.length - 1];
  return line?.slice(0, 160);
}

const pct = (part: number, whole: number) =>
  whole ? ` (%${Math.round((part / whole) * 100)})` : '';

function table(head: readonly string[], rows: readonly (readonly (string | number)[])[]): string[] {
  const cells = [head, ...rows].map((r) => r.map(String));
  const widths = head.map((_, i) => Math.max(...cells.map((r) => (r[i] ?? '').length)));
  return cells.map((r) =>
    r.map((c, i) => (i === 0 ? c.padEnd(widths[i] ?? 0) : c.padStart(widths[i] ?? 0))).join('  '),
  );
}

// `applications`: the counts, `null` when D1 could not be read, `undefined` when skipped.
export function usageReport(
  stats: UsageStats,
  applications: ApplicationCounts | null | undefined,
  siteError?: string,
): string {
  const { day, week, month } = stats.windows;
  const lines = [
    `skall kullanım rakamları · ${stats.generated_at.slice(0, 16).replace('T', ' ')} UTC`,
    '',
    `Toplam hesap: ${stats.accounts}`,
    '',
    ...table(
      ['', 'Son 24 saat', 'Son 7 gün', 'Son 30 gün'],
      [
        ['Aktif kişi', day.active, week.active, month.active],
        ['Yeni hesap', day.new_accounts, week.new_accounts, month.new_accounts],
        ['Check-in', day.checkins, week.checkins, month.checkins],
        ['Check-in yapan kişi', day.checkin_people, week.checkin_people, month.checkin_people],
        ['Kurulan masa', day.tables, week.tables, month.tables],
        ['Oynanan oyun', day.games, week.games, month.games],
      ],
    ),
    '',
    `Günlük aktif / aylık aktif: ${month.active ? `%${Math.round((day.active / month.active) * 100)}` : '-'}`,
    `30 günde aktif olan hesap: ${month.active}${pct(month.active, stats.accounts)}`,
    '',
    `Haftalar (pazartesi başlar, ${stats.tz}; son satır bu hafta, sürüyor):`,
    ...table(
      ['Hafta', 'Aktif', 'Yeni', 'Check-in', 'Kişi', 'Masa', 'Oyun'],
      stats.weeks.map((w) => [
        w.week,
        w.active,
        w.new_accounts,
        w.checkins,
        w.checkin_people,
        w.tables,
        w.games,
      ]),
    ).map((l) => `  ${l}`),
  ];
  if (stats.venues.length) {
    lines.push(
      '',
      'Son 30 günde en çok check-in alan mekanlar:',
      ...table(
        ['Mekan', 'Check-in', 'Kişi'],
        stats.venues.map((v) => [v.name, v.checkins, v.people]),
      ).map((l) => `  ${l}`),
    );
  }
  if (applications !== undefined) {
    lines.push('', 'Pilot mekan başvuruları (skall.world/mekanlar):');
    if (applications) {
      lines.push(
        `  Toplam: ${applications.total} · son 7 gün: ${applications.week} · son 30 gün: ${applications.month}`,
      );
      if (applications.unmailed) {
        lines.push(`  E-postası gitmemiş: ${applications.unmailed} (D1 konsolunda bak)`);
      }
    } else {
      lines.push(`  Okunamadı${siteError ? `: ${siteError}` : ''}. Önce: npx wrangler login`);
    }
  }
  lines.push('', 'Aktif: check-in yaptı, semte girdi ya da DM gönderdi. Test botları sayılmaz.');
  return lines.join('\n');
}
