"""python3 glutton.py <folder of sources, as for bodies.py> <out.glb> : Ciacco, "the pig", Florence's glutton: our own bare man, put to flesh. He faces -Y in here, his left is +X, in metres.
The fat is laid on as masses, one resting on the next, then all of it is closed under one skin, so that the folds fall where the masses meet. Needs scikit-image."""
import bpy, bmesh, mathutils, numpy as np, os, sys
import bodies as K
from bodies import settle, TILE
OPEN = np.radians(24)   # his arms are held off his sides, or the fat would grow into them
# centre, radii, tilt about X in degrees; anything off the middle is there twice
FLESH = [((0, -.075, 1.13), (.225, .180, .155), 0, .022), ((0, -.110, .950), (.275, .225, .150), -8, .016), ((0, -.02, 1.30), (.205, .125, .13), 0, .05), ((.098, -.115, 1.262), (.105, .082, .076), 14, .020),
    ((.140, .02, 1.090), (.145, .135, .066), 0, .020), ((.150, .02, .985), (.155, .155, .078), 0, .022), ((.085, .080, 1.240), (.130, .066, .060), 0, .022), ((.085, .080, 1.130), (.135, .074, .058), 0, .022), ((.098, .080, .860), (.130, .130, .125), 0, .030),
    ((.112, -.002, .740), (.108, .118, .200), 0, .045), ((.128, .004, .565), (.082, .086, .100), 0, .035), ((.142, .044, .360), (.066, .072, .140), 0, .050), ((.150, .058, .150), (.050, .056, .060), 0, .035),
    ((0, -.028, 1.462), (.112, .092, .046), -12, .016), ((0, -.046, 1.512), (.082, .076, .042), -14, .016), ((.038, -.034, 1.580), (.040, .044, .050), 0, .035), ((0, .064, 1.505), (.070, .046, .040), 0, .020), ((.09, .02, 1.41), (.13, .075, .062), 0, .055)]
def opened(p):
    """The arm turned out about the shoulder; what is on the ribs stays."""
    p = np.array(p, float).reshape(-1, 3); s = np.where(p[:, 0] < 0, -1., 1.); x, z = np.abs(p[:, 0]), p[:, 2]; at = np.array(K.MAN['LeftArm']); edge = .2 + np.clip(1.4 - z, -.1, 1) * .25; wide = np.where(z > 1.28, .045, .045 - .037 * np.clip((1.28 - z) / .05, 0, 1)); w = np.clip((x - edge) / wide * .5 + .5, 0, 1); a = w * w * (3 - 2 * w) * OPEN
    dx, dz = x - at[0], z - at[2]; return np.stack([s * (at[0] + dx * np.cos(a) - dz * np.sin(a)), p[:, 1], at[2] + dx * np.sin(a) + dz * np.cos(a)], 1)
def move(o, f): v = np.array([q.co for q in o.data.vertices]); o.data.vertices.foreach_set('co', f(v).astype(np.float32).ravel()); o.data.update()
def fat(src):
    high = K.man(src); J = {k: tuple(opened(p)[0]) if any(x in k for x in ('Arm', 'Hand', *K.FINGERS)) and k != 'LeftArm' else p for k, p in K.MAN.items()}; move(high, opened); lumps = [(np.array([k * c[0], c[1], c[2]]), r, mathutils.Matrix.Rotation(np.radians(tilt), 3, 'X'), soft) for c, r, tilt, soft in FLESH for k in ((1, -1) if c[0] else (1,))]
    V = lambda n, k: np.array(J['Left' + n]) * [k, 1, 1]
    for k in (1, -1):
        a, e, h = V('Arm', k), V('ForeArm', k), V('Hand', k); along = lambda d: mathutils.Vector(d).to_track_quat('Z', 'Y').to_matrix()
        lumps += [(a + (e - a) * .50 + [0, .012, -.016], (.070, .074, .160), along(e - a), .05), (e + (h - e) * .34, (.054, .054, .125), along(h - e), .04)]
    # Distances to him and to every mass on one grid; each mass is melted in by its own measure, a little where two should fold, more where flesh runs on.
    from scipy.spatial import cKDTree; from skimage.measure import marching_cubes
    v = np.array([q.co for q in high.data.vertices]); nr = np.empty(len(v) * 3, np.float32); high.data.vertex_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3); lo, hi = v.min(0) - .05, v.max(0) + .05; lo[1] -= .22; hi[1] += .1; S = .006
    ax = [np.arange(lo[i], hi[i], S) for i in range(3)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).astype(np.float32); d, i = cKDTree(v).query(G.reshape(-1, 3), distance_upper_bound=.16, workers=-1); far = ~np.isfinite(d); i[far] = 0; q = G.reshape(-1, 3) - v[i]; side = np.einsum('ij,ij->i', q, nr[i]); D = np.where(far, .16, np.where(np.abs(side) < .5 * d, d * np.sign(side), d * np.sign(side))); D = np.where(d < .008, side, D).reshape(G.shape[:3]); D = np.where(far.reshape(D.shape), .16, D)
    for c, r, R, soft in lumps:
        p = (G - c.astype(np.float32)) @ np.array(R, np.float32); r = np.array(r, np.float32); k0 = np.linalg.norm(p / r, axis=-1); k1 = np.linalg.norm(p / r ** 2, axis=-1); e = k0 * (k0 - 1) / np.maximum(k1, 1e-6); h = np.clip(.5 + .5 * (D - e) / soft, 0, 1); D = D * (1 - h) + e * h - soft * h * (1 - h)
    co, f, _, _ = marching_cubes(D, 0); bpy.data.objects.remove(high); me = bpy.data.meshes.new('fat'); me.from_pydata(co * S + lo, [], f[:, ::-1].tolist()); o = bpy.data.objects.new('fat', me); bpy.context.scene.collection.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(me); seen, big = set(), []
    for s0 in bm.verts:
        if s0 in seen: continue
        part, todo = [], [s0]; seen.add(s0)
        while todo: x = todo.pop(); part.append(x); more = [y for y in (e.other_vert(x) for e in x.link_edges) if y not in seen]; seen.update(more); todo += more
        big = part if len(part) > len(big) else big
    keep = set(big); bmesh.ops.delete(bm, geom=[x for x in bm.verts if x not in keep], context='VERTS'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free(); m = o.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = 4; settle(o)
    o.data.update(); P = np.array([v.co for v in o.data.vertices]); n = np.empty(len(P) * 3, np.float32); o.data.vertex_normals.foreach_get('vector', n); n = n.reshape(-1, 3); g = K.grain(P[None] + 4, 4, (.075, 1), (.022, .35))[0]; soft = np.clip((P[:, 2] - .3) * 4, 0, 1) * np.clip((1.5 - P[:, 2]) * 10, 0, 1); d = soft * .0014 * g   # flesh is never smooth
    o.data.vertices.foreach_set('co', (P + n * d[:, None]).astype(np.float32).ravel()); o.data.update(); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; return o, J
def borne(write):
    """Who carries the fat: the spine, by height. Bone heat hands the belly to the thighs and the flanks to the arms, and it folds up into him as soon as he sits."""
    def to(out, b, J, W, names, *rest):
        for q, w in zip(b.parts, W):
            p = np.array([v.co for v in q['ob'].data.vertices]) if len(q['ob'].data.vertices) == len(w) else np.array([v.co for v in K.arrays(q['ob'])[0].vertices]); at = names.index; x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
            if q['tag'] == 'rag': w *= .45; w[:, at('Hips')] += .55; continue
            ease = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1)); arm = np.where(z > 1.42, 1, ease((x - .2 - np.maximum(1.4 - z, 0) * .5) / .15 + .5)); leg = 1 - np.maximum(ease((z - .74) / .16), ease((-.12 - y) / .05) * ease((z - .74) / .05))
            for i, n in enumerate(names):
                if n.startswith(('Left', 'Right')) and 'Shoulder' not in n: w[:, i] *= leg if any(k in n for k in ('Leg', 'Shin', 'Foot', 'Toe')) else arm
            low = ease((1.36 - z) / .1); core = [('Hips', .96), ('Spine1', 1.05), ('Spine2', 1.14), ('Chest', 1.25)]; k = np.interp(z, [h for _, h in core], range(4)); mine = np.stack([np.clip(1 - np.abs(k - i), 0, 1) for i in range(4)], 1)
            for i, (n, _) in enumerate(core): w[:, at(n)] *= 1 - low
            lack = np.maximum(1 - w.sum(1), 0)
            for i, (n, _) in enumerate(core): w[:, at(n)] += lack * mine[:, i]
            w /= w.sum(1, keepdims=True)
        return write(out, b, J, W, names, *rest)
    return to
if __name__ == '__main__':
    src, out = sys.argv[1:3]; bpy.ops.wm.read_factory_settings(use_empty=True); high, J = fat(src); print('fine', len(high.data.polygons))
    if os.environ.get('LOOK'): bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True); sys.exit()
    b = K.Body(); low = high.copy(); low.data = high.data.copy(); low.name = 'low'; bpy.context.scene.collection.objects.link(low); m = low.modifiers.new('d', 'DECIMATE'); m.ratio = 15000 / sum(len(p.vertices) - 2 for p in low.data.polygons); settle(low); [setattr(p, 'use_smooth', True) for p in low.data.polygons]; K.unwrap(low)
    base, r, metal, n = K.skin(high, low, TILE); P = K.bake_from(high, low, TILE, 'POS') - 4; bpy.data.objects.remove(high); low.data.materials.clear(); a, c = K.grain(P, 21, (.12, 1), (.035, .6), (.01, .25)), K.grain(P, 24, (.02, 1), (.006, .6)); z = P[..., 2]
    # The mire he lies in: thick to the hips and down his back, spattered above, and all of it wet.
    run = K.grain(P * [1, 1, .22] , 31, (.022, 1), (.008, .5))   # the rain draws it down him in runs
    mud = np.clip((.98 - z) * 2.2 + a * .30 + np.clip(P[..., 1] * 3, -.25, .45) + run * .16, 0, 1); mud = np.clip(np.maximum(mud, np.clip(a * .30 + run * .26 - .30, 0, .55)), 0, .94)[..., None]
    base[..., :3] = base[..., :3] * [.86, .79, .74] * (1 - mud) + np.array([.075, .060, .046]) * (1 + c[..., None] * .18) * mud; r = np.clip(r - .20 - .06 * mud[..., 0] + c * .03, .18, .9)
    b.add(low, b.tile(base.astype(np.float32), r.astype(np.float32), metal, n), tag='skin'); K.rag(b, src, low, 9, .20, .80, .30); K.write = borne(K.write); K.finish(b, K.sides(dict(J)), out, 'ciacco', 'skin'); print('WROTE', out, os.path.getsize(out) / 1e6)
