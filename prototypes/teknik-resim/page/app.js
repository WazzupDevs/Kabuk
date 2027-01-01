// Page logic. Photos live only in memory; localStorage keeps the answer text and measurement numbers.
{
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const num = (v, d = 1) => Number(v).toFixed(d).replace('.', ',');
  const NAME = {
    eksik: 'Eksik çizgi',
    kaymis: 'Kaymış çizgi',
    fazla: 'Fazla çizgi',
    yerlesim: 'Yerleşim kaymış',
  };
  const SHORT = { eksik: 'Eksik', kaymis: 'Kaymış', fazla: 'Fazla' };
  const WHY = {
    silik: 'orada silik bir iz var',
    kisa: 'parça kısa',
    sinirda: 'sınıra çok yakın',
    uzak: 'cevaptan uzak, başka bir parça olabilir',
    kopuk: 'yer yer kopuk',
    yardimci: 'soluk, yardımcı çizgi ya da silgi izi olabilir',
    yazi: 'yazı ya da rakam olabilir',
    cift: 'bir çizginin üstünden iki kez geçilmiş olabilir',
  };
  const WARN = {
    kalibrasyon:
      'Kareler kağıdın bir bölümünde okunamadı. Ölçülere güvenmeyin, fotoğrafı yeniden çekin.',
    boyut: 'Kareli alanın ölçüsü cevapta yazandan farklı görünüyor.',
    renksiz:
      'Kareler renksiz ya da çok soluk. Kalem ile kareyi ayırmak zorlaştığı için güven düşürüldü.',
    cozunurluk:
      'Fotoğraf düşük çözünürlüklü. Daha yakından çekilmiş bir fotoğraf daha iyi sonuç verir.',
    eslesme:
      'Çizim cevapla neredeyse hiç örtüşmüyor. Kağıt ters olabilir ya da başka bir soruya ait olabilir.',
  };
  const FAIL = {
    kose: 'Kareli alan bulunamadı. Dört köşeyi sürükleyip kareli alanın köşelerine oturtun.',
    kare: 'Köşeler bulundu ama kareler tutmadı. Dört köşeyi sürükleyip düzeltin.',
    hata: 'Bu fotoğraf işlenemedi. Köşeleri elle işaretleyip yeniden deneyin.',
  };
  const SAMPLE = {
    W: '180',
    H: '250',
    tol: '2',
    lines:
      '35 45 145 45\n145 45 145 75\n145 75 60 75\n60 75 60 110\n60 110 35 110\n35 110 35 45\n45 75 45 110 kesik\n125 45 125 75 kesik\n45 130 145 130\n145 130 145 180\n145 180 35 180\n35 180 35 140\n60 130 60 180\n60 145 145 145\n65 180 135 145\ndaire 49.5 158 5\nyay 45 140 10 180 270\nyay 102.5 45 12 0 180',
    items:
      '20 | Ön görünüş dış hatları | 9-12 17\n20 | Ön görünüş iç çizgileri | 13-15\n10 | Delik | 16\n20 | Üst görünüş dış hatları | 1-6\n10 | Üst görünüşte görünmeyen kenarlar | 7-8\n10 | Üst görünüşte yay | 18\n10 | Temizlik, fazla çizgi olmaması |',
    masks: '',
  };

  // ---------- state ----------
  const KEY = 'teknik-resim-1';
  const store = {
    get: () => {
      try {
        return JSON.parse(localStorage.getItem(KEY));
      } catch {
        return null;
      }
    },
    set: (v) => {
      try {
        localStorage.setItem(KEY, JSON.stringify(v));
      } catch {
        /* private mode */
      }
    },
  };
  const kept = store.get() || window.claude?.hot?.data?.kept || {};
  // Someone who never typed their own answer still has an earlier sample saved; give them the new one.
  const OLD_SAMPLES = [
    [
      '35 50 135 50\n135 50 135 80\n135 80 75 80\n75 80 75 105\n75 105 35 105\n35 105 35 50\n45 80 45 105 kesik\n115 50 115 80 kesik\n35 125 135 125\n135 125 135 170\n135 170 35 170\n35 170 35 125\n75 125 75 170\n75 140 135 140\n80 170 125 140',
      '20 | Ön görünüş dış hatları | 9-12\n20 | Ön görünüş iç çizgileri | 13-15\n30 | Üst görünüş dış hatları | 1-6\n10 | Üst görünüşte görünmeyen kenarlar | 7-8\n20 | Temizlik, fazla çizgi olmaması |',
    ],
    [
      '30 35 115 35\n115 35 115 55\n115 55 60 55\n60 55 60 110\n60 110 30 110\n30 110 30 35\n40 55 40 110 kesik\n95 35 95 55 kesik\n40 130 115 130\n115 130 115 170\n115 170 30 170\n30 170 30 140\n60 130 60 170\n60 145 115 145\n65 170 105 145\ndaire 47 153 8\nyay 40 140 10 180 270\nyay 87.5 35 12 0 180',
      '20 | Ön görünüş dış hatları | 9-12 17\n20 | Ön görünüş iç çizgileri | 13-15\n10 | Delik | 16\n20 | Üst görünüş dış hatları | 1-6\n10 | Üst görünüşte görünmeyen kenarlar | 7-8\n10 | Üst görünüşte yay | 18\n10 | Temizlik, fazla çizgi olmaması |',
    ],
  ];
  if (OLD_SAMPLES.some(([l, i]) => kept.form?.lines === l && kept.form.items === i))
    kept.form = null;
  let form = { ...SAMPLE, ...kept.form },
    records = kept.records || [],
    nextNo = kept.nextNo || 1,
    // Measuring means the teacher marks a paper before seeing the findings; everyday reading does not.
    blind = !!kept.blind;
  let papers = [],
    cur = null,
    zoom = 1,
    sel = null,
    pen = 'eksik',
    // The teacher's own paper, while its lines are being read and corrected.
    ans = null;
  const keep = () => store.set({ form, records, nextNo, blind });
  window.claude?.hot?.snapshot?.(() => ({ kept: { form, records, nextNo, blind } }));

  // ---------- shapes ----------
  // Points along a line, circle or arc, evenly spaced; everything that places or measures uses them.
  const spots = (l, n = 48) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      if (!l.arc) return [l.x1 + (l.x2 - l.x1) * t, l.y1 + (l.y2 - l.y1) * t];
      const a = l.a0 + (l.a1 - l.a0) * t;
      return [l.cx + l.r * Math.cos(a), l.cy + l.r * Math.sin(a)];
    });
  const path = (l) => {
    if (!l.arc) return `M${l.x1} ${l.y1}L${l.x2} ${l.y2}`;
    const at = (a) => `${l.cx + l.r * Math.cos(a)} ${l.cy + l.r * Math.sin(a)}`,
      mid = (l.a0 + l.a1) / 2;
    return `M${at(l.a0)}A${l.r} ${l.r} 0 0 1 ${at(mid)}A${l.r} ${l.r} 0 0 1 ${at(l.a1)}`;
  };
  // A place beside the shape: t along it, side 1 or -1, gap mm away.
  const beside = (l, t, side, gap) => {
    if (l.arc) {
      const a = l.a0 + (l.a1 - l.a0) * t,
        q = l.r + side * gap;
      return [l.cx + q * Math.cos(a), l.cy + q * Math.sin(a)];
    }
    const L = Math.hypot(l.x2 - l.x1, l.y2 - l.y1) || 1;
    return [
      l.x1 + (l.x2 - l.x1) * t - ((l.y2 - l.y1) / L) * side * gap,
      l.y1 + (l.y2 - l.y1) * t + ((l.x2 - l.x1) / L) * side * gap,
    ];
  };
  const noun = (l) =>
    l.axis
      ? 'eksen çizgisi'
      : l.cut
        ? 'kesme çizgisi'
        : !l.arc
          ? 'çizgi'
          : l.full
            ? 'daire'
            : 'yay';

  // ---------- answer ----------
  const range = (t) =>
    t
      .split(/[,\s]+/)
      .filter(Boolean)
      .flatMap((p) => {
        const m = p.match(/^(\d+)-(\d+)$/);
        return m
          ? Array.from({ length: Math.max(0, Math.min(200, m[2] - m[1] + 1)) }, (_, i) => +m[1] + i)
          : [+p];
      });
  function parse(f) {
    const err = [],
      W = +String(f.W).replace(',', '.'),
      H = +String(f.H).replace(',', '.'),
      tol = +String(f.tol).replace(',', '.');
    if (!(W >= 40 && W <= 420 && H >= 40 && H <= 420))
      err.push('Kareli alanın eni ve boyu 40 ile 420 mm arasında olmalı.');
    if (!(tol >= 0.3 && tol <= 5)) err.push('Kabul edilen kayma 0,3 ile 5 mm arasında olmalı.');
    const nums = (l) =>
      l
        .replace(/kesik|eksen|kesme|daire|yay/gi, '')
        .replace(/(\d),(\d)/g, '$1.$2')
        .split(/[\s;,]+/)
        .filter(Boolean)
        .map(Number);
    const lines = [],
      items = [],
      masks = [];
    f.lines
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .forEach((l, i) => {
        const n = nums(l),
          // A centre line counts by place alone; a cutting line is checked like any other.
          axis = /eksen/i.test(l),
          cut = /kesme/i.test(l),
          dashed = axis || cut || /kesik/i.test(l),
          round = /yay/i.test(l) ? 5 : /daire/i.test(l) ? 3 : 0;
        if (n.length !== (round || 4) || n.some((v) => !isFinite(v)))
          return err.push(
            `${i + 1}. satır okunamadı: ${round === 5 ? 'yay için merkez x, y, yarıçap, başlangıç ve bitiş açısı' : round ? 'daire için merkez x, y ve yarıçap' : 'çizgi için dört sayı'} gerekir.`,
          );
        if (round) {
          const [cx, cy, r] = n,
            sweep = round === 5 ? (((n[4] - n[3]) % 360) + 360) % 360 || 360 : 360,
            full = sweep === 360,
            rad = Math.PI / 180;
          if (!(r >= 2.5)) return err.push(`${i + 1}. satırda yarıçap en az 2,5 mm olmalı.`);
          // Angles are typed the usual way, counterclockwise with y up; the engine's y points down.
          const a0 = full ? 0 : -(n[3] + sweep) * rad,
            s = { id: i + 1, arc: true, full, cx, cy: H - cy, r, a0, a1: a0 + sweep * rad, dashed };
          if (spots(s).some(([x, y]) => x < -0.01 || y < -0.01 || x > W + 0.01 || y > H + 0.01))
            return err.push(`${i + 1}. satır kareli alanın dışına taşıyor.`);
          return lines.push(s);
        }
        const [x1, y1, x2, y2] = n;
        if (Math.hypot(x2 - x1, y2 - y1) < 3) return err.push(`${i + 1}. çizgi 3 mm'den kısa.`);
        if ([x1, x2].some((v) => v < 0 || v > W) || [y1, y2].some((v) => v < 0 || v > H))
          return err.push(`${i + 1}. çizgi kareli alanın dışına taşıyor.`);
        lines.push({ id: i + 1, x1, y1: H - y1, x2, y2: H - y2, dashed, axis, cut });
      });
    const lineErr = err.length > 0;
    if (!lines.length) err.push('En az bir çizgi, daire ya da yay girin.');
    f.items
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .forEach((l, i) => {
        const p = l.split('|').map((s) => s.trim());
        if (p.length < 2) return err.push(`${i + 1}. madde okunamadı: puan | madde | çizgiler.`);
        const ids = range(p[2] || '');
        if (ids.some((v) => !lines.some((q) => q.id === v)))
          return err.push(`${i + 1}. maddede olmayan bir satır numarası var.`);
        items.push({ points: p[0], text: p[1], ids });
      });
    f.masks
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .forEach((l, i) => {
        const n = nums(l);
        if (n.length !== 4 || n.some((v) => !isFinite(v)))
          return err.push(`${i + 1}. kapatma alanı okunamadı.`);
        masks.push({ x: n[0], y: H - n[1] - n[3], w: n[2], h: n[3] });
      });
    return { err, lineErr, tpl: { W, H, tol, lines, items, masks } };
  }
  let tpl = parse(form).tpl;
  if (parse(form).err.length) tpl = parse((form = { ...SAMPLE })).tpl;
  const FIELDS = ['W', 'H', 'tol', 'lines', 'items', 'masks'];
  const readForm = () => Object.fromEntries(FIELDS.map((k) => [k, $(k).value]));
  const fillForm = (f) => FIELDS.forEach((k) => ($(k).value = f[k]));
  const editor = answerEditor({
    $,
    get: readForm,
    set: (f) => {
      fillForm({ ...readForm(), ...f });
      preview();
    },
    parse,
    path,
    spots,
    beside,
  });
  function preview() {
    const { err, tpl: t } = parse(readForm());
    $('tplErr').textContent = err.slice(0, 3).join(' ');
    $('apply').disabled = $('ansSave').disabled = err.length > 0;
    if (!(t.W >= 40 && t.H >= 40 && t.W <= 420 && t.H <= 420)) return;
    editor.render(t);
  }

  // ---------- engine ----------
  let worker = null,
    seq = 0;
  const wait = new Map();
  try {
    worker = new Worker('core.js');
    worker.onmessage = (e) => {
      wait.get(e.data.id)?.(e.data.r);
      wait.delete(e.data.id);
    };
    worker.onerror = () => {
      worker = null;
      wait.forEach((f) => f(null));
      wait.clear();
    };
  } catch {
    worker = null;
  }
  const inline = (img, opt, read) =>
    new Promise((ok) =>
      setTimeout(() => {
        try {
          ok(read ? TR.read(img, read.W, read.H, opt) : TR.analyze(img, tpl, opt));
        } catch (e) {
          ok({ ok: false, reason: 'hata' });
        }
      }, 30),
    );
  async function analyze(img, opt, read) {
    if (worker) {
      const r = await new Promise((ok) => {
        const id = ++seq;
        wait.set(id, ok);
        worker.postMessage({
          id,
          img: { data: img.data, width: img.width, height: img.height },
          tpl: read || tpl,
          read: !!read,
          opt,
        });
      });
      if (r) return r;
    }
    return inline(img, opt, read);
  }
  const pixels = (p) => {
    const c = p.photo;
    return c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
  };
  async function load(blob) {
    let src;
    try {
      src = await createImageBitmap(blob);
    } catch {
      src = await new Promise((ok, no) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = no;
        i.src = URL.createObjectURL(blob);
      });
    }
    const k = Math.min(1, 2600 / Math.max(src.width, src.height)),
      c = document.createElement('canvas');
    c.width = Math.round(src.width * k);
    c.height = Math.round(src.height * k);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    src.close?.();
    return c;
  }
  let chain = Promise.resolve();
  const run = (p, opt = {}) =>
    (chain = chain
      .then(async () => {
        if (!papers.includes(p)) return;
        p.state = 'calisiyor';
        draw();
        const r = await analyze(pixels(p), { tol: tpl.tol, ...opt });
        p.ms = (p.ms || 0) + (r.ms || 0);
        p.r = r;
        p.state = r.ok ? 'hazir' : 'kose';
        if (r.ok) {
          p.corners = r.corners;
          r.findings.forEach((f) => (f.verdict = null));
          p.bitmap = document.createElement('canvas');
          p.bitmap.width = r.rect.w;
          p.bitmap.height = r.rect.h;
          p.bitmap
            .getContext('2d')
            .putImageData(new ImageData(r.rect.rgba, r.rect.w, r.rect.h), 0, 0);
          r.rect.rgba = null;
          if (p.shown) match(p);
        } else p.handles = (r.corners || guess(p)).map((c) => c.slice());
        draw();
      })
      .catch(() => {
        p.state = 'kose';
        p.r = { ok: false, reason: 'hata' };
        p.handles = guess(p);
        draw();
      }));
  const guess = (p) => {
    const { width: w, height: h } = p.photo;
    return [
      [0.15, 0.2],
      [0.85, 0.2],
      [0.85, 0.9],
      [0.15, 0.9],
    ].map(([x, y]) => [x * w, y * h]);
  };
  const add = (photo, sample) => {
    const p = {
      no: sample ? 0 : nextNo++,
      sample,
      photo,
      state: 'sirada',
      marks: [],
      free: !sample && !blind,
      shown: sample || !blind,
      spent: 0,
      t0: 0,
    };
    papers.push(p);
    keep();
    run(p);
    return p;
  };

  // ---------- blind measurement ----------
  const lineGap = (l, x, y) => Math.min(...spots(l, 90).map((p) => Math.hypot(p[0] - x, p[1] - y)));
  const gap = (f, m) =>
    Math.min(lineGap(f.line, m.x, m.y), f.drawn ? lineGap(f.drawn, m.x, m.y) : 99);
  function match(p) {
    p.marks.forEach((m) => (m.f = null));
    const all = p.r.findings
      .flatMap((f) => p.marks.map((m) => ({ f, m, d: gap(f, m) + (f.kind === m.kind ? 0 : 4) })))
      .filter((o) => o.d < 9)
      .sort((a, b) => a.d - b.d);
    for (const o of all)
      if (!o.m.f && !o.f.pair) {
        o.m.f = o.f;
        o.f.pair = o.m;
        o.f.verdict = 'dogru';
      }
  }
  function judge(p, f, v) {
    if (f.pair) {
      f.pair.f = null;
      f.pair = null;
    }
    f.verdict = f.verdict === v ? null : v;
    if (f.verdict === 'dogru') {
      const m = p.marks
        .filter((q) => !q.f)
        .map((q) => [gap(f, q), q])
        .sort((a, b) => a[0] - b[0])[0];
      if (m && m[0] < 25) {
        m[1].f = f;
        f.pair = m[1];
      }
    }
    draw();
  }
  const clock = (p) => {
    if (p.t0) {
      p.spent += Math.min(600000, Date.now() - p.t0);
      p.t0 = 0;
    }
  };
  function finish(p) {
    clock(p);
    const F = p.r.findings;
    p.done = true;
    records = records
      .filter((r) => r.no !== p.no)
      .concat({
        no: p.no,
        errors: p.marks.length,
        found: p.marks.filter((m) => m.f).length,
        foundAsk: p.marks.filter((m) => m.f?.ask).length,
        wrong: F.filter((f) => f.verdict === 'yanlis').length,
        wrongAsk: F.filter((f) => f.verdict === 'yanlis' && f.ask).length,
        extra: F.filter((f) => f.verdict === 'dogru' && !f.pair).length,
        manual: !!p.manual,
        ms: p.ms,
        spent: p.spent,
      })
      .sort((a, b) => a.no - b.no);
    keep();
    draw();
  }
  const unread = (p) => {
    clock(p);
    p.done = true;
    records = records
      .filter((r) => r.no !== p.no)
      .concat({ no: p.no, failed: true, ms: p.ms, spent: p.spent })
      .sort((a, b) => a.no - b.no);
    keep();
    draw();
  };

  // ---------- paper view ----------
  function overlay(p) {
    const { W, H } = tpl,
      k = $('sheet').clientWidth / W || 2,
      r = 14 / k,
      out = [],
      put = [];
    const seg = (l, c, w, x = '') =>
      `<path d="${path(l)}" fill="none" stroke="${c}" stroke-width="${w / k}" stroke-linecap="round" ${x}/>`;
    const col = (kind) =>
      getComputedStyle(document.documentElement)
        .getPropertyValue('--' + kind)
        .trim();
    if (p.shown)
      for (const f of p.r.findings) {
        const c = col(f.kind),
          on = sel === f,
          w = on ? 6 : 3.5,
          dash = `stroke-dasharray="${7 / k} ${6 / k}"`,
          d = f.drawn || f.line;
        if (f.kind === 'eksik') out.push(seg(f.part === 'kisa' ? f.drawn : f.line, c, w, dash));
        else if (f.kind === 'fazla') out.push(seg(f.part ? f.drawn : f.line, c, w));
        else if (f.kind === 'yerlesim') out.push(seg(f.line, c, w, 'marker-end="url(#ar)"'));
        else if (f.part) out.push(seg(f.drawn, c, w));
        else {
          out.push(seg(f.line, c, 2, dash), seg(f.drawn, c, w));
          const [x, y] = f.line.arc ? [f.line.cx, f.line.cy] : beside(f.line, 0.5, 1, 0);
          if (Math.hypot(...f.vec) > 2)
            out.push(
              seg(
                { x1: x, y1: y, x2: x + f.vec[0], y2: y + f.vec[1] },
                c,
                2,
                'marker-end="url(#ar)"',
              ),
            );
        }
        let best = null;
        for (const t of [0.5, 0.3, 0.7, 0.15, 0.85])
          for (const s of [1, -1]) {
            const b = beside(d, t, s, r * 1.5),
              x = Math.max(r, Math.min(W - r, b[0])),
              y = Math.max(r, Math.min(H - r, b[1]));
            const g = Math.min(99, ...put.map((q) => Math.hypot(q[0] - x, q[1] - y)));
            if (!best || g > best[2] + r * 0.5) best = [x, y, g];
            if (best[2] > 2.3 * r) break;
          }
        put.push(best);
        out.push(
          `<g data-f="${f.no}" style="cursor:pointer"><circle cx="${best[0]}" cy="${best[1]}" r="${r * (on ? 1.25 : 1)}" fill="${c}" stroke="${f.ask ? '#ffd84a' : '#fff'}" stroke-width="${(f.ask ? 4 : 2) / k}"/><text x="${best[0]}" y="${best[1]}" fill="#fff" font-size="${17 / k}" font-weight="700" text-anchor="middle" dominant-baseline="central">${f.no}</text></g>`,
        );
      }
    p.marks.forEach((m, i) => {
      if (p.shown && m.f) return;
      const q = 8 / k;
      out.push(
        `<g stroke="${col(m.kind)}" stroke-width="${4 / k}" stroke-linecap="round"><path d="M${m.x - q} ${m.y - q}L${m.x + q} ${m.y + q}M${m.x + q} ${m.y - q}L${m.x - q} ${m.y + q}"/></g><text x="${m.x + q * 1.5}" y="${m.y}" font-size="${16 / k}" font-weight="700" fill="${col(m.kind)}" stroke="#fff" stroke-width="${4 / k}" paint-order="stroke" dominant-baseline="central">Ö${i + 1}</text>`,
      );
    });
    const s = $('ov');
    s.setAttribute('viewBox', `0 0 ${W} ${H}`);
    s.innerHTML = `<defs><marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="${col('kaymis')}"/></marker></defs>${out.join('')}`;
  }
  function describe(f) {
    const name = noun(f.line),
      no = f.id ? `${f.id}. ${name}` : '',
      mm = `${num(f.mm)} mm`;
    if (f.kind === 'yerlesim')
      return `Bütün çizim ${num(Math.abs(f.vec[0]), 0)} mm ${f.vec[0] < 0 ? 'sola' : 'sağa'}, ${num(Math.abs(f.vec[1]), 0)} mm ${f.vec[1] < 0 ? 'yukarı' : 'aşağı'} kaymış. Diğer bulgular bu kayma çıkarılarak hesaplandı.`;
    const linked = f.linked
      ? ` Bağlı olduğu ${[...new Set(f.linked)].join(', ')} numaralı parçanın ucu da bundan etkilenmiş, ayrıca sayılmadı.`
      : '';
    if (f.part === 'kisa') return `${no} bir ucundan ${mm} kısa.${linked}`;
    if (f.part === 'uzun') return `${no} bir ucundan ${mm} fazla uzamış.${linked}`;
    if (f.part === 'kopuk') return `${no} yer yer çizilmemiş, toplam yaklaşık ${mm}.${linked}`;
    if (f.kind === 'eksik')
      return `${no} kağıtta bulunamadı (${f.line.full ? `yarıçapı ${num(f.line.r)}` : `${num(f.mm, 0)}`} mm${f.line.full ? '' : ' uzunluğunda'}).${linked}`;
    if (f.kind === 'fazla')
      return f.line.full
        ? `Cevapta olmayan daire, yarıçapı ${mm}.`
        : `Cevapta olmayan ${num(f.mm, 0)} mm uzunluğunda ${name}.`;
    if (f.dc != null) {
      const parts = [];
      if (f.dc > tpl.tol) parts.push(`merkezi ${num(f.dc)} mm kaymış`);
      if (Math.abs(f.dr) > tpl.tol)
        parts.push(`yarıçapı ${num(Math.abs(f.dr))} mm ${f.dr > 0 ? 'büyük' : 'küçük'}`);
      return `${f.id}. ${name}: ${parts.join(', ') || `${mm} kaymış`}.${linked}`;
    }
    return `${no} ${mm} kaymış${f.tilt ? ', açısı da farklı' : ''}.${linked}`;
  }
  const title = (f) =>
    f.kind === 'yerlesim'
      ? NAME.yerlesim
      : f.dc != null && f.dc <= tpl.tol
        ? `Yarıçapı farklı ${noun(f.line)}`
        : NAME[f.kind].replace('çizgi', noun(f.line));
  function card(p, f) {
    const c = Math.round(f.conf * 100),
      why = f.why.map((w) => WHY[w]).filter(Boolean);
    return `<li class="${sel === f ? 'sel' : ''}"><button class="f" data-pick="${f.no}"><span class="no" style="background:var(--${f.kind})">${f.no}</span><span><b style="color:var(--t-${f.kind})">${title(f)}</b><span>${esc(describe(f))}</span>
      <span class="conf"><span class="bar"><i style="width:${c}%"></i></span>Güven ${c} / 100</span>${why.length ? `<span class="soft">Çünkü ${esc(why.join('; '))}.</span>` : ''}${f.ask ? '<span class="ask">Öğretmen baksın</span>' : ''}</span></button>
      ${p.sample || p.free ? '' : `<div class="verdict"><button data-j="dogru" data-n="${f.no}" aria-pressed="${f.verdict === 'dogru'}">Gerçek hata</button><button data-j="yanlis" data-n="${f.no}" aria-pressed="${f.verdict === 'yanlis'}">Yanlış uyarı</button>${f.pair ? '<span class="soft">Sizin işaretinizle eşleşti</span>' : ''}</div>`}</li>`;
  }
  const marksList = (p, free) =>
    p.marks
      .map((m, i) =>
        free && m.f
          ? ''
          : `<li class="row" style="margin:6px 0"><span>Ö${i + 1} ${SHORT[m.kind]}</span><button data-del="${i}">Sil</button></li>`,
      )
      .join('');
  const pens = () =>
    `<div class="row" role="group" aria-label="İşaret türü">${Object.keys(SHORT)
      .map((k) => `<button data-pen="${k}" aria-pressed="${pen === k}">${SHORT[k]}</button>`)
      .join('')}</div>`;
  function side(p) {
    if (p.state !== 'hazir') return '';
    const r = p.r,
      F = r.findings;
    const s = r.calib.size;
    const warn = r.warn
      .map(
        (w) =>
          `<p class="msg">${w === 'boyut' ? `${WARN.boyut} Ölçülen yaklaşık ${s.W} x ${s.H} mm, cevapta ${tpl.W} x ${tpl.H} mm yazıyor. Köşeleri ve boyutu kontrol edin.` : WARN[w]}</p>`,
      )
      .join('');
    const a = r.aside || {},
      kept = [
        a.tarama && `${a.tarama} taralı bölge`,
        a.olcu && `${a.olcu} ölçü çizgisi`,
        a.yazi && `${a.yazi} yazı parçası`,
      ].filter(Boolean);
    if (!p.shown)
      return `${warn}<h2>Önce siz işaretleyin</h2><p>Hata türünü seçin, sonra kağıtta hatanın üstüne dokunun. Aracın bulduklarını bitince göreceksiniz; böylece ölçüm sizi etkilemez.</p>${pens()}<ul>${marksList(p)}</ul>
      <div class="row"><button class="go" data-a="show">Bitti, aracın sonucunu göster</button><button data-a="skip">Ölçüme katma, hemen göster</button></div>`;
    const waitN = F.filter((f) => !f.verdict).length,
      free = p.marks.filter((m) => !m.f).length;
    const items = tpl.items
      .map((it) => {
        const hit = F.filter(
          (f) =>
            (f.id && it.ids.includes(f.id)) || (!it.ids.length && (!f.id || f.kind === 'fazla')),
        );
        return `<tr><td>${esc(it.text)}</td><td>${esc(it.points)}</td><td>${hit.length ? `Bulgu ${hit.map((f) => f.no).join(', ')}${hit.every((f) => f.ask) ? ', öğretmen baksın' : ''}` : 'Hata görünmüyor'}</td></tr>`;
      })
      .join('');
    return `${p.sample ? '<p class="soft">Bu, bilgisayarda üretilmiş örnek bir kağıttır; ölçüme girmez.</p>' : ''}${warn}
      <h2>${F.length ? `${F.length} bulgu` : 'Hata bulunmadı'}</h2><ol id="finds">${F.map((f) => card(p, f)).join('')}</ol>
      ${kept.length ? `<p class="soft" style="margin-top:10px">Fazla çizgi sayılmayanlar: yaklaşık ${kept.join(', ')}.</p>` : ''}
      ${r.quiet ? `<p class="soft" style="margin-top:10px">${r.quiet} çok soluk iz listeye alınmadı.</p>` : ''}
      ${
        p.sample || p.free
          ? ''
          : `<h2 style="margin-top:20px">Aracın kaçırdıkları</h2><p class="soft">${free ? '' : 'Yok. '}Unuttuğunuz bir hata varsa türünü seçip kağıda dokunun.</p>${pens()}<ul>${marksList(p, true)}</ul>
      <div class="row"><button class="go" data-a="done" ${waitN ? 'disabled' : ''}>${p.done ? 'Ölçümü güncelle' : 'Ölçüme ekle'}</button><span class="soft">${waitN ? `${waitN} bulgu için kararınız bekleniyor.` : p.done ? 'Ölçüme eklendi.' : ''}</span></div>`
      }
      ${items ? `<h2 style="margin-top:20px">Puanlama maddeleri</h2><table><thead><tr><th>Madde</th><th>Puan</th><th>Öneri</th></tr></thead><tbody>${items}</tbody></table><p class="soft" style="margin-top:8px">Bunlar öneridir. Araç not vermez, puanı siz verirsiniz.</p>` : ''}
      ${papers.indexOf(p) < papers.length - 1 ? '<div class="row"><button class="go" data-a="next">Sonraki kağıt</button></div>' : ''}
      <p class="soft">Ölçek hatası yaklaşık ${num(Math.max(0.05, r.calib.err), 2)} mm. İşlem ${num(p.ms / 1000)} saniye sürdü, cihazınızda yapıldı.</p>`;
  }
  function draw() {
    const p = cur;
    $('papers').innerHTML = papers
      .map(
        (q, i) =>
          `<button data-p="${i}" aria-pressed="${q === p}">${q.sample ? 'Örnek' : `Kağıt ${q.no}`}${q.state === 'calisiyor' ? ', çözülüyor' : q.state === 'sirada' ? ', sırada' : q.state === 'kose' ? ', köşe gerek' : q.done ? ', tamam' : q.shown && q.r?.findings ? `, ${q.r.findings.length} bulgu` : ''}</button>`,
      )
      .join('');
    if (!p) return;
    const corner = p.state === 'kose' || p.editing;
    $('cornerPane').hidden = !corner;
    $('sheetPane').hidden = corner || p.state !== 'hazir';
    $('note').hidden = corner || p.state === 'hazir';
    $('note').textContent =
      'Kağıt düzleştiriliyor ve çizgiler aranıyor. Telefonda birkaç saniye sürebilir.';
    if (corner) {
      const s = p.r?.calib?.size;
      $('cornerMsg').textContent = p.editing
        ? 'Dört köşeyi sürükleyip kareli alanın köşelerine oturtun.'
        : p.r.reason === 'boyut'
          ? `Kareli alan yaklaşık ${s.W} x ${s.H} mm ölçüldü, cevapta ${tpl.W} x ${tpl.H} mm yazıyor. Boyutu cevap sekmesinden düzeltin ya da köşeleri elle oturtun.`
          : FAIL[p.r.reason] || FAIL.hata;
      $('cornerCancel').textContent = p.editing ? 'Vazgeç' : 'Okunamadı diye ölçüme yaz';
      $('cornerCancel').hidden = !p.editing && (p.sample || p.free);
      drawCorners();
      $('side').innerHTML = '';
      return;
    }
    if (!p.t0 && !p.sample && !p.done && p.state === 'hazir') p.t0 = Date.now();
    if (p.state === 'hazir') {
      const c = $('cv');
      if (c.src !== p.bitmap) {
        c.width = p.bitmap.width;
        c.height = p.bitmap.height;
        c.getContext('2d').drawImage(p.bitmap, 0, 0);
        c.src = p.bitmap;
      }
      $('sheet').style.width = `${zoom * 100}%`;
      overlay(p);
    }
    $('side').innerHTML = side(p);
  }
  const open = (p) => {
    if (cur && cur !== p) clock(cur);
    cur = p;
    sel = null;
    draw();
  };
  function pick(no, scroll) {
    const f = cur.r.findings.find((x) => x.no === no);
    sel = sel === f ? null : f;
    draw();
    if (!sel) return;
    if (scroll) document.querySelector(`[data-pick="${no}"]`)?.scrollIntoView({ block: 'nearest' });
    else {
      const v = $('view'),
        k = $('sheet').clientWidth / tpl.W,
        d = f.drawn || f.line;
      v.scrollTo({
        left: ((d.x1 + d.x2) / 2) * k - v.clientWidth / 2,
        top: ((d.y1 + d.y2) / 2) * k - v.clientHeight / 2,
      });
      if (innerWidth < 900) v.scrollIntoView({ block: 'start' });
    }
  }
  $('papers').onclick = (e) => {
    const b = e.target.closest('[data-p]');
    if (b) open(papers[+b.dataset.p]);
  };
  $('side').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset,
      p = cur;
    if (d.pick) pick(+d.pick);
    else if (d.j)
      judge(
        p,
        p.r.findings.find((f) => f.no === +d.n),
        d.j,
      );
    else if (d.pen) {
      pen = d.pen;
      draw();
    } else if (d.del) {
      const m = p.marks.splice(+d.del, 1)[0];
      if (m.f) {
        m.f.pair = null;
        m.f.verdict = null;
      }
      draw();
    } else if (d.a === 'show') {
      p.shown = true;
      match(p);
      draw();
      $('view').scrollIntoView({ block: 'nearest' });
    } else if (d.a === 'next') {
      open(papers[papers.indexOf(p) + 1]);
      $('papers').scrollIntoView({ block: 'nearest' });
      return;
    } else if (d.a === 'skip') {
      p.shown = true;
      p.free = true;
      p.marks = [];
      draw();
    } else if (d.a === 'done') finish(p);
  };
  $('sheet').onclick = (e) => {
    const p = cur,
      g = e.target.closest('[data-f]');
    if (g) return pick(+g.dataset.f, true);
    if (p.sample || p.free) return;
    const b = $('sheet').getBoundingClientRect();
    p.marks.push({
      kind: pen,
      x: ((e.clientX - b.left) / b.width) * tpl.W,
      y: ((e.clientY - b.top) / b.height) * tpl.H,
    });
    draw();
  };
  const setZoom = (z) => {
    const v = $('view'),
      a = (v.scrollLeft + v.clientWidth / 2) / v.scrollWidth,
      b = (v.scrollTop + v.clientHeight / 2) / v.scrollHeight;
    zoom = Math.max(1, Math.min(5, z));
    draw();
    v.scrollTo(a * v.scrollWidth - v.clientWidth / 2, b * v.scrollHeight - v.clientHeight / 2);
  };
  $('zi').onclick = () => setZoom(zoom * 1.5);
  $('zo').onclick = () => setZoom(zoom / 1.5);
  const redo = (p, corners, autoRotate = false) => {
    p.manual = true;
    p.editing = false;
    p.marks = [];
    p.done = false;
    p.shown = p.sample || p.free;
    run(p, { corners, autoRotate });
  };
  $('turn').onclick = () => {
    const c = cur.corners;
    redo(cur, [c[2], c[3], c[0], c[1]]);
  };
  $('fix').onclick = () => {
    cur.editing = true;
    const { width: w, height: h } = cur.photo;
    cur.handles = cur.corners.map(([x, y]) => [
      Math.max(0, Math.min(w - 1, x)),
      Math.max(0, Math.min(h - 1, y)),
    ]);
    draw();
  };

  // ---------- corners by hand ----------
  // The same pane serves a student's paper and the teacher's own one.
  const subject = () => (ans?.state === 'kose' && !$('v-cevap').hidden ? ans : cur);
  let hold = -1;
  function drawCorners(at) {
    const p = subject(),
      src = p.photo,
      box = $('cornerBox'),
      c = $('cornerCanvas'),
      dpr = Math.min(2, devicePixelRatio || 1);
    c.width = box.clientWidth * dpr;
    c.height = (c.width * src.height) / src.width;
    const g = c.getContext('2d'),
      k = c.width / src.width;
    if (!p.tiny) {
      p.tiny = document.createElement('canvas');
      p.tiny.width = 150;
      p.tiny.height = Math.round((150 * src.height) / src.width);
      const t = p.tiny.getContext('2d');
      t.imageSmoothingQuality = 'high';
      t.drawImage(src, 0, 0, 150, p.tiny.height);
    }
    g.drawImage(p.tiny, 0, 0, c.width, c.height);
    const h = p.handles.map((q) => [q[0] * k, q[1] * k]);
    g.lineWidth = 3 * dpr;
    g.strokeStyle = '#d0112b';
    g.beginPath();
    h.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
    g.closePath();
    g.stroke();
    h.forEach((q) => {
      g.beginPath();
      g.arc(q[0], q[1], 14 * dpr, 0, 7);
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.fill();
      g.stroke();
    });
    const lp = $('loupe');
    lp.hidden = hold < 0;
    if (hold >= 0) {
      const [x, y] = p.handles[hold],
        R = src.width / 26,
        l = lp.getContext('2d');
      l.fillStyle = '#282828';
      l.fillRect(0, 0, 264, 264);
      l.drawImage(src, x - R, y - R, 2 * R, 2 * R, 0, 0, 264, 264);
      l.strokeStyle = '#d0112b';
      l.lineWidth = 3;
      l.beginPath();
      l.moveTo(132, 90);
      l.lineTo(132, 174);
      l.moveTo(90, 132);
      l.lineTo(174, 132);
      l.stroke();
      lp.style.left = x / src.width < 0.5 ? 'calc(100% - 140px)' : '8px';
      lp.style.top = y / src.height < 0.5 ? 'calc(100% - 140px)' : '8px';
    }
  }
  const where = (e) => {
    const b = $('cornerCanvas').getBoundingClientRect(),
      s = subject().photo;
    return [
      Math.max(0, Math.min(s.width - 1, ((e.clientX - b.left) / b.width) * s.width)),
      Math.max(0, Math.min(s.height - 1, ((e.clientY - b.top) / b.height) * s.height)),
    ];
  };
  let grab = [0, 0];
  $('cornerBox').onpointerdown = (e) => {
    const q = where(e),
      cur = subject(),
      d = cur.handles.map((h) => Math.hypot(h[0] - q[0], h[1] - q[1]));
    hold = d.indexOf(Math.min(...d));
    grab = [cur.handles[hold][0] - q[0], cur.handles[hold][1] - q[1]];
    if (d[hold] > cur.photo.width / 6) {
      hold = -1;
      return;
    }
    $('cornerBox').setPointerCapture(e.pointerId);
    drawCorners();
  };
  $('cornerBox').onpointermove = (e) => {
    if (hold < 0) return;
    const q = where(e),
      cur = subject();
    cur.handles[hold] = [
      Math.max(0, Math.min(cur.photo.width - 1, q[0] + grab[0])),
      Math.max(0, Math.min(cur.photo.height - 1, q[1] + grab[1])),
    ];
    drawCorners();
  };
  $('cornerBox').onpointerup = $('cornerBox').onpointercancel = () => {
    hold = -1;
    drawCorners();
  };
  $('cornerGo').onclick = () => {
    const p = subject(),
      corners = p.handles.map((h) => h.slice());
    if (p === ans) readAnswer({ corners });
    else redo(p, corners, !p.editing);
  };
  $('cornerCancel').onclick = () => {
    if (subject() === ans) {
      ans = ans.kept || null;
      return showAnswer('');
    }
    if (cur.editing) {
      cur.editing = false;
      draw();
    } else unread(cur);
  };

  // ---------- answer from the teacher's own paper ----------
  // The sheet and its drawing live in memory only; what is kept is the text the teacher approves.
  function showAnswer(msg) {
    const corner = ans?.state === 'kose';
    $(corner ? 'ansCorner' : 'cornerHome').prepend($('cornerPane'));
    $('ansNote').hidden = !msg;
    $('ansNote').textContent = msg;
    $('ansEdit').hidden = corner || ans?.state === 'calisiyor';
    $('ansFix').hidden = ans?.state !== 'hazir';
    $('ansFile').disabled = ans?.state === 'calisiyor';
    if (corner) {
      $('cornerPane').hidden = false;
      $('cornerMsg').textContent = ans.why;
      $('cornerCancel').hidden = false;
      $('cornerCancel').textContent = 'Vazgeç';
      drawCorners();
    } else if (!$('v-cevap').hidden) preview();
  }
  async function readAnswer(opt = {}) {
    const p = ans,
      f = readForm(),
      size = (v, d) => {
        const n = +String(v).replace(',', '.');
        return n >= 40 && n <= 420 ? n : d;
      };
    p.state = 'calisiyor';
    showAnswer('Çizgiler çıkarılıyor. Telefonda yarım dakika sürebilir.');
    let r = null;
    try {
      r = await analyze(pixels(p), opt, { W: size(f.W, 270), H: size(f.H, 190) });
    } catch {
      /* handled below */
    }
    if (ans !== p) return;
    if (!r?.ok) {
      p.state = 'kose';
      p.handles = (r?.corners || guess(p)).map((c) => c.slice());
      p.why = FAIL[r?.reason] || FAIL.hata;
      return showAnswer('');
    }
    p.state = 'hazir';
    p.corners = r.corners;
    const c = document.createElement('canvas');
    c.width = r.rect.w;
    c.height = r.rect.h;
    c.getContext('2d').putImageData(new ImageData(r.rect.rgba, r.rect.w, r.rect.h), 0, 0);
    const list = editor.load(r, c),
      now = readForm(),
      own = now.items.trim() && now.items !== SAMPLE.items,
      // Row numbers belong to the old drawing.
      bare = own
        ? now.items
            .split('\n')
            .map(
              (l) => l.split('|').slice(0, 2).join('|').trimEnd() + (l.includes('|') ? ' |' : ''),
            )
            .join('\n')
        : '';
    fillForm({
      ...now,
      W: String(r.W),
      H: String(r.H),
      lines: list.join('\n'),
      items: bare,
    });
    const round = list.filter((l) => /daire|yay/.test(l)).length;
    showAnswer(
      `${list.length - round} çizgi, ${round} daire ve yay çıkarıldı. Yanlış olana dokunup silin, eksik olanı ekleyin. Kağıt yan ya da ters duruyorsa Çevir düğmesine basın.${own ? ' Puanlama maddelerindeki satır numaraları silindi, yeni numaralarla yeniden yazın.' : ''} Bitince kaydedin.`,
    );
  }
  $('ansFile').onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const photo = await load(f);
      ans = { photo, state: 'calisiyor' };
      readAnswer();
    } catch {
      $('ansNote').hidden = false;
      $('ansNote').textContent = 'Fotoğraf açılamadı. JPEG ya da PNG olarak yeniden deneyin.';
    }
  };
  $('ansFix').onclick = () => {
    const { width: w, height: h } = ans.photo;
    ans = {
      photo: ans.photo,
      kept: ans,
      state: 'kose',
      why: 'Dört köşeyi sürükleyip kareli alanın köşelerine oturtun. Çözünce çizgiler baştan çıkarılır.',
      handles: ans.corners.map(([x, y]) => [
        Math.max(0, Math.min(w - 1, x)),
        Math.max(0, Math.min(h - 1, y)),
      ]),
    };
    showAnswer('');
  };

  // ---------- measurement ----------
  function totals() {
    const ok = records.filter((r) => !r.failed),
      s = (k) => ok.reduce((a, r) => a + (r[k] || 0), 0);
    return {
      ok,
      n: records.length,
      failed: records.length - ok.length,
      errors: s('errors'),
      found: s('found'),
      foundAsk: s('foundAsk'),
      wrong: s('wrong'),
      wrongAsk: s('wrongAsk'),
      extra: s('extra'),
      manual: ok.filter((r) => r.manual).length,
      ms: records.reduce((a, r) => a + (r.ms || 0), 0) / (records.length || 1),
      spent: s('spent') / (ok.length || 1),
    };
  }
  const HEAD = [
    'Kağıt',
    'Öğretmenin hatası',
    'Bulunan',
    'Yanlış uyarı',
    'Öğretmenin atladığı',
    'İşlem sn',
    'Öğretmen sn',
    'Durum',
  ];
  const rows = () =>
    records.map((r) =>
      r.failed
        ? [r.no, '', '', '', '', num(r.ms / 1000), '', 'Okunamadı']
        : [
            r.no,
            r.errors,
            r.found,
            r.wrong,
            r.extra,
            num(r.ms / 1000),
            Math.round(r.spent / 1000),
            r.manual ? 'Köşe elle' : 'Tamam',
          ],
    );
  function score() {
    const t = totals();
    $('score').innerHTML =
      `<h2>${t.n} / 20 kağıt ölçüldü</h2>${t.n ? '' : '<p>Kağıtlar sekmesinden gerçek kağıt fotoğrafı ekleyin, ölçüm açıkken önce kendi hatalarınızı işaretleyin, sonra aracın bulgularını onaylayın. Sonuç burada toplanır.</p>'}
      <div class="big"><div><b>${t.found} / ${t.errors}</b>öğretmenin bulduğu hatadan bulunan${t.foundAsk ? `, ${t.foundAsk} tanesi öğretmen baksın` : ''}</div><div><b>${t.wrong}</b>yanlış uyarı${t.wrongAsk ? `, ${t.wrongAsk} tanesi öğretmen baksın` : ''}</div><div><b>${t.extra}</b>öğretmenin atlayıp aracın bulduğu</div><div><b>${t.failed}</b>okunamayan kağıt${t.manual ? `, ${t.manual} kağıtta köşe elle` : ''}</div></div>
      <h2>Kağıt başına maliyet</h2><div class="big"><div><b>0 TL</b>yapay zeka ve sunucu; fotoğraf cihazdan çıkmaz</div><div><b>${t.n ? num(t.ms / 1000) : '0'} sn</b>cihazda işlem süresi</div><div><b>${t.ok.length ? Math.round(t.spent / 1000) : 0} sn</b>öğretmenin harcadığı süre, ölçüm işaretlemesi dahil</div></div>
      ${
        t.n
          ? `<div class="scroll" style="margin-bottom:16px"><table><thead><tr>${HEAD.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows()
              .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
              .join('')}</tbody></table></div>`
          : ''
      }`;
    $('copy').disabled = $('save').disabled = $('wipe').disabled = !t.n;
  }
  const csv = (sep) => {
    const t = totals();
    return [
      HEAD,
      ...rows(),
      [
        'Toplam',
        t.errors,
        t.found,
        t.wrong,
        t.extra,
        num(t.ms / 1000),
        Math.round(t.spent / 1000),
        `${t.failed} okunamadı`,
      ],
    ]
      .map((r) => r.join(sep))
      .join('\n');
  };
  $('copy').onclick = () =>
    navigator.clipboard.writeText(csv('\t')).then(
      () => ($('copied').textContent = 'Kopyalandı.'),
      () => ($('copied').textContent = 'Tarayıcı kopyalamaya izin vermedi.'),
    );
  $('blind').checked = blind;
  $('blind').onchange = (e) => {
    blind = e.target.checked;
    keep();
  };
  let armed = 0;
  $('wipe').onclick = () => {
    if (Date.now() - armed > 5000) {
      armed = Date.now();
      $('wipe').textContent = 'Emin misiniz? Yeniden basın';
      setTimeout(() => ($('wipe').textContent = 'Ölçümü sıfırla'), 5000);
      return;
    }
    armed = 0;
    records = [];
    papers.forEach((p) => (p.done = false));
    $('wipe').textContent = 'Ölçümü sıfırla';
    keep();
    score();
  };
  window.claude
    ?.use?.('downloads')
    .then((d) => {
      if (!d) return;
      $('save').hidden = false;
      $('save').onclick = () =>
        d.save({ filename: 'teknik-resim-olcum.csv', data: '\ufeff' + csv(';') }).catch(() => {});
    })
    .catch(() => {});

  // ---------- tabs and inputs ----------
  function tab() {
    const v = ['kagit', 'cevap', 'olcum'].includes(location.hash.slice(1))
      ? location.hash.slice(1)
      : 'kagit';
    for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.v === v);
    for (const k of ['kagit', 'cevap', 'olcum']) $('v-' + k).hidden = k !== v;
    if (v !== 'kagit' && cur) clock(cur);
    if (v === 'kagit') {
      $('cornerHome').prepend($('cornerPane'));
      draw();
    }
    if (v === 'cevap') showAnswer($('ansNote').textContent);
    if (v === 'olcum') score();
  }
  $('tabs').onclick = (e) => {
    const b = e.target.closest('[data-v]');
    if (b) location.hash = b.dataset.v;
  };
  addEventListener('hashchange', tab);
  FIELDS.forEach((k) => ($(k).oninput = preview));
  $('sampleTpl').onclick = () => {
    fillForm(SAMPLE);
    ans = null;
    editor.forget();
    showAnswer('');
  };
  $('ansSave').onclick = () => $('apply').click();
  $('apply').onclick = () => {
    const f = readForm(),
      r = parse(f);
    if (r.err.length) return;
    form = f;
    tpl = r.tpl;
    keep();
    papers = papers.filter((p) => !p.sample || f.lines === SAMPLE.lines);
    if (!papers.includes(cur)) cur = papers[0] || null;
    for (const p of papers) {
      p.done = false;
      p.editing = false;
      p.state = 'sirada';
      run(p, p.manual && p.corners ? { corners: p.corners, autoRotate: false } : {});
    }
    location.hash = 'kagit';
    if (!cur) {
      $('sheetPane').hidden = true;
      $('side').innerHTML = '';
      $('papers').innerHTML = '';
      $('note').hidden = false;
      $('note').textContent = 'Cevap kaydedildi. Şimdi kağıt fotoğraflarını ekleyin.';
    }
  };
  $('file').onchange = async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    let first = null;
    for (const f of files) {
      try {
        const p = add(await load(f), false);
        if (!first) open((first = p));
      } catch {
        $('note').hidden = false;
        $('note').textContent = 'Bir fotoğraf açılamadı. JPEG ya da PNG olarak yeniden deneyin.';
      }
    }
  };
  let rs = 0;
  addEventListener('resize', () => {
    cancelAnimationFrame(rs);
    rs = requestAnimationFrame(() => {
      if (!$('v-kagit').hidden) draw();
      else if (!$('v-cevap').hidden && ans?.state === 'kose') drawCorners();
      else if (!$('v-cevap').hidden) preview();
    });
  });

  fillForm(form);
  $('typed').open = innerWidth >= 900;
  tab();
  if (form.lines === SAMPLE.lines && String(form.W) === String(SAMPLE.W))
    fetch('ornek.jpg')
      .then((r) => r.blob())
      .then(load)
      .then((c) => {
        const p = add(c, true);
        if (!cur) open(p);
      })
      .catch(() => {
        $('note').hidden = false;
        $('note').textContent = 'Örnek kağıt yüklenemedi. Kendi fotoğrafınızı ekleyebilirsiniz.';
      });
  else {
    $('sheetPane').hidden = true;
    $('note').hidden = false;
    $('note').textContent = 'Kağıt fotoğraflarını ekleyin.';
  }
}
