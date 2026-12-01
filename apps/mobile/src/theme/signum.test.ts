import { SIGNUM as RULES } from '../../../../supabase/functions/_shared/pure/signum.ts';
import { describe, expect, it } from 'vitest';

import { signumBoard, tileLook } from './signum';

describe('signum board', () => {
  it('is the design’s 362 on 390 and never wider', () => {
    expect(signumBoard(390, 14).width).toBe(362);
    expect(signumBoard(500, 14).width).toBe(362);
  });

  it('keeps room for the longest word of the list on 320 dp', () => {
    const { tile } = signumBoard(320, 14);
    // The list is measured to SIGNUM.tileTextPx with a 2 px margin on each side.
    expect(tile).toBeGreaterThanOrEqual(RULES.tileTextPx + 2 * 2);
  });

  it('shows a closed tile’s colour only from a key', () => {
    expect(tileLook(null, null, 3)).toEqual({ kind: 'closed' });
    expect(tileLook(null, ['a', 'b', 'n', 'x'], 3)).toEqual({ kind: 'captain', key: 'x' });
    expect(tileLook('n', null, 0)).toEqual({ kind: 'open', key: 'n' });
    expect(tileLook('b', ['a'], 0)).toEqual({ kind: 'open', key: 'b' });
  });
});
