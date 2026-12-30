"""python3 tools/assets/charon.py whole <raw.npz> <raw.glb>     then: sh tools/assets/pack.sh raw.glb public/assets/body/charon-whole.glb 4096
Charon (TRELLIS.2 figure charon-4), taken apart: his white head with all its hair, and the rest of him in his robe, each one closed skin. In the measures of src/sim/guardians/charon/plan.ts: metres, hip joint at the origin, his feet 17 below, facing +Z.
He keeps the pose he was grown in; src/render/guardians/charon/body-bind.ts says where his joints lie in it."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import giant
from boss_kit import cropped, thinned
TALL = 34.
def white(v, a):
    """What is hair: bright and without colour, the mean of a small cube of points, since one strand has dark ones too."""
    c = a[:, :3]; k = np.floor((v + .5) / .005).astype(int) @ [1, 300, 90000]; _, q = np.unique(k, return_inverse=True); q = q.reshape(-1); n = np.bincount(q); mean = lambda w: (np.bincount(q, w) / n)[q]; x, y, _ = v.T
    return (mean(c.mean(1)) > .36) & (mean(c[:, 0] - c[:, 2]) < .1) & (y > .1) & (np.abs(x) < np.where(y > .27, .2, .13))
def only(v, f, a, on): g = f[on[f].all(1)]; use = np.unique(g); ix = np.full(len(v), -1); ix[use] = np.arange(len(use)); return v[use], ix[g].astype(np.int32), a[use]
EDIT = {'whole': lambda v, f, a: (v, f, a), 'robe': lambda v, f, a: only(v, f, a, ~white(v, a) & (v[:, 1] < .352)), 'hair': lambda v, f, a: only(v, f, a, white(v, a) | (v[:, 1] > .335) & (np.abs(v[:, 0]) < .1))}
real = giant.read
def read(path, turn=np.eye(3), n=1000): v, f, a = real(path, turn, n); print('of', len(v), flush=True); r = EDIT[sys.argv[1]](v, f, a); print('taken', len(r[0]), flush=True); return r
giant.read = read
giant.WHO |= {
    # One piece, hair and all: cut apart by colour, the air got in between the locks and it came out as lace.
    'whole': dict(tall=TALL, tris=140000, grain=1000, cell=.0027, inside=[(0, 5, 0), (0, 8, 0), (0, 1, 0), (0, -4, 0), (6.4, 6, -.5), (-6.4, 6, -.5), (7, 1, .8), (-7, 1, .8), (0, 14, 0), (0, 12, 0), (0, 10.5, 0)], # open under the hem
        lid=lambda p: (np.abs(p[:, 1] + 8.6) < .3) & (np.abs(p[:, 0]) < 4.9) & (np.abs(p[:, 2]) < 3.4)),
}
if __name__ == '__main__': thinned(); giant.made(*sys.argv[1:]); cropped(sys.argv[3], lambda p: p[:, 1] < -10.4)
