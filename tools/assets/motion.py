"""Motion for the blows in strokes.py: the blade's path is ours, the body round it comes from NVIDIA Kimodo (Apache-2.0 code, weights under the NVIDIA Open Model License, trained on 700 h of captured motion).
python3 motion.py <out dir> [ids...]   needs KIMODO=<dir with kimodo-main, rp12> and TEXT=<npz: prompt -> embedding>. Each take is one .npz for clips.py."""
import sys, os, json, time, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from strokes import S
SH, EL, HA = {'R': 40, 'L': 12}, {'R': 41, 'L': 13}, {'R': 42, 'L': 14}; TILT = {'R': .6, 'L': .45}
B = np.array([-1., 1, 1])   # (right, up, forward) in the model's space, which faces +Z
norm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def pchip(t, x, y):
    from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(x, np.asarray(y, float), axis=0)(np.clip(t, x[0], x[-1]))
def about(yaw): c, s = np.cos(yaw), np.sin(yaw); z = c * 0; return np.stack([np.stack([c, z, s], -1), np.stack([z, z + 1, z], -1), np.stack([-s, z, c], -1)], -2)
def hand(b, e, side):
    """The rotation of a hand that holds a blade pointing along b with its edge towards e."""
    c, s = np.cos(TILT[side]), np.sin(TILT[side]); f = np.array([-1., 0, 0] if side == 'R' else [1., 0, 0]); u = np.array([0, 0, 1.]); bl, el = c * u + s * f, c * f - s * u
    return np.stack([b, e, np.cross(b, e)], -1) @ np.stack([bl, el, np.cross(bl, el)], -1).T
def grip(side): return np.array([-.085 if side == 'R' else .085, -.03, 0])
def path(m):
    n = int(round(m['sec'] * 30)) + 1; t = np.arange(n) / 30; k = m['keys']; kt = [x[0] for x in k]
    P = pchip(t, kt, [x[1] for x in k]) * B; b = norm(pchip(t, kt, [norm(np.array(x[2], float)) for x in k]) * B)
    y = pchip(t, *zip(*m['yaw'])) if 'yaw' in m else np.zeros(n); W = about(y); P = np.einsum('tij,tj->ti', W, P); b = np.einsum('tij,tj->ti', W, b)
    a, z, d = m['go']; u = np.clip((t - a) / (z - a), 0, 1); root = np.zeros((n, 3)); g = u if m.get('steady') else u * u * (3 - 2 * u); d = d if isinstance(d, tuple) else (0, d); root[:, 0] = -d[0] * g; root[:, 2] = d[1] * g
    if 'path' in m: q = pchip(t, [x[0] for x in m['path']], [x[1:] for x in m['path']]); root[:, 0] = -q[:, 0]; root[:, 2] = q[:, 1]
    P = P + root
    if 'edge' in m: v = np.einsum('tij,j->ti', W, np.array(m['edge'], float) * B); v = np.repeat(v[:1], n, 0) if v.ndim == 1 else v; e = v; w = np.ones(n)
    else: v = np.gradient(P + b * .8 - root * .5, axis=0) * 30; w = np.linalg.norm(np.cross(b, v), axis=1); e = v
    e = e - (e * b).sum(1, keepdims=True) * b
    # where the blade is slow its edge is carried over from where it is fast
    E = norm(e); ok = w > 3 if 'edge' not in m else w > 0
    if not ok.any(): ok = w >= w.max() * .7
    if 'free' in m: ok = np.zeros(n, bool); ok[[0, -1]] = True; q = np.cross(np.array([-1., 0, 0]), b); E = norm(np.where(q[:, 1:2] > 0, -q, q))
    fast = np.flatnonzero(ok); out = np.zeros_like(E)
    for i in range(n):
        lo = fast[fast <= i]; hi = fast[fast >= i]; acc = 0
        for j, q in ((lo[-1] if len(lo) else None, 0), (hi[0] if len(hi) else None, 1)):
            if j is None: continue
            g = E[j].copy(); step = 1 if j < i else -1
            for f in range(j, i, step): g = turn(b[f], b[f + step]) @ g
            acc = acc + g / (abs(i - j) + 1e-3)
        out[i] = acc
    e = out - (out * b).sum(1, keepdims=True) * b; e = norm(e); ker = np.array([1, 2, 3, 2, 1]) / 9; e = np.stack([np.convolve(np.pad(e[:, c], 2, 'edge'), ker, 'valid') for c in range(3)], 1); e = norm(e - (e * b).sum(1, keepdims=True) * b)
    R = hand(b, e, 'R'); g = P + R @ grip('R'); RL = hand(b, e, 'L'); PL = g + b * m.get('fore', -.115) - RL @ grip('L'); palm = None
    if 'left' in m: l = m['left']; lt = [x[0] for x in l]; PL = np.einsum('tij,tj->ti', W, pchip(t, lt, [x[1] for x in l]) * B) + root; palm = norm(np.einsum('tij,tj->ti', W, pchip(t, lt, [norm(np.array(x[2], float)) for x in l]) * B))
    if 'off' in m: l = path(dict({k: v for k, v in m.items() if k not in ('off', 'left', 'hit', 'free')}, keys=m['off'], hit=[])); RL = hand(l['b'], l['e'], 'L'); PL = l['P']
    return dict(n=n, t=t, root=root, yaw=y, P=P, R=R, b=b, e=e, PL=PL, RL=RL, palm=palm)
def turn(a, b):
    v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / max(1 + c, 1e-3)
def frames(pos, side, P):
    """Two-bone reach: where the elbow and wrist go for a hand at P."""
    s, e, h = SH[side], EL[side], HA[side]; S, E, H = pos[:, s], pos[:, e], pos[:, h]; a, c = np.linalg.norm(E - S, axis=1), np.linalg.norm(H - E, axis=1); d = P - S; L = np.linalg.norm(d, axis=1); M = (a + c) * .985; short = np.maximum(L - M, 0); L = np.minimum(L, M); d = norm(d); T = S + d * L[:, None]
    x = (a * a - c * c + L * L) / (2 * L); y = np.sqrt(np.maximum(a * a - x * x, 0)); q = E - S; pole = q - (q * d).sum(1, keepdims=True) * d + np.array([0, -.25, 0]); pole = norm(pole - (pole * d).sum(1, keepdims=True) * d)
    k = np.array([1, 2, 3, 2, 1]) / 9; pole = norm(np.stack([np.convolve(np.pad(pole[:, c], 2, 'edge'), k, 'valid') for c in range(3)], 1)); pole = norm(pole - (pole * d).sum(1, keepdims=True) * d); return T, S + d * x[:, None] + pole * y[:, None], short
def twist(q, al): w = 2 * np.arctan2(np.array([q[2, 1] - q[1, 2], q[0, 2] - q[2, 0], q[1, 0] - q[0, 1]]) @ al, 1 + np.trace(q)); return (w + np.pi) % (2 * np.pi) - np.pi
def ease(pos, rot, side, P, R, b, keep):
    """A hand may roll round the hilt where nobody looks at the edge. Finds the smoothest roll that spares the wrist. keep: how firmly the edge is held, per frame."""
    T, N, _ = frames(pos, side, P); s, e, h = SH[side], EL[side], HA[side]; A = np.radians(np.arange(-180, 181, 10)); n = len(pos); C = np.zeros((n, len(A))); f = np.array([-1. if side == 'R' else 1., 0, 0])
    for t in range(n):
        up = turn(norm(pos[t, e] - pos[t, s]), norm(N[t] - pos[t, s])) @ rot[t, s]; fore = turn(up @ f, norm(T[t] - N[t])) @ up; ax = norm(T[t] - N[t])
        for i, w in enumerate(A): Q = spin(b[t], w) @ R[t]; bend = np.degrees(np.arccos(np.clip((Q @ f) @ ax, -1, 1))); tw = abs(np.degrees(twist(fore.T @ Q, fore.T @ ax))); C[t, i] = (max(0, bend - 40) / 30) ** 2 + (max(0, tw - 80) / 50) ** 2 + keep[t] * w * w
    J = (np.subtract.outer(A, A) / np.radians(12)) ** 2 * .25; D = C[0].copy(); back = []
    for t in range(1, n): X = D[None] + J; back.append(X.argmin(1)); D = X.min(1) + C[t]
    i = [int(D.argmin())]
    for q in back[::-1]: i.append(int(q[i[-1]]))
    w = A[i[::-1]]; k = np.hanning(9)[1:-1]; k /= k.sum(); w = np.convolve(np.pad(w, 3, 'edge'), k, 'valid'); return np.stack([spin(b[t], w[t]) @ R[t] for t in range(n)])
def reach(pos, rot, side, P, R, w):
    """Bends one arm so that the hand is at P, turned R, and shares the twist of the wrist with the forearm."""
    s, e, h = SH[side], EL[side], HA[side]; tips = list(range(h + 1, h + 25)); f = np.array([-1. if side == 'R' else 1., 0, 0]); bent = 0; T, N, short = frames(pos, side, pos[:, h] + (P - pos[:, h]) * w[:, None])
    for t in np.flatnonzero(w > 0):
        S, E, H = pos[t, s].copy(), pos[t, e].copy(), pos[t, h].copy(); rot[t, s] = turn(norm(E - S), norm(N[t] - S)) @ rot[t, s]; ax = norm(T[t] - N[t]); fore = turn(rot[t, s] @ f, ax) @ rot[t, s]
        Hr = slerp(rot[t, h], R[t], w[t]); rot[t, e] = spin(ax, twist(fore.T @ Hr, fore.T @ ax) * .6) @ fore; pos[t, tips] = T[t] + (pos[t, tips] - H) @ (Hr @ rot[t, h].T).T; rot[t, h] = Hr; pos[t, e], pos[t, h] = N[t], T[t]; bent = max(bent, np.degrees(np.arccos(np.clip((Hr @ f) @ ax, -1, 1))))
    return short.max(), bent
def upright(pos, rot, most):
    """The model bows too deep over its work. Past `most` degrees only a third of the lean stays; the loins, the back and the chest share the rest."""
    from scipy.ndimage import gaussian_filter1d
    d = pos[:, 4] - pos[:, 0]; lean = np.arctan2(np.linalg.norm(d[:, [0, 2]], axis=1), d[:, 1]); over = np.maximum(lean - np.radians(most), 0) * .7; over *= np.clip((pos[:, 0, 1] - .45) / .2, 0, 1); over = gaussian_filter1d(over, 2); ax = norm(np.cross(d, np.array([0, 1., 0]))); low = set(range(67, 77)); P, R = pos.copy(), rot.copy()
    for t in np.flatnonzero(over > .01):
        for j, w in ((1, .3), (2, .35), (3, .35)):
            up = [i for i in range(j, 77) if i not in low]; M = spin(ax[t], over[t] * w); c = P[t, j].copy(); P[t, up] = c + (P[t, up] - c) @ M.T; R[t, up] = M @ R[t, up]
    return P, R
def settle(m, pos, rot):
    """The last hand's breadth: both hands exactly on the hilt, the head up and looking where the body goes."""
    pos, rot = pos.astype(float).copy(), rot.astype(float).copy(); pos, rot = upright(pos, rot, m.get("lean", 24 if 'free' not in m else 60)); n = len(pos)
    if 'hold' in m:   # a stride that was recorded: the sword arm is raised over it, and swings a little with the steps
        k = m['hold']; p = path(dict(sec=(n - 1) / 30, keys=[(0, *k), ((n - 1) / 30, *k)], go=(0, 1, 0), hit=[], free=(0, 99))); d = pos[:, 0] - [0, pos[:, 0, 1].mean(), 0]; d = d + (pos[:, 3] - pos[:, 0] - (pos[:, 3] - pos[:, 0]).mean(0)) * .6; m = dict(m, hit=[], free=(99, 99)); m.pop('two', 0) if m.get('fore') is None else m.setdefault('two', (-9, 99))
        for q in ('P', 'PL'): p[q] = p[q] + d
    else: p = path(m)
    if p['n'] != n: return pos, rot, []   # a recording: nothing was drawn for it
    t = p['t']; near = np.min([np.abs(t - h) for h in m['hit'] or [99]], axis=0); a, z = m.get('free', (99, 99)); tight = np.clip(np.maximum((a - t) / .2 + 1, (t - z) / .15 + 1), 0, 1); keep = 2.5 * np.exp(-(near / .1) ** 2) + m.get('keep', .02)
    said = []
    for side, P, R, k in (('R', p['P'], p['R'], keep), ('L', p['PL'], p['RL'], keep * 0 + .001)):
        w = tight * tight * (3 - 2 * tight) if 'free' in m else np.ones(len(t))
        if side == 'L':
            if 'left' in m:   # an open hand: the fingers go on from the forearm, the palm where it was told
                T, N, _ = frames(pos, 'L', P); y = -p['palm']; x = norm(T - N); x = norm(x - (x * y).sum(1, keepdims=True) * y * .85); y = y - (y * x).sum(1, keepdims=True) * x; y = norm(np.where(np.linalg.norm(y, axis=1, keepdims=True) > .05, y, np.cross(x, np.array([0, 0, 1.])) + 1e-6)); said.append(reach(pos, rot, 'L', P, np.stack([x, y, np.cross(x, y)], -1), np.ones(len(t)))); continue
            if 'off' in m: said.append(reach(pos, rot, 'L', P, ease(pos, rot, 'L', P, R, p['b'] if 'off' not in m else np.einsum('tij,j->ti', R, np.array([np.sin(TILT['L']), 0, np.cos(TILT['L'])])), k), np.ones(len(t)))); continue
            if 'two' not in m: continue
            a, z = m['two']; w = np.clip(np.minimum((t - a) / .15 + 1, (z - t) / .2 + 1), 0, 1); w = w * w * (3 - 2 * w); g = pos[:, HA['R']] + np.einsum('tij,j->ti', rot[:, HA['R']], grip('R'))
        R = ease(pos, rot, side, P, R, p['b'], k)
        if side == 'L': P = g + p['b'] * m.get('fore', -.115) - np.einsum('tij,j->ti', R, grip('L'))
        said.append(reach(pos, rot, side, P, R, w))
    for i in range(len(t)) if 'free' not in m or 'hold' in m else ():
        W = about(p['yaw'])[i]
        for j, w in ((4, .3), (5, .45), (6, .65)): rot[i, j] = slerp(rot[i, j], W @ rx(.12), w)
    return pos, rot, said
def rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def spin(a, w): K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(w) * K + (1 - np.cos(w)) * K @ K
def slerp(A, C, w):
    from scipy.spatial.transform import Rotation as Q
    r = Q.from_matrix(A.T @ C).as_rotvec(); return A @ Q.from_rotvec(r * w).as_matrix()
def load(K):
    import torch; torch.set_num_threads(int(os.environ.get('T', 4)))
    from kimodo.model.loading import instantiate_from_dict
    from omegaconf import OmegaConf
    D = np.load(os.environ['TEXT'])
    class Text:
        def __call__(s, x): return torch.tensor(np.stack([D[k] if k in D else np.zeros(4096, 'f') for k in x]))[:, None], [1] * len(x)
        def to(s, *a): return s
        def eval(s): return s
    p = K + '/rp12'; c = OmegaConf.to_container(OmegaConf.merge(OmegaConf.create({'checkpoint_dir': p, 'text_encoder': None}), OmegaConf.load(p + '/config.yaml')), resolve=True); c.pop('checkpoint_dir'); c['device'] = 'cpu'; m = instantiate_from_dict(c); m.text_encoder = Text(); return m.eval()
def main(out, ids):
    import torch; K = os.environ['KIMODO']; sys.path.insert(0, K + '/kimodo-main'); os.makedirs(out, exist_ok=True); m = load(K); sk = m.motion_rep.skeleton; text = json.load(open(os.environ['PROMPTS'])); text = {x['id']: x['text'] for x in text}; iR, iL = sk.bone_index['RightHand'], sk.bone_index['LeftHand']; f = lambda x: torch.tensor(np.asarray(x), dtype=torch.float32)
    class Blade:
        """Only what we know: where the hands are, where the body goes, and which way it faces."""
        def __init__(s, p, d): s.p, s.d = p, d
        def update_constraints(s, data, idx):
            p, n = s.p, s.p['n']; fr = torch.arange(n)
            if 'told' in s.d: fr = torch.tensor([0]) if not s.d['go'][2][1] else torch.tensor([0, n - 1])   # the sentence rules: only where it begins, which way, and where it ends
            data['smooth_root_2d'].append(f(p['root'][fr.numpy()][:, [0, 2]])); idx['smooth_root_2d'].append(fr)
            lo, hi = (0, n)
            data['global_root_heading'].append(f(np.stack([np.cos(p['yaw']), np.sin(p['yaw'])], 1)[fr.numpy()])); idx['global_root_heading'].append(fr)
            if s.d.get('bare') or 'told' in s.d: return   # only where the body goes: the rest is the model's
            two = s.d.get('two', (0, 99)); on = np.zeros(n, bool); step = int(os.environ.get('EVERY', 3)); on[::step] = True; on[-1] = True
            if 'free' in s.d: on &= (p['t'] <= s.d['free'][0]) | (p['t'] >= s.d['free'][1])
            for h in s.d['hit']: on[max(0, int(h * 30) - 3):int(h * 30) + 4] = True
            for side, j, P, R, a, z in ((('R', iR, p['P'], p['R'], 0, n), ('L', iL, p['PL'], p['RL'], int(two[0] * 30) if 'off' not in s.d else 0, int(two[1] * 30) if 'off' not in s.d else n))[:2 if {'two', 'left', 'off'} & set(s.d) else 1]):
                g = [i for i in range(max(a, 0), min(z, n)) if on[i]]
                if not g: continue
                if side == 'L' and 'left' in s.d: data['global_joints_positions'].append(f(P[g])); idx['global_joints_positions'].append(torch.stack([torch.tensor(g), torch.full((len(g),), j)], 1)); continue
                k = torch.tensor(g); tip = P + R @ np.array([-.19 if side == 'R' else .19, 0, 0])
                for J, X in ((j, P), (sk.bone_index['RightHandMiddleEnd' if side == 'R' else 'LeftHandMiddleEnd'], tip)): data['global_joints_positions'].append(f(X[g])); idx['global_joints_positions'].append(torch.stack([k, torch.full_like(k, J)], 1))
                data['global_joints_rots'].append(f(R[g])); idx['global_joints_rots'].append(torch.stack([k, torch.full_like(k, j)], 1))
            h = s.d.get('hips', []); sure = 'free' not in s.d or bool(h); h = [(0, .93)] * (not h or h[0][0] > .1) + list(h) + [(s.d['sec'], .93)] * (not h or h[-1][0] < s.d['sec'] - .05);
            if sure: data['root_y_pos'].append(f(pchip(p['t'], *zip(*h)))); idx['root_y_pos'].append(fr)
    seeds = [int(x) for x in os.environ.get('SEEDS', '0,1').split(',')]; todo = [(i, s) for i in ids for s in seeds]
    for a in range(0, len(todo), 6):
        b = todo[a:a + 6]; t0 = time.time(); torch.manual_seed(100 + b[0][1] + a); ps = [path(S[i]) for i, _ in b]
        o = m([text[S[i]['text']] for i, _ in b], [p['n'] for p in ps], constraint_lst=[[Blade(p, S[i])] for (i, _), p in zip(b, ps)], num_denoising_steps=int(os.environ.get('STEPS', 30)), first_heading_angle=[float(p['yaw'][0]) for p in ps], cfg_weight=[float(os.environ.get('CT', 2)), float(os.environ.get('CC', 2))], return_numpy=True, progress_bar=lambda x: x)
        for k, ((i, s), p) in enumerate(zip(b, ps)):
            n = p['n']; miss = np.linalg.norm(o['posed_joints'][k, :n, 42] - p['P'], axis=1); np.savez(f"{out}/{i.replace('/', '-')}_{s}.npz", rot=o['global_rot_mats'][k, :n], pos=o['posed_joints'][k, :n], contact=o['foot_contacts'][k, :n], hit=S[i]['hit']); print(f'{i} {s} miss {miss.mean():.2f}/{miss.max():.2f}', flush=True)
        print(round(time.time() - t0), 's', flush=True)
if __name__ == '__main__': main(sys.argv[1], sys.argv[2:] or list(S))
