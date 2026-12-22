import { describe, expect, it } from 'vitest';

import { betterFit, FIT_LIFE_MS, readServerTime, sampleFit } from './clockSync.ts';

describe('sampleFit', () => {
  it('finds the offset when both ways took as long', () => {
    // The server is 5,000 ahead; 40 there, 40 back.
    const fit = sampleFit({ sentAt: 1_000, serverAt: 6_040, receivedAt: 1_080 });
    expect(fit).toEqual({ offset: 5_000, margin: 40, at: 1_080 });
  });

  it('is never further from the truth than its margin', () => {
    for (const there of [0, 10, 55, 80]) {
      const fit = sampleFit({ sentAt: 0, serverAt: 700 + there, receivedAt: 80 });
      expect(Math.abs((fit?.offset ?? NaN) - 700)).toBeLessThanOrEqual(fit?.margin ?? NaN);
    }
  });

  it('refuses a clock that went back and a missing time', () => {
    expect(sampleFit({ sentAt: 100, serverAt: 5, receivedAt: 90 })).toBeNull();
    expect(sampleFit({ sentAt: 100, serverAt: NaN, receivedAt: 120 })).toBeNull();
  });
});

describe('betterFit', () => {
  const kept = { offset: 100, margin: 30, at: 1_000 };

  it('keeps the one with the smaller margin', () => {
    const closer = { offset: 110, margin: 12, at: 2_000 };
    const wider = { offset: 90, margin: 60, at: 2_000 };
    expect(betterFit(null, kept)).toBe(kept);
    expect(betterFit(kept, null)).toBe(kept);
    expect(betterFit(kept, closer)).toBe(closer);
    expect(betterFit(kept, wider)).toBe(kept);
  });

  it('takes the new one when the kept one is old or no longer possible', () => {
    const late = { offset: 90, margin: 60, at: 1_001 + FIT_LIFE_MS };
    const moved = { offset: 9_000, margin: 60, at: 2_000 };
    expect(betterFit(kept, late)).toBe(late);
    expect(betterFit(kept, moved)).toBe(moved);
  });
});

describe('readServerTime', () => {
  it('reads the time, and nothing from a server that does not send it', () => {
    expect(readServerTime({ ok: true, now: 12 })).toBe(12);
    expect(readServerTime({ ok: true })).toBeNull();
    expect(readServerTime({ now: '12' })).toBeNull();
    expect(readServerTime(null)).toBeNull();
  });
});
