import { describe, expect, it } from 'vitest';

import { keyed, loopMove } from './loopKit';

const at = (c: { input: number[]; output: number[] }, t: number): number => {
  for (let i = 0; i < c.input.length - 1; i++) {
    const a = c.input[i] ?? 0;
    const b = c.input[i + 1] ?? 1;
    if (t <= b) {
      const f = b > a ? (t - a) / (b - a) : 0;
      return (c.output[i] ?? 0) + ((c.output[i + 1] ?? 0) - (c.output[i] ?? 0)) * f;
    }
  }
  return c.output[c.output.length - 1] ?? 0;
};

describe('keyed', () => {
  it('starts and ends on the same value, its input rising from 0 to 1', () => {
    for (const phase of [0, 0.25, 0.9]) {
      const c = keyed([0, 0.4, 1], [0, -6, 0], 'io', phase);
      expect(c.input[0]).toBe(0);
      expect(c.input[c.input.length - 1]).toBe(1);
      expect(c.output[0]).toBe(c.output[c.output.length - 1]);
      for (let i = 1; i < c.input.length; i++) {
        expect(c.input[i] ?? 0).toBeGreaterThan(c.input[i - 1] ?? 0);
      }
    }
  });

  it('passes through its keyframes', () => {
    const c = keyed([0, 0.5, 1], [0, 10, 0], 'io');
    expect(at(c, 0)).toBeCloseTo(0);
    expect(at(c, 0.5)).toBeCloseTo(10);
    expect(at(c, 0.25)).toBeCloseTo(5, 0);
  });

  it('a phase starts it that much late', () => {
    const plain = keyed([0, 0.5, 1], [0, 10, 0], 'sine');
    const late = keyed([0, 0.5, 1], [0, 10, 0], 'sine', 0.25);
    for (const t of [0.3, 0.5, 0.75, 0.99]) {
      expect(at(late, t)).toBeCloseTo(at(plain, t - 0.25), 0);
    }
    expect(at(late, 0.1)).toBeCloseTo(at(plain, 0.85), 0);
  });

  it('keeps a still stretch still', () => {
    const c = keyed([0, 0.7, 0.75, 1], [0, 0, -2, 0], 'io');
    expect(at(c, 0.35)).toBe(0);
    expect(at(c, 0.75)).toBeCloseTo(-2);
  });
});

describe('loopMove', () => {
  it('turns degrees to radians and a delay to a phase', () => {
    const m = loopMove({ ms: 2000, rotate: [0, 90, 0], delay: 500, origin: [4, 8] });
    expect(m.ox).toBe(4);
    expect(m.oy).toBe(8);
    expect(at(m.rotate ?? { input: [], output: [] }, 0.75)).toBeCloseTo(Math.PI / 2, 2);
    expect(m.tx).toBeNull();
  });
});
