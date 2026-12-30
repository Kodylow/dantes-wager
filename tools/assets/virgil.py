"""python3 virgil.py <grown.npz> <front.png> <back.png> <head dir> <visage.npz> <work dir>
Virgil: what lies between the figure TRELLIS.2 grew from our pictures and grown.py and face.py, which make the body and the head of it.
Writes in the work dir: figure.npz, front.png, back.png (the wool one ash grey, the skin pale, no head and no bare neck) for `grown.py virgil`, and visage.npz, his head with the foot of its neck laid on the breast of that figure, under the wool."""
import sys, numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy import ndimage as nd
import visage as F
S = F.S
TALL, SIZE, HEAD = 2.1, .90, (0, .02, 1.81)   # as in grown.WHO['virgil']
def flesh(c): r, g, b = c[..., 0], c[..., 1], c[..., 2]; return S(r - b, .06, .13) * S(g / np.maximum(r, .01), .50, .60) * S(r, .15, .25)
def toned(c):
    """Wool of one colour, keeping the shade its folds were painted with; the wine-red hem stays; skin as pale as his face."""
    l = (c @ np.array([.3, .59, .11]))[..., None]; m = flesh(c)[..., None]; red = (S(c[..., 0] - c[..., 1], .05, .12) * (1 - m[..., 0]) * S(.45 - l[..., 0], 0, .1))[..., None]; wool = (.50 + (l - .60) * .55 * S(l, .12, .45)) * np.array([1.0, .975, .93]); skin = (c * .25 + np.clip(l * 1.1, 0, 1) * np.array([1.02, .985, .955]) * .75) * .80; return np.clip(wool * (1 - m) * (1 - red) + skin * m + c * np.array([.95, .6, .7]) * red * (1 - m), 0, 1)
def woven(path, side, zoom=2):
    """The picture he was grown from, with its threads: <folder of it>/finer/<side>0.png and on are parts of it drawn again larger, boxes.json says which."""
    import json, os; im = np.asarray(Image.open(path)).astype(np.float32) / 255; at = os.path.dirname(path) + '/finer'
    if not os.path.exists(at): return im
    box = json.load(open(at + '/boxes.json')); al = im[..., 3:]; pic = im[..., :3] * al + .784 * (1 - al); pic = F.redrawn(pic, [(box[k]['box'], np.asarray(Image.open(f'{at}/{k}.png').convert('RGB')).astype(np.float32) / 255) for k in sorted(box) if k.startswith(side)], zoom, tone=30)
    return np.dstack([pic, np.asarray(Image.fromarray((al[..., 0] * 255).astype(np.uint8)).resize((pic.shape[1], pic.shape[0]), Image.BICUBIC)).astype(np.float32) / 255])
def main(fig, front, back, head, vis, to):
    z = dict(np.load(fig)); v, f, a = z['v'], z['f'], z['a'].astype(np.float32) / 255; c = a[:, :3].copy(); lo, hi = v.min(0), v.max(0); up = v[:, 2] - lo[2]; k = TALL / (hi[2] - lo[2]); mid = v[np.abs(up - (hi[2] - lo[2]) * .42) < .01]; mid = mid[np.abs(mid[:, 0] - np.median(mid[:, 0])) < .16]; q = (v - [(mid[:, 0].min() + mid[:, 0].max()) / 2, (mid[:, 1].min() + mid[:, 1].max()) / 2, lo[2]]) * k   # as grown.raw stands it; print('figure', q.min(0).round(2), q.max(0).round(2))
    bare = flesh(c) > .4; H = F.Head(head + '/hawk-head.npz'); g = dict(np.load(vis)); p = g['v'].copy(); J = H.J[1]; K = .985
    # the figure in the frame of his head
    near = (q[:, 2] > 1.5) & (q[:, 2] < 1.86) & (np.abs(q[:, 0]) < .3); w = np.stack([(q[near, 0] - HEAD[0]) * SIZE / K + J[0], (q[near, 2] - HEAD[2]) * SIZE / K + J[1], -(q[near, 1] - HEAD[1]) * SIZE / K + J[2]], 1); nb = bare[near]
    ax = np.array([0, 0, J[2] - .012]); polar = lambda u: (np.arctan2(u[:, 0] - ax[0], u[:, 2] - ax[2]), np.hypot(u[:, 0] - ax[0], u[:, 2] - ax[2]))
    foot = np.nonzero((H.G['skin_exterior'] > .5) & (p[:, 1] < .165))[0]; ang, r = polar(w); A = (ang + np.pi) / (2 * np.pi) * 96; Y = (w[:, 1] - .02) / .0035; ok = (Y >= 0) & (Y < 48); R = np.full((48, 96), 9.); i, j = Y[ok].astype(int), A[ok].astype(int) % 96; np.minimum.at(R, (i, j), np.where(nb[ok], r[ok], r[ok] - .002 - .016 * S(np.cos(ang[ok]), .2, .7))); hole = R > 1; idx = nd.distance_transform_edt(hole, return_distances=False, return_indices=True); R = R[idx[0], idx[1]]; R = nd.gaussian_filter(R, 1.2, mode=('nearest', 'wrap'))
    pa, pr = polar(p[foot]); fy = (p[foot, 1] - .02) / .0035; want = nd.map_coordinates(R, [np.clip(fy, 0, 47), (pa + np.pi) / (2 * np.pi) * 96], order=1, mode='grid-wrap'); t = S(p[foot, 1], .165, .118); new = pr + (np.minimum(want, .19) - pr) * t; s = new / np.maximum(pr, 1e-6); print('neck moved', np.abs(new - pr).max().round(3), np.abs(new - pr).mean().round(4)); p[foot, 0] = ax[0] + (p[foot, 0] - ax[0]) * s; p[foot, 2] = ax[2] + (p[foot, 2] - ax[2]) * s; g['v'] = p; np.savez(to + '/visage.npz', **g)
    off = (bare & (q[:, 2] > 1.52) & (q[:, 2] < 1.81) & (np.abs(q[:, 0]) < .19) & (q[:, 1] < .10) & ((np.hypot(q[:, 0], q[:, 1] - .03) < .10) | ((q[:, 1] < -.05) & (np.abs(q[:, 0]) < .11)))) | ((q[:, 2] > 1.66) & (q[:, 2] < 1.81) & (np.hypot(q[:, 0], q[:, 1] - .03) < .055)); f = f[~off[f].any(1)]; use = np.zeros(len(v), bool); use[f] = True; z['v'], z['f'] = v[use], (np.cumsum(use) - 1)[f]; a[:, :3] = toned(c); m = flesh(c); a[:, 3] = 0; a[:, 4] = .92 * (1 - m) + .52 * m; z['a'] = (a * 255).round().astype(np.uint8)[use]; np.savez(to + '/figure.npz', **z)
    for n, o in ((front, 'front'), (back, 'back')):
        im = woven(n, o); up_ = np.nonzero((im[..., 3] > .5).any(1))[0]; im[:int(up_[0] + (1 - 1.805 / TALL) * (up_[-1] - up_[0])), :, 3] = 0;   # his figure is grown without its head, so its outline has none
        im[..., :3] = toned(im[..., :3]); Image.fromarray((np.clip(im, 0, 1) * 255).round().astype(np.uint8)).save(f'{to}/{o}.png')
if __name__ == '__main__': main(*sys.argv[1:])
