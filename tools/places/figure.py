"""Brings one of the rented card's dense figures (TRELLIS.2, about 11 million faces) down to something the game can draw: a light mesh,
its detail baked into a colour and a relief picture, and a lighter one still for far off.
Run: python3 -I tools/places/figure.py <figure.npz> <out dir> <name> <faces> <far faces> <pixels> <scale x,y,z> [foot|log|stone|open|wreck|plain] [turn, degrees]
Then: gltf-transform meshopt. `foot`: the foot of a standing tree; its cut top is drawn in, to vanish inside the trunk that stands on it, and
its skin of earth is let into the ground. `open`: a chest without its lid stays hollow. `wreck`: hollow too, and every gap between its timbers stays a gap. `log`: lies along y; its round back is made a little square, since a man walks along it.
Pictures: <name>-c.webp colour, <name>-n.webp two slopes and roughness in blue. Vertex colour is hollow and contact shadow. Blender axes, z up."""
import sys, math, os
import numpy as np, bpy
from PIL import Image
SRC, OUT, NAME, TRIS, FAR, PX, SCALE = sys.argv[1:8]; KIND = sys.argv[8] if len(sys.argv) > 8 else 'plain'; TURN = math.radians(float(sys.argv[9])) if len(sys.argv) > 9 else 0; TRIS, FAR, PX = int(TRIS), int(FAR), int(PX); SCALE = np.array([float(q) for q in SCALE.split(',')], 'f'); os.makedirs(OUT, exist_ok=True)
d = np.load(SRC, allow_pickle=False); v, f, a = d['v'], d['f'].astype(np.int64), d['a'].astype('f') / 255
# ---- the dense one, on a grid fine enough for the pictures ----
def weld(v, f, a, cell):
    k = np.floor((v - v.min(0)) / cell).astype(np.int64); key = (k[:, 0] << 42) | (k[:, 1] << 21) | k[:, 2]; _, inv, n = np.unique(key, return_inverse=True, return_counts=True); m = len(n)
    V = np.stack([np.bincount(inv, v[:, i], m) / n for i in range(3)], 1).astype('f'); A = np.stack([np.bincount(inv, a[:, i], m) / n for i in range(a.shape[1])], 1).astype('f'); F = inv[f]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; s = np.sort(F, 1); _, i = np.unique((s[:, 0] << 42) | (s[:, 1] << 21) | s[:, 2], return_index=True); return V, F[i], A
cell = 1 / 1400; V, F, A = weld(v, f, a, cell)
while len(F) > 3.2e6: cell *= 1.2; V, F, A = weld(v, f, a, cell)
del v, f, a, d; pale = A[:, :3].min(1); A[:, :3] *= np.where(pale > .55, .42 / np.maximum(pale, .55), 1)[:, None] if KIND == 'foot' else 1; print('dense', len(V), len(F), flush=True)
c, s = math.cos(TURN), math.sin(TURN); V = V @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]], 'f'); lo, hi = V.min(0), V.max(0); V = (V - (lo + hi) / 2) * SCALE; V[:, 2] -= V[:, 2].min(); H = V[:, 2].max()
if KIND == 'foot':
    r = np.hypot(V[:, 0], V[:, 1]); top = V[:, 2] > H * .97; mid = V[top, :2].mean(0); V[:, :2] -= mid; r = np.hypot(V[:, 0], V[:, 1]); want = np.percentile(r[top], 90)
    # The trunk that stands on it is 1.5 m through: thicken the shaft, not the roots, then draw the top in.
    V[:, :2] *= (1 + max(0, 1.55 / want - 1) * np.exp(-(r / 2.6) ** 2))[:, None]; k = np.clip((V[:, 2] / H - .72) / .28, 0, 1); k = k * k * (3 - 2 * k); V[:, :2] *= (1 - k * .55)[:, None]; print('trunk radius', want, 'height', H)
if KIND == 'log':
    # From a circle towards a box: the same way round, further out at the corners. Then level the back.
    w, h = np.percentile(np.abs(V[:, 0]), 97), H / 2; x, z = V[:, 0] / w, (V[:, 2] - h) / h; g = np.arctan2(z, x); q = .8; sx, sz = np.sign(np.cos(g)) * np.abs(np.cos(g)) ** q, np.sign(np.sin(g)) * np.abs(np.sin(g)) ** q; l = np.hypot(sx, sz); V[:, 0] *= l; V[:, 2] = h + (V[:, 2] - h) * l; up = V[:, 2] > H * .93; V[up, 2] = H * .93 + (V[up, 2] - H * .93) * .35
# The figure is a skin of many leaves, some inside others, with gaps: it will not thin. So the light mesh starts from the space it fills.
def solid(V, n=340 if KIND == 'wreck' else 260):
    from scipy import ndimage as nd
    from skimage.measure import marching_cubes
    lo, hi = V.min(0), V.max(0); c = float((hi - lo).max()) / n; o = lo - 4 * c; g = np.zeros(np.ceil((hi - lo) / c).astype(int) + 9, bool); k = ((V - o) / c).astype(int); g[k[:, 0], k[:, 1], k[:, 2]] = True
    P = 12 if KIND == 'open' else 4; g = nd.binary_closing(np.pad(g, P), iterations=9 if KIND == 'open' else 2 if KIND == 'wreck' else 3)[P:-P, P:-P, P:-P] | g
    # A figure is hollow. Cut level, what a ring of bark shuts in is wood; cut upright, only what is small, for the arch between two roots stays open.
    for ax in range(0 if KIND == 'wreck' else 3):
        for q in np.moveaxis(g, ax, 0):
            h = nd.binary_fill_holes(q) & ~q; l, m = nd.label(h)
            if m: q |= (np.bincount(l.ravel()) < (900 if KIND == 'log' else 1100))[l] & h if KIND == 'open' or KIND != 'stone' and ax != 2 else h
    g = g if KIND == 'open' else nd.binary_fill_holes(g); q, m = nd.label(g); g = q == 1 + np.argmax(np.bincount(q.ravel())[1:]); v, f, _, _ = marching_cubes(nd.gaussian_filter(g.astype('f'), .8), .4 if KIND in ('open', 'wreck') else .55); return (v + .5) * c + o, f[:, ::-1]
lv, lf = solid(V)
if KIND == 'wreck':  # a thousand gaps between timbers: Blender will close none of them and stops half way (pip install fast-simplification)
    import fast_simplification; lv, lf = fast_simplification.simplify(lv.astype('f'), lf.astype('i4'), target_count=TRIS, agg=5)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; vl = bpy.context.view_layer
def mesh(name, v, f):
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype('f').ravel()); me.loops.add(len(f) * 3); me.loops.foreach_set('vertex_index', f.astype('i').ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, len(f) * 3, 3, 'i')); me.update(calc_edges=True); me.validate(); me.shade_smooth(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def only(*q): [z.select_set(False) for z in sc.objects]; [z.select_set(True) for z in q]; vl.objects.active = q[-1]
def modify(o, kind, **kw):
    m = o.modifiers.new('m', kind); [setattr(m, k, x) for k, x in kw.items()]; only(o); bpy.ops.object.modifier_apply(modifier='m'); return o
high = mesh('high', V, F); 
for n, cols in (('tone', A[:, :3]), ('rough', np.repeat(A[:, 4:5], 3, 1))): q = high.data.color_attributes.new(n, 'FLOAT_COLOR', 'POINT'); q.data.foreach_set('color', np.concatenate([cols, np.ones((len(cols), 1), 'f')], 1).astype('f').ravel()) if len(q.data) == len(cols) else sys.exit('the dense mesh lost points')
low = mesh(NAME, lv, lf)
if KIND == 'foot':  # spend the faces where the roots are, not on the skin of earth's underside
    bpy.context.view_layer.objects.active = low; import bmesh; b = bmesh.new(); b.from_mesh(low.data); bmesh.ops.delete(b, geom=[q for q in b.faces if q.normal.z < -.8 and q.calc_center_median().z < H * .03], context='FACES'); b.to_mesh(low.data); b.free()
modify(low, 'DECIMATE', ratio=min(1, TRIS / len(low.data.polygons))); modify(low, 'TRIANGULATE'); low.data.shade_smooth(); print('low', len(low.data.polygons), flush=True)
only(low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(68), island_margin=.0025); bpy.ops.uv.pack_islands(margin=.0025); bpy.ops.object.mode_set(mode='OBJECT'); low.data.uv_layers[0].name = 'UVMap'
print('low', len(low.data.polygons), flush=True)
# ---- the pictures ----
sc.render.engine = 'CYCLES'; sc.cycles.samples = 1; sc.cycles.use_denoising = False; w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = .6
hm = bpy.data.materials.new('hm'); hm.use_nodes = True; t = hm.node_tree; att = t.nodes.new('ShaderNodeAttribute'); em = t.nodes.new('ShaderNodeEmission'); t.links.new(att.outputs[0], em.inputs[0]); t.links.new(em.outputs[0], t.nodes['Material Output'].inputs[0]); high.data.materials.append(hm)
lm = bpy.data.materials.new(NAME); lm.use_nodes = True; tex = lm.node_tree.nodes.new('ShaderNodeTexImage'); low.data.materials.append(lm); lm.node_tree.nodes.active = tex
size = float(np.max(V.max(0) - V.min(0))); sc.render.bake.use_selected_to_active = True; sc.render.bake.cage_extrusion = size * .012; sc.render.bake.max_ray_distance = size * .035; sc.render.bake.margin = 12
def bake(kind, layer=None, samples=1):
    im = bpy.data.images.new('b', PX, PX, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; tex.image = im; sc.cycles.samples = samples
    if layer: att.attribute_name = layer
    only(high, low); bpy.ops.object.bake(type=kind); p = np.empty(PX * PX * 4, 'f'); im.pixels.foreach_get(p); bpy.data.images.remove(im); print('baked', kind, layer, flush=True); return p.reshape(PX, PX, 4)[::-1, :, :3]
tone, rough, bump = bake('EMIT', 'tone'), bake('EMIT', 'rough'), bake('NORMAL'); ao = bake('AO', None, 24)
from PIL import ImageFilter
soft = np.asarray(Image.fromarray((ao[..., 0].clip(0, 1) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(1.2)), 'f') / 255
save = lambda q, n, k: Image.fromarray((q.clip(0, 1) * 255 + .5).astype('u1')).save(f'{OUT}/{n}.webp', quality=k, method=5)
save(tone * (soft[..., None] * .75 + .25) ** .7, f'{NAME}-c', 84); save(np.stack([bump[..., 0], bump[..., 1], rough[..., 0]], 2), f'{NAME}-n', 86)
# ---- shadow in its hollows and where it meets the ground, and the far one ----
bpy.data.objects.remove(high); sc.render.bake.use_selected_to_active = False; gm = bpy.data.meshes.new('g'); z = .05; gm.from_pydata([(-40, -40, z), (40, -40, z), (40, 40, z), (-40, 40, z)], [], [(0, 1, 2, 3)]); g = bpy.data.objects.new('g', gm); sc.collection.objects.link(g); w.light_settings.distance = 1.6; sc.cycles.samples = 48
[low.data.color_attributes.remove(q) for q in low.data.color_attributes[:]]; q = low.data.color_attributes.new('B', 'FLOAT_COLOR', 'POINT'); low.data.color_attributes.active_color = q; only(low); bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); q = low.data.color_attributes['B']; p = np.empty(len(low.data.vertices) * 4, 'f'); q.data.foreach_get('color', p); p = np.sqrt(p.reshape(-1, 4)[:, 0].clip(.02, 1)); q.data.foreach_set('color', np.stack([p, p, p, np.ones_like(p)], 1).astype('f').ravel()); bpy.data.objects.remove(g)
far = low.copy(); far.data = low.data.copy(); far.name = far.data.name = f'{NAME}-far'; sc.collection.objects.link(far); modify(far, 'DECIMATE', ratio=min(1, FAR / len(far.data.polygons))); low.name = low.data.name = f'{NAME}-near'; print('far', len(far.data.polygons))
only(low, far); bpy.ops.export_scene.gltf(filepath=f'{OUT}/{NAME}.glb', use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT', export_yup=True, export_image_format='NONE')
