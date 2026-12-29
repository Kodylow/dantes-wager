"""python3 tools/assets/weapon.py sword|corpse-sword <sources dir> <out.glb>
A blade in the hand's own space: the grip at the origin, the edges along X, the way the knuckles strike, the point forwards (-Z)."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from body import *
def write_plain(path, ob, maps, R, S, at):
    me, co, vi, nr, uv, tr = arrays(ob); key = np.round(np.concatenate([vi[:, None], nr * 50, uv * 8192], 1)).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    P = (co[vi[first]] - at) @ R.T * S; N = nr[first] @ R.T; o = Out(); b, r, m, n = maps
    o.g['materials'] = [{'name': 'blade', 'pbrMetallicRoughness': {'baseColorTexture': o.png(b[..., :3], 'base'), 'metallicRoughnessTexture': o.png(np.stack([np.ones_like(r), r, m], -1), 'orm')}, 'normalTexture': o.png(n, 'normal')}]
    u = uv[first]; at_ = {'POSITION': o.acc(P.astype('f4'), 'VEC3', 34962, True), 'NORMAL': o.acc(N.astype('f4'), 'VEC3', 34962), 'TEXCOORD_0': o.acc(np.stack([u[:, 0], 1 - u[:, 1]], 1).astype('f4'), 'VEC2', 34962)}
    o.g['meshes'] = [{'name': 'weapon', 'primitives': [{'attributes': at_, 'indices': o.acc(inv[tr].astype('u4'), 'SCALAR', 34963), 'material': 0}]}]; o.g['nodes'] = [{'name': 'Weapon', 'mesh': 0}, {'name': 'Tip', 'translation': [0, 0, float(P[:, 2].min())]}]; o.g['scenes'][0]['nodes'] = [0, 1]; o.save(path); print('WROTE', path, 'tris', len(tr) // 3, P.min(0).round(2), P.max(0).round(2))
def blade(src, out, file, mesh, mat_i, tris, length, grip):
    """The longest side is the blade, the next the crossguard. The heavier end is the hilt."""
    bpy.ops.wm.read_factory_settings(use_empty=True); G = Glb(f'{src}/{file}'); o = next(x for x in load(f'{src}/{file}') if x.type == 'MESH' and x.data.name.startswith(mesh)); freeze(o, mat(1)); v = np.array([x.co for x in o.data.vertices]); c = v.mean(0); _, _, V = np.linalg.svd(v - c, full_matrices=False); a = (v - c) @ V[0]; wide = np.abs((v - c) @ V[1]); guard = a[wide > wide.max() * .9].mean(); s = -1 if guard > (a.max() + a.min()) / 2 else 1; z = V[0] * s; a = a * s; guard *= s; S = length / (a.max() - a.min())
    x = V[1]; y = np.cross(z, x); R = np.stack([x, y, -z])   # along the guard and the edges, across the flat, back along the blade
    if np.linalg.det(R) < 0: R[1] *= -1
    n = sum(len(p.vertices) - 2 for p in o.data.polygons); at = c + z * (guard - grip / S)
    if n > tris: o.modifiers.new('t', 'DECIMATE').ratio = tris / n; settle(o)
    write_plain(out, o, G.maps(mat_i, 1024), R, S, at)
def axe(src, out, length=1.95, grip=.42):
    """The knight's great axe. The haft runs forwards from the right hand; the two edges lie along X."""
    bpy.ops.wm.read_factory_settings(use_empty=True); G = Glb(f'{src}/002a90cb.glb'); o = next(x for x in load(f'{src}/002a90cb.glb') if x.type == 'MESH' and x.name.startswith('Axe')); freeze(o, mat(1)); v = np.array([x.co for x in o.data.vertices]); c = v.mean(0); _, _, V = np.linalg.svd(v - c, full_matrices=False); z = V[0]; a = (v - c) @ z; wide = np.abs((v - c) @ V[1])
    if a[wide > wide.max() * .8].mean() < 0: z = -z; a = -a
    # the haft itself, not the average of the whole axe, is the line the hands hold
    h = wide < wide.max() * .3; h &= a < a.max() - (a.max() - a.min()) * .4; hc = (v[h].min(0) + v[h].max(0)) / 2; _, _, H = np.linalg.svd(v[h] - v[h].mean(0), full_matrices=False); z = H[0] * np.sign(H[0] @ z); a = (v - hc) @ z; x = V[1] - z * (V[1] @ z); x /= np.linalg.norm(x); y = np.cross(z, x); R = np.stack([x, y, -z]); S = length / (a.max() - a.min())
    if np.linalg.det(R) < 0: R[1] *= -1
    write_plain(out, o, G.maps(4, 1024), R, S, v[h].mean(0) + z * ((a.min() + grip / S) - (v[h].mean(0) - hc) @ z))
if __name__ == '__main__':
    k, src, out = sys.argv[1:4]
    if k == 'sword': blade(src, out, '80fa91fc.glb', 'Object_0', 0, 6000, .98, .06)
    elif k == 'axe': axe(src, out)
    else: blade(src, out, 'a3f7b442.glb', 'sword_sword', 3, 2000, 1.12, .07)
