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
  gok: [0.55, 0, 0, 0.15],
  lavanta: [0, 0.28, 0, 0.25],
};
const tonu = (t) => (typeof t === 'string' ? TON[t] : t);
// koyu yan şerit: gövdenin tonuna lacivert eklenir (uygulamada %12 lacivert)
const koyu = (t) => [t[0], t[1], t[2], Math.min(1, t[3] + 0.3)];

const katman = (p, ton, golge = true, ek = {}) => ({ p, ton: tonu(ton), golge, ...ek });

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
    const t = { aci: poz.sapkaAci ?? 0, ox, oy, sy: poz.sapkaDik ?? 1 };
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
      katman(yuvarlakDortgen(-12, -21, 24, 2.6, 1.2, 3), [0, 0.12, 0.3, 0.45], true, {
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
    katman(donustur(elips(0, 0.3, 4, 0.9, 16), t), [0, 0.15, 0.1, 0.45], true, { ad: 'tabak' }),
    katman(donustur(cam, t), 'kagit', true, { ad: 'bardak' }),
    katman(donustur(cay, t), [0, 0.8, 0.85, 0.22], false, { ad: 'cay' }),
  ];
}

export function simit(x, y) {
  return [
    katman(elips(x, y - 2.2, 6, 2.6, 24), [0, 0.4, 0.88, 0.1], true, {
      ad: 'simit',
      delik: [elips(x, y - 2.5, 2.3, 0.85, 16)],
    }),
  ];
}

// ---------- Mekan ----------
export function masa({ en = 130, renk = [0, 0.5, 0.1, 0] } = {}) {
  const ust = tonu(renk);
  const kenar = [ust[0], Math.min(1, ust[1] + 0.25), ust[2], Math.min(1, ust[3] + 0.15)];
  return [
    katman(elips(0, -2, 20, 3.4, 20), [0, 0, 0, 0.7], true, { ad: 'ayakTaban' }),
    katman(yuvarlakDortgen(-4, -30, 8, 28, 2, 2), [0, 0, 0, 0.7], true, { ad: 'ayak' }),
    katman(yuvarlakDortgen(-en / 2, -42, en, 12, 6, 6), ust, true, { ad: 'masaUst' }),
    katman(yuvarlakDortgen(-en / 2, -33, en, 5, 2.5, 3), kenar, true, { ad: 'masaKenar' }),
  ];
}

export function sandalye({ renk = 'sari' } = {}) {
  const t = tonu(renk);
  return [
    katman(yuvarlakDortgen(-11, -34, 3, 34, 1, 1), [0, 0, 0, 0.65], true, { ad: 'bacakSol' }),
    katman(yuvarlakDortgen(8, -34, 3, 34, 1, 1), [0, 0, 0, 0.65], true, { ad: 'bacakSag' }),
    katman(yuvarlakDortgen(-11, -64, 22, 26, 7, 5), t, true, { ad: 'arkalik' }),
    katman(
      yuvarlakDortgen(-13, -36, 26, 5, 2.5, 3),
      [t[0], t[1], t[2], Math.min(1, t[3] + 0.18)],
      true,
      {
        ad: 'oturak',
      },
    ),
  ];
}

export function telefon() {
  return [
    katman(yuvarlakDortgen(-3.2, -10.5, 6.4, 10.5, 1.4, 3), [0, 0, 0, 0.85], true, {
      ad: 'telefon',
    }),
    katman(yuvarlakDortgen(-2.3, -9.6, 4.6, 8.4, 0.9, 2), [0.5, 0, 0.25, 0], false, {
      ad: 'ekran',
    }),
  ];
}

export function saksi() {
  const L = [];
  const yaprak = (cx, cy, rx, ry, aci, ton) =>
    katman(donustur(elips(0, 0, rx, ry, 18), { tx: cx, ty: cy, aci }), ton, true, { ad: 'yaprak' });
  L.push(yaprak(-14, -56, 7, 18, -35, [0.75, 0, 0.15, 0]));
  L.push(yaprak(14, -58, 7, 18, 35, [0.75, 0, 0.15, 0]));
  L.push(yaprak(-6, -74, 6.5, 20, -12, [0.9, 0, 0, 0.1]));
  L.push(yaprak(7, -78, 6.5, 21, 14, [0.6, 0, 0.35, 0]));
  L.push(yaprak(0, -60, 7, 22, 0, [0.85, 0, 0.1, 0]));
  L.push(
    katman(
      [
        [-15, -30],
        [15, -30],
        [11, 0],
        [-11, 0],
      ],
      [0, 0.55, 0.5, 0.05],
      true,
      { ad: 'saksi' },
    ),
  );
  L.push(
    katman(yuvarlakDortgen(-17, -34, 34, 6, 2, 2), [0, 0.7, 0.5, 0.15], true, { ad: 'saksiAgiz' }),
  );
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
  L.push(katman(cer, [0, 0, 0, 0.78], true, { ad: 'cerceve' }));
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
  L.push(katman(serit([0, -boy + 6], [0, -6], 4), [0, 0, 0, 0.78], true, { ad: 'kayit' }));
  L.push(
    katman(serit([-en / 2 + 6, -boy * 0.42], [en / 2 - 6, -boy * 0.42], 4), [0, 0, 0, 0.78], true, {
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

// tavan lambası: kök tavanda (y = 0), kablo aşağı sarkar
export function lamba({ boy = 60 } = {}) {
  return [
    katman(serit([0, 0], [0, boy - 10], 1.2), [0, 0, 0, 0.8], false, { ad: 'kablo' }),
    katman(
      [
        [-13, boy],
        [13, boy],
        [6, boy - 11],
        [-6, boy - 11],
      ],
      [0, 0.1, 0.95, 0],
      true,
      { ad: 'abajur' },
    ),
    katman(yuvarlakDortgen(-13.5, boy - 1.5, 27, 3, 1.5, 2), [0, 0.8, 0.1, 0], true, {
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
  pencere,
  lamba,
  bardak: (n) => bardak(0, 0, n.aci ?? 0),
  simit: () => simit(0, 0),
};
