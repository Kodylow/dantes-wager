"""What use and time do to a surface, worked out from its own relief: which grain stands proud and is rubbed, which lies low and holds dirt.
Written into the fourth channel of every `-c.webp`, beside the colour, so that it costs no further read: 128 the deepest hollow, 191 level, 255 the sharpest edge (never under a half, so that no browser spoils the colour). Also makes the fine scratches.
Run after pack.py or skins.py, from the packed pictures alone: python3 -I tools/places/wear.py public/assets/skins public/assets/places/arena"""
import sys, glob, os
import numpy as np
from PIL import Image
F = np.fft
def blur(a, s):
    """Gaussian that wraps, as the tiles do."""
    fy = F.fftfreq(a.shape[0])[:, None]; fx = F.rfftfreq(a.shape[1])[None]; return F.irfft2(F.rfft2(a) * np.exp(-2 * (np.pi * s) ** 2 * (fx * fx + fy * fy)), a.shape)
def proud(n):
    """How far each spot stands out from what is round it. The slopes give it without the height: where they part, there is a crest."""
    q = n[..., :2].astype('f') / 127.5 - 1; z = np.sqrt(np.clip(1 - (q * q).sum(2), .05, 1)); gx, gy = q[..., 0] / z, q[..., 1] / z; k = n.shape[0] / 1024; out = 0
    for s, w in ((1.2, .35), (4, .4), (12, .4)):
        s *= k; a, b = blur(gx, s), blur(gy, s); d = (np.roll(a, -1, 1) - np.roll(a, 1, 1)) - (np.roll(b, -1, 0) - np.roll(b, 1, 0)); out = out + w * d / max(d.std(), 1e-6)
    return np.tanh(out * .75)
for d in sys.argv[1:]:
    for p in sorted(glob.glob(f'{d}/*-n.webp')):
        n = np.asarray(Image.open(p).convert('RGB')); c = proud(n); p = p[:-6] + 'c.webp'; col = Image.open(p).convert('RGB'); a = Image.fromarray(np.clip(191.5 + c * 63.5, 128, 255).astype('u1')).resize(col.size, Image.LANCZOS); was = os.path.getsize(p)
        col.putalpha(a); col.save(p, quality=88, alpha_quality=30, method=5, exact=True); print(os.path.basename(p), was // 1000, '->', os.path.getsize(p) // 1000, 'KB')
# Scratches and pits, for the last two metres before the eye: slopes in red and green, roughness more or less in blue.
N = 512; rng = np.random.default_rng(7); h = np.zeros((N, N)); yy, xx = np.mgrid[0:N, 0:N]
for i in range(420):
    a = rng.normal(.5, .55) if i % 4 else rng.uniform(0, np.pi); x, y, L, dp = *rng.uniform(0, N, 2), rng.gamma(2, 34), rng.uniform(.25, 1) ** 2; n = int(L * 2); t = np.linspace(-1, 1, max(n, 4)); bend = rng.normal(0, 5)
    px, py = x + np.cos(a) * t * L / 2 - np.sin(a) * bend * t * t, y + np.sin(a) * t * L / 2 + np.cos(a) * bend * t * t; np.minimum.at(h, (py.astype(int) % N, px.astype(int) % N), -dp * (1 - t ** 4))
for i in range(900): y, x = rng.integers(0, N, 2); h[y, x] = min(h[y, x], -rng.uniform(.2, 1.2))
h = blur(h, .8); grain = blur(rng.normal(0, 1, (N, N)), 1.1); grain /= grain.std(); smear = blur(rng.normal(0, 1, (N, N)), 14); smear /= smear.std(); h = h / h.std() + grain * .35
gx, gy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0); q = np.dstack([127.5 - np.clip(gx * .16, -.95, .95) * 127.5, 127.5 + np.clip(gy * .16, -.95, .95) * 127.5, 127.5 + np.clip(smear * .22 - np.clip(h + 1, -4, 0) * .16, -1, 1) * 127.5]); Image.fromarray(q.clip(0, 255).astype('u1')).save(f'{sys.argv[1]}/scratch.webp', quality=88, method=5)
