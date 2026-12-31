// Runs the engine on papers from make.py and scores it. usage: node run.mjs DIR [--v]
import fs from 'node:fs';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import '../page/core.js';
const dir = process.argv[2],
  opts = process.argv.includes('serbest') ? { tol: 2 } : { free: false },
  verbose = process.argv.includes('--v');
const sum = { truth: 0, found: 0, wrong: 0, askFound: 0, askWrong: 0, fail: 0, n: 0, ms: 0 },
  kinds = {},
  err = [];
const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .sort();
const analysed = new Map();
if (!isMainThread) {
  for (const file of files.filter((_, i) => i % 4 === workerData))
    parentPort.postMessage([file, analyse(file)]);
  process.exit(0);
}
await Promise.all(
  [0, 1, 2, 3].map(
    (k) =>
      new Promise((done, bad) => {
        const w = new Worker(fileURLToPath(import.meta.url), {
          argv: process.argv.slice(2),
          workerData: k,
        });
        w.on('message', ([f, r]) => analysed.set(f, r))
          .on('error', bad)
          .on('exit', done);
      }),
  ),
);
function analyse(file) {
  const m = JSON.parse(fs.readFileSync(path.join(dir, file)));
  const img = {
    data: fs.readFileSync(path.join(dir, file.replace('.json', '.rgba'))),
    width: m.width,
    height: m.height,
  };
  const rad = Math.PI / 180;
  const lines = m.lines.map((l) =>
    l.arc
      ? { ...l, cy: m.H - l.cy, full: l.a1 - l.a0 === 360, a0: -l.a1 * rad, a1: -l.a0 * rad }
      : { ...l, y1: m.H - l.y1, y2: m.H - l.y2 },
  );
  const r = TR.analyze(img, { W: m.W, H: m.H, masks: [], lines }, opts);
  delete r.rect;
  // Outline finder on its own: worst corner error of the first guess, in mm.
  const q = TR.detectQuads(img)[0],
    px = Math.hypot(m.corners[1][0] - m.corners[0][0], m.corners[1][1] - m.corners[0][1]) / m.W;
  r.outline = q
    ? Math.max(
        ...m.corners.map((c) => Math.min(...q.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])))),
      ) / px
    : 999;
  return r;
}
for (const file of files) {
  const m = JSON.parse(fs.readFileSync(path.join(dir, file))),
    flip = (y) => m.H - y;
  const r = analysed.get(file);
  sum.n++;
  sum.ms += r.ms;
  sum.truth += m.truth.length;
  if (!r.ok) {
    sum.fail++;
    console.log(file, m.colour, 'FAIL', r.reason, r.outline.toFixed(1), JSON.stringify(r.calib));
    continue;
  }
  const left = m.truth.slice(),
    bad = [];
  for (const f of r.findings) {
    const i = left.findIndex((t) => {
      if (t.kind === 'yerlesim' || f.kind === 'yerlesim') return t.kind === f.kind;
      if (t.kind === 'fazla') {
        if (f.kind !== 'fazla') return false;
        if (t.circle) {
          // An arc's own middle has to lie on the true circle; its centre alone is ill defined.
          if (!f.line.arc || f.id) return false;
          const c = f.line,
            a = (c.a0 + c.a1) / 2;
          return (
            Math.abs(
              Math.hypot(
                c.cx + c.r * Math.cos(a) - t.circle[0],
                flip(c.cy + c.r * Math.sin(a)) - t.circle[1],
              ) - t.circle[2],
            ) < 2 && Math.hypot(c.cx - t.circle[0], flip(c.cy) - t.circle[1]) < 6
          );
        }
        if (f.line.arc && !f.id) return false;
        const [a, b, c, d] = t.line,
          mx = (f.line.x1 + f.line.x2) / 2 - a,
          my = flip((f.line.y1 + f.line.y2) / 2) - b,
          L = Math.hypot(c - a, d - b);
        return (
          Math.abs(mx * (d - b) - my * (c - a)) / L < 2 &&
          (mx * (c - a) + my * (d - b)) / L > 0 &&
          (mx * (c - a) + my * (d - b)) / L < L
        );
      }
      return t.id === f.id;
    });
    const k = (kinds[f.kind] ??= { ok: 0, bad: 0 });
    if (i >= 0) {
      const t = left.splice(i, 1)[0];
      sum.found++;
      k.ok++;
      if (f.ask) sum.askFound++;
      if (t.mm && !t.end && f.kind === 'kaymis') err.push(Math.abs(t.mm - f.mm));
    } else {
      sum.wrong++;
      k.bad++;
      if (f.ask) sum.askWrong++;
      bad.push(
        `${f.kind}${f.part ? '/' + f.part : ''}${f.line.arc ? '(yay)' : ''}#${f.id ?? '-'} ${f.mm.toFixed(1)}mm c${f.conf.toFixed(2)} ${f.why}`,
      );
    }
  }
  if (verbose || left.length || bad.length || r.outline > 6)
    console.log(
      file,
      m.colour,
      `err ${r.calib.err.toFixed(2)} cov ${r.calib.cover.toFixed(2)} outline ${r.outline.toFixed(1)} ${r.ms}ms`,
      r.warn.join(),
      'MISSED',
      JSON.stringify(left),
      'WRONG',
      bad.join(' | '),
    );
}
err.sort((a, b) => a - b);
console.log(
  sum,
  kinds,
  'shift error median',
  err[err.length >> 1]?.toFixed(2),
  'p90',
  err[Math.floor(err.length * 0.9)]?.toFixed(2),
);
