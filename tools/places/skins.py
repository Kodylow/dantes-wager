"""Packs the shared scanned skins. Run: python3 -I tools/places/skins.py <sources> public/assets/skins"""
import sys, glob, os, json
import numpy as np
from PIL import Image
SRC, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True)
SKINS = {'rock': 'rock_face_03', 'masonry': 'rock_boulder_dry', 'earth': 'burned_ground_01', 'sand': 'coast_sand_05', 'bark': 'bark_brown_02', 'marble': 'rock_surface', 'iron': 'rust_coarse_01', 'wood': 'rough_wood', 'cloth': 'rough_linen'}
def pic(src, *keys, size=1024): return Image.open(next(p for k in keys for p in sorted(glob.glob(f'{SRC}/{src}/textures/*')) if k in p)).convert('RGB').resize((size, size), Image.LANCZOS)
for n, src in SKINS.items():
    # Colour is stored relative to its own mean, so that a level's palette decides the hue and the scan only what happens within it.
    a = (np.asarray(pic(src, '_diff'), 'f') / 255) ** 2.2; a = a / a.mean((0, 1)) * .25; Image.fromarray((np.clip(a, 0, 1) ** (1 / 2.2) * 255 + .5).astype('u1')).save(f'{OUT}/{n}-c.webp', quality=86, method=5)
    q = np.asarray(pic(src, '_nor')).copy(); q[..., 2] = np.asarray(pic(src, '_arm', '_rough'))[..., 1]; Image.fromarray(q).save(f'{OUT}/{n}-n.webp', quality=88, method=5)
print(sum(os.path.getsize(f) for f in glob.glob(OUT + '/*.webp')) / 1e6, 'MB')
