import { describe, expect, it } from 'vitest';

import {
  actorAt,
  counterDigit,
  onScreen,
  SCENE_MS,
  SEAM_GAP,
  type SeamActor,
  sceneTime,
} from './seamScene';

const ACTORS: SeamActor[] = ['a', 'b', 'ball'];

describe('the scene over two phones', () => {
  it('is the same at the same shared time, in every round', () => {
    for (const actor of ACTORS) {
      for (let t = 0; t < SCENE_MS; t += 450) {
        const later = actorAt(actor, t + 7 * SCENE_MS);
        const first = actorAt(actor, t);
        for (const k of ['x', 'up', 'turn', 'sx', 'sy'] as const) {
          expect(later[k]).toBeCloseTo(first[k], 6);
        }
      }
    }
  });

  it('never jumps, the round’s end into its start included', () => {
    for (const actor of ACTORS) {
      let before = actorAt(actor, 0);
      for (let t = 4; t <= SCENE_MS + 40; t += 4) {
        const now = actorAt(actor, t);
        expect(Math.abs(now.x - before.x), `${actor} x at ${t}`).toBeLessThan(6);
        expect(Math.abs(now.up - before.up), `${actor} up at ${t}`).toBeLessThan(6);
        before = now;
      }
    }
  });

  it('has everyone cross the seam, and each kanki stand on both phones', () => {
    for (const actor of ACTORS) {
      const xs = Array.from({ length: SCENE_MS / 20 }, (_, i) => actorAt(actor, i * 20).x);
      expect(Math.min(...xs), actor).toBeLessThan(-SEAM_GAP);
      expect(Math.max(...xs), actor).toBeGreaterThan(SEAM_GAP);
    }
    for (const actor of ['a', 'b'] as const) {
      const standing = Array.from({ length: SCENE_MS / 20 }, (_, i) => actorAt(actor, i * 20))
        .filter((p) => p.up === 0)
        .map((p) => Math.sign(p.x));
      expect(new Set(standing)).toEqual(new Set([-1, 1]));
    }
  });

  it('keeps the kankis in sight on the narrowest phone (320 dp)', () => {
    for (const actor of ['a', 'b'] as const) {
      for (let t = 0; t < SCENE_MS; t += 20) {
        expect(Math.abs(actorAt(actor, t).x)).toBeLessThan(320 + SEAM_GAP / 2 - 40);
      }
    }
  });

  it('continues from one phone to the other, whatever their widths', () => {
    // The seam's two edges: the left phone's right edge and the right phone's left edge.
    expect(onScreen(-SEAM_GAP / 2, 'left', 411)).toBe(411);
    expect(onScreen(-SEAM_GAP / 2, 'left', 360)).toBe(360);
    expect(onScreen(SEAM_GAP / 2, 'right', 411)).toBe(0);
  });

  it('counts the shared time, before zero too', () => {
    const read = (t: number) => [0, 1, 2, 3, 4].map((i) => counterDigit(t, i)).join('');
    expect(read(1_812_345)).toBe('12345');
    expect(read(7.9)).toBe('00007');
    expect(sceneTime(-1)).toBe(SCENE_MS - 1);
  });
});
