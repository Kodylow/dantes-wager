"""python3 tools/blender/sheet.py out.jpg <take.npz> [more takes] [--n 10] [--view 35] [--from s] [--to s]   a strip of pictures of each take, on Dante's own body."""
import sys, os, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *; from clips import convert
from PIL import Image, ImageDraw
def main(a):
    opt = {}; f = []; i = 0
    while i < len(a):
        if a[i].startswith('--'): opt[a[i][2:]] = a[i + 1]; i += 2
        else: f.append(a[i]); i += 1
    out, takes = f[0], f[1:]; n = int(opt.get('n', 10)); W, H = int(opt.get('w', 200)), int(opt.get('h', 230)); reset(W, H); b = Body(ROOT + '/public/assets/body/hero.glb'); o = dress(b); floor(); az = np.radians(float(opt.get('view', 35))); S = Image.new('RGB', (W * n, H * len(takes))); D = ImageDraw.Draw(S); tmp = f'/tmp/sheet{os.getpid()}.jpg'
    for r, t in enumerate(takes):
        rot, root, hips, feet = convert(t, float(opt.get('from', 0)), float(opt.get('to', 1e9)), grip=('Right', 'Left')); m = len(root)
        for k in range(n):
            i = round(k * (m - 1) / (n - 1)); P, R = b.fk({j: x[i] for j, x in rot.items()}, root[i], hips[i]); move(o, b.skin(P, R)); c = root[i] + [0, .95, 0]; lens(c + np.array([np.sin(az) * 4, .5, -np.cos(az) * 4]), c, 36); shoot(tmp); S.paste(Image.open(tmp), (k * W, r * H)); D.text((k * W + 4, r * H + 4), f'{os.path.basename(t)[:-4]} {i / 30:.2f}' if k == 0 else f'{i / 30:.2f}', fill='white')
    S.save(out, quality=88); print(out)
main(sys.argv[1:])
