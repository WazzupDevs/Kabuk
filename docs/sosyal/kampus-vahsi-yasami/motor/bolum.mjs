// Bölüm dosyasını (bolumler/*.json) okur, denetler ve yolları bölüm dosyasına göre çözer.
// Biçim: README.md → "Bölüm dosyası".
import { existsSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';

export const EYLEMLER = ['zipla', 'don', 'goz_kirp', 'sallan', 'egil', 'isik'];
export const KANKI_FPS = 12;

const sayi = (x) => typeof x === 'number' && Number.isFinite(x);
const nokta = (x) =>
  Array.isArray(x) && x.length === 2 && x.every((v) => sayi(v) && v >= 0 && v <= 1);

export function bolumOku(yol) {
  const dosya = resolve(yol);
  const kok = dirname(dosya);
  const b = JSON.parse(readFileSync(dosya, 'utf8'));
  const hata = [];
  const yolu = (p) => (p ? (isAbsolute(p) ? p : resolve(kok, p)) : null);

  if (b.surum !== 1) hata.push('surum 1 olmalı');
  if (!b.id) hata.push('id yok');
  b.cikti = { genislik: 1080, yukseklik: 1920, fps: 24, ...(b.cikti ?? {}) };
  b.kalite = {
    sure: [15, 25],
    lufs: -14,
    lufs_tolerans: 1,
    tepe_db: -1,
    donma_sn: 1.0,
    ...(b.kalite ?? {}),
  };

  const plakalar = new Map();
  for (const p of b.plakalar ?? []) {
    if (!p.id) hata.push('plaka id yok');
    if (!p.dosya) hata.push(`plaka ${p.id}: dosya yok`);
    p._yol = yolu(p.dosya);
    plakalar.set(p.id, p);
  }
  const kankiler = new Map((b.kankiler ?? []).map((k) => [k.id, k]));
  const nesneler = new Map((b.nesneler ?? []).map((k) => [k.id, k]));

  let saat = 0;
  for (const [i, c] of (b.cekimler ?? []).entries()) {
    const ad = `çekim ${c.id ?? i + 1}`;
    if (!plakalar.has(c.plaka)) hata.push(`${ad}: plaka "${c.plaka}" tanımlı değil`);
    if (!sayi(c.sure) || c.sure <= 0) hata.push(`${ad}: sure olmalı`);
    c._bas = saat;
    saat += c.sure ?? 0;
    c.kamera = c.kamera?.length ? c.kamera : [{ t: 0, zum: 1, merkez: [0.5, 0.5] }];
    for (const k of c.kamera) {
      if (!sayi(k.t) || k.t < 0 || k.t > c.sure)
        hata.push(`${ad}: kamera t ${k.t} çekimin dışında`);
      if (!sayi(k.zum) || k.zum < 1) hata.push(`${ad}: zum 1 ya da büyük olmalı`);
      if (!nokta(k.merkez)) hata.push(`${ad}: kamera merkezi [0–1, 0–1] olmalı`);
    }
    c.odak = c.odak?.length ? c.odak : [{ t: 0, hedef: 'plaka' }];
    const katmanlar = new Set(['plaka']);
    for (const k of c.oyuncular ?? []) {
      const tanim = kankiler.get(k.id) ?? nesneler.get(k.id);
      if (!tanim) hata.push(`${ad}: "${k.id}" kankiler ya da nesneler içinde yok`);
      if (!nokta(k.konum)) hata.push(`${ad}/${k.id}: konum [0–1, 0–1] olmalı`);
      if (!sayi(k.boy) || k.boy <= 0 || k.boy > 1) hata.push(`${ad}/${k.id}: boy 0–1 olmalı`);
      for (const e of k.eylemler ?? []) {
        if (!EYLEMLER.includes(e.eylem)) hata.push(`${ad}/${k.id}: bilinmeyen eylem "${e.eylem}"`);
        if (!sayi(e.t) || e.t < 0 || e.t > c.sure)
          hata.push(`${ad}/${k.id}: eylem t ${e.t} çekimin dışında`);
        if (e.hedef && !nokta(e.hedef)) hata.push(`${ad}/${k.id}: hedef [0–1, 0–1] olmalı`);
        const kare = e.t * KANKI_FPS;
        if (Math.abs(kare - Math.round(kare)) > 1e-6)
          hata.push(`${ad}/${k.id}: eylem t ${e.t} 12 fps kareye düşmüyor`);
      }
      k._klip = yolu(k.klip ?? `klipler/${c.id}-${k.id}.webm`);
      katmanlar.add(k.id);
    }
    for (const o of c.odak)
      if (!katmanlar.has(o.hedef)) hata.push(`${ad}: odak hedefi "${o.hedef}" bu çekimde yok`);
    if (c.on_katman) c.on_katman._yol = yolu(c.on_katman.dosya);
  }
  b._sure = saat;

  const a = b.anlatici ?? { satirlar: [] };
  const satirlar = [...(a.satirlar ?? [])].sort((x, y) => x.t - y.t);
  for (const [i, s] of satirlar.entries()) {
    if (!sayi(s.t) || s.t < 0 || s.t >= saat) hata.push(`anlatıcı ${s.id}: t çekimlerin dışında`);
    if (!s.metin) hata.push(`anlatıcı ${s.id}: metin yok`);
    s._yol = yolu(s.dosya ?? `ses/${s.id}.wav`);
    const sonraki = satirlar[i + 1];
    if (sonraki && sayi(s.tahmini_sure) && s.t + s.tahmini_sure > sonraki.t)
      hata.push(`anlatıcı ${s.id}: ${sonraki.id} başlamadan bitmiyor`);
  }
  a.satirlar = satirlar;
  b.anlatici = a;
  if (b.muzik?.dosya) b.muzik._yol = yolu(b.muzik.dosya);
  for (const e of b.efektler ?? []) e._yol = yolu(e.dosya);

  const [en, boy] = [b.cikti.genislik, b.cikti.yukseklik];
  if (en !== 1080 || boy !== 1920) hata.push('çıktı 1080x1920 olmalı');
  return { bolum: b, hata, kok, plakalar };
}

export function eksikDosyalar(b, plakalar) {
  const eksik = [];
  for (const p of plakalar.values()) if (!existsSync(p._yol)) eksik.push(['plaka', p._yol]);
  for (const c of b.cekimler)
    for (const k of c.oyuncular ?? []) if (!existsSync(k._klip)) eksik.push(['klip', k._klip]);
  for (const s of b.anlatici.satirlar) if (!existsSync(s._yol)) eksik.push(['anlatıcı', s._yol]);
  if (b.muzik?._yol && !existsSync(b.muzik._yol)) eksik.push(['müzik', b.muzik._yol]);
  for (const e of b.efektler ?? []) if (!existsSync(e._yol)) eksik.push(['efekt', e._yol]);
  return eksik;
}
