"""Carves the hooded mourners of the sixth circle. Run: python3 -I tools/places/heresy_mourner.py <sources> <out>
Two colossi, one whole and one that has lost part of its cowl and a sleeve, each built up as a solid field of cloth, cut into courses of
block as a real colossus is, worn, laid with a scanned stone's relief, thinned, and baked: slopes, shade, and where the edges are rubbed
and the hollows hold dirt. Axes: z up, the figure faces -y; it stands five metres high and the game scales it. Needs bpy and scikit-image.
Then: npx @gltf-transform/cli weld <out>/mourners-raw.glb a.glb; npx @gltf-transform/cli meshopt a.glb public/assets/places/heresy/mourners.glb --level high; copy the two pictures beside it."""
import sys, os
import numpy as np
from scipy.ndimage import zoom, gaussian_filter, map_coordinates
from skimage.measure import marching_cubes
SRC, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); PREVIEW = 'fast' in sys.argv
VOX = .03 if PREVIEW else .0155; FULL, FAR, CELL = 5200, 700, 1024
LO, HI = np.array([-1.75, -1.75, -.12]), np.array([1.75, 1.55, 5.3]); SHAPE = np.ceil((HI - LO) / VOX).astype(int)
X, Y, Z = (np.float32(a) for a in np.meshgrid(*[LO[i] + np.arange(SHAPE[i]) * VOX for i in range(3)], indexing='ij', sparse=True)); X, Y, Z = np.broadcast_arrays(X, Y, Z)
def noise3(size, seed):
    """Smooth noise about -1..1 whose lumps are `size` metres."""
    n = np.ceil((HI - LO) / size).astype(int) + 3; g = np.random.default_rng(seed).standard_normal(n).astype('f4'); s = [np.linspace(0, (HI[i] - LO[i]) / size, SHAPE[i]) + 1 for i in range(3)]
    return map_coordinates(g, np.meshgrid(*s, indexing='ij'), order=3, mode='nearest').astype('f4') * .8
def ell(c, r): r = np.float32(r); q = np.sqrt(((X - c[0]) / r[0]) ** 2 + ((Y - c[1]) / r[1]) ** 2 + ((Z - c[2]) / r[2]) ** 2); return (q - 1) * r.min()
def limb(a, b, ra, rb): a, b = np.float32(a), np.float32(b); d = b - a; t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1] + (Z - a[2]) * d[2]) / (d @ d), 0, 1); return np.sqrt((X - a[0] - d[0] * t) ** 2 + (Y - a[1] - d[1] * t) ** 2 + (Z - a[2] - d[2] * t) ** 2) - (ra + (rb - ra) * t)
def join(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def cut(a, b, k): return -join(-a, b, k)
ease = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
crease = lambda t: 1 - np.abs(np.sin(t)) ** .75  # a fold: round on its back, sharp in its valley
def figure(seed, broken):
    big, mid, small, grit = noise3(1.1, seed), noise3(.42, seed + 1), noise3(.14, seed + 2), noise3(.05, seed + 3); th = np.arctan2(X, -Y)  # 0 in front
    # The robe: narrow under the arms, breaking and pooling at the ground; its folds fork as they fall.
    prof = lambda pts: np.interp(Z, *np.float32(pts).T); rx, ry = prof([(0, 1.5), (.25, 1.24), (.9, 1.06), (2, .93), (3, .92), (3.5, .62), (4, .4)]), prof([(0, 1.34), (.25, 1.1), (.9, .95), (2, .8), (3, .7), (3.5, .54), (4, .4)])
    fall = 1 - ease(Z, 1.6, 3.2); wander = th + .1 * big + .05 * mid + .13 * np.sin(Z * 1.3 + 3 * th)
    folds = crease(wander * 6.5) * .16 * fall + crease(wander * 13 + 1.1 + big * .8) * .065 * (.35 + fall) + np.abs(np.sin(Z * 9 + 4 * mid + np.cos(th * 5) * 2)) * .035 * (1 - ease(Z, .05, .5))
    robe = (np.hypot(X / rx, Y / ry) - 1) * np.minimum(rx, ry) * .8 + folds - .06; robe = np.maximum(robe, Z - 3.9)
    # Sleeves folded across him, each a bell of cloth hanging from the wrist.
    arms = np.full(tuple(SHAPE), 9, 'f4'); drop = crease((X + .12 * mid) * 13 + Y * 6) * .055 * (1 - ease(Z, 1.7, 2.3))
    for s in (-1, 1):
        up = limb((s * .74, .05, 3.12), (s * .98, -.28, 2.3), .33, .37); fore = limb((s * .98, -.28, 2.3), (s * .16, -.98, 2.32 + s * .07), .36, .3); bell = join(ell((s * .5, -.78, 1.92), (.4, .27, .62)), limb((s * .62, -.7, 2.2), (s * .36, -.86, 1.42), .27, .13), .1)
        bunch = crease(np.sqrt((X - s * .98) ** 2 + (Y + .28) ** 2 + (Z - 2.3) ** 2) * 10 + mid) * .055 * (1 - ease(np.abs(Z - 2.35), .3, .8))
        if broken and s > 0: bell = np.maximum(bell, 1.9 + .3 * mid - Z)
        arms = join(arms, join(join(up, fore, .1) + bunch, bell + drop, .09), .03)
    # The mantle: it lies on the shoulders, hangs in deep bows across the breast, and ends in a hem.
    mx, my = prof([(2.3, 1.2), (2.9, 1.12), (3.3, .92), (3.65, .58), (4, .42), (4.4, .3)]), prof([(2.3, .98), (2.9, .88), (3.3, .74), (3.65, .56), (4, .46), (4.4, .3)])
    hem = 2.56 + .22 * np.cos(th * 2) + .05 * np.sin(th * 9 + big) + .28 * ease(-Y, .1, .9); front = ease(-Y, -.1, .45); bow = Z - .5 * X * X - .04 * mid
    mantle = (np.hypot(X / mx, Y / my) - 1) * np.minimum(mx, my) * .8 + crease(bow * 12.5) * .085 * front + crease(th * 9 + big * .5) * .06 * (1 - front); mantle = np.maximum(np.maximum(mantle, (hem - Z) * .8), Z - 4)
    # The cowl, bowed, heavy, with nothing in it.
    peak = ell((0, .14, 4.5), (.46, .62, .56)); hood = join(join(ell((0, -.3, 4.3), (.66, .72, .82)), peak, .25), limb((0, .12, 3.7), (0, -.1, 4.1), .62, .58), .15); mouth = np.sqrt((X / (.24 - .11 * ease(Z, 4.1, 4.85))) ** 2 + ((Z - 4.2 + .22 * (Y + .8)) / .55) ** 2)
    hood = hood + crease(mouth * 5.2 + mid * .35) * .055 * ease(-Y, -.2, .55) + crease(Z * 8 + Y * 5 + mid) * .035 * ease(Y, -.2, .3)
    hollow = np.maximum((mouth - 1) * .3, np.maximum(Y + .1 + .3 * mouth ** 2, -Y - 2)); solid = join(join(robe, arms, .05), mantle, .035); solid = join(solid, hood, .06)
    solid = cut(solid, hollow, .05); solid = np.maximum(solid, -(Z + .1))
    if broken:  # a slab of the cowl has slid off, along a crack
        solid = np.maximum(solid, (X * .72 + (Z - 4.38) * .69) - .1 + .07 * mid + .025 * small)
    # Courses of block, each laid a little true and a little not.
    course = np.float32([0, .5, .96, 1.47, 1.9, 2.4, 2.83, 3.3, 3.72, 4.2, 4.62, 5.4]); c = np.clip(np.searchsorted(course, Z + .012 * mid) - 1, 0, 10); r = np.random.default_rng(seed + 9); rad = np.hypot(X, Y).clip(.2); count = np.float32([13, 12, 11, 10, 10, 11, 10, 8, 6, 5, 4])[c]; start = np.float32(r.random(11))[c]
    slot = (th / (2 * np.pi) + .5) * count + start; b = np.floor(slot).astype(int) % count.astype(int); out = np.float32(r.normal(0, .009, (11, 16)))[c, b]; lost = np.float32(r.random((11, 16)) < (.07 if broken else .035))[c, b]
    seam = np.minimum(np.minimum(np.abs(Z + .012 * mid - course[c]), np.abs(course[np.minimum(c + 1, 11)] - Z - .012 * mid)), np.minimum(slot % 1, 1 - slot % 1) * 2 * np.pi * rad / count)
    skin = seam + .012 * small; solid = solid + .035 * np.exp(-(np.clip(skin, 0, 1) / .016) ** 2) + .02 * np.exp(-(np.clip(skin, 0, 1) / .06) ** 2) * np.clip(mid + .4, 0, 1) + out + lost * (.07 + .04 * small)
    # Weather: rain has softened the tops, and the frost has scaled the face.
    solid = solid + .013 * np.clip(small + .3 * mid - .35, 0, 1) + .014 * np.clip(mid - .3, 0, 1) + .004 * grit
    v, f, _, _ = marching_cubes(solid.astype('f4'), 0, allow_degenerate=False); wide = gaussian_filter(solid.astype('f4'), .055 / VOX); hollowness = map_coordinates(wide, v.T, order=1); fine = map_coordinates(gaussian_filter(solid.astype('f4'), .02 / VOX), v.T, order=1); block = map_coordinates(out, v.T, order=0) / .009
    return v * VOX + LO, f, hollowness, fine, block

import bpy
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection; sc.render.engine = 'CYCLES'; vl = bpy.context.view_layer; sc.cycles.use_denoising = False
d = f'{SRC}/cracked_concrete/textures'; h = bpy.data.images.load(f'{d}/' + next(f for f in os.listdir(d) if '_disp' in f)); N = h.size[0]; a = np.empty(N * N * h.channels, 'f'); h.pixels.foreach_get(a); RELIEF = a.reshape(N, N, -1)[..., 0]; RELIEF -= RELIEF.mean()
sample = lambda u, v, s: RELIEF[(v / s * N).astype(int) % N, (u / s * N).astype(int) % N]
def only(*os_): bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; vl.objects.active = os_[-1]
def mat(name, wear=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    if wear: nt = m.node_tree; at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'wear'; em = nt.nodes.new('ShaderNodeEmission'); nt.links.new(at.outputs['Color'], em.inputs[0]); nt.links.new(em.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0])
    return m
def bake(low, heavy, kind):
    im = bpy.data.images.new(kind, CELL, CELL, float_buffer=True, is_data=True); nt = low.data.materials[0].node_tree; nd = nt.nodes.new('ShaderNodeTexImage'); nd.image = im; nt.nodes.active = nd; nd.select = True; sc.cycles.samples = 96 if kind == 'AO' else 4
    if kind == 'AO': only(low); bpy.ops.object.bake(type='AO', margin=8)
    else: only(heavy, low); bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=.1, max_ray_distance=.25, margin=8, **({'normal_space': 'OBJECT'} if kind == 'NORMAL' else {}))
    a = np.empty(CELL * CELL * 4, 'f'); im.pixels.foreach_get(a); nt.nodes.remove(nd); return a.reshape(CELL, CELL, 4)
sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = 1.6
for i, (seed, broken) in enumerate(((4, False), (31, True))):
    P, F, hollow, fine, block = figure(seed, broken); me = bpy.data.meshes.new('h'); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype('f4').ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype('i4').ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype='i4')); me.update(calc_edges=True)
    heavy = bpy.data.objects.new('heavy', me); col.objects.link(heavy); n = len(me.vertices); nr = np.empty(n * 3, 'f'); me.vertices.foreach_get('normal', nr); nr = nr.reshape(-1, 3); w = np.abs(nr) ** 4; w /= w.sum(1, keepdims=True).clip(1e-6); q = P + seed; rel = sample(q[:, 1], q[:, 2], 1.7) * w[:, 0] + sample(q[:, 0], q[:, 2], 1.7) * w[:, 1] + sample(q[:, 0], q[:, 1], 1.7) * w[:, 2]
    me.vertices.foreach_set('co', (P + nr * rel[:, None] * .05).astype('f4').ravel()); me.update()
    # Positive where stone is missing round the point (a rubbed edge), negative in a hollow.
    c = np.stack([np.clip(.5 + hollow / .05, 0, 1), np.clip(.5 + fine / .016, 0, 1), np.clip(.5 + block * .2, 0, 1), np.ones(n)], 1); at = me.color_attributes.new('wear', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', c.astype('f4').ravel()); me.materials.append(mat('w', True)); me.shade_smooth()
    comps = len(F); low = heavy.copy(); low.data = me.copy(); col.objects.link(low); low.name = f'mourner{i}'; m = low.modifiers.new('d', 'DECIMATE'); m.ratio = FULL / comps; only(low); bpy.ops.object.modifier_apply(modifier='d')
    while low.data.color_attributes: low.data.color_attributes.remove(low.data.color_attributes[0])
    low.data.materials.clear(); low.data.materials.append(mat('l')); low.data.uv_layers.new(name='UVMap'); only(low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.004, area_weight=.4, correct_aspect=True); bpy.ops.object.mode_set(mode='OBJECT')
    nor, wear = bake(low, heavy, 'NORMAL'), bake(low, heavy, 'EMIT'); heavy.hide_render = True; ao = bake(low, heavy, 'AO'); np.savez_compressed(f'{OUT}/m{i}.npz', nor=nor[..., :3].astype('f2'), wear=wear[..., :3].astype('f2'), ao=ao[..., 0].astype('f2')); print('mourner', i, comps, '->', len(low.data.polygons), flush=True)
    if 'look' in sys.argv:  # a clay picture of the heavy one
        heavy.hide_render = False; low.hide_render = True; heavy.data.materials.clear(); heavy.data.materials.append(mat('clay')); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); col.objects.link(cam); cam.location = (3.2, -9, 1.7); cam.rotation_euler = (Vector((0, 0, 2.6)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.camera = cam; sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 4; sun.rotation_euler = (.7, -.75, .1); col.objects.link(sun); sc.cycles.samples = 24; sc.render.resolution_x, sc.render.resolution_y = 560, 760; sc.render.filepath = f'{OUT}/look{i}.png'; bpy.ops.render.render(write_still=True); bpy.data.objects.remove(sun)
    bpy.data.objects.remove(heavy); low.hide_render = True
    for l in low.data.uv_layers[0].data: l.uv = ((l.uv[0] + i) / 2, l.uv[1])
    far = low.copy(); far.data = low.data.copy(); col.objects.link(far); far.name = f'afar{i}'; m = far.modifiers.new('d', 'DECIMATE'); m.ratio = FAR / FULL; only(far); bpy.ops.object.modifier_apply(modifier='d'); far.hide_render = True
only(*[o for o in sc.objects if o.type == 'MESH']); bpy.ops.export_scene.gltf(filepath=f'{OUT}/mourners-raw.glb', use_selection=True, export_materials='NONE', export_yup=True, export_normals=True, export_texcoords=True)
from PIL import Image
T = [np.load(f'{OUT}/m{i}.npz') for i in range(2)]; dither = np.random.default_rng(1)
for name, q, a in (('mourners-n', 90, np.concatenate([t['nor'] for t in T], 1)), ('mourners-l', 86, np.concatenate([np.dstack([t['ao'], t['wear'][..., 0], t['wear'][..., 1]]) for t in T], 1))):
    Image.fromarray(np.clip(a.astype('f') * 255 + dither.random(a.shape), 0, 255).astype('u1')[::-1]).save(f'{OUT}/{name}.webp', quality=q, method=6); print(name, os.path.getsize(f'{OUT}/{name}.webp') // 1000, 'KB')
