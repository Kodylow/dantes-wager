"""python3 hawk.py <dir> <head dir> <sources> <out.glb>
Dante the Warrior, "the hawk" (Kody's choice of four portraits). He is put together from pieces, each made from our own pictures of it and each with a texture of its own, so that he holds up in close-up: his body in armour (hawk-q2.npz), hood and breastplate as one piece (hood.npz), his real face (visage.py), the poet's laurel, leaf by leaf; gloves, cloak and the rest as in dante.py.
dir holds the grown figures and the cut-out pictures they were grown from: bodyf, bodyb, hoodf, hoodb, hoods.png, and cloth.png for the cloak."""
import os, sys; os.environ.setdefault('TILE', '2048')
import numpy as np, bpy, bmesh, mathutils
from PIL import Image
from scipy import ndimage as N
import bodies as K, grown as G, dante as A, visage as F, bracers as BR, greaves as GR
from head import get
from onto import View, onto
TILE = K.TILE; SIZE = .978; TALL = 1.87 * SIZE
J = K.sides({k: tuple(SIZE * q for q in p) for k, p in {'Hips': (0, .02, .95), 'Spine1': (0, .02, 1.01), 'Spine2': (0, .022, 1.10), 'Chest': (0, .025, 1.19), 'Neck1': (0, .045, 1.50), 'Neck2': (0, .03, 1.56), 'Head': (0, .012, 1.615),
    'LeftShoulder': (.03, .03, 1.455), 'LeftArm': (.212, .04, 1.430), 'LeftForeArm': (.292, .045, 1.195), 'LeftHand': (.402, -.015, .950), 'LeftMiddle1': (.425, -.050, .868), 'LeftLeg': (.10, .025, .90), 'LeftShin': (.155, .025, .50), 'LeftFoot': (.205, .055, .10), 'LeftToeBase': (.262, -.07, .03)}.items()})
FIT = .7264, (.0007, .0109, 1.5182)   # how the hood piece lies on the body at 1.87 m, found by laying their plates on each other
HEAD = dict(size=.985, at=(0, .004, .0))   # his face against the head's joint
ease = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def slim(p):
    """The figure is drawn as broad as a drawing model. This draws in waist and hips and leaves shoulders, arms and height alone."""
    p = np.array(p, np.float64); x, z = p[..., 0], p[..., 2]; k = ease(.30 - np.abs(x), 0, .10) * ease(z, .50, .80) * (1 - ease(z, 1.22, 1.42)); g = .05 + .06 * np.exp(-((z - 1.04) / .13) ** 2); return np.stack([x * (1 - k * g), p[..., 1] * (1 - k * g * .8), z], -1)
def unslim(p):
    q = np.array(p, np.float64)
    for _ in range(12): q = q + (p - slim(q))
    return q.astype(np.float32)
def mesh(v, f, a, name):
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel()); me.loops.add(len(f) * 3); me.loops.foreach_set('vertex_index', f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(len(f), dtype=np.int32) * 3); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.update(calc_edges=True)
    for n, i in (('coat', slice(0, 3)), ('feel', slice(3, 6))): me.attributes.new(n, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[a[:, i], np.ones(len(a))].astype(np.float32).ravel())
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); print(name, len(v), v.min(0).round(3), v.max(0).round(3), flush=True); return o
def kept(v, f, a, on): f = f[on[f].all(1)]; used = np.zeros(len(v), bool); used[f] = True; return v[used], (np.cumsum(used) - 1)[f], a[used]
def figure(path):
    """A grown figure. TRELLIS takes the sheen on red wool for iron: whatever is dyed red is cloth."""
    d = np.load(path); v, f, a = G.coarser(d['v'].astype(np.float32), d['f'], d['a'].astype(np.float32) / 255); red = np.clip((a[:, 0] / (a[:, 1] + .02) - 1.9) / .5, 0, 1) * (a[:, 0] > .05); a[:, 3] *= 1 - red; a[:, 4] += (.95 - a[:, 4]) * red; return v, f, a
def hooded(p):
    """The hood brought close about his skull, its peak lower and its mouth narrower, so that it hides his ears."""
    p = np.array(p, np.float64); H = np.array(J['Head']); t = ease(p[:, 2], 1.485, 1.60) * ease(np.abs(p[:, 0]), .22, .16); p[:, 0] *= 1 - .045 * t; up = p[:, 2] - H[2] - .10; p[:, 2] -= .19 * np.clip(up, 0, 1) * t; return p
CROSS = 1.352, .325   # the sign on his breast: how high its crossing lies, and its size
def plain(p):
    """The breastplate without the lump that the model made of the sign: it is laid on again as gold."""
    x, y, z = p.T; front = (y < -.02) & (np.abs(x) < .125) & (z > 1.13) & (z < 1.445); far = front & (np.abs(x) > .080); X = lambda x, z: np.stack([x * 0 + 1, x ** 2, z, z ** 2, z ** 3, x ** 2 * z, x ** 4], 1); zz = z - 1.3; c = None
    lo = {}; iy = np.round(z[far] / .01).astype(int) * 100 + np.round(x[far] / .01).astype(int); out = np.full(iy.max() - iy.min() + 1, 9.); np.minimum.at(out, iy - iy.min(), y[far]); skin = y[far] < out[iy - iy.min()] + .006; c = np.linalg.lstsq(X(x[far][skin], zz[far][skin]), y[far][skin], rcond=None)[0]; want = X(x, zz) @ c; w = front * ease(np.abs(x), .100, .080) * (np.abs(y - want) < .030) * ease(z, 1.445, 1.425) * ease(z, 1.135, 1.150); goal = np.where(y < want + .005, want, np.maximum(y, want + .014)); q = p.copy(); q[:, 1] += (goal - y) * w; return q   # the plate has an inside too, which stays inside
def limb(p, a, b): d = b - a; t = np.clip((p - a) @ d / (d @ d), 0, 1); return a + t[:, None] * d
def evened(high, path, pose):
    """TRELLIS builds smooth steel and leather out of flat patches, and any relief taken from it carries them. The figure with its light evened out (unfacet.py, by the thread that draws our figures) says which way the skin really faces."""
    from scipy.spatial import cKDTree; d = np.load(path); v, f, n = d['v'], d['f'], d['n'].reshape(-1, 3); q = v[f]; q = pose((q * .94 + q.mean(1, keepdims=True) * .06).reshape(-1, 3)); hv, hn = get(high.data.vertices, 'co'), get(high.data.vertices, 'normal'); out = hn.copy(); tree = cKDTree(q)
    for m in np.array_split(np.arange(len(hv)), max(1, len(hv) // 200000)):
        a, j = tree.query(hv[m], 24, workers=-1); w = np.exp(-(a / .0035) ** 2) * np.clip((n[j] * hn[m][:, None]).sum(-1) - .25, 0, 1); t = (n[j] * w[..., None]).sum(1); l = np.linalg.norm(t, axis=1, keepdims=True); out[m] = np.where(l > 1e-6, t / np.maximum(l, 1e-9), hn[m])
    return out.astype(np.float32)
def painted(name, high, low, views, cache=None, even=None):
    """The thin skin's four maps: relief and feel from the fine skin, colour from the pictures."""
    if cache and os.path.exists(cache): z = dict(np.load(cache)); return [z.pop(f'm{i}') for i in range(5)], z
    got = G.laid(high, low, .009, even() if even else G.polished(high, .012, 10, 20)); got['ao'] = G.aired(low); col = onto(got['coat'], unslim(got['P']), got['nw'], views()); feel, ao = got['feel'], got['ao']; iron = feel[..., 0] > .35
    out = G.worn(np.clip(col, 0, 1), np.where(iron, np.clip(feel[..., 1] * .6 + .34, .50, 1), np.clip(feel[..., 1] * .5 + .46, .64, 1)), feel[..., 0] * iron, got['n'], ao, got['P'], .22, 0, .12); col, brass = A.neutral(out[0], got['coat'], feel[..., 0]); g = col @ np.array([.3, .59, .11], np.float32); streak = g - N.gaussian_filter(g, 9); rough = np.clip(out[1] - np.where(iron, .8, 1.2) * streak, .40, 1)
    nm = out[3]; k = N.gaussian_filter(iron.astype(np.float32), 2)[..., None] * .15; nm = nm * (1 - k) + np.array([.5, .5, 1], np.float32) * k; m = [col, rough.astype(np.float32), np.maximum(out[2], brass * .95), nm, np.zeros((TILE, TILE), np.float32)]   # the picture already shows the dents: the relief need not say them twice
    if cache: np.savez(cache, **got, **{f'm{i}': q for i, q in enumerate(m)})
    return m, got
def patched(o, sides=16):
    """Pinholes that thinning left are closed."""
    bm = bmesh.new(); bm.from_mesh(o.data); n = len(bm.faces); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=sides); bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update(); print('pinholes closed with', len(bm.faces) - n); bm.to_mesh(o.data); bm.free(); o.data.polygons.foreach_set('use_smooth', np.ones(len(o.data.polygons), bool)); o.data.update()
def apart(o, x=.182, z=1.385):
    """The shoulder's plates and the breastplate are two things. Where thinning ran them together they are cut apart, or a raised arm drags the breast out into blades."""
    patched(o, 40); bm = bmesh.new(); bm.from_mesh(o.data); gone = [f for f in bm.faces if max(v.co.z for v in f.verts) < z and len({abs(v.co.x) > x for v in f.verts}) > 1]; bmesh.ops.delete(bm, geom=gone, context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); print('cut apart', len(gone)); bm.to_mesh(o.data); bm.free(); o.data.polygons.foreach_set('use_smooth', np.ones(len(o.data.polygons), bool)); o.data.update()
def bed(b, low, m, ao, tag, light=1.): base = np.clip(m[0] * (.42 + .58 * ao)[..., None] * light, 0, 1); low.data.materials.clear(); b.add(low, b.tile(np.dstack([base, np.ones((TILE, TILE))]).astype(np.float32), m[1].astype(np.float32), m[2].astype(np.float32), m[3].astype(np.float32)), tag=tag); b.signs.append(m[4])
def to_blender(p): return np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)   # the head's frame to Blender's
def within(p, c, hood, gap):
    """Draws in whatever would come through the hood, towards the middle of his head."""
    from scipy.spatial import cKDTree; n = hood - c; far = np.linalg.norm(n, axis=1); tree = cKDTree(n / far[:, None]); d = p - c; l = np.linalg.norm(d, axis=1); a, i = tree.query(d / l[:, None], 12, distance_upper_bound=.05); near = np.where(np.isfinite(a), far[np.minimum(i, len(far) - 1)], 9.).min(1) - gap; return c + d * np.minimum(1, np.maximum(near, .04) / l)[:, None]
def face(b, H, got, hood):
    """His head on its joint. What the hood and collar always hide is left out."""
    v = got['v'].copy(); ear = np.clip(H.G['ears'], 0, 1); v[:, 0] -= np.sign(v[:, 0]) * ear * np.clip(np.abs(v[:, 0]) - .070, 0, 1) * .75; place = lambda q: (to_blender(q) - to_blender(H.J[1])) * HEAD['size'] + np.array(J['Head']) + HEAD['at']; G_ = H.G; on = H.skin & (v[H.T][..., 1].min(1) > .095) & ~(G_['mouth_sock'] > .5)[H.T].any(1); t = H.T[on]; used, inv = np.unique(t, return_inverse=True)
    me = bpy.data.meshes.new('head'); p = place(v[used]); drop = ease(p[:, 2], 1.500, 1.455); c = np.array([0, J['Neck1'][1] - .01]); p[:, :2] = c + (p[:, :2] - c) * (1 - .30 * drop)[:, None]; mid = np.array(J['Head']) + [0, .01, .09]; deep = p[:, 1] > J['Head'][1] - .075; up = p[:, 2] > 1.52; p[deep & up] = within(p[deep & up], mid, hood, .012); me.from_pydata(p.tolist(), [], inv.reshape(-1, 3).tolist()); me.uv_layers.new(name='UVMap').data.foreach_set('uv', H.UV[on].astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(t), bool)); o = bpy.data.objects.new('head', me); bpy.context.scene.collection.objects.link(o)
    ao = np.clip(G.aired(o) * 1.05, 0, 1); col = got['col'] * .93; T_ = got['hair'][..., None]; col = col * (1 - .62 * T_); o.data.materials.clear(); z = J['Head'][2]
    def weigh(p, names): t = np.clip((p[:, 2] - z + .055) / .07, 0, 1); W = np.zeros((len(p), len(names)), np.float32); W[:, names.index('Head')] = t; W[:, names.index('Neck1')] = 1 - t; return W
    b.add(o, b.tile(np.dstack([np.clip(col * (.5 + .5 * ao)[..., None], 0, 1), np.ones((TILE, TILE))]).astype(np.float32), got['rough'], np.zeros((TILE, TILE), np.float32), got['n']), tag='head'); b.parts[-1]['weigh'] = weigh; b.signs.append(np.zeros((TILE, TILE), np.float32))
    t, uv = F.balls(H, v); used, inv = np.unique(t, return_inverse=True); me = bpy.data.meshes.new('eyes'); me.from_pydata(place(v[used]).tolist(), [], inv.reshape(-1, 3).tolist()); me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(t), bool)); e = bpy.data.objects.new('eyes', me); bpy.context.scene.collection.objects.link(e)
    im = np.asarray(Image.fromarray((F.eye(1024) * 255).astype(np.uint8)).resize((TILE, TILE), Image.LANCZOS), np.float32) / 255; one = np.ones((TILE, TILE), np.float32); b.add(e, b.tile(np.dstack([im, one]), one * .07, one * 0, np.dstack([one * .5, one * .5, one])), tag='eyes'); b.parts[-1]['weigh'] = lambda p, names: np.eye(len(names), dtype=np.float32)[np.full(len(p), names.index('Head'))]
    q = place(v[(H.G['skin_exterior'] > .5) & (v[:, 1] > .25)]); return q
def laurel(b, scalp, hood, seed=5):
    """The poet's wreath, slim old bronze, tight on his brow where the hair begins: two boughs that come from behind his ears and meet over the middle, nine sprays of three leaves on each."""
    from scipy.spatial import cKDTree; rs = np.random.default_rng(seed); H = np.array(J['Head']); s = scalp - [0, 0, H[2]]; c = np.array([0, .5 * (s[:, 1].min() + s[:, 1].max()), 0]); s = s - c; look = cKDTree(np.c_[np.arctan2(s[:, 0], -s[:, 1]) * .095, s[:, 2]]); V, F_, U = [], [], []
    def on(th, z, off): d, i = look.query([th * .095, z], 8); r = np.hypot(s[i, 0], s[i, 1]).mean() + off; return np.array([np.sin(th) * r, -np.cos(th) * r, z])
    high = lambda t: .148 - .030 * t ** 1.4   # t 0 over his nose, 1 behind the ear
    def leaf(th, z, way, tilt, l, w, off, bend):
        """way: which way round the head it points. It hugs the skull and lifts at its edges and tip."""
        n, i = 7, len(V)
        for q in range(n + 1):
            t = q / n; a, u = th + way * np.cos(tilt) * l * t / .095, z + np.sin(tilt) * l * t; h = w * np.sin(np.pi * min(1, t * .90 + .10)) ** .75 * (q < n) + .0004; o = off + .0035 + bend * t * t + .0022 * np.sin(np.pi * t)
            for e, up in ((-1, .0036), (0, 0), (1, .0036)): V.append(on(a - way * np.sin(tilt) * e * h / .095, u + np.cos(tilt) * e * h, o + up * h / w)); U.append((.5 + e * .4, t))
        for q in range(n): a = i + q * 3; F_.extend([(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)])
    for k in (1, -1):
        ts = np.linspace(.02, 1, 34); stem = [on(k * t * 2.0, high(t), .0045) for t in ts]
        for p, q in zip(stem[:-1], stem[1:]):
            d = (q - p) / np.linalg.norm(q - p); o = np.array([p[0], p[1], 0]) / np.hypot(*p[:2]); u = np.cross(d, o); i = len(V); [V.extend([x + o * .0022, x + u * .0022, x - o * .0022, x - u * .0022]) for x in (p, q)]; U.extend([(.02, .5)] * 8); F_.extend([(i + e, i + (e + 1) % 4, i + 4 + (e + 1) % 4, i + 4 + e) for e in range(4)])
        for q in range(9):
            t = .10 + q * .105; r = lambda x: x * (1 + .10 * rs.normal())
            for tilt, l, w, off, bend in ((.42, .050, .0090, .002, .006), (-.38, .044, .0082, .003, .005), (.04, .052, .0086, .0065, .009)): leaf(k * t * 2.0, high(t), -k, tilt + .10 * rs.normal(), r(l), r(w), off, r(bend))
    P = within(np.array(V) + c + [0, 0, H[2]], H + [0, .01, .09], hood, .003); me = bpy.data.meshes.new('laurel'); me.from_pydata(P.tolist(), [], F_); uv = me.uv_layers.new(name='UVMap'); [setattr(uv.data[l.index], 'uv', U[l.vertex_index]) for l in me.loops]; mid = c + [0, 0, 0]; [p.flip() for p in me.polygons if (p.center[0] - mid[0]) * p.normal[0] + (p.center[1] - mid[1]) * p.normal[1] < 0]; me.update(); [setattr(p, 'use_smooth', True) for p in me.polygons]; o = bpy.data.objects.new('laurel', me); bpy.context.scene.collection.objects.link(o)
    y, x = np.mgrid[0:TILE, 0:TILE] / TILE; rib = np.exp(-((x - .5) / .022) ** 2); vein = np.clip(np.sin((y * 9 + np.abs(x - .5) * 6) * 2 * np.pi) * 4 - 2.6, 0, 1) * .5; n = K.cloud(5, (60, 1), (16, .7), (4, .5)); edge = np.clip((np.abs(x - .5) - .32) / .07, 0, 1); shine = np.clip(edge * .8 + rib * .7 + (n > 1.1) * .3, 0, 1); rust = np.clip(n * .5 - .25, 0, .7) * (1 - shine); col = np.array([.44, .335, .165]) * (1 + n[..., None] * .10) + shine[..., None] * np.array([.30, .24, .13]); col = col * (1 - rust[..., None]) + np.array([.10, .115, .070]) * rust[..., None]; h = N.gaussian_filter(rib + vein * .5, 3); nm = np.dstack([.5 - np.gradient(h, axis=1) * 9, .5 + np.gradient(h, axis=0) * 9, np.ones_like(x)])
    b.add(o, b.tile(np.dstack([np.clip(col, 0, 1), np.ones_like(x)]).astype(np.float32), np.clip(.42 - shine * .14 + rust * .4, .2, 1).astype(np.float32), np.clip(.92 - rust * .7, 0, 1).astype(np.float32), np.clip(nm, 0, 1).astype(np.float32)), tag='laurel'); b.parts[-1]['weigh'] = lambda p, names: np.eye(len(names), dtype=np.float32)[np.full(len(p), names.index('Head'))]
def tuck(b):
    """The top of the cloak goes in under the mantle."""
    me = b.parts[-1]['ob'].data; p = get(me.vertices, 'co'); t = ease(p[:, 2], 1.31, 1.40); p[:, 1] -= .030 * t; p[:, 0] *= 1 - .16 * t; me.vertices.foreach_set('co', p.astype(np.float32).ravel()); me.update()
# Where the joints of the grown glove lie (across, up), read off its back: knuckle, middle joint, tip
GLOVE = {'Index': ((-.083, .162), (-.090, .285), (-.096, .410)), 'Middle': ((.019, .162), (.023, .305), (.027, .440)), 'Ring': ((.112, .147), (.128, .275), (.142, .410)), 'Pinky': ((.190, .115), (.212, .210), (.232, .310)), 'Thumb': ((-.160, -.060), (-.215, .060), (-.235, .165)), 'Hand': ((.030, -.190),)}
def gloved(b, path):
    """Gloves grown at full size take the place of the old ones, whose joints they are bent to."""
    q = b.parts[-1]; size = .30; d = np.load(path); v = d['v'].astype(np.float32) * size; f = d['f']; a = d['a'].astype(np.float32) / 255; cn = d['n'].reshape(-1, 3); vn = np.zeros_like(v); np.add.at(vn, f.ravel(), cn); vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-9; on = v[:, 2] > -.262 * size; used = on[f].all(1); keep = np.zeros(len(v), bool); keep[f[used]] = True; vn = vn[keep]; v, f, a = kept(v, f, a, on)
    high = mesh(v, f, a, 'glove'); dv, df, da = v, f, a
    for _ in range(2): t = dv[df]; c = da[df]; m = len(df); dv, da = (np.concatenate([q[:, 0], q[:, 1], q[:, 2], (q[:, 0] + q[:, 1]) / 2, (q[:, 1] + q[:, 2]) / 2, (q[:, 2] + q[:, 0]) / 2]) for q in (t, c)); i = np.arange(m)[:, None] + np.arange(6) * m; df = np.concatenate([i[:, [0, 3, 5]], i[:, [3, 1, 4]], i[:, [5, 4, 2]], i[:, [3, 4, 5]]])   # its faces are wider than the cells it is remade in
    dense = mesh(dv, df, da, 'dense'); low = G.thinned(dense, .0016, 7000); bpy.data.objects.remove(dense); patched(low); G.charted(low); got = G.laid(high, low, .006, vn); ao = np.clip(G.aired(low) * 1.05, 0, 1); feel = got['feel']; iron = np.clip((feel[..., 0] - .3) / .3, 0, 1); col = np.clip(got['coat'], 0, 1); g = col @ np.array([.3, .59, .11], np.float32); broad = N.gaussian_filter(g, 60); worn = np.clip((g / np.maximum(broad, .02) - 1) * 1.5, -.5, 1); leath = np.array([.215, .125, .080], np.float32) * (1 + .7 * worn + .14 * K.cloud(22, (4, 1), (12, .6)))[..., None]; col = leath * (1 - iron[..., None]) + np.array([.36, .35, .34], np.float32) * (1 + worn * .4)[..., None] * iron[..., None]; rough = np.where(iron > .5, .42, np.clip(.62 - worn * .18, .4, .85)).astype(np.float32); bpy.data.objects.remove(high)
    at = lambda x, z: np.array([x, (lambda y: (y.min() + y.max()) / 2)(v[(np.hypot(v[:, 0] - x, v[:, 2] - z) < .009), 1]), z]); joint = {k: [at(x * size, min(z, .478) * size) for x, z in p] for k, p in GLOVE.items()}; p0 = get(low.data.vertices, 'co'); names = list(K.NAMES); I = names.index; out = []
    back_ = 1 if np.median(v[(np.abs(v[:, 0]) < .02) & (a[:, 3] > .5), 1]) > joint['Middle'][0][1] else -1   # the studs are on its back
    for s, k in (('Left', 1), ('Right', -1)):
        T = {n: [np.array(J[s + n + i]) for i in '12'] if n != 'Hand' else [np.array(J[s + n])] for n in GLOVE}; X = np.array([joint['Hand'][0]] + [joint[n][0] for n in ('Index', 'Middle', 'Ring', 'Pinky')]); Y = np.array([T['Hand'][0]] + [T[n][0] for n in ('Index', 'Middle', 'Ring', 'Pinky')])
        # a flat hand laid on a flat hand: which way its back faces is known from where the fingers curl to
        across, up = Y[1] - Y[4], Y[2] - Y[0]; up /= np.linalg.norm(up); across -= up * (across @ up); across /= np.linalg.norm(across); face = np.cross(across, up); curl = T['Middle'][1] - T['Middle'][0]; body = np.array([k, 0, 0.]); face *= np.sign(face @ body); B = np.stack([across, face, up], 1); A_ = np.stack([[1, 0, 0], [0, back_, 0], [0, 0, 1.]], 1); R = B @ A_.T; c = X - X.mean(0); w = Y - Y.mean(0); z = np.sqrt((w ** 2).sum() / (c ** 2).sum()); put = lambda p: (p - X.mean(0)) @ R.T * z + Y.mean(0); print(s, 'glove', round(float(z * size), 3), 'fit', np.linalg.norm(put(X) - Y, axis=1).round(3))
        p = put(p0); JG = {s + n + i: put(joint[n][int(i) - 1]) for n in GLOVE if n != 'Hand' for i in '12'}; o = {'Left': 'Right', 'Right': 'Left'}[s]; JG.update({o + n + i: np.array(J[o + n + i]) for n in GLOVE if n != 'Hand' for i in '12'}); JG.update({q_ + h: np.array(J[q_ + h]) for q_ in ('Left', 'Right') for h in ('Hand', 'ForeArm')}); W = A.fingers(p, names, JG); new = p * (1 - sum(W[:, I(s + n + i)] for n in GLOVE if n != 'Hand' for i in '12'))[:, None]
        for n in GLOVE:
            if n == 'Hand': continue
            j1, j2, tip = JG[s + n + '1'], JG[s + n + '2'], put(joint[n][2]); t1, t2 = T[n]; end = t2 - t1; rot = lambda u, w: np.array(mathutils.Vector(u).rotation_difference(mathutils.Vector(w)).to_matrix()); R1 = rot(j2 - j1, end); s1 = np.linalg.norm(end) / np.linalg.norm(j2 - j1); lay = lambda R_, q_, o_, g_, m_: (lambda r_: (r_ + np.outer(r_ @ g_ * (m_ - 1), g_)) @ R_.T)(q_ - o_); u1 = (j2 - j1) / np.linalg.norm(j2 - j1); u2 = (tip - j2) / np.linalg.norm(tip - j2); new += W[:, [I(s + n + '1')]] * (lay(R1, p, j1, u1, s1) + t1) + W[:, [I(s + n + '2')]] * (lay(rot(u2, end), p, j2, u2, 1) + t2)
        out.append(new)
    f_ = np.array([e.vertices for e in low.data.polygons]); uv = get(low.data.uv_layers[0].data, 'uv', 2).reshape(-1, 3, 2); n = len(p0); flip = lambda q_, F_: (np.cross(q_[F_[:, 1]] - q_[F_[:, 0]], q_[F_[:, 2]] - q_[F_[:, 0]]) * (q_[F_].mean(1) - q_.mean(0))).sum() < 0; F2 = []; UV = []
    for i, q_ in enumerate(out): turn = flip(q_, f_); F2.append((f_[:, ::-1] if turn else f_) + i * n); UV.append(uv[:, ::-1] if turn else uv)
    me = bpy.data.meshes.new('gloves'); me.from_pydata(np.concatenate(out).tolist(), [], np.concatenate(F2).tolist()); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.concatenate(UV).astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.update(); ob = bpy.data.objects.new('gloves', me); bpy.context.scene.collection.objects.link(ob); bpy.data.objects.remove(q['ob']); bpy.data.objects.remove(low); q['ob'] = ob
    b.tiles[q['tile']] = (np.dstack([np.clip(col * (.45 + .55 * ao)[..., None], 0, 1), np.ones_like(ao)]).astype(np.float32), rough, iron.astype(np.float32), got['n'].astype(np.float32))
def leather(b):
    """His gloves: oiled dark leather, paler and rougher where it creases, not cloth."""
    i = b.parts[-1]['tile']; base, r, m, n = b.tiles[i]; c = base[..., :3]; g = (c @ np.array([.3, .59, .11], np.float32)); g = g / max(np.median(g[g > .02]), .02) if (g > .02).any() else g; a, d = K.cloud(21, (30, 1), (8, .7), (3, .5)), K.cloud(22, (2, 1), (5, .6)); c = np.array([.135, .085, .058], np.float32) * np.clip(g, .4, 1.7)[..., None] * (1 + .16 * a + .10 * d)[..., None]; h = d * .04; n = n.copy(); n[..., 0] -= np.gradient(h, axis=1) * 2; n[..., 1] += np.gradient(h, axis=0) * 2; b.tiles[i] = (np.dstack([np.clip(c, 0, 1), base[..., 3]]).astype(np.float32), np.clip(.56 + .06 * a + .05 * d, .4, .8).astype(np.float32), m * 0, np.clip(n, 0, 1).astype(np.float32))
def plated(b, path):
    """Steel on the backs of his hands: the plate over the back of a gauntlet that was grown from our picture, laid on the glove. It rides on the hand and leaves the fingers free to close."""
    v, f, a = figure(path); on = (v[:, 2] > -.075) & (v[:, 2] < .205) & (v[:, 0] > -.175) & (v[:, 0] < .088) & (v[:, 1] < .03); v, f, a = kept(v, f, a, on); glove = get(b.parts[-1]['ob'].data.vertices, 'co'); w, m, i, l = (np.array(J['Left' + n]) for n in ('Hand', 'Middle1', 'Index1', 'Pinky1')); d = m - w; long = np.linalg.norm(d); d /= long; t = i - l; t -= d * (t @ d); t /= np.linalg.norm(t); n = np.cross(d, t); n *= np.sign(n[0]); k = long / .235; g = glove[glove[:, 0] > 0] - w; gd, gt, gn = g @ d, g @ t, g @ n
    x, y, z = v[:, 0] * k, -v[:, 1] * k, (v[:, 2] + .035) * k; near = (gd > z.min()) & (gd < z.max()); wide = np.percentile(gt[near], 88) - np.percentile(gt[near], 6); x = (x - (x.min() + x.max()) / 2) * min(1.25, wide * 1.02 / np.ptp(x)) + (np.percentile(gt[near], 88) + np.percentile(gt[near], 6)) / 2; print('hand', long.round(3), 'plate', np.ptp(x).round(3), 'glove', wide.round(3))
    cell = lambda p, q: np.clip(((np.stack([p, q], -1) - [z.min(), x.min()]) / .004).astype(int), 0, 59); skin, metal = np.full((60, 60), -9.), np.full((60, 60), 9.); c = cell(gd, gt); ok = near & (gt > x.min()) & (gt < x.max()); np.maximum.at(skin, (c[ok, 0], c[ok, 1]), gn[ok]); c = cell(z, x); np.minimum.at(metal, (c[:, 0], c[:, 1]), y); both = (skin > -9) & (metal < 9); y = y + np.percentile((skin - metal)[both], 80) + .0012; p = w + d * z[:, None] + t * x[:, None] + n * y[:, None]
    if np.linalg.det(np.stack([t, -n, d])) < 0: f = f[:, ::-1]
    grew = mesh(p.astype(np.float32), f, a, 'plate'); high = G.sealed(grew, .0009, .002); G.dressed(high, grew, .0009); G.ironed(high, 8); low = G.thinned(grew, .0014, 1700); G.charted(low); got = G.laid(high, low, .004, G.polished(high, .006)); ao = G.aired(low); bpy.data.objects.remove(grew); bpy.data.objects.remove(high); metal = np.ones((TILE, TILE), np.float32); out = G.worn(np.clip(got['coat'] * .95, 0, 1), np.clip(got['feel'][..., 1] * .6 + .30, .42, .9), metal, got['n'], ao, got['P'] * 2, .3, 0, .12); col = np.clip(out[0] * (.45 + .55 * ao)[..., None], 0, 1)
    tile = b.tile(np.dstack([col, metal]).astype(np.float32), out[1].astype(np.float32), out[2].astype(np.float32), out[3].astype(np.float32)); me = low.data.copy(); q = get(me.vertices, 'co') * [-1, 1, 1]; me.vertices.foreach_set('co', q.astype(np.float32).ravel()); me.flip_normals(); two = bpy.data.objects.new('plate2', me); bpy.context.scene.collection.objects.link(two)
    def rigid(p, names): W = np.zeros((len(p), len(names)), np.float32); W[np.arange(len(p)), np.where(p[:, 0] > 0, names.index('LeftHand'), names.index('RightHand'))] = 1; return W
    for ob in (low, two): ob.data.materials.clear(); b.add(ob, tile, tag='plate'); b.parts[-1]['weigh'] = rigid
def quilted(size):
    """The padded coat worn under plate, sewn in channels: colour, roughness, metal and relief."""
    y, x = np.mgrid[:size, :size] / size; u, w = (x * 20) % 1, (y * 7 + .5 * (np.floor(x * 20) % 2)) % 1; tall = np.sqrt(np.clip(1 - (2 * u - 1) ** 2, 0, 1)) * (.55 + .45 * np.clip(np.minimum(w, 1 - w) * 7, 0, 1) ** .5); tall = N.gaussian_filter(tall, 1.0, mode='wrap'); n = np.dstack([-np.gradient(tall, axis=1) * size / 55, np.gradient(tall, axis=0) * size / 55, np.ones_like(tall)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    c = np.array([.105, .072, .056]) * (.30 + .70 * tall)[..., None] * (1 + .25 * np.asarray(Image.fromarray(K.cloud(37, (30, 1), (8, .6), (2, .4)).astype(np.float32)).resize((size, size))))[..., None]; return c.astype(np.float32), np.full((size, size), .9, np.float32), np.zeros((size, size), np.float32), (n * .5 + .5).astype(np.float32)
def doublet(b):
    """His padded coat. Plate leaves the armpit open, and where he lifted the sword one looked through the breastplate at the trees behind him."""
    V, F, U, who = [], [], [], []; n = 28
    def tube(rings, close=()):   # each ring: middle, two half axes, its name for the weights
        at = len(V)
        for i, (c, p, q, w) in enumerate(rings):
            for e in range(n + 1): g = e / n * 2 * np.pi; V.append(np.array(c) + np.cos(g) * np.array(p) + np.sin(g) * np.array(q)); U.append((e / n, i / (len(rings) - 1))); who.append(w)
        for i in range(len(rings) - 1): F.extend([(at + i * (n + 1) + e, at + i * (n + 1) + e + 1, at + (i + 1) * (n + 1) + e + 1, at + (i + 1) * (n + 1) + e) for e in range(n)])
    tube([((0, y, z), (x, 0, 0), (0, d, 0), {'Spine2': 1 - t, 'Chest': t}) for z, y, x, d, t in ((1.08, .02, .122, .088, 0), (1.14, .015, .128, .092, .4), (1.20, .015, .138, .108, .8), (1.26, .008, .149, .122, 1), (1.32, .002, .150, .122, 1), (1.37, -.004, .150, .112, 1), (1.41, -.006, .142, .098, 1), (1.44, -.004, .115, .075, 1), (1.455, 0, .06, .045, 1))])
    for s, k in (('Left', 1), ('Right', -1)):
        a, e = np.array(J[s + 'Arm']), np.array(J[s + 'ForeArm']); d = (e - a) / np.linalg.norm(e - a); fore = np.array([0, 1., 0]) - d * d[1]; fore /= np.linalg.norm(fore); out = np.cross(d, fore) * -k; rings = []
        for t, r_, w in ((-.10, .050, 0), (-.05, .056, .25), (0, .058, .65), (.12, .059, .95), (.28, .057, 1), (.5, .054, 1), (.72, .048, 1), (.9, .042, 1)):
            c = a + (e - a) * max(t, 0) + np.array([min(t, 0) * k * .8, 0, 0]); q = np.clip((t + .10) / .30, 0, 1); x = np.array([0, 0, k]) * (1 - q) + out * q; x /= np.linalg.norm(x); y = np.array([0, 1., 0]) * (1 - q) + fore * q; y /= np.linalg.norm(y); rings.append((c, x * r_, y * r_ * k, {'Chest': 1 - w, s + 'Arm': w}))
        tube(rings)
    me = bpy.data.meshes.new('quilt'); me.from_pydata([tuple(p) for p in V], [], F); me.uv_layers.new(name='UVMap'); [setattr(p, 'use_smooth', True) for p in me.polygons]
    for l, q in zip(me.uv_layers[0].data, me.loops): u, w = U[q.vertex_index]; l.uv = (.753 + .244 * u, .003 + .244 * w)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('quilt', me); bpy.context.scene.collection.objects.link(o); from scipy.spatial import cKDTree; tree = cKDTree(np.array(V))
    def weigh(p, names):
        W = np.zeros((len(p), len(names)), np.float32)
        for i, q in enumerate(tree.query(p)[1]):
            for m, w in who[q].items(): W[i, names.index(m)] = w
        return W
    b.parts.append(dict(ob=o, tile=3, tag='quilt', weigh=weigh))
LAMES = ((-.17, .15), (.10, .28), (.23, .41), (.36, .54), (.49, .68))   # along the upper arm, from shoulder to elbow
def lames(b, low, top, wide=2.15):
    """His shoulders' plates, made anew: those of the figure covered the front half of the arm alone and ended in shards behind, which every raised arm showed. A cap and four hoops, each lying over the one below, rolled and gilt at the lower edge, on the arm's own curve."""
    a, e = np.array(J['LeftArm']), np.array(J['LeftForeArm']); down = lambda c: ((abs(c.x) - a[0]) * (e - a)[0] + (c.y - a[1]) * (e - a)[1] + (c.z - a[2]) * (e - a)[2]) / ((e - a) @ (e - a))
    for ob, old in ((top, lambda c: abs(c.x) > (.186 if c.z < 1.42 else .200) or (c.z < 1.31 and abs(c.x) > .164)), (low, lambda c: (abs(c.x) > .19 and down(c) < .62 and c.z > 1.15) or (1.08 < c.z < 1.32 and .164 < abs(c.x) < .19))):
        bm = bmesh.new(); bm.from_mesh(ob.data); gone = [v for v in bm.verts if old(v.co)]; bmesh.ops.delete(bm, geom=gone, context='VERTS'); seen = set(); crumbs = []
        for v in bm.verts:
            if v in seen: continue
            lump, todo = [], [v]; seen.add(v)
            while todo: q = todo.pop(); lump.append(q); more = [m for m in (g.other_vert(q) for g in q.link_edges) if m not in seen]; seen.update(more); todo += more
            if len(lump) < 200: crumbs += lump
        print('old plates', len(gone), 'and crumbs', len(crumbs)); bmesh.ops.delete(bm, geom=crumbs, context='VERTS'); bm.to_mesh(ob.data); bm.free(); ob.data.update()
    n, V, F, U, who = 40, [], [], [], []; T = 1024; rows = len(LAMES)
    for s, k in (('Left', 1), ('Right', -1)):
        a, e = np.array(J[s + 'Arm']), np.array(J[s + 'ForeArm']); d = e - a; L = np.linalg.norm(d); d /= L; out = np.array([k, 0., 0]) - d * d[0] * k; out /= np.linalg.norm(out); fore = np.cross(d, out)
        for i, (t0, t1) in enumerate(LAMES):
            m = 14 if i == 0 else 8; at = len(V); w = ease(np.array((t0 + t1) / 2), -.1, .25) * .28 + .70
            for j in range(m + 1):
                h = j / m; t = t0 + (t1 - t0) * h; r = (.0675 if i == 0 else .0710) - .0035 * (1 - h) * (i > 0) + .0030 * ease(np.array(h), .86, .95)   # each springs a little outwards over the next
                if i == 0: r *= np.sqrt(np.clip(1 - (1 - min(1, h / .72)) ** 2 * .90, 0, 1))
                for q in range(n + 1): g = (q / n * 2 - 1) * (wide - .16 * i * .5) * (1 - .10 * (2 * h - 1) ** 4); V.append(a + d * (t * L) + (out * np.cos(g) + fore * np.sin(g) * 1.24) * r); U.append((q / n, 1 - (i + .04 + .92 * h) / rows)); who.append((s, w))
            quad = [(at + j * (n + 1) + q, at + j * (n + 1) + q + 1, at + (j + 1) * (n + 1) + q + 1, at + (j + 1) * (n + 1) + q) for j in range(m) for q in range(n)]; F.extend(quad if k > 0 else [f[::-1] for f in quad])
    me = bpy.data.meshes.new('lames'); me.from_pydata([tuple(p) for p in V], [], F); me.uv_layers.new(name='UVMap'); [setattr(p, 'use_smooth', True) for p in me.polygons]
    for l, q in zip(me.uv_layers[0].data, me.loops): l.uv = U[q.vertex_index]
    bm = bmesh.new(); bm.from_mesh(me); c = V[len(V) // 4]; bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('lames', me); bpy.context.scene.collection.objects.link(o)
    y, x = np.mgrid[:T, :T] / T; h = (y * rows) % 1; big = lambda q: np.asarray(Image.fromarray(K.cloud(41 + q, *((60, 1), (18, .7), (5, .5)) if q == 0 else ((9, 1), (3, .6))).astype(np.float32)).resize((T, T))); c0, c1 = big(0), big(1); roll = np.exp(-((h - .93) / .035) ** 2); groove = np.exp(-((h - .845) / .012) ** 2) + .7 * np.exp(-((h - .80) / .008) ** 2); side = np.exp(-((np.minimum(x, 1 - x) - .02) / .012) ** 2)
    rivet = np.zeros_like(x)
    for u in (.045, .5, .955): rivet = np.maximum(rivet, np.clip(1 - (((x - u) * 6.4) ** 2 + ((h - .70) * .9) ** 2) / .0022, 0, 1) ** .5)
    tall = roll * 1.0 - groove * .45 + rivet * .8 + side * .5 + .015 * c0; tall = N.gaussian_filter(tall, .8); nn = np.dstack([-np.gradient(tall, axis=1) * 3.2, np.gradient(tall, axis=0) * 3.2, np.ones_like(tall)]); nn /= np.linalg.norm(nn, axis=2, keepdims=True); near = [im for im in b.tiles[1]]; ok = np.asarray(near[2]) > .8; steel = np.median(np.asarray(near[0])[..., :3][ok], 0); print('steel', steel.round(3))
    rng = np.random.default_rng(6); cuts = Image.new('L', (T, T), 0); from PIL import ImageDraw; pen = ImageDraw.Draw(cuts)
    for _ in range(60): p, q = rng.random(2) * T; g = rng.normal(0, .5) + (rng.random() < .4) * 1.4; l = rng.exponential(38) + 8; pen.line([p, q, p + np.cos(g) * l, q + np.sin(g) * l], fill=int(rng.integers(60, 255)))
    cuts = np.asarray(cuts, np.float32) / 255; dirt = np.clip(groove * .9 + np.exp(-(h / .10) ** 2) + .20 * np.clip(c1, 0, 1), 0, 1); col = steel * (1.35 + .015 * c0 + .12 * c1)[..., None]; col = col * (1 - .50 * dirt)[..., None] + np.array([.045, .030, .020]) * (.3 * dirt)[..., None]; gilt = np.clip((roll + rivet * 1.2) * 1.4 - .35 - .5 * np.clip(c0, 0, 1), 0, 1); col = col * (1 - gilt)[..., None] + np.array([.42, .27, .115]) * (gilt * (1 + .2 * c0))[..., None]; col = col + (np.array([.62, .60, .57]) - col) * (cuts * .35 * (1 - gilt))[..., None]
    rough = np.clip(.27 + .02 * c0 + .06 * c1 + .32 * dirt - .12 * cuts - .06 * gilt, .24, .9); tile = b.tile(np.dstack([np.clip(col, 0, 1), np.ones((T, T))]).astype(np.float32), rough.astype(np.float32), np.clip(1 - .45 * dirt, 0, 1).astype(np.float32), (nn * .5 + .5).astype(np.float32)); from scipy.spatial import cKDTree; tree = cKDTree(np.array(V))
    def weigh(p, names):
        W = np.zeros((len(p), len(names)), np.float32)
        for i, q in enumerate(tree.query(p)[1]): s, w = who[q]; W[i, names.index(s + 'Arm')] = w; W[i, names.index(s + 'Shoulder')] = 1 - w
        return W
    b.add(o, tile, tag='lames'); b.parts[-1]['weigh'] = weigh
def arms(b, low, top, glove): lames(b, low, top); steel = b.parts[-1]['tile']; hide = BR.bracers(b, low, top, J, glove, steel, len(LAMES)); GR.greaves(b, low, J, steel, len(LAMES), hide)
def shared(b, first):
    """Cloak, gloves, wreath and eyes share the last square of the texture. What is left of it is plain dark."""
    T = TILE; h, k = T // 2, T // 4; spot = {'cape': (0, 0, h, T), 'glove': (h, 0, h, h), 'laurel': (h, h, k, k), 'eyes': (h + k, h, k, k), 'plate': (h, h + k, k, k)}; spot = {**{n: q for n, q in spot.items() if n != 'cape'}, 'lames': (0, 0, h, h), 'sleeve': (0, h, h, h)} if BARE else spot; big = [np.zeros((T, T, 4), np.float32), np.ones((T, T), np.float32), np.zeros((T, T), np.float32), np.full((T, T, 3), (.5, .5, 1), np.float32)]; big[0][h + k:, h + k:] = (.050, .034, .026, 1); sign = np.zeros((T, T), np.float32); sign[:, :h] = 0 if BARE else np.asarray(Image.fromarray(b.sign).resize((h, T), Image.BOX))
    for q in b.parts:
        if q['tag'] not in spot: continue
        x, y, w, u = spot[q['tag']]
        for i, im in enumerate(b.tiles[q['tile']]): im = np.asarray(im, np.float32); z = np.dstack([np.asarray(Image.fromarray(e).resize((w, u), Image.BOX if q['tag'] != 'cape' else Image.LANCZOS)) for e in np.moveaxis(im if im.ndim == 3 else im[..., None], -1, 0)]); big[i][y:y + u, x:x + w] = z if im.ndim == 3 else z[..., 0]
        d = q['ob'].data.uv_layers[0].data; at = np.empty(len(d) * 2, np.float32); d.foreach_get('uv', at); at = at.reshape(-1, 2) % 1.000001; d.foreach_set('uv', np.stack([(x + at[:, 0] * w) / T, 1 - (y + (1 - at[:, 1]) * u) / T], 1).astype(np.float32).ravel()); q['tile'] = first
    for q in b.parts:
        if q['tag'] == 'under': q['tile'] = first; [setattr(l, 'uv', (.9, .1)) for l in q['ob'].data.uv_layers[0].data]
    for i, im in enumerate(quilted(T - h - k)): big[i][h + k:, h + k:, ...] = np.dstack([im, np.ones(im.shape[:2], np.float32)]) if i == 0 else im
    big[0] = np.clip(big[0], 0, 1); b.tiles = b.tiles[:first] + [tuple(big)]; b.sign = b.signs + [sign]
BARE = bool(os.environ.get('BARE')); LEGS = os.environ.get('BARE') == '2'   # without head, hood, mantle and cloak, for those who bring them as things of their own; BARE=2 also without the skirts of his coat
def undressed(v, f, a):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    red = (a[:, 0] / (a[:, 1] + .02) > np.where(v[:, 2] > 1.30, np.where(a[:, 3] > .35, 1.24, 1.45), 1.7)) & (a[:, 0] > .02); H = np.array(J['Head']); head = (v[:, 2] > 1.515) | ((np.hypot(v[:, 0], v[:, 1] - H[1] - .02) < .068) & (v[:, 2] > 1.46)); off = red | head; e = np.r_[f[:, :2], f[:, 1:]]; g = e[off[e[:, 0]] != off[e[:, 1]]]; rim = v[np.unique(np.where(off[g[:, 0]], g[:, 1], g[:, 0]))]; v, f, a = kept(v, f, a, ~off); n = len(v); e = np.r_[f[:, :2], f[:, 1:]]; c = connected_components(coo_matrix((np.ones(len(e)), e.T), (n, n)), directed=False)[1]; big = np.bincount(c); print('undressed', n, 'pieces', len(big)); v, f, a = kept(v, f, a, big[c] > 15000)
    from scipy.spatial import cKDTree; r = .015   # rags hang on where the cloth was cut away: whatever is narrower than two fingers goes
    rim = rim[rim[:, 2] > 1.20]; firm = cKDTree(rim).query(v, workers=-1, distance_upper_bound=.05)[0] > r
    on = cKDTree(v[firm]).query(v, workers=-1, distance_upper_bound=.05)[0] < r * 1.05; v, f, a = kept(v, f, a, on); n = len(v); e = np.r_[f[:, :2], f[:, 1:]]; c = connected_components(coo_matrix((np.ones(len(e)), e.T), (n, n)), directed=False)[1]; return kept(v, f, a, np.bincount(c)[c] > 15000)
def trousered(v, f, a, top=.897, foot=.50, own=.575):
    """His legs without the coat: every panel, strap and buckle below the belt goes, and what was hidden behind them is closed. A leg's own skin is whatever lies nearest its bone; that is measured round each bone, smoothed and made into one closed tube. Below the hem his own knees and greaves stay as they were."""
    K_ = lambda s, n: np.array(J[s + n]); tubes = []; near = np.zeros(len(v), bool); body = np.abs(v[:, 0]) < .32
    def tube(z0, z1, axis, mine, wide, sides=120, step=.004):
        nonlocal near; zs = np.arange(z0, z1 + step / 2, step); m = np.flatnonzero(mine & (v[:, 2] > z0 - .01) & (v[:, 2] < z1 + .01)); d = v[m, :2] - axis(v[m, 2]); r = np.hypot(*d.T); t = np.arctan2(d[:, 1], d[:, 0]); i = np.clip(np.round((v[m, 2] - z0) / step).astype(int), 0, len(zs) - 1); j = np.round((t / (2 * np.pi) + .5) * sides).astype(int) % sides
        R = np.full((len(zs), sides), wide); ok = r > .035; np.minimum.at(R, (i[ok], j[ok]), r[ok]); big = np.pad(R, ((4, 4), (6, 6)), 'edge'); big[:, :6], big[:, -6:] = big[:, -12:-6], big[:, 6:12]; med = N.median_filter(big, (9, 11))[4:-4, 6:-6]; R = np.minimum(R, med + .008); R = np.maximum(R, med - .010)
        S = N.gaussian_filter(N.median_filter(np.pad(np.pad(R, ((0, 0), (4, 4)), 'wrap'), ((4, 4), (0, 0)), 'edge'), 5)[4:-4, 4:-4], (1.6, 1.2), mode=('nearest', 'wrap')); near[m[(r < S[i, j] + .012) & (r > S[i, j] - .012) & (v[m, 2] < own)]] = True
        S = N.zoom(np.concatenate([S, S[:, :1]], 1), (3, (sides * 3 + 1) / (sides + 1)), order=1)[:, :-1]; zs = np.linspace(zs[0], zs[-1], len(S)); sides = S.shape[1]; w = np.arange(sides) / sides * 2 * np.pi - np.pi; rr = S - (.004 * ease(zs, .600, .570) + (.016 * ease(zs, .850, .885) if wide < .15 else .020 * ease(zs, .862, .824)))[:, None];   # as fine as the cells it is remade in
        p = np.stack([rr * np.cos(w), rr * np.sin(w), np.zeros_like(rr) + zs[:, None]], -1); p[..., :2] += axis(zs)[:, None]; q = np.arange(len(zs) * sides).reshape(len(zs), sides); n = np.roll(q, -1, 1); tubes.append((p.reshape(-1, 3), np.concatenate([np.stack([q[:-1], n[:-1], n[1:]], -1).reshape(-1, 3), np.stack([q[:-1], n[1:], q[1:]], -1).reshape(-1, 3)])))
        print('tube', z0, z1, 'radius', S[::12].mean(1).round(3))
    for s, k in (('Left', 1), ('Right', -1)):
        h, e, t = K_(s, 'Leg'), K_(s, 'Shin'), K_(s, 'Foot'); tube(.42, .885, lambda z, h=h, e=e, t=t: np.stack([np.interp(z, [t[2], e[2], h[2]], [t[c], e[c], h[c]]) for c in (0, 1)], -1), body & (v[:, 0] * k > .002), .12)
    tube(.822, .945, lambda z: np.zeros((np.size(z), 2)) + [0, J['Hips'][1]], body, .19)
    low = body & (v[:, 2] < top) & (v[:, 2] > foot); v, f, a = kept(v, f, a, ~low | near); print('trousers keep', int(near.sum()), 'of', int(low.sum()))
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; n = len(v); e = np.r_[f[:, :2], f[:, 1:]]; c = connected_components(coo_matrix((np.ones(len(e)), e.T), (n, n)), directed=False)[1]; v, f, a = kept(v, f, a, np.bincount(c)[c] > 4000)
    for p, g in tubes: f = np.concatenate([f, g + len(v)]); v = np.concatenate([v, p.astype(v.dtype)]); a = np.concatenate([a, np.tile(np.array([[.12, .08, .06, 0, .8, 1]], a.dtype)[:, :a.shape[1]], (len(p), 1))])
    return v, f, a
def pressed(path):
    """The tops of shoulders, back plate and collar pressed down under the mantle's neckline. The garments were hung on exactly this shape (agreed with the thread that makes them)."""
    import json, struct; d = bytearray(open(path, 'rb').read()); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); base = 28 + n
    def at(i): a = j['accessors'][i]; o = base + j['bufferViews'][a['bufferView']].get('byteOffset', 0) + a.get('byteOffset', 0); return a, np.frombuffer(d, np.float32, a['count'] * 3, o).reshape(-1, 3)
    for m in j['meshes']:
        for q in m['primitives']:
            _, p = at(q['attributes']['POSITION']); _, r = at(q['attributes']['NORMAL']); on = (p[:, 1] > 1.44) & (p[:, 1] < 1.56); k = .46 + .54 * ease(np.abs(p[on, 0]), .22, .30); p[on, 1] = 1.44 + (p[on, 1] - 1.44) * k; r[on, 1] /= k; r[on] /= np.linalg.norm(r[on], axis=1, keepdims=True) + 1e-9; print('pressed', int(on.sum()))
    open(path, 'wb').write(d)
def hangers(b):
    """Where the cloak's bones hang, whoever brings the cloak."""
    g = get(b.parts[-1]['ob'].data.vertices, 'co').reshape(K.NV, K.NU, 3); return {f'Cape{c}_{r}': ('Chest' if r == 0 else f'Cape{c}_{r - 1}', tuple(float(x) for x in g[int(r / 5 * (K.NV - 1)), int(round(c / 4 * (K.NU - 1)))])) for c in range(5) for r in range(5)}
def flesh(b):
    """Bones between the clips' own, moved by src/render/assets/flesh.ts."""
    at = b.parts[0].setdefault('joints', {})
    for s in ('Left', 'Right'): at.update({s + 'ArmTwist': (s + 'Arm', tuple(J[s + 'Arm'])), s + 'ForeTwist': (s + 'ForeArm', tuple(J[s + 'ForeArm'])), s + 'Elbow': (s + 'Arm', tuple(J[s + 'ForeArm'])), s + 'Knee': (s + 'Leg', tuple(J[s + 'Shin']))})
def fleshed(p, W, names):
    """Gives those bones their share of the skin: half a bend at elbow and knee, half the hand's turn along the forearm, none of the arm's turn at the shoulder."""
    W = W / np.maximum(W.sum(1, keepdims=True), 1e-6); I = names.index
    for s, k in (('Left', 1), ('Right', -1)):
        for up, low, mid in ((s + 'Arm', s + 'ForeArm', s + 'Elbow'), (s + 'Leg', s + 'Shin', s + 'Knee')):
            both = W[:, I(up)] + W[:, I(low)]; t = W[:, I(low)] / np.maximum(both, 1e-6); W[:, I(up)] = both * np.maximum(1 - 2 * t, 0); W[:, I(mid)] = both * (1 - np.abs(2 * t - 1)); W[:, I(low)] = both * np.maximum(2 * t - 1, 0)
        a, e, h = (np.array(J[s + x]) for x in ('Arm', 'ForeArm', 'Hand')); along = lambda x, y: ((p - x) @ (y - x)) / ((y - x) @ (y - x)); f = ease(along(e, h), .08, .26); g = 1 - ease(along(a, e), .25, .90)
        W[:, I(s + 'ForeTwist')] = W[:, I(s + 'ForeArm')] * f; W[:, I(s + 'ForeArm')] *= 1 - f; W[:, I(s + 'ArmTwist')] = W[:, I(s + 'Arm')] * g; W[:, I(s + 'Arm')] *= 1 - g
    return W
def gathered(W, names, ed, few=900):
    """A scrap of coat that took the hand's weights, or of sleeve that took the coat's, is dragged out into a spike when the arm lifts. Each scrap goes with what it is sewn to."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; arm = [i for i, n in enumerate(names) if n.startswith(('Left', 'Right')) and not any(y in n for y in ('Leg', 'Shin', 'Foot', 'Toe', 'Shoulder'))]; n = len(W)
    for _ in range(12):
        t = W[:, arm].sum(1); ok = np.abs(t[ed[:, 0]] - t[ed[:, 1]]) < .30; c = connected_components(coo_matrix((np.ones(ok.sum()), ed[ok].T), (n, n)), directed=False)[1]; size = np.bincount(c); torn = ed[~ok]; torn = np.concatenate([torn, torn[:, ::-1]]); torn = torn[(size[c[torn[:, 0]]] < few) & (size[c[torn[:, 0]]] < size[c[torn[:, 1]]])]
        if not len(torn): break
        for k in np.unique(c[torn[:, 0]]): W[c == k] = W[torn[c[torn[:, 0]] == k][:, 1]].mean(0)
    print('scraps gathered; edges still torn', int((~ok).sum())); return W
def hawk(at, heads, src, out):
    P = lambda n: f'{at}/{n}'; keep = lambda n: f'/tmp/hawk-{n}.npz' if os.environ.get('KEPT') else None; bpy.ops.wm.read_factory_settings(use_empty=True)
    v, f, a = figure(P('hawk-q2.npz')); lo, hi = v.min(0), v.max(0); k = TALL / (hi[2] - lo[2]); mid = v[np.abs(v[:, 2] - lo[2] - (hi[2] - lo[2]) * .42) < .01]; mid = mid[np.abs(mid[:, 0] - np.median(mid[:, 0])) < .16]; mid = np.array([(mid[:, 0].min() + mid[:, 0].max()) / 2, (mid[:, 1].min() + mid[:, 1].max()) / 2, lo[2]]); v = ((v - mid) * k).astype(np.float32)
    raw_v, raw_a = v.copy(), a[:, :3]; bodies = lambda: [View(P('bodyf.png'), raw_v, raw_a), View(P('bodyb.png'), raw_v, raw_a, True)]; x, z = np.abs(v[:, 0]), v[:, 2]; arm = np.array(J['LeftArm']), np.array(J['LeftForeArm']); full = mesh(slim(v), f, a, 'full'); whole = G.sealed(full, .0045, .009); bpy.data.objects.remove(full)
    on = np.where(x > .200, z < 1.30, z < 1.185); m = np.array([-1, 1, 1]); q = v * np.where(v[:, :1] < 0, -1, 1) ** np.array([1, 0, 0]); r = limb(q, *arm); t = (ease(z, 1.215, 1.245) * (x > .2) * .14)[:, None]; q = (q + (r - q) * t) * np.where(v[:, :1] < 0, -1, 1) ** np.array([1, 0, 0]); scale = k; as_body = lambda p: slim((p - mid) * scale); bv, bf, ba = kept(slim(q).astype(np.float32), f, a, on)
    if LEGS: bv, bf, ba = trousered(bv, bf, ba)
    grew = mesh(bv, bf, ba, 'body'); high = G.sealed(grew, .0024, .006, .02); G.dressed(high, grew, .0024); G.ironed(high); low = G.thinned(grew, .0042, 36000, .46, .02); patched(low); bpy.data.objects.remove(grew)
    bm = bmesh.new(); bm.from_mesh(low.data)   # his grown hands go; the gloves come out from under the bracers
    for s, sg in (('Left', 1), ('Right', -1)):
        h, e = np.array(J[s + 'Hand']), np.array(J[s + 'ForeArm']); d = (h - e) / np.linalg.norm(h - e); far = lambda c: c.x * sg > .3 and c.z > .6; bmesh.ops.bisect_plane(bm, geom=[g for g in list(bm.verts) + list(bm.edges) + list(bm.faces) if far(g.co if isinstance(g, bmesh.types.BMVert) else g.verts[0].co)], plane_co=mathutils.Vector(h + d * .004), plane_no=mathutils.Vector(d), clear_outer=True)
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(low.data); bm.free(); G.charted(low); hv = get(high.data.vertices, 'co'); fe = get(high.data.attributes['feel'].data, 'color', 4); b = K.Body(); b.signs = []
    m, got = painted('body', high, low, bodies, cache=keep('body-bare2' if LEGS else 'body'), even=lambda: evened(high, P('hawk-even.npz'), as_body)); Q = got['P']; wrist = np.zeros(Q.shape[:2], np.float32)
    for n in ('LeftHand', 'RightHand'): wrist = np.maximum(wrist, ease(np.linalg.norm(Q - np.array(J[n]), axis=-1), .085, .065))
    pale = np.clip((m[0][..., 0] - .20) / .08, 0, 1) * wrist * (m[2] < .3); g = m[0] @ np.array([.3, .59, .11], np.float32); m[0] = m[0] * (1 - pale[..., None]) + np.array([.060, .036, .026], np.float32) * (.6 + g[..., None]) * pale[..., None]; lum = m[0] @ np.array([.3, .59, .11], np.float32); hid = np.clip((.105 - lum) / .045, 0, 1) * (m[2] < .3) * ease(Q[..., 2], 1.22, 1.18); m[0] = m[0] * (1 - hid[..., None]) + np.array([.225, .150, .115], np.float32) * (1 + .08 * K.cloud(31, (12, 1), (2, .5)))[..., None] * hid[..., None]; got['ao'] = np.maximum(got['ao'], .45 * (hid > .2))   # what one layer of the coat hides in the picture comes to light when he walks: it is leather too, not night
    if LEGS:   # the pictures show the coat there: his trousers are one dark cloth from knee to belt, taken from what shows of them below the hem
        z = Q[..., 2]; mine = (np.abs(Q[..., 0]) < .32) & (m[2] < .3); seen = mine & (z > .52) & (z < .565); cloth = np.median(m[0][seen], 0); on = (np.abs(Q[..., 0]) < .32) * ease(z, .38, .42) * ease(z, .905, .897); d = cloth * .8 * (1 + .07 * K.cloud(35, (40, 1), (12, .8), (3, .4)))[..., None]; print('trousers', cloth.round(3)); m[0] = (m[0] * (1 - on[..., None]) + d * on[..., None]).astype(np.float32); m[1] = m[1] * (1 - on) + .86 * on; m[2] = m[2] * (1 - on)
    bpy.data.objects.remove(high); bed(b, low, m, got['ao'], 'hide', 1.25); J_iron = [hv[::4], fe[::4, 0]]
    v, f, a = figure(P('hood.npz')); v = ((v * FIT[0] + FIT[1]) * SIZE - np.array([mid[0], mid[1], 0]) * k).astype(np.float32); raw_h, raw_b = v.copy(), a[:, :3]; hoods = lambda: [View(P('hoodf.png'), raw_h, raw_b), View(P('hoodb.png'), raw_h, raw_b, True)]; H = np.array(J['Head']); e = v - (H + [0, -.030, .085]); on = ((e / [.074, .115, .140]) ** 2).sum(1) > 1; r = np.linalg.norm(e, axis=1); d = e / r[:, None]; cell = np.round(np.arccos(np.clip(d[:, 2], -1, 1)) / .035).astype(int) * 200 + np.round((np.arctan2(d[:, 0], d[:, 1]) + np.pi) / .035).astype(int); rim = np.zeros(cell.max() + 1); np.maximum.at(rim, cell, r); on &= ~((((e / [.100, .150, .165]) ** 2).sum(1) < 1) & (r < rim[cell] - .007)); v, f, a = kept(v, f, a, on); v = plain(hooded(slim(v))).astype(np.float32)   # the model drew a dark face inside: it makes way for his own
    stump = (np.abs(v[:, 0]) > .183) & (v[:, 2] < 1.375) & ((a[:, 3] < .35) | (v[:, 2] < 1.262 - np.clip((np.abs(v[:, 0]) - .215) * .9, 0, .05))); v, f, a = kept(v, f, a, ~stump); print('sleeve under the plates', int(stump.sum())); 
    veil = v[v[:, 2] > 1.50][::7]
    if BARE: v, f, a = undressed(v, f, a)
    grew = mesh(v, f, a, 'bust'); high = G.sealed(grew, .0021, .004); G.dressed(high, grew, .0021); G.ironed(high); top = G.thinned(grew, .0023, 50000); apart(top); bpy.data.objects.remove(grew); G.charted(top); hb = get(high.data.vertices, 'co'); fe = get(high.data.attributes['feel'].data, 'color', 4); hc = get(high.data.attributes['coat'].data, 'color', 4); reds = (hc[:, 0] / (hc[:, 1] + .02) > 1.9) & (hc[:, 0] > .05); m, got = painted('bust', high, top, hoods, cache=keep('bust-bare' if BARE else 'bust'), even=lambda: evened(high, P('hood-even.npz'), lambda p: hooded(slim((p * FIT[0] + FIT[1]) * SIZE - np.array([mid[0], mid[1], 0]) * scale)))); bpy.data.objects.remove(high)
    if BARE:   # the pictures still show the mantle where it lay
        dyed = np.clip((m[0][..., 0] / (m[0][..., 1] + .02) - 1.35) / .4, 0, 1) * (got['P'][..., 2] > 1.16); steel = np.array([.17, .17, .175], np.float32) * (1 + .22 * K.cloud(33, (60, 1), (16, .7), (3, .4)))[..., None]; m[0] = (m[0] * (1 - dyed[..., None]) + steel * dyed[..., None]).astype(np.float32)
        # and lit it in blotches: one sheet of steel, as on his arms, with a fifth of what was drawn on it
        w = np.clip((got['P'][..., 2] - 1.05) / .03, 0, 1); g = m[0] @ np.array([.3, .59, .11], np.float32); broad = N.gaussian_filter(g, 70); fine = np.clip(g / np.maximum(broad, .02), .5, 1.9) ** .2; c0, c1 = K.cloud(61, (90, 1), (30, .6)), K.cloud(62, (5, 1), (2, .6)); shade = np.clip(got['ao'], .25, 1)
        plate = np.array([.165, .165, .169], np.float32) * (fine * (1 + .015 * c0 + .12 * c1) * (.5 + .5 * shade))[..., None]; m[0] = (m[0] * (1 - w[..., None]) + plate * w[..., None]).astype(np.float32); m[1] = (m[1] * (1 - w) + np.clip(.33 + .01 * c0 + .06 * c1 + .30 * (1 - shade), .25, .8) * w).astype(np.float32); m[2] = (m[2] * (1 - w) + w).astype(np.float32)
    Q, nw = got['P'], got['nw']; spot = (np.abs(Q[..., 0]) < .092) & (Q[..., 1] < -.03) & (nw[..., 1] < -.25) & (Q[..., 2] > 1.135) & (Q[..., 2] < 1.45); from scipy.spatial import cKDTree; ring = (m[0][..., 0] < m[0][..., 2] * 1.25 + .02) & (np.abs(Q[..., 0]) > .088) & (np.abs(Q[..., 0]) < .135) & (Q[..., 1] < -.03) & (nw[..., 1] < -.25) & (Q[..., 2] > 1.12) & (Q[..., 2] < 1.46)   # the picture's own gold is painted over with the steel beside it
    s0 = np.where(Q[spot][:, :1] < 0, -1, 1); by = Q[spot] * [0, 0, 1]; by[:, 0] = s0[:, 0] * (.090 + (.092 - np.abs(Q[spot][:, 0])) * .45); by[:, 1] = Q[spot][:, 1]; i = cKDTree(Q[ring][::3] * [1, .2, 1]).query(by * [1, .2, 1], workers=-1)[1]; k = ease(np.abs(Q[spot][:, 0]), .092, .080)[:, None]
    for q in range(3): c = m[q][spot]; d = m[q][ring][::3][i]; m[q][spot] = c * (1 - k) + d * k if c.ndim == 2 else c * (1 - k[:, 0]) + d * k[:, 0]
    on = np.clip((-nw[..., 1] - .35) / .2, 0, 1) * (np.abs(Q[..., 0]) < .16) * (Q[..., 1] < -.02); m[:5] = A.gilt(m[0], m[1], m[2], m[3], A.sword(Q[..., 0], Q[..., 2] - CROSS[0], CROSS[1]) * on, np.clip(K.cloud(9, (50, 1), (14, .8), (4, .5)) * .3, 0, .8)); m[2] = np.maximum(m[2], m[4] * .97)
    red = np.clip((m[0][..., 0] / (m[0][..., 1] + .02) - 1.7) / .5, 0, 1) * (m[4] < .1); soft = np.stack([N.gaussian_filter(m[0][..., q] * red, 14) / np.maximum(N.gaussian_filter(red, 14), .05) for q in range(3)], -1); pit = np.clip(1 - m[0][..., 0] / np.maximum(soft[..., 0] * .5, 1e-3), 0, 1) * (soft[..., 0] > .08) * N.maximum_filter(red, 9); m[0] = m[0] * (1 - np.sqrt(pit))[..., None] + soft * np.sqrt(pit)[..., None]   # specks where thinning broke the wool
    m[0] = m[0] * (1 - red)[..., None] + m[0] * np.array([.84, .66, .62], np.float32) * red[..., None]   # old blood, not scarlet: the same wool as the cloak
    bed(b, top, m, got['ao'], 'bust'); iron = np.concatenate([J_iron[0], hb[::4]]), np.concatenate([J_iron[1], fe[::4, 0]]); skull = F.Head(heads + '/hawk-head.npz'); vis = P('visage.npz')
    if not os.path.exists(vis): np.savez(vis, v=skull.shape(), **F.skin(skull, heads + '/pictures', TILE))
    for o in (low, top):   # his mantle lies on these plates: 1 cm nearer to the arm, and they stay under it when the arms go forward
        p = get(o.data.vertices, 'co').copy(); m = np.where(p[:, :1] < 0, -1, 1) ** np.array([1, 0, 0]); q = p * m; d = q - limb(q, *arm); r = np.linalg.norm(d, axis=1, keepdims=True); t = ease(q[:, 2], 1.235, 1.275) * (1 - ease(q[:, 2], 1.385, 1.435)) * ease(q[:, 0], .195, .225); q = q - d / np.maximum(r, 1e-6) * np.minimum(.010, np.maximum(r - .050, 0)) * t[:, None]; o.data.vertices.foreach_set('co', (q * m).astype(np.float32).ravel()); o.data.update()
    hood = veil; scalp = face(b, skull, dict(np.load(vis)), hood); laurel(b, scalp, hood); hull = np.concatenate([hv, hb]); wool = hb[~reds & (hb[:, 2] < 1.46)]; A.cloak(b, np.concatenate([hv, wool])[::7], P('cloth.png'), (1.47, .06), 1.13, (.86, .17, .15)); tuck(b); hung = BARE and hangers(b); A.hands(b, src, J, .99); gloved(b, P('glove-2.npz')) if os.path.exists(P('glove-2.npz')) else leather(b); hands = get(b.parts[-1]['ob'].data.vertices, 'co'); arms(b, low, top, hands[hands[:, 0] > 0]) if BARE else plated(b, P('hand-back.npz')); shared(b, 3); A.under(b, J, (.062, .052, .044, .036) if LEGS else (.070, .058, .046, .036)); b.parts[-1]['tile'] = 3; doublet(b); hang = A.skirts(b, hull, J, 1.01 * SIZE, .61 * SIZE, 10); mend0 = G.mended(J, iron, None); flesh(b)
    if BARE: b.parts = [q for q in b.parts if q['tag'] not in ('head', 'eyes', 'cape')]; b.parts[0]['joints'].update(hung)
    size = {len(low.data.vertices): 0, len(top.data.vertices): 1}; faces = {len(o.data.vertices): get(o.data.edges, 'vertices', 2).astype(int) for o in (low, top)}
    def mend(p, W, names): return fleshed(p, sewn(p, W, names), names)
    def sewn(p, W, names):
        """The hood goes with the head, the plates with the shoulder, the skirts with the wind."""
        if len(p) not in size: return W
        W = mend0(p, W, names); I = names.index
        for s, k in (('Left', 1), ('Right', -1)):
            a, e, h = (np.array(J[s + x]) for x in ('Arm', 'ForeArm', 'Hand')); off = np.min([np.linalg.norm(p - limb(p, q, r), axis=1) for q, r in ((a, e), (e, h))], 0); far = np.clip((off - .115) / .03, 0, 1) * (p[:, 2] < a[2] - .06)
            for n in [n for n in names if n.startswith(s) and not any(y in n for y in ('Leg', 'Shin', 'Foot', 'Toe', 'Shoulder'))]: W[:, I('Chest' if n == s + 'Arm' else 'Hips')] += W[:, I(n)] * far; W[:, I(n)] *= 1 - far
        if size[len(p)] == 0:   # cloth turns round an elbow, it does not come to a point there
            for s, k in (('Left', 1), ('Right', -1)):
                a, e, h = (np.array(J[s + x]) for x in ('Arm', 'ForeArm', 'Hand')); u, d = (e - a) / np.linalg.norm(e - a), (h - e) / np.linalg.norm(h - e); m = u + d; along = (p * [k, 1, 1] - e * [k, 1, 1]) @ (m * [k, 1, 1] / np.linalg.norm(m)); both = W[:, I(s + 'Arm')] + W[:, I(s + 'ForeArm')]; soft = (both > .5) & (W[:, I(s + 'ForeArm')] < .995) & (np.abs(along) < .13); t = ease(along, -.085, .075); W[soft, I(s + 'Arm')] = (both * (1 - t))[soft]; W[soft, I(s + 'ForeArm')] = (both * t)[soft]
                up = (p[:, 0] * k > .183) * ease(p[:, 2], e[2] + .035, e[2] + .075); W *= (1 - up)[:, None]; W[:, I(s + 'Arm')] += .92 * up; W[:, I(s + 'Shoulder')] += .08 * up   # the last plate rides with those above it
        W = gathered(W, names, faces[len(p)])
        if size[len(p)] == 0:   # a sleeve beside the coat is still a sleeve
            if LEGS: return W
            own = W[:, [I(n) for n in names if n.startswith(('Left', 'Right')) and n[-3:] in ('Arm', 'and')]].sum(1); t = ease(own, .2, .5)[:, None]; return gathered(W * t + hang(p, W.copy(), names) * (1 - t), names, faces[len(p)])
        for s, k in (('Left', 1), ('Right', -1)):   # the shoulder's plates ride on the arm, and slide a little over each other
            a, e = np.array(J[s + 'Arm']), np.array(J[s + 'ForeArm']); q = p[:, 0] * k; out = ease(q, .165, .215) * (p[:, 2] < a[2] + .06); down = ease(p[:, 2], a[2] + .03, a[2] - .10); W *= (1 - out)[:, None]; W[:, I(s + 'Arm')] += out * (.35 + .60 * down); W[:, I(s + 'Shoulder')] += out * (.65 - .60 * down)
        far = ease(np.abs(p[:, 0]), .11, .20)   # collar and breastplate are one harness: a shrug may not slide the one over the other
        for n in [n for n in names if n.endswith(('Shoulder', 'Arm', 'Hand'))]: W[:, I('Chest')] += W[:, I(n)] * (1 - far); W[:, I(n)] *= far
        low_ = ease(p[:, 2], 1.40, 1.385); core = np.maximum(ease(np.abs(p[:, 0]), .20, .165) * (1 - low_) * (p[:, 2] < 1.42), (np.abs(p[:, 0]) < .182) * low_); W *= (1 - core)[:, None]; W[:, I('Chest')] += core
        for s, k in (('Left', 1), ('Right', -1)): t = (p[:, 0] * k > .182) * low_; W *= (1 - t)[:, None]; W[:, I(s + 'Arm')] += t * .92; W[:, I(s + 'Shoulder')] += t * .08
        t = ease(p[:, 2], 1.500, 1.575) * ease(np.abs(p[:, 0]), .20, .17); W *= (1 - t)[:, None]; W[:, I('Head')] += t; return W / np.maximum(W.sum(1, keepdims=True), 1e-6)
    whole.name = 'core'; K.finish(b, J, out, 'hero', 'hide', hull=.012, fists=True, shell=whole, mend=mend)
    if BARE: pressed(out)
if __name__ == '__main__': hawk(*sys.argv[1:])
