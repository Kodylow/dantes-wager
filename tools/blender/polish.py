"""python3 tools/blender/polish.py <module:clip> <take.npz> <out.npz>   the animator's last pass over a take: hands exactly where the key poses have them, feet that stand still while they bear weight, no joint past a man's limits."""
import sys, os, importlib, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pose import Man, bones, AT, UP
from motion import norm, turn, reach, HA
from wrists import sound
from scipy.interpolate import PchipInterpolator as I
from scipy.spatial.transform import Rotation as Q
from scipy.ndimage import gaussian_filter1d as soft
FOOT = {'L': ('LeftLeg', 'LeftShin', 'LeftFoot', 'LeftToeBase', 'LeftToeEnd'), 'R': ('RightLeg', 'RightShin', 'RightFoot', 'RightToeBase', 'RightToeEnd')}
def bend(a, k, f, to):
    """A leg that must reach `to`: where its knee goes, kept to the side it was on."""
    l1, l2 = np.linalg.norm(k - a), np.linalg.norm(f - k); v = to - a; D = np.linalg.norm(v); L = min(D, (l1 + l2) * .998); d = v / max(D, 1e-6); q = k - a; p = norm(q - (q @ d) * d); c = np.clip((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1); return a + d * l1 * c + p * l1 * np.sqrt(1 - c * c), a + d * L
def shift(P, R, side, d):
    """A foot moved by `d` in every picture, the leg bending after it."""
    h, k, f, b, e = [AT[x] for x in FOOT[side]]
    for t in range(len(P)):
        if np.linalg.norm(d[t]) < 1e-4: continue
        K, F = bend(P[t, h], P[t, k], P[t, f], P[t, f] + d[t]); s = F - P[t, f]; A = turn(norm(P[t, k] - P[t, h]), norm(K - P[t, h])); C = turn(norm(A @ (P[t, f] - P[t, k])), norm(F - K)) @ A; R[t, h] = A @ R[t, h]; R[t, k] = C @ R[t, k]; P[t, k] = K
        for x in (f, b, e): P[t, x] += s
def stand(P, R, low=.105):
    """Each time the ball of a foot comes down it stays where it came down. It may turn on the ball; it may not slide."""
    n = len(P); told = 0.
    for side, names in FOOT.items():
        h, k, f, b, e = [AT[x] for x in names]; ball = P[:, b].copy(); v = np.r_[0, np.linalg.norm(np.diff(ball[:, [0, 2]], axis=0), axis=1) * 30]; floor = np.percentile(ball[:, 1], 8); on = (ball[:, 1] < floor + .055) & (soft(v, 1) < 1.5); i = 0; W = np.zeros(n); aim = ball.copy()
        while i < n:
            if not on[i]: i += 1; continue
            j = i
            while j < n and on[j]: j += 1
            if j - i > 3:
                m = np.median(ball[i:j], 0); m[1] = floor
                for t in range(max(0, i - 4), min(n, j + 4)):
                    w = 1. if i <= t < j else 1 - (i - t if t < i else t - j + 1) / 5
                    if w > W[t]: aim[t] = ball[t] * (1 - w * w * (3 - 2 * w)) + m * w * w * (3 - 2 * w); W[t] = w
                told = max(told, float(np.linalg.norm(ball[i:j] - m, axis=1).max()))
            i = j
        d = aim - ball; d = soft(d, .7, axis=0); d[:, 1] = np.maximum(d[:, 1], floor - .005 - ball[:, 1])
        shift(P, R, side, d)
    return told
def drag(P, R, side, a, z, most=.80):
    """After a lunge longer than his leg the back foot would hang in the air. From `a` to `z` its toe stays on the ground and it is drawn along after him, as far as the leg must have, until its next step takes over."""
    h, k, f, b, e = [AT[x] for x in FOOT[side]]; t = np.arange(len(P)) / 30; w = np.clip(np.minimum((t - a) / .1 + 1, (z - t) / .13 + 1), 0, 1); w = w * w * (3 - 2 * w); d = np.zeros((len(P), 3)); d[:, 1] = -np.maximum(P[:, e, 1] - .004, 0) * w
    v = P[:, f] + d - P[:, h]; far = np.sqrt(np.maximum(most ** 2 - v[:, 1] ** 2 - v[:, 0] ** 2, .01)); d[:, 2] = np.maximum(-v[:, 2] - far, 0) * w; d[:, 2] = soft(d[:, 2], 1.5); shift(P, R, side, d); return d
def main(which, take, out):
    mod, _, y = which.partition(':'); m = importlib.import_module(mod).CLIPS[y]; d = dict(np.load(take)); P, R = d['pos'].astype(float).copy(), d['rot'].astype(float).copy(); n = len(P); man = Man(bones(take)); T = np.array([k[0] for k in m.keys]); f = np.minimum(np.round(T * 30).astype(int), n - 1); X = [man.pose(k[1]) for k in m.keys]; t = np.arange(n) / 30
    print('feet had slid', round(stand(P, R), 2), 'm at most')
    for x in getattr(m, 'drag', []): print(x, 'drawn along by', round(float(drag(P, R, *x)[:, 2].max()), 2), 'm')
    for s in 'RL':
        off = np.array([x[0][HA[s]] for x in X]) - P[f, HA[s]]; off *= np.minimum(1, .3 / np.maximum(np.linalg.norm(off, axis=1, keepdims=True), 1e-6)); D = I(T, off)(np.clip(t, T[0], T[-1])); print(s, 'hand was off by', round(float(np.linalg.norm(off, axis=1).mean()), 2)); G = R[:, HA[s]].copy(); held = [(a, k, g[s == 'L']) for (a, *_), k, g in zip(m.keys, f, getattr(m, 'grips', [])) if g[s == 'L'] is not None]
        if held:   # the steel lies in the hand as it was drawn, and between the drawings as the model had it
            v = np.array([Q.from_matrix(q @ G[k].T).as_rotvec() for _, k, q in held]); print('  and turned wrong by', round(float(np.degrees(np.linalg.norm(v, axis=1)).max())), 'degrees at most'); a = np.array([x[0] for x in held]); w = np.clip(1 - np.maximum(a[0] - t, t - a[-1]) / .2, 0, 1); G = Q.from_rotvec(I(a, v)(np.clip(t, a[0], a[-1])) * w[:, None]).as_matrix() @ G
        reach(P, R, s, P[:, HA[s]] + D * (1 if s == 'R' else .8), G, np.ones(n))
    sound(P, R, getattr(m, 'steel', []), firm=float(os.environ.get('FIRM', 14))); np.savez(out, **dict(d, pos=P, rot=R, settled=1, hit=m.hits))
if __name__ == '__main__': main(*sys.argv[1:4])
