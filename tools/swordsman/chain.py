"""python3 chain.py out.npz a.npz:from:to b.npz:from:to ... [--ease 10] : several performances one after another as one. The seconds are those of each FILM. Where one takes over from the other he stands as he stood, and what is left of the difference between the two poses dies away in `ease` pictures."""
import sys, numpy as np; from scipy.spatial.transform import Rotation as Q, RotationSpline
from fit import QUATS; from strokes import look, B
W = [1, 2, 3, 0]; rot = lambda q: Q.from_quat(q[..., W]); quat = lambda r: r.as_quat()[..., [3, 0, 1, 2]]
def feet(q): k = look(q[None]); return k['X'][0][[B['LeftFoot'], B['RightFoot']]] * [1, 0, 1]
def join(a, b, k=10):
    """b goes on from the last picture of a (its own first picture is that same moment)."""
    b = b.copy(); f, g = feet(a[-1]), feet(b[0]); u, v = f[1] - f[0], g[1] - g[0]; y = Q.from_rotvec([0, np.arctan2(u[0], u[2]) - np.arctan2(v[0], v[2]), 0]); p, r = g.mean(0), f.mean(0); b[:, :3] = y.apply((b[:, :3] - p) * [1, 0, 1]) + [0, 1, 0] * b[:, :3] + r      # his feet stay where they stood; b[:, 3:7] = quat(y * rot(b[:, 3:7]))
    n = min(k, len(b)); t = np.arange(n) / k; w = (1 - t) ** 3 * (1 + 3 * t + 6 * t * t)       # from one to nothing, with no jerk at either end
    va = a[-1] - a[-2]; vb = b[1] - b[0]; flat = [i for i in range(b.shape[1]) if i == 1 or i > 6 and not any(c <= i < c + 4 for c in QUATS)]; ramp = t * k * (1 - t) ** 3       # and the speed he had
    for i in flat: b[:n, i] += (a[-1, i] - b[0, i]) * w + (va[i] - vb[i]) * ramp
    for i in (0, 2): b[:n, i] += (a[-1, i] - b[0, i]) * w + (va[i] - vb[i]) * ramp
    for c in (3, *QUATS):
        s = slice(c, c + 4); d = (rot(a[-1, s]) * rot(b[0, s]).inv()).as_rotvec(); da = (rot(a[-1, s]) * rot(a[-2, s]).inv()).as_rotvec() - (rot(b[1, s]) * rot(b[0, s]).inv()).as_rotvec(); b[:n, s] = quat(Q.from_rotvec(d * w[:, None] + da * ramp[:, None]) * rot(b[:n, s]))
        b[:, s] *= np.where(np.cumprod(np.concatenate([[np.sign(a[-1, s] @ b[0, s])], np.sign((b[1:, s] * b[:-1, s]).sum(1))])) < 0, -1, 1)[:, None]
    return np.concatenate([a, b[1:]])
def main():
    k = 10; x = sys.argv[1:]
    if '--ease' in x: i = x.index('--ease'); k = int(x[i + 1]); del x[i:i + 2]
    q = None; film, part = [], []
    for j, s in enumerate(x[1:]):
        f, a, b = s.split(':'); d = np.load(f); on = np.nonzero((d['film'] >= float(a or 0)) & (d['film'] <= float(b or 1e9)))[0]; p = d['q'][on]; q = p if q is None else join(q, p, k); z = d['film'][on][0 if j == 0 else 1:]; film.append(z); part.append(np.full(len(z), j)); print(f.split('/')[-1], len(p), 'pictures; ends at', round(len(q) / 60, 2), 's')
    np.savez(x[0], q=q, film=np.concatenate(film), part=np.concatenate(part))
if __name__ == '__main__': main()
