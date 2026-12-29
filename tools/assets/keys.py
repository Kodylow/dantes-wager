"""Motion drawn by hand, for bodies no man can act for: beasts, giants, anything on four legs.
A clip is a few poses at a few moments. A pose says where the hips, hands and feet are and how the hips, chest and head are turned; legs and arms are bent to reach, the back and neck share the turn between, and everything passes smoothly from pose to pose.
All places are metres on the body as it was modelled, (right, up, forward), over the ground it started on. Turns are degrees: (bow forward, turn right, lean right). Leave out what does not change.
clip = dict(sec, keys=[(t, pose), ...], loop=False, hit=[...], go=[(t, right, forward), ...] or speed=, thud=[(t, how hard), ...], fn=None)
pose: hip, H, C, N (head), jaw, LH RH LF RF (hand, foot), eL eR (which way the elbow points), kL kR (knee), pL pR (0: the hand follows the arm, 1: planted on its knuckles), cL cR (curl of the fingers), fL fR (toe down), tL tR (the palm turned out, degrees), roll (hips, chest, head about the body's own length: for a man lying down)
A clip may say palm='flat' (down on the ground) or 'wall' (pushing) in place of the knuckles."""
import sys, os, json, struct, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scipy.spatial.transform import Rotation as Q
from scipy.interpolate import PchipInterpolator
from glb import Out
FPS = 30; unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
class Rig:
    def __init__(s, path):
        b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); N = g['nodes']; s.names, s.parent, s.off = [], {}, {}
        def walk(i, p):
            q = N[i]; nm = q.get('name', ''); s.names.append(nm); s.parent[nm] = p; s.off[nm] = np.array(q.get('translation', [0, 0, 0]), float); [walk(c, nm) for c in q.get('children', []) if 'mesh' not in N[c] and not N[c]['name'].endswith('Grip')]
        walk(next(i for i, q in enumerate(N) if q.get('name') == 'Root'), None); s.hip = s.off['Hips'][1]
def turn(e):
    e = np.asarray(e, float); return Q.from_euler('YXZ', np.stack([-e[..., 1], -e[..., 0], -e[..., 2]], -1), degrees=True)
G = np.array([1, 1, -1.])   # (right, up, forward) to the game's axes
def frame(d, p): d = unit(d); p = unit(p - (p * d).sum(-1, keepdims=True) * d); return np.stack([d, p, np.cross(d, p)], -1)
def bend(a, target, pole, l1, l2):
    """Two bones from a to target, the joint between them pushed towards pole."""
    v = target - a; D = np.linalg.norm(v, axis=-1, keepdims=True); d = v / np.maximum(D, 1e-6); L = np.clip(D, abs(l1 - l2) * 1.02, (l1 + l2) * .999); p = unit(pole - (pole * d).sum(-1, keepdims=True) * d); c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); return a + d * l1 * c + p * l1 * np.sqrt(np.maximum(1 - c * c, 0)), a + d * L, float((D - L).max())
STAND = dict(hip=(0, .77, 0), H=(4, 0, 0), C=(12, 0, 0), N=(10, 0, 0), jaw=4, LH=(-.46, .52, .16), RH=(.46, .52, .16), LF=(-.17, .11, 0), RF=(.17, .11, 0), eL=(-.5, -.2, -.9), eR=(.5, -.2, -.9), kL=(-.25, 0, 1), kR=(.25, 0, 1), pL=0, pR=0, cL=.55, cR=.55, fL=0, fR=0, tL=0, tR=0, roll=(0, 0, 0))
def make(rig, c):
    sec = c['sec']; n = int(round(sec * FPS)) + 1; t = np.arange(n) / FPS; loop = c.get('loop', False); keys = sorted(c['keys'], key=lambda k: k[0]); v = c.get('speed', 0.)
    def chan(name):
        k = [(a, np.atleast_1d(np.asarray(p[name], float))) for a, p in keys if name in p]
        if not k: k = [(0, np.atleast_1d(np.asarray(c.get('base', STAND).get(name, STAND[name]), float)))]
        if loop:
            k = [x for x in k if x[0] < sec - 1e-6]; k = [(a + sec * j, y) for j in (-2, -1, 0, 1, 2) for a, y in k]
        if len(k) == 1: return np.repeat(k[0][1][None], n, 0)
        a = np.array([x[0] for x in k]); return PchipInterpolator(a, np.stack([x[1] for x in k]), axis=0)(np.clip(t, a[0], a[-1]))
    X = {k: chan(k) for k in STAND}
    if 'fn' in c: c['fn'](t, X)
    go = np.zeros((n, 3))
    if v: go[:, 2] = t * v     # a loop is drawn on the spot, the feet sliding back under him
    elif 'go' in c: g = np.array(c['go'], float); q = PchipInterpolator(g[:, 0], g[:, 1:], axis=0)(np.clip(t, g[0, 0], g[-1, 0])); go[:, 0], go[:, 2] = q.T
    shake = np.zeros(n)
    for a, k in c.get('thud', []): d = t - a; shake += np.where(d > 0, k * np.exp(-np.maximum(d, 0) * 7) * np.sin(np.maximum(d, 0) * 26), 0)
    X['C'] = X['C'] + np.outer(shake, [1, 0, .3]); X['N'] = X['N'] + np.outer(np.r_[np.zeros(2), shake[:-2]], [1.7, 0, .5]); X['jaw'][:, 0] += np.abs(shake) * .8
    R = {k: None for k in rig.names}; H, C, N = (turn(X[k]) * Q.from_rotvec(np.outer(X['roll'][:, i], [0, -1., 0]), degrees=True) for i, k in enumerate('HCN')); mid = lambda a, b, w: a * Q.from_rotvec((a.inv() * b).as_rotvec() * w)
    R['Root'] = Q.identity(n); R['Hips'] = H; R['Spine1'] = mid(H, C, .3); R['Spine2'] = mid(H, C, .65); R['Chest'] = C; R['Neck1'] = mid(C, N, .3); R['Neck2'] = mid(C, N, .65); R['Head'] = N; R['Jaw'] = N * Q.from_rotvec(-X['jaw'][:, :1] * [1, 0, 0], degrees=True)
    P = {'Hips': X['hip'] * G}; short = 0
    def place(j): P[j] = P[rig.parent[j]] + R[rig.parent[j]].apply(rig.off[j])
    for j in ('Spine1', 'Spine2', 'Chest', 'Neck1', 'Neck2', 'Head'): place(j)
    for sd, s, x in (('Left', 'L', -1.), ('Right', 'R', 1.)):
        # the shoulder blade goes some way after the hand
        a0 = P['Chest'] + C.apply(rig.off[sd + 'Shoulder']); want = X[s + 'H'] * G; away = C.inv().apply(want - a0); up_ = np.clip(away[:, 1] / .5, -.6, 1) * 22; fw_ = np.clip(-away[:, 2] / .5, -.5, 1) * 16; R[sd + 'Shoulder'] = C * Q.from_euler('ZY', np.stack([x * up_, x * fw_], 1), degrees=True); place(sd + 'Shoulder'); place(sd + 'Arm')
        l1, l2 = np.linalg.norm(rig.off[sd + 'ForeArm']), np.linalg.norm(rig.off[sd + 'Hand']); el, w, e = bend(P[sd + 'Arm'], want, X['e' + s] * G, l1, l2); short = max(short, e); F0 = frame(np.array([x, 0, 0]), np.array([0, 0, 1.])); hinge = X['e' + s] * G
        for j, d in ((sd + 'Arm', el - P[sd + 'Arm']), (sd + 'ForeArm', w - el)): R[j] = Q.from_matrix(frame(d, hinge) @ F0.T)
        P[sd + 'ForeArm'], P[sd + 'Hand'] = el, w; y = unit(X['H'][:, 1] * 0 + 1)[:, None]; hd = turn(X['H'] * [0, 1, 0]); palm = dict(fist=([0, -1., -.12], [0, -.12, 1.]), flat=([x * .25, 0, -1.], [0, -1., 0]), wall=([x * .2, 1., -.1], [0, 0, -1.]))[c.get('palm', 'fist')]; tw = Q.from_rotvec(np.outer(-x * X['t' + s][:, 0], [x, 0, 0]), degrees=True); R[sd + 'ForeArm'] = R[sd + 'ForeArm'] * Q.from_rotvec(tw.as_rotvec() * .5); plant = hd * Q.from_matrix(frame(*map(np.array, palm)) @ frame(np.array([x, 0, 0]), np.array([0, -1., 0])).T); R[sd + 'Hand'] = mid(R[sd + 'ForeArm'] * Q.from_rotvec(tw.as_rotvec() * .5), plant, X['p' + s])
        cu = X['c' + s][:, 0]
        for f in ('Index', 'Middle', 'Ring', 'Pinky', 'Thumb'):
            for i in '123':
                j = f'{sd}{f}{i}'
                if j in rig.parent: R[j] = (R[sd + 'Hand'] if i == '1' else R[rig.parent[j]]) * Q.from_rotvec((-x * cu * (.4 if f == 'Thumb' else 1.35 if i == '1' else 1.2))[:, None] * [0, 0, 1])
        a = sd + 'Leg'; place(a); l1, l2 = np.linalg.norm(rig.off[sd + 'Shin']), np.linalg.norm(rig.off[sd + 'Foot']); kn, w, e = bend(P[a], X[s + 'F'] * G, X['k' + s] * G, l1, l2); short = max(short, e); F0 = frame(np.array([0, -1., 0]), np.array([0, 0, -1.])); hinge = X['k' + s] * G
        for j, d in ((a, kn - P[a]), (sd + 'Shin', w - kn)): R[j] = Q.from_matrix(frame(d, hinge) @ F0.T)
        yaw = np.degrees(np.arctan2(X['k' + s][:, 0], X['k' + s][:, 2])); toe = X['f' + s][:, 0]; R[sd + 'Foot'] = turn(np.stack([toe, yaw, toe * 0], 1)); R[sd + 'ToeBase'] = turn(np.stack([toe * .35, yaw, toe * 0], 1)); P[sd + 'Foot'] = w
    out = {}
    for j in rig.names[1:]:
        if R[j] is None: continue
        q = (R[rig.parent[j]].inv() * R[j]).as_quat(); s_ = np.sign((q[1:] * q[:-1]).sum(1)); q[1:] *= np.cumprod(np.where(s_ == 0, 1, s_))[:, None]; out[j] = q
    root = go * G; hips = P['Hips'] - (0 if v else root * [1, 0, 1]); feet = [X[k][:, 1] < .135 for k in ('LF', 'RF')]
    return dict(rot=out, root=root, hips=hips / rig.hip, feet=feet, short=short, n=n)
def write(rig, clips, out):
    from clips import spans
    o = Out(); idx = {n: i for i, n in enumerate(rig.names)}; o.g['animations'] = []; marks = {}; o.g['nodes'] = [{'name': n} for n in rig.names]; o.g['scenes'][0]['nodes'] = [0]
    for n in rig.names[1:]: o.g['nodes'][idx[rig.parent[n]]].setdefault('children', []).append(idx[n])
    for k, c in clips.items():
        m = make(rig, c); n = m['n']; T = o.acc((np.arange(n) / FPS).astype('f4'), 'SCALAR', mm=True); ch, sm = [], []; print(f"{k:28s}{(n - 1) / FPS:5.2f} s  short {m['short']:.2f}")
        def add(node, path, a, kind): sm.append({'input': T, 'output': o.acc(a.astype('f4'), kind), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': idx[node], 'path': path}})
        add('Root', 'translation', m['root'], 'VEC3'); add('Hips', 'translation', m['hips'], 'VEC3'); [add(j, 'rotation', q, 'VEC4') for j, q in m['rot'].items()]
        marks[k] = {'dur': round((n - 1) / FPS, 3), 'hit': c.get('hit', []), 'loop': c.get('loop', False), 'travel': np.round(m['root'][-1], 3).tolist(), 'root': np.round(m['root'][:, [0, 2]], 3).tolist(), 'plant': {'left': spans(m['feet'][0]), 'right': spans(m['feet'][1])}}
        o.g['animations'].append({'name': k, 'channels': ch, 'samplers': sm, 'extras': {x: marks[k][x] for x in ('hit', 'loop', 'travel')}})
    o.save(out); json.dump(marks, open(os.path.splitext(out)[0] + '.json', 'w'), separators=(',', ':')); print('WROTE', out, len(marks), 'clips', round(os.path.getsize(out) / 1e6, 1), 'MB')
