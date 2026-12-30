"""python3 tools/assets/cerberus-worm.py head|body <raw.npz> <raw.glb>     then (head): python3 tools/assets/cerberus_fierce.py; then: sh tools/assets/pack.sh raw.glb public/assets/body/worm-head.glb 4096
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
AT, TALL = (3.5, 19.2, -7), 60.
def beyond(p):
    """Past that new flank: a sheet laid over it, so that nothing leaks at the seams."""
    from scipy import ndimage as N; g = np.full((14, 40), -9.); q = lambda a: (np.clip((a[:, 1] - 17).astype(int), 0, 13), np.clip((a[:, 2] + 31).astype(int), 0, 39)); np.maximum.at(g, q(FLANK), FLANK[:, 0]); i = N.distance_transform_edt(g < 0, return_distances=False, return_indices=True); g = N.gaussian_filter(N.grey_closing(g[i[0], i[1]], 3), .8); x = N.map_coordinates(g, [p[:, 1] - 17.5, p[:, 2] + 30.5], order=1, mode='nearest')
    return (p[:, 0] > x + .15) & (p[:, 1] > 19.6) & (p[:, 2] > -28) & (p[:, 2] < 6.6)
def mirrored(v, f, a, c=-.058):
    # The third head lay along his right flank, and went with it: that flank is the left one, turned over.
    w, g, b = only(v, f, a, (v[:, 0] < c) & (2 * c - v[:, 0] > .036) & (v[:, 1] > .0) & (v[:, 1] < .165) & (v[:, 2] > -.35) & (v[:, 2] < .22)); w = w * [-1, 1, 1] + [2 * c, 0, 0]; globals()['FLANK'] = w * TALL + np.array(AT); return np.r_[v, w.astype(v.dtype)], np.r_[f, g[:, ::-1] + len(v)], np.r_[a, b]
EDIT = {'head': lambda v, f, a: only(v, f, a, (neck(v) > .30) & (v[:, 2] > .17) & (v[:, 0] < .05) & (v[:, 1] > .08)), 'body': lambda v, f, a: mirrored(*only(v, f, a, bare(v, a)))}
real = giant.read
def read(path, turn=np.eye(3), n=1000): v, f, a = real(path, turn, n); r = EDIT[sys.argv[1]](v, f, a); print('taken', len(r[0]), 'of', len(v), r[0].min(0), r[0].max(0), flush=True); global V0; V0 = r[0]; return r
giant.read = read
cut = lambda p: neck(p / H + HEAD)
filled = giant.solid
def solid(b, cell, inside, lid, **k):
    """Where his necks were cut off he is flat as a table. He gets a spine and withers, and a breast; the necks and the sods cover most of it."""
    o = filled(b, cell, inside, lid, **k)
    if sys.argv[1] != 'body': return o
    U = giant.LONG / (np.ptp(V0, 0).max() * TALL); mid = (V0.min(0) + V0.max(0)) / 2 * TALL + AT; me = o.data; p = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', p); p = p.reshape(-1, 3); g = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1) / U + mid; x, y, z = g.T
    sm = lambda a, c, q: (lambda u: u * u * (3 - 2 * u))(np.clip((q - a) / (c - a), 0, 1)); lump = .35 * np.sin(x * 1.3 + 2 * np.sin(z * .5)) * np.sin(z * .9 + x * .4) + .18 * np.sin(x * 3.1 + z * 1.7) * np.sin(z * 2.6)
    top = sm(26.8, 28.1, y); bone = np.exp(-(x / 1.1) ** 2) * (.5 + .5 * np.abs(np.sin(z * 1.15))) * 1.3; g[:, 1] += top * (-3.4 * np.clip(np.abs(x) / 10, 0, 1) ** 2.4 + bone * sm(-2, -8, z) + lump - .3); g[:, 0] *= 1 - .1 * top
    front = sm(7.6, 8.5, z) * sm(18, 21, y); g[:, 2] += front * (2.6 * np.cos(np.clip(x / 11, -1, 1) * 1.57) * np.sin(np.clip((y - 18) / 11, 0, 1) * 3.1) + lump)
    g = (g - mid) * U; me.vertices.foreach_set('co', np.stack([g[:, 0], -g[:, 2], g[:, 1]], 1).astype(np.float32).ravel()); me.update(); return o
giant.solid = solid
giant.WHO |= {
    'head': dict(tall=H, at=tuple(-HEAD * H), tris=150000, grain=1000, cell=.0032, inside=[(0, 1, 0), (0, 2, -2), (0, 0, -3), (0, 3, 1)], lid=lambda p: cut(p) < .315),
    'body': dict(tall=TALL, at=AT, tris=170000, grain=1000, cell=.0024, inside=[(x, y, z) for x in (0, 2, 4) for y in (18, 21, 24) for z in (4, -2, -8, -15, -22, -28)], lid=lambda p: (p[:, 1] > 28.2) | (p[:, 2] > 8.4) & (p[:, 1] > 19.6) | beyond(p)),
}
if __name__ == '__main__': thinned(); giant.made(*sys.argv[1:]); cropped(sys.argv[3], (lambda p: cut(p) < .318) if sys.argv[1] == 'head' else (lambda p: (p[:, 0] > 9.6) & (p[:, 1] > 21) & (p[:, 2] < -22) | (p[:, 0] > 9.2) & (p[:, 1] > 19.2) & (p[:, 2] > 1) | (p[:, 0] < -9.6) & (p[:, 1] > 24)))
