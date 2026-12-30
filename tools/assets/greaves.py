"""Dante's legs from the knee down, made anew in the steel and leather of his arms (bracers.py): a boot with a sole and two straps, a greave of three plates, plates over the foot, and a cap on the knee. The grown figure's boots were bags without a sole, with the straps melted into them."""
import bmesh, numpy as np
from bracers import E, U, Sheet
KNEE = .432   # below this height nothing of the grown legs is kept
def greaves(b, low, J, steel, rows, hide):
    bm = bmesh.new(); bm.from_mesh(low.data); gone = [v for v in bm.verts if v.co.z < KNEE]; floor = min(v.co.z for v in gone); print('old boots', len(gone), 'floor', round(floor, 4)); bmesh.ops.delete(bm, geom=gone, context='VERTS'); p0 = [np.array(J['Left' + n], float) for n in ('Leg', 'Shin', 'Foot')]
    for v in bm.verts:   # the hose go into the boots: what hung over them in rags is drawn in to the leg
        c = np.array(v.co); s = -1 if c[0] < 0 else 1; c[0] *= s; q, r = (p0[1], p0[2]) if c[2] < p0[1][2] else (p0[0], p0[1]); m = q + (r - q) * (c[2] - q[2]) / (r[2] - q[2]); o = (c - m)[:2]; l = np.linalg.norm(o)
        if c[2] < .60 and l < .14: most = .062 + .030 * float(E(c[2], .47, .60)); o *= min(1, (most + .12 * max(l - most, 0)) / max(l, 1e-6)); v.co = ((m[0] + o[0]) * s, m[1] + o[1], c[2])
    bm.to_mesh(low.data); bm.free(); low.data.update()
    hip, k, a, toe = (np.array(J['Left' + n], float) for n in ('Leg', 'Shin', 'Foot', 'ToeBase')); f = toe - a; f[2] = 0; f = U(f); up = np.array([0, 0, 1.]); wide = np.cross(up, f); d, th, L = U(a - k), U(k - hip), np.linalg.norm(a - k); pi = np.pi; row = lambda q, v: 1 - (q + .04 + .92 * v) / rows; skin, iron = Sheet(), Sheet()
    T = np.array([-.40, -.12, .0, .06, .20, .40, .60, .80, 1.0, 1.1]); RX = np.array([.076, .076, .076, .072, .061, .055, .047, .042, .041, .041]); RN = np.array([.082, .080, .078, .074, .067, .062, .053, .047, .047, .047]); BACK = np.array([0, 0, 0, 0, .006, .008, .004, 0, 0, 0])
    def ring(t): w = float(E(t, -.12, .12)); D = U(th * (1 - w) + d * w); c = k + (th if t < 0 else d) * t * L; n = U(f - D * (f @ D)); return c - n * np.interp(t, T, BACK), np.cross(D, n), n, np.interp(t, T, RX), np.interp(t, T, RN)
    def on(t, g, off=0.): c, x, n, p, q = ring(t); return c + x * np.sin(g) * (p + off) + n * np.cos(g) * (q + off)
    # the shoe, cut across from heel to toe
    S = np.array([-.078, -.077, -.072, -.060, -.040, -.015, .02, .05, .09, .13, .158, .176, .186, .190]); H = np.array([.0125, .036, .062, .086, .104, .114, .112, .092, .071, .057, .048, .039, .027, .0125]); W = np.array([.001, .014, .024, .032, .036, .038, .040, .043, .047, .048, .043, .033, .019, .001]); LIFT = np.array([.020, .010, .003, 0, 0, 0, 0, 0, 0, 0, .001, .004, .008, .014]); BASE = np.array([0] * 10 + [.001, .003, .005, .006])
    def shoe(s, g, off=0.): w, h, z0 = np.interp(s, S, W) + off, np.interp(s, S, H), floor + .012 + np.interp(s, S, LIFT); sn, cs = np.sin(g), np.cos(g); y = (h - .012) * (.5 + .5 * np.sign(cs) * abs(cs) ** (.95 if cs > 0 else .35)) + off * max(cs, 0); return np.array([a[0], a[1], z0]) + f * s + wide * w * np.sign(sn) * abs(sn) ** .75 + up * y
    foot = lambda s: (lambda w: {'Foot': 1 - w, 'ToeBase': w})(float(E(s, .105, .150))); mid = lambda s: np.array([a[0], a[1], floor + .012 + np.interp(s, S, H) * .5]) + f * s; at = lambda i: S[0] + (S[-1] - S[0]) * (.5 - .5 * np.cos(np.pi * i))   # closer together at heel and toe
    skin.add(lambda i, j: shoe(at(i), (j * 2 - 1) * pi), lambda i, j: (j, 1 - (.08 + .30 * i)), lambda i, j: foot(at(i)), 44, 26, lambda i: mid(at(i)))
    def sole(i, j):   # a flat slab, thicker under the heel, standing out a little all round
        s = at(i) * 1.02; g = (j * 2 - 1) * pi; h = .014 + np.interp(s / 1.02, S, BASE); w = np.interp(s / 1.02, S, W) + .0045 * float(E(min(s - 1.02 * S[0], 1.02 * S[-1] - s), 0, .004)); sn, cs = np.sin(g), np.cos(g); z = h if cs > 0 else np.interp(s / 1.02, S, BASE) + (.007 if .0 < s < .055 else 0); return np.array([a[0], a[1], floor + z]) + f * s + wide * w * np.clip(sn * 1.7, -1, 1)
    skin.add(sole, lambda i, j: (.70 + .25 * i, 1 - (.90 + .05 * j)), lambda i, j: foot(at(i)), 26, 16, lambda i: np.array([a[0], a[1], floor + .007]) + f * at(i))
    shin = lambda t: (lambda w: {'Leg': 1 - w, 'Shin': w})(float(E(t, -.12, .14))) if t < .85 else (lambda w: {'Shin': 1 - w, 'Foot': w})(float(E(t, .88, 1.06))); t0, t1 = .055, 1.03; fold = lambda t, g: .0022 * np.sin(t * 95 + 1.6 * np.sin(g)) * np.exp(-((t - .92) / .10) ** 2) + .0010 * np.sin(t * 40 + 2 * np.sin(g + 1))
    skin.add(lambda i, j: on(t0 + (t1 - t0) * i, (j * 2 - 1) * pi, fold(t0 + (t1 - t0) * i, j * 2 * pi) + .004 * E(i, .06, 0)), lambda i, j: (j, 1 - (.10 + .74 * i)), lambda i, j: shin(max(t0 + (t1 - t0) * i, .16)), 40, 30, lambda i: ring(t0 + (t1 - t0) * i)[0])
    skin.add(lambda i, j: on(.055 + .02 * i, (j * 2 - 1) * pi, .004 - .022 * i), lambda i, j: (j, 1 - (.10 + .03 * i)), lambda i, j: shin(.16), 2, 30, lambda i: ring(.06)[0] + d * .05)   # the rim, turned in on the hose
    for t in (.24, .52, .80): skin.add(lambda i, j: on(t + (i - .5) * .050, j * 2 * pi, .0056 - .0030 * abs(2 * i - 1) ** 4), lambda i, j: (j, 1 - (.877 + .111 * i)), lambda i, j: shin(t), 4, 34, lambda i: ring(t)[0])
    skin.done(b, hide, 'sleeve'); ridge = lambda g, h=.0055: h * np.exp(-(g / .15) ** 2)
    for q, (u0, u1), w in ((1, (.095, .40), 1.72), (2, (.365, .67), 1.68), (3, (.635, .93), 1.62)):
        def plate(i, j): t = u0 + (u1 - u0) * i; g = (j * 2 - 1) * w * (1 - .10 * (2 * i - 1) ** 4); return on(t, g, .0075 + .0030 * E(i, .80, .95) + .008 * (q == 1) * E(i, .16, 0) + ridge(g))
        iron.add(plate, lambda i, j: (j, row(q, i)), lambda i, j: shin(max(u0 + .1, .2)), 9, 34, lambda i: ring(u0 + (u1 - u0) * i)[0])
    m = U(th + d); face = U(f - m * (f @ m)); side = np.cross(m, face)
    def cap(i, j): g = j * 2 * pi; al, ar = i * .066 * np.cos(g), i * 1.12 * np.sin(g); r = .0850 + .0140 * (1 - i ** 2) ** .8 + .0024 * E(i, .85, .95); return k + m * (al - .004) + (face * np.cos(ar) + side * np.sin(ar) * .93) * r
    iron.add(cap, lambda i, j: (j, row(0, i)), lambda i, j: {'Leg': .5, 'Shin': .5}, 9, 34, lambda i: k)
    for q, (u0, u1) in ((4, (.030, .068)), (3, (.060, .098)), (2, (.090, .128)), (1, (.120, .166))):   # over the foot, each plate over the one before the toes
        def plate(i, j): s = u0 + (u1 - u0) * i; g = (j * 2 - 1) * 1.32; return shoe(s, g, .0040 + .0018 * E(i, .80, .95)) + up * ridge(g, .0025)
        iron.add(plate, lambda i, j: (j, row(q, i)), lambda i, j: foot((u0 + u1) / 2), 7, 24, lambda i: mid(u0 + (u1 - u0) * i) - up * .02)
    print('greaves', iron.done(b, steel, 'lames'))
