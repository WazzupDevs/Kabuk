import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { SHORTCUT_IDS } from '../../../../scripts/icon/shortcuts.ts';
import { SHORTCUTS } from '../../app.config';

import { tr } from './tr';

// The launcher's shortcuts: app.config.ts writes them into res/ and may not import tr.ts.
describe('launcher shortcuts', () => {
  it('carry tr.ts → shortcuts', () => {
    expect(
      Object.fromEntries(SHORTCUTS.map((s) => [s.id, { short: s.short, long: s.long }])),
    ).toEqual(tr.shortcuts);
  });

  it('have their icons drawn', () => {
    expect(SHORTCUTS.map((s) => s.id)).toEqual([...SHORTCUT_IDS]);
    const assets = resolve(import.meta.dirname, '../../assets/shortcuts/drawable-xxxhdpi');
    for (const s of SHORTCUTS) {
      expect(existsSync(resolve(assets, `ic_kisayol_${s.id}.png`))).toBe(true);
      expect(existsSync(resolve(assets, `ic_kisayol_${s.id}_fg.png`))).toBe(true);
    }
  });

  it('open a screen of the app', () => {
    const app = resolve(import.meta.dirname, '../../app/(app)/(tabs)');
    for (const s of SHORTCUTS) {
      const route = resolve(app, s.path);
      expect(existsSync(`${route}.tsx`) || existsSync(resolve(route, 'index.tsx'))).toBe(true);
    }
  });
});
