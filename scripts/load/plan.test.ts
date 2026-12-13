import { describe, expect, it } from 'vitest';

import {
  groupTables,
  isLoadPhone,
  loadPhone,
  readConfig,
  startTimes,
  windowBroken,
} from './plan.ts';

describe('loadPhone', () => {
  it('numbers accounts in their own range', () => {
    expect(loadPhone(1)).toBe('+905559700001');
    expect(loadPhone(2000)).toBe('+905559702000');
    expect(() => loadPhone(0)).toThrow();
    expect(() => loadPhone(2001)).toThrow();
  });

  it('knows a load phone with or without the plus, and nothing else', () => {
    expect(isLoadPhone('905559700001')).toBe(true);
    expect(isLoadPhone('+905559700042')).toBe(true);
    expect(isLoadPhone('905550000001')).toBe(false);
    expect(isLoadPhone('905559900001')).toBe(false);
    expect(isLoadPhone(undefined)).toBe(false);
  });
});

describe('readConfig', () => {
  it('has defaults', () => {
    expect(readConfig({})).toEqual({
      users: 50,
      tableSize: 4,
      rampSeconds: 120,
      minutes: 5,
      chatEverySeconds: 20,
      stopErrorRate: 0.2,
    });
  });

  it('refuses what the server would refuse', () => {
    expect(() => readConfig({ USERS: '1' })).toThrow();
    expect(() => readConfig({ TABLE_SIZE: '13' })).toThrow();
    expect(() => readConfig({ CHAT_EVERY_SECONDS: '1' })).toThrow();
    expect(() => readConfig({ USERS: 'many' })).toThrow();
  });
});

describe('groupTables', () => {
  it('fills tables in order, the first is the owner', () => {
    expect(groupTables(8, 4)).toEqual([
      [1, 2, 3, 4],
      [5, 6, 7, 8],
    ]);
  });

  it('keeps a remainder of two as its own table', () => {
    expect(groupTables(6, 4)).toEqual([
      [1, 2, 3, 4],
      [5, 6],
    ]);
  });

  it('puts a lone remainder at the previous table', () => {
    expect(groupTables(9, 4)).toEqual([
      [1, 2, 3, 4],
      [5, 6, 7, 8, 9],
    ]);
  });

  it('never makes a table over 12', () => {
    expect(groupTables(13, 12)).toEqual([[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], [13]]);
  });
});

describe('startTimes', () => {
  it('spreads tables over the ramp', () => {
    expect(startTimes(3, 60)).toEqual([0, 30_000, 60_000]);
    expect(startTimes(1, 60)).toEqual([0]);
    expect(startTimes(4, 0)).toEqual([0, 0, 0, 0]);
  });
});

describe('windowBroken', () => {
  it('breaks over the rate with enough calls', () => {
    expect(windowBroken({ calls: 100, errors: 21 }, 0.2)).toBe(true);
    expect(windowBroken({ calls: 100, errors: 20 }, 0.2)).toBe(false);
    expect(windowBroken({ calls: 10, errors: 10 }, 0.2)).toBe(false);
  });
});
