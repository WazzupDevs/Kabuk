import { describe, expect, it } from 'vitest';

import {
  PULL as p,
  PULL_MARK,
  PULL_MARK_OUTLINE,
  pullEase,
  pullIndicator,
  pullMarkDrawn,
  pullMarkRun,
  pullOffset,
} from './pullRefresh';

describe('pull to refresh', () => {
  it('draws the mark as the finger pulls: nothing at first, both outlines whole at the lock', () => {
    for (const i of [0, 1] as const) {
      expect(pullMarkDrawn(0, i, p)).toBe(0);
      expect(pullMarkDrawn(p.lockAt, i, p)).toBe(1);
      expect(pullMarkDrawn(p.lockAt * 2, i, p)).toBe(1);
    }
    // The second follows the first.
    expect(pullMarkDrawn(p.lockAt * 0.3, 1, p)).toBeLessThan(pullMarkDrawn(p.lockAt * 0.3, 0, p));
    // It only grows.
    let last = 0;
    for (let y = 0; y <= p.lockAt; y += 2) {
      const d = pullMarkDrawn(y, 0, p);
      expect(d).toBeGreaterThanOrEqual(last);
      last = d;
    }
  });

  it('runs the line round each capsule while it refreshes, the loop ending where it began', () => {
    expect(PULL_MARK_OUTLINE).toBeCloseTo(2 * 15 + Math.PI * 11, 9);
    for (const i of [0, 1] as const) {
      const a = pullMarkRun(0, i);
      const b = pullMarkRun(1, i);
      // Whole laps: the same place, so no jump at the seam.
      expect(((b.offset - a.offset) % PULL_MARK_OUTLINE) + 0).toBeCloseTo(0, 6);
      expect(b.fill).toBeCloseTo(a.fill, 9);
      for (let u = 0; u <= 1; u += 0.01) {
        const r = pullMarkRun(u, i);
        expect(r.fill).toBeGreaterThanOrEqual(0);
        expect(r.fill).toBeLessThanOrEqual(PULL_MARK.fill + 1e-9);
        expect(r.offset).toBeLessThanOrEqual(0);
        expect(r.offset).toBeGreaterThan(-PULL_MARK_OUTLINE);
      }
    }
    // The two fill in turn.
    expect(pullMarkRun(0.125, 0).fill).toBeCloseTo(PULL_MARK.fill, 9);
    expect(pullMarkRun(0.125, 1).fill).toBeCloseTo(0, 9);
  });

  it("on v46's cubic in and out", () => {
    expect(pullEase(0)).toBe(0);
    expect(pullEase(0.5)).toBe(0.5);
    expect(pullEase(1)).toBe(1);
    expect(pullEase(0.25)).toBeCloseTo(4 * 0.25 ** 3, 9);
  });

  it('lets the list follow the finger to the lock, then by a share', () => {
    expect(pullOffset(-10, p)).toBe(0);
    expect(pullOffset(40, p)).toBe(40);
    expect(pullOffset(p.lockAt, p)).toBe(p.lockAt);
    expect(pullOffset(p.lockAt + 100, p)).toBeCloseTo(p.lockAt + 100 * p.stretch, 9);
  });

  it('fades the indicator in and lifts it with half the pull', () => {
    expect(pullIndicator(0, p)).toEqual({ opacity: 0, y: -p.lift });
    expect(pullIndicator(p.fadeOver / 2, p).opacity).toBe(0.5);
    expect(pullIndicator(p.lockAt, p)).toEqual({ opacity: 1, y: p.lockAt / 2 - p.lift });
    // While it refreshes the mark sits inside the gap the list leaves above it.
    const rest = pullIndicator(p.restAt, p);
    expect(rest.y).toBeGreaterThanOrEqual(0);
    expect(rest.y + p.size).toBeLessThanOrEqual(p.restAt);
  });
});
