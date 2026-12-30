"""python3 gear.py <figure.npz> spear|hook|sword <out.glb>
Iron of Dante's that was grown from pictures of ours: laid out in the hand's own space, thinned, with its own maps. spear: the head alone, from z -1.2 to the point at -1.6. hook: origin at its eye, the point of it forwards along +Z, as the chain runs."""
import os, sys; os.environ.setdefault('TILE', '1024')
import numpy as np, bpy
import grown as G
from body import arrays
from glb import Out
from head import get
TILE = G.TILE
def lay(v, what):
    """Grown standing on its foot or hanging from its eye: turned to game axes, x to the side, y up, z back."""
    if what == 'spear': lo, hi = v[:, 2].min(), v[:, 2].max(); ring = lo + .165 * (hi - lo); k = .40 / (hi - ring); return np.stack([v[:, 0] * k, v[:, 1] * k, -1.2 - (v[:, 2] - ring) * k], 1)
    if what == 'sword': k = .30; x = v[:, 0]; x = np.sign(x) * (np.abs(x) + np.maximum(np.abs(x) - .065, 0) * .38); return np.stack([x * k, v[:, 1] * k, .02 + (v[:, 2] - .125) * k], 1)
    hi, lo = v[:, 2].max(), v[:, 2].min(); k = .42 / (hi - lo); return np.stack([v[:, 1] * k, v[:, 0] * k, (hi - v[:, 2]) * k - .012], 1)
GUARD, TIP = -.050, -.832
WORDS = "LASCIATE OGNE SPERANZA VOI CH'INTRATE", "L'AMOR CHE MOVE IL SOLE E L'ALTRE STELLE"   # Inferno III 9 for those who face it, Paradiso XXXIII 145 on the side he sees himself
def forged():
    """The blade: a real section, one long hollow down two thirds of it, a honed edge, and in the hollow the line over Hell's gate, let in with brass. On the other side is the last line of the poem."""
    from scipy import ndimage as N; from PIL import Image, ImageDraw, ImageFont
    H = .30; S = np.array([-1, -.88, -.6, -.30, -.22, 0, .22, .30, .6, .88, 1]); t = np.concatenate([np.linspace(0, .86, 26), .86 + .14 * np.sin(np.linspace(0, np.pi / 2, 12)[1:])]); half = int(np.abs(t - .5).argmin()); tip = np.clip((t - .78) / .22, 0, 1); w = (.0275 - .0095 * t) * np.sqrt(np.clip(1 - tip ** 1.7, 0, 1)); w[-1] = .0002; T = (.0030 - .0013 * t) * (1 - .5 * tip); hollow = np.clip((.66 - t) / .06, 0, 1); z = GUARD + (TIP - GUARD) * t
    top = T[:, None] * (1 - .93 * np.abs(S)[None] ** 2.0) - (.55 * T * hollow)[:, None] * np.clip((H - np.abs(S)) / .08, 0, 1)[None]; V, U, F, E = [], [], [], []
    for side in (1, -1):
        for part, rows in enumerate((range(0, half + 1), range(half, len(t)))):
            strip = (0 if side > 0 else 2) + part; rows = list(rows); base = len(V); a, b = t[rows[0]], t[rows[-1]]
            for i in rows:
                for j, s in enumerate(S): V.append((s * w[i], side * top[i, j], z[i])); U.append(((.004 + .992 * (t[i] - a) / (b - a)), (strip + .5 + .47 * s * side) / 8))
            n = len(S)
            for r in range(len(rows) - 1):
                for j in range(n - 1): q = base + r * n + j; F += [(q, q + 1, q + n + 1), (q, q + n + 1, q + n)] if side < 0 else [(q, q + n + 1, q + 1), (q, q + n, q + n + 1)]
    V, F = np.array(V), np.array(F); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    if (fn[:, 1] * np.where(V[F].mean(1)[:, 1] > 0, 1, -1)).sum() < 0: F = F[:, ::-1]; fn = -fn
    key = np.unique(np.round(V * [1, 1, 1] + np.array([0, 0, 0]), 6), axis=0, return_inverse=True)[1].reshape(-1); nn = np.zeros((key.max() + 1, 3)); front = V[F].mean(1)[:, 1] > 0; nn2 = nn.copy()
    for c in range(3): np.add.at(nn, F[front][:, c] * 0 + key[F[front][:, c]], fn[front]); np.add.at(nn2, key[F[~front][:, c]], fn[~front])   # the edge is an edge: the two faces keep their own light
    up = np.repeat(np.arange(len(V)) < len(V) // 2, 1); nrm = np.where(up[:, None], nn[key], nn2[key]); nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12); rs = np.random.default_rng(8); maps = [[], [], [], []]
    for side in (0, 1):
        L, B = 4096, 256; m = Image.new('L', (L * 2, B * 2)); d = ImageDraw.Draw(m); font = ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf', 124); x = 520
        d.line([(x - 130, 256), (x - 50, 256)], fill=255, width=13); d.line([(x - 90, 216), (x - 90, 296)], fill=255, width=13)
        for c in WORDS[side]: d.text((x, 256), c, font=font, fill=255, anchor='lm'); x += d.textlength(c, font=font) * 1.12 + 10
        d.line([(x + 40, 256), (x + 120, 256)], fill=255, width=13); d.line([(x + 80, 216), (x + 80, 296)], fill=255, width=13); inlay = np.asarray(m.resize((L, B), Image.LANCZOS), np.float32) / 255
        if side: inlay = inlay   # both read from the hilt towards the point
        cl = lambda a, b, k: (lambda q: (q - q.mean()) / q.std())(N.gaussian_filter(rs.random((B, L)).astype(np.float32), (a, b))) * k; s = (np.arange(B) + .5) / B * 2 - 1; s = np.abs(s / .94)[:, None]; along = np.linspace(0, 1, L)[None]; deep = np.clip((H - s) / .08, 0, 1) * np.clip((.66 - along) / .06, 0, 1); edge = np.clip((s - .86 + cl(3, 30, .02)) / .05, 0, 1); grind = cl(.6, 60, 1); fine = cl(1.2, 9, 1); old = np.clip(cl(10, 26, .22) + cl(3, 5, .22) + cl(1, 1.6, .12) - .42, 0, .7) * (1 - edge); gone = np.clip(cl(3, 4, .5) - .55, 0, 1); gold = inlay * (1 - gone)
        steel = .53 + .016 * grind + .010 * fine + .16 * edge - .14 * deep - .16 * old; c = np.stack([steel, steel * 1.005, steel * 1.02], -1) * (1 - .10 * old[..., None] * [0, 1, 2]); rim = np.clip(N.gaussian_filter(inlay, 2.2) * 1.8, 0, 1) * (1 - inlay); c = c * (1 - .75 * rim[..., None]); c = c * (1 - gold[..., None]) + np.array([.80, .56, .24]) * (.9 + .06 * grind[..., None]) * gold[..., None]; r = np.clip(.30 + .035 * grind + .03 * fine - .10 * edge + .14 * deep + .30 * old - .10 * gold, .14, .8); h = grind * .05 + fine * .03 - rim * 1.2 + gold * .4 - old * .3; h = N.gaussian_filter(h, .6); nm = np.dstack([.5 - np.gradient(h, axis=1) * .5, .5 + np.gradient(h, axis=0) * .5, np.ones((B, L))])
        # the canvas runs from one edge to the other; the middle of each strip is the middle of the blade
        for q, im in enumerate((np.clip(c, 0, 1), r, np.clip(1 - .35 * old, 0, 1), nm)): cut = int(round(t[half] * L)); maps[q] += [np.stack([np.asarray(Image.fromarray(k.astype(np.float32)).resize((2048, 256), Image.BICUBIC)) for k in np.moveaxis(np.atleast_3d(part), -1, 0)], -1).squeeze() for part in (im[:, :cut], im[:, cut:])]
    return V, nrm, np.array(U), F, [np.concatenate(q, 0) for q in maps]
def gear(path, what, out, tris=2900):
    bpy.ops.wm.read_factory_settings(use_empty=True); import hawk as K, fast_simplification as fs; v, f, a = K.figure(path)
    if what == 'sword': v = v.copy(); on = (v[:, 2] < -.128) & (np.abs(v[:, 0]) < .092); v[on, 2] = -.128 + (v[on, 2] + .128) * .02   # the stump of its own blade is pushed up into the guard. Cutting it off would open the hilt, and an open thing is given an inside
    p = lay(v, what).astype(np.float32)
    if np.linalg.det(np.linalg.lstsq(v - v.mean(0), p - p.mean(0), rcond=None)[0]) < 0: f = f[:, ::-1]
    grew = K.mesh(p, f, a, 'raw'); high = G.sealed(grew, .0011, .003); G.dressed(high, grew, .0011); G.ironed(high, 8); hv = get(high.data.vertices, 'co'); hf = np.empty(len(high.data.loops), np.int32); high.data.loops.foreach_get('vertex_index', hf); w, g = fs.simplify(hv, hf.reshape(-1, 3), target_count=5200 if what == 'sword' else tris, agg=4)
    low = bpy.data.objects.new('gear', bpy.data.meshes.new('gear')); low.data.from_pydata(w.tolist(), [], g.tolist()); low.data.validate(); bpy.context.scene.collection.objects.link(low); low.data.polygons.foreach_set('use_smooth', np.ones(len(low.data.polygons), bool)); G.charted(low); got = G.laid(high, low, .005, G.polished(high, .008)); ao = G.aired(low); col, rough, metal, nm = G.worn(np.clip(got['coat'], 0, 1), np.clip(got['feel'][..., 1] * .8 + .16, .28, .95), got['feel'][..., 0], got['n'], ao, got['P'] * 3, .12 if what == 'sword' else .5, 0, .1); col = np.clip(col * (.5 + .5 * ao)[..., None] * 1.35, 0, 1)
    me, co, vi, nr, uv, tr = arrays(low); key = np.round(np.concatenate([vi[:, None], nr * 50, uv * 8192], 1)).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); o = Out(); u = uv[first]
    tri = inv[tr].reshape(-1); pos, nor, uu = co[vi[first]], nr[first], np.stack([u[:, 0], 1 - u[:, 1]], 1)
    if what == 'sword':   # hilt below on the left, the blade's four strips above
        big = lambda a, w: np.concatenate([w, np.concatenate([a, np.broadcast_to(np.array([.03, .02, .015] if a.ndim == 3 and a is col else a.mean((0, 1)), a.dtype), a.shape)], 1)], 0).astype(np.float32); bp, bn, bu, bt, (c2, r2, m2, n2) = forged(); uu = uu * .5 + [0, .5]; tri = np.concatenate([tri, bt.ravel() + len(pos)]); pos, nor, uu = np.concatenate([pos, bp]), np.concatenate([nor, bn]), np.concatenate([uu, bu]); col, rough, metal, nm = big(col, c2), big(rough, r2), big(metal, m2), big(nm, n2)
    o.g['materials'] = [{'name': what, 'pbrMetallicRoughness': {'baseColorTexture': o.png(col, 'base'), 'metallicRoughnessTexture': o.png(np.stack([np.ones_like(rough), rough, metal], -1), 'orm')}, 'normalTexture': o.png(nm, 'normal')}]
    at = {'POSITION': o.acc(pos.astype('f4'), 'VEC3', 34962, True), 'NORMAL': o.acc(nor.astype('f4'), 'VEC3', 34962), 'TEXCOORD_0': o.acc(uu.astype('f4'), 'VEC2', 34962)}; o.g['meshes'] = [{'name': what, 'primitives': [{'attributes': at, 'indices': o.acc(tri.astype('u4'), 'SCALAR', 34963), 'material': 0}]}]; o.g['nodes'] = [{'name': 'Weapon', 'mesh': 0}] + ([{'name': 'Tip', 'translation': [0, 0, TIP]}] if what == 'sword' else []); o.g['scenes'][0]['nodes'] = list(range(len(o.g['nodes']))); o.save(out); print('WROTE', out, len(tri) // 3, 'triangles', pos.min(0).round(3), pos.max(0).round(3))
if __name__ == '__main__': gear(*sys.argv[1:])
