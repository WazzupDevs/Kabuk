// Riso yolu: bir çekimin plakasını (yalnız deneme plakası) ve her oyuncunun saydam klibini çizer.
// Kullanım: node riso/render.mjs <bolum.json> <çekim id> [--plaka]
// Klip bölüm dosyasındaki "klip" yoluna yazılır (12 fps, VP9 alfa .webm); yanına .mov (ProRes 4444) da çıkar.
// Gerekenler: Node 22, playwright (Chromium), ffmpeg ve bu klasörde `npm install` (three).
/* global window -- Playwright sayfasında çalışan işlevler */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bolumOku, KANKI_FPS } from '../bolum.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const threeDir = dirname(dirname(require.resolve('three'))); // .../three/build/three.cjs → .../three

const [bolumYolu, cekimId, ...bayrak] = process.argv.slice(2);
if (!bolumYolu || !cekimId) {
  console.error('kullanım: node riso/render.mjs <bolum.json> <çekim id> [--plaka]');
  process.exit(2);
}
const { bolum, hata, plakalar } = bolumOku(bolumYolu);
if (hata.length) {
  console.error('bölüm dosyası hatalı:\n- ' + hata.join('\n- '));
  process.exit(1);
}
const cekim = bolum.cekimler.find((c) => c.id === cekimId);
if (!cekim) throw new Error(`çekim yok: ${cekimId}`);
const { genislik: W, yukseklik: H } = bolum.cikti;

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

async function sayfa(ayar) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('sayfa hatası:', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('sayfa:', m.text()));
  await page.route('http://riso.yerel/**', (route) => {
    const p = new URL(route.request().url()).pathname;
    const dosya = p.startsWith('/three/')
      ? join(threeDir, 'build', p.slice(7))
      : join(here, p.slice(1));
    const tur =
      { '.html': 'text/html', '.js': 'text/javascript' }[extname(dosya)] ??
      'application/octet-stream';
    route.fulfill({ status: 200, contentType: tur, body: readFileSync(dosya) });
  });
  await page.goto('http://riso.yerel/sahne.html');
  await page.waitForFunction(() => window.hazir === true);
  await page.evaluate((a) => window.hazirla(a), ayar);
  return page;
}

const png = (dataUrl) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');

// Deneme plakası: plaka tanımında "uret": "riso-kantin"
const plaka = plakalar.get(cekim.plaka);
if (bayrak.includes('--plaka')) {
  if (plaka.uret !== 'riso-kantin') throw new Error(`plaka ${plaka.id} üretilmez (uret yok)`);
  const page = await sayfa({ w: W, h: H, mod: 'plaka' });
  mkdirSync(dirname(plaka._yol), { recursive: true });
  writeFileSync(plaka._yol, png(await page.evaluate(() => window.kare(0))));
  console.log('plaka:', plaka._yol);
  await page.close();
}

const kareSayisi = Math.round(cekim.sure * KANKI_FPS);
for (const o of cekim.oyuncular ?? []) {
  const tanim = (bolum.kankiler ?? []).find((k) => k.id === o.id);
  if (!tanim) {
    console.warn(`${o.id}: nesne, riso yolunda çizilmez (Blender'dan gelir)`);
    continue;
  }
  const page = await sayfa({ w: W, h: H, mod: 'kanki', kankiler: [o] });
  const gecici = mkdtempSync(join(tmpdir(), 'riso-'));
  for (let i = 0; i < kareSayisi; i++) {
    const veri = await page.evaluate((t) => window.kare(t), i / KANKI_FPS);
    writeFileSync(join(gecici, `k${String(i).padStart(4, '0')}.png`), png(veri));
  }
  await page.close();
  mkdirSync(dirname(o._klip), { recursive: true });
  const girdi = [
    '-y',
    '-v',
    'error',
    '-framerate',
    String(KANKI_FPS),
    '-i',
    join(gecici, 'k%04d.png'),
  ];
  execFileSync('ffmpeg', [
    ...girdi,
    '-c:v',
    'libvpx-vp9',
    '-pix_fmt',
    'yuva420p',
    '-b:v',
    '0',
    '-crf',
    '18',
    '-row-mt',
    '1',
    '-auto-alt-ref',
    '0',
    o._klip,
  ]);
  const mov = o._klip.replace(/\.webm$/, '.mov');
  if (mov !== o._klip)
    execFileSync('ffmpeg', [
      ...girdi,
      '-c:v',
      'prores_ks',
      '-profile:v',
      '4444',
      '-pix_fmt',
      'yuva444p10le',
      mov,
    ]);
  // ilk kare ayrıca saklanır (önizleme için)
  execFileSync('cp', [join(gecici, 'k0000.png'), o._klip.replace(/\.(webm|mov)$/, '-ilk.png')]);
  rmSync(gecici, { recursive: true, force: true });
  console.log(`${o.id}: ${kareSayisi} kare → ${o._klip}`);
}
await browser.close();
