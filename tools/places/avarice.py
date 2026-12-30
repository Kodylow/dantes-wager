"""Builds the fourth circle from CC0 scans (Poly Haven) in Blender, round the boxes the game collides with.
Run: node tools/places/avarice-level.ts > level.json; python3 -I tools/places/avarice.py level.json <sources> <out> <render|bake> [samples] [views]
Blender axes: x right, y north (game -z), z up. One unit is one metre. Nothing walkable or climbable leaves its box by more than 8 cm."""
import bpy, bmesh, sys, math, glob, random, os, json
import numpy as np
from mathutils import Vector, Matrix, noise
from math import pi, sin, cos, radians
LEVEL, SRC, OUT, MODE = sys.argv[1:5]; SAMPLES = int(sys.argv[5]) if len(sys.argv) > 5 else 32; VIEWS = sys.argv[6] if len(sys.argv) > 6 else '0123456789'
L = json.load(open(LEVEL)); B = L['bowl']; R = random.Random(7); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection
N3 = lambda x, y, z: noise.noise(Vector((x, y, z)))
def fbm(x, y, z, n=4): return sum(N3(x * 2 ** i + i * 7.1, y * 2 ** i, z * 2 ** i - i * 3.3) * .5 ** i for i in range(n))
def smooth(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

# ---- materials: names are what the game looks up ----
def img(p, data=False): i = bpy.data.images.load(p, check_existing=True); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return i
def tiled(name, src, scale, tint=(1, 1, 1), metal=0.0, bump=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; f = lambda k: next((q for q in glob.glob(f'{SRC}/{src}/**/*', recursive=True) if k in os.path.basename(q)), None)
    uv = t.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'; mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / scale,) * 3; t.links.new(uv.outputs[0], mp.inputs[0])
    def tex(p, data): n = t.nodes.new('ShaderNodeTexImage'); n.image = img(p, data); t.links.new(mp.outputs[0], n.inputs[0]); return n
    mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; t.links.new(tex(f('_diff'), False).outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*tint, 1); t.links.new(mx.outputs[2], b.inputs['Base Color'])
    n = t.nodes.new('ShaderNodeNormalMap'); n.inputs[0].default_value = bump; t.links.new(tex(f('_nor_gl'), True).outputs[0], n.inputs[1]); t.links.new(n.outputs[0], b.inputs['Normal'])
    s = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(tex(f('_arm') or f('_rough'), True).outputs[0], s.inputs[0]); t.links.new(s.outputs[1], b.inputs['Roughness']); b.inputs['Metallic'].default_value = metal; return m
CLIFF = tiled('cliff', 'dark_rock_02', 7, (1.7, 1.6, 1.55), bump=1.4); BLOCK = tiled('block', 'medieval_blocks_03', 3.2, (.8, .76, .72), bump=1.4); RUBBLE = tiled('holds', 'medieval_blocks_05', 2.6, (.78, .72, .66), bump=1.4)
PALE = tiled('pale', 'large_sandstone_blocks_01', 4, (.85, .8, .74), bump=1.4); FLOOR = tiled('floor', 'rock_face_04', 5, (.85, .8, .76), bump=1.3); TIMBER = tiled('timber', 'medieval_wood', 2.4, (.7, .64, .58)); GOLD = tiled('gold', 'coins', 2, (1, 1, 1), 1.0, 1.0)
SKIN = {'masonry': BLOCK, 'marble': PALE, 'rock': CLIFF, 'earth': FLOOR, 'bark': TIMBER, 'iron': BLOCK}

# ---- the level's boxes ----
class Box:
    def __init__(s, q): s.id = q['id']; s.c = np.array(q['c']); s.h = np.array(q['h']); s.yaw = q['yaw']; s.cos = cos(s.yaw); s.sin = sin(s.yaw); s.climb = q['climb']; s.skin = q['skin']; s.r = math.hypot(s.h[0], s.h[2]); s.seed = (hash(tuple(q['c'])) % 9973) / 9973
    def world(s, x, y, z): return (s.c[0] + x * s.cos + z * s.sin, s.c[1] + y, s.c[2] - x * s.sin + z * s.cos)
    def depth(s, P):
        """How far inside each game-space point lies; negative outside."""
        X = P[:, 0] - s.c[0]; Z = P[:, 2] - s.c[2]; return np.min([s.h[0] - abs(X * s.cos - Z * s.sin), s.h[1] - abs(P[:, 1] - s.c[1]), s.h[2] - abs(X * s.sin + Z * s.cos)], 0)
BOX = [Box(q) for q in L['solids']]; FLOORS = [b for b in BOX if b.skin == 'rock' and b.h[0] == B['floor'] and abs(b.c[0]) < .01 and abs(b.c[2]) < .01]; STONES = [b for b in BOX if b not in FLOORS]
class Heap:
    """Vertices, faces and metre-scaled UVs of one material in one part of the level."""
    def __init__(s): s.v = []; s.f = []; s.uv = []
SETS = {}
def part(x, z): return 'crag' if z > 88 else 'gorge' if z < -100 else 'bowl'
def heap(mat, where): return SETS.setdefault((mat.name, where), Heap())
def axis(r, inner, e): a = [-r, -r + e]; n = max(1, round((2 * r - 2 * e) / inner)); a += [-r + e + (2 * r - 2 * e) * i / n for i in range(1, n)]; return a + [r - e, r]
def grade(h, near):
    """Fine at the top, where players look, and coarser down a long shaft."""
    a = [h, h - .14]; s = near
    while a[-1] - s > -h: a.append(a[-1] - s); s = min(s * 1.12, 6)
    return a + ([-h] if a[-1] > -h + .05 else [])
def stone(b):
    H = heap(RUBBLE if b.climb and b.skin == 'masonry' else SKIN[b.skin], part(b.c[0], b.c[2])); hx, hy, hz = b.h; rough = b.skin in ('rock', 'earth'); e = min(.14, hx * .3, hz * .3); X = axis(hx, .95, e); Z = axis(hz, .95, e); Y = grade(hy, .8)
    near = [o for o in BOX if o is not b and math.hypot(o.c[0] - b.c[0], o.c[2] - b.c[2]) < o.r + b.r and abs(o.c[1] - b.c[1]) < o.h[1] + b.h[1]]
    floating = b.h[1] < 9 and b.c[1] - hy > B['moat'] + 1; under = 0
    if floating and rough and min(hx, hz) > 1.6: under = min(hx, hz) * .9
    tall = b.skin in ('masonry', 'marble') and not b.climb and hy > 11 and min(hx, hz) > 1.2
    def shape(x, y, z, ox, oy, oz):
        gx, gy, gz = b.world(x, y, z); d = hy - y; chip = max(0, N3(gx * 1.7, gy * 1.7, gz * 1.7 + b.seed * 9)) * .13; a = .012 + chip
        if b.climb: a = .055
        elif ox or oz: a += smooth(.15, 1.6, d) * ((.55 * abs(fbm(gx * .5, gy * .9, gz * .5, 3)) + .12 * (int(gy / .9) % 3 == 0)) if rough else .06 * (.5 + N3(gx * .8, gy * .8, gz * .8)))
        if ox and oz and not rough and d > .3:                                                      # corners have lost stones, a course at a time
            n = N3(int(gy / .7) * 3.7 + b.seed * 50, ox * 5.3, oz * 9.1); a += (.05 if b.climb else .42) * smooth(.05, .4, n)
        elif tall and d > 6.2 and (ox == 0 or oz == 0): a += .5 * smooth(.55, 1.5, (hz - abs(z)) if ox else (hx - abs(x))) * smooth(0, .8, (d - 6.2) % 9.5) * smooth(8.1, 7.3, (d - 6.2) % 9.5)  # sunk panels between the bands
        x -= ox * min(a, hx * .5); z -= oz * min(a, hz * .5)
        if oy > 0: y += .03 * N3(gx * .7, 1, gz * .7) - .02 - ((.02 + chip * .4) if ox or oz else 0)
        if oy < 0 and under: q = min(hx - abs(x), hz - abs(z)); y -= under * (1 - math.exp(-q / (min(hx, hz) * .4))) * (.55 + .8 * abs(fbm(gx * .3, 2, gz * .3))); 
        return x, y, z
    def face(U, V, at, uvof, flip):
        base = len(H.v); n = len(V); P = []
        for u in U:
            for w in V: x, y, z, ox, oy, oz = at(u, w); p = b.world(*shape(x, y, z, ox, oy, oz)); P.append(p); H.v.append((p[0], -p[2], p[1])); H.uv.append(uvof(x, y, z))
        P = np.array(P); bad = np.zeros(len(P), bool)
        for o in near: bad |= o.depth(P) > .1
        for i in range(len(U) - 1):
            for j in range(n - 1):
                q = (i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j)
                if not all(bad[k] for k in q): H.f.append(tuple(base + k for k in (q if flip else q[::-1])))
    sg = lambda i, r: -1 if i <= -r + 1e-6 else 1 if i >= r - 1e-6 else 0; k = b.seed * 40
    face(X, Z, lambda u, w: (u, hy, w, sg(u, hx), 1, sg(w, hz)), lambda x, y, z: (x + k, z + k), True)
    if floating: face(X, Z, lambda u, w: (u, -hy, w, sg(u, hx), -1, sg(w, hz)), lambda x, y, z: (x + k, z), False)
    lo = lambda w: -1 if floating and w <= -hy + 1e-6 else 1 if w >= hy - 1e-6 else 0
    for s in (-1, 1):
        face(X, Y, lambda u, w: (u, w, s * hz, sg(u, hx), lo(w), s), lambda x, y, z: (x * s + k, y + b.c[1]), s > 0)
        face(Z, Y, lambda u, w: (s * hx, w, u, s, lo(w), sg(u, hz)), lambda x, y, z: (-z * s + k, y + b.c[1]), s < 0)
    if b.climb: holds(b, near)
def block(H, b, near, cx, cy, cz, w, h, d, ax, az, jit=.03):
    """One proud stone on a face looking along (ax, az), with a broken edge."""
    tx, tz = az, -ax; P = []; q = []
    for front in (0, 1):
        for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            e = front * .045 + R.uniform(0, jit); u = su * (w / 2 - e); v = sv * (h / 2 - e); o = d - R.uniform(0, .02) if front else -.12; x = cx + tx * u + ax * o; z = cz + tz * u + az * o; P.append((x, cy + v, z)); q.append((u + cx * 3.1, v + cy))
    W = np.array([b.world(*p) for p in P])
    if any((o.depth(W) > .02).any() for o in near): return
    n = len(H.v); H.v += [(p[0], -p[2], p[1]) for p in W]; H.uv += [(a * 1.0, c) for a, c in q]; H.f.append((n + 4, n + 5, n + 6, n + 7)); H.f += [(n + i, n + (i + 1) % 4, n + 4 + (i + 1) % 4, n + 4 + i) for i in range(4)]
def holds(b, near):
    """Everything a hand can use stands proud and pale: a coping, and staggered stones an arm's reach apart."""
    H = heap(PALE if b.skin != 'marble' else BLOCK, part(b.c[0], b.c[2])); hx, hy, hz = b.h
    for ax, az in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        W, F = (hz, hx) if ax else (hx, hz); tx, tz = az, -ax; u = -W
        while u < W - .05: w = min(R.uniform(.8, 1.4), W - u); w = W - u if W - u - w < .4 else w; block(H, b, near, ax * F + tx * (u + w / 2), hy - .17, az * F + tz * (u + w / 2), w - .02, .3, .07, ax, az, .015); u += w
        y = -hy + .7; row = 0
        while y < hy - .75:
            n = max(1, round(2 * W / 1.45))
            for i in range(n):
                if n > 2 and R.random() < .22: continue
                w = min(R.uniform(.45, .8), W); u = max(-W + w / 2 + .06, min(W - w / 2 - .06, -W + (i + .5 + (.22 if row % 2 else -.22)) * 2 * W / n)); block(H, b, near, ax * F + tx * u, y + R.uniform(-.06, .06), az * F + tz * u, w, R.uniform(.2, .32), .07, ax, az)
            y += .68; row += 1
for b in STONES: stone(b)
def springer(b, s, reach):
    """The broken foot of an arch: these piers once carried a road right round the bowl."""
    hx, hy, hz = b.h; y1 = hy - 1.7; drop = reach * 2.1; Z = np.linspace(-hz + .25, hz - .25, max(4, round(2 * hz / .8))); T = np.linspace(0, 1, 9); H = heap(BLOCK, part(b.c[0], b.c[2])); k = b.seed * 30
    low = np.array([b.world(s * (hx + reach * u), y1 - drop, z) for u in (0, .5, 1) for z in (-hz, 0, hz)] + [b.world(s * (hx + reach * u), y1, z) for u in (.3, 1) for z in (-hz, 0, hz)])
    for o in BOX:
        if o is b: continue
        q = low.copy(); near = o.depth(np.column_stack([q[:, 0], np.full(len(q), o.c[1]), q[:, 2]])) > -.6; top = o.c[1] + o.h[1]
        if near.any() and top > b.c[1] + y1 - drop - 4.5: return
    rag = [reach * (1 + .35 * N3(z * .9 + k, k, 1)) - .25 * (int((z + hz) / .8) % 2) for z in Z]
    def grid(rows, uv, flip): sheet_(H, [[(lambda p: (p[0], -p[2], p[1]))(b.world(*q)) for q in r_] for r_ in rows], uv, flip)
    under = [[(s * (hx - .1 + E * t ** .8), y1 - 1.15 - (drop - 1.15) * (1 - t) ** 2.1 + .05 * N3(z, t * 4, k), z) for z, E in zip(Z, rag)] for t in T]; upper = [[(s * (hx - .1 + E * t ** .8), y1 + .06 * N3(z * 2, t * 5, k) - .5 * max(0, N3(z * .7, t * 2, k + 4)) * t, z) for z, E in zip(Z, rag)] for t in T]
    U = lambda rows: [[(q[0] + k, q[2]) for q in r_] for r_ in rows]; grid(under, U(under), s < 0); grid(upper, U(upper), s > 0); end = [under[-1], upper[-1]]; grid(end, [[(q[2], q[1]) for q in r_] for r_ in end], s < 0)
    for j, f in ((0, s > 0), (-1, s < 0)): side = [[r_[j] for r_ in under], [r_[j] for r_ in upper]]; grid(side, [[(q[0] + k, q[1]) for q in r_] for r_ in side], f)
def sheet_(H, rows, uv, flip):
    n = len(rows[0]); base = len(H.v); [H.v.extend(r) for r in rows]; [H.uv.extend(r) for r in uv]
    for i in range(len(rows) - 1):
        for j in range(n - 1): q = (i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j); H.f.append(tuple(base + m for m in (q[::-1] if flip else q)))
def band(b, y, out, tall):
    """A course of long stones that runs round a pier, chipped away here and there."""
    H = heap(PALE if b.skin != 'marble' else BLOCK, part(b.c[0], b.c[2])); hx, hy, hz = b.h
    for ax, az in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        W, F = (hz, hx) if ax else (hx, hz); tx, tz = az, -ax; u = -W - out
        while u < W + out - .1:
            w = min(R.uniform(1.1, 2.2), W + out - u)
            if R.random() > .16: block(H, b, NEAR[b], ax * F + tx * (u + w / 2), y, az * F + tz * (u + w / 2), w - .04, tall, out, ax, az, .05)
            u += w
NEAR = {b: [o for o in BOX if o is not b and math.hypot(o.c[0] - b.c[0], o.c[2] - b.c[2]) < o.r + b.r + 1] for b in STONES}
PIERS = [b for b in STONES if b.skin in ('masonry', 'marble') and b.h[1] > 11 and b.h[2] > 1.4 and b.h[0] > 1.2 and 36 < math.hypot(b.c[0], b.c[2]) < 75]
for b in PIERS:
    for s in (-1, 1): springer(b, s, min(3.4, .6 * b.h[1]))
    if not b.climb:
        y = b.h[1] - 5.2
        while y > -b.h[1] + 3: band(b, y, .3, .55); band(b, y - .5, .16, .34); y -= 9.5

# ---- living rock ----
def crack(x, y, z, s):
    """Rock breaks in slabs: each cell of a stretched pattern stands at its own depth."""
    d, p = noise.voronoi(Vector((x * s, y * s, z * s * .55))); return N3(p[0].x * 9.1, p[0].y * 7.7, p[0].z * 8.3), d[1] - d[0]
def relief(x, y, z): a, g = crack(x, y, z, .13); b, h = crack(x + 9, y, z, .36); return a * 2.0 + b * .75 + fbm(x * .3, y * .3, z * .3, 4) * .8 - .5 * smooth(.12, 0, g) - .22 * smooth(.1, 0, h)
def sheet(rows, mat, where, uv, flip=False):
    H = heap(mat, where); n = len(rows[0]); base = len(H.v)
    for r in rows: H.v += r
    for r in uv: H.uv += r
    for i in range(len(rows) - 1):
        for j in range(n - 1): q = (i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j); H.f.append(tuple(base + k for k in (q[::-1] if flip else q)))
PROFILE = [(44, B['moat']), (62, B['shelf'] + 1), (68, B['shelf'] + 3), (72, 4), (73.4, 22), (74.4, B['terrace'] - .4), (75.4, B['terrace']), (80, B['terrace']), (85.4, B['terrace']), (86.2, 52), (87.6, 66), (88.6, 75.6), (93, 76), (100, 77), (105, 86), (112, 97), (124, 112)]
def finely(p, s): o = []; [o.extend([(a[0] + (c[0] - a[0]) * j / n, a[1] + (c[1] - a[1]) * j / n) for j in range(n)]) for a, c in zip(p, p[1:]) for n in [max(1, round(math.dist(a, c) / s))]]; return o + [p[-1]]
def ring(prof, a0, a1, n):
    rows, uv = [], []; f = finely(prof, 1.45); D = [0]; [D.append(D[-1] + math.dist(a, c)) for a, c in zip(f, f[1:])]
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n; r_, u_ = [], []
        for (r, y), d in zip(f, D):
            north = abs(((a + pi) % (2 * pi)) - pi) if False else abs(a - pi)
            if r > 92 and north < .2: y = min(75.6, 75.6 - (r - 99) * 3)
            x, z = r * sin(a), r * cos(a); flat = abs(y - B['terrace']) < .7 and r > 74.6 or 88 < r < 100.5 or y <= B['moat'] + .01; k = -.12 if flat else max(-1.15, relief(x, z, y) * (1 if r < 101 else 2.2) + 1.1)
            wall = smooth(66, 71, r) if y < 40 else 1; rr = r + k * (wall if not flat else 0); yy = y + ((1 - wall) * k if y < 40 and not flat else -.05 if flat else 0) + (fbm(x * .06, 0, z * .06) * 12 if r > 104 else 0)
            r_.append((rr * sin(a), -rr * cos(a), yy)); u_.append((a * 74, d))
        rows.append(r_); uv.append(u_)
    sheet(rows, CLIFF, 'bowl', uv)
cut = radians(B['notch']); low = [q for q in PROFILE if q[0] <= 68]; high = [q for q in PROFILE if q[0] >= 68]
ring(low, 0, 2 * pi, 300); ring(high, cut, 2 * pi - cut, 330)
def cliff(x0, z0, x1, z1, y0, y1, amp, where, jag=5):
    W = math.hypot(x1 - x0, z1 - z0); nu = math.ceil(W / 1.7); nv = math.ceil((y1 - y0) / 1.7); nx, nz = (z1 - z0) / W, -(x1 - x0) / W; rows, uv = [], []
    for i in range(nu + 1):
        r_, u_ = [], []
        for j in range(nv + 1): x = x0 + (x1 - x0) * i / nu; z = z0 + (z1 - z0) * i / nu; y = y0 + (y1 - y0) * j / nv; k = max(-1.6, min(1.2, relief(x, z, y) * .6)) * amp; r_.append((x + nx * k, -(z + nz * k), y + (N3(x * .2, 1, z * .2) * jag if j == nv else 0))); u_.append((W * i / nu, y))
        rows.append(r_); uv.append(u_)
    sheet(rows, CLIFF, where, uv, True)
c = lambda r, s: (s * r * sin(cut), r * cos(cut))
for s in (-1, 1): p, q = c(65, s), c(112, s); cliff(*p, *q, -17, 88, .7, 'bowl') if s < 0 else cliff(*q, *p, -17, 88, .7, 'bowl')
for w in ((-18.6, 124, -18.6, 82), (18.6, 82, 18.6, 124), (-7.5, 121, -26, 121), (26, 121, 7.5, 121), (-7.8, 127, -7.8, 119.8), (7.8, 119.8, 7.8, 127)): cliff(*w, 30, 74, .35, 'crag')
cliff(26, 84, -26, 84, -17, 34, .4, 'bowl')
cliff(-24, 215, -21, 104, 10, 96, 1.5, 'crag'); cliff(21, 104, 24, 215, 10, 96, 1.5, 'crag'); cliff(-26, 214, 26, 214, 20, 104, 1.5, 'crag'); cliff(-20, -98, -23, -290, 0, 100, 1.4, 'gorge'); cliff(23, -290, 20, -98, 0, 100, 1.4, 'gorge')

# ---- the floor of the bowl, and the hoard that lies round it ----
f = B['floor']; rows, uv = [], []
for i in range(161):
    a = 2 * pi * i / 160; rr = [0.01, *np.linspace(1.4, f - .6, 24), f - .1, f + .35, f + .2, f - .4, f - 1.4]; zz = [None] * 26 + [-.7, -2.5, -7, -16]; ar = 2 * pi * (i % 160) / 160
    r_ = [(q * sin(a), -q * cos(a), (.035 * fbm(q * sin(ar) * .3, 1, q * cos(ar) * .3, 3) - .02) if y is None else y) if y is None or y > -1 else ((q + .8 * fbm(sin(ar) * 9, y * .3, cos(ar) * 9, 3)) * sin(a), -(q + .8 * fbm(sin(ar) * 9, y * .3, cos(ar) * 9, 3)) * cos(a), y) for q, y in zip(rr, zz)]; rows.append(r_); uv.append([(p[0], p[1]) if y is None else (a * f, y) for p, y in zip(r_, zz)])
sheet(rows, FLOOR, 'bowl', uv)
def dune(x, z): r = math.hypot(x, z); a = math.atan2(x, z); return B['moat'] + .3 + smooth(33, 39, r) * smooth(62, 50, r) * (3.6 + 3.2 * fbm(x * .055, 3, z * .055, 3)) + .5 * fbm(x * .3, 0, z * .3, 2) + 2.2 * smooth(.35, 1, sin(a * 9 + 2 * N3(x * .04, 5, z * .04))) * smooth(34, 40, r) * smooth(56, 48, r)
rows, uv = [], []
for i in range(261):
    a = 2 * pi * (i % 260) / 260; r_ = [(r * sin(a), -r * cos(a), min(-9.6, dune(r * sin(a), r * cos(a)))) for r in np.linspace(32, 61, 23)]; rows.append(r_); uv.append([(p[0], p[1]) for p in r_])
sheet(rows, GOLD, 'bowl', uv)

# ---- into Blender ----
OBS = []
for (mat, where), H in SETS.items():
    me = bpy.data.meshes.new(f'{where}-{mat}'); me.from_pydata(H.v, [], H.f); me.update(); u = me.uv_layers.new(name='UVMap').data; ix = np.empty(len(me.loops), 'i'); me.loops.foreach_get('vertex_index', ix); u.foreach_set('uv', np.array(H.uv, 'f')[ix].ravel()); me.materials.append(bpy.data.materials[mat])
    b = bmesh.new(); b.from_mesh(me); bmesh.ops.delete(b, geom=[v for v in b.verts if not v.link_faces], context='VERTS'); b.to_mesh(me); b.free(); me.shade_smooth(); me.shade_auto_smooth(use_auto_smooth=True, angle=.75) if hasattr(me, 'shade_auto_smooth') else me.set_sharp_from_angle(angle=.75)
    o = bpy.data.objects.new(me.name, me); col.objects.link(o); OBS.append(o); print(me.name, len(me.vertices), len(me.polygons))
def load(i):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=glob.glob(f'{SRC}/{i}/*.gltf')[0]); d = []
    for o in list(set(bpy.data.objects) - before):
        if o.type == 'MESH': o.data.transform(o.matrix_world); m = o.data; v = [x.co for x in m.vertices]; lo = [min(p[k] for p in v) for k in range(3)]; hi = [max(p[k] for p in v) for k in range(3)]; m.transform(Matrix.Translation([-(lo[k] + hi[k]) / 2 for k in range(3)])); d.append(m)
        bpy.data.objects.remove(o)
    return d
# Scanned rock faces set into the walls, where no road passes, give the bowl its great shapes.
scan = load('namaqualand_cliff_01')[0]; b = bmesh.new(); b.from_mesh(scan); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.0005); b.to_mesh(scan); b.free(); scan.materials[0].name = 'scan'; crags = []; print('scan size', *(round(max(v.co[k] for v in scan.vertices) - min(v.co[k] for v in scan.vertices), 2) for k in range(3)))
def crag(deg, r, y, s, tilt=0):
    a = radians(deg); o = bpy.data.objects.new('crag', scan); o.location = (r * sin(a), -r * cos(a), y); o.rotation_euler = (tilt, R.uniform(-.12, .12), a + pi + pi + R.uniform(-.15, .15)); o.scale = (s, s * .8, s * R.uniform(1, 1.35)); col.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = .0115; crags.append(o)
for i in range(13): crag(31 + i * 10.6, 77.5, R.uniform(4, 22), R.uniform(3.4, 4.6)); crag(199 + i * 10.6, 77.5, R.uniform(4, 22), R.uniform(3.4, 4.6))
for i in range(11): crag(28 + i * 13, 90, R.uniform(52, 64), R.uniform(3.4, 4.6)); crag(200 + i * 13, 90, R.uniform(52, 64), R.uniform(3.4, 4.6))

# ---- light: one cold shaft from above, and fire below ----
def lamp(kind, x, y, z, e, c, size=.3): l = bpy.data.lights.new(kind, kind); l.energy = e; l.color = c; o = bpy.data.objects.new(kind, l); o.location = (x, -z, y); col.objects.link(o); (setattr(l, 'shadow_soft_size', size) if kind == 'POINT' else None); return o
K = Vector((L['sun'][0], -L['sun'][2], L['sun'][1])); SUN = 6.0; sun = lamp('SUN', 0, 200, 0, SUN, (.62, .76, 1)); sun.data.angle = .02; sun.rotation_euler = K.to_track_quat('Z', 'Y').to_euler(); WARM = (1, .4, .11); SKY = 2.6
fires = [lamp('POINT', *q['p'][:1], q['p'][1] + 3.6 * q['s'], q['p'][2], 2600 * q['s'] ** 2, WARM, .5 * q['s']) for q in L['props'] if q['kind'] in ('avarice-beacon', 'avarice-pyre')]
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; T = w.node_tree; bg = T.nodes['Background']; tc = T.nodes.new('ShaderNodeTexCoord'); sx = T.nodes.new('ShaderNodeSeparateXYZ'); ra = T.nodes.new('ShaderNodeValToRGB'); T.links.new(tc.outputs['Generated'], sx.inputs[0]); T.links.new(sx.outputs[2], ra.inputs[0]); T.links.new(ra.outputs[0], bg.inputs[0]); e = ra.color_ramp.elements; e[0].position = .02; e[0].color = (.045, .045, .055, 1); e[1].position = .9; e[1].color = (.13, .17, .24, 1); bg.inputs[1].default_value = SKY
sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .6
if MODE == 'render':
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); col.objects.link(cam); sc.camera = cam; cam.data.angle = 1.2; cam.data.clip_end = 900; sc.render.resolution_x, sc.render.resolution_y = 960, 540
    g = lambda x, y, z: Vector((x, -z, y))
    for i, (p, t) in enumerate((((3, 47.5, 71), (-4, 18, 0)), ((0, 3, 31), (4, 12, -30)), ((-4, 82, -100), (3, 50, -175)), ((1, 67, 199), (-1, 46, 130)), ((52, 18, 20), (30, 14, -50)))):
        if str(i) not in VIEWS: continue
        cam.location = g(*p); cam.rotation_euler = (g(*t) - g(*p)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{OUT}/concept-{i}.png'; bpy.ops.render.render(write_still=True)
else:
    dg = bpy.context.evaluated_depsgraph_get(); b = bmesh.new()
    for o in crags: me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); me.transform(o.matrix_world); b.from_mesh(me)
    b.normal_update(); bmesh.ops.delete(b, geom=[f for f in b.faces if math.hypot(*f.calc_center_median()[:2]) > (92 if f.calc_center_median()[2] > 37 else 80)], context='FACES')
    seen = set()                                                                                      # what the cut left hanging by itself
    for f in list(b.faces):
        if f in seen: continue
        isle = {f}; todo = [f]
        while todo:
            for e in todo.pop().edges:
                for g in e.link_faces:
                    if g not in isle: isle.add(g); todo.append(g)
        seen |= isle; low = len(isle) < 40
        if low: [setattr(g, 'tag', True) for g in isle]
    print('scan shreds', sum(f.tag for f in b.faces)); bmesh.ops.delete(b, geom=[f for f in b.faces if f.tag], context='FACES')
    print('scan kept', len(b.faces))
    me = bpy.data.meshes.new('bowl-scan'); b.to_mesh(me); b.free(); me.uv_layers[0].name = 'UVMap'; me.materials.append(bpy.data.materials['scan']); me.shade_smooth(); print('scan', len(me.polygons))
    for o in crags: bpy.data.objects.remove(o)
    o = bpy.data.objects.new(me.name, me); col.objects.link(o); OBS.append(o); vl = bpy.context.view_layer; power = [f.data.energy for f in fires]; sc.cycles.use_denoising = False
    def light(s, k, f): sun.data.energy = SUN if s else 0; bg.inputs[1].default_value = SKY if k else 0; [setattr(q.data, 'energy', p if f else 0) for q, p in zip(fires, power)]
    res = {}
    for k, on, flt, n in (('sky', (0, 1, 0), {'DIRECT', 'INDIRECT'}, SAMPLES), ('bounce', (1, 0, 0), {'INDIRECT'}, SAMPLES), ('sun', (1, 0, 0), {'DIRECT'}, max(4, SAMPLES // 4)), ('fire', (0, 0, 1), {'DIRECT', 'INDIRECT'}, SAMPLES)):
        light(*on); sc.cycles.samples = n
        for o in OBS:
            [q.select_set(False) for q in sc.objects]; o.select_set(True); vl.objects.active = o; me = o.data; c = me.color_attributes.get('B') or me.color_attributes.new('B', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = c
            gold = me.materials[0].name == 'gold'; [setattr(q.node_tree.nodes['Principled BSDF'].inputs['Metallic'], 'default_value', 0) for q in me.materials if gold]
            bpy.ops.object.bake(type='DIFFUSE', pass_filter=flt, target='VERTEX_COLORS'); a = np.empty(len(me.vertices) * 4, 'f'); c = me.color_attributes['B']; c.data.foreach_get('color', a); res[o.name, k] = a.reshape(-1, 4)[:, :3].copy()
        print('baked', k, flush=True)
    # Red: cold light after its first strike. Green: where the first strike lands. Blue: how blue the cold light is. Alpha: all that fire gives. Square roots.
    for o in OBS:
        me = o.data; lum = np.array([.3, .5, .2], 'f'); cold = res[o.name, 'sky'] + res[o.name, 'bounce']; hit = np.array([v.normal.dot(K) for v in me.vertices]); q = np.stack([cold @ lum, np.clip((res[o.name, 'sun'] @ lum) / np.maximum(hit * SUN / pi * .72, .06), 0, 1), cold[:, 2] / np.maximum(cold.sum(1), 1e-4), res[o.name, 'fire'] @ np.array([.5, .4, .1], 'f')], 1)
        e = np.empty(len(me.edges) * 2, 'i'); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)
        for _ in range(2): s = q.copy(); n = np.ones(len(q)); np.add.at(s, e[:, 0], q[e[:, 1]]); np.add.at(s, e[:, 1], q[e[:, 0]]); np.add.at(n, e[:, 0], 1); np.add.at(n, e[:, 1], 1); q = s / n[:, None]
        print(o.name, 'cold %.3f fire %.3f sun %.2f' % (np.percentile(q[:, 0], 95), np.percentile(q[:, 3], 95), q[:, 1].mean())); q = np.sqrt(np.clip(q, 0, 1)); me.color_attributes['B'].data.foreach_set('color', q.astype('f').ravel())
        # For the shared worn-stone material: how sharp an edge is, how deep a hollow lies, and, as the light here is already shaded, open air everywhere.
        co = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); no = np.array([v.normal[:] for v in me.vertices], 'f'); bend = np.zeros(len(co)); cnt = np.zeros(len(co))
        for i, j in ((e[:, 0], e[:, 1]), (e[:, 1], e[:, 0])): w_ = co[j] - co[i]; np.add.at(bend, i, -(w_ * no[i]).sum(1) / np.maximum(np.linalg.norm(w_, axis=1), 1e-4)); np.add.at(cnt, i, 1)
        bend /= np.maximum(cnt, 1); edge = np.clip((bend - .12) / .4, 0, 1); by = np.zeros(len(co)); np.add.at(by, e[:, 0], edge[e[:, 1]]); np.add.at(by, e[:, 1], edge[e[:, 0]]); W = np.ones((len(co), 4), 'f'); W[:, 0] = edge * (1 - .75 * by / np.maximum(cnt, 1));  # a small stone is all corners: it is not rubbed bare all over
        W[:, 1] = np.clip((-bend - .05) / .35, 0, 1); a = me.attributes.new('wear', 'BYTE_COLOR', 'POINT'); a.data.foreach_set('color_srgb' if hasattr(a.data[0], 'color_srgb') else 'color', W.ravel()); print(o.name, 'worn %.2f hollow %.2f' % (W[:, 0].mean(), W[:, 1].mean()))
    # Shadows of the living rock are cast by a rough double. The dressed stones cast theirs from the level's own boxes.
    ghost = bpy.data.materials.new('shade')
    for o in [q for q in OBS if q.data.materials[0].name == 'cliff']:
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = .09; me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()), depsgraph=bpy.context.evaluated_depsgraph_get()); o.modifiers.clear(); [me.uv_layers.remove(l) for l in me.uv_layers[:]]; [me.color_attributes.remove(l) for l in me.color_attributes[:]]; me.materials.clear(); me.materials.append(ghost); q = bpy.data.objects.new('shade', me); col.objects.link(q); print('shade', len(me.polygons))
    for m in bpy.data.materials: m.node_tree.nodes.clear() if m.node_tree else None
    [q.select_set(q.type == 'MESH') for q in sc.objects]; bpy.ops.export_scene.gltf(filepath=f'{OUT}/avarice-raw.glb', use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT', export_yup=True, export_apply=False, export_tangents=False)
