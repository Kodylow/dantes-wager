"""python3 tools/assets/geryon-skull.py raw.glb, then tools/assets/pack.sh: the skull of what was in Geryon's hide, carved by rule: beak, brow, horns, jaws and teeth of a thing that was a dragon and has nothing left on it. Brow at z 0, neck at z 5.6, y up, metres.
Places and faces only; its bone is painted by the game (src/render/guardians/fall/second.ts). Needs numpy scikit-image fast-simplification."""
import sys, numpy as np
from skimage.measure import marching_cubes
import fast_simplification
from glb import Out
C = .04; X, Y, Z = np.meshgrid(np.arange(-3.6, 3.6, C, 'f4'), np.arange(-2.6, 4.6, C, 'f4'), np.arange(-.6, 9.4, C, 'f4'), indexing='ij'); A = np.abs(X)
join = lambda a, b, k: (lambda h: b * (1 - h) + a * h - k * h * (1 - h))(np.clip(.5 + .5 * (b - a) / k, 0, 1))
cut = lambda a, b, k: -join(-a, b, k)
def egg(c, r): p = [(q - o) / s for q, o, s in zip((A, Y, Z), c, r)]; l = np.sqrt(sum(q * q for q in p)); return (l - 1) * min(r)
def bone(P, R, flat=1.):
    """Along a bent line, thick as told at each place."""
    d = None
    for a, b, ra, rb in zip(P, P[1:], R, R[1:]): a, b = np.array(a, 'f4'), np.array(b, 'f4'); w = b - a; t = np.clip(((A - a[0]) * w[0] + (Y - a[1]) * w[1] + (Z - a[2]) * w[2]) / (w @ w), 0, 1); q = np.sqrt((A - a[0] - w[0] * t) ** 2 + ((Y - a[1] - w[1] * t) / flat) ** 2 + (Z - a[2] - w[2] * t) ** 2) - (ra + (rb - ra) * t); d = q if d is None else join(d, q, .08)
    return d
s = egg((0, .85, 4.1), (1.3, 1.05, 1.6)); s = join(s, bone([(0, .8, 3.4), (0, .45, 1.8), (0, .3, .55)], [.95, .68, .42]), .5); s = join(s, bone([(0, .42, .7), (0, .1, .1), (0, -.55, -.12)], [.4, .28, .05]), .16)
s = join(s, bone([(.42, 1.0, 1.7), (.95, 1.55, 2.6), (1.45, 1.65, 3.7)], [.16, .3, .3]), .14); s = join(s, bone([(.6, .1, 1.5), (1.45, .05, 2.8), (1.55, .3, 4.0), (1.2, .6, 4.9)], [.18, .2, .22, .25]), .1); s = join(s, bone([(1.05, 1.5, 3.1), (1.5, .3, 3.3)], [.16, .15]), .1)
s = cut(s, egg((1.02, .82, 2.72), (.5, .42, .56)), .1); s = cut(s, egg((1.4, .95, 4.05), (.4, .42, .55)), .1); s = cut(s, egg((.2, .62, .95), (.12, .11, .3)), .05); s = cut(s, egg((0, -.75, 3.2), (.75, .8, 1.9)), .15)
for z in np.arange(1.6, 5.4, .42): s = join(s, bone([(0, 1.0 + .3 * min(z - 1.6, 1.4), z), (0, 1.45 + .5 * np.sin(min((z - 1.6) / 2.6, 1) * 1.57), z + .22)], [.17, .05]), .1)
# Six horns: they sweep back and out, split along the grain, and none has its point still.
for P, R in (([(.95, 1.55, 3.9), (1.5, 2.5, 5.2), (2.1, 3.1, 6.9), (2.3, 3.0, 8.9)], [.4, .3, .18, .03]), ([(1.3, .95, 4.6), (2.05, 1.35, 5.6), (2.8, 1.35, 7.0)], [.3, .2, .03]), ([(1.4, .2, 4.5), (2.0, -.2, 5.4), (2.45, -.75, 6.2)], [.26, .17, .03])): h = bone(P, [r * .74 for r in R[:-1]] + [R[-1]]); g = np.arctan2(Y - np.interp(Z, [p[2] for p in P], [p[1] for p in P]), A - np.interp(Z, [p[2] for p in P], [p[0] for p in P])); h = h + .022 * np.abs(np.sin(g * 2.5 + Z * .5 + np.sin(Z * 2.3))) ** 6 * 1.6 - .02 * np.sin(Z * 3.7 + X) * np.sin(Z * 8.3 + Y * 3); h = np.maximum(h, Z - (P[-1][2] - .35 - .75 * (X > 0) * (len(P) > 3) + .16 * np.sin(X * 23) * np.sin(Y * 19) + .3 * (Y - P[-1][1]))); s = join(s, h, .12)
a = -.4; hz, hy = 4.3, .05   # the jaw hangs open
zj, yj = (Z - hz) * np.cos(a) + (Y - hy) * np.sin(a) * -1 + hz, (Y - hy) * np.cos(a) + (Z - hz) * np.sin(a) + hy; keep = Y, Z; Y, Z = yj, zj
j = bone([(0, -.75, .35), (.55, -.62, 1.3), (1.1, -.45, 3.0), (1.35, -.1, 4.3)], [.2, .24, .3, .24], 1.2); j = join(j, bone([(1.2, -.35, 3.6), (1.25, .55, 4.0)], [.2, .1]), .15); j = join(j, bone([(0, -.7, .4), (0, -.25, .05)], [.18, .04]), .1); j = join(j, bone([(.2, -.95, .7), (.25, -1.45, .95)], [.14, .02]), .1); r = np.random.default_rng(5)
for i, z in enumerate(np.arange(.5, 3.1, .29)): x = np.interp(z, [.35, 1.3, 3], [.12, .55, 1.08]); j = np.minimum(j, bone([(x, -.5, z), (x * .97, -.5 + r.uniform(.4, .72) * (1.15 if i in (0, 3) else .8), z - .06)], [.1, .012]))
Y, Z = keep
for i, z in enumerate(np.arange(.42, 3.2, .27)): x = np.interp(z, [.3, 1.2, 3.2], [.25, .48, .9]); s = np.minimum(s, bone([(x, .02, z), (x * 1.03, -.05 - r.uniform(.42, .72) * (1.4 if i in (1, 4) else .85), z + .1)], [.115, .012]))
s = np.minimum(s, j); n = lambda f, p: np.sin(X * f + p) * np.sin(Y * f * 1.13 + p * 2) * np.sin(Z * f * .91 + p * 3); s = s + .035 * n(4.1, 1) + .02 * n(9.3, 2) + .011 * n(19, 3)
s = np.maximum(s, Z - 9.2); p, f, _, _ = marching_cubes(s, 0); p = p * C + (-3.6, -2.6, -.6); f = f[:, ::-1] if np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])[:, 1][p[f[:, 0], 1] > 3].mean() < 0 else f; print(len(p), len(f)); p, f = fast_simplification.simplify(p.astype('f4'), f.astype('i4'), target_count=46000); print(len(p), len(f), p.min(0), p.max(0)); n = np.zeros_like(p); c = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
for k in range(3): np.add.at(n, f[:, k], c)
n /= np.linalg.norm(n, axis=1, keepdims=True); p = (p - (0, .3, 5.2)) * 1.3 + (0, .35, 5.6); o = Out(); at = {'POSITION': o.acc(p.astype('f4'), 'VEC3', 34962, True), 'NORMAL': o.acc(n.astype('f4'), 'VEC3', 34962)}; o.g['materials'] = [{'name': 'skull'}]
o.g['meshes'] = [{'name': 'skull', 'primitives': [{'attributes': at, 'indices': o.acc(f.reshape(-1).astype('u4'), 'SCALAR', 34963), 'material': 0}]}]; o.g['nodes'] = [{'name': 'skull', 'mesh': 0}]; o.g['scenes'][0]['nodes'] = [0]; o.save(sys.argv[1])
