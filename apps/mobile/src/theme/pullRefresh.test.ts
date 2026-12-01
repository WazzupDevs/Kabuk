import { describe, expect, it } from 'vitest';

import { PULL as p, pullDrop, pullEase, pullIndicator, pullOffset } from './pullRefresh';
import { PULL_KANKI } from './waits';

describe('pull to refresh', () => {
  it('brings the buddy down its rope, in place at the lock and past it', () => {
    expect(p.drop).toBe(PULL_KANKI.drop);
    expect(pullDrop(0, p)).toBe(-p.drop);
    expect(pullDrop(p.lockAt, p)).toBeCloseTo(0, 9);
    expect(pullDrop(p.lockAt * 2, p)).toBe(pullDrop(p.lockAt, p));
  });

  it("on v46's cubic in and out", () => {
    expect(pullEase(0)).toBe(0);
    expect(pullEase(0.5)).toBe(0.5);
    expect(pullEase(1)).toBe(1);
    expect(pullEase(0.25)).toBeCloseTo(4 * 0.25 ** 3, 9);
    expect(pullDrop(p.lockAt / 2, p)).toBeCloseTo(-p.drop / 2, 9);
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
    // While it refreshes the buddy sits inside the gap the list leaves above it.
    const rest = pullIndicator(p.restAt, p);
    expect(rest.y).toBeGreaterThanOrEqual(0);
    expect(rest.y + p.size).toBeLessThanOrEqual(p.restAt);
  });
});
