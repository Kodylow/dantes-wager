"""What lies and grows on the floor of the Dark Wood: loose fallen leaves with their own curl, tufts of grass, small weeds, all from CC0 scans (ambientCG LeafSet030 and LeafSet012, Poly Haven).
Run: python3 -I tools/places/under.py <sources> <out> public/assets/places/wood . Then: npx @gltf-transform/cli meshopt <out>/under-raw.glb public/assets/places/wood/under.glb --level high
Blender axes: z up, one unit a metre. Vertex colour: r shadow from what lies about (root), g one number for each leaf, so that no two are the same brown."""
import sys, glob, os, math, random
import numpy as np, bpy
from mathutils import Vector, Matrix, Euler, noise
from PIL import Image
SRC, OUT, PUB = sys.argv[1:4]; os.makedirs(OUT, exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection; vl = bpy.context.view_layer
def only(o): [q.select_set(False) for q in sc.objects]; o.select_set(True); vl.objects.active = o
def shade(o, own, reach):
    only(o); me = o.data; hid = [q for q in sc.objects if q != o]; [setattr(q, 'hide_render', True) for q in hid]
    gm = bpy.data.meshes.new('g'); gm.from_pydata([(-3, -3, -.004), (3, -3, -.004), (3, 3, -.004), (-3, 3, -.004)], [], [(0, 1, 2, 3)]); g = bpy.data.objects.new('g', gm); col.objects.link(g)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = reach
    c = me.color_attributes.new('B', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = c; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); a = np.empty(len(me.vertices) * 4, 'f'); c.data.foreach_get('color', a); a = np.sqrt(np.clip(a.reshape(-1, 4)[:, 0], 0, 1)); one = np.ones(len(a))
    c.data.foreach_set('color', np.stack([a, own if own is not None else one, one, one], 1).astype('f').ravel()); bpy.data.objects.remove(g); [setattr(q, 'hide_render', False) for q in hid]
# Middle, half length and half width of each leaf in the picture (0 to 1, from the top left), tip towards -x.
def leaves(path):
    a = np.asarray(Image.open(path).convert('L').resize((512, 512))) > 90; from collections import deque; seen = np.zeros_like(a); out = []
    for y in range(0, 512, 4):
        for x in range(0, 512, 4):
            if not a[y, x] or seen[y, x]: continue
            q = deque([(y, x)]); seen[y, x] = 1; lo = [y, x]; hi = [y, x]; n = 0
            while q:
                i, j = q.popleft(); n += 1; lo = [min(lo[0], i), min(lo[1], j)]; hi = [max(hi[0], i), max(hi[1], j)]
                for u, v in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
                    if 0 <= u < 512 and 0 <= v < 512 and a[u, v] and not seen[u, v]: seen[u, v] = 1; q.append((u, v))
            if n > 900: out.append(((lo[1] - 3) / 512, (lo[0] - 3) / 512, (hi[1] + 3) / 512, (hi[0] + 3) / 512))
    return out
pic = lambda n, k: glob.glob(f'{SRC}/{n}/*{k}.png')[0]
SETS = [('LeafSet030', 0), ('LeafSet012', .5)]; BOX = [(x0 / 2 + o, y0, x1 / 2 + o, y1) for n, o in SETS for x0, y0, x1, y1 in leaves(pic(n, 'Opacity'))]; print(len(BOX), 'leaves')
def clump(name, seed, n, r, nu, nv, big=1.0):
    R = random.Random(seed); v, f, uv, own = [], [], [], []
    for i in range(n):
        x0, y0, x1, y1 = R.choice(BOX); L = R.uniform(.05, .085) * big; W = L * (y1 - y0) / ((x1 - x0) * 2); a = R.uniform(0, 6.283); d = r * math.sqrt(R.random()); stand = R.random() < .16
        rot = Euler((R.gauss(0, .9 if stand else .24), R.gauss(0, .8 if stand else .2), a)).to_matrix(); curl, fold, twist = R.uniform(-.2, 1.5), R.uniform(0, 1.1), R.uniform(-.6, .6); at = Vector((d * math.cos(R.uniform(0, 6.283)), 0, 0)); g = R.uniform(0, 6.283); at = Vector((d * math.cos(g), d * math.sin(g), 0)); k = R.random(); o = len(v); P = []
        for q in range(nv + 1):
            for p in range(nu + 1):
                s, t = p / nu * 2 - 1, q / nv * 2 - 1; z = L * (curl * .3 * s * s + fold * .35 * abs(t) * W / L * 1.6 + twist * .25 * s * t); P.append(rot @ Vector((L * s, W * t, z))); uv.append((x0 + (x1 - x0) * (s + 1) / 2, 1 - (y0 + (y1 - y0) * (1 - t) / 2))); own.append(k)
        low = min(p.z for p in P); lift = R.random() ** 2 * .035 * (1 - d / r * .6); v += [p + at + Vector((0, 0, lift - low * .8)) for p in P]
        for q in range(nv):
            for p in range(nu): b = o + q * (nu + 1) + p; f.append((b, b + 1, b + nu + 2, b + nu + 1))
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); l = me.uv_layers.new(name='UVMap'); li = np.empty(len(me.loops), 'i'); me.loops.foreach_get('vertex_index', li); l.data.foreach_set('uv', np.array(uv, 'f')[li].ravel()); me.update(); o = bpy.data.objects.new(name, me); col.objects.link(o); shade(o, np.array(own), .12); me.shade_smooth(); me.materials.append(bpy.data.materials.get('leaf') or bpy.data.materials.new('leaf')); m = o.modifiers.new('m', 'TRIANGULATE'); only(o); bpy.ops.object.modifier_apply(modifier='m'); print(name, len(me.polygons))
for i in range(3): clump(f'fall{i}-near', 7 + i, 64, .55, 3, 2)
for i in range(3): clump(f'fall{i}-far', 7 + i, 30, .55, 2, 1, 1.35)
def take(src, names, mat, s):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{src}/{src}.gltf')
    for o in sorted(set(bpy.data.objects) - before, key=lambda o: o.name):
        k = o.name.split('.')[0]
        if o.type != 'MESH' or k not in names: bpy.data.objects.remove(o); continue
        o.parent = None; o.data.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4); P = np.empty(len(o.data.vertices) * 3, 'f'); o.data.vertices.foreach_get('co', P); P = P.reshape(-1, 3); lo, hi = P.min(0), P.max(0); o.data.transform(Matrix.Scale(s, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
        o.name = o.data.name = names[k]; [o.data.uv_layers.remove(o.data.uv_layers[l]) for l in [l.name for l in o.data.uv_layers][1:]]; o.data.uv_layers[0].name = 'UVMap'; [o.data.color_attributes.remove(c) for c in o.data.color_attributes[:]]; shade(o, None, .3); o.data.materials.clear(); o.data.materials.append(bpy.data.materials.get(mat) or bpy.data.materials.new(mat)); print(o.name, len(o.data.polygons))
take('grass_medium_02', {'grass_medium_02_a': 'grass0', 'grass_medium_02_c': 'grass1', 'grass_medium_02_b': 'grass2'}, 'grass', 1.5)
take('weed_plant_02', {'weed_plant_02_a_LOD0': 'sprout0', 'weed_plant_02_b_LOD0': 'sprout1', 'weed_plant_02_d_LOD0': 'sprout2'}, 'sprout', 1.5)
[q.select_set(q.type == 'MESH') for q in sc.objects]; bpy.ops.export_scene.gltf(filepath=f'{OUT}/under-raw.glb', use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_yup=True)

# ---- pictures: colour with the cut-out in alpha; two slopes of the normal, roughness, and nothing else ----
def grey(p, n): a = np.asarray(Image.open(p)).astype('f'); a = a[..., 0] if a.ndim > 2 else a; a = a / (257 if a.max() > 255 else 1); return Image.fromarray(a.clip(0, 255).astype('u1')).resize((n, n), Image.LANCZOS)
def bleed(c, a):
    """What is cut away takes the colour of what stands beside it, so that no pale rim shows when it is seen small."""
    c = np.asarray(c, 'f').copy(); k = (np.asarray(a) > 128).astype('f'); acc = c * k[..., None]; w = k.copy(); out = acc.copy(); ow = w.copy()
    for s in (1, 2, 4, 8, 16, 32, 64):
        for ax in (0, 1): acc = acc + np.roll(acc, s, ax) + np.roll(acc, -s, ax); w = w + np.roll(w, s, ax) + np.roll(w, -s, ax)
        m = (ow < .5) & (w > 0); out[m] = (acc / np.maximum(w, 1e-6)[..., None])[m]; ow[m] = 1
    m = ow < .5; out[m] = c[k > .5].mean(0); return Image.fromarray(out.clip(0, 255).astype('u1'))
def pack(name, c, a, nor, rough, size=None):
    c = bleed(c, a); c.putalpha(a); q = np.asarray(nor.convert('RGB')).copy(); q[..., 2] = np.asarray(rough); im = Image.fromarray(q); [i.save(f'{PUB}/{name}-{k}.webp', quality=u, method=5, exact=True) for i, k, u in ((c, 'c', 86), (im, 'n', 86))]
for name, src, n in (('fern', 'fern_02', 1024), ('weed', 'shrub_02', 1024), ('grass', 'grass_medium_02', 1024), ('sprout', 'weed_plant_02', 1024)):
    t = lambda k: glob.glob(f'{SRC}/{src}/textures/*{k}*')[0]; arm = Image.open(t('_arm')).convert('RGB').resize((n, n), Image.LANCZOS); pack(name, Image.open(t('_diff')).convert('RGB').resize((n, n), Image.LANCZOS), grey(t('_alpha'), n), Image.open(t('_nor')).resize((n, n), Image.LANCZOS), arm.split()[1])
pair = lambda k, mode: (lambda s: ([s.paste(Image.open(pic(n, k)).convert('RGB').resize((1024, 1024), Image.LANCZOS) if mode == 'RGB' else grey(pic(n, k), 1024), (int(o * 2048), 0)) for n, o in SETS], s)[1])(Image.new(mode, (2048, 1024)))
pack('fall', pair('Color', 'RGB'), pair('Opacity', 'L'), pair('NormalGL', 'RGB'), pair('Roughness', 'L'))
