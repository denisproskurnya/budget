#!/usr/bin/env python3
"""Шкіра застосунку: картка на Головній і гаманець заставки — з одного рельєфу й одного світла.

  python3 build.py [A|B|C|D] [patina|edge|open] [тека]     → leather.webp (і leather-dark.webp), wallet-back.webp, wallet-front.webp

A — гладка без шва (стоїть у застосунку), B — зерниста, C — класична з кремовою ниткою, D — Crazy Horse.
patina — донизу фарба плавно сходить: коньяк → карамель → крем → колір картки (стоїть у застосунку; світла й темна теми);
edge — рівний нижній край; open — шкіра без краю.
Потрібні gcc, numpy, scipy, Pillow. Одиниця довжини — точка CSS; рахується 6 px на точку, зберігається 3 px.
"""
import ctypes, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
SO = os.path.join(tempfile.mkdtemp(), 'leather.so')
subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-shared', '-fPIC', os.path.join(HERE, 'leather.c'), '-o', SO, '-lm'])
L = ctypes.CDLL(SO); F, I, U = ctypes.c_float, ctypes.c_int, ctypes.c_uint32
fp = np.ctypeslib.ndpointer(dtype=np.float32, flags='C_CONTIGUOUS')
L.noise.argtypes = [fp, I, I, F, F, F, F, I, F, U]; L.grain.argtypes = [fp, fp, I, I] + [F] * 10 + [U]
L.pores.argtypes = [fp, I, I, F, F, F, F, U]; L.scratches.argtypes = [fp, I, I, F, I, F, F, F, U]
L.stitches.argtypes = [fp, fp, fp, I, I, F, fp, I, F, F]; L.holes.argtypes = [fp, I, I, F, fp, I, F, F]; L.shade.argtypes = [fp] * 6 + [I, I, F, fp]
SS = 6; PX = 1 / SS

# ---------- Варіанти ----------
BASE = dict(inset=11.5, edge=1.5, edgew=3.4, pillow=1.7, pl=16, rim=.35, und=.55, gw=1.45, groove=.62, lift=.34, mot=.07, rough=.42, spec=1., dye='#4A2814', dyek=.35, thread='#E7CDA3', pull=.7)
V = {
 'A': dict(BASE, col='#8E5736', dye='#5A331C', dyek=.28, grain=[dict(size=2.1, rad=.5, amp=.14, fade=.55, vary=.25, warp=.35), dict(size=5.2, rad=.5, amp=.10, fade=.8, vary=.4, warp=.4, seed=5)], pores=[(1.7, .24, .35, 40)], pored=.10,
           gw=1.0, groove=.62, lip=.16, press=.85, lined=.34, linegl=.08, rough=.36, spec=1.9, und=.8, mot=.06),
 'B': dict(BASE, col='#87502F', dye='#452412', dyek=.34, grain=[dict(size=5.6, rad=.56, amp=.78, fade=.32, vary=.38, warp=.30, jit=.92, rnd=.20, soft=.16), dict(size=1.9, rad=.5, amp=.09, fade=.7, vary=.3, seed=9, dye=.3)], pores=[(2.6, .26, .25, 41)], pored=.10, rough=.40, spec=1.35, thread='#B57A45', mot=.05),
 'C': dict(BASE, col='#985C34', dye='#56301A', dyek=.34, grain=[dict(size=2.7, rad=.46, amp=.20, fade=.72, vary=.4, warp=.5, jit=1., stx=1.25, ang=.5, rnd=.12), dict(size=1.2, rad=.5, amp=.07, fade=.6, vary=.3, seed=3, dye=.4)], pores=[(3.4, .30, .45, 42)], pored=.16, wr=dict(sx=26, sy=5.5, ang=.45, w=.035, amp=.13), rough=.43, spec=1.1, burn=.35, burnw=4, mot=.09, hue=.05),
 'D': dict(BASE, col='#84532F', dye='#4A2D1A', dyek=.25, grain=[dict(size=1.8, rad=.5, amp=.10, fade=.75, vary=.4, warp=.5), dict(size=4.6, rad=.5, amp=.08, fade=.85, vary=.4, warp=.5, seed=4)], pores=[(1.5, .22, .4, 43)], pored=.09, nap=.055, rough=.62, spec=.55, scr=(90, 8, 70, .22), scrk=.42, scrd=.05, pull_up=.17, light='#C48E5E', mot=.10, hue=.04, thread='#D9C3A0', burn=.3),
}
PITCH, THREAD, SLANT = 7.4, .80, .17          # крок стібка, радіус нитки, нахил

# ---------- Дрібні помічники ----------
def lin(hexs):
    c = np.array([int(hexs[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(np.float32)
def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - .055)
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def z0(w, h): return np.zeros((h, w), np.float32)
def noise(w, h, sx, sy=None, ang=0, octv=3, gain=.5, seed=1): o = z0(w, h); L.noise(o, w, h, PX, sx, sy or sx, ang, octv, gain, seed); return o
G = lambda z, s: gaussian_filter(z, s * SS, mode='nearest')
def down(rgb, k=2): h, w, c = rgb.shape; return rgb[:h - h % k, :w - w % k].reshape(h // k, k, w // k, k, c).mean((1, 3))
def tone(x): return x * (1 + x * .18) / (1 + x * .42) * 1.02
def webp(rgb, fn, q=86, alpha=None):
    a = np.clip(srgb(tone(rgb)) * 255 + np.random.default_rng(3).uniform(-.5, .5, rgb.shape) + .5, 0, 255).astype(np.uint8)
    if alpha is not None: a = np.dstack([a, np.clip(alpha * 255 + .5, 0, 255).astype(np.uint8)])
    Image.fromarray(a).save(fn, quality=q, method=6, alpha_quality=95); print(os.path.basename(fn), a.shape[1], '×', a.shape[0], os.path.getsize(fn) // 1024, 'КБ')

# ---------- Форми ----------
def rr(W, H, x, y, w, h, rt, rb):
    """Відстань зі знаком до заокругленого прямокутника на полотні W×H: усередині +, зовні −."""
    X, Y = np.meshgrid((np.arange(int(W * SS), dtype=np.float32) + .5) * PX - x - w / 2, (np.arange(int(H * SS), dtype=np.float32) + .5) * PX - y - h / 2)
    r = np.where(Y < 0, rt, rb).astype(np.float32); ax = np.abs(X) - (w / 2 - r); ay = np.abs(Y) - (h / 2 - r)
    return -(np.minimum(np.maximum(ax, ay), 0) + np.hypot(np.maximum(ax, 0), np.maximum(ay, 0)) - r)
def arc(cx, cy, r, a0, a1, n=40): a = np.linspace(a0, a1, n); return np.c_[cx + r * np.cos(a), cy + r * np.sin(a)]
def bez(p0, p1, p2, p3, n=40):
    t = np.linspace(0, 1, n)[:, None]; p0, p1, p2, p3 = map(np.array, (p0, p1, p2, p3)); return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3
def seam(W, H, s, rt, q, closed=True, y_end=0):
    """Лінія шва вздовж країв: замкнена або П-подібна (вниз до y_end)."""
    r = rt - s; pi = np.pi
    P = [np.array([[W / 2, H - s], [s + q, H - s]]), arc(s + q, H - s - q, q, pi / 2, pi)] if closed else [np.array([[s, y_end]])]
    P += [arc(s + r, s + r, r, pi, 1.5 * pi), arc(W - s - r, s + r, r, 1.5 * pi, 2 * pi)]
    P += [arc(W - s - q, H - s - q, q, 0, pi / 2), np.array([[W / 2, H - s]])] if closed else [np.array([[W - s, y_end]])]
    return np.vstack(P)
def place(P, closed, gap=.42):
    """Стібки й спільні отвори вздовж лінії шва."""
    d = np.hypot(*np.diff(P, axis=0).T); c = np.r_[0, np.cumsum(d)]; T = c[-1]; n = int(round(T / PITCH)); pit = T / n; e = .8
    def at(t):
        q = (lambda u: np.mod(u, T)) if closed else (lambda u: np.clip(u, 0, T)); f = lambda u, k: np.interp(q(u), c, P[:, k])
        return f(t, 0), f(t, 1), np.arctan2(f(t + e, 1) - f(t - e, 1), f(t + e, 0) - f(t - e, 0))
    x, y, a = at((np.arange(n) + .5) * pit); hx, hy, ha = at(np.arange(n if closed else n + 1) * pit)
    return np.stack([x, y, a + SLANT, np.full(n, pit / 2 - gap), np.full(n, THREAD)], 1).astype(np.float32), np.stack([hx, hy, ha + SLANT * 2.2], 1).astype(np.float32)

# ---------- Рельєф, колір, світло ----------
def render(d, v, sd, stitch=None, seed=1, light=None):
    """d — відстань до краю, v — варіант, sd — відстань до лінії шва, stitch — (стібки, отвори)."""
    h, w = d.shape; s = v['inset']
    macro = -v['edge'] * (1 - sm(0, v['edgew'], d)) ** 2 + v['pillow'] * (1 - np.exp(-np.maximum(d - s, 0) / v['pl'])) + v.get('rim', .3) * np.sin(np.pi * np.clip(d / s, 0, 1))
    und = noise(w, h, 46, 34, .4, 3, .5, seed + 900) * v['und']
    macro = macro - v['groove'] * np.exp(-(sd / v['gw']) ** 2) + v.get('lip', 0) * np.exp(-((sd - v['gw'] * 2.1) / (v['gw'] * 1.1)) ** 2)
    g = z0(w, h); val = z0(w, h)
    for q in v['grain']:
        o = z0(w, h); b = z0(w, h); k = seed + q.get('seed', 0)
        L.grain(o, b, w, h, PX, q['size'], q.get('rad', .42), q.get('jit', .9), q.get('warp', .3), q.get('fade', .5), q.get('vary', .3), q.get('stx', 1.), q.get('ang', 0.), q.get('rnd', .10), k)
        if q.get('soft'): o = G(o, q['soft'])
        g += q['amp'] * (o - 1); val = np.maximum(val, b * q.get('dye', 1.))
    po = z0(w, h)
    for q in v.get('pores', []): o = z0(w, h); L.pores(o, w, h, PX, *q[:3], seed + q[3]); po = np.maximum(po, o)
    g -= v.get('pored', .15) * po
    if v.get('nap'): g += v['nap'] * noise(w, h, .55, .9, .9, 3, .65, seed + 70)
    if v.get('wr'):                                              # складочки росту
        q = v['wr']; a = noise(w, h, q['sx'], q['sy'], q['ang'], 3, .5, seed + 81); ri = np.exp(-(a / q['w']) ** 2); zone = sm(-.05, .45, noise(w, h, 60, 42, .2, 2, .5, seed + 82)); g -= q['amp'] * ri * zone; val = np.maximum(val, .6 * ri * zone)
    flat = 1 - v.get('press', .7) * np.exp(-(sd / (v['gw'] * 1.25)) ** 2); flat *= 1 - .55 * (1 - sm(0, v['edgew'] * 1.1, d))
    z = macro + und + g * flat; sc = None
    if v.get('scr'): sc = z0(w, h); n, a, b, wd = v['scr']; L.scratches(sc, w, h, PX, n, a, b, wd, seed + 60); z -= v.get('scrd', .05) * sc
    mat = z0(w, h); ply = z0(w, h); hole = z0(w, h)
    if stitch is not None:
        st, hl = stitch; hg = z0(w, h); L.holes(hole, w, h, PX, np.ascontiguousarray(hl), len(hl), 1.15, .62); L.stitches(hg, mat, ply, w, h, PX, np.ascontiguousarray(st), len(st), v['lift'], .30)
        z = z - v.get('pull', .9) * G(hole, 1.1) * np.exp(-(sd / 4.2) ** 2); base = G(macro + und, .5) - .10
        z = z - .9 * hole * (1 - mat); z = z * (1 - mat) + (base + hg) * mat
    z = G(z, .055).astype(np.float32)
    ao = np.ones_like(z)
    for sg, k in ((.45, .55), (1.3, .55), (3.6, .6)): ao -= k * np.clip((G(z, sg) - z) / sg, 0, 1.2)
    ao = np.clip(ao, .18, 1).astype(np.float32)
    c = lin(v['col']); alb = np.empty((h, w, 3), np.float32); mot = noise(w, h, 38, 30, .5, 4, .55, seed + 500); mot2 = noise(w, h, 7, 5, .2, 3, .5, seed + 501)
    k = 1 + v['mot'] * mot + .03 * mot2; hue = v.get('hue', .04) * mot
    alb[..., 0] = c[0] * k * (1 + hue); alb[..., 1] = c[1] * k; alb[..., 2] = c[2] * k * (1 - hue)
    dk = lin(v['dye']); t = np.clip(val * flat, 0, 1)[..., None] * v['dyek']; alb = alb * (1 - t) + alb * dk / np.maximum(c, 1e-4) * t
    alb *= (1 - .55 * np.clip(po, 0, 1) * .6)[..., None]
    if v.get('burn'): alb *= (1 - v['burn'] * np.exp(-np.maximum(d, 0) / v.get('burnw', 5)))[..., None]
    alb *= (1 - v.get('lined', .25) * np.exp(-(sd / (v['gw'] * 1.1)) ** 2))[..., None]
    if sc is not None: cl = sm(-.1, .6, noise(w, h, 58, 30, .5, 4, .55, seed + 610)) * v['pull_up']; a = np.clip(sc * v['scrk'] + cl, 0, .85)[..., None]; alb = alb * (1 - a) + lin(v['light']) * a
    rough = np.full((h, w), v['rough'], np.float32) + .05 * mot2; spm = np.full((h, w), v['spec'], np.float32) * (1 - .35 * np.clip(val, 0, 1)); rough -= v.get('linegl', 0) * np.exp(-(sd / v['gw']) ** 2)
    if stitch is not None:
        m = mat[..., None]; alb = alb * (1 - .72 * hole * (1 - mat))[..., None]; alb = alb * (1 - m) + lin(v['thread']) * (1.12 * ply)[..., None] * m; rough = rough * (1 - mat) + .52 * mat; spm = spm * (1 - mat) + .55 * mat
    rgb = np.empty((h, w, 3), np.float32); P = dict(lx=70, ly=-170, lz=330, kd=1.02, amb=.34, fall=2.0, fil=.10, ks=1., soft=.16, shd=.75, nsc=1.); P.update(light or {})
    par = np.array([P[q] for q in ('lx', 'ly', 'lz', 'kd', 'amb', 'fall', 'fil', 'ks', 'soft', 'shd', 'nsc')], np.float32)
    L.shade(rgb, z, alb.astype(np.float32), np.clip(rough, .18, 1).astype(np.float32), spm.astype(np.float32), ao, w, h, PX, par); return rgb

# ---------- Картка на Головній: 370 × 152 (або 370 × 214 без нижнього краю) ----------
def card(k, mode='edge', W=370, H=None):
    v = V[k]; H = H or (152 if mode == 'edge' else 214); full = H if mode == 'edge' else H + 80; s = v['inset']
    d = rr(W, H, 0, 0, W, full, 28, 3); sd = np.abs(rr(W, H, s, s, W - 2 * s, full - 2 * s, 28 - s, 10))
    return render(d, v, sd, None if k == 'A' else place(seam(W, full, s, 28, 10, mode == 'edge', H + 30), mode == 'edge'), 11 + ord(k))

# ---------- Патина: фарба сходить донизу, а зерно, світло й втиснена лінія лишаються ----------
def tolin(a): return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
def oklab(l): return np.cbrt(l @ np.array([[.4122214708, .2119034982, .0883024619], [.5363325363, .6806995451, .2817188376], [.0514459929, .1073969566, .6299787005]])) @ np.array([[.2104542553, 1.9779984951, .0259040371], [.7936177850, -2.4285922050, .7827717662], [-.0040720468, .4505937099, -.8086757660]])
def unlab(o): return ((o @ np.array([[1, 1, 1], [.3963377774, -.1055613458, -.0894841775], [.2158037573, -.0638541728, -1.2914855480]])) ** 3) @ np.array([[4.0767416621, -1.2684380046, -.0041960863], [-3.3077115913, 2.6097574011, -.7034186147], [.2309699292, -.3413193965, 1.7076147010]])
def smoother(x): x = np.clip(x, 0, 1); return x * x * x * (x * (6 * x - 15) + 10)
PATINA = {   # y0..y1 — де сходить фарба; skew < 1 — довший світлий хвіст; hue, ch — тепліша й соковитіша середина, щоб не сіріла
    'light': dict(to='#FFFFFF', y0=113, y1=236, skew=.72, ease=.42, hue=.28, ch=1.24, cg=3.2, cut=(.45, .97), dim=0),
    'dark': dict(to='#1D1E1B', y0=112, y1=240, skew=.78, ease=.40, hue=0, ch=1, cg=1.6, cut=(.50, .97), dim=.16)}
def patina(rgb, theme):
    q = PATINA[theme]; A = tolin(srgb(tone(rgb))); h, w, _ = A.shape; keep = .8 if theme == 'light' else .55
    B = np.stack([gaussian_filter(A[..., i], 24, mode='nearest') for i in range(3)], -1); R = A / np.maximum(B, 1e-4)          # B — колір, R — зерно й лінії
    x = np.clip(((np.arange(h)[:, None] + .5) / 3 - q['y0']) / (q['y1'] - q['y0']), 0, 1) ** q['skew']
    t = np.broadcast_to(q['ease'] * smoother(x) + (1 - q['ease']) * x * x * (3 - 2 * x), (h, w))
    end = lin(q['to']).astype(np.float64); e = oklab(end[None, None])[0, 0]; o = oklab(B.astype(np.float64)) * np.array([1 - q['dim'] * .55, 1 - q['dim'] * .4, 1 - q['dim'] * .4])
    l = o[..., 0] + (e[0] - o[..., 0]) * t; C = np.hypot(o[..., 1], o[..., 2]); H = np.arctan2(o[..., 2], o[..., 1])
    if theme == 'light': c = C * (1 + (q['ch'] - 1) * np.sin(np.pi * np.clip(t * 1.15, 0, 1))) * (1 - t ** q['cg']); H = H + q['hue'] * t
    else: c = C * (1 - t ** q['cg']) + np.hypot(e[1], e[2]) * t ** q['cg']; H = H * (1 - t ** 3) + np.arctan2(e[2], e[1]) * t ** 3
    P = np.clip(unlab(np.stack([l, c * np.cos(H), c * np.sin(H)], -1)), 0, 1); f = smoother((t - q['cut'][0]) / (q['cut'][1] - q['cut'][0]))
    out = P * np.power(np.clip(R, .2, 3), ((1 - (1 - keep) * t) * (1 - f))[..., None]); out = np.where(t[..., None] > .995, end, out)
    a = srgb(out) * 255 + np.random.default_rng(3).uniform(-.5, .5, out.shape) * (t[..., None] < .9995) + .5; return np.clip(a, 0, 255).astype(np.uint8)
def put(a, fn): Image.fromarray(a).save(fn, quality=88, method=6); print(os.path.basename(fn), a.shape[1], '×', a.shape[0], os.path.getsize(fn) // 1024, 'КБ')

# ---------- Гаманець заставки: 220 × 196, координати viewBox 300 × 300 зі зсувом (40, 58) ----------
OX, OY, WW, WH = 40, 58, 220, 196
FRONT = np.vstack([[[40, 150], [104, 150]], bez((104, 150), (122, 150), (124, 186), (150, 186)), bez((150, 186), (176, 186), (178, 150), (196, 150)), [[260, 150], [260, 224]], arc(230, 224, 30, 0, np.pi / 2), [[70, 254]], arc(70, 224, 30, np.pi / 2, np.pi)]) - [OX, OY]
NOTCH = np.vstack([[[51.5, 161.5], [101, 161.5]], bez((101, 161.5), (118, 161.5), (122, 197.5), (150, 197.5)), bez((150, 197.5), (178, 197.5), (182, 161.5), (199, 161.5)), [[248.5, 161.5]]]) - [OX, OY]
def piece(k): v = dict(V[k]); v['grain'] = [dict(v['grain'][0], size=4.5, amp=.66)] + v['grain'][1:] if k == 'B' else v['grain']; return v
def back(k):
    v = piece(k); s = 11.5; d = rr(WW, WH, 0, 0, WW, WH, 30, 30); sd = np.abs(rr(WW, WH, s, s, WW - 2 * s, WH - 2 * s, 18.5, 18.5))
    r = down(render(d, v, sd, None if k == 'A' else place(seam(WW, WH, s, 30, 18.5), True), 31 + ord(k), dict(lx=40, ly=-150, lz=300))); return r, down(np.clip(d * SS + .5, 0, 1)[..., None])[..., 0]
def front(k):
    v = piece(k); w, h = WW * SS, WH * SS; im = Image.new('L', (w, h), 0); ImageDraw.Draw(im).polygon([tuple(p * SS) for p in FRONT], fill=255); m = np.asarray(im) > 127
    d = np.where(m, edt(m), -edt(~m)).astype(np.float32) * PX; s = 11.5; per = np.abs(rr(WW, WH, s, s, WW - 2 * s, WH - 2 * s, 18.5, 18.5))
    im = Image.new('L', (w, h), 255); ImageDraw.Draw(im).line([tuple(p * SS) for p in NOTCH], fill=0, width=1); nd = (edt(np.asarray(im) > 0) * PX).astype(np.float32)
    Y = (np.arange(h)[:, None] + .5) * PX; sd = np.minimum(np.where(Y > 161.5 - OY, per, 99).astype(np.float32), nd); st = None
    if k != 'A':
        q = 18.5; U = np.vstack([[[WW - s, 161.5 - OY]], arc(WW - s - q, WH - s - q, q, 0, np.pi / 2), arc(s + q, WH - s - q, q, np.pi / 2, np.pi), [[s, 161.5 - OY]]])
        a, b = place(NOTCH, False), place(U, False); st = np.vstack([a[0], b[0]]), np.vstack([a[1], b[1]])
    r = down(render(np.maximum(d, 0), v, sd, st, 71 + ord(k), dict(lx=30, ly=-60, lz=250))); a = down(np.clip(d * SS + .5, 0, 1)[..., None])[..., 0]; y0 = (148 - OY) * 3; return r[y0:], a[y0:]

if __name__ == '__main__':
    k = sys.argv[1] if len(sys.argv) > 1 else 'A'; mode = sys.argv[2] if len(sys.argv) > 2 else 'patina'; out = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, '..', '..', 'icons')
    if mode == 'patina':
        r = down(card(k, 'open', H=256)); put(patina(r, 'light'), os.path.join(out, 'leather.webp')); put(patina(r, 'dark'), os.path.join(out, 'leather-dark.webp'))
    else: webp(down(card(k, mode)), os.path.join(out, 'leather.webp'))
    r, a = back(k); webp(r, os.path.join(out, 'wallet-back.webp'), alpha=a)
    r, a = front(k); webp(r, os.path.join(out, 'wallet-front.webp'), alpha=a)
