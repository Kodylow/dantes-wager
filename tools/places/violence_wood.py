"""Grows and lights the wood of the suicides (Inferno 13): "not foliage green, but of a dusky colour, not branches smooth, but gnarled and
intertangled" (13.4-5). Each tree is many strands wound about one another and grown together. No face and no figure is hidden in any of them.
python3 -I tools/places/violence_wood.py <out> <samples> <places.json>     writes wood-raw.glb and lm-wood.npz
places.json comes from `node tools/places/trunks.ts`: where trunks and hedges stand, for their shade on the ground."""
import bpy, bmesh, sys, os, math, json, random
import numpy as np
from mathutils import Vector, Matrix, noise
OUT, SAMPLES, PLACES = sys.argv[1], int(sys.argv[2]), json.load(open(sys.argv[3])); pi = math.pi
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection; X, Z0, Z1, BANK = 66, -291, -393, PLACES['bank']
def mat(n, c): m = bpy.data.materials.new(n); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1); return m
BARK, GROUND = mat('bark', (.12, .115, .11)), mat('ground', (.1, .095, .09))
def n3(x, y, z, f): return noise.noise(Vector((x * f, y * f, z * f)))
def link(name, me): o = bpy.data.objects.new(name, me); col.objects.link(o); return o

def tubes(lines, sides):
    """Lines of (point, radius), as one mesh of tubes. `sides` may differ from line to line."""
    v, f = [], []
    for pts, n in zip(lines, sides):
        side = Vector((1, .13, .3)); b0 = len(v)
        for i, (p, r) in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)][0] - pts[max(0, i - 1)][0]).normalized(); side = (side - t * side.dot(t)).normalized(); b = t.cross(side)
            for s in range(n): a = s / n * 2 * pi; v.append(p + (side * math.cos(a) + b * math.sin(a)) * r)
        for i in range(len(pts) - 1):
            for s in range(n): q = (s + 1) % n; f.append((b0 + i * n + s, b0 + i * n + q, b0 + (i + 1) * n + q, b0 + (i + 1) * n + s))
        e = b0 + (len(pts) - 1) * n; f.append(tuple(range(e, e + n))); f.append(tuple(range(b0 + n - 1, b0 - 1, -1)))
    m = bpy.data.meshes.new('t'); m.from_pydata(v, [], f); return m
def walk(R, p, d, length, r0, r1, n, wild, droop=0.):
    """A line that wanders as a branch does: short straight runs, then a change of mind."""
    out = [(p.copy(), r0)]; d = d.normalized(); p = p.copy()
    for i in range(1, n + 1):
        u = i / n; d = (d + Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-.7, .7))) * wild * (1.5 if R.random() < .3 else .6) + Vector((0, 0, -droop * u))).normalized(); p += d * (length / n); out.append((p.copy(), r0 + (r1 - r0) * u ** .8))
    return out
def tree(seed, tall, strands, faces, twigs, leaves, spread=1., girth=.40, roots=True, lite=False):
    """`lite` grows the very same tree for the middle distance: fewer sides, no thorns."""
    R = random.Random(seed); thick, thin, tn, leaf = [], [], [], []; lean = Vector((R.uniform(-.16, .16), R.uniform(-.16, .16), 0)); wind = R.choice((-1, 1)) * R.uniform(.9, 1.5)
    for k in range(strands):
        a0 = k / strands * 2 * pi + R.uniform(-.2, .2); part = tall * R.uniform(.38, .72); pts = []; r = R.uniform(.13, .2) * girth / .4; reach = R.uniform(1.1, 2.3) * spread
        if roots:  # out of the ground, over it, and up
            for i in range(6): u = i / 6; a = a0 + (1 - u) * R.uniform(-.25, .25) - (1 - u) * .5; q = girth * 1.15 + reach * (1 - u) ** 1.6; pts.append((Vector((math.cos(a) * q, math.sin(a) * q, -.16 + .55 * u ** 2.2 + .1 * math.sin(u * 7 + k))), r * (.32 + .75 * u)))
        n = 13
        for i in range(n):
            u = i / (n - 1); a = a0 + wind * u * 2.1 + .18 * math.sin(u * 9 + k); q = girth * (1.02 - .42 * u + .12 * math.sin(u * 8 + seed)); h = .5 * roots + u * (part - .5 * roots); pts.append((Vector((math.cos(a) * q, math.sin(a) * q, h)) + lean * h, r * (1.08 - .38 * u)))
        a = a0 + wind * 2.1; out = Vector((math.cos(a), math.sin(a), R.uniform(.35, 1.0))); limb = walk(R, pts[-1][0], (out + (pts[-1][0] - pts[-2][0]).normalized() * .8), tall * R.uniform(.42, .62) * spread, r * .7, r * .16, 10, .42, .22); pts += limb[1:]; thick.append(pts)
        for j in range(twigs):  # second growth: crooked, thin, turned down at the ends
            i = R.randrange(2, 10); p, pr = limb[i]; d = Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-.5, .8))) + (limb[min(i + 1, 10)][0] - p).normalized() * .6; b = walk(R, p, d, tall * R.uniform(.16, .3), pr * .62, .012, 6, .5, .35); thin.append(b); tn.append(3 if lite else 4)
            for _ in range(3):
                i2 = R.randrange(1, 6); q, qr = b[i2]; c = walk(R, q, Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-.8, .5))), tall * R.uniform(.06, .13), max(.012, qr * .5), .004, 3, .5, .3); thin.append(c); tn.append(3)
                for _ in range(leaves): i3 = R.randrange(1, 4); leaf.append((c[i3][0], R.uniform(.05, .1) * (1.7 if lite else 1)))
            for _ in range(3): i2 = R.randrange(0, 6); q, qr = b[i2]; e = Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-.4, 1))).normalized(); spike = R.uniform(.1, .22); (None if lite else (thin.append([(q, .014), (q + e * spike, .001)]), tn.append(3)))
    o = link('t', tubes(thick, [9] * len(thick))); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .034 if faces > 3500 or lite else .055; dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); bpy.data.objects.remove(o)
    q = bmesh.new(); q.from_mesh(me); bmesh.ops.smooth_vert(q, verts=q.verts, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True); q.normal_update()
    for v in q.verts:  # bark: ridges that run with the winding, deep near the ground
        c = v.co; a = math.atan2(c.y, c.x) - wind * c.z / tall * 2.6; low = max(.25, 1 - c.z / tall); v.co = c + v.normal * ((.034 * noise.noise(Vector((a * 3.2, c.z * .7, seed))) + .02 * noise.noise(Vector((a * 8, c.z * 1.6, seed)))) * low * 1.7 + .012 * n3(*c, 5))
    q.to_mesh(me); q.free(); o = link('t', me); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, faces / max(1, len(me.polygons) * 2)); dg = bpy.context.evaluated_depsgraph_get(); trunk = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); bpy.data.objects.remove(o)
    leaf = leaf[::3] if lite else leaf; q = bmesh.new(); q.from_mesh(trunk); q.from_mesh(tubes(thin, tn)); at = len(q.verts)
    for p, s in leaf:
        d = Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1.2, .3))).normalized(); w = d.cross(Vector((R.random(), R.random(), 1))).normalized() * s * .3; vs = [q.verts.new(p), q.verts.new(p + d * s * .5 + w), q.verts.new(p + d * s), q.verts.new(p + d * s * .5 - w)]; q.faces.new(vs)
    bmesh.ops.triangulate(q, faces=q.faces[:]); me = bpy.data.meshes.new('tree'); q.to_mesh(me); q.free(); me.materials.append(BARK); me.shade_smooth(); print('tree', seed, len(trunk.polygons), 'all', len(me.polygons), 'leaves', len(leaf), flush=True); return me
def bramble(seed, w):
    """A thorn hedge, `w` wide and over head height: arching canes, so tangled that nobody would think of going through."""
    R = random.Random(seed); L, n = [], []
    for i in range(int(w * 11)):
        p = Vector((R.uniform(-w / 2, w / 2), R.uniform(-.55, .55), -.1)); b = walk(R, p, Vector((R.uniform(-.7, .7), R.uniform(-.3, .3), 1)), R.uniform(2.6, 5.2), R.uniform(.022, .06), .006, 8, .28, .5); b = [(Vector((q.x, max(-.95, min(.95, q.y)), max(-.1, q.z))), r) for q, r in b]; L.append(b); n.append(3)
        for _ in range(5): i2 = R.randrange(1, 8); q, r = b[i2]; e = Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-.6, 1))).normalized(); L.append([(q, .013), (q + e * R.uniform(.1, .24), .001)]); n.append(3)
        for _ in range(2): i2 = R.randrange(3, 8); L.append(walk(R, b[i2][0], Vector((R.uniform(-1, 1), R.uniform(-.4, .4), R.uniform(-.4, .6))), R.uniform(.5, 1.1), .014, .003, 4, .5, .3)); n.append(3)
    m = tubes(L, n); q = bmesh.new(); q.from_mesh(m); bmesh.ops.triangulate(q, faces=q.faces[:]); q.to_mesh(m); q.free(); m.materials.append(BARK); m.shade_smooth(); print('hedge', len(m.polygons), flush=True); return m
def litter(seed):
    R = random.Random(seed); L, n = [], []
    for _ in range(7): b = walk(R, Vector((R.uniform(-.5, .5), R.uniform(-.5, .5), .03)), Vector((R.uniform(-1, 1), R.uniform(-1, 1), .02)), R.uniform(.5, 1.3), R.uniform(.012, .03), .004, 5, .3); b = [(Vector((q.x, q.y, .02 + abs(q.z) * .35)), r) for q, r in b]; L.append(b); n.append(4); q = b[2][0]; L.append(walk(R, q, Vector((R.uniform(-1, 1), R.uniform(-1, 1), .2)), .35, .01, .002, 3, .4)); n.append(3)
    m = tubes(L, n); q = bmesh.new(); q.from_mesh(m)
    for _ in range(70): p = Vector((R.gauss(0, .5), R.gauss(0, .5), R.uniform(.01, .05))); a = R.uniform(0, 6.3); s = R.uniform(.05, .1); d = Vector((math.cos(a), math.sin(a), R.uniform(-.1, .5))) * s; w = Vector((-math.sin(a), math.cos(a), R.uniform(-.3, .3))) * s * .32; q.faces.new([q.verts.new(p), q.verts.new(p + d * .5 + w), q.verts.new(p + d), q.verts.new(p + d * .5 - w)])
    bmesh.ops.triangulate(q, faces=q.faces[:]); q.to_mesh(m); q.free(); m.materials.append(BARK); print('litter', len(m.polygons), flush=True); return m

KIND = {'mid0': tree(3, 7.0, 7, 1500, 4, 3, lite=True), 'mid1': tree(11, 6.4, 6, 1500, 5, 3, 1.1, lite=True), 'mid2': tree(29, 7.6, 8, 1600, 4, 2, .9, .44, lite=True), 'near0': tree(3, 7.0, 7, 6200, 4, 3), 'near1': tree(11, 6.4, 6, 6200, 5, 3, 1.1), 'near2': tree(29, 7.6, 8, 6600, 4, 2, .9, .44), 'far0': tree(5, 8, 5, 1100, 2, 1), 'far1': tree(17, 7, 5, 1100, 2, 1, 1.15), 'bush': tree(41, 1.7, 6, 2600, 4, 1, 1.2, .13), 'hedge0': bramble(7, 4), 'hedge1': bramble(8, 4), 'litter0': litter(1), 'litter1': litter(2)}

# ---- the ground: rises to every root, sunk where the way has been trodden, a ditch across ----
def away(x, z): return min(math.hypot(x - a, z - b) / s for a, b, s in PLACES['trunks'])
def onway(x, z):
    d = 99
    for (ax, az), (bx, bz) in zip(PLACES['way'], PLACES['way'][1:]): dx, dz = bx - ax, bz - az; u = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); d = min(d, math.hypot(x - ax - dx * u, z - az - dz * u))
    return d
def ss(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def ground(x, z):
    ditch = 1 - ss(2.75, 3.25, abs(z + 343) - .12 * n3(x, 2, z, .5)) if abs(x) < 32 else 1 - ss(2, 5, abs(z + 343)); d = away(x, z); y = .07 * n3(x, 1, z, .22) + .05 * n3(x, 5, z, .7) + .02 * n3(x, 9, z, 2.1) + .16 * math.exp(-max(0, d - .8) / .7) - .05 * (1 - ss(.4, 1.7, onway(x, z))); side = ss(26, 30, abs(x)); return BANK - 1.1 * ditch + y + side * ((abs(x) - 27) * .06 + .9 * n3(x, 3, z, .11) + .5)
nx, nz = 190, 178; v = [(-X + 2 * X * (i / nx * .5 + .5 * (4 * (i / nx - .5) ** 3 + .5)), -(Z0 + (Z1 - Z0) * j / nz)) for j in range(nz + 1) for i in range(nx + 1)]; v = [(x, y, ground(x, -y)) for x, y in v]
m = bpy.data.meshes.new('ground'); m.from_pydata(v, [], [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)]); m.materials.append(GROUND); m.shade_smooth(); GO = link('ground', m); L = m.uv_layers.new(name='UVMap')
for l in m.loops: c = m.vertices[l.vertex_index].co; L.data[l.index].uv = ((c.x + X) / (2 * X), (c.y + Z0) / (Z0 - Z1))

# ---- light: cold from above through what little gap there is; and at the far end, low, the fire of the sand ----
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; T = w.node_tree; bg = T.nodes['Background']; tc = T.nodes.new('ShaderNodeTexCoord'); sx = T.nodes.new('ShaderNodeSeparateXYZ'); ra = T.nodes.new('ShaderNodeValToRGB'); T.links.new(tc.outputs['Generated'], sx.inputs[0]); T.links.new(sx.outputs[2], ra.inputs[0]); T.links.new(ra.outputs[0], bg.inputs[0]); E = ra.color_ramp.elements
def light(k): E[0].color = (.05, .06, .07, 1) if k == 'cold' else (.6, .2, .05, 1); E[1].color = (.5, .62, .8, 1) if k == 'cold' else (0, 0, 0, 1)
sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.max_bounces = 4; sc.cycles.use_denoising = False; N = 1024; vl = bpy.context.view_layer
def only(o): [q.select_set(False) for q in sc.objects]; o.select_set(True); vl.objects.active = o
R = random.Random(2); shade = []
for i, (x, z, s) in enumerate(PLACES['trunks'] + [[(1 if i % 2 else -1) * R.uniform(28, 60), R.uniform(-391, -294), 1.2] for i in range(110)]): o = link('s', KIND[f'near{i % 3}'] if i < len(PLACES['trunks']) else KIND[f'far{i % 2}']); o.location = (x, -z, BANK); o.scale = (s, s, s); o.rotation_euler.z = R.uniform(0, 6.3); shade.append(o)
for x, z, wd in PLACES['hedges']:
    for i in range(round(wd / 3.4)): o = link('s', KIND[f'hedge{i % 2}']); o.location = (x - wd / 2 + (i + .5) * wd / round(wd / 3.4), -z, BANK); shade.append(o)
res = {}; nd = GROUND.node_tree.nodes.new('ShaderNodeTexImage'); GROUND.node_tree.nodes.active = nd
for k in ('cold', 'fire'):
    light(k); only(GO); im = bpy.data.images.new(k, N, N, float_buffer=True, is_data=True); nd.image = im; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='IMAGE_TEXTURES'); a = np.empty(N * N * 4, 'f'); im.pixels.foreach_get(a); res[k] = a.reshape(N, N, 4)[..., :3]; print('baked ground', k, np.percentile(res[k], (50, 99)), flush=True)
np.savez_compressed(f'{OUT}/lm-wood.npz', cold=res['cold'], fire=res['fire'] @ np.array([.5, .4, .1], 'f'))
for o in shade: bpy.data.objects.remove(o)
GO.location.z = -500; floor = link('floor', bpy.data.meshes.new('floor')); floor.data.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)]); floor.data.materials.append(GROUND); done = []
# Each kind stands among a few of its neighbours while its own light is worked out.
ring = [link('r', KIND['far0']) for _ in range(6)]
for i, o in enumerate(ring): a = i * pi / 3; o.location = (math.cos(a) * 6.5, math.sin(a) * 6.5, 0)
for name, me in KIND.items():
    o = link(name, me); low = name.startswith('litter'); [setattr(q, 'location', (q.location.x, q.location.y, 0 if not low else -100)) for q in ring]; vals = {}
    for k in ('cold', 'fire'):
        light(k); c = me.color_attributes.get('B') or me.color_attributes.new('B', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = c; only(o); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); a = np.empty(len(me.vertices) * 4, 'f'); me.color_attributes['B'].data.foreach_get('color', a); vals[k] = a.reshape(-1, 4)[:, :3]
    q = np.concatenate([vals['cold'], (vals['fire'] @ np.array([.5, .4, .1], 'f'))[:, None] / .5], 1); print('baked', name, np.percentile(q[:, 2], (5, 50, 95)).round(3), flush=True); me.color_attributes['B'].data.foreach_set('color', np.sqrt(np.clip(q, 0, 1)).astype('f').ravel()); o.location.z = -1000 - len(done) * 50; done.append(o)
for o in ring + [floor]: bpy.data.objects.remove(o)
for o in done + [GO]: o.location.z = 0
for q in bpy.data.materials: q.node_tree.nodes.clear()
[q.select_set(True) for q in sc.objects]; bpy.ops.export_scene.gltf(filepath=f'{OUT}/wood-raw.glb', use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT', export_yup=True, export_apply=False, export_tangents=False)
