"""python3 tools/assets/geryon-coil.py <raw coil.npz> <out folder>: the grown length of Geryon's third body, rolled off flat: colour, and how high every shield and cord stands, as one tile without an end either way. The naked belly it lay on is left out, and both cut ends.
Writes coil-c.png, coil-n.png (slope in red and green, height in blue, as hide-n). Needs numpy scipy pillow."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as N
d = np.load(sys.argv[1]); v = d['v'].astype('f4'); a = d['a'][:, :3].astype('f4') / 255; v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1); lo, hi = v.min(0), v.max(0); v = (v - (lo + hi) / 2) / (hi - lo).max(); L = int(np.ptp(v, 0).argmax()); print('long', 'xyz'[L], np.ptp(v, 0))
z = v[:, L]; x, y = v[:, (L + 1) % 3 if L == 1 else (2 if L == 0 else 0)], v[:, 1 if L != 1 else 2]; x = x - np.median(x); y = y - (np.percentile(y, 1) + .42 * (np.percentile(y, 99) - np.percentile(y, 1))); th = np.arctan2(x, y); r = np.hypot(x, y)
W, H = 1200, 1400; T = float(sys.argv[3]) if len(sys.argv) > 3 else 2.15; E = .43   # half the arc that is covered, and half the length kept
i = ((th / T * .5 + .5) * W).astype(int); j = ((z / E * .5 + .5) * H).astype(int); ok = (i >= 0) & (i < W) & (j >= 0) & (j < H); i, j, r, a = i[ok], j[ok], r[ok], a[ok]; o = np.argsort(r); R = np.zeros((H, W), 'f4'); A = np.zeros((H, W, 3), 'f4'); R[j[o], i[o]] = r[o]; A[j[o], i[o]] = a[o]
hole = R == 0; q = N.distance_transform_edt(hole, return_distances=False, return_indices=True); R, A = R[q[0], q[1]], A[q[0], q[1]]; R = N.median_filter(R, 3); print('holes', hole.mean())
base = N.gaussian_filter(R, (H / 5, W / 7), mode='nearest'); h = R - base; lo, hi = np.percentile(h, [1, 99.6]); h = np.clip((h - lo) / (hi - lo), 0, 1)
def endless(m, k):
    """The last `k` rows go over into the first, higher things winning, so that shields are not cut."""
    n = m.shape[0] - k; t = np.linspace(0, 1, k)[:, None]; t = t * t * (3 - 2 * t); up, dn = m[n:], m[:k]; w = np.clip((dn[..., 3:4] - up[..., 3:4]) * 3 + (t[..., None] * 2 - 1) * 1.6 + .5, 0, 1); return np.concatenate([up * (1 - w) + dn * w, m[k:n]])
m = np.dstack([A, h]); m = endless(m, 260); m = endless(m.transpose(1, 0, 2), 230).transpose(1, 0, 2); S = 1024; m = np.dstack([np.asarray(Image.fromarray(m[..., k].astype('f4')).resize((S, S), Image.LANCZOS)) for k in range(4)]); h = m[..., 3]
g = N.gaussian_filter(h, .8, mode='wrap'); gx, gy = (np.roll(g, -1, 1) - np.roll(g, 1, 1)) / 2, (np.roll(g, -1, 0) - np.roll(g, 1, 0)) / 2; n = np.clip(np.dstack([.5 - gx * 9, .5 - gy * 9, h]), 0, 1); c = m[..., :3]; c = np.clip(c / np.percentile(c, 98), 0, 1)
Image.fromarray((np.clip(c, 0, 1) * 255).astype('u1')).save(sys.argv[2] + '/coil-c.png'); Image.fromarray((n * 255).astype('u1')).save(sys.argv[2] + '/coil-n.png')
