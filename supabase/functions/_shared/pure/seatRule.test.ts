import { describe, expect, it } from 'vitest';

import { GENDERS } from './gender.ts';
import { anonymousAtTables, seatsAnonymouslyAt } from './seatRule.ts';

const ALL = [...GENDERS, null, undefined] as const;

describe('seatsAnonymouslyAt', () => {
  it('keeps the old rule until the server says otherwise', () => {
    expect(seatsAnonymouslyAt('anonymous', 'female', false)).toBe(true);
    expect(seatsAnonymouslyAt('anonymous', 'male', false)).toBe(false);
    expect(seatsAnonymouslyAt('anonymous', 'unspecified', false)).toBe(false);
    expect(seatsAnonymouslyAt('anonymous', null, false)).toBe(false);
    expect(seatsAnonymouslyAt('anonymous', undefined, false)).toBe(false);
  });

  it('follows the check-in for everyone once the server seats so', () => {
    for (const g of ALL) {
      expect(seatsAnonymouslyAt('anonymous', g, true)).toBe(true);
      expect(seatsAnonymouslyAt('profiled', g, true)).toBe(false);
    }
  });

  it('never seats a profiled check-in anonymously', () => {
    for (const g of ALL) expect(seatsAnonymouslyAt('profiled', g, false)).toBe(false);
  });
});

describe('anonymousAtTables', () => {
  it('is the table for a woman, or for everyone once the server seats so', () => {
    expect(anonymousAtTables('female', false)).toBe(true);
    expect(anonymousAtTables('male', false)).toBe(false);
    expect(anonymousAtTables('unspecified', false)).toBe(false);
    for (const g of ALL) expect(anonymousAtTables(g, true)).toBe(true);
  });
});
