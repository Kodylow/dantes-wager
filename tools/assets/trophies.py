"""What each of Dante's armour sets carries on its left side, for sets.py: the wolf's head, the horn, the tail, the wings, the horn at the hip, the nine rings. Each is a grown figure (.npz), or a picture cut out of its ground, or drawn here; it is thinned, given one half of a square of the body's picture, and hung on one bone."""
import os, bpy, numpy as np, hawk as H
from PIL import Image
from scipy import ndimage as N
from hawk import G, TILE, ease
def turn(*steps):
    """steps: (axis, degrees), one after another."""
    M = np.eye(3)
    for ax, d in steps: c, s = np.cos(np.radians(d)), np.sin(np.radians(d)); a, b = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[ax]; R = np.eye(3); R[a, a] = R[b, b] = c; R[a, b] = -s; R[b, a] = s; M = R @ M
    return M
# He faces -y and his left is +x. root: the point of the piece, in its own frame, that sits at `at`. size: metres for one of its units.
WHAT = {
    'hound': dict(file='hound-wolf-512.npz', size=.36, root=(-.18, 0, -.25), way=(('z', -62), ('x', -6)), at=(.225, .045, 1.455), bone='LeftShoulder', tris=9000, light=3.0, lift=.016, metal=0., rough=.62),
    'labyrinth': dict(file='labyrinth-horn-1.npz', size=.40, flip=True, root=(-.10, 0, -.45), way=(('y', 14), ('z', -20)), at=(.215, .0, 1.455), bone='LeftShoulder', tris=2600, light=.9),
    'weaver': dict(file='weaver-tail-1.npz', size=.90, root=(-.10, 0, -.46), way=(('z', 78), ('y', 13)), at=(.105, .165, 1.06), bone='Chest', tris=6500, light=1.35),
    'tower': dict(file='tower-horn-1.npz', size=.42, root=(.12, 0, .40), way=(('z', 90), ('x', 10)), at=(-.235, .03, .985), bone='Hips', tris=2600, light=1., dye=(.62, .40, .24), metal=.7),
    'messenger': dict(picture='messenger-wing-s1.png', size=1.02, root=(.07, .36), way=(('z', 34), ('y', 4)), at=(.085, .165, 1.36), bone='Chest', metal=.92, rough=.34, light=.95),
    'claws': dict(picture='claws-wing-s1.png', size=.98, root=(.03, .42), way=(('z', 34), ('y', 4)), at=(.085, .175, 1.33), bone='Chest', metal=.0, rough=.62, light=1.25),
    'stars': dict(rings=9, size=.092, at=(.245, .015, 1.468), bone='LeftShoulder', metal=1., rough=.30),
}
def shaped(w, path):
    v, f, a = H.figure(path); a = a.copy(); a[:, :3] = np.clip(a[:, :3] * w.get('dye', (1, 1, 1)) * w['light'] + w.get('lift', 0), 0, 1)
    if 'metal' in w: a[:, 3] = w['metal']; a[:, 4] = w.get('rough', .38)
    if w.get('flip'): v = v * [-1, 1, 1]; f = f[:, ::-1]
    v = (v - w['root']) * w['size']; hi = H.mesh(v, f, a, 'trophy'); low = G.thinned(hi, .0028, w['tris'], 0, .02); H.patched(low); G.charted(low); got = G.laid(hi, low, .010); ao = G.aired(low); bpy.data.objects.remove(hi)
    return low, got['coat'] * (.45 + .55 * ao)[..., None], np.clip(got['feel'][..., 1], .2, 1), got['feel'][..., 0], got['n']
def cut(w, path):
    """A wing: two sheets with the outline of its picture, thicker along the bone and bowed as a wing is."""
    I = np.asarray(Image.open(path).convert('RGBA'), np.float32) / 255; al = I[..., 3]; ys, xs = np.nonzero(al > .5); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; I, al = I[y0:y1, x0:x1], al[y0:y1, x0:x1]; h, wd = al.shape
    n = 170; m = max(12, round(n * wd / h)); on = N.zoom(N.gaussian_filter(al, 2), (n / h, m / wd), order=1)[:n, :m] > .5; lab, k = N.label(on); on = lab == 1 + np.argmax(N.sum(on, lab, range(1, k + 1))); pad = np.pad(on, 1); quad = pad[:-1, :-1] & pad[1:, :-1] & pad[:-1, 1:] & pad[1:, 1:]; thick = np.pad(N.distance_transform_edt(on), 1); lum = np.pad(N.zoom(N.gaussian_filter(I[..., :3].mean(-1), 6), (n / h, m / wd), order=1)[:n, :m], 1)
    R, C = pad.shape; r, c = np.mgrid[0:R, 0:C]; u, z = (c - .5) / m, 1 - (r - .5) / n; X = u * wd / h; E = {}
    for y, x in zip(*np.nonzero(quad)):   # its outline without the steps of the grid
        for p, s in (((y, x), (y + 1, x)), ((y + 1, x), (y + 1, x + 1)), ((y + 1, x + 1), (y, x + 1)), ((y, x + 1), (y, x))): E[(p, s)] = 1
    on_ = {p: [] for p, s in E if (s, p) not in E}
    for p, s in E:
        if (s, p) not in E: on_[p].append(s); on_.setdefault(s, []).append(p)
    ed = np.array(list(on_)); ix = {tuple(p): i for i, p in enumerate(ed.tolist())}; nb = [[ix[q] for q in on_[tuple(p)]] for p in ed.tolist()]; q = np.stack([X[tuple(ed.T)], z[tuple(ed.T)]], 1)
    for _ in range(6): q = .4 * q + .6 * np.array([q[n].mean(0) for n in nb])
    X[tuple(ed.T)], z[tuple(ed.T)] = q.T; u = X * h / wd; bow = -.10 * (X - .02) ** 2 / .16 - .03 * np.cos(z * np.pi); T = (.0022 + .0035 * np.minimum(1, thick / 5) + .010 * (lum - lum[pad].mean()) * np.minimum(1, thick / 4)); T[tuple(ed.T)] = .0012; P = lambda s: np.stack([X, bow + s * T, z], -1).reshape(-1, 3); i = np.arange(R * C).reshape(R, C); q = quad; a, b, d, e = i[:-1, :-1][q], i[:-1, 1:][q], i[1:, 1:][q], i[1:, :-1][q]
    front = np.concatenate([np.stack([a, e, d], 1), np.stack([a, d, b], 1)]); back = front[:, ::-1] + R * C; E = {}   # the front faces -y
    for t in front.tolist():
        for p, s in zip(t, t[1:] + t[:1]): E[(p, s)] = 1
    rim = [(p, s) for p, s in E if (s, p) not in E]; o = R * C; side = np.array([t for p, s in rim for t in ((s, p, p + o), (s, p + o, s + o))]); v = np.concatenate([P(-1), P(1)]); f = np.concatenate([front, back, side]); uv = np.stack([np.clip(u, .003, .997), np.clip(z, .003, .997)], -1).reshape(-1, 2); uv = np.concatenate([uv, uv]); used, inv = np.unique(f, return_inverse=True); f = inv.reshape(-1, 3); v, uv = v[used], uv[used]
    # flat inner squares need no points of their own
    low = bpy.data.meshes.new('wing'); low.from_pydata(((v - [w['root'][0] * wd / h, 0, 1 - w['root'][1]]) * w['size']).tolist(), [], f.tolist()); lay = low.uv_layers.new(name='UVMap'); lay.data.foreach_set('uv', uv[f.ravel()].astype(np.float32).ravel()); low.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); low = bpy.data.objects.new('wing', low); bpy.context.scene.collection.objects.link(low); import mathutils
    t = low.modifiers.new('thin', 'DECIMATE'); t.ratio = min(1, 7000 / len(f)); t.use_collapse_triangulate = True; H.K.settle(low)
    im = N.distance_transform_edt(al < .6, return_distances=False, return_indices=True); rgb = I[..., :3][im[0], im[1]]; rgb = np.asarray(Image.fromarray((rgb * 255).astype(np.uint8)).resize((TILE, TILE), Image.LANCZOS), np.float32) / 255; lin = np.where(rgb < .04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4); g = rgb.mean(-1); d = g - N.gaussian_filter(g, 14); gy, gx = np.gradient(N.gaussian_filter(d, 1.2)); nm = np.stack([-gx * 7, gy * 7, np.ones_like(g)], -1); nm /= np.linalg.norm(nm, axis=-1, keepdims=True)
    return low, np.clip(lin * w['light'], 0, 1), np.clip(w['rough'] - .5 * d, .18, .95), np.full((TILE, TILE), w['metal'], np.float32), nm * .5 + .5
def rings(w):
    """Nine heavens, one within another, each tilted from the last by a ninth of a half turn; at the middle, the point they turn about (Par. XXVIII 16)."""
    V, F, U = [], [], []; n = 0; A, B = 48, 7
    for k in range(w['rings']):
        R, r = 1 - k * .085, .036 if k in (0, 8) else .024; a, b = np.meshgrid(np.arange(A) / A * 2 * np.pi, np.arange(B) / B * 2 * np.pi, indexing='ij'); p = np.stack([(R + r * np.cos(b)) * np.cos(a), (R + r * np.cos(b)) * np.sin(a), r * 1.6 * np.sin(b)], -1).reshape(-1, 3) @ turn(('x', 20 * k), ('z', 20 * k)).T; i = np.arange(A * B).reshape(A, B); j = np.roll(i, -1, 0); q, s = np.roll(i, -1, 1), np.roll(j, -1, 1); V.append(p); F.append(np.concatenate([np.stack([i, j, s], -1).reshape(-1, 3), np.stack([i, s, q], -1).reshape(-1, 3)]) + n); U.append(np.stack([a / 2 / np.pi, (b / 2 / np.pi + k) / 10], -1).reshape(-1, 2)); n += A * B
    a, b = np.meshgrid(np.linspace(0, 2 * np.pi, 14, endpoint=False), np.linspace(.01, np.pi - .01, 9), indexing='ij'); p = .15 * np.stack([np.cos(a) * np.sin(b), np.sin(a) * np.sin(b), np.cos(b)], -1).reshape(-1, 3); i = np.arange(14 * 9).reshape(14, 9); j = np.roll(i, -1, 0); F.append(np.concatenate([np.stack([i[:, :-1], i[:, 1:], j[:, 1:]], -1).reshape(-1, 3), np.stack([i[:, :-1], j[:, 1:], j[:, :-1]], -1).reshape(-1, 3)]) + n); V.append(p); U.append(np.stack([a / 2 / np.pi, .92 + b / np.pi * .06], -1).reshape(-1, 2))
    V, F, U = np.concatenate(V) * w['size'], np.concatenate(F), np.concatenate(U); me = bpy.data.meshes.new('rings'); me.from_pydata(V.tolist(), [], F.tolist()); me.uv_layers.new(name='UVMap').data.foreach_set('uv', U[F.ravel()].astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); o = bpy.data.objects.new('rings', me); bpy.context.scene.collection.objects.link(o)
    q = H.K.cloud(35, (60, 1), (12, .6), (2.5, .4)) if hasattr(H.K, 'cloud') else np.zeros((TILE, TILE)); base = np.array([.72, .50, .19]) * (1 + .16 * q)[..., None]; base[int(TILE * .02):int(TILE * .085)] = (.95, .86, .60); return o, np.clip(base, 0, 1), np.clip(w['rough'] + .10 * q, .15, .8), np.full((TILE, TILE), 1., np.float32), np.zeros((TILE, TILE, 3), np.float32) + (.5, .5, 1)
def trophy(name, at):
    """The piece where it hangs, with its picture coordinates in the left half of a square, and that square's maps: colour, roughness, metal, relief."""
    w = WHAT.get(name)
    if not w: return None
    o, *m = rings(w) if 'rings' in w else cut(w, f"{at}/{w['picture']}") if 'picture' in w else shaped(w, f"{at}/{w['file']}"); me = o.data; v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3) @ turn(*w.get('way', ())).T + w['at']; me.vertices.foreach_set('co', v.astype(np.float32).ravel()); me.update()
    uv = np.empty(len(me.loops) * 2, np.float32); lay = me.uv_layers[0]; lay.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); uv[:, 0] = np.clip(uv[:, 0], 0, 1) * .5; lay.data.foreach_set('uv', uv.ravel()); half = lambda q: ((q[:, ::2] + q[:, 1::2]) / 2).astype(np.float32)
    print('trophy', name, len(me.polygons), v.min(0).round(2), v.max(0).round(2), flush=True); bone = w['bone']; return o, [half(np.asarray(q, np.float32)) for q in m], lambda p, names: np.eye(len(names), dtype=np.float32)[np.full(len(p), names.index(bone))]
