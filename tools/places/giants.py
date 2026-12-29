"""The giants round the well of Cocytus: one old giant's body in pieces, so that the level can lean him and move his arm. Needs `pip install bpy numpy`.
Source: Human Base Meshes 1.4.1 (Blender Studio; the realistic body is by Dan Ulrich), CC0, from https://download.blender.org/demo/asset-bundles/human-base-meshes/
  python3 -I tools/places/giants.py <human_base_meshes_bundle.blend> <out folder>     writes giants.bin, giants.json and look-*.png to judge them by
Metres of the level: x to his left, y up from the navel, z the way he faces. `bust` has the left arm hanging and no right one; `upper` and `fore` run along +Y from the joint, a metre long each metre of their bone."""
import sys, os, json, math
import numpy as np, bpy, bmesh
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree
S, WIDE, DOWN = 31.0, 1.2, 30.7; BLEND, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); V = Vector
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; vl = bpy.context.view_layer
def add(n, me): o = bpy.data.objects.new(n, me); scene.collection.objects.link(o); return o
def modify(o, kind, **kw):
    m = o.modifiers.new('m', kind); [setattr(m, k, v) for k, v in kw.items()]; [q.select_set(False) for q in scene.objects]; o.select_set(True); vl.objects.active = o; bpy.ops.object.modifier_apply(modifier='m')
with bpy.data.libraries.load(BLEND) as (src, dst): dst.objects = ['GEO-body_male_realistic']
body = bpy.data.objects['GEO-body_male_realistic']; scene.collection.objects.link(body); body.parent = None; body.modifiers.clear()
co = np.array([v.co for v in body.data.vertices]); body.matrix_world = Matrix.Identity(4); body.data.transform(Matrix.Translation(-V(((co[:, 0].min() + co[:, 0].max()) / 2, 0, co[:, 2].min()))))
SH, EL, WR = V((.165, .025, 1.345)), V((.285, .02, 1.1)), V((.385, -.03, .87)); HEAD, NECK = V((0, 0, 1.5)), V((0, .035, 1.41))
modify(body, 'SUBSURF', levels=1); modify(body, 'REMESH', mode='VOXEL', voxel_size=.0055, adaptivity=0); modify(body, 'SMOOTH', factor=.5, iterations=3)
# Heavier than a man: thicker in the arm and the neck, broader in the back. Then age, frost and rock have had him: creases, pits, and the long cracks of a cliff.
me = body.data; me.update(); P = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); N = np.empty(P.size, 'f'); me.vertices.foreach_get('normal', N); N = N.reshape(-1, 3); print('body', len(P))
D = np.zeros(len(P), 'f')
for i, p in enumerate(P):
    q = V(p); slow = noise.noise(q * 7); crack = 1 - abs(noise.noise(V((p[0] * 7, p[1] * 7, p[2] * 5)) + V((slow, 0, slow)) * 1.6)) * 8; fold = 1 - abs(noise.noise(V((p[0] * 12, p[1] * 12, p[2] * 40)) + V((slow, 0, slow)))) * 3; h = p[2]; flesh = .010 * (h > .95) * min(1, (h - .95) * 6) * (h < 1.44)
    D[i] = flesh + slow * .007 - max(0, crack) ** 2 * .009 - max(0, fold) ** 3 * .003 + noise.noise(q * 45) * .0022 + noise.noise(q * 120) * .0011
P += N * D[:, None]; me.vertices.foreach_set('co', P.ravel()); me.update()
def piece(name, cuts, seed):
    """What is left of him on the inner side of each plane (point, outward normal), capped, and of that the lump nearest `seed`."""
    o = add(name, body.data.copy()); bm = bmesh.new(); bm.from_mesh(o.data)
    for p, n in cuts:
        r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=p, plane_no=n, clear_outer=True); e = [x for x in r['geom_cut'] if isinstance(x, bmesh.types.BMEdge)]
        if e: bmesh.ops.holes_fill(bm, edges=e, sides=0)
    bm.verts.ensure_lookup_table(); start = min(bm.verts, key=lambda v: (v.co - seed).length_squared); keep, todo = {start}, [start]
    while todo:
        for e in todo.pop().link_edges:
            for w in e.verts:
                if w not in keep: keep.add(w); todo.append(w)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in keep], context='VERTS'); bm.to_mesh(o.data); bm.free(); return o
R = lambda v: V((-v[0], v[1], v[2])); ax, fx = (EL - SH).normalized(), (WR - EL).normalized()
upper = piece('upper', [(R(SH) - R(ax) * .035, -R(ax)), (R(EL) + R(ax) * .03, R(ax)), (V((-.13, 0, 1.2)), V((1, 0, 0)))], (R(SH) + R(EL)) / 2)
fore = piece('fore', [(R(EL) - R(fx) * .03, -R(fx)), (R(WR) + R(fx) * .03, R(fx)), (V((-.2, 0, 1)), V((1, 0, 0)))], (R(EL) + R(WR)) / 2)
# The bust: his right arm comes off through the shoulder, and he ends at the hips.
bust = add('bust', body.data.copy()); bm = bmesh.new(); bm.from_mesh(bust.data); stump = [v for v in bm.verts if v.co.x < -.1 and (v.co - R(SH)).dot(R(ax)) > .012 and v.co.x < -.1 - (1.36 - v.co.z) * .30]
bmesh.ops.delete(bm, geom=stump, context='VERTS'); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=V((0, 0, .8)), plane_no=V((0, 0, -1)), clear_outer=False)
bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < .795 and abs(v.co.x) < .24 or v.co.z > 1.475], context='VERTS'); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.to_mesh(bust.data); bm.free(); modify(bust, 'SMOOTH', factor=.3, iterations=1)
legs = piece('legs', [(V((0, 0, .93)), V((0, 0, 1)))], V((.1, 0, .4)))
bm = bmesh.new(); bm.from_mesh(legs.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > .55 and abs(v.co.x) > .24], context='VERTS'); bm.to_mesh(legs.data); bm.free()
# He bends far over at the hips, so neither end there may look sawn: both are drawn in to a dome.
for ob, at, way in ((bust, .875, -1), (legs, .8, 1)):
    for v in ob.data.vertices:
        t = min(1, max(0, (v.co.z - at) * way / (.08 if way < 0 else .13)))
        if abs(v.co.x) < .24 and t: k = math.sqrt(1 - .86 * t * t); v.co.x *= k; v.co.y = .02 + (v.co.y - .02) * k
head = piece('head', [(V((0, 0, 1.42)), V((0, -.25, -1)))], V((0, 0, 1.6)))
# Hair and beard, long and frozen into ropes. It hangs over the face as well: nobody looks a giant in the eye.
rnd = np.random.default_rng(31); skin = BVHTree.FromPolygons([v.co for v in body.data.vertices], [tuple(q.vertices) for q in body.data.polygons]); up, fwd, side = V((0, 0, 1)), V((0, -1, 0)), V((1, 0, 0)); hv, hf = [], []
def rope(p, d, L, w, pull, off, flat=.55, sides=5, n=13):
    ph = rnd.uniform(0, 6); pts, rad = [], []; q = p.copy()
    for k in range(n):
        t = k / (n - 1); pts.append(q.copy()); rad.append(w * (1 - t) ** .5 * (1 + .3 * math.sin(k * 2.3 + ph)) + .0006); d = (d * .7 + (pull + side * math.sin(ph + t * 6) * .2 + fwd * math.cos(ph * 2 + t * 5) * .1) * .42).normalized(); q = q + d * L / n; h = skin.find_nearest(q)
        if h[0] is not None and (q - h[0]).dot(h[1]) < w + off: q = h[0] + h[1] * (w + off)
    o = len(hv)
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized(); a = d.cross(V((.3, 1, .1))).normalized(); b = d.cross(a)
        for k in range(sides): t = math.tau * k / sides; hv.append(p + (a * math.cos(t) + b * math.sin(t) * flat) * rad[i])
    for i in range(n - 1):
        for k in range(sides): h = (k + 1) % sides; hf.append((o + i * sides + k, o + i * sides + h, o + (i + 1) * sides + h, o + (i + 1) * sides + k))
def comb(name, beard, back):
    """One head of hair: how long the beard is, and how long what hangs behind."""
    hv.clear(); hf.clear()
    for l in range(150):
        a = rnd.uniform(-1.2, 1.2); h = skin.find_nearest(HEAD + up * (.0 + .055 * abs(a)) + side * math.sin(a) * .09 + fwd * math.cos(a) * .13); rope(h[0] + h[1] * .002, (h[1] * .6 + up * -.6).normalized(), rnd.uniform(.12, .30) * (1.15 - .5 * abs(a)) * beard, rnd.uniform(.0045, .0105), V((0, -.05, -1)), .003 + rnd.uniform(0, .02))
    for l in range(250):
        a = rnd.uniform(-math.pi, math.pi); e = rnd.uniform(.3, 1.45); nn = (fwd * math.cos(a) + side * math.sin(a)) * math.cos(e) + up * math.sin(e); h = skin.find_nearest(HEAD + up * .1 + nn * .14); front = abs(a) < 1.1; out = (nn - up * nn.dot(up)).normalized()
        rope(h[0] + h[1] * .002, (out * math.sin(e) + up * -math.cos(e) * .8 + side * rnd.uniform(-.25, .25)).normalized(), rnd.uniform(.17, .27) if front else rnd.uniform(.2, .42) * back, rnd.uniform(.0045, .0105), V((0, -.12 if front else 0, -1)), .001 + (rnd.uniform(.002, .014) if front else rnd.uniform(0, .010)))
    hm = bpy.data.meshes.new(name); hm.from_pydata(list(hv), [], list(hf)); return add(name, hm)
hair, crop = comb('hair', 1, 1), comb('crop', .4, .5); hm = hair.data
# The whole of him, for those too far off to be anything but towers.
bm = bmesh.new(); bm.from_mesh(body.data); bm.from_mesh(hm); fm = bpy.data.meshes.new('far'); bm.to_mesh(fm); bm.free(); far = add('far', fm); modify(far, 'REMESH', mode='VOXEL', voxel_size=.014, adaptivity=0)
def solidity(obs):
    allv, alli, o = [], [], 0
    for ob in obs: ob.data.calc_loop_triangles(); allv += [v.co.copy() for v in ob.data.vertices]; alli += [tuple(q + o for q in t.vertices) for t in ob.data.loop_triangles]; o = len(allv)
    return BVHTree.FromPolygons(allv, alli)
world, shorn = solidity((body, hair)), solidity((body, crop)); dirs = rnd.normal(size=(36, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]
whole = lambda P: np.stack([P[:, 0] * S * WIDE, P[:, 2] * S - DOWN, -P[:, 1] * S], 1)
def along(a, b):
    a, b = R(a), R(b); y = np.array((b - a).normalized()); z = np.array((0, -1, 0), 'f'); z = z - y * (z @ y); z /= np.linalg.norm(z); x = np.cross(y, z); M = np.stack([x, y, z]); return lambda P: (P - np.array(a)) @ M.T * np.array([S * 1.25, S, S * 1.25])
blob, info = b'', {}; made = []
for ob, want, frame in ((bust, 24000, whole), (head, 7000, whole), (hair, 20000, whole), (crop, 14000, whole), (legs, 4500, whole), (upper, 4000, along(SH, EL)), (fore, 4000, along(EL, WR)), (far, 3200, whole)):
    ob.data.calc_loop_triangles(); n = len(ob.data.loop_triangles)
    if n > want: modify(ob, 'DECIMATE', ratio=want / n)
    me = ob.data; me.calc_loop_triangles(); P = np.array([v.co for v in me.vertices]); N = np.array([v.normal for v in me.vertices]); I = np.array([t.vertices for t in me.loop_triangles]); A = np.ones(len(P))
    for i in range(len(P)):
        hit = tot = 0
        for d in dirs:
            w = float(d @ N[i])
            if w <= .05: continue
            tot += w; h = (shorn if ob is crop else world).ray_cast(V(P[i] + N[i] * .009), V(d), .4)
            if h[0]: hit += w * (1 - h[3] / .4) ** .5
        A[i] = 1 - hit / max(tot, 1e-6)
    Q = frame(P); m = frame(P + N * 1e-3) - Q; f = I; n0 = np.zeros_like(Q); c = np.cross(Q[f[:, 1]] - Q[f[:, 0]], Q[f[:, 2]] - Q[f[:, 0]])
    for k in range(3): np.add.at(n0, f[:, k], c)
    if (n0 * m).sum() < 0: n0 = -n0; I = I[:, ::-1]
    ln = np.linalg.norm(n0, axis=1); n0 /= np.maximum(ln[:, None], 1e-9); keep = (np.linalg.norm(n0[I].mean(1), axis=1) > .2) & (ln[I].min(1) > 1e-6); I = I[keep]; n0[ln < 1e-6] = (0, 1, 0)  # a sliver whose corners point opposite ways has no normal, and would burn white
    span = float(np.abs(Q).max() * 1.001); q = np.concatenate([np.round(Q / span * 32767), np.zeros((len(P), 1))], 1).astype('<i2'); nn = np.concatenate([np.round(n0 * 127), np.zeros((len(P), 1))], 1).astype('i1'); k = np.stack([np.round(np.clip(A, 0, 1) * 255), 0 * A, 0 * A, 0 * A], 1).astype('u1')
    info[ob.name] = {'at': len(blob), 'verts': len(P), 'tris': len(I), 'span': span, 'lo': Q.min(0).round(2).tolist(), 'hi': Q.max(0).round(2).tolist()}; blob += q.tobytes() + nn.tobytes() + k.tobytes() + I.astype('<u2').tobytes(); blob += b'\0' * (-len(blob) % 4); print(ob.name, info[ob.name])
open(f'{OUT}/giants.bin', 'wb').write(blob); json.dump(info, open(f'{OUT}/giants.json', 'w')); print(len(blob), 'bytes')
# Pictures: the pieces where they belong.
for ob in scene.objects: ob.hide_render = True
for ob, col in ((bust, (.35, .34, .33)), (head, (.35, .34, .33)), (hair, (.4, .42, .44)), (legs, (.3, .3, .3)), (upper, (.4, .3, .3)), (fore, (.3, .3, .4))):
    ob.hide_render = False; ob.data.shade_smooth(); m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = .6; ob.data.materials.clear(); ob.data.materials.append(m)
w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .06, .08, 1); s = bpy.data.lights.new('s', 'SUN'); s.energy = 4; so = add('s', s); so.rotation_euler = V((.62, .45, -.5)).to_track_quat('-Z', 'Y').to_euler()
cam = add('cam', bpy.data.cameras.new('cam')); scene.camera = cam; scene.render.engine = 'CYCLES'; scene.cycles.samples = 24; scene.render.resolution_x, scene.render.resolution_y = 600, 700
for n, at, to, lens in (('front', (.4, -3, 1.3), (0, 0, 1.15), 50), ('back', (-1.4, 2.6, 1.5), (0, 0, 1.2), 50), ('head', (.35, -1.1, 1.5), (0, 0, 1.52), 55), ('all', (-1.5, -4, 1), (0, 0, .85), 45)):
    cam.location = at; cam.rotation_euler = (V(to) - V(at)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; scene.render.filepath = f'{OUT}/look-{n}.png'; bpy.ops.render.render(write_still=True)
