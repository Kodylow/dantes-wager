"""python3 tools/assets/nimrod-grown.py <nimrod-head|nimrod-horn> <raw.npz> <raw.glb>          then: sh tools/assets/pack.sh raw.glb public/assets/body/<name>.glb 2048
Nimrod's head and horn, grown alone and brought into the measures of the fight by giant.py, which is only borrowed from here.
The head lies in the sculpture's own rest frame (src/sim/guardians/nimrod/plan.ts): lips where `N.mouth` is, the foot of the beard on the breast. He was grown crying out; body-head.ts shuts the jaw. The horn is ten metres from tip to rim, about its own middle, in the plane of X and Y, tip at -X."""
import os, sys, numpy as np, giant
S, Y, Z = 19., 23.3, 2.3   # metres to one length of the grown head, and where its middle comes to lie
giant.WHO |= {
    'nimrod-head': dict(tall=S, at=(0, Y, Z), tris=64000, inside=[(0, Y, Z - 1), (0, Y - .3 * S, Z - 1)], lid=lambda p: (p[:, 1] > Y + .2 * S) | (p[:, 1] < Y - .488 * S), light=1.1),
    'nimrod-horn': dict(tall=10, tris=24000, cell=.0035)}
def firm(v, cell, inside, lid, R=.055):
    """giant.solid leaves this one a sponge: his clay is grown two skins deep, with thousands of slits between them. Here they are swollen shut first (`GAP`), filled, and drawn back; what the air still sees through is closed once more."""
    import bpy; from scipy import ndimage as N; from skimage.measure import marching_cubes; import time
    lo = v.min(0) - 14 * cell; n = np.ceil((v.max(0) - lo) / cell).astype(int) + 14; g = np.zeros(n + n % 2, bool); g[tuple(np.round((v - lo) / cell).astype(int).T)] = True; far = lambda m: N.distance_transform_edt(m).astype(np.float32); out = lambda m: (lambda q: q == q[0, 0, 0])(N.label(~m)[0]); r = GAP / cell
    air = out(far(~g) <= r); body = far(~air) > r - .5; print('swollen', time.strftime('%X'), flush=True)
    half = body.reshape(body.shape[0] // 2, 2, body.shape[1] // 2, 2, body.shape[2] // 2, 2).any((1, 3, 5)); at = np.stack(np.meshgrid(*[np.arange(k) for k in half.shape], indexing='ij'), -1).reshape(-1, 3); shell = half | lid((at * 2 + .5) * cell + lo).reshape(half.shape); e = 14; q = np.pad(shell, e); shut = ~out(far(~q) <= 11); void = (far(shut) > 11.5)[e:-e, e:-e, e:-e] & ~shell; bits, _ = N.label(void); size = np.bincount(bits.ravel()); size[0] = 0; big = size.argmax(); print('hollow', size[big], flush=True); fill = N.binary_dilation(bits == big, np.ones((3, 3, 3)), 1).repeat(2, 0).repeat(2, 1).repeat(2, 2); body |= fill; body = ~out(body)
    # The crown is hollow and stays so: only what lies below its rim was filled. Tunnels no wider than the gap are gone; the loose go too.
    bits, _ = N.label(body, np.ones((3, 3, 3))); size = np.bincount(bits.ravel()); size[0] = 0; body = bits == size.argmax(); p, f, _, _ = marching_cubes(N.gaussian_filter(body.astype(np.float32), 1.), .5); print('firm', len(p), len(f), 'tunnels', 1 - (len(p) - len(f) // 2) // 2, flush=True)
    me = bpy.data.meshes.new('low'); me.from_pydata((p * cell + lo).tolist(), [], f[:, ::-1].tolist()); q = bpy.data.objects.new('low', me); bpy.context.scene.collection.objects.link(q); return q
def clad(o, grew, cell):
    """Each point takes the colours of the grown points before it, outermost first: the inner skin is black and showed through in specks."""
    import bpy; from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; get = lambda q, n, k: (lambda a: (q.foreach_get(n, a), a.reshape(-1, k))[1])(np.empty(len(q) * k, np.float32)); me = o.data; me.update(); p, N, v = get(me.vertices, 'co', 3), get(me.vertices, 'normal', 3), get(grew.data.vertices, 'co', 3); T = cKDTree(v); step = np.zeros(len(p), np.float32); new = {n: [] for n in ('coat', 'feel')}; src = {n: get(grew.data.attributes[n].data, 'color', 4) for n in new}
    for s in np.array_split(np.arange(len(p)), 40):
        d, i = T.query(p[s], 16, workers=-1); q = v[i] - p[s][:, None]; h = (q * N[s][:, None]).sum(-1); near = d < d[:, :1] + 2.2 * cell; top = np.where(near, h, -9).max(1, keepdims=True); w = np.where(near, np.exp(-((top - h) / (.7 * cell)) ** 2 - (d / (1.6 * cell)) ** 2 * .5 + (d[:, :1] / (1.6 * cell)) ** 2 * .5), 0) + 1e-9; w /= w.sum(1, keepdims=True); step[s] = np.clip((w * h).sum(1), -2 * cell, 2 * cell) * (d[:, 0] < 4 * cell)
        for n in new: new[n].append((src[n][i] * w[..., None]).sum(1))
    e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); a, b = e.reshape(-1, 2).T; A = coo_matrix((np.ones(len(a) * 2, np.float32), (np.r_[a, b], np.r_[b, a])), (len(p),) * 2).tocsr(); k = np.maximum(np.asarray(A.sum(1)), 1)
    for _ in range(4): step = (step + (A @ step) / k[:, 0]) / 2
    p = p + N * step[:, None]
    for j in range(8): p = p + (A @ p / k - p) * (.5 if j % 2 == 0 else -.52)
    me.vertices.foreach_set('co', p.astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    for n in new: c = np.concatenate(new[n]); c = (c + A @ c / k) / 2; me.attributes.new(n, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', c.astype(np.float32).ravel())
    me.update()
def shown(glb, out, W=900):
    """What was made, from four sides, so nobody has to fetch it to judge it."""
    import bpy; from mathutils import Vector; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=glb); S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 24; S.render.resolution_x = S.render.resolution_y = W; S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True; S.world.node_tree.nodes['Background'].inputs[0].default_value = (.12, .13, .15, 1); b = [o.matrix_world @ Vector(c) for o in S.objects if o.type == 'MESH' for c in o.bound_box]; lo, hi = np.min(b, 0), np.max(b, 0); mid, k = Vector((lo + hi) / 2), float((hi - lo).max()); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = k * 1.05; sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 4; S.collection.objects.link(sun); from PIL import Image; sheet = Image.new('RGB', (W * 2, W * 2))
    for i, (deg, up) in enumerate(((0, .1), (45, .1), (120, .2), (180, .35))):
        a = np.radians(deg); d = Vector((np.sin(a), -np.cos(a), up)).normalized(); cam.location = mid + d * k * 2; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); e = Vector((np.sin(a - .8), -np.cos(a - .8), .9)); sun.rotation_euler = (-e).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = '/tmp/s.png'; bpy.ops.render.render(write_still=True); sheet.paste(Image.open('/tmp/s.png').convert('RGB'), (i % 2 * W, i // 2 * W))
    sheet.save(out, quality=90)
GAP = .022   # of his length of 2.1: the widest slit that is closed
if __name__ == '__main__':
    if sys.argv[1] == 'nimrod-head':
        import grown; giant.solid = firm; grown.dressed = clad; giant.drawn = lambda *a, **k: None
    giant.look(*sys.argv[2:]) if sys.argv[1] == 'look' else giant.made(*sys.argv[1:])
    if sys.argv[1] != 'look':
        import shutil; shown(sys.argv[3], '/tmp/look.jpg'); [shutil.copy('/tmp/look.jpg', f'/mnt/bosses/out/{sys.argv[1]}.jpg') for _ in (0,) if os.path.isdir('/mnt/bosses/out')]
