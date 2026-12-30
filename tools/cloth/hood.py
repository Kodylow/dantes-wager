"""python3 hood.py <dir with the body's arrays> <levels> : Dante's hood and the mantle it is one with, cut as a tailor cuts it: two flat halves, sewn up the back of the head, open in front, and caught on the two studs of his breastplate."""
import sys, os, numpy as np, drape as D, look as V
from scipy.interpolate import CubicSpline
ease = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
VM = .375                                    # the row of the neck
NECK, RIM, TOP = .27, .412, .05   # half round the neck; the edge about his face; what is left at the peak
COWL = bool(os.environ.get('COWL'))          # a hood cut short at the root of the neck, for armour whose shoulders are to be seen
LONG, WIDE = (.160, .66) if COWL else (.30, .98)   # the mantle: how long, and half round its hem
def curve(pts):
    p = np.array(pts, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; return CubicSpline(s / s[-1], p)
FRONT = curve([(0, 0), (.005, .14), (.005, .28), (.03, RIM)]); BACK = curve([(NECK, 0), (.288, .115), (.288, .23), (.236, .335), (.14, .410), (.03 + TOP, RIM)])
def flat(v, u, mantle):
    """Where a point of one half lies on the cutting table. h: 0 at the front edge, 1 at the seam."""
    h = 1 - np.abs(2 * u - 1); t = np.clip((v - VM) / (1 - VM), 0, 1); a, b = FRONT(t), BACK(t); hood = a + (b - a) * h[..., None]
    q = (1 - np.clip(v / VM, 0, 1)) * (.70 + .30 * ease(h, .0, .30)); al = (WIDE - NECK) / LONG; r = NECK / al + q * LONG; th = h * al; cape = np.stack([r * np.sin(th), -r * np.cos(th)], -1); return np.where(mantle[..., None], cape, hood)
def measure(v0, u0, v1, u1): m = (v0 + v1) / 2 < VM; return np.linalg.norm(flat(v0, u0, m) - flat(v1, u1, m), axis=-1)
def sewn(R, C): I = np.arange(R * C).reshape(R, C); k = np.minimum(np.arange(C), C - 1 - np.arange(C)); I[-1] = I[-1, k]; return I   # the last row closes on itself
# --- on him: metres, he faces -Z -----------------------------------------------
STUD = (.088, 1.392, -.115)
EDGE = curve([(.170, 1.275, -.150), (.125, 1.345, -.140), (.094, 1.405, -.118), (.092, 1.455, -.075), (.105, 1.52, -.070), (.112, 1.60, -.078), (.103, 1.69, -.100), (.066, 1.775, -.128), (.0, 1.828, -.150)])   # the free edge from the mantle's corner to the peak
def start(R, C):
    v, u = np.mgrid[0:R, 0:C]; v, u = v / (R - 1), u / (C - 1) * 2 - 1; t = np.clip((v - VM) / (1 - VM), 0, 1); q = 1 - np.clip(v / VM, 0, 1); a = u * np.pi * .80   # 0 at his back
    y = 1.47 + .40 * t; r = .125 + .055 * np.sin(np.clip(t, 0, 1) * np.pi * .75); x = r * np.sin(a); z = .035 + (r + .03) * np.cos(a); p = np.stack([x, y, z], -1); c = np.array([0, 1.87, -.02]); k = ease(t, .62, 1)[..., None]; p = p * (1 - k) + (c + (p - c) * [.12, .3, .5]) * k
    R_ = .125 + q * (.34 - .125) * 1.05 * LONG / .30; m = np.stack([R_ * np.sin(a) * 1.05, 1.47 - .02 * q + .06 * np.sin(q * np.pi), .035 + (R_ * .85 + .03) * np.cos(a)], -1); return np.where((v < VM)[..., None], m, p)
def pins(v, u):
    """The free edge is drawn towards where the tailor and his own hand have set it, and caught fast at the studs."""
    s = np.where(u < .5, -1, 1); at = np.interp(v, [0, VM * .55, VM, 1], [.13 if COWL else 0, .25 if COWL else .22, .36, 1]); t = EDGE(at); t[..., 0] *= s; e = np.minimum(u, 1 - u); k = np.where(v > VM * .5, .05, 0) * np.exp(-(e / .012) ** 2); fast = np.exp(-(e / .02) ** 2) * np.exp(-((v - VM * .55) / .03) ** 2); return t, np.clip(np.maximum(k, fast * .5), 0, .9)
def body(S, name='hawk-raw', arms=52):
    b = V.body(S, name); c = V.tint(S, b, name); red = (c[:, 0] > 2.6 * c[:, 1]) & (c[:, 0] > .02) & (b['v'][:, 1] > 1.25) & (np.abs(b['v'][:, 0]) < .33) & ~((b['uv'][:, 0] < .5) & (b['uv'][:, 1] > .5)); cape = (b['uv'][:, 0] > .5) & (b['uv'][:, 0] < .75) & (b['uv'][:, 1] > .5); gone = red | cape
    turn = {'LeftArm': D.about((0, 0, 1), arms), 'RightArm': D.about((0, 0, 1), -arms)}; v, A = D.posed(b, turn); f = b['f'][~gone[b['f']].any(1)]; return b, c, v.astype(np.float32), f, A
def under(S, v, f, cloak=False):
    """What the bare body lacks: the head, from the face's own file, and for the mantle the top of the cloak, which it must lie over."""
    if os.path.exists(f'{S}/head.npz'): h = np.load(f'{S}/head.npz'); f = np.concatenate([f, h['f'] + len(v)]); v = np.concatenate([v, h['v']]).astype(np.float32)
    k = next((k for k in ('cloak-3', 'cloak-2', 'cloak-1', 'cloak-0') if os.path.exists(f'{S}/{k}.npz')), None)
    if cloak and k: x = np.load(f'{S}/{k}.npz')['x']; x = x[:int(len(x) * .36)]; R, C = x.shape[:2]; q = np.arange(R * C).reshape(R, C); a, b_, c, d = q[:-1, :-1].ravel(), q[:-1, 1:].ravel(), q[1:, 1:].ravel(), q[1:, :-1].ravel(); f = np.concatenate([f, np.stack([a, b_, c], 1) + len(v), np.stack([a, c, d], 1) + len(v)]); v = np.concatenate([v, x.reshape(-1, 3)]).astype(np.float32)
    return v, f.astype(np.int32)
def solid(v, f): return D.Solid(v, f, (-.62, .85, -.36), (.62, 1.90, .42), more=[((0, 1.38, .045), (0, 1.60, .02), .068), ((-.15, 1.405, .04), (.15, 1.405, .04), .058), ((0, 1.62, .03), (0, 1.69, .02), .092)])
def show(S, name, b, c, v, f, g, at, tall, yaws=(0, 50, 180)):
    F = g.faces(); n = len(v); W, fc = np.concatenate([v, g.x.reshape(-1, 3)]), np.concatenate([f, F + n]); col = np.concatenate([c, np.tile([.35, .02, .02], (g.x.size // 3, 1))]); V.row([V.look(W, fc, col, y, at, tall, 800, 900) for y in yaws]).save(f'{S}/{name}.png')
def hung(S, name, levels, x, make, s, steps, sub):
    for i in range(levels):
        g = make(x, i); print(name, 'level', i, g.shape, 'gap', round(g.gap * 1000, 1), 'mm', flush=True); g.hang(s, steps=steps[i], sub=sub[i], its=[8, 16, 40, 90][i], thick=.005, say='  '); np.savez(f'{S}/{name}-{i}.npz', x=g.x.astype(np.float32)); x = g.finer() if i < levels - 1 else None
    return g
if __name__ == '__main__':
    S, levels = sys.argv[1], int(sys.argv[2]); b, c, v, f, A = body(S); s = solid(*under(S, v, f, True)); g = hung(S, 'hood', levels, start(41, 113), lambda x, i: D.Cloth(x, measure, (.75, 1.4), ids=sewn, pins=pins, bend=(6e-6 / 1.6 ** i,) * 2), s, [420, 160, 100, 60], [6, 8, 10, 12]); show(S, 'hood', b, c, v, f, g, (0, 1.52, 0), .75)
