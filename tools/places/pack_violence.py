"""Packs the pictures of the sand and the river. Run: python3 -I tools/places/pack_violence.py <sources> <bake dir> public/assets/places/violence"""
import sys, os
import numpy as np
from PIL import Image
SRC, BAKE, OUT = sys.argv[1:4]; os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(1)
for name, src, N in (('boulder', 'namaqualand_boulder_06', 1536), ('marble', 'marble_bust_01', 1536)):
    pic = lambda k: Image.open(f'{SRC}/{src}/textures/{src}_{k}_2k.jpg').convert('RGB').resize((N, N), Image.LANCZOS)
    pic('diff').save(f'{OUT}/{name}-c.webp', quality=84, method=5); q = np.asarray(pic('nor_gl')).copy(); q[..., 2] = np.asarray(pic('arm' if os.path.exists(f'{SRC}/{src}/textures/{src}_arm_2k.jpg') else 'rough'))[..., 1]; Image.fromarray(q).save(f'{OUT}/{name}-n.webp', quality=86, method=5)
def blur(a):
    for ax in (0, 1): a = sum(np.roll(a, s, ax) * w for s, w in zip(range(-2, 3), (.1, .24, .32, .24, .1)))
    return a
for place in ('sand', 'river', 'wood'):
    if not os.path.exists(f'{BAKE}/lm-{place}.npz'): continue
    d = np.load(f'{BAKE}/lm-{place}.npz'); q = np.sqrt(np.clip(blur(np.concatenate([d['cold'], d['fire'][..., None] / .5], 2)), 0, 1)); q = np.clip(q * 255 + rng.random(q.shape), 0, 255).astype('u1')[::-1]
    Image.fromarray(q[..., :3]).resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/{place}-lm.webp', quality=88, method=5); Image.fromarray(q[..., 3]).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/{place}-fire.webp', quality=86, method=5)
