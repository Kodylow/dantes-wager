"""What a man wears on his head, for face.py: short hair combed forward from the crown, every lock of its own, and a wreath of laurel. Points, normals, colours and triangles in the frame of the head (metres, y up, he faces +z). None of it moves with the face."""
import numpy as np
from scipy.spatial import cKDTree
from scipy import ndimage as nd
import visage as F
S = F.S; unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
# Where the hair begins, on the skin's own map (0..1932, his right half; the other is its mirror), from the pictures of him.
LINE = {'virgil': [(300, 640), (400, 600), (470, 640), (525, 770), (590, 775), (625, 690), (650, 590), (700, 520), (715, 440), (800, 400), (890, 425), (966, 405), (966, 0), (0, 0), (0, 640)]}
def region(H, v, who, N=512):
    from PIL import Image, ImageDraw
    im = Image.new('L', (N, N)); k = N / 1932; d = ImageDraw.Draw(im); [d.polygon([((x if q else 1932 - x) * k, y * k) for x, y in LINE[who]], fill=255) for q in (0, 1)]; a = np.asarray(im) / 255.; t = np.nonzero(H.skin)[0]; uv = H.UV[t].mean(1); c = v[H.T[t]].mean(1); y, x = np.clip(((1 - uv[:, 1]) * N).astype(int), 0, N - 1), np.clip((uv[:, 0] * N).astype(int), 0, N - 1)
    ear = (H.G['ears'][H.T[t]].max(1) > .12); eye = H.J[2][1]; nape = (c[:, 2] < .012) & (c[:, 1] > eye - .072 + .25 * np.clip(c[:, 2] + .05, 0, .05)); front = (a[y, x] > .5) & (c[:, 1] > eye - .02); return t[(front | nape) & ~ear]
def ribbons(P, w, side, col0, col1, n):
    """P: (hairs, points along it, 3). Each a flat blade that ends in a point."""
    m, k = P.shape[:2]; t = np.linspace(0, 1, k); half = (w[:, None] * np.sqrt(np.clip(1 - t ** 2.2, 0, 1))[None])[..., None] / 2; A, B = P[:, :-1] - side[:, None] * half[:, :-1], P[:, :-1] + side[:, None] * half[:, :-1]; pts = np.concatenate([np.stack([A, B], 2).reshape(m, -1, 3), P[:, -1:]], 1); per = pts.shape[1]; tt = np.r_[np.repeat(t[:-1], 2), 1]; col = col0[:, None] * (1 - tt[None, :, None]) + col1[:, None] * tt[None, :, None]
    f = []; [f.extend([(2 * i, 2 * i + 1, 2 * i + 2), (2 * i + 1, 2 * i + 3, 2 * i + 2)]) for i in range(k - 2)]; f.append((per - 3, per - 2, per - 1)); I = (np.arange(m)[:, None, None] * per + np.array(f)[None]).reshape(-1, 3); return pts.reshape(-1, 3), np.repeat(n, per, 0) if n.ndim == 2 else n.reshape(-1, 3), col.reshape(-1, 3), I
def seen(H, v, tri, P, seed=9):
    """The colour of the hair in his pictures, as it was painted on the skull just below each point: locks, parting and shine come with it. Linear light."""
    g = np.random.default_rng(seed); area = np.linalg.norm(np.cross(v[H.T[tri][:, 1]] - v[H.T[tri][:, 0]], v[H.T[tri][:, 2]] - v[H.T[tri][:, 0]]), axis=1); i = g.choice(len(tri), 300000, p=area / area.sum()); b = g.dirichlet([1, 1, 1], len(i)); at = np.einsum('ij,ijk->ik', b, v[H.T[tri[i]]]); uv = np.einsum('ij,ijk->ik', b, H.UV[tri[i]]); k = cKDTree(at).query(P.reshape(-1, 3))[1]; N = len(H.col)
    return H.col[np.clip(((1 - uv[k, 1]) * N).astype(int), 0, N - 1), np.clip((uv[k, 0] * N).astype(int), 0, N - 1)].reshape(P.shape) ** 2.2
def short(H, v, n, who, many=38000, seed=5):
    g = np.random.default_rng(seed); t = region(H, v, who); T = H.T[t]; area = np.linalg.norm(np.cross(v[T[:, 1]] - v[T[:, 0]], v[T[:, 2]] - v[T[:, 0]]), axis=1); eye = H.J[2][1]; whorl = np.array([.006, eye + .118, -.052])
    pick = g.choice(len(T), many, p=area / area.sum()); b = g.dirichlet([1, 1, 1], many)[..., None]; root = (v[T[pick]] * b).sum(1); nr = unit((n[T[pick]] * b).sum(1)); up = S(root[:, 1], eye - .02, eye + .085); fr = S(root[:, 2], .02, .10)
    def field(p, q): d = p - whorl; d = d + np.array([0, -.045, .035]) * (1 - S(p[:, 1], eye + .04, eye + .10))[:, None] + np.array([0, -.03, .02]) * S(p[:, 2], .05, .1)[:, None]; return unit(d - (d * q).sum(1, keepdims=True) * q)
    # Locks: hairs that grow near one another lean together towards their tips.
    c = g.choice(many, 900, replace=False); near = cKDTree(root[c]).query(root)[1]; lean = g.normal(size=(900, 3)) * .20; long = .020 + .021 * up + .008 * fr; long = long * g.uniform(.7, 1.2, many) * (g.uniform(.8, 1.2, 900))[near] * (1 - fr * (1 - (.42 + .72 * g.random(900) ** .8)[near]) * S(root[:, 1], eye + .098, eye + .070)); high = (.0025 + .0150 * up * (1 - .35 * fr)) * g.uniform(.25, 1.1, many); d = unit(field(root, nr) + lean[near] + g.normal(size=(many, 3)) * .10); d = unit(d - (d * nr).sum(1, keepdims=True) * nr); k = 3; tt = np.linspace(0, 1, k); P = [root - nr * .0004]
    skin = cKDTree(v[np.unique(H.T[H.skin])]); iv = np.unique(H.T[H.skin]); p, m = root, nr
    bow = (g.normal(0, .11, 900)[near] + g.normal(0, .05, many)) * long   # none grows straight
    for i in range(1, k):   # each step follows the skull below it
        p = p + unit(d - (d * m).sum(1, keepdims=True) * m) * (long / (k - 1))[:, None]; j = iv[skin.query(p)[1]]; m = unit(m * .4 + n[j]); p = p - m * ((p - v[j]) * n[j]).sum(1, keepdims=True); q = tt[i]; pull = (p[c][near] - p) * ((.34 + .20 * fr)[:, None] * q); P.append(p + pull + unit(np.cross(d, m)) * (bow * q * q)[:, None] + m * (high * np.sin(np.pi * min(1, q * .72)) ** .8 + .0010)[:, None])
    P = np.stack(P, 1); side = unit(np.cross(d, nr) + g.normal(size=(many, 3)) * .25); tone = np.clip(g.normal(.21, .09, many) + (g.normal(size=900) * .06)[near] + .06 * (1 - up) + .05 * fr, .035, .50)[:, None]; tint = np.array([1.0, .985, .955]); tri = np.nonzero(t)[0] if np.asarray(t).dtype == bool else np.asarray(t); c = seen(H, v, tri, P[:, 0]); c = c.mean(1, keepdims=True) * (.75 * np.array([1.0, .985, .955]) + .25 * c / np.maximum(c.mean(1, keepdims=True), 1e-3)); own = np.clip(1 + (tone - .22) * 1.6, .55, 1.5); return ribbons(P, g.uniform(.00022, .00052, many), side, c * own * .28, c * own * 1.05, unit(nr + side * g.normal(size=(many, 1)) * .35 + d * .25))
def laurel(H, v, n, seed=8, metal=False):
    """Two sprays that rise from the nape, pass above the ears and almost meet over the brow. Dry leaves: olive gone to bronze."""
    g = np.random.default_rng(seed); sk = np.unique(H.T[H.skin]); X = v[sk]; eye = H.J[2][1]; cz = .012; Ps, Ns, Cs, Is, o = [], [], [], [], 0
    def ring(a):   # a: 0 over the brow, pi at the nape
        y = eye + .074 - .042 * (1 - np.cos(a)) / 2; d = np.array([np.sin(a), 0, np.cos(a)]); q = X - np.array([0, y, cz]); s = q @ d; off = np.linalg.norm(q - s[:, None] * d, axis=1); near = (off < .012) & (s > 0); r = s[near].max() if near.any() else .09; return np.array([0, y, cz]) + d * (r + .0095), d
    ax = np.array([(ring(a)[0]) for a in np.linspace(.10, np.pi, 50)]); ax = nd.gaussian_filter1d(ax, 2.5, axis=0, mode='nearest'); aa = np.linspace(.10, np.pi, 50); at = lambda a: np.array([np.interp(a, aa, ax[:, i]) for i in range(3)])
    def blade(p, d, out, l, w, c, curl, nk=6):
        nonlocal o; d = unit(d); s = unit(np.cross(d, out)); out = unit(np.cross(s, d)); t = np.linspace(0, 1, nk + 1); wide = np.sin(np.pi * np.clip(t, 0, 1) ** .8) ** .75 * w / 2; wide[0] = .0006; wide[-1] = .0002; mid = p + d * (t * l)[:, None] + out * (curl * l * t ** 2)[:, None]; wave = np.sin(t * 9 + g.uniform(0, 6)) * w * .05; rim = out * (wide * .42 + wave)[:, None]; L, R = mid - s * wide[:, None] + rim, mid + s * wide[:, None] + rim
        q = np.stack([L, mid, R], 1).reshape(-1, 3); nl, nr_, nm = unit(out + s * .45), unit(out - s * .45), out; nn = np.stack([np.repeat(nl[None], nk + 1, 0), np.repeat(nm[None], nk + 1, 0), np.repeat(nr_[None], nk + 1, 0)], 1).reshape(-1, 3); k = np.stack([c * .85, c * 1.6 + .008, c * 1.0], 0); col = np.tile(k, (nk + 1, 1)) * (1 - .35 * np.repeat(t, 3)[:, None] ** 4); I = []
        for i in range(nk): a = o + 3 * i; I += [(a, a + 1, a + 3), (a + 1, a + 4, a + 3), (a + 1, a + 2, a + 4), (a + 2, a + 5, a + 4)]
        Ps.append(q); Ns.append(nn); Cs.append(col); Is.extend(I); o += len(q)
    for side in (1, -1):
        M = np.array([side, 1, 1]); steps = np.linspace(np.pi * 1.03, .20, 38)
        for i, a in enumerate(steps):
            p, q = at(a), at(max(a - .06, .1)); along = unit(q - p); out = unit(p - np.array([0, p[1], cz])); fin = i / len(steps)
            for r in range(3): # over, under and outward
                up = np.array([0, 1, 0]); lift = (.62, -.50, .10)[r] + g.normal() * .12; o2 = (.22, .20, .62)[r] + g.normal() * .10; d = along * .95 + up * lift + out * o2; l = g.uniform(.030, .042) * (1 - .18 * fin); face = unit(out + up * (.35, -.25, .1)[r] + g.normal(size=3) * .22); dry = g.uniform(0, 1); c = np.array([.036, .036, .017]) * (1 - dry) + np.array([.088, .060, .028]) * dry; c = c * g.uniform(.7, 1.25)
                if side < 0: p_, d_, f_ = p * M, d * M, face * M
                else: p_, d_, f_ = p, d, face
                blade(p_ + g.normal(size=3) * .0012, d_, f_, l, l * g.uniform(.27, .36), c, g.uniform(-.16, .10))
        t = np.linspace(np.pi, .16, 40); path = np.array([at(a) for a in t]) * M; [blade(path[i], path[i + 1] - path[i], unit(path[i] - np.array([0, path[i][1], cz])), np.linalg.norm(path[i + 1] - path[i]) * 1.3, .0034, np.array([.060, .042, .024]), 0, 1) for i in range(39)]
    return np.concatenate(Ps), np.concatenate(Ns), np.concatenate(Cs), np.array(Is)
def join(*parts):
    o, I = 0, []
    for p in parts: I.append(p[3] + o); o += len(p[0])
    return tuple(np.concatenate([p[k] for p in parts]) for k in range(3)) + (np.concatenate(I),)
def first(p, one, share):
    """Splits a head of hair in two: a share of it for far away, and the rest, which is only drawn from near by. The hairs were sown in no order, so any part of them covers the whole head."""
    cut = int(len(p[0]) / one * share) * one; f = p[3].max(1) < cut
    return (p[0][:cut], p[1][:cut], p[2][:cut], p[3][f]), (p[0][cut:], p[1][cut:], p[2][cut:], p[3][~f] - cut)
def virgil(H, v, n): p = short(H, v, n, 'virgil', many=38000); far, near = first(p, len(p[0]) // 38000, .30); return {'crown': join(far, laurel(H, v, n)), 'locks': near}
