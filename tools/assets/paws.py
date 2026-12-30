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
        for n, r in (('Hips', H), ('Spine1', mid(H, C, .3)), ('Spine2', mid(H, C, .7)), ('Chest', C), ('Neck1', mid(C, N, .55)), ('Neck2', N), ('Head', D), ('Jaw', D * Q.from_euler('X', -(max(p['jaw'] + s.shut, 0) * s.gape - s.shut), degrees=True)), ('EarL', D * Q.from_euler('X', p['ears'], degrees=True)), ('EarR', D * Q.from_euler('X', p['ears'], degrees=True))): R[n] = r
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
    # All three were grown with their jaws open: so many degrees shut them.
    def __init__(s, who): s.who = who; s.shut = {'leopard': 27, 'lion': 26, 'wolf': 25, 'hound': 5}[who]; s.gape = {'wolf': .74, 'lion': .8, 'leopard': .8}.get(who, 1); s.cat = who not in ('wolf', 'hound'); s.head = {'leopard': 0, 'lion': 0, 'wolf': 0, 'hound': 0}[who]; s.tl = {'leopard': 10, 'lion': 4, 'wolf': 0, 'hound': 6}[who]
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
    def stalk(s, u):
        """She has him. The head hangs under the shoulders and stays where it is, as if nailed to him, and the blades of the shoulders climb over it by turns."""
        duty = .72; st = .86; paw = {}
        for L, o in zip(('HindL', 'ForeL', 'HindR', 'ForeR'), (0, .24, .5, .74)): z, y, h, t = step(u, o, duty, st, .10, L[0] == 'F', .05 if L[0] == 'F' else .0); paw[L] = [(.05 if L[-1] == 'L' else -.05), y, z, h, t]
        br = sn(2 * u); return rest(hip=[.016 * sn(u + .1), -.125 + .008 * sn(2 * u + .1), .0], H=[3 + 1.2 * sn(2 * u), 5 * sn(u + .15), 7 * sn(u + .05)], C=[-7 + 1.4 * sn(2 * u + .3), -5 * sn(u + .15), -8 * sn(u + .30)], N=[-30 + 1.2 * sn(2 * u + .3), 2.5 * sn(u + .5), 0], D=[s.head + 2, 1.2 * sn(u + .5), 1.5 * sn(u)], jaw=13 + 3 * br + 1.2 * sn(19 * u) - s.shut, ears=-26 + 3 * sn(u), tail=tail(u, 14, 1, 5), paw=paw)
    def snap(s, u):
        """At the run, and every second stride the neck shoots out and the teeth meet on what was there."""
        v = 2 * u % 1; p = s.run(v); k = np.interp(u, [0, .30, .44, .50, .56, .74, 1], [0, 0, 1, 1, .9, .1, 0]); j = np.interp(u, [0, .22, .42, .485, .50, .60, .78, 1], [30, 34, 62, 66, 0, 4, 34, 30]); p['N'] = np.array(p['N']) + [9 * k, 7 * k * sn(u * 1.5), 0]; p['D'] = np.array(p['D']) + [-6 * k, -9 * k, 16 * k]; p['C'] = np.array(p['C']) + [3 * k, 0, 0]; p['hip'] = [p['hip'][0], p['hip'][1], p['hip'][2] - .05 * k]; p['jaw'] = j - s.shut; return p
    def gather(s, u):
        """Haunches down and wound tight, held: she treads, she shakes with it, the lips and the ears do not rest."""
        b = sn(3 * u); q = .5 * np.sin(TAU * 23 * u) + .35 * np.sin(TAU * 37 * u); tr = np.maximum(0, sn(2 * u)); tl = np.maximum(0, -sn(2 * u)); return rest(hip=[.012 * sn(2 * u), -.25 + .006 * b, .09], H=[-13 + .4 * q, 0, 4 * sn(2 * u)], C=[2 + 1.2 * b, 0, -3 * sn(2 * u)], N=[-20 + 1.5 * b + .3 * q, 1.5 * sn(u), 0], D=[s.head + 10 + .5 * q, 1.5 * sn(u), 1.2 * q], jaw=26 + 5 * b + 1.8 * q - s.shut, ears=-34 + 5 * np.maximum(0, sn(5 * u)) ** 4, tail=[[-22 + 2 * q, -12, -4, 2, 6, 8 + 3 * q], [5 * sn(u - .1 * i) for i in range(6)]], paw={'ForeL': [-.05, 0, -.16, 4, 0], 'ForeR': [.05, 0, -.10, 6, 0], 'HindL': [-.05, .035 * tr, .10, 14 + 20 * tr, 4], 'HindR': [.05, .035 * tl, .02, 12 + 20 * tl, 4]})
    def scramble(s, u):
        """Up over a bank by the claws: one forepaw is thrown up and drags her after it, then the other, and the hind feet tear at the earth."""
        paw = {}; a = sn(u); up = 38
        for L, o in (('ForeL', 0.), ('ForeR', .5)): q = (u - o) % 1; k = np.interp(q, [0, .18, .36, .9, 1], [0, .8, 1, .1, 0]); lift = np.interp(q, [0, .2, .36, .5, 1], [0, 1, 0, 0, 0]); paw[L] = [(-.05 if L[-1] == 'L' else .05), .30 + .36 * k + .06 * lift, -.12 - .24 * k, 20 + 40 * lift, 20 * lift - 14]
        for L, o in (('HindL', .55), ('HindR', .05)): q = (u - o) % 1; k = np.interp(q, [0, .2, .4, 1], [0, .7, 1, 0]); lift = np.interp(q, [0, .2, .4, 1], [0, 1, 0, 0]); paw[L] = [(-.04 if L[-1] == 'L' else .04), .02 + .24 * k + .05 * lift, .16 - .22 * k, 30 + 30 * lift, 14 * lift]
        return rest(hip=[.02 * a, -.02 + .05 * sn(2 * u), 0], H=[up, 5 * a, 6 * a], C=[up + 4 + 3 * sn(2 * u), -7 * a, -8 * a], N=[up - 12 + 5 * sn(2 * u + .2), 3 * a, 0], D=[s.head + 12, 0, 4 * a], jaw=34 + 8 * sn(2 * u) - s.shut, ears=-30, tail=[[-10 + 8 * sn(2 * u - .1 * i) for i in range(6)], [12 * sn(u - .1 * i) for i in range(6)]], paw=paw)
    def howl(s, u):
        """The chest lifts, the throat opens to the sky, and it goes on as long as there is breath in her."""
        k = np.interp(u, [0, .16, .80, 1], [0, 1, 1, 0]); k = k * k * (3 - 2 * k); v = k * (.6 * np.sin(TAU * 26 * u) + 2 * sn(2 * u)); p = s.stand(0); return rest(hip=[0, -.03 * k, .05 * k], H=[2 * k, 0, 0], C=[9 * k, 0, 0], N=[4 + 44 * k + .4 * v, 3 * k * sn(u), 0], D=[s.head + 62 * k + v, 4 * k * sn(u), 0], jaw=8 + 26 * k + .5 * v - s.shut, ears=-30 * k, tail=tail(u, 4 + 8 * k, 2, 4), paw=p['paw'])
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
    more = {}
    if w.who == 'wolf':
        run = w.run; fly = {**fly, 'jaw': 78 - s, 'H': [16, 0, 0], 'C': [8, 0, 0], 'N': [-6, 0, 0], 'D': [h - 8, 0, 0], 'paw': dict(ForeL=[-.09, .40, -.58, 0, -40], ForeR=[.09, .34, -.50, 0, -40], HindL=[-.02, .14, .50, 80, 50], HindR=[.02, .17, .54, 80, 50])}; down = {**down, 'jaw': 62 - s}; off = {**off, 'jaw': 44 - s}
        ram = rest(hip=[0, -.10, .0], H=[4, 6, 12], C=[-10, 16, 26], N=[-34, 34, 20], D=[h - 26, 40, 16], jaw=4 - s, ears=-40, tail=[[-30] * 6, [0] * 6], paw=dict(ForeL=[-.04, .10, -.30, 20, 0], ForeR=[.06, 0, .06, 20, 0], HindL=[-.03, 0, .22, 40, 14], HindR=[.03, .06, .12, 60, 30]))
        out = rest(hip=[0, -.06, .0], H=[-6, -4, -8], C=[6, -8, -14], N=[10, -16, -20], D=[h, -20, -26], jaw=58 - s, ears=-34, tail=[[-40] * 6, [0] * 6], paw=dict(ForeL=[-.03, 0, -.10, 0, 0], ForeR=[.04, .20, -.34, 10, -20], HindL=[-.03, .12, .0, 60, 40], HindR=[.03, 0, -.10, 8, 0]))
        more['burst'] = (.9, shot([(0, run(.0)), (.20, ram), (.36, ram), (.56, out), (.9, run(.9 / .5 % 1))], .9), [(0, 0), (.2, .8), (.36, 1.35), (.9, 3.4)], [.28])
        slide = rest(hip=[0, -.27, .06], H=[10, 14, 8], C=[2, 10, 4], N=[8, -14, 0], D=[h + 6, -20, -4], jaw=56 - s, ears=-34, tail=[[-46, -40, -30, -20, -10, 0], [-14, -20, -24, -26, -26, -26]], paw=dict(ForeL=[-.12, 0, -.34, -22, -10], ForeR=[.12, 0, -.24, -22, -10], HindL=[-.10, 0, -.26, -14, -8], HindR=[.10, 0, -.12, -14, -8]))
        more['land'] = (1.2, shot([(0, down), (.14, {**land, 'hip': [0, -.30, .0], 'jaw': 52 - s}), (.30, slide), (.62, {**slide, 'H': [6, 20, 10]}), (.86, w.gather(.0)), (1.2, w.gather(.17))], 1.2), [(0, 0), (.14, .42), (.62, 1.6), (.86, 1.75), (1.2, 1.76)], [.12])
    return {**more, 'pounce': (1.5, shot([(0, c), (.22, {**c, 'hip': [0, -.25, .07], 'H': [-10, 0, 0]}), (.42, off), (.66, fly), (.90, down), (1.06, land), (1.5, c)], 1.5), [(0, 0), (.22, -.02), (.42, .22), (.90, 2.35), (1.06, 2.62), (1.5, 2.66)], [.92]), 'skid': (2.6, shot([(0, w.run(.3)), (.16, skid), (.55, skid), (.66, hit), (1.0, slump), (1.5, shake), (1.9, {**slump, 'D': [h - 6, -20, 16], 'N': [-16, -14, 10]}), (2.6, st)], 2.6), [(0, 0), (.16, .5), (.55, 1.45), (.66, 1.62), (.85, 1.50), (2.6, 1.50)], [.64])}
def main(who, body, out):
    b = Beast(body); w = Way(who); b.shut, b.gape = w.shut, w.gape; o = Out(); idx = {n: i for i, n in enumerate(b.names)}; marks = {}; o.g['animations'] = []; o.g['nodes'] = [{'name': n} for n in b.names]; o.g['scenes'][0]['nodes'] = [0]
    for n in b.names[1:]: o.g['nodes'][idx[b.par[n]]].setdefault('children', []).append(idx[n])
    S = {'stand': (6., w.stand, 0, []), 'prowl': (1.2, w.prowl, 1.12 / 1.2, []), 'run': (.5, w.run, (2.7 if who == 'hound' else 2.05) / .5, []), 'crouch': (5., w.crouch, 0, []), 'roar': (2., w.roar, 0, []), 'sit': (6., w.sit, 0, []), **({'stalk': (1.5, w.stalk, .86 / 1.5, []), 'snap': (1., w.snap, 4.1, [.49]), 'gather': (2., w.gather, 0, []), 'scramble': (.8, w.scramble, 0, []), 'howl': (4., w.howl, 0, [])} if who == 'wolf' else {}), **once(w)}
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
