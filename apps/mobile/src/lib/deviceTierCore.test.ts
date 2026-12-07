import { describe, expect, it } from 'vitest';

import { tierOf } from './deviceTierCore';

const GB = 1024 ** 3;

describe('the phone’s strength', () => {
  it('follows memory: under 3.5 GB low, from 7 GB high, between them mid', () => {
    expect(tierOf(2.8 * GB, 2022)).toBe('low');
    expect(tierOf(3.7 * GB, 2015)).toBe('mid');
    expect(tierOf(5.6 * GB, null)).toBe('mid');
    expect(tierOf(7.4 * GB, 2015)).toBe('high');
    expect(tierOf(11.5 * GB, null)).toBe('high');
  });

  it('falls back to the year class where memory is unknown', () => {
    expect(tierOf(null, 2015)).toBe('low');
    expect(tierOf(0, 2018)).toBe('mid');
    expect(tierOf(null, 2022)).toBe('high');
  });

  it('is mid where nothing is known', () => {
    expect(tierOf(null, null)).toBe('mid');
    expect(tierOf(0, 0)).toBe('mid');
  });
});
