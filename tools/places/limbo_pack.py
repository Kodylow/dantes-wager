"""Turns the sources, the baked light and the shades into what the game loads. Run: python3 tools/places/limbo_pack.py <sources> <bake dir> <shades dir> <out dir>"""
import sys, glob, os
import numpy as np
from PIL import Image
SRC, BAKE, SHADES, OUT = sys.argv[1:5]; os.makedirs(OUT, exist_ok=True)
def find(src, *keys): return next(p for k in keys for p in sorted(glob.glob(f'{SRC}/{src}/textures/*')) if k in p)
for n, src, size in (('ashlar', 'large_sandstone_blocks_01', 1536), ('turf', 'leafy_grass', 1024)):
    Image.open(find(src, '_diff')).convert('RGB').resize((size, size), Image.LANCZOS).save(f'{OUT}/{n}-c.webp', quality=82, method=6)
    nor = np.asarray(Image.open(find(src, '_nor_gl')).convert('RGB').resize((size, size), Image.LANCZOS)).copy(); nor[..., 2] = np.asarray(Image.open(find(src, '_arm', '_rough')).convert('RGB').resize((size, size), Image.LANCZOS))[..., 1]; Image.fromarray(nor).save(f'{OUT}/{n}-n.webp', quality=84, method=6)
rng = np.random.default_rng(1)
def blur(a, k=2):
    for ax in (0, 1): a = sum(np.roll(a, s, ax) * w for s, w in zip(range(-k, k + 1), (.1, .24, .32, .24, .1)))
    return a
# The light of one place in one picture: red is the fire's bounce, green is what little comes from everywhere. Both as square roots, so that the dark keeps its steps.
for g, top, cold in (('ground', .35, .06), ('stone', .35, .06), ('crown', .35, .06)):
    f, c = (np.load(f'{BAKE}/lm-{g}-{k}.npy').astype('f').mean(2) for k in ('fire', 'cold')); q = np.stack([f / top, c / cold, 0 * f], 2); hit = ((f + c) > 0)[..., None].astype('f'); q = np.where(hit > 0, blur(q * hit) / np.maximum(blur(hit), 1e-4), 0); print(g, 'fire', np.percentile(f, (50, 90, 99)), 'cold', np.percentile(c, (50, 99)))
    q = np.clip(np.sqrt(np.clip(q, 0, 1)) * 255 + rng.random(q.shape), 0, 255).astype('u1')[::-1]; Image.fromarray(q).save(f'{OUT}/{g}-lm.webp', quality=90, method=6)
for p in sorted(glob.glob(f'{SHADES}/*-NORMAL.npy')):
    n = os.path.basename(p)[:-11]; q = np.load(p)[..., :3].copy(); q[..., 2] = np.load(f'{SHADES}/{n}-AO.npy')[..., 0]; Image.fromarray((np.clip(q, 0, 1) * 255).astype('u1')[::-1]).resize((768, 768), Image.LANCZOS).save(f'{OUT}/{n}-n.webp', quality=84, method=6)
