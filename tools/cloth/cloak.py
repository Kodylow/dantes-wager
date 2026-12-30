"""python3 cloak.py <dir> <levels> : Dante's cloak: a sector of a ring, as wool is cut for a cloak, gathered on a cord from shoulder to shoulder under the mantle. Its hem is three times as wide as the space it hangs in, so it must fold."""
import sys, numpy as np, drape as D, hood as H
LONG, CORD, HEM = 1.10, .78, 2.30
AL = (HEM - CORD) / LONG; R0 = CORD / AL
def flat(v, u): r, a = R0 + v * LONG, (u - .5) * AL; return np.stack([r * np.sin(a), -r * np.cos(a)], -1)
def measure(v0, u0, v1, u1): return np.linalg.norm(flat(v0, u0) - flat(v1, u1), axis=-1)
LINE = H.curve([(-.215, 1.375, .045), (-.17, 1.405, .115), (-.09, 1.430, .160), (0, 1.440, .172), (.09, 1.430, .160), (.17, 1.405, .115), (.215, 1.375, .045)])
def cord(u): return LINE(u)
def start(R, C):
    v, u = np.mgrid[0:R, 0:C]; v, u = v / (R - 1), u / (C - 1); p = cord(u); a = (u - .5) * 2; k = 1 + v * 1.1; f = .030 * np.sin(u * 2 * np.pi * 8.5) * np.minimum(1, v * 6); return np.stack([p[..., 0] * k + f * a, p[..., 1] - v * LONG * .97, p[..., 2] + v * .14 + f + .01], -1)
def pins(v, u): return cord(u), np.where(v < 1e-6, 1., 0.)
def solid(v, f): return D.Solid(v, f, (-.75, .02, -.40), (.75, 1.62, .70), h=.008, shut=.014, more=[((0, 1.05, .02), (0, 1.36, .035), .150), ((-.15, 1.405, .04), (.15, 1.405, .04), .06), ((-.098, .85, .024), (-.098, .5, .024), .10), ((.098, .85, .024), (.098, .5, .024), .10)])
if __name__ == '__main__':
    S, levels = sys.argv[1], int(sys.argv[2]); b, c, v, f, A = H.body(S, arms=62); s = solid(*H.under(S, v, f)); g = H.hung(S, 'cloak', levels, start(45, 89), lambda x, i: D.Cloth(x, measure, (LONG, 1.5), pins=pins, bend=(4e-6 / 1.6 ** i,) * 2), s, [420, 160, 100, 60], [6, 8, 10, 12]); H.show(S, 'cloak', b, c, v, f, g, (0, .95, 0), 1.95, (0, 60, 180))
