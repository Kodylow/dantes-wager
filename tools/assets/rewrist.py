"""python3 tools/assets/rewrist.py plain.glb out.glb <body.glb> <marks.json> [clip ids, or none for every clip that needs it...]   (needs torch) : puts right the wrists of clips already packed (first undo the packing with plain.mjs, and pack again after with pack.sh).
The blade keeps the path it was drawn on and what the clip says it cuts; the arm that carries it becomes one a man could have. Where both hands hold the hilt they still do."""
import sys, os, json, struct, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from motion import SH, EL, HA, TILT, grip, norm
from strokes import S
from wrists import ease_in, put, bends, FLEX, ULNAR, RADIAL, ROLL
C = np.diag([-1., 1, -1]); BONES = {12: 'LeftArm', 13: 'LeftForeArm', 14: 'LeftHand', 40: 'RightArm', 41: 'RightForeArm', 42: 'RightHand'}   # the model faces +Z, the game -Z
KIND = {5120: 'i1', 5121: 'u1', 5122: 'i2', 5123: 'u2', 5126: 'f4'}; WIDE = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}; FULL = {'i1': 127, 'i2': 32767, 'u1': 255, 'u2': 65535}
def load(p): b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + n]), bytearray(b[28 + n:])
def values(j, B, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; k = KIND[a['componentType']]; d = np.dtype(k); c = WIDE[a['type']]; st = v.get('byteStride') or d.itemsize * c; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); x = np.stack([np.frombuffer(B, d, c, o + q * st) for q in range(a['count'])]).astype(float); return x / FULL[k] if a.get('normalized') else x
def mat(q): x, y, z, w = (q / np.linalg.norm(q, axis=-1, keepdims=True)).T; return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], -1), np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], -1), np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1)], -2)
def quat(R):
    from scipy.spatial.transform import Rotation; q = Rotation.from_matrix(R).as_quat()
    for i in range(1, len(q)): q[i] *= -1 if q[i] @ q[i - 1] < 0 else 1
    return q
class Rig:
    def __init__(s, body):
        s.N = load(body)[0]['nodes']; s.up = {c: k for k, n in enumerate(s.N) for c in n.get('children', [])}; s.i = {n.get('name'): k for k, n in enumerate(s.N)}
    def pose(s, tr, n):
        P, R = {}, {}
        def go(k):
            if k in P: return
            nd = s.N[k]; nm = nd.get('name'); t = np.tile(np.array(nd.get('translation', [0, 0, 0]), float), (n, 1)); r = tr.get((nm, 'rotation'), np.tile(np.array(nd.get('rotation', [0, 0, 0, 1]), float), (n, 1)))
            if nm == 'Hips' and (nm, 'translation') in tr: t = tr[nm, 'translation'] * t[0, 1]
            r = mat(r); u = s.up.get(k)
            if u is None: P[k], R[k] = t, r
            else: go(u); P[k] = P[u] + np.einsum('tij,tj->ti', R[u], t); R[k] = R[u] @ r
        for k in range(len(s.N)): go(k)
        return {s.N[k].get('name'): (P[k], R[k]) for k in P}
def track(j, B, a, n):
    tr = {}; tt = np.arange(n) / 30
    for c in a['channels']:
        m = a['samplers'][c['sampler']]; t = values(j, B, m['input'])[:, 0]; v = values(j, B, m['output']).copy()
        if v.shape[1] == 4:
            for i in range(1, len(v)): v[i] *= -1 if v[i] @ v[i - 1] < 0 else 1
        tr[j['nodes'][c['target']['node']]['name'], c['target']['path']] = np.stack([np.interp(tt, t, v[:, k]) for k in range(v.shape[1])], 1)
    return tr
def arms(F, n):
    pos, rot = np.zeros((n, 77, 3)), np.tile(np.eye(3), (n, 77, 1, 1))
    for k, nm in BONES.items(): pos[:, k], rot[:, k] = F[nm][0] @ C, C @ F[nm][1] @ C
    return pos, rot
def steel(rot, side='R'): k = -1. if side == 'R' else 1.; c, s = np.cos(TILT[side]), np.sin(TILT[side]); return rot[:, HA[side]] @ np.array([s * k, 0, c]), rot[:, HA[side]] @ np.array([c * k, 0, -s])
def fist(pos, rot, side): return pos[:, HA[side]] + rot[:, HA[side]] @ grip(side)
def past(pos, rot, side): b, x, d, r = bends(pos, rot, side); return 100 * ((np.abs(x) > FLEX + 5) | (d > ULNAR + 5) | (d < -RADIAL - 5) | (np.abs(r) > ROLL + 10) | (b > 75)).mean(), b.max()
def cut(pos, rot):
    """How far the edge is from the way the blade goes, in degrees, and how fast its point is."""
    b, e = steel(rot); v = np.gradient(fist(pos, rot, 'R') + b * .75, axis=0) * 30; v = v - (v * b).sum(1, keepdims=True) * b; return np.degrees(np.arccos(np.clip(np.abs((norm(v) * e).sum(1)), 0, 1))), np.linalg.norm(v, axis=1)
def both(id, t):
    """0 to 1: how firmly the left hand should be on the same hilt, and how far along it from the right, as the blow was drawn."""
    m = S.get(id, {}); a, z = m.get('two', (99, 99)); w = np.clip(np.minimum((t - a) / .15 + 1, (z - t) / .2 + 1), 0, 1) if a < 99 else t * 0; return w * w * (3 - 2 * w), t * 0 + m.get('fore', -.115)
def mend(id, pos, rot, hits, loop=False, still=None):
    if loop: n = len(pos) - 1; pos, rot = [np.concatenate([x[:-1], x[:-1], x]) for x in (pos, rot)]
    t = np.arange(len(pos)) / 30; empty = 'empty' in S.get(id, {}) or id.startswith('fiend/')
    if empty:
        for s in 'RL':
            if past(pos, rot, s)[0] > 3: _, _, H, E, R = ease_in(pos, rot, s, np.full(len(pos), .06), blade=False); put(pos, rot, s, H, E, R)
        return (pos[n:2 * n + 1], rot[n:2 * n + 1]) if loop else (pos, rot), 0, 0, 0
    near = np.exp(-(np.min([np.abs(t - x) for x in hits] or [t * 0 + 9], axis=0) / .08) ** 2); w, x = both(id, t); C1, g, H, E, R = ease_in(pos, rot, 'R', .10 - .06 * near, hits, tries=(0,) if loop or id.startswith('brute/') else (0, 90, 180, 270), still=still); put(pos, rot, 'R', H, E, R); b, _ = steel(rot)
    # What the left hand cannot reach it lets go of, in good time.
    y = fist(pos, rot, 'R') + b * x[:, None]; far = np.linalg.norm(y - pos[:, SH['L']], axis=1) > .565; k = np.array([1, 2, 3, 4, 3, 2, 1]) / 16; far = np.array([far[max(0, i - 3):i + 4].any() for i in range(len(t))]); w = w * np.convolve(np.pad(1. - far, 3, 'edge'), k, 'valid'); hilt = (y, b, w) if w.max() > .5 else None
    if past(pos, rot, 'L')[0] > 3 or hilt: _, _, H, E, R = ease_in(pos, rot, 'L', np.full(len(pos), .08), blade=False, hilt=hilt); put(pos, rot, 'L', H, E, R)
    gap = np.linalg.norm(fist(pos, rot, 'L') - y, axis=1)[w > .9]; return (pos[n:2 * n + 1], rot[n:2 * n + 1]) if loop else (pos, rot), g, gap.max() if len(gap) else 0, (w > .9).mean()
def main(src, out, body, marks, ids):
    j, B = load(src); M = json.load(open(marks)); rig = Rig(body); a = next(a for a in j['animations'] if a['name'].endswith('/idle')); idle = arms(rig.pose(track(j, B, a, 2), 2), 2)[1][0, 42]
    for a in j['animations']:
        if ids and a['name'] not in ids: continue
        m = M[a['name']]; n = max(j['accessors'][s['output']]['count'] for s in a['samplers']); F = rig.pose(track(j, B, a, n), n); pos, rot = arms(F, n); was = [past(pos, rot, s) for s in 'RL']; e0, _ = cut(pos, rot)
        if not ids and (max(w[0] for w in was) <= 3 or m.get('loop') and body.endswith('brute.glb') and was[0][1] < 60) and a['name'].split('/')[1] != 'guard': continue
        # Where it begins or ends in his ready stance, it still does.
        t = np.arange(n) / 30; still = sum(np.exp(-x / .12) * (np.degrees(np.arccos(np.clip((np.trace(R.T @ idle) - 1) / 2, -1, 1))) < 50) for x, R in ((t, rot[0, 42]), (t[::-1], rot[-1, 42]))) if not m.get('loop') else None; hits = m.get('hit', []); (pos, rot), g, gap, two = mend(a['name'], pos, rot, hits, m.get('loop'), still); now = [past(pos, rot, s) for s in 'RL']; e1, sp = cut(pos, rot); q = [min(n - 1, round(h * 30)) for h in hits]
        print(f"{a['name']:22s} right {was[0][0]:3.0f}% {was[0][1]:3.0f} -> {now[0][0]:3.0f}% {now[0][1]:3.0f} | left {was[1][0]:3.0f}% {was[1][1]:3.0f} -> {now[1][0]:3.0f}% {now[1][1]:3.0f} | rolled {g}, both hands on it {100 * two:.0f}% of the time, off by {gap * 100:.1f} cm | edge off the cut " + ', '.join(f'{e0[k]:.0f} -> {e1[k]:.0f} at {sp[k]:.0f} m/s' for k in q), flush=True)
        for side, X in (('Left', 'L'), ('Right', 'R')):
            up = F[side + 'Shoulder'][1]
            for nm, k in ((side + 'Arm', SH[X]), (side + 'ForeArm', EL[X]), (side + 'Hand', HA[X])):
                G = C @ rot[:, k] @ C; v = quat(up.transpose(0, 2, 1) @ G).astype('f4'); up = G; c = next(c for c in a['channels'] if c['target']['path'] == 'rotation' and j['nodes'][c['target']['node']]['name'] == nm); s = a['samplers'][c['sampler']]
                while len(B) % 4: B.append(0)
                j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=v.nbytes)); B.extend(v.tobytes()); j['accessors'].append(dict(bufferView=len(j['bufferViews']) - 1, componentType=5126, type='VEC4', count=n)); s['output'] = len(j['accessors']) - 1
                full = next(i for i in (x['input'] for x in a['samplers']) if j['accessors'][i]['count'] == n); s['input'] = full
    j['buffers'] = [dict(byteLength=len(B))]; s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4); B += b'\0' * (-len(B) % 4); open(out, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(s) + len(B), len(s), 0x4E4F534A) + s + struct.pack('<II', len(B), 0x004E4942) + bytes(B)); print('wrote', out)
if __name__ == '__main__': main(*sys.argv[1:5], sys.argv[5:])
