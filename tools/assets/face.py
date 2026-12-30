"""python3 face.py <head dir> <visage.npz> <out.glb> [body.glb without packing] [--as virgil]     then: sh pack.sh out.glb public/assets/face/<name>.glb 2048
A face that lives: the whole head with its mouth, teeth, tongue, eyes, lashes and brows, and the controls that move them. Works for any head fitted to GNM Head v4 (head dir as for visage.py).
It is written in the space of the Head bone at rest (metres, y up, he faces -z), so it can be hung on any body: src/render/face/ does that. Given the body it is for, the ears and whatever the hood hides are drawn in as they are there."""
import sys, numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from PIL import Image
import visage as F
from glb import Glb, Out
SIZE, AT, S = .985, np.array([0, 0, .004]), F.S
lr = lambda n: [n + '_l', n + '_r']
# What ships, and which of the model's 68 controls each is made of. `l` is his own left. src/render/face/controls.ts names them in the same order.
CONTROLS = {'jaw': ['jaw_drop'], 'close': ['lips_toward'], 'funnel': ['lip_funneler_' + q for q in ('lb', 'lt', 'rb', 'rt')], 'pucker': lr('lip_pucker'), 'smileL': ['lip_corner_puller_l'], 'smileR': ['lip_corner_puller_r'], 'frownL': ['lip_corner_depressor_l'], 'frownR': ['lip_corner_depressor_r'], 'dimple': lr('dimpler'), 'stretch': lr('lip_stretcher'),
    'rollLow': ['lip_suck_lb', 'lip_suck_rb'], 'rollUp': ['lip_suck_lt', 'lip_suck_rt'], 'shrugLow': ['chin_raiser_b'], 'shrugUp': ['chin_raiser_t'], 'press': lr('lip_pressor'), 'lowerDown': lr('lower_lip_depressor'), 'upperUpL': ['upper_lip_raiser_l'], 'upperUpR': ['upper_lip_raiser_r'], 'noseL': ['nose_wrinkler_l'], 'noseR': ['nose_wrinkler_r'],
    'browDownL': ['brow_lowerer_l'], 'browDownR': ['brow_lowerer_r'], 'browIn': lr('inner_brow_raiser'), 'browOutL': ['outer_brow_raiser_l'], 'browOutR': ['outer_brow_raiser_r'], 'blinkL': ['eyes_closed_l'], 'blinkR': ['eyes_closed_r'], 'wide': lr('upper_lid_raiser'), 'squint': lr('lid_tightener'), 'cheek': lr('cheek_raiser'), 'lookUp': lr('eyes_look_up'), 'lookDown': lr('eyes_look_down'), 'suck': lr('cheek_suck'), 'tongueUp': ['tongue_up']}
# Who is made. beard, crop: Dante's own; brow: the colour of brow and lash; crown: hair and wreath of its own (crown.py).
LOOKS = {'dante': {'beard': True, 'eye': dict(white=(.52, .48, .45), rim=(.10, .12, .11), iris_=(.30, .34, .28), gold=.18, blood=.5), 'brow': [.020, .015, .011], 'lash': [.012, .009, .007]}, 'virgil': {'beard': False, 'blood': .3, 'eye': dict(white=(.50, .47, .45), rim=(.13, .15, .17), iris_=(.33, .38, .41), gold=.1, blood=.35), 'brow': [.15, .146, .138], 'lash': [.045, .042, .038], 'crown': 'virgil'}, 'beatrice': {'beard': False, 'blood': .7, 'eye': dict(white=(.76, .74, .71), rim=(.22, .33, .30), iris_=(.56, .68, .58), gold=.5, blood=.4), 'brow': [.075, .042, .020], 'lash': [.014, .010, .008]}}
def normals(v, T): n = np.cross(v[T[:, 1]] - v[T[:, 0]], v[T[:, 2]] - v[T[:, 0]]); o = np.zeros_like(v); [np.add.at(o, T[:, i], n) for i in range(3)]; return o / np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-12)
def rings(H):
    """How many steps each point is from the inner edge of the lids, and whether it lies on the upper one."""
    T = H.T[H.skin]; e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); rim = np.unique(u[c == 1]); n = len(H.D['vertices']); lev = np.full(n, 99.); v = H.D['vertices']
    for j in (2, 3):
        now = rim[np.linalg.norm(v[rim] - H.J[j], axis=1) < .025]; lev[now] = 0
        for r in range(1, 17): m = np.zeros(n, bool); m[now] = 1; a = np.concatenate([u[m[u[:, 0]], 1], u[m[u[:, 1]], 0]]); now = np.unique(a[lev[a] > 90]); lev[now] = r
    shut = np.linalg.norm(H.both('eyes_closed'), axis=1); return lev, S(shut, .0006, .0030)
def lids(H, X, col, rough, lev, upper, blood=1.):
    """The picture has his eyes open, so his lids were never seen: shut, they showed smeared eyes. They are painted, from the skin beside them."""
    N = len(col); on = lev[H.T] < 16; t = H.T[H.skin & on.all(1)]; uv = H.UV[H.skin & on.all(1)].copy(); uv[..., 1] = 1 - uv[..., 1]; im, who, _ = F.raster(uv * N, N, N, np.stack([np.minimum(lev, 20), upper], 1)[t]); has = who >= 0; r, up = im[..., 0], im[..., 1]
    base = np.median(col[has & (r > 10) & (r < 12) & (up < .1)], 0); y, x = 1190 * N // 2048, 560 * N // 2048; q = N // 40; bit = col[y - q:y + q, x - q:x + q].mean(-1); g = np.random.default_rng(3); fine = nd.gaussian_filter(g.normal(size=(N, N)), 1.2) * 1.1 + nd.gaussian_filter(g.normal(size=(N, N)), 5) * 3; vein = np.clip(nd.gaussian_filter(g.normal(size=(N, N)), (6, 2)) * 5, 0, 1)
    shy = lambda c: 1 - (1 - np.array(c)) * blood
    skin = base * shy([.93, .80, .75]) * (1 + .055 * fine)[..., None] - vein[..., None] * np.array([.02, .05, .03]); skin = skin * (1 - .16 * np.exp(-((r - 10.5) / 2.6) ** 2))[..., None]; fold = np.exp(-((r - 6.6) / .5) ** 2) * .10 + np.exp(-((r - 8.3) / .7) ** 2) * .22; skin = skin * (1 - fold)[..., None]
    low = base * shy([.90, .72, .68]) * (1 + .05 * fine)[..., None]; wet = (np.array([.64, .37, .33]) * blood + np.array([.47, .40, .39]) * (1 - blood)) * (1 + .04 * fine)[..., None]; ax = np.abs(X[..., 0]); a = has * up * np.maximum(S(r, 9.6, 7.8), S(r, 15.5, 13) * S(X[..., 1], .3134, .3119) * S(ax, .014, .020)); out = col * (1 - a[..., None]) + skin * a[..., None]; b = has * (1 - up) * S(r, 4.6, 3.2); out = out * (1 - b[..., None]) + low * b[..., None]
    w = has * S(r, 2.9, 2.2); out = out * (1 - w[..., None]) + wet * w[..., None]; lash = has * np.exp(-((r - 3.35) / .55) ** 2) * (.62 * up + .25 * (1 - up)); out = out * (1 - lash[..., None]); rough = rough * (1 - w) + .16 * w; a2 = a * (1 - w); rough = rough * (1 - a2) + .50 * a2; hole = nd.binary_dilation(has, iterations=6) & ~has & (X[..., 1] == 0); i = nd.distance_transform_edt(~has, return_distances=False, return_indices=True); out[hole] = out[i[0], i[1]][hole]; rough[hole] = rough[i[0], i[1]][hole]; return np.clip(out, 0, 1), rough, has * S(r, 11.5, 8.5) * up
def scalp(H, z):
    """Cropped hair over the brow and round the ears: near black, not the grey that the photographer's lamp made of it."""
    N = len(z['col']); g = z['col'] @ np.array([.3, .59, .11], np.float32); t = np.clip(z['hair'] * 1.25, 0, 1)[..., None]; k = np.clip((g - nd.gaussian_filter(g, 6)) * 1.6 + .5, 0, 1)[..., None]; dark = np.array([.050, .040, .034]) + k * np.array([.15, .12, .10]); return z['col'] * (1 - t) + dark * t
def beard(H, X, col, rough):
    """Where the picture has a beard, how thick it is. The picture's flat strokes come out, their shadow on the skin stays, and real hairs grow there instead (`hairs`)."""
    x, y, f = np.abs(X[..., 0]), X[..., 1], nd.gaussian_filter; g = col.mean(-1); there = (X[..., 2] > -.03) * S(y, .150, .175) * (1 - S(y, .262 + .02 * S(x, .05, .065), .272 + .03 * S(x, .05, .065))) * S(np.hypot(x / .031, (y - .2295) / .0095), .95, 1.15) * S(np.hypot(x / .022, (y - .268) / .015), .9, 1.1)
    q = len(g) // 2048; wide = lambda a: f(nd.zoom(nd.grey_closing(a[::4, ::4], 11 * q), 4, order=1), 9 * q); clean = np.stack([wide(col[..., i]) for i in range(3)], -1); thick = np.clip(f(np.maximum(f(nd.grey_closing(g, 11), 5) - g, 0), 26 * q) * 14 - .12, 0, 1) * there; core = nd.distance_transform_edt(thick[::4, ::4] > .04); ragged = f(np.random.default_rng(6).normal(size=core.shape), 7 * q); thick = thick * nd.zoom(S(core + ragged / ragged.std() * 9 * q, 2 * q, 46 * q), 4, order=1); thick = np.minimum(.55 * thick + .75 * nd.zoom(f(thick[::8, ::8], 6 * q), 8, order=1), .46); jaw = S(.206 + np.clip(x - .018, 0, .05) * 1.35 + nd.zoom(ragged / ragged.std(), 4, order=1) * .0018 - y, -.004, .016); lip = S(y, .238, .243) * S(-y, -.257, -.250) * S(-x, -.034, -.024); thick = np.maximum(thick, .40 * np.maximum(jaw, .8 * lip)) * there; k = np.clip(there * f(S(thick, .005, .12), 4 * q), 0, 1)[..., None]   # it begins thin at the cheek: with an edge it looks drawn on
    grain = (g - f(g, 2.5))[..., None] * .35; return col * (1 - k) + np.clip(clean * (1 - .62 * thick[..., None] * np.array([.85, 1, 1.05])) + grain, 0, 1) * k, thick
def hairs(H, v, n, lev, upper, seed=4, look=LOOKS['dante']):
    """Lashes, brow and the short hair at his forehead, one thin triangle each. Every hair goes with the point it grows from."""
    g = np.random.default_rng(seed); P, R, C, fall = [], [], [], []; J = H.J; side = np.array([1., 0, 0])
    def put(root, i, d, l, w, c): s = np.cross(d, v[i] - np.array([0, .25, .02])); s = s / max(np.linalg.norm(s), 1e-9) * w / 2; P.extend([root - s, root + s, root + d * l]); R.extend([i] * 3); C.extend([c] * 3)
    ink = np.array(look['lash'])
    for j, k in ((2, 1), (3, -1)):
        near = np.linalg.norm(v - J[j], axis=1) < .03
        for up, many, l0, lvl in ((True, 120, .0105, 3), (False, 48, .0050, 3)):
            i = np.where(near & (lev == lvl) & ((upper > .5) == up))[0]; i = i[np.argsort((v[i, 0] - J[j][0]) * k)]; x = (v[i, 0] - J[j][0]) * k
            for t in np.linspace(x[0] + .002, x[-1] - .0005, many):
                a = np.clip(np.searchsorted(x, t), 1, len(i) - 1); f = (t - x[a - 1]) / max(x[a] - x[a - 1], 1e-6); root = v[i[a - 1]] * (1 - f) + v[i[a]] * f; out = (t - x[0]) / (x[-1] - x[0]); d = np.array([k * (out - .42) * 1.25 + g.normal() * .12, (.62 if up else -.55) + g.normal() * .08, 1.]); d /= np.linalg.norm(d); put(root - d * .0004, i[a - (f < .5)], d, l0 * (.55 + .6 * np.sin(np.pi * min(1, out * .85 + .12))) * g.uniform(.75, 1.1), .00042 if up else .00028, ink); fall.append((len(P) - 1, 'blinkL' if k > 0 else 'blinkR', l0 * .8) if up else (0, '', 0))
    T = H.T[H.skin]; c = v[T].mean(1); area = np.linalg.norm(np.cross(v[T[:, 1]] - v[T[:, 0]], v[T[:, 2]] - v[T[:, 0]]), axis=1); N = len(H.col)
    def sow(many, want, d_of, l, w, c_):
        uv = H.UV[H.skin].mean(1); m = want[np.clip(((1 - uv[:, 1]) * N).astype(int), 0, N - 1), np.clip((uv[:, 0] * N).astype(int), 0, N - 1)] * area; pick = g.choice(len(T), many, p=m / m.sum())
        for t in pick:
            b = g.dirichlet([1, 1, 1]); root = b @ v[T[t]]; q = b @ H.UV[H.skin][t]
            if want[min(int((1 - q[1]) * N), N - 1), min(int(q[0] * N), N - 1)] < g.uniform(.2, .6): continue
            i = T[t][np.argmax(b)]; d = d_of(root, n[i]); d = d + g.normal(size=3) * .16; d /= np.linalg.norm(d); put(root - n[i] * .0003, i, d, l * g.uniform(.6, 1.15), w, c_ * g.uniform(.6, 1.7))
    sow(900, H.brow, lambda p, m: m * .30 + np.array([np.sign(p[0]) * (.35 + .9 * S(np.abs(p[0]), .012, .03)), .85 - 1.15 * S(np.abs(p[0]), .012, .040), 0]), .0065, .00030, np.array(look['brow']))
    if not look['beard']: return np.array(P, np.float32), np.array(R), np.array(C, np.float32), [f for f in fall if f[1]]
    sow(2600, H.crop, lambda p, m: m * .55 + np.array([np.sign(p[0]) * .25, .35, .5]), .0075, .00034, np.array([.018, .014, .011]))
    chin = lambda p: S(p[1], .225, .195) * S(np.abs(p[0]), .045, .025)
    sow(24000, np.clip(H.beard * 1.7, 0, 1), lambda p, m: m * .42 + np.array([p[0] * 9, -.85 + .15 * chin(p), .12]) * 1.0, .0050, .00021, np.array([.044, .031, .023]))
    return np.array(P, np.float32), np.array(R), np.array(C, np.float32), [f for f in fall if f[1]]
def fitted(v, H, body):
    """His body draws ears and nape in to fit the hood. The same moves, read off the body he is made for, for every point near them."""
    g = Glb(body); p = g.g['meshes'][0]['primitives'][0]; a = p['attributes']; P, U = g.acc(a['POSITION']), g.acc(a['TEXCOORD_0']); I = g.acc(p['indices']).reshape(-1, 3); sk = g.g['skins'][0]; names = [g.g['nodes'][j]['name'] for j in sk['joints']]; M = np.linalg.inv(g.acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)[names.index('Head')]); P = (P - M[:3, 3]) / M[0, 0]
    tri = U[I]; i = np.unique(I[((tri[..., 0] < .5) & (tri[..., 1] > .5)).all(1)]); uv = np.c_[U[i, 0] * 2, 2 - U[i, 1] * 2]; T = H.T[H.skin].ravel(); d, k = cKDTree(H.UV[H.skin].reshape(-1, 2)).query(uv); ok = d < .001; got = np.zeros_like(v); n = np.zeros(len(v)); np.add.at(got, T[k[ok]], P[i][ok] - v[T[k[ok]]]); np.add.at(n, T[k[ok]], 1); has = n > 0; off = np.zeros_like(v); off[has] = got[has] / n[has][:, None]; far = np.linalg.norm(off, axis=1); print('fits the body: moved', int((far > .002).sum()), 'of', int(has.sum()), 'most', far.max().round(3)); near = far < .0025; off[near] = 0
    d, k = cKDTree(v[has]).query(v); w = (~has) & (H.G['skin_exterior'] > .5) & (d < .01); off[w] = off[has][k[w]]; return v + off, off
def main(at, vis, out, body=None, who_is='dante'):
    look = LOOKS[who_is]
    H = F.Head(at + '/hawk-head.npz'); z = dict(np.load(vis)); z.setdefault('v', H.D['vertices']); G, T = H.G, H.T; v0 = z['v']; J1 = H.J[1]; low = G['lower_teeth_and_gums'] > .5; v0 = v0.copy(); v0[G['tongue'] > .5] += [0, -.0042, -.0035]; v0[low] += [0, -.0012, -.0004]; turn = np.array([-1, 1, -1]); place = lambda q: (q - J1) * SIZE * turn + AT; lev, upper = rings(H); N = len(z['col'])
    uv = H.UV[H.skin].copy(); uv[..., 1] = 1 - uv[..., 1]; X, who, _ = F.raster(uv * N, N, N, v0[T[H.skin]]); z['hair'] = np.maximum(z['hair'], S(X[..., 1], .366, .377) * (X[..., 2] > -.02)); H.col = scalp(H, z) if look['beard'] else z['col']; dark = np.clip((.36 - nd.gaussian_filter(z['col'].mean(-1), 2)) / .1, 0, 1)
    H.brow = dark * (X[..., 1] > .311) * (X[..., 1] < .345) * (np.abs(X[..., 0]) < .06) * (X[..., 2] > .06); H.crop = np.clip(z['hair'], 0, 1) * (X[..., 2] > .0) * (X[..., 1] > .30) * (who >= 0)
    if look['beard']: shirt = (S(.05 - np.ptp(nd.gaussian_filter(z['col'], (3, 3, 0)), -1), 0, .02) * (1 - S(X[..., 1], .13, .15)))[..., None]; H.col = H.col * (1 - shirt * np.array([.84, .87, .89], np.float32))   # the picture's grey shirt is dark wool under his armour
    H.col, H.beard = beard(H, X, H.col, z['rough']) if look['beard'] else (H.col, None); col, rough, lid = lids(H, X, H.col, z['rough'].copy(), lev, upper, look.get('blood', 1.)); flat = np.array([.5, .5, 1.]); z['n'] = z['n'] + (flat - z['n']) * (lid * .75)[..., None]; n0 = H.normals(v0)
    if body:   # the shade of hood and collar, as it was baked on the body
        im = np.asarray(Glb(body).image(Glb(body).g['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']).convert('RGB'), np.float32) / 255; h = im.shape[0] // 2; im = np.asarray(Image.fromarray((im[h:, :h] * 255).astype(np.uint8)).resize((N, N)), np.float32).mean(-1) / 255; was = (z['col'] * .93 * (1 - .62 * z['hair'][..., None])).mean(-1); f = nd.gaussian_filter; ao = np.clip(f(im, 12) / np.maximum(f(was, 12), .02), .3, 1); eye = 1 - S(np.hypot((X[..., 0].__abs__() - .031) / .024, (X[..., 1] - .305) / .014), .8, 1.3); ao = ao * (1 - eye) + np.maximum(ao, .92) * eye; print('shade', ao.min(), np.median(ao[who >= 0]))
    else: ao = np.ones((N, N), np.float32)
    o = Out(); shapes = {k: sum(H.O[b] for b in p) for k, p in CONTROLS.items()}; full = v0; pv = place(v0); pv, off = fitted(pv, H, body) if body else (pv, 0); weight = np.clip(((pv[:, 1] + .055) / .07), 0, 1); hold = np.ones(len(v0)) if body is None else 1 - S(np.linalg.norm(off, axis=1), .002, .012); D = {k: (q * SIZE * turn * hold[:, None]).astype(np.float32) for k, q in shapes.items()}
    o.g['textures'] = []; base = o.png(col, 'base'); orm = o.png(np.dstack([ao, rough, np.zeros_like(rough)]), 'orm'); nor = o.png(z['n'], 'normal'); iris = o.png(F.eye(1024, **look.get('eye', {})), 'eye')
    o.g['materials'] = [{'name': 'skin', 'pbrMetallicRoughness': {'baseColorTexture': base, 'metallicRoughnessTexture': orm, 'metallicFactor': 0}, 'occlusionTexture': orm, 'normalTexture': nor}, {'name': 'mouth', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .4}}, {'name': 'eyes', 'pbrMetallicRoughness': {'baseColorTexture': iris, 'metallicFactor': 0, 'roughnessFactor': .1}}, {'name': 'hair', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .6}, 'doubleSided': True}]; o.g['meshes'] = []
    def add(name, mat, vi, idx, extra, nor_of=None, p=None, morph=True, more={}):
        """vi: which of the head's points each corner is."""
        on_ = weight[vi] if p is None else np.clip((p[:, 1] + .055) / .07, 0, 1); p = pv[vi] if p is None else p; a = {'POSITION': o.acc(p.astype(np.float32), 'VEC3', 34962, True), 'NORMAL': o.acc(nor_of(pv)[vi].astype(np.float32) if nor_of else extra.pop('n'), 'VEC3', 34962), '_NECK': o.acc((1 - on_).astype(np.float32)[:, None], 'SCALAR', 34962)}
        for k, q in extra.items(): a[k] = o.acc(q, {2: 'VEC2', 3: 'VEC3'}[q.shape[1]], 34962)
        pr = {'attributes': a, 'indices': o.acc(idx.astype(np.uint32).ravel()[:, None], 'SCALAR', 34963), 'material': mat}; mesh = {'name': name, 'primitives': [pr]}
        if morph:
            n = nor_of(pv) if nor_of else None; pr['targets'] = []
            for k, d in D.items(): t = {'POSITION': o.acc(d[vi] + more.get(k, 0), 'VEC3', 34962, True)}; t.update({'NORMAL': o.acc((nor_of(pv + d) - n)[vi].astype(np.float32), 'VEC3', 34962)} if nor_of else {}); pr['targets'].append(t)
            mesh['weights'] = [0] * len(D); mesh['extras'] = {'targetNames': list(D)}
        o.g['meshes'].append(mesh); o.g['nodes'].append({'name': name, 'mesh': len(o.g['meshes']) - 1}); o.g['scenes'][0]['nodes'].append(len(o.g['nodes']) - 1); print(name, len(vi), 'corners', len(idx), 'triangles')
    def cut(tri, uv=None):
        key = tri.reshape(-1, 1).astype(np.float64) if uv is None else np.c_[tri.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 8192)]; _, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); return tri.ravel()[i], inv.reshape(-1, 3), None if uv is None else uv.reshape(-1, 2)[i]
    on = H.skin & (v0[T][..., 1].min(1) > .064) & ~(G['mouth_sock'] > .5)[T].any(1); V, I, U = cut(T[on], H.UV[on]); U = np.c_[U[:, 0], 1 - U[:, 1]]; st = T[H.skin]; add('skin', 0, V, I, {'TEXCOORD_0': U.astype(np.float32), '_WET': S(lev[V], 2.9, 2.2).astype(np.float32)[:, None].repeat(2, 1)}, lambda p: normals(p, st))
    kind = {k: G[k] > .5 for k in ('teeth', 'gums', 'tongue', 'mouth_sock')}; m = np.zeros(len(T), bool)
    for k in kind.values(): m |= k[T].any(1)
    c0 = v0[T].mean(1); inside = ~H.skin & ~m & (G['skin'] > .5)[T].all(1) & (c0[:, 1] > .243) & (np.abs(c0[:, 0]) < .022) & (c0[:, 2] > .08); nose = np.zeros(len(v0), bool); nose[T[inside]] = 1; m |= inside; print('nostrils', int(inside.sum()))
    V, I, _ = cut(T[m]); c = np.tile([.20, .055, .050], (len(v0), 1)); c[nose] = [.045, .014, .011]; c[kind['gums']] = [.33, .10, .09]; c[kind['tongue']] = [.21, .058, .054]; tooth = kind['teeth']; back = np.clip((v0[tooth, 2].max() - v0[tooth, 2]) / .04, 0, 1); c[tooth] = np.array([.52, .465, .385]) * (1 - .7 * back)[:, None]; mt = T[m]; add('mouth', 1, V, I, {'COLOR_0': c[V].astype(np.float32)}, lambda p: normals(p, mt))
    t, uv = F.balls(H, v0); V, I, U = cut(t, uv); left = (G['left_eye'] > .5)[V]; add('eyes', 2, V, I, {'TEXCOORD_0': np.c_[U[:, 0], 1 - U[:, 1]].astype(np.float32), '_LEFT': left.astype(np.float32)[:, None].repeat(2, 1)}, lambda p: normals(p, t), morph=False)
    P, R, C, fall = hairs(H, v0, n0, lev, upper, look=look); more = {}
    for i, k, l in fall: more.setdefault(k, np.zeros((len(R), 3), np.float32))[i] = np.array([0, -1.25, -.12]) * l * SIZE * turn * np.array([1, 1, 1])   # shut, the lashes hang
    add('hair', 3, R, np.arange(len(R)).reshape(-1, 3), {'n': (n0[R] * turn).astype(np.float32), 'COLOR_0': C}, p=place(P) + (off[R] if body else 0), more=more)
    if 'crown' in look:
        import crown; 
        for name, (P, Q, C, I) in getattr(crown, look['crown'])(H, v0, n0).items(): add(name, 3, np.zeros(len(P), int), I, {'n': (Q * turn).astype(np.float32), 'COLOR_0': C.astype(np.float32)}, p=place(P), morph=False)
    o.g['nodes'] += [{'name': n, 'translation': place(H.J[j]).tolist()} for n, j in (('EyeL', 2), ('EyeR', 3))]; o.g['scenes'][0]['nodes'] += [len(o.g['nodes']) - 2, len(o.g['nodes']) - 1]; o.save(out)
if __name__ == '__main__':
    a = sys.argv[1:]; who = a.pop(a.index('--as') + 1) if '--as' in a else 'dante'; main(*[q for q in a if q != '--as'], who_is=who)
