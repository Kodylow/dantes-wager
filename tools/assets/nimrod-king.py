"""python3 tools/assets/nimrod-king.py <raw.glb> [cell metres, 0.1]   then   npx @gltf-transform/cli@4.5.1 meshopt raw.glb public/assets/body/nimrod-king.glb --level medium
Nimrod, sculpted by code: a king of clay over courses of burnt brick. Our own work, CC0.
Worked in the frame of src/sim/guardians/nimrod/plan.ts: metres, waist at the origin, Y up, faces +Z, his left hand on +X, T pose, palms down. No bone is turned at rest.
Meshes: `skin` clay with its bare patches cut out; `hand` the right hand past the wrist; `plates` the clay over each wound, as thick loose pieces; `brick` the courses that can be seen; `bricks` all the others, for the ruin;
`fist` the new hand of babel; `crown` bronze (crown, belt, rings); `horn`; `strap`; `shade` throws his shadow and is not seen.
Attributes: _a = occlusion, wound (1-9 in WOUNDS order) / 10, depth (0 rim to 1 middle; on bricks 0 bed to 1 face), kind / 10. _c = middle of the piece and a random number."""
import sys, os, json, time, numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import Out
OUT = sys.argv[1]; CELL = float(sys.argv[2]) if len(sys.argv) > 2 else .1; rnd = np.random.default_rng(1109); T0 = time.time()
say = lambda *a: print(f'{time.time() - T0:6.1f}s', *a, flush=True)
A = lambda *v: np.array(v, np.float32)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

# ---- noise ----
_g = rnd.random((64, 64, 64)).astype(np.float32); _g = np.pad(_g, (0, 1), 'wrap')
def noise(p, f=1.):
    """Value noise, -1 to 1."""
    q = np.mod(np.asarray(p) * f, 64); return map_coordinates(_g, q.reshape(-1, 3).T, order=1).reshape(q.shape[:-1]) * 2 - 1
def fbm(p, f=1., n=4): return sum(noise(np.asarray(p) + 17.3 * i, f * 2 ** i) / 2 ** i for i in range(n)) / 1.6

# ---- bones ----
B = {'Hips': (0, -3, -1.5), 'Spine1': (0, 1.5, -1.5), 'Spine2': (0, 6, -1.5), 'Chest': (0, 10.5, -1.5), 'Neck1': (0, 18, .5), 'Neck2': (0, 20, 1.8), 'Head': (0, 22, 2.6), 'Jaw': (0, 22.6, 3.4), 'Beard_0': (0, 20.4, 7), 'Beard_1': (0, 18.2, 7.6), 'Beard_2': (0, 16, 8.2), 'Horn_0': (0, 0, 0)}
PAR = {'Spine1': 'Hips', 'Spine2': 'Spine1', 'Chest': 'Spine2', 'Neck1': 'Chest', 'Neck2': 'Neck1', 'Head': 'Neck2', 'Jaw': 'Head', 'Beard_0': 'Jaw', 'Beard_1': 'Beard_0', 'Beard_2': 'Beard_1', 'Horn_0': 'Chest'}
FING = {'Index': (1.8, 4.1, .8), 'Middle': (.62, 4.5, .84), 'Ring': (-.58, 4.2, .8), 'Pinky': (-1.7, 3.4, .7)}; TH = [(39.6, 16.7, 1.9), (41.4, 16.4, 3.6), (43., 16.5, 4.5), (44.5, 16.7, 5.0)]
for s, S in ((1, 'Left'), (-1, 'Right')):
    m = lambda x, y, z: (s * x, y, z)
    B[S + 'Shoulder'] = m(3, 17, -.5); B[S + 'Arm'] = m(10.5, 17, 0); B[S + 'ForeArm'] = m(24, 17, 0); B[S + 'Hand'] = m(38, 17, 0); PAR[S + 'Shoulder'] = 'Chest'; PAR[S + 'Arm'] = S + 'Shoulder'; PAR[S + 'ForeArm'] = S + 'Arm'; PAR[S + 'Hand'] = S + 'ForeArm'
    for f, (z, l, r) in FING.items():
        for i, k in enumerate((0, .45, .76)): B[f'{S}{f}{i + 1}'] = m(43 + l * k - abs(z - .6) * .25, 17.1, z); PAR[f'{S}{f}{i + 1}'] = f'{S}{f}{i}' if i else S + 'Hand'
    for i in range(3): B[f'{S}Thumb{i + 1}'] = m(*TH[i]); PAR[f'{S}Thumb{i + 1}'] = f'{S}Thumb{i}' if i else S + 'Hand'
NAMES = list(B); IX = {n: i for i, n in enumerate(NAMES)}

# ---- the clay, as a distance field on the half x >= 0 ----
LO = A(-1.6, -13.5, -9.5); HI = A(49.2, 30.5, 10.5)
class Field:
    def __init__(s, lo, hi, cell): s.lo = lo; s.c = cell; s.n = np.ceil((hi - lo) / cell).astype(int) + 1; s.F = np.full(s.n, 9., np.float32); s.ax = [lo[i] + cell * np.arange(s.n[i], dtype=np.float32) for i in range(3)]
    def box(s, lo, hi):
        a = np.maximum(0, np.floor((lo - s.lo) / s.c).astype(int)); b = np.minimum(s.n, np.ceil((hi - s.lo) / s.c).astype(int) + 1); return tuple(slice(i, max(i, j)) for i, j in zip(a, b))
    def grid(s, sl): return [s.ax[i][sl[i]].reshape([-1 if j == i else 1 for j in range(3)]) for i in range(3)]
    def cap(s, a, b, ra, rb=None, k=.6, flat=(1, 1, 1), cut=False):
        """A round cone from a to b, melted in over k metres, squashed by flat."""
        rb = ra if rb is None else rb; a = A(*a); b = A(*b); f = A(*flat); m = f.min(); R = max(ra, rb) * f + k + s.c * 4
        sl = s.box(np.minimum(a, b) - R, np.maximum(a, b) + R); X = s.grid(sl); p = [(X[i] - a[i]) / f[i] for i in range(3)]; d = (b - a) / f; L = float(d @ d)
        t = np.clip((p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / L, 0, 1) if L > 0 else np.float32(0)
        q = np.sqrt((p[0] - d[0] * t) ** 2 + (p[1] - d[1] * t) ** 2 + (p[2] - d[2] * t) ** 2); s.put(sl, (q - (ra + (rb - ra) * t)) * m, k, cut)
    def ball(s, c, r, k=.6, cut=False, turn=0.):
        """An ellipsoid, turned about Z by `turn`."""
        c = A(*c); r = A(*r); R = np.full(3, r.max()) + k + s.c * 4; sl = s.box(c - R, c + R); X, Y, Z = s.grid(sl); x, y, z = X - c[0], Y - c[1], Z - c[2]
        if turn: co, si = np.cos(turn), np.sin(turn); x, y = x * co + y * si, y * co - x * si
        q = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2); g = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2); s.put(sl, (q * (q - 1) / np.maximum(g, 1e-4)).astype(np.float32), k, cut)
    def put(s, sl, d, k, cut):
        F = s.F[sl]
        if cut: d = -d; h = np.maximum(k - np.abs(F - d), 0) / k; s.F[sl] = np.maximum(F, d) + h * h * k * .25
        else: h = np.maximum(k - np.abs(F - d), 0) / k; s.F[sl] = np.minimum(F, d) - h * h * k * .25
    def at(s, p):
        p = np.asarray(p, np.float32); q = ((p if not s.half else p * A(1, 1, 1) + (np.abs(p[..., :1]) - p[..., :1]) * A(1, 0, 0)) - s.lo) / s.c; return map_coordinates(s.F, q.reshape(-1, 3).T, order=1, mode='nearest').reshape(p.shape[:-1])
    half = False
    def grad(s, p, e=None):
        e = e or s.c; return unit(np.stack([s.at(p + d) - s.at(p - d) for d in np.eye(3, dtype=np.float32) * e], -1))
def nets(F, lo, c):
    """Surface nets."""
    n = np.array(F.shape); S = F < 0; m = np.zeros(n - 1, np.int8); idx = [np.s_[i:i + n[0] - 1, j:j + n[1] - 1, k:k + n[2] - 1] for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    for q in idx: m += S[q]
    I = np.argwhere((m > 0) & (m < 8)); ids = np.full(n - 1, -1, np.int32); ids[tuple(I.T)] = np.arange(len(I)); P = np.zeros((len(I), 3), np.float32); cnt = np.zeros(len(I), np.float32)
    C = np.array([(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)])
    for a in range(8):
        for ax in range(3):
            if C[a][ax]: continue
            b = C[a].copy(); b[ax] = 1; fa = F[tuple((I + C[a]).T)]; fb = F[tuple((I + b).T)]; w = (fa < 0) != (fb < 0); t = np.where(w, fa / np.where(w, fa - fb, 1), 0); q = np.tile(C[a].astype(np.float32), (len(I), 1)); q[:, ax] += t; P += q * w[:, None]; cnt += w
    V = lo + (I + P / cnt[:, None]) * c; Q = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3; sl0 = [slice(1, -1)] * 3; sl1 = [slice(1, -1)] * 3; sl0[ax] = slice(0, -1); sl1[ax] = slice(1, None); a = S[tuple(sl0)]; b = S[tuple(sl1)]
        for flip, w in ((0, a & ~b), (1, b & ~a)):
            J = np.argwhere(w) + np.array([0 if i == ax else 1 for i in range(3)]); eu = np.eye(3, dtype=int)[u]; ev = np.eye(3, dtype=int)[v]; q = [ids[tuple((J - x).T)] for x in (eu + ev, ev, 0 * eu, eu)]; Q.append(np.stack(q[::-1] if flip else q, 1))
    Q = np.concatenate(Q); Q = Q[(Q >= 0).all(1)]; return V.astype(np.float32), np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])

def body(cell):
    f = Field(LO, HI, cell); f.half = True; c, b = f.cap, f.ball
    # Trunk: a tower that a king has been cut out of.
    c((0, -16, -1), (0, 1, -1), 8.4, 7.4, 1, (1.12, 1, .84)); c((0, 1, -.9), (0, 7, -.6), 6.9, 7.2, 2, (1.02, 1, .84)); b((0, 11.6, -.2), (9.6, 7.6, 6.9), 2); b((0, 15, -3.6), (9.2, 5, 3.8), 2)
    b((4.6, 13.9, 4.2), (4.9, 3.3, 3.9), .5, turn=-.12); b((5.6, 12.7, 3.9), (3.6, 2.2, 3.5), .8)            # breast
    c((8, 5.5, -1.6), (9.6, 13.5, -1.8), 2.4, 3.9, 1.6); c((7.1, 0, 0), (7.2, 5, .6), 2.2, 2.4, .8)          # back, flank
    for i, y in enumerate((9.1, 6.7, 4.3, 1.9)): b((2.2, y, 4.75 - .12 * i), (2.7, 1.42, 1.55), .5, turn=.08)  # belly, in courses
    b((1.9, -2.2, 4.4), (2.1, 3, 1.5), .35)
    for i in range(4): c((8.4 - .5 * i, 11.3 - 1.55 * i, 1.6), (6 - .25 * i, 10.2 - 1.6 * i, 4.2), 1, .7, .5)   # ribs' teeth
    c((0, 21.6, -.6), (8.6, 18.9, -.9), 3.3, 2.7, 1.6); c((1.3, 17.3, 4.4), (8.6, 18.4, 2.4), .95, .9, .5)     # yoke, collar bone
    c((0, 17, .2), (0, 23, 2.4), 4.1, 3.7, 1.4); c((.8, 17.4, 4.6), (3.1, 22.6, 2.8), .85, 1.1, .4)          # neck
    # Arm.
    b((10.9, 17.1, -.1), (4.2, 3.9, 4), 1.2); c((9.4, 17.7, 2.3), (15.6, 16.6, 1.4), 2.1, .8, .35); c((10.8, 18.9, -.2), (16.6, 17.6, -.1), 2.4, .8, .35); c((10, 17.6, -2.6), (15.4, 16.8, -1.6), 2.1, .8, .35)
    c((11, 17, 0), (24, 17, 0), 3, 2.4, .8); c((14.4, 17, 1.5), (21.6, 17, 1.2), 2.5, 1.4, .28); c((13.4, 16.8, -1.6), (20.6, 17, -1.3), 2.65, 1.5, .28); c((15.4, 15.1, -.1), (22, 15.8, -.1), 1.9, 1.2, .4)
    b((24, 17, 0), (2.4, 2.35, 2.45), .6); b((24.3, 17, -1.9), (1.4, 1.2, 1.05), .3); c((24, 17, 0), (38, 17, 0), 2.45, 1.6, .8)
    c((22.6, 18, 1.2), (33.4, 17.6, .9), 2.1, .95, .24); c((24.8, 16, 1.2), (34, 16.5, .6), 2.2, .95, .24); c((25, 17.8, -1.3), (34.4, 17.6, -.6), 2.1, .85, .24); c((25, 16, -1.1), (33, 16.5, -.6), 2, 1, .24)
    c((34, 17, 0), (39.4, 17, 0), 1.5, 1.6, .8, (1, .84, 1.16)); b((37.3, 17.7, -1.1), (.8, .7, .7), .5)
    # Hand.
    for z, l, r in FING.values():
        x0 = 43 - abs(z - .6) * .25; c((38.8, 17, z * .55), (x0, 17.05, z), 1.15, 1.02, .7); b((x0 + .05, 17.35, z), (.95, .95, .82), .3); c((x0, 17.1, z), (x0 + l * .45, 17.1, z), r, r * .92, .22)
        c((x0 + l * .45, 17.1, z), (x0 + l * .76, 17.08, z), r * .94, r * .85, .1); c((x0 + l * .76, 17.08, z), (x0 + l - r * .5, 17, z), r * .86, r * .72, .08)
        for k, q in ((.45, 1.06), (.76, .95)): b((x0 + l * k, 17.16, z), (r * .62, r * q, r * q), .16)
        for k in (.42, .48, .75, .79): b((x0 + l * k, 17.1 + r * 1.05, z), (.06, .1, r * .7), .1, cut=True)
        b((x0 + l - r * .62, 17.1 + r * .66, z), (r * .78, r * .2, r * .58), .06)
    c((39.4, 16.3, 1.4), TH[1], 1.35, 1.05, .6); c(TH[1], TH[2], 1.02, .9, .15); c(TH[2], (44.3, 16.7, 4.9), .92, .72, .1); b(TH[2], (.8, .98, .92), .15); b((40.4, 16.2, -1.4), (1.9, .95, 1), .6); b((41.8, 15.75, .2), (1.5, .45, 1.2), .5, cut=True)
    # Head. Nobody will see much of it under the brim, and that is as he would have it.
    b((0, 26.2, 2), (3.6, 3.7, 4.1), 1); b((0, 23.6, 3.6), (3, 3.3, 3.3), 1); c((1.5, 23.75, 5.75), (3, 24.4, 3.9), .95, 1, .3); c((0, 26, 6.5), (2.8, 26.1, 5.3), .8, .9, .25); c((0, 25.8, 6.3), (0, 23.9, 7.25), .42, .46, .25); c((0, 23.9, 7.2), (0, 23.45, 6.7), .44, .36, .15); b((.5, 23.6, 6.75), (.36, .36, .5), .12)
    b((1.45, 24.85, 6.7), (1.2, .92, 1.5), .22, cut=True); c((0, 21.1, 5), (2.2, 21.9, 3.4), 1.5, 1.2, .5); c((0, 22.75, 6.5), (1.3, 22.5, 6), .5, .45, .2); c((0, 21.15, 6.6), (1.2, 21.2, 6), .5, .4, .2); b((0, 21.95, 5.6), (2.3, .42, 2.6), .12, cut=True); b((0, 22, 3.9), (2.1, 1.35, 1.9), .3, cut=True)
    c((3.6, 25, 1.9), (3.7, 23.6, 2.3), .7, .5, .3, (.5, 1, 1)); return f
def full(f):
    k = int(round(1.6 / f.c)); a = f.F[k + 1:][::-1]; F = np.concatenate([a, f.F[k:]]); return F, A(-(f.n[0] - 1 - k) * f.c, f.lo[1], f.lo[2])
def dec(V, F, tris, keep=None):
    """Blender's quadric thinning. `keep`, 0 to 1 for each vertex, is how dearly it is held."""
    import bpy
    me = bpy.data.meshes.new('m'); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel().astype(np.int32)); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(len(F), dtype=np.int32) * 3); me.update(); me.validate()
    o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / len(F)); m.use_collapse_triangulate = True
    if keep is not None:
        g = o.vertex_groups.new(name='k'); q = np.round(1 - keep, 1)
        for v in np.unique(q): g.add(np.flatnonzero(q == v).tolist(), float(v), 'REPLACE')
        m.vertex_group = 'k'; m.vertex_group_factor = 1.
    dg = bpy.context.evaluated_depsgraph_get(); r = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); r.calc_loop_triangles(); v = np.empty(len(r.vertices) * 3, np.float32); r.vertices.foreach_get('co', v); t = np.empty(len(r.loop_triangles) * 3, np.int32); r.loop_triangles.foreach_get('vertices', t); bpy.data.objects.remove(o); return v.reshape(-1, 3), t.reshape(-1, 3)
def vnorm(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for i in range(3): np.add.at(N, F[:, i], n)
    return unit(N)

# ---- weights ----
def weights(P, jaw=True):
    """Which bones carry a point. Every point has at most four."""
    P = np.asarray(P, np.float32); W = np.zeros((len(P), len(NAMES)), np.float32); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; left = P[:, 0] >= 0
    chain = [('Hips', -99), ('Spine1', 0), ('Spine2', 4.6), ('Chest', 9), ('Neck1', 18.2 ), ('Neck2', 20.2), ('Head', 21.8)]; w = np.ones(len(P), np.float32)
    lift = np.where(y > 15, (3.6 - np.minimum(np.hypot(P[:, 0], (z - 1) * .9), 9)) * .45, 0)
    for i in range(len(chain) - 1, 0, -1): q = ss(chain[i][1] - (1.1 if i > 3 else 2.2), chain[i][1] + (1.1 if i > 3 else 2.2), y + (np.minimum(lift, 0) if i > 3 else 0)) * w; W[:, IX[chain[i][0]]] = q; w = w - q
    W[:, 0] = w; f = z > 3.0
    if jaw: j = ((y < 21.95) & (y > 18) & (z > 3.4) & (x < 3.4)).astype(np.float32) * ss(3.2, 4.4, z) * ss(19.2, 20.4, y); W *= (1 - j)[:, None]; W[:, IX['Jaw']] += j
    arm = ss(7.6, 12.4, x + (y - 15.5) * .22) * ss(8.6, 12.5, y); cl = ss(2.5, 8, x) * ss(11.5, 16, y) * (1 - ss(19.5, 21, y) * ss(6, 4, x))
    for s, S in ((True, 'Left'), (False, 'Right')):
        m = left == s; a = arm * m; k = cl * m * (1 - a); W *= (1 - (a + k))[:, None]; W[:, IX[S + 'Shoulder']] += k
        fo = ss(22.1, 25.9, x); ha = ss(36.6, 39.2, x); W[:, IX[S + 'Arm']] += a * (1 - fo); W[:, IX[S + 'ForeArm']] += a * fo * (1 - ha); h = a * fo * ha
        out = np.zeros(len(P), np.float32); D = []
        for F, (fz, l, r) in FING.items(): D.append(np.abs(z - fz) + (np.maximum(0, y - 0) * 0))
        T = [A(*t) for t in TH]; q = np.stack([x, y, z], -1); td = np.min([np.linalg.norm(q - (a0 + (b0 - a0) * np.clip(((q - a0) @ (b0 - a0)) / ((b0 - a0) @ (b0 - a0)), 0, 1)[:, None]), axis=1) for a0, b0 in zip(T, T[1:])], 0)
        th = (td < 1.35) & (z > 2.75) & ((z > 2.9) | (x < 41)); best = np.argmin(D, 0)
        for i, (F, (fz, l, r)) in enumerate(FING.items()):
            x0 = 43 - abs(fz - .6) * .25; me = (best == i) & ~th; k1 = ss(x0 - .55, x0 + .45, x) * me; k2 = ss(x0 + l * .45 - .3, x0 + l * .45 + .3, x) * me; k3 = ss(x0 + l * .76 - .25, x0 + l * .76 + .25, x) * me
            W[:, IX[f'{S}{F}1']] += h * (k1 - k2); W[:, IX[f'{S}{F}2']] += h * (k2 - k3); W[:, IX[f'{S}{F}3']] += h * k3; out += k1
        d = unit(T[3] - T[0]); u = (q - T[0]) @ d; e = [(t - T[0]) @ d for t in T]; k1 = ss(-.5, 1.4, u) * ss(1.7, 2.7, z) * th; k2 = ss(e[1] - .4, e[1] + .4, u) * th; k3 = ss(e[2] - .35, e[2] + .35, u) * th; k1 = np.maximum(k1, k2)
        W[:, IX[S + 'Thumb1']] += h * (k1 - k2); W[:, IX[S + 'Thumb2']] += h * (k2 - k3); W[:, IX[S + 'Thumb3']] += h * k3; out += k1; W[:, IX[S + 'Hand']] += h * (1 - out)
    return W
def top4(W):
    j = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, j, 1); w = w / np.maximum(w.sum(1, keepdims=True), 1e-6); return j.astype(np.uint8), w

# ---- where he is wounded, and where he was never whole ----
def phi(P): return np.arctan2(P[:, 2], P[:, 1] - 17)
def wounds(P, N):
    """Wound number and depth of each point of the clay; -1 where brick stands bare from the first."""
    x, y, z = P.T; n = fbm(P, .55) * .9 + noise(P, 2.3) * .16; W = np.zeros(len(P), int); D = np.zeros(len(P), np.float32); p = phi(P)
    def zone(i, d, hard=0.): m = (d + n * .3 * (1 - hard) > 0) & (d > W * 0) if hard else d + n * .28 > 0; m &= W == 0; W[m] = i; D[m] = np.clip((d + n * .28)[m], 0, 1)
    al = lambda a, b, u, e: np.minimum(u - a, b - u) / e
    zone(1, 1 - np.hypot(x - 41.3, z) / 1.6); zone(2, np.where(np.abs(p - 0) < 1.75, al(33.7, 36.6, x, 1.45), -9))
    zone(3, np.where(p >= 0, np.minimum(al(24.4, 33.9, x, 1.2), al(0, 1.3, p, .3) + .35), -9)); zone(4, np.where(p < 0, np.minimum(al(24.4, 33.9, x, 1.2), al(-1.3, 0, p, .3) + .35), -9))
    zone(5, al(-37.6, -33.4, x, 2)); zone(6, np.where(N[:, 1] > -.2, 1 - np.linalg.norm((P - A(9.6, 20, 1.2)) / A(3.1, 3, 2.8), axis=1), -9))
    a, b = A(7.4, 7.2, 7), A(-4.8, 16.2, 6.8); t = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); d = np.linalg.norm((P - (a + (b - a) * t[:, None])) * A(1, 1, .35), axis=1); zone(7, np.where(z > 2, 1 - d / (.9 + 1.35 * np.sin(np.clip(t, .06, .94) * np.pi)), -9))
    zone(8, np.where((z > 1.5) & (y > 17) & (y < 21) & (np.abs(x) < 5), np.minimum(al(17.2, 20.7, y, 1.5), 1 - np.abs(x) / 5), -9)); zone(9, np.where((z > 2.4) & (np.abs(x) > 1.7), 1 - np.linalg.norm((np.abs(P * A(1, 0, 0)) + P * A(0, 1, 1) - A(2.7, 22.5, 4.3)) / A(2, 1.9, 2.3), axis=1), -9))
    # The kiln has already eaten through him here and there, and below the belt he is only tower.
    bare = np.maximum(1.2 - y + n * 2.6, 0) > 0
    for c, r in (((-10.8, 20.6, -.6), 2.7), ((-17.6, 18.6, 1.4), 2.1), ((-7.6, 6.2, 3.4), 2.9), ((8.4, 9.6, 2.2), 1.9), ((19.2, 18.7, -.4), 1.9), ((-28.8, 18.6, .9), 1.7), ((3.4, 3.2, 5.6), 1.9), ((-6.2, 13.4, 7), 1.5), ((5, 14, -6.6), 4.6), ((-4.2, 8.4, -6), 4.4), ((13.2, 14.4, 1.8), 1.7), ((29.6, 14.9, .4), 1.9), ((-2.7, 21.8, -1.6), 2.4)):
        bare |= (1 - np.linalg.norm(P - A(*c), axis=1) / r + n * .75 > .16)
    bare &= (W == 0) & (y < 24); W[bare] = -1; return W, D

# ---- gathering ----
class Mesh:
    def __init__(s): s.V, s.N, s.J, s.W, s.A, s.C, s.F = [], [], [], [], [], [], []; s.n = 0
    def add(s, V, F, N, W, ao=1., wound=0, depth=0., kind=0, C=None, seed=0.):
        n = len(V); j, w = top4(W) if W.shape[1] > 4 else W; e = lambda v: np.broadcast_to(np.asarray(v, np.float32), (n,)); s.V.append(V); s.N.append(N); s.J.append(j); s.W.append(w); s.A.append(np.stack([e(ao), e(wound) / 10, e(depth), e(kind) / 10], 1)); s.C.append(np.concatenate([np.broadcast_to(V if C is None else C, (n, 3)), e(seed)[:, None]], 1)); s.F.append(F + s.n); s.n += n
    def done(s): return [np.concatenate(q) for q in (s.V, s.N, s.J, s.W, s.A, s.C, s.F)]
def bones(V, name): W = np.zeros((len(V), len(NAMES)), np.float32); W[:, IX[name]] = 1; return W
def walls(V, F, N, th):
    """The broken edge of a sheet of clay: from every open side straight down through its thickness."""
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); key = np.sort(e, 1); _, inv, cnt = np.unique(key, axis=0, return_inverse=True, return_counts=True); e = e[cnt[inv.ravel()] == 1]
    a, b = e.T; n = len(e); src = np.concatenate([a, b, a, b]); P = np.concatenate([V[a], V[b], V[a] - N[a] * th, V[b] - N[b] * th]); f = unit(np.cross(V[b] - V[a], -N[a])); i = np.arange(n); return P, np.concatenate([np.stack([i, i + 2 * n, i + n], 1), np.stack([i + n, i + 2 * n, i + 3 * n], 1)]), np.tile(-f, (4, 1)), src
def compact(V, F, *more): u, i = np.unique(F, return_inverse=True); return (V[u], i.reshape(-1, 3), u, *[m[u] for m in more])
def occl(f, P, N): return np.clip(1 - sum(np.maximum(0, d - f.at(P + N * d)) / d * w for d, w in ((.5, .5), (1.4, .45), (3., .35))), .12, 1)

CLAY = .42
def bricks_on(f, mesh, rings, inset, size, pick, W=None, kind=0, taper=True, jit=.05, rough=False):
    """Lays courses round an axis. rings: (middle, u, v, axis, clamp) for each course; every brick is found on the field by going outwards from the axis."""
    th = np.linspace(0, 2 * np.pi, 361)[:-1]; r = np.arange(0, 14, .1, np.float32); L, H, D = size; made = 0
    for ri, (c, u, v, ax, ok) in enumerate(rings):
        d = np.cos(th)[:, None] * u + np.sin(th)[:, None] * v; P = c + d[:, None] * r[None, :, None]; ins = f.at(P) < -inset; first = np.argmin(ins, 1); first[ins.all(1)] = 0; R = r[first]; good = (first > 2)
        S = c + d * R[:, None]; q = np.roll(S, -1, 0) - S; ln = np.linalg.norm(q, axis=1); arc = np.concatenate([[0], np.cumsum(ln)]); total = arc[-1]; n = max(5, int(round(total / L))); 
        for i in range(n):
            t = (i + .5 * (ri % 2)) / n * total; k = min(359, int(np.searchsorted(arc, t) - 1)); 
            if not good[k]: continue
            p = S[k]
            if not ok(p): continue
            N = f.grad(p[None], .35)[0]; T = unit(np.cross(ax, N)); 
            if not np.isfinite(T).all() or abs(N @ ax) > .93: continue
            Y = np.cross(N, T) ; w = total / n / 2 - .06; h = H / 2 - .055 ; w2, h2 = w * (1 + rnd.normal() * .03), h
            if abs(N @ ax) > .3: h2 = min(h / max(.45, np.sqrt(1 - (N @ ax) ** 2)), h * 1.7)
            wound = pick(p, N)
            if wound is None: continue
            turn = rnd.normal(0, .075 if rough else .035, 3); o = rnd.normal(0, jit); R3 = np.stack([T, Y, N], 1); a, b2, c2 = turn; M = R3 @ np.array([[1, -c2, b2], [c2, 1, -a], [-b2, a, 1]]); brick(mesh, p + N * o, M, (w2, h2, D), wound, kind, W, rough); made += 1
    return made
def brick(mesh, p, M, s, wound, kind, W=None, rough=False):
    w, h, d = s; e = min(.09, h * .22); q = rnd.normal(0, .025, (4, 2)); base = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)], float); top = base * (w - e, h - e) + q; mid = base * (w, h) + q; tz = rnd.normal(0, .02, 4)
    # Struck and burnt: every corner a little gone, one of them right off.
    if rough: k = rnd.integers(0, 4); g = rnd.random((4, 2)) * A(.07, .05); g[k] += rnd.random(2) * A(.3 * w, .5 * h) * (rnd.random() < .6); top = top * 1 - base * g; mid = mid - base * g * .45; tz -= g.sum(1) * .55
    V = [np.c_[top, tz], np.c_[mid, tz - e], np.c_[mid, np.full(4, -d)]]; P, N, F, Z = [], [], [], []
    def face(a): v = np.array(a); n = np.cross(v[1] - v[0], v[2] - v[0]); n /= np.linalg.norm(n) + 1e-9; k = len(P); P.extend(v); N.extend([n] * 4); Z.extend(1 + v[:, 2] / d); F.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)])
    face(V[0])
    for i in range(4): j = (i + 1) % 4; face([V[1][i], V[1][j], V[0][j], V[0][i]]); face([V[2][i], V[2][j], V[1][j], V[1][i]])
    face(V[2][::-1]); P = np.array(P, np.float32) @ M.T + p; N = np.array(N, np.float32) @ M.T; c = p - M[:, 2] * d * .5; w4 = np.repeat(weights(c[None].astype(np.float32), False), len(P), 0) if W is None else W(len(P)); mesh.add(P.astype(np.float32), np.array(F), N.astype(np.float32), w4, 1, wound, np.array(Z), kind, c.astype(np.float32), rnd.random())

def curls(f, spots, cell=.05):
    """Snail curls and combed strands, laid into the field by raising it."""
    P = np.stack(np.meshgrid(*f.ax, indexing='ij'), -1).astype(np.float32); near = np.abs(f.F) < .75; q = P[near]; h = np.zeros(len(q), np.float32); C, R, U, V = spots; t = cKDTree(C); d, i = t.query(q, workers=2); o = q - C[i]; u = (o * U[i]).sum(1); v = (o * V[i]).sum(1); r = np.hypot(u, v) / R[i]; a = np.arctan2(v, u) * np.where(C[i][:, 0] > 0, 1, -1); m = r < 1
    h[m] = (.34 * np.sqrt(np.maximum(0, 1 - r[m] ** 2)) * (.55 + .45 * np.cos(2 * np.pi * r[m] * 1.3 - a[m])) + .06)[...]; return near, q, h, m

def main():
    f = body(CELL); say('field', f.F.shape); F0, lo = full(f)
    # Thrown by hand, and slumped in the fire: broad unevenness, and plates that no longer lie level.
    g = np.argwhere(np.abs(F0) < .8); P = lo + g.astype(np.float32) * CELL; rel = fbm(P, .16, 2) * .16 + fbm(P, 1.1, 2) * .025
    seeds = P[rnd.choice(len(P), 2600, replace=False)]; warp = np.stack([noise(P + k * 9.1, .8) for k in range(3)], -1) * .5; hand = ss(36.5, 39, np.abs(P[:, 0])); head = ss(21, 22.5, P[:, 1]) * ss(6, 4.5, np.abs(P[:, 0])); d, i = cKDTree(seeds).query(P + warp, k=2, workers=3); lev = rnd.normal(0, .03, len(seeds))[i[:, 0]]; gap = d[:, 1] - d[:, 0]; k = 1 - .65 * np.maximum(hand, head)
    SC = [[(-6.4, 16.2, 6), (-4.6, 13.6, 8), (-3.4, 10.4, 7.4)], [(-5.2, 16.4, 6.4), (-3.4, 13.8, 8.2), (-2.4, 11.4, 7.6)], [(2.2, 26.9, 6.6), (2.5, 24.9, 6.2), (3, 22.6, 5)], [(6.2, 15.6, 6.8), (7.6, 12.6, 6.6)], [(-13.4, 19.4, 3.2), (-16.4, 17.6, 3.6), (-19.6, 17.4, 3)], [(-26, 18.2, 2.4), (-30.6, 17.4, 2.6)], [(12.2, 19.2, 3.4), (15.4, 18.2, 3.6)], [(1.2, 8.4, 7), (4.6, 6.4, 6.6), (6.2, 3.8, 5.6)], [(-41.6, 18.4, 1.8), (-43, 18.4, -1.2)], [(14.6, 14.8, 2.8), (20.4, 16.2, 3)]]
    def scar(P):
        d = np.full(len(P), 9., np.float32)
        for q in SC:
            q = np.array(q, np.float32)
            for a, b in zip(q, q[1:]): t = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); d = np.minimum(d, np.linalg.norm((P - (a + (b - a) * t[:, None])) * A(1, 1, .3), axis=1))
        return d + noise(P, 1.7) * .1
    sd = scar(P); cut = .3 * np.exp(-(sd / .24) ** 2) - .13 * np.exp(-((sd - .52) / .2) ** 2)
    F1 = F0 + np.clip(F0 - gaussian_filter(F0, .75 / CELL, truncate=2.5), -.4, .4) * .9; F1[tuple(g.T)] += cut; F1[tuple(g.T)] -= (rel + lev - .045 * np.exp(-gap * 12)) * k; V, F = nets(F1, lo, CELL); say('skin', len(F)); kn = vnorm(V, F); ww, _ = wounds(V, kn); V, F = dec(V, F, 75000, .43 * np.maximum(ss(36.5, 39, np.abs(V[:, 0])), np.maximum(np.where(ww == 1, .8, .55 * (ww > 0)), .7 * (scar(V) < .6)))); say('thinned', len(F))
    FF = Field.__new__(Field); FF.F = F1; FF.lo = lo; FF.c = CELL; FF.n = np.array(F1.shape); FF.half = False
    N = FF.grad(V, CELL * 1.2); bad = (N * vnorm(V, F)).sum(1) < .3; N[bad] = vnorm(V, F)[bad]; AO = occl(FF, V, N)
    sv, sf = dec(V, F, 13000); shade = Mesh(); shade.add(sv, sf, vnorm(sv, sf), weights(sv)); keep = V[:, 1] > -12.6
    hx, hy, hz = np.abs(V[:, 0]), V[:, 1], V[:, 2]; onface = ss(21.6, 23, hy) * ss(2.6, 4, hz) * ss(5, 4, hx); PALE = np.clip(.5 + .5 * onface * (ss(.86, .97, AO) + .2) + .25 * ss(.8, 1, AO) - .1, 0, 1); hole = np.linalg.norm((np.stack([hx, hy, hz], 1) - A(1.45, 24.85, 6)) / A(1.3, 1, 1.9), axis=1); PALE *= ss(.75, 1.15, hole); AO = AO * (.06 + .94 * ss(.7, 1.1, hole)); chin = ss(22, 21.7, hy) * ss(18.6, 19.4, hy) * ss(3.2, 4.2, hz) * ss(3.4, 2.8, hx); AO = AO * (1 - .92 * chin); PALE = PALE * (1 - chin); SCAR = np.exp(-(scar(V) / .34) ** 2)
    W, D = wounds(V, N); W[~keep] = -1
    tw = W[F]; tri = np.where((tw == -1).sum(1) >= 2, -1, np.where((tw > 0).sum(1) >= 2, np.sort(tw, 1)[:, 1], 0)); skin, hand, plates = Mesh(), Mesh(), Mesh(); mid = V[F].mean(1); isH = mid[:, 0] < -37.7 + noise(mid, 1.3) * .35; WW = weights(V)
    kindof = lambda P: np.where((np.abs(P[:, 0]) < 2.5) & (np.abs(P[:, 1] - 21.95) < 1.4) & (P[:, 2] > 1.8) & (P[:, 2] < 6.1), 3, 0)
    for mesh, m in ((skin, (tri == 0) & ~isH), (hand, isH & (tri != -1))):
        v, t, u = compact(V, F[m]); mesh.add(v, t, N[u], WW[u], AO[u], PALE[u] * 9, SCAR[u], kindof(v), None, 0); p, t2, n2, src = walls(v, t, N[u], CLAY); mesh.add(p, t2, n2, WW[u][src], AO[u][src] * .7, 4, np.repeat([0, 0, 1, 1], len(p) // 4), 1)
    say('hide', sum(map(len, skin.F)), 'hand', sum(map(len, hand.F)))
    for w in range(1, 10):
        m = (tri == w) & ~isH; c = mid[m]; ids = np.flatnonzero(m)
        if not len(ids): say('no wound', w); continue
        e = V[F[ids]]; area = np.linalg.norm(np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), axis=1).sum() / 2; k = max(4, int(area / (.7 if w in (1, 2, 9) else 1.7))); s = c[rnd.choice(len(c), k, replace=False)]
        for _ in range(3): q = cKDTree(s).query(c)[1]; s = np.array([c[q == j].mean(0) if (q == j).any() else s[j] for j in range(k)])
        q = cKDTree(s).query(c + np.stack([noise(c + 5 * a, 1.1) for a in range(3)], -1) * .35)[1]
        if w in (3, 4): k = 4; q = np.clip(np.floor((c[:, 0] - 24.4) / 9.5 * k + noise(c + 3 * w, .9) * .3 + (w - 3.5) * .3), 0, k - 1)   # great slabs, the width of the strip
        say('wound', w, f'{area:.0f} m2', k, 'plates', len(ids))
        for j in range(k):
            t = F[ids[q == j]]
            if len(t) < 2: continue
            v, t, u = compact(V, t); n = N[u]; C = (v - n * CLAY / 2).mean(0); wt = np.repeat(weights(C[None]), len(v), 0) if w not in (8, 9) else np.repeat(WW[u].mean(0, keepdims=True), len(v), 0); wt = wt if w in (3, 4, 9) else WW[u]; sd = rnd.random(); dp = float(D[u].mean()); plates.add(v, t, n, wt, AO[u], w, dp, 0, C, sd); p, t2, n2, src = walls(v, t, n, CLAY * .85); plates.add(p, t2, n2, wt[src], .7, w, dp, 1, C, sd); plates.add(v - n * CLAY * .85, t[:, ::-1], -n, wt, .5, w, dp, 1, C, sd)
    # Courses of burnt brick.
    seen = V[(W != 0)]; seen_w = np.maximum(W[W != 0], 0); tree = cKDTree(seen); vis, hid, fist = Mesh(), Mesh(), Mesh()
    X, Y, Z = np.eye(3, dtype=np.float32); H = .78; rings = [(A(0, y, -.6 if y < 16 else .6), X, Z, Y, lambda p: abs(p[0]) < 9.9) for y in np.arange(-12.4, 21.4, H)] + [(A(0, y, 2.6), X, Z, Y, lambda p: True) for y in np.arange(22, 28.2, H * .8)]
    for s in (1, -1): rings += [(A(s * x, 17, 0), Y, Z, X, lambda p: True) for x in np.arange(9.6, 39, H)]
    vring = rings; near = {}
    def one(want):
        def pick(p, N):
            d, i = tree.query(p); v = d < 1.75; return (int(seen_w[i]) if v else 0) if v == want else None
        return pick
    class P2:   # small faces for what is always seen, a plain box for the rest
        pass
    n1 = bricks_on(FF, vis, rings, CLAY + .16, (1.62, H, .62), one(True)); n2 = bricks_on(FF, hid, rings, CLAY + .16, (1.62, H, .62), one(False)); say('bricks', n1, n2)
    hr = [(A(s * x, 17, zz), Y, Z, X, lambda p: True) for s in (1, -1) for zz in (-1.1, .9) for x in np.arange(38.6, 43, .55)]; bricks_on(FF, vis, hr, .3, (.8, .55, .4), lambda p, N: 1 if p[0] > 0 and 1.2 < np.hypot(p[0] - 41.3, p[2]) < 2.2 else None)
    # An arrow goes through the palm of the left. The hole is walled like a chimney, and charred.
    for j in range(7):
        for i in range(9): a = (i + .5 * (j % 2)) / 9 * 2 * np.pi; d = A(np.cos(a), 0, np.sin(a)); c = A(41.3, 15.72 + j * .4, 0) + d * (1.12 + rnd.normal() * .06); m = float(FF.at(c + d * .15)); m > -.12 or brick(vis, c.astype(np.float32), np.stack([np.cross(Y, -d), Y, -d], 1).astype(np.float32), (.4, .18, .4), 1, 8, None, rough=True)
    # His teeth are bricks as well.
    for up in (1, -1):
        for a in np.linspace(-1, 1, 7): c = A(1.5 * np.sin(a), 21.95 + up * .62, 4.6 + 1.75 * np.cos(a)); N1 = unit(A(np.sin(a), 0, np.cos(a))); T1 = np.cross(Y, N1); brick(vis, c, np.stack([T1, Y, N1], 1), (.27, .4, .35), 0, 4, lambda n, b=('Head' if up > 0 else 'Jaw'): np.repeat(bones(np.zeros((1, 3)), b), n, 0))
    # The heat behind the bricks: what is seen between them.
    V2, F2 = nets(gaussian_filter(F1[::4, ::4, ::4], .8) + CLAY + .85, lo, CELL * 4); V2, F2 = dec(V2, F2, 4500); k = (V2[F2][:, :, 1] > -11.5).all(1); V2, F2, _ = compact(V2, F2[k]); vis.add(V2, F2, vnorm(V2, F2), weights(V2, False), 1, 0, 0, 5); say('core', len(F2))
    # At the last he heaves himself out of the well: under what is ever seen otherwise the tower goes on down, in great rough courses.
    class Deep:
        up = staticmethod(lambda p: np.where(np.arange(3) == 1, np.maximum(p, -11.8), p).astype(np.float32))
        def at(s, p): return FF.at(s.up(np.asarray(p, np.float32)))
        def grad(s, p, e=None): return unit(FF.grad(s.up(np.asarray(p, np.float32)), e) * A(1, 0, 1))
    LB = lambda n: np.repeat(bones(np.zeros((1, 3)), 'Hips'), n, 0); say('deep', bricks_on(Deep(), vis, [(A(0, y, -.6), X, Z, Y, lambda p: True) for y in np.arange(-13.4, -32, -1.3)], CLAY + .1, (2.7, 1.3, .9), lambda p, N: 0, LB, jit=.12, rough=True))
    t = np.linspace(0, 2 * np.pi, 25)[:-1]; ro = [next(r for r in np.arange(1, 12, .1) if FF.at(A(np.sin(q) * r, -11.8, -.6 + np.cos(q) * r)) > 0) - 1.1 for q in t]; dv = np.array([(np.sin(q) * r, y, -.6 + np.cos(q) * r) for y in (-11, -32.5) for q, r in zip(t, ro)], np.float32); i = np.arange(24); j = (i + 1) % 24; df = np.concatenate([np.stack([i, i + 24, j], 1), np.stack([j, i + 24, j + 24], 1)]); vis.add(dv, df, unit(dv * A(1, 0, 1)), bones(dv, 'Hips'), 1, 0, 0, 5)
    # Stumps: the right wrist, both faces of the cut.
    for s, mesh, x, out in ((1, vis, -37.4, -1), (1, hand, -38, 1)):
        for ring, (r, n) in enumerate(((.35, 4), (1.05, 9))):
            for i in range(n): a = (i + .5 * ring) / n * 2 * np.pi; c = A(x + rnd.normal() * .12, 17 + np.sin(a) * r * .9, np.cos(a) * r * 1.15); brick(mesh, c, np.stack([A(0, np.cos(a), -np.sin(a)) * (1 if out > 0 else -1), A(0, np.sin(a), np.cos(a)), A(out, 0, 0)], 1), (r * np.pi / n * .92, .33, .6), 5 if out < 0 else 0, 6, (lambda n2: np.repeat(bones(np.zeros((1, 3)), 'RightForeArm' if out < 0 else 'RightHand'), n2, 0)))
    # The fist of babel, thicker than the hand it stands in for. It is fought at sword's length, so its courses are small: along the forearm, round each finger, over the thumb.
    G = Field(A(-49, 11.5, -6), A(-34, 23, 7), .1)
    G.cap((-34.5, 17, 0), (-39, 17, 0), 2.5, 2.7, .5); G.ball((-41.4, 17.1, 0), (3, 2.45, 3.1), .7)
    FI = [np.array(q, float) for q in [[(-42.2, 18.0, z * .93), (-44.3, 17.4 + g, z), (-45.75, 16.6 + g * .7, z), (-45.7, 15.2, z), (-44.3, 14.6, z), (-42.6, 14.9, z)] for z, g in ((2.35, .75), (.8, .95), (-.8, .85), (-2.35, .55))]]; TH = np.array([(-39.6, 16.3, 3), (-41.4, 15.2, 4.1), (-43.6, 14.2, 3.5), (-45.3, 13.8, 1.7)], float)
    for q in FI:
        for a, b in zip(q, q[1:]): G.cap(tuple(a), tuple(b), 1.0, 1.0, .16)
        G.ball(tuple(q[1] + A(-.05, .22, 0)), (1.15, 1.05, 1.0), .2)
    for a, b in zip(TH, TH[1:]): G.cap(tuple(a), tuple(b), 1.05, .95, .2)
    HB = lambda n: np.repeat(bones(np.zeros((1, 3)), 'RightHand'), n, 0); BR = (.94, .47, .55); paths = [spline(q, 160) for q in FI] + [spline(TH, 120)]; trees = [cKDTree(q) for q in paths]; own = lambda p: np.array([t.query(p)[0] for t in trees])
    nf = bricks_on(G, fist, [(A(x, 17, 0), Y, Z, X, lambda p: own(p).min() > 1.28 or p[0] > -41.2 and own(p)[4] > 1.2) for x in np.arange(-45, -35.4, .47)], .08, BR, lambda p, N: 5, HB, 2, jit=.075, rough=True)
    for k, Q in enumerate(paths):
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); rings = []
        for l in np.arange(.5, L[-1] + .5, .47): i = min(len(Q) - 2, int(np.searchsorted(L, l))); T = unit(Q[i + 1] - Q[i]); O = unit(np.cross(T, Z if k < 4 else Y)); rings.append((Q[i].astype(np.float32), O, np.cross(T, O), T, lambda p, k=k: (lambda o: o[k] < 1.42 and o.argmin() == k)(own(p))))
        nf += bricks_on(G, fist, rings, .08, BR, lambda p, N: 5, HB, 2, jit=.075, rough=True)
    # The order it comes apart in: six bites on the side he is fought from, then all the rest. floor(12 * number) is the bite, 6 and over is the last.
    n0 = len(fist.C); C0 = np.array([c[0, :3] for c in fist.C]); sc = noise(C0, .55) * .55 + rnd.random(n0) * .25 + (C0[:, 2] + 4) * .11 + np.abs(C0[:, 1] - 16.4) * .1; rank = np.argsort(np.argsort(sc)) / n0
    for c, r in zip(fist.C, rank): c[:, 3] = (np.clip(int(r / .55 * 6) if r < .55 else 6 + int((r - .55) / .45 * 6), 0, 11) + .04 + .92 * rnd.random()) / 12
    # A second skin of brick inside the first, looser and hotter, that holds until it bursts.
    K = Field(A(-49, 11.5, -6), A(-34, 23, 7), .2); K.cap((-37.2, 17, 0), (-39, 17, 0), 1.5, 2.1, .5); K.ball((-41.5, 17, 0), (2.8, 1.75, 2.6), .7); gk = np.stack(np.meshgrid(*K.ax, indexing='ij'), -1).reshape(-1, 3); K.F += (fbm(gk, .7, 2) * .5).reshape(K.F.shape).astype(np.float32); nf += bricks_on(K, fist, [(A(x, 17, 0), Y, Z, X, lambda p: True) for x in np.arange(-44, -36, .52)], .05, (1.05, .52, .5), lambda p, N: 5, HB, 3, jit=.13, rough=True)
    for c in fist.C[n0:]: c[:, 3] = (6 + 5.9 * rnd.random()) / 12
    # What it broke through: dead bricks of the wall, jammed about the wrist and lying on the knuckles.
    for i in range(96):
        if i < 74: a = rnd.random() * 2 * np.pi; x = -39 + rnd.normal() * .75; d = A(0, np.sin(a), np.cos(a)); r = 2.6 + abs(rnd.normal()) * .55; c = A(x, 17, 0) + d * r
        else:
            a = rnd.random() * 1.6 - .8; x = rnd.uniform(-45.4, -40); d = A(0, np.cos(a), np.sin(a)); r = np.arange(6, 0, -.05); q = A(x, 17, 0) + d * r[:, None]; h = np.flatnonzero(G.at(q) < 0)
            if not len(h): continue
            c = q[h[0]] + d * .12
        d = unit(d + rnd.normal(0, .5, 3)); t = unit(np.cross(d, rnd.normal(0, 1, 3))); brick(fist, c.astype(np.float32), np.stack([t, np.cross(d, t), d], 1).astype(np.float32), (rnd.uniform(.3, .62), rnd.uniform(.17, .27), rnd.uniform(.3, .7)), 5, 7, HB, rough=True)
        fist.C[-1][:, 3] = (6 + 5.9 * rnd.random()) / 12
    K.F += .55; V3, F3 = nets(K.F, K.lo, K.c); V3, F3 = dec(V3, F3, 900); fist.add(V3, F3, vnorm(V3, F3), bones(V3, 'RightHand'), 1, 5, 0, 5); say('fist', nf)
    beard(skin); say('beard'); crown = Mesh(); metal(crown, FF); horn = Mesh(); warhorn(horn); strap = Mesh(); belt(strap, FF); save(dict(skin=skin, hand=hand, plates=plates, brick=vis, bricks=hid, fist=fist, crown=crown, horn=horn, strap=strap, shade=shade)); 
    # What the rules ask: how high the clay stands over the line of the bones.
    for n, x, z in (('wrist', 38, 0), ('fore .05', 37.3, 0), ('fore .1', 36.6, 0), ('fore .3', 33.8, 0), ('fore .55', 30.3, 0), ('fore .8', 26.8, 0), ('elbow', 24, 0), ('upper .3', 20, 0), ('upper .6', 16, 0), ('upper .85', 12.5, 0), ('shoulder', 10.5, 0), ('shoulder -1.5 +.6', 9, .6), ('palm back', 41.9, 0)):
        y = np.arange(15, 26, .02); d = FF.at(np.stack([np.full_like(y, x), y, np.full_like(y, z)], 1)); print(f'{n}: {y[np.flatnonzero(d < 0)[-1]] - 17:.2f}')

def beard(mesh):
    """Square, curled, laid in rows, as on the walls of Khorsabad; and the hair at his neck in the same curls."""
    c = .055; f = Field(A(-6.8, 12.9, -5.4), A(6.8, 26.4, 11), c)
    f.cap((-1.5, 21, 5.9), (1.5, 21, 5.9), 1.25, k=.3); 
    for y in np.arange(14.9, 21, .7): t = (21 - y) / 7; f.cap((-2 - .35 * t, y, 6.1 + 2.0 * t), (2 + .35 * t, y, 6.1 + 2.0 * t), 1.15, k=1.1)
    f.cap((-2.2, 14.6, 8.1), (2.2, 14.6, 8.1), 1.1, k=.7); F = f.F; Y = f.ax[1][None, :, None]; np.maximum(F, 14.1 - Y, out=F)
    for s in (-1, 1): f.cap((s * 2.9, 21.2, 4.7), (s * 3.3, 24.4, 3.4), .85, .6, .5); f.cap((s * .35, 22.95, 6.95), (s * 2.5, 22.1, 6.0), .55, .3, .15); f.cap((s * 2.5, 22.1, 6.0), (s * 2.9, 21.3, 5.6), .35, .3, .15); f.ball((s * 3.9, 22.9, -.2), (1.5, 3, 2.3), .5); f.ball((s * 4.3, 20.7, -.7), (1.8, 1.5, 2.2), .5)
    f.ball((0, 22.6, -2.4), (3.6, 3.4, 1.6), .9); f.ball((0, 20.6, -3), (4.2, 1.5, 1.6), .7); b = (3.0, 1.0)
    P = np.stack(np.meshgrid(*[a[::2] for a in f.ax], indexing='ij'), -1); m = np.abs(F[::2, ::2, ::2]) < .08; S = P[m]; N = f.grad(S, .12); S = S[N[:, 1] > -.85]; N = f.grad(S, .12); front = (S[:, 2] > 4.6)
    rows = lambda y: ((y > 18.4) | ((y < 17) & (y > 16.1)) | (y < 14.95)); lock = (np.abs(S[:, 0]) < 3) & (S[:, 1] > 21.7) & front; ok = np.where(front, rows(S[:, 1]) & ~lock, True); S, N = S[ok], N[ok]
    # Curls stand in ranks: sit each on the nearest place of a brick-bonded lattice.
    r = .6; U = unit(np.cross(A(0, 1, 0), N)); lat = np.where(np.abs(N[:, 0]) > .72, S[:, 2], S[:, 0]) if True else 0; row = np.round(S[:, 1] / (r * 1.84)); off = np.abs((lat / (r * 2) + .5 * (row % 2)) % 1 - .5) * 2 * r + np.abs(S[:, 1] - row * r * 1.84); order = np.argsort(off); taken = []; tr = None; pts = S[order]; nn = N[order]; good = off[order] < .2; pts, nn = pts[good], nn[good]; used = np.zeros(len(pts), bool); t = cKDTree(pts)
    for i in range(len(pts)):
        if used[i]: continue
        taken.append(i); used[t.query_ball_point(pts[i], r * 1.72)] = True
    C = pts[taken]; CN = nn[taken]; U = unit(np.cross(A(0, 1, 0), CN)); Vv = np.cross(CN, U); near, q, h, m = curls(f, (C.astype(np.float32), np.full(len(C), r, np.float32), U, Vv)); fr = (q[:, 2] > 4.6) & ~m & ((~rows(q[:, 1])) | ((np.abs(q[:, 0]) < 3) & (q[:, 1] > 21.7))); st = q[fr]; w = st[:, 0] + .07 * np.sin(st[:, 1] * 7 + np.floor(st[:, 0] / .36) * 1.3); h[fr] = .13 * np.abs(np.sin(w * np.pi / .36)) ** .7 + .05; tier = np.min([np.abs(q[:, 1] - k) for k in (18.4, 17, 16.1, 14.95)], 0); h -= .3 * np.exp(-(tier / .09) ** 2) * (q[:, 2] > 4.6) * (q[:, 1] < 19); f.F[near] -= h
    say('curls', len(C)); V, T = nets(f.F, f.lo, f.c); V, T = dec(V, T, 40000); N = vnorm(V, T); g = f.grad(V, .07); N = unit(N + g); ao = np.clip(.35 + .65 * np.clip(f.at(V + N * .28) / .28, 0, 1), 0, 1); W = np.zeros((len(V), len(NAMES)), np.float32); y, z = V[:, 1], V[:, 2]; be = (z > 4.3) & (y < 22.2); lip = (z > 4.3) & ~be
    k = [ss(20.4, 19, y), ss(18.6, 17, y), ss(16.6, 15.2, y)]; W[:, IX['Jaw']] = be * (1 - k[0]); W[:, IX['Beard_0']] = be * (k[0] - k[1]); W[:, IX['Beard_1']] = be * (k[1] - k[2]); W[:, IX['Beard_2']] = be * k[2]; hd = ~be; hk = ss(20.2, 22, y); W[:, IX['Head']] = hd * np.where(lip, 1, hk); W[:, IX['Neck1']] = hd * np.where(lip, 0, 1 - hk); worn = np.clip((f.at(V + N * .13) + f.at(V - N * .13)) / .13 * 1.6, 0, 1); q = T[~((lip[T].any(1)) & (be[T].any(1)) & (np.abs(V[T][:, :, 0]).min(1) < 2.7))]; mesh.add(V, q, N, W, ao, 0, worn, 2)

def lathe(mesh, prof, W, c=(0, 0, 0), n=56, sq=(1, 1), tilt=0., wob=None):
    """Turned bronze: prof is (radius, height) pairs; every ring gets its own corners so that edges stay sharp."""
    a = np.linspace(0, 2 * np.pi, n + 1); P, N, F = [], [], []
    for i in range(len(prof) - 1):
        (r0, y0), (r1, y1) = prof[i], prof[i + 1]; k = sum(map(len, P)); d = np.hypot(r1 - r0, y1 - y0) + 1e-9; nr, ny = (y1 - y0) / d, -(r1 - r0) / d
        for r, y in ((r0, y0), (r1, y1)): q = 1 + (wob(a, y) if wob else 0); P.append(np.stack([np.sin(a) * r * sq[0] * q, np.full(n + 1, y), np.cos(a) * r * sq[1] * q], 1)); N.append(unit(np.stack([np.sin(a) * nr / sq[0], np.full(n + 1, ny), np.cos(a) * nr / sq[1]], 1)))
        j = np.arange(n); F.append(np.concatenate([np.stack([j, j + 1, j + n + 2], 1), np.stack([j, j + n + 2, j + n + 1], 1)]) + k)
    P, N, F = np.concatenate(P), np.concatenate(N), np.concatenate(F); R = np.array([[1, 0, 0], [0, np.cos(tilt), -np.sin(tilt)], [0, np.sin(tilt), np.cos(tilt)]]); V = (P @ R.T + A(*c)).astype(np.float32); return V, F, (N @ R.T).astype(np.float32)
def worn(prof, n):
    """Nine where a turned edge stands out and is rubbed bright, nought elsewhere, for every corner lathe() makes."""
    P = np.array(prof); d = np.diff(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); k = np.zeros(len(P)); c = d[:-1, 0] * d[1:, 1] - d[:-1, 1] * d[1:, 0]; k[1:-1] = c > .3; return np.concatenate([np.repeat([k[i] * 9, k[i + 1] * 9], n + 1) for i in range(len(P) - 1)])
def spline(P, n):
    P = np.array(P, float); u = np.linspace(0, len(P) - 1.0001, n); i = u.astype(int); t = (u - i)[:, None]; Q = np.concatenate([2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]]); a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[np.minimum(i + 3, len(Q) - 1)]; return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - 3 * c + d - a) * t ** 3)
def tube(P, R, n, ridge=None):
    """A tube along P with radii R; ridge(u, angle) adds to the radius."""
    T = unit(np.gradient(P, axis=0)); U = [unit(np.cross(T[0], A(.13, .9, .3)))]
    for t in T[1:]: U.append(unit(U[-1] - t * (U[-1] @ t)))
    U = np.array(U); V = np.cross(T, U); a = np.linspace(0, 2 * np.pi, n + 1); u = np.linspace(0, 1, len(P)); r = R[:, None] * (1 + (ridge(u[:, None], a[None]) if ridge else 0)); X = P[:, None] + (np.cos(a)[None, :, None] * U[:, None] + np.sin(a)[None, :, None] * V[:, None]) * r[..., None]; m = n + 1; i, j = np.meshgrid(np.arange(len(P) - 1), np.arange(n), indexing='ij'); q = (i * m + j).ravel(); F = np.concatenate([np.stack([q, q + 1, q + m + 1], 1), np.stack([q, q + m + 1, q + m], 1)]); Vv = X.reshape(-1, 3).astype(np.float32); N = vnorm(Vv, F); k = np.arange(len(P)) * m; s = unit(N[k] + N[k + n]); N[k] = N[k + n] = s; return Vv, F, N
def metal(mesh, body):
    H = lambda V: bones(V, 'Head'); tilt = -.1; c = (0, 25.7, 2.15); sq = (1, 1.13)
    # The mitre, in tiers, with a deep brim; only gods wore the horns, and he took them.
    prof = [(3.3, -.5), (4.7, -.66), (5.3, -.35), (5.3, .15), (4.8, .36), (4.6, .5), (4.62, 1.2), (4.86, 1.3), (4.86, 1.66), (4.55, 1.78), (4.7, 2.9), (4.96, 3.02), (5.02, 3.4), (4.8, 3.5), (4.92, 3.95), (4.0, 3.95), (4.0, 3.3), (3.0, 4.1), (1.4, 4.9), (.02, 5.1)]
    V, F, N = lathe(mesh, prof, None, c, 60, sq, tilt, lambda a, y: .035 * np.exp(-((y + .2) / .4) ** 2) * np.sin(a * 5)); V[:, 2] += np.where((V[:, 2] > 3) & (V[:, 1] < 26.6), (V[:, 2] - 3) * .16, 0); mesh.add(V, F, N, H(V), np.where(V[:, 1] < 25.6, .25, 1), worn(prof, 60), 0, 0)
    Rt = np.array([[1, 0, 0], [0, np.cos(tilt), -np.sin(tilt)], [0, np.sin(tilt), np.cos(tilt)]])
    for i in range(14):   # battlements: his crown is a wall
        a = (i + .5) / 14 * 2 * np.pi; n = A(np.sin(a) * sq[0], 0, np.cos(a) * sq[1]); T = unit(A(np.cos(a), 0, -np.sin(a)))
        for w, y, h in ((.7, 4.3, .42), (.42, 5.0, .34)): brick(mesh, (Rt @ (n * 4.94 + A(0, y, 0)) + A(*c)).astype(np.float32), Rt @ np.stack([T, A(0, 1, 0), unit(n)], 1), (w, h, .78), 6, 0, lambda k: np.repeat(bones(np.zeros((1, 3)), 'Head'), k, 0))
    for i in range(12): a = (i + .5) / 12 * 2 * np.pi; n = A(np.sin(a) * sq[0], 0, np.cos(a) * sq[1]); rosette(mesh, (Rt @ (n * 4.66 + A(0, 2.32, 0)) + A(*c)).astype(np.float32), Rt @ unit(n), .5, H)
    R = np.array([[1, 0, 0], [0, np.cos(tilt), -np.sin(tilt)], [0, np.sin(tilt), np.cos(tilt)]])
    for s in (-1, 1):
        P = spline([(s * 3.3, 27.3, 4.4), (s * 5.4, 26.9, 4.7), (s * 7.6, 27.0, 5.2), (s * 9.1, 28.4, 7.4), (s * 8.7, 30.8, 9.8), (s * 7.2, 33.4, 10.6)], 56); u = np.linspace(0, 1, 56); r = 1.62 * (1 - u) ** .62 * (1 - .12 * u) + .07; V, F, N = tube(P, r, 14, lambda u, a: .06 * np.abs(np.sin(u * 36)) ** .5 * (1 - u * .8) + .03 * np.sin(a * 3 + u * 9)); mesh.add(V, F, N, H(V), .55 + .45 * np.clip(np.repeat(u, 15) * 1.25, 0, 1), 0, .5, 1)
        V, F, N = tube(P[:7], np.full(7, 1.9) * np.array([.96, 1.02, 1, .96, .96, 1.04, .9]), 18); mesh.add(V, F, N, H(V), .9)
        for t, (y, rr) in enumerate(((.82, 4.7), (2.3, 4.72))):   # lesser horns, tier over tier, meeting at his brow
            a = np.linspace(1.75, .13, 22); up = np.linspace(0, 1, 22); q = np.stack([s * np.sin(a) * rr * sq[0] * 1.02, y - .2 + .45 * up ** 2, np.cos(a) * rr * sq[1] * 1.02], 1) @ R.T + A(*c); V, F, N = tube(q, .52 * (1 - up) ** .55 + .06 - t * .03 * (1 - up), 8); mesh.add(V, F, N, H(V), .8, 0, 1, 1)
        # Rings on his arms.
        S = 'Left' if s > 0 else 'Right'
        for x, w, b, k in ((18.4, .62, 'Arm', 0), (37.15, .5, 'ForeArm', 1)):
            a = np.linspace(0, 2 * np.pi, 49)[:-1]; d = np.stack([0 * a, np.cos(a), np.sin(a)], 1); r = np.arange(.5, 6, .04); rr = []
            for q in d: rr.append(max(r[np.flatnonzero(body.at(A(s * xx, 17, 0) + q * r[:, None]) < 0)[-1]] for xx in (x - w, x, x + w)))
            rr = gaussian_filter(np.array(rr), 1.6, mode='wrap') + .1; P, F = [], []; pr = [(-w, -.3), (-w, .1), (-w * .7, .2), (-w * .55, .1), (w * .55, .1), (w * .7, .2), (w, .1), (w, -.3)]
            for xx, o in pr: P.append(A(s * (x + xx), 17, 0) + d * (rr + o)[:, None])
            P = np.concatenate(P).astype(np.float32); n = 48
            for i in range(len(pr) - 1): j = np.arange(n); j2 = (j + 1) % n; q = np.concatenate([np.stack([i * n + j, i * n + j2, (i + 1) * n + j2], 1), np.stack([i * n + j, (i + 1) * n + j2, (i + 1) * n + j], 1)]); F.append(q if s < 0 else q[:, ::-1])
            F = np.concatenate(F); F = F[:, ::-1]; mesh.add(P, F, vnorm(P, F), bones(P, S + b), 1)
            for i in range(0, n, 6): rosette(mesh, A(s * x, 17, 0) + d[i] * (rr[i] + .1), d[i], .42 if k else .52, lambda V: bones(V, S + b))
    # Belt.
    y0 = 1.1; a = np.linspace(0, 2 * np.pi, 97)[:-1]; d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); r = np.arange(3, 13, .05); rr = gaussian_filter(np.array([r[np.flatnonzero(body.at(A(0, y0, -1) + q * r[:, None]) < 0)[-1]] for q in d]), 3, mode='wrap') + .3; P, F = [], []; pr = [(-1.25, -.5), (-1.25, .15), (-1, .32), (-.8, .15), (.8, .15), (1, .32), (1.25, .15), (1.25, -.5)]
    for yy, o in pr: P.append(A(0, y0 + yy, -1) + d * (rr + o)[:, None])
    P = np.concatenate(P).astype(np.float32)
    for i in range(len(pr) - 1): j = np.arange(96); j2 = (j + 1) % 96; F += [np.stack([i * 96 + j, i * 96 + j2, (i + 1) * 96 + j2], 1), np.stack([i * 96 + j, (i + 1) * 96 + j2, (i + 1) * 96 + j], 1)]
    F = np.concatenate(F); mesh.add(P, F, vnorm(P, F), weights(P), .9)
    for i in range(0, 96, 4): rosette(mesh, A(0, y0, -1) + d[i] * (rr[i] + .15), d[i], .62, lambda V: np.repeat(weights(V.mean(0, keepdims=True)), len(V), 0))
def rosette(mesh, c, n, r, W):
    n = unit(np.asarray(n, np.float32)); u = unit(np.cross(A(.01, 1, 0) if abs(n[1]) < .9 else A(1, 0, 0), n)); v = np.cross(n, u); m = 16; a = np.linspace(0, 2 * np.pi, m + 1)[:-1]; pet = np.abs(np.cos(a * 4)); L = [(.0, .16, 0), (.3, .13, 0), (.36, .03, 0), (.62, .15, 1), (1., .0, 1)]; P, F = [c + n * r * .3], []
    for q, h, p in L[1:]: k = q * (.82 + .18 * pet if p else 1); P += list(c + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v) * (r * k * np.ones(m))[:, None] + n * r * (h * (.4 + pet if p else 1.6) * np.ones(m))[:, None])
    F += [(0, 1 + i, 1 + (i + 1) % m) for i in range(m)]
    for l in range(len(L) - 2):
        for i in range(m): p, q = 1 + l * m + i, 1 + l * m + (i + 1) % m; F += [(p, p + m, q + m), (p, q + m, q)]
    P = np.array(P, np.float32); F = np.array(F); mesh.add(P, F, vnorm(P, F), W(P), 1)
# The horn in its own frame: the mouthpiece at the origin, as he holds it to his lips.
HORN = [(0, 0, .3), (-.5, -1.1, 1.3), (-1.7, -2.6, 2.7), (-2.5, -3.6, 4.7), (-1.9, -4.0, 6.9), (.2, -3.4, 8.5), (2.6, -2.0, 9.4), (4.6, -.5, 10.6)]
def warhorn(mesh):
    P = spline(HORN, 90); u = np.linspace(0, 1, 90); r = .42 + 1.55 * u ** 1.15 + 1.35 * ss(.86, 1, u) ** 1.6; W = lambda V: bones(V, 'Horn_0'); V, F, N = tube(P, r, 22, lambda u, a: .05 * np.abs(np.sin(u * 70)) ** .6 * (1 - ss(.8, .9, u)) + .06 * np.maximum(0, np.cos(a - u * 5)) ** 3); mesh.add(V, F, N, W(V), .9, 0, np.repeat(u, 23), 1)
    q = r * .86; V, F, N = tube(P[40:], q[40:], 18); mesh.add(V, F[:, ::-1], -N, W(V), .25 + .5 * np.repeat(u[40:], 19) ** 6, 0, np.repeat(u[40:], 19), 3)   # its throat
    for c, w in ((.03, .03), (.3, .018), (.56, .02), (.78, .016), (.985, .017)):
        k = np.flatnonzero(np.abs(u - c) <= w + .006); s = np.abs(u[k] - c) / w; V, F, N = tube(P[k], r[k] * 1.06 + .1 * (1 - .5 * (s < .6)), 30); mesh.add(V, F, N, W(V), 1, 0, 0, 0)
        if c > .1 and c < .9: 
            i = k[len(k) // 2]; T = unit(P[i + 1] - P[i - 1]); a0 = unit(np.cross(T, A(0, 1, 0))); b0 = np.cross(T, a0)
            for a in np.arange(8) / 8 * 2 * np.pi: d = np.cos(a) * a0 + np.sin(a) * b0; rosette(mesh, P[i] + d * (r[i] * 1.06 + .08), d, .3 + .12 * c, W)
    a = np.linspace(0, 2 * np.pi, 31); T = unit(P[-1] - P[-2]); i = 119; e = tube(P[-2:], r[-2:] * 1.05, 30)[0][31:]; g = tube(P[-2:], q[-2:], 30)[0][31:]; V = np.concatenate([e, g]).astype(np.float32); j = np.arange(30); F = np.concatenate([np.stack([j, j + 1, j + 32], 1), np.stack([j, j + 32, j + 31], 1)]); mesh.add(V, F, np.repeat(T[None], 62, 0).astype(np.float32), W(V), 1)
def belt(mesh, body):
    """The strap, "that bound him so about", from his right shoulder over the breast to his left side and home by the back. Depth is the way along it."""
    P = spline([(-7.6, 20.4, -1), (-7.4, 19.2, 4), (-7, 17.5, 6.5), (0, 13, 9.4), (7.5, 7.5, 7), (10, 6.2, 0), (6.5, 8.5, -7), (0, 14, -8), (-5.6, 19.4, -5.2), (-7.6, 20.4, -1)], 150); n = body.grad(P, .8); d = body.at(P); P = P - n * (d - .32)[:, None]
    for _ in range(9): P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
    P = P + body.grad(P, 1.2) * np.maximum(0, .3 - body.at(P))[:, None]; n = body.grad(P, 2.4); n = unit(gaussian_filter(n, (5, 0))); T = unit(np.gradient(P, axis=0)); S = unit(np.cross(T, n)); n = np.cross(S, T); pr = [(-1, -.35), (-1, .05), (-.84, .16), (-.74, .04), (.74, .04), (.84, .16), (1, .05), (1, -.35)]; m = len(pr); V = np.stack([P + S * (w * .95) + n * h for w, h in pr], 1).reshape(-1, 3).astype(np.float32); i, j = np.meshgrid(np.arange(149), np.arange(m - 1), indexing='ij'); q = (i * m + j).ravel(); F = np.concatenate([np.stack([q, q + m, q + m + 1], 1), np.stack([q, q + m + 1, q + 1], 1)]); N = vnorm(V, F)
    if (N[4::m] * n).sum() < 0: F = F[:, ::-1]; N = -N
    u = np.linspace(0, 1, 150); mesh.add(V, F, N, np.repeat(weights(P.astype(np.float32), False), m, 0), .85, 0, np.repeat(u, m), 0)
    for i in range(5, 149, 6): k = mesh.n; rosette(mesh, P[i] + n[i] * .08, n[i], .62, lambda V: np.repeat(weights(P[i:i + 1].astype(np.float32), False), len(V), 0)); mesh.A[-1][:, 2] = u[i]; mesh.A[-1][:, 3] = .1
def save(meshes):
    o = Out(); o.g['nodes'] = [{'name': n, 'translation': [float(a - b) for a, b in zip(B[n], B[PAR[n]] if n in PAR else (0, 0, 0))]} for n in NAMES]
    for n, p in PAR.items(): o.g['nodes'][IX[p]].setdefault('children', []).append(IX[n])
    root = len(NAMES); o.g['nodes'].append({'name': 'Root', 'children': [0]}); o.g['scenes'][0]['nodes'].append(root); o.g['skins'] = [{'joints': list(range(len(NAMES))), 'skeleton': root, 'inverseBindMatrices': o.acc(np.array([[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -B[n][0], -B[n][1], -B[n][2], 1] for n in NAMES], np.float32), 'MAT4')}]; o.g['meshes'] = []; o.g['materials'] = [{'name': 'clay', 'doubleSided': True}]; total = 0
    for name, m in meshes.items():
        V, N, J, W, Q, C, F = m.done(); a = {'POSITION': o.acc(V, 'VEC3', 34962, True), 'NORMAL': o.acc(np.round(unit(N) * 127).astype(np.int8).astype(np.float32) / 127, 'VEC3', 34962), 'JOINTS_0': o.acc(J, 'VEC4', 34962), 'WEIGHTS_0': o.acc(W.astype(np.float32), 'VEC4', 34962), '_A': o.acc(np.clip(Q, 0, 1).astype(np.float32), 'VEC4', 34962)}
        if name in ('plates', 'brick', 'bricks', 'fist'): a['_C'] = o.acc(C.astype(np.float32), 'VEC4', 34962)
        o.g['meshes'].append({'name': name, 'primitives': [{'attributes': a, 'indices': o.acc(F.astype(np.uint32).ravel(), 'SCALAR', 34963), 'material': 0}]}); o.g['nodes'].append({'name': name, 'mesh': len(o.g['meshes']) - 1, 'skin': 0}); o.g['scenes'][0]['nodes'].append(len(o.g['nodes']) - 1); print(f'{name}: {len(F)} tris, {len(V)} verts'); total += len(F)
    o.save(OUT); say('total', total, os.path.getsize(OUT) / 1e6, 'MB')
if __name__ == '__main__': main()
