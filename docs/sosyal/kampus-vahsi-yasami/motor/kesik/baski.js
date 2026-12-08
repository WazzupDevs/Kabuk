// Baskı: kâğıt katmanları önce mürekkep yoğunluğu olarak çizilir (A: teal, pembe, sarı; B: lacivert),
// sonra tüm kareye tek seferde riso uygulanır. Tarayıcıda çalışır (Canvas 2D + WebGL2).
// Riso: dört mürekkep, mürekkep başına sabit baskı kayması, ekrana sabit hücreli tram (hücre 9 px),
// kâğıt dokusu. Aynı girdi her zaman aynı kareyi verir: tram poz boyunca kıpırdamaz.

export const MUREKKEP = {
  teal: '#23A383',
  pembe: '#FF4F8B',
  sari: '#FFC93C',
  lacivert: '#14112B',
};
export const KAGIT = '#F7EEDC';
// mürekkep başına sabit baskı kayması (px)
export const KAYMA = [
  [0, 0],
  [2, -1.5],
  [-1.5, 1],
  [0.8, 0.6],
];
export const HUCRE = 9; // tram hücre aralığı (px); 8'in altına inmez
// kâğıt gölgesi: kanki birimi (katmanın ölçeğiyle büyür), ince ve düz lacivert: tram lekesi bırakmaz
const GOLGE = { dx: 0.22, dy: 0.34, lacivert: 1 };

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

function yolCiz(c, p, delik) {
  c.beginPath();
  for (const halka of [p, ...(delik ?? [])]) {
    halka.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  }
  c.fill('evenodd');
}

// Hücreli tram eşiği: her mürekkep için ayrı tohum. Eşik hücre merkezinde düşük, sınırında yüksek:
// az mürekkepte yuvarlak noktalar, çok mürekkepte hücreler büyür ve aralarında ince açık ağ kalır.
function tramVerisi(n, hucre) {
  const veri = new Uint8Array(n * n * 4);
  let tohum = 11;
  const rnd = () => (tohum = (Math.imul(tohum, 1664525) + 1013904223) >>> 0) / 4294967296;
  const m = n / hucre;
  for (let c = 0; c < 4; c++) {
    const nx = new Float32Array(m * m),
      ny = new Float32Array(m * m);
    for (let i = 0; i < m * m; i++) {
      nx[i] = ((i % m) + 0.1 + 0.8 * rnd()) * hucre;
      ny[i] = (Math.floor(i / m) + 0.1 + 0.8 * rnd()) * hucre;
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
        v[y * n + x] = (2 * f1) / (f1 + f2) + 0.04 * rnd();
      }
    const sira = Array.from(v.keys()).sort((i, j) => v[i] - v[j]);
    sira.forEach((i, r) => (veri[i * 4 + c] = Math.round((r / (n * n - 1)) * 255)));
  }
  return veri;
}

const VS = `#version 300 es
in vec2 a; out vec2 vUv;
void main() { vUv = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }`;

const FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 renk;
uniform sampler2D tA, tB, tTram;
uniform vec2 uCoz; uniform float uTramN;
uniform vec3 uMurekkep[4]; uniform vec2 uKayma[4]; uniform vec3 uKagit;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float gurultu(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float yog(int i, vec2 px) {
  vec2 uv = (px + uKayma[i]) / uCoz;
  vec4 a = texture(tA, uv);
  return i == 0 ? a.r : i == 1 ? a.g : i == 2 ? a.b : texture(tB, uv).r;
}
void main() {
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uCoz;
  px = floor(px) + 0.5;
  // kâğıt: hafif lifli, lekeli; her kare aynı
  float lif = gurultu(px * vec2(0.9, 0.25)) * 0.5 + gurultu(px * 0.5) * 0.5;
  vec3 c = uKagit * (0.97 + 0.03 * lif) * (0.985 + 0.015 * gurultu(px * 0.02));
  vec4 esik = texture(tTram, px / uTramN);
  for (int i = 0; i < 4; i++) {
    float d0 = yog(i, px);
    // mürekkep yer yer az tutar (sabit)
    float d = clamp(d0 * (0.93 + 0.14 * gurultu(px / 26.0 + float(i) * 7.3)), 0.0, 1.0);
    float e = i == 0 ? esik.r : i == 1 ? esik.g : i == 2 ? esik.b : esik.a;
    float k = max(step(e + 0.003, d), step(0.97, d0));
    // mürekkebin kenarı kâğıda hafif dağılır
    k *= 0.95 + 0.05 * hash(px + float(i));
    c *= mix(vec3(1.0), uMurekkep[i], k);
  }
  renk = vec4(c, 1.0);
}`;

export class Baski {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.A = Object.assign(document.createElement('canvas'), { width: w, height: h });
    this.B = Object.assign(document.createElement('canvas'), { width: w, height: h });
    this.cikti = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const gl = (this.gl = this.cikti.getContext('webgl2', { preserveDrawingBuffer: true }));
    const derle = (tur, kaynak) => {
      const s = gl.createShader(tur);
      gl.shaderSource(s, kaynak);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const pr = (this.pr = gl.createProgram());
    gl.attachShader(pr, derle(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, derle(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    gl.useProgram(pr);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const doku = (birim, veri, n, tekrar) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + birim);
      gl.bindTexture(gl.TEXTURE_2D, t);
      const f = gl.NEAREST,
        s = tekrar ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, s);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, s);
      if (veri) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, veri);
      return t;
    };
    this.tA = doku(0, null);
    this.tB = doku(1, null);
    const n = HUCRE * 64;
    doku(2, tramVerisi(n, HUCRE), n, true);
    const u = (ad) => gl.getUniformLocation(pr, ad);
    gl.uniform1i(u('tA'), 0);
    gl.uniform1i(u('tB'), 1);
    gl.uniform1i(u('tTram'), 2);
    gl.uniform2f(u('uCoz'), w, h);
    gl.uniform1f(u('uTramN'), n);
    const K = rgb(KAGIT);
    gl.uniform3f(u('uKagit'), ...K);
    const mur = [MUREKKEP.teal, MUREKKEP.pembe, MUREKKEP.sari, MUREKKEP.lacivert].flatMap((h) =>
      rgb(h).map((v, i) => Math.min(1, v / K[i])),
    );
    gl.uniform3fv(u('uMurekkep'), mur);
    gl.uniform2fv(u('uKayma'), KAYMA.flat());
    gl.viewport(0, 0, w, h);
  }

  // katmanlar: sahne.kare() çıktısı (ekran pikseli)
  bas(katmanlar, zum = 1) {
    const a = this.A.getContext('2d'),
      b = this.B.getContext('2d');
    for (const c of [a, b]) {
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      c.fillRect(0, 0, this.w, this.h);
    }
    for (const k of katmanlar) {
      const gx = GOLGE.dx * (k.olcek ?? zum),
        gy = GOLGE.dy * (k.olcek ?? zum);
      if (k.golge) {
        // kâğıt gölgesi: altındakinin rengini silmez, lacivert ekler
        b.globalCompositeOperation = 'lighter';
        b.fillStyle = `rgb(${Math.round(GOLGE.lacivert * 255)},0,0)`;
        const kay = (p) => p.map(([x, y]) => [x + gx, y + gy]);
        yolCiz(b, kay(k.p), k.delik?.map(kay));
        b.globalCompositeOperation = 'source-over';
      }
      const [t, p, y, n] = k.ton;
      a.fillStyle = `rgb(${Math.round(t * 255)},${Math.round(p * 255)},${Math.round(y * 255)})`;
      b.fillStyle = `rgb(${Math.round(n * 255)},0,0)`;
      yolCiz(a, k.p, k.delik);
      yolCiz(b, k.p, k.delik);
    }
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tA);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.A);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.tB);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.B);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return this.cikti;
  }
}
