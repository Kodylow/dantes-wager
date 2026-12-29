"""python3 tools/blender/poses.py out.jpg <module:clip> <any take.npz> [--views 35,-60]   the key poses alone, on Dante, to be judged as drawings before anything moves."""
import sys, os, importlib, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *; from pose import Man, bones; from clips import convert; from PIL import Image, ImageDraw
a = sys.argv[1:]; V = [float(x) for x in (a[a.index('--views') + 1] if '--views' in a else '35,-60').split(',')]; x, _, y = a[1].partition(':'); K = importlib.import_module(x).CLIPS[y].keys; man = Man(bones(a[2])); W, H, N = 210, 250, 10; reset(W, H); b = Body(ROOT + '/public/assets/body/hero.glb'); o = dress(b); floor(); rows = -(-len(K) // N); S = Image.new('RGB', (W * N, H * rows * len(V))); D = ImageDraw.Draw(S); tmp = f'/tmp/poses{os.getpid()}.jpg'; t = f'/tmp/poses{os.getpid()}.npz'; G = []; X = []
for _, p in K: P, R = man.pose(p); X.append(P); G.append(R); man.short > .03 and print(_, 'short', round(man.short, 2))
np.savez(t, pos=np.array(X), rot=np.array(G), contact=np.zeros((len(K), 4), bool)); X = np.array(X)
import clips
for i, (s, p) in enumerate(K):
    d = np.load(t); np.savez(t + '.one.npz', pos=d['pos'][i:i + 1].repeat(3, 0), rot=d['rot'][i:i + 1].repeat(3, 0), contact=np.zeros((3, 4), bool)); rot, root, hips, _ = convert(t + '.one.npz', grip=('Right', 'Left')); hips = hips[0]; P, R = b.fk({j: x[0] for j, x in rot.items()}, (0, 0, 0), hips); move(o, b.skin(P, R))
    for v, az in enumerate(V):
        z = np.radians(az); y = max(.95, P[b.at['Hips']][1]); lens((np.sin(z) * 4, y + .4, -np.cos(z) * 4), (0, y, 0), 38); shoot(tmp); q = (i % N * W, (i // N + v * rows) * H); S.paste(Image.open(tmp), q); D.text((q[0] + 4, q[1] + 4), f'{s:.2f}', fill='white')
S.save(a[0], quality=88)
