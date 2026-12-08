// Riso yolu: kapsül kanki Three.js'te 3D, sonra riso baskı son işlemi.
// Her kare zamanın saf fonksiyonudur (kare(t)); aynı t her zaman aynı kareyi verir.
// Sahne renk değil mürekkep yoğunluğu çizer: RGBA = teal, pembe, sarı, lacivert (0–1).
// Son işlem her mürekkebi ekrana sabit, düzensiz (stokastik) bir tramla basar; katmanlar sabit
// bir kaymayla üst üste biner; mürekkep kâğıdın ya da plakanın üstüne çarpılarak (overprint) basılır.
// Değerler hedef riso plakasından ölçüldü (riso-sahne, 940x1673). Kareden kareye hiçbir şey titremez.
import * as THREE from 'three';

// Mürekkepler kâğıda çarpan katsayılardır: kâğıt * mürekkep = kâğıttaki tam mürekkep rengi.
// Hedefte ölçülen: kâğıt #F9DEBC, teal #34A78D (kankinin gövdesinden), pembe #D74577, sarı #F7CB0F, lacivert #342C68.
const KAGIT = [0xf9 / 255, 0xde / 255, 0xbc / 255];
const olc = (hex) =>
  [0, 1, 2].map((i) => Math.min(1, ((hex >> (16 - 8 * i)) & 255) / 255 / KAGIT[i]));
const MUREKKEP = {
  teal: olc(0x34a78d),
  pembe: olc(0xd74577),
  sari: olc(0xf7cb0f),
  lacivert: olc(0x342c68),
};

// ---------- Kanki ölçüleri (gövde eni = 1) ----------
// Gövde boyu enin 2 katı, vizör enin %71'i, dikiş soldan %71'de, pembe koni şapka 9° sağa yatık, mor top.
const R = 0.5;
// Varsayılan ölçüler `docs/design/kaynak/kapsul`'tan; bir sahne hedef görsele göre `riso.olcu` ile değiştirebilir.
// govde: silindir boyu (toplam boy = govde + 2R; 1 ise boy enin 2 katı)
// sapka.egim derece; sapka tabanı başın küresine oturur.
export const OLCU = {
  govde: 1,
  vizor: { en: 0.71, boy: 0.3, y: 1.56 },
  // göz yüksekliği vizör yüksekliğinin %38'i: r = 0.38 * 0.3 / 2
  goz: { r: 0.057, ara: 0.13, kay: 0.02 },
  dikis: 0.71 - 0.5, // gövde merkezinden sağa
  // şapka tabanı gövde eninin %57'si: r = 0.285
  // y: tabanın yüksekliği (verilmezse başın küresinde şapkanın yarıçapına eşit genişliğe oturur)
  sapka: { r: 0.285, boy: 0.5, egim: 9, x: 0.03, kayma: 0, top: 0.085, y: null },
};
const olcuBirlestir = (o = {}) => ({
  ...OLCU,
  ...o,
  vizor: { ...OLCU.vizor, ...o.vizor },
  goz: { ...OLCU.goz, ...o.goz },
  sapka: { ...OLCU.sapka, ...o.sapka },
});

const yogunlukVS = /* glsl */ `
  varying vec3 vN; varying vec3 vP;
  void main() {
    vP = position;
    vN = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Gölgelendirme: ışık soldan. Işıklı yanda ana mürekkep seyrekleşir (nokta azalır), gölgeli yanda sıklaşır
// ve lacivert eklenir. Basamak yok: yoğunluk yumuşak değişir, tram onu nokta sıklığına çevirir.
const golge = /* glsl */ `
  uniform vec3 uIsik;
  vec4 golgele(vec4 d, vec3 n) {
    float l = dot(normalize(n), normalize(uIsik));
    d.rgb = min(vec3(1.0), d.rgb * mix(1.3, 0.72, smoothstep(-0.5, 0.85, l)));
    d.a = max(d.a, 0.45 * smoothstep(0.15, -0.65, l));
    return d;
  }`;

function govdeMat(isik, o) {
  return new THREE.ShaderMaterial({
    uniforms: { uIsik: { value: isik }, uYog: { value: new THREE.Vector4(0.75, 0, 0, 0) } },
    vertexShader: yogunlukVS,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vP;
      uniform vec4 uYog;
      ${golge}
      void main() {
        vec4 d = golgele(uYog, vN);
        // alt kısım koyulaşır: zemine yakın gövde ışık almaz
        float alt = 1.0 - smoothstep(0.05, 0.75, vP.y);
        d.r = min(1.0, d.r + 0.3 * alt);
        d.a = max(d.a, 0.4 * alt);
        // dikiş: önden bakınca gövdenin solundan %71'de, vizörün altından tabana
        float aci = atan(vP.x, vP.z);
        float hedef = asin(${o.dikis.toFixed(4)} / ${R.toFixed(2)});
        float mesafe = abs(aci - hedef) * length(vP.xz);
        if (mesafe < 0.008 && vP.y < ${(o.vizor.y - o.vizor.boy / 2 - 0.02).toFixed(3)} && vP.y > 0.06 && vP.z > 0.0)
          d = vec4(0.0, 0.0, 0.0, 1.0);
        gl_FragColor = d;
      }`,
  });
}

function duzMat(yog, isik, ekFrag = '') {
  return new THREE.ShaderMaterial({
    uniforms: { uIsik: { value: isik }, uYog: { value: new THREE.Vector4(...yog) } },
    vertexShader: yogunlukVS,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vP;
      uniform vec4 uYog;
      ${golge}
      void main() {
        vec4 d = uYog;
        ${ekFrag}
        gl_FragColor = golgele(d, vN);
      }`,
  });
}

// Dış çizgi: ters yüzlü kabuk, normal boyunca şişirilir, lacivert.
// İnce lacivert kontur ve dışında pembe hale (hedefteki gibi).
function cizgiMat(kalinlik, yog = [0, 0, 0, 1]) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uK: { value: kalinlik }, uYog: { value: new THREE.Vector4(...yog) } },
    vertexShader: /* glsl */ `
      uniform float uK;
      void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * uK, 1.0); }`,
    fragmentShader: `uniform vec4 uYog; void main() { gl_FragColor = uYog; }`,
  });
}
const HALE = [0, 0.45, 0, 0];

// Vizör: gövdeye sarılmış ızgara; yuvarlak köşeli dikdörtgen dışı atılır. Kâğıt rengi (mürekkep yok),
// lacivert kenar, düz koyu iki göz; göz kırpma uGoz ile (1 açık, 0 kapalı).
function vizorMesh(o) {
  const VIZOR = o.vizor,
    GOZ = o.goz;
  const g = new THREE.PlaneGeometry(VIZOR.en, VIZOR.boy, 48, 12);
  const p = g.attributes.position;
  const rv = R + 0.004;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i);
    const a = Math.asin(u / rv);
    p.setXYZ(i, rv * Math.sin(a), p.getY(i) + VIZOR.y, rv * Math.cos(a));
  }
  g.computeVertexNormals();
  const m = new THREE.ShaderMaterial({
    uniforms: { uGoz: { value: 1 } },
    vertexShader: `varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP; uniform float uGoz;
      float kutu(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      void main() {
        vec2 q = vec2(vP.x, vP.y - ${VIZOR.y.toFixed(3)});
        float s = kutu(q, vec2(${(VIZOR.en / 2).toFixed(3)}, ${(VIZOR.boy / 2).toFixed(3)}), ${(VIZOR.boy / 2).toFixed(3)});
        if (s > 0.0) discard;
        vec4 d = vec4(0.0, 0.1, 0.0, 0.0);
        if (s > -0.014) d = vec4(0.0, 0.35, 0.0, 1.0);
        float ry = ${GOZ.r.toFixed(3)} * max(uGoz, 0.12);
        for (int i = 0; i < 2; i++) {
          vec2 c = vec2((i == 0 ? -1.0 : 1.0) * ${GOZ.ara.toFixed(3)} + ${GOZ.kay.toFixed(3)}, 0.0);
          vec2 e = (q - c) / vec2(${GOZ.r.toFixed(3)}, ry);
          if (dot(e, e) < 1.0) d = vec4(0.0, 0.3, 0.0, 0.95);
        }
        gl_FragColor = d;
      }`,
  });
  return new THREE.Mesh(g, m);
}

export function kankiKur(isik, olcu) {
  const o = olcuBirlestir(olcu);
  const SAPKA = { ...o.sapka, egim: (o.sapka.egim * Math.PI) / 180 };
  const kok = new THREE.Group(); // konum ve dönme
  const ezil = new THREE.Group(); // ezilme ve esneme tabandan
  kok.add(ezil);
  const cizgi = cizgiMat(0.032);
  const hale = cizgiMat(0.042, HALE);

  const govdeG = new THREE.CapsuleGeometry(R, o.govde, 16, 48);
  govdeG.translate(0, o.govde / 2 + R, 0);
  const govde = new THREE.Mesh(govdeG, govdeMat(isik, o));
  ezil.add(govde);
  ezil.add(new THREE.Mesh(govdeG, cizgi));
  ezil.add(new THREE.Mesh(govdeG, hale));
  const vizor = vizorMesh(o);
  ezil.add(vizor);

  const sapka = new THREE.Group();
  // taban başın küresinde şapkanın yarıçapına eşit genişliğe oturur
  const tabanY = SAPKA.y ?? o.govde + R + Math.sqrt(Math.max(0, R * R - SAPKA.r * SAPKA.r)) - 0.02;
  sapka.position.set(SAPKA.x, tabanY, 0);
  sapka.rotation.z = -SAPKA.egim; // sağa yatık
  // eğik koni: taban yerinde kalır, tepe `kayma` × boy kadar sağa kayar
  const kaydir = (g) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + SAPKA.kayma * p.getY(i));
    g.computeVertexNormals();
    return g;
  };
  const koniG = new THREE.ConeGeometry(SAPKA.r, SAPKA.boy, 40, 8);
  koniG.translate(0, SAPKA.boy / 2, 0);
  kaydir(koniG);
  // pembe koni, iki sarı şerit
  const koniM = duzMat(
    [0, 0.85, 0, 0],
    isik,
    `float h = vP.y / ${SAPKA.boy.toFixed(3)};
     if (abs(h - 0.3) < 0.06 || abs(h - 0.56) < 0.05) d = vec4(0.0, 0.0, 0.95, 0.0);`,
  );
  const koni = new THREE.Mesh(koniG, koniM);
  sapka.add(koni);
  // koninin ucu kabukta sivri bir çıkıntı yapar; konturu topa varmadan kesilmiş koniden çizilir
  const koniKabukG = new THREE.CylinderGeometry(SAPKA.r * 0.12, SAPKA.r, SAPKA.boy * 0.88, 40, 8);
  koniKabukG.translate(0, (SAPKA.boy * 0.88) / 2, 0);
  kaydir(koniKabukG);
  sapka.add(new THREE.Mesh(koniKabukG, cizgiMat(0.032)));
  const topG = new THREE.SphereGeometry(SAPKA.top, 24, 16);
  topG.translate(SAPKA.kayma * SAPKA.boy, SAPKA.boy + SAPKA.top * 0.5, 0);
  const top = new THREE.Mesh(topG, duzMat([0, 0.6, 0, 0.3], isik)); // mor: pembe + lacivert
  sapka.add(top);
  sapka.add(new THREE.Mesh(topG, cizgiMat(0.032)));
  ezil.add(sapka);

  // Düşen gölge: gövde ve şapka ışık yönünde zemine (y = 0) izdüşürülür; pembe + lacivert, tramla basılır.
  // Ayaktan uzaklaştıkça açılır. Havadayken gölge kendiliğinden ayaktan ayrılır.
  const golgeM = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { uAyak: { value: new THREE.Vector3() }, uOlcek: { value: 1 } },
    vertexShader: `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vW; uniform vec3 uAyak; uniform float uOlcek;
      void main() {
        float u = length(vW.xz - uAyak.xz) / uOlcek;
        float k = mix(1.0, 0.35, smoothstep(0.1, 1.6, u));
        gl_FragColor = vec4(0.0, 0.55 * k, 0.0, 0.3 * k);
      }`,
  });
  const golge = new THREE.Group();
  const kaynaklar = [govde, koni, top];
  for (const k of kaynaklar) {
    const g = new THREE.Mesh(k.geometry, golgeM);
    g.matrixAutoUpdate = false;
    g.renderOrder = -1;
    golge.add(g);
  }
  // Temas gölgesi: ayağın altında, ışığın tersine kayık geniş yumuşak leke; hedefteki gölgenin gövdesi budur.
  // Kenara doğru yoğunluk azalır, tram onu noktalara dağıtır. Kanki havalanınca küçülür ve açılır.
  const temasG = new THREE.CircleGeometry(1, 64);
  temasG.rotateX(-Math.PI / 2);
  const temasM = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { uKuvvet: { value: 1 } },
    vertexShader: `varying vec2 vU; void main() { vU = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vU; uniform float uKuvvet;
      void main() {
        float r = length(vU);
        float k = uKuvvet * (1.0 - smoothstep(0.35, 1.0, r));
        if (k < 0.01) discard;
        gl_FragColor = vec4(0.0, 0.5 * k, 0.0, 0.75 * k * k);
      }`,
  });
  const temas = new THREE.Mesh(temasG, temasM);
  temas.matrixAutoUpdate = false;
  temas.renderOrder = -2;
  golge.add(temas);
  return { kok, ezil, vizor, golge, golgeM, kaynaklar, temas, boyu: o.govde + 2 * R };
}

// Düzlemsel gölge matrisi: ışık yönü L (ışıktan zemine), zemin y = 0.
export function golgeMatrisi(L) {
  const [lx, ly, lz] = [L.x, L.y, L.z];
  const m = new THREE.Matrix4();
  m.set(1, -lx / ly, 0, 0, 0, 0, 0, 0.001, 0, -lz / ly, 1, 0, 0, 0, 0, 1);
  return m;
}

// ---------- Eylemler (bölüm dosyasındaki "eylemler" listesi) ----------
// Hepsi saniyede 12 kareye yuvarlanır. Ezilme 0,88–1,08 arasında kalır.
const ease = (x) => x * x * (3 - 2 * x);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export function poz(eylemler, t, baslangic) {
  const s = {
    x: baslangic.x,
    z: baslangic.z,
    boy: baslangic.boy,
    yukseklik: 0,
    yaw: baslangic.yaw ?? 0,
    egim: 0,
    ezilY: 1,
    goz: 1,
  };
  for (const e of eylemler) {
    const sure = e.sure ?? 0.17;
    const yerel = t - e.t;
    if (yerel < 0) continue;
    const p = clamp(yerel / sure);
    if (e.eylem === 'zipla') {
      const h = e.yukseklik ?? 0.6;
      const hazir = 0.2,
        dus = 0.17; // hazırlık ve iniş (iki kare sabit + toparlanma)
      const hava = Math.max(0.2, sure - hazir - dus);
      const hedef = e._hedef;
      if (yerel < hazir) {
        s.ezilY = 1 - 0.12 * ease(yerel / hazir);
      } else if (yerel < hazir + hava) {
        const q = (yerel - hazir) / hava;
        // havada duraksama: tepede yavaşlayan yay
        const y = Math.sin(Math.PI * q);
        s.yukseklik = h * Math.pow(y, 0.7);
        s.ezilY = q < 0.25 ? 1.08 : 1.08 - 0.08 * clamp((q - 0.25) / 0.3);
        if (hedef) {
          s.x = baslangic.x + (hedef.x - baslangic.x) * ease(q);
          s.z = baslangic.z + (hedef.z - baslangic.z) * ease(q);
          s.boy = baslangic.boy + (hedef.boy - baslangic.boy) * ease(q);
        }
        if (e.don) s.yaw = (baslangic.yaw ?? 0) + e.don * ease(q);
      } else {
        const q = (yerel - hazir - hava) / dus;
        s.ezilY = q < 0.5 ? 0.88 : 0.88 + 0.12 * ease((q - 0.5) / 0.5);
        if (hedef) Object.assign(s, { x: hedef.x, z: hedef.z, boy: hedef.boy });
        if (e.don) s.yaw = (baslangic.yaw ?? 0) + e.don;
      }
      if (yerel >= sure) {
        s.ezilY = 1;
        if (hedef) Object.assign(baslangic, { x: hedef.x, z: hedef.z, boy: hedef.boy });
        if (e.don) baslangic.yaw = (baslangic.yaw ?? 0) + e.don;
      }
    } else if (e.eylem === 'don') {
      const a = ((e.aci ?? 0) * Math.PI) / 180;
      const once = baslangic.yaw ?? 0;
      s.yaw = once + (a - once) * ease(p);
      if (yerel >= sure) baslangic.yaw = a;
    } else if (e.eylem === 'goz_kirp') {
      if (yerel < sure) s.goz = Math.abs(1 - 2 * p) < 0.34 ? 0 : 1;
    } else if (e.eylem === 'sallan') {
      if (yerel < sure)
        s.egim = (((e.genlik ?? 4) * Math.PI) / 180) * Math.sin(2 * Math.PI * (e.tekrar ?? 2) * p);
    } else if (e.eylem === 'egil') {
      const a = ((e.aci ?? 10) * Math.PI) / 180;
      s.egim = yerel < sure ? a * Math.sin(Math.PI * p) : 0;
    }
  }
  return s;
}

// ---------- Riso son işlemi ----------
// Stokastik tram: her mürekkep için ayrı, döşenebilir bant geçiren gürültü, eşit dağılıma çevrilir.
// Yoğunluk eşiği geçen piksel mürekkep alır: az yoğunlukta ayrık noktalar, çokta ağ gibi bir doku.
// Hedefin nokta aralığı 3–4 px (940 px enli karede); s1 ve s2 bunu verir.
// Tram: plakadaki sandalye ve masalar gibi birbirine bağlanan hücreler. Hücre aralığı plakadan ölçüldü
// (öz ilinti periyodu 8–9 px). Eşik hücre merkezinde düşük, hücre sınırında yüksek: mürekkep hücrelerin
// ortasından dolar, yoğunluk artınca hücreler büyür ve aralarında açık çizgiler kalır. Mürekkep başına ayrı tohum.
function tramDokusu(n = 512, hucre = 8, ilkTohum = 7) {
  const veri = new Uint8Array(n * n * 4);
  let tohum = ilkTohum;
  const rnd = () => (tohum = (tohum * 1664525 + 1013904223) >>> 0) / 4294967296;
  const m = n / hucre;
  for (let c = 0; c < 4; c++) {
    const nx = new Float32Array(m * m),
      ny = new Float32Array(m * m);
    for (let i = 0; i < m * m; i++) {
      nx[i] = ((i % m) + rnd()) * hucre;
      ny[i] = (Math.floor(i / m) + rnd()) * hucre;
    }
    const v = new Float32Array(n * n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const gx = Math.floor(x / hucre),
          gy = Math.floor(y / hucre);
        let f1 = 1e9,
          f2 = 1e9;
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const cx = (gx + i + m) % m,
              cy = (gy + j + m) % m,
              k = cy * m + cx;
            const dx = nx[k] + (gx + i - cx) * hucre - x,
              dy = ny[k] + (gy + j - cy) * hucre - y;
            const d = dx * dx + dy * dy;
            if (d < f1) [f2, f1] = [f1, d];
            else if (d < f2) f2 = d;
          }
        f1 = Math.sqrt(f1);
        f2 = Math.sqrt(f2);
        v[y * n + x] = (2 * f1) / (f1 + f2) + 0.03 * rnd();
      }
    const sira = Array.from(v.keys()).sort((i, j) => v[i] - v[j]);
    sira.forEach((i, r) => (veri[i * 4 + c] = Math.round((r / (n * n - 1)) * 255)));
  }
  const t = new THREE.DataTexture(veri, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

// Gölge damgası: hedef görselden ölçülmüş zemin gölgesi (riso/golge-damga.mjs). Zemine yatık bir düzlem;
// ayağa bağlı, kanki büyüdükçe büyür, havalanınca küçülür ve açılır. En koyu yeri tabanın dibidir.
export function damgaKur(doku, b, egim) {
  const [x0, y0, w, h] = b.kutu;
  const sa = Math.sin((egim * Math.PI) / 180);
  const g = new THREE.PlaneGeometry(w / b.birim, h / (b.birim * sa));
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + w / 2 - b.ayak[0]) / b.birim, 0, (y0 + h / 2 - b.ayak[1]) / (b.birim * sa));
  const m = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { tDamga: { value: doku }, uKuvvet: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform sampler2D tDamga; uniform float uKuvvet;
      void main() {
        float k = texture2D(tDamga, vUv).r * uKuvvet;
        if (k < 0.02) discard;
        gl_FragColor = vec4(0.0, 0.6 * k, 0.0, 0.65 * pow(k, 2.2));
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = -3;
  return mesh;
}

const risoFS = /* glsl */ `
  precision highp float;
  uniform sampler2D tYog; uniform sampler2D tMaske; uniform sampler2D tTram; uniform sampler2D tZemin; uniform sampler2D tPlaka;
  uniform vec2 uCoz; uniform float uPlakaVar;
  uniform vec3 uMurekkep[4]; uniform vec2 uKayma[4]; uniform vec3 uKagitRenk;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float gurultu(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float kanal(vec4 v, int i) { return i == 0 ? v.r : i == 1 ? v.g : i == 2 ? v.b : v.a; }
  void main() {
    vec2 px = gl_FragCoord.xy;
    float maske = texture2D(tMaske, px / uCoz).r;
    // kanki gövdenin hücreli tramıyla, zemine düşen gölgesi zeminin nokta tramıyla basılır (ikisi plakadan ölçüldü)
    vec4 esik = maske > 0.5 ? texture2D(tTram, px / 512.0) : texture2D(tZemin, px / 511.0);
    vec3 kagit = uKagitRenk * (0.97 + 0.03 * gurultu(px * 0.7) + 0.015 * gurultu(px * 0.04));
    vec3 alt = uPlakaVar > 0.5 ? mix(texture2D(tPlaka, px / uCoz).rgb, kagit, maske) : kagit;
    vec3 renk = alt;
    float enCok = 0.0, kapsama = 0.0;
    for (int i = 0; i < 4; i++) {
      float d0 = kanal(texture2D(tYog, (px + uKayma[i]) / uCoz), i);
      enCok = max(enCok, d0);
      float d = clamp(d0 * (0.92 + 0.16 * gurultu(px / 30.0 + float(i) * 7.1)), 0.0, 1.0);
      // tam yoğunluk (kontur, düz alan) tramsız, dolu basılır
      float k = max(step(kanal(esik, i) + 0.002, d), step(0.97, d0));
      renk *= mix(vec3(1.0), uMurekkep[i], k);
      kapsama = max(kapsama, k);
    }
    // plaka varsa gölge alanı plakanın üstüne basılmış hâliyle opak gelir (klip plakaya hizalı);
    // yoksa yalnız mürekkep düşen noktalar görünür
    float a = uPlakaVar > 0.5 ? max(maske, step(0.004, enCok)) : max(maske, kapsama);
    gl_FragColor = vec4(renk, a);
  }`;

export class Riso {
  constructor(renderer, w, h, plaka = null) {
    this.r = renderer;
    const o = { samples: 4, type: THREE.UnsignedByteType };
    this.yog = new THREE.WebGLRenderTarget(w, h, o);
    this.maske = new THREE.WebGLRenderTarget(w, h, o);
    const inks = [MUREKKEP.teal, MUREKKEP.pembe, MUREKKEP.sari, MUREKKEP.lacivert].map(
      (c) => new THREE.Vector3(...c),
    );
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tYog: { value: this.yog.texture },
        tMaske: { value: this.maske.texture },
        tTram: { value: tramDokusu() },
        tZemin: { value: tramDokusu(511, 7, 31) },
        tPlaka: { value: plaka },
        uPlakaVar: { value: plaka ? 1 : 0 },
        uCoz: { value: new THREE.Vector2(w, h) },
        uMurekkep: { value: inks },
        // sabit katman kayması (px, hedefte ölçülen): sarı sağa, pembe sola ve aşağı; her kare aynı
        uKayma: {
          value: [
            new THREE.Vector2(0, 0),
            new THREE.Vector2(1.5, 1),
            new THREE.Vector2(-2, 0),
            new THREE.Vector2(0.5, -0.5),
          ],
        },
        uKagitRenk: { value: new THREE.Vector3(...KAGIT) },
      },
      vertexShader: `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: risoFS,
      depthTest: false,
      depthWrite: false,
    });
    this.ekran = new THREE.Scene();
    this.ekran.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
    this.kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.beyaz = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  }
  ciz(sahne, kamera, golgeGoster = () => {}) {
    const r = this.r;
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(this.yog);
    r.clear();
    r.render(sahne, kamera);
    sahne.overrideMaterial = this.beyaz;
    golgeGoster(false);
    r.setRenderTarget(this.maske);
    r.clear();
    r.render(sahne, kamera);
    golgeGoster(true);
    sahne.overrideMaterial = null;
    r.setRenderTarget(null);
    r.clear();
    r.render(this.ekran, this.kam);
  }
}

// ---------- Kamera: dar açılı (teleobjektif gibi) ortografik, hafif yukarıdan ----------
export function kameraKur(w, h, gorusBoyu = 10, egim = 8) {
  const en = (gorusBoyu * w) / h;
  const k = new THREE.OrthographicCamera(-en / 2, en / 2, gorusBoyu / 2, -gorusBoyu / 2, 0.1, 100);
  const a = (egim * Math.PI) / 180;
  k.position.set(0, Math.sin(a) * 40, Math.cos(a) * 40);
  k.lookAt(0, 0, 0);
  k.updateMatrixWorld();
  return k;
}

// Plaka koordinatı (0–1, sol üstten) → zemindeki dünya noktası
export function zemineIndir(kamera, u, v) {
  const ndc = new THREE.Vector3(u * 2 - 1, 1 - v * 2, 0);
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), kamera);
  const t = -ray.ray.origin.y / ray.ray.direction.y;
  return ray.ray.origin.clone().addScaledVector(ray.ray.direction, t);
}
