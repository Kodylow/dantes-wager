"""Turns the sources and the baked light into the files the game loads. Run: python3 -I tools/places/pack.py <sources> <bake dir> <out dir>"""
import sys, glob, os
import numpy as np
from PIL import Image, ImageFilter
SRC, BAKE, OUT = sys.argv[1:4]; os.makedirs(OUT, exist_ok=True)
# name: (source, prefix of its files, size of colour and normal)
SETS = {'floor': ('monastery_stone_floor', '', 2048), 'ash': ('burned_ground_01', '', 1024), 'stone': ('cracked_concrete', '', 1024), 'wall': ('modular_fort_01', 'modular_fort_01_wall_', 2048), 'trim': ('modular_fort_01', 'modular_fort_01_trim_', 1024), 'rubble': ('rock_moss_set_01', '', 1024), 'cliff': ('namaqualand_cliff_02', '', 2048), 'queen': ('gothic_statue', '', 2048), 'iron': ('rust_coarse_01', '', 1024), 'gate': ('large_iron_gate', '', 1024)}
def find(src, pre, *keys): return next((p for k in keys for p in sorted(glob.glob(f'{SRC}/{src}/textures/{pre}*')) if k in p), None)
for n, (src, pre, size) in SETS.items():
    Image.open(find(src, pre, '_diff')).convert('RGB').resize((size, size), Image.LANCZOS).save(f'{OUT}/{n}-c.webp', quality=84, method=5)
    # Two slopes of the normal, and roughness in the third channel: one picture, and z is worked out again in the shader. Near-lossless, since blocks show in reflections.
    nor = np.asarray(Image.open(find(src, pre, '_nor')).convert('RGB').resize((size, size), Image.LANCZOS)).copy(); p = find(src, pre, '_arm', '_rough'); r = np.asarray(Image.open(p).convert('RGB').resize((size, size), Image.LANCZOS)); nor[..., 2] = r[..., 1]
    Image.fromarray(nor).save(f'{OUT}/{n}-n.webp', quality=88, method=5)
rng = np.random.default_rng(1)
def blur(a, k=2):
    for ax in (0, 1): a = sum(np.roll(a, s, ax) * w for s, w in zip(range(-k, k + 1), (.1, .24, .32, .24, .1)))
    return a
for p in sorted(glob.glob(f'{BAKE}/lm-*.npz')):
    d = np.load(p); c = d['cold']; c = c / np.maximum(c.max(2, keepdims=True), 1)  # too bright is dimmed whole, so that red stays red
    q = np.concatenate([c, d['fire'][..., None] / 0.5], 2); hit = (d['cold'].sum(2) + d['fire'] > 0)[..., None].astype('f'); q = np.where(hit > 0, blur(q * hit) / np.maximum(blur(hit), 1e-4), 0)
    q = np.sqrt(np.clip(q, 0, 1)); q = np.clip(q * 255 + rng.random(q.shape), 0, 255).astype('u1')[::-1]; n = os.path.basename(p)[3:-4]
    Image.fromarray(q[..., :3]).save(f'{OUT}/{n}-lm.webp', quality=92, method=5); Image.fromarray(q[..., 3]).convert('RGB').save(f'{OUT}/{n}-fire.webp', quality=90, method=5)
print(sum(os.path.getsize(f) for f in glob.glob(OUT + '/*')) / 1e6, 'MB')
