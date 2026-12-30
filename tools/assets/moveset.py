"""python3 tools/assets/moveset.py <takes dir> [public/assets/anim/move]
Packs the takes of moves.py into one file the game searches many times a second (src/render/body/mover.ts): 30 pictures a second, each with where the drawn path is, how the body hangs off it, every joint, and which feet are down.
<out>.json: {joints, clips: [{id, set, at, n, free, ...marks}]}. <out>.bin, one block after another for all frames: path x, z (in hip heights), yaw and hips x, y, z (float32); toes x, y, z off the path, left then right (float32); joints xyzw (int16); feet (uint8: 1 left, 2 right).
The path is the one he was sent along, not his smoothed hips: that is how the sim moves, at once, and his body lags and leans off it."""
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from canon import NAMES, PARENT, FINGERS
from clips import AT, HIP, Y, quat
import moves
from man import carry, taller, keep, by, inv, mul, plant, share
JOINTS = [n for n in NAMES[1:] if not any(f in n for f in FINGERS)]
PICK = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'moveset.json')))   # [{kind, takes: [seeds], set, free, from, to, law, ...}], in seconds of the take
def turn(a): c, s, o, i = np.cos(a), np.sin(a), np.zeros(len(a)), np.ones(len(a)); return np.stack([np.stack([c, o, s], 1), np.stack([o, i, o], 1), np.stack([-s, o, c], 1)], 1)
def feet(p):
    """Down: low, and hardly moving over the ground. The model's own word for it misses the quick steps of a sprint, where a foot slips a little in the take; the game holds it still."""
    out = np.zeros(len(p), 'u1'); go = smooth(np.linalg.norm(np.gradient(p[:, 0][:, [0, 2]], axis=0), axis=1) * 30, 4)
    for bit, s in ((1, 'Left'), (2, 'Right')): t = p[:, AT[s + 'ToeBase']]; v = np.linalg.norm(np.gradient(t[:, [0, 2]], axis=0), axis=1) * 30; out |= ((v < 1.3 + .22 * go) & (t[:, 1] < .075)).astype('u1') * bit
    return out
def holds(p):
    """On a wall: 1 and 2 for the feet, 4 and 8 for the hands, while each stays where it took hold."""
    out = np.zeros(len(p), 'u1')
    for bit, n in ((1, 'LeftFoot'), (2, 'RightFoot'), (4, 'LeftHand'), (8, 'RightHand')): v = smooth(np.linalg.norm(np.gradient(p[:, AT[n]], axis=0), axis=1) * 30, 2); out |= (v < .8).astype('u1') * bit
    return out
SWAP = [JOINTS.index(n.replace('Left', '#').replace('Right', 'Left').replace('#', 'Right')) for n in JOINTS]
smooth = lambda x, k=9: np.convolve(np.pad(x, k, 'edge'), np.hanning(2 * k + 3)[1:-1] / np.hanning(2 * k + 3)[1:-1].sum(), 'valid')
def law(how, hips, p, root, yaw):
    """What the sim does with a move of its own, laid along the take from `from` to `to`: his path over the ground, and how high it has him. The take keeps only what his body does beside that."""
    n = len(hips); t = np.arange(n) / 30; F = np.zeros(n); k = how.get('law'); a, b = how.get('from', 0), how.get('to', 1); u = np.clip((t - a) / (b - a), 0, 1); at = lambda s, x: np.interp(s, t, x); inside = (t >= a) & (t <= b); hy = hips[:, 1]
    if k and 'loose' in how: root = np.stack([smooth(hips[:, 0]), np.zeros(n), smooth(hips[:, 2])], 1); yaw = np.zeros(n)
    if k == 'air': rest = at(a, hy) + (at(b, hy) - at(a, hy)) * u; A = max(0, float((hy - rest)[inside].max())); F = np.where(inside, 4 * A * u * (1 - u), 0)
    elif k in ('vault', 'hop', 'mantle'):
        up = how.get('up', 0); h = np.clip((u - .55) / .45, 0, 1) if k == 'mantle' else u; F = up * (np.clip(u / .7, 0, 1) if k == 'mantle' else u) + {'vault': 1.1, 'hop': .25, 'mantle': 0}[k] * np.sin(np.pi * u) * inside; w = root.copy()
        for c in (0, 2): w[inside, c] = (at(a, root[:, c]) + (at(b, root[:, c]) - at(a, root[:, c])) * h)[inside]
        root = w
    elif k == 'land': F = np.where(t < b, np.maximum(0, hy - at(b, hy)), 0)
    elif k == 'climb':
        i = inside; up = np.polyfit(t[i], hy[i], 1); side = np.polyfit(t[i], hips[i, 0], 1); reach = np.minimum(p[:, AT['LeftHand']] @ Y, p[:, AT['RightHand']] @ Y)[:, 2][i]; go = abs(up[0]) > abs(side[0]); deep = np.polyval(np.polyfit(t[i], hips[i, 2], 1), t) if not go else np.full(n, hips[i, 2].mean()); z = deep + np.quantile(reach - deep[i], .15) - .1 + .42; F = np.polyval(up, t) - .95 if go else np.full(n, up[0] * t.mean() + up[1] - .95); root = np.stack([np.full(n, hips[i, 0].mean()) if go else np.polyval(side, t), np.zeros(n), z], 1); yaw = np.zeros(n); how['way'] = round(float(abs(up[0] if go else side[0]) / HIP), 3)
    return root, yaw, F
def take(path, j, how, flip=False):
    path_ = os.path.basename(path); d = np.load(path); G = Y @ d['rot'].astype(float) @ Y; p = d['pos'].astype(float); hips = p[:, 0] @ Y; root, yaw, F = law(how, hips, p, np.stack([-j['P'][:, 0], np.zeros(j['n']), -j['P'][:, 1]], 1), j['Y']); U = np.swapaxes(turn(yaw), 1, 2); low = root.copy(); low[:, 1] = F
    put = lambda q: np.einsum('fij,fj->fi', U, q @ Y - low) / HIP; off = put(p[:, 0]); toes = np.concatenate([put(p[:, AT[s + 'ToeBase']]) for s in ('Left', 'Right')], 1); R = {n: G[:, AT[n]] for n in JOINTS}; rot = []; on = holds(p) if how.get('law') == 'climb' else feet(p); path = np.stack([root[:, 0] / HIP, root[:, 2] / HIP, yaw], 1)
    for n in JOINTS: q = PARENT[n]; rot.append(quat(U @ R[n] if q == 'Root' else np.swapaxes(R[q], 1, 2) @ R[n]))
    # Inside a man's limits; then the toes go where the mended legs have them.
    rot = np.stack(rot, 1); hips_ = off * HIP; off3 = {}; mended = rot.copy(); way = np.stack([root[:, 0], root[:, 2], yaw], 1); foot_ = how.get('law') is None
    def world(r):
        at, turned = {'Hips': hips_}, {'Hips': r[:, 0]}
        for m in JOINTS[1:]:
            q = PARENT[m]
            if m not in off3: off3[m] = by(turned[q] * [-1, -1, -1, 1], put(p[:, AT[m]]) * HIP - at[q])
            at[m] = at[q] + by(turned[q], off3[m]); turned[m] = mul(turned[q], r[:, JOINTS.index(m)])
        return at
    world(rot)
    if how.get('tall'): dh = taller(JOINTS, mended, world(mended), how['tall']); hips_ = hips_ + dh[:, None] * [0, 1, 0]; off = off + dh[:, None] * [0, 1 / HIP, 0]
    if not how.get('law') and 'dodge' not in path_ and 'roll' not in path_: carry(JOINTS, mended, way, how['set'] == 'g', bool(how.get('loop')))
    keep(JOINTS, mended, on)
    if foot_: plant(JOINTS, mended, way, on, world); keep(JOINTS, mended, on)
    keep(JOINTS, mended, on, True); at = world(mended); toes = np.concatenate([at[s + 'ToeBase'] for s in ('Left', 'Right')], 1) / HIP; rot = mended
    if flip: rot = rot[:, SWAP] * [1, -1, -1, 1]; off = off * [-1, 1, 1]; toes = toes[:, [3, 4, 5, 0, 1, 2]] * [-1, 1, 1, -1, 1, 1]; on = (on >> 1 & 5) | (on & 5) << 1; path = path * [-1, 1, -1]
    BONES.update({m: np.median(v, 0) for m, v in off3.items()})
    return np.concatenate([path, off], 1).astype('f4'), toes.astype('f4'), np.round(rot * 32767).astype('i2'), on.astype('u1')
BONES = {}
def stand(hips, r):
    at, turned = {'Hips': hips}, {'Hips': r[:, 0]}
    for i, m in enumerate(JOINTS[1:], 1): q = PARENT[m]; at[m] = at[q] + by(turned[q], BONES[m]); turned[m] = mul(turned[q], r[:, i])
    return at
def loop(a, t, b, c, secs=5):
    """One or more whole strides cut out of a steady take and joined end to start: what little they differ by is spread over the round, so it closes to nothing. Then he can run on for ever without a change of take."""
    n = len(a); q = b.astype(float) / 32767; heels = [i for i in range(1, n) if c[i] & 1 and not c[i - 1] & 1]; best = None
    body = [i for i, m in enumerate(JOINTS) if 'Hand' not in m]
    for i in range(3, n - 14):
        for j in range(i + 12, min(n - 3, i + 60)):
            strides = sum(i < h <= j for h in heels)
            if not strides: continue
            e = sum((1 - np.abs((q[i + k][body] * q[j + k][body]).sum(1))).sum() for k in (-2, 0, 2)) * 60 + sum(np.abs(t[i + k] - t[j + k]).sum() for k in (-2, 0, 2)) * 2 + .15 * (c[i] != c[j]) - .02 * strides
            if best is None or e < best[0]: best = (e, i, j)
    e, i, j = best; m = j - i; u = np.arange(m)[:, None] / m; go = a[j, :3] - a[i, :3]; go[2] = 0; A, T, Q = a[i:j].copy(), t[i:j] + (t[i] - t[j]) * u, q[i:j].copy(); A[:, 3:] += (a[i, 3:] - a[j, 3:]) * u; A[:, 2] = a[i:j, 2] + (a[i, 2] - a[j, 2]) * u[:, 0]
    for x in range(len(JOINTS)): gap = mul(inv(q[j:j + 1, x]), q[i:i + 1, x]); gap = gap * np.sign(gap[:, 3:] + 1e-12); Q[:, x] = mul(Q[:, x], share(np.repeat(gap, m, 0), u[:, 0]))
    k = max(2, round(secs * 30 / m)); at = np.concatenate([A + np.concatenate([go, np.zeros(3)]) * r for r in range(k)]); T = np.concatenate([T] * k); Q = np.concatenate([Q] * k); C = np.concatenate([c[i:j]] * k); way = at[:, :3] * [HIP, HIP, 1]; plant(JOINTS, Q, way, C, lambda r: stand(at[:, 3:] * HIP, r)); keep(JOINTS, Q, C); w = stand(at[:, 3:] * HIP, Q); T = np.concatenate([w[s + 'ToeBase'] for s in ('Left', 'Right')], 1) / HIP; print('  loop of', m, 'pictures, seam', round(float(e), 2)); return at.astype('f4'), T.astype('f4'), np.round(Q * 32767).astype('i2'), C, m
def main(takes, out='public/assets/anim/move'):
    J = {j['id']: j for j in moves.jobs()}; A, T, B, C, L, at = [], [], [], [], [], 0
    for how in PICK:
        how = dict(how); kind = how.pop('kind'); name = how.pop('as', kind)
        for s in how.pop('takes'):
            for f in ((False, True) if how.get('flip') else (False,)):
                h = dict(how); a, t, b, c = take(f"{takes}/{how.get('dir', '')}{kind}_{s}.npz", J.get(kind) or dict(P=np.zeros((1000, 2)), Y=np.zeros(1000), n=1000), h, f); a, t, b, c, m = loop(a, t, b, c) if h.get('loop') else (a, t, b, c, 0); h.update(dict(loop=m) if m else {}); n = len(a); L.append(dict({k: v for k, v in h.items() if k in ('set', 'free', 'from', 'to', 'way', 'out', 'grip', 'loop')}, **({'grip': [*h['grip'][:2], dict(l='r', r='l', b='b')[h['grip'][2]]]} if f and 'grip' in h else {}), id=f"{name.replace('left', 'RIGHT').replace('right', 'left').replace('RIGHT', 'right') if f else name}/{s}{'-m' if f else ''}", at=at, n=n)); at += n; A.append(a); T.append(t); B.append(b); C.append(c)
    with open(out + '.bin', 'wb') as f: [f.write(np.concatenate(x).tobytes()) for x in (A, T, B, C)]
    json.dump(dict(joints=JOINTS, frames=at, clips=L), open(out + '.json', 'w'), separators=(',', ':')); print(out, len(L), 'takes', round(at / 30), 's', round(os.path.getsize(out + '.bin') / 1e6, 2), 'MB')
if __name__ == '__main__': main(*sys.argv[1:])
