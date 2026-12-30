"""python3 fit.py <take.npz> <out.npz> [--hits s,s] : a take on the 77 joints becomes a pose of the figure for every picture, by the way through the whole clip that keeps nearest to it with every joint inside its limits.
What comes out: q (pictures, 57), the pose as MuJoCo writes it, at 60 pictures a second."""
import sys, numpy as np, torch
from figure import BODY, UP, JOINTS, offset, AT, D, bare, GRIP, TILT, SWORD
T = lambda x: torch.as_tensor(np.asarray(x), dtype=torch.float32)
def exp(w):
    a = (w * w).sum(-1, keepdim=True).add(1e-12).sqrt(); q = torch.cat([torch.cos(a / 2), w / a * torch.sin(a / 2)], -1); return q
def mul(a, b): w, x, y, z = a.unbind(-1); W, X, Y, Z = b.unbind(-1); return torch.stack([w * W - x * X - y * Y - z * Z, w * X + x * W + y * Z - z * Y, w * Y - x * Z + y * W + z * X, w * Z + x * Y - y * X + z * W], -1)
def by(q, v): u, w = q[..., 1:], q[..., :1]; t = 2 * torch.cross(u, v.expand_as(u), dim=-1); return v + w * t + torch.cross(u, t, dim=-1)
def hinge(a, ax): o = torch.zeros_like(a); s = torch.sin(a / 2); return torch.stack([torch.cos(a / 2)] + [s if c == ax else o for c in 'xyz'], -1)
class Chain:
    """The figure's bones as plain arithmetic, so that a pose can be sought by its slope."""
    def __init__(s):
        s.lim, s.at, k = [], {}, 0
        for n in BODY:
            for a, lo, hi, _ in JOINTS.get(n, []):
                if a != 'ball': s.at[n, a] = k; s.lim.append((lo * D, hi * D)); k += 1
        s.at['tilt'] = k; s.lim.append((-14 * D, 32 * D)); s.lim = T(s.lim); s.n = k + 1; s.off = {n: T(offset(n)) for n in BODY[1:]}
    def __call__(s, root, turn, hinges, balls):
        """root (t,3); turn (t,4) of the hips; hinges (t, n) in radians; balls {name: (t,4)}. Place and turn of every part."""
        P, R = {'Hips': root}, {'Hips': turn}
        for n in BODY[1:]:
            u = UP[n]; P[n] = P[u] + by(R[u], s.off[n].to(root)); q = R[u]
            for a, *_ in JOINTS[n]: q = mul(q, balls[n] if a == 'ball' else hinge(hinges[:, s.at[n, a]], a))
            R[n] = q
        return P, R
    def blade(s, P, R, hinges):
        g = T([-GRIP[0], GRIP[1], 0]).to(hinges); h = P['RightHand'] + by(R['RightHand'], g); q = mul(R['RightHand'], hinge(hinges[:, s.at['tilt']], 'y')); a = T([-np.sin(TILT), 0, np.cos(TILT)]).to(hinges); return h, by(q, a), by(q, T([-np.cos(TILT), 0, -np.sin(TILT)]).to(hinges))
def frame(x, y):
    """A turn from two directions seen on the body: its own x, and roughly its own y."""
    x = x / np.linalg.norm(x, axis=-1, keepdims=True); z = np.cross(x, y); z /= np.linalg.norm(z, axis=-1, keepdims=True); y = np.cross(z, x); return np.stack([x, y, z], -1)
def wants(P):
    """What the pictures say: places of joints, and for hands, feet and head the points that tell how they are turned. (part, point on the part, where it was, weight)."""
    g = lambda n: P[:, AT[n]]; W = []
    for n, w in dict(Hips=2, Chest=1.5, Neck1=1.5, Head=1).items(): W.append((n, (0, 0, 0), g(n if n != 'Head' else 'Neck2') if n != 'Head' else g('Head'), w))
    W[-1] = ('Head', (0, 0, 0), g('Head'), 1.); W.append(('Head', (0, .161, -.018), g('HeadEnd'), 1)); W.append(('Head', (.032, .054, .076), g('LeftEye'), 1)); W.append(('Head', (-.032, .054, .076), g('RightEye'), 1))
    for s, k in (('Left', 1), ('Right', -1)):
        for n, w in dict(Arm=1.5, ForeArm=2, Leg=2, Shin=2, Foot=3, ToeBase=2).items(): W.append((s + n, (0, 0, 0), g(s + n), w))
        W.append((s + 'Hand', (0, 0, 0), g(s + 'Hand'), 3)); W.append((s + 'ToeBase', (0, -.016, .065), g(s + 'ToeEnd'), 1))
        W.append((s + 'Hand', (k * .094, -.001, 0), g(s + 'HandMiddle2'), 1.5)); W.append((s + 'Hand', (k * .094, .0, .03), g(s + 'HandIndex2'), 1.5)); W.append((s + 'Hand', (k * .085, -.008, -.035), g(s + 'HandPinky2'), 1.5))
    return W
def rebuilt(P):
    """A take of another man's body on ours: every bone goes the way his went, at our length, and the feet that stood still go on standing."""
    import os; H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H, '../blender'), os.path.join(H, '../assets')]
    from pose import UP as U; ours = np.load(os.path.join(H, 'bones.npy')); out = P.copy(); leg = lambda X: np.linalg.norm(X[:, AT['LeftLeg']] - X[:, AT['LeftShin']], axis=1).mean() + np.linalg.norm(X[:, AT['LeftShin']] - X[:, AT['LeftFoot']], axis=1).mean()
    k = (.433 + .423) / leg(P); out[:, 0] = P[:, 0] * k
    for i in range(1, 77): v = P[:, i] - P[:, AT[U[i]]]; out[:, i] = out[:, AT[U[i]]] + v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-6) * ours[i]
    return out
def ease(P, up=2):
    """Thirty pictures a second to sixty, along a smooth way."""
    from scipy.interpolate import CubicSpline as C
    n = len(P); return C(np.arange(n), P, axis=0)(np.linspace(0, n - 1, (n - 1) * up + 1))
def fit(P, steps=700, dev=None, blade=None, smooth=1., edge=1.5, verbose=True, also=None, first=None):
    """P: (pictures at 60 a second, 77, 3). blade: optional (which pictures weigh how much, direction) the steel should point."""
    dev = dev or ('cuda' if torch.cuda.is_available() else 'cpu'); C = Chain(); n = len(P); W = [(a, T(b).to(dev), T(c).to(dev), w) for a, b, c, w in wants(P)]
    g = lambda x: P[:, AT[x]]; H = frame(g('LeftLeg') - g('RightLeg'), g('Spine2') - g('Hips')); from scipy.spatial.transform import Rotation as Q
    q = Q.from_matrix(H).as_quat()[:, [3, 0, 1, 2]]
    for i in range(1, n): q[i] *= 1 if q[i] @ q[i - 1] >= 0 else -1
    tr = T(q).to(dev); root = T(g('Hips')).to(dev); lo, hi = C.lim[:, 0].to(dev), C.lim[:, 1].to(dev); mid, half = (lo + hi) / 2, (hi - lo) / 2
    # Arms start from where the picture has them, as seen from the chest.
    X = {k: v.clone().requires_grad_() for k, v in dict(r=torch.zeros(n, 3, device=dev), w=torch.zeros(n, 3, device=dev), h=torch.zeros(n, C.n, device=dev)).items()}; Ch = frame(g('LeftArm') - g('RightArm'), g('Neck1') - g('Spine2')); base = {}
    for s, k in (('Left', 1), ('Right', -1)):
        a = g(s + 'ForeArm') - g(s + 'Arm'); f = g(s + 'Hand') - g(s + 'ForeArm'); a /= np.linalg.norm(a, axis=1, keepdims=True); f /= np.linalg.norm(f, axis=1, keepdims=True); nrm = np.cross(a, f); w = np.linalg.norm(nrm, axis=1, keepdims=True)
        # The way the elbow bends says how the upper arm is rolled; where it is straight the neighbours say it.
        from scipy.ndimage import gaussian_filter1d as soft
        m = soft(nrm, 3, axis=0) + 1e-6; m = m - (m * a).sum(1, keepdims=True) * a; m /= np.linalg.norm(m, axis=1, keepdims=True)
        x, y = a * k, -m * k; z = np.cross(x, y); A = np.stack([x, y, z], -1); r = Q.from_matrix(np.einsum('tji,tjk->tik', Ch, A)).as_quat()[:, [3, 0, 1, 2]]
        for i in range(1, n): r[i] *= 1 if r[i] @ r[i - 1] >= 0 else -1
        base[s + 'Arm'] = T(r).to(dev); X[s] = torch.zeros(n, 3, device=dev, requires_grad=True)
    def pose(): return root + X['r'], mul(exp(X['w']), tr), mid + half * torch.tanh(X['h']) * .995, {s + 'Arm': mul(base[s + 'Arm'], exp(X[s])) for s in ('Left', 'Right')}
    # Elbow, knee and forearm begin bent, not in the middle of nowhere.
    with torch.no_grad():
        for (nm, a), i in [(k, v) for k, v in C.at.items() if k != 'tilt']:
            if bare(nm) in ('Spine1', 'Spine2', 'Chest', 'Neck1', 'Head', 'Shoulder', 'Foot', 'ToeBase', 'Hand', 'Leg'): X['h'][:, i] = torch.atanh(((0 - mid[i]) / half[i]).clamp(-.95, .95))
        X['h'][:, C.at['tilt']] = torch.atanh((0 - mid[-1]) / half[-1])
    if first is not None: first(C, X['h'], pose, mid, half)
    opt = torch.optim.Adam(X.values(), lr=.03); sch = torch.optim.lr_scheduler.OneCycleLR(opt, .06, total_steps=steps, pct_start=.2); dd = lambda v: v[2:] - 2 * v[1:-1] + v[:-2]
    for it in range(steps):
        r, t, h, b = pose(); PP, RR = C(r, t, h, b); L = 0
        for nm, pt, c, w in W: e = (PP[nm] + by(RR[nm], pt) - c).pow(2).sum(-1); rob = max(0, it / steps - .45) * .45; L = L + w * (e / (.03 ** 2 + e * rob)).mean()     # late on, a picture that is wrong by a hand's breadth is not believed
        acc = sum(dd(PP[x]).pow(2).sum(-1).mean() for x in ('Hips', 'Chest', 'Head', 'LeftHand', 'RightHand', 'LeftFoot', 'RightFoot')); wr = sum(((h[:, C.at[s + 'Hand', 'z']] / (62 * D)).pow(2) + (h[:, C.at[s + 'Hand', 'y']] / (25 * D)).pow(2)).mean() for s in ('Left', 'Right'))
        L = L + smooth * (900 * acc + 4 * dd(h).pow(2).sum(1).mean() + 6 * sum(dd(b[k]).pow(2).sum(1).mean() for k in b) + 6 * dd(t).pow(2).sum(1).mean()) + .25 * wr + .4 * h[:, -1].pow(2).mean() + .02 * h[:, :C.at['LeftShoulder', 'y']].pow(2).sum(1).mean()
        if it > steps * .3:      # a sword cuts with its edge: the faster the point goes, the less of its way may be across the flat
            h0, d, e = C.blade(PP, RR, h); tip = h0 + d * .8; v = tip[2:] - tip[:-2]; v = v - (v * d[1:-1]).sum(-1, keepdim=True) * d[1:-1]; f = torch.cross(d, e, dim=-1)[1:-1]; g2 = v.norm(dim=-1).detach(); L = L + edge * ((g2 / g2.max()) ** 2 * ((v * f).sum(-1) / (g2 + 1e-3)) ** 2).sum() / (g2 / g2.max()).pow(2).sum()
        if blade is not None: _, d, _ = C.blade(PP, RR, h); L = L + 2.5 * (blade[0].to(dev) * (1 - (d * blade[1].to(dev)).sum(-1))).mean()
        if also is not None: L = L + also(C, PP, RR, h, it / steps)
        opt.zero_grad(); L.backward(); opt.step(); sch.step()
    with torch.no_grad():
        r, t, h, b = pose(); PP, RR = C(r, t, h, b); miss = {nm: float((PP[nm] + by(RR[nm], pt) - c).norm(dim=-1).mean()) for nm, pt, c, w in W if not pt.any()}
        
        if verbose:
            h0, d, e = C.blade(PP, RR, h); tip = h0 + d * .8; v = tip[2:] - tip[:-2]; v = v - (v * d[1:-1]).sum(-1, keepdim=True) * d[1:-1]; g2 = v.norm(dim=-1); print('edge off the cut, degrees:', round(float(torch.rad2deg(torch.acos((v * e[1:-1]).sum(-1).abs() / g2).clamp(0, 2))[g2 > .5 * g2.max()].mean()), 1), end='; ')
            print('off the take, cm:', ' '.join(f'{k} {v * 100:.1f}' for k, v in miss.items()))
        return pack(C, r, t, h, b).cpu().numpy()
def order():
    """Where each joint stands in the figure's own row of numbers."""
    out = []
    def go(n):
        for a, *_ in JOINTS.get(n, []): out.append((n, a))
        if n == 'RightHand': out.append('tilt')
        for m in BODY:
            if UP.get(m) == n: go(m)
    go('Hips'); return out
def pack(C, r, t, h, b): return torch.cat([r, t / t.norm(dim=-1, keepdim=True)] + [b[k[0]] / b[k[0]].norm(dim=-1, keepdim=True) if k != 'tilt' and k[1] == 'ball' else h[:, C.at[k]][:, None] for k in order()], 1)
def ground(q):
    """Lifts or lowers the whole clip so that the sole that bears it lies on the ground."""
    import mujoco; from figure import mjcf
    m = mujoco.MjModel.from_xml_string(mjcf()); d = mujoco.MjData(m); S = [i for i in range(m.ngeom) if m.geom_contype[i]]; low = []
    for x in q:
        d.qpos[:] = x; mujoco.mj_kinematics(m, d); y = [d.geom_xpos[i][1] - np.abs(d.geom_xmat[i].reshape(3, 3)[1]) @ m.geom_size[i] for i in S]; low.append(min(y))
    low = np.array(low); q = q.copy(); q[:, 1] -= np.median(low); return q, low - np.median(low)
def clock(q, fast, still=.30, hurry=.6):
    """From a film's slow time to a man's: no more than four and a half times as quick, or his feet could not follow; only the cut itself may go quicker still. The film tells how he moves and in what order; how long it takes is told by the steel: at its fastest it goes `fast` metres a second. Where he only stands and waits the film is run through quicker."""
    import mujoco; from figure import mjcf; from scipy.ndimage import gaussian_filter1d as soft; from scipy.interpolate import CubicSpline, PchipInterpolator
    m = mujoco.MjModel.from_xml_string(mjcf()); d = mujoco.MjData(m); tip, X = [], []; i = m.site('tip').id
    for x in q: d.qpos[:] = x; mujoco.mj_kinematics(m, d); tip.append(d.site_xpos[i].copy()); X.append(d.xpos[1:-1].copy())
    v = soft(np.linalg.norm(np.gradient(np.array(tip), axis=0), axis=1), 2) * 60; b = soft(np.linalg.norm(np.gradient(np.array(X), axis=0), axis=2).mean(1), 2) * 60; top = np.percentile(v, 98); k = fast / top; base = np.clip(k, 1.5, 4.5); busy = np.maximum(v / top, b / np.percentile(b, 97)).clip(0, 1); dt = soft((busy ** hurry).clip(still, 1) / (1 + max(k / base - 1, 0) * (v / top).clip(0, 1) ** 2), 4) / base / 60; t = np.concatenate([[0], np.cumsum(dt[:-1])]); n = int(t[-1] * 60) + 1; at = PchipInterpolator(t, np.arange(len(q)))(np.arange(n) / 60)
    z = q.copy()
    for c in (3, *(j for j in QUATS)):
        for i in range(1, len(z)): z[i, c:c + 4] *= 1 if z[i, c:c + 4] @ z[i - 1, c:c + 4] >= 0 else -1
    z = CubicSpline(np.arange(len(q)), z, axis=0)(at)
    for c in (3, *QUATS): z[:, c:c + 4] /= np.linalg.norm(z[:, c:c + 4], axis=1, keepdims=True)
    return z, at, k
def quats():
    o, k = [], 7
    for j in order():
        if j != 'tilt' and j[1] == 'ball': o.append(k); k += 4
        else: k += 1
    return o
QUATS = quats()
def still_feet(q):
    """The ground must not carry him. Where a sole is down and hardly moves the whole man is shifted by what it had slid."""
    import mujoco; from figure import mjcf; from scipy.ndimage import gaussian_filter1d as soft
    m = mujoco.MjModel.from_xml_string(mjcf()); d = mujoco.MjData(m); S = [m.geom(n).id for n in ('LeftFoot', 'LeftToeBase', 'RightFoot', 'RightToeBase')]; P, Y = [], []
    for x in q: d.qpos[:] = x; mujoco.mj_kinematics(m, d); P.append(d.geom_xpos[S].copy()); Y.append([d.geom_xpos[i][1] - np.abs(d.geom_xmat[i].reshape(3, 3)[1]) @ m.geom_size[i] for i in S])
    P, Y = np.array(P), np.array(Y); v = np.gradient(P[:, :, [0, 2]], axis=0) * 60; w = np.exp(-(np.maximum(Y - Y.min(1, keepdims=True), 0) / .02) ** 2) * np.exp(-(np.linalg.norm(v, axis=2) / .8) ** 2) + 1e-6; drift = soft((v * w[..., None]).sum(1) / np.maximum(w.sum(1), .3)[:, None], 1.5, axis=0); q = q.copy(); q[:, [0, 2]] -= np.cumsum(drift, 0) / 60; low = soft(Y.min(1), 5); q[:, 1] -= np.clip(low, -.08, .08); return q
if __name__ == '__main__':
    import argparse; a = argparse.ArgumentParser(); a.add_argument('take'); a.add_argument('out'); a.add_argument('--from', dest='a', type=float, default=0); a.add_argument('--to', dest='z', type=float, default=1e9); a.add_argument('--fast', type=float, default=0, help='how fast the point goes at its fastest, m/s; without it the clip keeps its own time'); o = a.parse_args()
    d = np.load(o.take); i, j = int(o.a * 30), int(min(o.z * 30, len(d['pos']) - 1)) + 1; P = d['pos'][i:j].astype(float); film = 'turn' in d; P = ease(rebuilt(P) if film else P); b = None
    if 'blade' in d: B = ease(d['blade'][i:j].astype(float)); B /= np.linalg.norm(B, axis=1, keepdims=True); b = (T(np.repeat(d['seen'][i:j], 2)[:len(P)]), T(B))
    q, low = ground(fit(P, blade=b)); k = 1; at = np.arange(len(q))
    if o.fast: q = still_feet(q); q, at, k = clock(q, o.fast)
    print(o.out.split('/')[-1], 'sole off the ground, cm', (np.percentile(low, [0, 50, 100]) * 100).round(1), 'lasts', round(len(q) / 60, 2), 's, film slowed', round(k, 2)); np.savez(o.out, q=q, film=at / 60 + o.a)
