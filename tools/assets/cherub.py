"""python3 tools/assets/cherub.py <folder of raw bodies> <eagle.glb> <faces.glb> <body.glb>
What a cherub has that no man has (Ezekiel 1:10): the face of a lion on the right side, of an ox on the left, and of an eagle, here over the brow; the man's own face stays in the dark of the hood. All three rest on one bone, `Root`, which goes where the head is, in metres.
The lion is the one from beasts.py and the ox the Minotaur's own head, so they must be built first. A ruff of feathers (cut from the sheet of wings.py) hides where they join."""
import sys, os, numpy as np, bpy, bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import beasts, wings; from beasts import unit, smooth; from glb import Glb
R = np.random.default_rng(5)
beasts.PAR = {'Root': None}; beasts.NAMES = ['Root']; wings.NAMES = ['Root']; wings.IX = {'Root': 0}
def turn(x=0, y=0, z=0):
    c, s = np.cos(np.radians([x, y, z])), np.sin(np.radians([x, y, z])); return np.array([[c[1], 0, s[1]], [0, 1, 0], [-s[1], 0, c[1]]]) @ np.array([[1, 0, 0], [0, c[0], -s[0]], [0, s[0], c[0]]]) @ np.array([[c[2], -s[2], 0], [s[2], c[2], 0], [0, 0, 1]])
def head(path, take, keep):
    """Everything of a body that its head carries. `take` names its meshes and what they are: 0 skin, 1 eye, 2 horn or beak."""
    G = Glb(path); N = [G.g['nodes'][j]['name'] for j in G.g['skins'][0]['joints']]; own = [i for i, n in enumerate(N) if n in ('Head', 'Jaw')]; V, F, K, o = [], [], [], 0
    for m in G.g['meshes']:
        if m['name'] not in take: continue
        for p in m['primitives']:
            a = p['attributes']; v = G.acc(a['POSITION']).astype(float); w = G.acc(a['WEIGHTS_0']).astype(float); s = (w * np.isin(G.acc(a['JOINTS_0']), own)).sum(1) / w.sum(1) > .5; s &= keep(v); f = G.acc(p['indices']).reshape(-1, 3).astype(int); f = f[s[f].all(1)]; V.append(v); F.append(f + o); K.append(np.full(len(v), take[m['name']])); o += len(v)
    ib = G.acc(G.g['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float); at = np.linalg.inv(ib[N.index('Head')])[:3, 3]; return np.concatenate(V) - at, np.concatenate(F), np.concatenate(K)
def eagle(path):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=path); V, F, K, o = [], [], [], 0
    for m in bpy.context.scene.objects:
        if m.type != 'MESH' or not any(k in m.name for k in ('Cube.001', 'Cube.002', 'Cube.003', 'Sphere')): continue
        me = m.data; me.calc_loop_triangles(); v = np.array([m.matrix_world @ x.co for x in me.vertices]); V.append(v); F.append(np.array([t.vertices for t in me.loop_triangles]) + o); K.append(np.full(len(v), 1 if 'Sphere' in m.name else 0 if 'Cube.001' in m.name else 2)); o += len(v)
    V, F, K = np.concatenate(V), np.concatenate(F), np.concatenate(K); V = V[:, [0, 2, 1]] * [1, 1, -1]; e, b = V[K == 1].mean(0), V[K == 2].mean(0); d = b - e; d[1] = 0; a = np.arctan2(d[0], -d[2]); V = (V - e) @ turn(y=np.degrees(a)).T if abs(np.degrees(a)) > 1 else V - e; b = V[K == 2].mean(0)
    k = 1 / abs(V[K == 2][:, 2].min()); V = V * k; print('eagle beak', V[K == 2].min(0).round(2), V[K == 2].max(0).round(2)); s = V[:, 2] < 1.6; return V, F[s[F].all(1)], K
def thin(V, F, K, n):
    """Fewer triangles, the kinds kept apart."""
    out = []
    for k in np.unique(K):
        f = F[(K[F] == k).all(1)]
        if not len(f): continue
        u, ix = np.unique(f, return_inverse=True); q, j = np.unique(np.round(V[u], 5), axis=0, return_inverse=True); f = j.ravel()[ix.reshape(-1, 3)]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
        me = bpy.data.meshes.new('m'); me.from_pydata(q.tolist(), [], f.tolist()); me.validate(); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); want = n if k == 0 else n * .22; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, want / len(f)); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; e.calc_loop_triangles()
        out.append((np.array([x.co for x in e.vertices]), np.array([x.normal for x in e.vertices]), np.array([t.vertices for t in e.loop_triangles]), k))
    return out
def dark(v, n):
    """How deep in a fold each point lies: 1 on a ridge, 0 in a crease."""
    from scipy.spatial import cKDTree
    d, i = cKDTree(v).query(v, 14); q = (((v[i] - v[:, None]) * n[:, None]).sum(-1) / np.maximum(d, 1e-6))[:, 1:].mean(1); return np.clip(.5 - q * 1.6, 0, 1)
def place(parts, scale, at, M):
    out = []
    for v, n, f, k in parts:
        a = dark(v, n); c = np.stack([a, np.full(len(v), k == 1), np.full(len(v), k == 2)], 1).astype(float); v2 = v * scale @ M.T + at; out.append(dict(v=v2, n=unit(n @ M.T), uv=np.zeros((len(v), 2)), w=np.ones((len(v), 1)), f=f, c=c, to='faces'))
    return out
def ruff(c, axis, r, n, long, rows=3):
    """Rings of feathers round a neck, lying back along `axis`, away from the face."""
    out = []; axis = unit(np.array(axis, float)); a = unit(np.cross(axis, [0, 1, .01])); b = np.cross(axis, a)
    for j in range(rows):
        for i in range(n):
            t = (i + .5 * (j % 2) + R.uniform(-.2, .2)) / n * 2 * np.pi; o = a * np.cos(t) + b * np.sin(t); p = np.array(c) + o * r * (1 + .22 * j) + axis * .028 * j; out.append(wings.feather(p, axis * (.75 - .1 * j) + o * .55 + [0, -.25, 0] + R.normal(0, .10, 3), o, long * R.uniform(.75, 1.25), long * .34, 2 if R.random() < .75 else 3, {'Root': 1}, cam=-.10, rows=3, tone=R.uniform(.8, 1.05)))
    for p in out: p['to'] = 'ruff'
    return out
def burnt(src, out):
    """The hooded body, gone through fire: cloth and iron black, and what was bright metal now old gold."""
    import io; from PIL import Image; from glb import Out
    G = Glb(src); g = G.g; im = lambda i: np.asarray(G.image(i).convert('RGBA'), np.float32) / 255; mt = g['materials'][0]; c = im(mt['pbrMetallicRoughness']['baseColorTexture']['index']); mr = im(mt['pbrMetallicRoughness']['metallicRoughnessTexture']['index']); l = c[..., :3].mean(-1, keepdims=True); iron = mr[..., 2:3]
    cloth = l * np.array([.30, .27, .31]) + .006; metal = np.clip(l * 1.25, 0, 1) ** 1.5 * np.array([.95, .66, .30]) + .012; c = np.concatenate([cloth * (1 - iron) + metal * iron, c[..., 3:]], -1); f = io.BytesIO(); Image.fromarray((np.clip(c, 0, 1) * 255 + .5).astype('u1')).save(f, 'PNG', compress_level=1)
    o = Out(); o.g = g; o.b = bytearray(G.b); i = g['textures'][mt['pbrMetallicRoughness']['baseColorTexture']['index']]['source']; g['images'][i]['bufferView'] = o.view(f.getvalue()); g['images'][i]['mimeType'] = 'image/png'; o.save(out)
if __name__ == '__main__':
    raw, bird, out = sys.argv[1:4]; burnt(f'{raw}/umbra-hood.glb', sys.argv[4]); E = eagle(bird); L = head(f'{raw}/lion.glb', {'coat': 0, 'glass': 1}, lambda v: v[:, 2] < -.66); O = head(f'{raw}/minotaur.glb', {'skin': 0, 'hornL': 2, 'hornR': 2}, lambda v: v[:, 1] > 1.36)
    for n, h in (('eagle', E), ('lion', L), ('ox', O)): u = np.unique(h[1]); print(n, len(h[1]), h[0][u].min(0).round(2), h[0][u].max(0).round(2))
    parts = place(thin(*L, 3200), .86, np.array([.125, .055, .03]), turn(y=-68, x=4)) + place(thin(*O, 3200), .50, np.array([-.125, .05, .03]), turn(y=68, x=4)) + place(thin(*E, 2600), .125, np.array([0, .30, -.03]), turn(x=-14))
    parts += ruff((.165, .035, .005), (-.80, -.10, .45), .092, 17, .15) + ruff((-.16, .03, .005), (.80, -.10, .45), .080, 17, .14) + ruff((0, .275, -.005), (0, -.70, .65), .066, 14, .16, 4)
    beasts.write(out, parts, {'Root': np.zeros(3)}, {'faces': dict(pbr={'roughnessFactor': .6}), 'ruff': dict(doubleSided=True)}, {})
