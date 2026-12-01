import { describe, expect, it } from 'vitest';

import { EMPTY_SCENE_IDS, FRAMES, SCENE_H, SCENE_W, sceneLayers } from './emptyScenes';

// The empty states' drawn scenes (BosHepsi, 30 Kasım; emptyScenes.ts).
describe('empty scenes', () => {
  it('draws the board’s 28 scenes', () => {
    expect(EMPTY_SCENE_IDS).toHaveLength(28);
  });

  for (const id of EMPTY_SCENE_IDS)
    for (const scheme of ['light', 'dark'] as const)
      it(`${id} (${scheme}): a few pictures, something moving, no text`, () => {
        const layers = sceneLayers(id, scheme);
        const full = layers.filter((l) => l.box[2] === SCENE_W && l.box[3] === SCENE_H);
        // The still scene is one picture of the whole box; everything else is small.
        expect(full.length, id).toBeLessThanOrEqual(1);
        expect(layers.some((l) => l.move)).toBe(true);
        for (const l of layers) {
          expect(l.svg).toMatch(/^<svg viewBox="[^"]+" xmlns="http:\/\/www\.w3\.org\/2000\/svg">/);
          expect(l.svg).not.toMatch(/<text\b|NaN|undefined/);
          const [x, y, w, h] = l.box;
          expect(w).toBeGreaterThan(0);
          expect(h).toBeGreaterThan(0);
          expect(x).toBeGreaterThanOrEqual(-10);
          expect(y).toBeGreaterThanOrEqual(-10);
          expect(x + w).toBeLessThanOrEqual(SCENE_W + 10);
          expect(y + h).toBeLessThanOrEqual(SCENE_H + 10);
        }
      });

  it('the motions loop back to where they start', () => {
    for (const f of Object.values(FRAMES)) {
      expect(f.times[0]).toBe(0);
      expect(f.times.at(-1)).toBe(1);
      for (const ch of [f.x, f.y, f.rotate, f.scale, f.opacity])
        if (ch) {
          expect(ch).toHaveLength(f.times.length);
          expect(ch[0]).toBe(ch.at(-1));
        }
    }
  });

  it('builds a scene once', () => {
    expect(sceneLayers('mailbox', 'light')).toBe(sceneLayers('mailbox', 'light'));
  });
});
