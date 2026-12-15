import { describe, expect, it } from 'vitest';

import { CAPSULE_MARKS, isCapsuleMark, toMarkTotals } from './capsuleMarks.ts';

describe('capsule marks', () => {
  it('knows its four words', () => {
    expect(CAPSULE_MARKS).toEqual(['funny', 'fair', 'master', 'bluff']);
    expect(isCapsuleMark('fair')).toBe(true);
    expect(isCapsuleMark('rude')).toBe(false);
  });

  it('keeps the order and drops an unknown word', () => {
    expect(
      toMarkTotals([
        { mark: 'fair', total: 5 },
        { mark: 'old', total: 9 },
        { mark: 'funny', total: 2 },
      ]),
    ).toEqual([
      { mark: 'fair', total: 5 },
      { mark: 'funny', total: 2 },
    ]);
  });
});
