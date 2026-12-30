"""The sky over the island of Purgatory as he comes out to see "the stars" (34.139): the true southern one, some while before dawn at Easter, with the Fishes rising (Purgatorio 1.19-21) and the four stars (1.23) up over the sea.

  python3 -I tools/places/judecca_sky.py eso0932a.jpg OUT_DIR

From the Milky Way panorama of ESO/S. Brunier (eso0932a, CC BY 4.0), which is laid out along the galaxy. Writes stars.bin, the brightest few thousand as places on the sphere with colour and strength, and milky.webp, all the light between them, both turned to where he stands."""
import sys, math, numpy as np
from PIL import Image
from scipy.ndimage import maximum_filter, median_filter, map_coordinates, uniform_filter
Image.MAX_IMAGE_PIXELS = None; a = (np.asarray(Image.open(sys.argv[1]).convert('RGB'), 'f4') / 255) ** 2.2; H, W = a.shape[:2]; lum = a @ np.array([.3, .6, .1], 'f4')
# From along the galaxy to along the equator (J2000): its pole, and where its middle lies.
A, D, L0 = math.radians(192.85948), math.radians(27.12825), math.radians(122.93192)
def galaxy(ra, dec): b = np.arcsin(np.clip(np.sin(dec) * math.sin(D) + np.cos(dec) * math.cos(D) * np.cos(ra - A), -1, 1)); return L0 - np.arctan2(np.cos(dec) * np.sin(ra - A), np.sin(dec) * math.cos(D) - np.cos(dec) * math.sin(D) * np.cos(ra - A)), b
def equator(l, b): dec = np.arcsin(np.clip(np.sin(b) * math.sin(D) + np.cos(b) * math.cos(D) * np.cos(L0 - l), -1, 1)); return A + np.arctan2(np.cos(b) * np.sin(L0 - l), np.sin(b) * math.cos(D) - np.cos(b) * math.sin(D) * np.cos(L0 - l)), dec
LAT, LST = math.radians(-32), 17.4 / 24 * 2 * math.pi   # over against Jerusalem
MOUNT = math.atan2(-200, 400); SOUTH = MOUNT - math.radians(8); s = np.array([math.cos(SOUTH), 0, math.sin(SOUTH)]); e = np.array([math.sin(SOUTH), 0, -math.cos(SOUTH)])   # facing south, east is on the left hand
def sky(ra, dec):
    h = LST - ra; E = -np.cos(dec) * np.sin(h); N = np.sin(dec) * math.cos(LAT) - np.cos(dec) * math.sin(LAT) * np.cos(h); U = np.sin(dec) * math.sin(LAT) + np.cos(dec) * math.cos(LAT) * np.cos(h); return E[..., None] * e - N[..., None] * s + U[..., None] * np.array([0, 1., 0])
def back(d):
    E, N, U = d @ e, -(d @ s), d[..., 1]; dec = np.arcsin(np.clip(N * math.cos(LAT) + U * math.sin(LAT), -1, 1)); h = np.arctan2(-E, U * math.cos(LAT) - N * math.sin(LAT)); return LST - h, dec
def px(ra, dec): l, b = galaxy(ra, dec); return ((.5 - l / 2 / math.pi) % 1) * W - .5, (.5 - b / math.pi) * H - .5
for name, ra, dec in (('Sirius', 6.752, -16.72), ('Acrux', 12.443, -63.1), ('Canopus', 6.4, -52.7), ('Antares', 16.49, -26.43)):
    x, y = px(ra / 12 * math.pi, math.radians(dec)); q = lum[int(y) - 30:int(y) + 31, int(x) - 30:int(x) + 31]; j = np.unravel_index(q.argmax(), q.shape); print(name, 'off by', j[1] - 30, j[0] - 30); print(name, 'there' if q.max() > np.percentile(lum, 99.99) else 'MISSING', q.max(), sky(np.array(ra / 12 * math.pi), np.array(math.radians(dec))).round(2))
soft = np.stack([median_filter(a[::2, ::2, k], 21, mode='wrap') for k in range(3)], -1); full = lambda q: np.repeat(np.repeat(q, 2, 0), 2, 1); over = np.maximum(lum - full(soft @ np.array([.3, .6, .1], 'f4'))[:H, :W], 0)
top = (over == maximum_filter(over, 9)) & (over > np.percentile(over, 98)); y, x = np.nonzero(top); keep = (y > 200) & (y < H - 200); y, x = y[keep], x[keep]
# How much light each star has in all, not only at its middle.
box = uniform_filter(over, 9) * 81; b = (.5 - (y + .5) / H) * math.pi; flux = box[y, x] * np.cos(b); d = sky(*equator((.5 - (x + .5) / W) * 2 * math.pi, b)); up = d[:, 1] > -.03; d, flux, x, y = d[up], flux[up], x[up], y[up]; i = np.argsort(-flux)
# In a photograph the Milky Way would have them all: the brightest anywhere, and of the lesser ones no patch of sky more than its share.
patch = np.floor((d[:, 1] + 1) * 9).astype(int) * 100 + np.floor((np.arctan2(d[:, 2], d[:, 0]) / math.pi + 1) * 18).astype(int); had = {}; kept = []
for k in i:
    n = had[patch[k]] = had.get(patch[k], 0) + 1
    if n <= (16 + 10 * (soft[y[k] // 2, x[k] // 2].mean() > .02)): kept.append(k)
i = np.array(kept[:5200]);
d, flux, x, y = d[i], flux[i], x[i], y[i]
col = np.stack([uniform_filter(np.maximum(a[..., k] - full(soft[..., k])[:H, :W], 0), 9)[y, x] for k in range(3)], 1); col /= col.max(1, keepdims=True); mag = np.log(flux / flux[-1]) / np.log(flux[0] / flux[-1])
out = np.concatenate([(d * 32000).round().astype('<i2').view('u1').reshape(-1, 6), (np.c_[col, mag] * 255).round().clip(0, 255).astype('u1')], 1); open(sys.argv[2] + '/stars.bin', 'wb').write(out.tobytes()); print('stars', len(d), 'flux', flux[0], flux[-1])
# The upper half of the sphere, laid out by bearing and height.
w, h = 2048, 512; az, el = np.meshgrid((np.arange(w) + .5) / w * 2 * math.pi, (1 - (np.arange(h) + .5) / h) * math.pi / 2); r, dd = back(np.stack([np.cos(el) * np.cos(az), np.sin(el), np.cos(el) * np.sin(az)], -1)); X, Y = px(r, dd); m = np.stack([map_coordinates(soft[..., k], [Y / 2, X / 2], order=1, mode='wrap') for k in range(3)], -1)
m = m / np.percentile(m, 99.7); Image.fromarray(((m.clip(0, 1) ** .48) * 255 + .5).astype('u1')).save(sys.argv[2] + '/milky.webp', quality=88, method=6)
