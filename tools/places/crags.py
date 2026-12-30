"""Cuts cliff scans (Poly Haven, CC0) into panels that dress the level's boxes.
Run: python3 -I tools/places/crags.py <sources> <out> . Then: npx @gltf-transform/cli meshopt <out>/crags-raw.glb public/assets/places/crags/crags.glb --level high
Sources: glTF folders as Poly Haven gives them, pictures at 4k. A panel is stood upright, its broad lean and bend taken out, and set so that the plane
z = 0 (in the game) is the face of a box: what stands proud of it is a few hand's breadths, what lies behind it is hollow. Its rims sink back, so that
neighbours laid over one another hide each other's cut edges. Vertex colour is hollow shadow. Three shapes each: near, mid, far. Blender axes, z up, front -y."""
import sys, os, glob, math
import numpy as np, bpy, bmesh
from mathutils import Vector, Matrix
from PIL import Image
SRC, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True)
# name: scan, box to cut in the scan's own frame (x0, x1, z0, z1), size to make it (width in metres)
PANELS = {
  'fell0': ('mountainside', (-4.6, .1, .2, 5.2), 5.4), 'fell1': ('mountainside', (-.1, 4.9, .2, 5.2), 5.6), 'fell2': ('mountainside', (-4, .3, 4.9, 10), 5.0), 'fell3': ('mountainside', (0, 4.9, 4.9, 10), 5.6),
  'scar0': ('namaqualand_cliff_02', (-8.6, -2.6, .1, 5.6), 5.8), 'scar1': ('namaqualand_cliff_02', (-3.4, 2.6, .1, 6), 5.8), 'scar2': ('namaqualand_cliff_02', (2, 8.6, .4, 7), 6.2),
  'shale0': ('rock_face_02', (-9, 9, -9, 9), 4.4), 'shale1': ('rock_face_01', (-9, 9, -9, 9), 5.6),
  'roots0': ('root_cluster_01', (-9, 9, -9, 9), 5.2),
}
FACES = (4600, 1200, 220); PX = {'mountainside': 2048, 'namaqualand_cliff_02': 2048}
# What each scan's middling colour becomes: one country's rock, whatever quarry it came from. How much of its own hue it keeps.
STONE = {'mountainside': ((.098, .088, .076), .5), 'namaqualand_cliff_02': ((.098, .089, .078), .45), 'rock_face_01': ((.1, .092, .08), .35), 'rock_face_02': ((.092, .084, .07), .6), 'root_cluster_01': ((.062, .046, .034), .6)}
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; vl = bpy.context.view_layer
def only(o): [q.select_set(False) for q in sc.objects]; o.select_set(True); vl.objects.active = o
def co(me): a = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def modify(o, kind, **kw):
    m = o.modifiers.new('m', kind); [setattr(m, k, v) for k, v in kw.items()]; only(o); bpy.ops.object.modifier_apply(modifier='m')
def load(scan):
    was = set(sc.objects); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{scan}/{scan}.gltf', merge_vertices=True); new = [o for o in sc.objects if o not in was]; o = next(q for q in new if q.type == 'MESH'); only(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); [bpy.data.objects.remove(q) for q in new if q != o]; return o
whole = {}; made = []; mats = {}
sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = 1.1
for name, (scan, (x0, x1, z0, z1), wide) in PANELS.items():
    if scan not in whole: whole[scan] = load(scan); mats[scan] = bpy.data.materials.new(scan)
    src = whole[scan]; o = src.copy(); o.data = src.data.copy(); o.name = o.data.name = name; sc.collection.objects.link(o)
    b = bmesh.new(); b.from_mesh(o.data)
    for p, n in (((x0, 0, 0), (-1, 0, 0)), ((x1, 0, 0), (1, 0, 0)), ((0, 0, z0), (0, 0, -1)), ((0, 0, z1), (0, 0, 1))): bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=p, plane_no=n, clear_outer=True)
    # Scraps cut loose would hang in the air.
    left = set(b.verts); isles = []
    while left:
        st = [left.pop()]; isle = [st[0]]
        while st:
            for e in st.pop().link_edges:
                for v in e.verts:
                    if v in left: left.discard(v); st.append(v); isle.append(v)
        isles.append(isle)
    isles.sort(key=len); [bmesh.ops.delete(b, geom=q, context='VERTS') for q in isles[:-1] if len(q) < len(isles[-1]) * .2]
    N = Vector((0, 0, 0))
    for f in b.faces: N += f.normal * f.calc_area()
    N.normalize(); R = N.rotation_difference(Vector((0, -1, 0))).to_matrix() if scan != 'root_cluster_01' else Matrix.Rotation(math.atan2(N.z, -N.y), 3, 'X') @ Matrix.Rotation(-math.atan2(N.x, -N.y) if N.y < -.3 else 0, 3, 'Z'); b.transform(R.to_4x4()); b.to_mesh(o.data); b.free()
    v = co(o.data); lo, hi = np.percentile(v, 1, 0), np.percentile(v, 99, 0); v = (v - (lo + hi) / 2) * (wide / (hi[0] - lo[0])); W, H = (hi - lo)[[0, 2]] / 2 * (wide / (hi[0] - lo[0]))
    # The broad shape is the level's to give: lean and bend come out, only relief stays.
    x, z, y = v[:, 0] / W, v[:, 2] / H, v[:, 1]; A = np.stack([np.ones_like(x), x, z, x * x, z * z, x * z], 1); k = np.linalg.lstsq(A, y, rcond=None)[0]; y = y - A @ k
    out = -y; out = out - np.percentile(out, 82); out = np.where(out > 0, .5 * (1 - np.exp(-out / .5)), -1.1 * (1 - np.exp(out / 1.1)))
    rim = np.maximum(np.clip((np.abs(x) - (1 - .55 / W)) * W / .55, 0, 1.5), np.clip((np.abs(z) - (1 - .55 / H)) * H / .55, 0, 1.5)); out = out - rim ** 2 * .6
    v[:, 1] = -out; o.data.vertices.foreach_set('co', v.ravel()); o.data.update(); o.data.shade_smooth()
    [o.data.color_attributes.remove(q) for q in o.data.color_attributes[:]]; o.data.materials.clear(); o.data.materials.append(mats[scan]); o.data.uv_layers[0].name = 'UVMap'
    modify(o, 'TRIANGULATE'); only(o)
    if o.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    for tag, n in zip(('near', 'mid', 'far'), FACES):
        q = o.copy(); q.data = o.data.copy(); sc.collection.objects.link(q); modify(q, 'DECIMATE', ratio=min(1, n / len(q.data.polygons))); q.name = q.data.name = f'{name}-{tag}'; q.data.shade_smooth()
        a = q.data.color_attributes.new('B', 'FLOAT_COLOR', 'POINT'); q.data.color_attributes.active_color = a; hid = [p for p in sc.objects if p != q]; [setattr(p, 'hide_render', True) for p in hid]; q.hide_render = False; only(q); bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        a = q.data.color_attributes['B']; p = np.empty(len(q.data.vertices) * 4, 'f'); a.data.foreach_get('color', p); p = np.sqrt(p.reshape(-1, 4)[:, 0].clip(.02, 1)); a.data.foreach_set('color', np.stack([p, p, p, np.ones_like(p)], 1).astype('f').ravel()); made.append(q)
    print(name, 'W %.2f H %.2f' % (W * 2, H * 2), 'out %.2f..%.2f' % (out.min(), out.max()), [len(q.data.polygons) for q in made[-3:]], flush=True); bpy.data.objects.remove(o)
[q.select_set(False) for q in sc.objects]; [q.select_set(True) for q in made]
bpy.ops.export_scene.gltf(filepath=f'{OUT}/crags-raw.glb', use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT', export_yup=True, export_image_format='NONE')
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 0) ** (1 / 2.4) - .055)
for scan in whole:
    px = PX.get(scan, 1024); f = lambda k: next(p for p in glob.glob(f'{SRC}/{scan}/textures/*') if k in p); im = lambda k: np.asarray(Image.open(f(k)).convert('RGB').resize((px, px), Image.LANCZOS), 'f') / 255
    c, n, r = lin(im('_diff')), im('_nor_gl'), im('_arm'); want, hue = STONE[scan]; mid = np.median(c.reshape(-1, 3), 0); L = c @ np.array([.3, .59, .11], 'f'); m = float(mid @ np.array([.3, .59, .11])); own = c / np.maximum(L[..., None], 1e-4); own = own / (mid / m)
    c = (L / m)[..., None] * np.array(want, 'f') * (own * hue + 1 - hue) * (r[..., :1] * .5 + .5)
    Image.fromarray((srgb(c.clip(0, 1)) * 255 + .5).astype('u1')).save(f'{OUT}/{scan}-c.webp', quality=82, method=5); n[..., 2] = r[..., 1]; Image.fromarray((n.clip(0, 1) * 255 + .5).astype('u1')).save(f'{OUT}/{scan}-n.webp', quality=84, method=5)
