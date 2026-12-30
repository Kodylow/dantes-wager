"""Blood, solved. Smoothed particles with surface tension (Akinci 2013) and viscosity; what leaves a wound is let in through a slit or a hole, its speed uneven, and tears itself into skins, strings and drops.
  python blood.py CUT OUT.npz [--d 0.0014] [--seed 1] [--look DIR]
Runs on a rented card (NVIDIA Warp) in a minute or two, or slowly on a processor with a coarse --d. Metres, seconds. +X the way the steel goes, +Y up, +Z away from the one who strikes.
Out: for every frame a closed skin (`v` points, `n` normals, `u` speeds, `f` triangles, `vs`/`fs` where each frame starts)."""
import argparse, numpy as np, time
import warp as wp

A = argparse.ArgumentParser(); A.add_argument('cut'); A.add_argument('out'); A.add_argument('--d', type=float, default=0.0014); A.add_argument('--seed', type=int, default=1); A.add_argument('--look'); A.add_argument('--tris', type=int, default=6000)
A.add_argument('--sigma', type=float); A.add_argument('--visc', type=float); A.add_argument('--fps', type=float, default=50); A.add_argument('--secs', type=float)
a = A.parse_args(); R = np.random.default_rng(a.seed); d = a.d; H = 2.6 * d; RHO = 1060.0; M = RHO * d ** 3; G = 9.81

def field(n, m, fine, r):
    """Uneven, smooth, about 0 with spread 1: how a torn wound lets blood through."""
    out = np.zeros((n, m)); w = 0
    for o in range(3):
        k = fine * 2 ** o; s = 0.62 ** o; g = r.normal(size=(int(k) + 3, int(k) + 3)); x = np.linspace(0, k, n); y = np.linspace(0, k, m); i = x.astype(int); j = y.astype(int); u = x - i; v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
        out += s * ((g[i][:, j] * (1 - u)[:, None] + g[i + 1][:, j] * u[:, None]) * (1 - v) + (g[i][:, j + 1] * (1 - u)[:, None] + g[i + 1][:, j + 1] * u[:, None]) * v); w += s * s
    return out / np.sqrt(w)

def source(S, T, wide, speed, aim, place, dt=4e-5):
    """A row of `S` holes; at time t hole s passes a stream `wide(s,t)` thick at `speed(s,t)`. Gives every particle's birth. They come out in rank and file, or their crowding would burst the stream."""
    born, at, vel = [], [], []; gone = R.random(S) * d * 0.02; steps = int(T / dt)
    for k in range(steps):
        t = k * dt; u = k / steps; v = speed(u); gone += v * dt; now = np.nonzero(gone >= d)[0]
        if len(now): w = wide(u)
        for s in now:
            gone[s] -= d; m = int(w[s] / d / 2)
            if w[s] < d * 0.5: continue
            for j in range(-m, m + 1): p, side = place(s, j * d); q = aim(s, u, side); born.append(t); at.append(p + q * gone[s] + R.normal(size=3) * d * 0.01); vel.append(q * v[s])
    return np.array(born), np.array(at), np.array(vel)

def slash(L=0.24, T=0.05, v0=4.6, v1=1.9, thick=0.011, fan=0.7, up=0.25, rough=0.2):
    """The edge comes out of him: a skin is dragged off along the whole of the cut, fast first and then slower, so it is drawn out as it flies. Uneven from place to place along the cut, hardly from moment to moment: blood that overtakes itself bursts."""
    S = int(L / d); N = 160; V = field(S, N, 4, R)[:, :1]; W = field(S, N, 7, R); Q = field(S, N, 3, R)[:, :1]; Y = field(S, N, 2, R); z = np.linspace(-1, 1, S); env = np.clip(1 - np.abs(z) ** 3, 0, 1) ** 0.5; q = lambda F, u: F[:, min(F.shape[1] - 1, int(u * N))]
    speed = lambda u: np.clip((v1 + (v0 - v1) * (1 - u) ** 1.3) * (0.62 + 0.38 * env) * np.exp(rough * q(V, u)), 0.25, 9.5)
    wide = lambda u: thick * env * (1 - 0.6 * u) * np.clip(1 + 0.8 * q(W, u), 0.0, 2.4)
    def aim(s, u, side): v = np.array([1.0, up + 0.2 * q(Y, u)[s] + side * 6, fan * z[s] * 0.5 + 0.05 * q(Q, u)[s] + 0.18]); return v / np.linalg.norm(v)
    return source(S, T, wide, speed, aim, lambda s, o: (np.array([0.0, o, z[s] * L / 2]), o))

def neck(r=0.021, T=0.13, v0=4.0, v1=0.7, cone=0.26, rough=0.24):
    """One beat of a neck that is off, straight up: hardest over the two arteries, ragged between them, and dying away, so that it is drawn out into strings, hangs, and rains back round him. The game shows one for every beat, each from where the neck is by then; once it lies over, `thrust` does."""
    n = int(r / d); g = np.array([(x * d, z * d) for x in range(-n, n + 1) for z in range(-n, n + 1) if (x * x + z * z) * d * d <= r * r]); S = len(g); q = np.linalg.norm(g, axis=1) / r; m = 2 * n + 1; i, j = np.round(g[:, 0] / d).astype(int) + n, np.round(g[:, 1] / d).astype(int) + n; a1, a2, a3 = [field(m, m, k, R)[i, j] for k in (4, 3, 3)]; ph = R.random(4) * 6.283
    pipe = np.maximum(np.exp(-((g[:, 1] - 0.5 * r) ** 2 + g[:, 0] ** 2) / (0.4 * r) ** 2), 0.8 * np.exp(-((g[:, 1] + 0.5 * r) ** 2 + g[:, 0] ** 2) / (0.4 * r) ** 2))
    speed = lambda u: np.maximum(0.3, (v1 + (v0 - v1) * (1 - u) ** 1.3) * (0.5 + 0.5 * pipe) * np.exp(rough * a1))
    def aim(s, u, side): k = cone * (1 + 0.6 * a3[s]); v = np.array([k * g[s, 0] / r + 0.09 * a2[s] + 0.1 + 0.2 * (u - 0.4) * np.sin(ph[0] + 3 * u), 1.0, k * g[s, 1] / r + 0.09 * a3[s] + 0.2 * (u - 0.4) * np.cos(ph[1] + 4 * u)]); return v / np.linalg.norm(v)
    return source(S, T, lambda u: np.full(S, d), speed, aim, lambda s, o: (np.array([g[s, 0], 0.0, g[s, 1]]), 0))

def thrust(r=0.017, T=0.055, v0=5.4, v1=1.5):
    """The point comes out of his back, and what it drove before it follows: fastest in the middle, opening like a cup, and slower and slower, so that it is drawn into strings and never overtakes itself."""
    n = int(r / d); g = np.array([(x * d, z * d) for x in range(-n, n + 1) for z in range(-n, n + 1) if (x * x + z * z) * d * d <= r * r]); S = len(g); q = np.linalg.norm(g, axis=1) / r; w = np.arctan2(g[:, 1], g[:, 0]); ph = R.random(4) * 6.283; ragged = 1 + 0.16 * np.sin(3 * w + ph[0]) + 0.1 * np.sin(7 * w + ph[1]); up = 0.22
    f1, f2, f3 = [field(2 * n + 1, 2 * n + 1, 3, R) for _ in range(3)]; i, j = np.round(g[:, 0] / d).astype(int) + n, np.round(g[:, 1] / d).astype(int) + n; a1, a2, a3 = f1[i, j], f2[i, j], f3[i, j]
    speed = lambda u: np.maximum(0.3, (v1 + (v0 - v1) * (1 - u) ** 1.3) * (1 - 0.3 * q * q) * np.exp(0.2 * a1))
    def aim(s, u, side): k = 0.42 * (1 + 0.5 * a3[s]); v = np.array([1.0, up + k * g[s, 0] / r + 0.1 * a2[s] + 0.25 * (u - 0.4) * np.sin(ph[2] + 3 * u), k * g[s, 1] / r + 0.1 * a3[s] + 0.25 * (u - 0.4) * np.cos(ph[3] + 4 * u)]); return v / np.linalg.norm(v)
    return source(S, T, lambda u: np.full(S, d), speed, aim, lambda s, o: (np.array([0.0, g[s, 0], g[s, 1]]), 0))
CUTS = {'slash': (slash, 0.86), 'heavy': (lambda: slash(L=0.34, T=0.07, v0=5.6, v1=2.0, thick=0.014, fan=0.8, up=0.3), 0.9), 'light': (lambda: slash(L=0.16, T=0.04, v0=4.0, thick=0.008, fan=0.7), 0.7), 'back': (lambda: slash(L=0.2, T=0.05, v0=3.0, v1=1.2, thick=0.009, fan=0.8, up=0.5), 0.7), 'thrust': (thrust, 0.76), 'neck': (neck, 0.96), 'neck2': (lambda: neck(r=0.027, T=0.1, v0=4.4, cone=0.4, rough=0.32), 0.96)}

wp.init(); DEV = wp.get_preferred_device()
@wp.func
def spline(q: float) -> float:
    # Poly6 in q=r/H, times H^3
    return wp.where(q < 1.0, 315.0 / (64.0 * wp.pi) * (1.0 - q * q) ** 3.0, 0.0)
@wp.func
def cohesion(r: float, h: float) -> float:
    c = 32.0 / (wp.pi * wp.pow(h, 9.0)); x = (h - r) ** 3.0 * r ** 3.0
    if 2.0 * r > h: return c * x
    return c * (2.0 * x - wp.pow(h, 6.0) / 64.0)
@wp.kernel
def dens(grid: wp.uint64, x: wp.array(dtype=wp.vec3), live: wp.array(dtype=wp.int32), rho: wp.array(dtype=float), nrm: wp.array(dtype=wp.vec3), H: float, M: float):
    i = wp.hash_grid_point_id(grid, wp.tid())
    if live[i] == 0: return
    s = float(0.0); xi = x[i]
    for j in wp.hash_grid_query(grid, xi, H):
        r = wp.length(xi - x[j])
        if r < H and live[j] == 1: s += spline(r / H)
    rho[i] = s * M / (H * H * H)
@wp.kernel
def norm(grid: wp.uint64, x: wp.array(dtype=wp.vec3), live: wp.array(dtype=wp.int32), rho: wp.array(dtype=float), nrm: wp.array(dtype=wp.vec3), H: float, M: float):
    i = wp.hash_grid_point_id(grid, wp.tid())
    if live[i] == 0: return
    n = wp.vec3(); xi = x[i]
    for j in wp.hash_grid_query(grid, xi, H):
        e = xi - x[j]; r = wp.length(e)
        if r < H and r > 1e-9 and live[j] == 1:
            q = r / H; n += e * (-6.0 * 315.0 / (64.0 * wp.pi) * (1.0 - q * q) ** 2.0 / (H ** 5.0)) * (M / rho[j])
    nrm[i] = n * H
@wp.kernel
def force(grid: wp.uint64, x: wp.array(dtype=wp.vec3), v: wp.array(dtype=wp.vec3), live: wp.array(dtype=wp.int32), rho: wp.array(dtype=float), nrm: wp.array(dtype=wp.vec3), acc: wp.array(dtype=wp.vec3), dv: wp.array(dtype=wp.vec3), H: float, M: float, R0: float, c: float, sig: float, mu: float):
    i = wp.hash_grid_point_id(grid, wp.tid())
    if live[i] == 0: return
    xi = x[i]; vi = v[i]; ri = rho[i]; b = R0 * c * c / 7.0; pi = wp.max(0.0, b * ((ri / R0) ** 7.0 - 1.0)); f = wp.vec3(0.0, -9.81, 0.0); sm = wp.vec3()
    for j in wp.hash_grid_query(grid, xi, H):
        e = xi - x[j]; r = wp.length(e)
        if r < H and r > 1e-9 and live[j] == 1:
            n = e / r; rj = rho[j]; pj = wp.max(0.0, b * ((rj / R0) ** 7.0 - 1.0)); k = H - r; g = -45.0 / (wp.pi * H ** 6.0) * k * k
            f += n * (-M * (pi / (ri * ri) + pj / (rj * rj)) * g)
            f += (v[j] - vi) * (mu * M / (ri * rj) * 45.0 / (wp.pi * H ** 6.0) * k)
            K = 2.0 * R0 / (ri + rj); f += n * (-K * sig * M * cohesion(r, H)) - (nrm[i] - nrm[j]) * (K * sig)
            sm += (v[j] - vi) * (M / rj * spline(r / H) / (H * H * H))
    # What flies alone or in a thin mist is held back by the air.
    thin = wp.clamp(1.0 - ri / R0, 0.0, 1.0); f += vi * (-wp.length(vi) * 0.22 * (0.25 + thin))
    acc[i] = f; dv[i] = sm
@wp.kernel
def move(x: wp.array(dtype=wp.vec3), v: wp.array(dtype=wp.vec3), acc: wp.array(dtype=wp.vec3), dv: wp.array(dtype=wp.vec3), live: wp.array(dtype=wp.int32), born: wp.array(dtype=float), held: wp.array(dtype=float), t: float, dt: float, cap: float):
    i = wp.tid()
    if live[i] == 0:
        if born[i] <= t: live[i] = 1; x[i] = x[i] + v[i] * (t - born[i])
        return
    f = acc[i]; l = wp.length(f)
    if l > cap: f = f * (cap / l)
    v[i] = v[i] + f * dt + dv[i] * 0.004; x[i] = x[i] + v[i] * dt

make, span = CUTS[a.cut]; born, at, vel = make(); o = np.argsort(born, kind='stable'); born, at, vel = born[o], at[o], vel[o]; N = len(born); print(a.cut, 'particles', N, 'litres', round(N * d ** 3 * 1000, 3), 'on', DEV, flush=True)
f32 = lambda q: wp.array(q.astype(np.float32), dtype=wp.vec3 if q.ndim == 2 else float, device=DEV)
# Those still to come wait far off, each out of reach of the others.
x, v, B = f32(at), f32(vel), f32(born); live = wp.zeros(N, dtype=wp.int32, device=DEV); rho, held = [wp.zeros(N, dtype=float, device=DEV) for _ in range(2)]; nrm, acc, dv = [wp.zeros(N, dtype=wp.vec3, device=DEV) for _ in range(3)]
c = 26.0; dt = 0.28 * d / c; sig = a.sigma or 0.6; mu = a.visc or 3.5; grid = wp.HashGrid(128, 128, 128, device=DEV); span = a.secs or span; steps = int(span / dt); each = 1 / a.fps; frames = []; t0 = time.time(); nxt = 0.02
for k in range(steps):
    t = k * dt; n = int(np.searchsorted(born, t, 'right')); 
    if n: 
        X = x[:n]; grid.build(X, H); wp.launch(dens, n, [grid.id, X, live, rho, nrm, H, M], device=DEV); wp.launch(norm, n, [grid.id, X, live, rho, nrm, H, M], device=DEV); wp.launch(force, n, [grid.id, X, v, live, rho, nrm, acc, dv, H, M, RHO, c, sig, mu], device=DEV)
    wp.launch(move, N, [x, v, acc, dv, live, B, held, t, dt, 0.02 * c / dt * 0.2], device=DEV)
    if t >= nxt: nxt += each; n = int(live.numpy().sum()); frames.append((t, x.numpy()[:n].copy(), v.numpy()[:n].copy())); print(f'{t:.3f}s {n} rho {rho.numpy()[:n].mean() / RHO:.2f} vmax {np.linalg.norm(frames[-1][2], axis=1).max():.1f} [{time.time() - t0:.0f}s]', flush=True) if len(frames) % 8 == 1 else None

import pysplashsurf as ss, fast_simplification as fs
from concurrent.futures import ThreadPoolExecutor
def skin(F):
    t, X, V = F; m, _ = ss.reconstruction_pipeline(X.astype(np.float32), attributes_to_interpolate={'u': V.astype(np.float32)}, particle_radius=d / 2, rest_density=RHO, smoothing_length=2.0, cube_size=1.1, iso_surface_threshold=0.5, mesh_smoothing_iters=12, mesh_smoothing_weights=True, mesh_cleanup=True, compute_normals=True, normals_smoothing_iters=6)
    v, f, u, n = np.asarray(m.mesh.vertices), np.asarray(m.mesh.triangles), m.point_attributes['u'], m.point_attributes['normals']
    if len(f) > a.tris:
        w, g = fs.simplify(v.astype(np.float32), f.astype(np.int32), target_count=a.tris, agg=4); from scipy.spatial import cKDTree; i = cKDTree(v).query(w)[1]; v, f, u, n = w, g, u[i], n[i]
    return v, f, u, n
sk = [skin(F) for F in frames]; print('skins', time.time() - t0, 'triangles', [len(s[1]) for s in sk][::6])
np.savez_compressed(a.out, v=np.concatenate([s[0] for s in sk]).astype(np.float32), f=np.concatenate([s[1] for s in sk]).astype(np.int32), u=np.concatenate([s[2] for s in sk]).astype(np.float32), n=np.concatenate([s[3] for s in sk]).astype(np.float32), vs=np.cumsum([0] + [len(s[0]) for s in sk]), fs=np.cumsum([0] + [len(s[1]) for s in sk]), t=np.array([F[0] for F in frames]))
if a.look: import look; look.sheet(sk, [F[0] for F in frames], a.look, up=0.45 if a.cut.startswith('neck') else 0)
