"""The ridges round the Dark Wood, from the measured heights of Fiordland (Land Information New Zealand's 8 m survey, CC BY 3.0 NZ), seen from a valley floor.

  python3 -I tools/places/ridges.py OUT_DIR [CACHE_DIR]

Writes ridges.bin (a ring of 16-bit heights, as they stand against the sky) and ridges.webp: red is the light of the wood's own low sun, cut off
by every ridge that truly stands before it, green the open sky each place sees, blue how much bare rock shows. Run mountain.py first, or let this fetch the same tiles."""
import math, os, struct, subprocess, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
OUT = sys.argv[1]; CACHE = sys.argv[2] if len(sys.argv) > 2 else '/tmp/mountain'; os.makedirs(CACHE, exist_ok=True)
Z, LAT, LON, S = 13, -44.6327, 167.856, 4
n = 2 ** Z; X = int((LON + 180) / 360 * n); Y = int((1 - math.asinh(math.tan(math.radians(LAT))) / math.pi) / 2 * n); M = 156543.03 * math.cos(math.radians(LAT)) / n
sheet = np.zeros(((2 * S + 1) * 256,) * 2)
for i in range(-S, S + 1):
    for j in range(-S, S + 1):
        f = f'{CACHE}/{X + i}_{Y + j}.png'
        if not os.path.exists(f): subprocess.run(['curl', '-sf', '-A', 'asset-fetch/1.0', '-o', f, f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{X + i}/{Y + j}.png'], check=True)
        a = np.asarray(Image.open(f).convert('RGB')).astype(float); sheet[(j + S) * 256:(j + S + 1) * 256, (i + S) * 256:(i + S + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
sheet = np.maximum(sheet, 0); size = len(sheet)
at = lambda x, y, order=1: map_coordinates(sheet, [y, x], order=order, mode='nearest')
# The place to stand: low, with broken high ground all round but for one gap, where the hill of the poem will be.
az = np.linspace(0, 2 * np.pi, 72, endpoint=False); r = np.geomspace(2600, 11000, 40); best = None
for cy in range(820, size - 820, 24):
    for cx in range(820, size - 820, 24):
        if sheet[cy, cx] > 500: continue
        e = ((at(cx + np.sin(az)[:, None] * r / M, cy - np.cos(az)[:, None] * r / M) - sheet[cy, cx]) / r).max(1); e = np.minimum(e, 0.3)
        for k in range(72):
            q = np.roll(e, -k); gap = np.r_[q[:7], q[-7:]].mean(); s = q[8:-8].mean() + 0.6 * q[8:-8].min() - 0.8 * gap + 1.2 * np.abs(np.diff(q[8:-8])).mean()
            if best is None or s > best[0]: best = (s, cx, cy, az[k])
_, cx, cy, turn = best; print('stands at', cx, cy, 'turned', round(math.degrees(turn)), 'score', round(best[0], 3)); base = sheet[cy, cx]
# Polar, the game's frame: angle 0 is -z, and grows towards +x.
W, H, NEAR, FAR = 4096, 448, 2300., 11500.; A = np.arange(W) / W * 2 * np.pi; R = NEAR * (FAR / NEAR) ** (np.arange(H) / (H - 1)); AA, RR = np.meshgrid(A, R)
def ground(ax, rz):  # metres east and south, in the game's frame
    c, s = math.cos(turn), math.sin(turn); return at(cx + (ax * c - rz * s) / M, cy + (ax * s + rz * c) / M)
wx, wz = np.sin(AA) * RR, -np.cos(AA) * RR; h = map_coordinates(sheet, [cy + (wx * math.sin(turn) + wz * math.cos(turn)) / M, cx + (wx * math.cos(turn) - wz * math.sin(turn)) / M], order=3, mode='nearest')
E = 14.; N = np.stack([-(ground(wx + E, wz) - ground(wx - E, wz)) / 2 / E, np.ones_like(h), -(ground(wx, wz + E) - ground(wx, wz - E)) / 2 / E], -1); steep = np.hypot(N[..., 0], N[..., 2]); N /= np.linalg.norm(N, axis=-1, keepdims=True)
sun = np.array([-0.36, 0.25, -0.93]); sun /= np.linalg.norm(sun)
def over(D, reach, count):
    flat = math.hypot(D[0], D[2]); worst = np.full(h.shape, -9.)
    for t in np.geomspace(25, reach, count): worst = np.maximum(worst, (ground(wx + D[0] / flat * t, wz + D[2] / flat * t) - h) / t)
    return worst
lit = np.clip(N @ sun, 0, 1) ** 0.8 * np.clip((sun[1] / math.hypot(sun[0], sun[2]) - over(sun, 7000, 90)) / 0.012 + 0.5, 0, 1)
sky = sum(1 - np.sin(np.arctan(np.maximum(over((math.cos(g), 0, math.sin(g)), 1500, 12), 0))) for g in np.arange(12) / 12 * 2 * math.pi) / 12
rng = np.random.default_rng(14); grain = gaussian_filter(rng.standard_normal(h.shape), (2.6, 0.8)) * 3 + gaussian_filter(rng.standard_normal(h.shape), (7, 2)) * 6; rock = np.clip((steep - 0.7) * 1.2 + grain * 0.22 + (h - 1000) / 1600, 0, 1)
Image.fromarray((np.stack([lit * (1 + grain * 0.13), sky * (0.5 + 0.5 * N[..., 1]), rock], -1).clip(0, 1) * 255).astype('u1')).save(f'{OUT}/ridges.webp', quality=86, method=6)
C, K = 768, 44; rise = (h - base) / RR  # how steeply one looks up at it
g = map_coordinates(np.concatenate([rise, rise[:, :1]], 1), [np.repeat(np.linspace(0, H - 1, K), C + 1), np.tile(np.linspace(0, W, C + 1), K)], order=1).reshape(K, C + 1); g = np.maximum(g, 0); top = float(g.max())
open(f'{OUT}/ridges.bin', 'wb').write(struct.pack('<HHf', C, K, top) + (g / top * 65535).astype('<u2').tobytes()); print('steepest', round(top, 3), 'triangles', C * (K - 1) * 2, 'in sun', round(float((lit > .1).mean()), 2))
np.save('/tmp/skyline.npy', g.max(0))
