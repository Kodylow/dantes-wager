"""Turns the carved tombs into the files the game loads. Run: python3 -I tools/places/heresy_pack.py <bake dir> <out dir>"""
import sys, os
import numpy as np
from PIL import Image
BAKE, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(1); COLS, ROWS, FIRE, SPILL = 3, 2, 8.0, 3.0
T = [np.load(f'{BAKE}/t{i}.npz') for i in range(COLS * ROWS)]; n = T[0]['ao'].shape[0]; m = T[0]['spill'].shape[0]
nor, lit, ash = np.zeros((n * ROWS, n * COLS, 3)), np.zeros((n * ROWS, n * COLS, 3)), np.zeros((m, m * len(T), 3))
root = lambda a, top: np.sqrt(np.clip(a.astype('f') / top, 0, 1))
for i, t in enumerate(T):
    y, x = i // COLS * n, i % COLS * n; nor[y:y + n, x:x + n] = t['nor']; lit[y:y + n, x:x + n] = np.stack([t['ao'], root(t['fire'], FIRE), root(t['fire'], .5)], 2); ash[:, i * m:i * m + m] = np.stack([root(t['spill'], SPILL), t['shut'], t['shut'] * 0], 2)
def save(a, name, q): Image.fromarray(np.clip(a * 255 + rng.random(a.shape), 0, 255).astype('u1')[::-1]).save(f'{OUT}/{name}.webp', quality=q, method=6); print(name, os.path.getsize(f'{OUT}/{name}.webp') // 1000, 'KB')
save(nor, 'tombs-n', 90); save(lit, 'tombs-l', 88); save(ash, 'tombs-ash', 92)
