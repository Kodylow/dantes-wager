"""Pieces for the drowned hall of the third circle, from CC0 scans (Poly Haven): casks, and heaps of rotting plenty. The level's
own boxes say where each goes (src/render/props/gluttony/scans.ts). Run: python3 -I tools/places/gluttony.py <sources> <out>
Then: npx @gltf-transform/cli weld raw.glb a.glb; npx @gltf-transform/cli meshopt a.glb public/assets/places/gluttony/pieces.glb --level high"""
import bpy, sys, glob, math, os, random
from mathutils import Vector, Matrix
import numpy as np
from PIL import Image
SRC, OUT = sys.argv[1:3]; R = random.Random(6); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection

# One picture for everything on the tables: sixteen cells, each a scan.
CELLS = ['food_apple_01', 'food_pomegranate_01', 'food_pears_asian_01', 'yellow_onion', 'sweet_potato', 'carved_wooden_plate', 'wooden_bowl_01', 'brass_goblet_01', 'metal_jug', 'brass_pot_01', 'brass_pan_01', 'wicker_basket_01', 'wooden_cutting_board', 'hamburger_buns', 'brass_goblet_02', 'food_ginger_01']
C = 512; PAD = 6
def tex(n, *keys):
    d = 'brass_goblets' if n.startswith('brass_goblet_') else n; q = sorted(glob.glob(f'{SRC}/{d}/textures/{n}*'))
    return Image.open(next(p for k in keys for p in q if k in p)).convert('RGB')
def packed(n, size):
    nor = np.asarray(tex(n, '_nor').resize((size, size), Image.LANCZOS)).copy(); nor[..., 2] = np.asarray(tex(n, '_arm', '_rough').resize((size, size), Image.LANCZOS))[..., 1]; return Image.fromarray(nor)
a = Image.new('RGB', (C * 4, C * 4)); b = Image.new('RGB', (C * 4, C * 4)); s = C - 2 * PAD
for i, n in enumerate(CELLS):
    for sheet, im in ((a, tex(n, '_diff').resize((s, s), Image.LANCZOS)), (b, packed(n, s))):
        x, y = i % 4 * C, i // 4 * C; sheet.paste(im.resize((C, C)), (x, y)); sheet.paste(im, (x + PAD, y + PAD))
a.save(f'{OUT}/feast-c.webp', quality=84, method=5); b.save(f'{OUT}/feast-n.webp', quality=86, method=5)
def pair(out, src, size, qc=84, qn=86): tex(src, '_diff').resize((size, size), Image.LANCZOS).save(f'{OUT}/{out}-c.webp', quality=qc, method=5); packed(src, size).save(f'{OUT}/{out}-n.webp', quality=qn, method=5)
pair('barrel', 'wine_barrel_01', 1024); pair('wood', 'old_planks_02', 1024); pair('linen', 'rough_linen', 1024)
# Mud keeps its height in the alpha of its colour.
# The stone the hall is made of: coursed blocks for its great walls, bare rock for single stones, strata for the living cliff.
for k, src, px in (('blocks', 'medieval_blocks_05', 1536), ('face', 'rock_face_03', 1024), ('strata', 'cliff_side', 1024)): tex(src, '_diff').resize((px, px), Image.LANCZOS).save(f'{OUT}/{k}-c.webp', quality=84, method=5); packed(src, px).save(f'{OUT}/{k}-n.webp', quality=84, method=5)
c = tex('brown_mud_03', '_diff').resize((1536, 1536), Image.LANCZOS); h = tex('brown_mud_03', '_disp').convert('L').resize((1536, 1536), Image.LANCZOS); q = np.asarray(h).astype('f'); lo, hi = np.percentile(q, (.5, 99.5)); h = Image.fromarray(np.clip((q - lo) / (hi - lo) * 255, 0, 255).astype('u1')); c.putalpha(h)
c.save(f'{OUT}/mud-c.webp', quality=84, alpha_quality=90, method=5); packed('brown_mud_03', 1536).save(f'{OUT}/mud-n.webp', quality=86, method=5)

MAT = {k: bpy.data.materials.new(k) for k in ('feast', 'barrel', 'linen')}
def load(i):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=glob.glob(f'{SRC}/{i}/*.gltf')[0]); r = {}
    for o in list(set(bpy.data.objects) - before):
        if o.type == 'MESH': o.data.transform(o.matrix_world); r[o.name] = o.data
        bpy.data.objects.remove(o)
    return r
def centre(m, foot=True):
    v = np.array([x.co for x in m.vertices]); lo, hi = v.min(0), v.max(0); m.transform(Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2] if foot else -(lo[2] + hi[2]) / 2))); return m
def thin(m, tris):
    o = bpy.data.objects.new('t', m); col.objects.link(o); n = sum(len(p.vertices) - 2 for p in m.polygons); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / n); dg = bpy.context.evaluated_depsgraph_get(); q = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); bpy.data.objects.remove(o); return q
def named(m, k):
    m.materials.clear(); m.materials.append(MAT[k]); [setattr(p, 'material_index', 0) for p in m.polygons]; m.uv_layers[0].name = 'UVMap'; [m.uv_layers.remove(l) for l in m.uv_layers[1:]]; m.shade_smooth(); return m
def cell(m, i):
    for l in m.uv_layers[0].data: u, v = l.uv[0] % 1.00001, l.uv[1] % 1.00001; l.uv = ((i % 4 + (PAD + u * s) / C) / 4, 1 - (i // 4 + (PAD + (1 - v) * s) / C) / 4)
    return m
def piece(src, name, i, tris, big, foot=True): return named(cell(thin(centre(LIB[src][name].copy(), foot), tris), i), 'feast'), big
LIB = {i: load(i) for i in ('food_apple_01', 'food_pomegranate_01', 'food_pears_asian_01', 'yellow_onion', 'sweet_potato', 'carved_wooden_plate', 'wooden_bowl_01', 'brass_goblets', 'metal_jug', 'brass_pot_01', 'brass_pan_01', 'wicker_basket_01', 'wooden_cutting_board', 'wine_barrel_01', 'hamburger_buns', 'food_ginger_01')}
# The feast was laid for giants of appetite: everything is about twice life size, which is also what lets it be read from across the hall.
apple, pom, onion, yam = [piece(k, k, i, 200, z, False) for k, i, z in (('food_apple_01', 0, 2.3), ('food_pomegranate_01', 1, 2.5), ('yellow_onion', 3, 2.4), ('sweet_potato', 4, 3.0))]
pears = [piece('food_pears_asian_01', f'food_pears_asian_01_{q}', 2, 170, 3.2, False) for q in 'ab']
LIB['hamburger_buns'] = {'hamburger_buns': max(LIB['hamburger_buns'].values(), key=lambda m: len(m.polygons))}; LIB['food_ginger_01'] = {'food_ginger_01': max(LIB['food_ginger_01'].values(), key=lambda m: len(m.polygons))}
def sized(p, big): m, _ = p; v = np.array([x.co for x in m.vertices]); return m, big / (v.max(0) - v.min(0)).max()
loaf, root = sized(piece('hamburger_buns', 'hamburger_buns', 13, 360, 1), .62), sized(piece('food_ginger_01', 'food_ginger_01', 15, 240, 1, False), .5)
plate, bowl, jug, pot, pan, basket, board = [piece(k, k, i, t, z) for k, i, t, z in (('carved_wooden_plate', 5, 500, 3.2), ('wooden_bowl_01', 6, 700, 3.0), ('metal_jug', 8, 1100, 2.1), ('brass_pot_01', 9, 900, 2.0), ('brass_pan_01', 10, 700, 2.2), ('wicker_basket_01', 11, 2600, 2.6), ('wooden_cutting_board', 12, 260, 2.8))]
cups = [piece('brass_goblets', f'brass_goblet_0{j}', c, 700, 1.7) for j, c in ((1, 7), (2, 14))]

def big_fruit(m): return len(m.vertices) < 170
def join(name, parts):
    obs = []
    for (m, z), x, y, h, yaw, tilt in parts: o = bpy.data.objects.new('p', m.copy()); o.matrix_world = Matrix.Translation((x, y, h)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(tilt, 4, 'X') @ Matrix.Scale(z, 4) @ (Matrix.Diagonal((1, 1, R.uniform(.5, .95), 1)) if big_fruit(m) else Matrix.Identity(4)); col.objects.link(o); obs.append(o)
    for o in obs: o.data.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = name; return o
def heap(kinds, n, rad, base, up):
    """Fruit dropped one at a time onto what is already there."""
    done = []; out = []
    for _ in range(n):
        k = R.choice(kinds); q = max((v.co.length for v in k[0].vertices)) * k[1] * .82; best = None
        for _ in range(14):
            a = R.uniform(0, 6.283); d = rad * math.sqrt(R.random()); x, y = d * math.cos(a), d * math.sin(a); z = base(d) + q * .8
            for (X, Y, Z, Q) in done:
                e = math.hypot(x - X, y - Y); lim = (q + Q) * .88
                if e < lim: z = max(z, Z + math.sqrt(lim * lim - e * e))
            if best is None or z < best[2]: best = (x, y, z)
        if best[2] > up: continue
        done.append((*best, q)); out.append((k, best[0], best[1], best[2], R.uniform(0, 6.3), R.uniform(0, 6.3)))
    return out
flat = lambda d: 0
P = {
 'feast-bowl': [(bowl, 0, 0, 0, .3, 0)] + heap([apple, pom, apple], 15, .3, lambda d: .06 + d * d * .7, .62) + [(cups[0], .85, .2, 0, 1, 0), (apple, -.75, .35, .1, 1, 1), (pom, -.6, -.5, .13, 2, .6)],
 'feast-board': [(board, 0, 0, 0, .2, 0)] + heap([yam, onion, root], 13, .42, lambda d: .1, .6) + [(loaf, .55, .62, .0, .5, 0), (loaf, .95, .5, .0, 2, .5), (jug, .95, -.2, 0, 2, 0), (onion, -.9, .3, .1, 0, 1)],
 'feast-basket': [(basket, 0, 0, 0, 0, 0)] + heap([pears[0], pears[1], apple], 18, .3, lambda d: .1, .62) + heap([pears[0], apple], 7, .95, flat, .16),
 'feast-spill': [(pot, .1, .1, .29, .7, 1.45), (plate, -.8, .1, .0, 0, 0)] + [(loaf, -.55, -.5, 0, 1, 0), (loaf, -.95, -.35, .02, 2.2, .3)] + heap([pom, apple, onion, yam, root, pom], 34, .74, flat, .85) + [(cups[1], .9, -.5, .13, .4, 1.5)],
 'feast-pan': [(pan, 0, 0, 0, .8, 0)] + heap([root, yam], 8, .22, lambda d: .06, .4) + [(cups[1], .7, .4, 0, 0, 0), (jug, -.7, .35, .2, 1, 1.5), (pears[1], .5, -.5, .1, 1, 1)],
}
obs = [join(k, v) for k, v in P.items()]
for o in obs[:]: q = bpy.data.objects.new(o.name + '-far', named(thin(o.data, 620), 'feast')); q.data.name = q.name; col.objects.link(q); obs.append(q)
o = join('cask', [((named(m.copy(), 'barrel'), 1), 0, 0, 0, 0, 0) for m in LIB['wine_barrel_01'].values()]); o.data = thin(o.data, 2600); o.data.shade_smooth(); obs.append(o); v = np.array([x.co for x in o.data.vertices]); o.data.transform(Matrix.Translation((0, 0, -(v[:, 2].min() + v[:, 2].max()) / 2)))
# Table linen. Each fall is a gathered sheet let down over the edge of a slab and left to find its own folds. The hem is torn away where it is drawn (`linen` in matter.ts),
# differently for each: green in the vertices is how far a point is from the sheet's two ends, a metre being all of it.
# The edge of the table runs along y, its top is z = 0, and outward is +x. One unit of the picture is half a metre.
def box(name, lo, hi):
    m = bpy.data.meshes.new(name); (a, b, c), (x, y, z) = lo, hi; m.from_pydata([(a, b, c), (x, b, c), (x, y, c), (a, y, c), (a, b, z), (x, b, z), (x, y, z), (a, y, z)], [], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); o = bpy.data.objects.new(name, m); col.objects.link(o); o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .02; o.collision.cloth_friction = 18; return o
GATHER = 1.7
def fall(name, wide, drop, seed):
    rr = np.random.default_rng(seed); step = .035; back = .55; nx, ny = round((back + drop) / step), round(wide * GATHER / step); slabs = [box('slab', (-3, -4, -.42), (.07, 4, 0)), box('foot', (-3, -4, -3), (-.36, 4, -.42))]
    ph = rr.uniform(0, 6.3, 4); ys = np.linspace(-.5, .5, ny + 1); vs = []
    for i in range(nx + 1):
        for j in range(ny + 1): y = ys[j]; w = math.sin(y * wide * 13 + ph[0] + 1.6 * math.sin(y * wide * 2.3 + ph[1])) * .6 + math.sin(y * wide * 29 + ph[2]) * .3; vs.append((-back + i * step, y * wide, .13 + .1 * w))
    m = bpy.data.meshes.new(name); m.from_pydata(vs, [], [(i * (ny + 1) + j, (i + 1) * (ny + 1) + j, (i + 1) * (ny + 1) + j + 1, i * (ny + 1) + j + 1) for i in range(nx) for j in range(ny)])
    uv = m.uv_layers.new(name='UVMap'); L = wide * GATHER
    for l in m.loops: v = l.vertex_index; uv.data[l.index].uv = ((v % (ny + 1)) / ny * L * 2, (v // (ny + 1)) * step * 2)
    o = bpy.data.objects.new(name, m); col.objects.link(o); pin = o.vertex_groups.new(name='pin'); pin.add([j for j in range((ny + 1) * 3)], 1, 'REPLACE')
    c = o.modifiers.new('cloth', 'CLOTH'); q = c.settings; q.quality = 9; q.mass = .5; q.tension_stiffness = q.compression_stiffness = 22; q.shear_stiffness = 8; q.bending_stiffness = .12; q.air_damping = 1.5; q.vertex_group_mass = 'pin'; k = c.collision_settings; k.distance_min = .012; k.use_self_collision = True; k.self_distance_min = .012; k.collision_quality = 4
    c.point_cache.frame_end = 110
    for t in range(1, 111): sc.frame_set(t)
    dg = bpy.context.evaluated_depsgraph_get(); e = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); bpy.data.objects.remove(o); [bpy.data.objects.remove(b) for b in slabs]; sc.frame_set(1)
    return e
for name, wide, drop, seed in (('cloth-a', 1.7, 1.15, 3), ('cloth-b', 2.6, 1.45, 11), ('cloth-c', 3.4, .95, 27)):
    e = fall(name, wide, drop, seed); print(name, len(e.polygons) * 2, flush=True)
    for k, n in (('', 3000), ('-far', 460)): q = bpy.data.objects.new(name + k, named(thin(e.copy(), n), 'linen')); q.data.name = q.name; col.objects.link(q); obs.append(q)
# How much sky each point sees, kept in the vertices: this is what makes a heap a heap.
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.world = bpy.data.worlds.new('w')
g = bpy.data.meshes.new('ground'); g.from_pydata([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [], [(0, 1, 2, 3)]); ground = bpy.data.objects.new('ground', g); col.objects.link(ground)
for o in obs:
    for q in obs: q.hide_render = q is not o
    ground.hide_render = o.name == 'cask' or o.name.startswith('cloth'); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    sc.world.light_settings.distance = .35 if o.name.startswith('cloth') else 1.2
    [o.data.color_attributes.remove(x) for x in o.data.color_attributes[:]]; at = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = at; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); print(o.name, len(o.data.loop_triangles) or len(o.data.polygons), flush=True)
for o in obs:
    if not o.name.startswith('cloth'): continue
    m = o.data; L = max(l.uv[0] for l in m.uv_layers[0].data) / 2; c = m.color_attributes['Color']
    for l in m.loops: q = c.data[l.vertex_index].color; u = m.uv_layers[0].data[l.index].uv[0] / 2; c.data[l.vertex_index].color = (q[0], min(1, max(0, min(u, L - u))), q[2], 1)
bpy.data.objects.remove(ground); [setattr(q, 'hide_render', False) for q in obs]; bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=f'{OUT}/raw.glb', use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT', export_yup=True, export_apply=False)
