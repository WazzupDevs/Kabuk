// Düz vektör kâğıt kesikleri için küçük geometri araçları. Her şekil bir nokta listesidir ([x, y] çiftleri).
// Bağımlılıksız; tarayıcıda ve Node'da aynı dosya çalışır.

export function yuvarlakDortgen(x, y, w, h, r, n = 8) {
  r = Math.min(r, w / 2, h / 2);
  const p = [];
  const kose = (cx, cy, a0) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + (i / n) * (Math.PI / 2);
      p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  kose(x + w - r, y + r, -Math.PI / 2);
  kose(x + w - r, y + h - r, 0);
  kose(x + r, y + h - r, Math.PI / 2);
  kose(x + r, y + r, Math.PI);
  return p;
}

export function elips(cx, cy, rx, ry, n = 32) {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return p;
}

// Kalın çizgi (iki ucu yuvarlak değil): a'dan b'ye, kalınlık k
export function serit(a, b, k) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    l = Math.hypot(dx, dy) || 1;
  const nx = (-dy / l) * (k / 2),
    ny = (dx / l) * (k / 2);
  return [
    [a[0] + nx, a[1] + ny],
    [b[0] + nx, b[1] + ny],
    [b[0] - nx, b[1] - ny],
    [a[0] - nx, a[1] - ny],
  ];
}

// Dönüşüm: önce ölçek (sx, sy) ve dönme (derece) (ox, oy) etrafında, sonra öteleme
export function donustur(p, { tx = 0, ty = 0, sx = 1, sy = 1, aci = 0, ox = 0, oy = 0 } = {}) {
  const a = (aci * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  return p.map(([x, y]) => {
    const u = (x - ox) * sx,
      v = (y - oy) * sy;
    return [ox + u * c - v * s + tx, oy + u * s + v * c + ty];
  });
}

// Dışbükey bir kırpma çokgeniyle kırpma (Sutherland–Hodgman)
export function kirp(p, kesici) {
  let cikti = p;
  const alan = kesici.reduce((t, [x, y], i) => {
    const [x2, y2] = kesici[(i + 1) % kesici.length];
    return t + x * y2 - x2 * y;
  }, 0);
  const yon = Math.sign(alan) || 1;
  for (let i = 0; i < kesici.length && cikti.length; i++) {
    const a = kesici[i],
      b = kesici[(i + 1) % kesici.length];
    const ic = ([x, y]) => yon * ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) >= 0;
    const kes = (p1, p2) => {
      const x1 = p1[0],
        y1 = p1[1],
        x2 = p2[0],
        y2 = p2[1];
      const d = (x1 - x2) * (a[1] - b[1]) - (y1 - y2) * (a[0] - b[0]);
      const t = ((x1 - a[0]) * (a[1] - b[1]) - (y1 - a[1]) * (a[0] - b[0])) / d;
      return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
    };
    const giren = cikti;
    cikti = [];
    for (let j = 0; j < giren.length; j++) {
      const s = giren[j],
        e = giren[(j + 1) % giren.length];
      if (ic(e)) {
        if (!ic(s)) cikti.push(kes(s, e));
        cikti.push(e);
      } else if (ic(s)) cikti.push(kes(s, e));
    }
  }
  return cikti;
}

// Dikey bir çizginin sağında kalan kısım (x >= x0)
export const sagindaKalan = (p, x0) =>
  kirp(p, [
    [x0, -1e6],
    [1e6, -1e6],
    [1e6, 1e6],
    [x0, 1e6],
  ]);

// Tohumlu, sabit gürültü: aynı tohum aynı sonucu verir (kareden kareye titreme yok)
export function tohumla(metin) {
  let h = 2166136261;
  for (const c of String(metin)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
export function rastgele(tohum) {
  let s = tohum || 1;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Kâğıt kenarı: kenarlar küçük parçalara bölünür, her köşe yerel uzayda tohumlu olarak hafifçe kaydırılır.
// Şekil hareket etse de kenarı aynı kalır (gürültü şeklin kendi koordinatında).
export function puruzlu(p, tohum, genlik = 0.35, adim = 3) {
  const r = rastgele(tohum);
  const cikti = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / adim));
    for (let j = 0; j < n; j++) {
      const t = j / n;
      cikti.push([
        a[0] + (b[0] - a[0]) * t + (r() - 0.5) * 2 * genlik,
        a[1] + (b[1] - a[1]) * t + (r() - 0.5) * 2 * genlik,
      ]);
    }
  }
  return cikti;
}
