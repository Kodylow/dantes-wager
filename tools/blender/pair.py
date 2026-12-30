"""python3 tools/blender/pair.py out.jpg <hero: keys module or take.npz> <foe: the same> --foe brute --gap 1.9 [--n 12] [--view 90,150] [--at 0.5,1.0] [--from 0] [--mid 1.0: how far before him the picture is centred]
Two bodies in one room, Dante at the start of his way and the foe `gap` metres before him, facing him: key poses or takes, to be judged as one performance. The sword is drawn in Dante's hand.
`LIFT = [(second, metres), ...]` carries both off the ground, and the lens with them. A module may have a round stone, `R` and `STONE = [(second, right, up, forward), ...]` on the stage.
Key modules are looked at only at their own seconds, and only where both have some pose near by; between keys the nearest is shown."""
import sys, os, importlib, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *; from clips import convert, Y, HIP; from PIL import Image, ImageDraw
def load(src, any_):
    """(seconds, take) whichever way it was given."""
    if src.endswith('.npz'): n = len(np.load(src)['pos']); return np.arange(n) / 30, src
    from pose import Man, bones; K = importlib.import_module(src).KEYS; man = Man(bones(any_)); X = [man.pose(p) for _, p in K]; t = f'/tmp/pair{os.getpid()}{src}.npz'; np.savez(t, pos=np.array([x[0] for x in X]), rot=np.array([x[1] for x in X]), contact=np.zeros((len(K), 4), bool)); return np.array([k[0] for k in K]), t
def main(a):
    o = {a[i][2:]: a[i + 1] for i in range(len(a)) if a[i].startswith('--')}; f = [x for i, x in enumerate(a) if not x.startswith('--') and not a[i - 1].startswith('--')]; W, H, C = int(o.get('w', 300)), int(o.get('h', 280)), int(o.get('cols', 6)); gap = float(o.get('gap', 1.9))
    reset(W, H); S = [load(x, o.get('take', '')) for x in f[1:3]]; B = [Body(ROOT + f'/public/assets/body/{n}.glb') for n in ('hero', o.get('foe', 'umbra'))]; O = [dress(b) for b in B]; floor(); R = [convert(s[1], grip=('Right', 'Left') if i == 0 else ()) for i, s in enumerate(S)]
    way = [np.load(s[1])['pos'][:, 0] @ Y / HIP for s in S]; g = next(n for n in B[0].g.j['nodes'] if n.get('name') == 'RightGrip'); turn = quat(g['rotation']) if 'rotation' in g else np.eye(3)
    steel = material('steel', (.8, .85, .95), .3, 1.); sw = mesh('sword', [(x, y, z) for x in (-.03, .03) for y in (-.012, .012) for z in (.12, -.88)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], steel, smooth=False); base = np.array([(x, y, z) for x in (-.03, .03) for y in (-.012, .012) for z in (.12, -.88)])
    ball = next((m for m in (sys.modules.get(x) for x in f[1:3]) if hasattr(m, 'STONE')), None)
    if ball: a_ = np.linspace(0, np.pi, 13); c_ = np.linspace(0, 2 * np.pi, 25)[:-1]; V0 = np.array([(np.sin(p) * np.cos(q), np.cos(p), np.sin(p) * np.sin(q)) for p in a_ for q in c_]) * ball.R; so = mesh('stone', V0, [(i * 24 + j, i * 24 + (j + 1) % 24, i * 24 + 24 + (j + 1) % 24, i * 24 + 24 + j) for i in range(12) for j in range(24)], material('rock', (.35, .3, .25), .9, 0.))
    T = [float(x) for x in o['at'].split(',')] if 'at' in o else (sorted({round(float(x), 2) for x in S[0][0]}) if len(S[0][0]) < 40 else np.linspace(float(o.get('from', 0)), S[0][0][-1], int(o.get('n', 12)))); V = [float(x) for x in o.get('view', '90').split(',')]; rows = -(-len(T) // C); I = Image.new('RGB', (W * C, H * rows * len(V))); D = ImageDraw.Draw(I); tmp = f'/tmp/pair{os.getpid()}.jpg'
    up = next((m.LIFT for m in (sys.modules.get(x) for x in f[1:3]) if hasattr(m, 'LIFT')), None); high = lambda t: np.interp(t, [k[0] for k in up], [k[1] for k in up]) if up else 0
    for n, t in enumerate(T):
        for w in (0, 1):
            i = int(np.abs(S[w][0] - t).argmin()); rot = R[w][0]; P, G = B[w].fk({j: x[i] for j, x in rot.items()}, (0, 0, 0), way[w][i]); v = B[w].skin(P, G)
            if w == 0: h = B[0].at['RightHand']; move(sw, P[h] + (G[h] @ (B[0].grip + (turn @ base.T).T).T).T + [0, high(t), 0])
            else: v = v * [-1, 1, -1] - [0, 0, gap]
            move(O[w], v + [0, high(t), 0])
        if ball: from scipy.interpolate import PchipInterpolator as I_; q = I_([k[0] for k in ball.STONE], np.array([k[1:] for k in ball.STONE], float))(t); move(so, V0 + [q[0], q[1], -q[2]])
        for j, az in enumerate(V): q = np.radians(az); c = np.array([0, 1.15 + high(t), -float(o.get('mid', gap * .55))]); lens(c + np.array([np.sin(q) * 5.2, .5, -np.cos(q) * 5.2]), c, 40); shoot(tmp); p = (n % C * W, (n // C + j * rows) * H); I.paste(Image.open(tmp), p); D.text((p[0] + 4, p[1] + 4), f'{t:.2f}', fill='white')
    I.save(f[0], quality=88)
main(sys.argv[1:])
