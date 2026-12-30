"""python3 tools/assets/geryon-just.py raw.glb [look.png], then tools/assets/pack.sh: the face of a just man (Inf. 17.10) for the time when it is as large as a church front. Carved by rule as an old mason would have done it: long straight nose, lids half shut, a mouth that is kind, hair parted in the middle, and a beard, all of it in locks that end in curls.
Face at z 0 looking down -Z, y up, neck at z 4.4, in the measures of head.glb. Its uv are no picture's: how deep in a hollow a point is, and whether it is hair. Needs numpy scipy scikit-image fast-simplification pillow."""
import sys, numpy as np
from skimage.measure import marching_cubes
import fast_simplification
from scipy import ndimage
from glb import Out
C = .025; O = np.array((-2.7, -4.6, -.75)); ax = [np.arange(o, h, C, 'f4') for o, h in zip(O, (2.7, 3.15, 4.4))]; X, Y, Z = np.meshgrid(*ax, indexing='ij'); A = np.abs(X)
def join(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
cut = lambda a, b, k: -join(-a, b, k)
def egg(c, r, x=None): p = [(q - o) / s for q, o, s in zip((A if x is None else x, Y, Z), c, r)]; return (np.sqrt(sum(q * q for q in p)) - 1) * min(r)
def bone(P, R, k=.05, S=None):
    x, y, z = S or (A, Y, Z); d = None
    for a, b, ra, rb in zip(P, P[1:], R, R[1:]): a, b = np.array(a, 'f4'), np.array(b, 'f4'); w = b - a; t = np.clip(((x - a[0]) * w[0] + (y - a[1]) * w[1] + (z - a[2]) * w[2]) / (w @ w), 0, 1); q = np.sqrt((x - a[0] - w[0] * t) ** 2 + (y - a[1] - w[1] * t) ** 2 + (z - a[2] - w[2] * t) ** 2) - (ra + (rb - ra) * t); d = q if d is None else join(d, q, k)
    return d
# The head under it all.
s = egg((0, .75, 2.15), (1.5, 1.95, 2.05)); s = join(s, egg((0, -.55, 1.45), (1.12, 1.45, 1.3)), .5); s = join(s, bone([(0, -.6, 3.2), (0, -3.5, 4.6)], [1.1, 1.2]), .5)
s = join(s, egg((.68, -.28, .62), (.42, .46, .42)), .3)                                              # cheek
s = cut(s, egg((.62, .4, .12), (.5, .34, .5)), .22)                                                 # socket
s = join(s, bone([(.17, .72, .12), (.55, .93, .2), (1.02, .84, .62), (1.22, .55, 1.0)], [.07, .1, .09, .05]), .26)   # brow, gently drawn up in the middle
s = join(s, bone([(0, .86, .12), (0, .35, -.12), (0, -.18, -.42), (0, -.33, -.36)], [.17, .15, .19, .13]), .16); s = join(s, bone([(0, .8, .32), (0, .3, .16), (0, -.2, -.05)], [.24, .24, .3]), .14); s = join(s, egg((.2, -.27, -.1), (.15, .13, .24)), .08); s = cut(s, egg((.1, -.41, -.2), (.055, .05, .12)), .04)
ball = egg((.6, .37, .66), (.37, .37, .37)); s = join(s, ball, .03); lid = lambda up, r: np.maximum(egg((.6, .37, .66), (r, r, r)), up)
s = join(s, lid((.41 + .16 * (A - .6) ** 2 * -1.6 - Y) * 1., .425), .025)                             # the upper lid comes down over half of it
s = join(s, lid(Y - (.19 + .5 * (A - .6) ** 2), .41), .025); s = cut(s, bone([(.27, .5, .2), (.6, .69, .16), (.95, .52, .4)], [.02, .028, .015]), .05)
for k in (0, 1): s = cut(s, bone([(.95, .3 - k * .1, .36), (1.2, .28 - k * .17, .62)], [.018, .008]), .05)    # he has smiled much
s = cut(s, bone([(.27, .1, .12), (.5, -.02, .16), (.72, .02, .22)], [.025, .03, .012]), .08)
for k in range(3): s = cut(s, bone([(0, 1.25 + k * .21, .0 + k * .1), (.35, 1.3 + k * .21, .06 + k * .1), (.75, 1.22 + k * .2, .27 + k * .11)], [.016, .022, .006]), .06)
s = cut(s, bone([(.3, -.25, .0), (.52, -.55, .12), (.62, -.85, .3)], [.03, .035, .02]), .1)
s = join(s, bone([(0, -.66, -.12), (.2, -.66, -.07), (.42, -.7, .09)], [.075, .065, .03]), .05); s = join(s, bone([(0, -.84, -.1), (.2, -.83, -.05), (.4, -.73, .1)], [.095, .08, .03]), .05); s = cut(s, bone([(0, -.755, -.2), (.22, -.75, -.14), (.47, -.68, .08)], [.022, .02, .014]), .03); s = cut(s, bone([(0, -.47, -.2), (0, -.6, -.2)], [.03, .045]), .07)
ear = bone([(1.5, .55, 2.0), (1.68, .75, 2.2), (1.66, .4, 2.45), (1.55, -.1, 2.15), (1.48, -.25, 1.95)], [.1, .1, .09, .1, .08]); s = join(s, ear, .06)
flesh = s.copy(); hair = np.full_like(s, 9)
rng = np.random.default_rng(17)
def lock(P, r, side, turns=1.35, curl=.2, hand=1):
    """One lock: along its line, swaying, then rolled up at the end; with three grooves along it."""
    global hair
    P = np.array(P, float); t = np.linspace(0, 1, 13); L = np.stack([np.interp(t, np.linspace(0, 1, len(P)), P[:, i]) for i in range(3)], 1); L = np.concatenate([L[:1], (L[:-2] + 2 * L[1:-1] + L[2:]) / 4, L[-1:]]); d = L[-1] - L[-2]; d /= np.linalg.norm(d); out = np.array((L[-1][0] * .5, 0, -1.)); out /= np.linalg.norm(out); u = np.cross(out, d) * hand; u /= np.linalg.norm(u); w = np.cross(out, d); L[1:-1] += np.sin(t[1:-1] * 11 + rng.uniform(0, 6))[:, None] * w * .055
    a = np.linspace(0, turns * 2 * np.pi, 15)[1:]; R = curl * (1 - .72 * a / a[-1]); c = L[-1] + u * curl; K = c - u * R[:, None] * np.cos(a)[:, None] + d * R[:, None] * np.sin(a)[:, None] + out * (.1 * a / a[-1])[:, None]; Q = np.concatenate([L, K]); rr = np.r_[r * np.interp(t, [0, .3, 1], [.8, 1, .72]), r * np.linspace(.7, .42, len(K))]
    lo, hi = Q.min(0) - r - .12, Q.max(0) + r + .12; lo[0], hi[0] = (lo[0], hi[0]) if side > 0 else (-hi[0], -lo[0]); i = [slice(max(0, int((l - o) / C)), max(0, int((h - o) / C) + 1)) for l, h, o in zip(lo, hi, O)]; i = tuple(i); x, y, z = (side * X[i], Y[i], Z[i])
    if x.size == 0: return
    best = np.full(x.shape, 9, 'f4'); near = np.zeros(x.shape, 'f4')
    for a, b, ra, rb, k in zip(Q, Q[1:], rr, rr[1:], range(99)):
        w0 = b - a; t0 = np.clip(((x - a[0]) * w0[0] + (y - a[1]) * w0[1] + (z - a[2]) * w0[2]) / (w0 @ w0), 0, 1); v = [x - a[0] - w0[0] * t0, y - a[1] - w0[1] * t0, z - a[2] - w0[2] * t0]; l = np.sqrt(sum(q * q for q in v)); e = w0 / np.linalg.norm(w0); f1 = np.cross(e, out); f1 /= np.linalg.norm(f1) + 1e-6; f = np.arcsin(np.clip(sum(q * g for q, g in zip(v, f1)) / (l + 1e-4), -1, 1)); q = l - (ra + (rb - ra) * t0) * (1 + .2 * np.cos(f * 7)); near = np.where(q < best, 1, near); best = np.minimum(best, q)
    hair[i] = join(hair[i], best.astype('f4'), .022)
# Hair: from the parting, over the crown, down past the brow to the ears, in two depths.
on = lambda a, h, k=1.03: ((1.5 * k) * np.sin(a) * np.cos(h), .75 + 1.95 * k * np.sin(h), 2.15 - 2.05 * k * np.cos(a) * np.cos(h))
for side in (1, -1):
    for j in range(11):   # j goes from the brow back over the crown
        b = .98 + j * .1; back = j * .2; P = [np.array((.04, .75 + 2.0 * np.sin(b + back * .3), 2.15 - 2.05 * np.cos(b + back * .3)))]
        for k in range(1, 6): a = k / 5; ang = .2 + a * 1.12 + back * .55 * (1 - a * .4); h = (.86 + back * .28) * (1 - a) ** .75 - a * .2 + .05 * np.sin(k * 2.2 + j); P.append(np.array(on(ang, h, 1.05 + .03 * a)))
        P.append(P[-1] + np.array((.14, -.5 - rng.uniform(0, .55), .08))); lock(P, .165, side, 1.4, .17 + rng.uniform(0, .05), 1 if j % 2 else -1)
    for j in range(6): z = .95 + j * .4; lock([(1.32 + .1 * j ** .5, .55 - j * .05, z), (1.62, .05, z + .1), (1.72, -.55, z + .1), (1.66, -1.05 - rng.uniform(0, .5), z)], .19, side, 1.4, .2, 1 if j % 2 else -1)
    # Moustache, and the beard: three rows, the longest in the middle.
    lock([(.05, -.52, -.24), (.3, -.58, -.2), (.55, -.78, -.02), (.68, -1.12, .02)], .095, side, 1.1, .11, -1)
    lock([(.1, -.5, -.18), (.42, -.55, -.08), (.72, -.75, .16), (.88, -1.05, .2)], .085, side, 1.1, .1, -1)
    for j in range(6): a = j / 5; x = .1 + 1.18 * a; z = .02 + 1.15 * a ** 1.6; lock([(x * .95, -1.0 + .62 * a ** 1.4, z + .06), (x * 1.04, -1.35 + .5 * a, z - .06), (x * 1.02, -1.75 + .4 * a, z - .05)], .165, side, 1.35, .15, 1 if j % 2 else -1)
    for j in range(6): a = j / 5; x = .16 + 1.1 * a; z = .22 + 1.2 * a ** 1.5; lock([(x, -1.35 + .55 * a, z + .1), (x * 1.02, -1.9 + .6 * a, z), (x * .97, -2.35 + .65 * a, z + .02)], .185, side, 1.4, .17, -1 if j % 2 else 1)
    for j in range(5): a = j / 4; x = .12 + .9 * a; z = .5 + 1.1 * a ** 1.4; lock([(x, -1.8 + .6 * a, z + .15), (x * .92, -2.5 + .7 * a, z + .05), (x * .8, -3.1 + .95 * a, z + .12)], .2, side, 1.45, .18, 1 if j % 2 else -1)
s = join(flesh, egg((0, -1.35, 1.05), (1.1, 1.2, .95)), .3); s = join(s, hair, .03)
n = lambda f, p: np.sin(X * f + p + np.sin(Y * f * .4)) * np.sin(Y * f * 1.13 + p * 2) * np.sin(Z * f * .91 + p * 3); s = s + .008 * n(7.1, 1) + .004 * n(17, 2)
s = np.maximum(s, Z - 4.3); s = np.maximum(s, -3.9 - Y)
if len(sys.argv) > 2:   # From before, from the side and from under, as light falls from below.
    from PIL import Image
    g = np.gradient(s, C); im = []
    for axis, flip in ((2, 0), (0, 1)):
        q = np.flip(s, 0) if flip else s; G = [np.flip(k, 0) if flip else k for k in g]; h = (q < 0); i = h.argmax(axis); hit = h.any(axis); N = [np.take_along_axis(k, np.expand_dims(i, axis), axis).squeeze(axis) for k in G]; l = np.sqrt(sum(k * k for k in N)) + 1e-6; u = [(.35, -.75, -.55), (.6, .5, -.6)]; c = sum(np.clip(sum(a * b for a, b in zip(N, w)) / l, 0, 1)[..., None] * np.array(k) for w, k in zip(u, ((1, .62, .35), (.45, .55, .75)))); c = np.where(hit[..., None], c * .85 + .06, .02); im.append((np.flip(c.swapaxes(0, 1), 0) if not flip else np.flip(c, 0)))
    a, b = im; b = np.flip(b, 1); H = min(a.shape[0], b.shape[0]); Image.fromarray((np.clip(np.concatenate([a[:H], b[:H]], 1), 0, 1) ** .6 * 255).astype('u1')).resize((1400, int(1400 * H / (a.shape[1] + b.shape[1])))).save(sys.argv[2])
p, f, _, _ = marching_cubes(s, 0); p = p * C + O; c = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); f = f if (c * (p[f[:, 0]] - (0, 0, 2.2))).sum() > 0 else f[:, ::-1]; p, f = fast_simplification.simplify(p.astype('f4'), f.astype('i4'), target_count=int(float(sys.argv[3]) if len(sys.argv) > 3 else 280000)); n = np.zeros_like(p); c = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
for k in range(3): np.add.at(n, f[:, k], c)
n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; G = np.stack([ndimage.map_coordinates(k, ((p + n * .01 - O) / C).T, order=1, mode='nearest') for k in np.gradient(s, C)], 1); G /= np.linalg.norm(G, axis=1, keepdims=True) + 1e-9; n = np.where((G * n).sum(1, keepdims=True) > .2, G, n); pick = lambda V, q: V[tuple(np.clip(((q - O) / C).round().astype(int), 0, np.array(V.shape) - 1).T)]; hollow = np.clip(1 - sum(pick(s, p + n * r) / r for r in (.08, .18, .36)) / 3, 0, 1); isair = np.clip((pick(flesh, p) - pick(hair, p)) / .06, -1, 1) * .5 + .5; uv = np.stack([hollow, isair], 1).astype('f4')
print(len(p), len(f), p.min(0), p.max(0)); o = Out(); at = {'POSITION': o.acc(p.astype('f4'), 'VEC3', 34962, True), 'NORMAL': o.acc(n.astype('f4'), 'VEC3', 34962), 'TEXCOORD_0': o.acc(uv, 'VEC2', 34962)}; o.g['materials'] = [{'name': 'just'}]
o.g['meshes'] = [{'name': 'just', 'primitives': [{'attributes': at, 'indices': o.acc(f.reshape(-1).astype('u4'), 'SCALAR', 34963), 'material': 0}]}]; o.g['nodes'] = [{'name': 'just', 'mesh': 0}]; o.g['scenes'][0]['nodes'] = [0]; o.save(sys.argv[1])
