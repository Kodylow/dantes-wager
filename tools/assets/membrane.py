"""The four skins of Lucifer's wing (body-wings.ts), painted from a grown bat's: each is the four-cornered field between two fingers, laid flat.
python3 -I tools/assets/membrane.py <raw .npz> <out>: out.webp is the colour, out-n.webp the slope along (u, v) and how hollow it is."""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates

S, T = 3000, 512
O, B, W = (.068, .05), (.14, .09), (.168, .275); TIPS = [(.083, -.135), (.283, -.088), (.403, .046), (.497, .158), (.497, .292)]
WEBS = [(O, TIPS[0], B, TIPS[1]), (B, TIPS[1], W, TIPS[2]), (W, TIPS[2], W, TIPS[3]), (W, TIPS[3], W, TIPS[4])]
d = np.load(sys.argv[1]); v = d['v']; a = d['a'][:, :3].astype('f4') / 255
lo, hi = v.min(0), v.max(0); v = (v - (lo + hi) / 2) / (hi - lo).max(); x, y, z = v[:, 0], v[:, 2], -v[:, 1]
on = (x > .03) & (z < .08); x, y, z, a = x[on], y[on], z[on], a[on]; q = np.argsort(z)
px, py = (x * S * 2 + 8).astype(int), ((.36 - y) * S * 2).astype(int); H = int(.6 * S * 2); L = S + 40
h = np.full((H, L), -9., 'f4'); c = np.zeros((H, L, 3), 'f4')
for i in range(2):
    for j in range(2):
        Y, X = np.clip(py[q] + i, 0, H - 1), np.clip(px[q] + j, 0, L - 1); n = np.full((H, L), -9., 'f4'); n[Y, X] = z[q]; k = np.zeros_like(c); k[Y, X] = a[q]; m = n > h + .004 * (i + j); h[m] = n[m]; c[m] = k[m]
gone = h < -5; i = distance_transform_edt(gone, return_distances=False, return_indices=True); h, c = h[tuple(i)], c[tuple(i)]
h = gaussian_filter(h, 3.) * S * 2; c = np.stack([gaussian_filter(c[..., k], 1.) for k in range(3)], 2); low = gaussian_filter(h, 60); hollow = h - gaussian_filter(h, 18)
col, nor = [], []
for (p, tp, r, tr) in WEBS:
    u, w = np.meshgrid((np.arange(T) + .5) / T, (np.arange(T) + .5) / T); f = lambda k: (p[k] + (r[k] - p[k]) * u) + ((tp[k] - p[k]) * (1 - u) + (tr[k] - r[k]) * u) * w * .97
    # The hem hangs in a bow between the finger ends; it is drawn down to the edge of the picture.
    out = map_coordinates(gone.astype('f4'), [(.36 - f(1)) * S * 2, f(0) * S * 2 + 8], order=1); out[:T // 2] = 0; e = np.where(out.max(0) > .5, out.argmax(0) / T, 1.); e = np.minimum(gaussian_filter(np.minimum(e, 1), 6, mode='nearest') - .025, .985); w = w * e
    at = [(.36 - f(1)) * S * 2, f(0) * S * 2 + 8]; s = lambda m: map_coordinates(m, at, order=1, mode='nearest')
    e = s(h - low); gy, gx = np.gradient(gaussian_filter(e, 1.)); wide = np.hypot(tr[0] - tp[0], tr[1] - tp[1]); nor.append(np.stack([.5 - gx * .16, .5 - gy * .16, .5 + s(hollow) * .05], 2)); col.append(np.stack([s(c[..., k]) for k in range(3)], 2))
for n, m in (('.webp', np.concatenate(col, 1) ** (1 / 1.0)), ('-n.webp', np.concatenate(nor, 1))): print(n, m.mean((0, 1)), m.std((0, 1))); Image.fromarray(np.uint8(np.clip(m, 0, 1) * 255)).save(sys.argv[2] + n, quality=86)
