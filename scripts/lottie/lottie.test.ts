import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { MOTION } from '../../apps/mobile/src/theme/aura';
import LOOK from '../../apps/mobile/src/theme/capsuleDrawing.js';

import { EYE_LINE, IDLE, kankiLottie, parseLook, pieces, timing } from './kanki.ts';
import { duygular, feelingPieces, FEELING_MOVES, FX, gosteri } from './gosteri.ts';
import { checkKeyframes } from './lottieKit.ts';
import { probes, VERDICTS } from './probes.ts';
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

describe('Lottie showcase', () => {
  it('moves by the app’s own feelings and accessory motions', async () => {
    const { FX: appFx } = await import('../../apps/mobile/src/theme/capsuleFx');
    for (const k of Object.keys(FX) as (keyof typeof FX)[]) {
      const app = appFx[k];
      expect({ ms: app?.ms, ease: app?.ease, keys: app?.keys }).toEqual(FX[k]);
    }
    // features/capsule/motion.ts reads the app's `@/` alias, so its moves are compared as text.
    const motion = readFileSync(
      join(root, 'apps', 'mobile', 'src', 'features', 'capsule', 'motion.ts'),
      'utf8',
    );
    const start = motion.indexOf('export const FEELING_MOVES');
    const block = motion.slice(start, motion.indexOf('\n};\n', start));
    const ours = readFileSync(join(__dirname, 'gosteri.ts'), 'utf8');
    const copy = ours.slice(
      ours.indexOf('export const FEELING_MOVES'),
      ours.indexOf('\n};\n', ours.indexOf('export const FEELING_MOVES')),
    );
    const strip = (t: string) =>
      t
        .replace(/\/\/.*$/gm, '')
        .replace(/\s+/g, '')
        .replace(/\bLIN\b/g, 'LINEAR');
    expect(strip(copy)).toBe(strip(block));
    expect(Object.keys(FEELING_MOVES)).toEqual(LOOK.EMOS.map(([id]) => id));
  });

  it('has its keyframes in order in every piece and probe', () => {
    const looks = catalog.readyLooks.map((l) => l.code);
    for (const piece of gosteri('c:krem e:koyu h:tavsan', looks))
      expect(checkKeyframes(piece.lottie), piece.name).toEqual([]);
    for (const probe of probes()) expect(checkKeyframes(probe.lottie), probe.id).toEqual([]);
    for (const code of looks) expect(checkKeyframes(duygular(code).lottie), code).toEqual([]);
    expect(Object.keys(VERDICTS).sort()).toEqual(
      probes()
        .map((p) => p.id)
        .sort(),
    );
  });

  it('finds a face for every feeling of every ready look', () => {
    for (const { code } of catalog.readyLooks) {
      const { plain, feelings } = feelingPieces(code);
      expect(plain).not.toBe('');
      expect(feelings.map((f) => f.id)).toEqual(LOOK.EMOS.map(([id]) => id));
      for (const f of feelings) expect(f.face, `${code} ${f.id}`).not.toBe('');
    }
  });

  it('catches keyframes Skottie would drop', () => {
    const bad = {
      nm: 'x',
      layers: [
        {
          ks: {
            p: { a: 1, k: [{ t: 0 }, { t: 12 }, { t: 10 }] },
            s: { a: 1, k: [{ t: 5 }, { t: 5 }] },
          },
        },
      ],
    };
    expect(checkKeyframes(bad)).toHaveLength(2);
  });
});
