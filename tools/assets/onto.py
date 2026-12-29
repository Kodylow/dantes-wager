"""Lays the picture a figure was grown from back onto it. TRELLIS gets the shape and the broad colours right but blurs what is fine: the grain of leather, stitches, the weave of wool. The picture has all that. So: find the camera from which the figure fills the same outline, slide the picture over the figure's own colours until they lie on each other, and take from it only what is finer than a hand, so that the light it was drawn in stays behind."""
import numpy as np
from PIL import Image
from scipy import ndimage as N
from scipy.optimize import minimize
grey = lambda c: c[..., :3] @ np.array([.3, .59, .11], np.float32)
class View:
    """back: the picture shows him from behind. Blender axes: he faces -Y."""
    def __init__(s, path, v, coat, back=False):
        im = np.asarray(Image.open(path).convert('RGBA'), np.float32) / 255; s.pic, s.mask = im[..., :3], im[..., 3] > .5; s.H, s.W = s.mask.shape; s.sign = -1. if back else 1.; pts = v[::max(1, len(v) // 160000)]; q = 6; h, w = s.H // q, s.W // q; want = np.asarray(Image.fromarray(s.mask).resize((w, h)), bool)
        ys, xs = np.where(s.mask); k = (ys.max() - ys.min()) / np.ptp(v[:, 2]); first = np.array([1., 0, 0, .35, 0, 0]); s.base = (k, (xs.min() + xs.max()) / 2, ys.max(), v[:, 2].min(), float(np.mean([v[:, 2].min(), v[:, 2].max()])))
        def miss(p):
            x, y, _ = s.at(pts, p); g = np.zeros((h, w), bool); i, j = (y / q).astype(int), (x / q).astype(int); ok = (i >= 0) & (i < h) & (j >= 0) & (j < w); g[i[ok], j[ok]] = True; g = N.binary_closing(g, iterations=2); return 1 - (g & want).sum() / max((g | want).sum(), 1)
        best = min((minimize(miss, first + [0, 0, 0, d, 0, 0], method='Nelder-Mead', options=dict(initial_simplex=first + [0, 0, 0, d, 0, 0] + np.vstack([np.zeros(6), np.diag([.04, 14, 14, .15, .06, .15])]), maxiter=220)) for d in (-.25, 0, .3)), key=lambda r: r.fun); s.p = best.x; print('outline agrees', round(1 - best.fun, 3), s.p.round(3), flush=True)
        x, y, d = s.at(v, s.p); i, j = np.round(y).astype(int), np.round(x).astype(int); ok = (i >= 0) & (i < s.H) & (j >= 0) & (j < s.W); i, j, d, c = i[ok], j[ok], d[ok], coat[ok]; o = np.argsort(-d); s.deep = np.full((s.H, s.W), np.inf, np.float32); s.own = np.zeros((s.H, s.W, 3), np.float32); s.deep[i[o], j[o]] = d[o]; s.own[i[o], j[o]] = c[o]
        s.deep = N.minimum_filter(s.deep, 3); seen = s.own.sum(-1) > 0; near = N.distance_transform_edt(~seen, return_distances=False, return_indices=True); s.own = s.own[near[0], near[1]]; s.slide()
    def at(s, v, p):
        """Metres to pixels, and how far off. p: size, right, down, how strong the perspective is, how far the camera looks down, how far he is turned."""
        k, cx, foot, z0, zm = s.base; X, Y, Z = v[:, 0] * s.sign, v[:, 1] * s.sign, v[:, 2] - zm; X, Y = X * np.cos(p[5]) - Y * np.sin(p[5]), X * np.sin(p[5]) + Y * np.cos(p[5]); Z, Y = Z + Y * p[4], Y - Z * p[4]; f = 1 / (1 + Y * p[3]); return cx + p[1] + X * k * p[0] * f, foot + p[2] - (Z + zm - z0) * k * p[0] * f, Y
    def slide(s):
        from skimage.registration import optical_flow_tvl1 as flow
        """Coarse to fine, by brightness and by dye: buckles, straps and hems carry their own colour, and light does not move that."""
        level = lambda x, w: np.clip((x - N.gaussian_filter(x, w)) / (np.sqrt(N.gaussian_filter((x - N.gaussian_filter(x, w)) ** 2, w)) + .03), -2, 2) * .25
        def sign(im): im = np.where(s.mask[..., None], im, 0); c = (im[..., 0] - im[..., 2]) / (im.sum(-1) + .15); return grey(im), c
        A, B = sign(s.own), sign(s.pic); s.flow = np.zeros((2, s.H, s.W), np.float32); yx = np.mgrid[0:s.H, 0:s.W].astype(np.float32)
        for q, most in ((6, 60), (3, 24), (2, 10)):
            small = lambda a: N.zoom(N.gaussian_filter(a, q * .6), 1 / q, order=1); moved = lambda b: N.map_coordinates(b, yx + s.flow, order=1, mode='nearest'); f = lambda g: level(small(g[0]), 30) + 1.6 * level(small(g[1]), 30) + .5; b = tuple(moved(x) for x in B)
            u = np.clip(flow(f(A), f(b), attachment=5, tightness=.35), -most / q, most / q); s.flow = s.flow + np.stack([N.gaussian_filter(N.zoom(c, (s.H / c.shape[0], s.W / c.shape[1]), order=1), q) * q for c in u]).astype(np.float32)
        print('slid by', np.abs(s.flow[:, s.mask]).mean().round(2), 'pixels')
    def lay(s, P, n, wide=22):
        """P, n: place and normal of every point of the texture. Gives the picture's colour there, freed of its light, and how far to trust it."""
        shape = P.shape[:2]; x, y, d = s.at(P.reshape(-1, 3), s.p); i, j = np.clip(np.round(y).astype(int), 0, s.H - 1), np.clip(np.round(x).astype(int), 0, s.W - 1); open_ = d < s.deep[i, j] + .018; face = np.clip((-(n.reshape(-1, 3)[:, 1]) * s.sign - .22) / .38, 0, 1); inner = np.clip(N.distance_transform_edt(s.mask) / 7 - .4, 0, 1).astype(np.float32)
        m = s.mask.astype(np.float32); soft = lambda a, w: np.stack([N.gaussian_filter(a[..., c] * m, w) for c in range(3)], -1) / (N.gaussian_filter(m, w) + 1e-3)[..., None]; low, own = soft(s.pic, wide), soft(s.own, wide); out = np.clip(s.pic * np.clip((grey(own) + .01) / (grey(low) + .01), .25, 4)[..., None], 0, 1)
        q = np.stack([y + s.flow[0][i, j], x + s.flow[1][i, j]]); col = np.stack([N.map_coordinates(out[..., c], q, order=1, mode='nearest') for c in range(3)], -1); w = open_ * face * N.map_coordinates(inner, q, order=1, mode='constant'); return col.reshape(*shape, 3).astype(np.float32), w.reshape(shape).astype(np.float32)
def onto(coat, P, n, views):
    out, left = coat.copy(), np.ones(coat.shape[:2], np.float32)
    for v in views: c, w = v.lay(P, n); out = out * (1 - w[..., None]) + c * w[..., None]
    return out
