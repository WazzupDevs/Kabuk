// Analysis engine for the technical drawing paper checker. Plain script, no dependencies.
// Runs in a Web Worker, on the page, or in Node (bench/run.mjs). Nothing here touches the network.
// Units: millimetres on the paper, origin at the grid's TOP left inside this file (the page's
// input uses bottom left and flips). S = pixels per millimetre in the straightened image.
(function (root) {
  'use strict';
  const S = 8;
  const BLOCK = 20; // mm, calibration block
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const median = (a) => {
    if (!a.length) return 0;
    const b = Float64Array.from(a).sort();
    return b[b.length >> 1];
  };
  const quantile = (a, q) => {
    const b = Float64Array.from(a).sort();
    return b.length ? b[Math.min(b.length - 1, Math.floor(q * b.length))] : 0;
  };
  // Standard normal CDF.
  const phi = (z) => {
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const d = 0.3989423 * Math.exp((-z * z) / 2);
    const p =
      d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z > 0 ? 1 - p : p;
  };

  // ---------- geometry ----------
  function solve(A, b) {
    const n = b.length;
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      [A[i], A[p]] = [A[p], A[i]];
      [b[i], b[p]] = [b[p], b[i]];
      const d = A[i][i] || 1e-12;
      for (let r = i + 1; r < n; r++) {
        const f = A[r][i] / d;
        if (!f) continue;
        for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
        b[r] -= f * b[i];
      }
    }
    for (let i = n - 1; i >= 0; i--) {
      for (let c = i + 1; c < n; c++) b[i] -= A[i][c] * b[c];
      b[i] /= A[i][i] || 1e-12;
    }
    return b;
  }
  // Least squares homography, paper mm to photo px (4 or more pairs).
  function fitHomography(src, dst) {
    const A = Array.from({ length: 8 }, () => new Float64Array(8));
    const b = new Float64Array(8);
    const add = (row, v) => {
      for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 8; j++) A[i][j] += row[i] * row[j];
        b[i] += row[i] * v;
      }
    };
    for (let k = 0; k < src.length; k++) {
      const x = src[k][0] / 100,
        y = src[k][1] / 100,
        u = dst[k][0] / 1000,
        v = dst[k][1] / 1000;
      add([x, y, 1, 0, 0, 0, -u * x, -u * y], u);
      add([0, 0, 0, x, y, 1, -v * x, -v * y], v);
    }
    return solve(A, b);
  }
  function applyH(h, X, Y) {
    const x = X / 100,
      y = Y / 100,
      w = h[6] * x + h[7] * y + 1;
    return [((h[0] * x + h[1] * y + h[2]) / w) * 1000, ((h[3] * x + h[4] * y + h[5]) / w) * 1000];
  }
  // Homography plus a coarse displacement mesh (lens distortion, curled paper).
  function mapPoint(m, x, y) {
    const p = applyH(m.H, x, y);
    if (m.D) {
      const { nx, ny, dx, dy, bw, bh } = m.D;
      const gx = clamp(x / bw - 0.5, 0, nx - 1.0001),
        gy = clamp(y / bh - 0.5, 0, ny - 1.0001);
      const i = Math.floor(gx),
        j = Math.floor(gy),
        fx = gx - i,
        fy = gy - j,
        k = j * nx + i;
      const f = (a) =>
        (a[k] * (1 - fx) + a[k + 1] * fx) * (1 - fy) +
        (a[k + nx] * (1 - fx) + a[k + nx + 1] * fx) * fy;
      p[0] += f(dx);
      p[1] += f(dy);
    }
    return p;
  }

  // Straightens the paper rectangle (x0, y0, wmm, hmm) into three float planes.
  function rectify(img, m, x0, y0, wmm, hmm) {
    const w = Math.round(wmm * S),
      h = Math.round(hmm * S),
      st = 16;
    const out = {
      w,
      h,
      c: [new Float32Array(w * h), new Float32Array(w * h), new Float32Array(w * h)],
    };
    const d = img.data,
      iw = img.width,
      ih = img.height;
    const nx = Math.ceil(w / st) + 1;
    const rowAt = (j) => {
      const r = new Float64Array(nx * 2);
      for (let i = 0; i < nx; i++) {
        const p = mapPoint(m, x0 + (i * st) / S, y0 + (j * st) / S);
        r[i * 2] = p[0];
        r[i * 2 + 1] = p[1];
      }
      return r;
    };
    let top = rowAt(0),
      bot = rowAt(1);
    for (let y = 0; y < h; y++) {
      const j = Math.floor(y / st),
        fy = (y - j * st) / st;
      if (y && y % st === 0) {
        top = bot;
        bot = rowAt(j + 1);
      }
      for (let x = 0; x < w; x++) {
        const i = (x / st) | 0,
          fx = (x - i * st) / st,
          a = i * 2;
        const u0 = top[a] * (1 - fx) + top[a + 2] * fx,
          u1 = bot[a] * (1 - fx) + bot[a + 2] * fx;
        const v0 = top[a + 1] * (1 - fx) + top[a + 3] * fx,
          v1 = bot[a + 1] * (1 - fx) + bot[a + 3] * fx;
        const u = clamp(u0 + (u1 - u0) * fy, 0, iw - 1.001),
          v = clamp(v0 + (v1 - v0) * fy, 0, ih - 1.001);
        const ui = u | 0,
          vi = v | 0,
          uf = u - ui,
          vf = v - vi;
        const o = (vi * iw + ui) * 4,
          q = y * w + x,
          dn = iw * 4;
        for (let c = 0; c < 3; c++)
          out.c[c][q] =
            (d[o + c] * (1 - uf) + d[o + 4 + c] * uf) * (1 - vf) +
            (d[o + dn + c] * (1 - uf) + d[o + dn + 4 + c] * uf) * vf;
      }
    }
    return out;
  }

  // ---------- 1. finding the ruled area ----------
  // The ruling is the one large region of the photo with dense fine texture in both directions.
  // Every threshold proposes an outline; the best one is textured inside and calm just outside.
  // How regularly each cell repeats at the millimetre spacing, in both directions. Faint ruling still
  // repeats; wood grain, cloth and handwriting do not.
  function rhythm(lumAt, w, h, C, cw, ch) {
    const N = 64,
      top = 24,
      half = 8,
      all = N + top,
      gw = Math.ceil(cw / 2),
      gh = Math.ceil(ch / 2),
      R = [0, 1].map(() => Array.from({ length: top + 1 }, () => new Float32Array(gw * gh))),
      x = new Float32Array(all),
      y = new Float32Array(all),
      few = new Float32Array(all >> 2);
    for (let v = 0; v < 2; v++)
      for (let gy = 0; gy < gh; gy++)
        for (let gx = 0; gx < gw; gx++) {
          const mx = (gx * 2 + 1) * C,
            my = (gy * 2 + 1) * C;
          for (let k = -1; k <= 1; k++) {
            const a = Math.round((v ? my : mx) - all / 2),
              o = Math.round((v ? mx : my) + k * 7);
            if (a < 0 || o < 0 || a + all >= (v ? h : w) || o >= (v ? w : h)) continue;
            for (let i = 0; i < all; i++) x[i] = v ? lumAt(o, a + i) : lumAt(a + i, o);
            // Take out shading and single dark strokes before comparing the row with itself.
            for (let i = 0; i < all; i++) {
              const p = Math.max(0, i - half),
                q = Math.min(all - 1, i + half);
              let run = 0;
              for (let j = p; j <= q; j++) run += x[j];
              y[i] = x[i] - run / (q - p + 1);
            }
            for (let i = 0; i < few.length; i++) few[i] = Math.abs(y[i * 4]);
            few.sort();
            const lim = 2.5 * few[few.length >> 1] + 0.3;
            let e = N * 0.5;
            for (let i = 0; i < all; i++) {
              y[i] = clamp(y[i], -lim, lim);
              if (i < N) e += y[i] * y[i];
            }
            for (let l = 2; l <= top; l++) {
              let c = 0;
              for (let i = 0; i < N; i++) c += y[i] * y[i + l];
              R[v][l][gy * gw + gx] += c / e / 3;
            }
          }
        }
    for (const V of R) for (let l = 2; l <= top; l++) V[l] = box(V[l], gw, gh, 2);
    // A repeat is a peak at the spacing with a trough half way there.
    const beat = (V, i, l) => V[l][i] - (V[l >> 1][i] + V[(l + 1) >> 1][i]) / 2,
      both = (i, l) => Math.min(beat(R[0], i, l), beat(R[1], i, l)),
      vote = new Float64Array(top + 1);
    for (let i = 0; i < gw * gh; i++)
      for (let l = 4; l <= top; l++) vote[l] += Math.max(0, both(i, l) - 0.1);
    let best = 4;
    for (let l = 4; l <= top; l++) if (vote[l] > vote[best]) best = l;
    const lo = Math.max(4, Math.floor(best * 0.72)),
      hi = Math.min(top, Math.ceil(best * 1.4)),
      T = new Float32Array(cw * ch);
    for (let i = 0; i < T.length; i++) {
      const g = ((Math.floor(i / cw) / 2) | 0) * gw + (((i % cw) / 2) | 0),
        m = [0, 0];
      for (let l = lo; l <= hi; l++)
        for (let v = 0; v < 2; v++) m[v] = Math.max(m[v], beat(R[v], g, l));
      T[i] = Math.min(m[0], m[1]);
    }
    return T;
  }
  // Returns up to four different outlines, best first.
  function detectQuads(img) {
    const { data: d, width: w, height: h } = img;
    const C = Math.max(6, Math.round(Math.max(w, h) / 260)),
      cw = Math.floor(w / C),
      ch = Math.floor(h / C);
    const E = new Float32Array(cw * ch),
      A = new Float32Array(cw * ch);
    const lum = (o) => d[o] * 0.3 + d[o + 1] * 0.5 + d[o + 2] * 0.2;
    for (let cy = 0; cy < ch; cy++)
      for (let cx = 0; cx < cw; cx++) {
        let gx = 0,
          gy = 0,
          m = 0,
          n = 0;
        for (let y = cy * C; y < cy * C + C && y < h - 2; y++)
          for (let x = cx * C; x < cx * C + C && x < w - 2; x++) {
            const o = (y * w + x) * 4,
              a = lum(o);
            gx += Math.abs(a - lum(o + 8));
            gy += Math.abs(a - lum(o + w * 8));
            m += a;
            n++;
          }
        E[cy * cw + cx] = n ? Math.min(gx, gy) / n : 0;
        A[cy * cw + cx] = n ? m / n : 0;
      }
    // Relative texture, with a floor so that sensor noise on a dark desk does not read as ruling.
    const paper = quantile(A, 0.75),
      weave = box(
        E.map((e, i) => e / Math.max(A[i], 0.45 * paper)),
        cw,
        ch,
        1,
      );
    const beat = box(
      rhythm((x, y) => lum((y * w + x) * 4), w, h, C, cw, ch),
      cw,
      ch,
      1,
    );
    return pick([...outlines(beat, cw, ch, C).slice(0, 2), ...outlines(weave, cw, ch, C)], C);
  }
  function pick(cand, C) {
    const out = [];
    for (const c of cand)
      if (
        out.length < 4 &&
        !out.some((o) => o.every((p, i) => Math.hypot(p[0] - c.q[i][0], p[1] - c.q[i][1]) < 3 * C))
      )
        out.push(c.q);
    return out;
  }
  function outlines(T, cw, ch, C) {
    const lo = quantile(T, 0.1),
      hi = quantile(T, 0.95),
      cand = [];
    for (let k = 1; k < 12; k++) {
      const t = lo + ((hi - lo) * k) / 12;
      let M = Uint8Array.from(T, (v) => (v > t ? 1 : 0));
      M = morph(morph(M, cw, ch, 2, true), cw, ch, 2, false); // close, then cut thin bridges to header text
      const lab = components(M, cw, ch);
      let bi = -1;
      lab.sizes.forEach((s, i) => {
        if (bi < 0 || s > lab.sizes[bi]) bi = i;
      });
      if (bi < 0 || lab.sizes[bi] < cw * ch * 0.08) continue;
      const pts = [];
      for (let y = 0; y < ch; y++) {
        let a = -1,
          b = -1;
        for (let x = 0; x < cw; x++)
          if (lab.id[y * cw + x] === bi + 1) {
            if (a < 0) a = x;
            b = x;
          }
        if (a >= 0) pts.push([a, y], [b + 1, y], [a, y + 1], [b + 1, y + 1]);
      }
      const q = largestQuad(convexHull(pts));
      if (!q) continue;
      // Texture in bands just inside and just outside each side; a side on the photo's edge is suspect.
      const c = [0, 1].map((j) => q.reduce((s, p) => s + p[j], 0) / 4);
      let score = 1e9,
        area = 0;
      for (let i = 0; i < 4; i++) {
        const p = q[i],
          r = q[(i + 1) % 4],
          L = Math.hypot(r[0] - p[0], r[1] - p[1]);
        area += (p[0] * r[1] - r[0] * p[1]) / 2;
        let nx = (r[1] - p[1]) / L,
          ny = -(r[0] - p[0]) / L;
        if ((c[0] - p[0]) * nx + (c[1] - p[1]) * ny > 0) {
          nx = -nx;
          ny = -ny;
        }
        const inn = [],
          out = [];
        for (let s = 0.04; s < 0.97; s += 0.02)
          for (let e = 3; e <= 6; e++) {
            const x = p[0] + (r[0] - p[0]) * s,
              y = p[1] + (r[1] - p[1]) * s;
            const v = (u) => {
              const X = Math.floor(x + nx * u),
                Y = Math.floor(y + ny * u);
              return X >= 0 && Y >= 0 && X < cw && Y < ch ? T[Y * cw + X] : null;
            };
            const a = v(-e),
              b = v(e);
            if (a !== null) inn.push(a);
            if (b !== null) out.push(b);
          }
        const o = out.length > 60 ? quantile(out, 0.6) : hi * 0.5;
        score = Math.min(score, Math.log((quantile(inn, 0.3) + 1e-4) / (o + 1e-4)));
      }
      const fill = lab.sizes[bi] / Math.abs(area || 1);
      cand.push({
        q: orderCorners(q.map((p) => [p[0] * C, p[1] * C])),
        s: score - 1.5 * Math.abs(1 - fill),
      });
    }
    return cand.sort((a, b) => b.s - a.s);
  }
  function largestQuad(hull) {
    if (hull.length < 4) return null;
    const step = Math.max(1, hull.length / 48),
      H = [];
    for (let i = 0; i < hull.length; i += step) H.push(hull[Math.floor(i)]);
    const area2 = (a, b, c) =>
      Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    let bq = null,
      ba = 0;
    const n = H.length;
    for (let i = 0; i < n; i++)
      for (let k = i + 2; k < n; k++) {
        let m1 = 0,
          j1 = -1,
          m2 = 0,
          j2 = -1;
        for (let j = i + 1; j < k; j++) {
          const a = area2(H[i], H[j], H[k]);
          if (a > m1) {
            m1 = a;
            j1 = j;
          }
        }
        for (let j = k + 1; j < n + i; j++) {
          const a = area2(H[i], H[k], H[j % n]);
          if (a > m2) {
            m2 = a;
            j2 = j % n;
          }
        }
        if (j1 >= 0 && j2 >= 0 && m1 + m2 > ba) {
          ba = m1 + m2;
          bq = [H[i], H[j1], H[k], H[j2]];
        }
      }
    return bq;
  }
  function orderCorners(q) {
    const cx = q.reduce((s, p) => s + p[0], 0) / 4,
      cy = q.reduce((s, p) => s + p[1], 0) / 4;
    const s = q
      .slice()
      .sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
    let k = 0;
    s.forEach((p, i) => {
      if (p[0] + p[1] < s[k][0] + s[k][1]) k = i;
    });
    return [0, 1, 2, 3].map((i) => s[(k + i) % 4]); // top left, top right, bottom right, bottom left
  }
  function convexHull(p) {
    p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (arr) => {
      const r = [];
      for (const q of arr) {
        while (r.length > 1 && cr(r[r.length - 2], r[r.length - 1], q) <= 0) r.pop();
        r.push(q);
      }
      r.pop();
      return r;
    };
    return half(p).concat(half(p.slice().reverse()));
  }
  function box(a, w, h, r) {
    const t = new Float32Array(a.length),
      o = new Float32Array(a.length);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let s = 0,
          n = 0;
        for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) {
          s += a[y * w + k];
          n++;
        }
        t[y * w + x] = s / n;
      }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let s = 0,
          n = 0;
        for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) {
          s += t[k * w + x];
          n++;
        }
        o[y * w + x] = s / n;
      }
    return o;
  }
  // closeFirst: dilate then erode; otherwise erode then dilate.
  function morph(m, w, h, r, closeFirst) {
    const pass = (a, want) => {
      const run = (src, dx, dy) => {
        const o = new Uint8Array(src.length);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            let hit = 0;
            for (let k = -r; k <= r && !hit; k++) {
              const u = clamp(x + dx * k, 0, w - 1),
                v = clamp(y + dy * k, 0, h - 1);
              if (src[v * w + u] === want) hit = 1;
            }
            o[y * w + x] = hit ? want : 1 - want;
          }
        return o;
      };
      return run(run(a, 1, 0), 0, 1);
    };
    return closeFirst ? pass(pass(m, 1), 0) : pass(pass(m, 0), 1);
  }
  function components(m, w, h) {
    const id = new Int32Array(m.length),
      sizes = [],
      st = [];
    for (let i = 0; i < m.length; i++) {
      if (!m[i] || id[i]) continue;
      const n = sizes.length + 1;
      let c = 0;
      st.push(i);
      id[i] = n;
      while (st.length) {
        const p = st.pop(),
          x = p % w;
        c++;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const q = p + dy * w + dx;
            if (
              (dx || dy) &&
              q >= 0 &&
              q < m.length &&
              x + dx >= 0 &&
              x + dx < w &&
              m[q] &&
              !id[q]
            ) {
              id[q] = n;
              st.push(q);
            }
          }
      }
      sizes.push(c);
    }
    return { id, sizes };
  }

  // ---------- 2. separating ruling and pencil ----------
  // Optical density against the local paper colour, then the ruling's own hue is unmixed.
  const LOG = Float32Array.from({ length: 4097 }, (_, i) => Math.log(i / 16 + 1));
  function density(rec) {
    const { w, h, c } = rec,
      K = 4 * S,
      cw = Math.ceil(w / K),
      ch = Math.ceil(h / K);
    const od = [];
    for (let k = 0; k < 3; k++) {
      const bg = new Float32Array(cw * ch),
        hist = new Uint16Array(256),
        src = c[k];
      for (let cy = 0; cy < ch; cy++)
        for (let cx = 0; cx < cw; cx++) {
          hist.fill(0);
          let n = 0,
            q = 255;
          for (let y = cy * K; y < Math.min(h, cy * K + K); y += 2)
            for (let x = cx * K; x < Math.min(w, cx * K + K); x += 2) {
              hist[src[y * w + x] | 0]++;
              n++;
            }
          for (let s = 0; q > 0; q--) if ((s += hist[q]) >= 0.15 * n) break;
          bg[cy * cw + cx] = Math.log(q + 1.5);
        }
      const b = box(bg, cw, ch, 1),
        o = new Float32Array(w * h);
      for (let y = 0; y < h; y++) {
        const gy = clamp((y + 0.5) / K - 0.5, 0, ch - 1),
          j = Math.min(ch - 2, gy | 0),
          fy = gy - j;
        for (let x = 0; x < w; x++) {
          let gx = (x + 0.5) / K - 0.5;
          gx = gx < 0 ? 0 : gx > cw - 1 ? cw - 1 : gx;
          const i = (gx | 0) > cw - 2 ? cw - 2 : gx | 0,
            fx = gx - i,
            q = j * cw + i;
          const p =
            (b[q] * (1 - fx) + b[q + 1] * fx) * (1 - fy) +
            (b[q + cw] * (1 - fx) + b[q + cw + 1] * fx) * fy;
          const e = p - LOG[(src[y * w + x] * 16) | 0];
          o[y * w + x] = e > 0 ? e : 0;
        }
      }
      od.push(o);
    }
    return od;
  }
  function unmix(od, w, h) {
    const [r, g, b] = od,
      n = w * h,
      s = [0, 0, 0];
    let cnt = 0,
      seen = 0;
    for (let i = 0; i < n; i += 3) {
      const m = (r[i] + g[i] + b[i]) / 3;
      seen++;
      if (m > 0.5) continue;
      if (Math.abs(r[i] - m) + Math.abs(g[i] - m) + Math.abs(b[i] - m) < 0.07) continue;
      s[0] += r[i];
      s[1] += g[i];
      s[2] += b[i];
      cnt++;
    }
    const grid = new Float32Array(n),
      pen = new Float32Array(n);
    const v = s.map((x) => x / (cnt || 1)),
      m = (v[0] + v[1] + v[2]) / 3;
    const cv = v.map((x) => x - m),
      cc = cv[0] ** 2 + cv[1] ** 2 + cv[2] ** 2;
    const coloured = cnt / seen > 0.04 && Math.sqrt(cc) > 0.16 * Math.hypot(...v);
    if (!coloured) {
      for (let i = 0; i < n; i++) {
        const q = (r[i] + g[i] + b[i]) / 3;
        grid[i] = Math.min(q, 0.25);
        pen[i] = q;
      }
    } else {
      const k = v.indexOf(Math.min(...v)),
        ok = od[k];
      for (let i = 0; i < n; i++) {
        const q = (r[i] + g[i] + b[i]) / 3;
        const a = Math.max(0, ((r[i] - q) * cv[0] + (g[i] - q) * cv[1] + (b[i] - q) * cv[2]) / cc);
        grid[i] = Math.min(a, 3);
        pen[i] = Math.max(0, ok[i] - a * v[k]);
      }
    }
    return { grid, pen, coloured };
  }

  // ---------- 3. locking onto the millimetre ruling ----------
  // Moves each side of the first guess to where the ruling really ends.
  function refineSides(img, corners, W, H, pad = 12) {
    const m = {
      H: fitHomography(
        [
          [0, 0],
          [W, 0],
          [W, H],
          [0, H],
        ],
        corners,
      ),
    };
    const rec = rectify(img, m, -pad, -pad, W + 2 * pad, H + 2 * pad),
      { w, h } = rec;
    const od = density(rec),
      g = new Float32Array(w * h),
      lines = [];
    // Clipped, so that a pencil line counts no more than a ruled one.
    for (let i = 0; i < g.length; i++) g[i] = Math.min(0.25, (od[0][i] + od[1][i] + od[2][i]) / 3);
    const FQ = [0.9, 0.95, 1, 1.05, 1.1];
    for (let side = 0; side < 4; side++) {
      const vert = side % 2 === 1,
        len = vert ? H : W,
        N = 8,
        P = [];
      for (let k = 0; k < N; k++) {
        const a = Math.round((pad + (len * (k + 0.1)) / N) * S),
          b = Math.round((pad + (len * (k + 0.9)) / N) * S);
        const depth = 2 * pad * S,
          prof = new Float64Array(depth);
        // Millimetre lines cross every row inside the ruled area and stop dead at its edge.
        const n = b - a,
          wave = FQ.map((f) =>
            Float32Array.from({ length: n * 2 }, (_, i) => {
              const t = (2 * Math.PI * f * (i >> 1)) / S,
                win = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i >> 1)) / n);
              return win * (i & 1 ? Math.sin(t) : Math.cos(t));
            }),
          ),
          line = new Float32Array(n);
        for (let q = 0; q < depth; q++) {
          let mean = 0;
          for (let p = 0; p < n; p++) {
            const x = side === 1 ? w - 1 - q : side === 3 ? q : p + a,
              y = side === 0 ? q : side === 2 ? h - 1 - q : p + a;
            line[p] = g[y * w + x];
            mean += line[p] / n;
          }
          for (const u of wave) {
            let c = 0,
              d = 0;
            for (let p = 0; p < n; p++) {
              const v = line[p] - mean;
              c += v * u[p * 2];
              d += v * u[p * 2 + 1];
            }
            prof[q] = Math.max(prof[q], Math.hypot(c, d) / n);
          }
        }
        let ins = 0;
        for (let q = depth - 6 * S; q < depth; q++) ins += prof[q] / (6 * S);
        let bst = -1e9,
          at = pad * S,
          acc = 0;
        for (let q = depth - 1; q >= 0; q--) {
          acc += prof[q] - ins * 0.5;
          if (acc > bst) {
            bst = acc;
            at = q;
          }
        }
        P.push([(len * (k + 0.5)) / N, at / S - pad]);
      }
      lines.push(robustLine(P));
    }
    // Side i as offset(t) = a + b t, measured inwards from the guessed edge.
    const [T, R, B, L] = lines;
    const meet = (hz, vt, right, bottom) => {
      let x = right ? W : 0,
        y = bottom ? H : 0;
      for (let i = 0; i < 6; i++) {
        const oy = hz[0] + hz[1] * x,
          ox = vt[0] + vt[1] * y;
        y = bottom ? H - oy : oy;
        x = right ? W - ox : ox;
      }
      return mapPoint(m, x, y);
    };
    return [meet(T, L, 0, 0), meet(T, R, 1, 0), meet(B, R, 1, 1), meet(B, L, 0, 1)];
  }
  function robustLine(P) {
    let best = null,
      bs = 1e9;
    for (let i = 0; i < P.length; i++)
      for (let j = i + 1; j < P.length; j++) {
        const b = (P[j][1] - P[i][1]) / (P[j][0] - P[i][0]),
          a = P[i][1] - b * P[i][0];
        const s = median(P.map((p) => Math.abs(p[1] - a - b * p[0]))) + Math.abs(b) * 2;
        if (s < bs) {
          bs = s;
          best = [a, b];
        }
      }
    return best;
  }
  // The true size of the ruled area, from the spacing of its millimetre lines.
  function measureSize(grid, w, h, W, H) {
    const fs = (vert) => {
      const out = [],
        len = vert ? h : w,
        oth = vert ? w : h,
        seg = Math.min(60 * S, len),
        win = Float64Array.from(
          { length: seg },
          (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / seg),
        );
      for (let a = 0; a + seg <= len; a += seg)
        for (let o = 0; o + 20 * S <= oth; o += 40 * S) {
          const p = new Float64Array(seg);
          for (let i = 0; i < seg; i++)
            for (let q = o; q < o + 20 * S; q += 3)
              p[i] += vert ? grid[(a + i) * w + q] : grid[q * w + a + i];
          const mean = p.reduce((s, v) => s + v, 0) / seg;
          const amp = (f) => {
            const t = (4 * Math.PI * f) / S,
              ct = Math.cos(t),
              st = Math.sin(t);
            let c = 0,
              s = 0,
              u = 1,
              v = 0;
            for (let i = 0; i < seg; i += 2) {
              const e = (p[i] - mean) * win[i];
              c += e * u;
              s += e * v;
              const n = u * ct - v * st;
              v = v * ct + u * st;
              u = n;
            }
            return Math.hypot(c, s);
          };
          // Every line of the ruling, bold or faint, sits on a multiple of the 10 mm spacing. Adding
          // up that whole family leaves nothing for a stray spacing to win with.
          const STEP = 0.0025,
            sp = new Float32Array(Math.ceil(1.42 / STEP));
          for (let k = Math.floor(0.07 / STEP); k < sp.length; k++) sp[k] = amp(k * STEP);
          const at = (f) => sp[Math.round(f / STEP)];
          let bf = 0,
            bp = 0;
          for (let f = 0.72; f <= 1.4; f += STEP) {
            let e = 2 * at(f) + at(f / 2);
            for (const k of [1, 2, 3, 4, 6, 7, 8]) e += at((f * k) / 10);
            if (e > bp) {
              bp = e;
              bf = f;
            }
          }
          out.push(bf);
        }
      return { f: median(out), spread: median(out.map((v) => Math.abs(v - median(out)))) };
    };
    const a = fs(false),
      b = fs(true);
    return { W: W * a.f, H: H * b.f, sure: a.spread < 0.03 && b.spread < 0.03 };
  }
  // Local offset between the straightened image and an ideal millimetre comb, per block.
  function blockShifts(grid, w, h, W, H, range, wt, stagger = 0) {
    const nx = Math.max(2, Math.round(W / BLOCK)),
      ny = Math.max(2, Math.round(H / BLOCK)),
      bw = W / nx,
      bh = H / ny;
    const res = [],
      R = Math.round(range * S);
    const one = (vert, a0, a1, o0, o1) => {
      const i0 = Math.ceil(a0 + 0.5),
        i1 = Math.floor(a1 - 0.5),
        lo = i0 * S - R - 1,
        n = (i1 - i0) * S + 2 * R + 3;
      const len = vert ? h : w,
        p = new Float64Array(n),
        q0 = Math.round(o0 * S),
        q1 = Math.min(vert ? w : h, Math.round(o1 * S));
      for (let i = 0; i < n; i++) {
        const u = clamp(lo + i, 0, len - 1);
        for (let q = q0; q < q1; q += 2) p[i] += vert ? grid[u * w + q] : grid[q * w + u];
        p[i] /= (q1 - q0) / 2;
      }
      const mean = p.reduce((s, v) => s + v, 0) / n,
        sc = [];
      for (let s = -R - 1; s <= R + 1; s++) {
        let t = 0,
          tw = 0;
        for (let k = i0; k <= i1; k++) {
          const ww = k % 10 === 0 ? wt[2] : k % 5 === 0 ? wt[1] : wt[0];
          t += ww * (p[clamp(k * S + s - lo, 0, n - 1)] - mean);
          tw += ww;
        }
        sc.push(t / tw);
      }
      let b = 1;
      for (let i = 1; i < sc.length - 1; i++) if (sc[i] > sc[b]) b = i;
      const den = sc[b - 1] - 2 * sc[b] + sc[b + 1],
        sub = den < 0 ? clamp((0.5 * (sc[b - 1] - sc[b + 1])) / den, -0.5, 0.5) : 0;
      return { d: (b - R - 1 + sub) / S, q: sc[b] };
    };
    // Staggered blocks sit between the ones the mesh was fitted on, so their offset is an honest error.
    for (let j = stagger; j < ny - stagger; j++)
      for (let i = stagger; i < nx - stagger; i++) {
        const X = one(false, i * bw, (i + 1) * bw, j * bh, (j + 1) * bh),
          Y = one(true, j * bh, (j + 1) * bh, i * bw, (i + 1) * bw);
        res.push({ x: (i + 0.5) * bw, y: (j + 0.5) * bh, dx: X.d, dy: Y.d, q: Math.min(X.q, Y.q) });
      }
    const mq = median(res.map((r) => r.q));
    for (const r of res) r.ok = r.q > 0.35 * mq && r.q > 0.002;
    return { res, nx, ny, bw, bh };
  }
  function calibrate(img, corners, W, H) {
    let m = {
        H: fitHomography(
          [
            [0, 0],
            [W, 0],
            [W, H],
            [0, H],
          ],
          corners,
        ),
      },
      rec,
      sep,
      size;
    const plan = [
      [2.4, [0.15, 0.7, 1]],
      [1.2, [0.3, 0.8, 1]],
      [0.5, [1, 1, 1]],
      [0.5, [1, 1, 1]],
    ];
    for (let it = 0; it <= plan.length; it++) {
      rec = rectify(img, m, 0, 0, W, H);
      sep = unmix(density(rec), rec.w, rec.h);
      if (it === 0) size = measureSize(sep.grid, rec.w, rec.h, W, H);
      const last = it === plan.length;
      const bs = blockShifts(
        sep.grid,
        rec.w,
        rec.h,
        W,
        H,
        ...(last ? [0.5, [1, 1, 1], 0.5] : plan[it]),
      );
      const good = bs.res.filter((r) => r.ok);
      if (last || good.length < 8) {
        const e = good.map((r) => Math.hypot(r.dx, r.dy));
        return {
          m,
          rec,
          sep,
          size,
          err: e.length ? quantile(e, 0.8) : 9,
          cover: good.length / bs.res.length,
        };
      }
      let pairs = good.map((r) => [[r.x, r.y], mapPoint(m, r.x + r.dx, r.y + r.dy)]);
      let Hm = fitHomography(
        pairs.map((p) => p[0]),
        pairs.map((p) => p[1]),
      );
      for (let k = 0; k < 3; k++) {
        const e = pairs.map((p) => {
          const q = applyH(Hm, ...p[0]);
          return Math.hypot(q[0] - p[1][0], q[1] - p[1][1]);
        });
        const lim = Math.max(2.5 * median(e), 1.5),
          keep = pairs.filter((_, i) => e[i] <= lim);
        if (keep.length < 8) break;
        Hm = fitHomography(
          keep.map((p) => p[0]),
          keep.map((p) => p[1]),
        );
      }
      const next = { H: Hm };
      if (it >= 1) {
        const n = bs.nx * bs.ny,
          dx = new Float64Array(n).fill(NaN),
          dy = new Float64Array(n).fill(NaN);
        const rx = [],
          ry = [];
        bs.res.forEach((r, i) => {
          if (!r.ok) return;
          const t = mapPoint(m, r.x + r.dx, r.y + r.dy),
            q = applyH(Hm, r.x, r.y);
          rx[i] = t[0] - q[0];
          ry[i] = t[1] - q[1];
        });
        for (let j = 0; j < bs.ny; j++)
          for (let i = 0; i < bs.nx; i++) {
            const a = [],
              b = [];
            for (let v = Math.max(0, j - 1); v <= Math.min(bs.ny - 1, j + 1); v++)
              for (let u = Math.max(0, i - 1); u <= Math.min(bs.nx - 1, i + 1); u++) {
                const k = v * bs.nx + u;
                if (rx[k] !== undefined) {
                  a.push(rx[k]);
                  b.push(ry[k]);
                }
              }
            const k = j * bs.nx + i,
              mx = a.length ? median(a) : 0,
              my = a.length ? median(b) : 0;
            // Trust the block unless it disagrees with its neighbours.
            const far = rx[k] === undefined || Math.hypot(rx[k] - mx, ry[k] - my) > 4;
            dx[k] = far ? mx : rx[k];
            dy[k] = far ? my : ry[k];
          }
        next.D = { nx: bs.nx, ny: bs.ny, bw: bs.bw, bh: bs.bh, dx, dy };
      }
      m = next;
    }
  }

  // ---------- 4. pencil mask ----------
  function pencilMask(pen, w, h, coloured) {
    // What the ruling leaves behind repeats along whole rows and columns; pencil does not.
    const base = (vert) => {
      const n = vert ? h : w,
        o = vert ? w : h,
        b = new Float32Array(n),
        v = [];
      for (let i = 0; i < n; i++) {
        v.length = 0;
        for (let k = 0; k < o; k += 7) v.push(vert ? pen[i * w + k] : pen[k * w + i]);
        b[i] = quantile(v, 0.5);
      }
      const cls = (i) => {
        const r = i % (10 * S);
        return r > 5 * S ? 10 * S - r : r;
      };
      const groups = new Map();
      b.forEach((x, i) => {
        const k = cls(i);
        (groups.get(k) || groups.set(k, []).get(k)).push(x);
      });
      groups.forEach((x, k) => groups.set(k, median(x)));
      return b.map((x, i) => Math.min(x, groups.get(cls(i)) * 1.3 + 0.015));
    };
    const bx = base(false),
      by = base(true),
      P = new Float32Array(w * h),
      smp = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        P[y * w + x] = Math.max(0, pen[y * w + x] - Math.max(bx[x], by[y]) * (coloured ? 1 : 1.12));
    const Q = box(P, w, h, 1);
    for (let i = 0; i < Q.length; i += 5) smp.push(Q[i]);
    const level = quantile(smp, 0.997),
      noise = quantile(smp, 0.8);
    const t = Math.max(clamp(0.27 * level, 0.07, 0.16), noise * 2.5);
    const clean = (thr) => {
      const M = new Uint8Array(w * h);
      for (let i = 0; i < Q.length; i++) M[i] = Q[i] > thr ? 1 : 0;
      const c = components(M, w, h),
        min = 0.6 * S * S;
      for (let i = 0; i < M.length; i++) if (M[i] && c.sizes[c.id[i] - 1] < min) M[i] = 0;
      return M;
    };
    return { P: Q, M: clean(t), F: clean(t * 0.55), t, level, noise };
  }

  // ---------- 5. matching the answer's lines ----------
  const DS = 0.25;
  function frame(l) {
    const L = Math.hypot(l.x2 - l.x1, l.y2 - l.y1),
      ux = (l.x2 - l.x1) / L,
      uy = (l.y2 - l.y1) / L;
    return { x: l.x1, y: l.y1, L, ux, uy, nx: -uy, ny: ux };
  }
  // Ink in a strip along the line: rows are steps along it, columns are sideways pixels.
  function strip(M, w, h, f, s0, s1, R, fat = 3) {
    const ns = Math.max(1, Math.floor((s1 - s0) / DS) + 1),
      r = Math.round(R * S),
      nd = 2 * r + 1,
      a = new Uint8Array(ns * nd),
      b = new Uint8Array(ns * nd);
    for (let i = 0; i < ns; i++) {
      const s = s0 + i * DS,
        px = f.x + f.ux * s,
        py = f.y + f.uy * s;
      for (let k = 0; k < nd; k++) {
        const d = (k - r) / S,
          x = Math.round((px + f.nx * d) * S),
          y = Math.round((py + f.ny * d) * S);
        if (x >= 0 && y >= 0 && x < w && y < h && M[y * w + x]) a[i * nd + k] = 1;
      }
      for (let k = 0; k < nd; k++) {
        let v = 0;
        for (let j = Math.max(0, k - fat); j <= Math.min(nd - 1, k + fat); j++)
          if (a[i * nd + j]) {
            v = 1;
            break;
          }
        b[i * nd + k] = v;
      }
    }
    return { ns, nd, r, s0, a, b };
  }
  function hits(T, f, d0, d1) {
    const o = new Uint8Array(T.ns);
    for (let i = 0; i < T.ns; i++) {
      const s = T.s0 + i * DS,
        k = Math.round((d0 + ((d1 - d0) * s) / f.L) * S) + T.r;
      o[i] = k >= 0 && k < T.nd ? T.b[i * T.nd + k] : 0;
    }
    return o;
  }
  function closeGaps(o, mm) {
    const g = Math.round(mm / DS),
      r = Uint8Array.from(o);
    let last = -1;
    for (let i = 0; i < r.length; i++)
      if (o[i]) {
        if (last >= 0 && i - last - 1 <= g) r.fill(1, last, i);
        last = i;
      }
    return r;
  }
  const mean = (o, a = 0, b = o.length) => {
    let s = 0;
    for (let i = a; i < b; i++) s += o[i];
    return b > a ? s / (b - a) : 0;
  };

  function search(M, w, h, f, R, dashed, slide, fat) {
    const T = strip(M, w, h, f, -slide, f.L + slide, R + 0.5, fat),
      trim = f.L > 6 ? 1 : 0;
    const need = dashed ? 0.62 : 1,
      st = 0.5,
      tilt = Math.min(5, R * 1.2),
      nS = Math.round((f.L - 2 * trim) / DS);
    let best = { score: -1, cov: 0, d0: 0, d1: 0, t: 0 };
    const test = (d0, d1, t) => {
      let c = 0;
      const i0 = Math.round((t + trim - T.s0) / DS);
      for (let i = 0; i <= nS; i++) {
        const s = t + trim + i * DS,
          k = Math.round((d0 + ((d1 - d0) * (s - t)) / f.L) * S) + T.r,
          q = (i0 + i) * T.nd + k;
        if (i0 + i >= 0 && i0 + i < T.ns && k >= 0 && k < T.nd) c += T.b[q];
      }
      const cov = Math.min(1, c / (nS + 1) / need),
        score =
          cov - 0.018 * Math.abs((d0 + d1) / 2) - 0.02 * Math.abs(d1 - d0) - 0.012 * Math.abs(t);
      if (score > best.score) best = { score, cov, d0, d1, t };
    };
    for (let t = -slide; t <= slide; t += 1)
      for (let d0 = -R; d0 <= R; d0 += st)
        for (let d1 = Math.max(-R, d0 - tilt); d1 <= Math.min(R, d0 + tilt); d1 += st)
          test(d0, d1, t);
    const b = { ...best };
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) test(b.d0 + i / S, b.d1 + j / S, b.t);
    return best;
  }
  // Sub-pixel position from the stroke's centre, plus how dark it is.
  function measure(P, M, w, h, f, fit) {
    const tr = fit.tr;
    const X = [],
      ink = [],
      win = 6;
    for (let s = 1; s < f.L - 1; s += DS) {
      const d = tr
        ? tr.d[Math.min(tr.d.length - 1, Math.floor((s / f.L) * tr.d.length))]
        : fit.d0 + ((fit.d1 - fit.d0) * s) / f.L;
      let sw = 0,
        sd = 0,
        mx = 0;
      for (let k = -win; k <= win; k++) {
        const e = d + k / S,
          x = Math.round((f.x + f.ux * (s + fit.t) + f.nx * e) * S),
          y = Math.round((f.y + f.uy * (s + fit.t) + f.ny * e) * S);
        if (x < 0 || y < 0 || x >= w || y >= h || !M[y * w + x]) continue;
        const v = P[y * w + x];
        sw += v;
        sd += v * e;
        mx = Math.max(mx, v);
      }
      if (sw) {
        X.push([s, sd / sw]);
        ink.push(mx);
      }
    }
    if (X.length < 6) return { d0: fit.d0, d1: fit.d1, ink: median(ink), wob: 0.5 };
    let keep = X,
      a = 0,
      b = 0;
    for (let it = 0; it < 3; it++) {
      const n = keep.length,
        ms = keep.reduce((q, p) => q + p[0], 0) / n,
        md = keep.reduce((q, p) => q + p[1], 0) / n;
      let sxx = 0,
        sxy = 0;
      for (const p of keep) {
        sxx += (p[0] - ms) ** 2;
        sxy += (p[0] - ms) * (p[1] - md);
      }
      b = sxx ? sxy / sxx : 0;
      a = md - b * ms;
      const e = X.map((p) => Math.abs(p[1] - a - b * p[0])),
        lim = Math.max(0.15, 2 * median(e));
      keep = X.filter((_, i) => e[i] <= lim);
      if (keep.length < 6) break;
    }
    return {
      d0: a,
      d1: a + b * f.L,
      ink: median(ink),
      wob: median(X.map((p) => Math.abs(p[1] - a - b * p[0]))),
    };
  }
  function erase(M, w, h, x1, y1, x2, y2, half) {
    const L = Math.hypot(x2 - x1, y2 - y1) || 1e-6,
      ux = (x2 - x1) / L,
      uy = (y2 - y1) / L;
    const a = Math.max(0, Math.floor((Math.min(x1, x2) - half - 1) * S)),
      b = Math.min(w - 1, Math.ceil((Math.max(x1, x2) + half + 1) * S));
    const c = Math.max(0, Math.floor((Math.min(y1, y2) - half - 1) * S)),
      d = Math.min(h - 1, Math.ceil((Math.max(y1, y2) + half + 1) * S));
    for (let y = c; y <= d; y++)
      for (let x = a; x <= b; x++) {
        const px = x / S - x1,
          py = y / S - y1,
          s = px * ux + py * uy;
        if (s > -half && s < L + half && Math.abs(-px * uy + py * ux) <= half) M[y * w + x] = 0;
      }
  }
  const drawn = (f, r) => {
    const at = (s, d) => [f.x + f.ux * s + f.nx * d, f.y + f.uy * s + f.ny * d],
      a = at(r.t + r.s0, r.d0 + ((r.d1 - r.d0) * r.s0) / f.L),
      b = at(r.t + r.s1, r.d0 + ((r.d1 - r.d0) * r.s1) / f.L);
    return { x1: a[0], y1: a[1], x2: b[0], y2: b[1] };
  };

  // ---------- 5a. strokes drawn without a ruler ----------
  // A shape as a road: s runs along it, d sideways, both in mm.
  const lineRoad =
    (f, t = 0) =>
    (s, d) => [f.x + f.ux * (s + t) + f.nx * d, f.y + f.uy * (s + t) + f.ny * d];
  const arcRoad = (a) => (s, d) => {
    const t = a.a0 + s / a.r;
    return [a.cx + (a.r + d) * Math.cos(t), a.cy + (a.r + d) * Math.sin(t)];
  };
  // Follows the stroke as it sways: the cheapest way through the ink that does not turn sharply.
  function trace(M, w, h, road, L, mid, R) {
    const ns = Math.max(2, Math.round(L / DS)),
      r = Math.round(R * S),
      nd = 2 * r + 1,
      ink = new Uint8Array(ns * nd),
      from = new Int8Array(ns * nd),
      d = new Float32Array(ns),
      hit = new Uint8Array(ns);
    let cost = new Float32Array(nd),
      next = new Float32Array(nd);
    for (let i = 0; i < ns; i++) {
      const s = ((i + 0.5) * L) / ns,
        m = mid(s);
      for (let k = 0; k < nd; k++) {
        const p = road(s, m + (k - r) / S),
          x = Math.round(p[0] * S),
          y = Math.round(p[1] * S);
        if (x >= 0 && y >= 0 && x < w && y < h && M[y * w + x]) ink[i * nd + k] = 1;
      }
      for (let k = 0; k < nd; k++) {
        let b = 1e9;
        if (!i) b = 0;
        else
          for (let j = -2; j <= 2; j++) {
            const q = k + j;
            if (q < 0 || q >= nd) continue;
            const c = cost[q] + 0.12 * Math.abs(j);
            if (c < b) {
              b = c;
              from[i * nd + k] = j;
            }
          }
        next[k] = b + (ink[i * nd + k] ? 0 : 1) + (0.03 * Math.abs(k - r)) / S;
      }
      [cost, next] = [next, cost];
    }
    let k = 0;
    for (let j = 1; j < nd; j++) if (cost[j] < cost[k]) k = j;
    for (let i = ns - 1; i >= 0; i--) {
      d[i] = mid(((i + 0.5) * L) / ns) + (k - r) / S;
      for (let j = Math.max(0, k - 2); j <= Math.min(nd - 1, k + 2); j++)
        if (ink[i * nd + j]) hit[i] = 1;
      k += from[i * nd + k];
    }
    return { d, hit, L };
  }
  // Walks on past the end of a stroke for as long as there is ink; returns the length walked.
  function follow(M, w, h, road, s0, d0, dir, max, clear, rest = 5) {
    let d = d0,
      got = 0,
      miss = 0;
    const seen = [];
    for (let s = DS; s < max; s += DS) {
      let best = null;
      for (let k = -4; k <= 4; k++) {
        const p = road(s0 + dir * s, d + k / S),
          x = Math.round(p[0] * S),
          y = Math.round(p[1] * S);
        if (x >= 0 && y >= 0 && x < w && y < h && M[y * w + x])
          if (best === null || Math.abs(k) < Math.abs(best)) best = k;
      }
      if (best === null) {
        if (++miss > rest) break;
      } else {
        miss = 0;
        got = s;
        d += clamp(best, -1, 1) / S;
      }
      seen.push([s0 + dir * s, d]);
    }
    if (clear) wipe(M, w, h, road, seen.slice(0, Math.round(got / DS) + 2), 0.9);
    return { len: got, d };
  }
  function wipe(M, w, h, road, pts, half) {
    for (const [s, d] of pts)
      for (let i = -1; i <= 1; i++)
        for (let e = -half; e <= half; e += 0.5 / S) {
          const p = road(s + (i * DS) / 3, d + e),
            x = Math.round(p[0] * S),
            y = Math.round(p[1] * S);
          if (x >= 0 && y >= 0 && x < w && y < h) M[y * w + x] = 0;
        }
  }
  function wipeTrace(M, w, h, road, tr, half) {
    const n = tr.d.length,
      pts = [];
    for (let i = -3; i < n + 3; i++) pts.push([((i + 0.5) * tr.L) / n, tr.d[clamp(i, 0, n - 1)]]);
    wipe(M, w, h, road, pts, half);
  }
  // The straight search only says roughly where the line is; the stroke itself decides how much is there.
  function searchFree(M, w, h, f, R, dashed, slide) {
    const b = search(M, w, h, f, R, dashed, slide, 7);
    if (b.cov < 0.3) return b;
    const tr = trace(M, w, h, lineRoad(f, b.t), f.L, (s) => b.d0 + ((b.d1 - b.d0) * s) / f.L, 1.4),
      cov = Math.min(1, mean(tr.hit) / (dashed ? 0.62 : 1));
    return { ...b, cov, score: b.score - b.cov + cov, tr };
  }

  // ---------- 5b. circles and arcs ----------
  // An arc is { arc, full, cx, cy, r, a0, a1 }: radians, a0 < a1, y pointing down like the image.
  const TAU = 2 * Math.PI;
  const arcAt = (a, t) => [a.cx + a.r * Math.cos(t), a.cy + a.r * Math.sin(t)];
  const arcLen = (a) => a.r * (a.a1 - a.a0);
  // Gives an arc the end points the rest of the code sorts and places by.
  function ends(l) {
    if (!l.arc) return l;
    const p = l.full ? [l.cx - l.r, l.cy] : arcAt(l, l.a0),
      q = l.full ? [l.cx + l.r, l.cy] : arcAt(l, l.a1);
    return { ...l, x1: p[0], y1: p[1], x2: q[0], y2: q[1] };
  }
  function shapePoints(l, step) {
    const out = [];
    if (l.arc) {
      const n = Math.max(8, Math.round(arcLen(l) / step));
      for (let i = 0; i < n; i++) out.push(arcAt(l, l.a0 + ((l.a1 - l.a0) * (i + 0.5)) / n));
    } else {
      const f = frame(l);
      for (let k = step; k < f.L - step; k += step) out.push([f.x + f.ux * k, f.y + f.uy * k]);
    }
    return out;
  }
  // Quarter millimetre map of where ink is within `reach` cells.
  function inkMap(M, w, h, reach) {
    const q = 2,
      cw = Math.ceil(w / q),
      ch = Math.ceil(h / q),
      D = new Uint8Array(cw * ch);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) if (M[y * w + x]) D[(y >> 1) * cw + (x >> 1)] = 1;
    const run = (src, dx, dy) => {
      const o = new Uint8Array(src.length);
      for (let y = 0; y < ch; y++)
        for (let x = 0; x < cw; x++) {
          if (!src[y * cw + x]) continue;
          for (let k = -reach; k <= reach; k++) {
            const u = x + dx * k,
              v = y + dy * k;
            if (u >= 0 && v >= 0 && u < cw && v < ch) o[v * cw + u] = 1;
          }
        }
      return o;
    };
    const E = run(run(D, 1, 0), 0, 1),
      mm = S / q;
    return (x, y) => {
      const u = Math.round(x * mm - 0.25),
        v = Math.round(y * mm - 0.25);
      return u >= 0 && v >= 0 && u < cw && v < ch ? E[v * cw + u] : 0;
    };
  }
  // How far a moved arc strays from the answer's, at worst.
  const stray = (a, dx, dy, dr) => {
    if (a.full) return Math.hypot(dx, dy) + Math.abs(dr);
    let m = 0;
    for (let i = 0; i <= 4; i++) {
      const t = a.a0 + ((a.a1 - a.a0) * i) / 4;
      m = Math.max(m, Math.abs(dx * Math.cos(t) + dy * Math.sin(t) + dr));
    }
    return m;
  };
  // maps: { fine, wide, rest }. `rest` holds only the ink nothing else has claimed; a match must use some.
  function arcSearch(maps, a, reach, reachR, minRest) {
    const n = clamp(Math.round(arcLen(a)), 24, 90),
      need = a.dashed ? 0.62 : 1,
      cs = [],
      sn = [];
    for (let i = 0; i < n; i++) {
      const t = a.a0 + ((a.a1 - a.a0) * (i + 0.5)) / n;
      cs.push(Math.cos(t));
      sn.push(Math.sin(t));
    }
    const cover = (map, dx, dy, dr) => {
      let c = 0;
      for (let i = 0; i < n; i++)
        c += map(a.cx + dx + (a.r + dr) * cs[i], a.cy + dy + (a.r + dr) * sn[i]);
      return Math.min(1, c / n / need);
    };
    const RR = Math.min(reachR, 0.6 * a.r),
      st = reach > 3 ? 1 : 0.5,
      top = [];
    for (let dr = -Math.floor(RR / st) * st; dr <= RR; dr += st) {
      if (a.r + dr < 1.5) continue;
      for (let dy = -reach; dy <= reach; dy += st)
        for (let dx = -reach; dx <= reach; dx += st) {
          const v = cover(maps.wide, dx, dy, dr) - 0.012 * stray(a, dx, dy, dr);
          if (top.length < 8 || v > top[top.length - 1].v) {
            const i = top.findIndex((o) => v > o.v);
            top.splice(i < 0 ? top.length : i, 0, { v, dx, dy, dr });
            if (top.length > 8) top.pop();
          }
        }
    }
    let best = { score: -1, cov: 0, rest: 0, dx: 0, dy: 0, dr: 0 };
    for (const o of top)
      for (let i = -3; i <= 3; i++)
        for (let j = -3; j <= 3; j++)
          for (let k = -3; k <= 3; k++) {
            const dx = o.dx + i / 4,
              dy = o.dy + j / 4,
              dr = o.dr + k / 4,
              cov = cover(maps.fine, dx, dy, dr),
              score = cov - 0.018 * stray(a, dx, dy, dr);
            if (score <= best.score) continue;
            const rest = cover(maps.rest, dx, dy, dr);
            if (rest >= minRest) best = { score, cov, rest, dx, dy, dr };
          }
    return best;
  }
  // Sub-pixel circle from the stroke's centre: the radial offset is linear in the three unknowns.
  function arcMeasure(P, M, w, h, a, fit, win = 6) {
    let { dx, dy, dr } = fit,
      ink = [],
      wob = 0.5;
    const n = clamp(Math.round(arcLen(a) / 0.5), 24, 300);
    for (let it = 0; it < 3; it++) {
      const row = [];
      ink = [];
      for (let i = 0; i < n; i++) {
        const t = a.a0 + ((a.a1 - a.a0) * (i + 0.5)) / n,
          c = Math.cos(t),
          s = Math.sin(t);
        let sw = 0,
          sd = 0,
          mx = 0;
        for (let k = -win; k <= win; k++) {
          const q = a.r + dr + k / S,
            x = Math.round((a.cx + dx + q * c) * S),
            y = Math.round((a.cy + dy + q * s) * S);
          if (x < 0 || y < 0 || x >= w || y >= h || !M[y * w + x]) continue;
          const v = P[y * w + x];
          sw += v;
          sd += (v * k) / S;
          mx = Math.max(mx, v);
        }
        if (sw) {
          row.push([c, s, 1, sd / sw]);
          ink.push(mx);
        }
      }
      if (row.length < 8) break;
      const lim = Math.max(0.2, 2.5 * median(row.map((r) => Math.abs(r[3])))),
        A = [0, 1, 2].map(() => new Float64Array(3)),
        b = new Float64Array(3);
      for (const r of row) {
        if (Math.abs(r[3]) > lim) continue;
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 3; j++) A[i][j] += r[i] * r[j];
          b[i] += r[i] * r[3];
        }
      }
      // On a short arc centre and radius trade off; the ridge keeps them from running away.
      for (let i = 0; i < 3; i++) A[i][i] += 0.01 * row.length;
      const e = solve(A, b);
      dx += clamp(e[0], -0.6, 0.6);
      dy += clamp(e[1], -0.6, 0.6);
      dr += clamp(e[2], -0.6, 0.6);
      wob = median(row.map((r) => Math.abs(r[3])));
    }
    return { dx, dy, dr, ink: median(ink), wob };
  }
  function eraseArc(M, w, h, a, half) {
    const x0 = Math.max(0, Math.floor((a.cx - a.r - half) * S)),
      x1 = Math.min(w - 1, Math.ceil((a.cx + a.r + half) * S)),
      y0 = Math.max(0, Math.floor((a.cy - a.r - half) * S)),
      y1 = Math.min(h - 1, Math.ceil((a.cy + a.r + half) * S)),
      pad = half / a.r;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const u = x / S - a.cx,
          v = y / S - a.cy;
        if (Math.abs(Math.hypot(u, v) - a.r) > half) continue;
        const t = (((Math.atan2(v, u) - a.a0 + pad) % TAU) + TAU) % TAU;
        if (a.full || t <= a.a1 - a.a0 + 2 * pad) M[y * w + x] = 0;
      }
  }
  // Where a found arc starts, stops and breaks, in millimetres along it.
  function arcExtent(full, rest, a, line) {
    const L = arcLen(a),
      n = Math.round(L / DS),
      k = Math.round(3 / DS),
      hit = (map, s) => map(...arcAt(a, a.a0 + s / a.r));
    const o = new Uint8Array(n);
    for (let i = 0; i < n; i++) o[i] = hit(full, (i + 0.5) * DS);
    const gapMm = line.dashed ? 3.5 : 2;
    if (a.full) {
      const twice = closeGaps(Uint8Array.from([...o, ...o]), gapMm);
      let hole = 0;
      for (let i = 0, z = 0; i < twice.length; i++) {
        z = twice[i] ? 0 : z + 1;
        hole = Math.max(hole, Math.min(z, n) * DS);
      }
      return { short0: 0, short1: 0, long0: 0, long1: 0, hole };
    }
    const H = closeGaps(o, gapMm);
    let i0 = 0,
      i1 = n,
      hole = 0;
    while (i0 < n - k && mean(H, i0, i0 + k) < 0.85) i0++;
    while (i1 > i0 + k && mean(H, i1 - k, i1) < 0.85) i1--;
    for (let i = i0, z = 0; i < i1; i++) {
      z = H[i] ? 0 : z + 1;
      hole = Math.max(hole, z * DS);
    }
    const room = Math.max(0, a.r * TAU - L - 2);
    const run = (from, dir) => {
      let c = 0,
        miss = 0;
      for (let s = 1; s < room; s += DS) {
        if (hit(rest, from + dir * s)) {
          c = s;
          miss = 0;
        } else if (++miss > 5) break;
      }
      return c;
    };
    const long0 = run(0, -1);
    // A whole circle drawn for an arc runs past both ends into the same ink: report it once.
    const long1 = long0 > 0.8 * room ? 0 : run(L, 1);
    return { short0: i0 * DS, short1: (n - i1) * DS, long0, long1, hole };
  }
  // Circles and arcs nobody asked for. Has to run before the line finder, which would report chords.
  // For every quarter millimetre cell with ink, the directions (16 of them, as bits) in which the ink runs
  // straight on. Tells an arc from straight lines it merely crosses.
  function runMap(M, w, h) {
    const cw = Math.ceil(w / 2),
      ch = Math.ceil(h / 2),
      D = new Uint8Array(cw * ch),
      E = new Uint8Array(cw * ch),
      B = new Uint16Array(cw * ch),
      N = 16,
      reach = 7;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) if (M[y * w + x]) D[(y >> 1) * cw + (x >> 1)] = 1;
    for (let y = 1; y < ch - 1; y++)
      for (let x = 1; x < cw - 1; x++) {
        const i = y * cw + x;
        E[i] = D[i] | D[i - 1] | D[i + 1] | D[i - cw] | D[i + cw];
      }
    const step = Array.from({ length: N }, (_, a) => {
      const c = Math.cos((a * Math.PI) / N),
        s = Math.sin((a * Math.PI) / N);
      return Array.from({ length: 2 * reach + 1 }, (_, k) => [
        Math.round((k - reach) * c),
        Math.round((k - reach) * s),
      ]);
    });
    for (let y = reach; y < ch - reach; y++)
      for (let x = reach; x < cw - reach; x++) {
        if (!E[y * cw + x]) continue;
        for (let a = 0; a < N; a++) {
          let c = 0;
          for (const [u, v] of step[a]) c += E[(y + v) * cw + x + u];
          if (c >= 2 * reach - 1) B[y * cw + x] |= 1 << a;
        }
      }
    return (x, y, t) => {
      const u = Math.round(x * 4 - 0.25),
        v = Math.round(y * 4 - 0.25),
        a = ((Math.round((t / Math.PI) * N) % N) + N) % N,
        bits = (1 << a) | (1 << ((a + 1) % N)) | (1 << ((a + N - 1) % N));
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++) {
          const p = u + i,
            q = v + j;
          if (p >= 0 && q >= 0 && p < cw && q < ch && B[q * cw + p] & bits) return 1;
        }
      return 0;
    };
  }
  // deep: the whole drawing is still there, so look harder and close to each sampled point.
  function extraArcs(R, P, w, h, free, deep) {
    const q = 2,
      cw = Math.ceil(w / q),
      ch = Math.ceil(h / q),
      out = [];
    let seed = 7;
    const failed = [],
      runs = deep && runMap(deep, w, h),
      whole = deep && inkMap(deep, w, h, 3);
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let round = 0; round < (deep ? 40 : 8); round++) {
      const D = new Uint8Array(cw * ch);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) if (R[y * w + x]) D[(y >> 1) * cw + (x >> 1)] = 1;
      const lab = components(morph(D, cw, ch, 2, true), cw, ch),
        pts = lab.sizes.map(() => []);
      for (let i = 0; i < D.length; i++)
        if (D[i] && lab.id[i])
          pts[lab.id[i] - 1].push([((i % cw) + 0.5) / 4, (Math.floor(i / cw) + 0.5) / 4]);
      const fine = inkMap(R, w, h, free ? 3 : 1),
        wide = inkMap(R, w, h, free ? 4 : 3);
      let best = null;
      const judge = (map, c) => {
        const n = 90,
          o = new Uint8Array(n * 2);
        for (let i = 0; i < n; i++) {
          const t = (i * TAU) / n,
            p = arcAt(c, t);
          o[i] = o[i + n] = map(...p) && (!runs || runs(...p, t + Math.PI / 2));
        }
        let b = { len: 0, at: 0, on: 0 };
        for (let i = 0, st = -1, last = -1, on = 0; i <= 2 * n; i++) {
          if (i < 2 * n && o[i]) {
            if (st < 0) st = i;
            last = i;
            on++;
          } else if (st >= 0 && (i === 2 * n || i - last > 3)) {
            const len = Math.min(n, last - st + 1);
            if (len > b.len) b = { len, at: st, on: on / (last - st + 1) };
            st = -1;
            on = 0;
          }
        }
        return { span: (b.len / n) * TAU, a0: (b.at / n) * TAU, fill: b.on };
      };
      const fits = (c, j) =>
        j.fill >= 0.8 &&
        (j.span > 1.9 * Math.PI ||
          (j.span > 1.3 &&
            c.r * j.span > (deep ? 8 : 12) &&
            c.r * (1 - Math.cos(j.span / 2)) > (deep ? 1.4 : 2.5)));
      for (const p of pts) {
        if (p.length < 45) continue;
        const tries = deep ? clamp(p.length, 500, 6000) : 500;
        for (let i = 0; i < tries; i++) {
          const pick = () => p[Math.floor(rnd() * p.length)],
            A = pick(),
            close = () => {
              let q = pick();
              for (let n = 0; deep && n < 30 && Math.hypot(q[0] - A[0], q[1] - A[1]) > 24; n++)
                q = pick();
              return q;
            },
            B = close(),
            C = close(),
            d = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1]));
          if (Math.abs(d) < 4) continue;
          const [a2, b2, c2] = [A, B, C].map((v) => v[0] ** 2 + v[1] ** 2),
            cx = (a2 * (B[1] - C[1]) + b2 * (C[1] - A[1]) + c2 * (A[1] - B[1])) / d,
            cy = (a2 * (C[0] - B[0]) + b2 * (A[0] - C[0]) + c2 * (B[0] - A[0])) / d,
            r = Math.hypot(A[0] - cx, A[1] - cy);
          if (r < 2.5 || r > 60) continue;
          if (
            runs &&
            [A, B, C].some((v) => !runs(...v, Math.atan2(v[1] - cy, v[0] - cx) + Math.PI / 2))
          )
            continue;
          const c = { cx, cy, r },
            j = judge(wide, c);
          if (failed.some((o) => Math.hypot(o.cx - cx, o.cy - cy, o.r - r) < 2)) continue;
          if (fits(c, j) && (!best || j.span * r * j.fill > best.v))
            best = { c, j, v: j.span * r * j.fill };
        }
      }
      if (!best) break;
      const { c, j } = best,
        a = { arc: true, ...c, a0: j.a0, a1: j.a0 + j.span },
        m = arcMeasure(P, R, w, h, a, { dx: 0, dy: 0, dr: 0 }, free ? 10 : 6),
        g = { arc: true, cx: c.cx + m.dx, cy: c.cy + m.dy, r: c.r + m.dr },
        k = judge(whole || fine, g);
      const full = k.span > (free ? 1.65 : 1.9) * Math.PI,
        e = { ...g, full, a0: full ? 0 : k.a0, a1: full ? TAU : k.a0 + k.span };
      let ok = fits(g, k),
        tr = null;
      if (ok && free) {
        // A swaying straight stroke also fits some shallow arc; only a real bend counts.
        const road = arcRoad(e),
          L = arcLen(e);
        tr = trace(deep || R, w, h, road, L, () => 0, 1.6);
        const n = tr.d.length,
          at = (i) => road(((i + 0.5) * L) / n, tr.d[i]),
          c = frame({ x1: at(0)[0], y1: at(0)[1], x2: at(n - 1)[0], y2: at(n - 1)[1] });
        let bend = 0;
        for (let i = 0; i < n; i++)
          bend = Math.max(bend, Math.abs((at(i)[0] - c.x) * c.nx + (at(i)[1] - c.y) * c.ny));
        ok =
          L > 8 &&
          e.r > 2.5 &&
          mean(tr.hit) > (deep ? 0.9 : 0.8) &&
          (full || (bend > (deep ? 2.1 : 2.5) && bend > (deep ? 0.15 : 0.2) * c.L));
        if (ok && deep) {
          // An arc turns evenly; a square corner turns all at once.
          const pts = Array.from({ length: n }, (_, i) => at(i)),
            win = clamp(Math.round(n / 7), 4, 10),
            way = (i) =>
              Math.atan2(pts[i + win][1] - pts[i - win][1], pts[i + win][0] - pts[i - win][0]);
          const off = [];
          for (let i = win; i < n - win; i += 2) {
            const want = e.a0 + ((i + 0.5) * L) / n / e.r + Math.PI / 2;
            off.push(Math.abs(Math.atan2(Math.sin(way(i) - want), Math.cos(way(i) - want))));
          }
          ok = quantile(off, 0.85) < 0.42;
        }
      }
      // A guess that does not hold up is not proposed again; its ink is left to the line finder.
      if (!ok) {
        failed.push(c);
        continue;
      }
      if (tr) wipeTrace(R, w, h, arcRoad(e), tr, 1);
      else eraseArc(R, w, h, e, 0.8);
      out.push({ ...ends(e), len: arcLen(e), fill: k.fill, ink: m.ink, wob: m.wob });
    }
    return out;
  }

  // One vector that moves the whole answer onto the drawing (the drawing placed elsewhere).
  function globalOffset(M, w, h, pts) {
    const q = 2,
      cw = Math.ceil(w / q),
      ch = Math.ceil(h / q),
      D = new Uint8Array(cw * ch);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) if (M[y * w + x]) D[((y / q) | 0) * cw + ((x / q) | 0)] = 1;
    const E = box(Float32Array.from(D), cw, ch, 2);
    const at = (dx, dy) => {
      let c = 0;
      for (const p of pts) {
        const x = (((p[0] + dx) * S) / q) | 0,
          y = (((p[1] + dy) * S) / q) | 0;
        if (x >= 0 && y >= 0 && x < cw && y < ch && E[y * cw + x] > 0) c++;
      }
      return pts.length ? c / pts.length : 0;
    };
    const zero = at(0, 0);
    let b = { v: zero, dx: 0, dy: 0 };
    for (let dy = -30; dy <= 30; dy++)
      for (let dx = -30; dx <= 30; dx++) {
        const v = at(dx, dy) - 0.001 * Math.hypot(dx, dy);
        if (v > b.v) b = { v, dx, dy };
      }
    return { ...b, zero };
  }

  // ---------- 6. lines nobody asked for ----------
  // Freehand version: take the longest straight bit, then walk on from both of its ends.
  function extraStrokes(R, P, w, h, minLen, most = 40) {
    const out = [],
      left = Uint8Array.from(R);
    for (let it = 0; it < most; it++) {
      const seed = extraLines(left, P, w, h, Math.min(4, minLen), false, 1)[0];
      if (!seed) break;
      const f = frame(seed),
        road = lineRoad(f),
        tr = trace(left, w, h, road, f.L, () => 0, 1.2),
        n = tr.d.length,
        a = follow(left, w, h, road, 0, tr.d[0], -1, 200, true),
        b = follow(left, w, h, road, f.L, tr.d[n - 1], 1, 200, true),
        A = road(-a.len, a.d),
        B = road(f.L + b.len, b.d),
        ink = [];
      for (let i = 0; i < n; i++) {
        const p = road(((i + 0.5) * f.L) / n, tr.d[i]),
          q = Math.round(p[1] * S) * w + Math.round(p[0] * S);
        if (R[q]) ink.push(P[q]);
      }
      wipeTrace(left, w, h, road, tr, 1);
      const len = f.L + a.len + b.len;
      if (len >= minLen)
        out.push({
          x1: A[0],
          y1: A[1],
          x2: B[0],
          y2: B[1],
          len,
          fill: mean(tr.hit),
          ink: median(ink),
          clutter: seed.clutter,
        });
    }
    return out;
  }
  function extraLines(R, P, w, h, minLen, free, most = 25) {
    if (free) return extraStrokes(R, P, w, h, minLen);
    const q = 2,
      cw = Math.ceil(w / q),
      ch = Math.ceil(h / q),
      D = new Uint8Array(cw * ch),
      mm = S / q;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) if (R[y * w + x]) D[((y / q) | 0) * cw + ((x / q) | 0)] = 1;
    const NA = 90,
      diag = Math.ceil(Math.hypot(cw, ch)),
      nr = diag + 2,
      acc = new Int32Array(NA * nr),
      cs = [],
      sn = [];
    for (let a = 0; a < NA; a++) {
      cs.push(Math.cos((a * Math.PI) / NA));
      sn.push(Math.sin((a * Math.PI) / NA));
    }
    const vote = (x, y, v) => {
      for (let a = 0; a < NA; a++) acc[a * nr + ((x * cs[a] + y * sn[a] + diag) >> 1)] += v;
    };
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (D[y * cw + x]) vote(x, y, 1);
    const out = [];
    for (let it = 0; it < 90 && out.length < most; it++) {
      let b = 0;
      for (let i = 1; i < acc.length; i++) if (acc[i] > acc[b]) b = i;
      if (acc[b] < minLen * mm * 0.75) break;
      const a0 = Math.floor(b / nr),
        r0 = (b % nr) * 2 - diag + 1;
      let bestRun = null;
      for (let da = -2; da <= 2; da += 0.5)
        for (let dr = -3; dr <= 3; dr++) {
          const th = ((a0 + da) * Math.PI) / NA,
            c = Math.cos(th),
            s = Math.sin(th),
            r = r0 + dr;
          let st = -1,
            last = -1,
            cnt = 0;
          const end = () => {
            if (st >= 0) {
              const len = (last - st) / mm;
              if (len > 0 && (!bestRun || cnt > bestRun.cnt))
                bestRun = {
                  cnt,
                  st: st - diag,
                  en: last - diag,
                  c,
                  s,
                  r,
                  len,
                  fill: cnt / (last - st + 1),
                };
            }
            st = -1;
            cnt = 0;
          };
          for (let k = 0; k < 2 * diag; k++) {
            const x = Math.round(c * r - s * (k - diag)),
              y = Math.round(s * r + c * (k - diag));
            const on = x >= 0 && y >= 0 && x < cw && y < ch && D[y * cw + x];
            if (on) {
              if (st < 0) st = k;
              last = k;
              cnt++;
            } else if (st >= 0 && k - last > 2 * mm) end();
          }
          end();
        }
      if (!bestRun || bestRun.len < minLen * 0.6) {
        acc[b] = 0;
        continue;
      }
      const g = bestRun,
        pt = (k) => [(g.c * g.r - g.s * k) / mm, (g.s * g.r + g.c * k) / mm],
        A = pt(g.st),
        B = pt(g.en);
      let side = 0,
        on = 0;
      const ink = [],
        fr = frame({ x1: A[0], y1: A[1], x2: B[0], y2: B[1] });
      for (let s = 0; s <= fr.L; s += DS)
        for (let d = -2; d <= 2; d += 0.25) {
          const x = Math.round((fr.x + fr.ux * s + fr.nx * d) * S),
            y = Math.round((fr.y + fr.uy * s + fr.ny * d) * S);
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          if (R[y * w + x]) {
            if (Math.abs(d) <= 0.5) on++;
            else if (Math.abs(d) >= 1) side++;
          }
          if (d === 0) ink.push(P[y * w + x]);
        }
      if (g.len >= minLen && g.fill > 0.6)
        out.push({
          x1: A[0],
          y1: A[1],
          x2: B[0],
          y2: B[1],
          len: g.len,
          fill: g.fill,
          ink: median(ink),
          clutter: side / (on || 1),
        });
      const hw = 0.8 * mm;
      for (let k = g.st - 2; k <= g.en + 2; k++)
        for (let d = -hw; d <= hw; d += 0.5) {
          const x = Math.round(g.c * (g.r + d) - g.s * k),
            y = Math.round(g.s * (g.r + d) + g.c * k);
          if (x >= 0 && y >= 0 && x < cw && y < ch && D[y * cw + x]) {
            D[y * cw + x] = 0;
            vote(x, y, -1);
          }
        }
    }
    return out;
  }

  // ---------- 7. hatching, dimensions and writing ----------
  // None of these belong to the answer's outline, so they are recognised by their shape and taken out of
  // the unexplained ink before anything is called extra. Returns how many of each were set aside.
  function setAside(R, P, w, h, free, whole) {
    const count = { tarama: 0, olcu: 0, yazi: 0 },
      left = Uint8Array.from(R);
    // The frame of the ruled area itself.
    const rim = Math.round(1.2 * S);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (x < rim || y < rim || x >= w - rim || y >= h - rim) R[y * w + x] = left[y * w + x] = 0;
    const arcs = extraArcs(left, P, w, h, free).filter((a) => a.r >= 4),
      all = extraStrokes(left, P, w, h, 3.5, whole ? 260 : 90).map((l) => ({ ...l, f: frame(l) }));
    const turn = (a, b) => Math.abs(a.ux * b.uy - a.uy * b.ux),
      mid = (l) => [(l.x1 + l.x2) / 2, (l.y1 + l.y2) / 2],
      side = (f, p) => (p[0] - f.x) * f.nx + (p[1] - f.y) * f.ny,
      along = (f, p) => (p[0] - f.x) * f.ux + (p[1] - f.y) * f.uy;
    const rub = (l, half) => {
      const road = lineRoad(l.f),
        tr = trace(R, w, h, road, l.f.L, () => 0, 1.6);
      wipeTrace(R, w, h, road, tr, half);
      follow(R, w, h, road, 0, tr.d[0], -1, 3, true);
      follow(R, w, h, road, l.f.L, tr.d[tr.d.length - 1], 1, 3, true);
    };

    // Hatching: a run of slanted strokes, side by side and close together.
    const slant = all.filter((l) => Math.min(Math.abs(l.f.ux), Math.abs(l.f.uy)) > 0.3),
      group = slant.map((_, i) => i),
      root = (i) => (group[i] === i ? i : (group[i] = root(group[i])));
    slant.forEach((a, i) =>
      slant.forEach((b, j) => {
        if (j <= i || turn(a.f, b.f) > 0.27) return;
        const gap = Math.abs(side(a.f, mid(b))),
          p = [along(a.f, [b.x1, b.y1]), along(a.f, [b.x2, b.y2])],
          both = Math.min(a.f.L, Math.max(...p)) - Math.max(0, Math.min(...p));
        if (gap > 0.8 && gap < 8 && both > 0.25 * Math.min(a.f.L, b.f.L)) group[root(j)] = root(i);
      }),
    );
    const hatch = new Set(),
      fields = [];
    slant.forEach((_, i) => {
      if (root(i) !== i) return;
      const set = slant.filter((_, j) => root(j) === i);
      if (set.length < 4) return;
      fields.push({
        hull: convexHull(
          set.flatMap((l) => [
            [l.x1, l.y1],
            [l.x2, l.y2],
          ]),
        ),
      });
      set.forEach((l) => hatch.add(l));
      count.tarama++;
    });
    // Distance outside a hull, zero within it.
    const outside = (hull, p) => {
      let inn = true,
        d = 1e9;
      hull.forEach((a, i) => {
        const b = hull[(i + 1) % hull.length],
          f = frame({ x1: a[0], y1: a[1], x2: b[0], y2: b[1] }),
          t = clamp(along(f, p), 0, f.L);
        if (side(f, p) < 0) inn = false;
        d = Math.min(d, Math.hypot(p[0] - f.x - f.ux * t, p[1] - f.y - f.uy * t));
      });
      return inn ? 0 : d;
    };
    const inField = (p, room) => fields.some((q) => outside(q.hull, p) <= room);
    hatch.forEach((l) => rub(l, 1));
    const rest = all.filter((l) => !hatch.has(l));

    // Small connected marks. Anything held together by a long straight stroke or a real arc is drawing.
    const apart = (a, b) =>
      Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1));
    const marks = (strokes) => {
      const c = components(morphFast(R, w, h, 3), w, h),
        m = c.sizes.map(() => ({
          x0: 1e9,
          y0: 1e9,
          x1: -1,
          y1: -1,
          ink: 0,
          held: 0,
          px: [],
          on: [],
        }));
      for (let i = 0; i < R.length; i++) {
        if (!R[i]) continue;
        const q = m[c.id[i] - 1],
          x = (i % w) / S,
          y = Math.floor(i / w) / S;
        q.ink++;
        if (q.px.length < 6000) q.px.push(i);
        if (x < q.x0) q.x0 = x;
        if (x > q.x1) q.x1 = x;
        if (y < q.y0) q.y0 = y;
        if (y > q.y1) q.y1 = y;
      }
      const at = (x, y) => {
        const u = Math.round(x * S),
          v = Math.round(y * S);
        return u >= 0 && v >= 0 && u < w && v < h ? c.id[v * w + u] : 0;
      };
      // Ink that lies along a stroke. A real line or arc is most of its mark; digits and letters in a row
      // only happen to have one running through them.
      const claim = (pts, off) => {
        const len = new Map();
        for (const p of pts) {
          const id = at(...p);
          if (id) len.set(id, (len.get(id) || 0) + 0.5);
        }
        len.forEach((v, id) => {
          const q = m[id - 1];
          q.held += v;
          q.px.forEach((i, k) => {
            if (off((i % w) / S, Math.floor(i / w) / S) < 0.75) q.on[k] = 1;
          });
        });
      };
      for (const l of strokes)
        if (l.len >= 6.5 && l.fill >= 0.75 && l.clutter <= 0.35)
          claim(shapePoints(l, 0.5), (x, y) => Math.abs(side(l.f, [x, y])));
      for (const a of arcs)
        claim(shapePoints(a, 0.5), (x, y) => Math.abs(Math.hypot(x - a.cx, y - a.cy) - a.r));
      m.forEach((q) => {
        const share = q.on.reduce((a) => a + 1, 0) / q.px.length;
        q.px = q.on = null;
        q.big = Math.max(q.x1 - q.x0, q.y1 - q.y0);
        q.small = Math.min(q.x1 - q.x0, q.y1 - q.y0);
        // A word can hold one straight run along its foot, but it carries far more ink than that run.
        q.held =
          q.held > 0.5 * q.big &&
          !(q.small < 7 && q.ink > 105 * q.held) &&
          !(q.small > 2.5 && q.small < 9 && share < (q.ink > 75 * q.held ? 0.78 : 0.6));
        // A glyph fills both directions; a lone dash does not.
        q.text = !q.held && q.small > (whole ? 2.5 : 1.3) && q.small < 9 && q.big < 32 && q.big > 2;
      });
      // Dots, dashes and little arrows that stand next to writing go with it.
      for (let round = 0; round < 2; round++)
        for (const q of m)
          if (!q.text && q.big < 9 && m.some((o) => o.text && o !== q && apart(o, q) < 4))
            q.near = true;
      return { c, m };
    };
    const centre = (q) => [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2];
    const sweep = ({ c, m }) => {
      // Crumbs of hatching: short bits left between its strokes.
      m.forEach(
        (q) => (q.go = q.text || q.near || (!q.held && q.big < 9 && inField(centre(q), 3))),
      );
      for (let i = 0; i < R.length; i++) if (R[i] && m[c.id[i] - 1].go) R[i] = 0;
    };
    const first = marks(rest),
      words = first.m.filter((q) => q.text && !inField(centre(q), 1));

    // Dimension lines: level or upright, with a tick or arrowhead at both ends, or at one end plus a figure.
    const level = rest
      .filter((l) => l.len >= 4 && Math.min(Math.abs(l.f.ux), Math.abs(l.f.uy)) < 0.12)
      .sort((a, b) => b.len - a.len);
    const used = new Set();
    for (const l of level) {
      if (used.has(l)) continue;
      const set = [l];
      let lo = 0,
        hi = l.f.L;
      for (let again = true; again;) {
        again = false;
        for (const o of level) {
          if (used.has(o) || set.includes(o) || turn(l.f, o.f) > 0.15) continue;
          if (Math.abs(side(l.f, mid(o))) > 2) continue;
          const p = [along(l.f, [o.x1, o.y1]), along(l.f, [o.x2, o.y2])].sort((a, b) => a - b);
          if (p[0] > hi + 14 || p[1] < lo - 14) continue;
          set.push(o);
          lo = Math.min(lo, p[0]);
          hi = Math.max(hi, p[1]);
          again = true;
        }
      }
      if (hi - lo < 8) continue;
      const ink = (k, d) => {
        const x = Math.round((l.f.x + l.f.ux * k + l.f.nx * d) * S),
          y = Math.round((l.f.y + l.f.uy * k + l.f.ny * d) * S);
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++)
            if (x + i >= 0 && y + j >= 0 && x + i < w && y + j < h && R[(y + j) * w + x + i])
              return 1;
        return 0;
      };
      // Follow the line's own drift at each end before looking to its sides.
      const head = (end) => {
        const o = set.reduce((a, b) =>
            Math.abs(along(l.f, mid(a)) - end) < Math.abs(along(l.f, mid(b)) - end) ? a : b,
          ),
          q = [
            [o.x1, o.y1],
            [o.x2, o.y2],
          ].sort((a, b) => Math.abs(along(l.f, a) - end) - Math.abs(along(l.f, b) - end))[0],
          d0 = side(l.f, q);
        let best = 0;
        for (let k = end - 4; k <= end + 4; k += 0.125) {
          let up = 0,
            down = 0;
          for (const d of [0.9, 1.15, 1.4]) {
            up += ink(k, d0 + d);
            down += ink(k, d0 - d);
          }
          // With the whole drawing still there, edges also end on edges; a tick is short on both sides.
          const arm = (dir) => {
            let n = 0;
            for (let d = 0.9, miss = 0; d < 9 && miss < 4; d += 0.25)
              if (ink(k, d0 + dir * d)) {
                n = d;
                miss = 0;
              } else miss++;
            return n;
          };
          if (whole && up + down >= 2 && Math.max(arm(1), arm(-1)) > 4.5) {
            best = 0;
            break;
          }
          best = Math.max(best, (up >= 2) + (down >= 2));
        }
        return best;
      };
      const tick = [head(lo), head(hi)].sort(),
        figure = () =>
          words.some((q) => {
            const p = [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2],
              k = along(l.f, p),
              reach = (Math.abs(l.f.nx) * (q.x1 - q.x0) + Math.abs(l.f.ny) * (q.y1 - q.y0)) / 2;
            return k > lo && k < hi && Math.abs(side(l.f, p)) - reach < 9;
          });
      if (tick[1] === 2 && (whole ? tick[0] > 0 && figure() : tick[0] > 0 || figure())) {
        set.forEach((o) => used.add(o));
        count.olcu++;
        for (const o of set) rub(o, 1);
        // Ticks and heads that hang on the two ends.
        for (const end of [lo, hi])
          for (let k = end - 4; k <= end + 4; k += 0.1)
            for (let d = -3.5; d <= 3.5; d += 0.1) {
              const x = Math.round((l.f.x + l.f.ux * k + l.f.nx * d) * S),
                y = Math.round((l.f.y + l.f.uy * k + l.f.ny * d) * S);
              if (x >= 0 && y >= 0 && x < w && y < h) R[y * w + x] = 0;
            }
      }
    }
    sweep(first);
    // Writing that touched a dimension line stands alone only now.
    const second = marks(rest.filter((l) => !used.has(l)));
    words.push(...second.m.filter((q) => q.text && !inField(centre(q), 1)));
    sweep(second);
    count.yazi = words.length;
    count.words = words.map(({ x0, y0, x1, y1 }) => ({ x0, y0, x1, y1 }));
    // Edges inside hatching, for whoever reads the whole drawing.
    if (whole)
      count.level = level.filter(
        (l) =>
          !used.has(l) &&
          !words.some((q) => {
            const [x, y] = mid(l);
            return x > q.x0 - 1 && x < q.x1 + 1 && y > q.y0 - 1 && y < q.y1 + 1;
          }),
      );
    return count;
  }
  // Grows ink by r pixels; two running passes.
  function morphFast(M, w, h, r) {
    const pass = (a, n, o, at) => {
      const b = new Uint8Array(a.length);
      for (let j = 0; j < o; j++)
        for (let i = 0, last = -1e9; i < n + r; i++) {
          if (i < n && a[at(i, j)]) last = i;
          if (i >= r && i - r < n && last >= i - 2 * r) b[at(i - r, j)] = 1;
        }
      return b;
    };
    return pass(
      pass(M, w, h, (i, j) => j * w + i),
      h,
      w,
      (i, j) => i * w + j,
    );
  }

  // ---------- comparison ----------
  // How much darker a stretch is than the paper beside it, where the ink mask saw nothing. 1 is the
  // mask's own threshold.
  function ghost(mask, w, h, l) {
    const f = frame(l),
      dark = (k, d) => {
        let b = 0;
        for (let e = d - 0.75; e <= d + 0.75; e += 0.125) {
          const x = Math.round((f.x + f.ux * k + f.nx * e) * S),
            y = Math.round((f.y + f.uy * k + f.ny * e) * S);
          if (x >= 0 && y >= 0 && x < w && y < h) b = Math.max(b, mask.P[y * w + x]);
        }
        return b;
      };
    const line = (d) => {
      const v = [];
      for (let k = 0.5; k <= f.L - 0.5; k += 0.25) v.push(dark(k, d));
      return median(v) || 0;
    };
    return (line(0) - median([-3.6, -2.4, 2.4, 3.6].map(line))) / mask.t;
  }
  function compare(mask, w, h, tpl, opt, calib) {
    const { P, M, F } = mask,
      tol = opt.tol,
      reach = opt.search,
      free = opt.free,
      find = free ? searchFree : search,
      sigma = Math.hypot(calib.err, free ? 0.4 : 0.15);
    const lines = tpl.lines.filter((l) => !l.arc).map((l) => ({ ...l, f: frame(l) })),
      full = Uint8Array.from(M);
    const inMask = (l) => {
      const p = shapePoints(l, 0.5),
        c = p.filter(([x, y]) =>
          tpl.masks.some((m) => x > m.x && x < m.x + m.w && y > m.y && y < m.y + m.h),
        );
      return c.length / (p.length || 1);
    };
    const res = lines.map((l) => ({ line: l, hidden: inMask(l) > 0.3, state: null }));
    const round = tpl.lines
      .filter((l) => l.arc)
      .map((l) => ({ line: l, hidden: inMask(l) > 0.3, state: null }));
    const FR = round.length ? Uint8Array.from(F) : null;
    const rub = (r, fit) => {
      const g = drawn(r.line.f, r);
      for (const m of FR ? [R, FR] : [R])
        if (fit.tr) wipeTrace(m, w, h, lineRoad(r.line.f, r.t), fit.tr, 0.9);
        else erase(m, w, h, g.x1, g.y1, g.x2, g.y2, 0.8);
      r.tr = fit.tr;
    };
    const F1 = (r, fit, moved) => {
      const f = r.line.f;
      // Found in the left-over ink, but judged on all of it: crossing strokes have been taken out there.
      if (fit.tr && moved)
        fit.tr = trace(
          full,
          w,
          h,
          lineRoad(f, fit.t),
          f.L,
          (s) => fit.d0 + ((fit.d1 - fit.d0) * s) / f.L,
          1.4,
        );
      const m = measure(P, full, w, h, f, fit);
      Object.assign(r, {
        state: 'found',
        moved,
        cov: fit.cov,
        d0: m.d0,
        d1: m.d1,
        t: moved ? fit.t : 0,
        ink: m.ink,
        wob: m.wob,
        s0: 0,
        s1: f.L,
      });
      rub(r, fit);
    };
    const R = Uint8Array.from(M);
    const setArc = (r, fit, state, moved) => {
      const a = r.line,
        m = arcMeasure(P, full, w, h, a, fit, free ? 10 : 6);
      Object.assign(r, { ...m, state, moved, cov: fit.cov });
      r.now = ends({ ...a, cx: a.cx + m.dx, cy: a.cy + m.dy, r: a.r + m.dr });
      if (free) {
        const road = arcRoad(r.now),
          tr = trace(full, w, h, road, arcLen(r.now), () => 0, 1.5);
        r.tr = tr;
        for (const q of [R, FR]) wipeTrace(q, w, h, road, tr, 0.9);
      } else for (const q of [R, FR]) eraseArc(q, w, h, r.now, 0.8);
    };
    // A centre line is judged by where it runs, not by how long it is: any good stretch of it will do.
    const stretch = (r, M1, reachTo) => {
      const q = r.whole;
      let b = null;
      for (const [a, z] of [
        [0, 1],
        [0.15, 0.85],
        [0, 0.6],
        [0.4, 1],
        [0.28, 0.72],
        [0, 0.35],
        [0.65, 1],
      ]) {
        // Far from its place a short stretch could be anybody's line.
        if (z - a < 1 && ((z - a) * q.L < 8 || (reachTo > tol + 1 && z - a < 0.59))) continue;
        const at = (t) => [q.x + q.ux * t * q.L, q.y + q.uy * t * q.L],
          f = frame({ x1: at(a)[0], y1: at(a)[1], x2: at(z)[0], y2: at(z)[1] }),
          c = find(M1, w, h, f, reachTo, true, 0);
        if (!b || c.cov >= 0.72 || c.cov > b.c.cov) b = { f, c };
        if (c.cov >= 0.72) break;
      }
      return b;
    };
    for (const r of res) if (r.line.axis) r.whole = r.line.f;
    const use = (r, b) => (r.line = { ...r.line, f: b.f });
    // First the lines that sit where they should, so that they cannot be taken for a neighbour's.
    for (const r of res) {
      if (r.hidden) continue;
      if (r.whole) {
        for (const q of [full, F]) {
          const b = stretch(r, q, tol + 0.6);
          if (!r.near || b.c.cov >= 0.72) {
            r.near = b.c;
            use(r, b);
          }
          if (r.near.cov >= 0.72) break;
        }
        if (r.near.cov >= 0.72) F1(r, r.near, false);
        continue;
      }
      r.near = find(full, w, h, r.line.f, tol + 0.6, r.line.dashed, 0);
      if (r.near.cov >= 0.72) F1(r, r.near, false);
      else if (r.line.dashed) {
        // A lightly dashed line in its place must not go looking for a solid neighbour.
        const pale = find(F, w, h, r.line.f, tol + 0.6, true, 0);
        if (pale.cov >= 0.72) F1(r, pale, false);
      }
    }
    // Circles and arcs next, near and then far: their shape is too particular to be mistaken for a line's.
    // A rounded corner shares ink with the lines it joins, so it is matched on all ink but must also
    // explain some that is left over.
    let fineAll = null;
    if (round.length) {
      const wideAll = inkMap(full, w, h, free ? 4 : 3),
        thin = free ? 2 : 1;
      fineAll = inkMap(full, w, h, thin);
      const maps = () => ({ fine: fineAll, wide: wideAll, rest: inkMap(R, w, h, thin) });
      let now = maps();
      for (const r of round) {
        if (r.hidden) continue;
        r.near = arcSearch(now, r.line, tol + 0.5, tol + 0.5, free ? 0.45 : 0.3);
        if (r.near.cov < 0.72) continue;
        // A half match close by can be a circle of another size that only touches this place.
        const far =
          r.near.cov < (free ? 0.97 : 0.93)
            ? arcSearch(now, r.line, free ? reach : 5, 5, 0.4)
            : r.near;
        setArc(r, far.cov > r.near.cov + 0.05 ? far : r.near, 'found', false);
      }
      for (;;) {
        now = maps();
        let b = null;
        for (const r of round) {
          if (r.state || r.hidden) continue;
          const c = arcSearch(now, r.line, reach, reach, 0.4);
          if (c.cov >= 0.8 && (!b || c.score > b.c.score)) b = { r, c };
        }
        if (!b) break;
        setArc(b.r, b.c, 'found', true);
      }
      const faint = inkMap(FR, w, h, thin);
      for (const r of round) {
        if (r.hidden || r.state) continue;
        const none = { ...now, fine: now.rest };
        r.near = arcSearch(none, r.line, tol + 0.5, tol + 0.5, 0);
        r.faint = arcSearch(
          { ...none, fine: faint, rest: faint },
          r.line,
          tol + 0.5,
          tol + 0.5,
          0,
        ).cov;
        if (r.near.cov >= 0.35) setArc(r, r.near, 'part', false);
        else r.state = 'none';
      }
    }
    // Then the rest look further away, in the ink that is still unexplained. Best match first.
    for (;;) {
      let b = null;
      for (const r of res) {
        if (r.state || r.hidden) continue;
        const far = r.whole && stretch(r, R, reach);
        if (far) use(r, far);
        const L = r.line.f.L,
          c = far ? far.c : find(R, w, h, r.line.f, reach, r.line.dashed, Math.min(reach, 8));
        if (c.cov >= (L < 12 ? 0.85 : 0.75) && (!b || c.score > b.c.score)) b = { r, c };
      }
      if (!b) break;
      if (b.c.score <= (b.r.near ? b.r.near.cov + 0.1 : 0)) {
        b.r.state = 'weak';
        continue;
      }
      F1(b.r, b.c, true);
    }
    // Half drawn lines keep their own place.
    for (const r of res) {
      if (r.hidden || r.state === 'found') continue;
      r.state = r.near.cov >= (r.whole ? 0.5 : 0.3) ? 'part' : 'none';
      if (r.state === 'part') {
        const m = measure(P, full, w, h, r.line.f, { ...r.near, t: 0 });
        Object.assign(r, {
          d0: r.near.d0,
          d1: r.near.d1,
          t: 0,
          ink: m.ink,
          wob: m.wob,
          cov: r.near.cov,
          s0: 0,
          s1: r.line.f.L,
        });
        rub(r, r.near);
      }
      r.faint = find(F, w, h, r.line.f, tol + 0.6, r.line.dashed, 0).cov;
    }
    // The rest of a centre line, and whatever it runs on for, is explained as well.
    for (const r of res) {
      if (!r.whole || r.hidden || (r.state !== 'found' && r.state !== 'part')) continue;
      const f = r.line.f,
        before = (f.x - r.whole.x) * f.ux + (f.y - r.whole.y) * f.uy,
        after = r.whole.L - before - f.L;
      follow(R, w, h, lineRoad(f), 0, r.d0, -1, before + 30, true, 18);
      follow(R, w, h, lineRoad(f), f.L, r.d1, 1, after + 30, true, 18);
    }
    const aside = setAside(R, P, w, h, free);
    // Where each found line really starts and stops.
    for (const r of res) {
      if (r.hidden || r.whole || (r.state !== 'found' && r.state !== 'part')) continue;
      const f = r.line.f,
        ext = 25,
        ff = { ...f, x: f.x + f.ux * r.t, y: f.y + f.uy * r.t };
      const T = r.tr ? null : strip(full, w, h, ff, 0, f.L, 12),
        H = closeGaps(r.tr ? r.tr.hit : hits(T, ff, r.d0, r.d1), r.line.dashed ? 3.5 : 2),
        n = H.length,
        k = Math.round(3 / DS);
      let a = 0,
        b = n;
      while (a < n - k && mean(H, a, a + k) < 0.85) a++;
      while (b > a + k && mean(H, b - k, b) < 0.85) b--;
      r.short0 = a * DS;
      r.short1 = (n - b) * DS;
      r.hole = 0;
      for (let i = a, z = 0; i < b; i++) {
        z = H[i] ? 0 : z + 1;
        r.hole = Math.max(r.hole, z * DS);
      }
      if (r.tr) {
        const road = lineRoad(ff);
        r.long0 = follow(R, w, h, road, -0.5, r.tr.d[0], -1, ext, false).len;
        r.long1 = follow(R, w, h, road, f.L + 0.5, r.tr.d[n - 1], 1, ext, false).len;
        continue;
      }
      const U = strip(R, w, h, ff, -ext, f.L + ext, 12),
        G = closeGaps(hits(U, ff, r.d0, r.d1), 1),
        z = Math.round(ext / DS),
        e = z + Math.round(f.L / DS);
      const run = (from, dir) => {
        let c = 0,
          miss = 0;
        for (let i = from + dir * 4; i >= 0 && i < G.length; i += dir) {
          if (G[i]) {
            c = Math.abs(i - from);
            miss = 0;
          } else if (++miss > 4) break;
        }
        return c * DS;
      };
      r.long0 = run(z, -1);
      r.long1 = run(e, 1);
    }
    if (round.length) {
      const rest = inkMap(R, w, h, free ? 2 : 1);
      for (const r of round) if (r.now) Object.assign(r, arcExtent(fineAll, rest, r.now, r.line));
    }
    // ---- findings ----
    const out = [],
      lead =
        median([...res, ...round].filter((r) => r.state === 'found').map((r) => r.ink)) ||
        mask.level;
    // Centre and radius are only separable when enough of the circle is there.
    const wide = (r) => r.line.full || r.line.a1 - r.line.a0 > 2.6;
    const arcOff = (r) =>
      wide(r) ? Math.max(Math.hypot(r.dx, r.dy), Math.abs(r.dr)) : stray(r.line, r.dx, r.dy, r.dr);
    const arcBad = (r) => !r.hidden && (r.state !== 'found' || arcOff(r) > tol);
    const link = (id, other) => {
      const o = out.find((q) => q.id === id);
      if (o) (o.linked = o.linked || []).push(other);
    };
    const push = (o) => out.push({ why: [], ...o });
    const shiftVec = (r) => {
      const d = (r.d0 + r.d1) / 2,
        f = r.line.f;
      return [f.nx * d + f.ux * r.t, f.ny * d + f.uy * r.t];
    };
    const isShift = (r) => r.state === 'found' && Math.max(Math.abs(r.d0), Math.abs(r.d1)) > tol;
    for (const r of res) {
      const id = r.line.id,
        a = r.line;
      if (r.hidden) continue;
      if (r.state === 'none') {
        const why = [];
        let c = 0.96 - 0.9 * r.near.cov;
        if (r.faint > 0.45) {
          c -= 0.9 * (r.faint - 0.3);
          why.push('silik');
        }
        if (r.line.f.L < 8) {
          c -= 0.15;
          why.push('kisa');
        }
        push({
          kind: 'eksik',
          id,
          line: a,
          conf: c,
          why,
          mm: Math.hypot(a.x2 - a.x1, a.y2 - a.y1),
        });
      } else if (isShift(r)) {
        const mm = Math.max(Math.abs(r.d0), Math.abs(r.d1)),
          why = [];
        let c = phi((mm - tol) / sigma) * clamp(0.55 + 0.45 * ((r.cov - 0.6) / 0.35), 0.4, 1);
        if (mm - tol < 1.5 * sigma) why.push('sinirda');
        if (r.moved && mm > 5) {
          c -= 0.03 * (mm - 5);
          if (mm > 7) why.push('uzak');
        }
        if (r.cov < 0.85) why.push('kopuk');
        if (r.ink < 0.45 * lead) {
          c -= 0.2;
          why.push('silik');
        }
        r.finding = push({
          kind: 'kaymis',
          id,
          line: a,
          drawn: drawn(r.line.f, r),
          conf: c,
          why,
          mm,
          tilt: Math.abs(r.d1 - r.d0) > tol,
          vec: shiftVec(r),
        });
      }
    }
    for (const r of round) {
      if (r.hidden) continue;
      const id = r.line.id,
        why = [];
      if (r.state === 'none') {
        let c = 0.95 - 0.8 * r.near.cov;
        if (r.faint > 0.5) {
          c -= 0.9 * (r.faint - 0.35);
          why.push('silik');
        }
        push({ kind: 'eksik', id, line: r.line, conf: c, why, mm: arcLen(r.line) });
      } else if (r.state === 'found' && arcOff(r) > tol) {
        const mm = arcOff(r);
        let c =
          phi((mm - tol) / Math.hypot(sigma, 0.1)) *
          clamp(0.55 + 0.45 * ((r.cov - 0.6) / 0.35), 0.4, 1);
        if (mm - tol < 1.5 * sigma) why.push('sinirda');
        if (r.moved && mm > 5) {
          c -= 0.03 * (mm - 5);
          if (mm > 7) why.push('uzak');
        }
        if (r.cov < 0.85) why.push('kopuk');
        if (r.ink < 0.45 * lead) {
          c -= 0.2;
          why.push('silik');
        }
        push({
          kind: 'kaymis',
          id,
          line: r.line,
          drawn: r.now,
          conf: c,
          why,
          mm,
          dc: wide(r) ? Math.hypot(r.dx, r.dy) : null,
          dr: wide(r) ? r.dr : null,
          vec: [r.dx, r.dy],
        });
      }
    }
    const shifted = res.filter(isShift);
    for (const r of round) {
      if (!r.now) continue;
      const lim = Math.max(tol + 0.8, 1.8),
        L = arcLen(r.now);
      let ended = false;
      for (const end of r.line.full ? [] : [0, 1]) {
        const sh = r['short' + end],
          lo = r['long' + end],
          v = sh > lim ? -sh : lo > lim ? lo : 0;
        // The ends of a moved arc move with it.
        if (!v || (r.state === 'found' && arcOff(r) > tol && Math.abs(v) < arcOff(r) + 2.5))
          continue;
        const t = end ? r.now.a1 : r.now.a0,
          u = t + ((end ? 1 : -1) * v) / r.now.r,
          bit = ends({ ...r.now, full: false, a0: Math.min(t, u), a1: Math.max(t, u) });
        if (v > 0) eraseArc(R, w, h, bit, 0.8);
        const e = end ? [r.line.x2, r.line.y2] : [r.line.x1, r.line.y1],
          by = shifted.find(({ line: { f } }) => {
            const s = (e[0] - f.x) * f.ux + (e[1] - f.y) * f.uy;
            return (
              s > -2 && s < f.L + 2 && Math.abs((e[0] - f.x) * f.nx + (e[1] - f.y) * f.ny) < 1.5
            );
          });
        ended = true;
        if (by && Math.abs(v) < 10) {
          link(by.line.id, r.line.id);
          continue;
        }
        const mm = Math.abs(v),
          why = mm - lim < 0.9 ? ['sinirda'] : [];
        push({
          kind: v < 0 && mm > Math.max(8, 0.3 * L) ? 'eksik' : v > 10 ? 'fazla' : 'kaymis',
          part: v < 0 ? 'kisa' : 'uzun',
          id: r.line.id,
          line: r.line,
          drawn: bit,
          // Moved and short at once is more often a poor fit than two mistakes.
          conf: phi((mm - lim) / 0.6) * (arcOff(r) > tol ? 0.6 : 0.9),
          why,
          mm,
        });
      }
      if (!ended && ((r.state === 'part' && !r.line.dashed) || r.hole > 5)) {
        const why = ['kopuk'];
        if (r.faint > r.cov + 0.2) why.push('silik');
        push({
          kind: 'eksik',
          part: 'kopuk',
          id: r.line.id,
          line: r.line,
          conf: clamp(0.35 + r.hole / 40, 0.35, 0.68),
          why,
          mm: Math.max(r.hole, (1 - r.cov) * L),
        });
      }
    }
    for (const r of res) {
      if (r.hidden || r.whole || (r.state !== 'found' && r.state !== 'part')) continue;
      const f = r.line.f,
        lim = Math.max(tol + 0.8, 1.8);
      for (const end of [0, 1]) {
        const ex = end ? f.x + f.ux * f.L : f.x,
          ey = end ? f.y + f.uy * f.L : f.y;
        const sh = r['short' + end],
          lo = r['long' + end],
          v = sh > lim ? -sh : lo > lim ? lo : 0;
        if (!v) continue;
        // A neighbour that moved drags this line's end with it: that is one mistake, not two.
        const along = (q) => {
          const s = shiftVec(q);
          return (s[0] * f.ux + s[1] * f.uy) * (end ? 1 : -1);
        };
        const by = shifted.find((q) => {
          if (q === r) return false;
          const g = q.line.f,
            px = ex - g.x,
            py = ey - g.y,
            s = px * g.ux + py * g.uy,
            d = Math.abs(px * g.nx + py * g.ny);
          return d < 1.5 && s > -1.5 && s < g.L + 1.5 && Math.abs(along(q) - v) < 2;
        });
        const g = drawn(f, r),
          at = end ? [g.x2, g.y2] : [g.x1, g.y1],
          dir = end ? 1 : -1;
        const tip = [at[0] + f.ux * v * dir, at[1] + f.uy * v * dir];
        if (v > 0 && r.tr)
          follow(
            R,
            w,
            h,
            lineRoad(f, r.t),
            end ? f.L + 0.5 : -0.5,
            r.tr.d[end ? r.tr.d.length - 1 : 0],
            dir,
            25,
            true,
          );
        else if (v > 0) erase(R, w, h, at[0], at[1], tip[0], tip[1], 0.8);
        if (by) {
          link(by.line.id, r.line.id);
          continue;
        }
        // A rounded corner that is missing or misdrawn leaves the lines it joins too long or too short.
        const corner = round.find(
          (q) =>
            arcBad(q) &&
            !q.line.full &&
            Math.abs(v) < q.line.r + 3 &&
            Math.min(
              Math.hypot(q.line.x1 - ex, q.line.y1 - ey),
              Math.hypot(q.line.x2 - ex, q.line.y2 - ey),
            ) < 1.5,
        );
        if (corner) {
          link(corner.line.id, r.line.id);
          continue;
        }
        r.endHit = true;
        const mm = Math.abs(v),
          why = [],
          pale = v < 0 ? ghost(mask, w, h, { x1: at[0], y1: at[1], x2: tip[0], y2: tip[1] }) : 0;
        // The line does go on, only too lightly for the ink mask.
        if (pale > 0.5) continue;
        let c = phi((mm - lim) / 0.6) * 0.9;
        if (mm - lim < 0.9) why.push('sinirda');
        if (v < 0 && (pale > 0.25 || r.faint > r.cov + 0.2)) {
          c -= 0.25;
          why.push('silik');
        }
        const big = v < 0 && mm > Math.max(8, 0.3 * f.L);
        push({
          kind: big ? 'eksik' : v > 10 ? 'fazla' : 'kaymis',
          part: v < 0 ? 'kisa' : 'uzun',
          id: r.line.id,
          line: r.line,
          drawn: { x1: at[0], y1: at[1], x2: tip[0], y2: tip[1] },
          conf: c,
          why,
          mm,
        });
      }
      if (!r.endHit && ((r.state === 'part' && !r.line.dashed) || r.hole > 5)) {
        const why = ['kopuk'];
        if (r.faint > r.cov + 0.2) why.push('silik');
        push({
          kind: 'eksik',
          part: 'kopuk',
          id: r.line.id,
          line: r.line,
          conf: clamp(0.35 + r.hole / 40, 0.35, 0.68),
          why,
          mm: Math.max(r.hole, (1 - r.cov) * f.L),
        });
      }
    }
    for (const e of extraArcs(R, P, w, h, free)) {
      const why = [],
        rel = e.ink / lead;
      let c = 0.92;
      if (rel < 0.6) {
        c -= 0.55 * clamp((0.75 - rel) / 0.45, 0.2, 1);
        why.push('yardimci');
      }
      if (e.r < 4) {
        c -= 0.35;
        why.push('yazi');
      }
      if (e.fill < 0.92 || (!e.full && e.len < 18)) {
        c -= 0.2;
        why.push(e.fill < 0.92 ? 'kopuk' : 'kisa');
      }
      const twin = round.some(
        (q) =>
          q.now &&
          Math.hypot(q.now.cx - e.cx, q.now.cy - e.cy) < 2.5 &&
          Math.abs(q.now.r - e.r) < 2.5,
      );
      if (twin) {
        c -= 0.5;
        why.push('cift');
      }
      push({ kind: 'fazla', line: e, conf: c, why, mm: e.full ? e.r : e.len });
    }
    for (const e of extraLines(R, P, w, h, opt.minExtra, free)) {
      const why = [],
        rel = e.ink / lead;
      let c = 0.92;
      if (rel < 0.6) {
        c -= 0.55 * clamp((0.75 - rel) / 0.45, 0.2, 1);
        why.push('yardimci');
      }
      if (e.len < 12) {
        c -= 0.04 * (12 - e.len);
        why.push('kisa');
      }
      if (e.clutter > 0.3) {
        c -= 0.35;
        why.push('yazi');
      }
      if (e.fill < 0.85) {
        c -= 0.2;
        why.push('kopuk');
      }
      // Going over a line twice leaves a second trace beside it, wherever that line was drawn.
      const g = frame(e),
        beside = [
          ...lines.map((l) => l.f),
          ...res.filter((r) => r.state === 'found').map((r) => frame(drawn(r.line.f, r))),
        ].map((f) => {
          const cr = Math.abs(f.ux * g.uy - f.uy * g.ux),
            mx = (e.x1 + e.x2) / 2 - f.x,
            my = (e.y1 + e.y2) / 2 - f.y,
            s = mx * f.ux + my * f.uy;
          return cr < 0.12 && s > 0 && s < f.L ? Math.abs(mx * f.nx + my * f.ny) : 99;
        });
      const twin = Math.min(...beside);
      if (twin < 2.5) {
        c -= twin < 1.6 ? 0.6 : 0.35;
        why.push('cift');
      }
      push({
        kind: 'fazla',
        line: { x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2 },
        conf: c,
        why,
        mm: e.len,
      });
    }
    for (const r of round) if (r.state === 'found') r.d0 = r.d1 = arcOff(r);
    return { out, res: [...res, ...round], aside };
  }

  // ---------- whole paper ----------
  // ---------- 8. reading an answer off a correct drawing ----------
  // Turns the strokes of a whole drawing into clean lines, circles and arcs on round millimetres. It is a
  // draft for the teacher to correct, so it prefers leaving something out to inventing it.
  function vectorise(mask, w, h) {
    const { P, M, F, R, aside } = mask,
      T = Uint8Array.from(M),
      W = w / S,
      H = h / S;
    const grid = (v) => {
      const five = Math.round(v / 5) * 5;
      return Math.abs(v - five) < 1.1 ? five : Math.round(v);
    };
    for (const q of aside.words)
      for (let y = Math.floor(q.y0 * S); y <= q.y1 * S && y < h; y++)
        T.fill(0, y * w + Math.floor(q.x0 * S), y * w + Math.min(w, Math.ceil(q.x1 * S) + 1));
    const runs = runMap(T, w, h);
    // Long straight runs go first: no arc worth reading is that flat for that long.
    const long = extraLines(R, P, w, h, 13, false, 200).filter((l) => l.fill > 0.9);
    for (const l of long) {
      const f = frame(l),
        road = lineRoad(f, 0.8),
        tr = trace(R, w, h, road, f.L - 1.6, () => 0, 0.9);
      wipe(
        R,
        w,
        h,
        road,
        Array.from(tr.d, (d, i) => [((i + 0.5) * tr.L) / tr.d.length, d]),
        0.75,
      );
    }
    let arcs = extraArcs(R, P, w, h, true, M).map((a) => {
      const q = { ...a, cx: grid(a.cx), cy: H - grid(H - a.cy), r: Math.round(a.r * 2) / 2 };
      if (Math.abs(q.r - Math.round(q.r / 5) * 5) < 0.8 && q.r > 4) q.r = Math.round(q.r / 5) * 5;
      if (!q.full)
        for (const k of ['a0', 'a1']) {
          const t = Math.round(q[k] / (Math.PI / 2)) * (Math.PI / 2);
          q[k] = Math.abs(t - q[k]) * q.r < 3.2 ? t : q[k];
        }
      return q;
    });
    // Straight strokes, with pieces on one line joined up again.
    const bits = [...long, ...aside.level, ...extraStrokes(R, P, w, h, 1.6, 320)]
        .filter((l) => l.fill > 0.6)
        .map((l) => ({ ...l, f: frame(l) }))
        .sort((a, b) => b.len - a.len),
      used = new Set(),
      raw = [];
    for (const l of bits) {
      if (used.has(l)) continue;
      used.add(l);
      let f = l.f;
      if (l.len >= 4) {
        if (Math.abs(f.uy) < 0.09)
          f = frame({ x1: l.x1, y1: (l.y1 + l.y2) / 2, x2: l.x2, y2: (l.y1 + l.y2) / 2 });
        else if (Math.abs(f.ux) < 0.09)
          f = frame({ x1: (l.x1 + l.x2) / 2, y1: l.y1, x2: (l.x1 + l.x2) / 2, y2: l.y2 });
      }
      let lo = 0,
        hi = f.L;
      for (let again = true; again;) {
        again = false;
        for (const o of bits) {
          if (used.has(o)) continue;
          const d = [o.x1, o.x2].map((x, i) => {
            const y = i ? o.y2 : o.y1;
            return [(x - f.x) * f.ux + (y - f.y) * f.uy, (x - f.x) * f.nx + (y - f.y) * f.ny];
          });
          if (Math.max(Math.abs(d[0][1]), Math.abs(d[1][1])) > 1.5) continue;
          const a = Math.min(d[0][0], d[1][0]),
            b = Math.max(d[0][0], d[1][0]);
          if (a > hi + 4.5 || b < lo - 4.5) continue;
          // Crossing strokes leave specks; they must not stretch a line.
          used.add(o);
          lo = Math.min(lo, a);
          hi = Math.max(hi, b);
          again = true;
        }
      }
      // Solid, dashed, or two separate lines that happen to be in a row: read it off the ink itself, and
      // look past both ends, since hatching and writing may have taken a piece of the line with them.
      const room = 70,
        g = { ...f, x: f.x + f.ux * (lo - room), y: f.y + f.uy * (lo - room) },
        L = hi - lo + 2 * room,
        road = lineRoad(g),
        tr = trace(T, w, h, road, L, () => 0, 1.1),
        step = 0.125,
        N = Math.floor(L / step),
        way = Math.atan2(f.uy, f.ux),
        part = [];
      if (hi - lo < 4) continue;
      const swing = (s) => tr.d[clamp(Math.floor((s / L) * tr.d.length), 0, tr.d.length - 1)];
      const hit = (i, free) => {
        const s = (i + 0.5) * step,
          d = swing(s);
        let on = 0;
        for (let k = -3; k <= 3 && !on; k++) {
          const p = road(s, d + k / S),
            x = Math.round(p[0] * S),
            y = Math.round(p[1] * S);
          on = x >= 0 && y >= 0 && x < w && y < h && T[y * w + x];
        }
        // Beyond the stroke that was found, hatching and crossing lines are no continuation.
        return on && (free || (s > room - 1 && s < room + hi - lo + 1) || runs(...road(s, d), way));
      };
      const inside = (r) => Math.min(r[1], room + hi - lo) - Math.max(r[0], room) > 0.5;
      let DASH = false,
        core = [];
      for (const free of [true, false]) {
        part.length = 0;
        for (let i = 0, st = -1; i <= N; i++)
          if (i < N && hit(i, free)) {
            if (st < 0) st = i;
          } else if (st >= 0) {
            const q = part[part.length - 1],
              r = [st * step, i * step];
            if (q && r[0] - q[1] < 0.2) q[1] = r[1];
            else if (r[1] - r[0] > 0.5) part.push(r);
            st = -1;
          }
        core = part.filter(inside);
        const size = core.map((r) => r[1] - r[0]),
          holes = core.slice(1).map((r, i) => r[0] - core[i][1]);
        if (!free) break;
        DASH =
          holes.length > 0 &&
          median(holes) > 0.2 &&
          (core.length >= 3
            ? median(size) < 10.5 && (hi - lo) / core.length < 10.5
            : Math.max(...size) < 4.5);
        if (DASH) break;
      }
      if (!core.length) continue;
      const keep = [];
      let prev = null;
      for (const r of part) {
        // A line that merely crosses the next gap is no dash.
        if (DASH && r[1] - r[0] < 1.1 && !inside(r)) continue;
        const lim = DASH ? 4.5 : 2.2;
        if (prev && r[0] - prev[1] < lim && (!DASH || r[1] - r[0] < 14)) prev[1] = r[1];
        else keep.push((prev = r.slice()));
      }
      for (const [a, b] of keep) {
        if (!inside([a, b]) || b - a < (DASH ? 6 : 4)) continue;
        const k = (v) => clamp(Math.floor((v / L) * tr.d.length), 0, tr.d.length - 1),
          // Keep the sway out of it: the middle of each half decides where the line is.
          half = (u, v) => median(Array.from(tr.d.slice(k(u), k(v) + 1))),
          d0 = half(a, (a + b) / 2),
          d1 = half((a + b) / 2, b),
          p = road(a, d0 - (d1 - d0) / 2),
          q = road(b, d1 + (d1 - d0) / 2),
          straight = Math.abs(f.uy) < 1e-6 || Math.abs(f.ux) < 1e-6,
          m = (d0 + d1) / 2,
          e = straight ? [road(a, m), road(b, m)] : [p, q];
        const n = { x1: e[0][0], y1: e[0][1], x2: e[1][0], y2: e[1][1], dashed: DASH, len: b - a };
        raw.push({ ...n, f: frame(n) });
      }
    }
    // Same line found twice.
    const lines = [];
    for (const l of raw.sort((a, b) => b.len - a.len)) {
      const twin = lines.some((o) => {
        const f = o.f,
          side = (x, y) => Math.abs((x - f.x) * f.nx + (y - f.y) * f.ny),
          on = (x, y) => (x - o.x1) * f.ux + (y - o.y1) * f.uy;
        const s = [on(l.x1, l.y1), on(l.x2, l.y2)];
        return (
          Math.max(side(l.x1, l.y1), side(l.x2, l.y2)) < 2 &&
          Math.min(...s) > -2 &&
          Math.max(...s) < o.len + 2
        );
      });
      const lone = arcs.some((a) =>
        [0, 0.5, 1].every((t) => {
          const x = l.x1 + (l.x2 - l.x1) * t,
            y = l.y1 + (l.y2 - l.y1) * t;
          return Math.abs(Math.hypot(x - a.cx, y - a.cy) - a.r) < 1.6;
        }),
      );
      // Dashes read off the far side of a circle, or off a few stray marks.
      const chord =
        l.dashed &&
        ((Math.min(Math.abs(l.f.ux), Math.abs(l.f.uy)) > 0.09 && l.len < 14) ||
          arcs.some(
            (a) =>
              a.full &&
              [
                [l.x1, l.y1],
                [l.x2, l.y2],
              ].every(([x, y]) => Math.abs(Math.hypot(x - a.cx, y - a.cy) - a.r) < 2.5) &&
              Math.abs((a.cx - l.x1) * l.f.nx + (a.cy - l.y1) * l.f.ny) > 3,
          ));
      if (!twin && !lone && !chord) lines.push(l);
    }
    // Round positions, then let ends meet the lines and arcs they run into.
    const flat = (l) => Math.abs(l.f.uy) < 0.09,
      up = (l) => Math.abs(l.f.ux) < 0.09;
    for (const l of lines) {
      if (flat(l)) l.y1 = l.y2 = H - grid(H - (l.y1 + l.y2) / 2);
      if (up(l)) l.x1 = l.x2 = grid((l.x1 + l.x2) / 2);
    }
    // Rounded corners: two edges that stop short of where they would meet, with a quarter circle between.
    const all = Uint8Array.from(T);
    for (let i = 0; i < all.length; i++) if (F[i]) all[i] = 1;
    const bend = inkMap(all, w, h, 7),
      sharp = inkMap(T, w, h, 3),
      round = [];
    for (const a of lines)
      for (const b of lines) {
        if (!flat(a) || !up(b) || a.dashed || b.dashed) continue;
        const X = b.x1,
          Y = a.y1;
        for (const sx of [1, -1])
          for (const sy of [1, -1]) {
            const near = (u, v, c, s) => {
                const p = [(u - c) * s, (v - c) * s].sort((m, n) => m - n);
                return { a: p[0], b: p[1] };
              },
              A = near(a.x1, a.x2, X, sx),
              B = near(b.y1, b.y2, Y, sy),
              tried = [];
            if (A.a < -1 || B.a < -1 || A.a > 32 || B.a > 32) continue;
            for (let r = 3; r <= 30; r += 0.5) {
              if (A.a > r + 3 || B.a > r + 3 || A.b < r - 1 || B.b < r - 1) continue;
              const n = Math.max(8, Math.round(r * 2));
              let on = 0,
                leg = 0;
              for (let i = 0; i < n; i++) {
                const t = ((i + 0.5) / n) * (Math.PI / 2),
                  p = [X + sx * r * (1 - Math.cos(t)), Y + sy * r * (1 - Math.sin(t))];
                on +=
                  bend(...p) &&
                  (runs(...p, Math.atan2(-sy * Math.cos(t), sx * Math.sin(t))) ||
                    i < 2 ||
                    i > n - 3)
                    ? 1
                    : 0;
                const k = (i / n) * 0.45 * r;
                leg += sharp(X + sx * k, Y) + sharp(X, Y + sy * k);
              }
              if (leg < 0.9 * n) tried.push({ r, v: on / n });
            }
            const top = Math.max(0, ...tried.map((q) => q.v));
            if (top < 0.55) continue;
            // A long slanted edge across the corner is a bevel.
            const inner = (l) => {
              const f = frame(l),
                d = Math.abs((X - f.x) * f.nx + (Y - f.y) * f.ny),
                [x, y] = [f.x + (f.ux * f.L) / 2 - X, f.y + (f.uy * f.L) / 2 - Y];
              return !flat(l) && !up(l) && f.L > 16 && d < 14 && x * sx > 0 && y * sy > 0;
            };
            if (lines.some((l) => inner(l) && l.len < 60)) continue;
            const good = tried.filter((q) => q.v > top - 0.06).map((q) => q.r),
              mid = median(good),
              five = Math.round(mid / 5) * 5,
              r = five && Math.abs(five - mid) < 1.7 ? five : Math.round(mid),
              t0 = Math.atan2(-sy, 0),
              t1 = Math.atan2(0, -sx),
              turn = Math.atan2(Math.sin(t1 - t0), Math.cos(t1 - t0));
            round.push({
              v: top,
              a,
              b,
              sx,
              sy,
              r,
              arc: true,
              full: false,
              cx: X + sx * r,
              cy: Y + sy * r,
              a0: turn > 0 ? t0 : t1,
              a1: (turn > 0 ? t0 : t1) + Math.PI / 2,
            });
          }
      }
    const corner = [];
    for (const q of round.sort((a, b) => b.v - a.v)) {
      if (
        corner.some((o) => Math.hypot(o.cx - q.cx, o.cy - q.cy) < 6 || (o.a === q.a && o.b === q.b))
      )
        continue;
      corner.push(q);
      const cut = (l, k, c, s) => {
        const e = (l[k + 1] - c) * s < (l[k + 2] - c) * s ? 1 : 2;
        l[k + e] = c + s * q.r;
      };
      cut(q.a, 'x', q.b.x1, q.sx);
      cut(q.b, 'y', q.a.y1, q.sy);
    }
    // An arc that only follows edges and corners already found is no arc of its own.
    const told = (a) => {
      const pts = shapePoints(a, 0.5),
        on = ([x, y]) =>
          corner.some((c) => Math.abs(Math.hypot(x - c.cx, y - c.cy) - c.r) < 1.4) ||
          arcs.some((c) => c.full && Math.abs(Math.hypot(x - c.cx, y - c.cy) - c.r) < 1.6) ||
          lines.some((l) => {
            const f = frame(l),
              s = (x - f.x) * f.ux + (y - f.y) * f.uy;
            return s > -1 && s < f.L + 1 && Math.abs((x - f.x) * f.nx + (y - f.y) * f.ny) < 2;
          });
      return pts.filter(on).length > 0.62 * pts.length;
    };
    arcs = [...arcs.filter((a) => a.full || (a.r >= 4 && !told(a))), ...corner];
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i];
      const along = (a) =>
        [0, 0.25, 0.5, 0.75, 1].every((t) => {
          const x = l.x1 + (l.x2 - l.x1) * t,
            y = l.y1 + (l.y2 - l.y1) * t;
          return Math.abs(Math.hypot(x - a.cx, y - a.cy) - a.r) < 1.8;
        });
      if (corner.some((c) => l !== c.a && l !== c.b && along(c))) lines.splice(i, 1);
    }
    const tips = arcs.filter((a) => !a.full).flatMap((a) => [arcAt(a, a.a0), arcAt(a, a.a1)]);
    for (const l of lines)
      for (const k of [1, 2]) {
        const X = 'x' + k,
          Y = 'y' + k,
          x = l[X],
          y = l[Y];
        const tip = tips
          .map((p) => [Math.hypot(p[0] - x, p[1] - y), p])
          .sort((a, b) => a[0] - b[0])[0];
        if (flat(l)) {
          const to = lines
            .filter(
              (o) =>
                up(o) &&
                !o.dashed &&
                Math.min(o.y1, o.y2) < y + 2.5 &&
                Math.max(o.y1, o.y2) > y - 2.5,
            )
            .map((o) => o.x1)
            .sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0];
          l[X] =
            tip && tip[0] < 6.5 && Math.abs(tip[1][1] - y) < 2
              ? grid(tip[1][0])
              : Math.abs(to - x) < 2.6
                ? to
                : grid(x);
        } else if (up(l)) {
          const to = lines
            .filter(
              (o) =>
                flat(o) &&
                !o.dashed &&
                Math.min(o.x1, o.x2) < x + 2.5 &&
                Math.max(o.x1, o.x2) > x - 2.5,
            )
            .map((o) => o.y1)
            .sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0];
          l[Y] =
            tip && tip[0] < 6.5 && Math.abs(tip[1][0] - x) < 2
              ? H - grid(H - tip[1][1])
              : Math.abs(to - y) < 2.6
                ? to
                : H - grid(H - y);
        } else {
          l[X] = grid(x);
          l[Y] = H - grid(H - y);
        }
      }
    const near = (p, room) =>
      aside.words.some(
        (q) =>
          Math.hypot(Math.max(0, q.x0 - p[0], p[0] - q.x1), Math.max(0, q.y0 - p[1], p[1] - q.y1)) <
          room,
      );
    const shapes = [
      ...arcs.map((a) =>
        ends({ arc: true, full: a.full, cx: a.cx, cy: a.cy, r: a.r, a0: a.a0, a1: a.a1, type: '' }),
      ),
      ...lines
        .filter((l) => Math.hypot(l.x2 - l.x1, l.y2 - l.y1) >= 4)
        .map((l) => {
          const f = frame(l);
          const round = arcs.some((a) => {
            const s = (a.cx - f.x) * f.ux + (a.cy - f.y) * f.uy;
            return (
              Math.abs((a.cx - f.x) * f.nx + (a.cy - f.y) * f.ny) < 1.6 && s > -2 && s < f.L + 2
            );
          });
          const type = !l.dashed
            ? ''
            : near([l.x1, l.y1], 8) && near([l.x2, l.y2], 8)
              ? 'kesme'
              : round
                ? 'eksen'
                : 'kesik';
          return { x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2, type };
        }),
    ];
    // Top to bottom, left to right, in steps coarse enough to keep a view together.
    const key = (q) => Math.round((q.y1 + q.y2) / 30) * 1000 + (q.x1 + q.x2) / 2;
    delete aside.level;
    return { shapes: shapes.sort((a, b) => key(a) - key(b)), aside, W, H };
  }
  function read(img, W, H, options) {
    const t0 = Date.now(),
      opt = { ...options };
    let at = locate(img, W, H, opt.corners);
    // The sheet says how big it is; what was typed before is only where to start.
    const five = (v) =>
      Math.abs(v - Math.round(v / 5) * 5) < 1.6 ? Math.round(v / 5) * 5 : Math.round(v);
    for (let n = 0; n < 2 && at.cal; n++) {
      const z = at.cal.size,
        nw = five(z.W),
        nh = five(z.H);
      if ((at.locked && !at.off) || !(nw >= 40 && nh >= 40) || (nw === W && nh === H)) break;
      const b = locate(img, nw, nh, opt.corners || at.corners);
      if (!b.cal || b.calib.cover - b.calib.err <= at.calib.cover - at.calib.err) break;
      at = b;
      W = nw;
      H = nh;
    }
    if (!at.cal || !at.locked)
      return {
        ok: false,
        reason: at.cal ? 'kare' : 'kose',
        corners: reachable(at.corners, at.guesses, img.width, img.height),
        calib: at.calib,
        ms: Date.now() - t0,
      };
    const draft = (q) => {
      const { rec, sep } = q.cal,
        mask = pencilMask(sep.pen, rec.w, rec.h, sep.coloured),
        R = Uint8Array.from(mask.M);
      return { ...mask, R, aside: setAside(R, mask.P, rec.w, rec.h, true, true) };
    };
    let mask = draft(at);
    // Writing runs along the sheet. If nearly all of it stands on end, the sheet lies on its side.
    const lean = mask.aside.words.reduce((a, q) => {
      const x = q.x1 - q.x0,
        y = q.y1 - q.y0;
      return Math.max(x, y) > 8 && Math.max(x, y) > 1.6 * Math.min(x, y) ? a + x - y : a;
    }, 0);
    if (lean < -12 && W !== H) {
      const b = locate(img, H, W, opt.corners || null);
      if (b.cal && b.locked && !b.off) {
        at = b;
        [W, H] = [H, W];
        mask = draft(at);
      }
    }
    const { rec } = at.cal,
      { w, h } = rec,
      v = vectorise(mask, w, h),
      rgba = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      for (let c = 0; c < 3; c++) rgba[i * 4 + c] = rec.c[c][i];
      rgba[i * 4 + 3] = 255;
    }
    return {
      ok: true,
      W,
      H,
      shapes: v.shapes,
      aside: v.aside,
      corners: at.corners,
      calib: at.calib,
      rect: { w, h, rgba },
      ms: Date.now() - t0,
    };
  }

  // Corners to start the editor with: all inside the photo and far enough apart to take hold of.
  function reachable(corners, guesses, w, h) {
    const edge = 0.04 * Math.min(w, h),
      inside = (q) => q.every(([x, y]) => x >= 0 && y >= 0 && x <= w && y <= h),
      area = (q) =>
        Math.abs(
          q.reduce((s, a, i) => s + a[0] * q[(i + 1) % 4][1] - a[1] * q[(i + 1) % 4][0], 0) / 2,
        ),
      pull = (q) => q.map(([x, y]) => [clamp(x, edge, w - edge), clamp(y, edge, h - edge)]);
    const q = [corners, ...guesses].find((c) => c && inside(c)) || corners;
    const at = q && pull(q);
    if (at && area(at) > 0.15 * w * h) return at;
    const m = 0.12;
    return [
      [w * m, h * m],
      [w * (1 - m), h * m],
      [w * (1 - m), h * (1 - m)],
      [w * m, h * (1 - m)],
    ];
  }
  // Finds the ruled area and locks it to the millimetre ruling.
  function locate(img, W, H, given) {
    const manual = !!given;
    let corners = null,
      cal = null,
      calib = null,
      off = false,
      locked = false,
      score = -1e9;
    // Further guesses at the outline are tried only when the ruling does not lock at the right size.
    const guesses = manual ? [given] : detectQuads(img);
    for (let v = 0; v < guesses.length && !(locked && !off); v++) {
      let q = guesses[v];
      // A photo taken on its side: turn the corners so that long meets long.
      const d = (a, b) => Math.hypot(q[a][0] - q[b][0], q[a][1] - q[b][1]);
      if (d(0, 1) + d(2, 3) > d(1, 2) + d(3, 0) !== W > H && W !== H) q = [q[3], q[0], q[1], q[2]];
      // Corners set by hand are close already; a wide search there could only do harm.
      const start = q;
      q = refineSides(img, q, W, H, manual ? 5 : 22);
      const moved = Math.max(
        ...q.map((p, i) => Math.hypot(p[0] - start[i][0], p[1] - start[i][1])),
      );
      const mm = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) / W;
      if (!manual && moved > 10 * mm) q = refineSides(img, q, W, H, 8);
      let c = calibrate(img, q, W, H);
      if (manual && !(c.cover >= 0.7 && c.err <= 0.15)) {
        const d = calibrate(img, start, W, H);
        if (d.cover - d.err > c.cover - c.err) {
          c = d;
          q = start;
        }
      }
      const z = c.size,
        far = z.sure && (Math.abs(z.W - W) > 0.025 * W || Math.abs(z.H - H) > 0.025 * H),
        sc = c.cover - c.err - (far ? 0.5 : 0);
      if (sc <= score) continue;
      score = sc;
      cal = c;
      corners = q;
      off = far;
      calib = {
        err: c.err,
        cover: c.cover,
        coloured: c.sep.coloured,
        size: { W: Math.round(z.W), H: Math.round(z.H) },
      };
      locked = c.cover >= 0.7 && c.err <= 0.15;
    }
    return { guesses, corners, cal, calib, off, locked };
  }
  function analyze(img, tpl, options) {
    tpl = { ...tpl, lines: tpl.lines.map(ends) };
    const t0 = Date.now(),
      opt = {
        tol: 1,
        search: 10,
        minExtra: 6,
        sure: 0.7,
        hide: 0.35,
        autoRotate: true,
        free: true,
        ...options,
      };
    const { W, H } = tpl,
      warn = [];
    const manual = !!opt.corners,
      found = locate(img, W, H, opt.corners),
      { guesses, cal, calib, off, locked } = found;
    let corners = found.corners;
    const fail = (reason, extra) => ({
      ok: false,
      reason,
      corners: reachable(corners, guesses, img.width, img.height),
      ms: Date.now() - t0,
      ...extra,
    });
    if (!cal) return fail('kose');
    // Measured and entered size disagree. Corners set by hand still go through, with a warning.
    if (off && !manual && calib.cover < 0.9) return fail('boyut', { calib });
    if (!locked && !manual) return fail('kare', { calib });
    const { rec, sep } = cal,
      { w, h } = rec;
    if (!locked) warn.push('kalibrasyon');
    if (off) warn.push('boyut');
    if (!sep.coloured) warn.push('renksiz');
    corners = [
      [0, 0],
      [W, 0],
      [W, H],
      [0, H],
    ].map((p) => mapPoint(cal.m, ...p));
    const ppm = Math.hypot(corners[1][0] - corners[0][0], corners[1][1] - corners[0][1]) / W;
    calib.pxPerMm = ppm;
    if (ppm < 5) warn.push('cozunurluk');

    let mask = pencilMask(sep.pen, w, h, sep.coloured);
    const frames = tpl.lines.flatMap((l) => shapePoints(l, 1));
    let go = globalOffset(mask.M, w, h, frames);
    if (opt.autoRotate) {
      const g2 = globalOffset(Uint8Array.from(mask.M).reverse(), w, h, frames);
      if (g2.v > go.v + 0.12) {
        go = g2;
        for (const k of ['P', 'M', 'F']) mask[k].reverse();
        rec.c.forEach((c) => c.reverse());
        corners = [corners[2], corners[3], corners[0], corners[1]];
      }
    }
    // Private areas are painted over before anything is compared or shown.
    for (const m of tpl.masks)
      for (let y = Math.max(0, Math.round(m.y * S)); y < Math.min(h, (m.y + m.h) * S); y++)
        for (let x = Math.max(0, Math.round(m.x * S)); x < Math.min(w, (m.x + m.w) * S); x++) {
          const i = y * w + x;
          mask.M[i] = mask.F[i] = 0;
          mask.P[i] = 0;
          rec.c[0][i] = rec.c[1][i] = rec.c[2][i] = 40;
        }
    if (go.v < 0.25) warn.push('eslesme');
    let offset = null,
      T = { ...tpl };
    const dist = Math.hypot(go.dx, go.dy);
    if (dist > opt.tol + 0.5 && go.v > 0.6 && go.v - go.zero > 0.25 && tpl.lines.length >= 4) {
      offset = [go.dx, go.dy];
      T = {
        ...tpl,
        lines: tpl.lines.map((l) => ({
          ...l,
          x1: l.x1 + go.dx,
          x2: l.x2 + go.dx,
          y1: l.y1 + go.dy,
          y2: l.y2 + go.dy,
          ...(l.arc && { cx: l.cx + go.dx, cy: l.cy + go.dy }),
        })),
      };
    }
    const cmp = compare(mask, w, h, T, opt, calib),
      f = cmp.out;
    // Most of the answer is not where it should be: wrong way up or another question, so be sure of nothing.
    const seen = cmp.res.filter((r) => r.state && r.state !== 'none'),
      home = cmp.res.filter((r) => r.state === 'found' && !r.moved);
    if (seen.length && home.length < 0.4 * cmp.res.length && !warn.includes('eslesme'))
      warn.push('eslesme');
    const cap =
      warn.includes('kalibrasyon') || warn.includes('eslesme') || warn.includes('boyut')
        ? 0.5
        : warn.includes('renksiz')
          ? 0.85
          : 0.98;
    for (const x of f) x.conf = clamp(x.conf, 0.05, cap);
    const quiet = f.filter((x) => x.kind === 'fazla' && x.conf < opt.hide).length;
    for (let i = f.length - 1; i >= 0; i--)
      if (f[i].kind === 'fazla' && f[i].conf < opt.hide) f.splice(i, 1);
    if (offset)
      f.push({
        kind: 'yerlesim',
        conf: clamp(go.v, 0.3, cap),
        why: [],
        mm: dist,
        vec: offset,
        line: {
          x1: tpl.lines[0].x1,
          y1: tpl.lines[0].y1,
          x2: tpl.lines[0].x1 + offset[0],
          y2: tpl.lines[0].y1 + offset[1],
        },
      });
    f.sort(
      (a, b) =>
        (a.kind === 'yerlesim' ? -1 : b.kind === 'yerlesim' ? 1 : 0) ||
        Math.round((a.line.y1 + a.line.y2 - b.line.y1 - b.line.y2) / 30) ||
        a.line.x1 + a.line.x2 - b.line.x1 - b.line.x2,
    );
    f.forEach((x, i) => {
      x.no = i + 1;
      x.ask = x.conf < opt.sure;
    });
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4] = rec.c[0][i];
      rgba[i * 4 + 1] = rec.c[1][i];
      rgba[i * 4 + 2] = rec.c[2][i];
      rgba[i * 4 + 3] = 255;
    }
    return {
      ok: true,
      quiet,
      aside: cmp.aside,
      corners,
      calib,
      warn,
      offset,
      findings: f,
      S,
      rect: { w, h, rgba },
      ms: Date.now() - t0,
      lines: cmp.res.map((r) => ({
        id: r.line.id,
        state: r.hidden ? 'kapali' : r.state,
        mm: r.state === 'found' ? Math.max(Math.abs(r.d0), Math.abs(r.d1)) : null,
      })),
    };
  }

  root.TR = { analyze, read, detectQuads, S };
  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope)
    root.onmessage = (e) => {
      const { id, img, tpl, opt } = e.data;
      try {
        const r = e.data.read ? read(img, tpl.W, tpl.H, opt) : analyze(img, tpl, opt);
        root.postMessage({ id, r }, r.rect ? [r.rect.rgba.buffer] : []);
      } catch (err) {
        root.postMessage({
          id,
          r: { ok: false, reason: 'hata', detail: String(err && err.message) },
        });
      }
    };
})(typeof self !== 'undefined' ? self : globalThis);
