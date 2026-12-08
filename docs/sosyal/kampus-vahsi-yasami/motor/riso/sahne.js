// Riso yolu: kapsül kanki Three.js'te 3D, sonra riso baskı son işlemi.
// Her kare zamanın saf fonksiyonudur (ciz(t)); aynı t her zaman aynı kareyi verir.
// Sahne renk değil mürekkep yoğunluğu çizer: RGBA = teal, pembe, sarı, lacivert (0–1).
// Son işlem her mürekkebi ekrana sabit, kendi açısındaki tramla basar, katmanları sabit
// bir kaymayla üst üste koyar ve kâğıt dokusunu ekler. Kareden kareye hiçbir şey titremez.
import * as THREE from 'three';

const MUREKKEP = {
  teal: [0x20 / 255, 0xcd / 255, 0xa5 / 255],
  pembe: [1, 0x4f / 255, 0x8b / 255],
  sari: [1, 0xd2 / 255, 0x3f / 255],
  lacivert: [0x1e / 255, 0x2a / 255, 0x5e / 255],
};
const KAGIT = [0xf4 / 255, 0xee / 255, 0xe1 / 255];

// ---------- Kanki ölçüleri (gövde eni = 1) ----------
// Gövde boyu enin 2 katı, vizör enin %71'i, dikiş soldan %71'de, pembe koni şapka 9° sağa yatık, mor top.
const R = 0.5;
const VIZOR = { en: 0.71, boy: 0.3, y: 1.3 };
// göz yüksekliği vizör yüksekliğinin %38'i: r = 0.38 * 0.3 / 2
const GOZ = { r: 0.057, ara: 0.13, kay: 0.02 };
const DIKIS_X = 0.71 - 0.5; // gövde merkezinden sağa
// şapka tabanı gövde eninin %57'si: r = 0.285
const SAPKA = { r: 0.285, boy: 0.5, egim: (9 * Math.PI) / 180 };

const yogunlukVS = /* glsl */ `
  varying vec3 vN; varying vec3 vP;
  void main() {
    vP = position;
    vN = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Gölgelendirme: üç basamak. Gölgede lacivert eklenir, ışıkta ana mürekkep azalır.
const golge = /* glsl */ `
  uniform vec3 uIsik;
  vec4 golgele(vec4 d, vec3 n) {
    float l = dot(normalize(n), normalize(uIsik));
    if (l < 0.05) { d.a = max(d.a, 0.38); }
    else if (l < 0.45) { d.a = max(d.a, 0.14); }
    else if (l > 0.82) { d.rgb *= 0.72; }
    return d;
  }`;

function govdeMat(isik) {
  return new THREE.ShaderMaterial({
    uniforms: { uIsik: { value: isik }, uYog: { value: new THREE.Vector4(1, 0, 0, 0) } },
    vertexShader: yogunlukVS,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vP;
      uniform vec4 uYog;
      ${golge}
      void main() {
        vec4 d = golgele(uYog, vN);
        // dikiş: önden bakınca gövdenin solundan %71'de, vizörün altından tabana
        float aci = atan(vP.x, vP.z);
        float hedef = asin(${DIKIS_X.toFixed(4)} / ${R.toFixed(2)});
        float mesafe = abs(aci - hedef) * length(vP.xz);
        if (mesafe < 0.011 && vP.y < ${(VIZOR.y - VIZOR.boy / 2 - 0.02).toFixed(3)} && vP.y > 0.06 && vP.z > 0.0)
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
function cizgiMat(kalinlik) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uK: { value: kalinlik } },
    vertexShader: /* glsl */ `
      uniform float uK;
      void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * uK, 1.0); }`,
    fragmentShader: `void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }`,
  });
}

// Vizör: gövdeye sarılmış ızgara; yuvarlak köşeli dikdörtgen dışı atılır. Kâğıt rengi (mürekkep yok),
// lacivert kenar, düz koyu iki göz; göz kırpma uGoz ile (1 açık, 0 kapalı).
function vizorMesh() {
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
        vec4 d = vec4(0.0);
        if (s > -0.022) d.a = 1.0;
        float ry = ${GOZ.r.toFixed(3)} * max(uGoz, 0.12);
        for (int i = 0; i < 2; i++) {
          vec2 c = vec2((i == 0 ? -1.0 : 1.0) * ${GOZ.ara.toFixed(3)} + ${GOZ.kay.toFixed(3)}, 0.0);
          vec2 e = (q - c) / vec2(${GOZ.r.toFixed(3)}, ry);
          if (dot(e, e) < 1.0) d.a = 1.0;
        }
        gl_FragColor = d;
      }`,
  });
  return new THREE.Mesh(g, m);
}

export function kankiKur(isik) {
  const kok = new THREE.Group(); // konum ve dönme
  const ezil = new THREE.Group(); // ezilme ve esneme tabandan
  kok.add(ezil);
  const cizgi = cizgiMat(0.03);

  const govdeG = new THREE.CapsuleGeometry(R, 1, 16, 48);
  govdeG.translate(0, 1, 0);
  ezil.add(new THREE.Mesh(govdeG, govdeMat(isik)));
  ezil.add(new THREE.Mesh(govdeG, cizgi));
  const vizor = vizorMesh();
  ezil.add(vizor);

  const sapka = new THREE.Group();
  sapka.position.set(0.03, 1.94, 0);
  sapka.rotation.z = -SAPKA.egim; // sağa yatık
  const koniG = new THREE.ConeGeometry(SAPKA.r, SAPKA.boy, 40, 8);
  koniG.translate(0, SAPKA.boy / 2, 0);
  // pembe koni, iki sarı şerit
  const koniM = duzMat(
    [0, 1, 0, 0],
    isik,
    `float h = vP.y / ${SAPKA.boy.toFixed(3)};
     if (abs(h - 0.32) < 0.055 || abs(h - 0.58) < 0.045) d = vec4(0.0, 0.0, 1.0, 0.0);`,
  );
  sapka.add(new THREE.Mesh(koniG, koniM));
  sapka.add(new THREE.Mesh(koniG, cizgiMat(0.022)));
  const topG = new THREE.SphereGeometry(0.075, 24, 16);
  topG.translate(0, SAPKA.boy + 0.04, 0);
  sapka.add(new THREE.Mesh(topG, duzMat([0, 0.8, 0, 0.62], isik))); // mor: pembe + lacivert
  sapka.add(new THREE.Mesh(topG, cizgiMat(0.02)));
  ezil.add(sapka);

  // yer gölgesi: zemine yatık elips, havadayken küçülür ve açılır
  const golgeM = new THREE.ShaderMaterial({
    transparent: false,
    uniforms: { uG: { value: 1 } },
    vertexShader: `varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vU; uniform float uG; void main() { float r = length(vU - 0.5) * 2.0; if (r > 1.0) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, 0.42 * uG * smoothstep(1.0, 0.55, r)); }`,
  });
  const golgeMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.62), golgeM);
  golgeMesh.rotation.x = -Math.PI / 2;
  golgeMesh.position.y = 0.002;

  return { kok, ezil, vizor, golge: golgeMesh, golgeM };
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
const risoFS = /* glsl */ `
  precision highp float;
  uniform sampler2D tYog; uniform sampler2D tMaske;
  uniform vec2 uCoz; uniform float uHucre; uniform int uKagit;
  uniform vec3 uMurekkep[4]; uniform vec2 uKayma[4]; uniform float uAci[4];
  uniform vec3 uKagitRenk;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float gurultu(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float kanal(vec4 v, int i) { return i == 0 ? v.r : i == 1 ? v.g : i == 2 ? v.b : v.a; }
  void main() {
    vec2 px = gl_FragCoord.xy;
    vec3 renk = uKagitRenk * (0.955 + 0.045 * gurultu(px * 0.9) + 0.02 * gurultu(px * 0.05));
    float kapsama = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 uv = (px + uKayma[i]) / uCoz;
      float d = kanal(texture2D(tYog, uv), i);
      d *= 0.9 + 0.2 * gurultu(px / 38.0 + float(i) * 7.1); // eşit dağılmayan mürekkep
      d = clamp(d, 0.0, 1.0);
      float c = cos(uAci[i]), s = sin(uAci[i]);
      vec2 q = mat2(c, -s, s, c) * px / uHucre;
      float m = length(fract(q) - 0.5);
      float r = sqrt(d) * 0.74;
      float k = d > 0.96 ? 1.0 : smoothstep(r + 0.6 / uHucre, r - 0.6 / uHucre, m);
      k *= step(0.07, hash(px + float(i) * 31.7)); // mürekkepteki beyaz benekler
      renk *= mix(vec3(1.0), uMurekkep[i], k * 0.96);
      kapsama = max(kapsama, k);
    }
    float a = 1.0;
    if (uKagit == 0) a = max(texture2D(tMaske, px / uCoz).r, kapsama);
    gl_FragColor = vec4(renk, a);
  }`;

export class Riso {
  constructor(renderer, w, h) {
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
        uCoz: { value: new THREE.Vector2(w, h) },
        uHucre: { value: Math.round(w / 150) },
        uKagit: { value: 0 },
        uMurekkep: { value: inks },
        // sabit katman kayması (px): her kare aynı, titreme yok
        uKayma: {
          value: [
            new THREE.Vector2(0, 0),
            new THREE.Vector2(4, -3),
            new THREE.Vector2(-3, 3),
            new THREE.Vector2(2, 2),
          ],
        },
        uAci: { value: [15, 75, 0, 45].map((a) => (a * Math.PI) / 180) },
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
  ciz(sahne, kamera, kagit, golgeGoster = () => {}) {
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
    this.mat.uniforms.uKagit.value = kagit ? 1 : 0;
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

// ---------- Deneme plakası: riso kantin (yalnız test için; gerçek plaka ChatGPT'den gelir) ----------
export function plakaKantin(w, h) {
  const H = 20,
    W = (H * w) / h;
  const kamera = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 0.1, 100);
  kamera.position.set(0, 0, 50);
  const s = new THREE.Scene();
  let sira = 0;
  const ekle = (geo, yog, x, y) => {
    const m = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { uYog: { value: new THREE.Vector4(...yog) } },
        vertexShader: `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec4 uYog; void main() { gl_FragColor = uYog; }`,
        depthTest: false,
        depthWrite: false,
      }),
    );
    m.position.set(x, y, 0);
    m.renderOrder = sira++;
    s.add(m);
    return m;
  };
  const kat = ekle;
  kat(new THREE.PlaneGeometry(W, H), [0.16, 0, 0.1, 0.05], 0, 0); // duvar
  kat(new THREE.PlaneGeometry(W, 9.2), [0, 0.08, 0.36, 0.07], 0, -5.6); // zemin
  kat(new THREE.PlaneGeometry(W, 0.14), [0, 0, 0, 0.6], 0, -1.0); // süpürgelik
  // pencere ve sonbahar ağaçları
  kat(new THREE.PlaneGeometry(4.6, 4.2), [0, 0, 0, 0.75], 0.9, 4.6);
  kat(new THREE.PlaneGeometry(4.3, 3.9), [0.24, 0, 0.14, 0.08], 0.9, 4.6);
  for (const [x, y, r, yog] of [
    [-0.3, 3.9, 1.0, [0, 0.55, 0.9, 0]],
    [1.9, 4.3, 1.25, [0, 0.25, 1, 0]],
    [0.8, 3.3, 0.8, [0.3, 0, 0.8, 0.12]],
  ])
    kat(new THREE.CircleGeometry(r, 40), yog, x, y);
  kat(new THREE.PlaneGeometry(0.12, 3.9), [0, 0, 0, 0.75], 0.9, 4.6);
  kat(new THREE.PlaneGeometry(4.3, 0.12), [0, 0, 0, 0.75], 0.9, 4.6);
  // pencereden düşen ışık
  kat(new THREE.CircleGeometry(2.6, 48), [0, 0, 0.2, 0], 1.2, -6.8).scale.set(1, 0.32, 1);
  // sandalyeler (masanın arkasında) ve yuvarlak masa
  for (const x of [0.6, 3.8]) {
    kat(new THREE.PlaneGeometry(1.05, 1.3), [0, 0, 1, 0.1], x, -2.2);
    kat(new THREE.PlaneGeometry(0.12, 1.5), [0, 0, 0, 0.8], x - 0.45, -3.6);
    kat(new THREE.PlaneGeometry(0.12, 1.5), [0, 0, 0, 0.8], x + 0.45, -3.6);
    kat(new THREE.PlaneGeometry(1.15, 0.22), [0, 0, 1, 0.32], x, -2.95);
  }
  kat(new THREE.PlaneGeometry(0.26, 2.2), [0, 0, 0, 0.85], 2.2, -3.7);
  kat(new THREE.CircleGeometry(0.8, 32), [0, 0, 0, 0.85], 2.2, -4.8).scale.set(1, 0.22, 1);
  kat(new THREE.CircleGeometry(1.75, 56), [0, 0, 0, 0.92], 2.2, -2.62).scale.set(1, 0.3, 1);
  kat(new THREE.CircleGeometry(1.7, 56), [0, 0.6, 0, 0.04], 2.2, -2.56).scale.set(1, 0.27, 1);
  kat(new THREE.PlaneGeometry(0.26, 0.42), [0.85, 0, 0, 0.12], 1.6, -2.32); // çay bardağı
  kat(new THREE.PlaneGeometry(0.22, 0.1), [0, 0.2, 1, 0.1], 1.6, -2.09);
  // önde odak dışı yaprak (köşede, ince)
  const yaprak = kat(new THREE.CircleGeometry(1, 32), [0.55, 0, 0.3, 0.3], -5.0, -8.9);
  yaprak.scale.set(0.55, 1.6, 1);
  yaprak.rotation.z = 0.5;
  return { sahne: s, kamera };
}
