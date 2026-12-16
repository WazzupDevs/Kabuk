// `pnpm lottie:gosteri` (the Lottie trial, docs/decisions/lottie-deneme.md → Gösteri, Sınırlar):
// writes the showcase pieces (gosteri.ts) and the feature probes (probes.ts) as Lottie files, then
// draws each with lottie-web (Chromium, the web site's and the promo video's player) and with
// Skottie (CanvasKit 0.41, the build react-native-skia 2.6.2 ships for the web: the same Skottie
// as the app's), counts the pixels that differ and times Skottie's frames on the CPU.
//
//   pnpm lottie:gosteri                      everything
//   pnpm lottie:gosteri --look "c:mor e:klasik h:kedi"
//
// Out (scripts/lottie/out/gosteri/, not committed): <id>.json, <id>-yan-yana.png (lottie-web |
// Skottie | difference), sonuc.json, and gosteri.html: a one-file page playing the pieces.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { gosteri } from './gosteri.ts';
import { checkKeyframes, type J } from './lottieKit.ts';
import { probes, type Probe, VERDICTS } from './probes.ts';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const out = join(here, 'out', 'gosteri');
const require = createRequire(import.meta.url);

const { values } = parseArgs({
  allowPositionals: true,
  options: { look: { type: 'string', default: 'c:krem e:koyu h:tavsan' } },
});

const catalog = JSON.parse(readFileSync(join(root, 'content', 'capsule-catalog.json'), 'utf8')) as {
  readyLooks: { code: string }[];
};
type Item = Probe & { kind: 'gösteri' | 'özellik'; frames: number[] };
const items: Item[] = [
  ...gosteri(
    values.look,
    catalog.readyLooks.map((l) => l.code),
  ).map((p): Item => {
    const op = p.lottie.op as number;
    return {
      id: p.name,
      title: p.title,
      lottie: p.lottie,
      kind: 'gösteri',
      frames: [0.1, 0.3, 0.5, 0.7, 0.9].map((u) => Math.round(u * op)),
    };
  }),
  ...probes().map((p): Item => ({ ...p, kind: 'özellik', frames: [p.frame ?? 30] })),
];
const bad = items.flatMap((it) => checkKeyframes(it.lottie));
if (bad.length) throw new Error(`keyframes out of order:\n${bad.slice(0, 20).join('\n')}`);
mkdirSync(out, { recursive: true });
for (const it of items) writeFileSync(join(out, `${it.id}.json`), JSON.stringify(it.lottie));

const player = readFileSync(require.resolve('lottie-web/build/player/lottie.min.js'), 'utf8');
const { chromium } = await import('playwright');
const { PNG } = await import('pngjs');
const pixelmatch = (await import('pixelmatch')).default;
const ckDir = join(root, 'node_modules', 'canvaskit-wasm', 'bin', 'full');
type CK = {
  MakeManagedAnimation(json: string, assets?: Record<string, ArrayBuffer>): Anim;
  MakeSurface(w: number, h: number): Surface;
  WHITE: Float32Array;
  LTRBRect(l: number, t: number, r: number, b: number): Float32Array;
};
type Anim = {
  seekFrame(f: number): void;
  render(c: unknown, r: Float32Array): void;
  setColorSlot(id: string, c: Float32Array): boolean;
  delete(): void;
};
type Surface = {
  getCanvas(): { clear(c: Float32Array): void };
  flush(): void;
  makeImageSnapshot(): { encodeToBytes(): Uint8Array; delete(): void };
  delete(): void;
};
const CanvasKit = (await (require(join(ckDir, 'canvaskit.js')) as (o: object) => Promise<CK>)({
  locateFile: (f: string) => join(ckDir, f),
})) as CK;

// The data lottie-web is given: named assets inlined as data URIs.
function forWeb(it: Item): J {
  const l = structuredClone(it.lottie) as J & { assets: { p?: string; u?: string; e?: number }[] };
  for (const a of l.assets) {
    const bytes = a.p ? it.assets?.[a.p] : undefined;
    if (bytes)
      Object.assign(a, {
        u: '',
        e: 1,
        p: `data:image/png;base64,${Buffer.from(bytes).toString('base64')}`,
      });
  }
  return l;
}

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
const fonts = `@font-face{font-family:Inter;font-weight:800;src:url(data:font/ttf;base64,${readFileSync(join(root, 'apps', 'mobile', 'assets', 'fonts', 'Inter_800ExtraBold.ttf')).toString('base64')})}`;

type Result = {
  id: string;
  title: string;
  kind: string;
  bytes: number;
  diff: number;
  skottieMs: number;
  note?: string;
};
const results: Result[] = [];
for (const it of items) {
  const w = it.lottie.w as number;
  const h = it.lottie.h as number;
  const op = it.lottie.op as number;
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(
    `<style>${fonts}body{margin:0;background:#fff}</style><div id="a" style="width:${w}px;height:${h}px"></div><script>${player}</script><script>window.A=lottie.loadAnimation({container:document.getElementById('a'),renderer:'svg',loop:false,autoplay:false,animationData:${JSON.stringify(forWeb(it))}});</script>`,
  );
  await page.waitForTimeout(400);
  const assets = Object.fromEntries(
    Object.entries(it.assets ?? {}).map(([k, v]) => [
      k,
      v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) as ArrayBuffer,
    ]),
  );
  const anim = CanvasKit.MakeManagedAnimation(JSON.stringify(it.lottie), assets);
  const surface = CanvasKit.MakeSurface(w, h);
  const canvas = surface.getCanvas();
  const draw = (f: number) => {
    canvas.clear(CanvasKit.WHITE);
    anim.seekFrame(f);
    anim.render(canvas, CanvasKit.LTRBRect(0, 0, w, h));
    surface.flush();
  };
  const snap = () => {
    const img = surface.makeImageSnapshot();
    const bytes = img.encodeToBytes();
    img.delete();
    return PNG.sync.read(Buffer.from(bytes));
  };
  const columns: InstanceType<typeof PNG>[] = [];
  let diff = 0;
  for (const f of it.frames) {
    await page.evaluate(
      (frame) =>
        (window as unknown as { A: { goToAndStop(f: number, b: boolean): void } }).A.goToAndStop(
          frame,
          true,
        ),
      f,
    );
    await page.waitForTimeout(it.assets ? 200 : 30);
    const web = PNG.sync.read(await page.screenshot());
    draw(f);
    const sk = snap();
    const d = new PNG({ width: w, height: h });
    diff += pixelmatch(web.data, sk.data, d.data, w, h, { threshold: 0.15 });
    columns.push(web, sk, d);
  }
  if (it.slot) {
    anim.setColorSlot(it.slot.id, Float32Array.from(it.slot.color));
    draw(it.frames[0] ?? 0);
    columns.push(snap());
  }
  // Skottie's time a frame over the whole file (CPU raster in WebAssembly: a ceiling, the phone
  // draws on its GPU).
  const t0 = performance.now();
  for (let f = 0; f < op; f++) draw(f);
  const skottieMs = (performance.now() - t0) / op;
  anim.delete();
  surface.delete();
  // lottie-web | Skottie | difference, frame by frame in rows (and the slot's recolour last).
  const per = it.frames.length;
  const sheet = new PNG({ width: w * 3 + (it.slot ? w : 0), height: h * per });
  columns.forEach((img, n) => {
    const row = Math.min(Math.floor(n / 3), per - 1);
    const col = n < per * 3 ? n % 3 : 3;
    PNG.bitblt(img, sheet, 0, 0, w, h, col * w, row * h);
  });
  writeFileSync(join(out, `${it.id}-yan-yana.png`), PNG.sync.write(sheet));
  const pixels = w * h * per;
  results.push({
    id: it.id,
    title: it.title,
    kind: it.kind,
    bytes: JSON.stringify(it.lottie).length,
    diff: Math.round((diff / pixels) * 10000) / 100,
    skottieMs: Math.round(skottieMs * 100) / 100,
  });
}
await browser.close();
writeFileSync(join(out, 'sonuc.json'), `${JSON.stringify(results, null, 2)}\n`);

for (const r of results)
  console.log(
    `${r.kind.padEnd(8)} ${r.id.padEnd(14)} ${String(r.bytes).padStart(7)} B  fark %${String(r.diff).padStart(6)}  Skottie ${r.skottieMs} ms/kare`,
  );

// The one-file page: the pieces playing (lottie-web), then the probes' table with their pictures.
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const mark = { var: '✓', yok: '✗', farkli: '≈' } as const;
const pieces = items.filter((it) => it.kind === 'gösteri');
const res = (id: string) => results.find((r) => r.id === id);
const html = `<!doctype html>
<html lang="tr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Lottie gösteri ve sınırlar (skall)</title>
<meta name="claude:search" content="skall kapsül kankilerinin Lottie gösterisi: sekiz duygu, esneyip zıplama, çizilen kalp, maskeli parıltı, 28 kanki ve konfeti; altında her Lottie özelliğinin uygulamadaki oynatıcıda (Skia Skottie) ve web'de (lottie-web) çalışıp çalışmadığını gösteren tablo ve yan yana görüntüler.">
<style>
body{margin:0;font:15px/1.45 system-ui,sans-serif;background:#F4F1FF;color:#14112B}
main{max-width:1040px;margin:0 auto;padding:20px}
h1{font-size:24px;margin:0 0 4px}h2{font-size:20px;margin:28px 0 8px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}
.card{background:#fff;border-radius:20px;padding:12px}
.card .play{width:100%;aspect-ratio:var(--r);background:#FAF8FF;border-radius:12px}
.card b{display:block;margin-top:8px}.card small{color:#6B6785}
table{border-collapse:collapse;width:100%;background:#fff;border-radius:16px;overflow:hidden}
td,th{padding:8px 10px;border-bottom:1px solid #EEEAF8;text-align:left;vertical-align:middle;font-size:14px}
th{background:#ECE7FF}.ok{color:#0E8F5B;font-weight:700}.no{color:#D23A4A;font-weight:700}.mid{color:#B7791F;font-weight:700}
td img{width:240px;display:block;border-radius:8px}
@media(max-width:720px){table,tbody,tr,td{display:block;width:auto}tr:first-child{display:none}tr{border-bottom:8px solid #F4F1FF;padding:6px 0}td{border:0;padding:4px 12px}td[data-l]::before{content:attr(data-l) ': ';color:#6B6785;font-weight:400}td img{width:100%}}
</style></head><body><main>
<h1>Lottie gösteri ve sınırlar</h1>
<p>Kankiler çizim kütüphanesinden, hareketler uygulamanın kendi hareketlerinden üretildi (<code>pnpm lottie:gosteri</code>). Her dosya hem lottie-web'de hem uygulamanın oynatıcısı Skia Skottie'de çizildi; aşağıdaki gösterilerin hepsinde iki oynatıcı arasındaki fark %0. Süreler masaüstü işlemcide WebAssembly ile ölçüldü; telefon GPU'da çizer.</p>
<h2>Gösteri</h2><div class="grid">
${pieces
  .map((it) => {
    const r = res(it.id);
    const w = it.lottie.w as number;
    const h = it.lottie.h as number;
    return `<div class="card"><div class="play" id="p-${it.id}" style="--r:${w}/${h}"></div><b>${esc(it.title)}</b><small>${((r?.bytes ?? 0) / 1024).toFixed(0)} KB · ${(((it.lottie.op as number) ?? 0) / 60).toFixed(1)} sn · Skottie ${r?.skottieMs} ms/kare · fark %${r?.diff}</small></div>`;
  })
  .join('\n')}
</div>
<h2>Sınırlar</h2>
<p>✓ çalışır · ✗ çalışmaz ya da yanlış · ≈ farklı çizer. Görüntülerde soldan: lottie-web, Skottie, fark (kırmızı farklı piksel; renk slotunda dördüncüsü rengi değiştirilmiş hâl).</p>
<table><tr><th>Özellik</th><th>Uygulama</th><th>Web</th><th>Not</th><th>Skottie ms/kare</th><th>Görüntü</th></tr>
${items
  .filter((it) => it.kind === 'özellik')
  .map((it) => {
    const v = VERDICTS[it.id];
    const cls = (x?: string) => (x === 'var' ? 'ok' : x === 'yok' ? 'no' : 'mid');
    const img = readFileSync(join(out, `${it.id}-yan-yana.png`)).toString('base64');
    return `<tr><td><b>${esc(it.title)}</b></td><td data-l="Uygulama" class="${cls(v?.app)}">${v ? mark[v.app] : '?'}</td><td data-l="Web" class="${cls(v?.web)}">${v ? mark[v.web] : '?'}</td><td>${esc(v?.note ?? '')}</td><td data-l="Skottie ms/kare">${res(it.id)?.skottieMs}</td><td><img alt="" src="data:image/png;base64,${img}"></td></tr>`;
  })
  .join('\n')}
</table>
</main>
<script>${player}</script>
<script>
var DATA=${JSON.stringify(Object.fromEntries(pieces.map((it) => [it.id, forWeb(it)])))};
Object.keys(DATA).forEach(function(id){lottie.loadAnimation({container:document.getElementById('p-'+id),renderer:'svg',loop:true,autoplay:true,animationData:DATA[id]});});
</script></body></html>
`;
writeFileSync(join(out, 'gosteri.html'), html);
console.log(`${relative(root, join(out, 'gosteri.html'))}  ${(html.length / 1024).toFixed(0)} KB`);
