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
    if blow: p, G, said = settle(blow, p, G); print(os.path.basename(path), ' '.join(f'short {x:.2f} wrist {y:.0f}' for x, y in said))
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
def main(spec, takes, out):
    o = Out(); idx = {}; o.g['animations'] = []; marks = {}
    for i, n in enumerate(NAMES): idx[n] = i; o.g['nodes'].append({'name': n})
    for n in NAMES[1:]: o.g['nodes'][idx[PARENT[n]]].setdefault('children', []).append(idx[n])
    o.g['scenes'][0]['nodes'] = [0]; still = {}
    for c in json.load(open(spec)):
        rot, root, hips, feet = convert(f"{takes}/{c['take']}.npz", c.get('from', 0), c.get('to', 1e9), c.get('grip', ['Right', 'Left'] if 'two' in BLOWS.get(c['id'], {}) else ['Right']), BLOWS.get(c["id"])); c.setdefault('hit', BLOWS[c["id"]]["hit"] if c["id"] in BLOWS else []); n = len(root); T = o.acc((np.arange(n) / 30).astype('f4'), 'SCALAR', mm=True); S = o.acc(np.array([0, (n - 1) / 30], 'f4'), 'SCALAR', mm=True); ch, sm = [], []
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
if __name__ == '__main__': main(*sys.argv[1:4])
