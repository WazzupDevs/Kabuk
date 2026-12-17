import { describe, expect, it } from 'vitest';

import { firstGroups } from './rowSteps';

const size = (g: readonly number[]) => g.length;

describe('firstGroups', () => {
  const groups = [[1, 2, 3], [4, 5], [6], [7, 8]] as const;

  it('gives every group once all rows are drawn', () => {
    expect(firstGroups(groups, Infinity, size)).toBe(groups);
    expect(firstGroups(groups, 100, size)).toBe(groups);
  });

  it('keeps whole groups until the limit is reached', () => {
    expect(firstGroups(groups, 4, size)).toEqual([
      [1, 2, 3],
      [4, 5],
    ]);
    expect(firstGroups(groups, 5, size)).toEqual([
      [1, 2, 3],
      [4, 5],
    ]);
    expect(firstGroups(groups, 6, size)).toEqual([[1, 2, 3], [4, 5], [6]]);
  });

  it('always shows the first group, however long', () => {
    expect(firstGroups(groups, 1, size)).toEqual([[1, 2, 3]]);
    expect(firstGroups([], 1, size)).toEqual([]);
  });
});
