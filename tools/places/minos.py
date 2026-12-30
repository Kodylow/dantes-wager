"""Minos of Lust, forty metres high: an old giant's body, masked, crowned, bearded, robed about the lap. Needs `pip install bpy numpy`.
Source: Human Base Meshes 1.4.1 (Blender Studio; the realistic body is by Dan Ulrich), CC0, from https://download.blender.org/demo/asset-bundles/human-base-meshes/
  python3 -I tools/places/minos.py <human_base_meshes_bundle.blend> <out folder>     writes minos.bin, minos.json and look-*.png to judge it by
The joints below are in the level's own metres from the floor before his seat (x to his left, y up, z the way he faces), because the way up his arm and over his shoulders is fixed by the level."""
import sys, os, json, math
import numpy as np, bpy, bmesh
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree
S = 52.0; BLEND, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True)
J = dict(pelvis=(0, .02, .93), belly=(0, .01, 1.06), chest=(0, .02, 1.2), neck=(0, .035, 1.41), head=(0, 0, 1.5), top=(0, -.01, 1.69), sh=(.165, .025, 1.345), el=(.285, .02, 1.1), wr=(.385, -.03, .87), hand=(.42, -.06, .73), hip=(.095, 0, .88), kn=(.135, 0, .48), an=(.17, .055, .09), toe=(.21, -.1, .02))
G = dict(pelvis=(0, 10, -1.5), belly=(0, 16, -3.2), chest=(0, 22.4, -2.8), neck=(0, 31.4, .4), head=(0, 35.0, 3.6), top=(0, 42.6, 9.2), shL=(8.5, 29.2, .9), elL=(15.4, 20, 2.2), wrL=(11.6, 20.6, 13), handL=(10.4, 19.6, 19.6), shR=(-8.6, 29.4, 1), elR=(-17.4, 23.4, 6.4), wrR=(-15.2, 26.6, 17), handR=(-14.2, 24.8, 23.4),
         hipL=(5, 9.4, -.6), knL=(10, 17, 17), anL=(10.6, 1.4, 25.6), toeL=(12.4, .4, 33), hipR=(-5, 9.4, -.6), knR=(-10.4, 16.4, 17), anR=(-11.6, 1.4, 24.6), toeR=(-13.6, .4, 32))
B = lambda p: Vector((p[0] / S, -p[2] / S, p[1] / S))  # to the body's own axes and size
BONES = [('pelvis', 'pelvis', 'belly', None), ('belly', 'belly', 'chest', 'pelvis'), ('chest', 'chest', 'neck', 'belly'), ('neck', 'neck', 'head', 'chest'), ('head', 'head', 'top', 'neck')]
for s in 'LR': BONES += [(f'arm{s}', f'sh{s}', f'el{s}', 'chest'), (f'fore{s}', f'el{s}', f'wr{s}', f'arm{s}'), (f'hand{s}', f'wr{s}', f'hand{s}', f'fore{s}'), (f'leg{s}', f'hip{s}', f'kn{s}', 'pelvis'), (f'shin{s}', f'kn{s}', f'an{s}', f'leg{s}'), (f'foot{s}', f'an{s}', f'toe{s}', f'shin{s}')]
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; vl = bpy.context.view_layer
def add(n, me): o = bpy.data.objects.new(n, me); scene.collection.objects.link(o); return o
def modify(o, kind, **kw):
    m = o.modifiers.new('m', kind); [setattr(m, k, v) for k, v in kw.items()]; [q.select_set(False) for q in scene.objects]; o.select_set(True); vl.objects.active = o; bpy.ops.object.modifier_apply(modifier='m')
def flat(o): return bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
with bpy.data.libraries.load(BLEND) as (src, dst): dst.objects = ['GEO-body_male_realistic']
body = bpy.data.objects['GEO-body_male_realistic']; scene.collection.objects.link(body); body.parent = None; body.modifiers.clear()
co = np.array([v.co for v in body.data.vertices]); body.matrix_world = Matrix.Identity(4); body.data.transform(Matrix.Translation(-Vector(((co[:, 0].min() + co[:, 0].max()) / 2, 0, co[:, 2].min()))))
j = {}
for k, p in J.items():
    if k in ('sh', 'el', 'wr', 'hand', 'hip', 'kn', 'an', 'toe'): j[k + 'L'] = Vector(p); j[k + 'R'] = Vector((-p[0], p[1], p[2]))
    else: j[k] = Vector(p)
arm = add('arm', bpy.data.armatures.new('arm')); vl.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for n, a, b, par in BONES:
    e = arm.data.edit_bones.new(n); e.head, e.tail = j[a], j[b]; e.inherit_scale = 'NONE'
    if par: e.parent = arm.data.edit_bones[par]
bpy.ops.object.mode_set(mode='OBJECT'); body.select_set(True); arm.select_set(True); bpy.ops.object.parent_set(type='ARMATURE_AUTO')
TWIST = {'handL': 40, 'handR': -20, 'foreL': 20}
for n, a, b, par in BONES:
    p = arm.pose.bones[n]; vl.update(); M = p.matrix.copy(); R = M.to_3x3().normalized(); h, t = B(G[a]), B(G[b]); d = t - h; R = R.col[1].normalized().rotation_difference(d.normalized()).to_matrix() @ R
    if n in TWIST: R = Matrix.Rotation(math.radians(TWIST[n]), 3, d.normalized()) @ R
    p.matrix = Matrix.Translation(h) @ R.to_4x4() @ Matrix.Diagonal((1, d.length / p.bone.length, 1, 1))
vl.update(); me = flat(body); body.modifiers.clear(); body.parent = None; body.data = me
# Age: the flesh has gone from between the bones and hangs a little; the skin has creased across every bend.
modify(body, 'SUBSURF', levels=1); modify(body, 'REMESH', mode='VOXEL', voxel_size=.0052, adaptivity=0); modify(body, 'SMOOTH', factor=.5, iterations=4)
me = body.data; me.update(); P = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); N = np.empty(P.size, 'f'); me.vertices.foreach_get('normal', N); N = N.reshape(-1, 3); print('body', len(P))
tree = BVHTree.FromPolygons([v.co for v in me.vertices], [tuple(q.vertices) for q in me.polygons])
D = np.zeros(len(P), 'f'); V = Vector
for i, p in enumerate(P):
    q = V(p); slow = noise.noise(q * 9); c = 1 - abs(noise.noise(V((p[0] * 11, p[1] * 11, p[2] * 42)) + V((slow, 0, slow)) * 1.3)) * 2.6; f = 1 - abs(noise.noise(q * 60 + V((slow, slow, 0)) * 2)) * 3; D[i] = slow * .006 - max(0, c) ** 3 * .0042 - max(0, f) ** 2 * .0016 + noise.noise(q * 130) * .0007
P += N * D[:, None]; me.vertices.foreach_set('co', P.ravel()); me.update()
only = lambda k: arm.pose.bones[k]
head = B(G['head']); up = (B(G['top']) - head).normalized(); fwd = V((0, -1, 0)); fwd = (fwd - up * fwd.dot(up)).normalized(); side = V((1, 0, 0)); rnd = np.random.default_rng(5)
skin = BVHTree.FromPolygons([v.co for v in me.vertices], [tuple(q.vertices) for q in me.polygons])
def tube(vs, fs, pts, rad, flatten=.6, sides=6):
    o = len(vs)
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); a = d.cross(V((.3, 1, .1))).normalized(); b = d.cross(a)
        for k in range(sides): t = math.tau * k / sides; vs.append(p + (a * math.cos(t) + b * math.sin(t) * flatten) * rad[i])
    for i in range(len(pts) - 1):
        for k in range(sides): h = (k + 1) % sides; fs.append((o + i * sides + k, o + i * sides + h, o + (i + 1) * sides + h, o + (i + 1) * sides + k))
# The beard falls over his breast in heavy ropes; his hair goes back over his shoulders, dragged by the wind that never stops.
hv, hf = [], []; chin = head + up * .035 + fwd * .085
for l in range(170):
    a = rnd.uniform(-1.15, 1.15); r0 = rnd.uniform(0, 1); p = head + up * (.02 + .055 * abs(a) + r0 * .02) + side * math.sin(a) * .078 + fwd * (math.cos(a) * .085 - .0); L = rnd.uniform(.2, .44) * (1 - .4 * abs(a)); ph = rnd.uniform(0, 6); pts, rad = [], []; w = rnd.uniform(.0035, .008); n = 13; q = p.copy(); d = (fwd * .8 + side * math.sin(a) * .5 - up * .3).normalized()
    for k in range(n):
        t = k / (n - 1); pts.append(q.copy()); rad.append(w * (1 - t) ** .55 * (1 + .25 * math.sin(k * 2.1 + ph)) + .0004); d = (d * .72 + V((math.sin(ph + t * 7) * .22 - a * .1 * t, -.05 + .1 * math.cos(ph * 2 + t * 5), -1)) * .42).normalized(); q = q + d * L / n
        h = skin.find_nearest(q); 
        if h[0] is not None and (q - h[0]).dot(h[1]) < w + .004 + .02 * (1 - t): q = h[0] + h[1] * (w + .004 + r0 * .022)
    tube(hv, hf, pts, rad, .5, 5)
for l in range(210):
    a = rnd.uniform(-1, 1) * 2.2; h0 = rnd.uniform(.05, 1.2); nn = (fwd * -math.cos(a) + side * math.sin(a)) * math.cos(h0) + up * math.sin(h0); p = head + up * .1 + nn * .1; h = skin.find_nearest(p); p = h[0] + h[1] * .003; L = rnd.uniform(.2, .5) * (.32 if abs(a) < 1.15 else 1);  # none hangs across the nape: that is the way over him
    ph = rnd.uniform(0, 6); pts, rad = [], []; w = rnd.uniform(.003, .0075); n = 13; q = p.copy(); d = (nn + V((0, .4, -.6))).normalized()
    for k in range(n):
        t = k / (n - 1); pts.append(q.copy()); rad.append(w * (1 - t) ** .55 + .0004); d = (d * .72 + V((math.sin(ph + t * 7) * .25 + .25, .3 + .2 * math.cos(ph + t * 6), -.75)) * .4).normalized(); q = q + d * L / n; h = skin.find_nearest(q)
        if h[0] is not None and (q - h[0]).dot(h[1]) < w + .004: q = h[0] + h[1] * (w + .004)
    tube(hv, hf, pts, rad, .5, 5)
hm = bpy.data.meshes.new('hair'); hm.from_pydata(hv, [], hf); hair = add('hair', hm)
# The mask: beaten iron from crown to beard, shaped to nobody. One slit, level, where his sight comes out.
mv, mf = [], []; mc = head + up * .088 - fwd * .004; U, W = 40, 26
# How far the face stands out, then the tightest smooth shell over it.
R = np.full((W + 1, U + 1), .08); out = lambda k: (lambda a: fwd * math.cos(a) + side * math.sin(a))((k / U * 2 - 1) * 1.42)
for i in range(W + 1):
    for k in range(U + 1):
        d = out(k); h = skin.ray_cast(mc + up * (-.082 + i / W * .168) + d * .3, -d, .3)
        if h[0]: R[i, k] = max(.07, .3 - h[3])
pad = lambda a: np.pad(a, 2, mode='edge')
Q = pad(R); R = np.max([Q[2 + y:2 + y + W + 1, 2 + x:2 + x + U + 1] for y in range(-2, 3) for x in range(-2, 3)], 0)
for _ in range(3): Q = pad(R); R = np.mean([Q[2 + y:2 + y + W + 1, 2 + x:2 + x + U + 1] for y in range(-1, 2) for x in range(-1, 2)], 0)
for i in range(W + 1):
    v = -.082 + i / W * .168
    for k in range(U + 1): a = (k / U * 2 - 1) * 1.42; mv.append(mc + up * v + out(k) * (R[i, k] + .005 + .007 * math.exp(-((v - .03) / .009) ** 2) + .009 * math.exp(-(a / .09) ** 2) * (v < .03)))
slit = lambda i, k: abs((-.082 + (i + .5) / W * .168) - .008) < .0062 and .13 < abs(((k + .5) / U * 2 - 1) * 1.42) < .72
for i in range(W):
    for k in range(U):
        o = i * (U + 1) + k
        if not slit(i, k): mf.append((o, o + 1, o + U + 2, o + U + 1))
mm = bpy.data.meshes.new('mask'); mm.from_pydata(mv, [], mf); mask = add('mask', mm); mm.validate(); modify(mask, 'SOLIDIFY', thickness=.004, offset=1); modify(mask, 'SUBSURF', levels=1)
# The robe lies over his lap and falls between his knees.
nx, ny = 96, 130; cv, cf = [], []
for y in range(ny):
    for x in range(nx): u = x / (nx - 1) * 2 - 1; t = y / (ny - 1); cv.append(V((u * .43, .12 - t * .98, .40 + .02 * math.cos(u * 9))))
for y in range(ny - 1):
    for x in range(nx - 1): o = y * nx + x; cf.append((o, o + 1, o + nx + 1, o + nx))
cm = bpy.data.meshes.new('robe'); cm.from_pydata(cv, [], cf); robe = add('robe', cm); body.modifiers.new('c', 'COLLISION'); body.collision.thickness_outer = .006; body.collision.cloth_friction = 30
low = add('seat', bpy.data.meshes.new('seat')); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((0, .1, .04)) @ Matrix.Diagonal((.62, .52, .22, 1))); bm.to_mesh(low.data); bm.free(); low.modifiers.new('c', 'COLLISION')
g = robe.vertex_groups.new(name='pin'); g.add([x for x in range(nx) if abs(x / (nx - 1) * 2 - 1) < .42], 1, 'REPLACE'); 
for x in range(nx):
    k = x / (nx - 1) * 2 - 1
    if abs(k) < .42: h = skin.ray_cast(V((k * .3, -.5, .3)), V((0, 1, 0))); 
m = robe.modifiers.new('cloth', 'CLOTH'); st = m.settings; st.quality = 7; st.mass = .35; st.tension_stiffness = 18; st.compression_stiffness = 12; st.shear_stiffness = 5; st.bending_stiffness = .12; st.air_damping = 1; m.collision_settings.collision_quality = 4; m.collision_settings.distance_min = .005; m.collision_settings.use_self_collision = True; m.collision_settings.self_distance_min = .005
F = 60; m.point_cache.frame_end = F; scene.frame_end = F
for f in range(1, F + 1): scene.frame_set(f)
robe.data, old = flat(robe), None; robe.modifiers.clear(); body.modifiers.clear(); bpy.data.objects.remove(low)
bm = bmesh.new(); bm.from_mesh(robe.data); bm.faces.ensure_lookup_table(); gone = []
for f in bm.faces:
    y, x = divmod(f.index, nx - 1); t = y / ny; u = x / nx * 2 - 1; n = noise.noise(V((u * 5, 3, t * 2))); s = noise.noise(V((u * 17, 9, t * 1.6)))
    if t > .9 + n * .16 or t > .5 and s > .62 - (t - .5) * .7 or abs(u) > .95 + n * .08: gone.append(f)
bmesh.ops.delete(bm, geom=gone, context='FACES'); bm.to_mesh(robe.data); bm.free(); modify(robe, 'SMOOTH', factor=.4, iterations=2)
# Occlusion on the whole, then each part thinned.
parts = [(body, 0, 62000), (robe, 1, 11000), (hair, 2, 34000), (mask, 3, 6000)]; allv, alli = [], []; o = 0
for ob, _, _ in parts[:3]: ob.data.calc_loop_triangles(); allv += [v.co.copy() for v in ob.data.vertices]; alli += [tuple(q + o for q in t.vertices) for t in ob.data.loop_triangles]; o = len(allv)
world = BVHTree.FromPolygons(allv, alli); dirs = rnd.normal(size=(40, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]
pos, nor, idx, kind, ao = [], [], [], [], []; o = 0
for ob, k, want in parts:
    ob.data.calc_loop_triangles(); n = len(ob.data.loop_triangles); ref = ob.copy(); ref.data = ob.data.copy(); scene.collection.objects.link(ref)
    if n > want: modify(ob, 'DECIMATE', ratio=want / n)
    me = ob.data; me.calc_loop_triangles(); fine = BVHTree.FromPolygons([v.co for v in ref.data.vertices], [tuple(q.vertices) for q in ref.data.polygons]); vn = [v.normal.copy() for v in ref.data.vertices]; polys = [tuple(q.vertices) for q in ref.data.polygons]
    P = np.array([v.co for v in me.vertices]); N = np.array([v.normal for v in me.vertices]); I = np.array([t.vertices for t in me.loop_triangles]); A = np.ones(len(P))
    for i in range(len(P)):
        hit = tot = 0
        for d in dirs:
            w = float(d @ N[i]); 
            if k == 1: w = abs(w)
            elif w <= .05: continue
            tot += w; h = world.ray_cast(V(P[i] + (N[i] if d @ N[i] > 0 else -N[i]) * .009), V(d), .45)
            if h[0]: hit += w * (1 - h[3] / .45) ** .5
        A[i] = 1 - hit / max(tot, 1e-6)
    pos.append(P); nor.append(N); idx.append(I + o); kind.append(np.full(len(P), k)); ao.append(A); o += len(P); print(k, len(P), 'verts', len(I), 'tris'); bpy.data.objects.remove(ref)
P, N, I, K, A = [np.concatenate(q) for q in (pos, nor, idx, kind, ao)]
g = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1); P = g(P) * S; N = g(N); span = float(np.abs(P).max() * 1.001)
q = np.round(P / span * 32767).astype('<i2'); q = np.concatenate([q, np.zeros((len(P), 1), '<i2')], 1); nn = np.concatenate([np.round(N * 127), np.zeros((len(P), 1))], 1).astype('i1'); c = np.stack([np.round(np.clip(A, 0, 1) * 255), K * 50, 0 * A, 0 * A], 1).astype('u1')
# Parts apart, so that each keeps to small indices.
blob, headr = b'', []; o = 0
for a, i in zip(pos, idx):
    n = len(a); s = slice(o, o + n); headr.append({'at': len(blob), 'verts': n, 'tris': len(i)}); blob += q[s].tobytes() + nn[s].tobytes() + c[s].tobytes() + (i - o).astype('<u2').tobytes(); blob += b'\0' * (-len(blob) % 4); o += n
open(f'{OUT}/minos.bin', 'wb').write(blob); json.dump({'span': span, 'parts': headr}, open(f'{OUT}/minos.json', 'w')); print(len(blob), 'bytes', span)
# Pictures.
for ob, col in ((body, (.35, .3, .28)), (robe, (.12, .1, .11)), (hair, (.3, .3, .3)), (mask, (.03, .03, .035))):
    ob.data.shade_smooth(); m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = .55 if ob is not mask else .35; b.inputs['Metallic'].default_value = 1. if ob is mask else 0.; ob.data.materials.clear(); ob.data.materials.append(m)
w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.04, .05, .07, 1); s = bpy.data.lights.new('s', 'SUN'); s.energy = 4; so = add('s', s); so.rotation_euler = V((.62, .45, -.5)).to_track_quat('-Z', 'Y').to_euler()
cam = add('cam', bpy.data.cameras.new('cam')); scene.camera = cam; scene.render.engine = 'CYCLES'; scene.cycles.samples = 24; scene.render.resolution_x, scene.render.resolution_y = 700, 800
for n, at, to, lens in (('front', (.35, -2.6, .75), (0, 0, .43), 50), ('side', (-2.3, -1.2, .8), (0, 0, .43), 50), ('back', (.8, 1.6, 1.0), (0, 0, .5), 45), ('head', (.2, -1.15, .8), (0, -.12, .76), 60)):
    cam.location = at; cam.rotation_euler = (V(to) - V(at)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; scene.render.filepath = f'{OUT}/look-{n}.png'; bpy.ops.render.render(write_still=True)
