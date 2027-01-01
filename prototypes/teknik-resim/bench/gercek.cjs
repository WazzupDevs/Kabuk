// Permanent check on real photographs: node bench/gercek.cjs (needs Playwright, which decodes the jpg and
// runs the engine in the browser it is meant for). Also holds the orange sample to its known findings.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const page = path.join(__dirname, '../page'),
  real = path.join(__dirname, 'gercek');
const jpg = (f) => `data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}`;
const read = (text, H) =>
  text
    .trim()
    .split('\n')
    .map((row, i) => {
      const n = row
          .replace(/[a-z]+/g, '')
          .trim()
          .split(/\s+/)
          .map(Number),
        rad = Math.PI / 180,
        line = { id: i + 1, dashed: /kesik/.test(row) };
      if (/daire|yay/.test(row)) {
        const full = /daire/.test(row);
        return {
          ...line,
          arc: true,
          full,
          cx: n[0],
          cy: H - n[1],
          r: n[2],
          a0: full ? 0 : -n[4] * rad,
          a1: full ? 2 * Math.PI : -n[3] * rad,
        };
      }
      return { ...line, x1: n[0], y1: H - n[1], x2: n[2], y2: H - n[3] };
    });
// The sample's answer is read out of the page itself, so the two cannot drift apart.
const sample = fs
  .readFileSync(path.join(page, 'app.js'), 'utf8')
  .match(/const SAMPLE = \{[\s\S]*?lines:\s*'([^']+)'/)[1]
  .replace(/\\n/g, '\n');
const answer = fs.readFileSync(path.join(real, 'gipta-01.txt'), 'utf8');
const photo = jpg(path.join(real, 'gipta-01.jpg'));
// Corners of the ruled area in the photo, clockwise from the photo's own top left.
const corners = [
  [252, 349],
  [1443, 306],
  [1488, 2099],
  [213, 2064],
];
const nudge = [
  [-9, 12],
  [11, -13],
  [-12, 10],
  [12, -9],
];
const A4 = { W: 270, H: 190 };
const near = (r, W, H) => Math.abs(r.calib.size.W - W) <= 3 && Math.abs(r.calib.size.H - H) <= 3;
const locked = (r) => r.ok && r.calib.cover >= 0.9 && r.calib.err < 0.1 && near(r, 270, 190);
const clean = (r) =>
  locked(r) &&
  !r.findings.length &&
  r.aside.tarama >= 2 &&
  r.lines.filter((l) => l.state === 'found').length >= 60;
const cases = {
  'kendiliğinden bulunan köşe': { img: photo, lines: answer, ...A4, ok: clean },
  'elle konan köşe, fotoğraf yan': { img: photo, lines: answer, ...A4, corners, ok: clean },
  'elle kaba konan köşe': {
    img: photo,
    lines: answer,
    ...A4,
    corners: corners.map((c, i) => [c[0] + nudge[i][0], c[1] + nudge[i][1]]),
    ok: clean,
  },
  'cevapta yanlış boyut, elle köşe: uyarır ama çözer': {
    img: photo,
    lines: answer,
    W: 274,
    H: 216,
    corners,
    ok: (r) => r.ok && r.warn.includes('boyut') && r.findings.every((f) => f.conf <= 0.5),
  },
  'cevapta yanlış boyut, otomatik: köşeler fotoğrafın içinde': {
    img: photo,
    lines: answer,
    W: 180,
    H: 250,
    ok: (r, w, h) =>
      r.ok || r.corners.every(([x, y]) => x > 20 && y > 20 && x < w - 20 && y < h - 20),
  },
  // Three true mistakes planted in the answer: an extra hole, a moved edge, and a hatched step left out.
  'cevap değişince hata yine bulunur': {
    img: photo,
    lines: answer
      .replace('195 115 195 95', '201 115 201 95')
      .replace('75 75 75 55\n', '')
      .concat('daire 220 60 9'),
    ...A4,
    ok: (r) =>
      locked(r) &&
      r.findings.some((f) => f.kind === 'kaymis' && Math.abs(f.mm - 6.3) < 1.5) &&
      r.findings.some((f) => f.kind === 'eksik' && f.line.arc) &&
      r.findings.some((f) => f.kind === 'fazla' && Math.abs(f.line.x1 - 75) < 2),
  },
  'turuncu örnek': {
    img: jpg(path.join(page, 'ornek.jpg')),
    lines: sample,
    W: 180,
    H: 250,
    ok: (r) => r.ok && r.findings.length === 5,
  },
};
(async () => {
  const browser = await chromium.launch();
  const names = Object.keys(cases);
  let bad = 0;
  const work = async () => {
    const tab = await browser.newPage();
    await tab.addScriptTag({ path: path.join(page, 'core.js') });
    for (let name; (name = names.shift());) {
      const c = cases[name];
      const r = await tab.evaluate(
        async ({ src, tpl, corners }) => {
          const i = new Image();
          i.src = src;
          await i.decode();
          const c = document.createElement('canvas');
          c.width = i.naturalWidth;
          c.height = i.naturalHeight;
          const g = c.getContext('2d');
          g.drawImage(i, 0, 0);
          const r = TR.analyze(g.getImageData(0, 0, c.width, c.height), tpl, { tol: 2, corners });
          delete r.rect;
          return { ...r, size: [c.width, c.height] };
        },
        {
          src: c.img,
          corners: c.corners,
          tpl: { W: c.W, H: c.H, masks: [], lines: read(c.lines, c.H) },
        },
      );
      const good = c.ok(r, ...r.size);
      if (!good) bad++;
      console.log(
        good ? 'GEÇTİ ' : 'KALDI ',
        name,
        `${r.ms} ms`,
        good
          ? ''
          : JSON.stringify([
              r.reason,
              r.warn,
              r.calib,
              r.corners,
              r.aside,
              r.findings?.map((f) => [f.kind, f.part, f.id, +f.mm.toFixed(1), +f.conf.toFixed(2)]),
            ]),
      );
    }
  };
  await Promise.all([work(), work(), work()]);
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
