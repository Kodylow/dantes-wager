"""python3 tools/assets/body.py hero|umbra <sources dir> <out.glb>
Builds a game body from credited sources: picks the parts, dresses them, thins them, binds them to the one skeleton (canon.py), and packs every texture into one atlas so a body is one draw call.
Needs `pip install bpy numpy pillow` (Python 3.13)."""
import sys, os, numpy as np, bpy, bmesh, mathutils
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from canon import NAMES, TREE, PARENT, FINGERS, straighten
from glb import Glb, Out
TILE = int(os.environ.get('TILE', 1024))
g2 = lambda b: np.stack([-b[..., 0], b[..., 2], b[..., 1]], -1)   # Blender (faces -Y, Z up) to game (faces -Z, Y up)

def settle(ob):
    """Applies every modifier for good."""
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); ob.modifiers.clear(); ob.data = me
class Body:
    """Gathers parts in metres, Blender axes, feet on the ground."""
    def __init__(s): s.parts = []; s.tiles = []
    def tile(s, base, rough, metal, normal): s.tiles.append((base, rough, metal, normal)); return len(s.tiles) - 1
    def add(s, ob, tile, tris=None, weights=None, tag=''):
        """ob: a Blender mesh object whose world matrix is final. Thinned to `tris`, keeping UVs."""
        me = ob.data; n = sum(len(p.vertices) - 2 for p in me.polygons)
        if tris and n > tris:
            m = ob.modifiers.new('thin', 'DECIMATE'); m.ratio = tris / n; m.use_collapse_triangulate = True; settle(ob)
        s.parts.append(dict(ob=ob, tile=tile, tag=tag))
def load(path):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); return [o for o in bpy.data.objects if o not in before]
def freeze(o, M):
    """Bakes a world matrix into the vertices and lets go of the parent."""
    W = M @ o.matrix_world; o.parent = None; o.data = o.data.copy(); o.data.transform(W); o.matrix_world = mathutils.Matrix.Identity(4)
    if W.determinant() < 0: o.data.flip_normals()
def mat(scale, move=(0, 0, 0)): return mathutils.Matrix.Translation(move) @ mathutils.Matrix.Diagonal((*([scale] * 3 if np.isscalar(scale) else scale), 1))
def sides(d):
    """Mirrors joints named Left* to Right*. Blender axes: the character's left is +X."""
    for k in list(d):
        if k.startswith('Left'): d['Right' + k[4:]] = (-d[k][0], d[k][1], d[k][2])
    return d
def armature(J):
    a = bpy.data.objects.new('rig', bpy.data.armatures.new('rig')); bpy.context.scene.collection.objects.link(a); bpy.context.view_layer.objects.active = a; bpy.ops.object.mode_set(mode='EDIT')
    tips = {'Head': (0, 0, .2), 'LeftToeBase': (.01, -.07, 0), 'RightToeBase': (-.01, -.07, 0)}; kid = {'Hips': 'Spine1', 'Chest': 'Neck1', 'LeftHand': 'LeftMiddle1', 'RightHand': 'RightMiddle1'}
    for n, p in TREE:
        if n == 'Root': continue
        b = a.data.edit_bones.new(n); b.head = J[n]; c = kid.get(n) or next((c for c, q in TREE if q == n), None)
        if c: b.tail = J[c]
        elif n in tips: b.tail = mathutils.Vector(J[n]) + mathutils.Vector(tips[n])
        else: b.tail = mathutils.Vector(J[n]) + (mathutils.Vector(J[n]) - mathutils.Vector(J[PARENT[n]])) * .8
        if p != 'Root': b.parent = a.data.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT'); return a
def heat(ob, rig):
    """Blender's bone-heat weights, the way an artist would start a rig."""
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
def weights(ob, me, names):
    W = np.zeros((len(me.vertices), len(names)), np.float32); gi = {g.index: names.index(g.name) for g in ob.vertex_groups if g.name in names}
    for v in me.vertices:
        for g in v.groups:
            if g.group in gi: W[v.index, gi[g.group]] += g.weight
    return W
def nearest(src_v, src_f, W, pts, k=12, near=.03):
    """Weights for clothes and armour: a smooth average of the body's skin round the nearest point."""
    from mathutils.kdtree import KDTree
    t = KDTree(len(src_v))
    for i, v in enumerate(src_v): t.insert(v, i)
    t.balance(); R = np.zeros((len(pts), W.shape[1]), np.float32)
    for i, p in enumerate(pts):
        for _, j, d in t.find_n(p, k): R[i] += W[j] / (d + near) ** 2
    return R / np.maximum(R.sum(1, keepdims=True), 1e-9)
def arrays(ob):
    """Triangles with split normals and UVs, one vertex per corner that differs."""
    dg = bpy.context.evaluated_depsgraph_get(); e = ob.evaluated_get(dg); me = bpy.data.meshes.new_from_object(e, depsgraph=dg); me.calc_loop_triangles(); n = len(me.loops)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); vi = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', vi)
    nr = np.empty(n * 3, np.float32); me.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3); uv = np.empty(n * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    tr = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', tr); return me, co, vi, nr, uv, tr
def tint(img, rgb, keep=.25, lift=1.0):
    """Recolours cloth, keeping its light and dark and a little of its own colour."""
    o = img.copy(); l = (o[..., :3] @ [.3, .59, .11])[..., None]; used = l[l > .03]; m = max(float(np.median(used)) if used.size else .1, .05); l = np.minimum(l, m * 1.7); o[..., :3] = np.clip((l / m) ** 1.15 * np.array(rgb) * lift * (1 - keep) + o[..., :3] * keep * np.array(rgb) / max(rgb), 0, 1); return o

def write(path, body, J, W, names, parent, extra, meta):
    """names: every joint, canon first. extra: joints of cloth and the like, name -> (parent, place in Blender axes)."""
    Jg = {k: g2(np.array(v, float)) for k, v in J.items()}; Jg['Root'] = np.zeros(3); A, T = straighten(Jg)
    for n, (p, at) in extra.items(): Jg[n] = g2(np.array(at, float)); A[n] = A[p]; T[n] = T[p] + A[p] @ (Jg[n] - Jg[p])
    low = min(T['LeftFoot'][1] - Jg['LeftFoot'][1], T['RightFoot'][1] - Jg['RightFoot'][1])  # straight legs reach lower than bent ones
    for n in T:
        if n != 'Root': T[n] = T[n] - [0, low, 0]
    o = Out(); idx = {}; P, N, U, WW, F, V, kind = [], [], [], [], [], [], []; base = 0; cols = 1 if len(body.tiles) == 1 else 2 if len(body.tiles) < 5 else 4; rows = -(-len(body.tiles) // cols)
    for q, w in zip(body.parts, W):
        me, co, vi, nr, uv, tr = arrays(q['ob']); key = np.round(np.concatenate([vi[:, None], nr * 50, uv * 8192], 1)).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
        c, r = q['tile'] % cols, q['tile'] // cols; u = uv[first]; P.append(g2(co[vi[first]])); N.append(g2(nr[first])); U.append(np.stack([(u[:, 0] + c) / cols, (1 - u[:, 1] + r) / rows], 1)); WW.append(w[vi[first]]); F.append(inv[tr] + base); base += len(first); V.append(q['uv1'][vi[first]] if 'uv1' in q else np.zeros((len(first), 2))); kind.append(q.get('mesh', 'body'))
    many = len(set(kind)) > 1; lots = [(k, np.cumsum([0] + [len(p) for p in P])[i], len(P[i]), F[i]) for i, k in enumerate(kind)]; P, N, U, WW, F, V = map(np.concatenate, (P, N, U, WW, F, V)); top = np.argsort(-WW, 1)[:, :4]; w4 = np.take_along_axis(WW, top, 1); w4[w4 < .02] = 0; w4 /= np.maximum(w4.sum(1, keepdims=True), 1e-6)
    q8 = np.round(w4 * 255).astype(np.int32); q8[:, 0] += 255 - q8.sum(1); top[q8 == 0] = 0
    sheet = [np.zeros((rows * TILE, cols * TILE, 4), np.float32), np.zeros((rows * TILE, cols * TILE, 3), np.float32), np.zeros((rows * TILE, cols * TILE, 3), np.float32)]; sheet[2][:] = (.5, .5, 1)
    for i, (b, r, m, n) in enumerate(body.tiles):
        y, x = i // cols * TILE, i % cols * TILE; s = (slice(y, y + TILE), slice(x, x + TILE)); sheet[0][s] = b; sheet[1][s] = np.stack([1 - body.sign[i] if getattr(body, 'sign', None) is not None else np.ones_like(r), r, m], -1); sheet[2][s] = n   # red: 0 where the sign is that lights with his anger
    order = names; 
    for i, n in enumerate(order): idx[n] = i; o.g['nodes'].append({'name': n, 'translation': np.round(T[n] - (T[parent[n]] if parent[n] else 0), 5).tolist()})
    for n in order:
        if parent[n]: o.g['nodes'][idx[parent[n]]].setdefault('children', []).append(idx[n])
    for h in ('Right', 'Left'):  # a fist closes round this point; the blade leaves it forwards
        sx = 1 if h == 'Right' else -1; o.g['nodes'].append({'name': h + 'Grip', 'translation': [sx * .085, -.03, 0], 'rotation': [0, -sx * .2955, 0, .9553]}); o.g['nodes'][idx[h + 'Hand']].setdefault('children', []).append(len(o.g['nodes']) - 1)
    ibm = []
    for n in order: M = np.eye(4); M[:3, :3] = A[n]; M[:3, 3] = -A[n] @ Jg[n]; ibm.append(M.T.reshape(16))
    o.g['skins'] = [{'joints': list(range(len(order))), 'inverseBindMatrices': o.acc(np.array(ibm, np.float32), 'MAT4'), 'skeleton': 0}]
    at = {'POSITION': o.acc(P.astype('f4'), 'VEC3', 34962, True), 'NORMAL': o.acc(N.astype('f4'), 'VEC3', 34962), 'TEXCOORD_0': o.acc(U.astype('f4'), 'VEC2', 34962), 'JOINTS_0': o.acc(top.astype('u1'), 'VEC4', 34962), 'WEIGHTS_0': o.acc(q8.astype('u1'), 'VEC4', 34962)}; o.g['accessors'][at['WEIGHTS_0']]['normalized'] = True
    if many: write_many(o, lots, P, N, U, V, top, q8, sheet, meta, path, order, extra, T); return
    o.g['materials'] = [{'name': 'body', 'doubleSided': True, 'alphaMode': 'MASK', 'alphaCutoff': .5, 'pbrMetallicRoughness': {'baseColorTexture': o.png(sheet[0], 'base'), 'metallicRoughnessTexture': o.png(sheet[1], 'orm')}, 'normalTexture': o.png(sheet[2], 'normal')}]
    o.g['meshes'] = [{'name': 'body', 'primitives': [{'attributes': at, 'indices': o.acc(F.astype('u4'), 'SCALAR', 34963), 'material': 0}]}]; o.g['nodes'].append({'name': 'Body', 'mesh': 0, 'skin': 0}); o.g['scenes'][0]['nodes'] = [0, len(o.g['nodes']) - 1]; o.g['asset']['extras'] = meta; o.save(path)
    print('WROTE', path, 'verts', len(P), 'tris', len(F) // 3, 'joints', len(order), 'MB', round(os.path.getsize(path) / 1e6, 1), 'hips', T['Hips'].round(3), 'height', round(float(P[:, 1].max()), 2))

def write_many(o, lots, P, N, U, V, top, q8, sheet, meta, path, order, extra, T):
    """A body in several meshes that share one skeleton and one material, so that parts can be hidden, cut free or shaded on their own. The second UV carries (number of the wound / 16, how deep in it) for whoever tears the skin."""
    o.g['materials'] = [{'name': 'body', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': o.png(sheet[0] if meta.get('masked') else sheet[0][..., :3], 'base'), 'metallicRoughnessTexture': o.png(sheet[1], 'orm')}, 'normalTexture': o.png(sheet[2], 'normal')}]; o.g['materials'] += [dict(o.g['materials'][0], name='hair', alphaMode='MASK', alphaCutoff=.4)] if meta.get('masked') else []; o.g['meshes'] = []; roots = [0]; n = 0
    for k in dict.fromkeys(x[0] for x in lots):
        own = [x for x in lots if x[0] == k]; v = np.concatenate([np.arange(a, a + m) for _, a, m, _ in own]); new = np.zeros(len(P), np.int64); new[v] = np.arange(len(v)); f = new[np.concatenate([x[3] for x in own])]
        at = {'POSITION': o.acc(P[v].astype('f4'), 'VEC3', 34962, True), 'NORMAL': o.acc(N[v].astype('f4'), 'VEC3', 34962), 'TEXCOORD_0': o.acc(U[v].astype('f4'), 'VEC2', 34962), 'TEXCOORD_1': o.acc(V[v].astype('f4'), 'VEC2', 34962), 'JOINTS_0': o.acc(top[v].astype('u1'), 'VEC4', 34962), 'WEIGHTS_0': o.acc(q8[v].astype('u1'), 'VEC4', 34962)}; o.g['accessors'][at['WEIGHTS_0']]['normalized'] = True
        o.g['meshes'].append({'name': k, 'primitives': [{'attributes': at, 'indices': o.acc(f.astype('u4'), 'SCALAR', 34963), 'material': int(k in meta.get('masked', ()))}]}); o.g['nodes'].append({'name': k, 'mesh': len(o.g['meshes']) - 1, 'skin': 0}); roots.append(len(o.g['nodes']) - 1); n += len(f) // 3; print(k, len(f) // 3)
    o.g['scenes'][0]['nodes'] = roots; o.g['asset']['extras'] = meta; o.save(path); print('WROTE', path, 'tris', n, 'joints', len(order), 'MB', round(os.path.getsize(path) / 1e6, 1))
