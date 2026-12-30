"""python3 tools/blender/hunt.py out.jpg <hero: keys module or take.npz> <foe: keys module of prey.py> [--at 0.5,1.0] [--view 90,150] [--mid 1.2] [--far 6] [--w 380]
Dante and a beast in one room, as pair.py shows two men. View 90 is from his right."""
import sys, os, importlib, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *; from clips import convert, Y, HIP; from PIL import Image, ImageDraw; import prey
def main(a):
    o = {a[i][2:]: a[i + 1] for i in range(len(a)) if a[i].startswith('--')}; f = [x for i, x in enumerate(a) if not x.startswith('--') and not a[i - 1].startswith('--')]; W, H, C = int(o.get('w', 380)), int(o.get('h', 270)), int(o.get('cols', 5)); reset(W, H)
    if f[1].endswith('.npz'): S = np.arange(len(np.load(f[1])['pos'])) / 30, f[1]
    else:
        from pose import Man, bones; K = importlib.import_module(f[1]).KEYS; man = Man(bones(o['take'])); X = [man.pose(p) for _, p in K]; t = f'/tmp/hunt{os.getpid()}.npz'; np.savez(t, pos=np.array([x[0] for x in X]), rot=np.array([x[1] for x in X]), contact=np.zeros((len(K), 4), bool)); S = np.array([k[0] for k in K]), t
    src = ROOT + '/public/assets/body/'; hero, dog = Body(src + 'hero.glb'), Body(src + 'hound.glb'); O = [dress(hero), dress(dog)]; floor(); R = convert(S[1], grip=('Right', 'Left')); way = np.load(S[1])['pos'][:, 0] @ Y / HIP; b, m, ts, F = prey.of(f[2].removesuffix('_foe'), src + 'hound.glb'); g = next(n for n in hero.g.j['nodes'] if n.get('name') == 'RightGrip'); q0 = quat(g['rotation']) if 'rotation' in g else np.eye(3)
    steel = material('steel', (.8, .85, .95), .3, 1.); sw = mesh('sword', [(x, y, z) for x in (-.03, .03) for y in (-.012, .012) for z in (.12, -.88)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], steel, smooth=False); base = np.array([(x, y, z) for x in (-.03, .03) for y in (-.012, .012) for z in (.12, -.88)])
    T = [float(x) for x in o['at'].split(',')] if 'at' in o else [float(x) for x in S[0]] if len(S[0]) < 40 else list(np.linspace(0, S[0][-1], 20)); V = [float(x) for x in o.get('view', '90').split(',')]; rows = -(-len(T) // C); I = Image.new('RGB', (C * W, rows * H * len(V))); D = ImageDraw.Draw(I); tmp = f'/tmp/hunt{os.getpid()}.jpg'
    for n, t in enumerate(T):
        i = int(np.abs(S[0] - t).argmin()); P, G = hero.fk({j: x[i] for j, x in R[0].items()}, (0, 0, 0), way[i]); move(O[0], hero.skin(P, G)); h = hero.at['RightHand']; move(sw, P[h] + (G[h] @ (hero.grip + (q0 @ base.T).T).T).T)
        k = int(np.abs(ts - t).argmin()); Rw, Pw, sh = F[k]; L = {j: ((Rw[dog.joint[dog.par[x]]].inv() * Rw[j]) if dog.par[x] >= 0 and dog.joint[dog.par[x]] in Rw else Rw[j]).as_matrix() for j, x in dog.at.items() if j in Rw}; P, G = dog.fk(L, (0, 0, 0), Pw['Hips'] / dog.hip); v = dog.skin(P, G) * prey.SIZE; move(O[1], v * [-1, 1, -1] - [0, 0, m.GAP])
        c = np.array([0, float(o.get('high', .9)), -float(o.get('mid', 1.2))]); 
        for j, az in enumerate(V): q = np.radians(az); r = float(o.get('far', 6)); lens(c + np.array([np.sin(q) * r, float(o.get('up', .3)), -np.cos(q) * r]), c, 36); shoot(tmp); p = (n % C * W, (n // C + j * rows) * H); I.paste(Image.open(tmp), p); D.text((p[0] + 4, p[1] + 4), f'{t:.2f}  short {sh:.2f}', fill=(255, 220, 120))
    I.save(f[0], quality=88)
main(sys.argv[1:])
