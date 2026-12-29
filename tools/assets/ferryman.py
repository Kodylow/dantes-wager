"""python3 ferryman.py <neptune.glb> <linen folder> <out.glb> : Charon, from the waist up, cut out of a scan of the Louvre's Neptune (meryon, CC-BY). The sea-horse, the fork and the legs go; a robe falls from his hips by a cloth simulation;
he is bound to the canon skeleton, but AT REST HE KEEPS THE SCULPTOR'S POSE, so every joint is unturned with both fists on the oar. Where the oar runs, in his own measure, is OAR below; src/render/props/gate/charon.ts bends the arms to it."""
import bpy, bmesh, mathutils, numpy as np, sys
import body as B
B.straighten = lambda J: ({n: np.eye(3) for n in J}, {n: np.array(v, float) for n, v in J.items()})
import bodies as K
from bodies import Body, freeze, settle, cut, unwrap, bake_from, drop, cloud, weave, finish, fists, bake, TILE
split = K.apart; ramp = lambda x: np.clip(x, 0, 1)
def near(pts, a, b, r):
    a, b = np.array(at(*a)), np.array(at(*b)); t = np.clip((pts - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)[:, None]; return ramp((r - np.linalg.norm(pts - a - t * (b - a), axis=1)) / .035 + .5)
BEARD = [((-.8, -1.1, 13.0), (-.2, -.25, 12.35), .105), ((-.2, -.25, 12.35), (1.0, .2, 11.85), .118)]
def apart(me, pts, w, names, J):
    """Heat leaks from arm to cloth. The head carries the whole beard, which has been cut free of the chest; the cloth hangs between his arm and his hip."""
    w = split(me, pts, w, names, J); z = pts[:, 2]; loose = np.array([d.value for d in me.attributes['beard'].data]) if 'beard' in me.attributes else np.zeros(len(pts))
    if not loose.any(): from scipy.spatial import cKDTree; loose = FREE[1][cKDTree(FREE[0]).query(pts)[1]]
    head = np.maximum(near(pts, (-.25, -1.4, 13.95), (.25, -1.45, 14.0), .165), (loose > .5) * ramp((1.63 - z) / .02 + 1))[:, None]; w = w * (1 - head); w[:, names.index('Head')] += head[:, 0]
    x = -pts[:, 0]; hang = (ramp((x - .27) / .03) * ramp((1.60 - z) / .05) * ramp((.0 + pts[:, 1] + .13) / .04))[:, None]; f = ramp((z - 1.04) / .42)[:, None]; w = w * (1 - hang); w[:, names.index('RightArm')] += (hang * f)[:, 0]; w[:, names.index('Hips')] += (hang * (1 - f))[:, 0]
    low = ramp((1.112 - z) / .02)[:, None]; w = w * (1 - low); w[:, names.index('Hips')] += low[:, 0]; return w
K.apart = apart; wrote = K.write
def write(path, b, J, W, names, *rest):   # robe, girdle and lap hang from the hips and from nothing else
    for q, w in zip(b.parts, W):
        if q['tag'] != 'skin': w[:] = 0; w[:, names.index('Hips')] = 1
    wrote(path, b, J, W, names, *rest)
K.write = write; FREE = [None, None]
def shave(o):
    """The marble beard is one stone with the chest it lies on. Where the chest runs under it is guessed from the skin round about; what stands clear of that is beard. They are cut apart and both wounds closed, so that he can turn his head."""
    P = np.array([v.co for v in o.data.vertices]); N = np.array([v.normal for v in o.data.vertices]); hair = np.max([near(P, *q) for q in BEARD], 0) > .02
    fit = lambda p: np.stack([p[:, 0] ** i * (p[:, 2] - 1.45) ** j for i in range(5) for j in range(5 - i)], 1); skin = ~hair & (N[:, 1] < -.2) & (abs(P[:, 0] - at(.2, 0, 0)[0]) < .24) & (P[:, 2] > 1.24) & (P[:, 2] < 1.60) & (P[:, 1] > at(0, .75, 0)[1]); c = np.linalg.lstsq(fit(P[skin]), P[skin, 1], rcond=None)[0]; print('chest guessed from', skin.sum(), 'to', np.abs(fit(P[skin]) @ c - P[skin, 1]).mean().round(4))
    loose = hair & (P[:, 1] < fit(P) @ c - .005); FREE[:] = [P, loose.astype(float)]
    bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); kill = [f for f in bm.faces if 0 < sum(loose[v.index] for v in f.verts) < len(f.verts) and f.calc_center_median().z < 1.585]; bmesh.ops.delete(bm, geom=kill, context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    left = set(bm.verts); chips = []
    while left:
        stack = [left.pop()]; isle = list(stack)
        while stack:
            for e in stack.pop().link_edges:
                for y in e.verts:
                    if y in left: left.discard(y); stack.append(y); isle.append(y)
        if len(isle) < 400: chips += isle
    bmesh.ops.delete(bm, geom=chips, context='VERTS')
    for _ in range(12):   # a wound that crosses itself cannot be closed
        knot = [v for v in bm.verts if sum(e.is_boundary for e in v.link_edges) > 2 or not v.link_faces]
        if not knot: break
        bmesh.ops.delete(bm, geom=knot, context='VERTS')
    edge = [e for e in bm.edges if e.is_boundary and max(v.co.z for v in e.verts) < 1.62 and min(v.co.z for v in e.verts) > 1.2]; n = len(bm.faces); r = bmesh.ops.holes_fill(bm, edges=edge, sides=0); new = r['faces']; bmesh.ops.triangulate(bm, faces=new); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); print('still open', sum(e.is_boundary for e in bm.edges)); print('parted', len(kill), 'faces,', len(new), 'wounds closed'); tag = bm.verts.layers.float.new('patch'); [v.__setitem__(tag, 1.) for e in edge if e.is_valid for v in e.verts]; bm.to_mesh(o.data); bm.free()
V = mathutils.Vector; k = .12; C = (1.3, -1.1)
at = lambda x, y, z: (-(x - C[0]) * k, -(y - C[1]) * k, (z - 7.3) * k + .93)   # the scan's measure, facing +Y, to a man's, facing -Y
A, D = np.array([5.054, 4.338, 15.115]), np.array([-.6977, -.305, -.6482])      # the shaft of the trident in the scan: where it starts and which way it runs
J = {'Hips': (1.4, -1.2, 7.9), 'Spine1': (1.4, -1.35, 8.7), 'Spine2': (1.5, -1.4, 9.6), 'Chest': (1.6, -1.4, 10.7), 'Neck1': (1.3, -1.7, 12.9), 'Neck2': (.95, -1.6, 13.15), 'Head': (.6, -1.5, 13.4),
     'RightShoulder': (1.9, -1.0, 12.6), 'RightArm': (2.6, -.5, 12.9), 'RightForeArm': (4.4, 1.15, 13.1), 'RightHand': (4.4, 3.2, 13.9), 'RightMiddle1': (4.45, 3.8, 14.3),
     'LeftShoulder': (.6, -1.4, 12.2), 'LeftArm': (-.3, -1.3, 11.8), 'LeftForeArm': (-.75, -.6, 9.25), 'LeftHand': (-.3, 1.4, 10.4), 'LeftMiddle1': (-.1, 1.9, 10.5)}
for s, q in (('Right', 1), ('Left', -1)): J.update({s + 'Leg': (1.4 + q * .75, -1.2, 7.4), s + 'Shin': (1.4 + q * .8, -1.2, 3.8), s + 'Foot': (1.4 + q * .8, -1.2, .4), s + 'ToeBase': (1.4 + q * .8, -.2, 0)})

def join(ms):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in ms]; bpy.context.view_layer.objects.active = ms[0]; bpy.ops.object.join(); return bpy.context.object
def gone(p):
    p = np.array(p); q = p - A; t = q @ D; r = np.linalg.norm(q - t * D)
    return ((1.72 < t < 6.45 or t > 7.95) and r < .3 and p[0] < 4.6) or (t < -.05 and r < .4) or (t > 8.6 and r < .9) or (p[0] < -2.05 and p[2] < 11.2)   # the shaft between his hands, its two ends, the fork, the horse
def carve(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.002); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 7.72), plane_no=(0, 0, 1), clear_inner=True)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if gone(v.co)], context='VERTS'); seen = set(); best = []
    for v in bm.verts:   # the largest piece is he
        if v in seen: continue
        stack = [v]; seen.add(v); isle = []
        while stack:
            x = stack.pop(); isle.append(x)
            for e in x.link_edges:
                y = e.other_vert(x)
                if y not in seen: seen.add(y); stack.append(y)
        if len(isle) > len(best): best = isle
    keep = set(best); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in keep], context='VERTS'); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bm.to_mesh(o.data); bm.free()
def robe(hull):
    """A ring of cloth round the hips, let fall."""
    from scipy.spatial import ConvexHull
    P = np.array([v.co for v in hull.data.vertices]); q = P[(P[:, 2] > .97) & (P[:, 2] < 1.05)][:, :2]; h = q[ConvexHull(q).vertices]; c = h.mean(0); h = c + (h - c) * .9; nu, nv = 200, 90; top, L = 1.035, 1.85
    def out(a):
        d = np.array([np.cos(a), np.sin(a)]); e = np.roll(h, -1, 0) - h; w = h - c; den = e[:, 0] * d[1] - e[:, 1] * d[0]; t = (e[:, 0] * w[:, 1] - e[:, 1] * w[:, 0]) / np.where(abs(den) < 1e-9, 1e-9, den); u = (d[0] * w[:, 1] - d[1] * w[:, 0]) / np.where(abs(den) < 1e-9, 1e-9, den); ok = (t > 0) & (u >= -.001) & (u <= 1.001); return t[ok].max()
    rs = np.random.default_rng(5); ph = rs.random(3) * 6.28; co = []
    for j in range(nv):
        v = j / (nv - 1)
        for i in range(nu):
            a = i / nu * 2 * np.pi; f = .5 * np.sin(a * 13 + ph[0]) + .3 * np.sin(a * 21 + ph[1]) + .2 * np.sin(a * 34 + ph[2]); r = out(a) + .014 + min(v * 6, 1) * (.03 + .022 * f) + v ** 1.4 * .5; co.append((c[0] + np.cos(a) * r, c[1] + np.sin(a) * r, top + .012 * np.sin(a * 13 + ph[0]) - v * L))
    me = bpy.data.meshes.new('robe'); me.from_pydata(co, [], [(j * nu + i, (j + 1) * nu + i, (j + 1) * nu + (i + 1) % nu, j * nu + (i + 1) % nu) for j in range(nv - 1) for i in range(nu)]); o = bpy.data.objects.new('robe', me); bpy.context.scene.collection.objects.link(o)
    uv = me.uv_layers.new()
    for p in me.polygons:
        for n, l in enumerate(p.loop_indices): i, j = p.vertices[n] % nu, p.vertices[n] // nu; uv.data[l].uv = ((i + (nu if i == 0 and p.vertices[(n + 1) % 4] % nu != 1 and max(x % nu for x in p.vertices) == nu - 1 else 0)) / nu * .998 + .001, .999 - j / (nv - 1) * .998)
    return [girdle(h, c, out, top), lap(h, c, out, top)], drop(o, hull, [1. if i // nu < 2 else max(0, .3 - i // nu * .03) for i in range(nu * nv)], frames=50, shrink=-.12, bend=.6, keep=.01)

def lap(h, c, out, top, nu=160, nv=14):
    """Cloth gathered from the girdle in to his waist, so that nobody looks down into the robe."""
    ph = np.random.default_rng(9).random(3) * 6.28; co = []
    for j in range(nv):
        v = j / (nv - 1)
        for i in range(nu):
            a = i / nu * 2 * np.pi; r = out(a) * (1 - v * .72); f = np.sin(a * 11 + ph[0] + v) * .5 + np.sin(a * 19 + ph[1] - v * 2) * .3 + np.sin(a * 29 + ph[2]) * .2; co.append((c[0] + np.cos(a) * r, c[1] + np.sin(a) * r, top + .010 + .055 * np.sin(v * 1.6) + f * .016 * np.sin(min(1, v * 1.4) * np.pi)))
    me = bpy.data.meshes.new('lap'); me.from_pydata(co, [], [(j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu)]); o = bpy.data.objects.new('lap', me); bpy.context.scene.collection.objects.link(o); uv = me.uv_layers.new()
    for f, p in enumerate(me.polygons):
        j, i = f // nu, f % nu; p.use_smooth = True
        for l, (u, v) in zip(p.loop_indices, ((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[l].uv = ((i + u) / nu * .998 + .001, (j + v) / nv * .15 + .6)
    return o
def girdle(h, c, out, top, nu=240, nv=18):
    """The robe's upper edge, rolled and knotted round itself."""
    co = []; rs = np.random.default_rng(2); ph = rs.random(4) * 6.28
    for i in range(nu):
        a = i / nu * 2 * np.pi; r = out(a); n = np.array([np.cos(a), np.sin(a)]); z = top + .012 * np.sin(a * 3 + ph[3])
        for j in range(nv):
            b = j / nv * 2 * np.pi; t = b + a * 7; q = .030 * (1 + .22 * np.sin(t * 3 + ph[0]) + .14 * np.sin(t * 5 + a * 5 + ph[1]) + .2 * np.sin(a * 5 + ph[2])); co.append((*(c + n * (r + .012 + np.cos(b) * q)), z + np.sin(b) * q * 1.25))
    me = bpy.data.meshes.new('girdle'); me.from_pydata(co, [], [(i * nv + j, ((i + 1) % nu) * nv + j, ((i + 1) % nu) * nv + (j + 1) % nv, i * nv + (j + 1) % nv) for i in range(nu) for j in range(nv)]); o = bpy.data.objects.new('girdle', me); bpy.context.scene.collection.objects.link(o); uv = me.uv_layers.new()
    for f, p in enumerate(me.polygons):
        i, j = f // nv, f % nv; p.use_smooth = True
        for l, (u, v) in zip(p.loop_indices, ((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[l].uv = ((i + u) / nu * .998 + .001, (j + v) / nv * .12 + .4)
    return o
def ferryman(src, linen, out):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); bpy.context.view_layer.update(); ms = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in ms: freeze(o, mathutils.Matrix.Identity(4))
    high = join(ms); carve(high); high.data.transform(mathutils.Matrix(((-k, 0, 0, C[0] * k), (0, -k, 0, C[1] * k), (0, 0, k, .93 - 7.3 * k), (0, 0, 0, 1)))); [setattr(p, 'use_smooth', True) for p in high.data.polygons]
    low = high.copy(); low.data = high.data.copy(); bpy.context.scene.collection.objects.link(low); m = low.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .0055; settle(low); m = low.modifiers.new('s', 'SHRINKWRAP'); m.target = high; settle(low)
    hull = low.copy(); hull.data = low.data.copy(); bpy.context.scene.collection.objects.link(hull); m = hull.modifiers.new('d', 'DECIMATE'); m.ratio = .06; settle(hull); belt, cloth = robe(hull); bpy.data.objects.remove(hull)
    m = low.modifiers.new('d', 'DECIMATE'); m.ratio = 42000 / sum(len(p.vertices) - 2 for p in low.data.polygons); settle(low); shave(low); patch = [d.value for d in low.data.attributes['patch'].data]; low.data.attributes.remove(low.data.attributes['patch']); [setattr(p, 'use_smooth', True) for p in low.data.polygons]; low.data.uv_layers.clear() if hasattr(low.data.uv_layers, 'clear') else None; unwrap(low)
    nor = bake_from(high, low, TILE, 'NORMAL', .02); ao = bake_from(high, low, TILE, 'AO', .02)[..., 0]; edge = bake_from(high, low, TILE, 'EMIT', .02)[..., 0]; bpy.data.objects.remove(high); low.data.materials.clear()
    # Hoary hair, drowned skin, the cloth on his arm as dark as his robe
    H, F = V(at(.1, -1.4, 14.0)), V(at(-1.15, -.35, 13.65)); wool = bake(low, [float(((v.co - H).length < .22 or ((v.co - V(at(.2, -.3, 12.3))).length < .155)) and (v.co - F).length > .085 and not (v.co.z < 1.61 and v.co.y > .05)) for v in low.data.vertices])
    f = np.ones((TILE, TILE), np.float32); a, c = cloud(3, (60 * TILE / 1024, 1), (14 * TILE / 1024, .6)), cloud(8, (5 * TILE / 1024, 1), (2 * TILE / 1024, .5)); e = np.clip((edge - .5) * 6, -1, 1); scar = np.clip(bake(low, patch) * 1.5, 0, 1); ao = np.maximum(ao, scar * .7); ao = ao * (1 - scar) + .72 * scar; shade = np.clip(ao * 1.1, 0, 1) ** 1.4
    # Pores, cracks and salt: the scan is smooth, and he is seen from a man's height
    h = cloud(21, (9, 1), (3.5, .8), (1.6, .5)) * .8 + np.minimum(cloud(22, (22, 1), (7, .5)), 0) * 1.2; gy, gx = np.gradient(h); nor = nor * (1 - scar[..., None]) + np.array([.5, .5, 1.]) * scar[..., None]; nor[..., 0] -= gx * .30; nor[..., 1] += gy * .30; v = nor * 2 - 1; nor = (v / np.linalg.norm(v, axis=-1, keepdims=True) * .5 + .5).astype(np.float32); e = np.clip(e * (1 - scar) + h * .10, -1, 1)
    w = np.clip(wool, 0, 1)[..., None]; skin = np.array([.30, .305, .28]) * (1 + a * .13 + c * .05 + e * .18)[..., None] * (.22 + .78 * shade[..., None]) + np.array([.05, .0, -.02]) * np.clip(-a, 0, 1)[..., None]; hoar = np.array([.50, .50, .48]) * (1 + e * .35)[..., None] * (.10 + .9 * shade[..., None]); rgb = np.clip(skin * (1 - w) + hoar * w, 0, 1)
    r = np.clip(.66 + h * .05 + a * .07 + c * .03 + (1 - shade) * .2 + w[..., 0] * .15, .25, .95); b = Body(); b.add(low, b.tile(np.dstack([rgb, f]).astype(np.float32), r.astype(np.float32), f * 0, nor), tag='skin')
    base, rr, m0, n0 = weave(linen, (.045, .047, .052), 5, 8); grime = cloud(11, (40 * TILE / 1024, 1), (10 * TILE / 1024, .6)); base[..., :3] = np.clip(base[..., :3] * (1 + grime[..., None] * .22), 0, 1); b.add(cloth, b.tile(base, np.clip(rr - .28 + grime * .08, .3, 1), m0, n0), tris=20000, tag='skirt'); [b.add(q, 1, tag='belt') for q in belt]
    finish(b, fists({n: at(*v) for n, v in J.items()}), out, 'charon', 'skin', hull=.02, fists=True)
    p = [at(*(A + D * t)) for t in (.8, 7.2)]; print('OAR (game axes) right fist, left fist', [np.round(B.g2(np.array(q)), 4).tolist() for q in p], 'eyes about', np.round(B.g2(np.array(at(-1.15, -.35, 13.65))), 3))
if __name__ == '__main__': ferryman(*sys.argv[1:4])
