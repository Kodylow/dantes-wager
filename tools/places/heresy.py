"""Carves the open tombs of the sixth circle in Blender. Run: python3 -I tools/places/heresy.py <sources> <out> [only]
Each tomb is cut as a heavy mesh with the relief of a scanned stone, then thinned, and the carving, the shade and the light of the
fire inside it are baked onto the thin one. Blender axes: x across, y along the tomb, z up; the game's plain stands at z = 0."""
import bpy, sys, math, os
import numpy as np
from mathutils import Vector, Matrix, Euler, noise
SRC, OUT = sys.argv[1:3]; ONLY = [int(i) for i in sys.argv[3].split(',')] if len(sys.argv) > 3 else range(6); os.makedirs(OUT, exist_ok=True)
CELL, COLS, FULL, FAR = 1024, 3, 3400, 300; GROUND = 14  # metres of ground, whose light is baked with each tomb
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection; sc.render.engine = 'CYCLES'; vl = bpy.context.view_layer
W, L, H, T = 2.4, 4.6, 1.9, .34  # the trough, and the thickness of its walls
h = bpy.data.images.load(f'{SRC}/cracked_concrete/textures/' + next(f for f in os.listdir(f'{SRC}/cracked_concrete/textures') if '_disp' in f)); N = h.size[0]; a = np.empty(N * N * h.channels, 'f'); h.pixels.foreach_get(a); RELIEF = a.reshape(N, N, -1)[..., 0]; RELIEF = RELIEF - RELIEF.mean()
def sample(u, v, size): return RELIEF[(v / size * N).astype(int) % N, (u / size * N).astype(int) % N]
def cube(x, y, z, w, d, hh, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.data.transform(Matrix.Translation((x, y, z + hh / 2)) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((w, d, hh, 1))); return o
def prism(x, y, z, w, d, hh):
    m = bpy.data.meshes.new('p'); m.from_pydata([(-w/2, -d/2, 0), (w/2, -d/2, 0), (0, -d/2, hh), (-w/2, d/2, 0), (w/2, d/2, 0), (0, d/2, hh)], [], [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (0, 2, 5, 3)]); o = bpy.data.objects.new('p', m); o.location = (x, y, z); col.objects.link(o); m.transform(Matrix.Translation(o.location)); o.location = (0, 0, 0); return o
def only(*os):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os]; vl.objects.active = os[-1]
def bite(o, c, r, seed):
    """Breaks a piece out: cuts with a rough ball."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1, location=(0, 0, 0)); b = bpy.context.object
    for v in b.data.vertices: q = v.co * 1.6 + Vector((seed, 0, 0)); v.co *= 1 + .34 * noise.noise(q) + .16 * noise.noise(q * 2.7); v.co = Vector((v.co.x * r[0] + c[0], v.co.y * r[1] + c[1], v.co.z * r[2] + c[2]))
    m = o.modifiers.new('b', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = b; m.solver = 'EXACT'; only(o); bpy.ops.object.modifier_apply(modifier='b'); bpy.data.objects.remove(b)
def stone(parts, seed, carve=None, voxel=.034, wear=1.0, cuts=()):
    """Fuses parts into one stone, wears its edges, lays the scan's relief on it, then carves."""
    only(*parts); bpy.ops.object.join() if len(parts) > 1 else None; o = bpy.context.object; m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; bpy.ops.object.modifier_apply(modifier='r')
    for c, r in cuts: bite(o, c, r, seed + c[1])
    if cuts: m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; only(o); bpy.ops.object.modifier_apply(modifier='r')
    me = o.data; n = len(me.vertices); P = np.empty(n * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); E = np.empty(len(me.edges) * 2, 'i'); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
    if carve is not None:
        nr = np.empty(n * 3); me.vertices.foreach_get('normal', nr); P = P - nr.reshape(-1, 3) * carve(P, nr.reshape(-1, 3))[:, None]
    # Worn edges: relax, a little everywhere and more where the noise says the stone was soft.
    soft = np.array([noise.noise(Vector(p * .9 + seed)) for p in P]); k = np.clip(.35 + soft * 1.2, .08, .9)[:, None] * .8 * wear; deg = np.bincount(E.ravel(), minlength=n)[:, None]
    for _ in range(4): S = np.zeros_like(P); np.add.at(S, E[:, 0], P[E[:, 1]]); np.add.at(S, E[:, 1], P[E[:, 0]]); P = P + (S / np.maximum(deg, 1) - P) * k
    me.vertices.foreach_set('co', P.ravel()); me.update(); nr = np.empty(n * 3); me.vertices.foreach_get('normal', nr); nr = nr.reshape(-1, 3); w = np.abs(nr) ** 4; w /= w.sum(1, keepdims=True); q = P + seed * 3.7
    r = sample(q[:, 1], q[:, 2], 2.4) * w[:, 0] + sample(q[:, 0], q[:, 2], 2.4) * w[:, 1] + sample(q[:, 0], q[:, 1], 2.4) * w[:, 2]
    big = np.array([noise.noise(Vector(p * 1.7 + seed)) + .5 * noise.noise(Vector(p * 4.3 + seed)) for p in P]); me.vertices.foreach_set('co', (P + nr * (r * .19 + big * .045)[:, None]).ravel()); me.update(); return o
def move(o, m): o.data.transform(m); o.data.update(); return o
def turn(o, at, axis, a, by=(0, 0, 0)): return move(o, Matrix.Translation(Vector(at) + Vector(by)) @ Matrix.Rotation(a, 4, axis) @ Matrix.Translation(-Vector(at)))

# ---- carving: how deep the chisel went, by place ----
def side(P, n): return np.where(np.abs(n[:, 0]) > .7, P[:, 1], P[:, 0]), np.where(np.abs(n[:, 0]) > .7, L / 2, W / 2), (np.abs(n[:, 2]) < .5) & ((np.abs(P[:, 0]) > W / 2 - .12) | (np.abs(P[:, 1]) > L / 2 - .12))
def field(u, half, z, lo=.34, hi=1.62, m=.2): return np.clip(np.minimum(np.minimum(half - m - np.abs(u), z - lo), hi - z) / .03, 0, 1)
def strigil(P, n): u, half, on = side(P, n); z = P[:, 2]; f = field(u, half, z); s = np.abs(u) - .09 * np.sin((z - .34) / 1.28 * 2 * np.pi); return on * f * (.03 + .05 * np.sqrt(np.clip(1 - (((s / .17) % 1) * 2 - 1) ** 2, 0, 1)))
def arcade(P, n):  # a row of blind arches with a hooded figure worn almost away in each
    u, half, on = side(P, n); z = P[:, 2]; k = 2 * half / np.round(2 * half / .74); c = ((u + half) % k) - k / 2; r = k * .36; arch = np.where(z < 1.2, np.abs(c) < r, c ** 2 + (z - 1.2) ** 2 < r * r) & (z > .42); body = np.clip(1 - (c / (.17 + .05 * (1.1 - z))) ** 2, 0, 1) * (z < 1.12) + np.clip(1 - (c ** 2 + (z - 1.2) ** 2) / .017, 0, 1) * (z >= 1.05); return on * (half - np.abs(u) > .06) * arch * (.12 - .085 * np.sqrt(np.clip(body, 0, 1)))
def panel(P, n):  # a sunk panel, and a cross in a ring standing up from it
    u, half, on = side(P, n); z = P[:, 2] - .98; f = field(u, half, P[:, 2]); q = np.hypot(u, z); up = ((np.abs(q - .44) < .05) | ((np.abs(u) < .05) | (np.abs(z) < .05)) & (q < .44)); return on * f * .075 * (1 - up)
def rough(P, n): return np.zeros(len(P))
def chips(seed, n, w, d, z, big):
    """Pieces struck off along the rim of something w by d at height z."""
    r = np.random.default_rng(seed); out = []
    for _ in range(n): t = r.random() * 2 - 1; s = r.choice([-1, 1]); q = big * (.35 + r.random() * .75); out.append((((s * w / 2, t * d / 2, z) if r.random() < .65 else (t * w / 2, s * d / 2, z)), (q * (.7 + r.random() * .6), q * (.7 + r.random() * .9), q * (.6 + r.random() * .6))))
    return out
def trough(seed, carve, cuts=(), wear=1.0):
    cuts = [*cuts, *chips(seed, 5, W + .1, L + .1, H, .34), *chips(seed + 50, 3, W + .5, L + .5, .16, .3)]
    return stone([cube(0, 0, -2.4, W - .1, L - .1, 2.6), cube(0, 0, -.5, W + .5, L + .5, .68), cube(-W/2 + T/2, 0, 0, T, L, H), cube(W/2 - T/2, 0, 0, T, L, H), cube(0, -L/2 + T/2, 0, W, T, H), cube(0, L/2 - T/2, 0, W, T, H), cube(0, 0, H - .22, .01, .01, .01), *(cube(x, y, H - .2, w, d, .24) for x, y, w, d in ((-W/2 + T/2, 0, T + .16, L + .16), (W/2 - T/2, 0, T + .16, L + .16), (0, -L/2 + T/2, W + .16, T + .16), (0, L/2 - T/2, W + .16, T + .16)))], seed, carve, wear=wear, cuts=cuts)
def lid(seed, gable=True, cuts=(), wear=1.0):
    cuts = [*cuts, *chips(seed, 6, W + .36, L + .36, .16, .36)]
    p = [cube(0, 0, 0, W + .36, L + .36, .3)]
    if gable: p += [prism(0, 0, .28, W + .3, L + .3, .62)] + [cube(x * (W/2), y * (L/2), .2, .42, .42, .62) for x in (-1, 1) for y in (-1, 1)]
    else: p += [cube(0, 0, .28, W - .1, L - .1, .1)]
    return stone(p, seed, None if gable else lambda P, n: .06 * (n[:, 2] > .7) * ((np.abs(np.hypot(P[:, 0], P[:, 1] - .9) - .55) < .07) | (np.abs(P[:, 0]) < .08) & (np.abs(P[:, 1] + .2) < 1.7)), cuts=cuts, wear=wear)
def tomb(i):
    if i == 0: return [trough(1, strigil), turn(move(lid(2), Matrix.Translation((0, 0, H + .05))), (-W/2, 0, H), 'Y', -.5, (.05, 0, .02))]
    if i == 1: return [trough(3, arcade), turn(turn(move(lid(4, False), Matrix.Translation((0, 0, H + .03))), (0, 0, H), 'Z', .36), (0, 0, H), 'Y', .1, (.75, -.55, .06))]
    if i == 2: return [trough(5, panel, [((W/2, L/2, H), (.6, .8, .7))]), turn(move(lid(6), Matrix.Translation((W/2 + 1.55, .5, .1))), (W/2 + 1.55, .5, .1), 'Y', -1.12, (.1, 0, .1))]
    if i == 3: return [trough(7, strigil, [((-W/2, -1.2, H), (.5, .9, .5))]), turn(move(lid(8, False, [((.9, L/2, .2), (1.3, 1.1, 1))]), Matrix.Translation((0, 0, 0))), (0, 0, 0), 'X', 1.45, (0, L/2 + .42, H + .25))]
    if i == 4:
        a = lid(9, True, [((0, -L/2 - .3, .3), (3, 2.7, 1.6))]); b = lid(10, True, [((0, L/2 + .1, .3), (3, 2.5, 1.6))]); move(a, Matrix.Translation((0, 0, H + .02))); turn(a, (0, L/2, H), 'X', .2); turn(a, (0, 0, H), 'Y', .16, (.1, .15, -.25)); move(b, Matrix.Translation((0, 0, 1.1))); turn(b, (0, -L/2, 1.1), 'X', .3); turn(b, (0, -1, 1), 'Y', .62, (.95, -.1, -.35)); return [trough(11, arcade, [((W/2 + .1, -.7, 1.5), (.9, 1.5, 1.15))]), a, b]
    return [trough(12, rough, [((-W/2, 1.3, H + .1), (.7, 1.3, .8)), ((W/2, -L/2, H), (.9, .7, 1.1)), ((.2, L/2, H + .1), (.7, .6, .45))], wear=1.5), *(turn(stone([cube(0, 0, 0, w, d, q)], 20 + j, wear=1.3), (0, 0, 0), 'Z', a, (x, y, .02)) for j, (x, y, w, d, q, a) in enumerate(((-2.0, 1.2, .9, .6, .4, .5), (-1.9, 2.3, .5, .4, .34, 1.2), (1.9, -2.2, .7, .5, .5, .2))))]

def bake_to(low, kind, size, samples, extra=None):
    im = bpy.data.images.new(kind, size, size, float_buffer=True, is_data=True); m = low.data.materials[0]; nt = m.node_tree; nd = nt.nodes.new('ShaderNodeTexImage'); nd.image = im; nt.nodes.active = nd; nd.select = True; sc.cycles.samples = samples
    if kind == 'NORMAL': only(extra, low); bpy.ops.object.bake(type='NORMAL', normal_space='OBJECT', use_selected_to_active=True, cage_extrusion=.09, max_ray_distance=.2, margin=8)
    elif kind == 'AO': only(low); bpy.ops.object.bake(type='AO', margin=8)
    else: only(low); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=8)
    a = np.empty(size * size * 4, 'f'); im.pixels.foreach_get(a); nt.nodes.remove(nd); bpy.data.images.remove(im); return a.reshape(size, size, 4)
def mat(name, alb=.5, emit=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (alb,) * 3 + (1,)
    if emit: b.inputs['Emission Color'].default_value = (1, 1, 1, 1); b.inputs['Emission Strength'].default_value = emit
    return m
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0; w.light_settings.distance = 2.2; sc.cycles.max_bounces = 5; sc.cycles.use_denoising = False
for i in ONLY:
    parts = tomb(i); only(*parts); bpy.ops.object.join(); heavy = bpy.context.object; heavy.data.materials.clear(); heavy.data.materials.append(mat('s')); heavy.data.shade_smooth()
    low = heavy.copy(); low.data = heavy.data.copy(); col.objects.link(low); low.name = f'tomb{i}'; m = low.modifiers.new('d', 'DECIMATE'); m.ratio = FULL / (len(low.data.polygons) * 2); only(low); bpy.ops.object.modifier_apply(modifier='d')
    # The buried foot is not carried along.
    import bmesh; b = bmesh.new(); b.from_mesh(low.data); bmesh.ops.triangulate(b, faces=b.faces[:]); bmesh.ops.delete(b, geom=[f for f in b.faces if f.normal.z < -.8 and f.calc_center_median().z < -2.2], context='FACES'); b.to_mesh(low.data); b.free(); low.data.shade_smooth()
    [low.data.uv_layers.remove(u) for u in low.data.uv_layers[:]]; low.data.uv_layers.new(name='UVMap'); only(low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.1, island_margin=.004, area_weight=.4, correct_aspect=True); bpy.ops.object.mode_set(mode='OBJECT')
    nor = bake_to(low, 'NORMAL', CELL, 4, heavy); heavy.hide_render = True
    bed = cube(0, 0, .78, W - T * 2 + .1, L - T * 2 + .1, .05); bed.data.materials.append(mat('fire', .1, 9)); ground = cube(0, 0, -.6, 30, 30, .6); ground.data.materials.append(mat('g', .3))
    fire = bake_to(low, 'FIRE', CELL, 160); bpy.ops.mesh.primitive_plane_add(size=GROUND, location=(0, 0, .02)); ash = bpy.context.object; ash.data.materials.append(mat('a', .3)); spill = bake_to(ash, 'FIRE', 192, 256); bpy.data.objects.remove(bed); ao = bake_to(low, 'AO', CELL, 96); shut = bake_to(ash, 'AO', 192, 128); bpy.data.objects.remove(ash); bpy.data.objects.remove(ground); bpy.data.objects.remove(heavy)
    np.savez_compressed(f'{OUT}/t{i}.npz', nor=nor[..., :3].astype('f2'), ao=ao[..., 0].astype('f2'), fire=fire[..., 0].astype('f2'), spill=spill[..., 0].astype('f2'), shut=shut[..., 0].astype('f2')); print('tomb', i, len(low.data.polygons), 'fire', float(np.percentile(fire[..., 0], 99)), float(fire[..., 0].mean()), flush=True)
    uv = low.data.uv_layers[0].data; c, r = i % COLS, i // COLS
    for l in uv: l.uv = ((l.uv[0] + c) / COLS, (l.uv[1] + r) / 2)
    far = low.copy(); far.data = low.data.copy(); col.objects.link(far); far.name = f'far{i}'; m = far.modifiers.new('d', 'DECIMATE'); m.ratio = FAR / len(low.data.polygons); only(far); bpy.ops.object.modifier_apply(modifier='d'); low.hide_render = far.hide_render = True  # the next stone is lit alone
    bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/tombs.blend') if i == ONLY[-1] else None
only(*[o for o in sc.objects if o.type == 'MESH']); bpy.ops.export_scene.gltf(filepath=f'{OUT}/tombs-raw.glb', use_selection=True, export_materials='NONE', export_yup=True, export_normals=True, export_texcoords=True)
