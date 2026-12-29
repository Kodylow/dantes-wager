"""python3 tools/assets/beasts.py <leopard|lion|wolf|hound> <source.glb> <out.glb>
The three beasts of the Dark Wood, off three different benches, and the hell-hound (the wolf again, flayed of her coat and spiked down the back), given one skeleton (paws.py moves it), one length from chest to rump, and hair that stands off the body where theirs was only painted.
Bones rest unturned; the beast faces -Z with its feet on the ground."""
import sys, os, re, io, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import Glb, Out
from PIL import Image
LEG = [('Fore', 5), ('Hind', 4)]
PAR = {'Root': None, 'Hips': 'Root', 'Spine1': 'Hips', 'Spine2': 'Spine1', 'Chest': 'Spine2', 'Neck1': 'Chest', 'Neck2': 'Neck1', 'Head': 'Neck2', 'Jaw': 'Head', 'EarL': 'Head', 'EarR': 'Head', 'Tail1': 'Hips', **{f'Tail{i}': f'Tail{i - 1}' for i in range(2, 7)}}
for k, n in LEG:
    for s in 'LR':
        for i in range(1, n + 1): PAR[f'{k}{s}{i}'] = f'{k}{s}{i - 1}' if i > 1 else ('Chest' if k == 'Fore' else 'Hips')
NAMES = list(PAR)
def sides(d): return {k.replace('@', s): v.replace('@', s) for k, v in d.items() for s in 'LR'} if d else {}
SRC = {
 'leopard': dict(credit='91c61c32', yaw=None, map={r'Root_M': 'Hips', r'Spine1_M': 'Spine1', r'Spine2_M': 'Spine2', r'Chest_M': 'Chest', r'Neck_M': 'Neck1', r'Neck2_M': 'Neck2', r'Head_M': 'Head', r'Jaw_M': 'Jaw', r'Ear1_L': 'EarL', r'Ear4_R': 'EarR', 'Tail0_M': 'Tail1', 'Tail8_M': 'Tail2', 'Tail10_M': 'Tail3', 'Tail12_M': 'Tail4', 'Tail14_M': 'Tail5', 'Tail15_M': 'Tail6', **sides({'Scapula_@': 'Fore@1', 'Shoulder_@': 'Fore@2', 'Elbow_@': 'Fore@3', 'Wrist_@': 'Fore@4', 'MiddleFinger1_@': 'Fore@5', 'Fingers1_@': 'Fore@4', 'IndexFinger1_@': 'Fore@5', 'RingFinger1_@': 'Fore@5', 'PinkyFinger1_@': 'Fore@5', 'Hip_@': 'Hind@1', 'Knee_@': 'Hind@2', 'Ankle_@': 'Hind@3', 'Toes1_@': 'Hind@4'})}),
 'lion': dict(credit='84d56e6c', map={'Coluna1': 'Hips', 'Coluna2': 'Spine1', 'Coluna3': 'Spine2', 'Coluna4': 'Chest', 'Pescoco1': 'Neck1', 'Pescoco3': 'Neck2', 'Cabeca': 'Head', 'Maxilar': 'Jaw', 'Orelha.L': 'EarL', 'Orelha.R': 'EarR', 'Rabo1': 'Tail1', 'Rabo3': 'Tail2', 'Rabo5': 'Tail3', 'Rabo7': 'Tail4', 'Rabo8': 'Tail5', 'Rabo9': 'Tail6', **sides({'Clavicula.@': 'Fore@1', 'Braco.@': 'Fore@2', 'Antebraco.@': 'Fore@3', 'Mao1.@': 'Fore@4', 'Mao2.@': 'Fore@5', 'Femur.@': 'Hind@1', 'Canela.@': 'Hind@2', 'Metatarso.@': 'Hind@3', 'Pe.@': 'Hind@4'})}),
 'wolf': dict(credit='9e7aceac', map={'Spine_06': 'Hips', 'Spine_05': 'Spine1', 'Spine_04': 'Spine2', 'Spine_02': 'Chest', 'Spine_01': 'Neck1', 'Neck': 'Neck2', 'Head': 'Head', 'JawnUp': 'Head', 'JawnDown': 'Jaw', 'Ear_L': 'EarL', 'Ear_R': 'EarR', 'Root': 'Hips', 'Tail_01': 'Tail1', 'Tail_03': 'Tail2', 'Tail_05': 'Tail3', 'Tail_07': 'Tail4', 'Tail_08': 'Tail5', 'Tail_09': 'Tail6', **sides({'ShoulderFront_@': 'Fore@1', 'UperArmFront_@': 'Fore@2', 'LowerArmFront_@': 'Fore@3', 'WristFront_@': 'Fore@4', 'PawFront_@': 'Fore@5', 'ShoulderBack_@': 'Hips', 'UperArmBack_@': 'Hind@1', 'LowerArmBack_@': 'Hind@3', 'WristBack_@': 'Hind@3', 'PawBack_@': 'Hind@4'})}),
}
SRC['hound'] = SRC['wolf']; CUR = ('wolf', 'hound')
smooth = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1)); unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def load(who, src):
    """Vertices as they were bound, weights on our bones, and where our bones stand."""
    G = Glb(src); g = G.g; N = g['nodes']; sk = g['skins'][0]; up = {c: i for i, n in enumerate(N) for c in n.get('children', [])}; M = SRC[who]['map']; strip = lambda n: re.sub(r'_\d+$', '', n)
    def ours(j):
        while j is not None:
            n = strip(N[j].get('name', ''))
            if n in M: return M[n]
            j = up.get(j)
        return 'Hips'
    bone = [ours(j) for j in sk['joints']]; ib = G.acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float); at = np.linalg.inv(ib)[:, :3, 3]; J = {}
    for j, p in zip(sk['joints'], at):
        n = strip(N[j].get('name', ''))
        if n in M and M[n] not in J and n not in ('Root', 'JawnUp', 'ShoulderBack_L', 'ShoulderBack_R', 'Fingers1_L', 'Fingers1_R', 'IndexFinger1_L', 'IndexFinger1_R'): J[M[n]] = p
    parts = []; T = np.array([NAMES.index(b) for b in bone])
    for n in N:
        if 'mesh' not in n or 'skin' not in n: continue
        for p in g['meshes'][n['mesh']]['primitives']:
            a = p['attributes']; W = np.zeros((len(v := G.acc(a['POSITION'])), len(NAMES))); w = G.acc(a['WEIGHTS_0']).astype(float); w = w / w.sum(1, keepdims=True); jj = T[G.acc(a['JOINTS_0']).astype(int)]
            for k in range(4): np.add.at(W, (np.arange(len(v)), jj[:, k]), w[:, k])
            m = g['materials'][p['material']]; tc = (m.get('pbrMetallicRoughness', {}).get('baseColorTexture') or {}).get('texCoord', 0); parts.append(dict(name=m['name'], v=v.astype(float), n=unit(G.acc(a['NORMAL']).astype(float)), uv=G.acc(a[f'TEXCOORD_{tc}']).astype(float), w=W, f=G.acc(p['indices']).reshape(-1, 3).astype(int), mat=p['material']))
    return G, parts, J
def settle(who, parts, J):
    """Head to -Z, middle of the body over the origin, feet on 0, one long from chest to rump."""
    d = J['Head'] - J['Hips']; a = np.arctan2(d[0], d[2]) + np.pi; c, s = np.cos(-a), np.sin(-a); R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); body = parts[0]
    for p in parts: p['v'], p['n'] = p['v'] @ R.T, p['n'] @ R.T
    J = {k: R @ v for k, v in J.items()}; trunk = body['w'][:, [NAMES.index(b) for b in ('Hips', 'Spine1', 'Spine2', 'Chest', 'ForeL1', 'ForeR1', 'ForeL2', 'ForeR2', 'HindL1', 'HindR1')]].sum(1) > .8; z = body['v'][trunk][:, 2]; k = 1 / (np.percentile(z, 99.6) - np.percentile(z, .4)); o = np.array([(J['Hips'][0] + J['Chest'][0]) / 2, np.percentile(body['v'][:, 1], .3), (z.max() + z.min()) / 2])
    for p in parts: p['v'] = (p['v'] - o) * k
    J = {b: (v - o) * k for b, v in J.items()}; J['Root'] = np.zeros(3); return J
def move(p, a, b, w):
    """Weight w of what bone a carried goes to bone b."""
    A, B = NAMES.index(a), NAMES.index(b); t = p['w'][:, A] * w; p['w'][:, A] -= t; p['w'][:, B] += t
def tuft(seed=3, n=4, size=512):
    """Four locks of hair side by side, root at the top, each thinning to a few strands."""
    r = np.random.default_rng(seed); W = size // n; A = np.zeros((size, size)); L = np.zeros((size, size)); y = np.arange(size)
    for k in range(n):
        for i in range(170):
            x0 = W * (k + .5) + r.normal() * W * .20; tip = x0 + (x0 - W * (k + .5)) * r.uniform(-.7, .3) + r.normal() * W * .10; end = size * np.clip(r.normal(.78, .16), .3, .99); t = y / end; x = x0 + (tip - x0) * t ** 1.6 + np.sin(t * r.uniform(1, 4) + r.uniform(0, 6)) * W * .02; h = (1 - t ** 2) * r.uniform(.8, 2.2); lum = r.uniform(.45, 1.)
            for dx in range(-3, 4):
                xi = np.round(x + dx).astype(int); ok = (t < 1) & (xi > W * k + 1) & (xi < W * (k + 1) - 2) & (np.abs(xi - x) < h); A[y[ok], xi[ok]] = 1; L[y[ok], xi[ok]] = lum * (.55 + .45 * t[ok]) * (1 - .25 * np.abs(xi - x)[ok] / 3)
    m = L[A > 0].mean(); L = np.where(A > 0, L, m); return np.dstack([L, L, L, A])
def hair(P, N, W, D, long, wide, tint, rng, rows=2, droop=.35, soft=0):
    """One lock a point: it leaves along D, and its weight bends it down."""
    n = len(P); S = unit(np.cross(D, N + rng.normal(0, .35, N.shape))); v, nn, uv, w, c, f = [], [], [], [], [], []; k = rng.integers(0, 4, n)
    for i in range(rows + 1):
        t = i / rows; q = P + D * (long * t)[:, None] + np.outer(-droop * long * t * t, [0, 1, 0]); h = (wide * (1 - .35 * t))[:, None] * S
        for s in (-1, 1): v.append(q + h * s); nn.append(unit(N * (.8 + soft) + D * .3 + S * s * .35 * (1 - soft))); uv.append(np.stack([(k + .5 + s * .48) / 4, np.full(n, t * .98 + .01)], 1)); w.append(W); c.append(tint * (.5 + .5 * min(1, t * 2)))
    o = lambda i, s: np.arange(n) + n * (2 * i + s)
    for i in range(rows): f += [np.stack([o(i, 0), o(i, 1), o(i + 1, 0)], 1), np.stack([o(i, 1), o(i + 1, 1), o(i + 1, 0)], 1)]
    f += [x[:, ::-1] for x in f]   # both faces drawn as faces, so that the far one is not lit from behind
    return dict(name='hair', v=np.concatenate(v), n=np.concatenate(nn), uv=np.concatenate(uv), w=np.concatenate(w), c=np.concatenate(c), f=np.concatenate(f), mat=None)
def scatter(p, density, n, rng):
    """n points over the skin, thick where density says."""
    v, f = p['v'], p['f']; a = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1) * np.maximum(density[f].mean(1), 0); i = rng.choice(len(f), n, p=a / a.sum()); r = rng.random((n, 2)); r = np.where(r.sum(1, keepdims=True) > 1, 1 - r, r); b = np.stack([1 - r.sum(1), r[:, 0], r[:, 1]], 1); g = lambda x: (x[f[i]] * b[..., None]).sum(1)
    return g(v), unit(g(p['n'])), g(p['w']), g(p['uv'])
def colours(img, uv): h, w = img.shape[:2]; return img[(np.clip(uv[:, 1] % 1, 0, 1) * (h - 1)).astype(int), (np.clip(uv[:, 0] % 1, 0, 1) * (w - 1)).astype(int)]
def picture(G, i, how=None, size=None):
    m = np.asarray(G.image(i).convert('RGB'), np.float32) / 255; return how(m) if how else m
def write(out, parts, J, mats, imgs):
    o = Out(); idx = {n: i for i, n in enumerate(NAMES)}
    for n in NAMES: q = J[PAR[n]] if PAR[n] else 0; o.g['nodes'].append({'name': n, 'translation': np.round(J[n] - q, 5).tolist()})
    for n in NAMES:
        if PAR[n]: o.g['nodes'][idx[PAR[n]]].setdefault('children', []).append(idx[n])
    ib = np.tile(np.eye(4), (len(NAMES), 1, 1)); ib[:, :3, 3] = -np.stack([J[n] for n in NAMES]); o.g['skins'] = [{'joints': list(range(len(NAMES))), 'inverseBindMatrices': o.acc(ib.transpose(0, 2, 1).reshape(-1, 16).astype('f4'), 'MAT4'), 'skeleton': 0}]; o.g['materials'] = []; tex = {}
    for m in mats.values():
        q = {}
        for k, v in m.items():
            if k in ('base', 'mr'): q.setdefault('pbrMetallicRoughness', {})['baseColorTexture' if k == 'base' else 'metallicRoughnessTexture'] = tex.setdefault(v, None) or tex.__setitem__(v, o.png(imgs[v], v)) or tex[v]
            elif k == 'normal': q['normalTexture'] = tex.setdefault(v, None) or tex.__setitem__(v, o.png(imgs[v], v)) or tex[v]
            elif k == 'glow': q['emissiveTexture'] = tex.setdefault(v, None) or tex.__setitem__(v, o.png(imgs[v], v)) or tex[v]
            elif k == 'pbr': q.setdefault('pbrMetallicRoughness', {}).update(v)
            else: q[k] = v
        q.setdefault('pbrMetallicRoughness', {}).setdefault('metallicFactor', 0); o.g['materials'].append(q)
    o.g['meshes'] = []; root = [0]; tris = 0
    for name, m in zip(mats, mats.values()):
        ps = [p for p in parts if p['to'] == name]
        if not ps: continue
        off = np.cumsum([0] + [len(p['v']) for p in ps]); v = np.concatenate([p['v'] for p in ps]); W = np.concatenate([p['w'] for p in ps]); W = np.pad(W, ((0, 0), (0, max(0, 4 - W.shape[1])))); j = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, j, 1); w /= w.sum(1, keepdims=True); j = np.where(w > 0, j, 0); f = np.concatenate([p['f'] + a for p, a in zip(ps, off)]); tris += len(f)
        at = {'POSITION': o.acc(v.astype('f4'), 'VEC3', 34962, True), 'NORMAL': o.acc(np.concatenate([p['n'] for p in ps]).astype('f4'), 'VEC3', 34962), 'TEXCOORD_0': o.acc(np.concatenate([p['uv'] for p in ps]).astype('f4'), 'VEC2', 34962), 'JOINTS_0': o.acc(j.astype('u1'), 'VEC4', 34962), 'WEIGHTS_0': o.acc(w.astype('f4'), 'VEC4', 34962)}
        if 'c' in ps[0]: at['COLOR_0'] = o.acc(np.concatenate([p['c'] for p in ps]).astype('f4'), 'VEC3', 34962)
        o.g['meshes'].append({'name': name, 'primitives': [{'attributes': at, 'indices': o.acc(f.reshape(-1).astype('u4'), 'SCALAR', 34963), 'material': list(mats).index(name)}]}); o.g['nodes'].append({'name': name, 'mesh': len(o.g['meshes']) - 1, 'skin': 0}); root.append(len(o.g['nodes']) - 1)
    o.g['scenes'][0]['nodes'] = root; o.save(out); print('WROTE', out, round(os.path.getsize(out) / 1e6, 1), 'MB', tris, 'triangles')
def fang(at, to, r, bone, seg=8, rows=5):
    """One tooth, root at `at`, point at `to`, bent a little back."""
    d = to - at; x = unit(np.cross(d, [0, 0, 1.])); y = unit(np.cross(d, x)); v, n = [], []
    for i in range(rows + 1):
        t = i / rows; c = at + d * t + np.array([0, 0, 1.]) * np.linalg.norm(d) * .16 * t * t
        for k in range(seg): a = 2 * np.pi * k / seg; e = x * np.cos(a) + y * np.sin(a); v.append(c + e * r * (1 - t) ** .75); n.append(e)
    f = [q for i in range(rows) for k in range(seg) for q in ([i * seg + k, i * seg + (k + 1) % seg, i * seg + seg + k], [i * seg + (k + 1) % seg, i * seg + seg + (k + 1) % seg, i * seg + seg + k])]; f = np.array(f); W = np.zeros((len(v), len(NAMES))); W[:, NAMES.index(bone)] = 1; v = np.array(v); a, b, c = v[f[0]]; f = f if np.cross(b - a, c - a) @ n[f[0][0]] > 0 else f[:, ::-1]
    return dict(name='tooth', v=v, n=np.array(n), uv=np.zeros((len(v), 2)), w=W, f=f, mat=None, to='tooth')
def main(who, src, out):
    G, parts, J = load(who, src); R = np.random.default_rng(1); g = G.g; ix = {n: i for i, n in enumerate(NAMES)}
    J = settle(who, parts, J); body = parts[0]; v = body['v']; mat = lambda i: g['materials'][i]; T = lambda m, k: (mat(m).get('pbrMetallicRoughness', {}).get(k) or {}).get('index'); imgs = {}; mats = {}
    lin = lambda c: c ** 2.2; sg = mat(body['mat']).get('extensions', {}).get('KHR_materials_pbrSpecularGlossiness')
    base = T(body['mat'], 'baseColorTexture') if not sg else sg['diffuseTexture']['index']; nrm = (mat(body['mat']).get('normalTexture') or {}).get('index'); mr = T(body['mat'], 'metallicRoughnessTexture')
    imgs['coat'] = picture(G, base)
    if nrm is not None: imgs['relief'] = picture(G, nrm)
    eye = dict(pbr={'baseColorFactor': [.02, .012, .006, 1], 'roughnessFactor': .12})
    if who in CUR:
        for s, x in (('L', -1), ('R', 1)):   # hers had no knee: the thigh is cut where the bend is seen
            h, k = J[f'Hind{s}1'], J[f'Hind{s}3']; J[f'Hind{s}2'] = np.array([(h[0] + k[0]) / 2, h[1] + (k[1] - h[1]) * .56, h[2] - .035]); kn = J[f'Hind{s}2']
            for p in parts: move(p, f'Hind{s}1', f'Hind{s}2', smooth((kn[1] + .11 - p['v'][:, 1]) / .22))
        lip = J['Jaw'][1]; tip = v[:, 2].min()
        for p in parts:   # the corners of her mouth were turned up
            y, z, m = p['v'][:, 1], p['v'][:, 2], p['w'][:, [ix['Head'], ix['Jaw']]].sum(1); p['v'][:, 1] -= .042 * m * smooth((z - tip - .06) / .13) * smooth((lip + .075 - y) / .06)
        for p in parts:   # all hunger: the flanks fall in, the belly is up against the spine
            z, y = p['v'][:, 2], p['v'][:, 1]; tr = p['w'][:, [ix[b] for b in ('Hips', 'Spine1', 'Spine2', 'Chest')]].sum(1); thin = who == 'hound'; w = tr * np.exp(-((z - .16) / (.20 if thin else .17)) ** 2); p['v'][:, 0] *= 1 - (.34 if thin else .20) * w; back = J['Spine1'][1]; p['v'][:, 1] += np.maximum(back - .08 - y, 0) * (.62 if thin else .42) * w
        if who == 'hound':   # a courser's: deep in the keel, narrow in the neck and the loin, a whip for a tail, ears cut back to stubs
            for p in parts:
                q, W = p['v'], p['w']; t = W[:, [ix[f'Tail{i}'] for i in range(1, 7)]].sum(1); a, c = J['Tail1'], J['Tail6']; d = unit(c - a); on = a + np.outer((q - a) @ d, d); q += (on - q) * (t * .55)[:, None]
                nk = W[:, [ix['Neck1'], ix['Neck2']]].sum(1); a, c = J['Neck1'], J['Head']; d = unit(c - a); on = a + np.outer((q - a) @ d, d); q += (on - q) * (nk * .20)[:, None] * [1, .8, 1]; keel = W[:, [ix['Chest'], ix['Spine2']]].sum(1) * np.exp(-((q[:, 2] - J['Chest'][2] - .02) / .14) ** 2) * smooth((J['Chest'][1] - .06 - q[:, 1]) / .12); q[:, 1] -= .055 * keel; q[:, 0] *= 1 - .15 * keel
                for s in 'LR': e = W[:, ix['Ear' + s]]; q += (J['Ear' + s] - q) * (e * .38)[:, None]
        imgs['coat'] = np.clip(.5 + (imgs['coat'].mean(-1, keepdims=True) - .5) * 1.15, 0, 1) ** 1.5 * (np.array([.30, .262, .235]) if who == 'wolf' else np.array([.21, .20, .215])) + .010
    if who == 'lion': imgs['coat'] = np.clip((imgs['coat'] * .72 + imgs['coat'].mean(-1, keepdims=True) * .28) * [1.02, .98, .92], 0, 1)
    mats['coat'] = dict(base='coat', **({'normal': 'relief'} if nrm is not None else {}), pbr={'roughnessFactor': .95 if who == 'wolf' else .5 if who == 'hound' else .82})
    for p in parts:
        nm = p['name']
        if p is body or (who == 'lion' and nm == 'Leao' and p['mat'] == body['mat']): p['to'] = 'coat'
        elif nm in ('Glass', 'Globo_Ocular'): p['to'] = 'eye' if who in CUR else 'glass'; mats[p['to']] = eye if who in CUR else dict(pbr={'baseColorFactor': [.40, .17, .02, 1], 'roughnessFactor': .12}, emissiveFactor=[.10, .04, .004])
        elif nm == 'Iris': p['to'] = 'iris'; m = picture(G, T(p['mat'], 'baseColorTexture'))[::4, ::4]; l = m.mean(-1, keepdims=True); l = np.clip((l - np.percentile(l, 4)) / (np.percentile(l, 90) - np.percentile(l, 4)), 0, 1); print('iris', l.min(), l.mean()); imgs['iris'] = l ** 1.4 * np.array([.85, .50, .12]); mats['iris'] = dict(base='iris', glow='iris', emissiveFactor=[.75, .55, .4], pbr={'roughnessFactor': .15})
        elif nm == 'Bigodes': p['to'] = 'drop'
        else: k = nm.lower(); b = T(p['mat'], 'baseColorTexture'); mats[k] = dict(pbr={'roughnessFactor': .35 if nm != 'dientes' else .4}); p['to'] = k; imgs[k] = picture(G, b)[::2, ::2] * ([.42, .26, .24] if who in CUR else 1) if b is not None else np.ones((8, 8, 3)) * .5; mats[k]['base'] = k
    parts = [p for p in parts if p['to'] != 'drop']; col = colours(imgs['coat'], body['uv'])
    C, H, N1 = J['Chest'], J['Head'], J['Neck1']; wt = lambda *b: body['w'][:, [ix[x] for x in b]].sum(1)
    if who == 'lion':
        neck = wt('Neck1', 'Neck2', 'Chest', 'ForeL1', 'ForeR1', 'ForeL2', 'ForeR2', 'Head'); z = v[:, 2]; y = v[:, 1]; cut = smooth((C[2] + .10 + .18 * (y < C[1] - .12) - z) / .12); face = smooth((z - (H[2] - .035 - .055 * smooth((y - H[1] - .04) / .025) - .035 * smooth((H[1] + .02 - y) / .06))) / .05); low = smooth((y - (C[1] - .30)) / .10); d = neck * cut * face * low * (1 + 2.5 * smooth((y - H[1] - .03) / .04) * smooth((H[2] + .08 - z) / .05))
        P, N, W, U = scatter(body, d, 3400, R); ear = np.exp(-((P[:, 2] - H[2]) / .10) ** 2) * smooth((P[:, 1] - H[1]) / .04); back = smooth((P[:, 2] - H[2]) / .16); below = smooth((C[1] - .02 - P[:, 1]) / .16)
        crown = smooth((P[:, 1] - H[1] - .04) / .04) * smooth((H[2] + .06 - P[:, 2]) / .06); D = unit(N * .62 + np.stack([0 * back, -.18 - .25 * below + .55 * crown, .72 - .25 * below - .35 * crown], 1) + R.normal(0, .10, P.shape)); L = (.060 + .045 * back + .055 * below + .012 * ear) * R.uniform(.7, 1.35, len(P)); dark = smooth(back * .8 + below * .5 + R.normal(0, .18, len(P))); t = np.array([.36, .175, .055]) * (1 - dark[:, None]) + np.array([.075, .034, .013]) * dark[:, None]
        locks = [hair(P, N, W, D, L * 1.15, .007 + L * .068, t * R.uniform(.9, 1.1, (len(P), 1)), R, droop=.5, soft=1)]
        d = wt('Tail6') ** 3 + 1e-9; P, N, W, U = scatter(body, d, 90, R); D = unit(J['Tail6'] - J['Tail5']); locks.append(hair(P, N, W, unit(N * .35 + D + R.normal(0, .12, P.shape)), R.uniform(.05, .10, 90), np.full(90, .012), np.tile([.07, .04, .022], (90, 1)), R, droop=.1))
    if who == 'wolf':
        z, y = v[:, 2], v[:, 1]; ridge = smooth((body['n'][:, 1] - .35) / .4); locks = []
        for d, n, lo, hi, lift in ((wt('Neck1', 'Neck2', 'Chest', 'Spine2') * ridge * smooth((z - H[2] - .03) / .05), 1100, .07, .15, .8), (wt('Neck1', 'Neck2', 'Chest', 'ForeL1', 'ForeR1') * (1 - ridge) * smooth((z - H[2] - .02) / .05) * smooth((C[2] + .10 - z) / .1), 1100, .05, .10, .35), (wt('Spine1', 'Spine2', 'Hips') * ridge, 600, .035, .07, .4), (wt('Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6'), 700, .06, .11, .4), (wt('HindL1', 'HindR1') * smooth(body['n'][:, 2] - .1), 320, .035, .07, .35), (wt('ForeL2', 'ForeR2', 'ForeL3', 'ForeR3') * smooth(body['n'][:, 2] - .2) * smooth((y - .34) / .1), 220, .035, .06, .35)):
            P, N, W, U = scatter(body, d, n, R); tail = W[:, [ix[f'Tail{i}'] for i in range(1, 7)]].sum(1); a = unit(J['Tail5'] - J['Tail2']); F = np.where(tail[:, None] > .5, a, np.array([0, -.25, 1.])); D = unit(N * lift + F * .8 + R.normal(0, .13, P.shape)); t = lin(colours(imgs['coat'], U)) * R.uniform(.6, 1.5, (n, 1)) + .006; locks.append(hair(P, N, W, D, R.uniform(lo, hi, n), R.uniform(.007, .013, n), t, R, droop=.25))
    if who in CUR:   # hers were painted on
        mats['tooth'] = dict(pbr={'baseColorFactor': [.62, .53, .36, 1], 'roughnessFactor': .35}); up, lo = wt('Head') > .6, wt('Jaw') > .6; tip = v[lo][:, 2].min()
        for sx in (-1, 1):
            for dz, r, l, b in ((.035, .0085, .062, 'Head'), (.018, .0075, .050, 'Jaw'), (.075, .005, .024, 'Head'), (.100, .006, .028, 'Head'), (.060, .005, .022, 'Jaw'), (.090, .006, .026, 'Jaw'), (.120, .006, .028, 'Jaw')):
                z = tip + dz; m = (up if b == 'Head' else lo) & (np.abs(v[:, 2] - z) < .02); x = np.abs(v[m][:, 0]).max() * .62; q = v[m & (np.abs(v[:, 0] - sx * x) < .018)]
                if not len(q) or b == 'Head' and q[:, 1].min() > J['Jaw'][1] + .02: print('no gum', b, dz); continue
                y = q[:, 1].min() + .012 if b == 'Head' else q[:, 1].max() - .014; g_ = 1 if b == 'Jaw' else -1; parts.append(fang(np.array([sx * x, y, z]), np.array([sx * x * 1.02, y + g_ * l * (1.25 if who == 'hound' else 1), z]), r, b))
    if who == 'hound':   # the ends of her own backbone, come through
        r = wt('Neck1', 'Neck2', 'Chest', 'Spine1', 'Spine2', 'Hips') > .7
        for i, z in enumerate(np.linspace(J['Neck2'][2] - .01, J['Hips'][2] + .10, 19)):
            m = r & (np.abs(v[:, 2] - z) < .03) & (np.abs(v[:, 0]) < .04); q = v[m]
            if not len(q): continue
            y = q[:, 1].max(); w = body['w'][m][q[:, 1].argmax()]; l = (.105 * np.exp(-((z - J['Chest'][2]) / .20) ** 2) + .034) * R.uniform(.7, 1.25); f = fang(np.array([R.normal(0, .004), y - .02, z]), np.array([R.normal(0, .012), y + l * .72, z + l * .85]), .013 + l * .05, 'Chest', 7, 4); f['w'] = np.tile(w, (len(f['v']), 1)); parts.append(f)
        H_ = 1 / 32; tint = {'boca_interna': [.075, .016, .015], 'lingua': [.13, .022, .02], 'eye': [.01, .008, .006], 'iris': [.55, .30, .07], 'tooth': [.50, .42, .28]}   # one skin, one draw: what is not hide takes its colour from its points, off a white strip under the picture
        for k in ('coat', 'relief'):
            m = imgs[k]; n = m.shape[0]; e = int(n * H_ / (1 - H_)); imgs[k] = np.concatenate([m, np.ones((e, m.shape[1], 3)) * ([1, 1, 1] if k == 'coat' else [.5, .5, 1])])
        for p in parts:
            c = tint.get(p['to']); p['uv'] = np.stack([p['uv'][:, 0] % 1, p['uv'][:, 1] % 1 * (1 - H_)], 1) if c is None else np.tile([.5, 1 - H_ / 2], (len(p['v']), 1)); p['c'] = np.tile(c or [1, 1, 1], (len(p['v']), 1))
            if p['to'] == 'iris': print('iris at', p['v'].mean(0), p['v'][p['v'][:, 0] > 0].mean(0))
            p['to'] = 'coat'
        mats = {'coat': mats['coat']}
    if who in ('lion', 'wolf'):
        for l in locks: l['to'] = 'hair'
        parts += locks; imgs['hair'] = tuft(); mats['hair'] = dict(base='hair', alphaMode='MASK', alphaCutoff=.4, pbr={'roughnessFactor': 1})
    if who != 'hound' and any('c' in p for p in parts):
        for p in parts:
            if p['to'] != 'hair': p.pop('c', None)
    for n in NAMES:
        if n not in J: print('no', n); J[n] = J[PAR[n]] + 0
    write(out, parts, J, mats, imgs); print({n: J[n].round(3).tolist() for n in NAMES})
if __name__ == '__main__': main(*sys.argv[1:4])
