"""Synthetic exam papers with known mistakes, to exercise the engine. Not a substitute for real papers.
usage: python make.py OUT_DIR COUNT [SEED] [hard] [arc] [serbest]   (runs on 4 processes)"""
import sys, json, math, os, random
from multiprocessing import Pool
import numpy as np, cv2

W, H, K = 180, 250, 12  # mm, mm, px per mm of the drawn sheet
INKS = {"turuncu": (95, 150, 240), "yesil": (120, 185, 120), "mavi": (225, 175, 110), "gri": (170, 170, 170)}

def answer(rng):
    x, y = rng.randrange(25, 45, 5), rng.randrange(30, 60, 5)
    w, h = rng.randrange(80, 115, 5), rng.randrange(50, 80, 5)
    a, b = rng.randrange(25, 45, 5), rng.randrange(20, 35, 5)
    p = [(x, y), (x + w, y), (x + w, y + b), (x + a, y + b), (x + a, y + h), (x, y + h)]
    L = [(*p[i], *p[(i + 1) % 6], False) for i in range(6)]
    L += [(x + 10, y + b, x + 10, y + h, True), (x + w - 20, y, x + w - 20, y + b, True)]
    ty, d = y + h + 20, rng.randrange(40, 60, 5)
    q = [(x, ty), (x + w, ty), (x + w, ty + d), (x, ty + d)]
    L += [(*q[i], *q[(i + 1) % 4], False) for i in range(4)]
    L += [(x + a, ty, x + a, ty + d, False), (x + a, ty + 15, x + w, ty + 15, False), (x + a + 5, ty + d, x + w - 10, ty + 15, False)]
    return [dict(id=i + 1, x1=l[0], y1=l[1], x2=l[2], y2=l[3], dashed=l[4]) for i, l in enumerate(L)]

FREE = "serbest" in sys.argv  # drawn without ruler or compass

def sway(rng, n):
    """Sideways drift in mm of a freehand stroke of n mm: slow bow, slower S, small tremor."""
    a = rng.uniform(.25, .9) * min(1, n / 50 + .25); b = a * rng.uniform(.2, .6); c = rng.uniform(.05, .15)
    p = [rng.random() * 6.28 for _ in range(3)]; q = rng.uniform(.7, 1.6); m = max(2, n / 14)
    return lambda t: (a * math.sin(p[0] + 3.14 * q * t) + b * math.sin(p[1] + 6.28 * 1.7 * t) + c * math.sin(p[2] + 6.28 * m * t))

def add_arcs(rng, L):
    """A hole, a rounded corner and a half round slot, tied to the views of answer()."""
    g = {l["id"]: l for l in L}
    x, ty, d, a = g[9]["x1"], g[9]["y1"], g[10]["y2"] - g[10]["y1"], g[13]["x1"] - g[9]["x1"]
    q = 10
    g[9]["x1"] += q; g[12]["y2"] += q
    return [dict(id=16, arc=True, cx=x + a / 2 + 2, cy=ty + d / 2 + 3, r=rng.choice([5, 6, 8]), a0=0, a1=360, dashed=False),
            dict(id=17, arc=True, cx=x + q, cy=ty + q, r=q, a0=180, a1=270, dashed=False),
            dict(id=18, arc=True, cx=(g[4]["x1"] + g[2]["x1"]) / 2, cy=g[1]["y1"], r=rng.choice([8, 10, 12]), a0=0, a1=180, dashed=rng.random() < .3)]

def arc_stroke(img, rng, cx, cy, r, a0, a1, dark, dashed=False, thick=0.45):
    n = max(12, int(math.radians(a1 - a0) * r * 2)); ph, am = rng.random() * 6, rng.uniform(.02, .12)
    cx += rng.gauss(0, .15); cy += rng.gauss(0, .15); r += rng.gauss(0, .15); P = []
    free = FREE and (rng.uniform(.03, .09) * r, rng.random() * 6.28, rng.uniform(.01, .04) * r, rng.uniform(-.7, .7))
    for i in range(n + 1):
        t = math.radians(a0 + (a1 - a0) * i / n); q = r + am * math.sin(ph + 3 * t)
        if free: q += free[0] * math.cos(2 * t + free[1]) + free[2] * math.cos(3 * t + ph) + free[3] * (i / n - .5)
        P.append((cx + q * math.cos(t), cy + q * math.sin(t)))
    for i in range(n):
        if dashed and (i // 2) % 4 == 3: continue
        a, b = P[i], P[i + 1]
        cv2.line(img, (int(a[0] * K * 8), int((H - a[1]) * K * 8)), (int(b[0] * K * 8), int((H - b[1]) * K * 8)), 255 * math.exp(-dark * rng.uniform(.75, 1.15)), max(1, int(thick * K * rng.uniform(.85, 1.15))), cv2.LINE_AA, 3)

def stroke(img, rng, x1, y1, x2, y2, dark, dashed=False, thick=0.5):
    n = max(2, int(math.hypot(x2 - x1, y2 - y1) * 2)); free = FREE and sway(rng, n / 2)
    ph, am = rng.random() * 6, rng.uniform(0.03, 0.15)
    ux, uy = (x2 - x1) / n * 2, (y2 - y1) / n * 2
    e = [rng.gauss(0, .55 if FREE else 0.2) for _ in range(4)]
    P = []
    for i in range(n + 1):
        t = i / n
        o = free(t) if free else am * math.sin(ph + t * 5)
        P.append((x1 + e[0] + (x2 + e[2] - x1 - e[0]) * t - uy * o, y1 + e[1] + (y2 + e[3] - y1 - e[1]) * t + ux * o))
    for i in range(n):
        if dashed and (i // 2) % 4 == 3:
            continue
        c = 255 * math.exp(-dark * rng.uniform(0.75, 1.15))
        layer = img
        a, b = P[i], P[i + 1]
        cv2.line(layer, (int(a[0] * K * 8), int((H - a[1]) * K * 8)), (int(b[0] * K * 8), int((H - b[1]) * K * 8)), c, max(1, int(thick * K * rng.uniform(.85, 1.15))), cv2.LINE_AA, 3)

def paper(rng, k, hard=False, arc=False):
    np.random.seed(k * 7 + 1)
    colour = rng.choices(list(INKS), [5, 2, 2, 2])[0]
    M = (25, 45, 15, 15)  # left, top, right, bottom margin mm
    pw, ph = W + M[0] + M[2], H + M[1] + M[3]
    g = np.full((H * K + 1, W * K + 1, 3), 250, np.uint8)
    for n, along in ((W, 0), (H, 1)):
        for i in range(n + 1):
            t, s = (4, 1) if i % 10 == 0 else (3, .75) if i % 5 == 0 else (2, .5)
            c = tuple(250 - (250 - v) * s for v in INKS[colour])
            if along == 0: g[:, max(0, i*K - t//2):i*K - t//2 + t] = np.minimum(g[:, max(0, i*K - t//2):i*K - t//2 + t], np.array(c, np.uint8))
            else: g[max(0, i*K - t//2):i*K - t//2 + t] = np.minimum(g[max(0, i*K - t//2):i*K - t//2 + t], np.array(c, np.uint8))
    pen = np.full(g.shape[:2], 255, np.uint8)
    L, truth, dark = answer(rng), [], rng.uniform(0.25, 0.6) if hard else rng.uniform(0.55, 1.2)
    A = add_arcs(rng, L) if arc else []
    whole = (rng.choice([-10, -5, 5, 10]), rng.choice([0, 5, -5])) if rng.random() < .08 else (0, 0)
    if whole != (0, 0): truth.append(dict(kind="yerlesim"))
    D = {l["id"]: [l["x1"], l["y1"], l["x2"], l["y2"]] for l in L}
    ids = list(D); rng.shuffle(ids)
    for i in ids[:rng.choice([0, 1, 1, 2])]:
        truth.append(dict(kind="eksik", id=i)); D[i] = None
    for i in [i for i in ids if D[i]][:rng.choice([0, 1, 1, 2])]:
        l = D[i]; n = math.hypot(l[2] - l[0], l[3] - l[1]); nx, ny = -(l[3] - l[1]) / n, (l[2] - l[0]) / n
        s = rng.choice([-1, 1]) * (rng.uniform(4, 9) if FREE else rng.uniform(2, 7))
        old = list(l); D[i] = [l[0] + nx * s, l[1] + ny * s, l[2] + nx * s, l[3] + ny * s]
        truth.append(dict(kind="kaymis", id=i, mm=abs(s)))
        if rng.random() < .6:  # neighbours meet the moved line
            for j in D:
                if j == i or not D[j]: continue
                for a in (0, 2):
                    for b in (0, 2):
                        if abs(D[j][a] - old[b]) < .1 and abs(D[j][a + 1] - old[b + 1]) < .1:
                            m = D[j]; q = math.hypot(m[2] - m[0], m[3] - m[1]); u = ((m[2] - m[0]) / q, (m[3] - m[1]) / q)
                            al = nx * s * u[0] + ny * s * u[1]; m[a] += u[0] * al; m[a + 1] += u[1] * al
    if rng.random() < .3:
        i = next(i for i in ids if D[i] and not any(t.get("id") == i for t in truth) and math.hypot(D[i][2]-D[i][0], D[i][3]-D[i][1]) > 25)
        l = D[i]; n = math.hypot(l[2] - l[0], l[3] - l[1]); s = rng.uniform(5, 10) if FREE else rng.uniform(4, 9)
        l[2] -= (l[2] - l[0]) / n * s; l[3] -= (l[3] - l[1]) / n * s
        truth.append(dict(kind="kaymis", id=i, mm=s, end=True))
    for l in L:
        if D[l["id"]]:
            d = D[l["id"]]; stroke(pen, rng, d[0] + whole[0], d[1] + whole[1], d[2] + whole[0], d[3] + whole[1], dark, l["dashed"], rng.uniform(.35, .6))
    if arc:
        for q in A:
            u, c = rng.random(), dict(q)
            if u < .15: truth.append(dict(kind="eksik", id=q["id"])); continue
            if u < .3:
                t, m = rng.uniform(0, 6.28), (rng.uniform(4, 9) if FREE else rng.uniform(2.5, 7)); c["cx"] += m * math.cos(t); c["cy"] += m * math.sin(t)
                truth.append(dict(kind="kaymis", id=q["id"], mm=m, end=q["id"] == 17))
            elif u < .42:
                m = rng.choice([-1, 1]) * (rng.uniform(3.2, 4) if FREE else rng.uniform(2, 3.5)); c["r"] += m; truth.append(dict(kind="kaymis", id=q["id"], mm=abs(m), end=q["id"] == 17))
            arc_stroke(pen, rng, c["cx"] + whole[0], c["cy"] + whole[1], c["r"], c["a0"], c["a1"], dark, c["dashed"])
        if rng.random() < .3:
            c = [rng.uniform(40, 140), rng.uniform(40, 160), rng.uniform(4.5, 14)]; f = rng.random() < .6
            arc_stroke(pen, rng, *c, 0 if f else 30, 360 if f else 190, dark); truth.append(dict(kind="fazla", circle=c))
    for _ in range(rng.choice([0, 0, 1, 2])):
        x, y, a, n = rng.uniform(40, 130), rng.uniform(40, 170), rng.choice([0, 90, 45, 30]), rng.uniform(14, 40)
        e = [x, y, x + n * math.cos(math.radians(a)), y + n * math.sin(math.radians(a))]
        stroke(pen, rng, *e, dark, False, .45); truth.append(dict(kind="fazla", line=e))
    for _ in range(rng.choice([0, 0, 2, 3])):  # faint construction lines: not a mistake
        x = rng.uniform(20, 160); stroke(pen, rng, x, 25, x, rng.uniform(90, 200), dark * .22, False, .3)
    for _ in range(rng.choice([0, 2, 4])):  # dimension figures: not a mistake
        x, y = rng.uniform(15, 150), rng.uniform(10, 25)
        cv2.putText(pen, str(rng.randrange(10, 99)), (int(x * K), int((H - y) * K)), cv2.FONT_HERSHEY_SCRIPT_SIMPLEX, 1.3, 90, 3, cv2.LINE_AA)
    if hard:
        for _ in range(rng.choice([0, 1, 2])):  # rubbed out trace: not a mistake
            x, y, n = rng.uniform(40, 130), rng.uniform(40, 170), rng.uniform(15, 40)
            stroke(pen, rng, x, y, x + n, y, dark * .3, False, .6)
        l = D[7] or D[8] or [60, 60, 60, 90]
        if rng.random() < .5:  # dimension line with ticks, drawn beside the view: a teacher ignores it
            y = 20; stroke(pen, rng, l[0], y, l[0] + 40, y, dark * .7, False, .3)
            for q in (l[0], l[0] + 40): stroke(pen, rng, q, y - 3, q, y + 3, dark * .7, False, .3)
        i = next((i for i in ids if D[i]), None)
        if i and rng.random() < .5: stroke(pen, rng, D[i][0] + .5, D[i][1] + .4, D[i][2] + .5, D[i][3] + .4, dark, False, .4)  # gone over twice
    ink = pen[..., None].astype(np.float32) / 255
    ink = 1 - (1 - ink) * np.random.uniform(.8, 1, ink.shape)
    g = (g * ink).astype(np.uint8)
    page = np.full((ph * K, pw * K, 3), 251, np.uint8)
    page[M[1] * K:M[1] * K + g.shape[0], M[0] * K:M[0] * K + g.shape[1]] = g
    for t, (x, y), s in (("AD SOYAD: DENEME OGRENCI", (28, 15), 1.6), ("NO: 000000", (28, 27), 1.6), ("TEKNIK RESIM FINAL", (110, 15), 1.5)):
        cv2.putText(page, t, (x * K, y * K), cv2.FONT_HERSHEY_SIMPLEX, s, (50, 50, 50), 3, cv2.LINE_AA)
    # camera
    pw_, ph_ = (1500, 2000) if hard else (2250, 3000)
    s = min(pw_ * .93 / pw, ph_ * .93 / ph) * rng.uniform(.9, 1)
    ang, j = math.radians(rng.uniform(-5, 5)), rng.uniform(20, 130) * ph_ / 3000
    src = np.float32([[0, 0], [pw * K, 0], [pw * K, ph * K], [0, ph * K]])
    c = np.float32([[-pw / 2, -ph / 2], [pw / 2, -ph / 2], [pw / 2, ph / 2], [-pw / 2, ph / 2]]) * s
    R = np.float32([[math.cos(ang), -math.sin(ang)], [math.sin(ang), math.cos(ang)]])
    dst = (c @ R.T + [pw_ / 2, ph_ / 2] + np.float32([[rng.uniform(-j, j) for _ in range(2)] for _ in range(4)])).astype(np.float32)
    yy, xx = np.mgrid[0:ph_, 0:pw_].astype(np.float32)
    k1 = rng.uniform(-.02, .02); u, v = (xx - pw_ / 2) / ph_, (yy - ph_ / 2) / ph_; r2 = u * u + v * v
    curl = rng.uniform(0, 9) * np.sin(yy / ph_ * math.pi * 1.3)
    base = np.array([rng.uniform(40, 150) for _ in range(3)], np.float32)
    grain = np.cumsum(np.random.randn(ph_, 1), 0) * 1.5 + np.random.randn(ph_, pw_) * 3
    desk = np.clip(base + grain[..., None], 0, 255).astype(np.uint8)
    big = cv2.GaussianBlur(page, (3, 3), 0)
    X = cv2.getPerspectiveTransform(src, dst)
    img = cv2.warpPerspective(big, X, (pw_, ph_), dst=desk.copy(), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_TRANSPARENT)
    img = cv2.remap(img, xx + u * r2 * k1 * ph_ + curl, yy + v * r2 * k1 * ph_, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    lx, ly = rng.uniform(-.25, .25), rng.uniform(-.25, .25)
    light = 0.85 + lx * u + ly * v
    if rng.random() < .5:
        e = (xx * math.cos(1 + k) + yy * math.sin(1 + k)) - rng.uniform(600, 2400); light = light * (1 - .3 / (1 + np.exp(np.clip(-e / 60, -50, 50))))
    img = img * light[..., None] * np.float32([rng.uniform(.82, 1), .97, 1])
    img = cv2.GaussianBlur(img, (0, 0), rng.uniform(.8, 1.4) if hard else rng.uniform(.5, 1.3)) + np.random.randn(*img.shape) * rng.uniform(1.5, 5)
    img = np.clip(img, 0, 255).astype(np.uint8)
    q = np.float32([[M[0], M[1]], [M[0] + W, M[1]], [M[0] + W, M[1] + H], [M[0], M[1] + H]]) * K
    q = cv2.perspectiveTransform(q[None], X)[0]
    if rng.random() < .15:
        img = cv2.rotate(img, cv2.ROTATE_180); q = np.roll(np.float32([pw_, ph_]) - q, 2, 0)
    return img, dict(corners=q.tolist(), W=W, H=H, lines=L + A, truth=truth, colour=colour)

def one(job):
    out, seed, k, hard, arc = job
    cv2.setNumThreads(1)
    img, meta = paper(random.Random(seed * 1000 + k), seed * 1000 + k, hard, arc)
    cv2.imwrite(f"{out}/{k:03}.jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 78 if hard else 86])
    back = cv2.cvtColor(cv2.imread(f"{out}/{k:03}.jpg"), cv2.COLOR_BGR2RGBA)
    back.tofile(f"{out}/{k:03}.rgba")
    meta.update(width=back.shape[1], height=back.shape[0])
    json.dump(meta, open(f"{out}/{k:03}.json", "w"))

if __name__ == "__main__":
    out, n, seed = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]) if len(sys.argv) > 3 else 1
    os.makedirs(out, exist_ok=True)
    with Pool(4) as p:
        p.map(one, [(out, seed, k, "hard" in sys.argv, "arc" in sys.argv) for k in range(n)], chunksize=1)
