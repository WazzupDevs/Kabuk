// The answer as a drawing: tap to select, drag ends, add and delete. The text rows stay the only source of
// truth; every edit here rewrites them through the callbacks.
function answerEditor({ $, get, set, parse, path, spots, beside }) {
  const TYPES = { '': 'Düz', kesik: 'Kesik', eksen: 'Eksen', kesme: 'Kesme' };
  const COLOR = { '': '#1d1714', kesik: '#0b4fb6', eksen: '#0a7a2f', kesme: '#8a1aa8' };
  const DASH = { '': '', kesik: '3 1.4', eksen: '7 1.4 1.4 1.4', kesme: '10 1.6 1.6 1.6' };
  const HELP = {
    sec: 'Bir çizgiye dokunun: uçlarını sürükleyin, türünü değiştirin ya da silin.',
    cizgi: 'Yeni çizgi: türünü seçin, sonra çizginin iki ucuna sırayla dokunun.',
    daire: 'Yeni daire: önce dairenin merkezine, sonra kenarına dokunun.',
    yay: 'Yeni yay: önce yayın iki ucuna, sonra ortasındaki bir noktaya dokunun.',
  };
  const DEG = 180 / Math.PI;
  let t = null,
    sel = 0,
    tool = 'sec',
    type = '',
    pts = [],
    zoom = 1,
    photo = null,
    showPhoto = true,
    undo = [],
    drag = null;

  const kind = (s) => (s.axis ? 'eksen' : s.cut ? 'kesme' : s.dashed ? 'kesik' : '');
  const rows = (text) =>
    text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
  const n1 = (v) => String(+(+v).toFixed(1));
  const deg = (a) => Math.round((((a * DEG) % 360) + 360) % 360) % 360;
  function row(s, H, ty = kind(s)) {
    const base = !s.arc
      ? [s.x1, H - s.y1, s.x2, H - s.y2].map(n1).join(' ')
      : s.full
        ? `daire ${[s.cx, H - s.cy, s.r].map(n1).join(' ')}`
        : `yay ${[s.cx, H - s.cy, s.r].map(n1).join(' ')} ${deg(-s.a1)} ${deg(-s.a0)}`;
    return ty ? `${base} ${ty}` : base;
  }

  // ---------- row numbers in the marking items ----------
  const ids = (txt) =>
    txt
      .split(/[,\s]+/)
      .filter(Boolean)
      .flatMap((p) => {
        const m = p.match(/^(\d+)-(\d+)$/);
        return m
          ? Array.from({ length: Math.max(0, Math.min(200, m[2] - m[1] + 1)) }, (_, i) => +m[1] + i)
          : [+p];
      });
  const pack = (list) => {
    const out = [];
    for (const v of list) {
      const q = out[out.length - 1];
      if (q && q[1] === v - 1) q[1] = v;
      else out.push([v, v]);
    }
    return out.map(([a, b]) => (a === b ? a : `${a}-${b}`)).join(' ');
  };
  const renumber = (items, gone) =>
    items
      .split('\n')
      .map((l) => {
        const p = l.split('|');
        if (!p[2]?.trim()) return l;
        const left = ids(p[2])
          .filter((v) => v !== gone)
          .map((v) => (v > gone ? v - 1 : v));
        return [p[0], p[1], ` ${pack(left)}`].join('|');
      })
      .join('\n');

  // ---------- edits ----------
  const snapshot = () => ({ form: get(), photo });
  function commit(next, keepUndo = true) {
    if (keepUndo) {
      undo.push(snapshot());
      if (undo.length > 60) undo.shift();
    }
    set(next);
  }
  function back() {
    const u = undo.pop();
    if (!u) return;
    photo = u.photo;
    sel = 0;
    pts = [];
    set(u.form);
  }
  const replace = (id, text, keepUndo) => {
    const l = rows(get().lines);
    l[id - 1] = text;
    commit({ lines: l.join('\n') }, keepUndo);
  };
  function remove(id) {
    const f = get(),
      l = rows(f.lines);
    l.splice(id - 1, 1);
    sel = 0;
    commit({ lines: l.join('\n'), items: renumber(f.items, id) });
  }
  function append(s) {
    const l = rows(get().lines);
    l.push(row(s, t.H, type));
    sel = l.length;
    commit({ lines: l.join('\n') });
  }
  // A quarter turn clockwise, photo and drawing together.
  function turn() {
    const H = t.H,
      W = t.W,
      spin = (s) =>
        s.arc
          ? { ...s, cx: H - s.cy, cy: s.cx, a0: s.a0 + Math.PI / 2, a1: s.a1 + Math.PI / 2 }
          : { ...s, x1: H - s.y1, y1: s.x1, x2: H - s.y2, y2: s.x2 };
    const l = rows(get().lines);
    for (const s of t.lines) l[s.id - 1] = row(spin(s), W);
    const masks = t.masks
      .map((m) => [H - m.y - m.h, W - m.x - m.w, m.h, m.w].map(n1).join(' '))
      .join('\n');
    undo.push(snapshot());
    if (photo) {
      const c = document.createElement('canvas');
      c.width = photo.height;
      c.height = photo.width;
      const g = c.getContext('2d');
      g.translate(c.width, 0);
      g.rotate(Math.PI / 2);
      g.drawImage(photo, 0, 0);
      photo = c;
    }
    sel = 0;
    pts = [];
    commit({ W: n1(H), H: n1(W), lines: l.join('\n'), masks }, false);
  }

  // ---------- geometry ----------
  const px = () => ($('ansSheet').clientWidth || 400) / t.W;
  const gap = (s, [x, y]) => Math.min(...spots(s, 120).map((p) => Math.hypot(p[0] - x, p[1] - y)));
  const ends = (s) =>
    s.full
      ? [[s.cx, s.cy]]
      : s.arc
        ? [spots(s, 1)[0], spots(s, 1)[1]]
        : [
            [s.x1, s.y1],
            [s.x2, s.y2],
          ];
  // Existing ends first, then the 5 mm ruling, then whole millimetres.
  function snap([x, y], skip, from) {
    const near = Math.min(2.5, 14 / px()),
      hit = t.lines
        .filter((s) => s.id !== skip)
        .flatMap(ends)
        .map((p) => [Math.hypot(p[0] - x, p[1] - y), p])
        .sort((a, b) => a[0] - b[0])[0];
    if (hit && hit[0] < near) return hit[1].slice();
    const g = (v, base) => {
      if (base != null && Math.abs(v - base) < 1.6) return base;
      const five = Math.round(v / 5) * 5;
      return Math.abs(v - five) < 0.9 ? five : Math.round(v);
    };
    const X = g(x, from?.[0]),
      Y = g(t.H - y, from && t.H - from[1]);
    return [Math.max(0, Math.min(t.W, X)), t.H - Math.max(0, Math.min(t.H, Y))];
  }
  function through([a, b, c]) {
    const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
    if (Math.abs(d) < 1) return null;
    const q = [a, b, c].map((p) => p[0] ** 2 + p[1] ** 2);
    let cx = (q[0] * (b[1] - c[1]) + q[1] * (c[1] - a[1]) + q[2] * (a[1] - b[1])) / d,
      cy = (q[0] * (c[0] - b[0]) + q[1] * (a[0] - c[0]) + q[2] * (b[0] - a[0])) / d;
    const five = (v) => {
      const k = Math.round(v / 5) * 5;
      return Math.abs(v - k) < 1.5 ? k : Math.round(v * 2) / 2;
    };
    cx = five(cx);
    cy = t.H - five(t.H - cy);
    const r = Math.round(Math.hypot(a[0] - cx, a[1] - cy) + Math.hypot(b[0] - cx, b[1] - cy)) / 2,
      at = (p) => Math.atan2(p[1] - cy, p[0] - cx),
      T = 2 * Math.PI,
      fwd = (u, v) => (((v - u) % T) + T) % T;
    let [u, v] = [at(a), at(b)];
    if (fwd(u, at(c)) > fwd(u, v)) [u, v] = [v, u];
    return { arc: true, full: false, cx, cy, r, a0: u, a1: u + fwd(u, v) };
  }
  function addPoint(p) {
    const q = tool === 'yay' && pts.length === 2 ? p : snap(p, 0, tool === 'cizgi' ? pts[0] : null);
    pts.push(q);
    const need = tool === 'yay' ? 3 : 2;
    if (pts.length < need) return draw();
    const [a, b] = pts;
    let s = null;
    if (tool === 'cizgi' && Math.hypot(a[0] - b[0], a[1] - b[1]) >= 3)
      s = { x1: a[0], y1: a[1], x2: b[0], y2: b[1] };
    if (tool === 'daire') {
      const r = Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) * 2) / 2;
      if (r >= 2.5) s = { arc: true, full: true, cx: a[0], cy: a[1], r };
    }
    if (tool === 'yay') s = through(pts);
    pts = [];
    if (!s || (s.arc && !(s.r >= 2.5 && s.r < 300))) {
      $('ansHelp').textContent = 'Noktalar çok yakın ya da aynı hizada. Yeniden dokunun.';
      return draw(true);
    }
    append(s);
  }
  // What a dragged handle does to the shape.
  function moved(s, h, p) {
    if (!s.arc) {
      const o = h ? [s.x1, s.y1] : [s.x2, s.y2],
        q = snap(p, s.id, o);
      return h ? { ...s, x2: q[0], y2: q[1] } : { ...s, x1: q[0], y1: q[1] };
    }
    if (h === 2) {
      const q = snap(p, s.id);
      return { ...s, cx: q[0], cy: q[1] };
    }
    const r = Math.max(2.5, Math.round(Math.hypot(p[0] - s.cx, p[1] - s.cy)));
    if (s.full) return { ...s, r };
    const T = 2 * Math.PI,
      a = (Math.round((Math.atan2(p[1] - s.cy, p[0] - s.cx) * DEG) / 5) * 5) / DEG;
    const a0 = h ? s.a0 : a,
      a1 = h ? a : s.a1;
    return { ...s, r, a0, a1: a0 + ((((a1 - a0) % T) + T) % T || T) };
  }
  const handles = (s) => {
    if (!s.arc) return [[s.x1, s.y1, 0], [s.x2, s.y2, 1]]; // prettier-ignore
    const on = (a) => [s.cx + s.r * Math.cos(a), s.cy + s.r * Math.sin(a)];
    return s.full
      ? [[...on(0), 0], [s.cx, s.cy, 2]] // prettier-ignore
      : [[...on(s.a0), 0], [...on(s.a1), 1], [s.cx, s.cy, 2]]; // prettier-ignore
  };

  // ---------- drawing ----------
  function draw(keepHelp) {
    if (!t) return;
    const sheet = $('ansSheet'),
      cv = $('ansCv');
    sheet.style.width = `${zoom * 100}%`;
    sheet.style.aspectRatio = `${t.W} / ${t.H}`;
    cv.hidden = !photo || !showPhoto;
    if (photo && cv.src !== photo) {
      cv.width = photo.width;
      cv.height = photo.height;
      cv.getContext('2d').drawImage(photo, 0, 0);
      cv.src = photo;
    }
    const k = px(),
      bare = cv.hidden,
      grid = (s) => {
        let d = '';
        for (let x = 0; x <= t.W; x += s) d += `M${x} 0V${t.H}`;
        for (let y = t.H; y >= 0; y -= s) d += `M0 ${y}H${t.W}`;
        return d;
      },
      live = drag?.shape,
      size = Math.max(3.2, 12 / k);
    const shape = (l) => {
      const s = live?.id === l.id ? live : l,
        ty = kind(s),
        on = s.id === sel,
        [x, y] = s.full
          ? [s.cx, s.cy - s.r - size * 0.7]
          : beside(s, s.arc ? 0.5 : 0.38, 1, size * 0.8);
      // On a small screen short pieces get their number only once zoomed in or selected.
      const roomy = (s.arc ? s.r * (s.a1 - s.a0) : Math.hypot(s.x2 - s.x1, s.y2 - s.y1)) * k > 34;
      return `${on ? `<path d="${path(s)}" fill="none" stroke="#ffb21a" stroke-width="${10 / k}" stroke-linecap="round" opacity=".75"/>` : ''}<path data-s="${s.id}" d="${path(s)}" fill="none" stroke="${COLOR[ty]}" stroke-width="${Math.max(0.7, 2.4 / k)}" ${ty ? `stroke-dasharray="${DASH[ty]}"` : ''}/>${on || roomy ? `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" fill="#b8410c" stroke="#fff" stroke-width="${size / 5}" paint-order="stroke" text-anchor="middle" dominant-baseline="central">${s.id}</text>` : ''}`;
    };
    const chosen = live || t.lines.find((s) => s.id === sel),
      grips = (chosen ? handles(chosen) : [])
        .map(
          ([x, y, h]) =>
            `<g data-h="${h}" style="touch-action:none;cursor:grab"><circle cx="${x}" cy="${y}" r="${24 / k}" fill="transparent"/><circle cx="${x}" cy="${y}" r="${9 / k}" fill="#fff" stroke="#b8410c" stroke-width="${3 / k}"/></g>`,
        )
        .join('');
    const s = $('ansOv');
    s.setAttribute('viewBox', `0 0 ${t.W} ${t.H}`);
    s.innerHTML =
      (bare
        ? `<rect width="${t.W}" height="${t.H}" fill="#fffaf6"/><path d="${grid(5)}" stroke="#f3c5a8" stroke-width=".25"/><path d="${grid(10)}" stroke="#e79a6c" stroke-width=".35"/>`
        : `<rect width="${t.W}" height="${t.H}" fill="#fff" opacity=".35"/>`) +
      t.masks
        .map((m) => `<rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" fill="#282828"/>`)
        .join('') +
      t.lines.map(shape).join('') +
      grips +
      pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="${7 / k}" fill="#b8410c"/>`).join('');
    for (const b of $('ansTools').querySelectorAll('[data-tool]'))
      b.setAttribute('aria-pressed', b.dataset.tool === tool);
    $('ansUndo').disabled = !undo.length;
    $('ansPhoto').hidden = !photo;
    $('ansPhoto').textContent = showPhoto ? 'Fotoğrafı gizle' : 'Fotoğrafı göster';
    if (!keepHelp) $('ansHelp').textContent = HELP[tool];
    panel(chosen);
  }
  const LABELS = {
    c: ['x1', 'y1', 'x2', 'y2'],
    d: ['Merkez x', 'Merkez y', 'Yarıçap'],
    y: ['Merkez x', 'Merkez y', 'Yarıçap', 'Başlangıç', 'Bitiş'],
  };
  function panel(s) {
    const box = $('ansSel'),
      ty = s ? kind(s) : type,
      types = `<div class="row" role="group" aria-label="Çizgi türü">${Object.entries(TYPES)
        .map(
          ([k, v]) =>
            `<button type="button" data-ty="${k}" aria-pressed="${ty === k}">${v}</button>`,
        )
        .join('')}</div>`;
    if (!s) {
      box.innerHTML = tool === 'sec' ? '' : types;
      return;
    }
    const vals = row(s, t.H, '')
        .replace(/daire|yay/, '')
        .trim()
        .split(' '),
      lab = LABELS[!s.arc ? 'c' : s.full ? 'd' : 'y'],
      name = !s.arc ? 'çizgi' : s.full ? 'daire' : 'yay';
    // While a number is being typed its box must survive the redraw.
    if (box.contains(document.activeElement) && document.activeElement.matches('input')) {
      if (+box.dataset.id === s.id) return;
    }
    box.dataset.id = s.id;
    box.innerHTML = `<div class="row"><h3>${s.id}. ${name}</h3><button type="button" data-del>Sil</button></div>${types}<div class="nums">${vals
      .map(
        (v, i) =>
          `<label>${lab[i]}<input inputmode="decimal" data-n="${i}" value="${v.replace('.', ',')}" /></label>`,
      )
      .join('')}</div>`;
  }

  // ---------- events ----------
  const where = (e) => {
    const b = $('ansSheet').getBoundingClientRect();
    return [((e.clientX - b.left) / b.width) * t.W, ((e.clientY - b.top) / b.height) * t.H];
  };
  let down = null;
  const sheet = $('ansSheet');
  sheet.onpointerdown = (e) => {
    if (!t || (e.pointerType === 'mouse' && e.button)) return;
    const h = e.target.closest?.('[data-h]');
    down = { p: where(e), x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse' };
    if (h && tool === 'sec') {
      drag = { h: +h.dataset.h, from: t.lines.find((s) => s.id === sel), shape: null };
      sheet.setPointerCapture(e.pointerId);
      e.preventDefault();
    }
  };
  sheet.onpointermove = (e) => {
    if (!drag) return;
    drag.shape = { ...moved(drag.from, drag.h, where(e)), id: drag.from.id };
    draw();
  };
  sheet.onpointercancel = () => {
    drag = down = null;
    draw();
  };
  sheet.onpointerup = (e) => {
    if (!down) return;
    const p = where(e),
      far = Math.hypot(e.clientX - down.x, e.clientY - down.y),
      start = down;
    down = null;
    if (drag) {
      const s = drag.shape;
      drag = null;
      if (
        s &&
        row(s, t.H) !==
          row(
            t.lines.find((q) => q.id === s.id),
            t.H,
          )
      )
        replace(s.id, row(s, t.H));
      else draw();
      return;
    }
    if (tool !== 'sec') {
      // With a mouse a line or circle can also be drawn in one stroke.
      if (far > 12 && start.mouse && tool !== 'yay' && !pts.length) {
        addPoint(start.p);
        addPoint(p);
      } else if (far <= 12) addPoint(p);
      return;
    }
    if (far > 12) return;
    const hit = t.lines
      .map((s) => [gap(s, p), s])
      .filter(([d]) => d < 16 / px())
      .sort((a, b) => a[0] - b[0])[0];
    sel = hit ? hit[1].id : 0;
    document.activeElement?.blur?.();
    draw();
  };
  $('ansTools').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b || !t) return;
    if (b.dataset.tool) {
      tool = b.dataset.tool;
      pts = [];
      sel = 0;
      draw();
    } else if (b.id === 'ansUndo') back();
    else if (b.id === 'ansTurn') turn();
    else if (b.id === 'ansPhoto') {
      showPhoto = !showPhoto;
      draw();
    } else if (b.dataset.z) {
      const v = $('ansView'),
        cx = (v.scrollLeft + v.clientWidth / 2) / v.scrollWidth,
        cy = (v.scrollTop + v.clientHeight / 2) / v.scrollHeight;
      zoom = Math.max(1, Math.min(6, b.dataset.z > 0 ? zoom * 1.5 : zoom / 1.5));
      draw();
      v.scrollTo(cx * v.scrollWidth - v.clientWidth / 2, cy * v.scrollHeight - v.clientHeight / 2);
    }
  };
  $('ansSel').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const s = t.lines.find((q) => q.id === sel);
    if (b.dataset.del != null) remove(sel);
    else if (b.dataset.ty != null) {
      type = b.dataset.ty;
      if (s) replace(sel, row(s, t.H, type));
      else draw();
    }
  };
  $('ansSel').onchange = () => {
    const s = t.lines.find((q) => q.id === sel);
    if (!s) return;
    const v = [...$('ansSel').querySelectorAll('input')].map((i) =>
        i.value.trim().replace(',', '.'),
      ),
      head = s.arc ? (s.full ? 'daire ' : 'yay ') : '',
      text = `${head}${v.join(' ')} ${kind(s)}`.trim(),
      l = rows(get().lines);
    l[sel - 1] = text;
    if (parse({ ...get(), lines: l.join('\n') }).lineErr) {
      $('ansHelp').textContent = 'Bu sayılarla çizgi kareli alana sığmıyor ya da çok kısa.';
      document.activeElement?.blur?.();
      return draw(true);
    }
    replace(sel, text);
  };
  $('prev').onkeydown = (e) => {
    if (e.target.matches('input')) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel) {
      e.preventDefault();
      remove(sel);
    } else if (e.key === 'Escape') {
      pts = [];
      sel = 0;
      draw();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      back();
    }
  };

  return {
    render(next) {
      t = next;
      if (sel && !t.lines.some((s) => s.id === sel)) sel = 0;
      draw();
    },
    // Puts a freshly read drawing in place of the answer.
    load(r, canvas) {
      undo.push(snapshot());
      photo = canvas;
      showPhoto = true;
      sel = 0;
      pts = [];
      tool = 'sec';
      zoom = 1;
      const cap = (v, m) => Math.max(0, Math.min(m, v));
      const text = r.shapes
        .map((s) =>
          row(
            s.arc
              ? s
              : {
                  x1: cap(s.x1, r.W),
                  x2: cap(s.x2, r.W),
                  y1: cap(s.y1, r.H),
                  y2: cap(s.y2, r.H),
                },
            r.H,
            s.type,
          ),
        )
        .filter((l) => !parse({ ...get(), W: r.W, H: r.H, lines: l }).lineErr);
      return text;
    },
    forget() {
      photo = null;
      undo = [];
      sel = 0;
    },
  };
}
