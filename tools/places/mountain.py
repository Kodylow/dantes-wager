"""The hill at the end of the Dark Wood, from the measured heights of a real one (Mitre Peak, Land Information New Zealand's 8 m survey, CC BY 3.0 NZ).

  python3 -I tools/places/mountain.py OUT_DIR [CACHE_DIR]

Writes mountain.bin (a grid of 16-bit heights) and mountain.webp: red is the light of a low sun with the
shadows it casts, green the open sky each place sees, blue how much bare rock shows."""
import math, os, struct, subprocess, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
OUT = sys.argv[1]; CACHE = sys.argv[2] if len(sys.argv) > 2 else '/tmp/mountain'; os.makedirs(CACHE, exist_ok=True)
Z, LAT, LON = 13, -44.6327, 167.856
n = 2 ** Z; X = int((LON + 180) / 360 * n); Y = int((1 - math.asinh(math.tan(math.radians(LAT))) / math.pi) / 2 * n); step = 156543.03 * math.cos(math.radians(LAT)) / n
sheet = np.zeros((1280, 1280))
for i in range(-2, 3):
    for j in range(-2, 3):
        f = f'{CACHE}/{X + i}_{Y + j}.png'
        if not os.path.exists(f): subprocess.run(['curl', '-sf', '-A', 'inferno-asset-fetch/1.0', '-o', f, f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{X + i}/{Y + j}.png'], check=True)
        a = np.asarray(Image.open(f).convert('RGB')).astype(float); sheet[(j + 2) * 256:(j + 3) * 256, (i + 2) * 256:(i + 3) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
cx, cy = ((LON + 180) / 360 * n - X + 2) * 256, ((1 - math.asinh(math.tan(math.radians(LAT))) / math.pi) / 2 * n - Y + 2) * 256; near = sheet[int(cy) - 50:int(cy) + 50, int(cx) - 50:int(cx) + 50]
py, px = np.unravel_index(near.argmax(), near.shape); py += int(cy) - 50; px += int(cx) - 50
# Our own frame: x to the right, z towards the eye, one unit about seven metres. Seen from the east, over the water.
TURN = math.radians(90); d, r = (math.sin(TURN), math.cos(TURN)), (math.cos(TURN), -math.sin(TURN)); M = 7.0
W, H = 1536, 768; x = np.linspace(-400, 400, W)[None, :]; z = np.linspace(-150, 330, H)[:, None]
u, v = px + (d[0] * z + r[0] * x) * M / step, py + (d[1] * z + r[1] * x) * M / step
h = map_coordinates(sheet, [v + 0 * x, u + 0 * z], order=3, mode='nearest')
h = np.maximum(h - 60, 0) / M  # The survey is ragged at the water's edge.
# One hill, as the poem has it: its neighbours sink away to either side.
far = np.hypot(np.maximum(np.abs(x) - 60, 0) / 300, np.maximum(-z - 20, 0) / 170); h = h * (0.16 + 0.84 * np.exp(-(far * 1.25) ** 2)) * 1.22
rng = np.random.default_rng(14)
cell = 800 / W; gz, gx = np.gradient(h, 480 / H, cell); steep = np.hypot(gx, gz)
crag = sum(gaussian_filter(rng.standard_normal(h.shape), s) * s * k for s, k in ((1.2, 2.2), (2.6, 2.6), (6, 3))); fine = h + crag * np.clip(steep - 0.5, 0, 1.2) * 0.9
gz, gx = np.gradient(fine, 480 / H, cell); N = np.stack([-gx, np.ones_like(gx), -gz], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True)
sun = np.array([-0.74, 0.44, 0.38]); sun /= np.linalg.norm(sun)
def ray(D, reach, count):
    """How far the ground rises above a ray that leaves in direction D."""
    J, I = np.mgrid[0:H, 0:W].astype(float); worst = np.full(h.shape, -9.)
    for t in np.geomspace(1.2, reach, count):
        q = map_coordinates(fine, [J + D[2] * t / (480 / H), I + D[0] * t / cell], order=1, mode='nearest'); worst = np.maximum(worst, (q - fine - D[1] * t) / t)
    return worst
lit = np.clip(N @ sun, 0, 1) * np.clip(1 - ray(sun, 260, 60) / 0.05, 0, 1)
sky = np.zeros_like(h)
for k in range(12):
    g = k / 12 * 2 * math.pi; e = np.arctan(np.maximum(ray((math.cos(g), 0, math.sin(g)), 120, 14), 0)); sky += (1 - np.sin(e)) / 12
sky *= 0.5 + 0.5 * N[..., 1]; rock = np.clip((np.hypot(gx, gz) - 0.55) * 1.3 + crag * 0.12, 0, 1)
Image.fromarray((np.stack([lit ** 0.7, sky, rock], -1).clip(0, 1) * 255).astype('u1')).save(f'{OUT}/mountain.webp', quality=90, method=6)
# The shape itself: closest together where the summit cuts the sky.
C, R = 176, 84; a = np.linspace(-1, 1, C); gx_ = 400 * (0.45 * a + 0.55 * a ** 3); b = np.linspace(0, 1, R); gz_ = -150 + 480 * b ** 1.35
g = map_coordinates(h, [np.repeat((gz_ + 150) / 480 * (H - 1), C), np.tile((gx_ + 400) / 800 * (W - 1), R)], order=1)
top = float(g.max()); open(f'{OUT}/mountain.bin', 'wb').write(struct.pack('<HHf', C, R, top) + (g / top * 65535).astype('<u2').tobytes()); print('height', top, 'triangles', (C - 1) * (R - 1) * 2)
