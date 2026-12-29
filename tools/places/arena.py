"""Builds the court of Dis from CC0 scans (Poly Haven) in Blender. Run: python3 -I tools/places/arena.py <sources> <out> <render|bake|export> [samples]
Blender axes: x right, y north (game -z), z up. One unit is one metre. Collision lives in src/levels/arena.ts and must agree with this."""
import bpy, sys, math, glob, random, os
from mathutils import Vector, Matrix, noise
from math import pi
SRC, OUT, MODE = sys.argv[1:4]; SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 48
R = random.Random(8)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection
LIB = {}
def load(i):
    """Imports a source once and keeps its meshes out of the scene, with transforms applied."""
    if i in LIB: return LIB[i]
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=glob.glob(f'{SRC}/{i}/*.gltf')[0]); d = {}
    for o in list(set(bpy.data.objects) - before):
        if o.type == 'MESH': o.data.transform(o.matrix_world); d[o.name] = o.data
        bpy.data.objects.remove(o)
    LIB[i] = d; return d
def centred(m, foot=True):
    """Copy of a mesh moved so that its middle, and its foot, stand at the origin."""
    m = m.copy(); v = [x.co for x in m.vertices]; lo = [min(p[k] for p in v) for k in range(3)]; hi = [max(p[k] for p in v) for k in range(3)]
    m.transform(Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2] if foot else -(lo[2] + hi[2]) / 2))); return m
def put(m, x, y, z, yaw=0, s=1, name='piece', tilt=(0, 0), group='near', sc3=None):
    o = bpy.data.objects.new(name, m); o.location = (x, y, z); o.rotation_euler = (tilt[0], tilt[1], yaw); o.scale = sc3 or (s, s, s); col.objects.link(o); o['group'] = group; return o
def thin(o, ratio):
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; return o
def img(p, data=False):
    i = bpy.data.images.load(p, check_existing=True); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return i
def tiled(name, src, scale, tint=(1, 1, 1), metal=0.0):
    """Tiling material from a texture set; UVs are in metres and `scale` is the size of one repeat."""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; f = lambda k: next((q for q in glob.glob(f'{SRC}/{src}/**/*', recursive=True) if k in os.path.basename(q)), None)
    uv = t.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'; mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / scale,) * 3; t.links.new(uv.outputs[0], mp.inputs[0])
    def tex(p, data): n = t.nodes.new('ShaderNodeTexImage'); n.image = img(p, data); t.links.new(mp.outputs[0], n.inputs[0]); return n
    mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; t.links.new(tex(f('_diff_'), False).outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*tint, 1); t.links.new(mx.outputs[2], b.inputs['Base Color'])
    n = t.nodes.new('ShaderNodeNormalMap'); t.links.new(tex(f('_nor_gl_'), True).outputs[0], n.inputs[1]); t.links.new(n.outputs[0], b.inputs['Normal'])
    rough = f('_arm_') or f('_rough_'); s = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(tex(rough, True).outputs[0], s.inputs[0]); t.links.new(s.outputs[1], b.inputs['Roughness']); b.inputs['Metallic'].default_value = metal; m['src'] = src; return m
def boxuv(m):
    """Metre-scaled UVs by the main direction of each face."""
    uv = (m.uv_layers.get('UVMap') or m.uv_layers.new(name='UVMap')).data
    for p in m.polygons:
        n = p.normal; a = max(range(3), key=lambda k: abs(n[k]))
        for l in p.loop_indices: c = m.vertices[m.loops[l].vertex_index].co; uv[l].uv = (c.y, c.z) if a == 0 else (c.x, c.z) if a == 1 else (c.x, c.y)
def mesh(name, v, f, mat, smooth=False):
    m = bpy.data.meshes.new(name); m.from_pydata(v, [], f); m.update(); boxuv(m); m.materials.append(mat)
    if smooth: m.shade_smooth()
    return m
def lathe(name, prof, seg, mat, rough=0.0, flute=0.0, flutes=0):
    v, f = [], []
    for j, (r, z) in enumerate(prof):
        for i in range(seg):
            a = 2 * pi * i / seg; q = r * (1 - (flute * (0.5 + 0.5 * math.cos(a * flutes)) if flutes else 0)); p = Vector((q * math.cos(a), q * math.sin(a), z)); w = noise.noise(p * 1.7 + Vector((7, 3, 1))) + 0.5 * noise.noise(p * 5); p *= 1 + rough * w / max(r, .3); v.append(p)
    for j in range(len(prof) - 1):
        for i in range(seg): k = (i + 1) % seg; f.append((j * seg + i, j * seg + k, (j + 1) * seg + k, (j + 1) * seg + i))
    m = mesh(name, v, f, mat, True); uv = m.uv_layers['UVMap'].data
    for p in m.polygons:
        i = p.index % seg; j = p.index // seg; r = max(prof[j][0], .2)
        for l, (di, dj) in zip(p.loop_indices, ((0, 0), (1, 0), (1, 1), (0, 1))): uv[l].uv = ((i + di) / seg * 2 * pi * r, prof[j + dj][1])
    return m
def block(w, d, h, mat, chip=0.05, seed=0, cell=0.22):
    """Dressed stone with worn, broken edges."""
    import bmesh; b = bmesh.new(); bmesh.ops.create_cube(b, size=1); bmesh.ops.scale(b, vec=(w, d, h), verts=b.verts); bmesh.ops.bevel(b, geom=b.edges[:], offset=0.03, segments=2, affect='EDGES')
    for ax, L in ((0, w), (1, d), (2, h)):
        for i in range(1, max(1, int(L / cell))): c = [0, 0, 0]; n = [0, 0, 0]; c[ax] = -L / 2 + L * i / max(1, int(L / cell)); n[ax] = 1; bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=c, plane_no=n)
    o = Vector((seed * 3.1, seed * 1.7, seed))
    for v in b.verts:
        e = sorted((w / 2 - abs(v.co.x), d / 2 - abs(v.co.y), h / 2 - abs(v.co.z)))[1]; edge = max(0, 1 - e / 0.16); q = noise.noise(v.co * 2.3 + o) + 0.6 * noise.noise(v.co * 6 + o); v.co -= v.co.normalized() * (chip * edge * max(0, 0.35 + q) + 0.012 * q)
    m = bpy.data.meshes.new('block'); b.to_mesh(m); b.free(); boxuv(m); m.materials.append(mat); return m

FLOOR = tiled('floor', 'monastery_stone_floor', 3.0, (0.62, 0.6, 0.62)); STONE = tiled('stone', 'cracked_concrete', 2.2, (0.66, 0.63, 0.62)); IRON = tiled('iron', 'rust_coarse_01', 1.2, (0.45, 0.4, 0.4), 0.75)
fort = {k.replace('modular_fort_01_', ''): centred(m) for k, m in load('modular_fort_01').items()}
print(sorted(fort)); H = 14.5

# ---- the floor: laid flat where feet go, sunk and lifted by a finger's breadth, heaped at the walls ----
n = 110; S = 22.0; v = []; f = []
for j in range(n + 1):
    for i in range(n + 1):
        x = -S + 2 * S * i / n; y = -S + 2 * S * j / n; v.append((x, y, 0.035 * noise.noise(Vector((x * .35, y * .35, 1))) - 0.02))
for j in range(n):
    for i in range(n): a = j * (n + 1) + i; f.append((a, a + 1, a + n + 2, a + n + 1))
put(mesh('floor', v, f, FLOOR, True), 0, 0, 0, name='floor')

# ---- walls ----
W = H + 2.1
put(fort['wall_thick_straight_02'], -W, 7.2, 0, 0, name='w1'); put(fort['wall_thick_straight_01'], -W, -7.2, 0, 0, name='w2')
put(fort['wall_thick_straight_01'], -7.3, W, 0, -pi / 2, name='n1'); put(fort['wall_thick_straight_02'], 7.3, W, 0, -pi / 2, name='n2')
put(fort['wall_thin_gate_01'], 0, -W + .8, 0, pi / 2, name='gatehouse'); put(fort['wall_thin_straight_02'], -11.1, -W + .8, 0, pi / 2, name='s1'); put(fort['wall_thin_straight_01'], 11.1, -W + .8, 0, pi / 2, name='s2')
put(fort['wall_thick_straight_02'], W, -7.6, 0, pi, name='e1'); put(fort['wall_thick_end_02'], W, 2.0, 0, 0, name='e2')
put(fort['tower_round'], -21.5, 21.5, 0, .4, 1.55, 'tower-nw'); put(fort['tower_round'], 33, 31, -2, 2.2, 1.3, 'tower-ne'); put(fort['tower_round'], -21, -22, 0, 1, 1.1, 'tower-sw')
# The breach: the living rock the wall was built on, with the wall's own stones spilled down it.
cliff = centred(list(load('namaqualand_cliff_02').values())[0]); thin(put(cliff, H + 3.4, 9.5, -.9, -pi / 2, 1.0, 'cliff'), .22)
moss = [centred(m, False) for m in load('rock_moss_set_01').values()]
def spill(cx, cy, r, k, lo, hi, away=None):
    for i in range(k):
        a = R.uniform(0, 2 * pi); q = r * R.random() ** .6; s = R.uniform(lo, hi) * (1.15 - .6 * q / r); x = cx + q * math.cos(a); y = cy + q * math.sin(a)
        if math.hypot(x, y) < 12.0 and away is None: continue
        thin(put(R.choice(moss), x, y, s * .28 + max(0, (1 - q / r)) * .5 * hi, R.uniform(0, 6.3), s, 'rubble', (R.uniform(-.7, .7), R.uniform(-.7, .7))), .05 if s < .35 else .11)
spill(13.6, 6.5, 3.6, 34, .12, .6); spill(13.6, 1, 2, 16, .1, .4); spill(-13.6, 13.4, 2.4, 22, .1, .5); spill(-13.4, -12.8, 2.2, 16, .1, .4); spill(13.2, -13, 2.2, 14, .1, .4); spill(9.5, 13.4, 2.2, 14, .1, .4); spill(-13.8, 1.5, 1.6, 10, .08, .3)
B = [block(*d, STONE, seed=i) for i, d in enumerate(((.9, .5, .42), (.7, .45, .4), (1.2, .55, .45), (.5, .5, .38)))]
for i in range(46):
    side = R.random(); x, y = (R.uniform(10.5, 14), R.uniform(0, 12)) if side < .6 else (R.uniform(-14, -12.4), R.uniform(-13, 13)) if side < .85 else (R.uniform(-13, 13), R.uniform(-14, -12.8)); put(R.choice(B), x, y, .16, R.uniform(0, 6), R.uniform(.55, 1.1), 'fallen', (R.uniform(-.35, .35), R.uniform(-.35, .35)))
# Chips on the open floor: small enough to walk through.
for i in range(170): a = R.uniform(0, 6.3); q = 14 * R.random() ** .45; put(R.choice(B if i % 5 == 0 else moss), q * math.cos(a), q * math.sin(a), .015, R.uniform(0, 6), R.uniform(.02, .06) * (2 if i % 5 == 0 else 1), 'chip', (R.uniform(-.5, .5), R.uniform(-.5, .5))); thin(col.objects[-1], .02) if i % 5 else None

# ---- the dais and the queen ----
for r, (top, y0, wd) in enumerate(((.4, 7.2, 7.0), (.8, 7.8, 7.0))):
    x = -wd / 2
    while x < wd / 2 - .1: w = min(R.uniform(.9, 1.5), wd / 2 - x); put(block(w - .012, 1.3, .42, STONE, .06, x + r * 9), x + w / 2, y0 + .65, top - .21, name='step'); x += w
for j in range(4):
    x = -6.0; y = 9.0 + j * 1.375 + .69
    while x < 5.95: w = min(R.uniform(1.1, 1.9), 6.0 - x); w = 6.0 - x if 6.0 - x - w < .5 else w; put(block(w - .014, 1.36, 1.24, STONE, .07, x * 3 + j), x + w / 2, y, .58 + R.uniform(-.012, .012), name='dais'); x += w
queen = centred(list(load('gothic_statue').values())[0]); put(queen, 0, 12.6, 1.2, 0, 4.9, 'queen')

# ---- broken pillars ----
def pillar(x, y, h, seed):
    p = [(1.0, 0), (1.0, .28), (.93, .34), (.9, .42), (.78, .5)]; z = .5
    while z < h: p += [(.76, z + .02), (.76, min(h, z + .85)), (.735, min(h, z + .87))]; z += .9
    m = lathe('pillar', p, 64, STONE, .012, .05, 16); top = max(q[1] for q in p)
    for q in m.vertices:
        if q.co.z > h - .5: q.co.z += .55 * noise.noise(Vector((q.co.x * 1.3 + seed, q.co.y * 1.3, 0))) - .1
    put(m, x, y, 0, seed, 1, 'pillar'); c = lathe('cap', [(.76, 0), (.4, .06), (.02, .1)], 64, STONE, .12); put(c, x, y, h - .12, seed, .97, 'cap')
pillar(-8.5, 3, 3.6, 1); pillar(8.8, -5.5, 2.3, 4)
drum = lathe('drum', [(.02, -2.1), (.55, -2.08), (.6, -2.0), (.61, -.7), (.585, -.68), (.61, -.66), (.61, .7), (.585, .72), (.61, .74), (.6, 2.0), (.5, 2.06), (.02, 2.0)], 64, STONE, .014, .05, 16); o = put(drum, -7.4, -6.6, .52, .5 + pi / 2, 1, 'drum'); o.rotation_euler = (pi / 2, 0, pi / 2 + .5)

# ---- iron: gate, braziers, chains ----
for m in load('large_iron_gate').values(): thin(put(m, 0, -W + 1.1, 0, 0, 1.0, 'gate', sc3=(1.12, 1, 1.35)), .3)
bowl = lathe('bowl', [(.02, .62), (.34, .68), (.58, .86), (.7, 1.12), (.76, 1.14), (.77, 1.2), (.7, 1.2), (.52, .98), (.3, .9), (.02, .9)], 40, IRON, .006)
stem = lathe('stem', [(.42, 0), (.4, .06), (.14, .12), (.09, .3), (.12, .36), (.08, .42), (.12, .62), (.3, .7)], 24, IRON, .004)
FIRES = [(-4.9, 9.9, 1.2, 1.15, 1.0), (4.9, 9.9, 1.2, 1.15, 1.0), (-12.6, -9.5, 0, .95, .5), (11.6, -12.2, 0, .95, .5)]
for x, y, z, s, _ in FIRES: put(bowl, x, y, z, 0, s, 'bowl'); put(stem, x, y, z, 0, s, 'stem')
def link():
    v, f = [], []; N, M = 20, 8
    for i in range(N):
        a = 2 * pi * i / N; c = Vector((.13 * math.cos(a), 0, .13 * math.sin(a) + (.11 if math.sin(a) > 0 else -.11))); u = Vector((math.cos(a), 0, math.sin(a)))
        for j in range(M): b = 2 * pi * j / M; v.append(c + u * .042 * math.cos(b) + Vector((0, .042 * math.sin(b), 0)))
    for i in range(N):
        for j in range(M): f.append((i * M + j, i * M + (j + 1) % M, (i + 1) % N * M + (j + 1) % M, (i + 1) % N * M + j))
    return mesh('link', v, f, IRON, True)
LINK = link()
def chain(a, b, sag, s=1.0):
    a, b = Vector(a), Vector(b); L = (b - a).length + sag * sag * 2.6 / (b - a).length; k = int(L / (.40 * s)); P = [a.lerp(b, i / k) - Vector((0, 0, 4 * sag * (i / k) * (1 - i / k))) for i in range(k + 1)]
    for i in range(k): d = P[i + 1] - P[i]; o = put(LINK, *((P[i] + P[i + 1]) / 2), name='link', s=s); q = d.to_track_quat('Z', 'Y'); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = q @ Matrix.Rotation(pi / 2 * (i % 2) + .12 * noise.noise(Vector((i, s, a.x))), 3, 'Z').to_quaternion()
chain((-13.9, 9, 8.6), (-1.5, 12.3, 6.4), 1.8, 1.7); chain((13.9, 14.3, 9), (1.5, 12.3, 6.4), 1.5, 1.7); chain((-13.9, 14.3, 7.6), (-1.7, 12.6, 3.7), 1.5, 1.5); chain((12, 14.4, 6.8), (1.8, 12.6, 3.4), 1.2, 1.5); chain((-14.3, -3, 7.8), (-14.0, -3.3, .1), .02, 1.4); chain((-14.3, 4.6, 7.4), (-14.2, 4.6, 1.8), .02, 1.4)

# ---- the city beyond, seen only as shape against its own glow ----
for x, y, s, a in ((-46, 58, 2.6, 0), (-14, 72, 3.4, 1), (22, 64, 2.4, 2), (52, 50, 3.1, 3), (-66, 20, 2.6, 4), (74, 8, 2.2, 1), (4, 96, 4.6, 2)): thin(put(fort['tower_round'], x, y, -6, a, s, 'far', group='far'), .35)
for x, y, a in ((-30, 62, .1), (4, 66, 0), (38, 58, -.2)): thin(put(fort['wall_thick_straight_01'], x, y, -4, pi / 2 + a, 2.4, 'far', group='far'), .5)

# ---- light: one cold shaft through the breach, fire, and the furnace glow of the city ----
def lamp(kind, x, y, z, e, c, size=.3): l = bpy.data.lights.new(kind, kind); l.energy = e; l.color = c; o = bpy.data.objects.new(kind, l); o.location = (x, y, z); col.objects.link(o); (setattr(l, 'shadow_soft_size', size) if kind == 'POINT' else None); return o
sun = lamp('SUN', 0, 0, 30, 3.2, (.62, .76, 1)); sun.data.angle = .012; sun.rotation_euler = Vector((.78, .12, .62)).to_track_quat('Z', 'Y').to_euler()
WARM = (1, .36, .09); fires = [lamp('POINT', x, y, z + 1.75 * s, 900 * e, WARM, .28) for x, y, z, s, e in FIRES]
# The furnace under the city: Dis glows red from within, as if it had come out of the fire (8.70-72).
glows = [lamp('POINT', x, y, z, e, (1, .16, .035), 3) for x, y, z, e in ((-6, 44, 2, 20000), (30, 47, 0, 20000), (-38, 34, 1, 16000), (-34, -4, 0, 2500))]
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; T = w.node_tree; bg = T.nodes['Background']; tc = T.nodes.new('ShaderNodeTexCoord'); sx = T.nodes.new('ShaderNodeSeparateXYZ'); ra = T.nodes.new('ShaderNodeValToRGB'); T.links.new(tc.outputs['Generated'], sx.inputs[0]); T.links.new(sx.outputs[2], ra.inputs[0]); T.links.new(ra.outputs[0], bg.inputs[0]); e = ra.color_ramp.elements; e[0].position = 0; e[0].color = (.30, .055, .02, 1); e[1].position = .75; e[1].color = (.035, .05, .085, 1); q = e.new(.16); q.color = (.10, .035, .03, 1); q = e.new(.34); q.color = (.04, .045, .07, 1); bg.inputs[1].default_value = 1.6
if __name__ == '__main__':
    dg = bpy.context.evaluated_depsgraph_get(); print('triangles', sum(len(o.evaluated_get(dg).data.loop_triangles) or len(o.evaluated_get(dg).data.polygons) * 2 for o in sc.objects if o.type == 'MESH'), 'objects', len(sc.objects))
    sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .4
    if MODE == 'render':
        cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); col.objects.link(cam); sc.camera = cam; cam.data.angle = 1.15; sc.render.resolution_x, sc.render.resolution_y = 960, 540
        for i, (p, t) in enumerate((((1.4, -12.2, 2.2), (-.4, 6, 2.6)), ((-10.5, 8, 2.0), (9, -3, 1.8)), ((9, 4, 2.4), (-8, 3, 2.4)))):
            if len(sys.argv) > 5 and str(i) not in sys.argv[5]: continue
            cam.location = p; cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{OUT}/concept-{i}.png'; bpy.ops.render.render(write_still=True)

    else:
        import numpy as np
        for o in sc.objects:  # everything becomes plain mesh, with its modifiers and place applied
            if o.type == 'MESH': pass
        dg = bpy.context.evaluated_depsgraph_get(); GROUPS = {'floor': ['floor'], 'walls': ['w1', 'w2', 'n1', 'n2', 'gatehouse', 's1', 's2', 'e1', 'e2', 'tower-nw', 'tower-ne', 'tower-sw'], 'stone': ['step', 'dais', 'pillar', 'cap', 'drum', 'fallen'], 'rubble': ['rubble', 'chip'], 'cliff': ['cliff'], 'queen': ['queen'], 'iron': ['bowl', 'stem', 'link'], 'gate': ['gate'], 'far': ['far']}
        eyes = [Vector((x, y, z)) for x in (-H, H) for y in (-H, H) for z in (.3, 7)]; done = []; import bmesh
        for g, names in GROUPS.items():
            bm = bmesh.new(); mats = []; lay = None
            for o in [q for q in sc.objects if q.type == 'MESH' and q.name.split('.')[0] in names]:
                ev = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(ev, depsgraph=dg); me.transform(o.matrix_world)
                if me.uv_layers and me.uv_layers[0].name != 'UVMap': me.uv_layers[0].name = 'UVMap'
                [me.uv_layers.remove(me.uv_layers[n]) for n in [l.name for l in me.uv_layers][1:]]; ix = []
                for m in me.materials:
                    if m.name not in [q.name for q in mats]: mats.append(m)
                    ix.append([q.name for q in mats].index(m.name))
                for p in me.polygons: p.material_index = ix[p.material_index]
                bm.from_mesh(me); bpy.data.meshes.remove(me)
            # What no eye in the court can ever see is not shipped.
            if g not in ('floor', 'gate', 'iron'): bm.normal_update(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if all((e - f.verts[0].co).dot(f.normal) < -.02 for e in eyes)], context='FACES')
            if g != 'floor': bmesh.ops.triangulate(bm, faces=bm.faces[:])
            me = bpy.data.meshes.new(g); bm.to_mesh(me); bm.free(); [me.materials.append(m) for m in mats]; me.shade_smooth() if g not in ('stone', 'walls') else me.shade_auto_smooth(use_auto_smooth=True, angle=.6) if hasattr(me, 'shade_auto_smooth') else me.shade_smooth(); done.append((g, me)); print(g, len(me.polygons), [m.name for m in mats])
        for o in [q for q in sc.objects if q.type == 'MESH']: bpy.data.objects.remove(o)
        obs = {g: put(me, 0, 0, 0, name=g) for g, me in done}
        ATLAS = {'floor': 1024, 'walls': 2048, 'stone': 1024}; vl = bpy.context.view_layer
        def only(o): [q.select_set(False) for q in sc.objects]; o.select_set(True); vl.objects.active = o
        for g in ATLAS:
            o = obs[g]; me = o.data; only(o); L = me.uv_layers.new(name='LM'); me.uv_layers.active = L
            if g == 'floor':
                for l in me.loops: c = me.vertices[l.vertex_index].co; L.data[l.index].uv = ((c.x + S) / (2 * S), (c.y + S) / (2 * S))
            else: bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0015, area_weight=0, correct_aspect=True); bpy.ops.object.mode_set(mode='OBJECT')
        sc.cycles.use_denoising = False; sc.cycles.max_bounces = 6; bk = sc.render.bake; bk.margin = 6; bk.use_clear = True; power = [f.data.energy for f in fires]; heat = [f.data.energy for f in glows]
        def light(sunny, sky, fire): sun.data.energy = 3.2 if sunny else 0; bg.inputs[1].default_value = 1.6 if sky else 0; [setattr(f.data, 'energy', q if fire else 0) for f, q in zip(fires, power)]; [setattr(f.data, 'energy', q if sky else 0) for f, q in zip(glows, heat)]
        # The sun's and the great fires' first strike is left out: the game casts it live, with moving shadows. Everything it does afterwards is here.
        PASS = {'sky': ((0, 1, 0), {'DIRECT', 'INDIRECT'}), 'sun': ((1, 0, 0), {'INDIRECT'}), 'fire': ((0, 0, 1), {'INDIRECT'})}
        res = {}
        for k, (on, flt) in PASS.items():
            light(*on); sc.cycles.samples = SAMPLES if k == 'sky' else max(4, SAMPLES // 2)
            for g, o in obs.items():
                only(o); me = o.data
                if g in ATLAS:
                    im = bpy.data.images.new(f'{g}-{k}', ATLAS[g], ATLAS[g], float_buffer=True, is_data=True)
                    for m in me.materials: nd = m.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = im; nd.select = True; m.node_tree.nodes.active = nd
                    me.uv_layers.active = me.uv_layers['LM']; bpy.ops.object.bake(type='DIFFUSE', pass_filter=flt, target='IMAGE_TEXTURES'); a = np.empty(ATLAS[g] ** 2 * 4, 'f'); im.pixels.foreach_get(a); res[g, k] = a.reshape(ATLAS[g], ATLAS[g], 4)
                else:
                    c = me.color_attributes.get('B') or me.color_attributes.new('B', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = c; bpy.ops.object.bake(type='DIFFUSE', pass_filter=flt, target='VERTEX_COLORS'); a = np.empty(len(me.vertices) * 4, 'f'); me.color_attributes['B'].data.foreach_get('color', a); res[g, k] = a.reshape(-1, 4)
                print('baked', g, k, float(np.percentile(res[g, k][..., :3], 99.5)), flush=True)
        bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/arena.blend'); np.savez(f'{OUT}/light.npz', **{f'{g}|{k}': a for (g, k), a in res.items()})
        # Vertex light is spread a little along the surface, which takes out the sampling noise; then packed: rgb cold, a fire, both as square roots.
        SC = {'cold': 1.0, 'fire': 0.5}
        for g, o in obs.items():
            cold = res[g, 'sky'][..., :3] + res[g, 'sun'][..., :3]; fire = res[g, 'fire'][..., :3] @ np.array([.5, .4, .1], 'f')
            if g in ATLAS: np.savez_compressed(f'{OUT}/lm-{g}.npz', cold=cold, fire=fire); continue
            me = o.data; e = np.empty(len(me.edges) * 2, 'i'); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); q = np.concatenate([cold, fire[:, None]], 1)
            for _ in range(3): s = q.copy(); n = np.ones(len(q)); np.add.at(s, e[:, 0], q[e[:, 1]]); np.add.at(s, e[:, 1], q[e[:, 0]]); np.add.at(n, e[:, 0], 1); np.add.at(n, e[:, 1], 1); q = s / n[:, None]
            q[:, :3] = np.sqrt(np.clip(q[:, :3] / SC['cold'], 0, 1)); q[:, 3] = np.sqrt(np.clip(q[:, 3] / SC['fire'], 0, 1)); me.color_attributes['B'].data.foreach_set('color', q.astype('f').ravel())
        # Shadows are cast by a plain double of the court, a sixth of the weight.
        import bmesh as bmm; bm = bmm.new()
        for g, k in (('walls', .4), ('stone', .28), ('queen', .2), ('iron', .22), ('cliff', .12), ('gate', .35)): o = obs[g]; thin(o, k); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); bm.from_mesh(me); o.modifiers.clear()
        me = bpy.data.meshes.new('shade'); bm.to_mesh(me); [me.uv_layers.remove(l) for l in me.uv_layers[:]]; [me.color_attributes.remove(l) for l in me.color_attributes[:]]; print('shade', len(me.polygons)); obs['shade'] = put(me, 0, 0, 0, name='shade')
        for m in bpy.data.materials: m.node_tree.nodes.clear() if m.node_tree else None  # geometry only: the game brings its own materials
        for g, o in obs.items():
            if g != 'shade': o.data.uv_layers.active = o.data.uv_layers['UVMap']
        [q.select_set(q.type == 'MESH') for q in sc.objects]; bpy.ops.export_scene.gltf(filepath=f'{OUT}/arena-raw.glb', use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT', export_yup=True, export_apply=False, export_tangents=False)
