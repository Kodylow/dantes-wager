"""python3 greatbeast.py <wolf|lion|leopard> <body.npz> <head.npz> <raw.glb>
The three beasts of the Dark Wood, grown by TRELLIS.2 from pictures we drew ourselves (words and pictures: project files beasts/). Each is two figures: the body, and the head by itself at its own fineness with the jaws open.
The pictures show one flank. That flank is taken and mirrored, so both sides are as good as the seen one and share their texture. Then: joints on the skeleton of beasts.py (paws.py moves it), a second thin skin called `pelt` that says how long the hair is and which way it lies (src/render/assets/fur.ts draws it), eyes, and spit between the teeth.
Works in Blender's axes, the beast facing -Y, its left at +X, feet on 0; written out facing -Z. `python3 greatbeast.py look <fig.npz> <turn> out.jpg` draws a figure with a ruler, to read joints off."""
import bpy, os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import grown as G, bodies as K
from beasts import NAMES, PAR
from glb import Out
from scipy.spatial import cKDTree
from scipy import ndimage as M
ease = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1)); unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
from greatbeasts import WHO
def points(path, turn, tall=1., n=1100):
    d = np.load(path); v, f, a = d['v'].astype(np.float32), d['f'], d['a'].astype(np.float32) / 255; c, s = np.cos(np.radians(turn)), np.sin(np.radians(turn)); v = np.stack([v[:, 0] * c - v[:, 1] * s, v[:, 0] * s + v[:, 1] * c, v[:, 2]], 1); v[:, 2] -= np.percentile(v[:, 2], .02); v[:, :2] -= (v[:, :2].min(0) + v[:, :2].max(0)) / 2; v *= tall / v[:, 2].max(); return G.coarser(v, f, a, n)
def straight(v, line, skew=None):
    """The middle of the body is a line (y, x) read off the view from above; it is pulled onto x = 0. skew: (y0, z0, degrees) stands a leaning body up."""
    y, x = np.array(line, float).T; v = v.copy(); v[:, 0] -= np.interp(v[:, 1], y, x); return v
def halved(v, f, a):
    """The seen flank, closed at the middle by its own mirror image."""
    keep = v[f][:, :, 0].max(1) > 0; f = f[keep]; v = v.copy(); v[:, 0] = np.maximum(v[:, 0], 0); used = np.zeros(len(v), bool); used[f] = True; v, a, f = v[used], a[used], (np.cumsum(used) - 1)[f]; n = len(v); return np.concatenate([v, v * [-1, 1, 1]]).astype(np.float32), np.concatenate([f, f[:, ::-1] + n]).astype(np.int32), np.concatenate([a, a])
def thing(name, v, f, a=None):
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel()); me.loops.add(len(f) * 3); me.loops.foreach_set('vertex_index', f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(len(f), dtype=np.int32) * 3); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.update(calc_edges=True)
    if a is not None: [me.attributes.new(k, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[a[:, i], np.ones(len(a))].astype(np.float32).ravel()) for k, i in (('coat', slice(0, 3)), ('feel', slice(3, 6)))]
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def read(o): g = lambda q, n, k, t=np.float32: (lambda a: (q.foreach_get(n, a), a.reshape(-1, k))[1])(np.empty(len(q) * k, t)); return g(o.data.vertices, 'co', 3), g(o.data.loops, 'vertex_index', 1, np.int32).reshape(-1, 3)
def half(v, f, tris):
    """The left half, thinned, its open edge still exactly on the middle."""
    import fast_simplification as fs; c = v[f].mean(1)[:, 0] > 0; f = f[c]; used = np.zeros(len(v), bool); used[f] = True; v, f = v[used].copy(), (np.cumsum(used) - 1)[f]; e = np.sort(np.concatenate([f[:, :2], f[:, 1:], f[:, ::2]]), 1); q, n = np.unique(e, axis=0, return_counts=True); rim = np.unique(q[n == 1]); rim = rim[np.abs(v[rim, 0]) < .02]; v[rim, 0] = 0; v[:, 0] = np.maximum(v[:, 0], 0)
    v, f = fs.simplify(v.astype(np.float32), f.astype(np.int32), target_count=tris, agg=4, preserve_border=False) if 'preserve_border' in fs.simplify.__code__.co_varnames else fs.simplify(v.astype(np.float32), f.astype(np.int32), target_count=tris, agg=4)
    e = np.sort(np.concatenate([f[:, :2], f[:, 1:], f[:, ::2]]), 1); q, n = np.unique(e, axis=0, return_counts=True); rim = np.unique(q[n == 1]); rim = rim[v[rim, 0] < .02]; v[rim, 0] = 0; return v, f
def skin_(v, f, a, tris, cell, size, reach=.012):
    """One figure to a thin left half with its pictures. Gives points, faces, uv, pictures."""
    old = G.TILE; G.TILE = K.TILE = size; high = thing('raw', v, f, a); s = G.sealed(high, cell, crumb=.02); G.dressed(s, high, cell); p, q = read(s)
    pn = np.empty(len(p) * 3, np.float32); s.data.vertices.foreach_get('normal', pn); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); wrong = (fn * pn.reshape(-1, 3)[cKDTree(p).query(v[f].mean(1), workers=-1)[1]]).sum(1) < 0; f = np.where(wrong[:, None], f[:, ::-1], f); print('faces that looked inwards', wrong.mean().round(3)); bpy.data.objects.remove(high); high = thing('raw', v, f, a)   # TRELLIS winds half of its faces the wrong way round
    p, q = G.crumbs(*G.bared(p, q, cell), 3000); lv, lf = half(p, q, tris); low = thing('low', lv, lf); G.charted(low); got = G.laid(high, low, reach); me = low.data; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); G.TILE = K.TILE = old
    # a point has one place in the texture on each side of a cut
    key = np.c_[lf.ravel(), np.round(uv * 65536).astype(np.int64)]; _, i, k = np.unique(key, axis=0, return_index=True, return_inverse=True); k = k.ravel(); return dict(v=lv[lf.ravel()[i]], uv=np.c_[uv[i][:, 0], 1 - uv[i][:, 1]], f=k.reshape(-1, 3), who=lf.ravel()[i], coat=got['coat'], feel=got['feel'], n=got['n'], P=got['P'], nw=got['nw'], solid=(p, q))
def both(d):
    """Left half and its mirror image, with normals as of one closed skin."""
    n = len(d['v']); v = np.concatenate([d['v'], d['v'] * [-1, 1, 1]]); f = np.concatenate([d['f'], d['f'][:, ::-1] + n]); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); _, k = np.unique(np.round(v * 1e5).astype(np.int64), axis=0, return_inverse=True); k = k.ravel(); N = np.zeros((k.max() + 1, 3)); [np.add.at(N, k[f[:, i]], fn) for i in range(3)]; return dict(v=v, f=f, n=unit(N[k]), uv=np.concatenate([d['uv'], d['uv']]), same=k)
def heat(solid, J, bones):
    """Which bone each point follows: how near it is through the body, not through the air."""
    p, f = solid; cell = np.ptp(p[:, 1]) / 170; lo = p.min(0) - 3 * cell; i = np.round((p - lo) / cell).astype(int); g = np.zeros(i.max(0) + 4, bool)
    t = p[f]; [g.__setitem__(tuple(np.round((q - lo) / cell).astype(int).T), True) for q in (t.mean(1), t[:, 0], t[:, 1], t[:, 2])]; out = M.label(~g)[0]; g = ~(out == out[0, 0, 0]); deep = M.distance_transform_edt(g) * cell; idx = np.full(g.shape, -1); at = np.argwhere(g); idx[g] = np.arange(len(at))
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra; E = []
    for d in [(1, 0, 0), (0, 1, 0), (0, 0, 1), (1, 1, 0), (1, -1, 0), (1, 0, 1), (1, 0, -1), (0, 1, 1), (0, 1, -1)]:
        q = at + d; ok = np.all((q >= 0) & (q < g.shape), 1); j = np.full(len(at), -1); j[ok] = idx[tuple(q[ok].T)]; m = j >= 0; E.append((np.where(m)[0], j[m], np.full(m.sum(), np.linalg.norm(d) * cell)))
    a, b, w = (np.concatenate(x) for x in zip(*E)); A = coo_matrix((w, (a, b)), (len(at),) * 2).tocsr(); C = at * cell + lo; tree = cKDTree(C); D = np.zeros((len(C), len(bones)), np.float32)
    for k, (n, (s, e)) in enumerate(bones.items()): line = np.array(s) + np.outer(np.linspace(0, 1, 24), np.array(e) - s); src = np.unique(tree.query(line)[1]); D[:, k] = dijkstra(A, directed=False, indices=src, min_only=True)
    return C, D
def weights(v, solid, J, w):
    """Bones with their ends, for the left side and the middle; the right is the mirror."""
    ends = {'Hips': (J['Hips'], J['Spine1']), 'Spine1': (J['Spine1'], J['Spine2']), 'Spine2': (J['Spine2'], J['Chest']), 'Chest': (J['Chest'], J['Neck1']), 'Neck1': (J['Neck1'], J['Neck2']), 'Neck2': (J['Neck2'], J['Head']), 'Head': (J['Head'], w['nose'])}
    for i in range(1, 7): ends[f'Tail{i}'] = (J[f'Tail{i}'], J[f'Tail{i + 1}'] if i < 6 else w['tip'])
    for q, n in (('ForeL', 5), ('HindL', 4)):
        for i in range(1, n + 1): ends[f'{q}{i}'] = (J[f'{q}{i}'], J[f'{q}{i + 1}'] if i < n else np.array(J[f'{q}{i}']) + [0, -.07, -.01])
    C, D = heat(solid, J, ends); names = list(ends); soft = np.array([w['soft'].get(n.rstrip('123456'), w['soft'].get(n, .035)) for n in names]); x = D - D.min(1, keepdims=True); W = np.exp(-(x / soft) ** 1.5); W[:, names.index('ForeL1')] *= w.get('blade', .8)
    # a leg swings under the ribs and must not take them along
    e, h, sh = J['ForeL2'], J['HindL2'], J['ForeL1']; lift = lambda j: ease((C[:, 2] - J[j][2] + .02) / .08); W[:, names.index('ForeL2')] *= 1 - ease((C[:, 1] - e[1] - .06) / .14) * lift('ForeL3'); W[:, names.index('ForeL3')] *= 1 - lift('ForeL3') * .8; W[:, names.index('ForeL1')] *= 1 - ease((C[:, 1] - sh[1] - .08) / .16); W[:, names.index('HindL1')] *= 1 - ease((J['HindL1'][1] - .06 - C[:, 1]) / .18) * ease((C[:, 2] - J['HindL2'][2] - .02) / .08); 
    fore = np.array([n[:4] == 'Fore' for n in names]); hind = np.array([n[:4] == 'Hind' for n in names]); W[:, fore] *= 1 - ease((C[:, 1] - J['ForeL3'][1] - .05) / .09)[:, None]; W[:, hind] *= ease((C[:, 1] - J['HindL2'][1] + .17) / .11)[:, None]   # between the legs the belly goes with the back
    tail = ease((C[:, 2] - w['under'](C[:, 1])) / .02 + .5) * ease((C[:, 1] - J['Tail1'][1] - .02) / .04) * (np.abs(C[:, 0]) < np.where(C[:, 1] < J['Tail4'][1], w.get('rope', .13), .13)); rope = w.get('rope'); tail = np.maximum(tail, (np.abs(C[:, 0]) < rope) * (C[:, 1] > J['Tail3'][1])) if rope else tail; W[:, hind] *= 1 - tail[:, None]; W[:, [n[:4] == 'Tail' for n in names]] *= (1 - ease((np.abs(C[:, 0]) - rope) / .03) * (C[:, 1] < J['Tail4'][1]))[:, None] if rope else 1; W[:, [n[:4] == 'Tail' for n in names]] *= np.where((C[:, 1] > J['Tail1'][1] + .04) & (tail < .5), 0, 1)[:, None]; W += 1e-12   # the brush hangs between the hocks and goes with neither
    W /= W.sum(1, keepdims=True); d, i = cKDTree(C).query(v, 6); g = np.exp(-(d / d[:, :1].clip(1e-4) / 1.6) ** 2); g /= g.sum(1, keepdims=True); L = (W[i] * g[..., None]).sum(1); out = np.zeros((len(v), len(NAMES)), np.float32)
    for k, n in enumerate(names): out[:, NAMES.index(n)] = L[:, k]
    return out
def closed(W, m, cut):
    """Cuts faces out and closes each hole that leaves with a cap of its own, the colour of its rim: nobody sees into her."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; f = m['f']; kept, gone = f[~cut], f[cut]; k = m['same']; n = k.max() + 1; m['f'] = kept
    if not len(gone): return W
    code = lambda a, b: a.astype(np.int64) * n + b; rim = np.concatenate([gone[:, [i, (i + 1) % 3]] for i in range(3)]); e = np.concatenate([kept[:, [i, (i + 1) % 3]] for i in range(3)]); e = e[np.isin(code(k[e[:, 1]], k[e[:, 0]]), code(k[rim[:, 0]], k[rim[:, 1]]))]
    if not len(e): return W
    c = connected_components(coo_matrix((np.ones(len(e)), (k[e[:, 0]], k[e[:, 1]])), (n, n)), directed=False)[1][k[e[:, 0]]]; base = len(m['v']); V, U, N, X, F = [], [], [], [], []
    for g in np.unique(c):
        q = e[c == g]; mid = m['v'][q].mean((0, 1)); w0 = W[q].mean((0, 1)); mine = np.stack([m['v'][q[:, 1]], m['v'][q[:, 0]], np.tile(mid, (len(q), 1))], 1); o = np.cross(mine[:, 1] - mine[:, 0], mine[:, 2] - mine[:, 0]); o = unit(np.tile(o.sum(0), (len(q), 1)) + 1e-12); at = base + 3 * sum(map(len, F)); V.append(mine.reshape(-1, 3)); N.append(np.repeat(o, 3, 0)); tint = look_up(m['coat'], m['uv'][q[:, 0]]).sum(1); U.append(np.tile(m['uv'][q[np.argsort(tint)[len(q) // 2], 0]], (3 * len(q), 1))); X.append(np.stack([W[q[:, 1]], W[q[:, 0]], np.tile(w0, (len(q), 1))], 1).reshape(-1, W.shape[1])); F.append(np.arange(at, at + 3 * len(q)).reshape(-1, 3))
        m['same'] = np.r_[m['same'], np.stack([k[q[:, 1]], k[q[:, 0]], np.full(len(q), m['same'].max() + 1)], 1).ravel()]
    if 'flank' in m:   # its fur is laid out like that of the flank
        t = m['v'][f]; area = lambda a, b: np.linalg.norm(np.cross(a, b), axis=-1) if a.shape[-1] == 3 else np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]); u = m['uv'][f]; dense = np.sqrt(np.median(area(u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]) / (area(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]) + 1e-12))); o = m['uv'][np.linalg.norm(m['v'] - m['flank'], axis=1).argmin()]; U = [o + np.stack([(p - p.mean(0))[:, 0], (p - p.mean(0))[:, 1:].sum(1) * .8], 1) * dense for p in V]
    m['v'], m['n'], m['uv'], m['f'] = np.concatenate([m['v'], *V]), np.concatenate([m['n'], *N]), np.concatenate([m['uv'], *U]), np.concatenate([m['f'], *F]); print('caps', len(F), 'faces', sum(map(len, F))); return np.concatenate([W, *X]).astype(np.float32)
def parted(W, m):
    """Where the hanging tail grew fast to the thighs the skin is cut between them, or it would stretch into a curtain at every stride."""
    T = [i for i, n in enumerate(NAMES) if n[:4] == 'Tail' and n != 'Tail1']; H = [i for i, n in enumerate(NAMES) if n[:4] == 'Hind']; t, h = W[:, T].sum(1), W[:, H].sum(1); side = np.where(t + h > .5, np.where(t > h, 1, -1), 0); f = m['f']; cut = (side[f].max(1) == 1) & (side[f].min(1) == -1); print('cut between tail and thigh', cut.sum())
    a = np.where(side == 1)[0]; b = np.where(side == -1)[0]; W[np.ix_(a, H)] = 0; W[np.ix_(b, T)] = 0; W /= np.maximum(W.sum(1, keepdims=True), 1e-9); return closed(W, m, cut)
def whole(W, m, least=80):
    """Faces whose corners go with different limbs are dropped, and then every scrap that hangs on nothing."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; f = m['f']; W = closed(W, m, np.max([np.abs(W[f[:, i]] - W[f[:, (i + 1) % 3]]).sum(1) for i in range(3)], 0) > 1.2); f = m['f']; k = m['same'][f]; n = m['same'].max() + 1; c = connected_components(coo_matrix((np.ones(len(f) * 2), (np.r_[k[:, 0], k[:, 1]], np.r_[k[:, 1], k[:, 2]])), (n, n)), directed=False)[1][k[:, 0]]; keep = np.bincount(c)[c] >= least; print('scraps gone', len(f) - keep.sum()); m['f'] = f[keep]; return W
def soothe(W, m, times):
    """Weights even out over the skin, seams closed."""
    from scipy.sparse import coo_matrix, diags; k, f = m['same'], m['same'][m['f']]; n = k.max() + 1; a, b = f.ravel(), np.roll(f, 1, 1).ravel(); A = coo_matrix((np.ones(len(a) * 2), (np.r_[a, b], np.r_[b, a])), (n, n)).tocsr(); A.data[:] = 1; A = diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A; U = np.zeros((n, W.shape[1])); U[k] = W
    for _ in range(times): U = .5 * U + .5 * (A @ U)
    return U[k].astype(np.float32)
def mirrored(W): 
    """The same for the right side, left bones for right ones."""
    i = [NAMES.index(n.replace('ForeL', 'ForeR').replace('HindL', 'HindR').replace('EarL', 'EarR') if 'L' in n else n) for n in NAMES]; R = np.zeros_like(W); [np.add.at(R, (slice(None), j), W[:, k]) for k, j in enumerate(i)]; return R

def toned(c, w, body=False):
    """power, strength, tint; the coat (not the face) is also drabbed: how grey, how dark"""
    if body and 'drab' in w: g = np.clip(c, 0, 1).mean(-1, keepdims=True); c = (c * (1 - w['drab'][0]) + g * w['drab'][0]) * w['drab'][1]
    a, k, t = w['tone']; return np.clip(np.clip(c, 0, 1) ** a * k * 1.3 * np.array(t), 0, 1).astype(np.float32)
def flow(p, W, J, tip):
    """Which way hair lies: back along the body, down the legs, out along the tail."""
    F = np.zeros((len(NAMES), 3)); 
    for n in NAMES: F[NAMES.index(n)] = (0, 1, -.30) if n in ('Hips', 'Spine1', 'Spine2') else (0, 1, -.55) if n in ('Chest', 'Neck1', 'Neck2') else (0, 1, .12) if n in ('Head', 'EarL', 'EarR') else (0, 1, -.3) if n == 'Jaw' else (0, .75, -.7) if n[:5] in ('ForeL', 'ForeR', 'HindL', 'HindR') and n[-1] in '12' else (0, .3, -1)
    for i in range(1, 7): F[NAMES.index(f'Tail{i}')] = (J[f'Tail{i + 1}'] if i < 6 else tip) - J[f'Tail{i}']
    return unit(W @ unit(F))
def look_up(img, uv): h, w = img.shape[:2]; x, y = np.clip(uv[:, 0] * w - .5, 0, w - 1), np.clip(uv[:, 1] * h - .5, 0, h - 1); return np.stack([M.map_coordinates(img[..., c], [y, x], order=1) for c in range(img.shape[2])], 1)
def air(d, size=1024, rays=90):
    """How open to the sky each point of the thin skin is, from shadow maps all round."""
    m = both(d); v, n = m['v'], m['n']; f = m['f']; r = np.random.default_rng(0); q = np.concatenate([v[f].mean(1), v[f[:, 0]] * .6 + v[f[:, 1]] * .2 + v[f[:, 2]] * .2, v[f[:, 0]] * .2 + v[f[:, 1]] * .6 + v[f[:, 2]] * .2, v[f[:, 0]] * .2 + v[f[:, 1]] * .2 + v[f[:, 2]] * .6, v]); cell = .008; got, all_ = np.zeros(len(v)), np.zeros(len(v)); k = np.arange(rays) + .5; z = 1 - 2 * k / rays; a = np.pi * (1 + 5 ** .5) * k; s = np.sqrt(1 - z * z)
    for D in np.stack([np.cos(a) * s, np.sin(a) * s, z], 1):
        x = np.cross(D, [0, 0, 1.] if abs(D[2]) < .9 else [1., 0, 0]); x /= np.linalg.norm(x); y = np.cross(D, x); g = lambda p: np.round(np.stack([p @ x, p @ y], 1) / cell).astype(int) + 400; i = g(q); top = np.full((800, 800), -9.); np.maximum.at(top, (i[:, 0], i[:, 1]), q @ D); i = g(v); c = np.clip(n @ D, 0, 1) * (1 if D[2] > 0 else .55); got += c * ((v @ D) > top[i[:, 0], i[:, 1]] - cell * 2.2); all_ += c
    return np.clip(got / (all_ + 1e-9) * 1.15, 0, 1), m
def soles(v, f, a, w):
    """Feet came open underneath, as the picture never showed them: each gets a sole, one broad pad and four toes, for whoever lies under her."""
    V, F, A = [v], [f], [a]; n = len(v); u, t = np.meshgrid(np.linspace(0, np.pi, 13), np.linspace(0, 2 * np.pi, 21)[:-1], indexing='ij'); ball = np.stack([np.sin(u) * np.cos(t), np.sin(u) * np.sin(t), np.cos(u)], -1).reshape(-1, 3); q = lambda i, j: i * 20 + j % 20; tri = np.array([t for i in range(12) for j in range(20) for t in ((q(i, j), q(i + 1, j), q(i + 1, j + 1)), (q(i, j), q(i + 1, j + 1), q(i, j + 1)))])
    foot = v[(v[:, 2] < .035) & (v[:, 0] > .02)]; mid = (w['J']['ForeL5'][1] + w['J']['HindL4'][1]) / 2
    for p in (foot[foot[:, 1] < mid], foot[foot[:, 1] >= mid]):
        if len(p) < 50: continue
        lo, hi = np.percentile(p[:, :2], 2, 0), np.percentile(p[:, :2], 98, 0); c, h = (lo + hi) / 2, (hi - lo) / 2; W, L = h; put = lambda x, y, z, rx, ry, rz, col: (F.append(tri + sum(map(len, V))), V.append((ball * [rx, ry, rz] + [c[0] + x, c[1] + y, z]).astype(np.float32)), A.append(np.tile(np.array([*col, 0, .7, 0] + [1] * (a.shape[1] - 6))[:a.shape[1]], (len(ball), 1)).astype(np.float32)))
        put(0, 0, .034, W * .86, L * .84, .026, (.10, .085, .075)); put(0, L * .28, .016, W * .62, L * .40, .020, (.055, .045, .04)); [put(W * x, -L * y, .013, W * .22, L * .20, .016, (.055, .045, .04)) for x, y in ((-.62, .22), (-.24, .56), (.24, .56), (.62, .22))]
    return np.concatenate(V), np.concatenate(F).astype(np.int32), np.concatenate(A)
def threads(w):
    """Spit between the jaws: each thread is fast to the upper jaw at one end and the lower at the other, thinnest in the middle, and pulls long as they open. What hangs from the lip hangs from the jaw alone."""
    V, N, F, W = [], [], [], []; a = np.linspace(0, 2 * np.pi, 7)[:-1]; ring = np.stack([np.cos(a), np.sin(a), 0 * a], 1); u = np.linspace(0, 1, 11)
    for up, down, r, hangs in w['spit']:
        up, down = np.array(up, float), np.array(down, float); c = up + (down - up) * u[:, None]; thick = r * (np.interp(u, [0, .12, .8, .93, 1], [1.6, .6, .5, 1.5, .3]) if hangs else np.interp(u, [0, .15, .5, .85, 1], [2, .7, .35, .7, 2])); n = sum(map(len, V)); V.append((c[:, None] + ring * thick[:, None, None]).reshape(-1, 3)); N.append(np.tile(ring, (11, 1))); q = np.zeros((66, len(NAMES))); k = np.repeat(np.ones(11) if hangs else u, 6); q[:, NAMES.index('Jaw')] = k; q[:, NAMES.index('Head')] = 1 - k; W.append(q)
        F += [(n + i * 6 + j, n + (i + 1) * 6 + (j + 1) % 6, n + (i + 1) * 6 + j) for i in range(10) for j in range(6)] + [(n + i * 6 + j, n + i * 6 + (j + 1) % 6, n + (i + 1) * 6 + (j + 1) % 6) for i in range(10) for j in range(6)]
    v = np.concatenate(V); s = np.sign(v[:, :1]); v = w['face'].set(np.abs(v) * [1, 0, 0] + v * [0, 1, 1]) * np.c_[s, np.ones((len(v), 2))]; return dict(name='spit', to='spit', v=v, n=np.concatenate(N), uv=np.zeros((len(v), 2)), f=np.array(F), w=np.concatenate(W).astype(np.float32))
def shaven(v, f, where):
    """Without whiskers and loose hairs, which would close into webs: whatever is a thread and not a surface goes. The hair comes back as fur."""
    i = np.where(where(v))[0]; q = v[i]; step = max(len(q) // 250000, 1); s = q[::step]; t = cKDTree(s); thin = np.zeros(len(s), bool)
    for r in (.011, .020):
        n = t.query(s, 48, distance_upper_bound=r, workers=-1); ok = np.isfinite(n[0]); k = np.where(ok, n[1], 0); w = ok[..., None].astype(np.float32); c = (s[k] * w).sum(1) / w.sum(1); d = (s[k] - c[:, None]) * w; e = np.linalg.eigvalsh(np.einsum('nki,nkj->nij', d, d)); thin |= (ok.sum(1) < 6) | (e[:, 1] < .10 * e[:, 2])
    near = cKDTree(s[thin]).query(q, distance_upper_bound=.004, workers=-1)[0] < .004; gone = np.zeros(len(v), bool); gone[i[near]] = True; print('threads', thin.mean().round(3), 'points gone', near.sum()); return f[~gone[f].any(1)]
def plaited(v, t, J, tip):
    """The tail, wherever it swung, laid onto the middle: its own middle is measured along its length."""
    K = np.array([J[f'Tail{i}'][1:] for i in range(1, 7)] + [tip[1:]]); u = np.linspace(0, 6, 61); L = np.stack([np.interp(u, range(7), K[:, 0]), np.interp(u, range(7), K[:, 1])], 1); on = np.where(t > .5)[0]; k = cKDTree(L).query(v[on][:, 1:])[1]; mid = np.array([np.nan if (k == i).sum() < 20 else (np.percentile(v[on][k == i, 0], 3) + np.percentile(v[on][k == i, 0], 97)) / 2 for i in range(61)]); ok = np.isfinite(mid); mid = M.gaussian_filter1d(np.interp(u, u[ok], mid[ok]), 2)
    d, i = cKDTree(L).query(v[:, 1:], 4); g = np.exp(-((d - d[:, :1]) / .01)); c = (mid[i] * g).sum(1) / g.sum(1); return c * ease((v[:, 1] - J['Tail1'][1] + .01) / .06)
def part(who, body, head, which):
    """One of the three skins (body, head, pelt), kept in /tmp, so that they can be made side by side."""
    w = WHO[who]; bpy.ops.wm.read_factory_settings(use_empty=True); V = []
    if which != 'head':
        v, f, a = points(body, w['turn']); s = straight(v, w['line']); y, x = np.array(w['tail']).T; t = (v[:, 1] > y[0]) * ease((v[:, 2] - w['under'](v[:, 1])) / .04); s[:, 0] = v[:, 0] - (1 - t) * (v[:, 0] - s[:, 0]) - t * plaited(v, t, w['J'], w['tip']); v, a = w['mend'](s, a) if 'mend' in w else (s, a); f = f[~w['cut'](v)[f].any(1)]; v, f, a = soles(v, f, a, w); V.append(halved(v, f, a))
    if which != 'body': hv, hf, ha = points(head, w['hturn'], 1., 1100 if which == 'head' else 500); hv = straight(hv, w['hline']); hf = hf[~w['trim'](hv)[hf].any(1)] if 'trim' in w else hf; hf = shaven(hv, hf, w['shave']) if 'shave' in w else hf; V.append(halved(w['face'].set(hv), hf, ha))
    v = np.concatenate([q[0] for q in V]); f = np.concatenate([q[1] + (len(V[0][0]) if i else 0) for i, q in enumerate(V)]); a = np.concatenate([q[2] for q in V])
    d = skin_(v, f, a, w['body'] // 2, w['cell'], 2048) if which == 'body' else skin_(v, f, a, w['head'] // 2, w['hcell'], 2048, .005) if which == 'head' else skin_(v, f, a, w['pelt'], w['cell'] * 2.2, 1024)
    if which == 'head' and 'crown' in w:   # what no picture of the head showed is coloured from the body's picture, from its withers
        bv, _, ba = points(body, w['turn'], 1., 500); bv = straight(bv, w['line']); d['coat'] = d['coat'].copy(); q = d['P'].reshape(-1, 3); k = w['crown'](*w['face'].own(q))[:, None]; c = ba[cKDTree(bv).query(q + [0, w.get('nape', 0), 0], 3, workers=-1)[1]][..., :3].mean(1); d['coat'] = (d['coat'].reshape(-1, 3) * (1 - k) + c * k).reshape(d['coat'].shape).astype(np.float32)
    np.save(f'/tmp/great-{who}-{which}.npy', np.array([d], dtype=object), allow_pickle=True)
def grown(who, body, head, out):
    """KEPT=1 takes the skins made before; KEPT=head makes only the head anew."""
    import subprocess; w = WHO[who]; J = {k: np.array(v) for k, v in w['J'].items()}; at = lambda n: f'/tmp/great-{who}-{n}.npy'; kept = os.environ.get('KEPT'); todo = [n for n in ('body', 'head', 'pelt') if not kept or kept != '1' and n in kept or not os.path.exists(at(n))]
    for some in ([n for n in todo if n != 'head'], [n for n in todo if n == 'head']):   # the head alone takes 9 GB
        if any(q.wait() for q in [subprocess.Popen([sys.executable, __file__, 'part', who, body, head, n]) for n in some]): sys.exit('a skin failed')
    B, H, pl = (np.load(at(n), allow_pickle=True)[0] for n in ('body', 'head', 'pelt'))
    parts = []; dye = w.get('dye', lambda P, c, own=None: c)
    if 'dye' in w: q = H['P'].reshape(-1, 3); H = {**H, 'coat': dye(None, H['coat'], [a.reshape(H['P'].shape[:2]) for a in w['face'].own(q)])}; B = {**B, 'coat': dye(B['P'], B['coat'])}
    imgs = {}; mats = {}; solid = pl['solid']
    def rigged(d, m, times):
        n = len(d['v']); L = weights(d['v'], solid, J, w); W = np.concatenate([L, mirrored(L)]); W = parted(W, m); leg = W[:, [i for i, q in enumerate(NAMES) if q[-1] in '345' and q[:4] in ('Fore', 'Hind') or q[-2:] in ('L2', 'R2') and (q[:4] == 'Fore' or 'rope' not in w)]].sum(1)[:, None]; leg = ease(leg * 1.6); W = soothe(W, m, times) * leg + soothe(W, m, times * 14) * (1 - leg); W = whole(W, m); return w['weigh'](m['v'], W, NAMES, ease) if 'weigh' in w else W
    for name, d in (('coat', B), ('head', H)):
        if d is None: continue
        ao, m = air(d); m['coat'] = d['coat']; W = rigged(d, m, 5) if d is B else soothe(w['face'].weigh(m['v'], NAMES), m, 2); ao = np.r_[ao, np.full(len(m['v']) - len(ao), .35)]; parts.append(dict(name=name, to=name, w=W, **{k: m[k] for k in ('v', 'n', 'uv', 'f')}, c=np.repeat(.25 + .75 * ao[:, None] ** .8, 3, 1))); col, lit = w['face'].look(d['P'], toned(d['coat'], w), w['iris']) if d is H else (toned(d['coat'], w, True), 0); imgs[name] = col; k = d['n'] * 2 - 1; flat = ease((k[..., 2:] - .25) / .4); k = k * flat; k[..., 2] += 1 - flat[..., 0]; rel = unit(k) * .5 + .5; rel = rel if d is B or 'crown' not in w else rel + (np.array([.5, .5, 1]) - rel) * w['crown'](*w['face'].own(d['P'].reshape(-1, 3))).reshape(rel.shape[:2])[..., None] * .8; imgs[name + '-relief'] = (w['face'].calm(d['P'], rel) if d is H else rel).astype(np.float32); r = np.clip(d['feel'][..., 1], .6, 1); r, eye = w['face'].wet(d['P'], d['coat'], r) if d is H else (r, np.zeros_like(r)); eye = eye * 0 + lit; imgs[name + '-feel'] = np.dstack([np.ones_like(r), r, eye]); mats[name] = dict(base=name, normal=name + '-relief', mr=name + '-feel', pbr={'metallicFactor': 0, 'roughnessFactor': 1})
    m = both(pl); m['coat'] = pl['coat']; m['flank'] = np.array([.13, .25, .68]); hide = parts[0]; dd, ii = cKDTree(hide['v']).query(m['v'], 4, workers=-1); skin = len(m['v']); gg = 1 / (dd + 1e-3); W = (hide['w'][ii] * (gg / gg.sum(1, keepdims=True))[..., None]).sum(1); W = parted(W, m); W = whole(soothe(W, m, 1), m, 30)   # the fur goes exactly with the skin it grows on
    if H is not None:   # behind the ears it goes with whichever skin it grows on
        own = lambda d: cKDTree(np.concatenate([d['v'], d['v'] * [-1, 1, 1]])).query(m['v'])[0]; t = ease((own(B) - own(H)) / .02 + .5)[:, None]; W = soothe(W * (1 - t) + w['face'].weigh(m['v'], NAMES) * t, m, 3)
    if 'crown' in w: q = pl['P'].reshape(-1, 3); k = w['crown'](*w['face'].own(q)); k *= cKDTree(H['v']).query(q, workers=-1)[0] < .03; i = np.where(k > 0)[0]; near = cKDTree(H['P'].reshape(-1, 3)[::3]).query(q[i], workers=-1)[1]; c = pl['coat'].reshape(-1, 3).copy(); c[i] = c[i] * (1 - k[i, None]) + H['coat'].reshape(-1, 3)[::3][near] * k[i, None]; pl['coat'] = c.reshape(pl['coat'].shape)
    c = look_up(pl['coat'], m['uv']); bare = w['skin'](c, m['v']) if 'skin' in w else ease((c[:, 0] - c[:, 1] * w.get('pink', 1.18)) / .05); n = m['same'].max() + 1; bare = (np.bincount(m['same'], bare, n) / np.bincount(m['same'], minlength=n))[m['same']]; bare = soothe(bare[:, None], m, 3)[:, 0]
    bone = lambda *b: W[:, [NAMES.index(x) for x in b] + [NAMES.index(x.replace('ForeL', 'ForeR').replace('HindL', 'HindR')) for x in b if x[:5] in ('ForeL', 'HindL')]].sum(1); y = m['v'][:, 1]; long = np.maximum(w['hair'](m['v'], bone, bare, ease), 0); on = t[:, 0]; long = long * (1 - on) + w['mane'](*w['face'].own(m['v']), ease) * on * ease((np.linalg.norm(np.stack(w['face'].own(m['v']), 1) - w['face'].eye[:3], axis=1) / w['face'].eye[3] - 1.7) / 1.2); long = soothe(long[:, None], m, 2)[:, 0]; long[skin:] = w.get('rump', .012); D = flow(m['v'], W, J, w['tip']); keep = long[m['f']].max(1) > .0015; print('hair up to', long.max(), 'faces', keep.sum())
    parts.append(dict(name='pelt', to='pelt', w=W, v=m['v'], n=m['n'], uv=m['uv'], f=m['f'][keep], fur=long, comb=D)); 
    if 'dye' in w: d_ = cKDTree(H['v']).query(pl['P'].reshape(-1, 3), workers=-1)[0].reshape(pl['P'].shape[:2]); b_ = cKDTree(B['v']).query(pl['P'].reshape(-1, 3), workers=-1)[0].reshape(d_.shape); k = ease((b_ - d_) / .02 + .5)[..., None]; pl['coat'] = dye(None, pl['coat'], [a.reshape(d_.shape) for a in w['face'].own(pl['P'].reshape(-1, 3))]) * k + dye(pl['P'], pl['coat']) * (1 - k)
    for p in parts[:-1]:   # where hair stands on it the skin lies in its shade, or it shines through between the hairs
        if p.get('c') is not None: dd, ii = cKDTree(m['v']).query(p['v'], workers=-1); p['c'] = p['c'] * (1 - .62 * ease(long[ii] / .02) * ease((.035 - dd) / .02))[:, None]
    imgs['pelt'] = toned(pl['coat'], w, True); mats['pelt'] = dict(base='pelt', pbr={'metallicFactor': 0, 'roughnessFactor': 1})
    if 'spit' in w: parts.append(threads(w)); mats['spit'] = dict(pbr={'baseColorFactor': [.86, .84, .78, .42], 'metallicFactor': 0, 'roughnessFactor': .08}, more={'alphaMode': 'BLEND'})
    J['EarR'] = J['EarL'] * [-1, 1, 1]
    for q in ('Fore', 'Hind'):
        for i in range(1, 6 if q == 'Fore' else 5): J[f'{q}R{i}'] = J[f'{q}L{i}'] * [-1, 1, 1]
    turn = lambda v: np.stack([-v[..., 0], v[..., 2], v[..., 1]], -1); mid = (w.get('mid') or .1); k = w['size']; J['Root'] = A0 = np.zeros(3); J = {n: turn(p - (0 if n == 'Root' else np.array([0, mid, 0]))) * k for n, p in J.items()}
    for p in parts: p['v'] = turn(p['v'] - [0, mid, 0]) * k; p['n'] = turn(p['n']); p['fur'] = p['fur'] * k if 'fur' in p else None; p['comb'] = turn(p['comb']) if 'comb' in p else None
    save(out, parts, J, mats, imgs); print({n: J[n].round(3).tolist() for n in NAMES})
def save(out, parts, J, mats, imgs):
    o = Out(); idx = {n: i for i, n in enumerate(NAMES)}
    for n in NAMES: o.g['nodes'].append({'name': n, 'translation': np.round(J[n] - (J[PAR[n]] if PAR[n] else 0), 5).tolist()})
    for n in NAMES:
        if PAR[n]: o.g['nodes'][idx[PAR[n]]].setdefault('children', []).append(idx[n])
    ib = np.tile(np.eye(4), (len(NAMES), 1, 1)); ib[:, :3, 3] = -np.stack([J[n] for n in NAMES]); o.g['skins'] = [{'joints': list(range(len(NAMES))), 'inverseBindMatrices': o.acc(ib.transpose(0, 2, 1).reshape(-1, 16).astype('f4'), 'MAT4'), 'skeleton': 0}]; o.g['materials'] = []; tex = {n: o.png(i, n) for n, i in imgs.items()}
    tex = {n: {'index': i} for i, n in enumerate(imgs)}
    for n, m in mats.items():
        q = {'name': n, 'pbrMetallicRoughness': dict(m['pbr']), **m.get('more', {})}
        if 'base' in m: q['pbrMetallicRoughness']['baseColorTexture'] = tex[m['base']]
        if 'mr' in m: q['pbrMetallicRoughness']['metallicRoughnessTexture'] = tex[m['mr']]
        if 'normal' in m: q['normalTexture'] = tex[m['normal']]
        o.g['materials'].append(q)
    o.g['meshes'] = []; root = [0]; T = 0
    for p in parts:
        j = np.argsort(-p['w'], 1)[:, :4]; w = np.take_along_axis(p['w'], j, 1); w /= w.sum(1, keepdims=True); j = np.where(w > 0, j, 0); f = p['f']; a = {'POSITION': o.acc(p['v'].astype('f4'), 'VEC3', 34962, True), 'NORMAL': o.acc(unit(p['n']).astype('f4'), 'VEC3', 34962), 'TEXCOORD_0': o.acc(p['uv'].astype('f4'), 'VEC2', 34962), 'JOINTS_0': o.acc(j.astype('u1'), 'VEC4', 34962), 'WEIGHTS_0': o.acc(w.astype('f4'), 'VEC4', 34962)}; T += len(f); print(p['name'], len(p['v']), 'points', len(f), 'triangles')
        if p.get('c') is not None: a['COLOR_0'] = o.acc(p['c'].astype('f4'), 'VEC3', 34962)
        if p.get('fur') is not None: a['_FUR'] = o.acc(p['fur'].astype('f4'), 'SCALAR', 34962); a['_COMB'] = o.acc(p['comb'].astype('f4'), 'VEC3', 34962)
        o.g['meshes'].append({'name': p['name'], 'primitives': [{'attributes': a, 'indices': o.acc(f.reshape(-1).astype('u4'), 'SCALAR', 34963), 'material': list(mats).index(p['to'])}]}); o.g['nodes'].append({'name': p['name'], 'mesh': len(o.g['meshes']) - 1, 'skin': 0}); root.append(len(o.g['nodes']) - 1)
    o.g['scenes'][0]['nodes'] = root; o.save(out); print('WROTE', out, round(os.path.getsize(out) / 1e6, 1), 'MB', T, 'triangles')
if __name__ == '__main__': part(*sys.argv[2:]) if sys.argv[1] == 'part' else grown(*sys.argv[1:5])
