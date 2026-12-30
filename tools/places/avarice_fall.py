"""Lets Plutus fall (Inferno 7.13-15): the hide sinks as real cloth once nothing fills it, his head drags it down, the yard drops and the sail
comes down over him. Bakes the motion of a coarse skin that the game hangs the detailed one on.
Run: python3 -I tools/places/avarice_fall.py <plutus-raw.glb> <out.bin> [frame.png ...]. Units are metres, y up, he faces +z.
The solver never falls the same way twice, so look at each run and keep the one that reads best.
File: u32 count of header bytes, header as JSON, then for each key the points of each skin as three i16 in units of 1/1000 m."""
import sys, math, json, struct
import numpy as np
import bpy, bmesh
from mathutils import Vector, Matrix, Euler, Quaternion
from mathutils.kdtree import KDTree
SRC, OUT = sys.argv[1:3]; SHOTS = sys.argv[3:]; FPS = 24; LAST = 132; EVERY = 4
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.fps = FPS; sc.frame_start = 1; sc.frame_end = LAST + 1
bpy.ops.import_scene.gltf(filepath=SRC); G = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))).to_4x4()      # game to Blender
g = lambda x, y, z: Vector((x, -z, y))
src = {}
for o in [o for o in sc.objects if o.type == 'MESH']: src.setdefault(o.name.split('.')[0].split('_')[0], []).append(o)
print({k: [len(o.data.vertices) for o in v] for k, v in src.items()})

def plug(b):
    "Closes every hole with a fan about its middle."
    rim = {e for e in b.edges if e.is_boundary}
    while rim:
        stack = [rim.pop()]; loop = []
        while stack:
            q = stack.pop(); loop.append(q)
            for v in q.verts:
                for r in v.link_edges:
                    if r in rim: rim.remove(r); stack.append(r)
        c = b.verts.new(sum((v.co for e in loop for v in e.verts), Vector()) / (2 * len(loop)))
        for e in loop: l = e.link_loops[0]; b.faces.new((l.link_loop_next.vert, l.vert, c))

def skin(name, at, size):
    """A coarse closed skin about the hide of one part, without hair or teeth."""
    parts = []
    for o in src[name]:
        d = o.data; keep = {i for i, m in enumerate(d.materials) if m and m.name.startswith('hide')} or {0}; w = [o.matrix_world @ v.co for v in d.vertices]; parts.append((w, [tuple(p.vertices) for p in d.polygons if p.material_index in keep]))
    V, F = [], []
    for w, f in parts: n = len(V); V += w; F += [tuple(i + n for i in q) for q in f]
    m = bpy.data.meshes.new(name); m.from_pydata([v + at for v in V], [], F); b = bmesh.new(); b.from_mesh(m); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.002); bmesh.ops.delete(b, geom=[v for v in b.verts if not v.link_faces], context='VERTS'); print(name, 'open edges', sum(e.is_boundary for e in b.edges)); plug(b); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(m); b.free(); o = bpy.data.objects.new('skin-' + name, m); sc.collection.objects.link(o)
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = size; r.use_smooth_shade = True
    bpy.context.view_layer.update(); e = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = e
    b = bmesh.new(); b.from_mesh(e)
    # only the largest shell: the voxels leave bubbles inside the folds
    seen, shells = set(), []
    for v in b.verts:
        if v in seen: continue
        stack, shell = [v], []; seen.add(v)
        while stack:
            q = stack.pop(); shell.append(q)
            for ed in q.link_edges:
                t = ed.other_vert(q)
                if t not in seen: seen.add(t); stack.append(t)
        shells.append(shell)
    shells.sort(key=len); bmesh.ops.delete(b, geom=[v for s in shells[:-1] for v in s], context='VERTS'); bmesh.ops.triangulate(b, faces=b.faces); b.to_mesh(e); b.free(); print(name, len(e.vertices), [len(s) for s in shells[-3:]]); return o

body = skin('body', g(0, 0, 0), .54); arms = [skin('arm0', g(-5, 9, 0), .4), skin('arm1', g(5, 9, 0), .4)]
bpy.ops.object.select_all(action='DESELECT'); counts = [len(o.data.vertices) for o in (body, *arms)]
for o in (*arms, body): o.select_set(True)
bpy.context.view_layer.objects.active = body; bpy.ops.object.join(); hide = body
P0 = np.array([v.co[:] for v in hide.data.vertices]); island = np.repeat([0, 1, 2], counts)
tris = [tuple(p.vertices) for p in hide.data.polygons]
# The arms are sewn on at the shoulder.
kd = KDTree(counts[0]); [kd.insert(P0[i], i) for i in range(counts[0])]; kd.balance(); sew = []
for i in range(counts[0], len(P0)):
    if P0[i][2] > 8.6 and abs(P0[i][0]) < 5.6: c, j, d = kd.find(P0[i]); sew.append((i, j)) if d < 1.6 else None
hide.data.edges.add(len(sew)); n = len(hide.data.edges) - len(sew)
for k, (a, b) in enumerate(sew): hide.data.edges[n + k].vertices = (a, b)
hide.data.update(); print('sewn', len(sew))

# --- what is scripted: the head, the yard and the mast's upper piece, as (seconds, place, turn) ---
ease = lambda u: u * u * (3 - 2 * u)
def track(keys):
    def at(t):
        for (t0, p0, r0, k), (t1, p1, r1, _) in zip(keys, keys[1:]):
            if t <= t1: u = max(0, (t - t0) / (t1 - t0)); u = {'fall': u * u, 'ease': ease(u), 'up': 1 - (1 - u) ** 2}[k]; return Vector(p0).lerp(Vector(p1), u), Euler(r0, 'YXZ').to_quaternion().slerp(Euler(r1, 'YXZ').to_quaternion(), u)
        return Vector(keys[-1][1]), Euler(keys[-1][2], 'YXZ').to_quaternion()
    return at
HEAD = track([(0, (0, 10.5, .7), (.12, 0, 0), 'ease'), (.7, (.1, 10.7, -.1), (-.5, .1, -.1), 'ease'), (1.1, (0, 10.2, .9), (.1, 0, 0), 'fall'), (2.35, (-1.0, 3.7, 5.6), (.75, -.5, .15), 'up'), (2.6, (-1.1, 4.0, 5.7), (.6, -.62, .25), 'fall'), (2.9, (-1.3, 3.45, 5.7), (.42, -.8, .42), 'ease'), (5, (-1.4, 3.3, 5.7), (.36, -.85, .5), 'ease')])
YARD = track([(0, (0, 19, -3.4), (0, 0, 0), 'ease'), (.35, (0, 18.8, -3.3), (0, 0, .05), 'fall'), (1.9, (1.0, 8.5, -.6), (.1, .1, .3), 'fall'), (2.5, (1.6, 5.2, -1.2), (.1, .16, .2), 'up'), (2.8, (1.7, 5.4, -1.3), (.1, .18, .16), 'fall'), (3.1, (1.8, 4.9, -1.4), (.1, .2, .13), 'ease'), (5, (1.8, 4.7, -1.4), (.1, .2, .12), 'ease')])
MAST = track([(0, (0, 7, -3.4), (0, 0, 0), 'ease'), (.35, (0, 7, -3.4), (-.02, 0, .05), 'fall'), (2.3, (-.3, 6.2, -3.7), (-.12, 0, 1.62), 'up'), (2.6, (-.3, 6.2, -3.7), (-.12, 0, 1.55), 'fall'), (2.85, (-.3, 6.1, -3.7), (-.12, 0, 1.66), 'ease'), (5, (-.3, 6.1, -3.7), (-.12, 0, 1.68), 'ease')])
B = G.to_3x3(); turned = lambda q: (B @ q.to_matrix() @ B.transposed())
def empty(name, at):
    o = bpy.data.objects.new(name, None); sc.collection.objects.link(o); o.rotation_mode = 'QUATERNION'
    for f in range(LAST + 1): p, q = at(f / FPS); o.location = g(*p); o.rotation_quaternion = turned(q).to_quaternion(); o.keyframe_insert('location', frame=f + 1); o.keyframe_insert('rotation_quaternion', frame=f + 1)
    return o
E = {k: empty(k, t) for k, t in (('head', HEAD), ('yard', YARD))}; sc.frame_set(1)
def hang(o, name, picks):
    v = o.vertex_groups.new(name='on-' + name); v.add(picks, 1, 'REPLACE'); h = o.modifiers.new(name, 'HOOK'); h.object = E[name]; h.vertex_group = v.name; h.matrix_inverse = E[name].matrix_world.inverted() @ o.matrix_world; return picks

neck = [i for i in range(counts[0]) if (Vector(P0[i]) - g(0, 10.6, .7)).length < 1.75]; feet = [i for i in range(counts[0]) if P0[i][2] < .0]
hang(hide, 'head', neck); pin = hide.vertex_groups.new(name='pin'); pin.add(neck, 1, 'REPLACE'); pin.add(feet, 1, 'REPLACE'); print('neck', len(neck), 'feet', len(feet))

def cloth(o, mass, bend, pressure=None):
    c = o.modifiers.new('cloth', 'CLOTH'); s = c.settings; s.quality = 10; s.mass = mass; s.tension_stiffness = s.compression_stiffness = 40; s.shear_stiffness = 20; s.bending_stiffness = bend; s.air_damping = .6; s.tension_damping = s.compression_damping = 12; s.shear_damping = 8; s.vertex_group_mass = 'pin'
    k = c.collision_settings; k.collision_quality = 4; k.distance_min = .12; k.use_self_collision = True; k.self_distance_min = .1; k.self_friction = 8; c.point_cache.frame_start = 1; c.point_cache.frame_end = LAST + 1
    if pressure:
        s.use_pressure = True
        for f, v in pressure: s.uniform_pressure_force = v; s.keyframe_insert('uniform_pressure_force', frame=f)
    return c
c = cloth(hide, 1.2, 5, [(1, 5), (10, 5), (34, 1), (56, 0)]); c.settings.use_sewing_springs = True; c.settings.sewing_force_max = 60
k = hide.modifiers.new('stop', 'COLLISION'); hide.collision.thickness_outer = .1; hide.collision.cloth_friction = 12

# --- the hoard, the sill, and what little is left inside him ---
def solid(name, at, r, turn=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1); o = bpy.context.object; o.name = name; o.location = g(*at); o.scale = (r[0], r[2], r[1]); o.modifiers.new('stop', 'COLLISION'); o.collision.thickness_outer = .08; o.collision.cloth_friction = 30; return o
bpy.ops.mesh.primitive_plane_add(size=80); bpy.context.object.modifiers.new('stop', 'COLLISION'); floor = bpy.context.object; floor.location = (0, 0, -.35); floor.collision.cloth_friction = 30
bones = solid('bones', (.4, 2.6, -.6), (2.3, 1.9, 1.7)); solid('hip', (2.6, 1.9, 1.2), (1.5, 1.1, 1.3)); 
# The sail catches on his skull and ears.
for at, r, t in (((0, 1.9, .1), (1.9, 1.75, 2.0), 0), ((0, 1.6, 3.2), (.95, .85, 2.3), 0), ((-1.7, 4.6, -.9), (.35, 1.1, .5), 0), ((1.7, 4.6, -.9), (.35, 1.1, .5), 0)):
    o = solid('skull', at, r); o.parent = E['head']; o.matrix_parent_inverse = Matrix()
W, H = 29, 23; sail = bpy.data.meshes.new('sail'); X = np.linspace(-10, 10, W); Y = np.linspace(8, -8, H)
fill = lambda x, y: -math.sin((y + 8) / 16 * math.pi) * math.cos(x / 20 * math.pi) * 4.2
sail.from_pydata([g(x, 11 + y, -3.4 + fill(x, y)) for y in Y for x in X], [], [(j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i) for j in range(H - 1) for i in range(W - 1)]); sail = bpy.data.objects.new('sail', sail); sc.collection.objects.link(sail)
top = hang(sail, 'yard', list(range(W))); pin = sail.vertex_groups.new(name='pin'); pin.add(top, 1, 'REPLACE'); cloth(sail, .4, 1.2).settings.air_damping = 2.5
# The wind that filled it carries it out over him as it comes down.
bpy.ops.object.effector_add(type='WIND', location=(0, 8, 12)); w = bpy.context.object; w.rotation_euler = (math.radians(40), 0, 0); c.settings.effector_weights.wind = 0
for f, v in ((1, 5), (10, 60), (30, 420), (52, 300), (66, 0)): w.field.strength = v; w.field.keyframe_insert('strength', frame=f)
sc.gravity = (0, -1.5, -9.81)

# --- run it ---
import time; T = time.time(); every = []
def points(o):
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); a = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', a); e.to_mesh_clear(); return a.reshape(-1, 3)
def picture(path):
    for o, col in ((hide, (.3, .17, .1, 1)), (sail, (.5, .3, .12, 1))):
        if not o.data.materials: m = bpy.data.materials.new('m'); m.diffuse_color = col; m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = col; o.data.materials.append(m)
    if not sc.camera:
        cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.angle = .95; cam.location = g(-3, 3.8, 26); cam.rotation_euler = (g(0, 5, 0) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); l.data.energy = 9000; l.data.size = 4; l.location = g(-12, 16, 12); l.rotation_euler = (g(0, 3, 0) - l.location).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(l); w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.2, .25, .35, 1)
        h = src['head'] + src['jaw']
        for o in h: o.parent = E['head']; o.matrix_parent_inverse = Matrix(); o.location = (0, 0, 0) if o in src['head'] else g(0, .7, 1) * 1.22; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (1, 0, 0, 0); o.scale = (1.22,) * 3
        for k in ('body', 'arm0', 'arm1'): [setattr(o, 'hide_render', True) for o in src[k]]
        [setattr(o, 'hide_render', True) for o in sc.objects if o.name.split('.')[0] in ('bones', 'hip', 'skull')]
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 12; sc.cycles.use_denoising = True; sc.render.resolution_x = 640; sc.render.resolution_y = 400; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
for f in range(1, LAST + 2):
    sc.frame_set(f)
    every.append((points(hide), points(sail)))
    for s in SHOTS:
        if int(s.rsplit('-', 1)[1].split('.')[0]) == f: picture(s)
# The solver lets the empty arms creep to rest over three seconds, which looks alive. That last stretch is played nearly three times as fast, so they drop and lie still.
DOWN, REST = 2.9, 3.95; film = lambda t: t if t <= DOWN else DOWN + (LAST / FPS - DOWN) * (lambda u: u * (REST - DOWN) / (LAST / FPS - DOWN) * (1 - u) ** 2 + u * u * (3 - 2 * u))(min(1, (t - DOWN) / (REST - DOWN)))
def frame(t): u = film(t) * FPS; k = min(LAST - 1, int(u)); return tuple(a * (1 - u + k) + b * (u - k) for a, b in zip(every[k], every[k + 1]))
times = [i * EVERY / FPS for i in range(math.ceil(REST * FPS / EVERY) + 1)]; keys = [frame(t) for t in times]
print('ran', round(time.time() - T), 's; lowest', keys[-1][0][:, 2].min(), 'highest', keys[-1][0][:, 2].max(), 'widest', np.abs(keys[-1][0]).max(0), 'moving', np.abs(keys[-1][0] - keys[-2][0]).max())
game = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1); quat = lambda q: [round(v, 5) for v in (q.x, q.y, q.z, q.w)]
rigid = {n: [[*(round(v, 4) for v in t(film(i))[0]), *quat(t(film(i))[1])] for i in times] for n, t in (('head', HEAD), ('yard', YARD), ('mast', MAST))}
faces = [list(map(int, t)) for t in tris]
head = json.dumps(dict(step=EVERY / FPS, keys=len(keys), hide=len(P0), sail=[W, H], islands=counts, faces=sum(faces, []), rigid=rigid), separators=(',', ':')).encode(); head += b' ' * (-(len(head) + 4) % 4)
with open(OUT, 'wb') as f:
    f.write(struct.pack('<I', len(head)) + head)
    for a, b in keys: f.write(np.clip(np.round(game(np.concatenate([a, b])) * 1000), -32767, 32767).astype('<i2').tobytes())
import os; print('bytes', os.path.getsize(OUT))
