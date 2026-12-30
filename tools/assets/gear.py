"""python3 gear.py <figure.npz> spear|hook <out.glb>
Iron of Dante's that was grown from pictures of ours: laid out in the hand's own space, thinned, with its own maps. spear: the head alone, from z -1.2 to the point at -1.6. hook: origin at its eye, the point of it forwards along +Z, as the chain runs."""
import os, sys; os.environ.setdefault('TILE', '1024')
import numpy as np, bpy
import grown as G
from body import arrays
from glb import Out
from head import get
TILE = G.TILE
def lay(v, what):
    """Grown standing on its foot or hanging from its eye: turned to game axes, x to the side, y up, z back."""
    if what == 'spear': lo, hi = v[:, 2].min(), v[:, 2].max(); ring = lo + .165 * (hi - lo); k = .40 / (hi - ring); return np.stack([v[:, 0], v[:, 1], -1.2 - (v[:, 2] - ring)], 1) * [1, 1, 1] if 0 else np.stack([v[:, 0] * k, v[:, 1] * k, -1.2 - (v[:, 2] - ring) * k], 1)
    hi, lo = v[:, 2].max(), v[:, 2].min(); k = .42 / (hi - lo); return np.stack([v[:, 1] * k, v[:, 0] * k, (hi - v[:, 2]) * k - .012], 1)
def gear(path, what, out, tris=2900):
    bpy.ops.wm.read_factory_settings(use_empty=True); import hawk as K, fast_simplification as fs; v, f, a = K.figure(path); p = lay(v, what).astype(np.float32)
    if np.linalg.det(np.linalg.lstsq(v - v.mean(0), p - p.mean(0), rcond=None)[0]) < 0: f = f[:, ::-1]
    grew = K.mesh(p, f, a, 'raw'); high = G.sealed(grew, .0011, .003); G.dressed(high, grew, .0011); G.ironed(high, 8); hv = get(high.data.vertices, 'co'); hf = np.empty(len(high.data.loops), np.int32); high.data.loops.foreach_get('vertex_index', hf); w, g = fs.simplify(hv, hf.reshape(-1, 3), target_count=tris, agg=4)
    low = bpy.data.objects.new('gear', bpy.data.meshes.new('gear')); low.data.from_pydata(w.tolist(), [], g.tolist()); low.data.validate(); bpy.context.scene.collection.objects.link(low); low.data.polygons.foreach_set('use_smooth', np.ones(len(low.data.polygons), bool)); G.charted(low); got = G.laid(high, low, .005, G.polished(high, .008)); ao = G.aired(low); col, rough, metal, nm = G.worn(np.clip(got['coat'], 0, 1), np.clip(got['feel'][..., 1] * .8 + .16, .28, .95), got['feel'][..., 0], got['n'], ao, got['P'] * 3, .5, 0, .1); col = np.clip(col * (.5 + .5 * ao)[..., None] * 1.35, 0, 1)
    me, co, vi, nr, uv, tr = arrays(low); key = np.round(np.concatenate([vi[:, None], nr * 50, uv * 8192], 1)).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); o = Out(); u = uv[first]
    o.g['materials'] = [{'name': what, 'pbrMetallicRoughness': {'baseColorTexture': o.png(col, 'base'), 'metallicRoughnessTexture': o.png(np.stack([np.ones_like(rough), rough, metal], -1), 'orm')}, 'normalTexture': o.png(nm, 'normal')}]
    at = {'POSITION': o.acc(co[vi[first]].astype('f4'), 'VEC3', 34962, True), 'NORMAL': o.acc(nr[first].astype('f4'), 'VEC3', 34962), 'TEXCOORD_0': o.acc(np.stack([u[:, 0], 1 - u[:, 1]], 1).astype('f4'), 'VEC2', 34962)}; o.g['meshes'] = [{'name': what, 'primitives': [{'attributes': at, 'indices': o.acc(inv[tr].astype('u4'), 'SCALAR', 34963), 'material': 0}]}]; o.g['nodes'] = [{'name': 'Weapon', 'mesh': 0}]; o.g['scenes'][0]['nodes'] = [0]; o.save(out); print('WROTE', out, len(tr) // 3, 'triangles', co.min(0).round(3), co.max(0).round(3))
if __name__ == '__main__': gear(*sys.argv[1:])
