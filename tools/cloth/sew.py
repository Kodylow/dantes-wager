"""python3 sew.py <dir with the body's arrays> <dir with hood-3.npz and cloak-3.npz> <wool detail.png> <out, without its ending>
From the garment hung at a third of a millimetre to one the game can wear: a coarse grid that src/render/assets/drape.ts moves, a finer skin laid over it with a rolled hem, and pictures that hold every crease too small for either."""
import sys, json, os, numpy as np, drape as D, hood as H, cloak as K, look as V
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'))
from PIL import Image
from scipy import ndimage as N
ease = H.ease; unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
def take(x, r, c, o=1): return np.stack([N.map_coordinates(x[..., k], [r, c], order=o, mode='nearest') for k in range(x.shape[-1])], -1)
def spline(x, r, c, dr=False, dc=False):
    """Catmull-Rom through the coarse points, as the shader does it."""
    def w(t, d): return np.stack([-.5 + 2 * t - 1.5 * t * t, -5 * t + 4.5 * t * t, .5 + 4 * t - 4.5 * t * t, -t + 1.5 * t * t] if d else [-.5 * t + t * t - .5 * t ** 3, 1 - 2.5 * t * t + 1.5 * t ** 3, .5 * t + 2 * t * t - 1.5 * t ** 3, -.5 * t * t + .5 * t ** 3], -1)
    R, C = x.shape[:2]; i, j = np.clip(np.floor(r).astype(int), 0, R - 2), np.clip(np.floor(c).astype(int), 0, C - 2); a, b = w(r - i, dr), w(c - j, dc); o = 0
    def at(p, q):   # past its edge the cloth runs straight on
        P = np.clip(p, 0, R - 1); Q = np.clip(q, 0, C - 1); y = x[P, Q]; P2, Q2 = np.clip(2 * P - p, 0, R - 1), np.clip(2 * Q - q, 0, C - 1); return 2 * y - x[P2, Q2]
    for m in range(4):
        for n in range(4): o = o + (a[..., m] * b[..., n])[..., None] * at(i + m - 1, j + n - 1)
    return o
def frame(x, r, c, flip): t = unit(spline(x, r, c, dc=True)); n = unit(np.cross(t, spline(x, r, c, dr=True))) * flip; return t, np.cross(n, t), n
def lie(p, flip): du, dv = np.gradient(p, axis=1), np.gradient(p, axis=0); return unit(np.cross(du, dv)) * flip
def garment(name, fine, coarse, skin, measure, flip, size, relief, tear, hems):
    """fine: the hung cloth. coarse, skin: rows and columns of the grid and of the skin over it. tear: how much is gone from each thread of its lower hem, 0 to 1 of its height. hems: which edges are turned under: first row, last row, sides."""
    R, C = coarse; F = fine.shape[:2]; r, c = np.mgrid[0:R, 0:C].astype(float); soft = np.stack([N.gaussian_filter(fine[..., k], [F[0] / R * .30, F[1] / C * .30], mode='nearest') for k in range(3)], -1); at = take(soft, r / (R - 1) * (F[0] - 1), c / (C - 1) * (F[1] - 1)); v, u = r / (R - 1), c / (C - 1); m = lambda a, b: measure(v[a], u[a], v[b], u[b]); s = slice
    L = dict(along=m((s(None), s(0, -1)), (s(None), s(1, None))), down=m((s(0, -1), s(None)), (s(1, None), s(None))), cross=m((s(0, -1), s(0, -1)), (s(1, None), s(1, None))), back=m((s(0, -1), s(1, None)), (s(1, None), s(0, -1))))
    if name == 'hood': g_ = lambda a, b: np.linalg.norm(at[a] - at[b], axis=-1); L = {k: g_(*q) for k, q in dict(along=((s(None), s(0, -1)), (s(None), s(1, None))), down=((s(0, -1), s(None)), (s(1, None), s(None))), cross=((s(0, -1), s(0, -1)), (s(1, None), s(1, None))), back=((s(0, -1), s(1, None)), (s(1, None), s(0, -1)))).items()}   # it keeps the folds it was hung in
    SR, SC = skin; q, w = np.mgrid[0:SR, 0:SC].astype(float); q *= (R - 1) / (SR - 1); w *= (C - 1) / (SC - 1); z = tear(w / (C - 1)); q = z * (R - 1) + q * (1 - z) if name == 'hood' else q * (1 - z); T, B, n = frame(at, q, w, flip); P = spline(at, q, w); near = np.stack([N.gaussian_filter(fine[..., k], [F[0] / SR * .3, F[1] / SC * .3], mode='nearest') for k in range(3)], -1); there = take(near, q / (R - 1) * (F[0] - 1), w / (C - 1) * (F[1] - 1)); d = (there - P) * relief; P2 = P + d; nn = lie(P2, flip); loc = lambda a, t, b, e: np.stack([(a * t).sum(-1), (a * b).sum(-1), (a * e).sum(-1)], -1)
    X = dict(q=q, w=w, off=loc(d, T, B, n), nor=loc(nn, T, B, n)); one = lambda a, ax, i, t: np.take(a, [i], ax) + t; IN = .014
    def turn(ax, first):   # the hem: over the edge, and a finger's breadth back along the inside
        i, j = (0, 1) if first else (-1, -2); e = {k: np.take(a, [i], ax) for k, a in X.items()}; far = np.linalg.norm(np.take(P2, [i], ax) - np.take(P2, [j], ax), axis=-1).clip(.002); k = np.minimum(IN / far, 3); g_ = {m: e[m] + (np.take(X[m], [j], ax) - e[m]) * k for m in ('q', 'w')}; down = np.array([0, 0, -1.]); side = np.zeros(3); side[0 if ax else 1] = (-1 if first else 1) * (1 if ax else flip); a = dict(e, off=e['off'] + down * .0042, nor=unit(e['nor'] * -.35 + side)); b = dict(g_, off=e['off'] + down * .0060, nor=-e['nor']); e2 = [b, a] if first else [a, b]
        for m in X: X[m] = np.concatenate([e2[0][m], e2[1][m], X[m]] if first else [X[m], e2[0][m], e2[1][m]], ax)
        return
    for ax, first in hems:
        turn(ax, first); P2 = spline(at, X['q'], X['w']) if (ax, first) != hems[-1] else P2
    shape = P + d; R0 = dict(X)
    return dict(name=name, X=R0, tear=tear, at=at, L=L, shown=shape, lie=nn, fine=fine, flip=flip, size=size)
def baked(g, w, h):
    """The creases the skin is too coarse for, seen from the skin; how deep each point lies; how far it is from a hem, in metres."""
    y, x = (np.mgrid[0:h, 0:w] + .5) / np.array([h, w])[:, None, None]; F, S = g['fine'].shape[:2], g['shown'].shape[:2]; hi = lie(np.stack([N.gaussian_filter(g['fine'][..., k], .8, mode='nearest') for k in range(3)], -1), g['flip']); n = unit(take(hi, y * (F[0] - 1), x * (F[1] - 1), 3)); a, b = y * (S[0] - 1), x * (S[1] - 1); lo = unit(take(g['lie'], a, b)); t = unit(take(np.gradient(g['shown'], axis=1), a, b)); t = unit(t - lo * (t * lo).sum(-1, keepdims=True)); q = np.cross(lo, t)
    o = np.stack([(n * t).sum(-1), (n * q).sum(-1), np.maximum((n * lo).sum(-1), .25)], -1); f = g['fine']; low = np.stack([N.gaussian_filter(f[..., k], 9, mode='nearest') for k in range(3)], -1); deep = ((low - f) * hi).sum(-1); return unit(o), take(deep[..., None], y * (F[0] - 1), x * (F[1] - 1))[..., 0], y, x
def weights(b, posed, at, cloth):
    """Whose bones carry which part of the mantle: those of the armour that lies under it."""
    from scipy.spatial import cKDTree; names = [j['name'] for j in b['J']]; keep = ['Chest', 'LeftShoulder', 'RightShoulder', 'LeftArmTwist', 'RightArmTwist', 'Neck1']; W = np.zeros((len(posed), len(names)), np.float32); np.add.at(W, (np.arange(len(posed))[:, None], b['ji']), b['jw']); W = W[~cloth]; p = posed[~cloth]; W = W[:, [names.index(k) for k in keep]]; ok = W.sum(1) > .5; d, i = cKDTree(p[ok]).query(at.reshape(-1, 3), 60); k = 1 / (d + .02) ** 2; w = (W[ok][i] * k[..., None]).sum(1) / k.sum(1)[:, None]; w = w.reshape(at.shape[:2] + (len(keep),)); w = np.stack([N.gaussian_filter(w[..., e], (1.5, 2.5), mode='nearest') for e in range(len(keep))], -1); return keep, w / w.sum(-1, keepdims=True)
def noise(shape, seed, *lay):
    rs = np.random.default_rng(seed); o = np.zeros(shape, np.float32)
    for s, a in lay: n = N.gaussian_filter(rs.normal(size=shape).astype(np.float32), s, mode='wrap'); o += a * n / n.std()
    return o
def wear(u, seed, deep, few):
    """A hem that has been walked on, caught on thorns and burnt."""
    rs = np.random.default_rng(seed); k = np.linspace(0, 1, 160); y = N.gaussian_filter1d(rs.random(160), 1.2) * deep * .8
    for _ in range(few): y = np.maximum(y, deep * rs.uniform(1, 2.2) * np.clip(1 - np.abs(k - rs.random()) / rs.uniform(.006, .02), 0, 1))
    return np.interp(u, k, y)
RODS = [('Hips', (.075, .93, .02), 'Chest', (.085, 1.34, .03)), ('Hips', (-.075, .93, .02), 'Chest', (-.085, 1.34, .03)), ('LeftShoulder', (-.10, 1.41, .04), 'LeftArm', (-.24, 1.406, .039)), ('RightShoulder', (.10, 1.41, .04), 'RightArm', (.24, 1.406, .039)), ('LeftArm', (-.24, 1.406, .039), 'LeftArm', (-.45, 1.406, .039)), ('RightArm', (.24, 1.406, .039), 'RightArm', (.45, 1.406, .039)), ('LeftForeArm', (-.45, 1.406, .039), 'LeftHand', (-.78, 1.406, .039)), ('RightForeArm', (.45, 1.406, .039), 'RightHand', (.78, 1.406, .039)),
    ('Hips', (-.09, .92, .03), 'LeftLeg', (-.11, .56, .03)), ('Hips', (.09, .92, .03), 'RightLeg', (.11, .56, .03)), ('LeftShin', (-.098, .49, .024), 'LeftShin', (-.098, .10, .024)), ('RightShin', (.098, .49, .024), 'RightShin', (.098, .10, .024))]
def rods(b, cloth):
    """Rods with round ends that fill him, for the cloak to lie on: each as thick as he is there."""
    names = [j['name'] for j in b['J']]; rest = {j['name']: np.array(j['world']).reshape(4, 4).T for j in b['J']}; p = b['v'][~cloth]; o = []
    for n, a, m, c in RODS:
        a, c = np.array(a), np.array(c); d = c - a; t = (p - a) @ d / (d @ d); on = (t > .1) & (t < .9); q = np.linalg.norm(p[on] - a - t[on][:, None] * d, axis=1); q = q[(q < .24)]; body = n == 'Hips' and m == 'Chest'
        if body: near = p[on][:, 2] > .02; q = np.linalg.norm(p[on] - a - t[on][:, None] * d, axis=1)[near & (np.abs(p[on][:, 0] - a[0]) < .05)]
        r = float(np.clip(np.percentile(q, 70 if body else 60), .05, .17)) + .008; inv = lambda k, x: (np.linalg.inv(rest[k]) @ np.r_[x, 1])[:3].round(4).tolist(); o.append(dict(a=n, pa=inv(n, a), b=m, pb=inv(m, c), r=round(r, 4)))
    print('rods', [(q['a'], q['r']) for q in o]); return o
def painted(gs, wool, dye, size=2048):
    """The cloth's own pictures: the dye, faded on the ridges and dark in the folds, mud at the hem, the sewn edge, and his sign on the back."""
    import dante as A; h = size // 2; C, NM, O = [], [], []
    for g in gs:
        n, deep, y, x = baked(g, size, h); hood = g['name'] == 'hood'; k = 1.5 if hood else .42; m = np.linalg.norm(n[..., :2], axis=-1, keepdims=True); n = unit(np.concatenate([n[..., :2] / np.maximum(m, 1e-6) * k * np.tanh(m / k) * (1 if hood else .8), n[..., 2:]], -1)); up = y if hood else 1 - y; z = g['tear'](x); wide = np.interp(y, [0, H.VM, 1], [1.72, .56, .5]) if hood else K.CORD + (K.HEM - K.CORD) * y; tall = g['size'][0]; side = np.minimum(x, 1 - x) * wide; foot = (up - z) * tall; edge = np.minimum(side, foot) if not hood else np.minimum(side, np.where(y < H.VM, foot, 9))
        blot = noise((h, size), 3 + hood, (90, 1), (28, .6), (8, .35)); fine = noise((h, size), 8 + hood, (2.5, 1)); d = np.clip(deep / .006, -1.5, 1.5) * (1 if hood else .35); lum = (1 + .13 * blot + .05 * fine) * (1 - .20 * np.clip(d, 0, 1.5) + .16 * np.clip(-d, 0, 1.5)); c = np.array(dye, np.float32) * lum[..., None]
        pale = np.clip(-d * .35 + blot * .12 + .25 * np.exp(-edge / .012), 0, .40)[..., None]; c = c * (1 - pale) + np.array([.100, .012, .010]) * lum[..., None] * pale   # where it rubs, the dye goes first
        mud = np.clip((1 - foot / (.05 if hood else .34)) * .9 + blot * .16 - .12, 0, .8)[..., None]; c = c * (1 - mud) + np.array([.030, .021, .015]) * (1 + .3 * fine[..., None]) * mud; burnt = np.clip(1 - foot / .012, 0, 1)[..., None] * .7; c = c * (1 - burnt) + .006 * burnt
        px = np.maximum(wide / size, 1e-4); e = np.abs(edge - .013); groove = np.exp(-(e / .0016) ** 2); along = np.where(side < foot, y * tall, x * wide); stitch = groove * (np.sin(along / .0075 * 2 * np.pi) > -.3); c = c * (1 - .45 * groove)[..., None] + np.array([.10, .035, .025]) * (.5 * stitch)[..., None]; relief = -.0011 * groove + .0009 * stitch + .0006 * np.exp(-((edge - .006) / .005) ** 2)
        if hood: s = np.exp(-(np.abs(x - .5) * wide / .0014) ** 2) * (y > H.VM * .1); c = c * (1 - .4 * s)[..., None]; relief = relief - .0010 * s   # the seam up his back
        relief = relief + .00016 * fine; gx, gy = np.gradient(relief, axis=1) / px, np.gradient(relief, axis=0) / (tall / h); t, q = np.gradient(g['shown'], axis=1), None; n = unit(n + np.stack([-gx, -gy * (1 if hood else -1) * g['flip'], gx * 0], -1)); rough = np.clip(.90 + .03 * blot - .05 * pale[..., 0], .75, 1).astype(np.float32); metal = np.zeros((h, size), np.float32); sign = metal
        if not hood:
            r, a = K.R0 + y * K.LONG, (x - .5) * K.AL; X, Y = r * np.sin(a), K.R0 + .37 - r * np.cos(a); sign = A.sword(X, Y, .84); worn = np.clip(noise((h, size), 9, (30, 1), (9, .8), (3, .5)) * .45 + .15, 0, 1.2); m = sign * np.clip(1.25 - worn, 0, 1); lift = N.gaussian_filter(sign, 1.5); c = c * (1 - m[..., None]) + np.array([.50, .36, .16]) * m[..., None] * (1 - .35 * worn[..., None]).clip(.3, 1); rough = rough * (1 - m) + .45 * m; metal = .85 * m; n = unit(n + np.stack([-np.gradient(lift, axis=1), np.gradient(lift, axis=0) * g['flip'] * -1 * -1, lift * 0], -1) * .9); sign = m
        C.append(np.clip(c, 0, 1)); NM.append(n); O.append(np.stack([1 - sign, rough, metal], -1))
    c, n, o = (np.concatenate(q) for q in (C, NM, O)); i8 = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)); return i8(np.where(c < .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)), i8(n * .5 + .5), i8(o)
def main(S, hung, wool, out):
    b, tint, v, f, A = H.body(S); _, _, _, _, A2 = H.body(S, arms=62); red = (tint[:, 0] > 2.6 * tint[:, 1]) & (tint[:, 0] > .02) & (b['v'][:, 1] > 1.25) & (np.abs(b['v'][:, 0]) < .33) & ~((b['uv'][:, 0] < .5) & (b['uv'][:, 1] > .5)); cape = (b['uv'][:, 0] > .5) & (b['uv'][:, 0] < .75) & (b['uv'][:, 1] > .5); dye = np.array([.0430, .0011, .0008])   # the red Kody chose, as it was on his first hood
    hf, cf = np.load(f'{hung}/hood-3.npz')['x'], np.load(f'{hung}/cloak-3.npz')['x']; gs = [garment('hood', hf, (25, 57), (57, 141), H.measure, 1, (.70, 1.7), 1., lambda u: wear(u, 4, .030, 5), [(0, True), (1, True), (1, False)]), garment('cloak', cf, (25, 45), (57, 121), K.measure, -1, (K.LONG, 2.3), .7, lambda u: wear(u, 6, .030, 9), [(0, False), (1, True), (1, False)])]
    names = [j['name'] for j in b['J']]; keep, w = weights(b, v, gs[0]['at'], red | cape); rest = np.stack([np.array(j['world']).reshape(4, 4).T for j in b['J']]); y = gs[0]['at'][..., 1]; hd = ease(y, 1.47, 1.585) * (np.mgrid[0:25, 0:57][0] / 24 > H.VM * .95); w = np.concatenate([w * (1 - hd)[..., None], hd[..., None]], -1); keep = keep + ['Head']; r, c = np.mgrid[0:25, 0:57]; vv, uu = r / 24, np.minimum(c, 56 - c) / 56
    neck = vv >= H.VM; hold = np.where(neck, .10 + .22 * ease(vv, .5, .9), .012 + .20 * ease(vv, .16, H.VM)); hold = np.maximum(hold, .30 * np.exp(-(uu / .02) ** 2) * (vv > H.VM * .6)); hold = np.maximum(hold, .9 * np.exp(-(uu / .02) ** 2) * np.exp(-((vv - H.VM * .55) / .05) ** 2)); leash = np.where(neck, .035, .035 + .10 * ease(H.VM - vv, .03, H.VM))
    cw = np.zeros((25, 45, 5), np.float32); q = np.abs(np.mgrid[0:25, 0:45][1] / 44 * 2 - 1); s = ease(q, .45, 1) * .75; left = np.mgrid[0:25, 0:45][1] < 22; cw[..., 0] = 1 - s; cw[..., 1] = s * left; cw[..., 2] = s * ~left; ch = np.zeros((25, 45)); cl = np.full((25, 45), 99.); ch[0] = 1; cl[1:4] = np.array([.004, .006, .012])[:, None]   # what lies under the mantle may not lift it
    sets = [(gs[0], keep, w, hold, leash, A, dict(sewn=True, behind=.006, stiff=.10, air=1.2)), (gs[1], ['Chest', 'LeftShoulder', 'RightShoulder', 'LeftArmTwist', 'RightArmTwist'], cw, ch, cl, A2, dict(sewn=False, behind=9, stiff=.045, air=1.5))]
    J, blob, base, V_, I_ = dict(garments=[], rods=rods(b, red | cape)), [], 0, [], []; put = lambda a: (blob.append(np.asarray(a, np.float32).ravel()), sum(len(k) for k in blob) - np.size(a))[1]
    for k, (g, bn, W, h, l, M, more) in enumerate(sets):
        R, C = g['at'].shape[:2]; J['garments'].append(dict(name=g['name'], rows=R, cols=C, bones=bn, inv=[np.linalg.inv(M[names.index(n)] @ rest[names.index(n)]).T.ravel().round(6).tolist() for n in bn], flip=g['flip'], at=put(g['at']), weights=put(W), hold=put(h), leash=put(l), **{n: put(a) for n, a in g['L'].items()}, **more))
        X = g['X']; SR, SC = X['q'].shape; at = spline(g['at'], X['q'], X['w']); T, B, n = frame(g['at'], np.clip(X['q'], 0, R - 1), np.clip(X['w'], 0, C - 1), g['flip']); o = X['off']; full = at + T * o[..., :1] + B * o[..., 1:2] + n * o[..., 2:]; uv = np.stack([X['w'] / (C - 1) * .996 + .002, (X['q'] / (R - 1) * .992 + .004 + k) / 2], -1); V_.append(np.concatenate([X['w'][..., None], X['q'][..., None], np.full((SR, SC, 1), k), o, X['nor'], uv, full], -1).reshape(-1, 14)); i = np.arange(SR * SC).reshape(SR, SC) + base; a_, b_, c_, d_ = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); F = np.concatenate([np.stack([a_, b_, c_], 1), np.stack([a_, c_, d_], 1)]); I_.append(F if g['flip'] > 0 else F[:, ::-1]); base += SR * SC
    V_, I_ = np.concatenate(V_).astype(np.float32), np.concatenate(I_).astype(np.uint16); J.update(verts=put(V_), count=len(V_), tris=len(I_)); flat = np.concatenate(blob); open(out + '.bin', 'wb').write(flat.tobytes() + I_.tobytes()); J['floats'] = len(flat); json.dump(J, open(out + '.json', 'w'), separators=(',', ':')); print('corners', len(V_), 'triangles', len(I_))
    c, n, o = painted(gs, wool, dye); c.save(out + '-colour.webp', quality=88, method=6); n.save(out + '-normal.webp', quality=92, method=6); o.save(out + '-feel.webp', quality=88, method=6)
    keepf = ~(red | cape)[b['f']].any(1); P = v; cols = np.concatenate([tint, np.asarray(c, np.float32)[np.clip((V_[:, 10] * 2048).astype(int), 0, 2047), np.clip((V_[:, 9] * 2048).astype(int), 0, 2047)] ** 2.2 / 255 ** 2.2 * 1.6]); m, fc = np.concatenate([P, V_[:, 11:14]]), np.concatenate([b['f'][keepf], I_.astype(np.int32) + len(P)]); V.row([V.look(m, fc, cols, y, (0, 1.52, 0), .75, 800, 900) for y in (0, 50)] + [V.look(m, fc, cols, y, (0, .95, 0), 1.95, 800, 900) for y in (180, 130)]).save(f'{S}/worn.png')
if __name__ == '__main__': main(*sys.argv[1:5])
