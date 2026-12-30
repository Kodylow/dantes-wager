"""python3 tools/assets/asterion.py shape <minotaur raw.npz>     closes the grown figure and takes it apart
python3 tools/assets/asterion.py body <raw.glb>                then: sh tools/assets/pack.sh raw.glb public/assets/body/minotaur-grown.glb
The Minotaur as he was grown (Z-Image-Turbo picture, TRELLIS.2 figure; see grown.py), hung on the skeleton of minotaur.py so that every clip, wound and broken horn of that body still works on this one.
He came with four horns, timber through his shoulders, lather hanging like teeth and a bright speck on one thigh: the rear horns, the timber and the lather go, the speck is painted over. His mouth, which was a groove, is hollowed out.
He is not bent into the pose of the old sculpture. Each bone instead carries its own share of him from where it is on the figure to where that bone is on the skeleton (the inverse binds do it), stretched along its length where the figure is shorter.
KEEP is a folder for what is slow to make. CELL is how fine he is closed: .0025 for the real thing, on a figure 2 high."""
import os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
KEEP, CELL = os.environ.get('KEEP', '/tmp/asterion'), float(os.environ.get('CELL', .0025))
V = lambda *a: np.array(a, float); smooth01 = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1))
# Figure's own measure: 2 high at the points of his horns, feet on the ground, facing -y, his left at +x.
HORN = V((.10, -.118, 1.752), (.17, -.122, 1.748), (.25, -.138, 1.742), (.34, -.163, 1.742), (.41, -.196, 1.757), (.455, -.23, 1.79), (.478, -.25, 1.84), (.475, -.255, 1.90), (.45, -.25, 1.96), (.42, -.24, 2.01))
REAR = V((.08, .03, 1.752), (.17, .035, 1.752), (.25, .055, 1.745), (.34, .085, 1.742), (.41, .115, 1.757), (.455, .13, 1.79), (.48, .135, 1.84), (.48, .125, 1.90), (.455, .095, 1.96), (.42, .06, 2.0))
LIPS = (-.46, 1.321), (-.325, 1.349)   # where his lips part, seen from the side: (y, z) before and at the corner
LIP = lambda y: LIPS[0][1] + (y - LIPS[0][0]) * (LIPS[1][1] - LIPS[0][1]) / (LIPS[1][0] - LIPS[0][0])
def to_line(P, L):
    """How far each point is from a line of points, and how far along it, 0 to 1."""
    d, s = np.full(len(P), 9.), np.zeros(len(P)); n = len(L) - 1
    for i in range(n): a, b = L[i], L[i + 1]; u = b - a; t = np.clip((P - a) @ u / (u @ u), 0, 1); e = np.linalg.norm(P - a - t[:, None] * u, axis=1); k = e < d; d[k] = e[k]; s[k] = (i + t[k]) / n
    return d, s
def coarser(v, f, a, n):
    c = np.floor((v - v.min(0)) * (n / np.ptp(v[:, 2]))).astype(np.int64); _, i, k = np.unique(c[:, 0] << 42 | c[:, 1] << 21 | c[:, 2], return_inverse=True, return_counts=True); mean = lambda x: np.stack([np.bincount(i, x[:, j]) / k for j in range(x.shape[1])], 1).astype(np.float32); return mean(v), None, mean(a)
def swell(m, n, less=False):
    """Grown, or worn off, by n cells: a ball near enough, and no arrays of numbers for it."""
    from scipy import ndimage as N; A, B = N.generate_binary_structure(3, 1), N.generate_binary_structure(3, 2); f = N.binary_erosion if less else N.binary_dilation
    for i in range(n): m = f(m, A if i % 2 else B)
    return m
def outside(m):
    from scipy import ndimage as N; l = N.label(~m)[0]; return l == l[0, 0, 0]
def stopped(g, cell, lo, heart):
    """Air that finds its way from the heart of him to the open does so by a hole: its narrowest place is stopped, and the next one looked for."""
    from scipy import ndimage as N; from skimage.graph import route_through_array; k = max(1, round(.008 / cell)); h = [-(-q // k) * k for q in g.shape]; b = np.zeros(h, bool); b[:g.shape[0], :g.shape[1], :g.shape[2]] = g; b = b.reshape(h[0] // k, k, h[1] // k, k, h[2] // k, k).any((1, 3, 5)); s = tuple(np.round((np.array(heart) - lo) / cell / k).astype(int)); G = np.indices(b.shape, np.int16); n = 0
    while n < 60:
        e = N.distance_transform_edt(~b).astype(np.float32); w = N.label(e > 1.5)[0]
        if w[s] != w[0, 0, 0]: break   # nothing wider than a slit is left
        p = np.array(route_through_array(np.where(b, 1e5, 1 / (e + .01) ** 4 + .001), s, (0, 0, 0), fully_connected=True)[0]); r = e[tuple(p.T)]; q = p[r.argmin()]; put = ((G - q[:, None, None, None]) ** 2).sum(0) < (r.min() + 1.5) ** 2; b |= put; n += 1; print('stopped', (q * cell * k + lo).round(2), round(float(r.min() * cell * k), 3), flush=True)
    return b.repeat(k, 0).repeat(k, 1).repeat(k, 2)[:g.shape[0], :g.shape[1], :g.shape[2]] if n else g
def solid(P, cell, lo, size, plug=None, slit=.018, heart=None):
    """The skin he was grown with is open, and often two deep. Whatever the air outside can't reach is made solid."""
    g = np.zeros(size, bool); i = np.round((P - lo) / cell).astype(int); g[tuple(i.T)] = True
    if plug is not None: g |= plug
    t = stopped(g, cell, lo, heart) if heart is not None else g; h = [q + q % 2 for q in size]; b = np.zeros(h, bool); b[:size[0], :size[1], :size[2]] = t; del t; c = b.reshape(h[0] // 2, 2, h[1] // 2, 2, h[2] // 2, 2).any((1, 3, 5)); r = int(round(slit / cell / 2)); shut = ~outside(swell(c, r)); core = swell(swell(shut, r + 6, True), 4); core = core.repeat(2, 0).repeat(2, 1).repeat(2, 2)[:size[0], :size[1], :size[2]]
    from scipy import ndimage as N; near = N.binary_dilation(g, np.ones((3, 3, 3))); s = N.binary_erosion(~outside(near), np.ones((3, 3, 3))) | g | core; s = ~outside(s); l, n = N.label(s, np.ones((3, 3, 3))); k = np.bincount(l.ravel()); k[0] = 0; print('loose bits left out', n - 1); return l == k.argmax()
def surface(s, cell, lo, soft=.6):
    from scipy import ndimage as N; from skimage.measure import marching_cubes
    p, f, _, _ = marching_cubes(N.gaussian_filter(s.astype(np.float32), soft), .45); return (p * cell + lo).astype(np.float32), f[:, ::-1].astype(np.int32)
def dress(p, P, a, cell):
    """The closed skin is made of steps. Each point goes to where the grown skin has its nearest ones, and takes their colours."""
    from scipy.spatial import cKDTree; d, i = cKDTree(P).query(p, 5, workers=2); w = np.exp(-(d / cell) ** 2) + 1e-9; w = (w / w.sum(1, keepdims=True))[..., None]; k = np.clip(2 - d[:, :1] / cell, 0, 1); return (p + ((P[i] * w).sum(1) - p) * k).astype(np.float32), (a[i] * w).sum(1).astype(np.float32), d[:, 0]
def furred(p, f, col, bald):
    """Where a horn or a board was taken out there is only a stopper. Hair is made to lie over it, falling as the rest does."""
    from scipy.spatial import cKDTree; from scipy.ndimage import map_coordinates; r = np.random.default_rng(6).standard_normal((40, 40, 40)); hair = lambda q, m, long: map_coordinates(r, (q / m * [1, 1, 1 / long]).T, order=1, mode='grid-wrap'); q = p[bald];
    c = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); n = np.stack([np.bincount(f.ravel(), np.repeat(c[:, j], 3), len(p)) for j in range(3)], 1); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    rim = np.where(~bald)[0][::3]; fur = rim[col[rim, :3].mean(1) < np.percentile(col[rim, :3].mean(1), 45)]; d, i = cKDTree(p[rim]).query(q, workers=2); _, j = cKDTree(p[fur]).query(q, 12, workers=2); wave = q + .012 * np.stack([hair(q, .05, 1), hair(q + 3, .05, 1), 0 * q[:, 0]], 1); s = hair(wave, .010, 5) * .6 + hair(wave, .022, 4) * .8; k = np.clip(d / .012, 0, 1); dome = np.clip(d / .07, 0, 1) ** .6 * .03 * (q[:, 2] > 1.62)
    p[bald] += (n[bald] * (dome + k * s * .0075)[:, None]).astype(np.float32); base = col[fur][j].mean(1); base[:, :3] *= (.95 + .28 * s)[:, None]; col[bald] = np.clip(base * k[:, None] + col[bald] * (1 - k)[:, None], 0, 1); print('hair laid over', bald.sum())
def shape(path):
    from scipy import ndimage as N
    os.makedirs(KEEP, exist_ok=True); d = np.load(path); v, _, a = coarser(d['v'].astype(np.float32), None, d['a'].astype(np.float32) / 255, int(2 / CELL * 1.6)); del d; lo, hi = v.min(0), v.max(0); P = (v - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]) * (2 / (hi[2] - lo[2])); M = np.abs(P) * [1, 0, 0] + P * [0, 1, 1]; print('points', len(P))
    c = a[:, :3]; high = P[:, 2] > 1.6; df, sf = np.full(len(P), 9.), np.zeros(len(P)); dr = df.copy(); df[high], sf[high] = to_line(M[high], HORN); dr[high], _ = to_line(M[high], REAR); thick = lambda s: .088 - .035 * s
    clear = (M[:, 0] > .245) & (P[:, 2] > 1.672); horn = ((df < thick(sf)) | clear) & (M[:, 0] > .175) & (df < dr); rear = ((dr < thick(0)) | clear) & (M[:, 0] > .15) & (dr < df) & (P[:, 2] > 1.665) & ~horn; pale = (c.mean(1) > .5) & (np.ptp(c, 1) < .16)
    lather = (P[:, 2] < 1.40) & (P[:, 2] > 1.1) & pale
    from scipy.spatial import cKDTree
    foam = P[lather]; near = np.where((P[:, 2] < 1.40) & (P[:, 2] > 1.1) & (P[:, 1] < -.1) & (np.abs(P[:, 0]) < .2))[0]; lather[near[cKDTree(foam).query(P[near])[0] < .008]] = True
    timber = (M[:, 0] > .34) & (P[:, 2] > 1.425 + np.clip(.40 - M[:, 0], 0, .1) * 1.2) & (P[:, 2] < 1.62) & (P[:, 1] > -.02) & (P[:, 1] < .17); x, y, z = P.T
    timber |= (y > .405) & (x > .06) & (x < .32) & (z > 1.14) & (z < 1.46)
    off = rear | lather | timber; print('horn', horn.sum(), 'rear', rear.sum(), 'lather', lather.sum(), 'timber', timber.sum())
    speck = (x > -.275) & (x < -.18) & (z > .565) & (z < .65) & (y < .1); fur = np.median(c[(x > -.33) & (x < -.17) & (z > .66) & (z < .72) & (y < .1)], 0); lum = c[speck].mean(1); a[speck, :3] = fur * (.75 + .5 * ((lum - lum.min()) / max(np.ptp(lum), 1e-3))[:, None] ** 2 * .5); a[speck, 4] = .8
    lo = P.min(0) - 6 * CELL; size = tuple((np.ceil((P.max(0) - lo) / CELL).astype(int) + 6).tolist()); axis = [lo[i] + np.arange(size[i], dtype=np.float32) * CELL for i in range(3)]; X, Y, Z = np.meshgrid(*axis, indexing='ij', sparse=True)
    box = lambda q: np.sqrt((Y - q[1]) ** 2 + (Z - q[2]) ** 2); A = np.abs(X); plug = (A > .10) & (A < .166) & (box(HORN[1]) < .078) | (A > .09) & (A < .158) & (box(REAR[1]) < .078); plug |= (X > .07) & (X < .30) & (Y > .355) & (Y < .395) & (Z > 1.16) & (Z < 1.44); plug |= (A > .35) & (A < .42) & (Y > -.01) & (Y < .15) & (Z > 1.36) & (Z < 1.40); plug |= (A < .075) & (Y > -.41) & (Y < -.24) & (np.abs(Z - LIP(Y)) < .025)   # stoppers, where something was taken out
    body = solid(P[~(horn | off)], CELL, lo, size, plug, heart=(0, .1, 1.)); del plug; print('filled', body.mean())
    # the mouth: a cut along the lips, and behind it a hollow
    L = LIP(Y); cut = (np.abs(Z - L) < CELL * 1.05) & (Y < -.318) & (A < .13) & (Z > 1.2); hole = ((X / .062) ** 2 + ((Y + .345) / .105) ** 2 + ((Z - L - .004) / .026) ** 2 < 1) & (Y > -.437); body &= ~(cut | hole); del cut, hole
    l, n = N.label(body); k = np.bincount(l.ravel()); k[0] = 0; body = l == k.argmax(); del l
    sel = ~(horn | off); p, f = surface(body, CELL, lo); np.savez(f'{KEEP}/slices.npz', a=body[:, int((-.36 - lo[1]) / CELL)], b=body[int((0 - lo[0]) / CELL)], c=body[int((.09 - lo[0]) / CELL)], d=body[int((.3 - lo[0]) / CELL)], lo=lo); del body
    q, col, far = dress(p, P[sel], a[sel], CELL); inn = (np.abs(p[:, 0]) < .075) & (np.abs(p[:, 2] - LIP(p[:, 1])) < .034) & (p[:, 1] > -.45) & (p[:, 1] < -.235) & (far > CELL * 1.6); q[inn] = p[inn]; furred(q, f, col, (far > CELL * 1.7) & ~inn & (q[:, 2] > .9)); print('body', len(p), len(f)); np.savez(f'{KEEP}/body.npz', v=q, f=f, a=col, inn=inn)
    for s, n in ((1, 'L'), (-1, 'R')):
        m = horn & (P[:, 0] * s > 0); w = N.binary_dilation(np.zeros((1, 1, 1), bool)); lo2 = P[m].min(0) - 14 * CELL; size2 = tuple((np.ceil((P[m].max(0) - lo2) / CELL).astype(int) + 8).tolist()); ax = [lo2[i] + np.arange(size2[i]) * CELL for i in range(3)]; X, Y, Z = np.meshgrid(*ax, indexing='ij', sparse=True); plug = (np.abs(X) > .15) & (np.abs(X) < .185) & (np.sqrt((Y - HORN[1][1]) ** 2 + (Z - HORN[1][2]) ** 2) < .055); h = solid(P[m], CELL, lo2, size2, plug); p, f = surface(h, CELL, lo2, 1.); q, col, _ = dress(p, P[m], a[m], CELL); print('horn', n, len(p), p.min(0).round(3), p.max(0).round(3)); np.savez(f'{KEEP}/horn{n}.npz', v=q, f=f, a=col)

# --- his bones, on the figure. The right ones are the left ones mirrored. ---
J = {'Hips': (0, .14, .80), 'Spine1': (0, .15, .90), 'Spine2': (0, .15, 1.02), 'Chest': (0, .14, 1.15), 'Neck1': (0, .08, 1.40), 'Neck2': (0, -.01, 1.50), 'Head': (0, -.09, 1.57), 'LeftShoulder': (.09, .12, 1.36), 'LeftArm': (.39, .12, 1.26), 'LeftForeArm': (.565, .15, .94), 'LeftHand': (.605, .07, .68),
     'LeftLeg': (.17, .13, .76), 'LeftShin': (.255, .10, .44), 'LeftFoot': (.31, .235, .185), 'LeftToeBase': (.33, -.02, .05)}
CLAWS = {'Thumb': ((.565, -.01, .655), (.505, -.045, .575), (.50, -.055, .50), (.50, -.065, .44)), 'Index': ((.67, -.055, .545), (.665, -.095, .455), (.60, -.115, .425), (.51, -.13, .45)), 'Middle': ((.69, .02, .525), (.665, 0, .425), (.60, -.01, .405), (.52, -.015, .43)), 'Ring': ((.69, .12, .525), (.66, .105, .43), (.60, .10, .41), (.53, .09, .43))}
CLAWS['Pinky'] = tuple(V(*q) + (0, .03, .01) for q in CLAWS['Ring'])   # he has three fingers: the fourth bone moves nothing
J |= {f'Left{f}{i + 1}': tuple(q[i]) for f, q in CLAWS.items() for i in range(3)}; J |= {'Right' + k[4:]: (-v[0], v[1], v[2]) for k, v in J.items() if k.startswith('Left')}
JAW = (0, -.15, 1.43); TUFT = {'SkirtF': ((0, -.09, .76), (0, -.10, .66), (0, -.09, .57)), 'SkirtB': ((0, .36, .86), (0, .40, .73), (0, .42, .60))}
TILT, DOWN, HOOF = 35, .783, (1.08, 1.3, .62)   # how far the horns are bent forward, degrees; how far the game bows a foot; what is made of his long hooves: broader, taller, shorter
# The five wounds: middle and half sizes. They are laid on the skin nearest to the middle.
WOUND = {1: ((.555, .02, .80), (.10, .085, .10)), 2: ((0, .40, 1.40), (.085, .08, .10)), 3: ((-.42, -.05, 1.33), (.085, .062, .062)), 4: ((.105, -.33, 1.47), (.055, .075, .05)), 5: ((-.27, -.06, 1.02), (.065, .09, .06))}
g2 = lambda b: np.stack([-b[..., 0], b[..., 2], b[..., 1]], -1)
def rest():
    """Where every joint of the game's skeleton is, and the share of the figure that goes with it: for each bone a matrix that takes the figure to it."""
    import minotaur as old; from canon import TREE, PARENT, straighten
    G = {k: g2(V(*v)) for k, v in old.J.items()}; G['Root'] = np.zeros(3); _, T0 = straighten(G); low = min(T0['LeftFoot'][1] - G['LeftFoot'][1], T0['RightFoot'][1] - G['RightFoot'][1]); T0 = {n: t - [0, low * (n != 'Root'), 0] for n, t in T0.items()}
    N = {k: g2(V(*v)) for k, v in J.items()}; N['Root'] = np.zeros(3); A, _ = straighten(N); T, B = {'Root': np.zeros(3), 'Hips': T0['Hips']}, {n: A[n] for n in A}
    for n, p in TREE:
        if n in T: continue
        T[n] = T[p] + A[p] @ (N[n] - N[p])
        if n.endswith('Leg'): T[n][1] = T[p][1] + T0[n][1] - T0[p][1]
        if n.endswith(('Shin', 'Foot', 'ToeBase')): T[n] = T[p] + T0[n] - T0[p]
    for s in ('Left', 'Right'):
        for a, b in (('Leg', 'Shin'), ('Shin', 'Foot')): B[s + a] = np.diag([1, np.linalg.norm(T[s + b] - T[s + a]) / np.linalg.norm(N[s + b] - N[s + a]), 1]) @ A[s + a]
        c, d = np.cos(DOWN), np.sin(DOWN); B[s + 'Foot'] = B[s + 'ToeBase'] = V(1, 0, 0, 0, c, -d, 0, d, c).reshape(3, 3) @ np.diag(HOOF) @ A[s + 'Foot']; N[s + 'ToeBase'] = N[s + 'Foot'] + np.linalg.solve(B[s + 'Foot'], T[s + 'ToeBase'] - T[s + 'Foot'])
        for f in CLAWS: T[f'{s}{f}3'] = T[f'{s}{f}2'] + A[f'{s}{f}2'] @ (N[f'{s}{f}3'] - N[f'{s}{f}2']); B[f'{s}{f}3'] = turn_to(N, A, s, f)
    return N, T, B
def turn_to(N, A, s, f):
    from canon import turn; out = V(-1 if s == 'Left' else 1, 0, 0); tip = g2(V(*CLAWS[f][3]) * ((1 if s == 'Left' else -1), 1, 1)); return A[f'{s}{f}2'] if f == 'Thumb' else turn(A[f'{s}{f}2'] @ (tip - N[f'{s}{f}3']), out) @ A[f'{s}{f}2']
def body(out):
    from sculpt import bpy, bmesh, Body, heat, armature, weights, nearest, NAMES, PARENT, grain, bake, bake_from, soft, pts, put, only, copy, thin, normals, split, size, tag, tagged, mesh, ragged, unit, settle, cut, arrays, rough; import bodies as K, grown; from glb import Out; from minotaur import kinds, TEETH
    from scipy.spatial import cKDTree
    bpy.ops.wm.read_factory_settings(use_empty=True); link = bpy.context.scene.collection.objects.link
    def raw(name, turn=None):
        d = np.load(f'{KEEP}/{name}.npz'); v, f, a = d['v'], d['f'], np.clip(d['a'], 0, 1); v = turn(v) if turn else v
        # crumbs that float round him go; and where he was grown as thin as paper his two sides lie in one place, and would be painted from each other: they are held apart
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; l = connected_components(coo_matrix((np.ones(len(f) * 2, 'u1'), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), shape=(len(v),) * 2), False)[1]; ok = l == np.bincount(l).argmax(); no = np.cumsum(ok) - 1; f = no[f[ok[f[:, 0]]]].astype(np.int32); v, a, d = v[ok], a[ok], {k: d[k][ok] for k in d if k == 'inn'}
        c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); c /= np.maximum(np.linalg.norm(c, axis=1, keepdims=True), 1e-12); n = np.zeros((len(v), 3), np.float32)
        for _ in range(4): n = np.stack([np.bincount(f.ravel(), np.repeat(c[:, j], 3), len(v)) for j in range(3)], 1); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); c = n[f].mean(1)
        v = (v + n * .0017).astype(np.float32)
        if 'inn' in d: i = d['inn']; r = ragged(v[i] * .6, 3); a[i, :3] = V(.20, .045, .04) * (1 + .3 * r[:, None]); a[i, 4] = .3
        me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(len(f) * 3); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(len(f), dtype=np.int32) * 3); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.update(calc_edges=True)
        for n, k in (('coat', slice(0, 3)), ('feel', slice(3, 6))): me.attributes.new(n, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[a[:, k], np.ones(len(a))].astype(np.float32).ravel())
        o = bpy.data.objects.new(name, me); link(o); return o
    def bare(o): q = copy(o); [q.data.attributes.remove(q.data.attributes[k]) for k in ('coat', 'feel')]; return q
    def painted(high, low, name, n, D):
        [setattr(o, 'hide_render', o not in (high, low)) for o in bpy.context.scene.objects]; grown.TILE = n; return grown.painted(high, low, name, D)
    high = raw('body'); low = bare(high); P = pts(low); face = lambda p: smooth01((-.10 - p[:, 1]) / .1) * smooth01((p[:, 2] - 1.2) / .1); paw = lambda p: smooth01((np.abs(p[:, 0]) - .44) / .05) * smooth01((.72 - p[:, 2]) / .06)
    thin(low, 220000); thin(low, int(os.environ.get('TRIS', 52000)), lambda p: np.clip(.35 + .65 * np.maximum(face(p), paw(p)) + .3 * (np.abs(p[:, 2] - LIP(p[:, 1])) < .02) * (p[:, 1] < -.25) * (np.abs(p[:, 0]) < .12), 0, .8)); print('skin', size(low), flush=True)
    lp, ln = pts(low), normals(low); cen = np.array([q.center[:] for q in low.data.polygons]); head = (cen @ V(0, -.6, .8) - 1.42 * .8 > .05) & (np.abs(cen[:, 0]) < .40)
    # wounds are laid on the skin
    tree = cKDTree(lp); W5 = {i: (lp[tree.query(V(*c))[1]] * (0 if i == 2 else 1, 1, 1), V(*r)) for i, (c, r) in WOUND.items()}; print('WOUND', {i: (g2(c).round(3).tolist(), [round(float(r[k]), 3) for k in (0, 2, 1)]) for i, (c, r) in W5.items()})
    a, z = V(*J['LeftForeArm']), V(*J['LeftHand']); d = unit(z - a); x = unit(V(-.1, -1, .1) - d * (V(-.1, -1, .1) @ d)); y = np.cross(d, x); c0 = W5[1][0]; row = np.array([c0 + d * .06 * np.cos(t) + y * s * (.02 + .04 * np.sin(t)) for s in (-1, 1) for t in np.linspace(.25, np.pi - .25, 6)]); row = lp[tree.query(row)[1]]
    def gashes(P, grow=1.):
        W, D = np.zeros(len(P)), np.zeros(len(P)); wob = 1 / grow if grow > 1 else 1 + .18 * np.sin(P[:, 0] * 190 + P[:, 2] * 150) * np.sin(P[:, 1] * 170 - P[:, 2] * 120)
        for i, (c, r) in W5.items(): q = np.clip(1 - np.linalg.norm((P - c) / r, axis=1) * wob, 0, 1) * (.85 if i == 1 else 1); k = q > D; W[k] = i; D[k] = q[k]
        e, _ = cKDTree(row).query(P); t = np.clip(1.15 - e / (.0135 * grow), 0, 1); k = t > 0; D[k] = np.maximum(D[k], .35 + t[k] * .65); W[k] = 1; return W, D
    # weights: from a closed coarse copy of him
    names = list(NAMES); parent = dict(PARENT)
    def bone(n, p): names.append(n); parent[n] = p
    bone('Jaw', 'Head'); [bone(s + f + '3', s + f + '2') for s in ('Left', 'Right') for f in K.FINGERS]; [bone(f'{n}_{i}', 'Hips' if i == 0 else f'{n}_{i - 1}') for n in ('SkirtF', 'SkirtB') for i in range(3)]; at = names.index
    for vox in (.014, .018, .024):
        r_ = copy(low); m = r_.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = vox; settle(r_); thin(r_, min(size(r_), 14000)); q = bmesh.new(); q.from_mesh(r_.data); bmesh.ops.remove_doubles(q, verts=q.verts, dist=.0008); q.to_mesh(r_.data); q.free(); heat(r_, armature({k: v for k, v in J.items() if not k.endswith('3')})); bw = weights(r_, r_.data, names); ok = bw.sum(1) > .01; print('bones took', ok.mean().round(3), flush=True)
        if ok.mean() > .9: break
        bpy.data.objects.remove(r_)
    bv, bw = pts(r_)[ok], bw[ok]; bpy.data.objects.remove(r_)
    for s in ('Left', 'Right'):
        for i in '12': bw[:, at(s + 'Ring' + i)] += bw[:, at(s + 'Pinky' + i)]; bw[:, at(s + 'Pinky' + i)] = 0
        bw[:, at(s + 'Foot')] += bw[:, at(s + 'ToeBase')]; bw[:, at(s + 'ToeBase')] = 0   # a hoof has no toes to bend
    def flesh(P, k=8, me=None):
        w = nearest(bv, None, bw, P, k, .012)
        if me: w = K.apart(me, P, w, names, J)
        X, Y, Z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        for s, sg in (('Left', 1), ('Right', -1)):
            for f in CLAWS: a, z, e = (V(*q) * (sg, 1, 1) for q in CLAWS[f][1:]); t = smooth01(((P - z) @ unit(unit(e - z) + unit(z - a))) / .03 + .5); i, j = at(s + f + '2'), at(s + f + '3'); w[:, j] = w[:, i] * t; w[:, i] *= 1 - t
            h = smooth01((.215 - Z) / .06) * (P[:, 0] * sg > 0) * (X < .46); w *= (1 - h)[:, None]; w[:, at(s + 'Foot')] += h
        # what hangs before and behind is hair and not leg
        for n, h in (('SkirtF', smooth01((.17 - X) / .05) * smooth01((.76 - Z) / .06) * (Y < .10) * (Z > .3)), ('SkirtB', smooth01((.24 - X) / .06) * smooth01((Y - .335) / .03) * smooth01((.88 - Z) / .06))):
            u = np.interp(-Z, [-q[2] for q in TUFT[n]], [0, 1, 2]); w *= (1 - h)[:, None]
            for i in range(3): w[:, at(f'{n}_{i}')] += h * np.clip(1 - np.abs(u - i), 0, 1)
        return w
    def skull(P, k=8, me=None):
        """Bone, not flesh: nothing in the head bends, except at the neck and the jaw."""
        Y, Z = P[:, 1], P[:, 2]; n = smooth01((-.6 * Y + .8 * (Z - 1.42) - .02) / .11); w = flesh(P, k, me) * (1 - n)[:, None]; w[:, at('Head')] += n; q = .004 + np.clip((Y - LIPS[1][0]) / .13, 0, 1) * .10; j = np.where(Y < LIPS[1][0] + .006, Z < LIP(Y), smooth01((LIP(Y) - Z) / q + .5)) * smooth01((-.12 - Y) / .12) * smooth01((Z - 1.12) / .10) * (np.abs(P[:, 0]) < .2); w *= (1 - j)[:, None]; w[:, at('Jaw')] += j; return w
    def rigid(P, n): w = np.zeros((len(P), len(names)), np.float32); w[:, at(n)] = 1; return w
    whole = skull(lp, 8, low.data); me = low.data; e = np.array([k.vertices[:] for k in me.edges])
    for _ in range(3): s = np.zeros_like(whole); np.add.at(s, e[:, 0], whole[e[:, 1]]); np.add.at(s, e[:, 1], whole[e[:, 0]]); n = np.bincount(e.ravel(), minlength=len(lp))[:, None]; m = (np.abs(lp[:, 2] - LIP(lp[:, 1])) > .05) | (lp[:, 1] > -.2); whole = np.where(m[:, None], whole * .5 + s / np.maximum(n, 1) * .5, whole)
    parts, sheet, SZ = [], {}, 2048 if not os.environ.get('QUICK') else 1024
    PLACE = {'body': (0, 0, SZ), 'head': (SZ, 0, SZ), 'horn': (0, SZ, SZ // 2), 'meat': (SZ // 2, SZ, SZ // 2)}
    def chart(o, n): grown.TILE = n; grown.charted(o)
    def look(hi, lo, n, D):
        coat, feel = painted(hi, lo, 'coat', n, D), painted(hi, lo, 'feel', n, D); nm = bake_from(hi, lo, n, 'NORMAL', D); ao = np.clip(bake_from(hi, lo, n, 'AO', D)[..., 0] * 1.15, 0, 1); return coat, feel, nm, ao, bake_from(hi, lo, n, 'POS', D) / 4
    def part(o, tile, m, w, uv1=None): o.data.materials.clear(); parts.append((o, tile, m, w, np.zeros((len(o.data.vertices), 2)) if uv1 is None else uv1))
    raws = copy(low); A_, B_ = split(low, ~head)
    for o, name, dirt, gore in ((A_, 'body', .5, .35), (B_, 'head', .3, .4)):
        i = tree.query(pts(o))[1]; o.data.normals_split_custom_set_from_vertices(ln[i].tolist()); chart(o, SZ); kept = f'{KEEP}/baked_{name}.npz'
        if os.environ.get('KEPT') and os.path.exists(kept): coat, feel, nm, ao, Q = (np.load(kept)[k] for k in ('coat', 'feel', 'nm', 'ao', 'Q'))   # to try other weights or dirt without the wait
        else: coat, feel, nm, ao, Q = look(high, o, SZ, .010); np.savez(kept, coat=coat, feel=feel, nm=nm, ao=ao, Q=Q)
        print('baked', name, flush=True)
        col, rgh, _, nm = grown.worn(np.clip(coat, 0, 1), np.clip(feel[..., 1], .3, 1), np.zeros((SZ, SZ), np.float32), nm, ao, Q, dirt, gore); sheet[name] = np.clip(np.clip(col, 0, 1) ** .82 * (.45 + .55 * ao)[..., None] * 1.1, 0, 1), rgh, nm, ao
        gw, gd = gashes(pts(o)); part(o, name, 'skin', whole[i], np.stack([gw / 16, gd], 1))   # 'd' is the way his forearm runs
    # horns, bent forward; the stubs under them; and what is in his mouth
    root, th = HORN[1], np.radians(TILT); bend = lambda v: np.stack([v[:, 0], root[1] + (v[:, 1] - root[1]) * np.cos(th) - (v[:, 2] - root[2]) * np.sin(th), root[2] + (v[:, 1] - root[1]) * np.sin(th) + (v[:, 2] - root[2]) * np.cos(th)], 1).astype(np.float32)
    def stub(o, s):
        go = unit(V(s, -.12, -.03)); r0 = V(root[0] * s, root[1], root[2]); st = copy(o); at_ = r0 + go * .09; cut(st, at_, go); b = bmesh.new(); b.from_mesh(st.data); rim = [e for e in b.edges if e.is_boundary]; f = bmesh.ops.edgeloop_fill(b, edges=rim)['faces']; f = bmesh.ops.triangulate(b, faces=f)['faces']; on = lambda x: all(abs((V(*v.co) - at_) @ go) < .002 for v in x.verts)
        for _ in range(3): es = list({e for x in f if x.is_valid for e in x.edges}); bmesh.ops.subdivide_edges(b, edges=es, cuts=1); f = [x for x in b.faces if on(x)]; bmesh.ops.triangulate(b, faces=f); f = [x for x in b.faces if on(x)]
        vs = list({v for x in f for v in x.verts}); q = np.array([v.co[:] for v in vs])
        for v, h in zip(vs, ragged(q * .9, 9) * .02 + ragged(q * 3, 10) * .008): v.co = V(*v.co) + go * (h - .006)
        b.to_mesh(st.data); b.free(); q = pts(st); c = r0 + ((q - r0) @ go)[:, None] * go; put(st, c + (q - c) * .97); return st
    def teeth():
        r = np.random.default_rng(5); co, F = [], []
        for up, n, X, Y0, L in ((-1, 9, .046, -.425, .020), (1, 2, .052, -.40, .036), (-1, 2, .056, -.395, .034)):
            for u in np.linspace(-1, 1, n): x, y = X * u, Y0 + .035 * abs(u) ** 2.5 * (n > 2); w, dp = (.0052, .005) if n > 2 else (.007, .008); h = L * r.uniform(.8, 1.1); z = LIP(y) + up * .016; c = len(co); k = 8; co += [(x + w * np.cos(t) * q, y + dp * np.sin(t) * q - .004 * g, z - up * h * g) for q, g in ((1.05, -.3), (1, .5), (.62, .92) if n > 2 else (.55, .8)) for t in np.arange(k) / k * 2 * np.pi] + [(x * .98, y - .004, z - up * h)]; F += [(c + j * k + i, c + j * k + (i + 1) % k, c + (j + 1) * k + (i + 1) % k, c + (j + 1) * k + i) for j in range(2) for i in range(k)] + [(c + 2 * k + i, c + 2 * k + (i + 1) % k, c + 3 * k) for i in range(k)]
        o = mesh('teeth', co, F); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); bmesh.ops.triangulate(b, faces=b.faces[:]); b.to_mesh(o.data); b.free(); return o
    def tongue():
        b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=20, v_segments=12, radius=1); me = bpy.data.meshes.new('t'); b.to_mesh(me); b.free(); o = bpy.data.objects.new('tongue', me); link(o); q = pts(o) * (.036, .078, .011); q[:, 2] += -.004 * np.exp(-(q[:, 0] / .006) ** 2) + LIP(q[:, 1] - .35) - .014; q[:, 1] -= .35; put(o, q); [setattr(p, 'use_smooth', True) for p in me.polygons]; return o
    def other(o):
        """His right horn is the left one seen in a glass: grown by itself it came apart when it was made whole."""
        q = copy(o); put(q, pts(q) * V(-1, 1, 1)); b = bmesh.new(); b.from_mesh(q.data); bmesh.ops.reverse_faces(b, faces=b.faces[:]); b.to_mesh(q.data); b.free(); return q
    Hs = [raw('hornL', bend)]; lows = [bare(Hs[0])]
    for h in lows: m = h.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .004; m.use_smooth_shade = True; settle(h); m = h.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = 6; settle(h)
    Hs.append(other(Hs[0])); lows.append(other(lows[0]))
    stubs = [stub(o, s) for o, s in zip(lows, (1, -1))]; [thin(o, 2600) for o in lows]; [thin(o, min(size(o), 1500)) for o in stubs]; obs = lows + stubs + [teeth(), tongue()]; [q.modifiers.clear() for q in obs]; 
    for o in obs: b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.triangulate(b, faces=b.faces[:]); b.to_mesh(o.data); b.free()
    from sculpt import join
    fine = [Hs[0], Hs[1]] + [raws_ for raws_ in (copy(o) for o in obs[2:])]; plain = (V(.30, .24, .16), V(.30, .24, .16), V(.62, .50, .28), V(.30, .07, .065))
    for o, c in zip(fine[2:], plain):
        for n, k in (('coat', c), ('feel', V(0, .4, 0))): o.data.attributes.new(n, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.tile(np.r_[k, 1], len(o.data.vertices)).astype(np.float32))
    # each thing is painted from itself alone: the stub lies inside the horn
    cnt = np.cumsum([len(o.data.polygons) for o in obs]); gap = [V(0, 0, 0), V(0, 0, 0), V(0, 3, 0), V(0, 3, 0), V(0, 6, 0), V(0, 9, 0)]; [put(o, pts(o) + g) for q in (obs, fine) for o, g in zip(q, gap)]; hi = join(fine, 'fine'); lo = join(obs, 'props'); n = SZ // 2; chart(lo, n); coat, feel, nm, ao, Q = look(hi, lo, n, .006); bpy.data.objects.remove(hi); q = np.searchsorted(cnt, np.arange(cnt[-1]), 'right'); import minotaur, bodies; minotaur.TILE = n; kk = kinds(lo, q); isb = lambda *i: np.any([np.abs(kk - x) < .5 for x in i], 0)
    Q[isb(2, 3), 1] -= 3; rr = np.abs(Q[..., 0]) - root[0]; fib, blot = grain(Q * V(.12, 1, 1), 43, (.004, 1), (.0015, .6)), grain(Q, 41, (.04, 1), (.012, .6)); snap = (isb(2, 3) & (rr > .062 + .008 * blot))[..., None]; grown_ = V(.36, .29, .20) * (1 + blot * .16 + fib * .12)[..., None]
    coat = np.where(isb(2, 3)[..., None], np.where(snap, V(.52, .36, .24) * (1 + fib * .28)[..., None] * (1 - .55 * np.clip(blot, 0, 1)[..., None] * V(.4, 1, 1)), grown_), coat); coat = np.where(isb(4)[..., None], coat * (1 + blot * .22)[..., None], coat); rgh = np.where(isb(4, 5), .28, np.where(snap[..., 0], .8, np.clip(feel[..., 1] * .7 + fib * .03, .25, .8))); sheet['horn'] = np.clip(coat * (.4 + .6 * ao)[..., None], 0, 1), rgh, nm, ao
    rest_ = lo
    for i, m in enumerate(('hornL', 'hornR', 'stubL', 'stubR', 'skin', 'skin')):
        o, rest_ = split(rest_, q == i) if i < 5 else (rest_, None); q = q[q != i]; put(o, pts(o) - gap[i]); p = pts(o); w = rigid(p, 'Head')
        if i == 4: w = np.where((p[:, 2] < LIP(p[:, 1]) + .0)[:, None], 0, w); up = tooth_up(o); w = rigid(p, 'Head') * up[:, None] + rigid(p, 'Jaw') * (1 - up)[:, None]
        if i == 5: w = rigid(p, 'Jaw')
        part(o, 'horn', m, w)
    # what lies under the wounds
    P, N = pts(raws), normals(raws); m = raws.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 1; m.subdivision_type = 'SIMPLE'; only(raws, lambda p: gashes(p, 1.35)[1] > 0) if False else None
    w0, d0 = gashes(P, 1.35); b = bmesh.new(); raws.modifiers.clear(); b.from_mesh(raws.data); b.verts.ensure_lookup_table(); bmesh.ops.delete(b, geom=[b.verts[i] for i in np.where(d0 <= 0)[0]], context='VERTS'); bmesh.ops.subdivide_edges(b, edges=b.edges[:], cuts=1, use_grid_fill=True); bmesh.ops.triangulate(b, faces=b.faces[:]); b.to_mesh(raws.data); b.free()
    P, N = pts(raws), normals(raws); Wd, D = gashes(P, 1.2); arm = Wd == 1; ax = np.where(arm[:, None], d, unit(V(.75, -.25, .6))); q = P - ax * (P * ax).sum(1, keepdims=True) * .93; f = ragged(q * 2.2, 5) + .6 * ragged(q * 5, 6); put(raws, P - N * (.006 + .021 * D ** .8 - .0035 * f)[:, None]); tag(raws, np.stack([Wd / 16, D], 1)); [setattr(p, 'use_smooth', True) for p in raws.data.polygons]; print('meat', size(raws)); n = SZ // 2; chart(raws, n); hi = copy(raws); Q = bake_from(hi, raws, n, 'POS', .002) / 4; ao = bake_from(hi, raws, n, 'AO', .008)[..., 0]; bpy.data.objects.remove(hi); bodies.TILE = n; D = bake(raws, tagged(raws)[:, 1]); wi = bake(raws, tagged(raws)[:, 0]) * 16
    ax = np.where((np.abs(wi - 1) < .4)[..., None], d, unit(V(.75, -.25, .6))); fq = Q - ax * (Q * ax).sum(-1, keepdims=True) * .93; f1, f2, a_ = grain(fq, 51, (.0035, 1), (.0016, .7)), grain(fq, 52, (.012, 1)), grain(Q, 53, (.02, 1), (.006, .5)); mixed = lambda x, y, t: x * (1 - t)[..., None] + V(*y) * t[..., None]
    col = V(.34, .03, .025) * (1 + f1 * .22 + f2 * .22)[..., None]; col = mixed(col, (.55, .33, .17), np.clip(1 - D / .16, 0, 1) * .7); col = mixed(col, (.62, .44, .38), np.clip(f1 * .6 - .75, 0, 1) * .5); col = mixed(col, (.06, .005, .006), np.clip(D * 1.3 - .5 + a_ * .1, 0, 1) * .7); bo = np.clip((D - .62) / .06 + f2 * .3, 0, 1) * (np.abs(wi - 1) < .4); col = mixed(col, (.66, .54, .41), bo); hgt = f1 * .5 + f2 * .7 + a_ * .2; gy, gx = np.gradient(hgt); nn = np.dstack([-gx * .5, gy * .5, np.ones_like(gx)]); nn = nn / np.linalg.norm(nn, axis=-1, keepdims=True) * .5 + .5
    sheet['meat'] = np.clip(col * (.35 + .65 * ao)[..., None], 0, 1), np.clip(.24 + a_ * .05, .1, 1), nn, ao; part(raws, 'meat', 'flesh', skull(pts(raws)), tagged(raws))
    written(out, parts, sheet, PLACE, (SZ * 2, SZ * 3 // 2), names, parent)
def tooth_up(o):
    """1 for the teeth that belong to the skull: they point down."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; from sculpt import pts; p = pts(o); e = np.array([k.vertices[:] for k in o.data.edges]); _, l = connected_components(coo_matrix((np.ones(len(e)), e.T), shape=(len(p),) * 2), False); out = np.zeros(len(p))
    for i in range(l.max() + 1): m = l == i; z, x = p[m, 2], p[m, 0]; t = np.argsort(z); out[m] = float(np.ptp(x[t[:3]]) < np.ptp(x[t[-6:]]))
    return out
def written(out, parts, sheet, place, dims, names, parent):
    """As body.py writes, but the inverse binds carry him from the pose he was grown in, and each picture may have its own size on the sheet."""
    from body import arrays; from glb import Out
    N, T, B = rest(); X0 = lambda n: N[n]; more = {'Jaw': ('Head', JAW), **{f'{n}_{i}': ('Hips', q) for n, l in TUFT.items() for i, q in enumerate(l)}}
    for n, (p, q) in more.items(): N[n] = g2(V(*q)); B[n] = B[p]; T[n] = T[p] + B[p] @ (N[n] - N[p])
    o = Out(); W0, H0 = dims; maps = [np.zeros((H0, W0, 3), np.float32), np.zeros((H0, W0, 3), np.float32), np.full((H0, W0, 3), .5, np.float32)]; maps[2][..., 2] = 1
    for k, (c, r, n, ao) in sheet.items(): x, y, z = place[k]; s = (slice(y, y + z), slice(x, x + z)); maps[0][s] = c; maps[1][s] = np.stack([ao, r, np.zeros_like(r)], -1); maps[2][s] = n
    from PIL import Image; half = np.asarray(Image.fromarray((np.clip(maps[1], 0, 1) * 255).astype(np.uint8)).resize((W0 // 2, H0 // 2), Image.BOX), np.float32) / 255
    idx = {n: i for i, n in enumerate(names)}; o.g['nodes'] = [{'name': n, 'translation': np.round(T[n] - (T[parent[n]] if parent[n] else 0), 5).tolist()} for n in names]
    for n in names:
        if parent[n]: o.g['nodes'][idx[parent[n]]].setdefault('children', []).append(idx[n])
    for h, sx in (('Right', 1), ('Left', -1)): o.g['nodes'].append({'name': h + 'Grip', 'translation': [sx * .085, -.03, 0], 'rotation': [0, -sx * .2955, 0, .9553]}); o.g['nodes'][idx[h + 'Hand']].setdefault('children', []).append(len(o.g['nodes']) - 1)
    ibm = []
    for n in names: M = np.eye(4); M[:3, :3] = B[n]; M[:3, 3] = -B[n] @ N[n]; ibm.append(M.T.reshape(16))
    o.g['skins'] = [{'joints': list(range(len(names))), 'inverseBindMatrices': o.acc(np.array(ibm, np.float32), 'MAT4'), 'skeleton': 0}]; o.g['materials'] = [{'name': 'body', 'doubleSided': False, 'pbrMetallicRoughness': {'baseColorTexture': o.png(maps[0], 'base'), 'metallicRoughnessTexture': o.png(half, 'orm')}, 'normalTexture': o.png(maps[2], 'normal')}]; o.g['meshes'] = []; roots, total = [0], 0
    for m in dict.fromkeys(p[2] for p in parts):
        L = [[] for _ in range(7)]; base = 0
        for q, tile, k, w, uv1 in parts:
            if k != m: continue
            me, co, vi, nr, uv, tr = arrays(q); key = np.round(np.concatenate([vi[:, None], nr * 50, uv * 16384], 1)).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); x, y, z = place[tile]; u = uv[first]; W = w[vi[first]]; top = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, top, 1).astype(float); w4[w4 < .02] = 0; w4 /= np.maximum(w4.sum(1, keepdims=True), 1e-6); q8 = np.round(w4 * 255).astype(np.int32); q8[:, 0] += 255 - q8.sum(1); top[q8 == 0] = 0
            for l, a in zip(L, (g2(co[vi[first]]), g2(nr[first]), np.stack([(u[:, 0] * z + x) / W0, ((1 - u[:, 1]) * z + y) / H0], 1), uv1[vi[first]], top, q8, inv[tr] + base)): l.append(a)
            base += len(first)
        P, Nn, U, V1, top, q8, F = map(np.concatenate, L); at = {'POSITION': o.acc(P.astype('f4'), 'VEC3', 34962, True), 'NORMAL': o.acc(Nn.astype('f4'), 'VEC3', 34962), 'TEXCOORD_0': o.acc(U.astype('f4'), 'VEC2', 34962), 'TEXCOORD_1': o.acc(V1.astype('f4'), 'VEC2', 34962), 'JOINTS_0': o.acc(top.astype('u1'), 'VEC4', 34962), 'WEIGHTS_0': o.acc(q8.astype('u1'), 'VEC4', 34962)}; o.g['accessors'][at['WEIGHTS_0']]['normalized'] = True
        o.g['meshes'].append({'name': m, 'primitives': [{'attributes': at, 'indices': o.acc(F.astype('u4'), 'SCALAR', 34963), 'material': 0}]}); o.g['nodes'].append({'name': m, 'mesh': len(o.g['meshes']) - 1, 'skin': 0}); roots.append(len(o.g['nodes']) - 1); total += len(F) // 3; print(m, len(F) // 3, 'verts', len(P))
    o.g['scenes'][0]['nodes'] = roots; o.g['asset']['extras'] = {'who': 'minotaur-grown'}; o.save(out); f = N['LeftFoot']; print('WROTE', out, 'tris', total, round(os.path.getsize(out) / 1e6, 1), 'MB; sole', (B['LeftFoot'] @ (g2(V(J['LeftFoot'][0] + .01, .06, 0)) - f)).round(3).tolist())
if __name__ == '__main__': shape(sys.argv[2]) if sys.argv[1] == 'shape' else body(sys.argv[2])
