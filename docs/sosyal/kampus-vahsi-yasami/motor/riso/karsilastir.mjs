// Riso kankisini hedef kareyle karşılaştırır: plaka + kanki karesi → bileşik kare,
// hedef | bileşik yan yana, maske bindirmesi ve örtüşme oranı (IoU).
// Kullanım: node riso/karsilastir.mjs <plaka> <kanki-kare.png> <hedef> <maske> <çıktı klasörü>
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [plaka, kare, hedef, maske, cikti] = process.argv.slice(2);
if (!cikti) {
  console.error(
    'kullanım: node riso/karsilastir.mjs <plaka> <kanki-kare.png> <hedef> <maske> <çıktı klasörü>',
  );
  process.exit(2);
}
mkdirSync(cikti, { recursive: true });
const ff = (a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
const [W, H] = execFileSync('ffprobe', [
  '-v',
  'error',
  '-show_entries',
  'stream=width,height',
  '-of',
  'csv=p=0',
  plaka,
])
  .toString()
  .trim()
  .split(',')
  .map(Number);
const bilesik = join(cikti, 'senin.png');
ff([
  '-i',
  plaka,
  '-i',
  kare,
  '-filter_complex',
  '[0:v][1:v]overlay=0:0:format=auto,format=rgb24',
  '-frames:v',
  '1',
  bilesik,
]);
ff([
  '-i',
  hedef,
  '-i',
  bilesik,
  '-filter_complex',
  '[0:v]format=rgb24[a];[1:v]format=rgb24[b];[a][b]hstack',
  '-frames:v',
  '1',
  join(cikti, 'hedef-senin.png'),
]);

// Örtüşme: kanki karesinin alfası (kanki + düşen gölge) ile maske
const gri = (args) =>
  execFileSync('ffmpeg', ['-v', 'error', ...args, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], {
    maxBuffer: 1 << 26,
  });
const bizim = gri(['-i', kare, '-vf', 'alphaextract']);
const onlar = gri(['-i', maske]);
let kesisim = 0,
  birlesim = 0;
for (let i = 0; i < W * H; i++) {
  const a = bizim[i] > 127,
    b = onlar[i] > 127;
  if (a && b) kesisim++;
  if (a || b) birlesim++;
}
const iou = (100 * kesisim) / birlesim;

// Maskenin delikleri (vizör ve göz) dolu sayılınca: kenardan ulaşılamayan her piksel maskedir
const dolu = new Uint8Array(W * H);
const yigin = [];
for (let x = 0; x < W; x++) yigin.push(x, (H - 1) * W + x);
for (let y = 0; y < H; y++) yigin.push(y * W, y * W + W - 1);
while (yigin.length) {
  const i = yigin.pop();
  if (dolu[i] || onlar[i] > 127) continue;
  dolu[i] = 1;
  const x = i % W;
  if (x > 0) yigin.push(i - 1);
  if (x < W - 1) yigin.push(i + 1);
  if (i >= W) yigin.push(i - W);
  if (i < W * (H - 1)) yigin.push(i + W);
}
let k2 = 0,
  b2 = 0;
for (let i = 0; i < W * H; i++) {
  const a = bizim[i] > 127,
    m = !dolu[i];
  if (a && m) k2++;
  if (a || m) b2++;
}
const iouDolu = (100 * k2) / b2;

// Bindirme: ikisi = yeşil, yalnız maske = mavi, yalnız kanki = kırmızı (yarı saydam)
const bind = join(cikti, 'maske-bindirme.png');
const rgb = execFileSync(
  'ffmpeg',
  ['-v', 'error', '-i', bilesik, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
  {
    maxBuffer: 1 << 26,
  },
);
for (let i = 0; i < W * H; i++) {
  const a = bizim[i] > 127,
    b = onlar[i] > 127;
  if (!a && !b) continue;
  const renk = a && b ? [40, 200, 60] : b ? [40, 90, 255] : [255, 40, 40];
  for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.round(rgb[i * 3 + c] * 0.4 + renk[c] * 0.6);
}
execFileSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-y',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-s',
    `${W}x${H}`,
    '-i',
    '-',
    '-frames:v',
    '1',
    bind,
  ],
  { input: rgb },
);
console.log(
  `örtüşme (IoU): %${iou.toFixed(1)}; maskenin delikleri dolu sayılınca %${iouDolu.toFixed(1)}`,
);
