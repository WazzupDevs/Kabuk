/* global window -- Playwright sayfasında çalışan işlevler */
// Kâğıt kesik + riso yolu: bölüm JSON'undan kare ya da video çizer.
// Kullanım:
//   node kesik/render.mjs <bolum.json> --kare 1.5,8.5,14   → <cikti>/kare-<t>.png
//   node kesik/render.mjs <bolum.json> --video              → <cikti>/<id>-ham.mp4 ve <id>-ig.mp4
// Pozlar saniyede 12; her poz iki kez yazılır (24 fps kap). Tram poz boyunca kıpırdamaz.
// Gerekenler: Node 22, playwright (Chromium), ffmpeg.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { POZ_FPS } from './sahne.js';

const here = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');

const [bolumYolu, ...bayrak] = process.argv.slice(2);
if (!bolumYolu) {
  console.error(
    'kullanım: node kesik/render.mjs <bolum.json> (--kare t1,t2 | --video) [--cikti klasör]',
  );
  process.exit(2);
}
const deger = (ad) => (bayrak.includes(ad) ? bayrak[bayrak.indexOf(ad) + 1] : null);
const bolum = JSON.parse(readFileSync(bolumYolu, 'utf8'));
const mekan = JSON.parse(readFileSync(resolve(dirname(bolumYolu), bolum.mekan), 'utf8'));
const [W, H] = bolum.boyut ?? [1080, 1920];
const cikti = resolve(deger('--cikti') ?? join(dirname(bolumYolu), '..', 'cikti', bolum.id));
mkdirSync(cikti, { recursive: true });

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('sayfa hatası:', e.message));
page.on('console', (m) => m.type() === 'error' && console.error('sayfa:', m.text()));
await page.route('http://kesik.yerel/**', (route) => {
  const dosya = join(here, new URL(route.request().url()).pathname.slice(1));
  const tur =
    { '.html': 'text/html', '.js': 'text/javascript' }[extname(dosya)] ??
    'application/octet-stream';
  route.fulfill({ status: 200, contentType: tur, body: readFileSync(dosya) });
});
await page.goto('http://kesik.yerel/sayfa.html');
await page.waitForFunction(() => window.hazir === true);
await page.evaluate(async (a) => await window.hazirla(a), { bolum, mekan, w: W, h: H });
const png = (u) => Buffer.from(u.slice(u.indexOf(',') + 1), 'base64');

if (deger('--kare')) {
  for (const t of deger('--kare').split(',').map(Number)) {
    const yol = join(cikti, `kare-${t.toFixed(2)}.png`);
    writeFileSync(yol, png(await page.evaluate((x) => window.kare(x), t)));
    console.log(`${t} sn → ${yol}`);
  }
}

if (bayrak.includes('--video')) {
  const gecici = mkdtempSync(join(tmpdir(), 'kesik-'));
  const n = Math.round(bolum.sure * POZ_FPS);
  for (let i = 0; i < n; i++) {
    writeFileSync(
      join(gecici, `p${String(i).padStart(4, '0')}.png`),
      png(await page.evaluate((x) => window.kare(x), i / POZ_FPS)),
    );
    if (i % 24 === 0) console.log(`poz ${i}/${n}`);
  }
  // 12 poz/sn → 24 fps kap: her poz iki kare
  const girdi = [
    '-y',
    '-v',
    'error',
    '-framerate',
    String(POZ_FPS),
    '-i',
    join(gecici, 'p%04d.png'),
    '-r',
    '24',
  ];
  const ham = join(cikti, `${bolum.id}-ham.mp4`);
  const ig = join(cikti, `${bolum.id}-ig.mp4`);
  execFileSync('ffmpeg', [
    ...girdi,
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '12',
    '-pix_fmt',
    'yuv420p',
    ham,
  ]);
  execFileSync('ffmpeg', [...girdi, '-c:v', 'libx264', '-b:v', '3500k', '-pix_fmt', 'yuv420p', ig]);
  rmSync(gecici, { recursive: true, force: true });
  console.log(`video → ${ham}\n        ${ig}`);
}
await browser.close();
