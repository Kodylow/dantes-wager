"""Draws a tile of heaped coin, 2 m across: colour, normal and roughness. Ours, made with code. Run: python3 -I tools/places/coins.py <sources>"""
import sys, os
import numpy as np
from PIL import Image
N = 1536; M = N / 2.0; r = np.random.default_rng(5); H = np.zeros((N, N), 'f') - 1; Nx = np.zeros((N, N), 'f'); Ny = np.zeros((N, N), 'f'); C = np.zeros((N, N, 3), 'f') + .03; Ro = np.ones((N, N), 'f')
for i in range(9000):
    rad = r.uniform(.017, .03) * M; cx, cy = r.uniform(0, N, 2); t = np.abs(r.normal(0, .42)); d = r.uniform(0, 6.283); n = np.array([np.sin(t) * np.cos(d), np.sin(t) * np.sin(d), max(.35, np.cos(t))]); n /= np.linalg.norm(n); z0 = r.uniform(0, 1) * .03 * M + i / 9000 * .035 * M; k = int(rad) + 2
    x = np.arange(int(cx) - k, int(cx) + k); y = np.arange(int(cy) - k, int(cy) + k); X, Y = np.meshgrid(x - cx, y - cy); Z = -(n[0] * X + n[1] * Y) / n[2]; q = np.sqrt(X * X + Y * Y + Z * Z) / rad; ins = q < 1; ix = np.ix_(y % N, x % N); z = z0 + Z + np.where(q > .84, .0012 * M, 0); win = ins & (z > H[ix]); a = np.arctan2(Y, X)
    rim = np.clip((q - .78) / .1, 0, 1) * np.clip((1 - q) / .06, 0, 1); face = (.35 * np.sin(q * 17 + i) * np.sin(a * (3 + i % 4) + i)) * (q < .72); sx = n[0] + (np.cos(a) * ((q > .92) * .6 + rim * .15) + face * np.cos(a)); sy = n[1] + (np.sin(a) * ((q > .92) * .6 + rim * .15) + face * np.sin(a))
    tone = r.choice([0, 1, 2], p=[.72, .2, .08]); c = np.array([[1, .69, .26], [.86, .5, .2], [.82, .8, .74]][tone]) * r.uniform(.72, 1)
    for A, v in ((H, z), (Nx, sx), (Ny, sy), (Ro, np.full_like(z, r.uniform(.22, .42)) + (np.abs(face) > .12) * .12)): s = A[ix]; s[win] = v[win]; A[ix] = s
    s = C[ix]; s[win] = c * (1 - .25 * (np.abs(face)[win] > .15))[:, None]; C[ix] = s
b = H.copy()
for _ in range(14): b = (np.roll(b, 5, 0) + np.roll(b, -5, 0) + np.roll(b, 5, 1) + np.roll(b, -5, 1) + b) / 5
ao = np.clip(1 + (H - b) / (.02 * M), .12, 1)[..., None]; l = np.sqrt(Nx ** 2 + Ny ** 2); s = np.where(l > .85, .85 / np.maximum(l, 1e-4), 1); Nx *= s; Ny *= s; Nz = np.sqrt(1 - Nx ** 2 - Ny ** 2)
d = f'{sys.argv[1]}/coins/textures'; os.makedirs(d, exist_ok=True); im = lambda a, n: Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')).resize((1024, 1024), Image.LANCZOS).save(f'{d}/{n}')
im((C * ao) ** (1 / 2.2), 'coins_diff.png'); im(np.stack([Nx, -Ny, Nz], 2) * .5 + .5, 'coins_nor_gl.png'); im(np.stack([ao[..., 0], Ro, np.ones_like(Ro)], 2), 'coins_arm.png')
