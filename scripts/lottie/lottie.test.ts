import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { MOTION } from '../../apps/mobile/src/theme/aura';
import LOOK from '../../apps/mobile/src/theme/capsuleDrawing.js';

import { EYE_LINE, IDLE, kankiLottie, parseLook, pieces, timing } from './kanki.ts';
import { parsePath, parseTransform, shapesOf } from './svgLottie.ts';

const root = join(__dirname, '..', '..');
const catalog = JSON.parse(readFileSync(join(root, 'content', 'capsule-catalog.json'), 'utf8')) as {
  readyLooks: { name: string; code: string }[];
};

describe('kanki Lottie', () => {
  it('moves by the app’s idle numbers', () => {
    expect(IDLE.floatPx).toBe(MOTION.idle.floatPx);
    expect(IDLE.floatMs).toBe(MOTION.idle.floatMs);
    expect(IDLE.blinkMs).toBe(MOTION.idle.blinkMs);
    expect(IDLE.blinkClosed).toBe(MOTION.idle.blinkClosed);
    const look = readFileSync(
      join(root, 'apps', 'mobile', 'src', 'theme', 'capsuleLook.ts'),
      'utf8',
    );
    expect(look).toContain(`const EYE_LINE = ${EYE_LINE};`);
    expect(timing().loop).toBe(156); // 2 × 1.3 s at 60 fps
  });

  it('cuts every ready look into pieces that add up to the drawing', () => {
    for (const { code } of catalog.readyLooks) {
      const look = parseLook(code);
      const whole = LOOK.svg(look, 'fig').replace(/^<svg[^>]*>|<\/svg>$/g, '');
      expect(
        pieces(look)
          .map((p) => p.svg)
          .join(''),
      ).toBe(whole);
      expect(() => kankiLottie(code, 'x')).not.toThrow();
    }
  });

  it('keeps every shape of the drawing', () => {
    const code = 'c:krem e:koyu h:tavsan';
    const svg = LOOK.svg(parseLook(code), 'fig');
    const drawn = shapesOf(svg).length;
    const file = JSON.stringify(kankiLottie(code, 'x'));
    expect(
      file.match(/"ty":"gr","nm":"[a-z-]+ (rect|circle|ellipse|path|line|polygon|polyline) /g),
    ).toHaveLength(drawn);
  });

  it('is the committed file', () => {
    const file = readFileSync(
      join(root, 'apps', 'mobile', 'assets', 'lottie', 'kanki-tavsan.json'),
      'utf8',
    );
    expect(JSON.parse(file)).toEqual(kankiLottie('c:krem e:koyu h:tavsan', 'kanki-tavsan'));
  });
});

describe('svg to Lottie', () => {
  it('reads paths the drawing writes', () => {
    const [a] = parsePath('M17.9 20.3a2.1 2.1 0 0 0 4.2 0z');
    expect(a?.closed).toBe(true);
    const end = a?.segs.at(-1)?.[2] ?? [0, 0];
    expect(end[0]).toBeCloseTo(22.1);
    expect(end[1]).toBeCloseTo(20.3);
    // Run-together arc flags.
    const [b] = parsePath('M0 0a2 2 0 014 0');
    expect(b?.segs.at(-1)?.[2]).toEqual([4, 0]);
    // Implicit line-tos after a move, relative h and v, smooth and quadratic curves.
    const [c] = parsePath('m1 1 2 0h1v1s1 1 2 0q1 1 2 0t2 0');
    expect(c?.segs.at(-1)?.[2]).toEqual([10, 2]);
  });

  it('turns about the given centre', () => {
    const m = parseTransform('rotate(90 10 10)');
    const x = m[0] * 20 + m[2] * 10 + m[4];
    const y = m[1] * 20 + m[3] * 10 + m[5];
    expect(x).toBeCloseTo(10);
    expect(y).toBeCloseTo(20);
  });

  it('refuses what it does not draw', () => {
    expect(() => shapesOf('<text x="1">a</text><foo/>')).toThrow();
    expect(() => shapesOf('<rect width="1" height="1" style="fill:red"/>')).toThrow();
  });
});
