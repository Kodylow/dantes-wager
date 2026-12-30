"""python3 tools/assets/holds.py raw.glb out.json : places to climb a giant. Each hold is on the real surface, given in its bone's own measures, so it moves with him: { name, bone, at, out }."""
import sys, json, struct, numpy as np
B = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', B[12:16])[0]; J = json.loads(B[20:20 + n]); D = B[28 + n:]
def acc(i): a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; t = {5126: np.float32, 5123: np.uint16, 5121: np.uint8}[a['componentType']]; k = {'VEC3': 3, 'VEC4': 4, 'VEC2': 2}[a['type']]; w = np.dtype(t).itemsize * k; st = v.get('byteStride', w); o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.stack([np.frombuffer(D, t, k, o + q * st) for q in range(a['count'])]) if st != w else np.frombuffer(D, t, k * a['count'], o).reshape(-1, k)
at, up = {}, {c: i for i, x in enumerate(J['nodes']) for c in x.get('children', [])}
def world(i): t = np.array(J['nodes'][i].get('translation', [0, 0, 0]), float); return t + world(up[i]) if i in up else t
bone = {x['name']: world(i) for i, x in enumerate(J['nodes'])}; P, N = {}, {}
for m in J['meshes']: q = [(acc(p['attributes']['POSITION']), acc(p['attributes']['NORMAL'])) for p in m['primitives']]; P[m['name']], N[m['name']] = [np.concatenate(x) for x in zip(*q)]
S = J['skins'][0]; v = J['bufferViews'][J['accessors'][S['inverseBindMatrices']]['bufferView']]; I = np.frombuffer(D, np.float32, 16 * len(S['joints']), v.get('byteOffset', 0)).reshape(-1, 4, 4).transpose(0, 2, 1); M = I.copy(); M[:, :3, 3] += np.array([world(i) for i in S['joints']])
for m in J['meshes']:   # from the pose he was carved in to the rest pose
    p = m['primitives'][0]['attributes']; j, w = acc(p['JOINTS_0']), acc(p['WEIGHTS_0']).astype(float); w /= w.sum(1, keepdims=True); K = np.einsum('vk,vkab->vab', w, M[j]); a = m['name']; P[a] = np.einsum('vab,vb->va', K[:, :3, :3], P[a]) + K[:, :3, 3]; N[a] = np.einsum('vab,vb->va', K[:, :3, :3], N[a])
def hold(name, b, target, out, mesh='skin', r=.012):
    out = np.array(out, float); out /= np.linalg.norm(out); d = P[mesh] - target; side = np.linalg.norm(d - (d @ out)[:, None] * out, axis=1); ok = (side < r) & (N[mesh] @ out > .2)
    if not ok.any(): ok = np.zeros(len(d), bool); ok[(side + (N[mesh] @ out < 0) * 9).argmin()] = True
    i = np.where(ok)[0][(d[ok] @ out).argmax()]; k = N[mesh][ok & (np.abs(d @ out - d[i] @ out) < .02)].mean(0); k /= np.linalg.norm(k); return dict(name=name, bone=b, at=[round(float(x), 4) for x in P[mesh][i] - bone[b]], out=[round(float(x), 3) for x in k])
L = lambda a, b, t: bone[a] * (1 - t) + bone[b] * t; H = []
for s in ('Left', 'Right'):
    for i in range(7): H.append(hold(f'{s}ForeArm_{i}', s + 'ForeArm', L(s + 'ForeArm', s + 'Hand', .08 + i * .13), (0, 1, 0)))
    for i in range(6): H.append(hold(f'{s}Arm_{i}', s + 'Arm', L(s + 'Arm', s + 'ForeArm', .95 - i * .16), (0, 1, 0)))
    for i in range(3): H.append(hold(f'{s}Shoulder_{i}', s + 'Shoulder', L(s + 'Shoulder', s + 'Arm', .9 - i * .3), (0, 1, 0)))
if 'strap' in P:   # up the breast from his right hip to his left shoulder
    f = P['strap'][:, 2] < np.median(P['strap'][:, 2]); y = P['strap'][f][:, 1]
    for i in range(9): h = y.min() + (y.max() - y.min()) * (.06 + i * .11); k = f & (np.abs(P['strap'][:, 1] - h) < .012); H.append(hold(f'Strap_{i}', 'Chest' if h > bone['Chest'][1] else 'Spine2', P['strap'][k].mean(0), (0, 0, -1), 'strap'))
bz = P['skin'][(np.abs(P['skin'][:, 0]) < .03) & (P['skin'][:, 1] > bone['Beard_2'][1] - .08) & (P['skin'][:, 1] < bone['Jaw'][1])]
for i in range(8): y = bone['Beard_2'][1] - .06 + i * .032; b = min(('Jaw', 'Beard_0', 'Beard_1', 'Beard_2'), key=lambda n: abs(bone[n][1] - .02 - y)); H.append(hold(f'Beard_{i}', b, np.array([0, y, bone[b][2]]), (0, 0, -1)))
json.dump(H, open(sys.argv[2], 'w')); print(len(H), 'holds'); [print(h) for h in H[::4]]
