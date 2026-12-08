// Hedef görselden zemin gölgesini ölçer: hedef ile kankisiz plaka piksel piksel hizalı olduğundan
// karartma = 1 - hedef / plaka. Tram noktaları bulanıklaştırılarak yoğunluğa çevrilir, maskenin dışı atılır.
// Çıktı: gri damga (beyaz = en koyu gölge). Bölüm dosyasında `riso.golge` olarak verilir.
// Kullanım: node riso/golge-damga.mjs <hedef> <plaka> <maske> <çıktı.png> <x> <y> <en> <boy>
import { execFileSync } from 'node:child_process';

const [hedef, plaka, maske, cikti, ...kutu] = process.argv.slice(2);
if (kutu.length !== 4) {
  console.error(
    'kullanım: node riso/golge-damga.mjs <hedef> <plaka> <maske> <çıktı.png> <x> <y> <en> <boy>',
  );
  process.exit(2);
}
const [x0, y0, w, h] = kutu.map(Number);
const oku = (dosya, filtre) =>
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      dosya,
      '-vf',
      `${filtre},crop=${w}:${h}:${x0}:${y0}`,
      '-f',
      'rawvideo',
      '-pix_fmt',
      'gray',
      '-',
    ],
    { maxBuffer: 1 << 26 },
  );
const t = oku(hedef, 'format=gray,gblur=sigma=3');
const p = oku(plaka, 'format=gray,gblur=sigma=3');
// maske biraz genişletilir: bulanıklaşan kenar kesilmesin
const m = oku(maske, 'format=gray,gblur=sigma=2');
const cik = Buffer.alloc(w * h);
let enCok = 0;
const k = new Float32Array(w * h);
for (let i = 0; i < w * h; i++) {
  if (m[i] < 20) continue;
  k[i] = Math.max(0, (p[i] - t[i]) / Math.max(1, p[i]));
  enCok = Math.max(enCok, k[i]);
}
for (let i = 0; i < w * h; i++) cik[i] = Math.round(Math.min(1, k[i] / (enCok * 0.85)) * 255);
execFileSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-y',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'gray',
    '-s',
    `${w}x${h}`,
    '-i',
    '-',
    '-frames:v',
    '1',
    cikti,
  ],
  {
    input: cik,
  },
);
console.log(
  `damga ${cikti}: kutu [${x0}, ${y0}, ${w}, ${h}], en koyu karartma %${(enCok * 100).toFixed(0)}`,
);
