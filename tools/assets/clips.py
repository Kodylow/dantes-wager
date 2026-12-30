"""python3 tools/assets/clips.py <clips.json> <takes dir> <out.glb>
Turns generated or captured motion (one .npz per take: global rotations and joint places on the 77-joint SOMA skeleton, 30 fps, facing +Z) into clips for the one skeleton.
clips.json: [{"id": "hero/light1", "take": "hero-light1_2", "from": 0.4, "to": 1.6, "hit": [0.9], ...}]. Seconds are in the take. Marks end up in the glb's `extras` and in <out>.json."""
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from canon import NAMES, PARENT, FINGERS
from glb import Out
from motion import settle
from strokes import S as BLOWS
SOMA = ['Hips', 'Spine1', 'Spine2', 'Chest', 'Neck1', 'Neck2', 'Head', 'HeadEnd', 'Jaw', 'LeftEye', 'RightEye'] + [s + j for s in ('Left', 'Right') for j in ['Shoulder', 'Arm', 'ForeArm', 'Hand'] + ['HandThumb' + k for k in ('1', '2', '3', 'End')] + [f'Hand{f}{k}' for f in ('Index', 'Middle', 'Ring', 'Pinky') for k in ('1', '2', '3', '4', 'End')]] + [s + j for s in ('Left', 'Right') for j in ['Leg', 'Shin', 'Foot', 'ToeBase', 'ToeEnd']]
AT = {n: i for i, n in enumerate(SOMA)}; Y = np.diag([-1., 1., -1.]); HIP = 1.012
def quat(R):
    """Rotation matrices to quaternions, xyzw."""
    m = R.reshape(-1, 3, 3); t = np.stack([1 + m[:, 0, 0] - m[:, 1, 1] - m[:, 2, 2], 1 - m[:, 0, 0] + m[:, 1, 1] - m[:, 2, 2], 1 - m[:, 0, 0] - m[:, 1, 1] + m[:, 2, 2], 1 + m[:, 0, 0] + m[:, 1, 1] + m[:, 2, 2]], 1); k = t.argmax(1); q = np.empty((len(m), 4)); r = np.arange(len(m))
    a = [(lambda m: np.stack([m[:, 0, 0] * 0, m[:, 1, 0] + m[:, 0, 1], m[:, 0, 2] + m[:, 2, 0], m[:, 2, 1] - m[:, 1, 2]], 1)), (lambda m: np.stack([m[:, 1, 0] + m[:, 0, 1], m[:, 0, 0] * 0, m[:, 2, 1] + m[:, 1, 2], m[:, 0, 2] - m[:, 2, 0]], 1)), (lambda m: np.stack([m[:, 0, 2] + m[:, 2, 0], m[:, 2, 1] + m[:, 1, 2], m[:, 0, 0] * 0, m[:, 1, 0] - m[:, 0, 1]], 1)), (lambda m: np.stack([m[:, 2, 1] - m[:, 1, 2], m[:, 0, 2] - m[:, 2, 0], m[:, 1, 0] - m[:, 0, 1], m[:, 0, 0] * 0], 1))]
    for i in range(4):
        s = k == i
        if s.any(): v = a[i](m[s]); v[:, i] = t[s, i]; q[s] = v
    q /= np.linalg.norm(q, axis=1, keepdims=True); q = q.reshape(*R.shape[:-2], 4)
    for f in range(1, len(q)): q[f] *= np.where((q[f] * q[f - 1]).sum(-1, keepdims=True) < 0, -1, 1)   # the short way round
    return q
def rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def convert(path, a=0, b=1e9, grip=('Right',), blow=None):
    d = np.load(path); G = d['rot']; p = d['pos']
    if blow and 'settled' not in d: p, G, said = settle(blow, p, G); print(os.path.basename(path), ' '.join(f'short {x:.2f} wrist {y:.0f}' for x, y in said))
    i, j = int(round(a * 30)), min(int(round(b * 30)) + 1, len(G)); G, p = G[i:j], p[i:j]; G = Y @ G @ Y; hips = p[:, 0] @ Y
    root = hips.copy(); root[:, 1] = 0; k = 7; pad = np.pad(root, ((k, k), (0, 0)), 'edge'); w = np.hanning(2 * k + 3)[1:-1]; w /= w.sum(); root = np.stack([np.convolve(pad[:, c], w, 'valid') for c in range(3)], 1); start = root[0].copy(); root -= start; local = (hips - start - root) / HIP; R = {}
    for n in NAMES:
        if n in AT: R[n] = G[:, AT[n]]
        else: R[n] = None
    out = {}
    for n in NAMES[1:]:
        q = PARENT[n]
        if R[n] is None:   # fingers: a fist round a hilt, or a loose hand
            s = n.startswith('Right'); side = 'Right' if s else 'Left'; hold = side in grip; f = n[len(side):-1]; z = -1 if s else 1; c = (1.25 if hold else .3) * (1 if n[-1] == '1' else 1.2)
            m = rz(z * c) if f != 'Thumb' else (rz(z * .5) @ np.array([[np.cos(z * .5), 0, np.sin(z * .5)], [0, 1, 0], [-np.sin(z * .5), 0, np.cos(z * .5)]]) if hold else rz(z * .15)); out[n] = np.repeat(m[None], len(G), 0)
        else: out[n] = R[n] if q == 'Root' or R[q] is None else np.swapaxes(R[q], 1, 2) @ R[n]
    return out, root, local, d['contact'][i:j]
def cycle(rot, root, hips, feet, steady):
    """Cuts one stride, or one breath, that ends where it began: the two likest moments, and a few frames before the end eased into the ones before the start."""
    from scipy.spatial.transform import Rotation as Q
    n = len(root); k = 7; J = ['Hips', 'Chest'] + [s_ + j for s_ in ('Left', 'Right') for j in ('Leg', 'Shin', 'Foot', 'Arm', 'ForeArm')]; X = np.concatenate([rot[j].reshape(n, 9) for j in J] + [hips * 3], 1); V = np.gradient(X, axis=0) * 3; X = np.concatenate([X, V], 1); D = np.linalg.norm(X[:, None] - X[None], axis=2)
    lo, hi = (13, 45) if steady else (int(n * .6), n); best = min((D[i, j] - (0 if steady else (j - i) * .01), i, j) for i in range(k + (4 if steady else 0), n - lo) for j in range(i + lo, min(n - (3 if steady else 0), i + hi))); _, i, j = best; w = np.linspace(0, 1, k + 1)[1:]; w = w * w * (3 - 2 * w)
    out = {}
    for name, m in rot.items():
        m = m.copy(); A, B = Q.from_matrix(m[j - k + 1:j + 1]), Q.from_matrix(m[i - k + 1:i + 1]); m[j - k + 1:j + 1] = (A * Q.from_rotvec((A.inv() * B).as_rotvec() * w[:, None])).as_matrix(); out[name] = m[i:j + 1]
    h = hips.copy(); h[j - k + 1:j + 1] += (hips[i - k + 1:i + 1] - hips[j - k + 1:j + 1]) * w[:, None]; d = (root[j] - root[i]) if steady else np.zeros(3); r = np.linspace(0, 1, j - i + 1)[:, None] * d; h = h[i:j + 1] + ((root[i:j + 1] - root[i] - r) if steady else 0); return out, r, h, feet[i:j + 1], best
def main(spec, takes, out):
    o = Out(); idx = {}; o.g['animations'] = []; marks = {}
    for i, n in enumerate(NAMES): idx[n] = i; o.g['nodes'].append({'name': n})
    for n in NAMES[1:]: o.g['nodes'][idx[PARENT[n]]].setdefault('children', []).append(idx[n])
    o.g['scenes'][0]['nodes'] = [0]; still = {}
    for c in (spec if isinstance(spec, list) else json.load(open(spec))):
        rot, root, hips, feet = convert(f"{takes}/{c['take']}.npz", c.get('from', 0), c.get('to', 1e9), c.get('grip', [] if BLOWS.get(c['id'], {}).get('empty') else ['Right', 'Left'] if {'two', 'fore'} & set(BLOWS.get(c['id'], {})) else ['Right']), BLOWS.get(c["id"])); c.setdefault('hit', BLOWS[c["id"]]["hit"] if c["id"] in BLOWS else []); B = BLOWS.get(c['id'], {}); c.setdefault('loop', B.get('loop', False))
        if c['loop']: rot, root, hips, feet, b = cycle(rot, root, hips, feet, B.get('steady', False)); print(c['id'], 'loop', b[2] - b[1], 'frames, seam', round(float(b[0]), 2))
        n = len(root); T = o.acc((np.arange(n) / 30).astype('f4'), 'SCALAR', mm=True); S = o.acc(np.array([0, (n - 1) / 30], 'f4'), 'SCALAR', mm=True); ch, sm = [], []
        def add(node, path, vals, t=T): sm.append({'input': t, 'output': vals, 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': idx[node], 'path': path}})
        add('Root', 'translation', o.acc(root.astype('f4'), 'VEC3')); add('Hips', 'translation', o.acc(hips.astype('f4'), 'VEC3'))
        for j, m in rot.items():
            if (np.abs(m - m[0]) < 1e-6).all():
                key = m[0].tobytes(); still.setdefault(key, None)
                if still[key] is None: still[key] = o.acc(quat(np.stack([m[0], m[0]])).astype('f4'), 'VEC4')
                add(j, 'rotation', still[key], S)
            else: add(j, 'rotation', o.acc(quat(m).astype('f4'), 'VEC4'))
        t0 = c.get('from', 0); hit = [round(h - t0, 3) for h in c.get('hit', [])]; marks[c['id']] = {'dur': round((n - 1) / 30, 3), 'hit': hit, 'loop': c.get('loop', False), 'travel': np.round(root[-1], 3).tolist(), 'root': np.round(root[:, [0, 2]], 3).tolist(), 'plant': {'left': spans(feet[:, :2].any(1)), 'right': spans(feet[:, 2:].any(1))}}
        o.g['animations'].append({'name': c['id'], 'channels': ch, 'samplers': sm, 'extras': {k: marks[c['id']][k] for k in ('hit', 'loop', 'travel')}})
    o.save(out); json.dump(marks, open(os.path.splitext(out)[0] + '.json', 'w'), separators=(',', ':')); print('WROTE', out, len(marks), 'clips', round(os.path.getsize(out) / 1e6, 1), 'MB')
def spans(on):
    r, s = [], None
    for i, v in enumerate(list(on) + [False]):
        if v and s is None: s = i
        if not v and s is not None: r.append([round(s / 30, 3), round((i - 1) / 30, 3)]); s = None
    return r
OWN = {'scissors': 'umbra', 'furnace': 'umbra', 'colossus': 'brute'}   # who dies in each finisher; its half goes in that body's file. A finisher not named here goes whole, both halves, into anim/finish.glb
def whose(i): a = i.split('/'); return ('umbra' if a[0] == 'fiend' else a[0]) if a[0] != 'finish' else 'finish' if a[1] not in OWN else 'hero' if a[2] == 'hero' else OWN[a[1]]
if __name__ == '__main__':
    if sys.argv[1] in {i.split('/')[0] for i in BLOWS}:   # python3 clips.py hero <takes dir> out.glb : every blow and stride of one fighter, each from the take chosen in takes.json
        best = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'takes.json'))); L = [dict(id=i, take=f"{i.replace('/', '-')}_{best.get(i, 0)}", **({'grip': ['Right', 'Left']} if i.startswith('finish/') and i.endswith('hero') else {})) for i in BLOWS if whose(i) == sys.argv[1]]
        gone = [c['id'] for c in L if not os.path.exists(f"{sys.argv[2]}/{c['take']}.npz")]; print('no take yet:', *gone); main([c for c in L if c['id'] not in gone], *sys.argv[2:4])
    else: main(*sys.argv[1:4])
