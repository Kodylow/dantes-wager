"""python3 tools/assets/giant.py look <raw.npz> <picture.png> [name]
python3 tools/assets/giant.py <name> <raw.npz> <raw.glb>          then: sh tools/assets/pack.sh raw.glb out.glb 2048
Pieces of Lucifer, each grown alone (Z-Image-Turbo picture, TRELLIS.2 figure; see grown.py), made into one closed skin of few triangles with colour, relief and roughness painted on it, in the measures of the fight: metres, Y up, the piece's own origin and axes as src/render/guardians/emperor has them.
A piece seldom has the shape the rules count on. `marks` are places on what was grown and where they must come to lie; all the flesh between is carried along, so the sculpture goes to the rules and not the rules to it.
`look` draws it from six sides with a ruler in its own measure (longest side 1), to read the marks off; with a name it draws them too.
Needs bpy numpy pillow scipy scikit-image xatlas. TILE=2048 for the real thing."""
import os, sys, numpy as np
os.environ.setdefault('TILE', '2048')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageDraw
GLASS = ((-1, 0, 0), (0, 1, 0), (0, 0, 1))   # a right hand grown, a left one wanted
# body-hand.ts FINGERS: where each finger begins, its way, its three lengths, its thickness; the thumb last.
FINGERS = [((-4.6, .55, 5.2), (-.16, -.05, 1), (4.6, 3.4, 2.5), 1.45), ((-1.6, .75, 6.1), (-.04, -.03, 1), (5.3, 3.9, 2.8), 1.55), ((1.5, .7, 5.9), (.05, -.03, 1), (4.9, 3.7, 2.7), 1.5), ((4.3, .4, 4.7), (.18, -.06, 1), (3.8, 2.9, 2.2), 1.25), ((-5.3, -.5, -1.6), (-.86, -.18, .62), (3.8, 3.5, 2.6), 1.6)]
WIDE = (.038, .04, .036, .029, .04)   # half as broad as the grown ones are
def hand(joints, palm, wrist):
    """Marks for a hand. `joints`: for each finger knuckle, two joints and end as (x, z) seen from above; `palm`: (x, z) on the back -> (x, z) in the fight; `wrist`: (left, right, z) -> z, half its breadth, its height. How thick it is there is measured, so every one of them holds the top, the bottom and the sides."""
    def marks(v):
        M = {}
        def at(x, z, r=.012): q = v[(np.abs(v[:, 0] - x) < r) & (np.abs(v[:, 2] - z) < r)]; return float(np.percentile(q[:, 1], 98)), float(np.percentile(q[:, 1], 2))
        for n, (J, (A, W, L, R)) in enumerate(zip(joints, FINGERS)):
            W = np.array(W) / np.linalg.norm(W); d = np.r_[0, np.cumsum(L)]; H = np.array([at(*q) for q in J]); C = np.array([[q[0], h.mean(), q[1]] for q, h in zip(J, H)]); up = lambda w: (lambda u: u / np.linalg.norm(u))(np.array([0, 1, 0]) - w * w[1])
            for k in range(4):
                w = C[min(k + 1, 3)] - C[max(k - 1, 0)]; w /= np.linalg.norm(w); u, U = up(w), up(W); s, S = np.cross(u, w), np.cross(U, W); h = (H[k][0] - H[k][1]) / 2 * u[1]; b = WIDE[n] * (1.1, 1, .92, .8)[k]; g = np.array(A) + W * d[k]; R0 = R * (1.05, 1, .9, .75)[k]; r, B = (R0 + h * 34) / 2, (R0 + b * 34) / 2
                M[f'{n}{k}'] = (C[k], g); M[f'{n}{k}t'] = (C[k] + u * h, g + U * r); M[f'{n}{k}b'] = (C[k] - u * h, g - U * r)
                if k: M[f'{n}{k}l'] = (C[k] + s * b, g + S * B); M[f'{n}{k}r'] = (C[k] - s * b, g - S * B)
        for i, ((x, z), (X, Z)) in enumerate(palm): t, b = at(x, z); M[f'p{i}t'] = ((x, t, z), (X, 2.02 - .012 * X * X + .06 * max(0, -Z - 3.5), Z)); M[f'p{i}b'] = ((x, b, z), (X, -3.1, Z))
        for i, (l, r, z, Z, B, H) in enumerate(wrist): t, b = at((l + r) / 2, z); m, y = (l + r) / 2, (t + b) / 2; M |= {f'w{i}t': ((m, t, z), (0, H, Z)), f'w{i}b': ((m, b, z), (0, .3 - H, Z)), f'w{i}l': ((l, y, z), (-B, .2, Z)), f'w{i}r': ((r, y, z), (B, .2, Z))}; M |= {f'w{i}{k}{e}': ((m + e * (r - l) * .33, at(m + e * (r - l) * .33, z)[k], z), (e * B * .66, .2 + (.6 - 1.2 * k) * H, Z)) for e in (-1, 1) for k in (0, 1)}
        return M
    return marks
PALM = [((.065 + X / 32, .13 + (Z - 5.5) * .0304), (X, Z)) for X in (-4, -1.3, 1.3, 4) for Z in (3, 0, -3.5, -5.4)]
HAND = dict(turn=GLASS, tris=60000, inside=[(0, 0, 0), (0, 0, -8), (0, 0, 3)], lid=lambda p: p[:, 2] < -11.6, keep=lambda p: p[:, 2] > -11, marks=hand([((-.05, .128), (-.061, .287), (-.061, .39), (-.058, .45)), ((.058, .133), (.063, .324), (.066, .427), (.069, .475)), ((.141, .125), (.166, .29), (.168, .39), (.169, .445)), ((.229, .105), (.262, .208), (.282, .282), (.295, .34)), ((-.145, -.11), (-.178, -.035), (-.2, .045), (-.285, .125))], PALM, [(-.055, .203, -.25, -6.8, 4.2, 2.8), (-.04, .205, -.335, -10, 4.7, 3.8)]))
def face(eyes, y, z, nose, brow, up, low, side, ears, back):
    """Marks for a head that cries out, into a face's own measures (body-face.ts). `eyes`: the two balls' x, their `y` and front `z`; `nose`, `brow`, `up` and `low` (the inner edge of the lips) as (y, z); `side`: the corners' two x, y, z; `ears`: half the breadth, y, z; `back`: z of the back of the skull. The balls come just under ours, which look out between these lids."""
    k = 9.5 / (eyes[1] - eyes[0]); mid = sum(eyes) / 2; T = lambda x, Y, Z, d=0.: ((mid + x, Y, Z), (x * k, 6.6 + (Y - y) * k + d, 16.1 + (Z - z) * k)); d = -13.6 - (6.6 + (low[0] - y) * k); M = {}
    for i, e in enumerate(eyes): M[f'eye{i}'] = ((e, y, z), ((-4.75, 4.75)[i], 6.6, 16.1)); M[f'lid{i}'] = ((e, y + .03, z - .006), ((-4.75, 4.75)[i], 6.6 + .03 * k, 15.8)); M[f'bag{i}'] = ((e, y - .03, z - .01), ((-4.75, 4.75)[i], 6.6 - .03 * k, 15.6))
    M |= {'nose': ((mid, *nose), (0, .2, 20.6)), 'brow': ((mid, *brow), (0, 6.6 + (brow[0] - y) * k, 17.6)), 'up': ((mid, *up), (0, -4.4, 16.4)), 'low': ((mid, *low), (0, -13.6, 15.9)), 'l': ((side[0], *side[2:]), (-5.6, -9, 13)), 'r': ((side[1], *side[2:]), (5.6, -9, 13)), 'el': ((mid - ears[0], *ears[1:]), (-12.6, 4.5, -1.5)), 'er': ((mid + ears[0], *ears[1:]), (12.6, 4.5, -1.5)), 'chin': ((mid, low[0] - .075, low[1] - .02), (0, -17.6, 14.9)), 'jl': ((mid - .19, low[0], ears[2] + .1), (-9.8, -12.5, 5)), 'jr': ((mid + .19, low[0], ears[2] + .1), (9.8, -12.5, 5)), 'fore': T(0, .43, z - .1), 'top': T(0, .5, -.05), 'back': T(0, y + .1, back), 'nape': T(0, low[0], back + .08, d * .6), 'tip': T(0, -.43, z - .02, d * .8), 'nl': T(-.18, -.42, -.08, d * .7), 'nr': T(.18, -.42, -.08, d * .7)}
    return M
HEAD = dict(tris=90000, grain=800, inside=[(0, 10, 0), (0, 0, -3), (0, -24, 0)], lid=lambda p: (p[:, 1] < -28.5) | (p[:, 2] < -9), keep=lambda p: (p[:, 2] > -7) & (p[:, 1] > -36))
def breast(v):
    """His neck goes up straight into the head and does not jut under the beards; and his right shoulder is no higher than the rules let Dante stand on it, y 40."""
    v = v.copy(); up = np.clip((v[:, 1] - 43) / 8, 0, 1); over = np.maximum(v[:, 2] - 13, 0); v[:, 2] -= over * up * .75
    on = np.clip((-v[:, 0] - 31) / 7, 0, 1); high = np.maximum(v[:, 1] - 37.5, 0); v[:, 1] -= on * (high - 1.9 * np.tanh(high / 1.9)); return v
TRUNK = dict(tall=np.array((130, 130, 105), np.float32), at=(0, 9.5, 5), tris=110000, cell=.0026, mend=breast, inside=[(0, 20, 0), (0, 35, 0), (0, 8, 0), (-52, 22, 0), (52, 22, 0)], lid=lambda p: (p[:, 1] < -5) | (p[:, 1] > 66), keep=lambda p: (p[:, 1] > -3.5) & (p[:, 1] < 65))   # TILE=4096. From the mid-breast up (34.29), to where the heads take the neck
LEG = dict(tall=148, at=(0, 0, 0), tris=170000, grain=1000, cell=.0035, inside=[(x, y, 0) for x in (-9, 9) for y in (34, 46, 10, -10, -30, -50)] + [(0, -30, 0), (0, -50, 0)], lid=lambda p: p[:, 1] < -62)   # both of them, up out of the rock to the knee and the soles (34.90)
WHO = {'legs': LEG, 'trunk': TRUNK, 'face-red': HEAD | dict(marks=face((-.103, .087), .166, .24, (.076, .354), (.21, .298), (.004, .285), (-.1, .295), (-.083, .076, -.045, .227), (.262, .13, -.07), -.28)), 'face-pale': HEAD | dict(marks=face((-.103, .076), .209, .236, (.12, .354), (.29, .285), (.027, .276), (-.141, .287), (-.076, .079, -.055, .22), (.265, .11, -.07), -.345)), 'face-black': HEAD | dict(marks=face((-.103, .085), .172, .289, (.1, .398), (.24, .329), (.002, .36), (-.132, .345), (-.079, .057, -.06, .29), (.275, .1, -.06), -.37)), 'try': dict(tall=2.1, tris=30000), 'hand': HAND, 'hand-bare': HAND | dict(tris=45000)}   # `marks`: name -> (place on the raw figure, place in the fight); `tris`; `keep(points)`: which of the finished points stay
# The three in his mouths (34.61-67), in the measures of body-mouth.ts: the origin where the lip bears him, +Z out of the mouth. Judas has his head inside and his back up; the others hang by the feet.
MAN = dict(tris=15000, grain=560, light=1)
WHO |= {'man-red': MAN | dict(turn=((-1, 0, 0), (0, 0, -1), (0, -1, 0)), tall=1.95, at=(0, .12, -.02)), 'man-pale': MAN | dict(turn=((-1, 0, 0), (0, -1, 0), (0, 0, 1)), tall=1.95, at=(0, -.5, .22)), 'man-black': MAN | dict(turn=((0, .35, -.937), (0, -.937, -.35), (-1, 0, 0)), tall=1.95, at=(-.1, -.48, .4))}
def fitted(wide, high, long, sink=.25, along=0):
    """A piece of land to the size the rules have it: so wide, so high over the ice and so long, its foot `sink` metres under, moved on `along`."""
    def put(v):
        # Its longest way over the ground is laid along z first: few of them were grown square to the picture.
        if long > wide * 1.6: c = v[:, [0, 2]] - v[:, [0, 2]].mean(0); w = np.linalg.eigh(c.T @ c)[1][:, 1]; w = w * (1 if w[1] > 0 else -1); v = np.stack([v[:, 0] * w[1] - v[:, 2] * w[0], v[:, 1], v[:, 0] * w[0] + v[:, 2] * w[1]], 1)
        lo, hi = v.min(0), v.max(0); return ((v - lo) / (hi - lo) * (wide, high + sink, long) - (wide / 2, sink, long / 2 - along)).astype(np.float32)
    return put
# The land that fled him, caught on the little ball (34.121-126), in the measures of src/sim/guardians/emperor/land.ts. After a bake: node tools/assets/ground.mjs.
LAND = dict(tall=1, tris=14000, grain=600, cell=.0055); ASIDE = ((0, 0, -1), (0, 1, 0), (1, 0, 0))   # its length laid along z
WHO |= {'land-back': LAND | dict(turn=ASIDE, mend=fitted(5.2, 1.25, 11.6)), 'land-whirl': LAND | dict(mend=fitted(9.6, 3.1, 9.6)), 'land-wave': LAND | dict(mend=fitted(10.6, 3.1, 8.4)), 'land-arch': LAND | dict(turn=ASIDE, mend=fitted(4.4, 5, 15)), 'land-tor': LAND | dict(mend=fitted(7, 3, 11.1, along=2.2)), 'land-stack': LAND | dict(mend=fitted(3, 5.6, 3))}
# Geryon lies as he was grown: head up, trunk along the ground, the tail round to one side. Here he is laid out straight along +Z behind his own brow, for the game to bend.
GERYON = np.array([(-.14, .12, .62), (-.14, .12, .5), (-.14, .12, .41), (-.137, .092, .34), (-.13, .045, .27), (-.12, -.01, .19), (-.12, -.055, .1), (-.13, -.09, 0), (-.16, -.115, -.1), (-.19, -.13, -.2), (-.18, -.145, -.28), (-.12, -.155, -.335), (-.03, -.155, -.35), (.07, -.15, -.36), (.15, -.145, -.385), (.2, -.13, -.425), (.225, -.09, -.46), (.23, -.045, -.475), (.23, 0, -.475), (.23, .06, -.475)])
# The second of him, as it was grown: its bald head is cut off (tools/assets/geryon-skull.py carves another), so the neck begins five metres back.
SECOND = np.array([(-.05, .225, .55), (-.06, .215, .46), (-.07, .2, .37), (-.075, .15, .28), (-.1, .05, .2), (-.12, -.05, .1), (-.14, -.135, 0), (-.165, -.175, -.1), (-.19, -.195, -.2), (-.19, -.215, -.28), (-.13, -.225, -.345), (-.03, -.22, -.37), (.07, -.215, -.39), (.14, -.2, -.42), (.19, -.165, -.445), (.225, -.11, -.46), (.24, -.05, -.465), (.25, .01, -.465), (.255, .07, -.465)])
BACK = [1.2, 1.9, 2.4, 2.7, 2.6, 2.5, 2.5, 2.6, 2.75, 2.8, 2.7, 2.5, 2.3, 2.15, 2.0, 1.9, 1.8, 1.65, 1.5, 1.45, 1.4, 1.35, 1.3, 1.25, 1.15, 1, .85, .7, .55, .45, .4, .4, .5, .6, .5, .3, .1]   # sim/guardians/fall/plan.ts: how high his ridge stands, where Dante kneels
def flayed(v):
    """Laid straight, brought to the length and the ridge of the first, and starved: what is left between breast and tail hangs on the ribs."""
    q = laid(v, line=SECOND, on=.03, stretch=1., paws=lambda x, y, z, c: c((z - .19) / .06) * c((-.06 - y) / .05) * c(np.maximum(np.abs(x + .1) - .09, (z - .31) * 1.5) / .03), arm=.36).astype(np.float64); z = q[:, 2]; k = np.arange(4.5, 38, .5); lo, hi, up, dn = (np.zeros(len(k)) for _ in range(4))
    for i, t in enumerate(k): b = q[np.abs(z - t) < .3]; b = b[b[:, 1] > -2.7] if len(b) else b; lo[i], hi[i] = np.percentile(b[:, 0], [2, 98]) if len(b) > 50 else (lo[i - 1], hi[i - 1]); up[i] = np.percentile(b[:, 1], 99) if len(b) > 50 else up[i - 1]
    s = lambda a, n=5: np.convolve(np.pad(a, n // 2, 'edge'), np.ones(n) / n, 'valid'); R = lambda a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((z - a) / (b - a), 0, 1)); arm = np.clip((-2.4 - q[:, 1]) / 1.2, 0, 1) * (1 - R(13, 15.5)); mid = np.interp(z, k, s((lo + hi) / 2)); q[:, 0] -= mid * (.6 + .4 * R(9, 15)); z = q[:, 2] = z * 36.2 / z.max(); f = np.interp(z, np.arange(37), BACK) / np.maximum(np.interp(z * 1.0, k, s(up)), .3); f = np.clip(f, .3, 1.4); g = 1 + (f * .92 - 1) * (1 - arm)
    lean = (1 - .3 * np.exp(-((z - 17) / 4.5) ** 2)) * np.interp(z, [21, 25, 27.5, 31], [1, .8, .6, .75]); b = R(8, 14); q[:, 1] = np.where(q[:, 1] > 0, q[:, 1] * f, q[:, 1] * (1 + (g * lean - 1) * b)); q[:, 0] *= .92 + (np.minimum(g, 1.) * lean - .92) * b; return q.astype(np.float32)
def laid(v, size=21., stretch=1.3, line=GERYON, on=-.12, paws=None, arm=.4):
    """Raw places to metres: x to his right, y up from his spine, z back from the brow. His paws go with the breast, whole; the trunk behind them is drawn out."""
    from scipy.interpolate import CubicSpline; from scipy.spatial import cKDTree
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]; C = CubicSpline(d, line); n = 3000; s = np.linspace(0, d[-1], n); P = C(s); T = C(s, 1); T /= np.linalg.norm(T, axis=1, keepdims=True); U = np.zeros_like(P); u = np.array([0, 1., 0])
    for i in range(n): u = u - T[i] * (u @ T[i]); u /= np.linalg.norm(u); U[i] = u
    X = np.cross(U, T); D, i = cKDTree(P).query(v, 32, workers=-1); w = 1 / np.maximum(D, 1e-4) ** 6; at = (s[i] * w).sum(1) / w.sum(1); lerp = lambda A, t: np.stack([np.interp(t, s, A[:, k]) for k in range(3)], 1)
    x, y, z = v.T; c = lambda q: np.clip(q, 0, 1); out = np.abs(x + .12); limb = c((z - .17) / .06) * c((-.035 - y + (z - .2) * .2) / .05) * c(np.maximum(out - .05, (z - .33) * 1.5) / .03); limb = paws(x, y, z, c) if paws else limb; limb = limb * limb * (3 - 2 * limb); s1 = arm
    def put(t): o = v - lerp(P, t); return np.stack([(o * lerp(X, t)).sum(1), (o * lerp(U, t)).sum(1), t + (o * lerp(T, t)).sum(1)], 1)
    a = put(at); q = a * (1 - limb[:, None]) + put(np.full(len(v), s1)) * limb[:, None]; q[:, 2] += on; z = q[:, 2]
    e = np.linspace(0, 1.75, 80); body = limb < .05; m = np.array([np.median(q[body & (np.abs(z - k) < .03), 0]) if (body & (np.abs(z - k) < .03)).sum() > 50 else np.nan for k in e]); ok = ~np.isnan(m); m = np.interp(e, e[ok], m[ok]); m = np.convolve(np.pad(m, 4, 'edge'), np.ones(9) / 9, 'valid'); q[:, 0] -= np.interp(z, e, m) * np.clip((z - .3) / .2, 0, 1)
    q[:, 2] = np.where(z > .42, .42 + (z - .42) * stretch, z); return (q * size).astype(np.float32)
SNAKE = dict(mend=laid, tall=1, grain=1500, tris=150000, cell=.0024, inside=[(0, 0, z) for z in (3, 7, 11, 15, 19, 23, 27)])
WHO |= {'geryon-second': SNAKE | dict(mend=flayed, tris=130000, keep=lambda p: p[:, 2] > 4.7), 'geryon': SNAKE}
LONG = 2.1   # grown.py's own tools think in men: whatever comes in is this long while they have it

def read(path, turn=np.eye(3), n=1000):
    """The raw points, a millionth each, longest side 1, centred, in the game's axes."""
    import grown; d = np.load(path); v, f = d['v'].astype(np.float32), d['f']; size = np.ptp(v, 0); v, f, a = grown.coarser(v, f, d['a'].astype(np.float32) / 255, int(n * size[2] / size.max())); v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1) @ np.asarray(turn, np.float32).T; f = f[:, ::-1] if np.linalg.det(np.asarray(turn)) < 0 else f; lo, hi = v.min(0), v.max(0); return ((v - (lo + hi) / 2) / (hi - lo).max()).astype(np.float32), f, a
def normals(v, f):
    c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n = np.stack([sum(np.bincount(f[:, k], c[:, j], len(v)) for k in range(3)) for j in range(3)], 1); return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
SIDES = {'front': ((1, 0, 0), (0, 1, 0)), 'left': ((0, 0, -1), (0, 1, 0)), 'back': ((-1, 0, 0), (0, 1, 0)), 'right': ((0, 0, 1), (0, 1, 0)), 'above': ((1, 0, 0), (0, 0, -1)), 'below': ((1, 0, 0), (0, 0, 1))}
def placed(w, v):
    m = w.get('marks') or {}; return m(v) if callable(m) else m
def look(path, out, name=None, W=900):
    """Drawn point by point: quick, and nothing hidden by a renderer's opinion."""
    w = WHO.get(name, {}); v, f, a = read(path, w.get('turn', np.eye(3)), w.get('grain', 1000)); marks = placed(w, v)
    if os.environ.get('TO'): v = carried(v, marks); k = np.ptp(v, 0).max(); mid = (v.min(0) + v.max(0)) / 2; print('to', v.min(0).round(1), v.max(0).round(1)); v = (v - mid) / k; marks = {m: ((np.array(b) - mid) / k, b) for m, (_, b) in marks.items()}
    print('points', len(v), 'faces', len(f), v.min(0).round(3), v.max(0).round(3)); n = normals(v, f); sheet = Image.new('RGB', (W * 3, W * 2)); s = W / 1.08
    for i, (side, (X, Y)) in enumerate(SIDES.items()):
        X, Y = np.array(X, float), np.array(Y, float); Z = np.cross(X, Y); px, py, z = ((v @ X) * s + W / 2).astype(int), (W / 2 - (v @ Y) * s).astype(int), v @ Z; light = np.clip(n @ (Z * .6 + Y * .6 - X * .4), 0, 1) * .85 + .25; col = np.clip(a[:, :3] ** .8 * light[:, None] * 1.3, 0, 1); im = np.zeros((W + 2, W + 2, 3), np.float32) + .16; o = np.argsort(z); 
        for dx, dy in ((1, 1), (1, 0), (0, 1), (0, 0)): im[py[o] + dy, px[o] + dx] = col[o]
        p = Image.fromarray((im[:W, :W] * 255).astype(np.uint8)); d = ImageDraw.Draw(p, 'RGBA')
        for k in range(-5, 6): q = W / 2 + k * .1 * s; c = (255, 90, 90, 130) if k == 0 else (200, 200, 220, 60); d.line([q, 0, q, W], c); d.line([0, q, W, q], c); d.text((q + 2, 2), f'{k / 10 * (1 if X.sum() > 0 else -1):.1f}', (255, 255, 255)); d.text((2, W - q + 2), f'{k / 10 * (1 if Y.sum() > 0 else -1):.1f}', (255, 255, 255))
        for m, (at, _) in marks.items(): u, r = np.dot(at, X) * s + W / 2, W / 2 - np.dot(at, Y) * s; d.ellipse([u - 4, r - 4, u + 4, r + 4], (80, 255, 120, 255)); d.text((u + 5, r - 5), m, (80, 255, 120, 255))
        d.text((W / 2 - 20, W - 16), f'{side}: right {"-+"[int(X.sum() > 0)]}{"xyz"[int(np.abs(X).argmax())]} up {"-+"[int(Y.sum() > 0)]}{"xyz"[int(np.abs(Y).argmax())]}', (255, 255, 0)); sheet.paste(p, (i % 3 * W, i // 3 * W))
    sheet.save(out)
def carried(v, marks):
    """Every mark to its place, and the flesh between them as a thin plate would bend."""
    from scipy.interpolate import RBFInterpolator; A, B = (np.array([m[k] for m in marks.values()], float) for k in (0, 1)); r = RBFInterpolator(A, B, kernel='thin_plate_spline', smoothing=1e-5); return np.concatenate([r(q) for q in np.array_split(v, max(1, len(v) // 100000))]).astype(np.float32)
def solid(v, cell, inside, lid, R=.055):
    """grown.sealed fills only what the air cannot reach, and these are hollow, with holes a man could step through: the air gets in and the thing comes out a sponge. Here the places `inside` are filled as far as the skin round them, over every hole narrower than twice `R`; `lid` says of points whether they lie past an end that stays open and is cut away."""
    import bpy; from scipy import ndimage as N; from skimage.measure import marching_cubes
    lo = v.min(0) - 6 * cell; i = np.round((v - lo) / cell).astype(int); n = (i.max(0) + 14) // 2 * 2; g = np.zeros(n, bool); g[tuple(i.T)] = True; out = lambda m: (lambda q: q == q[0, 0, 0])(N.label(~m)[0]); ball = np.ones((3, 3, 3), bool); far = lambda m: N.distance_transform_edt(m).astype(np.float32); r = R / cell / 2
    k = max(1, round(.006 / cell)); body = np.pad(g, 4); body = N.binary_erosion(~out(N.binary_dilation(body, ball, k)), ball, k)[4:-4, 4:-4, 4:-4] | g
    half = g.reshape(n[0] // 2, 2, n[1] // 2, 2, n[2] // 2, 2).any((1, 3, 5)); at = np.stack(np.meshgrid(*[np.arange(k) for k in half.shape], indexing='ij'), -1).reshape(-1, 3); shell = half | (lid((at * 2 + .5) * cell + lo).reshape(half.shape) if lid else False); room = np.pad(shell, int(r) + 3); shut = ~out(far(~room) <= r); deep = far(shut) > r + .5; e = int(r) + 3; void = deep[e:-e, e:-e, e:-e] & ~N.binary_dilation(shell, ball); bits, _ = N.label(void); w = np.round((np.asarray(inside) - lo) / cell / 2).astype(int); own = {int(bits[tuple(np.clip(q, 0, np.array(bits.shape) - 1))]) for q in w} - {0}; print('filled from', own, [int((bits == q).sum()) for q in own])
    if own: body |= N.binary_dilation(np.isin(bits, list(own)), ball).repeat(2, 0).repeat(2, 1).repeat(2, 2); body = ~out(body)
    bits, _ = N.label(body, ball); size = np.bincount(bits.ravel()); size[0] = 0; body = bits == size.argmax(); p, f, _, _ = marching_cubes(N.gaussian_filter(body.astype(np.float32), .8), .45); me = bpy.data.meshes.new('low'); me.from_pydata((p * cell + lo).tolist(), [], f[:, ::-1].tolist()); print('solid', len(p), len(f), 'tunnels', 1 - (len(p) - len(f) // 2) // 2, flush=True); q = bpy.data.objects.new('low', me); bpy.context.scene.collection.objects.link(q); return q
def whole(im):
    """Where the painter's ray met nothing the picture is black: such a place takes what lies nearest."""
    from scipy import ndimage as N; lost = im.max(-1) < .004; lost = N.binary_dilation(lost, iterations=1); i = N.distance_transform_edt(lost, return_distances=False, return_indices=True); return im[i[0], i[1]]
def drawn(o, raw, cell, passes=5):
    """What was filled leaves terraces, and grown.dressed draws in only what lies within two cells. Here all within six goes home, and the steps that are left are rubbed off without making him thinner."""
    from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; me = o.data; n = len(me.vertices); p = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', p); p = p.reshape(-1, 3); T = cKDTree(raw)
    for _ in range(2): d, i = T.query(p, 6, workers=-1); w = np.exp(-(d / cell) ** 2 * .7 + (d[:, :1] / cell) ** 2 * .7); w /= w.sum(1, keepdims=True); p = p + ((raw[i] * w[..., None]).sum(1) - p) * np.clip((6 - d[:, :1] / cell) / 2, 0, 1)
    e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); a, b = e.reshape(-1, 2).T; A = coo_matrix((np.ones(len(a) * 2, np.float32), (np.r_[a, b], np.r_[b, a])), (n, n)).tocsr(); k = np.maximum(np.asarray(A.sum(1)), 1)
    for j in range(passes * 2): p = p + (A @ p / k - p) * (.5 if j % 2 == 0 else -.52)
    me.vertices.foreach_set('co', p.astype(np.float32).ravel()); me.update()
def made(name, path, out):
    import bpy, grown, bodies as K; from grown import sealed, dressed, charted, painted; from body import arrays, settle; from glb import Out; T = K.TILE
    w = WHO[name]; bpy.ops.wm.read_factory_settings(use_empty=True); v, f, a = read(path, w.get('turn', np.eye(3)), w.get('grain', 1000)); v = carried(v, placed(w, v)) if w.get('marks') else v * w['tall'] + np.array(w.get('at', (0, 0, 0)), np.float32); v = w['mend'](v) if w.get('mend') else v; a = w['dye'](v, a) if w.get('dye') else a
    U = LONG / np.ptp(v, 0).max(); mid = (v.min(0) + v.max(0)) / 2; b = (v - mid) * U; b = np.stack([b[:, 0], -b[:, 2], b[:, 1]], 1).astype(np.float32); game = lambda p: np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1) / U + mid
    me = bpy.data.meshes.new('raw'); me.vertices.add(len(b)); me.vertices.foreach_set('co', b.ravel()); me.loops.add(len(f) * 3); me.loops.foreach_set('vertex_index', f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(len(f), dtype=np.int32) * 3); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.update(calc_edges=True)
    for n, i in (('coat', slice(0, 3)), ('feel', slice(3, 6))): me.attributes.new(n, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[a[:, i], np.ones(len(a))].astype(np.float32).ravel())
    grew = bpy.data.objects.new('raw', me); bpy.context.scene.collection.objects.link(grew); cell = w.get('cell', .003); to = lambda q: (lambda b: np.stack([b[:, 0], -b[:, 2], b[:, 1]], 1))((np.asarray(q, float).reshape(-1, 3) - mid) * U); high = solid(b, cell, to(w['inside']), w.get('lid') and (lambda q: w['lid'](game(q)))) if w.get('inside') else sealed(grew, cell); dressed(high, grew, cell); drawn(high, b, cell); bpy.data.objects.remove(grew)
    low = high.copy(); low.data = high.data.copy(); bpy.context.scene.collection.objects.link(low); [low.data.attributes.remove(low.data.attributes[k]) for k in ('coat', 'feel')]
    if w.get('keep'):   # what is never seen, or is made otherwise, is cut away
        import bmesh; m = bmesh.new(); m.from_mesh(low.data); p = np.array([q.co for q in m.verts], np.float32); on = w['keep'](game(p)); bmesh.ops.delete(m, geom=[q for q, k in zip(list(m.verts), on) if not k], context='VERTS'); m.to_mesh(low.data); m.free(); low.data.update()
    m = low.modifiers.new('m', 'DECIMATE'); m.ratio = min(1, w['tris'] / len(low.data.polygons)); settle(low); charted(low); D = w.get('reach', .02); import time; print('baking', time.strftime('%X'), flush=True); coat, feel = painted(high, low, 'coat', D), painted(high, low, 'feel', D); coat, feel = whole(coat), whole(feel); n = K.bake_from(high, low, T, 'NORMAL', D); ao = np.clip(K.bake_from(high, low, T, 'AO', D)[..., 0] * 1.15, 0, 1)
    col = np.clip(coat * (.4 + .6 * ao)[..., None] * w.get('light', 1), 0, 1); rough = np.clip(feel[..., 1], .25, 1); orm = np.stack([ao, rough, np.zeros_like(rough)], -1)
    me, co, vi, nr, uv, tr = arrays(low); key = np.round(np.concatenate([vi[:, None], nr * 50, uv * 8192], 1)).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); P = game(co[vi[first]]); N = nr[first]; N = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1); q = uv[first]
    o = Out(); at = {'POSITION': o.acc(P.astype('f4'), 'VEC3', 34962, True), 'NORMAL': o.acc(N.astype('f4'), 'VEC3', 34962), 'TEXCOORD_0': o.acc(np.stack([q[:, 0], 1 - q[:, 1]], 1).astype('f4'), 'VEC2', 34962)}
    o.g['materials'] = [{'name': name, 'pbrMetallicRoughness': {'baseColorTexture': o.png(col, 'base'), 'metallicRoughnessTexture': o.png(orm, 'orm')}, 'normalTexture': o.png(n, 'normal')}]; o.g['meshes'] = [{'name': name, 'primitives': [{'attributes': at, 'indices': o.acc(inv[tr].reshape(-1).astype('u4'), 'SCALAR', 34963), 'material': 0}]}]; o.g['nodes'] = [{'name': name, 'mesh': 0}]; o.g['scenes'][0]['nodes'] = [0]; o.save(out)
    print('WROTE', out, 'verts', len(P), 'tris', len(inv[tr].reshape(-1)) // 3, 'from', P.min(0).round(2), 'to', P.max(0).round(2), round(os.path.getsize(out) / 1e6, 1), 'MB')
if __name__ == '__main__': look(*sys.argv[2:]) if sys.argv[1] == 'look' else made(*sys.argv[1:])
