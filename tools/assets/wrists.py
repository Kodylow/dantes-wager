"""python3 tools/assets/wrists.py <take.npz> [out.npz]   (needs torch) : says how far each wrist is bent, and with a second name puts it right.
A blade that is drawn and a hand that is forced on to it give wrists no man has. This takes a finished take and finds, for the whole clip at once, where the elbow swings, how the hand rolls on the hilt and how little the blade must give way,
so that both wrists and forearms stay inside a man's limits and nothing jerks. The blade is held hardest at the moments of contact. A sword has two edges, so either may lead."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from motion import SH, EL, HA, TILT, grip, norm, spin, turn, twist
FLEX, ULNAR, RADIAL, ROLL = 60., 38., 20., 82.   # degrees: to palm or back; to the little finger; to the thumb; the forearm either way from thumb up
def bends(pos, rot, side):
    """Degrees, frame by frame: the whole bend, to the palm (+) or the back, to the little finger (+) or the thumb, and the forearm's roll from thumb up (0 where the arm is straight: there the shoulder does it)."""
    s, e, h = SH[side], EL[side], HA[side]; k = -1. if side == 'R' else 1.; u, a = norm(pos[:, e] - pos[:, s]), norm(pos[:, h] - pos[:, e]); q = np.einsum('tji,tj->ti', rot[:, h], a); n = np.cross(u, a); bent = np.linalg.norm(n, axis=1); n = norm(n); palm = -rot[:, h, :, 1]; palm = norm(palm - (palm * a).sum(1, keepdims=True) * a)
    roll = np.degrees(np.arctan2((palm * np.cross(a, n)).sum(1), k * (palm * n).sum(1))); return np.degrees(np.arccos(np.clip(k * q[:, 0], -1, 1))), np.degrees(np.arctan2(q[:, 1], np.maximum(k * q[:, 0], .05))), np.degrees(np.arcsin(np.clip(q[:, 2], -1, 1))), roll * (bent > .35)
def ease_in(pos, rot, side, hold, hits=(), blade=True, tries=(0, 90, 180, 270), steps=260, hilt=None, still=None, firm=14.):
    """hold: metres the hand may stray, frame by frame. hits: seconds at which steel meets something. blade: whether there is a sword in it.
    hilt: (where the middle of the fist should be, which way the hilt points, how firmly it is held, 0 to 1), each frame: a second hand on the same sword, which may roll round it as it likes. still: 0 to 1 each frame, how much the hand should stay turned as it was, where the clip meets another."""
    import torch
    T = lambda x: torch.tensor(np.asarray(x), dtype=torch.float64); s, e, h = SH[side], EL[side], HA[side]; k = -1. if side == 'R' else 1.; n = len(pos); t = np.arange(n) / 30; S, E0, H0, R0 = pos[:, s], pos[:, e], pos[:, h], rot[:, h]
    la, lc = np.linalg.norm(E0 - S, axis=1).mean(), np.linalg.norm(H0 - E0, axis=1).mean(); c, sn = np.cos(TILT[side]), np.sin(TILT[side]); f = np.array([k, 0, 0]); z = np.array([0, 0, 1.]); bl, el = c * z + sn * f, c * f - sn * z; B0, D0 = R0 @ bl, R0 @ el
    near = np.exp(-(np.min([np.abs(t - x) for x in hits] or [t * 0 + 9], axis=0) / .07) ** 2); d0 = norm(H0 - S); q0 = E0 - S; q0 = q0 - (q0 * d0).sum(1, keepdims=True) * d0; lost = np.linalg.norm(q0, axis=1) < .03; q0[lost] += np.array([0, -.05, 0]); q0 = norm(q0 - (q0 * d0).sum(1, keepdims=True) * d0)
    # The edge goes where the blade goes, all through the swing and not only where it lands.
    v = np.gradient(H0 + R0 @ grip(side) + B0 * .75, axis=0) * 30; v = v - (v * B0).sum(1, keepdims=True) * B0; fast = np.linalg.norm(v, axis=1); quick = np.clip((fast - 4) / 6, 0, 1); D0 = np.where(quick[:, None] > 0, norm(v), D0)
    S_, H_, Q_, B_, D_, N_, F_ = map(T, (S, H0, q0, B0, D0, near, quick)); hold = T(hold); f_, z_, y_, bl_, el_ = map(T, (f, z, np.array([0, 1., 0]), bl, el)); unit = lambda v: v / (v.norm(dim=-1, keepdim=True) + 1e-9)
    def exp(w): a = (w * w).sum(-1, keepdim=True).add(1e-12).sqrt(); K = torch.zeros(len(w), 3, 3, dtype=w.dtype); x, y, q = (w / a).unbind(-1); K = torch.stack([torch.stack([0 * x, -q, y], -1), torch.stack([q, 0 * x, -x], -1), torch.stack([-y, x, 0 * x], -1)], -2); a = a[..., None]; return torch.eye(3, dtype=w.dtype) + torch.sin(a) * K + (1 - torch.cos(a)) * K @ K
    def arm(x):
        P = H_ + x[:, :3] * .1; d = P - S_; L = d.norm(dim=1, keepdim=True); M = (la + lc) * .985; L2 = torch.minimum(L, torch.full_like(L, M)); d = d / L; H = S_ + d * L2; m = (la * la - lc * lc + L2 * L2) / (2 * L2); r = (la * la - m * m).clamp(min=1e-6).sqrt(); q = unit(Q_ - (Q_ * d).sum(1, keepdim=True) * d); w = x[:, 3:4]; q = q * torch.cos(w) + torch.cross(d, q, dim=1) * torch.sin(w); return H, S_ + d * m + q * r, L - L2
    if hilt is not None: Y_, Bh, Wh = T(hilt[0]), hilt[1], T(hilt[2]); Bh_ = T(Bh); p_ = T(grip(side)); on = np.asarray(hilt[2])[:, None]; Rh = np.stack([turn(B0[i], Bh[i]) @ R0[i] for i in range(n)])
    best = None
    for g in tries if blade or hilt is not None else (0,):
        Ri = T(np.stack([spin(B0[i], np.radians(g)) @ R0[i] for i in range(n)]) if hilt is None else np.stack([spin(Bh[i], np.radians(g)) @ Rh[i] if on[i] > .01 else R0[i] for i in range(n)])); x = torch.zeros(n, 7, dtype=torch.float64, requires_grad=True); opt = torch.optim.LBFGS([x], max_iter=steps, history_size=30, line_search_fn='strong_wolfe', tolerance_change=1e-9)
        def cost():
            H, E, far = arm(x); R = exp(x[:, 4:]) @ Ri; a = unit(H - E); u = unit(E - S_); hx, hy, hz = R @ f_, R @ y_, R @ z_; cx, cz = (hx * a).sum(1), (hz * a).sum(1); r = torch.relu; nn = torch.cross(u, a, dim=1); bent = nn.norm(dim=1); up = k * (-hy * nn).sum(1); side_ = (hy * torch.cross(a, nn, dim=1)).sum(1)
            C = 60 * r(np.cos(np.radians(FLEX - 6)) - cx).pow(2).sum() + 60 * r(cz - np.sin(np.radians(ULNAR - 4))).pow(2).sum() + 60 * r(-np.sin(np.radians(RADIAL - 4)) - cz).pow(2).sum() + 30 * r(.16 * bent + (.12 * side_.abs()) - up).pow(2).sum() + .15 * (1 - cx).sum()
            off = (H - H_).norm(dim=1) / hold if hilt is None else (1 - Wh) * (H - H_).norm(dim=1) / hold + Wh * (H + R @ p_ - Y_).norm(dim=1) / .012
            C = C + off.pow(2).sum() * .5 + 400 * far.pow(2).sum() + .12 * (1 - torch.cos(x[:, 3])).sum() + 2 * r(E[:, 1] - S_[:, 1] - .08).pow(2).sum() * 10
            if blade: b, g_ = R @ bl_, R @ el_; C = C + ((1 - (b * B_).sum(1)) * (1.6 + firm * N_)).sum() + ((1 - (g_ * D_).sum(1).pow(2)) * (6 * N_ + 1.5 * F_)).sum()
            else:
                K = 1 - Wh if hilt is not None else 1; C = C + (K * (1 - (hx * T(R0 @ f)).sum(1))).sum() * .3 + (K * (1 + (hy * T(-R0[:, :, 1])).sum(1))).sum() * .15
                if hilt is not None: C = C + (Wh * (1 - ((R @ bl_) * Bh_).sum(1))).sum() * 12
            if still is not None: C = C + (T(still)[:, None, None] * (R - T(R0)).pow(2)).sum() * .5
            dd = lambda v: v[2:] - 2 * v[1:-1] + v[:-2]; C = C + 5 * dd(R).pow(2).sum() + 60 * (dd(E).pow(2).sum() + dd(H - H_).pow(2).sum()) + .6 * (R[1:] - R[:-1]).pow(2).sum(); return C
        def step(): opt.zero_grad(); C = cost(); C.backward(); return C
        opt.step(step); C = float(cost().detach())
        if best is None or C < best[0]:
            with torch.no_grad(): H, E, _ = arm(x); best = (C, g, H.numpy(), E.numpy(), (exp(x[:, 4:]) @ Ri).numpy())
    return best
def put(pos, rot, side, H, E, R):
    """Sets the arm there; the forearm takes its share of the turn of the wrist."""
    s, e, h = SH[side], EL[side], HA[side]; f = np.array([-1. if side == 'R' else 1., 0, 0]); tips = list(range(h + 1, h + 25))
    n = len(pos); axes, turns = [], []
    for t in range(n):
        rot[t, s] = turn(norm(pos[t, e] - pos[t, s]), norm(E[t] - pos[t, s])) @ rot[t, s]
    calm(rot, s, f)
    for t in range(n):
        ax = norm(H[t] - E[t]); axes.append(ax); rot[t, e] = turn(norm(rot[t, s] @ f), ax) @ rot[t, s]
    calm(rot, e, f); turns = [twist(rot[t, e].T @ R[t], rot[t, e].T @ axes[t]) for t in range(n)]
    turns = np.unwrap(turns); turns -= 2 * np.pi * round(float(np.median(turns)) / (2 * np.pi))   # a hand that has gone past half a turn has not jumped back a whole one
    for t in range(n):
        h0 = pos[t, h].copy(); rot[t, e] = spin(axes[t], turns[t] * .6) @ rot[t, e]
        pos[t, tips] = H[t] + (pos[t, tips] - h0) @ (R[t] @ rot[t, h].T).T; rot[t, h] = R[t]; pos[t, e], pos[t, h] = E[t], H[t]
def calm(rot, j, f, most=22.):
    """A limb must not spin about its own length from one frame to the next, as it seems to when it straightens and nothing says which way its joint would bend. Its roll goes by the shortest way, and comes to what the take says at no more than `most` degrees a frame."""
    n = len(rot); ask = rot[:, j].copy(); free = [0.]; carry = ask[0]
    for t in range(1, n): carry = turn(norm(carry @ f), norm(ask[t] @ f)) @ carry; ax = norm(ask[t] @ f); free.append(twist(carry.T @ ask[t], carry.T @ ax)); ask[t] = carry
    q = np.unwrap(free); m = np.radians(most); a, b = q.copy(), q.copy()
    for t in range(1, n): a[t] = np.clip(a[t], a[t - 1] - m, a[t - 1] + m)
    for t in range(n - 2, -1, -1): b[t] = np.clip(b[t], b[t + 1] - m, b[t + 1] + m)
    q = (a + b) / 2; k = np.array([1, 2, 3, 2, 1.]); q = np.convolve(np.pad(q, 2, 'edge'), k / k.sum(), 'valid')
    for t in range(n): rot[t, j] = spin(norm(ask[t] @ f), q[t]) @ ask[t]
def say(pos, rot, note=''):
    for side in 'RL':
        b, x, d, r = bends(pos, rot, side); bad = (np.abs(x) > FLEX + 5) | (d > ULNAR + 5) | (d < -RADIAL - 5) | (np.abs(r) > ROLL + 10) | (b > 75); print(f'{note}{side}: past a man\'s limits {100 * bad.mean():.0f}% of it; bend {b.max():.0f} at {b.argmax() / 30:.2f}, thumb {-d.min():.0f}, little finger {d.max():.0f}, forearm {np.abs(r).max():.0f}')
def sound(pos, rot, hits=(), free=None, firm=14.):
    """Both arms of a man with a sword in his right hand. free: metres each frame that the left hand may stray (less where it holds something). firm: how hard the blade is held where it was drawn, at the hits."""
    n = len(pos); t = np.arange(n) / 30; near = np.exp(-(np.min([np.abs(t - x) for x in hits] or [t * 0 + 9], axis=0) / .08) ** 2); say(pos, rot, 'was ')
    C, g, H, E, R = ease_in(pos, rot, 'R', .10 - .06 * near, hits, firm=firm); print('right', round(C, 1), 'rolled', g); put(pos, rot, 'R', H, E, R); C, g, H, E, R = ease_in(pos, rot, 'L', np.full(n, .08) if free is None else free, blade=False); put(pos, rot, 'L', H, E, R); say(pos, rot, 'now ')
if __name__ == '__main__':
    d = dict(np.load(sys.argv[1])); p, r = d['pos'].astype(float).copy(), d['rot'].astype(float).copy()
    if len(sys.argv) > 2: sound(p, r, list(np.atleast_1d(d['hit']))); np.savez(sys.argv[2], **dict(d, pos=p, rot=r))
    else: say(p, r)
