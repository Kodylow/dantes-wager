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
def cloak(o):
    """These were carved to stand against a wall, and their backs are hollow. A mantle is hung on them: it falls straight from the widest part of the shoulders, in folds that deepen toward the hem, and its edges go in behind the arms."""
    from scipy.ndimage import grey_closing, gaussian_filter, gaussian_filter1d
    from mathutils.bvhtree import BVHTree
    t = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()); lo, hi = bounds(o.data); h = float(hi[2]); v = np.empty(len(o.data.vertices) * 3, 'f'); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    q = v[(v[:, 2] > h * .45) & (v[:, 2] < h * .78)]; cx = float(np.median(q[:, 0])); cy = float(np.percentile(q[:, 1], 90)) - .13; TH = np.radians(np.linspace(-118, 118, 149)); Z = np.linspace(.012, h * .868, 150); E = np.zeros((len(Z), len(TH)), 'f')
    for j, z in enumerate(Z):
        for i, a in enumerate(TH):
            d = Vector((math.sin(a), math.cos(a), 0)); p = t.ray_cast(Vector((cx, cy, float(z))) + d * 1.2, -d, 1.15)[0]; E[j, i] = 0 if p is None else (p - Vector((cx, cy, float(z)))).length
    side = np.abs(TH) / TH.max(); E = np.minimum(E, .33 + .04 * (1 - side)); C = grey_closing(E, size=(41, 41)); C = np.maximum(C, .115); hang = np.zeros_like(C); top = C[-1]
    for j in range(len(Z) - 1, -1, -1): top = np.maximum(C[j], top - (Z[1] - Z[0]) * .035); hang[j] = top
    hang = gaussian_filter(hang, (5, 5), mode='nearest'); hang = np.maximum(hang, gaussian_filter(np.maximum(E, hang), 1.4)) + .012
    z = Z[:, None] / h; low = np.clip(1.02 - z / .84, 0, 1) ** .7; w = lambda f, p, s: np.sin(TH[None] * f + p + s * np.sin(z * 2.9 + p)); r = R.uniform(0, 6, 4)
    fold = (np.abs(w(7.5, r[0], .55)) ** .75 - .5) * .052 + (np.abs(w(13, r[1], .8)) - .5) * .024 + w(3.1, r[2], .3) * .014; S = hang + fold * low + .012 * low
    # Shoulders are round, and slope up to the neck.
    t = np.clip((Z[:, None] / h - .735) / .125, 0, 1); S = np.minimum(S, .105 + (hang.max(0)[None] - .085) * (1 - t ** 1.7) + .03 * (1 - t))
    edge = np.clip((1 - side) / .09, 0, 1); edge = edge * edge * (3 - 2 * edge); up = np.clip((Z[-1] - Z) / .05, 0, 1)[:, None]; under = np.maximum(E - .035, .05); S = under + (S - under) * edge * (.35 + .65 * up)
    n, m = S.shape; pt = lambda j, i, d: (cx + math.sin(TH[i]) * (S[j, i] - d), cy + math.cos(TH[i]) * (S[j, i] - d), float(Z[j])); V = [pt(j, i, d) for d in (0, .016) for j in range(n) for i in range(m)]; k = n * m; F = []
    for j in range(n - 1):
        for i in range(m - 1): a = j * m + i; F += [(a, a + m, a + m + 1, a + 1), (a + k, a + 1 + k, a + m + 1 + k, a + m + k)]
    ring = [j * m for j in range(n)] + [(n - 1) * m + i for i in range(1, m)] + [j * m + m - 1 for j in range(n - 2, -1, -1)] + [i for i in range(m - 2, 0, -1)]; F += [(ring[i], ring[i] + k, ring[(i + 1) % len(ring)] + k, ring[(i + 1) % len(ring)]) for i in range(len(ring))]
    me = bpy.data.meshes.new('cloak'); me.from_pydata([tuple(map(float, p)) for p in V], [], F); me.update(); import bmesh; b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); b.to_mesh(me); b.free(); c = bpy.data.objects.new('cloak', me); sc.collection.objects.link(c); [q.select_set(q in (o, c)) for q in sc.objects]; bpy.context.view_layer.objects.active = o; bpy.ops.object.join(); o.data.shade_smooth()
R = np.random.default_rng(4)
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
