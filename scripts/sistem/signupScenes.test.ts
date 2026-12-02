import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { signupScenesSource } from './signupScenes.ts';

const root = join(import.meta.dirname, '../..');

describe('sign-up scenes', () => {
  it('are the canvas drawings, generated', () => {
    expect(
      readFileSync(join(root, 'apps/mobile/src/theme/signupScenes.generated.ts'), 'utf8'),
    ).toBe(signupScenesSource(root));
  });

  it('hold nothing react-native-svg cannot draw', () => {
    const source = signupScenesSource(root);
    expect(source).not.toMatch(/\{\{|<sc-|class=|style=|<filter|onClick/);
    // One svg per scene: the buddies are groups, not nested boxes.
    expect(source.match(/<svg /g)?.length).toBe(source.match(/^ {2}\w+: "/gm)?.length);
  });
});
