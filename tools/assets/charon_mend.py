"""python3 tools/assets/charon_mend.py <raw.glb> <out.glb>, between charon.py and pack.sh: what thinning folds over is turned the right way out again, and Charon's crown, which came out in shards, is laid back on the skull."""
import bpy, bmesh, sys, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=sys.argv[1]); o = [q for q in bpy.context.scene.objects if q.type == 'MESH'][0]; me = o.data
if me.has_custom_normals: bpy.context.view_layer.objects.active = o; bpy.ops.mesh.customdata_custom_splitnormals_clear()
b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4); bmesh.ops.dissolve_degenerate(b, edges=b.edges, dist=2e-4)
# glTF is Y up and Blender Z up: (x, y, z) -> (x, -z, y).
C = np.array([-.05, -.65, 13.7]); P = np.array([v.co[:] for v in b.verts]); d = P - C; r = np.linalg.norm(d, axis=1); u = d / r[:, None]; on = (P[:, 2] > 14.3) & (r < 5); ix = np.where(on)[0]; bin = u[ix]; R = r[ix]
out = np.empty(len(ix))
for i in range(len(ix)): w = bin @ bin[i] > .985; out[i] = np.percentile(R[w], 85)
sm = np.array([out[bin @ bin[i] > .985].mean() for i in range(len(ix))]); k = np.clip((P[ix, 2] - 14.6) / .7, 0, 1); b.verts.ensure_lookup_table()
gap = sm - R
for j, i in enumerate(ix): t = k[j] * (.93 if gap[j] > 0 else .6); b.verts[i].co = C + u[i] * (R[j] + gap[j] * t)
bmesh.ops.recalc_face_normals(b, faces=b.faces); b.normal_update()
Cv = __import__('mathutils').Vector(C)
flip = [f for f in b.faces if (c := f.calc_center_median()).z > 15 and (c - Cv).length < 5 and f.normal.dot(c - Cv) < 0]; print('crown', len(ix), 'turned', len(flip)); bmesh.ops.reverse_faces(b, faces=flip)
for f in b.faces: f.smooth = True
b.to_mesh(me); b.free()

# Where the bake found nothing it left dark flakes: on the head and in the beard they are filled from what is round them.
from PIL import Image, ImageDraw
from scipy import ndimage as nd
nt = me.materials[0].node_tree; bs = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]
def src(s):
    q = [bs.inputs[s].links[0].from_node]
    while q:
        n = q.pop()
        if n.type == 'TEX_IMAGE': return n.image
        for i in n.inputs: q += [l.from_node for l in i.links]
col, orm, nor = src('Base Color'), src('Roughness'), src('Normal'); W, H = col.size; print(W, H, col.name, orm.name, nor.name)
get = lambda im: np.array(im.pixels[:], np.float32).reshape(H, W, 4)
A = get(col); P = np.array([v.co[:] for v in me.vertices]); uv = np.array([l.uv[:] for l in me.uv_layers[0].data]).reshape(-1, 3, 2); V = np.array([p.vertices[:] for p in me.polygons]); c = P[V].mean(1); x, y, z = c[:, 0], -c[:, 1], c[:, 2]
on = (z > 11.8) & (np.hypot(x, y - .6) < 4.4) | (np.abs(x) < 3.2) & (y > .8) & (z > 4.5) & (z <= 11.8)
m = Image.new('L', (W, H)); d = ImageDraw.Draw(m)
for t in uv[on] * [W, H]: d.polygon([tuple(q) for q in t], fill=255)
m = np.array(m) > 0; m = nd.binary_dilation(m, iterations=2); lum = A[..., :3] @ [.3, .59, .11]; grey = np.abs(A[..., 0] - A[..., 2]) < .09
bad = m & grey & (lum < np.where(True, .42, 0)); bad = nd.binary_dilation(bad, iterations=5) & m; print('head', m.mean(), 'dark', bad.mean() / m.mean())
good = m & ~bad; i = nd.distance_transform_edt(~good, return_distances=False, return_indices=True)
def mend(im, a, flat=None):
    f = a[i[0], i[1]]; 
    if flat is not None: f = np.broadcast_to(np.array(flat, np.float32), a.shape).copy()
    else: 
        for ch in range(3): f[..., ch] = nd.gaussian_filter(f[..., ch], 6)
    k = nd.gaussian_filter(bad.astype(np.float32), 1.5)[..., None]; k = np.maximum(k, bad[..., None]); a = a * (1 - k) + f * k; a[..., 3] = 1; im.pixels.foreach_set(a.ravel()); im.update(); im.pack()
mend(col, A); mend(nor, get(nor), [.5, .5, 1, 1]); mend(orm, get(orm), [1, .7, 0, 1])
bpy.ops.export_scene.gltf(filepath=sys.argv[2], export_format='GLB', export_yup=True, export_image_format='AUTO')
