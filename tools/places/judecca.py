"""Carves Lucifer and the ice of Judecca (level `dis`) out of scanned sculpture, as fields, and works out the light that does not move. Game axes: Y up, he faces +Z, metres.
Not called dis.py, because Python has a module of that name.

Run: node tools/places/judecca.ts dis.json; python3 -I tools/places/judecca.py <sources> <dis.json> <out dir> <him|head|ice|rift|pit|cave|shaft|far|dead|limbs|hand|flank|legs|hollow> ...
Each is then packed with gltf-transform (weld, meshopt --level high). himfar.glb is `gltf-transform simplify him.glb himfar.glb --ratio 0.3 --error 0.01`, packed the same way."""
import bpy, sys, json, math, os
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.ndimage import map_coordinates, gaussian_filter
from skimage.measure import marching_cubes
SRC, LEVEL, OUT = sys.argv[1:4]; L = json.load(open(LEVEL)); os.makedirs(OUT, exist_ok=True); SUN = np.array([0.42, 0.46, -0.8]); SUN /= np.linalg.norm(SUN)
# ---- noise and fields
G = np.random.default_rng(34).random((64, 64, 64)).astype('f4')
def noise(x, y, z, f):
    """Smooth value noise, -1 to 1, one lattice step every 1/f metres."""
    s = np.broadcast(x, y, z).shape; q = [np.broadcast_to(a, s).ravel() * k + o for a, k, o in zip((x, y, z), f if hasattr(f, '__len__') else (f,) * 3, (11.3, 5.1, 7.7))]
    r = []; w = []
    for a in q: i = np.floor(a); t = a - i; r.append(i.astype('i4') & 63); w.append((t * t * (3 - 2 * t)).astype('f4'))
    g = lambda a, b, c: G[(r[0] + a) & 63, (r[1] + b) & 63, (r[2] + c) & 63]; m = lambda a, b, t: a + (b - a) * t
    return (2 * m(m(m(g(0, 0, 0), g(1, 0, 0), w[0]), m(g(0, 1, 0), g(1, 1, 0), w[0]), w[1]), m(m(g(0, 0, 1), g(1, 0, 1), w[0]), m(g(0, 1, 1), g(1, 1, 1), w[0]), w[1]), w[2]) - 1).reshape(s)
def fbm(x, y, z, f, o=4, ridged=False):
    s = 0; a = 1; n = 0; f = np.array(f if hasattr(f, '__len__') else (f,) * 3, float)
    for i in range(o): v = noise(x + i * 17, y + i * 9, z - i * 13, f); s = s + a * ((1 - 2 * np.abs(v)) if ridged else v); n += a; a *= 0.5; f = f * 2.03
    return s / n
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * 0.25
def limb(x, y, z, a, b, r0, r1):
    a, b = np.array(a, float), np.array(b, float); d = b - a; t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d @ d), 0, 1)
    return np.sqrt((x - a[0] - d[0] * t) ** 2 + (y - a[1] - d[1] * t) ** 2 + (z - a[2] - d[2] * t) ** 2) - r0 - (r1 - r0) * t
def ball(x, y, z, c, r): m = min(r); return (np.sqrt(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2) - 1) * m
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
class Grid:
    def __init__(s, lo, hi, cell): s.lo = np.array(lo, float); s.cell = cell; s.ax = [np.arange(a, b + cell, cell) for a, b in zip(lo, hi)]; s.x, s.y, s.z = (a.astype('f4') for a in np.meshgrid(*s.ax, indexing='ij', sparse=True)); s.shape = tuple(len(a) for a in s.ax)
    def at(s, F, p): return map_coordinates(F, ((p - s.lo) / s.cell).T, order=1, mode='nearest')
    def skin(s, F, whole=0):
        v, f, _, _ = marching_cubes(F, 0, spacing=(s.cell,) * 3)
        if whole:   # drop the crumbs
            _, c = connected_components(coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), shape=(len(v),) * 2), directed=False); n = np.bincount(c); f = f[n[c[f[:, 0]]] > whole]; u, i = np.unique(f, return_inverse=True); v = v[u]; f = i.reshape(-1, 3)
        return v + s.lo, f
# ---- scans
def scan(i, keep=None):
    """Vertices, normals and triangles of a source, in game axes."""
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{i}.glb'); bpy.context.view_layer.update(); V, N, F, n = [], [], [], 0
    for o in bpy.context.scene.objects:
        if o.type != 'MESH' or keep and not keep(o): continue
        m = o.data; m.transform(o.matrix_world); m.calc_loop_triangles(); k = len(m.vertices); v = np.empty(k * 3, 'f4'); m.vertices.foreach_get('co', v); q = np.empty(k * 3, 'f4'); m.vertices.foreach_get('normal', q); t = np.empty(len(m.loop_triangles) * 3, 'i4'); m.loop_triangles.foreach_get('vertices', t)
        c = lambda a: a.reshape(-1, 3)[:, [0, 2, 1]] * [1, 1, -1]
        V.append(c(v)); N.append(c(q)); F.append(t.reshape(-1, 3) + n); n += k
    return np.concatenate(V), np.concatenate(N), np.concatenate(F)
def field_of(g, v, n, reach=9.0, near=1):
    """Distance to a scan, signed by its normals. Exact enough close to the skin, and capped at `reach` outside its box."""
    F = np.full(g.shape, reach, 'f4'); lo = v.min(0) - reach; hi = v.max(0) + reach; s = [slice(max(0, int((a - l) / g.cell)), max(0, int((b - l) / g.cell) + 2)) for a, b, l in zip(lo, hi, g.lo)]; sub = [g.ax[k][s[k]] for k in range(3)]
    if not all(len(a) for a in sub): return F
    p = np.stack(np.meshgrid(*sub, indexing='ij'), -1).reshape(-1, 3); d, i = cKDTree(v).query(p, k=4, workers=-1); w = 1 / (d + 1e-3); q = p[:, None] - v[i]; s2 = ((q * n[i]).sum(-1) * w).sum(-1); F[tuple(s)] = np.minimum(np.where(s2 < 0, -d[:, 0], d[:, 0]), reach).reshape([len(a) for a in sub]); return F
# ---- light that does not move
def halton(n): 
    f = lambda i, b: sum(((i // b ** k) % b) / b ** (k + 1) for k in range(12)); return np.array([[f(i + 1, 2), f(i + 1, 3)] for i in range(n)])
def rays(v, n, tris, rays=26, far=60.0, eps=0.35):
    """Open sky around each vertex, and whether the key light reaches it. The ice below is a floor that gives light back, so only what he and the ice themselves hide counts."""
    t = BVHTree.FromPolygons([Vector(p) for p in v], [tuple(map(int, q)) for q in tris]); H = halton(rays); sky = np.zeros(len(v), 'f4'); sun = np.zeros(len(v), 'f4'); S = Vector(SUN); r = np.sqrt(H[:, 0]); h = np.stack([r * np.cos(6.28318 * H[:, 1]), r * np.sin(6.28318 * H[:, 1]), np.sqrt(1 - H[:, 0])], 1)
    for i in range(len(v)):
        m = Vector(n[i]); a = Vector((0, 1, 0)) if abs(m.y) < 0.9 else Vector((1, 0, 0)); b = m.cross(a).normalized(); c = b.cross(m); o = Vector(v[i]) + m * eps; k = 0
        for x, y, z in h:
            if t.ray_cast(o, b * x + c * y + m * z, far)[0] is None: k += 1
        sky[i] = k / rays
        if m.dot(S) > -0.1: sun[i] = sum(t.ray_cast(o, (S + Vector(j) * 0.03).normalized(), 400)[0] is None for j in ((0, 0, 0), (1, 0, 0), (0, 1, 0), (0, 0, 1))) / 4
    return sky, sun
def thin(v, f, tris):
    """Fewer triangles, spent where the shape needs them."""
    bpy.ops.wm.read_factory_settings(use_empty=True); m = bpy.data.meshes.new('m'); m.from_pydata(v, [], f.tolist()); o = bpy.data.objects.new('m', m); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / len(f)); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
    a = np.empty(len(e.vertices) * 3, 'f4'); e.vertices.foreach_get('co', a); t = np.empty(len(e.loop_triangles) * 3, 'i4'); e.loop_triangles.foreach_get('vertices', t); return a.reshape(-1, 3), t.reshape(-1, 3)
def normals(v, f): n = np.zeros_like(v); c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); [np.add.at(n, f[:, k], c) for k in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
PARTS = {}
def keep(name, v, n, f, c):
    """`c`: four numbers a vertex, 0 to 1."""
    PARTS[name] = (v.astype('f4'), n.astype('f4'), f, np.clip(c, 0, 1)); print(name, len(v), 'vertices', len(f), 'triangles', flush=True)
def export(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for k, (v, n, f, c) in PARTS.items():
        m = bpy.data.meshes.new(k); m.from_pydata((v[:, [0, 2, 1]] * [1, -1, 1]).tolist(), [], f.tolist()); a = m.color_attributes.new('Color', 'BYTE_COLOR', 'POINT'); a.data.foreach_set('color', c.astype('f4').ravel()); m.color_attributes.active_color = a; m.shade_smooth(); m.normals_split_custom_set_from_vertices((n[:, [0, 2, 1]] * [1, -1, 1]).tolist()); o = bpy.data.objects.new(k, m); bpy.context.scene.collection.objects.link(o)
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name}.glb', export_format='GLB', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='NONE', export_yup=True); PARTS.clear()
def cavity(g, F, v, r=1.6): return g.at(gaussian_filter(F, r / g.cell) - F, v)   # above 0 in hollows

# ---- him
def laid(g):
    x, y, z = g.x, g.y, g.z
    # The arm that is climbed: its crest is ground, so flesh is laid along both sides of the line the collision follows and planed off above it.
    arm = L['arm']; P = [np.array(a[:3]) for a in arm]; W = [a[3] for a in arm]; e = np.full(g.shape, 60., 'f4'); crest = np.zeros(g.shape, 'f4'); best = np.full(g.shape, 1e9, 'f4')
    for (a, r0), (b, r1) in zip(zip(P, W), zip(P[1:], W[1:])):
        e = smin(e, limb(x, y, z, a - [0, r0 * .9, 0], b - [0, r1 * .9, 0], r0 * 1.2, r1 * 1.2), 4); dd = b - a; t = np.clip(((x - a[0]) * dd[0] + (z - a[2]) * dd[2]) / (dd[0] ** 2 + dd[2] ** 2), 0, 1); q = np.hypot(x - a[0] - dd[0] * t, z - a[2] - dd[2] * t); u = np.broadcast_to(q, g.shape) < best; best = np.where(u, q, best); crest = np.where(u, a[1] + dd[1] * t, crest)
    for a, b, r0, r1 in [((-66, 9, 74), (-49, 7, 128), 7.5, 3.4), ((-48, 8, 80), (-38, 6, 126), 7, 3), ((-68, 21, 40), (-68, 11, 64), 8, 6), ((-47, 20, 42), (-52, 11, 64), 7.5, 5.5), ((-66, 30, 14), (-67, 21, 42), 10, 7), ((-43, 24, 18), (-47, 18, 44), 9, 6), ((-31, 3, 150), (-27, 1, 168), 4, 3.4), ((-40, 4, 150), (-37, 1, 168), 4, 3.4)]: e = smin(e, limb(x, y, z, a, b, r0, r1), 2.2)
    side = smooth(-0.4, -3.5, y - crest); cords = np.where(best < 26, 1, 0) * side; e = e + cords * (2.2 * fbm(x, y, z, (.1, .16, .022), 3, True) - 0.5)
    e = np.maximum(e, y - crest - 0.1)
    for a, b, r0, r1 in [((-19, 1.6, 162), (-22.5, 1.5, 178), 3.1, 2.4), ((-27.5, 2.2, 166), (-27.5, 2.1, 182), 3.1, 2.4), ((-34.8, 2, 166), (-33.2, 1.9, 181), 3.1, 2.3), ((-42.5, 1.6, 162), (-37.6, 1.5, 177), 3, 2.2)]:
        top = r0 + a[1] - 1.6; e = smin(e, np.maximum(limb(x, y, z, a, b, r0, r1), y - (3.0 if a[1] < 1.9 else 3.6 if a[1] > 2.1 else 3.4) - 0.04), 1.4)
        tip = np.array(b); e = smin(e, limb(x, y, z, tip + [0, -.2, 1], tip + [0, -2.4, 6.5], 1.7, .35), .8)
    return e, best, side
def rolls(g, d):
    x, y, z = g.x, g.y, g.z
    # Rolls of hide across the arm, which are steps to whoever climbs it.
    for b in L['solids']:
        if b['m'] != 'fell' or b['c'][1] < 0: continue
        # A fold that swells and sinks along its length and runs out into the arm at both ends, with others lying half under it.
        c, h = b['c'], b['h']; cs, sn = math.cos(b['yaw']), math.sin(b['yaw']); p, w = x - c[0], z - c[2]; lx, lz = p * cs - w * sn, p * sn + w * cs; top = c[1] + h[1]; tall = 2 * h[1] - .55; key = c[2] * .37
        t = np.clip(np.abs(lx) / h[0], 0, 1.25); bend = 1.1 * np.sin(lx * .33 + key) * t; end = 1 - smooth(.72, 1.22, t); near_ = (np.abs(lx) < h[0] * 1.4) & (np.abs(lz) < h[2] + 5) & (np.abs(y - top) < 6)
        for i, (off, big, low) in enumerate([(0, 1, 0), (h[2] * 1.25 + .3, .62, .34), (-h[2] * 1.3 - .2, .5, .5)]):
            r = np.maximum(tall * big * end, .05); mid = top - low * tall - r; q = (np.hypot((lz - bend - off - .5 * np.sin(lx * .6 + i * 2 + key)) / (h[2] * 1.05 * big + .15), (y - mid) / r) - 1) * np.minimum(r, h[2] * big)
            q = q + .16 * fbm(x, y, z, (.5, .5, .5), 3) + .1 * np.sin(lx * 5.1 + 3 * fbm(x, y, z, .4, 2)) * smooth(-1.2, .3, y - mid); d = smin(d, np.where(near_, np.maximum(q, y - top + .02), 9).astype('f4'), .5)
    return d
def him():
    g = Grid((-80, -3, -40), (104, 74, 190), 0.62); x, y, z = g.x, g.y, g.z
    v, n, _ = scan('ae140200'); s = 59.0; v = (v - [2.56, 0, 0]) * [s, s, s * 1.02]; mid = (v[:, 2].max() + v[:, 2].min()) / 2; v = v - [0, 2.16 * s - 40.5, mid + 3]; cut = np.abs(v[:, 0]) < 78; body = field_of(g, v[cut & (v[:, 1] > -8)], n[cut & (v[:, 1] > -8)]); body = np.maximum(body, np.abs(x) - 69 - 0.12 * y)
    core = np.sqrt((x / 36) ** 2 + ((z + 6) / 13) ** 2); d = smin(body, np.maximum((core - 1) * 13, y - 26), 7)
    d = smin(d, limb(x, y, z, (0, 34, -7), (0, 66, 2), 15, 13), 9)
    for k in (-1, 1): d = smin(d, limb(x, y, z, (k * 7, 42, 11), (k * 11, 68, 5), 3.6, 3.4), 2.4); d = smin(d, limb(x, y, z, (k * 34, 40, -8), (k * 6, 60, -8), 7, 8), 7)   # cords of the neck
    e, best, side = laid(g); d = smin(d, e, 5); d = rolls(g, d)
    # The other arm goes down through the ice at the elbow, and its hand has broken out again: that is hand().
    o = limb(x, y, z, (52, 30, 2), (84, 9, 30), 14.5, 11.5); o = smin(o, limb(x, y, z, (58, 32, 10), (80, 14, 34), 7, 6), 2.5); o = smin(o, limb(x, y, z, (62, 24, -6), (86, 8, 20), 9, 7), 2.5); o = smin(o, limb(x, y, z, (84, 9, 30), (80, -10, 62), 11.5, 9), 5); d = smin(d, o, 6)
    # Where he is walked on, he is what the collision says he is.
    on = (x < -36.6) & (x > -63.6) & (z > -11) & (z < 9.2); q = np.maximum(np.maximum(np.abs(x + 50) - 11.5, np.abs(z + 1) - 8), 0 * y); box = np.sqrt(np.maximum(np.abs(x + 50) - 11.5, 0) ** 2 + np.maximum(np.abs(z + 1) - 8, 0) ** 2 + np.maximum(np.abs(y - 28) - 10, 0) ** 2) - 2.2
    d = smin(d, ball(x, y, z, (-51, 27, -1), (19, 16, 17)), 5); d = smin(d, box, 2.5); d = np.where((np.abs(x + 50) < 24) & (np.abs(z + 1) < 22), np.maximum(d, y - 40.05), d)
    weather = 0.6 * fbm(x, y, z, .16, 4) + 1.0 * np.maximum(0, fbm(x, y, z, (.09, .05, .09), 4, True) - .35); free = np.where(best < 26, side, 1.); free = np.where(on | (np.abs(x + 50) < 15) & (np.abs(z + 1) < 12) & (y > 37), 0, free); free = np.where((z > 160) & (x < -14), 0.15, free); d = d + weather * free
    d = np.maximum(d, np.maximum(y - 71, -2.4 - y)); vv, ff = g.skin(d.astype('f4'), 4000); vv, ff = thin(vv, ff, 120000); nn = normals(vv, ff); return g, d, vv, ff, nn
def finish(name, g, d, v, f, n, eps=.45):
    sky, sun = rays(v, n, f, eps=eps); keep(name, v, n, f, np.stack([sky, sun, 0.5 + cavity(g, d, v) * 0.9, np.ones(len(v))], 1))

FACES = [(0, (0, 0, 5), 1.0), (-1.95, (-7.5, -1, -4), .95), (1.95, (7.5, -1, -4), .95)]   # yaw, place, size; the same in src/render/props/dis/lucifer.ts
LIP = -4.4; HINGE = (-2.5, -7)   # height of the line between the lips; y and z of the hinge of the jaw. Both also in jawed(), in src/render/props/dis/carved.ts
def local(x, y, z, face):
    yaw, o, s = face; q, r = math.cos(yaw), math.sin(yaw); X, Y, Z = (x - o[0]) / s, (y - o[1]) / s, (z - o[2]) / s; return X * q - Z * r, Y, X * r + Z * q
def smax(a, b, k): return -smin(-a, -b, k)
def head():
    """The god Dis himself, from Morgantina: three of his faces joined at the crest, frowning, with eyes sunk in and teeth in their mouths. The lips are parted by a hand's breadth; how far each point goes with the jaw is written beside it."""
    v, n, _ = scan('25172e63'); lo, hi = v.min(0), v.max(0); c = (lo + hi) / 2; k = 50 / (hi[1] - lo[1]); v = (v - c) * k; g = Grid((-38, -36, -34), (38, 38, 34), 0.31); x, y, z = g.x, g.y, g.z; out = np.full(g.shape, 20., 'f4')
    bite = []
    for fi, (yaw, off, s) in enumerate(FACES):
        q, r = math.cos(yaw), math.sin(yaw); R = np.array([[q, 0, r], [0, 1, 0], [-r, 0, q]]); e = field_of(g, v @ R.T * s + off, n @ R.T, 6.0); e = np.where(y < -27, 6.0, e); lx, ly, lz = local(x, y, z, FACES[fi]); lx, ly, lz = (np.asarray(a, 'f4') for a in (lx, ly, lz)); ax = np.abs(lx)
        e = smin(e, ball(lx, ly, lz, (0, 2, -4), (15, 20, 12)), 2)
        e = smax(e, -ball(ax, ly, lz, (5.1, 4.6, 16.2), (3.3, 2.1, 3.4)), 1.1); e = smin(e, ball(ax, ly, lz, (4.9, 4.4, 12.1), (2.1, 1.9, 2.0)), .25)      # the eyes, sunk in
        e = smin(e, limb(ax, ly, lz, (1.5, 6.9, 16.4), (8.8, 9.6, 12.2), 1.25, .8), 1.5)                                                                      # brows drawn down to the middle
        e = smax(e, -ball(ax, ly, lz, (8.4, -2.6, 16.5), (2.8, 4.6, 3.4)), 2.2); e = smin(e, limb(ax, ly, lz, (6.6, 1.3, 12.6), (10.2, 2.2, 8.4), 1.0, .5), 2.6)   # hollow cheeks under their bones
        e = e + np.where(ax < 9, .32 * np.maximum(0, np.sin(ly * 3.1 + .5 * ax + 1.5 * fbm(lx, ly, lz, .25, 2))) * smooth(8.6, 10.5, ly) * smooth(17, 14, ly), 0) * (lz > 8)
        e = smin(e, limb(ax, ly, lz, (.4, LIP + .95, 14.5), (5.9, LIP + .25, 12.3), .85, .45), .7); e = smin(e, limb(ax, ly, lz, (.4, LIP - 1.05, 14.3), (5.9, LIP - .2, 12.2), .95, .45), .7); mouth = ball(lx, ly, lz, (0, LIP - .2, 5.4), (6.0, 3.9, 8.2)); slit = np.maximum(np.maximum(np.abs(ly - LIP) - .42, ax - 6.4), 6 - lz); e = smax(e, -mouth, .5); e = smax(e, -slit, .35)
        U = np.full(g.shape, 9., 'f4'); D = U.copy()
        for i in range(17):   # teeth: broken, no two alike
            q2 = np.random.default_rng(700 + fi * 40 + i).random(4)
            for up in (1, -1):
                a = (i - 8 + (.5 if up < 0 else 0)) / 8.4 * 1.42
                if abs(a) > 1.45 or q2[1 + (up > 0)] < .1: continue
                px, pz = (5.05 * math.sin(a), 5.7 + 7.2 * math.cos(a)) if up > 0 else (3.75 * math.sin(a), 5.5 + 5.7 * math.cos(a)); l = 1.2 + 1.5 * q2[0] + (1.3 if abs(i - 8) == 3 and up > 0 else 0); P = (px, LIP + up * 3.0, pz); Q = (px * .97, LIP - up * (l - .9), pz - .1); F = U if up > 0 else D; np.minimum(F, limb(lx, ly, lz, P, Q, .66, .16), out=F)   # upper before lower, as in a skull
        e = smin(e, np.minimum(U, D), .15); bite.append((U, D)); e = smin(e, limb(lx, ly, lz, (0, LIP - 3.6, 2), (.5, LIP - 2.9, 8.5), 1.9, 1.2), .6)
        out = smin(out, e, 3.0)
    out = smin(out, limb(x, y, z, (0, -36, -5), (0, -8, -4), 13.5, 13), 5)
    # "The creature who once had the beauteous semblance" (34.18). A wound over the brow, older than the world, with a floor a man can stand on.
    lx, ly, lz = local(x, y, z, FACES[0]); rag = cracked(x, y, z, .5, 2) + .6 * cracked(x, y, z, 1.1, 5); wide = 6.9 - .5 * np.maximum(ly - 14, 0) + .8 * fbm(x, y, z, .35, 3) + .8 * rag; gash = np.maximum(np.maximum(np.abs(lx - .25 * (ly - 14)) - wide, 14 + .05 * rag - ly), 1.2 + .9 * fbm(x, y, z, .4, 3) + .9 * rag - lz); crack = np.maximum(np.maximum(np.abs(lx + .9 * noise(x * 0, y, z * 0, .5)) - .55 * smooth(5, 13.5, ly), ly - 14.5), 13.2 - lz)
    out = out + 0.22 * np.maximum(0, fbm(x, y, z, (.3, .16, .3), 4, True) - .3) + .1 * fbm(x, y, z, .7, 3); out = smax(out, -gash, .5); out = smax(out, -crack, .4)
    vv, ff = g.skin(out.astype('f4'), 3000); near = None
    for name, n_ in (('head', 118000), ('headfar', 24000)):
        vv, ff = thin(vv, ff, n_); nn = normals(vv, ff); sky, sun = rays(vv, nn, ff, eps=.3); w = np.zeros(len(vv)); far = np.full(len(vv), 9.)
        for face, (U, D) in zip(FACES, bite):   # each point goes with the face it looks out of
            lx, ly, lz = local(vv[:, 0], vv[:, 1], vv[:, 2], face); a = np.abs(np.arctan2(lx, lz + 6)); ax = np.abs(lx); corner = np.maximum(ax - 6.1, 0) + np.maximum(5.5 - lz, 0) * .8; soft = .1 + corner * 1.1; j = smooth(LIP + soft * .6, LIP - soft * 1.2, ly) * smooth(-6, 5, lz) * smooth(13.5, 8, ax) * smooth(-30, -22, ly); u, d = g.at(U, vv), g.at(D, vv); j = np.where(np.minimum(u, d) < .3, d < u, j); w = np.where(a < far, j, w); far = np.minimum(far, a)
        keep(name, vv, nn, ff, np.stack([sky, sun, .5 + cavity(g, out, vv) * .9, w], 1))

def limbs():
    """Pieces of him that move, for the fight (docs/LUCIFER.md). Each lies in the level's axes as it rests there, but the free arm, which is built up along +Y from its elbow. The fight has its own now; hand() is made from the free arm."""
    def done(name, g, d, tris, drop=None):
        v, f = g.skin(d.astype('f4'), 1500)
        if drop: m = v[f].mean(1); f = f[~drop(m)]; u, f = np.unique(f, return_inverse=True); v, f = v[u], f.reshape(-1, 3)
        v, f = thin(v, f, tris); finish(name, g, d, v, f, normals(v, f))
    worn = lambda x, y, z: .6 * fbm(x, y, z, .16, 4) + 1.0 * np.maximum(0, fbm(x, y, z, (.09, .05, .09), 4, True) - .35)
    # The arm he is climbed by, whole all round, parted at wrist and elbow. Each end is a ball that turns in the next piece.
    g = Grid((-86, -14, -16), (-10, 54, 194), .6); x, y, z = g.x, g.y, g.z; e, best, side = laid(g); e = rolls(g, e); e = e + worn(x, y, z) * side; W, E = np.array([-34, 9, 146.]), np.array([-62, 17, 66.]); S = np.array([-50, 40, 8.]); fw = (W - E) / np.linalg.norm(W - E); up = (E - S) / np.linalg.norm(E - S); past = lambda p, n: (x - p[0]) * n[0] + (y - p[1]) * n[1] + (z - p[2]) * n[2]
    wrist = lambda r: ball(x, y, z, W - [0, r + .4, 0], (r, r, r)); elbow = lambda r: ball(x, y, z, E - [0, r + .5, 0], (r, r, r))
    done('laid-hand', g, smin(smax(e, -past(W, fw), .4), wrist(7.2), 1.5), 26000); done('laid-forearm', g, smin(smax(smax(e, past(W, fw), .4), -past(E, fw), .4), smin(wrist(7.6), elbow(11.5), 1), 1.5), 34000)
    done('laid-upper', g, smin(smax(e, past(E, up), .4), elbow(12), 1.5), 34000)
    # The free arm: 74 m from elbow to wrist. Long muscles, with cords running down into the wrist.
    g = Grid((-19, -14, -19), (19, 84, 19), .42); x, y, z = g.x, g.y, g.z; d = limb(x, y, z, (0, 0, 0), (0, 74, 0), 9.6, 5.6)
    for a, b, r0, r1 in [((5, 2, -3), (3, 44, -2), 7, 3.2), ((-6, 2, 0), (-3.5, 48, 1), 6.6, 3), ((0, 4, 6), (1, 46, 3.4), 6.4, 2.6), ((-3, 0, -6), (-1.5, 40, -3.4), 6, 2.6)]: d = smin(d, limb(x, y, z, a, b, r0, r1), 1.6)
    for a, b in [((-2.6, 40, 4.6), (-1.6, 78, 4.4)), ((1.4, 38, 5), (1.0, 78, 4.7)), ((3.4, 42, -3.6), (2.6, 78, -3.6)), ((-1, 42, -4.8), (0, 78, -4.4)), ((-4.6, 44, -1), (-5, 76, -1))]: d = smin(d, limb(x, y, z, a, b, 1.5, 1.1), 1.0)
    d = smin(d, ball(x, y, z, (0, 0, 0), (12.5, 12.5, 12.5)), 4); d = smin(d, ball(x, y, z, (0, 0, -9), (6, 7, 6)), 3); d = smax(d, y - 78, 3); d = smin(d, ball(x, y, z, (0, 74, 0), (6.6, 6.2, 5.6)), 2)
    d = d + 1.1 * fbm(x, y, z, (.17, .03, .17), 3, True) + .7 * worn(x, y, z) - .3 - .35 * np.maximum(0, fbm(x + 4 * noise(x, y, z, .07), y * .35, z, .3, 2, True) - .55) * 2; done('free-forearm', g, d, 34000)
    # His left hand, open: the palm looks along +Z, the thumb is at -X. Origin at the wrist.
    g = Grid((-14, -8, -9), (13, 21, 9), .26); x, y, z = g.x, g.y, g.z; K = [(-4.9, 14.2, -.3, 2.05), (-1.6, 15.2, -.6, 2.15), (1.8, 14.6, -.4, 2.0), (4.9, 13.0, .2, 1.75)]; d = ball(x, y, z, (0, 0, 0), (6.4, 6, 5.3))
    for i, (kx, ky, kz, r) in enumerate(K):
        d = smin(d, limb(x, y, z, (kx * .55, 1, 0), (kx, ky, kz), 3.1, r * 1.05), 1.5); d = smin(d, limb(x, y, z, (kx * .5, 2, -3.4), (kx, ky - .6, kz - r * .85), .75, .6), .7); d = smin(d, ball(x, y, z, (kx, ky, kz - r * .55), (r * .85, r * .9, r * .8)), .7)
    d = smin(d, limb(x, y, z, (-3, 2, 1.6), (-7.2, 6.8, 1.6), 3.6, 2.5), 1.6); d = smin(d, limb(x, y, z, (4.6, 2, 2), (5.2, 10, 1.8), 2.6, 1.7), 1.4); d = smax(d, -ball(x, y, z, (.4, 7.5, 5.4), (4.2, 5, 3.1)), 1.8)
    crease = .4 * np.exp(-((z * 0 + y - 10.8 + .06 * x * x - .1 * x) / .3) ** 2) + .4 * np.exp(-((y - 8.6 - .35 * x) / .3) ** 2) + .4 * np.exp(-((np.hypot(x + 7, y - 3.5) - 6.4) / .3) ** 2); d = d + crease * (z > 0) * (np.hypot(x, y - 8) < 8); d = d + .35 * worn(x * 1.6, y * 1.6, z * 1.6) + .12 * fbm(x, y, z, 1.1, 3); done('free-palm', g, d, 26000)
    def finger(name, r, l0, l1, seed):   # two joints, the second bent a little in itself; a claw at the end
        q = np.random.default_rng(seed).random(4); g = Grid((-4, -3.4, -4.4), (4, max(l0, l1) + 6, 4.6), .2); x, y, z = g.x, g.y, g.z; skin = lambda d: d + .22 * worn(x * 2 + seed * 9, y * 2, z * 2) + .1 * fbm(x + seed, y, z, 1.4, 3)
        a = smin(limb(x, y, z, (0, 0, 0), (0, l0, 0), r, r * .86), ball(x, y, z, (0, l0, -.15), (r * 1.02, r * 1.05, r * 1.02)), .6); a = smin(a, ball(x, y, z, (0, l0 * .45, r * .45), (r * .85, l0 * .34, r * .75)), .7); a = a + .16 * np.exp(-((np.mod(y - l0 + 1.2, 1.2) - .6) / .16) ** 2) * (np.abs(y - l0) < 1.6) * (z < 0); done(name + 'a', g, skin(a), 7000)
        m = l1 * .5; b = smin(limb(x, y, z, (0, 0, 0), (0, m, .1), r * .86, r * .78), limb(x, y, z, (0, m, .1), (0, l1, .9), r * .78, r * .6), .3); b = smin(b, ball(x, y, z, (0, m, -.1), (r * .9, r * .8, r * .88)), .5); b = smin(b, ball(x, y, z, (0, l1 * .8, r * .5), (r * .6, l1 * .16, r * .5)), .6)
        b = smin(b, limb(x, y, z, (0, l1 - .6, -.1), (.25 * (q[0] - .5), l1 + 1.7 + q[1], .3), r * .52, r * .36), .3); b = smin(b, limb(x, y, z, (.25 * (q[0] - .5), l1 + 1.7 + q[1], .3), (.4 * (q[0] - .5), l1 + 3.4 + 1.2 * q[1], 1.5), r * .36, .1), .2); done(name + 'b', g, skin(b), 8000)
    for i, (r, l0, l1) in enumerate([(2.2, 7.4, 7.2), (2.0, 8.4, 9.4), (2.1, 9.4, 10.4), (1.95, 8.8, 9.6), (1.65, 6.8, 7.4)]): finger(f'free-{i}', r, l0, l1, i + 1)
    # Breast, belly and flank, from the collar to the haunch, for when he is lifted out of the ice.
    g = Grid((-74, -98, -44), (74, 74, 44), .74); x, y, z = g.x, g.y, g.z; v, n, _ = scan('ae140200'); s = 59.; v = (v - [2.56, 0, 0]) * [s, s, s * 1.02]; mid = (v[:, 2].max() + v[:, 2].min()) / 2; v = v - [0, 2.16 * s - 40.5, mid + 3]; ok = np.abs(v[:, 0]) < np.where(v[:, 1] > 6, 78, 56); body = field_of(g, v[ok], n[ok]); T = np.array(L['trunk']); A, B = np.interp(y, T[:, 0], T[:, 1]), np.interp(y, T[:, 0], T[:, 2])
    body = np.maximum(body, np.abs(x) - (A + 1.5 + (62 + .12 * y - A - 1.5) * smooth(-14, 26, y))); se = ((np.abs(x) / A) ** 3.6 + (np.abs(z) / B) ** 3.6) ** (1 / 3.6); core = (se - 1) * np.minimum(A, B); side = smooth(.62, .92, np.abs(x) / A); d = smin(body, core + 1.2 + 6 * (1 - side) + 3 * smooth(30, 50, y), 5); lim = core - 1.5 * (1 + fbm(x, y, z, (.06, .03, .06), 3)) - 16 * (1 - side) - 40 * smooth(-10, 12, y); d = smax(d, lim, 3)   # the way down lies along the level's own trunk
    d = smin(d, limb(x, y, z, (0, 34, -7), (0, 66, 2), 15, 13), 9)
    for k in (-1, 1): d = smin(d, limb(x, y, z, (k * 7, 42, 11), (k * 11, 68, 5), 3.6, 3.4), 2.4); d = smin(d, limb(x, y, z, (k * 34, 40, -8), (k * 6, 60, -8), 7, 8), 7); d = smin(d, ball(x, y, z, (k * 50, 28, 0), (15, 14, 15)), 6)
    d = d + worn(x, y, z) + .8 * fbm(x, y, z, (.12, .025, .12), 3, True) * smooth(10, -10, y); d = np.maximum(d, np.maximum(y - 71, -95.5 - y)); done('torso', g, d, 120000)

# ---- the ice
def boxes(): return [s for s in L['solids'] if s['m'] == 'ice' and s['c'][1] + s['h'][1] > 0.9 and not (246 < s['c'][2] < 263.4 and s['c'][1] - s['h'][1] < -3 and abs(s['c'][0]) < 39) and not (s['h'][0] > 40 and s['c'][1] + s['h'][1] < .1)]
def broken(F, g, jobs, soft=1, flute=0):
    """Joins blocks (centre, half size, yaw, tilt, lean, broken top) into the field F as cracked ice. `flute`: water that ran down the high walls and froze."""
    for c, h, yaw, tilt, lean, ridge in jobs:
        reach = math.hypot(*h) + 1.6 if tilt or lean else max(math.hypot(h[0], h[2]), 0) + 1.6; ry = reach if tilt or lean else h[1] + 1.6
        s = tuple(slice(max(0, int((c[k] - q - g.lo[k]) / g.cell)), max(0, int((c[k] + q - g.lo[k]) / g.cell) + 2)) for k, q in enumerate((reach, ry, reach))); 
        if any(a.start >= a.stop or a.start >= g.shape[k] for k, a in enumerate(s)): continue
        X, Y, Z = (np.asarray(a) for a in np.meshgrid(g.ax[0][s[0]], g.ax[1][s[1]], g.ax[2][s[2]], indexing='ij', sparse=True)); p, q, w = X - c[0], Y - c[1], Z - c[2]; cs, sn = math.cos(yaw), math.sin(yaw); lx, lz = p * cs - w * sn, p * sn + w * cs; ly = q
        if tilt or lean: a, b = math.cos(tilt), math.sin(tilt); lx, ly = lx * a + ly * b, ly * a - lx * b; a, b = math.cos(lean), math.sin(lean); ly, lz = ly * a + lz * b, lz * a - ly * b
        small = min(h) < .8; r = .07 if small else .3
        # Broken along planes: each face leans its own way from one break to the next, and breaks deeper towards the foot.
        k = .3 if min(h) < .5 else .5 if small else 1.15; cell = lambda f, o: noise(np.floor(X * f + .35 * noise(X, Y, Z, .5)) * 7.3 + o, np.floor(Y * f * .55 + .3 * noise(X + 9, Y, Z, .4)) * 5.9, np.floor(Z * f + .35 * noise(X, Y, Z + 5, .5)) * 6.7, 1.37); rough = k * soft * (.34 * cell(.38, 0) + .2 * cell(.9, 4) + .34 * fbm(X, Y, Z, (.35, .22, .35), 4) + .3 * np.maximum(0, fbm(X, Y * .5, Z, .5, 3, True)) - .06); top = ly - h[1]
        if flute: rough = rough * (1 - .8 * smooth(-1.8, -.1, Y))   # the lip keeps to the box, for people stand on it
        gone = (0 if flute else 1) * np.maximum(0, cell(.27, 8) - .25) * smooth(-2.6, 0, top) * smooth(1.1, 0, np.minimum(h[0] - np.abs(lx), h[2] - np.abs(lz))) * (0 if small else 1.5); rough = rough + gone + flute * .55 * (1 - .9 * smooth(-1.8, -.1, Y)) * (1 + fbm(X, Y * .06, Z, (.5, .5, .5), 3, True)) * (h[1] > 6) + (0 if small else .35 * smooth(.9, .1, Y) * (Y < .9)); ax, az = np.abs(lx) - h[0] + rough, np.abs(lz) - h[2] + rough; ay = np.abs(ly) - h[1] if not ridge else np.abs(ly) - h[1] + .5 + 1.1 * np.maximum(0, cell(.3, 2)) * 1.0
        if not ridge: ay = np.where(top > -h[1], ay + .03 * fbm(X, Y, Z, .6, 2) - .0, ay)
        qx, qy, qz = np.maximum(ax + r, 0), np.maximum(ay + r, 0), np.maximum(az + r, 0); b = np.sqrt(qx * qx + qy * qy + qz * qz) + np.minimum(np.maximum(np.maximum(ax, ay), az) + r, 0) - r; F[s] = smin(F[s], b.astype('f4'), .5)

def ice():
    g = Grid((-62, -1.6, 30), (62, 27, 402), 0.42); x, y, z = g.x, g.y, g.z; F = np.full(g.shape, 6., 'f4'); R = np.random.default_rng(9); jobs = []
    for s in boxes(): jobs.append((s['c'], s['h'], s['yaw'], 0, 0, abs(s['c'][0]) == 45 or s['c'][2] > 393))
    # Slabs that the pressure has thrown up along the shores, and heaped at the feet of everything that stands.
    for i in range(330):
        e = 1 if i % 2 else -1; r = R.random(8); d = r[0] ** 1.8 * 13; big = 2 + r[1] ** 2 * 5.5; zz = 38 + r[2] * 356
        if e < 0 and 36 < zz < 176 and r[3] < .8: continue
        jobs.append(((e * (46.2 + d), .3 + r[4] * (8.2 if d < 5 else 3.5), zz), (big * .8, big * .55, .35 + r[5] * .6), r[6] * 6.28, (r[7] - .5) * 1.7, (R.random() - .5) * 1.2, False))
    # Broken plates lean on everything that stands, and lie about its foot.
    for b in boxes():
        c, h, yaw = b['c'], b['h'], b['yaw']; top = c[1] + h[1]
        if abs(c[0]) == 45 or c[2] > 393: continue
        cs, sn = math.cos(yaw), math.sin(yaw); per = 4 * (h[0] + h[2]); tall = min(top + 1, 2 * h[1])
        for i in range(int(per / 1.25)):
            f = i % 4; u = R.random() * 2 - 1; r = R.random(6); lx, lz, a = [(u * h[0], h[2], 0), (u * h[0], -h[2], 0), (h[0], u * h[2], 1.57), (-h[0], u * h[2], 1.57)][f]; sz = .45 + r[0] ** 2 * min(2.6, tall * .42); y0 = max(-.4, top - tall) + r[1] ** 1.7 * max(.1, tall - sz * 1.5 - .5); out_ = .1 * sz
            lx += out_ * (f == 2) - out_ * (f == 3); lz += out_ * (f == 0) - out_ * (f == 1); jobs.append(((c[0] + lx * cs + lz * sn, y0 + sz * .3, c[2] - lx * sn + lz * cs), (sz * (.6 + r[2] * .5), sz, .14 + r[3] * .22), yaw + a + (r[4] - .5) * .9, (r[5] - .5) * 1.0, (R.random() - .5) * .7, False))
    for i in range(48): r = R.random(6); jobs.append(((-46 + i * 2, r[0] * 8, 396 + r[1] * 3), (2.4, 1.6, .7), r[2] * 6.28, (r[3] - .5) * 1.7, r[4] - .5, False))
    broken(F, g, jobs)
    # Snow lies in the lee of whatever stands, away from him, and thinly round the rest.
    lie = 0 * (x + z)
    for b in boxes():
        c, h = b['c'], b['h']
        if abs(c[0]) == 45: lim = np.abs(np.abs(x) - 41.2); lie = np.maximum(lie, (.55 + .5 * fbm(x, 0, z, .12, 3)) * np.exp(-(lim / 1.7) ** 2)); continue
        if c[1] - h[1] > 1 or c[2] > 393: continue
        q = np.maximum(np.maximum(np.abs(x - c[0]) - h[0], 0) / .9, np.maximum(np.abs(z - c[2] - .8) - h[2] - .3, 0) / 1.9); lie = np.maximum(lie, .42 * np.exp(-q * q * 1.4) * (1 + .5 * fbm(x, 0, z, .4, 3)))
    F = smin(F, (y + .12 - lie).astype('f4'), .3)
    vv, ff = g.skin(F); ff = ff[(vv[ff][:, :, 1] > -.06).any(1)]; u, ff = np.unique(ff, return_inverse=True); vv, ff = vv[u], ff.reshape(-1, 3); vv, ff = thin(vv, ff, 210000); nn = normals(vv, ff); sky, sun = rays(vv, nn, ff, 32, 40, .25)
    # How much ice the light behind him must come through to reach each point: thin edges glow.
    t = np.zeros(len(vv), 'f4'); D = np.array([.2, .35, -.92]); D /= np.linalg.norm(D)
    for i in range(1, 25): t += (g.at(F, vv - nn * .12 + D * i * .3) < 0) * .3
    edge = -cavity(g, F, vv, .8); C = np.stack([sky, sun, np.exp(-t / 1.5), np.clip(.5 + edge * 1.6, 0, 1)], 1)
    q = np.floor((vv[ff].mean(1)[:, 2] - 30) / 62).astype(int)
    for b in range(q.max() + 1):
        t2 = ff[q == b]
        if len(t2): u, inv = np.unique(t2, return_inverse=True); keep(f'ice{b}', vv[u], nn[u], inv.reshape(-1, 3), C[u])
def low():
    """The boxes of the cuts across the lake, from the first gap to the last: what ice() leaves out. Must agree with inRift() in src/render/props/dis/world.ts."""
    up = [str(b) for b in boxes()]; return [b for b in L['solids'] if b['m'] == 'ice' and str(b) not in up and 200 < b['c'][2] + b['h'][2] and b['c'][2] - b['h'][2] < 303]
def rift():
    """The lake cut open: walls down which water ran and froze, floors of trodden snow, broken plates along both lips."""
    g = Grid((-45, -17.5, 199), (45, 6, 302), .36); x, y, z = g.x, g.y, g.z; F = np.full(g.shape, 6., 'f4'); R = np.random.default_rng(4); walls, stands, cuts = [], [], []
    for b in low():
        c, h = b['c'], b['h']
        if h[0] > 40 and h[1] > 10:   # the lake itself: only its cut ends
            for e in (-1, 1):
                zz = c[2] + e * h[2]
                if 200 < zz < 302: walls.append(((c[0], c[1], zz - e * 3), (h[0] + 2, h[1], 3), 0, 0, 0, False)); cuts.append((zz, e))
        else: (walls if h[1] > 10 or abs(c[0]) > 38 else stands).append((c, h, b['yaw'], 0, 0, False))
    broken(F, g, walls, .8, 1); broken(F, g, stands, .62); lip = []
    for zz, e in cuts:
        for i in range(46):
            q = R.random(7); xx = (q[0] * 2 - 1) * 41; sz = .3 + q[1] ** 2 * .8
            if any(abs(xx - b['c'][0]) < b['h'][0] + 1.6 and abs(zz - b['c'][2]) < b['h'][2] + 2.5 and b['c'][1] + b['h'][1] > -4 for b in low() if b['h'][0] < 40): continue   # keep the ways down and up clear
            lip.append(((xx, -.35 - q[2] * 1.6, zz + e * .15), (sz * 1.5, sz, .2 + q[3] * .2), (q[4] - .5) * .8, (q[5] - .5) * .9, (q[6] - .5) * .5, False))
    broken(F, g, lip)
    # Icicles under the lips, in clusters, each rooted in the wall.
    for zz, e in cuts:
        for i in range(34):
            q = R.random(6); xx = (np.floor(q[0] * 9) / 9 * 2 - 1) * 38 + (q[1] - .3) * 6; l = .8 + q[2] ** 2 * 3.6; a = (xx, -.9 - q[3] * .8, zz - e * (.75 + q[4] * .5)); tip = (xx + (q[5] - .5) * .3, a[1] - l, a[2] + e * .15); m = .9
            sl = tuple(slice(max(0, int((min(u, w) - m - o) / g.cell)), max(0, int((max(u, w) + m - o) / g.cell) + 2)) for u, w, o in zip(a, tip, g.lo)); X, Y, Z = np.meshgrid(*(g.ax[k][sl[k]] for k in range(3)), indexing='ij')
            if X.size: F[sl] = smin(F[sl], limb(X, Y, Z, a, tip, .34 + l * .07, .1).astype('f4'), .45)
    vv, ff = g.skin(F, 4000); m = vv[ff].mean(1); deep = np.min([np.where(e > 0, zz - m[:, 2], m[:, 2] - zz) + np.where((zz - m[:, 2]) * e > -.5, 0, 99) for zz, e in cuts], axis=0); inside = (deep > 2.4) & (deep < 9)
    ff = ff[~(inside & (m[:, 1] > -.12) & (m[:, 1] < .2) | (m[:, 1] < -17.2) | (np.abs(m[:, 0]) > 43.5) | (deep > 5.2) & (deep < 6.6) & (m[:, 1] < -.1))]; u, ff = np.unique(ff, return_inverse=True); vv, ff = vv[u], ff.reshape(-1, 3)
    vv, ff = thin(vv, ff, 100000); shine(g, F, vv, ff, 'rift', 199, 40)
def shine(g, F, vv, ff, name, z0, step):
    nn = normals(vv, ff); sky, sun = rays(vv, nn, ff, 32, 40, .25); t = np.zeros(len(vv), 'f4'); D = np.array([.2, .35, -.92]); D /= np.linalg.norm(D)
    for i in range(1, 25): t += (g.at(F, vv - nn * .12 + D * i * .3) < 0) * .3
    C = np.stack([sky, sun, np.exp(-t / 1.5), np.clip(.5 - cavity(g, F, vv, .8) * 1.6, 0, 1)], 1); q = np.floor((vv[ff].mean(1)[:, 2] - z0) / step).astype(int)
    for b in range(q.max() + 1):
        t2 = ff[q == b]
        if len(t2): u, inv = np.unique(t2, return_inverse=True); keep(f'{name}{b}', vv[u], nn[u], inv.reshape(-1, 3), C[u])
def pit():
    """The wall between "the frozen crust" and his hair: falls of ice, hung in curtains, broken into ledges that nobody can reach. Never nearer to him than the level's own wall."""
    P = np.array(L['pit']); m, k, _ = P.shape; W = 360; a = np.arange(W) / W * k; i0 = a.astype(int) % k; w = (a % 1)[None, :, None]; Q = P[:, i0] * (1 - w) + P[:, (i0 + 1) % k] * w; n0 = np.linspace(0, m - 1, 100); j = np.minimum(n0.astype(int), m - 2); w = (n0 - j)[:, None, None]; Q = Q[j] * (1 - w) + Q[j + 1] * w
    X, Y, Z = Q[..., 0], Q[..., 1], Q[..., 2]; r = np.hypot(X, Z); ux, uz = X / r, Z / r; warp = 5 * fbm(X, Y, Z, .05, 2)
    out = 2.6 * (.5 + .5 * fbm(X + warp, Y * .1, Z + warp, .16, 4, True)) + 1.5 * (.5 + .5 * fbm(X + warp, Y * .13, Z, .55, 3, True)) + 1.6 * smooth(.1, .5, fbm(X, Y * 1.7, Z, .09, 3)) + .35 * fbm(X, Y, Z, .9, 3); out = np.where(Y > -1, out * .4, out); v = np.stack([X + ux * out, Y, Z + uz * out], -1).reshape(-1, 3)
    M = len(n0); i = np.arange(M - 1)[:, None]; c = np.arange(W)[None]; f = lambda a, b: ((i + a) * W + (c + b) % W).ravel(); t = np.concatenate([np.stack([f(0, 0), f(0, 1), f(1, 0)], 1), np.stack([f(0, 1), f(1, 1), f(1, 0)], 1)]); n = normals(v, t)
    if (n * v)[:, [0, 2]].sum() > 0: t = t[:, ::-1]; n = -n
    for i, b in enumerate(L['crust']):   # and the few that somebody can: torn from the crust, with their icicles
        c, h = np.array(b['c']), np.array(b['h']); g = Grid(c - h - [1.3, 6, 1.3], c + h + 1.3, .22); F = np.full(g.shape, 9., 'f4'); broken(F, g, [(b['c'], b['h'], b['yaw'], 0, 0, False)], .6); q = np.random.default_rng(70 + i).random((12, 4))
        for e in q: o = c + [(e[0] - .5) * h[0] * 1.7, -h[1] * .7, (e[1] - .5) * h[2] * 1.7]; spike(F, g, o, o - [0, 1.4 + 3.2 * e[2] ** 2, 0], .3 + .5 * e[3], .06, .5)
        vv, ff = g.skin(F, 200); vv, ff = thin(vv, ff, 5000); nn = normals(vv, ff); sk, _ = rays(vv, nn, ff, 24, 9., .15); cav = cavity(g, F, vv, .7); keep(f'crust{i}', vv, nn, ff, np.stack([sk, np.full(len(vv), .6), np.clip(.5 + cav, 0, 1), np.clip(.5 - cavity(g, F, vv, .35) * 2, 0, 1)], 1))
    sky, sun = rays(v, n, t, 28, 60, .3); o = out; soft = gaussian_filter(o, 3, mode='wrap'); keep('pit', v, n, t, np.stack([np.clip(sky * 1.5, .1, 1), np.full(len(v), .35), np.clip(.2 + (soft - o).ravel() * .5, 0, 1), np.clip(.5 + (soft - o).ravel() * .6, 0, 1)], 1))
def stone(g, F, vv, ff, name, lamp, step, far=70):
    """Baked for rock: open sky, whether the far lamp of the place reaches it, hollows, edges."""
    nn = normals(vv, ff); t = BVHTree.FromPolygons([Vector(p) for p in vv], [tuple(map(int, q)) for q in ff]); H = halton(24); r = np.sqrt(H[:, 0]); h = np.stack([r * np.cos(6.28318 * H[:, 1]), r * np.sin(6.28318 * H[:, 1]), np.sqrt(1 - H[:, 0])], 1); sky = np.zeros(len(vv), 'f4'); sun = np.zeros(len(vv), 'f4')
    for i in range(len(vv)):
        m = Vector(nn[i]); a = Vector((0, 1, 0)) if abs(m.y) < .9 else Vector((1, 0, 0)); b = m.cross(a).normalized(); c = b.cross(m); o = Vector(vv[i]) + m * .3; k = 0.
        for x, y, z in h: d = t.ray_cast(o, b * x + c * y + m * z, 16)[3]; k += 1 if d is None else (d / 16) ** .5
        sky[i] = k / 24; hit = 0
        for j in ((0, 0, 0), (3, 1, 0), (-2, 2, 2), (0, -2, -3)): d = Vector(lamp) + Vector(j) - o; l = d.length; hit += t.ray_cast(o, d / l, min(l, far))[0] is None
        sun[i] = hit / 4
    cav = cavity(g, F, vv, 1.4); C = np.stack([sky, sun, np.clip(.5 + cav * .9, 0, 1), np.clip(.5 - cavity(g, F, vv, .7) * 1.6, 0, 1)], 1); q = np.floor((vv[ff].mean(1)[:, 2] + 100) / step).astype(int)
    for b in range(q.max() + 1):
        t2 = ff[q == b]
        if len(t2): u, inv = np.unique(t2, return_inverse=True); keep(f'{name}{b}', vv[u], nn[u], inv.reshape(-1, 3), C[u])
def cracked(X, Y, Z, f, o):
    """Stone that has split along planes: flat from one crack to the next, and never two cracks alike."""
    w = 1.6 * fbm(X, Y, Z, .07, 2); return noise(np.floor(X * f + w) * 7.3 + o, np.floor(Y * f * .7 + .6 * w + .3 * noise(X, Y, Z, .2)) * 5.9, np.floor(Z * f - w) * 6.7, 1.37)
def spike(F, g, a, b, r0, r1, k):
    m = r0 + k + .8; sl = tuple(slice(max(0, int((min(u, w) - m - o) / g.cell)), max(0, int((max(u, w) + m - o) / g.cell) + 2)) for u, w, o in zip(a, b, g.lo)); X, Y, Z = np.meshgrid(*(g.ax[i][sl[i]] for i in range(3)), indexing='ij')
    if X.size: F[sl] = smin(F[sl], (limb(X, Y, Z, a, b, r0, r1) + .22 * fbm(X, Y * .25, Z, .9, 2) * r0).astype('f4'), k)
def cave():
    """"Not any palace corridor ... but dungeon natural, with floor uneven and unease of light" (34.97-99). One mass of split rock: the vault, the floor broken open round him, the chasm behind him, and all that is climbed."""
    g = Grid((-70, -80, -86), (106, 78, 86), .6); F = np.empty(g.shape, 'f4'); R = np.random.default_rng(12); FY = -46.
    for i in range(0, g.shape[0], 24):
        X, Y, Z = g.x[i:i + 24], g.y, g.z; X, Y, Z = np.broadcast_arrays(X, Y, Z); rho = np.hypot(X - 15, Z); s = np.clip((Y + 41) / 116, 0, .9995); low = smooth(-26, -40, Y); R0 = 80 * (1 - s * s) ** .275
        big = 5.5 * fbm(X, Y * .55, Z, .045, 3) + 4.8 * cracked(X, Y, Z, .085, 0) + 2.4 * cracked(X, Y, Z, .21, 4) + 1.2 * fbm(X, Y * .3, Z, .11, 3, True) + .35 * fbm(X, Y, Z, .5, 3); bed = 1.5 * noise(0 * X, Y + 3 * noise(X, 0 * Y, Z, .03), 0 * Z, (.1, .16, .1))   # beds of rock, one standing out above another
        out = big + bed; out = out * (1 - .55 * low) + 2.2 * low; wall = R0 + out - rho
        chasm = np.maximum(np.maximum(-30 - X, X - 18), Z + 36) + .7 * cracked(X, Y, Z, .3, 7) + .5 * fbm(X, Y * .5, Z, .3, 3); hole = np.maximum(np.abs(X) - 45.6, np.abs(Z) - 35.6) + .6 * cracked(X, Y, Z, .35, 2) * smooth(-46, -47.5, Y); gap = np.minimum(hole, chasm)
        yb = FY - 3 - 3.5 * (.5 + .5 * fbm(X, Y * 0, Z, .12, 4, True)) - 1.4 * cracked(X, 0 * Y, Z, .2, 3); yb = yb - 40 * smooth(9, 2, chasm) * (Z < -30)
        door = 8.8 + .7 * cracked(X, Y, Z, .3, 5) + .8 * fbm(X, Y, Z, .3, 3) - np.hypot(Y + 39.6, Z - 48); door = np.where(X > 66, np.minimum(door, (X - 66) * .6), -9); rock = np.maximum(np.maximum(wall, door), yb - Y)
        yf = FY - .02 + .13 * fbm(X, 0 * Y, Z, .35, 4) + .1 * cracked(X, 0 * Y, Z, .33, 9) + 3.2 * smooth(76.6, 82, rho) * (1 + .5 * fbm(X, 0 * Y, Z, .3, 3)) * np.where((X > 62) & (np.abs(Z - 48) < 16), 0, 1); floor = np.maximum(np.maximum(Y - yf, -gap), yb - Y); F[i:i + 24] = smin(rock, floor, .9)
    jobs = []; door = lambda x, z: math.hypot(x - 79, z - 48) < 15; void = lambda x, z: -33 < x < 21 and z < -33 or abs(x) < 47 and abs(z) < 37
    boxes = [b for b in L['rock'] if b['c'][0] < 100 and b['c'][1] + b['h'][1] > -52]
    broken(F, g, [(b['c'], b['h'], b['yaw'], 0, 0, False) for b in boxes], .7)
    for i in range(260):   # what has come down from the wall
        t = R.random() * 6.283; r = R.random(7); sz = .5 + r[0] ** 2.5 * 2.6; q = 77.6 + sz + R.random() * 2.5; x, z = 15 + math.cos(t) * q, math.sin(t) * q   # nobody can walk there
        if not door(x, z) and not void(x, z): jobs.append(((x, FY + (q - 77) * .5 + sz * .2, z), (sz, sz * (.5 + r[1] * .4), sz * (.6 + r[2] * .4)), r[3] * 6.28, (r[4] - .5) * 1.1, (r[5] - .5) * 1.1, False))
    for b in boxes:        # and what has split from everything that stands
        c, h, yaw = b['c'], b['h'], b['yaw']; cs, sn = math.cos(yaw), math.sin(yaw)
        if c[1] + h[1] < FY + 2.5 or c[1] < -52: continue
        for i in range(int((h[0] + h[2]) * 1.3)):
            f = i % 4; r = R.random(7); u = r[0] * 2 - 1; sz = .16 + r[1] ** 2 * .42; lx, lz = [(u * h[0], h[2] + sz * .3), (u * h[0], -h[2] - sz * .3), (h[0] + sz * .3, u * h[2]), (-h[0] - sz * .3, u * h[2])][f]; x, z = c[0] + lx * cs + lz * sn, c[2] - lx * sn + lz * cs
            if not void(x, z): jobs.append(((x, FY + sz * .3, z), (sz * 1.3, sz, sz), r[2] * 6.28, (r[3] - .5), (r[4] - .5), False))
    broken(F, g, jobs)
    for i in range(120):   # stone that drips from the vault, in families
        fam = i // 6; q = np.random.default_rng(100 + fam).random(2); r = R.random(5); t = q[0] * 6.283 + (r[0] - .5) * .22; rr = 80 * (.35 + .6 * q[1] ** .6) + (r[1] - .5) * 9; x, z = 15 + math.cos(t) * rr, math.sin(t) * rr; s = math.sqrt(max(0, 1 - (min(rr, 79) / 80) ** (1 / .275))); y = -41 + 116 * s + 5; l = 9 + r[2] ** 2 * 22
        if y > -14: spike(F, g, (x, y, z), (x + (r[3] - .5), y - 5 - l, z), 1 + l * .075, .14, 1.6)
    for i in range(46):    # and stands where it dripped
        t = R.random() * 6.283; r = R.random(3); q = 78.6 + r[0] * 2.5; x, z = 15 + math.cos(t) * q, math.sin(t) * q; l = 3 + r[1] ** 2 * 9
        if not door(x, z) and not void(x, z): spike(F, g, (x, FY - 1, z), (x, FY + l, z), .7 + l * .12, .2, 1.1)
    v, f = g.skin(F, 700); m = v[f].mean(1); f = f[~((m[:, 0] > 104) | (m[:, 1] < -78.5))]; u, f = np.unique(f, return_inverse=True); v, f = thin(v[u], f.reshape(-1, 3), 190000); stone(g, F, v, f, 'cave', (48, 2, 62), 46)
def shaft():
    """"That tomb", which a stream has gnawed (34.128-132): a well fluted by water, and the stair of split stone that climbs it."""
    g = Grid((92, -51, 11), (164, 72, 85), .46); F = np.empty(g.shape, 'f4'); T = np.array(L['tomb']); R = np.random.default_rng(3)
    for i in range(0, g.shape[0], 32):
        X, Y, Z = np.broadcast_arrays(g.x[i:i + 32], g.y, g.z); px, pz = X - 128, Z - 48; rho = np.hypot(px, pz); a = np.arctan2(pz, px); r0 = np.interp(Y, np.arange(121) - 48., T); lip = smooth(60, 68, Y)
        ux, uz = px / np.maximum(rho, .1), pz / np.maximum(rho, .1); flute = 1.9 * (.5 + .5 * fbm(ux * 27 + .06 * Y, Y * .05, uz * 27, .21, 4, True)) + 1.3 * (.5 + .5 * cracked(X, Y, Z, .2, 1)) + .7 * cracked(X, Y, Z, .5, 6) + .5 * fbm(X, Y * .5, Z, .5, 3) + 1.1 * noise(0 * X, Y + 2 * noise(X, 0 * Y, Z, .06), 0 * Z, (.1, .23, .1))
        wall = r0 + .3 + flute * (1 - .75 * lip) - rho; door = 8.8 + .6 * cracked(X, Y, Z, .3, 5) - np.hypot(Y + 39.6, Z - 48); door = np.where(X < 112, door, -9); F[i:i + 32] = np.minimum(np.maximum(wall, door), Y + 47.6 + .5 * fbm(X, 0 * Y, Z, .3, 3))
    broken(F, g, [(b['c'], b['h'], b['yaw'], 0, 0, False) for b in L['rock'] if b['c'][0] > 92], .62)
    v, f = g.skin(F, 700); m = v[f].mean(1); f = f[~((m[:, 0] < 102.5) & (m[:, 1] < -30) | (m[:, 1] > 69.5) | (m[:, 1] < -48.5))]; u, f = np.unique(f, return_inverse=True); v, f = thin(v[u], f.reshape(-1, 3), 150000); stone(g, F, v, f, 'shaft', (128, 66, 48), 200, 110)
def turned(b, c, h, x, y, z, k, wob=0):
    """Distance to a level's box with its corners rounded by k. Its top and foot stay where the feet expect them."""
    cs, sn = math.cos(b['yaw']), math.sin(b['yaw']); p, w = x - c[0], z - c[2]; lx, lz = p * cs - w * sn, p * sn + w * cs
    q = [np.maximum(np.abs(lx) - h[0] + k + wob, 0), np.maximum(np.abs(y - c[1]) - h[1] + k, 0), np.maximum(np.abs(lz) - h[2] + k + wob, 0)]; return np.sqrt(q[0] ** 2 + q[1] ** 2 + q[2] ** 2) - k
def flesh(name, g, d, tris, drop=None, whole=1500):
    v, f = g.skin(d.astype('f4'), whole)
    if drop: m = v[f].mean(1); f = f[~drop(m)]; u, f = np.unique(f, return_inverse=True); v, f = v[u], f.reshape(-1, 3)
    if len(f) > tris: v, f = thin(v, f, tris)
    n = normals(v, f); sky, _ = rays(v, n, f, 24, 13., .3); keep(name, v, n, f, np.stack([sky, np.ones(len(v)), .5 + cavity(g, d, v) * .9, np.ones(len(v))], 1))
def hand():
    """His free hand, that has broken out of the ice and claws at the air. Put together from the pieces limbs() carves for the fight, so run that first."""
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{OUT}/limbs.glb'); bpy.context.view_layer.update(); src = {}
    for o in bpy.context.scene.objects:
        if o.type == 'MESH' and o.name.startswith('free-'):
            m = o.data; m.transform(o.matrix_world); m.calc_loop_triangles(); n = len(m.vertices); v = np.empty(n * 3, 'f4'); m.vertices.foreach_get('co', v); t = np.empty(len(m.loop_triangles) * 3, 'i4'); m.loop_triangles.foreach_get('vertices', t); a = m.color_attributes[0]; c = np.empty(len(a.data) * 4, 'f4'); a.data.foreach_get('color', c); c = c.reshape(-1, 4)[:, 2]
            if a.domain == 'CORNER': q = np.empty(len(m.loops), 'i4'); m.loops.foreach_get('vertex_index', q); w = np.zeros(n, 'f4'); w[q] = c; c = w
            src[o.name] = (v.reshape(-1, 3)[:, [0, 2, 1]] * [1, 1, -1], t.reshape(-1, 3), c)
    def at(p, a, b, c):   # three.js: X, then Y, then Z
        X, Y, Z = (np.eye(4) for _ in range(3)); X[1:3, 1:3] = [[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]; Y[0, 0] = Y[2, 2] = math.cos(b); Y[0, 2] = math.sin(b); Y[2, 0] = -math.sin(b); Z[:2, :2] = [[math.cos(c), -math.sin(c)], [math.sin(c), math.cos(c)]]; T = np.eye(4); T[:3, 3] = p; return T @ X @ Y @ Z
    wrist = at((66, 9, 92), 0, -.75, 0) @ at((0, 0, 0), .32, 0, -.1); parts = [('free-forearm', wrist @ at((0, 0, 0), -.2, 0, .06) @ at((0, -74, 0), 0, 0, 0), 12000), ('free-palm', wrist, 11000)]
    for i, (p, l, k, k2) in enumerate([((-7.2, 6.8, 1.6), 7.4, .5, .55), ((-4.9, 14.2, -.3), 8.4, .28, .62), ((-1.6, 15.2, -.6), 9.4, .42, .5), ((1.8, 14.6, -.4), 8.8, .6, .66), ((4.9, 13., .2), 6.8, .8, .5)]):   # no two fingers bent alike
        a = wrist @ at(p, *((.08 + k * .55, .9, .62) if i == 0 else (.08 + k * 1.35, 0, (2.5 - i) * .075))); parts += [(f'free-{i}a', a, 2600), (f'free-{i}b', a @ at((0, l, 0), .12 + k2 * (.9 if i == 0 else 1.6), 0, 0), 3000)]
    V, N, F, C, n = [], [], [], [], 0
    for name, M, tris in parts:
        v0, f0, c0 = src[name]; v0 = v0 @ M[:3, :3].T + M[:3, 3]; f0 = f0[(v0[f0].mean(1)[:, 1] > -3)]; u, f = np.unique(f0, return_inverse=True); vv, ff = thin(v0[u], f.reshape(-1, 3), tris); V.append(vv); N.append(normals(vv, ff)); F.append(ff + n); C.append(c0[cKDTree(v0).query(vv)[1]]); n += len(vv)
    v, n, f = np.concatenate(V), np.concatenate(N), np.concatenate(F); sky, sun = rays(v, n, f, eps=.4); keep('hand', v, n, f, np.stack([sky, sun, np.concatenate(C), np.ones(len(v))], 1))
def flank():
    """"From fell to fell descended downward then, between the thick hair and the frozen crust" (34.74-75). His flank, the haunch and the two thighs, with the rolls of matted hide he is climbed by. Hair hangs towards the centre of the earth, so past it, it hangs the other way."""
    C = -84.; g = Grid((-58, -122, -25), (58, -8, 42), .42); x, y, z = g.x, g.y, g.z; T = np.array(L['trunk']); A, B = np.interp(y, T[:, 0], T[:, 1]), np.interp(y, T[:, 0], T[:, 2]); se = lambda px, pz, a, b, n: ((np.abs(px) / a) ** n + (np.abs(pz) / b) ** n) ** (1 / n)
    d = np.maximum((se(x, z, A, B, 3.6) - 1) * np.minimum(A, B), (C - 7) - y)
    P = [(19.5, 4, 0, 20.5, 26), (20, -8, 0, 20.6, 27.6), (21.5, -32, .5, 18.6, 27.4), (24, -48, 2, 15.5, 22)]; Y = np.array([C + q[1] for q in P])[::-1]; at = lambda i: np.interp(y, Y, np.array([q[i] for q in P])[::-1])
    for s in (-1, 1): d = smin(d, np.maximum((se(x - s * at(0), z - at(2), at(3), at(4), 2.7) - 1) * at(3), y - C - 6), 5)
    down = np.where(y > C, 1., -1.); pull = 5 * noise(x, y, z, .06); mus = 1.5 * fbm(x + pull, y * .3, z + pull, .085, 3, True)   # long muscle, and hide that has slipped over it in folds
    fold = 1.1 * np.maximum(0, fbm(x + pull, y + 6 * noise(x, y * 0, z, .05), z, (.05, .15, .05), 3, True) - .25); strand = .5 * fbm(x + pull * .5, y * .09, z + pull * .5, .55, 3, True) * smooth(-.2, .3, noise(x, y * .6, z, .09))
    near = 1 - .75 * smooth(8, 16, z) * smooth(34, 26, np.abs(y - C)); d = d - .15 - (.3 + .36 * mus + fold + strand) * near;   # held in where people stand close and the camera needs the room
    R = np.random.default_rng(34); F = d.astype('f4'); axle = None
    def lock(a, out, l, r):   # a rope of matted hair, that lies on him and curls out at the end
        s = -1. if a[1] > C else 1.; b = a + np.array([(R.random() - .5) * .5, s * l * .55, (R.random() - .5) * .5]) + out * .15; c = b + np.array([(R.random() - .5) * .7, s * l * .45, (R.random() - .5) * .7]) + out * (.1 + .35 * R.random()); spike(F, g, a, b, r, r * .72, .35); spike(F, g, b, c, r * .72, .1, .25)
    for b in L['fell']:
        c, h = np.array(b['c']), b['h']; reach = [max(h[0], h[2]) + 3.5, h[1] + 4, max(h[0], h[2]) + (9 if c[2] > 20 else 3.5)]; sl = tuple(slice(max(0, int((c[k] - reach[k] - g.lo[k]) / g.cell)), max(0, int((c[k] + reach[k] - g.lo[k]) / g.cell) + 2)) for k in range(3)); X, Y2, Z = np.meshgrid(*(g.ax[i][sl[i]] for i in range(3)), indexing='ij')
        s = 1. if c[1] > C else -1.; under = smooth(.2, -1, (Y2 - c[1]) * s / h[1]); wob = .3 * fbm(X, Y2 * .3, Z, .45, 3) + .28 * fbm(X, Y2 * .1, Z, 1.1, 2, True) + under * .9 * (.4 + .5 * noise(X, Y2, Z, .3)); q = turned(b, c, h, X, Y2, Z, min(.5, h[1] * .6), wob)
        if b['axle']: axle = b; continue
        if h[1] > 3: q = q + .45 * fbm(X, Y2 * .12, Z, .8, 3, True)
        if c[2] > 20: q = smin(q, turned(b, c - [0, -s * .25, 4.], [h[0] - .35, h[1] - .25, h[2] + 4.], X, Y2, Z, .5, wob), .5)   # it grows out of him
        F[sl] = smin(F[sl], q.astype('f4'), .8)
        cs, sn = math.cos(b['yaw']), math.sin(b['yaw'])
        for i in range(int((h[0] + h[2]) * 4.2)):   # fringe under the lip
            f = i % 4; u = R.random() * 2 - 1; lx, lz = [(u * h[0], h[2]), (u * h[0], -h[2]), (h[0], u * h[2]), (-h[0], u * h[2])][f]; ox, oz = [(0, 1), (0, -1), (1, 0), (-1, 0)][f]; out = np.array([ox * cs + oz * sn, 0, -ox * sn + oz * cs]); p = np.array([c[0] + lx * cs + lz * sn, c[1] + s * (h[1] * (.55 - 1.2 * R.random())), c[2] - lx * sn + lz * cs]) - out * .35; lock(p, out, 1.1 + 2.3 * R.random() ** 1.6, .2 + .2 * R.random())
    tops = [(np.array(b['c']), b['h']) for b in L['fell'] + L['moving']]
    for i in range(4200):   # and hair in ropes wherever nobody is climbing
        t = R.random() * math.pi * 1.2 - .1 * math.pi; yy = -12 - R.random() * 106; a, b = np.interp(yy, T[:, 0], T[:, 1]), np.interp(yy, T[:, 0], T[:, 2]); cl = noise(np.array([math.cos(t) * 40]), np.array([yy]), np.array([math.sin(t) * 40]), .1)[0]
        if cl < -.16: continue
        dirn = np.array([math.cos(t), 0, math.sin(t)]); q = 62.; k = None
        for q in np.arange(60, 14, -.42):   # inwards until his skin
            p = np.array([dirn[0] * q, yy, dirn[2] * q * .8]); i3 = ((p - g.lo) / g.cell).astype(int)
            if (i3 < 0).any() or (i3 >= g.shape).any(): continue
            if F[tuple(i3)] < .1: k = p; break
        if k is None or any(abs(k[0] - c[0]) < h[0] + 1.6 and abs(k[2] - c[2]) < h[2] + 2 and -3 < (k[1] - c[1]) * (1 if c[1] > C else -1) < 7.5 for c, h in tops): continue
        out = dirn / np.linalg.norm(dirn); lock(k - out * .1, out, 2.2 + 4.5 * R.random() ** 1.5, .28 + .3 * R.random())
    F = np.maximum(F, np.maximum(y + 9, -121 - y)); flesh('flank', g, F, 190000, lambda m: (m[:, 2] < -22) | (m[:, 1] > -9.6) | (m[:, 1] < -120.4))
    for b in L['moving']:   # the rolls that slide, each cut loose from the rest
        if ':fell:' not in b['id']: continue
        c, h = np.array(b['c']), np.array(b['h']); g = Grid(c - h - [1.2, 3.6, 1.2], c + h + 1.2, .22); x, y, z = g.x, g.y, g.z; under = smooth(.2, -1, (y - c[1]) / h[1]); F = turned(b, c, h, x, y, z, .5, .3 * fbm(x, y * .3, z, .45, 3) + .28 * fbm(x, y * .1, z, 1.1, 2, True) + under * .9 * (.4 + .5 * noise(x, y, z, .3))).astype('f4')
        for i in range(26): f = i % 4; u = R.random() * 1.8 - .9; ox, oz = [(0, 1), (0, -1), (1, 0), (-1, 0)][f]; lx, lz = [(u * h[0], h[2]), (u * h[0], -h[2]), (h[0], u * h[2]), (-h[0], u * h[2])][f]; out = np.array([ox, 0, oz]); lock(np.array([c[0] + lx, c[1] + h[1] * (.4 - R.random()), c[2] + lz]) - out * .4, out, 1. + 1.8 * R.random(), .2 + .16 * R.random())
        flesh('slide' + b['id'].split(':')[2], g, F, 5000, None, 200)
    c, h = np.array(axle['c']), axle['h']; g = Grid(c - h - 1.4, c + h + 1.4, .2); x, y, z = g.x, g.y, g.z; wob = .25 * fbm(x, y * .3, z, .5, 3) + .25 * fbm(x, y * .1, z, 1.2, 2, True); flesh('axle', g, turned(axle, c, h, x, y, z, .25, wob) + .02 * fbm(x, y, z, .7, 2), 6000)
def legs():
    """"And I beheld him upward hold his legs" (34.90). From the thighs to the claws, as he stands before the world turns. The hide is that of flank(), which ends inside this."""
    C = -84.; g = Grid((-52, -236, -34), (52, -106, 48), .5); x, y, z = g.x, g.y, g.z; d = np.full(g.shape, 60., 'f4'); u = y - C; bare = smooth(-60, -112, u)
    P = np.array([(20, -8, 0, 20.6, 27.6), (21.5, -32, .5, 18.6, 27.4), (24, -48, 2, 15.5, 22), (25.6, -62, 5, 11.6, 13), (26.6, -74, 5, 9.6, 11), (28, -92, 0, 8, 9), (29, -108, -4, 6.8, 7.5), (30, -124, -6, 5.6, 7), (30, -134, -6, 6, 7)])[::-1]; at = lambda i: np.interp(u, P[:, 1], P[:, i]).astype('f4')
    for s in (-1, 1):
        X = x * s; L_ = lambda a, b, r0, r1: limb(X, u, z, a, b, r0, r1)
        e = np.maximum((((np.abs(X - at(0)) / at(3)) ** 2.7 + (np.abs(z - at(2)) / at(4)) ** 2.7) ** (1 / 2.7) - 1) * at(3), -134 - u)
        for a, b, r0, r1, k in [((16.5, -34, 13), (22, -60, 14), 9, 5.5, 3), ((31, -30, 9), (30.5, -59, 11), 9.5, 5, 3), ((23, -26, 18), (25.5, -61, 16), 10, 4.4, 3), ((14, -34, -12), (21, -72, -6), 10, 4, 3), ((31, -34, -13), (32, -72, -5), 10, 4, 3),   # thigh
                                ((26.4, -73, 15), (29.4, -122, 1), 3.6, 2.4, 2), ((21.8, -78, -4), (27, -103, -8), 8.6, 3.4, 2.4), ((32.5, -77, -4), (31.4, -105, -8), 9, 3.4, 2.4), ((33.6, -76, 6), (33, -108, 1), 6, 2.8, 2), ((29.4, -98, -11), (30, -132, -15), 3.2, 2.8, 2),   # shank
                                ((30, -128, -4), (32, -140, 23), 8.4, 5.4, 4), ((30, -132, -10), (30, -140, -14), 7, 6.4, 3), ((25, -136, 4), (28, -141, 24), 4.6, 4, 2.5), ((36, -139, 0), (39, -142.5, 21), 4.4, 3.4, 2.5), ((30, -138.5, -12), (33, -140.6, 14), 5.8, 4.8, 2.5)]: e = smin(e, L_(a, b, r0, r1), k)
        e = smin(e, ball(X, u, z, (25.6, -66, 16.5), (6, 6.6, 4.6)), 1.6); e = smin(e, ball(X, u, z, (23.6, -126, -4.5), (3.4, 4.4, 4)), 1.4); e = smin(e, ball(X, u, z, (36.2, -127.5, -6), (3.4, 4.4, 4)), 1.4)
        for i, (x0, x1, r, l) in enumerate([(25.8, 24.6, 3.5, 11), (29.8, 29.8, 2.5, 12.4), (33, 34, 2.4, 11.6), (36, 38, 2.2, 10), (38.8, 41.6, 2, 8)]):
            m = (x0 + (x1 - x0) * .55, -140.2, 23 + l * .55); t = (x1, -143.2, 23 + l); e = smin(e, L_((x0, -141.5, 20), m, r, r * .9), 1); e = smin(e, L_(m, t, r * .92, r * .74), .6); e = smin(e, L_((t[0], t[1] + .5, t[2] - .4), (t[0] + .3, t[1] - .2, t[2] + r * 1.7), r * .56, r * .34), .35); e = smin(e, L_((t[0] + .3, t[1] - .2, t[2] + r * 1.7), (t[0] + .6, t[1] - 2.6, t[2] + r * 2.9), r * .34, .12), .2)
            e = smin(e, L_((30 + (x0 - 30) * .4, -127, 4), (x0, -138.6, 20), .9, 1), 1.3)   # cords to each toe
        e = smax(e, -146.4 - u + .5 * fbm(X, 0 * u, z, .2, 3), 1.5); d = smin(d, e, 1.5)
    pull = 5 * noise(x, y, z, .06); d = d - .45 - .54 * fbm(x + pull, y * .3, z + pull, .085, 3, True) * (1 - bare * .5) - 1.1 * np.maximum(0, fbm(x + pull, y + 6 * noise(x, y * 0, z, .05), z, (.05, .15, .05), 3, True) - .25) * (1 - .7 * bare) - .5 * fbm(x + pull * .5, y * .09, z + pull * .5, .55, 3, True) * smooth(-.2, .3, noise(x, y * .6, z, .09)) * (1 - bare)
    crease = smooth(-120, -138, u) * .22 * np.maximum(0, fbm(x, y, z, .55, 3, True) - .2); F = (d + crease + .12 * fbm(x, y, z, .8, 3)).astype('f4'); R = np.random.default_rng(90); n = 0
    for i in range(3400):   # hair hangs towards the centre, so when he stands on his head it hangs down
        s = R.choice([-1, 1]); q = -28 - 92 * R.random() ** 1.25; t = R.random() * 6.283; cx, cz = float(np.interp(q, P[:, 1], P[:, 0])) * s, float(np.interp(q, P[:, 1], P[:, 2])); o = np.array([math.cos(t), 0, math.sin(t)])
        if noise(np.array([cx + o[0] * 14]), np.array([q * .8]), np.array([cz + o[2] * 14]), .1)[0] < -.24 + .6 * (-q - 28) / 92: continue
        for r in np.arange(34, 3, -.5):
            i3 = ((np.array([cx + o[0] * r, C + q, cz + o[2] * r]) - g.lo) / g.cell).astype(int)
            if (i3 >= 0).all() and (i3 < g.shape).all() and F[tuple(i3)] < .1: break
        else: continue
        k = np.array([cx + o[0] * r, C + q, cz + o[2] * r]) - o * .15; l = 2.6 + 5 * R.random() ** 1.5; b = k + np.array([(R.random() - .5) * .6, l * .55, (R.random() - .5) * .6]) + o * .25; w = .32 + .3 * R.random(); spike(F, g, k, b, w, w * .72, .35); spike(F, g, b, b + np.array([(R.random() - .5) * .8, l * .45, (R.random() - .5) * .8]) + o * (.15 + .5 * R.random()), w * .72, .12, .25); n += 1
    print('ropes', n); flesh('legs', g, np.maximum(F, y + 107.5), 110000, lambda m: m[:, 1] > -108.2)
def hollow():
    """The hollow at the centre: its roof, once the world has turned, and what hangs there because it has "nowhere further to fall" (34.110-111)."""
    C = -84.; g = Grid((-128, -88, -128), (128, -44, 128), .9); F = np.empty(g.shape, 'f4'); T = np.array(L['trunk']); a0, b0 = [float(np.interp(-46, T[:, 0], T[:, i])) + 13.8 for i in (1, 2)]
    for i in range(0, g.shape[0], 32):
        X, Y, Z = np.broadcast_arrays(g.x[i:i + 32], g.y, g.z); r = np.hypot(X, Z) + 1e-3; s = (np.abs(X / r / a0) ** 3.6 + np.abs(Z / r / b0) ** 3.6) ** (-1 / 3.6); w = np.clip((r - s) / (118 - s), 0, 1); u = np.clip((Y - C) / 42, 0, 1)
        top = C + 42 * np.sqrt(np.maximum(0, 1 - w ** 2.5)); wall = s + (118 - s) * np.maximum(0, 1 - u * u) ** .4; dy, dr = top - Y, wall - r; air = np.where((dy > 0) & (dr > 0), dy * dr / np.sqrt(dy * dy + dr * dr + 1e-6), -np.minimum(np.abs(dy), np.abs(dr)))   # metres to the rock, straight up or straight out, whichever is nearer
        out = 3.2 * (.5 + .5 * cracked(X, Y, Z, .1, 0)) + 2.2 * (.5 + .5 * cracked(X, Y, Z, .23, 4)) + 3 * (.5 + .5 * fbm(X, Y * .6, Z, .05, 3)) + .5 * fbm(X, Y, Z, .5, 3); F[i:i + 32] = air + out - .8
    R = np.random.default_rng(21)
    for i in range(150):   # stone teeth, in families
        fam = i // 5; q = np.random.default_rng(300 + fam).random(2); r = R.random(5); t = q[0] * 6.283 + (r[0] - .5) * .25; w = min(.93, max(.06, .1 + .75 * q[1] + (r[1] - .5) * .14)); ux, uz = math.cos(t), math.sin(t); s = (abs(ux / a0) ** 3.6 + abs(uz / b0) ** 3.6) ** (-1 / 3.6); rr = s + (118 - s) * w; y = C + 42 * math.sqrt(1 - w ** 2.5) + 4; l = 7 + r[2] ** 2 * 13; x, z = ux * rr, uz * rr
        if any(math.hypot(x - b['c'][0], z - b['c'][2]) < 13 for b in L['rock'] if b['c'][0] < 60 and b['c'][1] < -50): continue
        spike(F, g, (x, y, z), (x + r[3] - .5, y - 4 - l, z), 1 + l * .09, .15, 1.8)
    v, f = g.skin(F, 3000); m = v[f].mean(1); f = f[~((m[:, 1] > -46.6) | (m[:, 1] < -87) | (np.hypot(m[:, 0], m[:, 2]) > 126.5))]; u, f = np.unique(f, return_inverse=True); v, f = thin(v[u], f.reshape(-1, 3), 90000); stone(g, F, v, f, 'roof', (8, -72, 52), 300, 120)
    def island(name, b, tris, moves):
        c, h = np.array(b['c']), np.array(b['h']); g = Grid(c - h - [1.2, 5.5, 1.2], c + h + 1.2, .22); F = np.full(g.shape, 9., 'f4'); q = np.random.default_rng(int(abs(c[0]) * 7 + abs(c[2]))).random((6, 3))
        broken(F, g, [(b['c'], b['h'], b['yaw'], 0, 0, False)], .55); x, y, z = g.x, g.y, g.z; foot = c[1] - h[1]
        for e in q[:4]: o = np.array([c[0] + (e[0] - .5) * h[0] * 1.1, foot + .5, c[2] + (e[1] - .5) * h[2] * 1.1]); F = smin(F, (limb(x, y, z, o, o - [0, 1.6 + 2.8 * e[2], 0], min(h[0], h[2]) * .62, .3) + .9 * cracked(x, y, z, .7, 3) * .5 + .3 * fbm(x, y * .5, z, .8, 3)).astype('f4'), .5)   # torn out of the roof, root and all
        v, f = g.skin(F, 200); v, f = thin(v, f, tris); n = normals(v, f); sky, _ = rays(v, n, f, 24, 9., .15); cav = cavity(g, F, v, .7); keep(name, v, n, f, np.stack([sky * .8 + .2, np.full(len(v), .8), np.clip(.5 + cav * 1.4, 0, 1), np.clip(.5 - cavity(g, F, v, .35) * 2.4, 0, 1)], 1))
    k = 0
    for b in L['rock']:
        if b['c'][0] < 100 and b['c'][1] + b['h'][1] <= -52: island(f'isle{k}', b, 5000, False); k += 1
    for b in L['moving']:
        if b['id'].startswith('b:rock'): island('hung' + b['id'].split(':')[2], b, 5000, True)
    for i in range(4):   # loose stones, two metres across
        g = Grid((-1.7,) * 3, (1.7,) * 3, .11); x, y, z = g.x, g.y, g.z; o = i * 13.; q = np.random.default_rng(50 + i).random((5, 3)) - .5; d = np.sqrt(x * x * 1.2 + y * y * 1.5 + z * z) - 1.2
        for e in np.vstack([q, -q + .1]): n = e / np.linalg.norm(e); d = np.maximum(d, x * n[0] + y * n[1] + z * n[2] - (.62 + .4 * abs(e[0])))
        d = d + .1 * cracked(x + o, y, z, 1.7, i) + .1 * fbm(x + o, y, z, 1.6, 4); v, f = g.skin(d.astype('f4'), 60); v, f = thin(v, f, 220); n = normals(v, f); keep(f'loose{i}', v, n, f, np.stack([np.full(len(v), .75), np.full(len(v), .7), np.clip(.5 + cavity(g, d, v, .3) * 3, 0, 1), np.clip(.5 - cavity(g, d, v, .2) * 4, 0, 1)], 1))
def far():
    """The wall of the pit, hung with frozen falls. Never nearer than 260 m."""
    a = np.linspace(0, 2 * np.pi, 361)[:-1]; h = np.linspace(0, 1, 61) ** 1.1; A, H = np.meshgrid(a, h, indexing='ij'); X, Z = np.sin(A), np.cos(A); r = 330 + 60 * fbm(X * 3, 0 * H, Z * 3, 1.0, 3) + 70 * H; y = -8 + 330 * H; px, pz = X * r, Z * r
    fl = 34 * fbm(px, y * .16, pz, .016, 5, True) + 16 * np.floor(3 * (H * 3 + .5 * fbm(px, 0 * y, pz, .01, 2)) % 3) / 3 + 7 * fbm(px, y * .1, pz, .07, 4, True); r = r - fl; v = np.stack([X * r, y + 12 * fbm(px, y, pz, .012, 3), Z * r], -1).reshape(-1, 3); m = len(h); i = np.arange(360)[:, None]; j = np.arange(m - 1)[None]; p = lambda di, dj: ((i + di) % 360 * m + j + dj).ravel()
    f = np.concatenate([np.stack([p(0, 0), p(0, 1), p(1, 0)], 1), np.stack([p(1, 0), p(0, 1), p(1, 1)], 1)]); n = normals(v, f)
    if (n * v)[:, [0, 2]].sum() > 0: f = f[:, ::-1]; n = -n
    fl = fl.ravel(); q = gaussian_filter(fl.reshape(360, m), 4).ravel(); keep('far', v, n, f, np.stack([np.clip(.5 + (fl - q) / 30, 0, 1), np.ones(len(v)), np.zeros(len(v)), np.ones(len(v))], 1))
def dead():
    """"Some prone are lying, others stand erect ... Another, bow-like, face to feet inverts" (34.13-15). Rodin's Adam and a dying Seneca, thinned, folded, and never seen but through ice."""
    for k, (i, h, foot, bend) in enumerate([('7622f84a', 1.8, .1, 0), ('7622f84a', 1.8, .1, 1.7), ('1b14fe06', 1.7, .1, 0), ('ab11ebff', 1.8, 0, .5), ('7622f84a', 1.8, .1, 0)]):   # the last is for his mouths, seen from near
        v, n, f = scan(i); lo, hi = np.percentile(v, [.1, 99.9], axis=0); v = (v - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) * (h / (hi[1] - lo[1])); g = Grid(v.min(0) - .08, v.max(0) + .08, .022); d = field_of(g, v, n, .2); d = np.maximum(d, foot - g.y); vv, ff = g.skin(d); vv, ff = thin(vv, ff, 1000 if k < 4 else 9000)
        if bend: a = np.clip((vv[:, 1] - .7) / .5, 0, 1) * bend; y0 = np.minimum(vv[:, 1], .7); u = np.clip(vv[:, 1] - .7, 0, .5); w = np.maximum(vv[:, 1] - 1.2, 0); q = .5 / bend; vv = np.stack([vv[:, 0], y0 + q * np.sin(a) + w * np.cos(a) - vv[:, 2] * np.sin(a), q * (1 - np.cos(a)) + w * np.sin(a) + vv[:, 2] * np.cos(a)], 1)
        vv[:, 1] -= vv[:, 1].mean(); nn = normals(vv, ff); keep(f'dead{k}', vv, nn, ff, np.ones((len(vv), 4)))
if __name__ == '__main__':
    for w in sys.argv[4:]:
        if w == 'him': finish('him', *him()[:5])
        else: globals()[w]()
        export(w)
