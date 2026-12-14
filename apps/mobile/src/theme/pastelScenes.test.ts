import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  PASTEL_H,
  PASTEL_TIMES,
  PASTEL_W,
  type PastelNode,
  type PastelPart,
  pastelNodes,
  pastelStill,
  sampleTrack,
} from './pastelScenes';

const dir = path.join(__dirname, '../../assets/empty');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));

const walk = (ns: readonly PastelNode[], f: (n: PastelNode) => void) =>
  ns.forEach((n) => {
    f(n);
    if (n.k === 'move') walk(n.kids, f);
  });

describe('pastel scenes', () => {
  it('has every scene', () => {
    // pastelArt.ts requires each of them, by the scene's name.
    const art = fs.readFileSync(path.join(__dirname, 'pastelArt.ts'), 'utf8');
    const named = [...art.matchAll(/^  (\w+): require\('..\/..\/assets\/empty\/(\w+)\.json'\)/gm)];
    expect(named.every((m) => m[1] === m[2])).toBe(true);
    expect(named.map((m) => m[1] + '.json').sort()).toEqual([...files].sort());
    expect(files.length).toBe(32);
  });

  it('reads a track smoothstep between its keys', () => {
    expect(sampleTrack([0, 0, 120, 10], 60)).toBe(5);
    expect(sampleTrack([0, 0, 120, 10], 30)).toBeCloseTo(10 * (0.25 * 0.25 * 2.5));
    expect(sampleTrack(3, 50)).toBe(3);
    // A steady turn: straight between its keys.
    expect(sampleTrack({ l: [0, 0, 120, 240] }, 30)).toBe(60);
  });

  for (const file of files) {
    const parts = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as PastelPart[];
    it(`${file}: pictures inside the scene, moves sampled over the whole turn`, () => {
      const nodes = pastelNodes(parts);
      let images = 0;
      walk(nodes, (n) => {
        if (n.k === 'img') {
          images++;
          const [x, y, w, h] = n.image.box;
          expect(w).toBeGreaterThan(0);
          expect(h).toBeGreaterThan(0);
          expect(x).toBeGreaterThan(-PASTEL_W);
          expect(y).toBeGreaterThan(-PASTEL_H);
          expect(x + w).toBeLessThan(2 * PASTEL_W);
          expect(y + h).toBeLessThan(2 * PASTEL_H);
          expect(n.image.svg).not.toMatch(/NaN|undefined/);
        } else {
          const m = n.move;
          for (const c of [m.x, m.y, m.rotate, m.scaleX, m.scaleY, m.opacity])
            if (c) {
              expect(c).toHaveLength(PASTEL_TIMES.length);
              expect(c.every(Number.isFinite)).toBe(true);
            }
        }
      });
      expect(images).toBeGreaterThan(0);
      expect(pastelStill(parts)).not.toMatch(/NaN|undefined/);
    });

    it(`${file}: no visible jump in a frame, the turn ends where it began`, () => {
      // What the eye reads as a broken loop: a part snapping across the scene or turning back
      // while it can be seen. A part may jump only while it is (nearly) gone.
      const jumps: string[] = [];
      const visit = (ns: readonly PastelNode[], seen: (i: number) => number) =>
        ns.forEach((n) => {
          if (n.k !== 'move') return;
          const m = n.move;
          const alpha = (i: number) => seen(i) * (m.opacity?.[i] ?? 1);
          const limits: [number[] | undefined, number, string][] = [
            [m.x, 12, 'x'],
            [m.y, 12, 'y'],
            [m.rotate, 30, 'rotate'],
            [m.scaleX, 0.3, 'scaleX'],
            [m.scaleY, 0.7, 'scaleY'],
          ];
          for (const [c, lim, name] of limits)
            c?.forEach((v, i) => {
              const d = Math.abs(v - (c[i - 1] ?? v));
              if (i > 0 && d > lim && Math.min(alpha(i), alpha(i - 1)) > 0.08)
                jumps.push(`${name} ${c[i - 1]}→${v} at frame ${i}`);
            });
          // A turn may end whole turns on; everything else ends as it began.
          if (m.rotate) expect(((m.rotate.at(-1)! - m.rotate[0]!) % 360) + 0).toBeCloseTo(0, 3);
          for (const c of [m.x, m.y, m.scaleX, m.scaleY, m.opacity])
            if (c) expect(c.at(-1)).toBeCloseTo(c[0]!, 3);
          visit(n.kids, alpha);
        });
      visit(pastelNodes(parts), () => 1);
      expect(jumps).toEqual([]);
    });
  }
});
