"""python3 tools/assets/cerberus-worm.py head|body <raw.npz> <raw.glb>     then: sh tools/assets/pack.sh raw.glb public/assets/body/worm-head.glb 4096
Cerberus (TRELLIS.2 figure cerberus-5h), taken apart: one of his heads with the jaws wide, which all three necks bear, and his body without any head at all. In the measures of src/sim/guardians/worm/plan.ts, metres.
Head: the middle of the skull at the origin, muzzle to +Z. Body: as he stands, his back at y 29. The necks between are made in code (src/render/guardians/worm/necks.ts)."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import giant
from boss_kit import cropped, thinned
def only(v, f, a, on): g = f[on[f].all(1)]; use = np.unique(g); ix = np.full(len(v), -1); ix[use] = np.arange(len(use)); return v[use], ix[g].astype(np.int32), a[use]
HEAD, H = np.array((-.15, .27, .37)), 34.
def neck(v): return .55 * v[:, 1] + .83 * v[:, 2]
def bare(v, a):
    x, y, z = v.T; heads = (y > .165 + .02 * np.sin(z * 40)) | (z > .27) & (y > .03) | (x > .045) & (y > .02) & (z > -.33) & (z < .2)
    return ~heads
EDIT = {'head': lambda v, f, a: only(v, f, a, (neck(v) > .30) & (v[:, 2] > .17) & (v[:, 0] < .05) & (v[:, 1] > .08)), 'body': lambda v, f, a: only(v, f, a, bare(v, a))}
real = giant.read
def read(path, turn=np.eye(3), n=1000): v, f, a = real(path, turn, n); r = EDIT[sys.argv[1]](v, f, a); print('taken', len(r[0]), 'of', len(v), r[0].min(0), r[0].max(0), flush=True); return r
giant.read = read
cut = lambda p: neck(p / H + HEAD)
giant.WHO |= {
    'head': dict(tall=H, at=tuple(-HEAD * H), tris=150000, grain=1000, cell=.0032, inside=[(0, 1, 0), (0, 2, -2), (0, 0, -3), (0, 3, 1)], lid=lambda p: cut(p) < .315),
    'body': dict(tall=60., at=(5.4, 19.2, -7), tris=170000, grain=1000, cell=.0024, inside=[(0, 20, -10), (0, 20, -25), (0, 15, 0), (-3, 5, 2), (3, 5, 2), (-3, 5, -30), (3, 5, -30)], lid=lambda p: (p[:, 1] > 28.4) | (p[:, 2] > 8.4) & (p[:, 1] > 20)),
}
if __name__ == '__main__': thinned(); giant.made(*sys.argv[1:]); cropped(sys.argv[3], (lambda p: cut(p) < .318) if sys.argv[1] == 'head' else (lambda p: p[:, 1] > 60))
