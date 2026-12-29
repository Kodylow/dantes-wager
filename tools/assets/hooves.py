"""python3 tools/assets/hooves.py <raw centaur.glb> <takes dir> <out.glb>
How a horse goes, worked out from its hooves: each stands still on the ground while it bears weight, then swings; the legs, the back and the man above follow. The man's arms and head come from recordings (stride.py)."""
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from canon import NAMES, PARENT
from glb import Glb, Out
from clips import convert, quat
from scipy.spatial.transform import Rotation as Q
from scipy.interpolate import PchipInterpolator
def rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def ry(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def ang(v): return np.arctan2(v[2], -v[1])   # how far a bone that hangs has swung towards the tail
class Horse:
    def __init__(s, path):
        g = Glb(path).g; N = g['nodes']; s.rest, s.par = {}, {}
        def go(i, at, p):
            n = N[i]; q = at + np.array(n.get('translation', [0, 0, 0])); s.rest[n['name']] = q; s.par[n['name']] = p
            for c in n.get('children', []): go(c, q, n['name'])
        go(0, np.zeros(3), None); s.own = [n for n in s.rest if n in ('Horse', 'Rump', 'Withers') or n[:4] in ('Fore', 'Hind') and n[-1].isdigit()]
        s.legs = [k + e for k in ('Fore', 'Hind') for e in ('L', 'R')]; s.hoof = {}
        for l in s.legs: a = s.rest[l + '4']; s.hoof[l] = np.array([a[0], 0, a[2] - (.105 if l[0] == 'F' else .09)])
    def leg(s, l, base, at, R0, hoof, curl):
        """World rotations of the four bones. at: where the leg hangs from; R0: how the body under it is turned; hoof: where the toe is; curl: how far the pastern is folded back."""
        p = [s.rest[f'{l}{i}'] for i in (1, 2, 3, 4)] + [s.hoof[l]]; b = [p[i + 1] - p[i] for i in range(4)]; fet = hoof - rx(curl) @ b[3]
        if l[0] == 'F':   # the shoulder blade swings with the hoof, then elbow and knee fold as they must
            want = fet - (at + b[0] + b[1] + b[2]); t = np.clip(-want[2] * .36, -.24, .24)   # rx(+) swings a hanging bone forwards
            for _ in range(24):
                el = at + rx(t) @ b[0]; d = fet - el; L = np.hypot(d[1], d[2]); m = np.hypot(*b[1][1:]) + np.hypot(*b[2][1:])
                if L <= m * .9995 or abs(t) > .36: break
                t += .01 * -np.sign(want[2])
            a, c = np.hypot(*b[1][1:]), np.hypot(*b[2][1:]); L = min(L, (a + c) * .9995); bend = np.arccos(np.clip((a * a + L * L - c * c) / (2 * a * L), -1, 1)); up = ang(d) - bend; kn = el + a * np.array([0, -np.cos(up), np.sin(up)]); lo = ang(fet - kn)
            return [rx(t), rx(-(up - ang(b[1]))), rx(-(lo - ang(b[2]))), rx(curl)]
        want = np.hypot(*(fet - at)[1:]); span = lambda f: b[0] + rx(-f) @ b[1] + rx(0) @ b[2]; F = np.linspace(-.55, 1.5, 200); D = np.array([np.hypot(*span(f)[1:]) for f in F]); k = D.argmax(); i = k + int(np.abs(D[k:] - want).argmin()); f = F[i]
        if k < i < len(F) - 1: j = i if D[i] < want else i + 1; f = np.interp(want, [D[j], D[j - 1]], [F[j], F[j - 1]])
        w = -(ang(fet - at) - ang(span(f))); return [rx(w), rx(w - f), rx(w), rx(curl)]
def pace(t, x, y): return PchipInterpolator(x, y)(t)
def walk(h, speed, stride, duty=.64, lift=.13, order=(0, .5, .25, .75), bob=.012, deep=0.):
    """order: when HindL, HindR, ForeL, ForeR come down, in parts of a stride."""
    T = stride / speed; n = int(round(T * 30)); out = []; when = dict(zip(('HindL', 'HindR', 'ForeL', 'ForeR'), order)); reach = stride * duty
    for f in range(n + 1):
        u = f / n; w = 2 * np.pi; pose = {}; hx = {}; cu = {}
        for l, o in when.items():
            p = (u - o) % 1; H = h.hoof[l].copy(); mid = H[2] + (-.14 if l[0] == 'H' else .02); front, hind = mid - reach / 2, mid + reach / 2
            if p < duty: q = p / duty; H[2] = front + (hind - front) * q; c = -pace(q, [0, .5, .8, 1], [-.12, .20, .02, -.42])   # the pastern sinks under the weight, then the toe is the last to leave
            else: q = (p - duty) / (1 - duty); s_ = pace(q, [0, .25, .7, 1], [0, .16, .9, 1]); H[2] = hind + (front - hind) * s_; H[1] = (lift + deep) * np.sin(np.pi * q ** .85) ** 1.2; c = -pace(q, [0, .25, .6, 1], [-.42, -1.25, -.55, -.12])
            hx[l] = H; cu[l] = -c
        y = -.028 - bob * np.cos(2 * w * (u - .08)); pose['Horse'] = (np.array([.012 * np.sin(w * (u + .1)), y, 0]), rz(.022 * np.sin(w * (u + .1))) @ rx(.012 * np.sin(2 * w * u)))
        pose['Rump'] = rz(.035 * np.sin(w * (u - .02))) @ ry(.03 * np.sin(w * (u + .15))) @ rx(-.02 * np.sin(2 * w * (u + .05))); pose['Withers'] = rz(-.02 * np.sin(w * (u + .22))) @ rx(.02 * np.sin(2 * w * (u - .12)))
        out.append(solve(h, pose, hx, cu))
    return out, np.linspace(0, -stride, n + 1), T
def stand(h, sec=7.):
    """Four feet down, one hip dropped for a while, a hoof lifted and set back."""
    n = int(sec * 30); out = []; m = sec / 7; k = [0, 1.2 * m, 2.2 * m, 4.2 * m, 5.0 * m, sec]
    for f in range(n + 1):
        t = f / 30; rest = pace(t, k, [0, 0, 1, 1, 0, 0]); up = pace(t, [0, 5.1 * m, 5.45 * m, 5.7 * m, 6.05 * m, sec], [0, 0, 1, .8, 0, 0]); w = 2 * np.pi * t / sec; pose = {'Horse': (np.array([.03 * rest, -.006 + .004 * np.sin(w * 2) - .012 * rest, 0]), rz(.02 * rest)), 'Rump': rz(-.075 * rest) @ ry(.03 * rest), 'Withers': rx(.012 * np.sin(w)) @ rz(-.02 * rest)}; hx, cu = {}, {}
        for l in h.legs: hx[l] = h.hoof[l] + [0, 0, -.12 if l[0] == 'H' else .02]; cu[l] = -.1
        hx['HindL'] = hx['HindL'] + [0, .03 * rest, -.10 * rest]; cu['HindL'] = -.1 - .55 * rest; hx['ForeR'] = hx['ForeR'] + [0, .11 * up, -.05 * up]; cu['ForeR'] = -.1 - .9 * up; out.append(solve(h, pose, hx, cu))
    return out, np.zeros(n + 1), sec
def solve(h, pose, hoof, curl):
    W, P = {}, {}; d, R = pose['Horse']; W['Horse'], P['Horse'] = R, h.rest['Horse'] + d
    for n in ('Rump', 'Withers'): W[n] = R @ pose[n]; P[n] = P['Horse'] + R @ (h.rest[n] - h.rest['Horse'])
    for l in h.legs:
        b = 'Withers' if l[0] == 'F' else 'Rump'; at = P[b] + W[b] @ (h.rest[l + '1'] - h.rest[b]); tw = -curl[l]
        for i, r in enumerate(h.leg(l, b, at, W[b], hoof[l], tw), 1): W[f'{l}{i}'] = r
    return W, P
def clip(o, idx, marks, name, h, made, take, sway=.35, loop=True):
    """take: (file, from, to) for the man; he rides on the withers and his own sway is kept in part."""
    frames, z, T = made; n = len(frames); rot, root = ({j: Q.from_quat(q).as_matrix() for j, q in take['rot'].items()}, take['root']) if isinstance(take, dict) else convert(take[0], take[1], take[2], ())[:2]; m = len(root); s = np.linspace(0, m - 1, n) if m < n * 1.6 else np.arange(n) * 1.; cut = lambda R: Q.concatenate([slerp(R, x) for x in s]).as_matrix()
    man = {j: cut(rot[j]) for j in rot if not any(k in j for k in ('Leg', 'Shin', 'Foot', 'Toe'))}; k = 10; e = .5 - .5 * np.cos(np.linspace(0, np.pi, k))
    for j, R in man.items():   # the end is led back to the beginning
        d = (Q.from_matrix(R[-1]).inv() * Q.from_matrix(R[0])).as_rotvec(); R[-k:] = (Q.from_matrix(R[-k:]) * Q.from_rotvec(d * e[:, None])).as_matrix()
    H = man['Hips']; mean = Q.from_matrix(H).mean().as_matrix(); yaw = np.arctan2(mean[0, 2], mean[2, 2]); H = np.stack([Q.from_rotvec((Q.from_matrix(ry(-yaw) @ x)).as_rotvec() * sway).as_matrix() for x in H]); wr = np.stack([w['Withers'] for w, _ in frames]); wp = np.stack([p['Withers'] for _, p in frames])
    man['Hips'] = wr @ H; place = wp + wr @ (h.rest['Hips'] - h.rest['Withers']); T_ = o.acc((np.arange(n) / 30).astype('f4'), 'SCALAR', mm=True); ch, sm = [], []
    def add(node, path, v): sm.append({'input': T_, 'output': o.acc(v.astype('f4'), 'VEC3' if path == 'translation' else 'VEC4'), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': idx[node], 'path': path}})
    path = np.stack([z * 0, z * 0, z], 1); add('Root', 'translation', path); add('Hips', 'translation', place / h.rest['Hips'][1]); add('Horse', 'translation', np.stack([p['Horse'] for _, p in frames])); [add(j, 'rotation', quat(R)) for j, R in man.items()]
    for j in h.own: q = h.par[j]; add(j, 'rotation', quat(np.stack([(w[q].T if q in w else np.eye(3)) @ w[j] for w, _ in frames])))
    dur = (n - 1) / 30; marks[name] = {'dur': round(dur, 3), 'hit': take.get('hit', []) if isinstance(take, dict) else [], 'loop': loop, 'travel': [0, 0, round(float(z[-1]), 3)], 'root': np.round(path[:, [0, 2]], 3).tolist(), 'plant': {'left': [], 'right': []}}; o.g['animations'].append({'name': name, 'channels': ch, 'samplers': sm})
def slerp(R, x): i = min(int(x), len(R) - 2); a = Q.from_matrix(R[i]); return Q.from_rotvec((a.inv() * Q.from_matrix(R[i + 1])).as_rotvec() * (x - i)) if False else a * Q.from_rotvec((a.inv() * Q.from_matrix(R[i + 1])).as_rotvec() * (x - i))
def main(src, takes, out):
    h = Horse(src); o = Out(); idx = {}; marks = {}; o.g['animations'] = []; par = dict(PARENT) | {n: h.par[n] for n in h.own}
    for i, n in enumerate(list(NAMES) + h.own): idx[n] = i; o.g['nodes'].append({'name': n})
    for n in idx:
        if par[n]: o.g['nodes'][idx[par[n]]].setdefault('children', []).append(idx[n])
    o.g['scenes'][0]['nodes'] = [0]; man = lambda t, a=0, b=1e9: (f'{takes}/{t}.npz', a, b); have = lambda t: os.path.exists(f'{takes}/{t}.npz')
    w = walk(h, 1.25, 1.4, lift=.10)
    for name, made, take in (('centaur/stand', stand(h), 'cherub-idle_9'), ('centaur/stern', stand(h, 6.5), 'shade-folded_9'), ('centaur/walk', w, 'cherub-walk0_9'), ('centaur/march', w, 'shade-folded_9'), ('centaur/wade', walk(h, .7, 1.25, .68, .2, bob=.02, deep=.12), 'shade-surrender_9')):
        if have(take): clip(o, idx, marks, name, h, made, man(take)); print(name, marks[name]['dur'], marks[name]['travel'])
        else: print('no take', take)
    from keys import Rig, make; from damned import RIDERS; me = Rig(os.path.join(os.path.dirname(src) or '.', 'shade.glb'))   # these are drawn, on the bare man he was made from
    for name, c in RIDERS.items(): r = make(me, c); clip(o, idx, marks, name, h, stand(h, c['sec']), dict(r, hit=c.get('hit', [])), sway=1, loop=c.get('loop', False)); print(name, marks[name]['dur'], 'short', round(r['short'], 2))
    o.save(out); json.dump(marks, open(os.path.splitext(out)[0] + '.json', 'w'), separators=(',', ':'))
if __name__ == '__main__': main(*sys.argv[1:4])
