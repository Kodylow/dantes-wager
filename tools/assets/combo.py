"""Several blows as one movement: a sentence, and only the few moments that matter. The model does the rest with the whole body.
KIMODO=<dir with kimodo-main, rp12> TEXT=<npz: prompt -> embedding> python3 tools/assets/combo.py make <takes dir> <sentence> <seed,seed,...>   about half a minute a take on four cores
python3 tools/assets/combo.py score <takes dir>          says of each take how surely every cut goes through what stands before him, and the right way
python3 tools/assets/combo.py wrists <take.npz> <out.npz>   holds both arms to a man's limits (wrists.py)
python3 tools/assets/combo.py clip <take.npz> <raw.glb>  the clip, and its marks beside it; then pack.sh
A blade drawn for every frame (motion.py) leaves the body nothing to do but follow the hand, and every cut starts and stops by itself. Here only the hits, the wound pose before each, and the guard at both ends are asked for."""
import sys, os, glob, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from motion import path, load, grip, TILT
from strokes import G
T = 'A swordsman performs a graceful continuous sword combo, cutting right to left, then left to right, then upward, and finishing with a powerful overhead chop.'
# Seconds, where the hand is, where the blade points: one line of steel, in which every follow-through goes round into the next wind-up.
KEYS = [(0,*G),(.25,(.42,1.30,.18),(.25,.95,-.1)),(.52,(.50,1.42,-.08),(.35,.6,-.72)),(.66,(.52,1.34,.36),(.85,.3,.42)),(.75,(.20,1.2,.64),(.15,.0,.99)),(.84,(-.16,1.08,.55),(-.85,-.15,.5)),(1.0,(-.36,1.12,.22),(-.75,.1,-.65)),
 (1.12,(-.36,1.25,.18),(-.6,.5,-.62)),(1.23,(-.26,1.26,.48),(-.85,.25,.45)),(1.30,(.10,1.2,.65),(-.1,.0,1)),(1.38,(.44,1.08,.48),(.8,-.2,.55)),(1.54,(.58,.92,.05),(.65,-.45,-.6)),
 (1.68,(.50,.76,.06),(.4,-.7,-.6)),(1.77,(.40,.82,.42),(.4,-.6,.7)),(1.84,(.20,1.12,.64),(.0,.15,1)),(1.92,(.0,1.5,.48),(-.4,.85,.35)),(2.04,(.20,1.68,.14),(.3,.8,-.5)),(2.13,(.48,1.5,.26),(.85,.4,.3)),(2.20,(.18,1.28,.64),(.2,.1,.97)),(2.28,(-.16,1.02,.54),(-.8,-.3,.52)),(2.46,(-.40,1.02,.2),(-.75,-.1,-.65)),
 (2.68,(-.22,1.5,.12),(-.5,.75,-.45)),(2.86,(.06,1.78,.08),(0,.45,-.9)),(3.0,(.06,1.66,.45),(0,.9,.45)),(3.08,(.03,1.2,.62),(0,.15,1)),(3.16,(0,.84,.54),(0,-.5,.85)),(3.34,(-.03,.74,.46),(-.1,-.6,.8)),(3.7,(.05,.8,.44),(-.12,-.2,.95)),(4.3,*G),(4.6,*G)]
HIT=[.75,1.30,1.84,2.20,3.08]; TOP=[.52,1.06,1.62,2.05,2.84]
M=dict(sec=4.6,hit=HIT,go=(0,1,0),path=[(0,0,0),(.4,.0,.05),(.8,.03,.5),(1.35,-.03,1.0),(1.9,.02,1.45),(2.25,0,1.75),(2.7,0,1.95),(3.1,0,2.6),(3.5,0,2.72),(4.6,0,2.72)],keys=KEYS,two=(2.75,3.8))
WAY = [(1, 0), (-1, 0), (0, 1), (1, 0), (0, -1)]   # to his left, to his right, up, left, down
def blade(d): c, s = np.cos(TILT['R']), np.sin(TILT['R']); R = d['rot'][:, 42]; return d['pos'][:, 42] + R @ grip('R'), R @ np.array([-s, 0, c])
def make(out, text, seeds, steps=30):
    import torch; K = os.environ['KIMODO']; sys.path.insert(0, K + '/kimodo-main'); m = load(K); p = path(M); n = p['n']; sk = m.motion_rep.skeleton; f = lambda x: torch.tensor(np.asarray(x), dtype=torch.float32); os.makedirs(out, exist_ok=True)
    at = sorted({min(n - 1, max(0, round(a * 30) + d)) for a, w in [(h, 1) for h in HIT] + [(t, 0) for t in TOP] + [(0, 0), (4.5, 2)] for d in range(-w, w + 1)})
    class Few:
        def update_constraints(s, data, idx):
            fr = torch.arange(n); data['smooth_root_2d'].append(f(p['root'][:, [0, 2]])); idx['smooth_root_2d'].append(fr); data['global_root_heading'].append(f([[1, 0], [1, 0]])); idx['global_root_heading'].append(torch.tensor([0, n - 1]))
            for side, name, P, R in (('R', 'Right', p['P'], p['R']), ('L', 'Left', p['PL'], p['RL'])):
                q = [i for i in at if side == 'R' or M['two'][0] * 30 <= i <= M['two'][1] * 30]; k = torch.tensor(q); j = sk.bone_index[name + 'Hand']; tip = P + R @ np.array([-.19 if side == 'R' else .19, 0, 0])
                for J, X in ((j, P), (sk.bone_index[name + 'HandMiddleEnd'], tip)): data['global_joints_positions'].append(f(X[q])); idx['global_joints_positions'].append(torch.stack([k, torch.full_like(k, J)], 1))
                data['global_joints_rots'].append(f(R[q])); idx['global_joints_rots'].append(torch.stack([k, torch.full_like(k, j)], 1))
    for s in seeds:
        torch.manual_seed(s); o = m([text], [n], constraint_lst=[[Few()]], num_denoising_steps=steps, first_heading_angle=[0.], cfg_weight=[2., 2.], return_numpy=True, progress_bar=lambda x: x)
        np.savez(f'{out}/combo_{s}.npz', rot=o['global_rot_mats'][0, :n], pos=o['posed_joints'][0, :n], contact=o['foot_contacts'][0, :n], hit=HIT); print('made', s, flush=True)
def score(d):
    """For each hit: 0 to 1.2 for how fast the point goes the right way while the blade is before him, and the second at which it is best."""
    P = d['pos'].astype(float); g, b = blade(d); tip = g + b * .95; o = P[:, 0] * [1, 0, 1]; v = np.gradient(tip - o, axis=0) * 30; r = tip - o; out = []
    for h, (x, y) in zip(HIT, WAY): out.append(max((float(min((v[i, 0] * x + v[i, 1] * y) / 18, 1.2) * np.clip((r[i, 2] - .7) / .7, 0, 1) * np.clip(b[i, 2] * 2, 0, 1) * (1 if .5 < r[i, 1] < 1.8 else .4)), round(i / 30, 2)) for i in range(int(h * 30) - 5, int(h * 30) + 6)))
    return sum(min(s, 1) for s, _ in out), out
if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'make': make(a[1], a[2] if len(a) > 2 else T, [int(x) for x in (a[3] if len(a) > 3 else '1,2,3,4').split(',')])
    elif a[0] == 'score':
        for f in sorted(glob.glob(a[1] + '/*.npz')): t, o = score(np.load(f)); print(f'{os.path.basename(f):24s} {t:.2f} of 5 ', ' '.join(f'{s:.2f}@{x}' for s, x in o))
    elif a[0] == 'wrists':
        from wrists import sound
        d = dict(np.load(a[1])); p, r = d['pos'].astype(float).copy(), d['rot'].astype(float).copy(); sound(p, r, list(d['hit'])); np.savez(a[2], **dict(d, pos=p, rot=r))
    elif a[0] == 'clip':
        import clips; d = dict(np.load(a[1])); w = os.path.splitext(a[2])[0] + '-take.npz'; np.savez(w, **dict(d, settled=1)); clips.main([dict(id='hero/combo', take=os.path.basename(w)[:-4], hit=[t for _, t in score(d)[1]])], os.path.dirname(w) or '.', a[2]); os.remove(w)
