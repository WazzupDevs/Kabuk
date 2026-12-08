// Kâğıt kesik parçaları: kankiler ve mekan eşyaları. Her parça katman listesi döndürür:
// { p: nokta listesi, delik?: [nokta listesi], ton: [teal, pembe, sarı, lacivert] mürekkep yoğunluğu (0–1),
//   golge: altına kâğıt gölgesi düşer mi, tohum: kenar düzensizliği için }.
// Birim: kanki birimi. Kanki ölçüleri uygulamanın çiziminden (docs/design/kaynak/kapsul, 48'lik çizim alanı):
// gövde 28 × 56, köşe 14; koyu yan şerit sağda (x ≥ 30); vizör 20 × 11; gözler r 2,1; parti şapkası.
// Yerel kökeni: kankide ayakların ortası, eşyada zemine değdiği nokta. Yukarı eksi y.
import { yuvarlakDortgen, elips, serit, donustur, kirp, sagindaKalan } from './geometri.js';

// Mürekkep tonları [teal, pembe, sarı, lacivert]
export const TON = {
  kagit: [0, 0, 0, 0],
  teal: [0.92, 0, 0, 0],
  pembe: [0, 0.78, 0, 0],
  sari: [0, 0.06, 0.92, 0],
  mor: [0, 0.5, 0, 0.42],
  lacivert: [0, 0, 0, 1],
  // kalabalık
  limon: [0.35, 0, 0.75, 0],
  mercan: [0, 0.55, 0.6, 0],
  turuncu: [0, 0.7, 1, 0],
  gok: [0.55, 0, 0, 0],
  lavanta: [0.2, 0.42, 0, 0],
};
const tonu = (t) => (typeof t === 'string' ? TON[t] : t);
// koyu yan şerit (uygulamanın gölge şekli): gövdenin mürekkepleri yoğunlaşır (hücre ağı kapanır, düz basar);
// başka mürekkep binmez, seyrek nokta bırakmaz
const koyu = (t) => t.map((v) => (v > 0 ? Math.min(1, v + 0.35) : 0));

const katman = (p, ton, golge = true, ek = {}) => ({ p, ton: tonu(ton), golge, ...ek });
const SAPKA_OLCEK = 1.3;
const KOYU = [0, 0, 0, 1]; // ince ayak ve çerçeveler düz lacivert

// ---------- Kanki ----------
// poz: { renk, sapka, tepsi, bak (-1 sol … 1 sağ: vizör ve gözler kayar), gozX, gozY, kirp (0 açık, 1 kapalı),
//        ezil (dikey ölçek; en ters orantılı), egim (derece, ayaklar etrafında), sapkaAci, sapkaDik,
//        bardakAci, yudum (0–1: bardak vizörün önüne kalkar) }
export function kanki(poz = {}) {
  const ton = tonu(poz.renk ?? 'teal');
  const bak = poz.bak ?? 0;
  const L = [];
  const govde = yuvarlakDortgen(-14, -56, 28, 56, 14, 10);
  L.push(katman(govde, ton, true, { ad: 'govde' }));
  L.push(katman(sagindaKalan(govde, 6), koyu(ton), false, { ad: 'serit' }));
  // vizör: bakış yönüne kayar (baş dönüyormuş gibi), gövdenin içinde kalır
  const vx = bak * 4;
  L.push(katman(yuvarlakDortgen(-10 + vx, -49, 20, 11, 5.5, 6), 'kagit', true, { ad: 'vizor' }));
  const gx = vx + bak * 1.6 + (poz.gozX ?? 0),
    gy = poz.gozY ?? 0;
  const ry = 2.1 * (1 - 0.85 * (poz.kirp ?? 0));
  for (const ex of [-4, 4])
    L.push(katman(elips(ex + gx, -43.5 + gy, 2.1, ry, 14), 'lacivert', false, { ad: 'goz' }));

  if (poz.sapka) {
    const ox = -0.5,
      oy = -52;
    const B = SAPKA_OLCEK; // şapka uygulamadaki görünüşüne göre büyütülür
    const t = { aci: poz.sapkaAci ?? 0, ox, oy, sx: B, sy: B * (poz.sapkaDik ?? 1) };
    const koni = [
      [-8.5, -51.4],
      [1, -61.4],
      [7.5, -52.8],
    ];
    L.push(katman(donustur(koni, t), 'pembe', true, { ad: 'sapka' }));
    for (const [a, b, k] of [
      [[-4.6, -55.4], [5.4, -55.9], 1.6],
      [[-1.8, -58.4], [3.4, -58.6], 1.6],
    ])
      L.push(katman(donustur(kirp(serit(a, b, k), koni), t), 'sari', false, { ad: 'sapkaSerit' }));
    L.push(katman(donustur(elips(1, -61.4, 2.1, 2.1, 16), t), 'mor', true, { ad: 'top' }));
  }

  if (poz.tepsi) {
    // tepsi gövdenin önünde, alt yarıda; üstünde ince belli çay bardağı ve simit
    L.push(
      katman(yuvarlakDortgen(-12, -21, 24, 2.6, 1.2, 3), [0, 0.62, 0.25, 0], true, {
        ad: 'tepsi',
      }),
    );
    L.push(...simit(-4.8, -21.2));
    const yudum = poz.yudum ?? 0;
    const bx = 5 + yudum * 2.5,
      by = -21.2 - yudum * 18;
    L.push(...bardak(bx, by, (poz.bardakAci ?? 0) + yudum * -18));
  }
  if (poz.bardakEl) {
    // oturunca elde çay: bardak masadan vizörün önüne kalkar (yudum 0–1)
    const yudum = poz.yudum ?? 0;
    L.push(...bardak(7 - yudum * 3, -32 - yudum * 13, (poz.bardakAci ?? 0) - yudum * 22));
  }
  return donustur2(L, poz);
}

// ezilme (ayaklardan) ve eğim (ayaklar etrafında)
function donustur2(L, poz) {
  const sy = poz.ezil ?? 1,
    sx = 1 / Math.sqrt(sy);
  return L.map((k) => ({
    ...k,
    p: donustur(k.p, { sx, sy, aci: poz.egim ?? 0 }),
    delik: k.delik?.map((d) => donustur(d, { sx, sy, aci: poz.egim ?? 0 })),
  }));
}

// ince belli çay bardağı (tabanı x, y'de), çay koyu kırmızı-kehribar, tabak lacivert
export function bardak(x, y, aci = 0) {
  const t = { tx: x, ty: y, aci, ox: 0, oy: 0 };
  const cam = [
    [-2.5, -9],
    [2.5, -9],
    [1.4, -4.6],
    [2.1, -1],
    [1.8, 0],
    [-1.8, 0],
    [-2.1, -1],
    [-1.4, -4.6],
  ];
  const cay = cam.map(([a, b]) => [a * 0.82, b < -8 ? -7.6 : b * 0.95]);
  return [
    katman(donustur(elips(0, 0.3, 4, 0.9, 16), t), [0.3, 0, 0, 0], true, { ad: 'tabak' }),
    katman(donustur(cam, t), 'kagit', true, { ad: 'bardak' }),
    katman(donustur(cay, t), [0, 0.9, 0.95, 0.08], false, { ad: 'cay' }),
  ];
}

export function simit(x, y) {
  return [
    katman(elips(x, y - 2.2, 6, 2.6, 24), [0, 0.45, 0.9, 0], true, {
      ad: 'simit',
      delik: [elips(x, y - 2.5, 2.3, 0.85, 16)],
    }),
  ];
}

// ---------- Mekan ----------
// tek ayaklı yuvarlak kantin masası; göz hizasından üst yüz ince bir elips, ayak düz lacivert, tabanda çarpı
export function masa({ en = 80, renk = 'pembe' } = {}) {
  const ust = tonu(renk);
  const kenar = koyu(ust);
  const r = en / 2;
  return [
    katman(yuvarlakDortgen(-14, -2.2, 28, 2.2, 1.1, 2), KOYU, true, { ad: 'ayakTaban' }),
    katman(yuvarlakDortgen(-2.2, -40, 4.4, 39, 1, 1), KOYU, true, { ad: 'ayak' }),
    katman(yuvarlakDortgen(-r, -43, en, 5, 2.5, 4), kenar, true, { ad: 'masaKenar' }),
    katman(elips(0, -43, r, 2.2, 40), ust, false, { ad: 'masaUst' }),
  ];
}

// sandalye: önden (sırt, oturak, iki ayak) ya da yandan (yan: true; sırt solda, oturak sağa bakar)
export function sandalye({ renk = 'sari', yan = false } = {}) {
  const t = tonu(renk);
  const oturak = koyu(t);
  if (yan)
    return [
      katman(yuvarlakDortgen(-10, -36, 2.4, 36, 1, 1), KOYU, true, { ad: 'bacakArka' }),
      katman(yuvarlakDortgen(9, -33, 2.4, 33, 1, 1), KOYU, true, { ad: 'bacakOn' }),
      katman(yuvarlakDortgen(-12, -66, 6, 30, 3, 3), t, true, { ad: 'arkalik' }),
      katman(yuvarlakDortgen(-12, -37, 24, 5, 2.5, 3), oturak, true, { ad: 'oturak' }),
    ];
  return [
    katman(yuvarlakDortgen(-11, -34, 2.4, 34, 1, 1), KOYU, true, { ad: 'bacakSol' }),
    katman(yuvarlakDortgen(8.6, -34, 2.4, 34, 1, 1), KOYU, true, { ad: 'bacakSag' }),
    katman(yuvarlakDortgen(-12, -66, 24, 26, 7, 5), t, true, { ad: 'arkalik' }),
    katman(yuvarlakDortgen(-13, -37, 26, 5, 2.5, 3), oturak, true, { ad: 'oturak' }),
  ];
}

export function telefon() {
  return [
    katman(yuvarlakDortgen(-3.2, -10.5, 6.4, 10.5, 1.4, 3), KOYU, true, { ad: 'telefon' }),
    katman(yuvarlakDortgen(-2.3, -9.6, 4.6, 8.4, 0.9, 2), [0.55, 0, 0.3, 0], false, {
      ad: 'ekran',
    }),
  ];
}

const yaprak = (cx, cy, rx, ry, aci, ton) =>
  katman(donustur(elips(0, 0, rx, ry, 18), { tx: cx, ty: cy, aci }), ton, true, {
    ad: `yaprak${cx}:${cy}`,
  });
const YAPRAKLAR = [
  [-14, -56, 7, 18, -35, [0.75, 0, 0.15, 0]],
  [14, -58, 7, 18, 35, [0.75, 0, 0.15, 0]],
  [-6, -74, 6.5, 20, -12, [1, 0, 0, 0]],
  [7, -78, 6.5, 21, 14, [0.6, 0, 0.35, 0]],
  [0, -60, 7, 22, 0, [0.9, 0, 0.1, 0]],
];
export function saksi() {
  const L = YAPRAKLAR.map((a) => yaprak(...a));
  L.push(
    katman(
      [
        [-15, -30],
        [15, -30],
        [11, 0],
        [-11, 0],
      ],
      [0, 0.55, 0.5, 0],
      true,
      { ad: 'saksi' },
    ),
  );
  L.push(
    katman(yuvarlakDortgen(-17, -34, 34, 6, 2, 2), [0, 0.75, 0.55, 0], true, { ad: 'saksiAgiz' }),
  );
  return L;
}
// önde, kameraya çok yakın kesik katman: yaprak demeti; her yaprağın ortasında düz koyu bir damar
export function yapraklar() {
  const L = [];
  for (const [cx, cy, rx, ry, aci, ton] of [
    [18, -22, 7, 26, 48, [1, 0, 0, 0]],
    [-10, -30, 9, 34, -28, [0.75, 0, 0.25, 0]],
    [8, -34, 8, 36, 22, [1, 0, 0, 0]],
    [-1, -44, 8, 40, -4, [0.6, 0, 0.45, 0]],
  ]) {
    L.push(yaprak(cx, cy, rx, ry, aci, ton));
    const t = { tx: cx, ty: cy, aci };
    L.push(
      katman(donustur(serit([0, ry * 0.85], [0, -ry * 0.8], 1.1), t), koyu(ton), false, {
        ad: `damar${cx}`,
      }),
    );
  }
  return L;
}

// duvar panosu: markasız, mantar zemin, iğneli kâğıtlar (yazı yok)
export function pano({ en = 54, boy = 40 } = {}) {
  const L = [
    katman(yuvarlakDortgen(-en / 2, -boy, en, boy, 2, 2), [0, 0.3, 0.45, 0], true, {
      ad: 'panoCerceve',
    }),
    katman(
      yuvarlakDortgen(-en / 2 + 2.5, -boy + 2.5, en - 5, boy - 5, 1, 2),
      [0, 0.45, 0.7, 0],
      false,
      {
        ad: 'mantar',
      },
    ),
  ];
  const kagitlar = [
    [-0.3, 0.3, 12, 14, -4, 'kagit'],
    [0.05, 0.25, 11, 9, 3, [0.55, 0, 0, 0]],
    [0.32, 0.35, 10, 13, 6, 'kagit'],
    [-0.12, 0.7, 14, 8, 2, [0, 0, 0.9, 0]],
    [0.27, 0.72, 9, 9, -5, [0, 0.7, 0, 0]],
  ];
  for (const [fx, fy, w, h, aci, ton] of kagitlar) {
    const cx = fx * en,
      cy = -boy + fy * boy;
    L.push(
      katman(
        donustur(yuvarlakDortgen(-w / 2, -h / 2, w, h, 0.4, 1), { tx: cx, ty: cy, aci }),
        ton,
        true,
        { ad: `not${fx}` },
      ),
    );
    L.push(
      katman(elips(cx, cy - h / 2 + 1.6, 1.2, 1.2, 10), [0, 1, 0, 0], false, { ad: `igne${fx}` }),
    );
  }
  return L;
}

// pencere: çerçeve, cam, dışarıda sarı ağaçlar (cama kırpılır), kayıtlar
export function pencere({ en = 120, boy = 130 } = {}) {
  const L = [];
  const cer = yuvarlakDortgen(-en / 2, -boy, en, boy, 4, 3);
  const camK = [
    [-en / 2 + 6, -boy + 6],
    [en / 2 - 6, -boy + 6],
    [en / 2 - 6, -6],
    [-en / 2 + 6, -6],
  ];
  L.push(katman(cer, KOYU, true, { ad: 'cerceve' }));
  L.push(katman(camK, [0.28, 0, 0.12, 0], false, { ad: 'cam' }));
  const agaclar = [
    [-0.32, 0.55, 0.3, [0, 0.12, 0.95, 0]],
    [0.05, 0.42, 0.36, [0, 0.02, 0.85, 0]],
    [0.38, 0.6, 0.28, [0, 0.25, 0.9, 0]],
  ];
  for (const [fx, fy, fr, ton] of agaclar) {
    const cx = fx * en,
      cy = -boy + fy * boy,
      r = fr * en;
    L.push(
      katman(kirp(serit([cx, cy], [cx, -6], r * 0.18), camK), [0, 0.1, 0.1, 0.55], false, {
        ad: 'govde',
      }),
    );
    L.push(katman(kirp(elips(cx, cy, r, r * 0.9, 28), camK), ton, false, { ad: 'agac' }));
    L.push(
      katman(
        kirp(elips(cx - r * 0.35, cy + r * 0.25, r * 0.55, r * 0.5, 22), camK),
        [0, 0.3, 0.95, 0.05],
        false,
        { ad: 'agac2' },
      ),
    );
  }
  L.push(katman(serit([0, -boy + 6], [0, -6], 3), KOYU, true, { ad: 'kayit' }));
  L.push(
    katman(serit([-en / 2 + 6, -boy * 0.42], [en / 2 - 6, -boy * 0.42], 3), KOYU, true, {
      ad: 'kayit2',
    }),
  );
  L.push(
    katman(yuvarlakDortgen(-en / 2 - 4, -4, en + 8, 7, 2, 2), [0, 0.2, 0.2, 0.5], true, {
      ad: 'pervaz',
    }),
  );
  return L;
}

// tavan lambası: kök tavanda (y = 0), kablo yukarı uzar, abajur aşağıda (boy)
export function lamba({ boy = 60 } = {}) {
  return [
    katman(serit([0, -600], [0, boy - 10], 0.8), KOYU, false, { ad: 'kablo' }),
    katman(
      [
        [-13, boy],
        [13, boy],
        [6, boy - 11],
        [-6, boy - 11],
      ],
      [0, 0.1, 1, 0],
      true,
      { ad: 'abajur' },
    ),
    katman(yuvarlakDortgen(-13.5, boy - 1.5, 27, 3, 1.5, 2), [0, 1, 0.1, 0], true, {
      ad: 'abajurKenar',
    }),
    katman(elips(0, boy + 2.5, 4, 2.4, 14), 'kagit', false, { ad: 'ampul' }),
  ];
}

export const PARCALAR = {
  kanki,
  masa,
  sandalye,
  telefon,
  saksi,
  yapraklar,
  pano,
  pencere,
  lamba,
  bardak: (n) => bardak(0, 0, n.aci ?? 0),
  simit: () => simit(0, 0),
};
