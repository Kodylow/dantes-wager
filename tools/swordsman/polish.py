"""python3 polish.py in.npz out.npz [--steps 600] [--hold 1] [--lean 20] : the same performance as a body could do it. Feet that bear weight stand still and flat on the ground; his weight never has to be flung faster than legs can push; no joint snaps; wrists stay sound; the edge leads. All else stays as near to what it was as that allows. Keeps the seconds of the blows. `--lean`: the most degrees his back may tip from upright."""
import argparse, numpy as np, torch; from scipy.ndimage import gaussian_filter1d as soft, median_filter
from fit import Chain, T, D, mul, by, exp, order, pack, QUATS, ground; from figure import KG, BODY, bare, SWORD, mjcf; from gauge import look, B
KEY = [n for n in BODY if bare(n) not in ('Roll', 'Neck1', 'Spine1')]
def unpack(C, q):
    k, balls, h = 7, {}, np.zeros((len(q), C.n))
    for j in order():
        if j == 'tilt': h[:, C.at['tilt']] = q[:, k]; k += 1
        elif j[1] == 'ball': balls[j[0]] = q[:, k:k + 4]; k += 4
        else: h[:, C.at[j]] = q[:, k]; k += 1
    return q[:, :3], q[:, 3:7], h, balls
def lone(q):
    """Pictures in which a limb jumps there and back are not believed at all."""
    X = look(q)['X']; v = np.linalg.norm(np.diff(X[:, 1:-1], axis=0), axis=2) * 60; return soft((np.concatenate([v.max(1), [0]]) > 16).astype(float), 1.5) + soft((np.concatenate([[0], v.max(1)]) > 16).astype(float), 1.5)
def stands(q):
    """When each foot bears: near the ground and hardly moving, for a tenth of a second or more; and where it stands."""
    k = look(q); out = []
    for i, s in enumerate(('Left', 'Right')):
        p = k['X'][:, B[s + 'Foot']]; v = soft(np.linalg.norm(np.gradient(soft(p, 1.5, axis=0), axis=0)[:, [0, 2]], axis=1) * 60, 1.5); on = (k['low'][:, 2 * i:2 * i + 2].min(1) < .035) & (v < .9); on = median_filter(on.astype(float), 7) > .5; e = np.flatnonzero(np.diff(np.r_[0, on.astype(int), 0])); out.append([(a, b) for a, b in zip(e[::2], e[1::2]) if b - a >= 6])
    return out
THICK = dict(Head=.1, Neck1=.07, Chest=.12, Spine2=.11, Hips=.11, Leg=.08, Shin=.055, Foot=.04, Arm=.055, ForeArm=.045, Hand=.03)
def polish(q, steps=600, hold=1., lean=90., struck=False):
    """struck: he takes a blow and does not give one. He may fall as fast as a stone does, no part of him goes into the floor, and which way his edge points is no matter."""
    C = Chain(); n = len(q); r0, t0, h0, b0 = [({k: T(v) for k, v in x.items()} if isinstance(x, dict) else T(x)) for x in unpack(C, q)]; doubt = T(1 / (1 + 30 * lone(q))); feet = stands(q); print('feet stand', {s: f for s, f in zip('LR', feet)})
    lo, hi = C.lim[:, 0], C.lim[:, 1]; X = {k: torch.zeros(s, requires_grad=True) for k, s in dict(r=(n, 3), t=(n, 3), h=(n, C.n), Left=(n, 3), Right=(n, 3)).items()}
    kg = {k: KG[bare(k)] for k in BODY}; tot = sum(kg.values()) + SWORD['kg']; mid = {bare(k): None for k in BODY}; MID = dict(Leg=(0, -.2, 0), Shin=(0, -.19, -.01), Chest=(0, .12, 0), Hips=(0, -.02, 0), Spine2=(0, .04, 0), Head=(0, .09, .01)); half = lambda k: ((1 if k[0] == 'L' else -1) * .14, 0, 0) if bare(k) in ('Arm', 'ForeArm') else MID.get(bare(k), (0, 0, 0))
    def pose(): return r0 + X['r'], mul(exp(X['t']), t0), (h0 + X['h']), {s + 'Arm': mul(b0[s + 'Arm'], exp(X[s])) for s in ('Left', 'Right')}
    with torch.no_grad(): P0, R0 = C(r0, t0, h0, b0); g0, d0, e0 = C.blade(P0, R0, h0); W = {}
    for s, f in zip(('Left', 'Right'), feet):
        for a, b in f: W[s, a, b] = [P0[s + x][a:b].median(0).values.detach().clone() for x in ('Foot', 'ToeBase')]
    low = lambda P, R, s: torch.stack([(P[s + 'Foot'] + by(R[s + 'Foot'], T([x, -.077, z])))[:, 1] for x in (-.04, .04) for z in (-.055, .12)] + [(P[s + 'ToeBase'] + by(R[s + 'ToeBase'], T([x, -.026, .07])))[:, 1] for x in (-.04, .04)], 1)
    opt = torch.optim.Adam(X.values(), lr=.01); sch = torch.optim.lr_scheduler.OneCycleLR(opt, .02, total_steps=steps, pct_start=.15); dd = lambda v: (v[2:] - 2 * v[1:-1] + v[:-2]) * 3600; d1 = lambda v: (v[1:] - v[:-1]) * 60
    for it in range(steps):
        r, t, h, b = pose(); P, R = C(r, t, h, b); g, d, e = C.blade(P, R, h); L = 0
        for k in KEY: L = L + (doubt * (P[k] - P0[k]).pow(2).sum(-1)).mean() * 60 * hold
        tip, tip0 = g + d * .8, g0 + d0 * .8; L = L + 40 * hold * (doubt * (tip - tip0).pow(2).sum(-1)).mean() + 1.0 * (X['h'].pow(2).sum(1) * doubt).mean() + .3 * X['t'].pow(2).sum(1).mean()
        com = sum(kg[k] * (P[k] + by(R[k], T(half(k)))) for k in BODY) / tot; a = dd(com); L = L + .012 * (torch.relu(a[:, [0, 2]].norm(dim=1) - 6).pow(2).mean() + torch.relu(a[:, 1].abs() - (12 if struck else 7)).pow(2).mean()) + 2e-4 * a.pow(2).mean()
        for k in ('LeftHand', 'RightHand', 'Head', 'LeftFoot', 'RightFoot', 'LeftShin', 'RightShin', 'LeftForeArm', 'RightForeArm'): L = L + 6e-7 * dd(P[k]).pow(2).sum(1).mean() + .02 * torch.relu(d1(P[k]).norm(dim=1) - 11).pow(2).mean()
        L = L + 3e-7 * dd(tip).pow(2).sum(1).mean() + .003 * torch.relu(d1(tip).norm(dim=1) - 32).pow(2).mean() + 2.5e-6 * dd(h).pow(2).sum(1).mean() + 2e-6 * sum(dd(X[s]).pow(2).sum(1).mean() for s in ('Left', 'Right')) + 2e-6 * dd(X['t']).pow(2).sum(1).mean() + .003 * torch.relu(d1(h).abs() - 22).pow(2).sum(1).mean()
        L = L + 40 * (torch.relu(lo + .02 - h) + torch.relu(h - hi + .02)).pow(2).sum(1).mean() + .6 * torch.relu((h[:, C.at['RightHand', 'z']] / (70 * D)).pow(2) + (h[:, C.at['RightHand', 'y']] / (26 * D)).pow(2) - .7).mean()
        for (s, a0, b0_), (f, toe) in W.items(): L = L + 500 * ((P[s + 'Foot'][a0:b0_] - f)[:, [0, 2]].pow(2).sum(1).sum() + (P[s + 'ToeBase'][a0:b0_] - toe)[:, [0, 2]].pow(2).sum(1).sum()) / n + 150 * low(P, R, s)[a0:b0_].min(1).values.pow(2).sum() / n
        if struck: L = L + 900 * (sum(torch.relu(THICK[bare(k)] - P[k][:, 1]).pow(2).mean() for k in KEY if bare(k) in THICK) + torch.relu(.02 - tip[:, 1]).pow(2).mean() + torch.relu(.02 - g[:, 1]).pow(2).mean())
        if lean < 90: u = P['Neck1'] - P['Hips']; L = L + 400 * torch.relu(u[:, [0, 2]].norm(dim=1) / u.norm(dim=1) - np.sin(lean * D)).pow(2).mean()
        for s in ('Left', 'Right'): L = L + 600 * torch.relu(-low(P, R, s)).pow(2).sum(1).mean()
        v = tip[2:] - tip[:-2]; v = v - (v * d[1:-1]).sum(-1, keepdim=True) * d[1:-1]; f = torch.cross(d, e, dim=-1)[1:-1]; m = v.norm(dim=-1).detach(); L = L + (0 if struck else .8) * ((m / m.max()) ** 2 * ((v * f).sum(-1) / (m + 1e-3)) ** 2).sum() / (m / m.max()).pow(2).sum()
        opt.zero_grad(); L.backward(); opt.step(); sch.step()
    with torch.no_grad(): r, t, h, b = pose(); return pack(C, r, t, torch.minimum(torch.maximum(h, lo), hi), b).numpy()
def tell(q, name):
    k = look(q); X = np.linalg.norm(np.diff(k['X'], axis=0), axis=2) * 60; a = np.linalg.norm(np.gradient(np.gradient(k['com'], axis=0), axis=0), axis=1)[2:-2] * 3600; sl = [np.linalg.norm(np.diff(k['X'][a0:b0, B[s + 'Foot']][:, [0, 2]], axis=0), axis=1).mean() * 60 for s, f in zip(('Left', 'Right'), stands(q)) for a0, b0 in f]
    print(f"{name}: hand at most {X[:, B['RightHand']].max():.1f} m/s, point {(np.linalg.norm(np.diff(k['S'][:, 0], axis=0), axis=1) * 60).max():.0f} m/s, his weight pushed at most {a.max():.0f} m/s2 (95%: {np.percentile(a, 95):.0f}), standing foot slides {np.mean(sl) if sl else 0:.2f} m/s, sole lowest {k['low'].min() * 100:.1f} cm")
if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('src'); a.add_argument('out'); a.add_argument('--steps', type=int, default=500); a.add_argument('--hold', type=float, default=1.); a.add_argument('--lean', type=float, default=90.); o = a.parse_args(); d = dict(np.load(o.src)); q = d['q'].astype(float); tell(q, 'before'); d['q'] = polish(q, o.steps, o.hold, o.lean); tell(d['q'], 'after '); np.savez(o.out, **d)
