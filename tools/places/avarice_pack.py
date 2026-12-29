"""Turns Avarice's sources into the pictures the game loads. Run: python3 -I tools/places/avarice_pack.py <sources> <out dir>"""
import sys, glob, os
import numpy as np
from PIL import Image
SRC, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True)
SETS = {'cliff': ('dark_rock_02', 1536), 'block': ('medieval_blocks_03', 1024), 'holds': ('medieval_blocks_05', 1024), 'pale': ('large_sandstone_blocks_01', 1024), 'floor': ('rock_face_04', 1024), 'timber': ('medieval_wood', 1024), 'gold': ('coins', 1024), 'scan': ('namaqualand_cliff_01', 1024), 'iron': ('rusty_metal_04', 1024)}
find = lambda src, *keys: next((p for k in keys for p in sorted(glob.glob(f'{SRC}/{src}/textures/*')) if k in p), None)
for n, (src, z) in SETS.items():
    im = lambda *k: Image.open(find(src, *k)).convert('RGB').resize((z, z), Image.LANCZOS); im('_diff').save(f'{OUT}/{n}-c.webp', quality=82, method=5)
    nor = np.asarray(im('_nor')).copy(); nor[..., 2] = np.asarray(im('_arm', '_rough'))[..., 1]; Image.fromarray(nor).save(f'{OUT}/{n}-n.webp', quality=84, method=5)
print(sum(os.path.getsize(f) for f in glob.glob(OUT + '/*')) / 1e6, 'MB')
