"""python3 tools/assets/nimrod-skins.py public/assets/body
The surface of Nimrod's clay, made by code, CC0. Both repeat; one repeat is 7 m of him.
nimrod-clay-m: red is nearness to a wide crack, green to a fine one, blue a number for each plate. nimrod-clay-n: slopes in red and green, height in blue."""
import sys, os, numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
S = 1024; r = np.random.default_rng(31); y, x = np.mgrid[0:S, 0:S] / S
def noise(f, seed):
    g = np.random.default_rng(seed).random((f, f)); u, v = x * f, y * f; i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); q = lambda dj, di: g[(j + dj) % f, (i + di) % f]
    return (q(0, 0) * (1 - a) + q(0, 1) * a) * (1 - b) + (q(1, 0) * (1 - a) + q(1, 1) * a) * b
fbm = lambda f, s, n=5: sum((noise(f * 2 ** k, s + k) - .5) / 2 ** k for k in range(n))
def cells(n, warp, seed, f):
    """Distance to the nearest border of a cell that repeats, in tiles, and the cell's number."""
    g = np.random.default_rng(seed); m = int(np.sqrt(n)); a, b = np.mgrid[0:m, 0:m]; P = (np.stack([a.ravel() + .5 * (b.ravel() % 2), b.ravel()], 1) + .5 + g.uniform(-.42, .42, (m * m, 2))) / m % 1; T = np.concatenate([P + (i, j) for i in (-1, 0, 1) for j in (-1, 0, 1)]); ids = np.tile(np.arange(len(P)), 9)
    q = np.stack([x + fbm(f, seed + 3) * warp, y + fbm(f, seed + 40) * warp], -1).reshape(-1, 2) % 1; d, i = cKDTree(T).query(q, k=3, workers=3); p = T[i]
    out = np.full(len(q), 9.)
    for k in (1, 2): n0 = p[:, k] - p[:, 0]; out = np.minimum(out, (((p[:, 0] + p[:, k]) / 2 - q) * n0).sum(1) / np.linalg.norm(n0, axis=1))
    return out.reshape(S, S), g.random(len(P))[ids[i[:, 0]]].reshape(S, S)
big, num = cells(49, .07, 5, 6); small, n2 = cells(600, .03, 9, 16); hard = noise(5, 77)
wide = np.exp(-np.maximum(big, 0) * S / (2.2 + 5 * hard ** 2)); thin = np.exp(-np.maximum(small, 0) * S / 1.1) * np.clip((noise(4, 91) - .38) * 4, 0, 1)
smear = gaussian_filter(np.random.default_rng(8).random((S, S)), (.7, 9), mode='wrap'); smear = (smear - smear.mean()) / smear.std()   # the marks of the hands that made him
h = fbm(9, 60, 6) * 5 + smear * .16 - gaussian_filter(np.exp(-np.maximum(big, 0) * S / 7), 1, mode='wrap') * 5 - thin * 1.1 + (num - .5) * 1.6 - (fbm(40, 20, 3) > .3) * 1.0
h = gaussian_filter(h, .6, mode='wrap'); gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .55; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .55; k = 1 / np.sqrt(1 + gx ** 2 + gy ** 2); H = (h - h.min()) / (h.max() - h.min())
out = sys.argv[1]; sv = lambda a, n, q: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(out, n), quality=q, method=6)
sv(np.stack([wide, thin, num], -1), 'nimrod-clay-m.webp', 88); sv(np.stack([-gx * k * .5 + .5, -gy * k * .5 + .5, H], -1), 'nimrod-clay-n.webp', 88)
