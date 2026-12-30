"""python3 spear.py <folder of takes> <folder out> [names] : the spear of Achilles, from films of a man with a spear (film.py, card/watch.sh). Both hands lie on one shaft, and the shaft is where the two hands are: the body model sees no spear, but it sees both fists.
Out come takes of 77 joints for tools/assets/clips.py, facing the man he strikes, at half the film's pace (the films are four times too slow, so a second here is half a second of his)."""
import sys, os, numpy as np, torch; H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(H, '../blender'), os.path.join(H, '../assets')]
import fit as F; from fit import fit, T, by, rebuilt, ease, ground, still_feet; from figure import AT, GRIP, SOMA; from scipy.interpolate import PchipInterpolator as I; from scipy.ndimage import gaussian_filter1d as soft
def wants(P, was=F.wants):
    """Of the hands only the middle of the fist is believed; how a fist lies on a thin shaft the model guesses, and the shaft itself says it better."""
    return [(n, p, c, w if n[-4:] != 'Hand' else .4) for n, p, c, w in was(P) if n[-4:] != 'Hand' or not any(p)] + [(s + 'Hand', (k * GRIP[0], GRIP[1], 0), palm(P, s), 4) for s, k in (('Left', 1), ('Right', -1))]
F.wants = wants
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
# film; whether the man in it leads with his other hand; from, to: seconds of the film; `on`: (from, to, 1 or -1), when the left hand holds the shaft ahead of the right or behind it; `at`: (second, yaw to the left, pitch up), where the hands alone don't say how the shaft lies; `hit`: the second that must point straight at him; `aim`: the pitch it has then.
CLIPS = dict(
 thrust=dict(film='jab-3', other=1, a=0, z=6, on=[(0, 6, 1)], hit=4.0),
 high=dict(film='high-2', other=0, a=.8, z=6, on=[(0, 6, 1)], hit=3.4, push=[(2.3, 0), (2.9, .06), (3.35, .4), (4.0, .4), (4.6, .15), (5.2, 0)]),
 pelian=dict(film='lunge-1', other=0, a=1.7, z=6, on=[(1.7, 4.12, 1), (4.75, 6, -1)], hit=5.2, near=.92),
 rip=dict(film='rip-2', other=1, a=0, z=3.4, on=[(0, 3.4, 1)], hit=1.8),
 whirl=dict(film='sweep-1', other=1, a=1.2, z=5.4, on=[(1.2, 5.4, 1)], hit=4.8),
 throw=dict(film='throw-1', other=0, a=.4, z=5, on=[], at=[(0, 0, 3), (2.4, 0, 2), (3.0, 0, 4), (3.3, 0, -6), (3.8, 25, -30), (4.6, 40, -50)], hit=3.0, still=-90))
def mirror(P):
    Q = P.copy(); Q[..., 2] *= -1
    for i, n in enumerate(SOMA):
        m = n.replace('Left', '#').replace('Right', 'Left').replace('#', 'Right'); Q[:, AT[m]] = P[:, i] * [1, 1, -1]
    return Q
palm = lambda P, s: (P[:, AT[s + 'HandMiddle1']] + P[:, AT[s + 'HandIndex2']] + P[:, AT[s + 'HandPinky2']] + P[:, AT[s + 'HandMiddle3']]) / 4
def shaft(P, t, c):
    """Which way the point lies, in every picture, and how surely the left hand is on the wood."""
    v = palm(P, 'Left') - palm(P, 'Right'); L = np.linalg.norm(v, axis=1); w = np.zeros(len(t)); D = np.zeros_like(v)
    for a, z, s in c['on']: k = (t >= a) & (t <= z); D[k] = unit(v[k]) * s; w[k] = np.clip((L[k] - .3) / .3, 0, 1)
    return D, w
def drawn(P, D, most, on, t):
    """Where his fists are further apart than `most` he has his rear arm stretched out behind him, which this grip cannot do with the point ahead: the fist comes up the shaft and the elbow bends, high and out."""
    P = P.copy(); l, r = palm(P, 'Left'), palm(P, 'Right'); s = ((l - r) * D).sum(1); w = soft(np.any([(t >= a) & (t <= z) & (g > 0) for a, z, g in on], 0).astype(float), 3); go = D * (np.maximum(s - most, 0) * w)[:, None]; go[:, 1] += np.linalg.norm(go, axis=1) * .25
    A, E, W = (AT['Right' + x] for x in ('Arm', 'ForeArm', 'Hand')); la, lc = (np.linalg.norm(P[:, a] - P[:, b], axis=1).mean() for a, b in ((A, E), (E, W))); H = P[:, W] + go; v = H - P[:, A]; L = np.linalg.norm(v, axis=1); M = np.minimum(L, (la + lc) * .985); d = unit(v); x = (la ** 2 - lc ** 2 + M ** 2) / (2 * M); pole = np.array([-.75, .45, -.5]); pole = unit(pole - (d @ pole)[:, None] * d); e = P[:, A] + d * x[:, None] + pole * np.sqrt(np.maximum(la ** 2 - x ** 2, 0))[:, None]
    k = np.clip(np.linalg.norm(go, axis=1) / .1, 0, 1)[:, None]; P[:, E] = P[:, E] * (1 - k) + e * k; f = [i for i, n in enumerate(SOMA) if n.startswith('RightHand')]; P[:, f] += go[:, None]; return P
def driven(P, D, push):
    """The rear fist goes further along the shaft than it did in the film, the elbow after it; the leading hand gives a little."""
    P = P.copy()
    for s, k in (('Right', 1.), ('Left', .22)):
        A, E, W = (AT[s + x] for x in ('Arm', 'ForeArm', 'Hand')); go = D * (push * k)[:, None]; la, lc = (np.linalg.norm(P[:, a] - P[:, b], axis=1).mean() for a, b in ((A, E), (E, W))); v = P[:, W] + go - P[:, A]; L = np.linalg.norm(v, axis=1); M = np.minimum(L, (la + lc) * .92); d = unit(v); go = go + d * (M - L)[:, None]; x = (la ** 2 - lc ** 2 + M ** 2) / (2 * M); q = P[:, E] - P[:, A]; q = unit(q - (q * d).sum(1, keepdims=True) * d); P[:, E] = P[:, A] + d * x[:, None] + q * np.sqrt(np.maximum(la ** 2 - x ** 2, 0))[:, None]; f = [i for i, n in enumerate(SOMA) if n.startswith(s + 'Hand')]; P[:, f] += go[:, None]
    return P
def made(name, src, out, steps=700):
    c = CLIPS[name]; P = np.load(f'{src}/{c["film"]}-x1.npz')['pos'].astype(float); P = mirror(P) if c['other'] else P; i, j = round(c['a'] * 30), min(round(c['z'] * 30), len(P) - 1) + 1; P = ease(rebuilt(P[i:j])); t = c['a'] + np.arange(len(P)) / 60; D, w = shaft(P, t, c); k = np.abs(t - c['hit']).argmin()
    y0 = np.radians(c['still']) if 'still' in c else np.arctan2(*soft(D, 3, axis=0)[k][[0, 2]]); s, q = np.sin(-y0), np.cos(-y0); W = np.array([[q, 0, s], [0, 1, 0], [-s, 0, q]]); P = (P - P[0, 0] * [1, 0, 1]) @ W.T; D = D @ W.T
    if 'at' in c: A = np.radians(np.array(c['at'])[:, 1:]); g = I([x[0] for x in c['at']], A)(t.clip(c['at'][0][0], c['at'][-1][0])); D = np.stack([np.sin(g[:, 0]) * np.cos(g[:, 1]), np.sin(g[:, 1]), np.cos(g[:, 0]) * np.cos(g[:, 1])], 1); sure = np.where((t > 2.2) & (t < c['hit'] + .05), 3., np.where(t < c['hit'] + .05, 1., .02))
    else:   # where the fists are too close to say, it goes the shortest way from where they last said it to where they say it again
        sure = w.copy(); m = np.flatnonzero(w > .5); D = unit(np.stack([I(t[m], soft(D[m], 2.5, axis=0)[:, x])(t.clip(t[m[0]], t[m[-1]])) for x in range(3)], 1))
    if 'near' in c: P = drawn(P, D, c['near'], c['on'], t)
    if 'push' in c: P = driven(P, D, I(*zip(*c['push']))(t.clip(c['push'][0][0], c['push'][-1][0])))
    dt, ds = T(D), T(np.maximum(sure, .35 if c['on'] else 0)); hold = np.zeros(len(t)); sg = np.ones(len(t))
    for a, z, s in c['on']: k2 = np.clip(np.minimum((t - a) / .1 + 1, (z - t) / .1 + 1), 0, 1); sg[k2 > hold] = s; hold = np.maximum(hold, k2)
    hold, sg = T(hold), T(sg); g = T([GRIP[0], GRIP[1], 0.]); ax = T([np.sin(.5), 0, np.cos(.5)])
    def also(C, PP, RR, h, k):
        o, d, _ = C.blade(PP, RR, h); L = 14 * (ds * (1 - (d * dt).sum(-1))).mean(); l = PP['LeftHand'] + by(RR['LeftHand'], g); v = l - o; s = (v * d).sum(-1, keepdim=True); off = (v - s * d).pow(2).sum(-1); u = by(RR['LeftHand'], ax); q = (sg * s[:, 0]); lim = torch.relu(q - 1.12) + torch.relu(.13 - q) + torch.where(sg < 0, torch.relu(q - .82), 0 * q)
        dd = d[2:] - 2 * d[1:-1] + d[:-2]; return L + (hold * (off / .012 ** 2 * (.15 + .85 * k) * .25 + 1.2 * torch.relu(.75 - (u * d).sum(-1)) + 40 * lim)).mean() + 900 * dd.pow(2).sum(-1).mean()
    def first(C, h, pose, mid, half):   # the forearms begin rolled so that the fists already lie along the wood: from the other side they would never come round
        with torch.no_grad():
            for s in ('Right', 'Left'):
                i, best, kept = C.at[s + 'Roll', 'x'], None, h[:, C.at[s + 'Roll', 'x']].clone(); X = []
                for a in torch.linspace(-.9, .9, 13):
                    h[:, i] = torch.atanh(a); PP, RR = C(*pose()); d = C.blade(PP, RR, pose()[2])[1] if s == 'Right' else by(RR['LeftHand'], ax); X.append((1 - (d * dt).sum(-1)) * (ds if s == 'Right' else hold) + .1 * a * a)
                X = torch.stack(X, 1).numpy(); G = np.linspace(-.9, .9, 13); J = (G[:, None] - G[None]) ** 2 * 6; b, back = X[0], []
                for x in X[1:]: q = b[None] + J; k = q.argmin(1); back.append(k); b = q.min(1) + x
                o = [int(b.argmin())]
                for k in back[::-1]: o.append(int(k[o[-1]]))
                h[:, i] = torch.atanh(T(soft(G[o[::-1]], 3)))
    q, low = ground(fit(P, steps=steps, edge=0., also=also, first=first)); q = still_feet(q); np.savez(f'{out}/{name}.q.npz', q=q, film=t); give(name, out)
def give(name, out):
    """The performance as a take of 77 joints; says how well the left hand lies on the shaft."""
    from give import soma; d = np.load(f'{out}/{name}.q.npz'); q, t = d['q'], d['film']; G, X, S, low, tilt = soma(q); c = low < .02; k = AT['LeftHand']; l = X[:, k] + np.einsum('tij,j->ti', G[:, k], [GRIP[0], GRIP[1], 0]); a = unit(S[:, 2] - S[:, 0]); v = l - S[:, 0]; s = (v * a).sum(1); off = np.linalg.norm(v - s[:, None] * a, axis=1)
    np.savez(f'{out}/{name}.npz', rot=G.astype('f4'), pos=X.astype('f4'), contact=np.concatenate([c, c[:, 2:]], 1), hit=[(CLIPS[name]['hit'] - t[0]) * 2], film=t, settled=1)
    print(name, len(q), 'pictures; left hand off the wood, cm, in the middle and at most', np.round(np.percentile(off, [50, 95]) * 100, 1), 'hilt shifts', np.degrees(tilt).min().round(), np.degrees(tilt).max().round())
    for x in np.arange(t[0], t[-1], .4): i = np.abs(t - x).argmin(); print(f'  {x:.1f} yaw {np.degrees(np.arctan2(a[i, 0], a[i, 2])):.0f} pitch {np.degrees(np.arcsin(a[i, 1])):.0f} left {s[i]:.2f} off {off[i] * 100:.0f}cm hand {(S[i, 0] - X[i, 0] * [1, 0, 1]).round(2)} went {X[i, 0, 2]:.2f}')
# What of each film the game plays, in seconds of the film. In the clip the first of them is 0.
PLAYED = dict(thrust=(0, 5.8), high=(1.6, 5.2), pelian=(1.7, 5.6), rip=(.2, 3.2), whirl=(1.6, 4.8), throw=(1., 4.4))
def bake(src, raw):
    """All of them as clips hero/spear-<name>, a second of the clip being a second of the film; then `sh tools/assets/pack.sh <raw> public/assets/anim/spear.glb` and copy the marks to spear.json."""
    import clips; from joints import right; was = clips.convert; clips.convert = lambda *a, **k: (lambda r, *q: (right(r) | {j: v for j, v in r.items() if 'Arm' in j or 'Hand' in j or 'Shoulder' in j}, *q))(*was(*a, **k)); spec = []   # the figure's own limits hold for the arms: put right a second time they lose the shaft
    for n, (a, z) in PLAYED.items():
        d = dict(np.load(f'{src}/{n}.npz')); t = d['film']; k = [np.abs(t - x).argmin() for x in np.arange(a, z + 1e-6, 1 / 30)]; np.savez(f'{src}/spear-{n}.npz', rot=d['rot'][k], pos=d['pos'][k], contact=d['contact'][k], settled=1); spec.append(dict(id='hero/spear-' + n, take='spear-' + n, hit=[round(CLIPS[n]['hit'] - a, 3)], grip=['Right', 'Left'] if CLIPS[n]['on'] else ['Right']))
    clips.main(spec, src, raw)
if __name__ == '__main__':
    if sys.argv[1] == 'bake': bake(*sys.argv[2:4])
    else:
        os.makedirs(sys.argv[2], exist_ok=True)
        for n in sys.argv[3].split(',') if len(sys.argv) > 3 else CLIPS: made(n, *sys.argv[1:3])
