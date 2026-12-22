import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { functionNames, linkedProjectRef } from './config.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

describe('functionNames', () => {
  it('reads the [functions.*] blocks, sorted, once each', () => {
    const toml = [
      '[api]',
      'port = 1',
      '# a comment',
      '[functions.venue-chat]',
      'verify_jwt = false',
      '[functions.account] # with a comment',
      '[functions.account]',
      '[functions.sms.secrets]',
      '[edge_runtime]',
    ].join('\n');
    expect(functionNames(toml)).toEqual(['account', 'venue-chat']);
  });

  // pnpm functions:deploy publishes this list: every function folder has a block and every block
  // a folder, so none is left out.
  it('matches the function folders in the repo', () => {
    const names = functionNames(readFileSync(resolve(root, 'supabase/config.toml'), 'utf8'));
    const folders = readdirSync(resolve(root, 'supabase/functions'), { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith('_'))
      .map((d) => d.name)
      .sort();
    expect(names).toEqual(folders);
    expect(names.length).toBeGreaterThan(0);
  });

  // Step 23.4 (docs/SPEC_V3.md §23.J): the `reveal` function left the repo, 18 → 17; step 4.6.6
  // (docs/SPEC_V4.md) brought `vampir`, 17 → 18; step 4.6.7 `signum`, 18 → 19; step 4.6.8 `sprengja`,
  // 19 → 20; step 4.6.9 `kibrit`, 20 → 21; step 4.6.10 `kaupholl`, 21 → 22; §4.U `gifts`, 22 → 23; §4.V `district` and `district-chat`, 23 → 25; §4.Y `venue-feed`, 25 → 26; §4.AB `push`, 26 → 27; K-15 (Y-02) removes `ibre`, `harf`, `sarki` and `sohbet`, 27 → 23; §4.AF `moderation`, 23 → 24; §4.AJ `remote`, 24 → 25; Firebase sign-in (docs/decisions/firebase-sms.md) `login`, 25 → 26; step 4.6.11 `kankiciz`, 26 → 27; §4.AK `venue-capsule`, 27 → 28. docs/PILOT_RELEASE.md gives the same count; a new function changes both.
  it('lists 28 functions, without reveal or the old games', () => {
    const names = functionNames(readFileSync(resolve(root, 'supabase/config.toml'), 'utf8'));
    expect(names).toHaveLength(28);
    for (const gone of ['reveal', 'ibre', 'harf', 'sarki', 'sohbet'])
      expect(names).not.toContain(gone);
  });
});

describe('linkedProjectRef', () => {
  it('takes a project ref and nothing else', () => {
    expect(linkedProjectRef('abcdefghijklmnopqrst\n')).toBe('abcdefghijklmnopqrst');
    expect(linkedProjectRef(null)).toBeNull();
    expect(linkedProjectRef('')).toBeNull();
    expect(linkedProjectRef('not a ref')).toBeNull();
  });
});
