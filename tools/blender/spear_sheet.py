"""python3 tools/blender/spear_sheet.py out.jpg <take.npz>[:from:to] ... [--n 10] [--view 75]   strips of a take on Dante's own body with the spear in his fist, as the game holds it. Seconds are the clip's."""
import sys, os, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *; from clips import convert; from joints import right
from PIL import Image, ImageDraw
a = sys.argv[1:]; opt = {a[i][2:]: a[i + 1] for i in range(len(a)) if a[i].startswith('--')}; f = [x for i, x in enumerate(a) if not x.startswith('--') and not (i and a[i - 1].startswith('--'))]
n, W, H = int(opt.get('n', 10)), 330, 230; reset(W, H); b = Body(ROOT + '/public/assets/body/hero.glb'); o = dress(b); floor(); V = [float(x) for x in opt.get('view', '75').split(',')]; S = Image.new('RGB', (W * n, H * (len(f) - 1) * len(V))); D = ImageDraw.Draw(S); tmp = f'/tmp/sheet{os.getpid()}.jpg'
k = np.arange(8) / 8 * 2 * np.pi; ring = lambda r, z: np.stack([r * np.cos(k), r * np.sin(k), 0 * k + z], 1); pole = np.concatenate([ring(.017, .95), ring(.017, -1.2), ring(.05, -1.3), ring(.002, -1.6)]); F = [[i * 8 + j, i * 8 + (j + 1) % 8, i * 8 + 8 + (j + 1) % 8, i * 8 + 8 + j] for i in range(3) for j in range(8)]; sp = mesh('spear', pole, F, material('ash', (.75, .45, .1))); j = b.at['RightHand']
for r, t in enumerate(f[1:]):
    t, *q = t.split(':'); rot, root, hips, feet = convert(t, *(map(float, q) if q else (0, 1e9)), grip=('Right', 'Left')); rot = right(rot); m = len(root)
    for i in range(n):
        x = round(i * (m - 1) / (n - 1)); P, R = b.fk({c: y[x] for c, y in rot.items()}, root[x], hips[x]); move(o, b.skin(P, R)); G = R[j] @ b.steel; move(sp, pole @ G.T + P[j] + R[j] @ b.grip); c = root[x] + [0, 1.05, -.3]
        for v, az in enumerate(V): az = np.radians(az); lens(c + np.array([np.sin(az) * 5, .3, -np.cos(az) * 5]), c, 36); shoot(tmp); y = (r * len(V) + v) * H; S.paste(Image.open(tmp), (i * W, y)); D.text((i * W + 4, y + 4), f'{os.path.basename(t)[:-4]} {x / 30 + (float(q[0]) if q else 0):.2f}', fill='white')
S.save(f[0], quality=85)
