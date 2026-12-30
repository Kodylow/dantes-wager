"""How a beast dies by Dante's hand: whole poses at moments, on the stage of the finisher, in metres.
Places are (right, up, forward) as Dante stands at the start, who looks forward; the beast begins `gap` before him and looks back at him. Its turns are (pitch nose up, yaw to its own left, roll right side down) in degrees from there.
A paw is either `w`, set down on the ground at (right, forward), or `b`, carried with the trunk: (out, up, ahead) in lengths from where it stands at rest, and there it may go no lower than the ground. Then how far the heel is lifted and the toes hang."""
import os, sys, importlib, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../blender'))
from paws import Beast, turn, mid, aim, unit, frame, LEGS, Q, PchipInterpolator
KILLS = ['unseam', 'jaws']; SIZE = 1.12; X = np.array([1., 0, 0])
class Prey(Beast):
    """In its own axes: it begins at the origin and looks along -Z, in lengths."""
    def own(s, p, gap): return np.array([-p[0], p[1], p[2] - gap]) / SIZE
    def trunk(s, p):
        """Hips, back, chest, neck, head and tail."""
        o = s.off; R, P = {'Root': Q.identity()}, {}; H, C, N, D = (turn(p[k]) for k in 'HCND'); P['Hips'] = np.array(p['hip'], float); lay = p['ears']
        for n, r in (('Hips', H), ('Spine1', mid(H, C, .3)), ('Spine2', mid(H, C, .7)), ('Chest', C), ('Neck1', mid(C, N, .55)), ('Neck2', N), ('Head', D), ('Jaw', D * Q.from_euler('X', -p['jaw'], degrees=True)), ('EarL', D * Q.from_euler('X', lay, degrees=True)), ('EarR', D * Q.from_euler('X', lay, degrees=True))): R[n] = r
        for i in range(6): R[f'Tail{i + 1}'] = H * turn((p['tail'][0][i], p['tail'][1][i], 0))
        for n in s.names[1:]:
            if n in R and n != 'Hips' and s.par[n] in P: P[n] = P[s.par[n]] + R[s.par[n]].apply(o[n])
        return R, P
    def carried(s, L, R, P):
        """Where the trunk would have the toe, and its frame."""
        b = 'Chest' if L[0] == 'F' else 'Hips'; return P[b], R[b], s.toe[L] - s.J[b]
    def legs(s, R, P, paw):
        """paw: leg -> (toe in its own axes, heel, toes, how far it is on the ground)."""
        o = s.off; short = 0
        for L in LEGS:
            T, heel, toes, on = paw[L]; fore = L[0] == 'F'; j = lambda i: f'{L}{i}'; e = 5 if fore else 4; b = s.par[j(1)]; t = R[b]; f = t.apply([0, 0, -1.]); yaw = Q.from_euler('Y', np.arctan2(-f[0], -f[2])); base = mid(t, yaw, on); side = t.apply(X)
            foot = base * Q.from_euler('X', -heel, degrees=True); R[j(e)] = base * Q.from_euler('X', -toes, degrees=True); R[j(e - 1)] = foot; an = T - foot.apply(o[j(e)]); top = P[b] + t.apply(o[j(1)]); P[j(1)] = top
            if fore: want = t.inv().apply(an - top); a = np.degrees(np.arctan2(-want[2] - .06, -want[1])); R[j(1)] = t * Q.from_euler('X', np.clip(a * .42, -26, 26), degrees=True); top = top + R[j(1)].apply(o[j(2)]); i = 2
            else: i = 1
            pole = t.apply([0, 0, 1. if fore else -1.]); b1, b2 = o[j(i + 1)], o[j(i + 2)]; l1, l2 = np.linalg.norm(b1), np.linalg.norm(b2); v = an - top; d = np.linalg.norm(v); m = np.clip(d, abs(l1 - l2) * 1.05, (l1 + l2) * .995); short = max(short, d - m); u = v / d; q = unit(pole - u * (pole @ u)); c = (l1 * l1 + m * m - l2 * l2) / (2 * l1 * m); k = top + u * l1 * c + q * l1 * np.sqrt(max(0, 1 - c * c))
            R[j(i)] = aim(b1, k - top, side); R[j(i + 1)] = aim(b2, top + u * m - k, side); P[j(i)] = top; P[j(i + 1)] = k; P[j(e - 1)] = top + u * m; P[j(e)] = P[j(e - 1)] + foot.apply(o[j(e)])
        return short
    def play(s, keys, gap, fps=30):
        """[(R, P, short)] for each frame: every bone's turn and place in its own axes."""
        T = [k[0] for k in keys]; K = [dict(tail=[[0] * 6, [0] * 6], ears=-20, jaw=10) | k[1] for k in keys]; t = np.arange(int(round(T[-1] * fps)) + 1) / fps; I = lambda xs: PchipInterpolator(T, np.array(xs, float), axis=0)(t); tr = {k: I([q[k] for q in K]) for k in ('H', 'C', 'N', 'D', 'jaw', 'ears', 'tail')}; tr['hip'] = I([s.own(q['hip'], gap) for q in K]); at = lambda i: {k: v[i] for k, v in tr.items()}; pw = {}
        for L in LEGS:
            B, W, on, h = [], [], [], []
            for q in K:
                R, P = s.trunk(q | {'hip': s.own(q['hip'], gap)}); p, r, rest = s.carried(L, R, P); m, *v = q['paw'][L]; sd = -1 if L[-1] == 'L' else 1
                if m == 'b': x = rest + np.array([v[0] * sd, v[1], -v[2]]); g = p + r.apply(x); g[1] = max(g[1], s.toe[L][1]); h.append(v[3:5])
                else: g = s.own((v[0], 0, v[1]), gap); g[1] = s.toe[L][1]; x = r.inv().apply(g - p); h.append(v[2:4])
                B.append(x); W.append(g); on.append(m == 'w')
            pw[L] = I(B), I(W), np.clip(I(on), 0, 1), I(h)
        F = []
        for i in range(len(t)):
            R, P = s.trunk(at(i)); paw = {}
            for L in LEGS: B, W, on, h = (x[i] for x in pw[L]); p, r, _ = s.carried(L, R, P); g = (p + r.apply(B)) * (1 - on) + W * on; g[1] = max(g[1], s.toe[L][1]); paw[L] = g, h[0], h[1], on
            sh = s.legs(R, P, paw); F.append((R, P, sh))
        return t, F
def of(name, body): m = importlib.import_module(name + '_foe'); b = Prey(body); return b, m, *b.play(m.KEYS, m.GAP)
def stage(p, gap): p = np.asarray(p) * SIZE; return np.stack([-p[..., 0], p[..., 1], gap + p[..., 2]], -1)
class Held:
    """The same beast for tools/assets/pairs.py: `pos` and `rot` of each bone for every frame, in the axes of the men's takes and in metres."""
    def __init__(s, name):
        _, m, t, F = of(name, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets/body/hound.glb')); s.pos = {n: np.array([f[1][n] for f in F]) * SIZE + [0, 0, m.GAP] for n in F[0][1]}; s.rot = {n: np.array([f[0][n].as_matrix() for f in F]) for n in F[0][0]}
