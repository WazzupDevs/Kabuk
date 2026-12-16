// The Lottie trial's feature probes (docs/decisions/lottie-deneme.md → Sınırlar): one small file
// per Lottie feature, drawn by lottie-web and by Skia's Skottie (CanvasKit, the same engine as the
// app's player) to see which features the app can use. Each is 200 × 200, one second at 60 fps.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  anim,
  doc,
  ellipse,
  fill,
  group,
  hex,
  type J,
  layerKs,
  LINEAR,
  rect,
  shapeLayer,
  SINE,
  stroke,
  tr,
  trim,
} from './lottieKit.ts';
import type { LottieShape } from './svgLottie.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export type Probe = {
  id: string;
  title: string;
  lottie: J;
  // Bytes the player is given by name (CanvasKit's and the app's asset map).
  assets?: Record<string, Uint8Array>;
  // A colour slot to set after loading (Skottie's setColorSlot).
  slot?: { id: string; color: number[] };
  // The frame compared (default the middle).
  frame?: number;
};

// What each player did with the probe (read off the side-by-side pictures, 16 Aralık; `pnpm
// lottie:gosteri` draws them again): `var` drawn as meant, `yok` left out or drawn wrong, `farkli`
// drawn, but not as the other player draws it. Skottie stands for the app.
export type Verdict = 'var' | 'yok' | 'farkli';
export const VERDICTS: Record<string, { app: Verdict; web: Verdict; note: string }> = {
  trim: { app: 'var', web: 'var', note: 'Çizilerek beliren çizgi.' },
  repeater: { app: 'var', web: 'var', note: 'Kopyalarla halka, ışın.' },
  merge: { app: 'var', web: 'yok', note: 'lottie-web birleştirmeyi yok sayar; web için kullanma.' },
  'grad-radial': { app: 'var', web: 'var', note: '' },
  'grad-stroke': { app: 'var', web: 'var', note: '' },
  dash: { app: 'var', web: 'var', note: 'Kayan kesik çizgi.' },
  polystar: { app: 'var', web: 'var', note: '' },
  round: { app: 'var', web: 'var', note: '' },
  offset: { app: 'var', web: 'var', note: '' },
  pucker: { app: 'var', web: 'var', note: '' },
  zigzag: { app: 'yok', web: 'var', note: 'Skottie zig zag çizmez; uygulamada kullanma.' },
  mask: { app: 'var', web: 'var', note: '' },
  'mask-feather': { app: 'var', web: 'yok', note: 'Yumuşak kenarı yalnız Skottie çizer.' },
  'matte-inv': { app: 'var', web: 'var', note: 'İşlemcide pahalı (katman ayrı çizilir).' },
  'matte-luma': { app: 'var', web: 'var', note: 'İşlemcide en pahalısı; az kullan.' },
  shadow: { app: 'var', web: 'yok', note: 'lottie-web gölgeyi bozuk çizer; web için kullanma.' },
  blur: { app: 'var', web: 'var', note: 'Pahalı; küçük alanda kullan.' },
  'fill-effect': { app: 'var', web: 'var', note: 'Bütün katmanı tek renge boyar.' },
  blend: { app: 'var', web: 'var', note: '' },
  '3d': {
    app: 'farkli',
    web: 'farkli',
    note: 'Skottie perspektifle, lottie-web düz çizer; kullanma.',
  },
  expression: {
    app: 'yok',
    web: 'var',
    note: 'Uygulamada ifade motoru yok; anahtar kareye çevir.',
  },
  autoorient: { app: 'var', web: 'var', note: '' },
  parent: { app: 'var', web: 'var', note: '' },
  slot: {
    app: 'var',
    web: 'yok',
    note: 'Uygulama rengi çalışırken değiştirir (setColorSlot); web varsayılanı çizer.',
  },
  text: {
    app: 'var',
    web: 'farkli',
    note: 'Yazı tipi adıyla verilir (fName); lottie-web harf aralığını farklı yapar.',
  },
  image: { app: 'var', web: 'var', note: 'Resim adıyla verilir (uygulamanın asset haritası).' },
};

const T = 60;
const MOR = '#8C6CFF';
const PEMBE = '#FF5C93';
const NANE = '#4FD1A5';
const INK = '#14112B';
const centre = layerKs({ p: anim([[0, [100, 100, 0]]]) });
const L = (nm: string, shapes: LottieShape[], ks: J = layerKs(), extra: J = {}) =>
  shapeLayer(nm, shapes, ks, T, extra);
const one = (id: string, title: string, layers: J[], extra: J = {}): Probe => ({
  id,
  title,
  lottie: doc(id, 200, 200, T, layers, extra),
});
const gradient = (stops: number[][], alpha?: number[][]) => ({
  p: stops.length,
  k: anim([[0, [...stops.flat(), ...(alpha ?? []).flat()]]]),
});
const circlePath = (cx: number, cy: number, r: number) => {
  const k = 0.5523 * r;
  return {
    v: [
      [cx, cy - r],
      [cx + r, cy],
      [cx, cy + r],
      [cx - r, cy],
    ],
    i: [
      [-k, 0],
      [0, -k],
      [k, 0],
      [0, k],
    ],
    o: [
      [k, 0],
      [0, k],
      [-k, 0],
      [0, -k],
    ],
    c: true,
  };
};
const star = (extra: LottieShape[] = []) =>
  group('yıldız', [
    {
      ty: 'sr',
      sy: 1,
      d: 1,
      pt: anim([[0, 5]]),
      p: anim([[0, [0, 0]]]),
      r: anim([[0, 0]]),
      ir: anim([[0, 34]]),
      is: anim([[0, 0]]),
      or: anim([[0, 80]]),
      os: anim([[0, 0]]),
    },
    ...extra,
    fill(MOR),
  ]);
const effect = (ty: number, nm: string, mn: string, values: [number, string, unknown][]) => ({
  ty,
  nm,
  mn,
  np: values.length + 2,
  ix: 1,
  en: 1,
  ef: values.map(([t, n, v], i) => ({
    ty: t,
    nm: n,
    mn: `${mn}-000${i + 1}`,
    ix: i + 1,
    v: anim([[0, v as number]]),
  })),
});

export function probes(): Probe[] {
  const out: Probe[] = [];
  out.push(
    one('trim', 'Trim paths', [
      L(
        'halka',
        [
          ellipse(0, 0, 130),
          trim(
            anim([[0, 0]]),
            anim([
              [0, 0, SINE],
              [T, 100],
            ]),
          ),
          stroke(MOR, 16),
        ],
        centre,
      ),
    ]),
  );
  out.push(
    one('repeater', 'Repeater', [
      L(
        'ışın',
        [
          group('kopya', [
            group('çubuk', [rect(-8, -80, 16, 40, 8), fill(PEMBE)]),
            {
              ty: 'rp',
              c: anim([[0, 10]]),
              o: anim([[0, 0]]),
              m: 1,
              tr: {
                ty: 'tr',
                p: anim([[0, [0, 0]]]),
                a: anim([[0, [0, 0]]]),
                s: anim([[0, [100, 100]]]),
                r: anim([[0, 36]]),
                so: anim([[0, 100]]),
                eo: anim([[0, 25]]),
              },
            },
          ]),
        ],
        centre,
      ),
    ]),
  );
  out.push(
    one('merge', 'Merge paths (çıkar)', [
      L('birleşim', [
        group('ikisi', [
          rect(30, 30, 110, 110, 12),
          ellipse(130, 130, 100),
          { ty: 'mm', mm: 3 },
          fill(MOR),
        ]),
      ]),
    ]),
  );
  out.push(
    one('grad-radial', 'Radyal gradyan', [
      L('top', [
        group('top', [
          ellipse(100, 100, 160),
          {
            ty: 'gf',
            o: anim([[0, 100]]),
            r: 1,
            s: anim([[0, [80, 70]]]),
            e: anim([[0, [180, 100]]]),
            t: 2,
            h: anim([[0, 0]]),
            a: anim([[0, 0]]),
            g: gradient([
              [0, ...hex('#FFFFFF').slice(0, 3)],
              [0.5, ...hex(NANE).slice(0, 3)],
              [1, ...hex('#00B8A9').slice(0, 3)],
            ]),
          },
        ]),
      ]),
    ]),
  );
  out.push(
    one('grad-stroke', 'Gradyanlı çizgi', [
      L('çizgi', [
        group('çizgi', [
          ellipse(100, 100, 130),
          {
            ty: 'gs',
            o: anim([[0, 100]]),
            w: anim([[0, 18]]),
            lc: 2,
            lj: 2,
            ml: 4,
            s: anim([[0, [35, 100]]]),
            e: anim([[0, [165, 100]]]),
            t: 1,
            g: gradient([
              [0, ...hex(MOR).slice(0, 3)],
              [1, ...hex(PEMBE).slice(0, 3)],
            ]),
          },
        ]),
      ]),
    ]),
  );
  out.push(
    one('dash', 'Kesikli çizgi', [
      L(
        'kesik',
        [
          ellipse(0, 0, 130),
          stroke(INK, 10, {
            d: [
              { n: 'd', nm: 'dash', v: anim([[0, 22]]) },
              { n: 'g', nm: 'gap', v: anim([[0, 14]]) },
              {
                n: 'o',
                nm: 'offset',
                v: anim([
                  [0, 0, LINEAR],
                  [T, 72],
                ]),
              },
            ],
          }),
        ],
        centre,
      ),
    ]),
  );
  out.push(one('polystar', 'Yıldız (polystar)', [L('yıldız', [star()], centre)]));
  out.push(
    one('round', 'Köşe yuvarlama', [
      L('yıldız', [star([{ ty: 'rd', r: anim([[0, 18]]) }])], centre),
    ]),
  );
  out.push(
    one('offset', 'Offset path', [
      L(
        'dış',
        [
          group('kare', [
            rect(-50, -50, 100, 100),
            {
              ty: 'op',
              a: anim([
                [0, 0, SINE],
                [T, 24],
              ]),
              lj: 2,
              ml: anim([[0, 4]]),
            },
            fill(NANE),
          ]),
        ],
        centre,
      ),
    ]),
  );
  out.push(
    one('pucker', 'Pucker / bloat', [
      L(
        'kare',
        [
          group('kare', [
            rect(-60, -60, 120, 120),
            {
              ty: 'pb',
              a: anim([
                [0, 0, SINE],
                [T, -60],
              ]),
            },
            fill(PEMBE),
          ]),
        ],
        centre,
      ),
    ]),
  );
  out.push(
    one('zigzag', 'Zig zag', [
      L(
        'dalga',
        [
          group('dalga', [
            ellipse(0, 0, 130),
            { ty: 'zz', r: anim([[0, 12]]), s: anim([[0, 10]]), pt: anim([[0, 2]]) },
            stroke(MOR, 6),
          ]),
        ],
        centre,
      ),
    ]),
  );
  const maskedSquare = (masks: J[]) =>
    L('kare', [group('kare', [rect(20, 20, 160, 160, 16), fill(MOR)])], layerKs(), {
      hasMask: true,
      masksProperties: masks,
    });
  out.push(
    one('mask', 'Maske (ekle, çıkar)', [
      maskedSquare([
        {
          inv: false,
          mode: 'a',
          pt: anim([[0, circlePath(100, 100, 80)]]),
          o: anim([[0, 100]]),
          x: anim([[0, 0]]),
          nm: 'dış',
        },
        {
          inv: false,
          mode: 's',
          pt: anim([[0, circlePath(100, 100, 36)]]),
          o: anim([[0, 100]]),
          x: anim([[0, 0]]),
          nm: 'iç',
        },
      ]),
    ]),
  );
  out.push(
    one('mask-feather', 'Maske yumuşatma', [
      maskedSquare([
        {
          inv: false,
          mode: 'a',
          pt: anim([[0, circlePath(100, 100, 60)]]),
          o: anim([[0, 100]]),
          x: anim([[0, 0]]),
          f: anim([[0, [30, 30]]]),
          nm: 'yumuşak',
        },
      ]),
    ]),
  );
  const matteShape = L(
    'maske',
    [group('daire', [ellipse(100, 100, 120), fill('#FFFFFF')])],
    layerKs(),
    { td: 1 },
  );
  const stripes = L(
    'şerit',
    [0, 1, 2, 3, 4].map((n) =>
      group(`şerit ${n}`, [rect(0, n * 40, 200, 20), fill(n % 2 ? NANE : PEMBE)]),
    ),
    layerKs(),
  );
  out.push(one('matte-inv', 'Ters alfa maskesi', [matteShape, { ...stripes, tt: 2 }]));
  out.push(
    one('matte-luma', 'Parlaklık maskesi', [
      L(
        'maske',
        [
          group('ışık', [
            rect(0, 0, 200, 200),
            {
              ty: 'gf',
              o: anim([[0, 100]]),
              r: 1,
              s: anim([[0, [0, 0]]]),
              e: anim([[0, [200, 0]]]),
              t: 1,
              g: gradient([
                [0, 0, 0, 0],
                [1, 1, 1, 1],
              ]),
            },
          ]),
        ],
        layerKs(),
        { td: 1 },
      ),
      { ...stripes, tt: 3 },
    ]),
  );
  out.push(
    one('shadow', 'Gölge efekti', [
      L('kare', [group('kare', [rect(-50, -50, 100, 100, 20), fill(PEMBE)])], centre, {
        ef: [
          effect(25, 'Drop Shadow', 'ADBE Drop Shadow', [
            [2, 'Shadow Color', [0.08, 0.07, 0.17, 1]],
            [0, 'Opacity', 140],
            [0, 'Direction', 135],
            [0, 'Distance', 14],
            [0, 'Softness', 18],
          ]),
        ],
      }),
    ]),
  );
  out.push(
    one('blur', 'Bulanıklık efekti', [
      L('kare', [group('kare', [rect(-50, -50, 100, 100, 20), fill(MOR)])], centre, {
        ef: [
          effect(29, 'Gaussian Blur', 'ADBE Gaussian Blur 2', [
            [0, 'Blurriness', 24],
            [7, 'Blur Dimensions', 1],
            [7, 'Repeat Edge Pixels', 0],
          ]),
        ],
      }),
    ]),
  );
  out.push(
    one('fill-effect', 'Renk efekti (Fill)', [
      L('kare', [group('kare', [rect(-50, -50, 100, 100, 20), fill(MOR)])], centre, {
        ef: [
          effect(21, 'Fill', 'ADBE Fill', [
            [10, 'Fill Mask', 0],
            [7, 'All Masks', 0],
            [2, 'Color', hex(NANE)],
            [7, 'Invert', 0],
            [0, 'Horizontal Feather', 0],
            [0, 'Vertical Feather', 0],
            [0, 'Opacity', 1],
          ]),
        ],
      }),
    ]),
  );
  out.push(
    one('blend', 'Karışım kipi (çarp)', [
      L('üst', [group('d', [ellipse(125, 100, 110), fill(NANE)])], layerKs(), { bm: 1 }),
      L('alt', [group('d', [ellipse(75, 100, 110), fill(PEMBE)])]),
    ]),
  );
  out.push(
    one(
      '3d',
      '3B katman',
      [
        {
          ...L('kart', [group('kart', [rect(-60, -80, 120, 160, 16), fill(MOR)])]),
          ddd: 1,
          ks: {
            o: anim([[0, 100]]),
            rx: anim([[0, 0]]),
            ry: anim([
              [0, 0, LINEAR],
              [T, 70],
            ]),
            rz: anim([[0, 0]]),
            or: anim([[0, [0, 0, 0]]]),
            p: anim([[0, [100, 100, 0]]]),
            a: anim([[0, [0, 0, 0]]]),
            s: anim([[0, [100, 100, 100]]]),
          },
        },
      ],
      { ddd: 1 },
    ),
  );
  out.push(
    one('expression', 'İfade (expression)', [
      L(
        'top',
        [group('top', [ellipse(0, 0, 50), fill(PEMBE)])],
        layerKs({
          p: {
            a: 0,
            k: [100, 100, 0],
            x: 'var $bm_rt; $bm_rt = [100 + 60 * Math.sin(time * 3.14), 100, 0];',
          },
        }),
      ),
    ]),
  );
  out.push({
    ...one('autoorient', 'Yol boyunca dönme', [
      {
        ...L('ok', [
          group('ok', [
            {
              ty: 'sh',
              ks: anim([
                [
                  0,
                  {
                    v: [
                      [24, 0],
                      [-16, -16],
                      [-16, 16],
                    ],
                    i: [
                      [0, 0],
                      [0, 0],
                      [0, 0],
                    ],
                    o: [
                      [0, 0],
                      [0, 0],
                      [0, 0],
                    ],
                    c: true,
                  },
                ],
              ]),
            },
            fill(INK),
          ]),
        ]),
        ao: 1,
        ks: layerKs({
          p: {
            a: 1,
            k: [
              { t: 0, s: [30, 150, 0], to: [40, -160, 0], ti: [-40, -160, 0], ...SINE },
              { t: T, s: [170, 150, 0] },
            ],
          },
        }),
      },
    ]),
    frame: 12,
  });
  out.push(
    one('parent', 'Ebeveyn katman', [
      {
        ...L(
          'uydu',
          [group('u', [ellipse(0, 0, 30), fill(PEMBE)])],
          layerKs({ p: anim([[0, [60, 0, 0]]]) }),
        ),
        parent: 2,
      },
      L(
        'merkez',
        [group('m', [ellipse(0, 0, 60), fill(MOR)])],
        layerKs({
          p: anim([[0, [100, 100, 0]]]),
          r: anim([
            [0, 0, LINEAR],
            [T, 360],
          ]),
        }),
      ),
    ]),
  );
  // A colour slot (Lottie slots, `sid`): the app can recolour it after loading.
  out.push({
    ...one(
      'slot',
      'Renk slotu',
      [
        L(
          'kare',
          [
            group('kare', [
              rect(-60, -60, 120, 120, 24),
              { ...fill(MOR), c: { a: 0, k: hex(MOR), sid: 'govde' } },
            ]),
          ],
          centre,
        ),
      ],
      {
        slots: { govde: { p: { a: 0, k: hex(MOR) } } },
      },
    ),
    slot: { id: 'govde', color: hex(NANE) },
  });
  // Text set in Inter, the font given by name (no glyphs in the file).
  const inter = readFileSync(
    join(root, 'apps', 'mobile', 'assets', 'fonts', 'Inter_800ExtraBold.ttf'),
  );
  out.push({
    ...one(
      'text',
      'Yazı katmanı',
      [
        {
          ddd: 0,
          ty: 5,
          nm: 'yazı',
          sr: 1,
          ks: layerKs({ p: anim([[0, [100, 118, 0]]]) }),
          ao: 0,
          ip: 0,
          op: T,
          st: 0,
          bm: 0,
          t: {
            d: {
              k: [
                {
                  s: {
                    s: 56,
                    f: 'Inter-ExtraBold',
                    t: 'skall',
                    j: 2,
                    tr: 0,
                    lh: 67,
                    ls: 0,
                    fc: hex(INK).slice(0, 3),
                  },
                  t: 0,
                },
              ],
            },
            p: {},
            m: { g: 1, a: anim([[0, [0, 0]]]) },
            a: [],
          },
        },
      ],
      {
        fonts: {
          list: [{ fName: 'Inter-ExtraBold', fFamily: 'Inter', fStyle: 'ExtraBold', ascent: 72.7 }],
        },
      },
    ),
    assets: { 'Inter-ExtraBold': new Uint8Array(inter) },
  });
  // An image (the app's icon, 128 px) given by name.
  const png = readFileSync(join(root, 'apps', 'mobile', 'assets', 'icon', 'icon.png'));
  out.push({
    ...one(
      'image',
      'Resim',
      [
        {
          ddd: 0,
          ty: 2,
          nm: 'resim',
          refId: 'ikon',
          sr: 1,
          ks: layerKs({
            p: anim([[0, [100, 100, 0]]]),
            a: anim([[0, [512, 512, 0]]]),
            s: anim([[0, [14, 14, 100]]]),
          }),
          ao: 0,
          ip: 0,
          op: T,
          st: 0,
          bm: 0,
        },
      ],
      { assets: [{ id: 'ikon', w: 1024, h: 1024, u: '', p: 'icon.png', e: 0 }] },
    ),
    assets: { 'icon.png': new Uint8Array(png) },
  });
  void tr;
  return out;
}
