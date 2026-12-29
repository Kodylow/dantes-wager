"""python3 farinata.py <linen folder> <shade.glb, unpacked> <out.glb> : Farinata degli Uberti from the belt up, a captain of 1260: padded coat and mail, a surcoat, a mail collar, the great helm, a cloak, his arms folded.
The man under it is our own shade; cloth and collar are dropped on him by cloth simulations; everything is baked to one thin still mesh. He faces +Y in here, his left is -X. Measures are a man's."""
import bpy, bmesh, mathutils, numpy as np, os, sys
import throng as T, bodies as K
from bodies import settle, unwrap, bake_from, drop, bake, TILE
V = mathutils.Vector; aim, turn, X = T.aim, T.turn, T.X
def folded(r):
    """Shoulders back, chin up, one forearm on the other: "erect with breast and front"."""
    turn(r, 'Chest', X, 7); turn(r, 'Neck1', X, 2)
    for s, k, up, low in (('Left', -1, (.52, .52, -1), (-1, .50, -.02)), ('Right', 1, (.52, .44, -1), (-1, .62, .24))):
        aim(r, s + 'Arm', s + 'ForeArm', (k * up[0], up[1], up[2])); aim(r, s + 'ForeArm', s + 'Hand', (k * low[0], low[1], low[2])); aim(r, s + 'Hand', s + 'Middle1', (k * -1, .02 if s == 'Left' else .16, .1))
def spread(r):
    folded(r)
    for s, k in (('Left', -1), ('Right', 1)): aim(r, s + 'Arm', s + 'ForeArm', (k, 0, -.12)); aim(r, s + 'ForeArm', s + 'Hand', (k, 0, 0))
def dup(o):
    c = o.copy(); c.data = o.data.copy(); c.modifiers.clear(); bpy.context.scene.collection.objects.link(c); return c
def solid(o, size): m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = size; settle(o)
def swell(o, by, smooth=0): m = o.modifiers.new('d', 'DISPLACE'); m.strength = by; m.mid_level = 0; settle(o); (lambda m: (setattr(m, 'iterations', smooth), setattr(m, 'factor', .5), settle(o)))(o.modifiers.new('s', 'SMOOTH')) if smooth else None
def verts(o): return np.array([v.co for v in o.data.vertices])
def reach(P, c, A, wide=.16):
    """How far these points go from c at each angle. Angle 0 is ahead."""
    W = P[:, :2] - c; ang, rad = np.arctan2(W[:, 0], W[:, 1]), np.hypot(W[:, 0], W[:, 1]); return np.array([rad[np.abs((ang - a + np.pi) % (2 * np.pi) - np.pi) < wide].max(initial=0) for a in A])
def even(r, n=7): return np.convolve(np.r_[r[-n:], r, r[:n]], np.ones(n) / n, 'same')[n:-n]
def grid(name, rows, ring=True):
    nu, nv = len(rows[0]), len(rows); o = T.sheet(name, np.concatenate(rows), nu, nv, ring); n = nu if ring else nu - 1; f = np.arange(n * (nv - 1)); i, j = f % n, f // n; uv = np.stack([np.stack([(i + a) / n, (j + b) / (nv - 1)], 1) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))], 1); o.data.uv_layers.new().data.foreach_set('uv', uv.astype(np.float32).ravel()); return o
def outward(o): bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free(); return o
def tagged(o, n): a = o.data.attributes.new('part', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.full(len(o.data.vertices), float(n), np.float32)); return o
MAIL, CLOTH, IRON, STRAP, CLOAK = range(5)
def helm(at):
    """The great helm: flat crown, a ridge down the face, two sights, breaths low on either cheek, three bands and their rivets. Returns the sculpture and a thin one, laid along the same edges."""
    prof = np.array([(-.075, .136, .150), (0, .139, .154), (.13, .141, .156), (.225, .131, .145), (.262, .115, .128), (.280, .070, .078), (.283, .002, .002)]); d = np.r_[0, np.cumsum(np.hypot(np.diff(prof[:, 0]), np.diff(prof[:, 2])))]; bands = (-.066, .137, .222)
    def shell(name, A, s, hole, bulge):
        z, rx, ry = (np.interp(s, d, prof[:, i]) for i in range(3)); co = []
        for j in range(len(s)):
            f = 2.35; r = (np.abs(np.sin(A)) ** f / rx[j] ** f + np.abs(np.cos(A)) ** f / ry[j] ** f) ** (-1 / f); face = np.where(np.cos(A) > 0, np.exp(-(np.sin(A) / .16) ** 2), 0); r = r + face * .014 * np.clip((.26 - z[j]) / .05, 0, 1)
            for y in bands: r = r + .0042 * np.clip(1.6 - np.abs(z[j] - y) / .0075, 0, 1) * bulge
            co.append(np.stack([np.sin(A) * r, np.cos(A) * r, np.full(len(A), z[j])], 1))
        o = grid(name, co); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if hole(f.calc_center_median())], context='FACES'); bm.to_mesh(o.data); bm.free(); return o
    sight = lambda p: p.y > 0 and .158 < p.z < .1735 and .012 < abs(p.x) < .112
    breath = lambda p: p.y > 0 and -.03 < p.z < .10 and .036 < abs(p.x) < .092 and ((p.z + .03) % .0325) < .0145 and ((abs(p.x) - .036) % .0195) < .0085
    o = shell('helm', np.arange(420) / 420 * 2 * np.pi, np.linspace(0, d[-1], 260), lambda p: sight(p) or breath(p), 1); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = .004; m.offset = -1; settle(o)
    side = np.r_[.073, .16, .26, .37, .48, .60, .72, .83, np.linspace(.95, np.pi - .12, 20)]; up = lambda y: np.interp(y, prof[:, 0], d); lines = np.unique(np.round([.158, .1735, -.075, -.03, 0, .035, .07, .10, .185, .20, .245, .262, .271, .28, .283] + [y + e for y in bands for e in (-.0085, -.0045, .0045, .0115)], 4))
    thin = shell('helm-thin', np.r_[0, side, np.pi, 2 * np.pi - side[::-1]], up(np.clip(lines, -.075, .283)), sight, 1); s = np.linspace(0, d[-1], 260); z, rx, ry = (np.interp(s, d, prof[:, i]) for i in range(3)); s = s / d[-1]; bits = [o]
    ridge = [np.stack([np.array([-.011, -.008, .008, .011]), np.array([.002, .007, .007, .002]) + np.interp(z_, z, ry) + .012, np.full(4, z_)], 1) for z_ in np.linspace(-.06, .215, 40)]; q = grid('ridge', ridge, False); bits.append(q); flat = [thin, grid('ridge', ridge[::6] + ridge[-1:], False)]
    for x, k0, k1 in ((thin, 0, .965), (flat[1], .97, .03)):   # both on the one sheet
        for l in x.data.uv_layers[0].data: l.uv = (k0 + l.uv[0] * k1, l.uv[1])
    for y in (-.066, .137, .222):
        for a in np.arange(26) / 26 * 2 * np.pi:
            j = int(np.argmin(abs(z - y) + (s > .8))); f = 2.35; r = (abs(np.sin(a)) ** f / rx[j] ** f + abs(np.cos(a)) ** f / ry[j] ** f) ** (-1 / f) + .006; bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=.0045, location=(np.sin(a) * r, np.cos(a) * r, y)); b = bpy.context.object; bpy.ops.object.transform_apply(); bits.append(b)
    bpy.ops.object.select_all(action='DESELECT'); [b.select_set(True) for b in bits]; bpy.context.view_layer.objects.active = o; bpy.ops.object.join(); bpy.ops.object.select_all(action='DESELECT'); [b.select_set(True) for b in flat]; bpy.context.view_layer.objects.active = thin; bpy.ops.object.join(); [x.data.transform(mathutils.Matrix.Translation(at) @ mathutils.Matrix.Rotation(np.radians(3), 4, 'X')) for x in (o, thin)]; return o, thin
def sculpt(shade):
    bpy.ops.wm.read_factory_settings(use_empty=True); bare, _, nk, *_, gr = T.body(shade, spread); bare.name = 'bare'; bare.data.transform(mathutils.Matrix.Diagonal((1.12, 1.10, 1, 1)) @ mathutils.Matrix.Translation((-nk.x, -nk.y, -gr))); solid(bare, .010); swell(bare, .021, 7); trunk = verts(bare); trunk = trunk[abs(trunk[:, 0]) < .235]; bpy.data.objects.remove(bare)
    man, head, neck, q, hips, ground = T.body(shade, folded); sc = bpy.context.scene; rs = np.random.default_rng(4)
    man.data.transform(mathutils.Matrix.Translation((neck.x * -1, -neck.y, -ground))); move = V((-neck.x, -neck.y, -ground)); head, neck = head + move, neck + move
    man.data.transform(mathutils.Matrix.Diagonal((1.12, 1.10, 1, 1))); print('HEAD', head[:], 'NECK', neck[:])
    # Which of him is arm: outside the ribs, or ahead of the breast
    solid(man, .010); swell(man, .021, 7); P = verts(man); N = neck.z
    coat = dup(man); solid(coat, .0055); cp = verts(coat)
    nm = np.array([v.normal[:] for v in coat.data.vertices]); cp = cp + nm * (.0045 * np.sin(cp[:, 2] * 95 + 5 * np.sin(cp[:, 0] * 21) + 3 * np.sin(cp[:, 1] * 33)) * (cp[:, 2] > .9))[:, None]; coat.data.vertices.foreach_set('co', cp.astype(np.float32).ravel()); coat.data.update()   # mail sags in rolls over the padding
    A = np.arange(200) / 200 * 2 * np.pi; c = np.array([0., -.02])
    rows = []; R = np.zeros(200); ph = rs.uniform(0, 6, 6)
    for z in np.linspace(N - .03, .42, 114):
        near = trunk[np.abs(trunk[:, 2] - z) < .02]; r = even(np.maximum(reach(near, c, A, .2), .09), 11); R = np.maximum(R * .998, r) if z < 1.0 else r; r = R; t = (N - z) / N; belt = np.exp(-((z - 1.03) / .05) ** 2); below = np.clip((1.0 - z) / .5, 0, 1)
        fold = (.003 + .013 * np.clip((N - .10 - z) / .3, 0, 1) + .03 * below) * np.sin(A * 15 + 2 * np.sin(A * 3 + ph[0]) + .8 * np.sin(z * 9 + ph[1])) + (.003 + .012 * below) * np.sin(A * 31 + np.sin(A * 5 + ph[2]) * 2); r = r + .004 + .008 * np.clip((N - .03 - z) / .10, 0, 1) + .05 * below + fold * (1 - .7 * belt) - .004 * belt; rows.append(np.stack([c[0] + np.sin(A) * r, c[1] + np.cos(A) * r, np.full(200, z)], 1))
    surcoat = grid('surcoat', rows); m = surcoat.modifiers.new('s', 'SUBSURF'); m.levels = 1; settle(surcoat);
    strap = []; B = 1.03
    ring = min(rows, key=lambda r: abs(r[0][2] - B)); d = ring[:, :2] - c; r = even(np.hypot(*d.T), 9); prof = [(-.022, .003), (-.021, .009), (0, .011), (.021, .009), (.022, .003), (0, .0)]; strap = grid('belt', [np.stack([c[0] + np.sin(A) * (r + o), c[1] + np.cos(A) * (r + o), np.full(200, B + h) + .006 * np.sin(A)], 1) for h, o in prof + prof[:1]])
    front = c[1] + r[0] + .012; bk = []
    for x, y, w, h in ((-.0, .034, .062, .009), (0, -.034, .062, .009), (-.034, 0, .009, .075), (.034, 0, .009, .075), (0, 0, .062, .007)): bpy.ops.mesh.primitive_cube_add(size=1); b = bpy.context.object; b.data.transform(mathutils.Matrix.Translation((x, front, B + y)) @ mathutils.Matrix.Diagonal((w, .010, h, 1))); bk.append(b)
    bpy.ops.object.select_all(action='DESELECT'); [b.select_set(True) for b in bk]; bpy.context.view_layer.objects.active = bk[0]; bpy.ops.object.join(); buckle = bk[0]; m = buckle.modifiers.new('b', 'BEVEL'); m.width = .002; m.segments = 2; settle(buckle)
    # The mail collar falls from inside the helm on to the shoulders; the cloak lies on that and falls behind him.
    hull = dup(man); hull2 = dup(surcoat); bpy.ops.object.select_all(action='DESELECT'); hull.select_set(True); hull2.select_set(True); bpy.context.view_layer.objects.active = hull; bpy.ops.object.join(); solid(hull, .012); H = verts(hull); nu = 180; A2 = np.arange(nu) / nu * 2 * np.pi; rows = []
    for j in range(46): t = j / 45; k = .105 + .165 * t ** .85; e = 1 + .30 * t * np.abs(np.sin(A2)); u = max(0, (t - .3) / .7); k = .108 + .012 * min(1, t / .3) + .17 * u ** .9; e = 1 + .30 * u * np.abs(np.sin(A2)); rows.append(np.stack([np.sin(A2) * k * e, np.cos(A2) * k * (1 - .10 * u) + .005, np.full(nu, N + .13 - .115 * min(1, t / .3) - .035 * u ** 1.5)], 1))
    collar = drop(grid('collar', rows), hull, [1. if j < 12 else 0 for j in range(46) for _ in range(nu)], 46, .0, .05, .011, False); m = collar.modifiers.new('s', 'SUBSURF'); m.levels = 1; settle(collar);
    both = dup(collar); keep = dup(hull); bpy.ops.object.select_all(action='DESELECT'); keep.select_set(True); both.select_set(True); bpy.context.view_layer.objects.active = keep; bpy.ops.object.join(); solid(keep, .013); H = verts(keep)
    nu = 190; S = np.linspace(np.radians(80), np.radians(280), nu); rows = []; R = np.zeros(nu); top = N - .02
    wide = lambda z: np.convolve(np.pad(reach(H[np.abs(H[:, 2] - z) < .02], np.array([0., -.03]), S, .15), 5, 'edge'), np.ones(11) / 11, 'valid'); first = wide(top) + .016; hs = [N + .062 - .06 * (j / 16) ** 2 for j in range(16)] + list(np.linspace(top, .30, 120)); K_ = []; R = np.zeros(nu)
    for j, z in enumerate(hs):
        r = np.minimum(wide(z), .40); R = np.maximum(R * .99, r); K_.append(np.maximum(.15 * (1 - j / 16) + first * j / 16, r * (j > 5)) if j < 16 else R)
    from scipy.ndimage import gaussian_filter1d; K_ = np.maximum(gaussian_filter1d(np.array(K_), 5, axis=0), np.array(K_) - .012)
    for j, z in enumerate(hs):
        t = max(0, (top - z) / top); lift = min(1, j / 16); u = min(1, t * 1.6); fold = (.004 + .038 * u * (.6 + .4 * np.sin(S * 5 + ph[5]))) * (1 - 2 * np.abs(np.sin(S * 8.5 + 1.2 * np.sin(S * 3 + ph[3]) + .5 * np.sin(z * 7 + S * 2))) ** .8) + (.002 + .010 * t) * np.sin(S * 37 + 2 * np.sin(S * 7) + z * 5 + ph[4])
        k = K_[j] + (.042 + .036 * u) * lift + .05 * t + fold * lift; rows.append(np.stack([np.sin(S) * k, np.cos(S) * k - .03, np.full(nu, z)], 1))
    cloak = grid('cloak', rows, False); m = cloak.modifiers.new('l', 'SMOOTH'); m.iterations = 4; settle(cloak); m = cloak.modifiers.new('s', 'SUBSURF'); m.levels = 1; settle(cloak);
    for o in (hull, keep): bpy.data.objects.remove(o)
    # What of him is under the surcoat is never seen
    from mathutils.bvhtree import BVHTree
    cover = BVHTree.FromObject(surcoat, bpy.context.evaluated_depsgraph_get()); top, axis = N - .02, V((0, -.02, 0)); bm = bmesh.new(); bm.from_mesh(man.data)
    def under(p):
        if p.z > top or p.z < .43: return p.z < .43
        d = V((p.x, p.y + .02, 0)); r = d.length; hit = cover.ray_cast(V((0, -.02, p.z)), d.normalized()); return hit[0] is not None and hit[3] > r + .004
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if under(f.calc_center_median())], context='FACES'); bm.to_mesh(man.data); bm.free(); tagged(man, MAIL)
    iron, plain = helm(V((0, .012, N + .115))); tagged(plain, IRON); return {0: man, 3: plain}, [tagged(coat, MAIL), tagged(collar, MAIL), tagged(surcoat, CLOTH), tagged(iron, IRON), tagged(strap, STRAP), tagged(buckle, IRON), tagged(cloak, CLOAK)], N
if __name__ == '__main__':
    linen, shade, out = sys.argv[1:4]; instead, parts, N = sculpt(shade); lows = []; budget = [16000, 4000, 7000, 6000, 800, 400, 7000]
    for i, (o, n) in enumerate(zip(parts, budget)):
        outward(o); have = sum(len(p.vertices) - 2 for p in o.data.polygons); l = outward(instead[i]) if i in instead else dup(o); have = sum(len(p.vertices) - 2 for p in l.data.polygons); m = l.modifiers.new('d', 'DECIMATE'); m.ratio = 1 if i == 3 else min(1, n / have); settle(l); lows.append(l); print('PART', o.name, have, '->', sum(len(p.vertices) - 2 for p in l.data.polygons), 'z', verts(o)[:, 2].min().round(2), verts(o)[:, 2].max().round(2), flush=True)
    # Woven things keep the flat sheet they were cut from; only the mail coat and the buckle have to be cut up. Each has its own piece of the one texture.
    for l, (x0, y0, x1, y1) in zip(lows, ((0, 0, 1, .46), (.40, .78, 1, .90), (0, .465, .5, .775), (0, .78, .395, 1), (.40, .905, 1, .925), (.40, .93, .60, 1), (.505, .465, 1, .775))):
        if l is lows[0] or l is lows[5]:
            while l.data.uv_layers: l.data.uv_layers.remove(l.data.uv_layers[0])
            unwrap(l)
        u = l.data.uv_layers[0]; u.name = 'uv'; q = np.empty(len(u.data) * 2, np.float32); u.data.foreach_get('uv', q); q = q.reshape(-1, 2); lo, hi = q.min(0), q.max(0); print('UV', l.name, lo.round(3), hi.round(3)); q = (q - lo) / (hi - lo) * [x1 - x0 - .006, y1 - y0 - .006] + [x0 + .003, y0 + .003]; u.data.foreach_set('uv', q.astype(np.float32).ravel()); l.data.uv_layers.active = u; u.active_render = True
    def join(os): bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os]; bpy.context.view_layer.objects.active = os[0]; bpy.ops.object.join(); [setattr(p, 'use_smooth', True) for p in os[0].data.polygons]; return os[0]
    def trim(o):   # nothing under the edge of the tomb
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, .40), plane_no=(0, 0, 1), clear_inner=True); bm.to_mesh(o.data); bm.free()
    high, low = join(parts), join(lows); trim(high); trim(low); 
    if os.environ.get('LOOK'): bpy.data.objects.remove(low); bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True); print('LOOKED'); sys.exit()
    n = bake_from(high, low, TILE, 'NORMAL', .012); ao = bake_from(high, low, TILE, 'AO', .012)[..., 0]; edge = np.clip((bake_from(high, low, TILE, 'EMIT', .012)[..., 0] - .5) * 6, -1, 1); P = bake_from(high, low, TILE, 'POS', .012) - 4
    part = np.array([d.value for d in low.data.attributes['part'].data]); w = [np.clip(bake(low, (part == k).astype(float)) * 1.0, 0, 1) for k in range(5)]; tot = np.maximum(sum(w), .01); w = [x / tot for x in w]
    f = TILE / 1024; g1, g2, g3 = K.grain(P, 3, (.22, 1), (.06, .6)), K.grain(P, 5, (.030, 1), (.010, .6)), K.grain(P, 8, (.006, 1)); hollow = np.clip(ao * 1.15, 0, 1) ** 1.3
    # Rings of mail, laid flat on whichever way the surface looks
    pu, pv = np.gradient(P, axis=1), np.gradient(P, axis=0); face = np.abs(np.cross(pu, pv)).argmax(-1); c = .0125; rows = np.where(face == 2, P[..., 1], P[..., 2]) / (c * .8); rn = np.floor(rows); u = np.where(face == 0, P[..., 1], P[..., 0]) / c + (rn % 2) * .5; d = np.hypot(u - np.round(u), (rows - rn - .5) * .8); mail = np.clip(1 - np.abs(d - .36) / .16, 0, 1) ** .6
    weft = np.tile(np.asarray(K.Image.open(f'{linen}/linen_nor_gl.jpg').convert('RGB').resize((TILE // 8,) * 2, K.Image.LANCZOS), np.float32) / 255, (8, 8, 1)); h = w[MAIL] * mail * 2.6 + (w[CLOTH] + w[CLOAK]) * g3 * .12 + w[IRON] * (np.minimum(g2, -.9) * .8 + g3 * .05); gy, gx = np.gradient(h); v = n * 2 - 1; v[..., 0] -= gx * .55; v[..., 1] += gy * .55; cloth = (w[CLOTH] + w[CLOAK])[..., None]; v[..., :2] += (weft[..., :2] - .5) * .7 * cloth; n = v / np.linalg.norm(v, axis=-1, keepdims=True) * .5 + .5
    ash = np.clip(g1 * .5 + .2, 0, 1); burnt = np.clip((1.15 - P[..., 2]) * 1.6 + g1 * .25, 0, 1); rgb = lambda *q: np.array(q)
    base = w[MAIL][..., None] * rgb(.40, .385, .37) * (.22 + .78 * mail)[..., None] * (1 + g1 * .12)[..., None] + w[CLOTH][..., None] * (rgb(.30, .055, .045) * (1 + g1 * .22 + g2 * .10)[..., None] * (1 - burnt * .75)[..., None] + rgb(.05, .045, .04) * burnt[..., None]) + w[CLOAK][..., None] * (rgb(.085, .075, .075) * (1 + g1 * .3 + g2 * .1)[..., None]) + w[IRON][..., None] * (rgb(.40, .39, .39) * (1 + g2 * .10 + edge * .45)[..., None] - rgb(.02, .10, .15) * np.clip(g1 + g2 * .5, 0, 1)[..., None]) + w[STRAP][..., None] * rgb(.13, .075, .045)
    base = np.clip(base * (.18 + .82 * hollow)[..., None], 0, 1); rough = np.clip(w[MAIL] * .42 + w[CLOTH] * .93 + w[CLOAK] * .95 + w[IRON] * (.40 + g2 * .07 + ash * .12) + w[STRAP] * .6 + (1 - hollow) * .2, .2, 1); metal = np.clip(w[MAIL] * (.55 + .4 * mail) + w[IRON] * .92, 0, 1) * hollow
    through = (P[..., 2] < -1) & (w[IRON] > .5); base[through] = .004; rough[through] = 1; metal[through] = 0; n[through] = (.5, .5, 1)   # the breaths are painted: nothing of the thin helm stands there in the sculpture
    K.freeze(low, mathutils.Matrix.Rotation(np.pi, 4, 'Z')); m = bpy.data.materials.new('farinata'); m.use_nodes = True; nt = m.node_tree; pr = nt.nodes['Principled BSDF']; im = lambda a, col: (lambda i: (setattr(i.colorspace_settings, 'name', 'sRGB' if col else 'Non-Color'), i.pixels.foreach_set(np.dstack([a, np.ones((TILE, TILE))]).astype(np.float32)[::-1].ravel()), i.pack(), i)[-1])(bpy.data.images.new('t', TILE, TILE))
    def tex(a, col): t = nt.nodes.new('ShaderNodeTexImage'); t.image = im(a, col); return t
    nt.links.new(tex(base, True).outputs[0], pr.inputs['Base Color']); sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tex(np.dstack([hollow, rough, metal]), False).outputs[0], sep.inputs[0]); nt.links.new(sep.outputs[1], pr.inputs['Roughness']); nt.links.new(sep.outputs[2], pr.inputs['Metallic']); nn = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tex(n, False).outputs[0], nn.inputs['Color']); nt.links.new(nn.outputs[0], pr.inputs['Normal'])
    low.data.materials.clear(); low.data.materials.append(m); low.data.attributes.remove(low.data.attributes['part']); low.name = 'farinata'; bpy.data.objects.remove(high); bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True); print('WROTE', out, os.path.getsize(out) / 1e6, 'neck', N)
