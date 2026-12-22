// CLAUDE.md stays short, and the invariant rules it sums up keep their full text in .claude/rules/
// (docs/decisions/calisma-sekli-ozgur.md).
import { globSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..');
const claude = readFileSync(join(root, 'CLAUDE.md'), 'utf8');
const dir = join(root, '.claude', 'rules');
const rules = readdirSync(dir).map((name) => ({
  name,
  text: readFileSync(join(dir, name), 'utf8'),
}));

describe('CLAUDE.md', () => {
  it('is short: every session and agent loads all of it', () => {
    expect(claude.length).toBeLessThan(12_000);
  });

  it('points each invariant rule at the one file that holds its full text', () => {
    for (let n = 1; n <= 12; n++) {
      const file = new RegExp(`^${n}\\. .*\\(\`([\\w-]+\\.md)\`\\)$`, 'm').exec(claude)?.[1];
      const holders = rules.filter((r) => new RegExp(`^## Kural ${n}$`, 'm').test(r.text));
      expect(
        holders.map((r) => r.name),
        `rule ${n}`,
      ).toEqual([file]);
    }
  });
});

describe('.claude/rules', () => {
  it.each(rules)('$name loads: its paths match files and it fits the size limit', ({ text }) => {
    // A path-scoped rules file over 40,000 characters is cut on a 200K context window.
    expect(text.length).toBeLessThan(40_000);
    const front = /^---\npaths:\n((?: {2}- .+\n)+)---\n/.exec(text)?.[1] ?? '';
    const paths = [...front.matchAll(/- '(.+)'/g)].map((m) => m[1] ?? '');
    expect(paths.length).toBeGreaterThan(0);
    for (const p of paths) {
      const found = globSync(p.replace(/\/\*\*$/, '/*'), { cwd: root });
      expect(found.length, p).toBeGreaterThan(0);
    }
  });
});
