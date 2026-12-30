"""python3 suits.py <shots/suits> <public/assets/sets>: cuts Dante out of the pictures tools/suits.mjs took of each suit. Where the ground shows through, black and white differ; where he stands, they do not. Needs numpy, scipy and pillow."""
import sys, glob, os, numpy as np
from PIL import Image
from scipy import ndimage as N
at, to = sys.argv[1:3]
for f in sorted(glob.glob(f'{at}/*-0.png')):
    n = os.path.basename(f)[:-6]; a, dark, light = (np.asarray(Image.open(f'{at}/{n}-{k}.png').convert('RGB'), np.float32) for k in (0, 1, 2)); d = (light - dark).mean(-1); k = np.clip(1.02 - d / np.percentile(d, 95) * 1.04, 0, 1)
    lab, _ = N.label(k > .5); size = np.bincount(lab.ravel()); size[0] = 0; k = k * N.binary_dilation(np.isin(lab, np.flatnonzero(size > size.max() * .002)), iterations=2)
    inner = N.binary_erosion(k > .97); i = N.distance_transform_edt(~inner, return_distances=False, return_indices=True); c = np.where(inner[..., None], a, a[tuple(i)]); y, x = np.where(k > .1); y0, y1, x0, x1 = y.min(), y.max() + 1, x.min(), x.max() + 1
    c = 255 * (c / 255) ** 1.15; im = Image.fromarray(np.dstack([c, k * 255]).clip(0, 255).astype(np.uint8)[y0:y1, x0:x1]); p = f'{to}/{n}.webp'; im.save(p, quality=86, method=6); print(n, im.size, os.path.getsize(p))
