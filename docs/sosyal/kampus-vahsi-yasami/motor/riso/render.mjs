/* global window -- Playwright sayfasında çalışan işlevler */
// Riso yolu: bir çekimdeki her kankinin saydam klibini plakanın kendi çözünürlüğünde çizer.
// Kullanım: node riso/render.mjs <bolum.json> <çekim id> [--mov] [--kare <sn>]
// Klip bölüm dosyasındaki "klip" yoluna yazılır (12 fps, VP9 alfa .webm; çift boya tamamlanır).
// Düşen gölge plakanın üstüne basılmış hâliyle klibe girer; bu yüzden klip yalnız kendi plakasıyla kullanılır.
// --mov yanına ProRes 4444 de yazar; --kare yalnız o anın tek karesini <klip>-kare.png olarak yazar.
// Gerekenler: Node 22, playwright (Chromium), ffmpeg ve bu klasörde `npm install` (three).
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
  console.error('kullanım: node riso/render.mjs <bolum.json> <çekim id> [--mov] [--kare <sn>]');
  process.exit(2);
}
const { bolum, hata, plakalar } = bolumOku(bolumYolu);
if (hata.length) {
  console.error('bölüm dosyası hatalı:\n- ' + hata.join('\n- '));
  process.exit(1);
}
const cekim = bolum.cekimler.find((c) => c.id === cekimId);
if (!cekim) throw new Error(`çekim yok: ${cekimId}`);
const plaka = plakalar.get(cekim.plaka);
// hedef görselden ölçülmüş gölge damgası (riso/golge-damga.mjs), bölüm klasörüne göre
const golge = bolum.riso?.golge;
const golgeYolu = golge ? join(dirname(bolumYolu), golge.dosya) : null;
// klip plakanın kendi çözünürlüğünde çizilir: tram ve gölge plakayla piksel piksel hizalı olsun
const [W, H] = execFileSync('ffprobe', [
  '-v',
  'error',
  '-show_entries',
  'stream=width,height',
  '-of',
  'csv=p=0',
  plaka._yol,
])
  .toString()
  .trim()
  .split(',')
  .map(Number);
const kareAn = bayrak.includes('--kare') ? Number(bayrak[bayrak.indexOf('--kare') + 1]) : null;

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

async function sayfa(ayar) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('sayfa hatası:', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('sayfa:', m.text()));
  await page.route('http://riso.yerel/**', (route) => {
    const p = new URL(route.request().url()).pathname;
    const dosya =
      p === '/plaka'
        ? plaka._yol
        : p === '/golge'
          ? golgeYolu
          : p.startsWith('/three/')
            ? join(threeDir, 'build', p.slice(7))
            : join(here, p.slice(1));
    const tur =
      {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.jpg': 'image/jpeg',
      }[extname(dosya)] ?? 'application/octet-stream';
    route.fulfill({ status: 200, contentType: tur, body: readFileSync(dosya) });
  });
  await page.goto('http://riso.yerel/sahne.html');
  await page.waitForFunction(() => window.hazir === true);
  await page.evaluate(async (a) => await window.hazirla(a), ayar);
  return page;
}

const png = (dataUrl) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');

const kareSayisi = Math.round(cekim.sure * KANKI_FPS);
for (const o of cekim.oyuncular ?? []) {
  const tanim = (bolum.kankiler ?? []).find((k) => k.id === o.id);
  if (!tanim) {
    console.warn(`${o.id}: nesne, riso yolunda çizilmez (Blender'dan gelir)`);
    continue;
  }
  const page = await sayfa({
    w: W,
    h: H,
    plaka: 'http://riso.yerel/plaka',
    ...(bolum.riso ?? {}),
    golge: golge ? { ...golge, dosya: 'http://riso.yerel/golge' } : null,
    kankiler: [o],
  });
  if (kareAn !== null) {
    const yol = o._klip.replace(/\.(webm|mov)$/, '-kare.png');
    mkdirSync(dirname(yol), { recursive: true });
    writeFileSync(yol, png(await page.evaluate((t) => window.kare(t), kareAn)));
    console.log(`${o.id}: ${kareAn} sn → ${yol}`);
    await page.close();
    continue;
  }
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
