"""python3 coat.py <dir with the arrays of body/<suit>-bare2.glb> <levels> : the skirts of Dante's leather coat: four panels, slit in front, behind and at both sides, that hang from under its short edge at the hips."""
import sys, numpy as np, drape as D, hood as H, look as V
LONG, HEM = .39, 1.34                        # how long; how much wider at the hem than at the top
TOP = .915; C0 = np.array([0, 0, .02])
# How far out his hips are, by twelfths of a turn from the front; the panels hang just inside that.
RING = np.array([.181, .191, .207, .210, .192, .155, .133, .152, .184, .205, .204, .198]) - .010
def ring(a): return np.interp(a % 360, np.arange(13) * 30, np.r_[RING, RING[0]])
PANELS = [('front-left', -92, -6), ('front-right', 6, 92), ('back-right', 88, 177), ('back-left', 183, 272)]   # degrees from the front, over his right (+x)
class Panel:
    def __init__(s, name, a, b, i):
        s.name, s.a, s.b, s.i = name, a, b, i; p = s.top(np.linspace(0, 1, 60)); s.wide = np.linalg.norm(np.diff(p, axis=0), axis=1).sum(); s.al = s.wide * (HEM - 1) / LONG; s.r0 = s.wide / s.al
    def top(s, u): a = s.a + (s.b - s.a) * u; r = ring(a); t = np.radians(a); lift = .010 if s.i < 2 else .0; return np.stack([(r + lift * .5) * np.sin(t), np.full_like(t, TOP), C0[2] - (r + lift * .5) * np.cos(t)], -1)
    def flat(s, v, u): r, a = s.r0 + v * LONG, (u - .5) * s.al; return np.stack([r * np.sin(a), -r * np.cos(a)], -1)
    def measure(s, v0, u0, v1, u1): return np.linalg.norm(s.flat(v0, u0) - s.flat(v1, u1), axis=-1)
    def start(s, R, C): v, u = np.mgrid[0:R, 0:C]; v, u = v / (R - 1), u / (C - 1); p = s.top(u); q = p - C0; k = 1 + .30 * v; return np.stack([q[..., 0] * k, p[..., 1] - v * LONG * .985, C0[2] + q[..., 2] * k], -1)
    def pins(s, v, u): return s.top(u), np.where(v < 1e-6, 1., 0.)
def solid(v, f):
    legs = f[(v[f][:, :, 1] < .885).all(1)]; return D.Solid(v, legs, (-.42, .30, -.40), (.42, 1.0, .42), h=.005, shut=.012, more=[((-.05, .93, .02), (.05, .93, .02), .115), ((-.098, .86, .024), (-.098, .5, .024), .06), ((.098, .86, .024), (.098, .5, .024), .06)])
if __name__ == '__main__':
    S, levels = sys.argv[1], int(sys.argv[2]); b, c, v, f, A = H.body(S); s = solid(v, f); done = []
    for i, q in enumerate(PANELS):   # leather: thicker than wool, and it minds being bent
        p = Panel(*q, i); g = H.hung(S, f'coat{i}', levels, p.start(25, 21), lambda x, k: D.Cloth(x, p.measure, (LONG, .4), pins=p.pins, bend=(5e-8 / 1.6 ** k,) * 2), s, [300, 120, 80, 50], [6, 8, 10, 12]); done.append((g.x.reshape(-1, 3), g.faces()))
    n = len(v); W, F = [v], [f]
    for x, k in done: F.append(k + n); W.append(x); n += len(x)
    W, F = np.concatenate(W), np.concatenate(F); col = np.concatenate([c, np.tile([.20, .10, .05], (n - len(v), 1))]); V.row([V.look(W, F, col, y, (0, .72, 0), 1.0, 700, 900) for y in (0, 45, 90, 180)]).save(f'{S}/coat.png')
