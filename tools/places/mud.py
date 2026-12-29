"""Packs the mud the elements make out of the scan the gluttony level already has. Run: python3 -I tools/places/mud.py public/assets
Slopes in red and green, light and dark in blue about its own mean, height in alpha (kept above a quarter, so that no browser loses colour to it)."""
import sys, os
import numpy as np
from PIL import Image
A = sys.argv[1]; pic = lambda n: Image.open(f'{A}/places/gluttony/{n}.webp').convert('RGBA').resize((768, 768), Image.LANCZOS)
c, n = np.asarray(pic('mud-c'), 'f'), np.asarray(pic('mud-n'), 'f'); lum = c[..., :3] @ np.array([.3, .59, .11], 'f'); h = c[..., 3] / 255
out = np.stack([n[..., 0], n[..., 1], np.clip(lum / lum.mean() * 128, 0, 255), 64 + h * 191], -1); os.makedirs(f'{A}/places/elements', exist_ok=True)
Image.fromarray((out + .5).clip(0, 255).astype('u1'), 'RGBA').save(f'{A}/places/elements/mud.webp', quality=84, alpha_quality=88, method=5, exact=True); print('mean height', h.mean(), 'spread', h.std())
