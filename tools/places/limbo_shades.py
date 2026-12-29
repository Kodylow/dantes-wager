"""The great shades of Limbo, from scans of carved saints and seated philosophers. Run: python3 tools/places/limbo_shades.py <folder of scans> <out dir> [names]
Each scan is closed, stood upright facing -Y, cut from its socle, brought to life size, thinned to two weights, and its carving baked into a normal map."""
import bpy, sys, math, os
import numpy as np
from mathutils import Vector, Matrix
SRC, OUT = sys.argv[1:3]; ONLY = sys.argv[3].split(',') if len(sys.argv) > 3 else None; os.makedirs(OUT, exist_ok=True)
# name: (file, turn about the vertical in degrees, tilt, foot to cut away as a share of the height, height in metres, triangles near)
FIGURES = {
    'homer': ('2195c3c0', 0, 0, .045, 1.86, 9000), 'horace': ('9e6b4da1', -90, 0, .05, 1.80, 9000), 'ovid': ('51f06415', 0, 0, .0, 1.78, 9000), 'lucan': ('386db75c', 0, 0, .06, 1.84, 9000),
    'queen': ('8cf44a96', 0, 0, .05, 1.72, 9000), 'master': ('c81cce63', 0, 0, .07, 1.30, 10000), 'vestal': ('d4714df6', 0, 0, .13, 1.12, 8000),
}
def only(o): [q.select_set(False) for q in bpy.context.scene.objects]; o.select_set(True); bpy.context.view_layer.objects.active = o
def bounds(me): v = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); return v.min(0), v.max(0)
def settle(o): dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); o.modifiers.clear(); o.data = me
def scan(f):
    bpy.ops.import_scene.gltf(filepath=f'{SRC}/{f}.glb'); ob = [o for o in bpy.context.scene.objects if o.type == 'MESH' and 'done' not in o]
    for o in ob: o.data = o.data.copy(); o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix(); o.data.materials.clear()
    [q.select_set(False) for q in bpy.context.scene.objects]; [o.select_set(True) for o in ob]; bpy.context.view_layer.objects.active = ob[0]
    if len(ob) > 1: bpy.ops.object.join()
    [bpy.data.objects.remove(o) for o in list(bpy.context.scene.objects) if o.type != 'MESH']; return ob[0]
def stand(o, turn, tilt, cut, tall):
    me = o.data; me.transform(Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Rotation(math.radians(tilt), 4, 'X')); lo, hi = bounds(me); s = tall / ((hi[2] - lo[2]) * (1 - cut)); me.transform(Matrix.Scale(s, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2] - (hi[2] - lo[2]) * cut)))
def whole(o, size=.009):
    """Closed all round, so that no hollow back or open seam shows."""
    import bmesh; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts[:], dist=.0008); bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary], sides=0); bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); b.to_mesh(o.data); b.free()
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = size; m.adaptivity = 0; settle(o)
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, -1), clear_outer=True)
    seen = set(); parts = []
    for v in b.verts:
        if v in seen: continue
        q = [v]; seen.add(v); part = [v]
        while q:
            for e in q.pop().link_edges:
                w = e.other_vert(v) if v in e.verts else None
                for w in e.verts:
                    if w not in seen: seen.add(w); part.append(w); q.append(w)
        parts.append(part)
    parts.sort(key=len); [bmesh.ops.delete(b, geom=p, context='VERTS') for p in parts[:-1] if len(p) < len(parts[-1]) * .2]; b.to_mesh(o.data); b.free(); o.data.shade_smooth()
def head(o):
    """The seated poet has lost his head; he is lent that of another."""
    import bmesh; o['done'] = 1; h = scan('9e6b4da1'); stand(h, -90, 0, .05, 1.80); b = bmesh.new(); b.from_mesh(h.data); bmesh.ops.delete(b, geom=[v for v in b.verts if v.co.z < 1.45 or v.co.z < 1.56 and math.hypot(v.co.x - .0, v.co.y - .06) > .16], context='VERTS'); b.to_mesh(h.data); b.free()
    def neck(me, lo, hi): v = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); q = v[(v[:, 2] > lo) & (v[:, 2] < hi)]; return (q.min(0) + q.max(0)) / 2
    top = bounds(o.data)[1][2]; a, c = neck(o.data, top - .05, top), neck(h.data, 1.45, 1.50); print('neck', a, c); h.data.transform(Matrix.Translation(Vector((float(a[0] - c[0]), float(a[1] - c[1]) - .02, float(top - 1.53)))))
    [q.select_set(q in (o, h)) for q in sc.objects]; bpy.context.view_layer.objects.active = o; bpy.ops.object.join()
def cloak(o, amount=1.0):
    """These were carved to stand against a wall, and their backs are hollow. A mantle is laid over: the hollow is bridged, and folds fall down it."""
    from scipy.ndimage import grey_closing, gaussian_filter, minimum_filter
    from mathutils.bvhtree import BVHTree
    t = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()); lo, hi = bounds(o.data); st = .009; X = np.arange(lo[0] - .02, hi[0] + .02, st); Z = np.arange(.0, hi[2] + .02, st); D = np.full((len(Z), len(X)), -9., 'f')
    for j, z in enumerate(Z):
        for i, x in enumerate(X):
            q = t.ray_cast(Vector((x, 3, z)), Vector((0, -1, 0)))[0]
            if q is not None: D[j, i] = q.y
    on = D > -8; base = np.where(on, D, lo[1]); C = grey_closing(base, size=(5, 47)); C = grey_closing(C, size=(39, 9)); C = gaussian_filter(C, 3); deep = np.clip((C - base - .012) / .03, 0, 1) * on; k = gaussian_filter(np.maximum(deep, amount * (gaussian_filter(on.astype('f'), 5) > .985) * (Z[:, None] < hi[2] * .80)), 4) * on
    inner = np.clip((gaussian_filter(on.astype('f'), 4) - .82) / .16, 0, 1); k = k * inner * np.clip((hi[2] * .84 - Z[:, None]) / .06, 0, 1)
    x, z = np.meshgrid(X, Z); w = lambda f, p, s: np.sin(x * f + p + s * np.sin(z * 2.3 + p) + z * .9 * np.sin(p)); low = np.clip(1.15 - z / hi[2], .12, 1); fold = (.55 * np.abs(w(26, .7, 1.1)) + .3 * w(47, 2.1, 1.6) + .2 * w(13, 4, .8)) * .034 * low
    S = C + (fold - .012) * k; hit = (k > .04) & on; idx = -np.ones(D.shape, int); v = []; f = []
    for j, i in np.argwhere(hit): idx[j, i] = len(v); v += [(X[i], S[j, i], Z[j]), (X[i], base[j, i] - .03, Z[j])]
    for j in range(len(Z) - 1):
        for i in range(len(X) - 1):
            q = [idx[j, i], idx[j, i + 1], idx[j + 1, i + 1], idx[j + 1, i]]
            if min(q) < 0: continue
            f += [tuple(q[::-1]), tuple(n + 1 for n in q)]
            for (dj, di), (a, c) in (((-1, 0), (0, 1)), ((0, 1), (1, 2)), ((1, 0), (2, 3)), ((0, -1), (3, 0))):
                J, I = j + dj, i + di
                if J < 0 or I < 0 or J >= len(Z) - 1 or I >= len(X) - 1 or min(idx[J, I], idx[J, I + 1], idx[J + 1, I + 1], idx[J + 1, I]) < 0: f.append((q[a], q[c], q[c] + 1, q[a] + 1))
    m = bpy.data.meshes.new('cloak'); m.from_pydata([tuple(map(float, p)) for p in v], [], [tuple(map(int, p)) for p in f]); m.update(); import bmesh; b = bmesh.new(); b.from_mesh(m); bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); print('  open edges', sum(e.is_boundary or not e.is_manifold for e in b.edges)); b.to_mesh(m); b.free(); c = bpy.data.objects.new('cloak', m); sc.collection.objects.link(c); [q.select_set(q in (o, c)) for q in sc.objects]; bpy.context.view_layer.objects.active = o; bpy.ops.object.join(); o.data.shade_smooth()
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 1
for n, (f, turn, tilt, cut, tall, tris) in FIGURES.items():
    if ONLY and n not in ONLY: continue
    o = scan(f); stand(o, turn, tilt, cut, tall)
    if n == 'master':
        head(o); import bmesh; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts[:], dist=.0006); bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, -1), clear_outer=True); b.to_mesh(o.data); b.free(); o.data.shade_smooth()
    else:
        whole(o)
        if n != 'vestal': cloak(o)
    o.name = n; print(n, 'closed', len(o.data.polygons), [round(float(x), 2) for x in np.subtract(*bounds(o.data)[::-1])], flush=True)
    near = o.copy(); near.data = o.data.copy(); near.name = f'{n}-near'; sc.collection.objects.link(near); far = o.copy(); far.data = o.data.copy(); far.name = f'{n}-far'; sc.collection.objects.link(far)
    for q, k in ((near, tris), (far, 1500)):
        m = q.modifiers.new('d', 'DECIMATE'); m.ratio = k / sum(len(p.vertices) - 2 for p in o.data.polygons); m.use_collapse_triangulate = True; settle(q); q.data.shade_smooth(); q['done'] = 1; print(' ', q.name, len(q.data.polygons))
    only(near); near.data.materials.clear(); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.1, island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
    mt = bpy.data.materials.new(n); mt.use_nodes = True; near.data.materials.append(mt); nd = mt.node_tree.nodes.new('ShaderNodeTexImage')
    for kind, size in (('NORMAL', 1024), ('AO', 1024)):
        im = bpy.data.images.new(f'{n}-{kind}', size, size, float_buffer=True, is_data=True); nd.image = im; mt.node_tree.nodes.active = nd; only(near); sc.cycles.samples = 1 if kind == 'NORMAL' else 24
        if kind == 'NORMAL': o.select_set(True)
        w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = .5; far.hide_render = True; near.hide_render = False; o.hide_render = kind == 'AO'
        bpy.ops.object.bake(type=kind, use_selected_to_active=kind == 'NORMAL', cage_extrusion=.02, max_ray_distance=.05, margin=8); a = np.empty(size * size * 4, 'f'); im.pixels.foreach_get(a); np.save(f'{OUT}/{n}-{kind}.npy', a.reshape(size, size, 4)[..., :3])
    bpy.data.objects.remove(o); [setattr(q, 'location', (0, 0, 0)) for q in (near, far)]
    [q.select_set(q in (near, far)) for q in sc.objects]; nd.image = None; bpy.ops.export_scene.gltf(filepath=f'{OUT}/{n}.glb', use_selection=True, export_materials='NONE', export_yup=True)
    for q in (near, far): bpy.data.objects.remove(q)
