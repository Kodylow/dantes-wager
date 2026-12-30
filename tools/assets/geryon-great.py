"""python3 tools/assets/geryon-great.py <out folder>: the hide of Geryon's third body, the one the cliffs are made of: 98.3 by 41.5 metres of it as one tile without an end either way (x along him, y round him).
"The back and breast and both the sides he had / Depicted o'er with nooses and with shields" (Inf. 17.14-15). It is an old beast's hide first: great overlapping scales, grey and brown, with folds and scars. The paint is long worn off most of it. What is left stands in bands and heaps with bare skin between, and no two shields are of one size, make or state.
Writes great-c.png and great-n.png (slope along and round in red and green, half a metre to the metre from grey to full; height in blue, 0 to 1.6 m). All of it by rule. Needs numpy scipy pillow."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as N
W, H, LX, LY = 4096, 1728, 98.3, 41.5; PX = W / LX; R = np.random.default_rng(1714); TAU = 2 * np.pi
def noise(cell, seed, octaves=4, gain=.5, stretch=1.):
    """Soft noise that meets itself at every edge, 0 to 1. `cell`: metres."""
    r = np.random.default_rng(seed); out = np.zeros((H, W), 'f4'); g = 1.; t = 0
    for o in range(octaves):
        nx, ny = max(2, round(LX / (cell * stretch) * 2 ** o)), max(2, round(LY / cell * 2 ** o)); q = r.random((ny, nx)).astype('f4'); x, y = np.arange(W) / W * nx, np.arange(H) / H * ny; i, j = x.astype(int), y.astype(int); u, v = x - i, y - j; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); a, b = q[j % ny], q[(j + 1) % ny]; L = lambda m: m[:, i % nx] * (1 - u) + m[:, (i + 1) % nx] * u; out += g * (L(a) * (1 - v)[:, None] + L(b) * v[:, None]); t += g; g *= gain
    return out / t
ramp = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def window(cx, cy, r):
    """The pixels about a place, over the edges too, and where they are from it in metres."""
    n = int(r * PX) + 2; i = np.arange(int(cx * PX) - n, int(cx * PX) + n + 1); j = np.arange(int(cy * PX) - n, int(cy * PX) + n + 1); X, Y = np.meshgrid(i / PX - cx, j / PX - cy); return np.ix_(j % H, i % W), X.astype('f4'), Y.astype('f4')
big, mid, fine, hair = noise(14, 1), noise(3.2, 2), noise(.8, 3), noise(.22, 4, 3); warp = noise(5, 5) - .5
# ---- scales: each lies with its hinder end over the next ----
h = np.zeros((H, W), 'f4'); tone = np.full((H, W), .5, 'f4'); rim = np.zeros((H, W), 'f4'); rows = 17
for j in range(rows):
    x = R.uniform(0, 3)
    while x < LX + (0 if j % 2 else 1.5):
        cy = (j + .5 + R.uniform(-.22, .22)) * LY / rows; k = .5 + 1.5 * ramp(.3, .72, big[int(cy * PX) % H, int(x * PX) % W]) * R.uniform(.75, 1.15); a, b = 2.35 * k, 1.75 * k * R.uniform(.85, 1.1); w, X, Y = window(x, cy, a * 1.3); e = R.uniform(-.16, .16); X, Y = X + Y * e, Y - X * e; jag = (fine[w] - .5) * .22 + (hair[w] - .5) * .07
        r = (np.abs(X / a + .12) ** 2.4 + np.abs(Y / (b * (1.05 - .35 * np.clip(X / a, -1, 1)))) ** 2.2) ** .43 + jag; up = .6 * (X / a) + .5 + .2 * np.sqrt(np.clip(1 - r, 0, 1)) + R.uniform(-.07, .07); on = (r < 1) & (up > h[w]); keel = .07 * np.exp(-(Y / (.12 * b)) ** 2) * ramp(.9, .3, r)
        q = h[w]; q[on] = (up + keel)[on]; h[w] = q; q = tone[w]; q[on] = R.uniform(.1, .95); tone[w] = q; q = rim[w]; q[on] = ramp(.8, .98, r)[on]; rim[w] = q; x += a * 1.12
h = np.where(h == 0, .16, h); ridge = np.abs(noise(9, 6, 3, .4, stretch=.38) - .5); where = ramp(.42, .6, noise(17, 8, 2)); fold = ramp(.075, .0, ridge) * where; h += .45 * ramp(.2, .07, ridge) * where - fold * .5
skin = np.stack([np.full((H, W), c, 'f4') for c in (.168, .138, .108)], 2) * (.4 + .95 * tone[..., None]) ; skin = skin * (1 - .45 * rim[..., None]) + np.array((.10, .105, .115)) * ramp(.4, .7, mid)[..., None] * .5; skin *= (.6 + .8 * hair[..., None]) * (.72 + .55 * fine[..., None]); skin *= 1 - .6 * fold[..., None]
# ---- where there is paint at all: two bands and some heaps ----
U, V = np.meshgrid(np.arange(W) / PX, np.arange(H) / PX); wrapd = lambda d, L: (d + L / 2) % L - L / 2
band = lambda c, amp, ph, wide: ramp(wide, wide * .45, np.abs(wrapd(V - c - amp * np.sin(U / LX * TAU + ph), LY)) + warp * 3)
B = band(9, 4.5, .4, 5.2); D = band(29, 3, 2.7, 2.6); heaps = [(22, 30, 8), (66, 12, 9), (84, 33, 7.5), (45, 21, 5)]; G = np.zeros((H, W), 'f4')
for x, y, r in heaps: G = np.maximum(G, ramp(r, r * .5, np.hypot(wrapd(U - x, LX), wrapd(V - y, LY)) + warp * 5))
ground = np.maximum(B * .75, G); red = np.array((.15, .04, .03)); left = ramp(.47, .62, mid * .55 + fine * .3 + (1 - rim) * -.12 + rim * .16 + (.62 - h) * .35); C = skin * (1 - (ground * left * .72)[..., None]) + red * (.5 + fine[..., None]) * (ground * left * .72)[..., None]
# ---- shields ----
INK = dict(red=(.33, .055, .036), blue=(.055, .13, .18), green=(.085, .13, .085), ochre=(.38, .23, .065), bone=(.40, .34, .25), black=(.03, .026, .025), bronze=(.17, .105, .048)); names = list(INK); placed = []
def shield(cx, cy, r, kind, a, b, c, state, turn):
    global h
    w, X, Y = window(cx, cy, r * 1.12); X, Y = X * np.cos(turn) - Y * np.sin(turn), X * np.sin(turn) + Y * np.cos(turn); wob = (mid[w] - .5) * .1 + (fine[w] - .5) * .035; Q = np.hypot(X, Y * R.uniform(1., 1.13)) / r + wob; T = np.arctan2(Y, X); px = 1 / PX / r; S = lambda d, e=.5: np.clip(.5 - d / (px * 1.6), 0, 1)
    P = [np.array(INK[k]) for k in (a, b, c)]; L = np.zeros(Q.shape + (3,), 'f4') + P[0]; lay = lambda m, col: L.__setitem__(slice(None), L * (1 - m[..., None]) + np.array(col) * m[..., None])
    if kind == 'quarters': lay(S(-(np.sin(2 * T))), P[1]); lay(S(np.minimum(np.abs(X), np.abs(Y)) / r - .055), P[2])
    elif kind == 'star': n = R.integers(5, 9); lay(S(Q - .28 - .5 * np.abs(np.cos(T * n / 2)) ** 2.2), P[1]); lay(S(Q - .2), P[2])
    elif kind == 'whorl': n = 3; f = np.cos(n * (T + 2.6 * np.log(Q + .12))); lay(S(-f * .22) * S(Q - .84), P[1]); lay(S(Q - .13), P[2])
    elif kind == 'knot':   # three loops of one cord, over and under
        for q in range(3): t = q * TAU / 3; d = np.abs(np.hypot(X / r - .3 * np.cos(t), Y / r - .3 * np.sin(t)) - .37); lay(S(d - .085), P[2] * .35); lay(S(d - .055), P[1])
    elif kind == 'bands': lay(S(np.abs(np.sin(X / r * 5.2)) - .45), P[1]); lay(S(np.abs(Y / r) - .13), P[2])
    elif kind == 'eye': lay(S(np.abs(Y / r) - .52 * np.cos(np.clip(X / r / .82, -1, 1) * np.pi / 2)), P[1]); lay(S(Q - .27), P[2])
    elif kind == 'half': lay(S(X / r - .05 * np.sin(Y / r * 7)), P[1]); lay(S(np.abs(X / r) - .05), P[2])
    else: lay(S(np.abs(Q - .62) - .05), P[1]); lay(S(np.abs(Q - .4) - .03), P[2])
    lay(S(np.abs(Q - .925) - .06), np.array(INK['bronze']) * 1.1); lay(S(np.abs(Q - .84) - .02), (.03, .02, .018))
    studs = np.hypot(Q - .925, ((T * 14 / TAU) % 1 - .5) * TAU / 14 * .9); lay(S(studs - .03), np.array(INK['ochre']) * .9)
    up = .26 * r ** .5 * np.sqrt(np.clip(1.02 - Q ** 2, 0, 1)) + .13 * np.exp(-((Q - .92) / .055) ** 2) + .2 * r ** .5 * np.exp(-(Q / .16) ** 2) - .10 * ramp(.52, .7, mid[w]) + (.05 * np.exp(-(studs / .035) ** 2))
    # Age: cracked across, gone on one side, or only a stain.
    seams = np.abs(X / r * np.cos(1.1) + Y / r * np.sin(1.1) + (fine[w] - .5) * .5 - R.uniform(-.3, .3)); seams = np.minimum(seams, np.abs(X / r * np.cos(2.7 + turn) + Y / r * np.sin(2.7 + turn) + (mid[w] - .5) * .9) + .02 + 9 * (R.random() < .4)); crack = ramp(.035, .008, seams) * state['crack']; gone = ramp(-.05, .05, state['gone'] - (X / r * .5 + .5) - (mid[w] - .5) * .9 - (fine[w] - .5) * .5) if state['gone'] else 0 * Q
    m = S(Q - .985); body = m * (1 - gone); worn = ramp(state['keep'] + .1, state['keep'] - .06, fine[w] * .45 + mid[w] * .35 + hair[w] * .2); lift = state['lift']
    base = np.array(INK['bronze']) * .42 + skin[w] * .4; L = L * worn[..., None] + base * (1 - worn[..., None]); L *= (.62 + .6 * hair[w][..., None]) * (.75 + .4 * fine[w][..., None]); L = 1.25 * L * (1 - crack[..., None] * .92); shade = ramp(1.12, .98, Q) * (1 - m) * lift * .55 * (1 - .8 * gone)
    C[w] = C[w] * (1 - shade[..., None]) * (1 - (body * state['much'])[..., None]) + L * (body * state['much'])[..., None]; h[w] = h[w] * (1 - body * lift * .8) + (.62 * body * lift * .8 + up * body * lift) - crack * body * .16
def free(x, y, r): return all(np.hypot(wrapd(x - a, LX), wrapd(y - b, LY)) > (r + c) * .93 for a, b, c in placed)
kinds = ['quarters', 'star', 'whorl', 'knot', 'bands', 'eye', 'half', 'rings']; sizes = [4.7, 4.1, 3.6, 3.3] + list(np.sort(R.uniform(.55, 3.1, 60) ** 1.0)[::-1]); used = 0
for r in sizes:
    for _ in range(260):
        x, y = R.uniform(0, LX), R.uniform(0, LY); g = ground[int(y * PX) % H, int(x * PX) % W]
        if g > (.55 if r > 1.2 else .3) and free(x, y, r): break
    else: continue
    placed.append((x, y, r)); a, b, c = R.choice(names, 3, replace=False); age = R.random(); st = dict(crack=float(R.random() < .5), gone=0, keep=R.uniform(.5, .62), much=1, lift=1)
    if age < .3: st |= dict(gone=R.uniform(.3, .7))
    elif age < .55: st |= dict(much=R.uniform(.3, .55), lift=.1, keep=R.uniform(.45, .52))
    shield(x, y, r, kinds[used % 8] if used < 8 else R.choice(kinds), a, b, c, st, R.uniform(0, TAU)); used += 1
print('shields', used)
# ---- nooses: a running loop, its knot, and the end that goes on to the next ----
def rope(P, w, ink, much):
    P = np.array(P); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    for i, (a, b) in enumerate(zip(P, P[1:])):
        c = (a + b) / 2; l = np.linalg.norm(b - a); e = (b - a) / (l + 1e-6); z, X, Y = window(c[0], c[1], l / 2 + w * 1.6); t = np.clip(X * e[0] + Y * e[1], -l / 2, l / 2); d = np.hypot(X - t * e[0], Y - t * e[1]); side = -X * e[1] + Y * e[0]; lay = np.sin((s[i] + l / 2 + t) / w * 3.1 + side / w * 2.4); on = np.clip(.5 + (w - d) * PX / 1.6, 0, 1) * (np.abs(X * e[0] + Y * e[1]) < l / 2 + w * .6); keep = ramp(.56, .46, fine[z] * .5 + mid[z] * .5) * much; edge = ramp(w * 1.6, w, d) * (1 - on) * .4 * keep
        col = np.array(ink) * (.55 + .4 * lay[..., None]) * (.6 + .7 * hair[z][..., None]); C[z] = C[z] * (1 - edge[..., None]) * (1 - (on * keep)[..., None]) + col * (on * keep)[..., None]; h[z] = np.maximum(h[z], (.5 + .34 * np.sqrt(np.clip(1 - (d / w) ** 2, 0, 1)) + .04 * lay) * (on * keep > .3))
def noose(x, y, r, turn, tail, w, ink, much):
    a = np.linspace(-.35, TAU - .25, 34); L = [(x + r * np.cos(t + turn) * (1 + .1 * np.sin(2 * t)), y + r * .86 * np.sin(t + turn)) for t in a]; q = np.array(L[-1]); d = np.array((np.cos(turn), np.sin(turn))); n = np.array((-d[1], d[0])); T = [tuple(q + d * tail * u + n * (.35 * r * np.sin(u * 5.2))) for u in np.linspace(0, 1, 14)]; rope(L + T, w, ink, much)
    for u in (.5, 1.6, 2.7): c = q + d * w * u * 1.25; rope([tuple(c + n * w * v + d * w * .35 * v) for v in (-1.5, -.5, .5, 1.5)], w * .8, ink, much)
for i in range(9):   # the lower band is a row of them, each caught in the next
    x = i * LX / 9 + R.uniform(-1.5, 1.5); y = 29 + 3 * np.sin(x / LX * TAU + 2.7) + R.uniform(-.8, .8); g = R.random(); noose(x, y, R.uniform(1.7, 3.1), R.uniform(-.4, .4), R.uniform(5, 8), R.uniform(.2, .3), INK['ochre' if g < .5 else 'bone'], R.uniform(.45, .95))
for x, y, r in heaps: noose(x + R.uniform(-3, 3), y + R.uniform(-3, 3), R.uniform(2.6, 3.8), R.uniform(0, TAU), 7, .27, INK['bone'], .8)
# ---- scars, over all of it: long rakes, healed pale and hairless ----
for _ in range(15):
    x, y, t, l = R.uniform(0, LX), R.uniform(0, LY), R.uniform(-.7, .7), R.uniform(4, 13); bow = R.uniform(-.12, .12)
    for q in range(R.integers(1, 4)):
        for u in np.linspace(0, 1, int(l * 3)):
            a = t + bow * u * 3; px, py = x + l * u * np.cos(a) - q * .8 * np.sin(a), y + l * u * np.sin(a) + q * .8 * np.cos(a); w = (.07 + .15 * np.sin(u * np.pi)) * (1 - .2 * q); z, X, Y = window(px, py, .5); d = np.hypot((X * np.cos(a) + Y * np.sin(a)) * .55, -X * np.sin(a) + Y * np.cos(a)) + (hair[z] - .5) * .1; m = ramp(w * 1.7, w * .6, d) * .55; C[z] = C[z] * (1 - m[..., None]) + np.array((.30, .235, .205)) * (.7 + .5 * hair[z][..., None]) * m[..., None]; h[z] -= .05 * ramp(w, 0, d) - .03 * ramp(w * 2.4, w * 1.2, d) * ramp(w * .8, w * 1.4, d)
h += (fine - .5) * .07 + (hair - .5) * .035; soft = N.gaussian_filter(h, 9, mode='wrap'); C *= np.clip(1 + (h - soft) * 1.9, .3, 1.35)[..., None]   # dirt lies in what is low
g = N.gaussian_filter(h, .7, mode='wrap'); gx, gy = (np.roll(g, -1, 1) - np.roll(g, 1, 1)) / 2 * PX, (np.roll(g, -1, 0) - np.roll(g, 1, 0)) / 2 * PX; n = np.clip(np.dstack([.5 + gx / 4, .5 + gy / 4, h / 1.6]), 0, 1); srgb = np.clip(C, 0, 1) ** (1 / 2.2)
Image.fromarray((srgb * 255 + .5).astype('u1')).save(sys.argv[1] + '/great-c.png'); Image.fromarray((n * 255 + .5).astype('u1')).save(sys.argv[1] + '/great-n.png'); print('height', np.percentile(h, [1, 50, 99]), 'colour', C.mean((0, 1)))
