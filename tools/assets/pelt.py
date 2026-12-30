"""A seamless piece of Lucifer's own hide, taken from the back of his grown trunk, for what of him must keep its carved shape (arms, road, wing bones).
python3 -I tools/assets/pelt.py <trunk raw .npz> <out.webp>: red = how light, green and blue = slope; as relief() of body-kit.ts reads them the picture is (slope x, slope y, light)."""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt

S, T = 2600, 1024  # the side view, and the tile
d = np.load(sys.argv[1]); v = d['v']; a = d['a'][:, :3].astype('f4') / 255
lo, hi = v.min(0), v.max(0); v = (v - (lo + hi) / 2) / (hi - lo).max()
x, y, z = -v[:, 0], v[:, 2], v[:, 1]  # from behind
px, py = ((x + .5) * S).astype(int), ((.5 - y) * S).astype(int); q = np.argsort(z)
h = np.full((S + 2, S + 2), -9., 'f4'); c = np.zeros((S + 2, S + 2, 3), 'f4')
h[py[q], px[q]] = z[q]; c[py[q], px[q]] = a[q]
gone = h < -5; i = distance_transform_edt(gone, return_distances=False, return_indices=True); h, c = h[tuple(i)], c[tuple(i)]
h = gaussian_filter(h, 2.6); h = (h - gaussian_filter(h, 26)) * S; g = c.mean(2); g = gaussian_filter(g, 1.3); g = g / gaussian_filter(g, 60)
y0, y1, x0, x1 = [int(k * S) for k in (.40, .775, .335, .665)]; h, g = h[y0:y1, x0:x1], g[y0:y1, x0:x1]
# Round patches are thrown on a ring in both ways; where two meet the one nearer its middle has nearly all the say.
P = 330; r = np.random.default_rng(4); u = np.linspace(-1, 1, P); w = np.clip(1 - np.hypot(*np.meshgrid(u, u)), 0, 1) ** 5 + 1e-9; w[np.hypot(*np.meshgrid(u, u)) >= 1] = 0
A, B, W = (np.zeros((T, T)) for _ in range(3)); n = 9
for k in range(n * n):
    b, e = r.integers(0, h.shape[0] - P), r.integers(0, h.shape[1] - P); f = r.random() < .5
    if abs(e + P / 2 - h.shape[1] / 2) < 60: e = 0 if f else h.shape[1] - P  # not the furrow of the spine
    p, o = h[b:b + P, e:e + P], g[b:b + P, e:e + P]
    if f: p, o = p[:, ::-1], o[:, ::-1]
    Y = (int((k // n + r.random() * .5) * T / n) + np.arange(P)) % T; X = (int((k % n + r.random() * .5) * T / n) + np.arange(P)) % T; I = np.ix_(Y, X)
    A[I] += p * w; B[I] += o * w; W[I] += w
A /= W; B /= W; roll = lambda s, ax: (np.roll(A, -1, ax) - np.roll(A, 1, ax)) / 2
dx, dy = roll(A, 1), roll(A, 0); k = .18 / np.concatenate([dx, dy]).std(); print('slope', dx.std(), 'light', B.mean(), B.std())
im = np.stack([.5 - dx * k, .5 + dy * k, .5 + (B - 1) * .17 / B.std() * 1], 2)
Image.fromarray(np.uint8(np.clip(im, 0, 1) * 255)).save(sys.argv[2], quality=86)
