// Sahne kurucu: mekan + bölüm planı + zaman → ekran koordinatında, arkadan öne sıralı kâğıt katmanları.
// Saf fonksiyon: aynı t aynı listeyi verir. Kanki hareketi saniyede 12 poz (stop-motion).
import { PARCALAR } from './parcalar.js';
import { donustur, elips, puruzlu, rastgele, tohumla } from './geometri.js';

const TEMAS = { kanki: 17, masa: 24, sandalye: 15, saksi: 18 }; // temas gölgesi yarıçapı (birim)

export const BIRIM = 3; // ölçek 1'de bir kanki biriminin dünya pikseli (gövde 84 × 168)
export const POZ_FPS = 12;
export const OTURMA = 35; // oturan kanki sandalyenin oturağına kalkar (birim)

// Mekan dosyasındaki masa "koltuklar"ı sandalye ve oturan kanki nesnelerine açılır.
export function mekanNesneleri(mekan) {
  const out = [];
  for (const n of mekan.nesneler) {
    if (n.tip !== 'masa' || !n.koltuklar) {
      out.push(n);
      continue;
    }
    const { koltuklar, ustunde = [], ...masa } = n;
    out.push({ ...masa, z: 0 });
    koltuklar.forEach((k, i) => {
      const x = n.x + k.dx * n.s * BIRIM;
      out.push({
        id: `${n.id}.s${i}`,
        tip: 'sandalye',
        x,
        y: n.y,
        s: n.s,
        z: -3,
        renk: k.sandalye ?? 'sari',
      });
      if (k.kanki)
        out.push({
          id: k.kanki.id ?? `${n.id}.k${i}`,
          tip: 'kanki',
          x,
          y: n.y,
          s: n.s,
          z: -2,
          oturma: OTURMA,
          ...k.kanki,
        });
    });
    for (const [j, u] of ustunde.entries())
      out.push({
        id: `${n.id}.u${j}`,
        tip: u.tip,
        x: n.x + u.dx * n.s * BIRIM,
        y: n.y,
        s: n.s,
        z: 1,
        taban: -40,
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
// h: { bas, son, x0, y0, x1, y1, s0?, s1?, sayi, yukseklik } (saniye, dünya pikseli, birim)
export function seksek(h, t) {
  const y0 = h.y0 ?? 0,
    y1 = h.y1 ?? y0,
    s0 = h.s0,
    s1 = h.s1 ?? h.s0;
  const son = { x: h.x1, y: y1, ...(s1 ? { s: s1 } : {}) };
  if (t >= h.son) return { ...son, ...toparlanma(t - h.son) };
  if (t < h.bas) return { x: h.x0, y: y0, ...(s0 ? { s: s0 } : {}) };
  const sayi = h.sayi ?? 3,
    sure = (h.son - h.bas) / sayi;
  const i = Math.min(sayi - 1, Math.floor((t - h.bas) / sure));
  const u = (t - h.bas - i * sure) / sure;
  // yatay ilerleme yalnız havadayken
  const hava = Math.min(1, Math.max(0, (u - 0.22) / 0.58));
  const ilerle = (i + hava) / sayi;
  const lerp = (a, b) => a + (b - a) * ilerle;
  const p = { x: lerp(h.x0, h.x1), y: lerp(y0, y1), ...(s0 ? { s: lerp(s0, s1) } : {}) };
  const H = h.yukseklik ?? 14;
  if (u < 0.22) {
    p.ezil = 1 - 0.2 * Math.sin((u / 0.22) * Math.PI * 0.5); // çömelme
    p.zipla = 0;
  } else if (u < 0.8) {
    const v = (u - 0.22) / 0.58;
    p.zipla = H * Math.sin(v * Math.PI);
    p.ezil = 1 + 0.16 * Math.cos(v * Math.PI) ** 2; // kalkışta ve inişte uzar, tepede yuvarlak
    p.hiz = Math.cos(v * Math.PI); // + yükseliyor, − iniyor
  } else {
    const v = (u - 0.8) / 0.2;
    p.zipla = 0;
    p.ezil = 1 - 0.24 * Math.sin(v * Math.PI); // konma ezilmesi
  }
  p.egim = (h.x1 > h.x0 ? 1 : -1) * (p.zipla > 0 ? 5 : 0);
  return p;
}
// konduktan sonra küçük bir ezilip toparlanma (0,4 sn)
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

export function kare(bolum, mekan, tSaniye, { genislik, yukseklik }) {
  const tq = Math.floor(tSaniye * POZ_FPS + 1e-6) / POZ_FPS; // pozlar saniyede 12
  const plan = planBul(bolum, tq);
  const t = tq - plan.bas;
  const gizli = new Set(plan.gizle ?? []);
  const nesneler = [...mekanNesneleri(mekan), ...(bolum.oyuncular ?? []), ...(plan.ekle ?? [])]
    .filter((n) => !gizli.has(n.id))
    .map((n) => {
      let m = { ...n, ...(plan.poz?.[n.id] ?? {}) };
      for (const h of plan.seksek?.[n.id] ?? [])
        if (t >= h.bas || h === plan.seksek[n.id][0]) m = { ...m, ...seksek(h, t) };
      m = { ...m, ...anahtardan(plan.anahtarlar?.[n.id], t) };
      if (m.tip === 'kanki') {
        // şapka gecikmeli sallanır: zıplama hızına ters, hafif yaylı
        if (m.sapka && m.hiz !== undefined)
          m.sapkaAci = (m.sapkaAci ?? 0) - 9 * m.hiz * (m.x1yon ?? 1);
        if (m.kirp === undefined) m.kirp = kirpma(m.id, tq);
      }
      return m;
    })
    .filter((n) => !n.gizli);

  // kamera: merkez ve yakınlık; plan içinde yavaş itme (zum → itme), pozla birlikte adımlanır
  const K = plan.kamera ?? { merkez: [mekan.genislik / 2, mekan.yukseklik / 2], zum: 1 };
  const sure = plan.son - plan.bas;
  const zum = K.zum * (1 + ((K.itme ?? 1) - 1) * Math.min(1, t / sure));
  const [mx, my] = K.merkez;
  const ekrana = (p) =>
    p.map(([x, y]) => [(x - mx) * zum + genislik / 2, (y - my) * zum + yukseklik / 2]);

  const cikti = [];
  // zemin, duvar, tavan bantları (dünya pikseli)
  for (const b of mekan.bantlar ?? []) {
    const p = [
      [-50, b.y0],
      [mekan.genislik + 50, b.y0],
      [mekan.genislik + 50, b.y1],
      [-50, b.y1],
    ];
    cikti.push({
      z: -1e9 + b.y0,
      p: ekrana(puruzlu(p, tohumla(b.ad), 1.2, 9)),
      ton: b.ton,
      golge: !!b.golge,
    });
  }
  const sirali = nesneler
    .map((n, i) => ({ n, i }))
    .sort((a, b) => a.n.y + (a.n.z ?? 0) * 0.01 - (b.n.y + (b.n.z ?? 0) * 0.01) || a.i - b.i);
  for (const { n } of sirali) {
    const yap = PARCALAR[n.tip];
    if (!yap) throw new Error(`bilinmeyen parça: ${n.tip}`);
    const s = (n.s ?? 1) * BIRIM;
    // zıplama ve oturma: kanki ayaklarından yukarı kalkar (birim)
    const yukari = (n.zipla ?? 0) + (n.oturma ?? 0) + (n.taban ? -n.taban : 0);
    const ayna = n.ayna ? -1 : 1;
    // yere düz temas gölgesi: zeminde kalır, zıplayınca küçülür (oturan ve masa üstündeki eşyada yok)
    const golgeR = TEMAS[n.tip];
    if (golgeR && !n.oturma && !n.taban) {
      const k = 1 / (1 + (n.zipla ?? 0) / 14);
      const g = elips(0, 0, golgeR * k * (n.en ? n.en / 130 : 1), 3.2 * k, 24);
      const dunya = g.map(([x, y]) => [x * s + n.x, y * s + n.y]);
      cikti.push({ p: ekrana(dunya), ton: [0, 0, 0, 0.3 * k + 0.1], golge: false });
    }
    for (const k of yap(n)) {
      const tohum = tohumla(`${n.id}:${k.ad}`);
      const yerel = (p) => donustur(puruzlu(p, tohum, 0.3, 2.5), { sx: s * ayna, sy: s, ty: 0 });
      const dunya = (p) => yerel(p).map(([x, y]) => [x + n.x, y + n.y - yukari * s]);
      cikti.push({
        p: ekrana(dunya(k.p)),
        delik: k.delik?.map((d) => ekrana(dunya(d))),
        ton: k.ton,
        golge: k.golge,
      });
    }
  }
  return { katmanlar: cikti, zum, plan: plan.id };
}
