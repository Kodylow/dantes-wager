"""python3 tools/assets/paws.py <leopard|lion|wolf|hound> <raw body.glb> <out.glb>
How the three beasts go, worked out from their feet: each paw stands still while it bears weight, then folds and swings; legs, shoulder blades, back, neck and tail follow.
One length is chest to rump. Pitch is nose up, yaw left, roll right side down, in degrees, all of the bone in the world and not against its parent."""
import sys, os, json, struct, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scipy.spatial.transform import Rotation as Q
from scipy.interpolate import PchipInterpolator
from glb import Out
FPS = 30; unit = lambda v: v / max(np.linalg.norm(v), 1e-9); LEGS = ('ForeL', 'ForeR', 'HindL', 'HindR')
def turn(p): return Q.from_euler('YXZ', [p[1], p[0], -p[2]], degrees=True)
def frame(d, p): d = unit(d); p = unit(p - d * (p @ d)); return np.stack([d, p, np.cross(d, p)], 1)
def mid(a, b, w): return a * Q.from_rotvec((a.inv() * b).as_rotvec() * w)
def aim(rest, now, pole): return Q.from_matrix(frame(now, pole) @ frame(rest, pole).T)
class Beast:
    def __init__(s, path):
        b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); N = g['nodes']; s.par, s.J, s.names = {}, {}, []
        def go(i, p, at):
            q = N[i]; nm = q['name']; at = at + np.array(q.get('translation', [0, 0, 0]), float); s.names.append(nm); s.par[nm] = p; s.J[nm] = at; [go(c, nm, at) for c in q.get('children', [])]
        go(0, None, np.zeros(3)); s.off = {n: s.J[n] - s.J[s.par[n]] if s.par[n] else s.J[n] for n in s.names}; s.toe = {}
        for k, e in (('Fore', 5), ('Hind', 4)): m = np.mean([s.J[f'{k}{x}{e}'] * [-1 if x == 'L' else 1, 1, 1] for x in 'LR'], 0); s.toe[k + 'L'], s.toe[k + 'R'] = m * [-1, 1, 1], m
    def pose(s, p):
        """p: hip (x, y, z off its place), H C N D (hips, chest, neck, head), jaw, ears, tail (n pitches, n yaws), paw {leg: (x, y, z off its place, lift of the heel, droop of the toes)}. Gives every bone's turn in the world."""
        J, o = s.J, s.off; R, P = {}, {}; H, C, N, D = (turn(p[k]) for k in 'HCND'); P['Hips'] = J['Hips'] + p['hip']; R['Root'] = Q.identity(); short = 0
        for n, r in (('Hips', H), ('Spine1', mid(H, C, .3)), ('Spine2', mid(H, C, .7)), ('Chest', C), ('Neck1', mid(C, N, .55)), ('Neck2', N), ('Head', D), ('Jaw', D * Q.from_euler('X', -p['jaw'], degrees=True)), ('EarL', D * Q.from_euler('X', p['ears'], degrees=True)), ('EarR', D * Q.from_euler('X', p['ears'], degrees=True))): R[n] = r
        for i in range(6): R[f'Tail{i + 1}'] = turn((p['tail'][0][i], p['tail'][1][i], 0))
        for n in s.names[1:]:
            if n in R and n != 'Hips' and s.par[n] in P: P[n] = P[s.par[n]] + R[s.par[n]].apply(o[n])
        for L in LEGS:
            f = p['paw'][L]; T = s.toe[L] + f[:3]; fore = L[0] == 'F'; j = lambda i: f'{L}{i}'; e = 5 if fore else 4; foot = Q.from_euler('X', -f[3], degrees=True); R[j(e)] = Q.from_euler('X', -f[4], degrees=True); R[j(e - 1)] = foot; an = T - foot.apply(o[j(e)]); b = s.par[j(1)]; top = P[b] + R[b].apply(o[j(1)])
            if fore:
                want = an - top; a = np.degrees(np.arctan2(-want[2] - .06, -want[1])); R[j(1)] = R[b] * Q.from_euler('X', np.clip(a * .42, -26, 26), degrees=True); top = top + R[j(1)].apply(o[j(2)]) - [0, .0, 0]; i = 2
            else: i = 1
            pole = np.array([0, 0, 1.]) if fore else np.array([0, 0, -1.]); b1, b2 = o[j(i + 1)], o[j(i + 2)]; l1, l2 = np.linalg.norm(b1), np.linalg.norm(b2); v = an - top; d = np.linalg.norm(v); m = np.clip(d, abs(l1 - l2) * 1.05, (l1 + l2) * .995); short = max(short, d - m); u = v / d; q = unit(pole - u * (pole @ u)); c = (l1 * l1 + m * m - l2 * l2) / (2 * l1 * m); k = top + u * l1 * c + q * l1 * np.sqrt(max(0, 1 - c * c))
            side = np.array([1., 0, 0]); R[j(i)] = aim(b1, k - top, side); R[j(i + 1)] = aim(b2, top + u * m - k, side)   # turned about the line across the body: a thigh may point straight ahead, but never straight out
        return R, P['Hips'], short
key = lambda t, T, xs, ys: PchipInterpolator(np.array(xs) * T, np.array(ys, float), axis=0)(t)
def step(u, phase, duty, stride, lift, fore, reach=0., fling=0.):
    """Where a paw is at u of the round: along (forward is -z), up, heel, toes."""
    p = (u - phase) % 1; L = stride * duty
    if p < duty: q = p / duty; return -L / 2 + L * q - reach, 0., np.interp(q, [0, .25, .6, 1], [-12, -4, 6, 42]), np.interp(q, [0, .85, 1], [0, 0, 12])
    q = (p - duty) / (1 - duty); e = q * q * (3 - 2 * q); return L / 2 - L * e - reach - .04 * np.sin(np.pi * q) + fling * (np.interp(q, [0, .22, .5, 1], [0, 1, 0, 0]) - np.interp(q, [0, .5, .80, 1], [0, 0, 1, 0])), lift * np.sin(np.pi * q ** .8), np.interp(q, [0, .3, .65, 1], [42, 88 if fore else 70, 38, -12]), np.interp(q, [0, .25, .7, 1], [12, 70 if fore else 50, 10, 0])
def rest(**k): return {**dict(hip=[0, 0, 0], H=[0, 0, 0], C=[0, 0, 0], N=[0, 0, 0], D=[0, 0, 0], jaw=0., ears=0., tail=[[0] * 6, [0] * 6], paw={L: [0, 0, 0, 0, 0] for L in LEGS}), **k}
TAU = 2 * np.pi; sn = lambda x: np.sin(TAU * x)
def tail(u, base, curl, sway, k=1, lag=.12): return [[base + curl * i for i in range(6)], [sway * (.4 + .25 * i) * sn(k * u - lag * i) for i in range(6)]]
class Way:
    """What each does its own way. shut: how far its jaw stands open at rest."""
    def __init__(s, who): s.who = who; s.shut = {'leopard': 0, 'lion': 24, 'wolf': 5, 'hound': 5}[who]; s.cat = who not in ('wolf', 'hound'); s.head = {'leopard': 22, 'lion': 0, 'wolf': 0, 'hound': 0}[who]; s.tl = {'leopard': 10, 'lion': 4, 'wolf': 0, 'hound': 6}[who]
    def stand(s, u):
        b = sn(3 * u); w = .5 - .5 * np.cos(TAU * u); return rest(hip=[.018 * sn(u), -.012 + .003 * b, 0], H=[0, 0, 2.5 * sn(u)], C=[.6 * b, 3 * sn(u + .1), -1.5 * sn(u)], N=[4 + 1.2 * b, 10 * sn(u + .05), 0], D=[s.head + 2 * sn(2 * u), 20 * sn(u), 3 * sn(u + .2)], jaw=6 + 3 * b - s.shut, ears=6 * max(0, sn(2 * u + .3)) ** 8, tail=tail(u, s.tl, 1.5, 9, 2), paw={'ForeL': [0, 0, -.05, 0, 0], 'ForeR': [0, 0, .04, 2, 0], 'HindL': [0, 0, .06, 4, 0], 'HindR': [0, 0, -.05, 0, 0]})
    def prowl(s, u):
        """The shoulders roll over a head that does not move."""
        duty = .66; st = 1.12; paw = {}; low = .075 if s.cat else .045
        for L, o in zip(('HindL', 'ForeL', 'HindR', 'ForeR'), (0, .22, .5, .72)): z, y, h, t = step(u, o, duty, st, .085 if s.cat else .11, L[0] == 'F', .03 if L[0] == 'F' else .02); paw[L] = [(.022 if L[-1] == 'L' else -.022), y, z, h, t]
        dip = -8 if s.cat else -20; return rest(hip=[.012 * sn(u + .1), -low + .010 * sn(2 * u + .1), 0], H=[-2 + 1.2 * sn(2 * u), 4 * sn(u + .15), 5 * sn(u + .05)], C=[1 + 1.4 * sn(2 * u + .3), -4 * sn(u + .15), -5 * sn(u + .30)], N=[dip + 1.5 * sn(2 * u + .3), 2 * sn(u), 0], D=[s.head - 4 + (4 if s.cat else -2), 1.5 * sn(u), 0], jaw=(3 if s.cat else 10) - s.shut, ears=-8, tail=tail(u, s.tl + (4 if s.cat else 8), 3 if s.cat else 0, 7), paw=paw)
    def run(s, u):
        """Gathered with the hind feet past the fore, then flung out at full length."""
        far = s.who == 'hound'; paw = {}; st = 2.7 if far else 2.05; g = sn(u + .06)   # a courser is twice in the air: once gathered, once flung out
        for L, o, d in ((('ForeR', .0, .19), ('ForeL', .09, .19), ('HindL', .47, .20), ('HindR', .54, .20)) if far else (('ForeR', .0, .25), ('ForeL', .13, .25), ('HindL', .52, .26), ('HindR', .62, .26))):
            fore = L[0] == 'F'; z, y, h, t = step(u, o, d, st, .30 if fore else .26, fore, (.16 if fore else .02) if far else .10 if fore else .04, .24 if far else .13); q = ((u - o) % 1 - d) / (1 - d); y += 0 if q < 0 else (.09 if far else .05) * np.sin(np.pi * q); paw[L] = [(.035 if L[-1] == 'L' else -.035), y, z, h, t]
        k = 1.65 if far else 1; c = np.cos(TAU * (u - (.29 if far else .33))); up = .05 * np.cos(TAU * (u - .40)) + .015 * np.cos(2 * TAU * (u - .1))   # c: 1 when gathered under himself
        if far: up = .055 * np.cos(2 * TAU * (u - .31)) - .02
        return rest(hip=[0, -.055 + up, -.02 * c], H=[(17 if s.cat else 13) * c * k + 1, 0, 3 * g], C=[-(13 if s.cat else 9) * c * k, 0, -3 * g], N=[(-6 if s.cat else -4) + 6 * c * k, 0, 0], D=[s.head - 5 - 2 * c, 0, 0], jaw=(20 if s.cat else 26) + 6 * c - s.shut, ears=-26, tail=[[-(38 if s.cat else 42) + 3 * i + 14 * np.cos(TAU * (u - .45 - .07 * i)) for i in range(6)], [6 * sn(u - .1 * i) for i in range(6)]], paw=paw)
    def crouch(s, u):
        """Flat to the ground, elbows up past the back, everything still but the end of the tail."""
        b = sn(3 * u); q = max(0, sn(2 * u)) ** 6 * np.sin(TAU * 9 * u); w = .004 * np.sin(TAU * 8 * u) * max(0, sn(u + .5)) ** 4
        return rest(hip=[w * 2, -.20 + .003 * b, .03], H=[-7, 0, 40 * w], C=[-3 + .5 * b, 0, -40 * w], N=[-16 + .5 * b, 5 * sn(u), 0], D=[s.head + 6, 9 * sn(u), 0], jaw=4 + 2 * b - s.shut, ears=-24, tail=[[s.tl - 26, -34, -34, -30, -26, -24], [3 * sn(u), 4 * sn(u), 6 * sn(u), 9 * sn(u - .1), 12 * sn(u) + 16 * q, 14 * sn(u) + 34 * q]], paw={'ForeL': [-.02, 0, -.10, 6, 0], 'ForeR': [.02, 0, .02, 10, 0], 'HindL': [-.03, 0, .06, 16, 4], 'HindR': [.03, 0, -.05, 8, 0]})
    def roar(s, u):
        """The whole chest behind it: the neck goes out, the jaw drops, and it shakes him."""
        r = np.sin(TAU * 31 * u) * .5 + np.sin(TAU * 47 * u) * .35; b = sn(u); return rest(hip=[0, -.05 + .008 * b, .03], H=[-1, 0, 1.5 * sn(u + .2)], C=[-1 + 1.5 * b, 0, -1 * sn(u)], N=[(-2 if s.cat else -12) + 4 * b, 9 * sn(u + .1), .8 * r], D=[s.head + (13 if s.cat else 6) + 4 * b + .7 * r, 14 * sn(u), 2 * r], jaw=(50 if s.who == 'lion' else 42) + 4 * b + 1.6 * r - s.shut, ears=-32, tail=tail(u, s.tl - 12, -3, 12, 2), paw={'ForeL': [-.035, 0, -.09, -3, 0], 'ForeR': [.035, 0, -.04, 0, 0], 'HindL': [-.03, 0, .08, 8, 0], 'HindR': [.03, 0, .0, 3, 0]})
    def sit(s, u):
        b = sn(3 * u); return rest(hip=[0, -.44, -.12], H=[44, 0, 1.5 * sn(u)], C=[31 + .8 * b, 2 * sn(u), 0], N=[22 + b, 8 * sn(u), 0], D=[s.head + 2, 16 * sn(u + .05), 4 * sn(u + .2)], jaw=8 + 4 * b - s.shut, ears=5 * max(0, sn(2 * u)) ** 6, tail=[[-6, -34, -46, -48, -46, -44], [12, 24, 40, 60 + 5 * sn(u), 80 + 8 * sn(u), 96 + 10 * sn(u)]], paw={'ForeL': [.01, 0, .10, 0, 0], 'ForeR': [-.01, 0, .10, 0, 0], 'HindL': [-.05, 0, -.30, -18, 0], 'HindR': [.05, 0, -.30, -18, 0]})
def shot(keys, sec):
    """A thing done once: whole poses at moments, passed through smoothly."""
    ts = [k[0] for k in keys]
    def at(u):
        def mix(xs): return PchipInterpolator(ts, np.array(xs, float), axis=0)(u * sec)
        p = {k: mix([q[k] for _, q in keys]) for k in ('hip', 'H', 'C', 'N', 'D', 'jaw', 'ears', 'tail')}; p['paw'] = {L: mix([q['paw'][L] for _, q in keys]) for L in LEGS}; return p
    return at
def once(w):
    """The spring, and the stop: root travels, in lengths."""
    c = w.crouch(.25); st = w.stand(0); s = w.shut; h = w.head; feet = lambda **k: {**{L: [0, 0, 0, 0, 0] for L in LEGS}, **k}
    fly = rest(hip=[0, .34, 0], H=[14, 0, 0], C=[10, 0, 0], N=[4, 0, 0], D=[h + 2, 0, 0], jaw=46 - s, ears=-30, tail=[[-50, -46, -40, -30, -20, -10], [0] * 6], paw=dict(ForeL=[-.07, .52, -.46, 10, -35], ForeR=[.07, .46, -.40, 10, -35], HindL=[0, .16, .42, 75, 50], HindR=[0, .18, .46, 75, 50]))
    off = rest(hip=[0, -.02, -.06], H=[24, 0, 0], C=[26, 0, 0], N=[8, 0, 0], D=[h + 2, 0, 0], jaw=26 - s, ears=-30, tail=[[-10, -16, -20, -20, -18, -14], [0] * 6], paw=dict(ForeL=[-.03, .36, -.16, 60, 40], ForeR=[.03, .30, -.12, 60, 40], HindL=[0, 0, .14, 36, 8], HindR=[0, 0, .10, 36, 8]))
    down = rest(hip=[0, .02, 0], H=[-30, 0, 0], C=[-16, 0, 0], N=[8, 0, 0], D=[h + 6, 0, 0], jaw=40 - s, ears=-30, tail=[[-60, -66, -60, -50, -40, -30], [0] * 6], paw=dict(ForeL=[-.05, 0, -.14, -8, 0], ForeR=[.05, 0, -.10, -8, 0], HindL=[-.03, .30, .02, 60, 40], HindR=[.03, .34, .06, 60, 40]))
    land = rest(hip=[0, -.22, .02], H=[-6, 0, 0], C=[-8, 0, 0], N=[-4, 0, 0], D=[h + 6, 0, 0], jaw=30 - s, ears=-30, tail=[[-30, -40, -40, -34, -30, -20], [0] * 6], paw=dict(ForeL=[-.05, 0, -.06, 10, 0], ForeR=[.05, 0, .0, 10, 0], HindL=[-.04, 0, -.16, 0, 0], HindR=[.04, 0, -.12, 0, 0]))
    skid = rest(hip=[0, -.20, .10], H=[16, 0, 6], C=[6, 8, 5], N=[14, 6, 0], D=[h + 4, 0, 0], jaw=34 - s, ears=-34, tail=[[-70, -64, -50, -40, -30, -20], [10, 14, 18, 20, 20, 20]], paw=dict(ForeL=[-.08, 0, -.30, -26, -8], ForeR=[.08, 0, -.24, -26, -8], HindL=[-.07, 0, -.30, -20, -8], HindR=[.07, 0, -.22, -20, -8]))
    hit = rest(hip=[0, -.10, -.10], H=[-8, 0, -6], C=[-2, -14, -10], N=[-14, -26, -18], D=[h - 10, -30, -24], jaw=14 - s, ears=-34, tail=[[-80, -70, -40, -20, 0, 10], [0] * 6], paw=dict(ForeL=[-.10, 0, -.04, 4, 0], ForeR=[.08, 0, .06, 10, 0], HindL=[-.05, .10, .0, 30, 20], HindR=[.05, 0, -.06, 0, 0]))
    slump = rest(hip=[.02, -.24, .0], H=[-2, 0, 5], C=[-10, -6, 6], N=[-26, -10, 10], D=[h - 14, -8, 10], jaw=26 - s, ears=-20, tail=tail(0, w.tl, 2, 0), paw=dict(ForeL=[-.12, 0, -.10, 0, 0], ForeR=[.10, 0, .04, 8, 0], HindL=[-.07, 0, -.10, 0, 0], HindR=[.06, 0, .04, 10, 0]))
    shake = rest(hip=[-.02, -.12, 0], H=[0, 0, -4], C=[-4, 4, -5], N=[-12, 16, -14], D=[h - 2, 24, -20], jaw=16 - s, ears=-10, tail=tail(.3, w.tl, 2, 8), paw=slump['paw'])
    return {'pounce': (1.5, shot([(0, c), (.22, {**c, 'hip': [0, -.25, .07], 'H': [-10, 0, 0]}), (.42, off), (.66, fly), (.90, down), (1.06, land), (1.5, c)], 1.5), [(0, 0), (.22, -.02), (.42, .22), (.90, 2.35), (1.06, 2.62), (1.5, 2.66)], [.92]), 'skid': (2.6, shot([(0, w.run(.3)), (.16, skid), (.55, skid), (.66, hit), (1.0, slump), (1.5, shake), (1.9, {**slump, 'D': [h - 6, -20, 16], 'N': [-16, -14, 10]}), (2.6, st)], 2.6), [(0, 0), (.16, .5), (.55, 1.45), (.66, 1.62), (.85, 1.50), (2.6, 1.50)], [.64])}
def main(who, body, out):
    b = Beast(body); w = Way(who); o = Out(); idx = {n: i for i, n in enumerate(b.names)}; marks = {}; o.g['animations'] = []; o.g['nodes'] = [{'name': n} for n in b.names]; o.g['scenes'][0]['nodes'] = [0]
    for n in b.names[1:]: o.g['nodes'][idx[b.par[n]]].setdefault('children', []).append(idx[n])
    S = {'stand': (6., w.stand, 0, []), 'prowl': (1.2, w.prowl, 1.12 / 1.2, []), 'run': (.5, w.run, (2.7 if who == 'hound' else 2.05) / .5, []), 'crouch': (5., w.crouch, 0, []), 'roar': (2., w.roar, 0, []), 'sit': (6., w.sit, 0, []), **once(w)}
    def put(k, n, F, z, hit, loop):
        t = np.arange(n) / FPS; ch, sm = [], []; T = o.acc(t.astype('f4'), 'SCALAR', mm=True)
        def add(node, path, a, kind): sm.append({'input': T, 'output': o.acc(np.asarray(a, 'f4'), kind), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': idx[node], 'path': path}})
        add('Root', 'translation', z, 'VEC3'); add('Hips', 'translation', np.stack([f[1] for f in F]) / b.J['Hips'][1], 'VEC3')
        for j in b.names[1:]: q = np.stack([(f[0][b.par[j]].inv() * f[0][j]).as_quat() for f in F]); g = np.sign((q[1:] * q[:-1]).sum(1)); q[1:] *= np.cumprod(np.where(g == 0, 1, g))[:, None]; add(j, 'rotation', q, 'VEC4')
        o.g['animations'].append({'name': k, 'channels': ch, 'samplers': sm}); print(f"{k:18s}{(n - 1) / FPS:6.2f} s  short {max(f[2] for f in F):.3f}"); return {'dur': round((n - 1) / FPS, 3), 'hit': hit, 'loop': loop, 'travel': np.round(z[-1], 3).tolist(), 'root': np.round(z[:, [0, 2]], 3).tolist(), 'plant': {'left': [], 'right': []}}
    for name, (sec, at, go, hit) in S.items():
        n = int(round(sec * FPS)) + 1; F = [b.pose(at(i / (n - 1))) for i in range(n)]; t = np.arange(n) / FPS; z = np.zeros((n, 3)); z[:, 2] = -(t * go if not isinstance(go, list) else PchipInterpolator(*np.array(go).T)(t)); marks[f'{who}/{name}'] = put(f'{who}/{name}', n, F, z, hit, not isinstance(go, list))
    if who == 'hound':
        import prey
        for name in prey.KILLS:   # where it goes is in its hips: it dies on a stage, from the place where it stood
            _, _, t, F = prey.of(name, body); n = len(t); F = [(r, p['Hips'], sh) for r, p, sh in F]; marks[f'{who}/{name}'] = put(f'{who}/{name}', n, F, np.zeros((n, 3)), [], False)
    o.save(out); json.dump(marks, open(os.path.splitext(out)[0] + '.json', 'w'), separators=(',', ':'))
if __name__ == '__main__': main(*sys.argv[1:4])
