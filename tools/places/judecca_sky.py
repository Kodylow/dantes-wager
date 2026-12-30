"""The sky over the island of Purgatory as he comes out to see "the stars" (34.139): the true southern one, some while before dawn at Easter, with the Fishes rising (Purgatorio 1.19-21) and the four stars (1.23) up over the sea.

  python3 -I tools/places/judecca_sky.py starmap_2020_8k.exr OUT_DIR

From NASA's Deep Star Maps 2020 (Scientific Visualization Studio, public domain). Writes stars.bin, the brightest few thousand as places on the sphere with colour and strength, and milky.webp, all the light between them, both turned to where he stands."""
import sys, math, numpy as np, bpy
from PIL import Image
from scipy.ndimage import maximum_filter, median_filter, map_coordinates, gaussian_filter
im = bpy.data.images.load(sys.argv[1]); im.colorspace_settings.name = 'Non-Color'; W, H = im.size; a = np.empty(W * H * 4, 'f4'); im.pixels.foreach_get(a); a = a.reshape(H, W, 4)[::-1, :, :3]; lum = a @ [.3, .6, .1]
LAT, LST = math.radians(-32), 17.4 / 24 * 2 * math.pi   # over against Jerusalem
MOUNT = math.atan2(-200, 400); SOUTH = MOUNT - math.radians(8); s = np.array([math.cos(SOUTH), 0, math.sin(SOUTH)]); e = np.array([math.sin(SOUTH), 0, -math.cos(SOUTH)])   # facing south, east is on the left hand
def sky(ra, dec):
    h = LST - ra; E = -np.cos(dec) * np.sin(h); N = np.sin(dec) * math.cos(LAT) - np.cos(dec) * math.sin(LAT) * np.cos(h); U = np.sin(dec) * math.sin(LAT) + np.cos(dec) * math.cos(LAT) * np.cos(h); return E[..., None] * e - N[..., None] * s + U[..., None] * np.array([0, 1., 0])
def back(d):
    E, N, U = d @ e, -(d @ s), d[..., 1]; dec = np.arcsin(np.clip(N * math.cos(LAT) + U * math.sin(LAT), -1, 1)); h = np.arctan2(-E, U * math.cos(LAT) - N * math.sin(LAT)); return LST - h, dec
px = lambda ra, dec: (((.5 - ra / 2 / math.pi) % 1) * W - .5, (.5 - dec / math.pi) * H - .5)
for name, ra, dec in (('Sirius', 6.752, -16.72), ('Acrux', 12.443, -63.1), ('Canopus', 6.4, -52.7), ('Antares', 16.49, -26.43)):
    x, y = px(ra / 12 * math.pi, math.radians(dec)); q = lum[int(y) - 6:int(y) + 7, int(x) - 6:int(x) + 7]; print(name, 'there' if q.max() > np.percentile(lum, 99.99) else 'MISSING', q.max(), sky(np.array(ra / 12 * math.pi), np.array(math.radians(dec))).round(2))
soft = np.stack([median_filter(a[::2, ::2, k], 15, mode='wrap') for k in range(3)], -1); full = lambda q: np.repeat(np.repeat(q, 2, 0), 2, 1); over = np.maximum(lum - full(soft @ [.3, .6, .1]), 0)
top = (over == maximum_filter(over, 7)) & (over > np.percentile(over, 99.6)); y, x = np.nonzero(top); keep = (y > 200) & (y < H - 200); y, x = y[keep], x[keep]
# How much light each star has in all, not only at its middle.
from scipy.ndimage import uniform_filter
box = uniform_filter(over, 5) * 25; dec = (.5 - (y + .5) / H) * math.pi; flux = box[y, x] * np.cos(dec); ra = (.5 - (x + .5) / W) * 2 * math.pi; d = sky(ra, dec); up = d[:, 1] > -.03; d, flux, x, y = d[up], flux[up], x[up], y[up]; i = np.argsort(-flux)[:5200]; d, flux, x, y = d[i], flux[i], x[i], y[i]
col = np.stack([uniform_filter(np.maximum(a[..., k] - full(soft[..., k]), 0), 5)[y, x] for k in range(3)], 1); col /= col.max(1, keepdims=True); mag = np.log(flux / flux[-1]) / np.log(flux[0] / flux[-1])
out = np.concatenate([(d * 32000).round().astype('<i2').view('u1').reshape(-1, 6), (np.c_[col, mag] * 255).round().clip(0, 255).astype('u1')], 1); open(sys.argv[2] + '/stars.bin', 'wb').write(out.tobytes()); print('stars', len(d), 'flux', flux[0], flux[-1])
# The upper half of the sphere, laid out by bearing and height.
w, h = 2048, 512; az, el = np.meshgrid((np.arange(w) + .5) / w * 2 * math.pi, (1 - (np.arange(h) + .5) / h) * math.pi / 2); r, dd = back(np.stack([np.cos(el) * np.cos(az), np.sin(el), np.cos(el) * np.sin(az)], -1)); X, Y = px(r, dd); m = np.stack([map_coordinates(soft[..., k], [Y / 2, X / 2], order=1, mode='wrap') for k in range(3)], -1)
m = m / np.percentile(m, 99.7); Image.fromarray(((m.clip(0, 1) ** .6) * 255 + .5).astype('u1')).save(sys.argv[2] + '/milky.webp', quality=88, method=6)
