"""Lets a garment hang on a body. A garment is a grid of points with the true flat lengths of its pattern between them, so that all it has too much of must go into folds.
Coarse first, then each square is cut in four and it hangs again: big folds first, creases last. Runs on a card (warp) and, for small ones, without."""
import numpy as np, warp as wp
from scipy import ndimage as N
wp.config.quiet = True

class Solid:
    """What cloth may not enter: a grid of distances to a body, holes narrower than 2 * `shut` closed."""
    def __init__(s, v, f, lo, hi, h=.006, shut=.014, more=()):
        s.lo, s.h = np.array(lo, float), h; n = np.ceil((np.array(hi) - s.lo) / h).astype(int) + 1; full = np.zeros(n, bool); t = v[f]; a = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); k = np.ceil(np.sqrt(np.linalg.norm(a, axis=1)) / (h * .5)).astype(int) + 1
        for m in np.unique(k):   # points strewn over every face, near enough together to fill the grid
            q = t[k == m]; i, j = np.mgrid[0:m + 1, 0:m + 1]; on = i + j <= m; b = np.stack([i[on], j[on], m - i[on] - j[on]], 1) / m; p = np.einsum('bk,nkc->nbc', b, q).reshape(-1, 3); c = np.round((p - s.lo) / h).astype(int); c = c[((c >= 0) & (c < n)).all(1)]; full[tuple(c.T)] = True
        g = np.stack(np.meshgrid(*[np.arange(q) * h + l for q, l in zip(n, s.lo)], indexing='ij'), -1).astype(np.float32)
        for a, b, r in more: a, b = np.array(a, np.float32), np.array(b, np.float32); d = b - a; t = np.clip((g - a) @ d / max(d @ d, 1e-9), 0, 1); full |= np.linalg.norm(g - a - t[..., None] * d, axis=-1) < r
        air = N.distance_transform_edt(~full) * h > shut; lab, _ = N.label(np.pad(air, 1, constant_values=True)); air = (lab == lab[0, 0, 0])[1:-1, 1:-1, 1:-1]; near = N.distance_transform_edt(~air) * h; solid = ~air & (near > shut - h * .5)
        d = N.distance_transform_edt(~solid) - N.distance_transform_edt(solid); s.d = N.gaussian_filter(d.astype(np.float32) * h, .7)
    def at(s, p): return N.map_coordinates(s.d, ((p - s.lo) / s.h).T, order=1, mode='nearest')

@wp.func
def dist(D: wp.array3d(dtype=float), p: wp.vec3, lo: wp.vec3, h: float):
    q = (p - lo) / h; i = wp.clamp(int(wp.floor(q[0])), 0, D.shape[0] - 2); j = wp.clamp(int(wp.floor(q[1])), 0, D.shape[1] - 2); k = wp.clamp(int(wp.floor(q[2])), 0, D.shape[2] - 2)
    x = wp.clamp(q[0] - float(i), 0.0, 1.0); y = wp.clamp(q[1] - float(j), 0.0, 1.0); z = wp.clamp(q[2] - float(k), 0.0, 1.0)
    a = wp.lerp(wp.lerp(D[i, j, k], D[i + 1, j, k], x), wp.lerp(D[i, j + 1, k], D[i + 1, j + 1, k], x), y); b = wp.lerp(wp.lerp(D[i, j, k + 1], D[i + 1, j, k + 1], x), wp.lerp(D[i, j + 1, k + 1], D[i + 1, j + 1, k + 1], x), y); return wp.lerp(a, b, z)
@wp.kernel
def go(x: wp.array(dtype=wp.vec3), o: wp.array(dtype=wp.vec3), v: wp.array(dtype=wp.vec3), w: wp.array(dtype=float), dt: float, g: wp.vec3):
    i = wp.tid(); o[i] = x[i]
    if w[i] > 0.0: v[i] = v[i] + g * dt; x[i] = x[i] + v[i] * dt
@wp.kernel
def hold(e: wp.array(dtype=wp.vec2i), r: wp.array(dtype=float), a: wp.array(dtype=wp.vec2), lam: wp.array(dtype=float), x: wp.array(dtype=wp.vec3), w: wp.array(dtype=float), dt: float, at: int):
    """a: how much it gives when pulled and when pushed together, in metres a newton of our making."""
    k = wp.tid() + at; i = e[k][0]; j = e[k][1]; s = w[i] + w[j]
    if s == 0.0: return
    d = x[i] - x[j]; l = wp.length(d)
    if l < 1.0e-9: return
    c = l - r[k]; give = a[k][0]
    if c < 0.0: give = a[k][1]
    if give < 0.0: return
    t = give / (dt * dt); m = (-c - t * lam[k]) / (s + t); lam[k] = lam[k] + m; d = d * (m / l); x[i] = x[i] + d * w[i]; x[j] = x[j] - d * w[j]
@wp.kernel
def out(x: wp.array(dtype=wp.vec3), o: wp.array(dtype=wp.vec3), w: wp.array(dtype=float), D: wp.array3d(dtype=float), lo: wp.vec3, h: float, thick: wp.array(dtype=float), mu: wp.array(dtype=float)):
    i = wp.tid(); p = x[i]
    if w[i] == 0.0: return
    d = dist(D, p, lo, h) - thick[i]
    if d < 0.0:
        e = h * 0.75; n = wp.normalize(wp.vec3(dist(D, p + wp.vec3(e, 0.0, 0.0), lo, h) - dist(D, p - wp.vec3(e, 0.0, 0.0), lo, h), dist(D, p + wp.vec3(0.0, e, 0.0), lo, h) - dist(D, p - wp.vec3(0.0, e, 0.0), lo, h), dist(D, p + wp.vec3(0.0, 0.0, e), lo, h) - dist(D, p - wp.vec3(0.0, 0.0, e), lo, h)))
        p = p - n * d; s = p - o[i]; s = s - n * wp.dot(s, n); l = wp.length(s); m = mu[i] * -d * 3.0
        if l > 1.0e-9: p = p - s * wp.min(1.0, m / l)
        x[i] = p
@wp.kernel
def pull(x: wp.array(dtype=wp.vec3), w: wp.array(dtype=float), t: wp.array(dtype=wp.vec3), k: wp.array(dtype=float)):
    i = wp.tid()
    if w[i] > 0.0: x[i] = wp.lerp(x[i], t[i], k[i])
@wp.kernel
def apart(grid: wp.uint64, x: wp.array(dtype=wp.vec3), y: wp.array(dtype=wp.vec3), w: wp.array(dtype=float), flat: wp.array(dtype=wp.vec3), r: float):
    """Cloth does not go through cloth: points that are far from each other in the pattern keep their distance."""
    i = wp.tid(); p = x[i]; m = wp.vec3(0.0, 0.0, 0.0); n = float(0.0); q = wp.hash_grid_query(grid, p, r); j = int(0)
    while wp.hash_grid_query_next(q, j):
        if j != i and wp.length(flat[i] - flat[j]) > 1.6 * r:
            d = p - x[j]; l = wp.length(d)
            if l < r and l > 1.0e-9: m = m + d * ((r - l) / l * 0.5); n = n + 1.0
    y[i] = p
    if n > 0.0 and w[i] > 0.0: y[i] = p + m / n
@wp.kernel
def slow(x: wp.array(dtype=wp.vec3), o: wp.array(dtype=wp.vec3), v: wp.array(dtype=wp.vec3), dt: float, keep: float, top: float):
    i = wp.tid(); q = (x[i] - o[i]) / dt * keep; l = wp.length(q)
    if l > top: q = q * (top / l)
    v[i] = q

def coloured(e, n):
    """Edges in groups in which no two touch the same point, so that a group can be done at once."""
    seen = [0] * n; c = np.empty(len(e), np.int32)
    for k, (i, j) in enumerate(e.tolist()):
        m = seen[i] | seen[j]; b = (~m & (m + 1)).bit_length() - 1; c[k] = b; seen[i] |= 1 << b; seen[j] |= 1 << b
    o = np.argsort(c, kind='stable'); return o, np.r_[0, np.cumsum(np.bincount(c))]

class Cloth:
    """x (rows, cols, 3) where it is; measure(v0, u0, v1, u1) -> how far two near points lie apart in the flat pattern, v along the rows and u along the columns, 0 to 1. size: about how high and wide it is. ids: which points are one (sewn)."""
    def __init__(s, x, measure, size, ids=None, pins=None, bend=(2e-4, 2e-4)):
        s.shape = x.shape[:2]; R, C = s.shape; s.measure = measure; v, u = np.mgrid[0:R, 0:C]; s.v, s.u = v / (R - 1), u / (C - 1); s.P = np.stack([s.v * size[0], s.u * size[1]], -1); s.ids = np.arange(R * C).reshape(R, C) if ids is None else ids(R, C); s.x = x.astype(np.float32); s.pins = pins; I = s.ids; E, L, A = [], [], []
        length = lambda p, q: measure(s.v[p], s.u[p], s.v[q], s.u[q]).astype(np.float32)
        def add(a, b, c, d, soft, r=None): i, j = I[a, b].ravel(), I[c, d].ravel(); ok = i != j; r = (length((a, b), (c, d)) if r is None else r).ravel(); E.append(np.stack([i, j], 1)[ok]); L.append(r[ok]); A.append(np.tile(np.array(soft, np.float32), (ok.sum(), 1)))
        S = lambda dr, dc, step=1: ((slice(0, R - dr), slice(0, C - dc)), (slice(dr, R), slice(dc, C)))
        (a, b), (c, d) = S(0, 1); add(a, b, c, d, (0, 1e-7)); (a, b), (c, d) = S(1, 0); add(a, b, c, d, (0, 1e-7)); (a, b), (c, d) = S(1, 1); add(a, b, c, d, (3e-6, 6e-6)); add(a, slice(1, C), c, slice(0, C - 1), (3e-6, 6e-6))
        U, V = length(*S(0, 1)), length(*S(1, 0)); near = float(min(np.median(U), np.median(V))); (a, b), (c, d) = S(0, 2); add(a, b, c, d, (-1, bend[0]), U[:, 1:] + U[:, :-1]); (a, b), (c, d) = S(2, 0); add(a, b, c, d, (-1, bend[1]), V[1:] + V[:-1])
        e, l, q = np.concatenate(E), np.concatenate(L), np.concatenate(A); key = np.sort(e, 1); _, one = np.unique(key[:, 0].astype(np.int64) * R * C + key[:, 1], return_index=True); e, l, q = e[one], l[one], q[one]; o, s.cut = coloured(e, R * C); s.e, s.l, s.a = e[o], l[o], q[o]; s.gap = near
    def faces(s):
        I = s.ids; a, b, c, d = I[:-1, :-1].ravel(), I[:-1, 1:].ravel(), I[1:, 1:].ravel(), I[1:, :-1].ravel(); f = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]); return f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])].astype(np.int32)
    def hang(s, solid, steps=300, sub=6, its=6, thick=.004, mu=.35, keep=.985, own=True, dt=1 / 60, g=(0, -9.8, 0), top=2., say=''):
        R, C = s.shape; n = R * C; x = s.x.reshape(-1, 3).copy(); one = s.ids.ravel(); used = np.zeros(n, bool); used[one] = True; w = used.astype(np.float32); t, k = np.zeros((n, 3), np.float32), np.zeros(n, np.float32)
        if s.pins is not None: a, b = s.pins(s.v, s.u); t[:] = a.reshape(-1, 3); k[:] = b.ravel(); w[k >= 1] = 0; x[k >= 1] = t[k >= 1]
        V = lambda q, T: wp.array(q, dtype=T); X, O, U, W = V(x, wp.vec3), V(x, wp.vec3), wp.zeros(n, dtype=wp.vec3), V(w, float); Y = wp.zeros(n, dtype=wp.vec3); e, l, a, lam = V(s.e.astype(np.int32), wp.vec2i), V(s.l, float), V(s.a, wp.vec2), wp.zeros(len(s.e), dtype=float); D = wp.array(solid.d.astype(np.float32), dtype=float, ndim=3); lo = wp.vec3(*map(float, solid.lo)); T_, K = V(t, wp.vec3), V(np.where(k < 1, k, 0).astype(np.float32), float)
        th = V((np.full(n, thick) if np.isscalar(thick) else np.asarray(thick).ravel()).astype(np.float32), float); M = V((np.full(n, mu) if np.isscalar(mu) else np.asarray(mu).ravel()).astype(np.float32), float); h = dt / sub; r = s.gap * .85; grid = wp.HashGrid(128, 128, 128) if own else None; F = V(np.pad(s.P.reshape(-1, 2), ((0, 0), (0, 1))).astype(np.float32), wp.vec3); G = wp.vec3(*map(float, g)); go_, was = 0, x
        for i in range(steps):
            for _ in range(sub):
                wp.launch(go, n, inputs=[X, O, U, W, h, G]); lam.zero_()
                for q in range(its):
                    for c in range(len(s.cut) - 1): wp.launch(hold, int(s.cut[c + 1] - s.cut[c]), inputs=[e, l, a, lam, X, W, h, int(s.cut[c])])
                    wp.launch(out, n, inputs=[X, O, W, D, lo, solid.h, th, M])
                if s.pins is not None: wp.launch(pull, n, inputs=[X, W, T_, K])
                if own: grid.build(X, r); wp.launch(apart, n, inputs=[grid.id, X, Y, W, F, r]); wp.copy(X, Y)
                wp.launch(slow, n, inputs=[X, O, U, h, keep, top])
            if say and i % 50 == 49: now = X.numpy().copy(); print(say, i + 1, 'moved', round(float(np.linalg.norm(now - was, axis=1).max()) * 1000, 2), 'mm', flush=True); was = now
        s.x = X.numpy().copy()[s.ids].reshape(R, C, 3); return s
    def finer(s, **how):
        """Every square in four."""
        R, C = s.shape; from scipy.interpolate import RectBivariateSpline as B; r, c = np.arange(R), np.arange(C); y = np.stack([B(r, c, s.x[..., k], kx=3, ky=3)(np.arange(2 * R - 1) / 2, np.arange(2 * C - 1) / 2) for k in range(3)], -1); return y

def bones(J): return {j['name']: j for j in J}
def posed(b, turn):
    """turn: {bone: 3x3 in the world about its own joint}. Gives points and every bone's matrix from rest."""
    J = b['J']; at = {j['name']: np.array(j['world']).reshape(4, 4).T[:3, 3] for j in J}; up = {j['name']: j.get('parent') for j in J}; M = {}
    def mat(n):
        if n not in at: return np.eye(4)
        if n in M: return M[n]
        q = np.eye(4)
        if n in turn: q[:3, :3] = turn[n]; q[:3, 3] = at[n] - turn[n] @ at[n]
        M[n] = mat(up[n]) @ q; return M[n]
    A = np.stack([mat(j['name']) for j in J]); X = np.einsum('nk,nkij->nij', b['jw'], A[b['ji']]); return np.einsum('nij,nj->ni', X[:, :3, :3], b['v']) + X[:, :3, 3], A
def about(axis, deg):
    from scipy.spatial.transform import Rotation as R; return R.from_rotvec(np.radians(deg) * np.array(axis, float)).as_matrix()
