"""python3 throng.py <src folder> <shade.glb, unpacked> <out.glb> : the crowds of the dead who only stand and wait. A bare man is put into a pose, a robe and a hooded mantle are dropped on him by a cloth simulation, and what lies there is baked
onto a thin copy and two thinner ones for further off. No skeleton: they sway in the vertex shader (src/render/assets/throng.ts). Meshes are named <pose>, <pose>-mid and <pose>-far and share one texture sheet. Nobody has a face: the hood is dark.
Only some poses: ONLY=stand,seated"""
import bpy, bmesh, mathutils, numpy as np, os, sys
import bodies as K
from bodies import mat, freeze, settle, cut, unwrap, bake_from, drop, cloud
V = mathutils.Vector; SIDE = 1024
# In here he faces +Y and his left is -X
def aim(rig, bone, child, way):
    b, c = rig.pose.bones[bone], rig.pose.bones[child]; bpy.context.view_layer.update(); at = b.matrix.translation.copy(); q = (c.matrix.translation - at).rotation_difference(V(way)); b.matrix = mathutils.Matrix.Translation(at) @ q.to_matrix().to_4x4() @ mathutils.Matrix.Translation(-at) @ b.matrix; bpy.context.view_layer.update()
def turn(rig, bone, axis, deg):
    b = rig.pose.bones[bone]; bpy.context.view_layer.update(); at = b.matrix.translation.copy(); b.matrix = mathutils.Matrix.Translation(at) @ mathutils.Matrix.Rotation(np.radians(deg), 4, V(axis)) @ mathutils.Matrix.Translation(-at) @ b.matrix; bpy.context.view_layer.update()
X = (1, 0, 0)   # a turn about it by a negative angle bows him forward
def arms(rig, up, low, up2=None, low2=None):
    for s, u, l in (('Left', up, low), ('Right', up2 or up, low2 or low)):
        k = -1 if s == 'Left' else 1; aim(rig, s + 'Arm', s + 'ForeArm', (k * u[0], u[1], u[2])); aim(rig, s + 'ForeArm', s + 'Hand', (k * l[0], l[1], l[2]))
def stand(r): turn(r, 'Neck1', X, -14); turn(r, 'Head', X, -12); arms(r, (.28, .12, -1), (-.62, .75, -.10))
def bowed(r): turn(r, 'Spine1', X, -10); turn(r, 'Chest', X, -16); turn(r, 'Neck1', X, -24); turn(r, 'Head', X, -16); arms(r, (.16, .42, -1), (-.42, .45, .95))
def lifted(r): turn(r, 'Chest', X, 5); turn(r, 'Neck1', X, 6); turn(r, 'Head', X, 10); arms(r, (.22, .05, -1), (.05, .18, -1), (.22, .22, -1), (-.55, .75, .45))
def grieving(r): turn(r, 'Chest', X, -6); turn(r, 'Neck1', X, -20); turn(r, 'Head', X, -14); arms(r, (.20, .10, -1), (.02, .30, -1), (.18, .34, -1), (-.45, .50, .80))
def seated(r):
    for s, k in (('Left', -1), ('Right', 1)): aim(r, s + 'Leg', s + 'Shin', (k * .22, 1, -.10)); aim(r, s + 'Shin', s + 'Foot', (k * .02, -.05, -1)); aim(r, s + 'Foot', s + 'ToeBase', (k * .2, 1, -.35))
    turn(r, 'Chest', X, -12); turn(r, 'Neck1', X, -16); turn(r, 'Head', X, -8); arms(r, (.22, .35, -1), (-.28, .9, -.25)); sink(r, .46)
def kneeling(r):
    for s, k in (('Left', -1), ('Right', 1)): aim(r, s + 'Leg', s + 'Shin', (k * .16, .55, -1)); aim(r, s + 'Shin', s + 'Foot', (k * .05, -1, -.12)); aim(r, s + 'Foot', s + 'ToeBase', (0, -1, -.35))
    turn(r, 'Spine1', X, -14); turn(r, 'Chest', X, -18); turn(r, 'Neck1', X, -26); turn(r, 'Head', X, -14); arms(r, (.16, .45, -1), (-.42, .55, .8)); sink(r, .49)
def sink(r, h): b = r.pose.bones['Hips']; bpy.context.view_layer.update(); m = b.matrix.copy(); m.translation.z = h; b.matrix = m; bpy.context.view_layer.update()
POSES = {'stand': (stand, 21), 'bowed': (bowed, 32), 'lifted': (lifted, 43), 'grieving': (grieving, 47), 'seated': (seated, 65), 'kneeling': (kneeling, 76)}

def body(shade, pose):
    """The man alone, posed, as one still mesh, with where his head is."""
    bpy.ops.import_scene.gltf(filepath=shade); rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); skin = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); rig.animation_data_clear(); pose(rig); bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); o = bpy.data.objects.new('man', bpy.data.meshes.new_from_object(skin.evaluated_get(dg), depsgraph=dg)); o.data.transform(skin.matrix_world); at = lambda n: rig.matrix_world @ rig.pose.bones[n].matrix.translation; h, n = at('Head'), at('Neck1')
    q = rig.pose.bones['Head'].matrix.to_quaternion() @ rig.data.bones['Head'].matrix_local.to_quaternion().inverted(); w = rig.matrix_world.to_quaternion(); q = w @ q @ w.inverted(); hips = at('Hips').copy(); [bpy.data.objects.remove(x) for x in list(bpy.data.objects) if x is not o]; bpy.context.scene.collection.objects.link(o); z = min(v.co.z for v in o.data.vertices); return o, h.copy(), n.copy(), q, hips, z
def sheet(name, co, nu, nv, ring=True):
    """A cloth of nu by nv points, closed round if `ring`, with a texture in it."""
    me = bpy.data.meshes.new(name); f = [(j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu if ring else nu - 1)]; me.from_pydata([tuple(c) for c in co], [], f); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); [setattr(p, 'use_smooth', True) for p in me.polygons]; return o
def soul(shade, name):
    pose, seed = POSES[name]; bpy.ops.wm.read_factory_settings(use_empty=True); man, head, neck, q, hips, ground = body(shade, pose); rs = np.random.default_rng(seed)
    hull = man.copy(); hull.data = man.data.copy(); bpy.context.scene.collection.objects.link(hull); m = hull.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .022; settle(hull)
    P = np.array([v.co for v in hull.data.vertices]); crown = head + q @ V((0, .015, .175)); low = name in ('seated', 'kneeling'); top = neck.z + .03
    # Below the neck: at each height as wide as the widest of him from there up, so that it hangs.
    nu, nv = 132, 74; A = np.arange(nu) / nu * 2 * np.pi; co = []; ph = rs.uniform(0, 6, 5); prof = []
    R = np.zeros(nu); axis = np.array([neck.x, neck.y - .01]); bottom = ground + .012
    zs = np.linspace(top, bottom, nv - 14); step = zs[0] - zs[1]
    hip = np.array([hips.x, hips.y + (.10 if low else 0)])
    for z in zs:
        t = (top - z) / (top - bottom); c = axis * (1 - min(1, t * 1.3)) + hip * min(1, t * 1.3); W = P[np.abs(P[:, 2] - z) < .03][:, :2] - c; ang, rad = np.arctan2(W[:, 0], W[:, 1]), np.hypot(W[:, 0], W[:, 1]); r = np.array([rad[np.abs((ang - a + np.pi) % (2 * np.pi) - np.pi) < .16].max(initial=.05) for a in A]); r = np.convolve(np.r_[r[-6:], r, r[:6]], np.ones(7) / 7, 'same')[6:-6]; R = np.maximum(R * .985, r)
        fold = (.010 + .034 * t) * np.sin(A * 11 + np.sin(A * 2 + ph[0]) * 2.2 + ph[1]) + (.004 + .014 * t) * np.sin(A * 23 + np.sin(A * 3 + ph[2]) * 2); k = R + .022 + .05 * t + .075 * t ** 4 + fold; prof.append(np.stack([c[0] + np.sin(A) * k, c[1] + np.cos(A) * k, np.full(nu, z)], 1))
    # The hood: turned with the head, drawn forward past the brow, gathered in at the throat.
    hood = []
    for j in range(14):
        e = (1 - j / 13) * np.pi / 2; v = j / 13; ring = []
        for a in A:
            front = max(0, np.cos(a)); d = V((np.sin(a) * .118 * np.cos(e) ** .8, np.cos(a) * .128 * np.cos(e) ** .8 + .088 * front * np.sin(np.pi * min(1, v * 1.15)) - .035 * (1 - v), .10 * np.sin(e) + .085 - .20 * v)); p = head + q @ d; ring.append(p + q @ V((np.sin(a), np.cos(a), 0)) * v ** 1.5 * (.007 * np.sin(a * 9 + ph[4] + 2 * np.sin(a * 2 + ph[1])) + .004 * np.sin(a * 17 + ph[0])))
        hood.append(np.array(ring))
    s = np.linspace(0, 1, 5)[1:]
    neckline = prof[0]; blend = [hood[-1] * (1 - x) + neckline * x for x in s[:-1]]; rows = hood + blend + prof; nv = len(rows); cloth = sheet('mantle', np.concatenate(rows), nu, nv)
    pin = np.array([1. if j < 13 else .55 if j < 17 else .0 for j in range(nv) for _ in range(nu)]); spare = cloth.copy(); spare.data = cloth.data.copy(); cloth = drop(cloth, hull, pin, 42 if low else 34, -.015, .35, .007)
    if max(abs(v.co.x) for v in cloth.data.vertices) > 1.2: print('BURST', name); bpy.data.objects.remove(cloth); bpy.context.scene.collection.objects.link(spare); cloth = drop(spare, hull, pin, 34, -.015, .35, .007, False)
    # The mouth of the hood is cut out, and the mantle is parted from the breast down.
    face = [(j, i) for j in range(4, 15) for i in range(nu)]; part = lambda j: .0 if j < 34 else .04 + .17 * ((j - 34) / (nv - 34)) ** 1.2; w = lambda j: .66 * np.sin(np.pi * np.clip((j - 4.2) / 9.6, 0, 1)) ** .55 if 4 < j < 14 else 0; bent = .25 * np.sin(ph[3])
    gone = {j * nu + i for j in range(nv) for i in range(nu) if abs((A[i] + np.pi) % (2 * np.pi) - np.pi - (bent * (j / nv) if j > 30 else 0)) < max(w(j), 0 if low else part(j))}
    bm = bmesh.new(); bm.from_mesh(cloth.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in gone], context='VERTS'); tip = [v for v in bm.verts if v.index < nu]; bmesh.ops.pointmerge(bm, verts=tip, merge_co=sum((v.co for v in tip), V()) / len(tip) - q @ V((0, 0, .006)))
    for _ in range(14):   # the cut edges run in steps until they are smoothed along themselves
        at = {v: sum((e.other_vert(v).co for e in v.link_edges if e.is_boundary), V()) / 2 for v in bm.verts if sum(e.is_boundary for e in v.link_edges) == 2}
        for v, c in at.items(): v.co = v.co.lerp(c, .6)
    bm.to_mesh(cloth.data); bm.free()
    out = [cloth]
    if not low:   # the robe beneath, in close pleats
        rows = []; R2 = np.zeros(nu); lies = np.array([v.co for v in cloth.data.vertices]); show = np.arange(-19, 20) % nu   # only where the mantle parts, and always behind it
        for z, p in zip(zs[6:], prof[6:]):
            t = (top - z) / (top - bottom); c = p[:, :2].mean(0); W = P[np.abs(P[:, 2] - z) < .03][:, :2] - c; keep = np.abs(W[:, 0]) < .2; W = W[keep]; ang, rad = np.arctan2(W[:, 0], W[:, 1]), np.hypot(W[:, 0], W[:, 1]); r = np.array([rad[np.abs((ang - a + np.pi) % (2 * np.pi) - np.pi) < .2].max(initial=.05) for a in A]); r = np.convolve(np.r_[r[-8:], r, r[:8]], np.ones(11) / 11, 'same')[8:-8]; R2 = np.maximum(R2, r); k = R2 + .004 + .016 * t + .05 * t ** 4 + (.004 + .013 * t) * np.sin(A * 21 + np.sin(A * 3 + ph[4]) * 1.5); W = lies[np.abs(lies[:, 2] - z) < .025][:, :2] - c; ang, rad = np.arctan2(W[:, 0], W[:, 1]), np.hypot(W[:, 0], W[:, 1]); k = np.minimum(k, [rad[np.abs((ang - a + np.pi) % (2 * np.pi) - np.pi) < .10].min(initial=9) - .022 for a in A]); rows.append(np.stack([c[0] + np.sin(A) * k, c[1] + np.cos(A) * k, np.full(nu, z)], 1)[show])
        out.append(sheet('robe', np.concatenate(rows), len(show), len(rows), False))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=1); void = bpy.context.object; void.name = 'void'; void.data.transform(mathutils.Matrix.Translation(head + q @ V((0, -.02, .028))) @ q.to_matrix().to_4x4() @ mathutils.Matrix.Diagonal((.076, .074, .098, 1))); [setattr(p, 'use_smooth', True) for p in void.data.polygons]
    bpy.data.objects.remove(hull); bpy.data.objects.remove(man); return out, void, ground, head
def baked(shade, name):
    """The fine cloth, and the thin one with its folds painted on: what is inside the hood is marked `dark`."""
    cl, void, ground, head = soul(shade, name)
    for o in cl: m = o.modifiers.new('s', 'SUBSURF'); m.levels = 1; settle(o)
    bpy.ops.object.select_all(action='DESELECT'); parts = [*cl, void]; tag = []
    for k, o in enumerate(parts): a = o.data.attributes.new('dark', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.full(len(o.data.vertices), float(o is void), np.float32)); o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); high = parts[0]; high.data.transform(mathutils.Matrix.Translation((0, 0, -ground))); [setattr(p, 'use_smooth', True) for p in high.data.polygons]
    low = high.copy(); low.data = high.data.copy(); low.name = name; bpy.context.scene.collection.objects.link(low); m = low.modifiers.new('d', 'DECIMATE'); m.ratio = int(os.environ.get('NEAR', 3600)) / sum(len(p.vertices) - 2 for p in low.data.polygons); settle(low); [setattr(p, 'use_smooth', True) for p in low.data.polygons]; unwrap(low)
    K.TILE = SIDE; n = bake_from(high, low, SIDE, 'NORMAL', .015); ao = bake_from(high, low, SIDE, 'AO', .015)[..., 0]; P = bake_from(high, low, SIDE, 'POS', .015) - 4; return low, n, ao, P, head.z - ground
if __name__ == '__main__':
    src, shade, out = sys.argv[1:4]; names = os.environ.get('ONLY', ','.join(POSES)).split(','); kept = []
    for name in names:
        low, n, ao, P, hz = baked(shade, name); hood = low.data.attributes['dark']; d = np.zeros(len(low.data.vertices), np.float32); hood.data.foreach_get('value', d); me = low.data; co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); fa = [tuple(p.vertices) for p in me.polygons]; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); kept.append((name, co.reshape(-1, 3), fa, uv.reshape(-1, 2), d, n, ao, P)); print('SOUL', name, len(fa), flush=True)
    bpy.ops.wm.read_factory_settings(use_empty=True); cols = int(np.ceil(np.sqrt(len(kept)))) if len(kept) != 6 else 3; rows = int(np.ceil(len(kept) / cols)); W, H = cols * SIDE, rows * SIDE; base, nor = np.ones((H, W, 4), np.float32), np.ones((H, W, 4), np.float32); nor[..., :3] = (.5, .5, 1)
    K.TILE = SIDE; lin = lambda k: np.tile(np.asarray(K.Image.open(f'{src}/linen_{k}.jpg').convert('RGB').resize((SIDE // 5,) * 2, K.Image.LANCZOS), np.float32) / 255, (6, 6, 1))[:SIDE, :SIDE]; weft, bump = lin('diff').mean(-1), lin('nor_gl')
    m = bpy.data.materials.new('soul'); m.use_nodes = True; nt = m.node_tree; pr = nt.nodes['Principled BSDF']; pr.inputs['Roughness'].default_value = .92; img = []
    for i, (name, co, fa, uv, d, n, ao, P) in enumerate(kept):
        r, c = divmod(i, cols); y0, x0 = r * SIDE, c * SIDE; g1, g2 = K.grain(P, 3 + i, (.22, 1), (.05, .5)), K.grain(P, 9 + i, (.018, 1), (.006, .6)); foot = np.clip(1 - P[..., 2] / .42 + g1 * .25, 0, 1)
        lum = (.40 + .60 * np.clip(ao * 1.1, 0, 1) ** 1.3) * (1 + g1 * .07 + g2 * .03) * (.75 + .25 * weft / weft.mean()); col = lum[..., None] * (np.array([.62, .61, .60]) * (1 - foot[..., None] * .62) + np.array([.20, .16, .125]) * foot[..., None] * .62); base[y0:y0 + SIDE, x0:x0 + SIDE, :3] = np.clip(col, 0, 1); mix = n + (bump - .5) * .55; nor[y0:y0 + SIDE, x0:x0 + SIDE, :3] = np.clip(mix, 0, 1)
    for k, a in (('base', base), ('nor', nor)):
        im = bpy.data.images.new(k, W, H); im.colorspace_settings.name = 'sRGB' if k == 'base' else 'Non-Color'; im.pixels.foreach_set(a[::-1].ravel()); im.pack(); t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; img.append(t)
    nt.links.new(img[0].outputs[0], pr.inputs['Base Color']); nn = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(img[1].outputs[0], nn.inputs['Color']); nt.links.new(nn.outputs[0], pr.inputs['Normal'])
    for i, (name, co, fa, uv, d, *_) in enumerate(kept):
        r, c = divmod(i, cols)
        for kind, most in (('', 0), ('-mid', int(os.environ.get('MID', 850))), ('-far', int(os.environ.get('FAR', 220)))):
            me = bpy.data.meshes.new(name); me.from_pydata(co.tolist(), [], fa); l = me.uv_layers.new(); l.data.foreach_set('uv', np.stack([(uv[:, 0] + c) / cols, (uv[:, 1] + rows - 1 - r) / rows], 1).astype(np.float32).ravel()); ca = me.color_attributes.new('Color', 'BYTE_COLOR', 'POINT'); v = 1 - d; ca.data.foreach_set('color', np.stack([v, v, v, np.ones_like(v)], 1).astype(np.float32).ravel()); me.materials.append(m); o = bpy.data.objects.new(name + kind, me); bpy.context.scene.collection.objects.link(o); [setattr(p, 'use_smooth', True) for p in me.polygons]
            if most: x = o.modifiers.new('d', 'DECIMATE'); x.ratio = most / len(fa); settle(o); print('THIN', name + kind, len(o.data.polygons))
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='AUTO', export_vertex_color='ACTIVE', export_yup=True); print('WROTE', out, os.path.getsize(out) / 1e6)
