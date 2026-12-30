"""Dante's arms from above the elbow to the knuckles, made anew: a fitted leather sleeve with three buckled straps, an elbow cap, a forearm guard of three plates, and a gauntlet with a cuff that covers the wrist.
What the grown figure had there was torn scraps of leather, and half a shell on the back of the hand that gaped as soon as the hand turned. The steel is cut from the same sheet as his shoulder plates (`lames` in hawk.py)."""
import bpy, bmesh, numpy as np, scipy.ndimage as N, bodies as K
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree
E = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
U = lambda v: v / np.linalg.norm(v)
def leather(T=1024):
    """Oiled leather, creased across at the elbow (upper three quarters), and one strap with its stitches and buckle (the lowest eighth). Colour, roughness, metal, normal."""
    y, x = np.mgrid[:T, :T] / T; big = lambda s, *o: np.asarray(Image.fromarray(K.cloud(s, *o).astype(np.float32)).resize((T, T))); c, d = big(51, (40, 1), (12, .7), (4, .4)), big(52, (7, 1), (2, .6)); rng = np.random.default_rng(8); im = Image.new('L', (T, T), 0); pen = ImageDraw.Draw(im)
    for _ in range(150):   # creases run round the arm, thickest where it bends
        q = np.clip(rng.normal(.36, .07) if rng.random() < .55 else rng.random() * .8, 0, .8) * T; p = rng.random() * T; l = rng.uniform(50, 260); s = rng.normal(0, .10); pen.line([(p + l * i / 12, q + s * l * i / 12 + 7 * np.sin(i * .7 + p)) for i in range(13)], fill=int(rng.integers(60, 230)), width=int(rng.integers(1, 4)))
    crease = N.gaussian_filter(np.asarray(im, np.float32) / 255, 1.4); tall = -crease * 2.6 + c * .10 + d * .15; seam = np.abs(x - .5); tall -= 1.6 * np.exp(-(seam / .004) ** 2) * (y < .85); stitch = np.exp(-((seam - .014) / .0028) ** 2) * (np.sin(y * 420) > -.2) * (y < .85); tall += stitch * 1.3
    h = np.clip((y - .875) / .115, 0, 1); on = (y > .86).astype(np.float32); sew = np.exp(-((np.minimum(h, 1 - h) - .14) / .035) ** 2) * (np.sin(x * 330) > -.1) * on; edge = np.exp(-(np.minimum(h, 1 - h) / .05) ** 2) * on; metal = np.zeros((T, T))
    a, b = np.abs(x - .5) / .040, np.abs(h - .5) / .47; frame = ((np.maximum(a, b) < 1) & (np.maximum(a / .66, b / .66) > 1)) | ((a < .12) & (b < .8)); metal = N.gaussian_filter((frame & (on > 0)).astype(np.float32), 1.2); holes = np.zeros((T, T))
    for q in (.56, .59, .62, .65): holes = np.maximum(holes, (((x - q) / .0045) ** 2 + ((h - .5) / .045) ** 2 < 1) * on)
    tall = tall * (1 - .5 * on) + sew * 1.2 - edge * 1.2 + metal * 5 - holes * 3; tall = N.gaussian_filter(tall, .7); n = np.dstack([-np.gradient(tall, axis=1) * 1.5, np.gradient(tall, axis=0) * 1.5, np.ones((T, T))]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    col = np.array([.190, .104, .060]) * (1 + .07 * c + .16 * d)[..., None]; col = col * (1 - .55 * np.clip(crease * 1.5, 0, 1))[..., None]; col = col * (1 - on[..., None]) + np.array([.085, .046, .028]) * (1 + .08 * c + .15 * d)[..., None] * on[..., None]; col = col + np.array([.20, .14, .09]) * (np.clip(stitch + sew, 0, 1) * .55)[..., None]; col = col * (1 - .7 * np.maximum(edge, holes))[..., None]; col = col * (1 - metal)[..., None] + np.array([.40, .27, .12]) * metal[..., None]
    return np.clip(np.dstack([col, np.ones((T, T))]), 0, 1).astype(np.float32), np.clip(.55 + .03 * c + .12 * crease - .10 * d - .18 * metal, .3, .85).astype(np.float32), metal.astype(np.float32), (n * .5 + .5).astype(np.float32)
class Sheet:
    """Grids of points for the left arm, that are mirrored for the right."""
    def __init__(s): s.V, s.F, s.U, s.W = [], [], [], []
    def grid(s, at, uv, who, m, n):
        o = len(s.V)
        for i in range(m + 1):
            for j in range(n + 1): s.V.append(at(i / m, j / n)); s.U.append(uv(i / m, j / n)); s.W.append(who(i / m, j / n))
        A = np.array(s.V[o:]).reshape(m + 1, n + 1, 3); mid = A.mean((0, 1)); nr = np.cross(A[1:, :-1] - A[:-1, :-1], A[:-1, 1:] - A[:-1, :-1]); return o, nr
    def quads(s, o, m, n, flip): q = [(o + i * (n + 1) + j, o + i * (n + 1) + j + 1, o + (i + 1) * (n + 1) + j + 1, o + (i + 1) * (n + 1) + j) for i in range(m) for j in range(n)]; s.F += [f[::-1] for f in q] if flip else q
    def add(s, at, uv, who, m, n, middle):
        """`middle(i)` is the line that the sheet wraps: its faces look away from it."""
        o, nr = s.grid(at, uv, who, m, n); A = np.array(s.V[o:]).reshape(m + 1, n + 1, 3); out = A[:-1, :-1] - np.array([middle(i / m) for i in range(m)])[:, None]; s.quads(o, m, n, (nr * out).sum() > 0)
    def done(s, b, tile, tag):
        n = len(s.V); V = np.array(s.V); V = np.concatenate([V, V * [-1, 1, 1]]); F = s.F + [tuple(i + n for i in f[::-1]) for f in s.F]; me = bpy.data.meshes.new(tag); me.from_pydata(V.tolist(), [], F); me.uv_layers.new(name='UVMap'); [setattr(p, 'use_smooth', True) for p in me.polygons]
        for l, q in zip(me.uv_layers[0].data, me.loops): l.uv = s.U[q.vertex_index % n]
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new(tag, me); bpy.context.scene.collection.objects.link(ob); tree = cKDTree(V); who = s.W
        def weigh(p, names):
            W = np.zeros((len(p), len(names)), np.float32)
            for i, q in enumerate(tree.query(p)[1]):
                for m, w in who[q % n].items(): W[i, names.index(('Left' if q < n else 'Right') + m)] += w
            return W
        b.add(ob, tile, tag=tag); b.parts[-1]['weigh'] = weigh; return len(V)
def cleared(ob, a, e, h):
    """Away with what the grown figure had on its arms from the last shoulder plate down."""
    seg = lambda p, q, r: np.linalg.norm(p - q - np.clip((p - q) @ (r - q) / ((r - q) @ (r - q)), 0, 1)[:, None] * (r - q), axis=1); bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table(); p = np.array([v.co for v in bm.verts]) * 1.; p[:, 0] = np.abs(p[:, 0]); u = a + (e - a) * .60
    off = (np.minimum(seg(p, u, e), seg(p, e, h + (h - e) * .12)) < .092) & (p[:, 0] > .218); bmesh.ops.delete(bm, geom=[v for v, q in zip(bm.verts, off) if q], context='VERTS'); seen, crumbs = set(), []
    for v in bm.verts:
        if v in seen: continue
        lump, todo = [], [v]; seen.add(v)
        while todo: q = todo.pop(); lump.append(q); more = [m for m in (g.other_vert(q) for g in q.link_edges) if m not in seen]; seen.update(more); todo += more
        if len(lump) < 200: crumbs += lump
    print('old sleeves', int(off.sum()), 'and crumbs', len(crumbs)); bmesh.ops.delete(bm, geom=crumbs, context='VERTS'); bm.to_mesh(ob.data); bm.free(); ob.data.update()
def bracers(b, low, top, J, glove, steel, rows):
    """`glove`: the points of the left glove. `steel`: the tile of his shoulder plates, `rows` of them."""
    a, e, h, mid, ind, pin = (np.array(J['Left' + n], float) for n in ('Arm', 'ForeArm', 'Hand', 'Middle1', 'Index1', 'Pinky1')); [cleared(o, a, e, h) for o in (low, top)]
    u, d, L = U(e - a), U(h - e), np.linalg.norm(h - e); hd = U(mid - h); long = np.linalg.norm(mid - h); across = ind - pin; across = U(across - hd * (across @ hd)); back = np.cross(hd, across); back *= np.sign(back[0]); nb = U(back - d * (back @ d)); point = U(u - d)   # where the elbow points
    g = glove - h; s_ = g @ d; near = np.abs(s_) < .012; r_ = np.percentile(np.linalg.norm(g[near] - np.outer(s_[near], d), axis=1), 92); sd = np.cross(d, nb); print('wrist', round(float(r_), 4), 'across', np.ptp(g[near] @ sd).round(3), 'thick', np.ptp(g[near] @ nb).round(3), 'forearm', L.round(3))
    wx, wn = np.ptp(g[near] @ sd) / 2 + .003, np.ptp(g[near] @ nb) / 2 + .003; wc = h + sd * ((g[near] @ sd).max() + (g[near] @ sd).min()) / 2 + nb * ((g[near] @ nb).max() + (g[near] @ nb).min()) / 2 - h
    S = np.array([0, .12, .30, .55, .80, 1.0, 1.1]); RX = np.array([.047, .050, .050, .043, max(.036, wx), wx, wx]); RN = np.array([.048, .049, .047, .040, max(.033, wn), wn, wn])
    def ring(s):   # where the middle of the arm is `s` metres past the elbow, its two axes, and how wide it is on each
        w = E(s, -.05, .05); D = U(u * (1 - w) + d * w); c = e + (u if s < 0 else d) * s; t = max(s, 0) / L; c = c + wc * E(t, .5, 1.0); n = U(nb - D * (nb @ D)); x = np.cross(D, n); q = max(-s, 0) / np.linalg.norm(e - a); return c, x, n, np.interp(t, S, RX) + .010 * q, np.interp(t, S, RN) + .010 * q
    def on(s, ang, up=0.): c, x, n, p, q = ring(s); return c + x * np.sin(ang) * (p + up) + n * np.cos(ang) * (q + up)
    fore = lambda s: (lambda w: {'Arm': 1 - w, 'ForeArm': w})(float(E(s, -.065, .065))); lo, hi = -.42 * np.linalg.norm(e - a), L * 1.03; skin = Sheet(); pi = np.pi
    fold = lambda s, g_: .0016 * np.sin(s * 260 + 1.3 * np.sin(g_ * 2)) * np.exp(-(s / .06) ** 2) + .0010 * np.sin(s * 150 + 2 * np.sin(g_ + 1))
    skin.add(lambda i, j: on(lo + (hi - lo) * i, (j * 2 - 1) * pi, fold(lo + (hi - lo) * i, j * 2 * pi)), lambda i, j: (j, 1 - .86 * i), lambda i, j: fore(lo + (hi - lo) * i), 44, 28, lambda i: ring(lo + (hi - lo) * i)[0])
    for t in (.20, .50, .80):   # the straps close underneath, where the plates leave the sleeve open
        at = L * t; skin.add(lambda i, j: on(at + (i - .5) * .017, (j * 2) * pi, .0052 - .0030 * abs(2 * i - 1) ** 4), lambda i, j: (j, 1 - (.877 + .111 * i)), lambda i, j: fore(at), 4, 32, lambda i: ring(at)[0])
    tile = b.tile(*leather()); n1 = skin.done(b, tile, 'sleeve'); iron = Sheet(); row = lambda q, v: 1 - (q + .04 + .92 * v) / rows; ridge = lambda g_, k=.0045: k * np.exp(-(g_ / .16) ** 2)
    for q, (t0, t1), wide in ((1, (.13, .40), 1.95), (2, (.355, .60), 1.90), (3, (.555, .79), 1.85)):   # three plates down the forearm, each over the next
        def place(i, j): s = L * (t0 + (t1 - t0) * i); g_ = (j * 2 - 1) * wide * (1 - .10 * (2 * i - 1) ** 4); return on(s, g_, .0075 + .0028 * E(i, .80, .95) + .0012 * (q == 1) * E(i, .12, 0) + ridge(g_))
        iron.add(place, lambda i, j: (j, row(q, i)), lambda i, j: fore(L * t0 + .05), 9, 34, lambda i: ring(L * (t0 + (t1 - t0) * i))[0])
    m = U(u + d); side = np.cross(m, point)
    def cap(i, j): g_ = j * 2 * pi; al, ar = i * .058 * np.cos(g_), i * 1.18 * np.sin(g_); r = .0545 + .0130 * (1 - i ** 2) ** .8 + .0022 * E(i, .85, .95); return e + m * al + (point * np.cos(ar) + side * np.sin(ar)) * r
    iron.add(cap, lambda i, j: (j, row(0, i)), lambda i, j: {'Arm': .5, 'ForeArm': .5}, 9, 32, lambda i: e)
    def cuff(i, j): s = L * 1.0 + .012 - .088 * i; g_ = (j * 2 - 1) * 2.25; return on(s, g_, .0040 + .0155 * E(i, .02, .75) + .0020 * E(i, .88, .96) + ridge(g_, .003))
    iron.add(cuff, lambda i, j: (j, row(4, i)), lambda i, j: {'ForeArm': .45 + .50 * i, 'Hand': .55 - .50 * i}, 9, 34, lambda i: ring(L + .012 - .088 * i)[0])
    z, x, y = g @ hd, g @ across, g @ back; half = np.linalg.norm(ind - pin) / 2 + .013; cx = ((ind + pin) / 2 - h) @ across; f = np.linspace(-.02, long * 1.05, 14); crown = []
    for q in f: k_ = (np.abs(z - q) < .007) & (np.abs(x - cx) < half * .75); crown.append(np.percentile(y[k_], 97) if k_.sum() > 3 else np.nan)
    crown = N.gaussian_filter1d(np.interp(f, f[~np.isnan(crown)], np.array(crown)[~np.isnan(crown)]), 1.2); print('back of the hand', crown.round(3), 'half', half.round(3)); hl = lambda q: half * (.80 + .20 * E(q / long, .0, .75)); skins = cKDTree(np.stack([z, x], 1)[y > 0]); ys = y[y > 0]
    for q, (t0, t1) in ((2, (.02, .56)), (3, (.50, .98))):   # and two over the back of the hand, down to the knuckles
        def place(i, j):
            p = long * (t0 + (t1 - t0) * i); g_ = (j * 2 - 1) * 1.30; w = hl(p) * np.sin(g_) / np.sin(1.30); top_ = np.interp(p, f, crown) + .0045 + .0022 * E(i, .82, .95) + ridge(g_, .0022); y_ = top_ - .019 * (abs(g_) / 1.30) ** 2.6; k_ = skins.query([p, cx + w], 6); y_ = max(y_, min(y_ + .006, ys[k_[1][k_[0] < .008]].max() + .0025 if (k_[0] < .008).any() else -9)); return h + hd * p + across * (cx + w) + back * y_
        iron.add(place, lambda i, j: (j, row(q, i)), lambda i, j: {'Hand': 1}, 8, 22, lambda i: h + hd * long * .5 - back * .05)
    n2 = iron.done(b, steel, 'lames'); print('bracers', n1, n2); return tile
