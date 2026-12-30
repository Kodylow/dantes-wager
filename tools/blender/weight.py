"""What the chain does to the man who swings it. A motion model has never held forty pounds of iron: it swings an empty hand, and he stands there like a post. Here the pull is read off the simulated chain, and he answers it as a hammer thrower does: his hips sit back from it, he leans away, his arm is drawn out long, and his feet stay where they stand."""
import numpy as np
from scipy.ndimage import gaussian_filter1d as soft
from scipy.spatial.transform import Rotation as Q
UP = np.array([0, 1., 0]); T = lambda m: np.swapaxes(m, -1, -2); unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def between(a, b):
    c = np.cross(a, b); return Q.from_rotvec(unit(c) * np.arctan2(np.linalg.norm(c, axis=-1), (a * b).sum(-1))[:, None]).as_matrix()
def limb(P, R, b, names, to, turn, most=.995):
    """Two bones so that the last joint is at `to`, bent the way they were bent."""
    h, k, f = [b.at[x] for x in names[:3]]; A, K, F = P[:, h].copy(), P[:, k].copy(), P[:, f].copy(); l1, l2 = np.linalg.norm(b.off[k]), np.linalg.norm(b.off[f]); v = to - A; L = np.clip(np.linalg.norm(v, axis=1), .3 * (l1 + l2), (l1 + l2) * most)[:, None]; d = unit(v); q = K - A; p = unit(q - (q * d).sum(1)[:, None] * d); c = np.clip((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1)
    K2 = A + d * l1 * c + p * l1 * np.sqrt(1 - c * c); F2 = A + d * L; M = between(unit(K - A), unit(K2 - A)); R[:, h] = M @ R[:, h]; N = between(unit(np.einsum('nij,nj->ni', M, F - K)), unit(F2 - K2)) @ M; R[:, k] = N @ R[:, k]; R[:, f] = turn
def pull(C, t):
    """The way it draws his fist, and how hard: 0 hangs, 1 is all he can hold."""
    fps = 1 / (t[1] - t[0]); X = soft(C, 1.5, axis=0); A = np.gradient(np.gradient(X, axis=0), axis=0) * fps * fps; share = np.r_[np.ones(C.shape[1] - 1), 24.]; share /= share.sum(); F = ((np.array([0, -9.8, 0]) - A) * share[None, :, None]).sum(1); d = unit(C[:, 9] - C[:, 0]); F = d * np.maximum((F * d).sum(1), 0)[:, None]; g = np.linalg.norm(F, axis=1, keepdims=True); return unit(F) * np.tanh(g / 420)
def bear(b, r, root, hips, C, t, low=lambda y: y, hard=1.):
    """r, root, hips as `played` gives them; C: the chain as it swings from him. Gives him again, with its weight in him."""
    P, R = np.array([b.fk({j: x[i] for j, x in r.items()}, root[i], hips[i]) for i in range(len(t))], dtype=object).T if 0 else map(np.array, zip(*[b.fk({j: x[i] for j, x in r.items()}, root[i], hips[i]) for i in range(len(t))])); at = b.at; n = len(t)
    top = P[:, at['Hips'], 1]; cut = np.maximum(top - .86, 0) * .5; aloft = np.clip((top - .92) / .25, 0, 1)   # nobody weighed down so leaps his own height: at this pace it would look like a man on a wire
    F = pull(C, t); F = soft(F, 2.6, axis=0, mode='nearest'); F = np.concatenate([F[2:], F[-1:], F[-1:]]) * (1 - .7 * aloft)[:, None] * hard; H = F * [1, 0, 1]; w = np.linalg.norm(H, axis=1)
    shift = -H * .19; shift[:, 1] = -.075 * w; axis = np.cross(UP, -unit(H)); lean = lambda deg: Q.from_rotvec(axis * np.radians(deg * w)[:, None]).as_matrix()
    N = {j: R[:, i].copy() for j, i in at.items()}; under = lambda j: next((d for d in ('Hips', 'Spine1', 'Spine2', 'Chest') if d == j), None)
    par = {i: q for i, q in enumerate(b.par)}
    def above(i):
        while i >= 0 and b.joint[i] not in ('Hips', 'Spine1', 'Spine2', 'Chest', 'Neck1', 'Neck2', 'Head'): i = par[i]
        return b.joint[i] if i >= 0 else None
    deg = dict(Hips=9, Spine1=12, Spine2=15, Chest=18, Neck1=13, Neck2=8, Head=5); Rn = R.copy()
    for i, j in enumerate(b.joint):
        a = above(i)
        if a: Rn[:, i] = lean(deg[a]) @ R[:, i]
    def place(first=None):
        X = np.zeros_like(P)
        for i in b.order:
            q = b.par[i]
            if q < 0: X[:, i] = P[:, i]; continue
            if b.joint[i] == 'Hips': X[:, i] = P[:, i] + shift - np.outer(cut, UP); continue
            X[:, i] = X[:, q] + Rn[:, q] @ b.off[i]
        return X
    X = place(); drop = -np.outer(cut, UP)
    for s in ('Left', 'Right'): limb(X, Rn, b, (s + 'Leg', s + 'Shin', s + 'Foot'), P[:, at[s + 'Foot']] + drop, R[:, at[s + 'Foot']]); Rn[:, at[s + 'ToeBase']] = R[:, at[s + 'ToeBase']]
    # The arm is drawn out towards the weight: the fist gives way less than the shoulder does.
    fr, fl = at['RightHand'], at['LeftHand']; moved = X[:, fr] - P[:, fr] - drop; to = P[:, fr] + drop + moved * .45; both = np.clip(1.5 - np.linalg.norm(P[:, fr] - P[:, fl], axis=1) / .3, 0, 1)[:, None]; tl = X[:, fl] * (1 - both) + (to + P[:, fl] - P[:, fr]) * both
    for s, goal in (('Right', to), ('Left', tl)):
        h = at[s + 'Hand']; was = R[:, h] if s == 'Right' else Rn[:, h].copy(); old = Rn[:, at[s + 'ForeArm']].copy(); fingers = [i for i, j in enumerate(b.joint) if j.startswith(s) and par[i] >= 0 and i != h and (par[i] == h or par.get(par[i]) == h)]; rel = {i: T(Rn[:, h]) @ Rn[:, i] for i in fingers}; before = T(old) @ Rn[:, h]
        limb(X, Rn, b, (s + 'Arm', s + 'ForeArm', s + 'Hand'), goal, was); Rn[:, h] = Rn[:, at[s + 'ForeArm']] @ before
        for i, m in rel.items(): Rn[:, i] = Rn[:, h] @ m
    X = place(); out = {}
    for j in r:
        if j in at: i = at[j]; out[j] = T(Rn[:, b.par[i]]) @ Rn[:, i] if b.par[i] >= 0 else Rn[:, i]
        else: out[j] = r[j]
    h = at['Hips']; hp = np.einsum('nji,nj->ni', R[:, b.par[h]], X[:, h] - P[:, b.par[h]]) / b.hip; return out, root, hp, w
