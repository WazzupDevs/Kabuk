// `pnpm lottie` (the Lottie trial, docs/decisions/lottie-deneme.md): a capsule buddy's look as a
// looping Lottie file, made from the capsule drawing library (scripts/lottie/kanki.ts).
//
//   pnpm lottie                                   the trial's buddy (Tavşan), into the app's assets
//   pnpm lottie --look "c:krem e:koyu h:tavsan" --name tavsan
//   pnpm lottie --check                           also draws the file without its motion next to
//                                                 the library's SVG in Chromium and counts the
//                                                 pixels that differ
//
// Writes apps/mobile/assets/lottie/kanki-<name>.json (the app's trial screen reads it) and a
// one-file browser preview, scripts/lottie/out/kanki-<name>.html (lottie-web inlined; a dev tool,
// not committed). The ready looks' names and codes are content/capsule-catalog.json → readyLooks.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import LOOK from '../../apps/mobile/src/theme/capsuleDrawing.js';

import { FIG, kankiLottie, parseLook, SCALE, timing } from './kanki.ts';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const require = createRequire(import.meta.url);

const { values } = parseArgs({
  allowPositionals: true,
  options: {
    look: { type: 'string', default: 'c:krem e:koyu h:tavsan' },
    name: { type: 'string', default: 'tavsan' },
    check: { type: 'boolean', default: false },
  },
});
const code = values.look;
const name = values.name;
if (!/^[a-z0-9-]+$/.test(name)) throw new Error('--name: lower-case letters, digits and -');

const lottie = kankiLottie(code, `kanki-${name}`);
const json = JSON.stringify(lottie);
const jsonPath = join(root, 'apps', 'mobile', 'assets', 'lottie', `kanki-${name}.json`);
mkdirSync(dirname(jsonPath), { recursive: true });
writeFileSync(jsonPath, `${json}\n`);

const player = readFileSync(require.resolve('lottie-web/build/player/lottie_svg.min.js'), 'utf8');
const { loop } = timing();
const html = `<!doctype html>
<html lang="tr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>kanki-${name} (Lottie deneme)</title>
<meta name="claude:search" content="Bir kapsül kankinin Lottie bekleme animasyonunun tarayıcı önizlemesi. Solda lottie-web ile oynayan animasyon, sağda aynı görünümün hareketsiz SVG çizimi; düğmeyle on iki kanki birden oynatılır.">
<style>
body{margin:0;font:14px/1.4 system-ui,sans-serif;background:#F4F1FF;color:#14112B}
main{max-width:720px;margin:0 auto;padding:16px}
.row{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-end}
figure{margin:0;text-align:center}
figcaption{font-size:12px;opacity:.7;margin-top:4px}
.box{background:#fff;border-radius:16px;padding:8px}
#big{width:192px;height:252px}
#ref{width:192px;height:252px}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:16px}
.grid div{aspect-ratio:64/84}
button{font:inherit;padding:8px 14px;border-radius:12px;border:0;background:#6A47F5;color:#fff}
</style></head><body><main>
<h1 style="font-size:20px">kanki-${name}</h1>
<p>Görünüm <code>${code}</code>, ${(loop / 60).toFixed(2)} sn döngü, ${lottie.fr} fps, ${(json.length / 1024).toFixed(1)} KB. Soldaki Lottie, sağdaki çizim kütüphanesinin SVG'si (hareketsiz).</p>
<div class="row">
<figure><div id="big" class="box"></div><figcaption>Lottie</figcaption></figure>
<figure><div id="ref" class="box">${LOOK.svg(parseLook(code), 'fig').replace(/viewBox="[^"]*"/, `viewBox="${FIG.x} ${FIG.y} ${FIG.w} ${FIG.h}"`)}</div><figcaption>Çizim (SVG)</figcaption></figure>
</div>
<p><button id="many">12 kanki</button></p>
<div id="grid" class="grid"></div>
</main>
<script>${player}</script>
<script>
var DATA=${json};
function play(el,offset){var a=lottie.loadAnimation({container:el,renderer:'svg',loop:true,autoplay:true,animationData:JSON.parse(JSON.stringify(DATA))});if(offset)a.goToAndPlay(offset,true);return a;}
play(document.getElementById('big'),0);
var shown=false;document.getElementById('many').onclick=function(){if(shown)return;shown=true;var g=document.getElementById('grid');for(var i=0;i<12;i++){var d=document.createElement('div');g.appendChild(d);play(d,(i*31)%${loop});}};
</script></body></html>
`;
const htmlPath = join(here, 'out', `kanki-${name}.html`);
mkdirSync(dirname(htmlPath), { recursive: true });
writeFileSync(htmlPath, html);

console.log(`${relative(root, jsonPath)}  ${json.length} bytes`);
console.log(`${relative(root, htmlPath)}  ${html.length} bytes`);

if (values.check) await check();

// The file without its motion against the library's SVG, both drawn by Chromium at the Lottie's
// own size; the pixels that differ by more than a hair (anti-aliasing) are counted.
async function check() {
  const { chromium } = await import('playwright');
  const { PNG } = await import('pngjs');
  const pixelmatch = (await import('pixelmatch')).default;
  const still = JSON.stringify(kankiLottie(code, `kanki-${name}`, true));
  const w = FIG.w * SCALE;
  const h = FIG.h * SCALE;
  const svg = LOOK.svg(parseLook(code), 'fig').replace(
    /<svg[^>]*>/,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${FIG.x} ${FIG.y} ${FIG.w} ${FIG.h}">`,
  );
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: w * 2, height: h },
    deviceScaleFactor: 1,
  });
  await page.setContent(
    `<body style="margin:0;display:flex;background:#fff"><div id="a" style="width:${w}px;height:${h}px"></div><div style="width:${w}px;height:${h}px">${svg}</div><script>${player}</script><script>lottie.loadAnimation({container:document.getElementById('a'),renderer:'svg',loop:false,autoplay:false,animationData:${still}}).goToAndStop(0,true);</script></body>`,
  );
  await page.waitForTimeout(300);
  const raw = await page.screenshot();
  writeFileSync(join(here, 'out', `kanki-${name}-yan-yana.png`), raw);
  const shot = PNG.sync.read(raw);
  await browser.close();
  const half = (x0: number) => {
    const out = new PNG({ width: w, height: h });
    PNG.bitblt(shot, out, x0, 0, w, h, 0, 0);
    return out;
  };
  const [a, b] = [half(0), half(w)];
  const diff = new PNG({ width: w, height: h });
  const n = pixelmatch(a.data, b.data, diff.data, w, h, { threshold: 0.1 });
  const diffPath = join(here, 'out', `kanki-${name}-fark.png`);
  writeFileSync(diffPath, PNG.sync.write(diff));
  console.log(`check: ${n} of ${w * h} pixels differ (${relative(root, diffPath)})`);
}
