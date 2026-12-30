"""The stone that shuts in the sand (Inferno 17.24): living rock split into slabs, as a height for violence.py and a picture for the shader.
Run: python3 -I tools/places/violence_floor.py <bake dir> <picture dir>. 70 by 20 metres; x grows to the right, rows run from the sand to the lip.
Picture: slope east, slope south, how deep in a crack."""
import sys, numpy as np
from PIL import Image
BAKE, OUT = sys.argv[1:3]; W, D, NX, NY = 70.0, 20.0, 3072, 876; rng = np.random.default_rng(17); px = W / NX
X, Z = np.meshgrid(np.linspace(-35, 35, NX, dtype='f'), np.linspace(0, D, NY, dtype='f'))
def grid(m, seed):  # noise with features `m` metres wide, about -1..1
    r = np.random.default_rng(seed); a = r.standard_normal((int(D / m) + 5, int(W / m) + 5)).astype('f'); im = Image.fromarray(a, 'F'); k = 1 / m
    return np.asarray(im.resize((NX, NY), Image.BICUBIC, box=(1, 1, 1 + W * k, 1 + D * k)))
def fbm(m, seed, n=4, g=.5): return sum(grid(m * .5 ** i, seed + i) * g ** i for i in range(n)) / 1.6
def slabs(k, sq, seed, warp):
    """Nearest seed of a jittered lattice, and the true distance in metres to the crack between it and the next."""
    u = (X + 40 + warp * fbm(3.1, seed + 50, 3)) * k; v = (Z + 40 + warp * fbm(3.1, seed + 60, 3)) * k * sq; i0, j0 = np.floor(u), np.floor(v); r = np.random.default_rng(seed); J = r.random((160, 160, 2)).astype('f') * .84 + .08; H = r.random((160, 160, 3)).astype('f')
    best = np.full(X.shape, 1e9, 'f'); P = [np.zeros_like(X) for _ in range(4)]
    def at(a, b): i = (i0 + a).astype(int) % 160; j = (j0 + b).astype(int) % 160; q = J[j, i]; return (i0 + a + q[..., 0] - u) / k, (j0 + b + q[..., 1] - v) / (k * sq), i, j
    I = np.zeros(X.shape, int); Jj = I.copy()
    for a in range(-2, 3):
        for b in range(-2, 3): x, y, i, j = at(a, b); d = x * x + y * y; m = d < best; best = np.where(m, d, best); P[0] = np.where(m, x, P[0]); P[1] = np.where(m, y, P[1]); I = np.where(m, i, I); Jj = np.where(m, j, Jj)
    edge = np.full(X.shape, 9, 'f')
    for a in range(-2, 3):
        for b in range(-2, 3): x, y, i, j = at(a, b); dx, dy = x - P[0], y - P[1]; l = np.hypot(dx, dy); e = ((x + P[0]) * dx + (y + P[1]) * dy) / (2 * np.maximum(l, 1e-4)); edge = np.where((l > 1e-3) & (e < edge), e, edge)
    return H[Jj, I], np.maximum(edge, 0), P
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
h1, e1, p1 = slabs(.27, 1.55, 3, 1.1); h2, e2, p2 = slabs(.8, 1.25, 9, .5); n1, n2, n3 = fbm(1.3, 100), fbm(.35, 110), fbm(5.5, 120)
some = (h1[..., 2] > .42) & (n3 > -.5)
y = (h1[..., 0] - .5) * .075 - (p1[0] * (h1[..., 1] - .5) + p1[1] * (h1[..., 2] - .5)) * .045  # each slab has settled its own way
spall = np.floor(fbm(1.9, 130, 4, .42) * 2.6 + h1[..., 1] * 3) ; y += np.where(spall % 3 == 0, -.016, np.where(spall % 3 == 1, -.007, 0))  # skins of it have come away
w1 = .022 + .05 * np.clip(n1 + .3, 0, 1.3); c1 = sm(w1 * 1.7, w1 * .5, e1 + n2 * .014); y -= .13 * c1 + .035 * np.exp(-e1 / .07) * (1 + n2 * .6)
c2 = np.where(some, sm(.026, .006, e2 + n2 * .008), 0) * np.clip(.65 + n1 * .5, 0, 1); y -= .045 * c2 + np.where(some, .012 * np.exp(-e2 / .04), 0)
y += .009 * n1 + .0055 * n2 + .0025 * fbm(.09, 140, 3, .7); pit = fbm(.16, 150, 2); y -= .010 * sm(1.0, 1.6, pit)
y = np.where(y > .03, .03 + .03 * np.tanh((y - .03) / .03), y); print('height', np.percentile(y, (0, 5, 50, 95, 100)))
gz, gx = np.gradient(y, px); q = np.stack([gx * .5 / 1.0 + .5, gz * .5 + .5, np.clip(c1 + .6 * c2, 0, 1)], 2); q = np.clip(q, 0, 1)
im = Image.fromarray((q * 255 + rng.random(q.shape)).clip(0, 255).astype('u1')); im.save(f'{OUT}/brink-floor.webp', quality=84, method=6)
np.save(f'{BAKE}/brink-floor.npy', np.asarray(Image.fromarray(y.astype('f'), 'F').resize((841, 253), Image.BOX)))
sh = np.clip(.55 + gx * 1.6 - gz * 1.2, 0, 1) * (1 - .8 * np.clip(c1 + c2 * .6, 0, 1)); Image.fromarray((sh * 255).astype('u1')).crop((800, 0, 2300, 876)).save(f'{BAKE}/floor.png')
