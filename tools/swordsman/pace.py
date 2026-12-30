"""python3 pace.py in.npz out.npz h1:t1 h2:t2 ... : the same way through the poses at another pace, so that picture h1 falls at t1 seconds and so on. Between two marks he spends the time where the steel has far to go, slowest where it turns and quickest where it cuts, and no joint is asked for a jerk."""
import sys, numpy as np; from scipy.ndimage import gaussian_filter1d as soft; from scipy.interpolate import PchipInterpolator, CubicSpline; from fit import QUATS, still_feet; from strokes import look
def pace(q, marks):
    k = look(q); tip = np.linalg.norm(np.diff(k['S'][:, 0], axis=0), axis=1); body = np.linalg.norm(np.diff(k['X'], axis=0), axis=2).mean(1); need = soft((tip / 1.) ** 1. + 3 * body + .035, 2) ** .55; c = np.concatenate([[0], np.cumsum(need)]); m = [(0, None), *marks, (len(q) - 1, None)]; h = np.array([a for a, _ in marks], float); t = np.array([b for _, b in marks], float)
    rate = np.diff(t) / np.diff(np.interp(h, np.arange(len(c)), c)); H = [0, *h, len(q) - 1]; w = np.interp(H, np.arange(len(c)), c); tt = np.array([t[0] - (w[1] - w[0]) * rate[0], *t, t[-1] + (w[-1] - w[-2]) * rate[-1] * 1.0]); tt -= tt[0]; time = PchipInterpolator(w, tt)(c); n = int(tt[-1] * 60) + 1; at = PchipInterpolator(time, np.arange(len(q)))(np.arange(n) / 60); z = CubicSpline(np.arange(len(q)), q, axis=0)(at)
    for c0 in (3, *QUATS): z[:, c0:c0 + 4] /= np.linalg.norm(z[:, c0:c0 + 4], axis=1, keepdims=True)
    return z, tt[1:-1], at
if __name__ == '__main__':
    d = np.load(sys.argv[1]); z, t, at = pace(d['q'], [(float(a), float(b)) for a, b in (x.split(':') for x in sys.argv[3:])]); z = still_feet(z); np.savez(sys.argv[2], q=z, hits=t); print(len(z), 'pictures, blows at', t.round(3))
