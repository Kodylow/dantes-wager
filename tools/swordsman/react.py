"""python3 react.py take.npz out.npz [--slow 4] [--from s --to s] [--quick a:b:k] : a man who is struck (card/watch.sh took him from the film) as a pose of our figure for every picture, at 60 a second. The film ran `--slow` times slower than life; `--quick` runs the film's seconds a to b k times quicker still. Prints the picture at which his chest is hit hardest."""
import argparse, numpy as np; from scipy.interpolate import CubicSpline
from fit import T, fit, ease, rebuilt, QUATS; from polish import polish, tell, THICK, KEY; from figure import bare; from gauge import look, B; from scipy.ndimage import gaussian_filter1d as soft
def rest(q):
    """He lies on the floor and does not hang over it: at every picture whatever part of him is lowest is what bears him."""
    X = look(q); y = np.min([X['X'][:, B[k], 1] - THICK[bare(k)] for k in KEY if bare(k) in THICK] + [X['low'].min(1)], 0); q = q.copy(); q[:, 1] -= soft(np.minimum(y, .7), 2.5, mode='nearest'); return q
def main():
    a = argparse.ArgumentParser(); a.add_argument('take'); a.add_argument('out'); a.add_argument('--slow', type=float, default=4); a.add_argument('--from', dest='a', type=float, default=0); a.add_argument('--to', dest='z', type=float, default=1e9); a.add_argument('--quick', nargs='*', default=[]); a.add_argument('--steps', type=int, default=500); o = a.parse_args()
    d = np.load(o.take); i, j = int(o.a * 30), int(min(o.z * 30, len(d['pos']) - 1)) + 1; P = ease(rebuilt(d['pos'][i:j].astype(float))); q = fit(P, edge=0)
    s = np.arange(len(q)) / 60 + o.a; dt = np.full(len(q), 1 / 60 / o.slow)
    for x in o.quick: f, t, k = map(float, x.split(':')); dt[(s >= f) & (s < t)] /= k
    t = np.concatenate([[0], np.cumsum(dt[:-1])]); n = int(t[-1] * 60) + 1; at = np.interp(np.arange(n) / 60, t, np.arange(len(q)))
    for c in (3, *QUATS):
        for i in range(1, len(q)): q[i, c:c + 4] *= 1 if q[i, c:c + 4] @ q[i - 1, c:c + 4] >= 0 else -1
    q = CubicSpline(np.arange(len(q)), q, axis=0)(at)
    for c in (3, *QUATS): q[:, c:c + 4] /= np.linalg.norm(q[:, c:c + 4], axis=1, keepdims=True)
    q[:, 1] -= np.median(look(q)['low'].min(1)[:6]); q = rest(q); tell(q, 'before'); q = polish(q, o.steps, 1., struck=True); tell(q, 'after '); np.savez(o.out, q=q, film=s[0] + at / 60)
    k = look(q); y = k['X'][:, B['Hips'], 1]; v = np.linalg.norm(np.gradient(k['X'][:, B['Chest']], axis=0), axis=1) * 60; print(o.out.split('/')[-1], 'lasts', round(n / 60, 2), 's; chest quickest', round(v.max(), 1), 'm/s at', round(int(v.argmax()) / 60, 2), 's; hips', np.round(y[::6], 2))
if __name__ == '__main__': main()
