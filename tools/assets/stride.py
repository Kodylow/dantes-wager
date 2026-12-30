"""python3 tools/assets/stride.py <100STYLE bvh dir> <takes dir> [ids...]
Walking, running and standing are recorded, not invented: 100STYLE (Mason, Starke, Komura; CC BY 4.0, zenodo.org/records/8127870), 4 million frames of one actor in a hundred ways of walking.
From each recording it finds the one stride that goes the way we ask and ends as it began, turns it to face +Z, and writes it as a take for clips.py. Going aslant, the legs run where the body goes and the spine turns back to the front."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scipy.spatial.transform import Rotation as Q
from scipy.ndimage import uniform_filter1d as smooth
from clips import SOMA, AT
MAP = {'Hips': 'Hips', 'Spine1': 'Chest', 'Spine2': 'Chest2', 'Chest': 'Chest4', 'Neck1': 'Neck', 'Head': 'Head'}
for s in ('Left', 'Right'): MAP |= {s + a: s + b for a, b in (('Shoulder', 'Collar'), ('Arm', 'Shoulder'), ('ForeArm', 'Elbow'), ('Hand', 'Wrist'), ('Leg', 'Hip'), ('Shin', 'Knee'), ('Foot', 'Ankle'), ('ToeBase', 'Toe'))}
def parent(n):
    c = {'Spine1': 'Hips', 'Spine2': 'Spine1', 'Chest': 'Spine2', 'Neck1': 'Chest', 'Neck2': 'Neck1', 'Head': 'Neck2', 'HeadEnd': 'Head', 'Jaw': 'Head', 'LeftEye': 'Head', 'RightEye': 'Head'}
    if n in c: return c[n]
    s = 'Left' if n.startswith('Left') else 'Right'; r = n[len(s):]; c = {'Shoulder': 'Chest', 'Arm': s + 'Shoulder', 'ForeArm': s + 'Arm', 'Hand': s + 'ForeArm', 'Leg': 'Hips', 'Shin': s + 'Leg', 'Foot': s + 'Shin', 'ToeBase': s + 'Foot', 'ToeEnd': s + 'ToeBase'}
    if r in c: return c[r]
    f, k = (r[:-3], 'End') if r.endswith('End') else (r[:-1], r[-1]); last = '3' if 'Thumb' in f else '4'; return s + 'Hand' if k == '1' else s + f + (last if k == 'End' else str(int(k) - 1))
def read(path, cut):
    """Global rotations per joint at 30 a second, the hips in metres."""
    L = open(path).read().split('\n'); names, par, st, order = [], [], [], []; m = L.index('MOTION') if 'MOTION' in L else next(i for i, x in enumerate(L) if x.strip() == 'MOTION')
    for x in L[:m]:
        w = x.split()
        if not w: continue
        if w[0] in ('ROOT', 'JOINT'): names.append(w[1]); par.append(st[-1] if st else -1); st.append(len(names) - 1)
        elif w[0] == 'End': st.append(st[-1])
        elif w[0] == '}': st.pop()
        elif w[0] == 'CHANNELS': order.append(w[2:])
    D = np.array([[float(v) for v in x.split()] for x in L[m + 3 + cut[0]:m + 3 + cut[1]:2] if x.strip()]); hips = D[:, :3] * .01 * 1.012 / .98; D = D[:, 3:]; G = {}; c = 0
    for n, p in zip(names, par): r = Q.from_euler('YXZ', D[:, c:c + 3], degrees=True).as_matrix(); c += 3; G[n] = r if p < 0 else G[names[p]] @ r
    return G, hips
def rest(take):
    d = np.load(take); o = np.zeros((77, 3))
    for n in SOMA[1:]: j, p = AT[n], AT[parent(n)]; o[j] = (d['rot'][:, p].transpose(0, 2, 1) @ (d['pos'][:, j] - d['pos'][:, p])[..., None])[..., 0].mean(0)
    return o
def about(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def body(G, hips, off, aslant=0, square=0):
    n = len(hips); R = np.repeat(np.eye(3)[None, None], n, 0).repeat(77, 1)
    for a, b in MAP.items(): R[:, AT[a]] = G[b]
    share = {'Hips': 0, 'Spine1': .35, 'Spine2': .7}   # the back turns to the front again, a little at each joint
    if aslant:
        for a in MAP:
            if a in share or not any(k in a for k in ('Leg', 'Shin', 'Foot', 'Toe')): R[:, AT[a]] = about(-aslant * share.get(a, 1)) @ R[:, AT[a]]
    R[:, AT['Neck2']] = (Q.from_matrix(R[:, AT['Neck1']]) * Q.from_rotvec((Q.from_matrix(R[:, AT['Neck1']]).inv() * Q.from_matrix(R[:, AT['Head']])).as_rotvec() * .5)).as_matrix(); P = np.zeros((n, 77, 3)); P[:, 0] = hips
    for i in range(1, 77):
        p = AT[parent(SOMA[i])]
        if SOMA[i] not in MAP and SOMA[i] != 'Neck2': R[:, i] = R[:, p]
        P[:, i] = P[:, p] + (R[:, p] @ off[i])
    return R, P
def facing(G): f = G['Hips'][:, :, 2] + G['Chest4'][:, :, 2]; return np.arctan2(f[:, 0], f[:, 2])
wrap = lambda a: (a + np.pi) % (2 * np.pi) - np.pi
# id: (style, kind, which way it goes against the front in degrees clockwise, how far to turn it, metres a second)
WAYS = {
 'hero/walk0': ('Neutral', 'FW', 0, 0, 1.6), 'hero/walk90': ('BentKnees', 'SW', 90, 0, 1.2), 'hero/walk180': ('BentKnees', 'BW', 180, 0, 1.2), 'hero/walk270': ('BentKnees', 'SW', -90, 0, 1.2), 'hero/walk45': ('Neutral', 'FW', 0, 45, 1.6), 'hero/walk315': ('Neutral', 'FW', 0, -45, 1.6), 'hero/walk135': ('BentKnees', 'BW', 180, -45, 1.2), 'hero/walk225': ('BentKnees', 'BW', 180, 45, 1.2),
 'umbra/walk0': ('Swat', 'FW', 0, 0, 1.2), 'umbra/walk90': ('BentKnees', 'SW', 90, 0, .9), 'umbra/walk270': ('BentKnees', 'SW', -90, 0, .9), 'umbra/walk180': ('BentKnees', 'BW', 180, 0, 1), 'umbra/run0': ('Swat', 'FR', 0, 0, 3.5), 'umbra/shamble': ('Zombie', 'FW', 0, 0, .8),
 'umbra/flee': ('WildArms', 'FR', 0, 0, 4),
 'brute/walk0': ('Heavyset', 'FW', 0, 0, 1), 'brute/walk90': ('Heavyset', 'SW', 90, 0, .8), 'brute/walk270': ('Heavyset', 'SW', -90, 0, .8), 'brute/walk180': ('Heavyset', 'BW', 180, 0, .8), 'brute/run0': ('Heavyset', 'FR', 0, 0, 3), 'sent/walk': ('Monk', 'FW', 0, 0, 1), 'cherub/walk0': ('Proud', 'FW', 0, 0, 1.3),
 'shade/walk': ('Depressed', 'FW', 0, 0, .9), 'shade/old': ('Old', 'FW', 0, 0, .7), 'shade/blind': ('InTheDark', 'FW', 0, 0, .7), 'shade/drag': ('DragLeftLeg', 'FW', 0, 0, .7), 'shade/bent': ('BentForward', 'FW', 0, 0, .8), 'shade/monk': ('Monk', 'FW', 0, 0, .8), 'shade/drunk': ('Drunk', 'FW', 0, 0, .8), 'shade/gaze': ('LookUp', 'FW', 0, 0, .9),
 'shade/plod': ('Heavyset', 'FW', 0, 0, .9), 'shade/limp': ('LimpRight', 'FW', 0, 0, .8), 'shade/clutch': ('HandsBetweenLegs', 'FW', 0, 0, .8), 'shade/surrender': ('ArmsAboveHead', 'FW', 0, 0, .9), 'shade/run': ('Neutral', 'FR', 0, 0, 3), 'shade/flee': ('WildArms', 'FR', 0, 0, 3), 'shade/shun': ('CrowdAvoidance', 'FR', 0, 0, 2.5),
 'shade/idle': ('Depressed', 'ID', 0, 0, 0), 'shade/stoop': ('Old', 'ID', 0, 0, 0), 'shade/sway': ('Drunk', 'ID', 0, 0, 0), 'shade/grope': ('InTheDark', 'ID', 0, 0, 0), 'shade/dazed': ('Zombie', 'ID', 0, 0, 0), 'shade/watch': ('LookUp', 'ID', 0, 0, 0), 'shade/folded': ('ArmsFolded', 'ID', 0, 0, 0), 'shade/pilgrim': ('Monk', 'ID', 0, 0, 0),
 'hero/idle': ('BentKnees', 'ID', 0, 0, 0), 'umbra/idle': ('BentKnees', 'ID', 0, 0, 0), 'brute/idle': ('Heavyset', 'ID', 0, 0, 0), 'sent/idle': ('Monk', 'ID', 0, 0, 0), 'cherub/idle': ('Proud', 'ID', 0, 0, 0),
}
def slant(out, src, dst, deg):
    """A run made aslant: `deg` clockwise. The legs go there, the front stays where it was."""
    d = np.load(src); a = -np.radians(deg); R, P = d['rot'].astype(float), d['pos'].astype(float); W = about(a); low = [i for i, n in enumerate(SOMA) if any(k in n for k in ('Leg', 'Shin', 'Foot', 'Toe'))]; off = rest(f'{out}/hero-light1_0.npz'); N = R.copy(); h = P[:, 0] @ W.T; Q_ = np.zeros_like(P); Q_[:, 0] = h; back = {0: 1, 1: .65, 2: .3}
    for i in range(77): N[:, i] = about(a * (1 if i in low else back.get(i, 0))) @ R[:, i]
    for i in range(1, 77): p = AT[parent(SOMA[i])]; Q_[:, i] = Q_[:, p] + (N[:, p] @ off[i])
    np.savez(dst, rot=N, pos=Q_, contact=d['contact'], hit=d['hit'])
SLANT = {'run45': ('run0', 45), 'run315': ('run0', -45), 'run135': ('run180', -45), 'run225': ('run180', 45)}
def main(src, out, ids):
    cuts = {l.split(',')[0]: l.split(',') for l in open(f'{src}/Frame_Cuts.csv')}; head = cuts['STYLE_NAME']; off = rest(f'{out}/hero-light1_0.npz'); files = {}
    for i in ids or WAYS:
        style, kind, way, turn, speed = WAYS[i]; key = f'{style}_{kind}'
        if not os.path.exists(f'{src}/{key}.bvh'): print('no', key); continue
        if key not in files: files[key] = read(f'{src}/{key}.bvh', [int(cuts[style][head.index(f'{kind}_{e}')]) for e in ('START', 'STOP')])
        G, hips = files[key]; n = len(hips); f = np.unwrap(facing(G)); v = np.gradient(smooth(hips, 15, axis=0), axis=0) * 30; go = np.arctan2(v[:, 0], v[:, 2]); sp = np.linalg.norm(v[:, [0, 2]], axis=1); err = np.abs(wrap(go - f + np.radians(way))); X = []
        for j in ('Hips', 'Chest4', 'LeftHip', 'LeftKnee', 'LeftAnkle', 'RightHip', 'RightKnee', 'RightAnkle', 'LeftShoulder', 'RightShoulder', 'LeftElbow', 'RightElbow'): X.append((np.stack([about(-a) for a in smooth(f, 9)]) @ G[j]).reshape(n, 9))
        X = np.concatenate(X, 1)
        if kind == 'ID':   # standing: the stillest five seconds
            m = min(150, n - 1); q = np.concatenate([[0], np.cumsum(np.linalg.norm(np.gradient(X, axis=0), axis=1))]); a = int((q[m:n] - q[:n - m]).argmin()); s, L, bad, d = 0, m, 0, 0; lo, hi = a, a + m; W = about(-f[lo:hi].mean())
        else:
            X = np.concatenate([X, np.gradient(X, axis=0) * 3], 1); best = (1e9,)
            for L in range(15, 50):
                m = n - L - 24
                if m < 1: break
                a = np.arange(12, 12 + m); d = np.linalg.norm(X[a] - X[a + L], axis=1); slew = np.abs(f[a + L] - f[a]); bad = np.maximum.reduce([err[a], err[a + L // 2], err[a + L]]); bend = np.abs(wrap(go[a + L] - go[a])); uneven = np.abs(sp[a + L] - sp[a]) / np.maximum(sp[a], .1)
                c = d + slew * 4 + bend * 3 + uneven * 2 + np.maximum(bad - .2, 0) * 8 + np.abs(sp[a] - speed) / speed * 1.0 + (L > 40) * .3; k = c.argmin()
                if c[k] < best[0]: best = (c[k], a[k], L, np.degrees(bad[k]), sp[a[k]], d[k])
            _, a, L, bad, s, d = best; lo, hi = max(a - 12, 0), min(a + L + 6, n); d2 = hips[a + L] - hips[a]; W = about(-np.arctan2(d2[0], d2[2]) - np.radians(way) - np.radians(turn))
        g = {k: W @ m[lo:hi] for k, m in G.items()}; h = (hips[lo:hi] - hips[lo] * [1, 0, 1]) @ W.T
        R, P = body(g, h, off, -np.radians(turn)); y = P[:, [AT[x] for x in ('LeftFoot', 'LeftToeBase', 'RightFoot', 'RightToeBase')], 1]; vy = np.linalg.norm(np.gradient(P[:, [AT[x] for x in ('LeftFoot', 'LeftToeBase', 'RightFoot', 'RightToeBase')]], axis=0), axis=2) * 30; low = P[:, :, 1].min(); P[:, :, 1] -= min(low, .05) if low < 0 else 0
        np.savez(f'{out}/{i.replace("/", "-")}_9.npz', rot=R, pos=P, contact=(vy < .6) & (y < y.min(0) + .06), hit=[]); print(f'{i:14} {key:14} {L} frames {s:.2f} m/s off {bad:.0f} deg seam {d:.2f} low {low:.2f}')
if __name__ == '__main__' and sys.argv[1] == 'slant':   # stride.py slant <takes dir>
    import json; best = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/takes.json'))
    import shutil; [shutil.copy(f"{sys.argv[2]}/hero-{a}_{best.get('hero/' + a, 0)}.npz", f'{sys.argv[2]}/umbra-{k}_8.npz') for k, a in (('sprint', 'sprint'), ('rush', 'run0'))]   # the dead charge on Dante's own legs, blade held their way
    for k, (a, d) in SLANT.items(): slant(sys.argv[2], f"{sys.argv[2]}/hero-{a}_{best.get('hero/' + a, 0)}.npz", f'{sys.argv[2]}/hero-{k}_8.npz', d)
elif __name__ == '__main__': main(sys.argv[1], sys.argv[2], sys.argv[3:])
