"""Packs pictures of bare oaks (Z-Image, cut out with BiRefNet, drawn on a rented card) for the Dark Wood.
Run: python3 -I tools/places/cards.py <folder of cut-outs> public/assets/places/wood
bare-c.webp: four whole trees, foot on the lower edge. edge-c.webp: brambles and tall trunks. crown-c.webp: four sprays of fine twigs with a few dead leaves, for the boughs of the trees that are modelled."""
import sys, numpy as np
from PIL import Image
SRC, OUT = sys.argv[1:3]; load = lambda n: Image.open(f'{SRC}/{n}.png').convert('RGBA')
def bleed(im):
    """Colour carried out past the edge, so that no pale rim shows when the picture is drawn small."""
    a = np.asarray(im, 'f') / 255; c, w = a[..., :3] * a[..., 3:], a[..., 3:].copy(); out, have = c.copy(), w.copy(); h, W = w.shape[:2]
    for k in (2, 4, 8, 16, 32, 64, 128):
        q = np.concatenate([c, w], 2).reshape(h // k, k, W // k, k, 4).mean((1, 3)); q = np.repeat(np.repeat(q, k, 0), k, 1); out += q[..., :3] * (1 - np.minimum(have, 1)) * .999; have += q[..., 3:] * (1 - np.minimum(have, 1))
    rgb = out / np.maximum(have, 1e-4); return Image.fromarray((np.concatenate([rgb.clip(0, 1), a[..., 3:]], 2) * 255 + .5).astype('u1'), 'RGBA')
sheet = Image.new('RGBA', (2048, 2048))
for i, n in enumerate(('tree8-z2', 'tree7-z2', 'tree3-z2', 'tree2-z1')):
    im = load(n); a = np.asarray(im); foot = im.height - 10; im = im.crop((0, 0, im.width, foot)); im.thumbnail((1010, 1018), Image.LANCZOS); sheet.paste(im, (i % 2 * 1024 + (1024 - im.width) // 2, i // 2 * 1024 + 1024 - im.height))
a = np.asarray(sheet).copy()
# Twigs that ran off the picture end in a taper, not at a ruled line.
for i in range(4):
    x0, y0 = i % 2 * 1024, i // 2 * 1024; c = a[y0:y0 + 1024, x0:x0 + 1024, 3].astype('f'); xs = np.where(c.max(0) > 40)[0]; l, r = xs[0], xs[-1]; x = np.arange(1024); n = 95 + 55 * np.sin(np.arange(1024) * .05)[:, None]; c *= np.clip(np.minimum(x - l, r - x)[None] / n, 0, 1) ** .8 * (np.arange(1024)[:, None] < 760) + (np.arange(1024)[:, None] >= 760); a[y0:y0 + 1024, x0:x0 + 1024, 3] = c
bleed(Image.fromarray(a, 'RGBA')).save(f'{OUT}/bare-c.webp', quality=82, method=5, alpha_quality=88, exact=True)
# The edge of the wood: brambles in the upper half, tall trunks in the lower.
sheet = Image.new('RGBA', (2048, 2048)); y, x = np.mgrid[:512, :1024]; soft = np.clip(np.minimum(x, 1023 - x) / 150, 0, 1)
for i, n in enumerate(('bramble1-z3', 'bramble2-z3', 'bramble3-z1', 'bramble3-z3')):
    im = load(n); im = im.crop((0, 0, im.width, im.height - 14)); im.thumbnail((1024, 512), Image.LANCZOS); c = Image.new('RGBA', (1024, 512)); c.paste(im, ((1024 - im.width) // 2, 512 - im.height)); b = np.asarray(c).copy(); b[..., 3] = b[..., 3] * soft; sheet.paste(Image.fromarray(b, 'RGBA'), (i % 2 * 1024, i // 2 * 512))
for i, n in enumerate(('pole2-z1', 'pole2-z2', 'pole1-z1', 'trunk3-z2')):
    im = load(n); im = im.crop((0, 0, im.width, im.height - 12)); im.thumbnail((508, 1020), Image.LANCZOS); sheet.paste(im, (i * 512 + (512 - im.width) // 2, 2048 - im.height))
bleed(sheet).save(f'{OUT}/edge-c.webp', quality=82, method=5, alpha_quality=88, exact=True)
# Round sprays cut from the outer crowns: full in the middle, thinning towards the rim by whole twigs' width.
R = np.random.default_rng(4); sheet = Image.new('RGBA', (1024, 1024)); leaves = [load(f'spray{k}') for k in ('1-z1', '2-z2', '3-z3', '4-z4', '5-z5', '6-z6')]
for i, (n, x, y) in enumerate((('tree4-z2', 1130, 180), ('tree4-z2', 330, 230), ('tree8-z2', 1000, 170), ('tree7-z2', 830, 160))):
    im = load(n).crop((x - 260, max(0, y - 170), x + 260, max(0, y - 170) + 520)).resize((512, 512), Image.LANCZOS)
    for _ in range(5): q = leaves[R.integers(6)].copy(); q.thumbnail((190, 190), Image.LANCZOS); q = q.rotate(R.uniform(-50, 50), expand=True, resample=Image.BICUBIC); px, py = (R.normal(256, 85, 2)).astype(int); im.alpha_composite(q, (max(0, min(512 - q.width, px - q.width // 2)), max(0, min(512 - q.height, py - q.height // 2))))
    b = np.asarray(im).copy(); yy, xx = np.mgrid[:512, :512]; d = np.hypot(xx - 256, yy - 256) / 256 + np.asarray(Image.fromarray((R.random((14, 14)) * 255).astype('u1')).resize((512, 512), Image.BICUBIC), 'f') / 255 * .35 - .17; b[..., 3] = (b[..., 3] * np.clip((.97 - d) / .12, 0, 1)).astype('u1'); sheet.paste(Image.fromarray(b, 'RGBA'), (i % 2 * 512, i // 2 * 512))
bleed(sheet).save(f'{OUT}/crown-c.webp', quality=84, method=5, alpha_quality=88, exact=True)
