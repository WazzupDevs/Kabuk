// Usage: pnpm admin:usage [--weeks 1-12] [--venues 0-50] [--no-site] [--json]
// (docs/decisions/kullanim-rakamlari.md). Developer machine only. Needs SUPABASE_URL and
// SUPABASE_SECRET_KEY in the environment (Supabase dashboard → Settings → API Keys); the pilot
// venue applications need `npx wrangler login` once (Cloudflare). Prints counts only.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createClient } from '@supabase/supabase-js';

import type { Database } from '../supabase/functions/_shared/pure/database.ts';
import {
  type ApplicationCounts,
  applicationsQuery,
  parseApplications,
  parseUsageArgs,
  USAGE_USAGE,
  type UsageStats,
  usageReport,
  wranglerError,
} from './admin/usage.ts';

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

const options = parseUsageArgs(process.argv.slice(2));
if (!options) {
  console.error(USAGE_USAGE);
  process.exit(1);
}

const admin = createClient<Database>(env('SUPABASE_URL'), env('SUPABASE_SECRET_KEY'), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data, error } = await admin.rpc('admin_usage_stats', {
  weeks: options.weeks,
  venue_limit: options.venues,
});
if (error) throw new Error(`admin_usage_stats: ${error.message}`);
const stats = data as unknown as UsageStats;

let applications: ApplicationCounts | null | undefined;
let siteError: string | undefined;
if (options.site) {
  // The query goes in a file: no quoting differences between shells (Windows runs npx through cmd).
  const dir = mkdtempSync(join(tmpdir(), 'skall-usage-'));
  const file = join(dir, 'applications.sql');
  writeFileSync(file, applicationsQuery(new Date()));
  const win = process.platform === 'win32';
  try {
    const out = execFileSync(
      'npx',
      [
        '--yes',
        'wrangler',
        'd1',
        'execute',
        'skall-site',
        '--remote',
        '--json',
        '--file',
        win ? `"${file}"` : file,
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], shell: win },
    );
    applications = parseApplications(out);
  } catch (e) {
    applications = null;
    siteError = wranglerError(String((e as { stderr?: unknown }).stderr ?? ''));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (options.json) console.log(JSON.stringify({ ...stats, applications }, null, 2));
else {
  console.log(`${env('SUPABASE_URL')}\n`);
  console.log(usageReport(stats, applications, siteError));
}
