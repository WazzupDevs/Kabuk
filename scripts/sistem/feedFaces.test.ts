import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { feedFacesSource } from './feedFaces.ts';

const root = join(import.meta.dirname, '../..');

describe('feed reaction faces', () => {
  it('are the capsule library drawings, generated', () => {
    expect(readFileSync(join(root, 'apps/mobile/src/theme/feedFaces.generated.ts'), 'utf8')).toBe(
      feedFacesSource(root),
    );
  });
});
