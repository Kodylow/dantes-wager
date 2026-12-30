"""python3 tools/assets/wings.py <out.glb>
A pair of wings, feather by feather, laid out as on an eagle: ten primaries on the hand, twelve secondaries on the forearm, three tertials on the upper arm, and rows of coverts over their roots on both sides.
At rest they are spread flat across the body, the arm along X, every bone unturned. Each flight feather has a bone, so that a wing shuts as a real one does, feather sliding under feather. `src/render/assets/wings.ts` opens, folds and beats them.
Lengths are in arms: the shoulder is the origin and the wrist stands at .48. No source but this file."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import beasts; from beasts import unit, smooth
R = np.random.default_rng(7)
UP, FORE, HAND = .20, .28, .13; NP, NS, NT = 10, 12, 3
PAR = {'Root': None}; REST = {'Root': np.zeros(3)}
def bone(n, p, at): PAR[n] = p; REST[n] = np.array(at, float)
for s, k in (('L', -1), ('R', 1)):
    bone(f'{s}Up', 'Root', (0, 0, 0)); bone(f'{s}Fore', f'{s}Up', (k * UP, 0, 0)); bone(f'{s}Hand', f'{s}Fore', (k * (UP + FORE), 0, 0))
    for i in range(NT): bone(f'{s}T{i}', f'{s}Up', (k * UP * (.25 + .28 * i), -.012, 0))
    for i in range(NS): bone(f'{s}S{i}', f'{s}Fore', (k * (UP + FORE * (i + .4) / NS), -.012, 0))
    for i in range(NP): bone(f'{s}P{i}', f'{s}Hand', (k * (UP + FORE + HAND * (i + .3) / NP), -.010, 0))
beasts.PAR = PAR; beasts.NAMES = NAMES = list(PAR); IX = {n: i for i, n in enumerate(NAMES)}

def sheet(W=256, H=1024):
    """Four feathers side by side, quill at the top: a primary, a secondary, a covert and a tuft of down. Colour, and the way the light lies on the barbs."""
    out, nrm = [], []; t = (np.arange(H) + .5)[:, None] / H; x = (np.arange(W) + .5)[None, :] / W * 2 - 1
    for kind, (thin, wide, tip, barbs, slant, gaps, rag) in enumerate([(.34, .88, .12, 260, .09, 6, .05), (.72, .90, .20, 230, .11, 4, .05), (.88, .92, .42, 120, .20, 4, .07), (.86, .90, .45, 46, .42, 0, .55)]):
        r = np.random.default_rng(40 + kind); side = np.where(x < 0, thin, wide); u = np.abs(x) / side; b = (t - u * slant * (1.15 - .5 * u)) * barbs; k = np.clip(np.floor(b).astype(int) + 60, 0, barbs + 119); s = (x > 0).astype(int)
        long = 1 - rag * r.random((2, barbs + 120)) ** 2; lum = .82 + .18 * r.random((2, barbs + 120)); slow = np.interp(np.arange(barbs + 120), np.arange(0, barbs + 121, 9), r.random((barbs + 120) // 9 + 1)); body = smooth((t - .015) / .10) * np.sqrt(np.clip((1 - t) / tip, 0, 1)); body = np.minimum(body, 1)
        hole = np.zeros_like(u)
        for _ in range(gaps):   # where the barbs have parted
            c, d, w = r.uniform(.15, .93) * barbs + 60, r.integers(0, 2), r.uniform(1.5, 5) * barbs / 200; hole = np.maximum(hole, (s == d) * (np.abs(b + 60 - c) < w * np.clip((u - r.uniform(.1, .5)) * 2, 0, 1)))
        if kind == 0: body = np.where(x < 0, body, body * (1 - .32 * smooth((t - .52) / .10)))   # the notch near the end of a primary
        inside = (u < body * long[s, k]) & (hole < .5) & (t < .995); quill = np.abs(x) < .040 * (1.2 - t); a = (inside | (quill & (t < .97))).astype(float); f = b - np.floor(b)
        if kind == 3: a = np.where(quill, a, a * (np.abs(f - .5) < .5 * (1.1 - u)))
        L = lum[s, k] * (.80 + .20 * slow[k]) * (.82 + .18 * np.sin(np.pi * f)) * (1 - .16 * u); L = np.where(quill, 1.0, L); L = np.where(np.abs(x) - .040 * (1.2 - t) < .04, L * np.where(quill, 1, .72), L)
        m = (L * a).sum() / a.sum(); L = np.where(a > 0, L, m); out.append(np.dstack([L, L, L, a])); ny = np.where(quill, 0, (f - .5) * .55); nx = np.where(quill, x / .07, np.sign(x) * .30 * (1 - 1.6 * u) + ny * .3 * np.sign(x)); n = unit(np.dstack([nx, -ny, np.ones_like(nx)])); nrm.append(n * .5 + .5)
    return np.concatenate(out, 1), np.concatenate(nrm, 1)
def feather(at, way, face, long, wide, kind, w, flip=1, cam=.10, rows=5, tone=1., curl=0.):
    """One vane from `at` along `way`, its broad side to `face`. cam: how far the tip leans back from the face."""
    way, face = unit(np.array(way, float)), np.array(face, float); face = unit(face - way * (face @ way)); S = np.cross(way, face) * flip; v, n, uv = [], [], []
    for i in range(rows + 1):
        t = i / rows; c = at + way * long * t - face * long * cam * t * t + S * long * curl * t * t; f = unit(face + way * 2 * cam * t)
        for e in (-1, 0, 1): v.append(c + S * wide * e * .5 - f * wide * .10 * abs(e)); n.append(unit(f + S * e * .30)); uv.append(((kind + .5 + e * .49) / 4, .004 + t * .992))
    f = [q for i in range(rows) for j in range(2) for a in [3 * i + j] for q in ((a, a + 1, a + 3), (a + 1, a + 4, a + 3))]; f = np.array(f) if flip < 0 else np.array(f)[:, ::-1]
    W = np.zeros((len(v), len(NAMES))); [W.__setitem__((slice(None), IX[k]), x) for k, x in w.items()]
    return dict(v=np.array(v), n=np.array(n), uv=np.array(uv), w=W, f=f, c=np.full((len(v), 3), tone), to='wings')
def fan(i):
    """The way a primary points in a spread wing: the last runs on from the arm."""
    a = np.radians(-84 + 92 * ((i + .5) / NP) ** .92); return np.array([np.cos(a), np.sin(a), 0])
def wing(s, k):
    out = []; F = np.array([0, 0, -1.]); j = lambda a: 1 + R.normal(0, a); X = np.array([k, 1, 1]); flights = []
    for i in range(NT): flights.append((f'{s}T{i}', np.array([-.10 + .05 * i, -1, 0]), .30 + .03 * i, .085, 1))
    for i in range(NS): flights.append((f'{s}S{i}', np.array([.02 + .006 * i, -1, 0]), .40 + .006 * i, .074, 1))
    for i in range(NP): flights.append((f'{s}P{i}', fan(i), .54 + .22 * np.sin(np.pi * min(1, (i + 2) / 10.5)) ** 1, .112 - .002 * i, 0))
    for q, (n, d, long, wide, kind) in enumerate(flights):   # each lies over the one outside it, tilted a little like a slate
        d = unit(d * X); at = REST[n] + [0, 0, .010 - .0008 * q]; side = np.cross(d, F) * -k; out.append(feather(at, d, F + side * .16, long * j(.045), wide, kind, {n: 1}, flip=-k, cam=.07, rows=6, tone=.92 * j(.05), curl=.02))
        for back in (0, 1):   # greater and median coverts, before and behind
            G = F * (1 - 2 * back); arm = n[0] + {'T': 'Up', 'S': 'Fore', 'P': 'Hand'}[n[1]]
            for row, (l, w, hold, z, m) in enumerate([(.44, 1.0, 1., .010, 1), (.27, .95, .7, .016, 2), (.17, .85, .35, .022, 2)]):
                for e in range(m): out.append(feather(at + G * z + np.array([k * .012 * (e - (m - 1) / 2) * 2, .012 * row, 0]), d + R.normal(0, .03, 3), G + side * .12 * (1 - 2 * back), long * l * j(.15), wide * w * j(.06), 2, {n: hold, arm: 1 - hold}, flip=-k * (1 - 2 * back), cam=-.02, rows=3, tone=(.98 + .04 * row) * j(.07)))
    # the arm itself: small scales from the shoulder to the thumb, thick over the front edge
    L = UP + FORE + HAND
    for row in range(5):
        for i in range(34):
            x = L * (i + .5 * (row % 2) + .3) / 34; b = f'{s}Up' if x < UP else f'{s}Fore' if x < UP + FORE else f'{s}Hand'; a = np.radians(-100 + 50 * row); r = .026 * (1.25 - .6 * x / L); face = np.array([0, np.sin(a + np.pi / 2), -np.cos(a + np.pi / 2)]); face = np.array([0, np.cos((row - 2) * .95), np.sin((row - 2) * .95)]); bend = np.exp(-((x - UP) / .03) ** 2) * .5
            w = {b: 1} if bend < .05 or b == f'{s}Hand' else {f'{s}Up': .5 + (.5 - bend) * (1 if x < UP else -1), f'{s}Fore': .5 - (.5 - bend) * (1 if x < UP else -1)}
            out.append(feather(np.array([k * x, 0, 0]) + face * r, np.array([k * .55, -.55 + .35 * abs(row - 2) * -1, face[2] * .5]) + R.normal(0, .08, 3), face, .085 * j(.12) * (1.2 - .4 * x / L), .040, 2 if (i + row) % 7 else 3, w, flip=-k, cam=.12, rows=2, tone=1.02 * j(.08)))
    return out
if __name__ == '__main__':
    base, relief = sheet(); parts = wing('L', -1) + wing('R', 1); beasts.write(sys.argv[1], parts, REST, {'wings': dict(base='feathers', normal='barbs', alphaMode='MASK', alphaCutoff=.45, doubleSided=True, pbr={'roughnessFactor': .62})}, {'feathers': base, 'barbs': relief})
