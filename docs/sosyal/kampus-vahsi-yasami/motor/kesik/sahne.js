// Sahne kurucu: mekan + bölüm planı + zaman → ekran koordinatında, arkadan öne sıralı kâğıt katmanları.
// Kamera göz hizasında: dünya kanki birimiyle (x yana, d derinliğe, yükseklik yerden). Her kâğıt parça kendi
// derinliğinde düz bir kart olarak çizilir (ölçek f / D); kamera yana kayınca yakın katman uzaktakinden çok kayar.
// Saf fonksiyon: aynı t aynı listeyi verir. Kanki hareketi saniyede 12 poz (stop-motion).
import { PARCALAR } from './parcalar.js';
import { donustur, elips, puruzlu, rastgele, tohumla } from './geometri.js';

export const POZ_FPS = 12;
export const OTURMA = 35; // oturan kanki sandalyenin oturağına kalkar (birim)
const TEMAS = { kanki: 9, masa: 12, sandalye: 9, saksi: 11 }; // temas gölgesi yarıçapı (birim): küçük
const TEMAS_TON = [0, 0.72, 0, 0.14]; // mor-pembe
const YAKIN = 6; // kameraya bundan yakın derinlik çizilmez

// Mekan dosyasındaki masa "koltuklar"ı sandalye ve oturan kanki nesnelerine, "ustunde"si masa üstü eşyasına açılır.
export function mekanNesneleri(mekan) {
  const out = [];
  for (const n of mekan.nesneler) {
    if (n.tip !== 'masa') {
      out.push(n);
      continue;
    }
    const { koltuklar = [], ustunde = [], ...masa } = n;
    out.push({ ...masa, z: 0 });
    koltuklar.forEach((k, i) => {
      const x = n.x + k.dx,
        d = n.d + (k.dd ?? 0);
      out.push({
        id: `${n.id}.s${i}`,
        tip: 'sandalye',
        x,
        d,
        z: -3,
        renk: k.sandalye ?? 'sari',
        yan: k.yan,
        ayna: k.ayna,
      });
      if (k.kanki)
        out.push({ id: `${n.id}.k${i}`, tip: 'kanki', x, d, z: -2, oturma: OTURMA, ...k.kanki });
    });
    for (const [j, u] of ustunde.entries())
      out.push({
        id: `${n.id}.u${j}`,
        tip: u.tip,
        x: n.x + u.dx,
        d: n.d + (u.dd ?? -1),
        z: 1,
        taban: -42,
        ...u,
      });
  }
  return out;
}

const ease = (x) => x * x * (3 - 2 * x);

// Anahtar kareler: sayılar arasında yumuşak geçiş; sayı olmayanlar bir öncekinden kalır.
// `ani: true` olan anahtara geçiş yumuşatılmaz (kesme gibi atlar).
export function anahtardan(anahtarlar, t) {
  if (!anahtarlar?.length) return {};
  const s = [...anahtarlar].sort((a, b) => a.t - b.t);
  if (t <= s[0].t) return { ...s[0] };
  let onceki = { ...s[0] };
  for (let i = 1; i < s.length; i++) {
    const a = s[i - 1],
      b = s[i];
    for (const [k, v] of Object.entries(a)) if (k !== 't') onceki[k] = v;
    if (t < b.t) {
      const u = b.ani ? 0 : ease((t - a.t) / (b.t - a.t));
      const sonuc = { ...onceki };
      for (const [k, v] of Object.entries(b))
        if (k !== 't' && k !== 'ani' && typeof v === 'number' && typeof onceki[k] === 'number')
          sonuc[k] = onceki[k] + (v - onceki[k]) * u;
      return sonuc;
    }
  }
  for (const [k, v] of Object.entries(s.at(-1))) if (k !== 't') onceki[k] = v;
  return onceki;
}

// Seksek: küçük zıplamalarla bir yerden bir yere. Her zıplama: çömelme (hazırlık) → uzama ve havada → konma ezilmesi → toparlanma.
// Gövde dik kalır. h: { bas, son, x0, d0, x1, d1, sayi, yukseklik } (saniye, birim)
export function seksek(h, t) {
  const d0 = h.d0,
    d1 = h.d1 ?? h.d0;
  if (t >= h.son) return { x: h.x1, d: d1, ...toparlanma(t - h.son) };
  if (t < h.bas) return { x: h.x0, d: d0 };
  const sayi = h.sayi ?? 3,
    sure = (h.son - h.bas) / sayi;
  const i = Math.min(sayi - 1, Math.floor((t - h.bas) / sure));
  const u = (t - h.bas - i * sure) / sure;
  const hava = Math.min(1, Math.max(0, (u - 0.22) / 0.58)); // yatay ilerleme yalnız havadayken
  const ilerle = (i + hava) / sayi;
  const p = { x: h.x0 + (h.x1 - h.x0) * ilerle, d: d0 + (d1 - d0) * ilerle };
  const H = h.yukseklik ?? 12;
  if (u < 0.22) {
    p.ezil = 1 - 0.2 * Math.sin((u / 0.22) * Math.PI * 0.5);
    p.zipla = 0;
  } else if (u < 0.8) {
    const v = (u - 0.22) / 0.58;
    p.zipla = H * Math.sin(v * Math.PI);
    p.ezil = 1 + 0.16 * Math.cos(v * Math.PI) ** 2;
    p.hiz = Math.cos(v * Math.PI); // + yükseliyor, − iniyor
  } else {
    p.zipla = 0;
    p.ezil = 1 - 0.24 * Math.sin(((u - 0.8) / 0.2) * Math.PI);
  }
  return p;
}
function toparlanma(dt) {
  if (dt > 0.42) return {};
  const v = dt / 0.42;
  return { ezil: 1 - 0.14 * Math.sin(v * Math.PI) * (1 - v) };
}

// Göz kırpma: kanki başına tohumlu, 2,5–4,5 sn arayla bir poz kapalı, bir poz yarı.
function kirpma(id, t) {
  const r = rastgele(tohumla(`kirp:${id}`));
  let an = 0.4 + r() * 2;
  while (an < t + 1) {
    const d = t - an;
    if (d >= 0 && d < 1 / POZ_FPS) return 1;
    if (d >= 1 / POZ_FPS && d < 2 / POZ_FPS) return 0.5;
    an += 2.5 + r() * 2;
  }
  return 0;
}

export function planBul(bolum, t) {
  return bolum.planlar.find((p) => t >= p.bas && t < p.son) ?? bolum.planlar.at(-1);
}

// kamera: { x, d, f (odak, px), h (göz yüksekliği, birim), ufuk (ekran oranı) }; plan içinde anahtarlarla kayar
function kameraBul(plan, mekan, t) {
  const K = { h: mekan.goz ?? 44, ufuk: mekan.ufuk ?? 0.56, ...plan.kamera };
  const sure = plan.son - plan.bas,
    u = Math.min(1, t / sure);
  // yavaş itme (f büyür) ve yana kayma (paralaks)
  const k = { ...K, f: K.f * (1 + ((K.itme ?? 1) - 1) * u), x: K.x + (K.kay ?? 0) * u };
  return { ...k, ...anahtardan(K.anahtarlar, t) };
}

export function kare(bolum, mekan, tSaniye, { genislik: W, yukseklik: H }) {
  const tq = Math.floor(tSaniye * POZ_FPS + 1e-6) / POZ_FPS; // pozlar saniyede 12
  const plan = planBul(bolum, tq);
  const t = tq - plan.bas;
  const kam = kameraBul(plan, mekan, t);
  const H0 = H * kam.ufuk;
  const olcek = (D) => kam.f / D;
  // yer noktası (x, d, yükseklik) → ekran
  const yer = (x, d, y = 0) => {
    const k = olcek(d - kam.d);
    return [W / 2 + (x - kam.x) * k, H0 + (kam.h - y) * k];
  };

  const gizli = new Set(plan.gizle ?? []);
  const nesneler = [...mekanNesneleri(mekan), ...(bolum.oyuncular ?? []), ...(plan.ekle ?? [])]
    .filter((n) => !gizli.has(n.id))
    .map((n) => {
      let m = { ...n, ...(plan.poz?.[n.id] ?? {}) };
      const hs = plan.seksek?.[n.id] ?? [];
      for (const h of hs) if (t >= h.bas || h === hs[0]) m = { ...m, ...seksek(h, t) };
      m = { ...m, ...anahtardan(plan.anahtarlar?.[n.id], t) };
      if (m.tip === 'kanki') {
        if (m.sapka && m.hiz !== undefined) m.sapkaAci = (m.sapkaAci ?? 0) - 9 * m.hiz; // şapka gecikmeli sallanır
        if (m.kirp === undefined) m.kirp = kirpma(m.id, tq);
      }
      return m;
    })
    .filter((n) => !n.gizli && n.d - kam.d > YAKIN);

  const cikti = [];
  const ekle = (p, ton, golge, k, delik) => cikti.push({ p, ton, golge, olcek: k, delik });

  // duvar (düz, d = duvar.d) ve zemin; zeminde karo
  const duv = mekan.duvar;
  const kd = olcek(duv.d - kam.d);
  const yDuvar = (y) => H0 + (kam.h - y) * kd;
  const tam = (y0, y1) => [
    [-80, y0],
    [W + 80, y0],
    [W + 80, y1],
    [-80, y1],
  ];
  ekle(puruzlu(tam(-80, yDuvar(0)), tohumla('duvar'), 1, 12), duv.ton, false, kd);
  if (duv.alt)
    ekle(
      puruzlu(tam(yDuvar(duv.alt.boy), yDuvar(0)), tohumla('lambri'), 1, 10),
      duv.alt.ton,
      true,
      kd,
    );
  // tavan: duvarın üstünden kadrajın tepesine; derinliğe giden kirişler (göz hizasından aşağıdan görünür)
  const tav = mekan.tavan;
  if (tav) {
    const yT = yDuvar(tav.yukseklik);
    if (yT > -80) {
      ekle(tam(-200, yT), tav.ton, false, kd);
      if (tav.kiris) {
        const a = tav.kiris.aralik;
        for (let d = duv.d; d - a - kam.d > YAKIN; d -= a) {
          const u = (dd) => yer(-1e4, dd, tav.yukseklik)[1];
          const ya = u(d),
            yb = u(d - 4);
          if (yb < -80) break;
          ekle(tam(Math.max(-200, yb), ya), tav.kiris.ton, true, olcek(d - kam.d));
        }
      }
    }
  }
  const zemin = mekan.zemin;
  ekle(tam(yDuvar(0), H + 80), zemin.ton, false, kd);
  if (zemin.karo) {
    const b = zemin.karo.boyut;
    for (let i = 0; ; i++) {
      const d1 = duv.d - i * b,
        d0 = d1 - b;
      if (d0 - kam.d < YAKIN) break;
      const yarim = W / 2 / olcek(d0 - kam.d) + b;
      for (let j = Math.floor((kam.x - yarim) / b); j * b < kam.x + yarim; j++) {
        if ((i + j) % 2) continue;
        const x0 = j * b,
          x1 = x0 + b;
        const q = [yer(x0, d1), yer(x1, d1), yer(x1, d0), yer(x0, d0)];
        ekle(puruzlu(q, tohumla(`karo${i}:${j}`), 0.6, 8), zemin.karo.ton, false, kd);
      }
    }
  }

  const sirali = nesneler
    .map((n, i) => ({ n, i }))
    .sort((a, b) => b.n.d - a.n.d || (a.n.z ?? 0) - (b.n.z ?? 0) || a.i - b.i);
  for (const { n } of sirali) {
    const yap = PARCALAR[n.tip];
    if (!yap) throw new Error(`bilinmeyen parça: ${n.tip}`);
    const ko = olcek(n.d - kam.d); // konum ölçeği
    const s = ko * (n.s ?? 1); // boyut ölçeği (px / birim)
    const [bx, by] = yer(n.x, n.d, n.yer ?? 0);
    const golgeR = TEMAS[n.tip];
    if (golgeR && !n.oturma && !n.taban && !n.yer) {
      const k = 1 / (1 + (n.zipla ?? 0) / 14);
      const g = elips(0, 0, golgeR * k * (n.en ? n.en / 44 : 1), 1.7 * k, 24);
      ekle(
        g.map(([x, y]) => [bx + x * s, by + y * s]),
        TEMAS_TON,
        false,
        ko,
      );
    }
    // zıplama ve oturma: parça ayaklarından yukarı kalkar (birim)
    const yukari = (n.zipla ?? 0) + (n.oturma ?? 0) + (n.taban ? -n.taban : 0);
    const ayna = n.ayna ? -1 : 1;
    for (const k of yap(n)) {
      const tohum = tohumla(`${n.id}:${k.ad}`);
      const ekr = (p) =>
        donustur(puruzlu(p, tohum, 0.3, 2.5), { sx: s * ayna, sy: s }).map(([x, y]) => [
          bx + x,
          by + y - yukari * s,
        ]);
      ekle(ekr(k.p), k.ton, k.golge, ko, k.delik?.map(ekr));
    }
  }
  return { katmanlar: cikti, kamera: kam, plan: plan.id };
}
