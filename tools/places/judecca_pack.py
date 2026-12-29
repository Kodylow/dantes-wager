"""Surfaces for Dis, from CC0 scans: python3 tools/places/judecca_pack.py <folder of unpacked sources> <out dir>"""
import sys, os, numpy as np
from PIL import Image
S, O = sys.argv[1:3]; os.makedirs(O, exist_ok=True); N = 1024
im = lambda p, m='RGB': np.asarray(Image.open(f'{S}/{p}').convert(m).resize((N, N), Image.LANCZOS)).astype('f4')
def stretch(a, lo=1, hi=99): p, q = np.percentile(a, [lo, hi]); return np.clip((a - p) / (q - p), 0, 1) * 255
def save(a, n, q=86): Image.fromarray(np.clip(a, 0, 255).astype('u1')).save(f'{O}/{n}.webp', quality=q, method=5)
A = lambda a, m: f'{a}/{a}_1K-JPG_{m}.jpg'
# Two depths of cracked ice and the grain of snow in one picture.
save(np.stack([stretch(im(A('Ice003', 'Color'), 'L')), stretch(im(A('Ice002', 'Color'), 'L')), stretch(im(A('Snow006', 'Displacement'), 'L'))], -1), 'ice')
n = im(A('Snow006', 'NormalGL')); m = im(A('Ice003', 'NormalGL')); save(np.stack([n[..., 0], n[..., 1], stretch(im(A('Ice003', 'Displacement'), 'L'))], -1), 'snow-n', 90)
for name, src in (('hide', 'rock_boulder_cracked'), ('scar', 'rock_face_03')):
    c = im(f'{src}/diff.jpg'); r = im(f'{src}/arm.jpg'); n = im(f'{src}/nor_gl.jpg'); save(np.stack([n[..., 0], n[..., 1], stretch(c.mean(-1))], -1), name, 88)
print(sum(os.path.getsize(f'{O}/{f}') for f in os.listdir(O)) / 1e6, 'MB')
