"""Several blows as one movement: a sentence, and only the few moments that matter. The model does the rest with the whole body.
KIMODO=<dir with kimodo-main, rp12> TEXT=<npz: prompt -> embedding> python3 tools/assets/combo.py make <takes dir> <chain,chain,...> <seed,seed,...>   about half a minute a take on four cores
python3 tools/assets/combo.py score <takes dir>          says of each take how surely every cut goes through what stands before him, and the right way
python3 tools/assets/combo.py wrists <take.npz> <out.npz>   holds both arms to a man's limits (wrists.py)
python3 tools/assets/combo.py clip <raw.glb> <take.npz>...  the clips, and their marks beside them; then pack.sh
A blade drawn for every frame (motion.py) leaves the body nothing to do but follow the hand, and every cut starts and stops by itself. Here only the hits, the wound pose before each, and the guard at both ends are asked for."""
import sys, os, glob, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from motion import path, load, grip, TILT
from strokes import G
# He stands upright between blows, the sword hanging loose with its point near the floor; every blow begins and ends there.
LOW = ((.34, .90, .10), (.25, -.45, .86))
# For each chain: say; keys: seconds, where the hand is, where the blade points: one line of steel, in which every follow-through goes round into the next wind-up; hit; top: other moments the model is held to;
# path or go, yaw, two: as in strokes.py; way: which way each cut travels at its hit, (to his left, up, forward).
CHAINS = {
 'combo': dict(sec=4.6, say='A confident swordsman walks forward with his chest open and performs a powerful continuous sword combo, cutting right to left, then left to right, then upward, and finishing with a powerful overhead chop.',
  hit=[.75, 1.30, 1.84, 2.20, 3.08], top=[.5, 1.06, 1.62, 2.05, 2.84, 3.26], way=[(1, 0, 0), (-1, 0, 0), (0, 1, 0), (1, 0, 0), (0, -1, 0)], two=(2.75, 3.8), go=(0, 1, 0),
  path=[(0, 0, 0), (.4, .0, .05), (.8, .03, .5), (1.35, -.03, 1.0), (1.9, .02, 1.45), (2.25, 0, 1.75), (2.7, 0, 1.95), (3.1, 0, 2.6), (3.5, 0, 2.72), (4.6, 0, 2.72)],
  keys=[(0, *LOW), (.25, (.48, .98, -.10), (.45, -.15, -.85)), (.5, (.50, 1.40, -.08), (.35, .55, -.75)), (.66, (.52, 1.34, .36), (.85, .3, .42)), (.75, (.20, 1.2, .64), (.15, .0, .99)), (.84, (-.16, 1.08, .55), (-.85, -.15, .5)), (1.0, (-.36, 1.12, .22), (-.75, .1, -.65)),
   (1.12, (-.36, 1.25, .18), (-.6, .5, -.62)), (1.23, (-.26, 1.26, .48), (-.85, .25, .45)), (1.30, (.10, 1.2, .65), (-.1, .0, 1)), (1.38, (.44, 1.08, .48), (.8, -.2, .55)), (1.54, (.58, .92, .05), (.65, -.45, -.6)),
   (1.68, (.50, .76, .06), (.4, -.7, -.6)), (1.77, (.40, .82, .42), (.4, -.6, .7)), (1.84, (.20, 1.12, .64), (.0, .15, 1)), (1.92, (.0, 1.5, .48), (-.4, .85, .35)), (2.04, (.20, 1.68, .14), (.3, .8, -.5)), (2.13, (.48, 1.5, .26), (.85, .4, .3)), (2.20, (.18, 1.28, .64), (.2, .1, .97)), (2.28, (-.16, 1.02, .54), (-.8, -.3, .52)), (2.46, (-.40, 1.02, .2), (-.75, -.1, -.65)),
   (2.68, (-.22, 1.5, .12), (-.5, .75, -.45)), (2.86, (.06, 1.78, .08), (0, .45, -.9)), (3.0, (.06, 1.66, .45), (0, .9, .45)), (3.08, (.03, 1.15, .64), (0, .12, 1)), (3.16, (0, .74, .58), (0, -.35, .92)), (3.27, (0, .52, .5), (0, -.36, .93)), (3.55, (.05, .62, .44), (.05, -.36, .93)), (4.2, *LOW), (4.6, *LOW)]),
 'heavy': dict(sec=2.3, say='A powerful knight strides forward and brings his longsword down in a huge two handed diagonal cut, driving it with his hips and shoulders, then stands tall.', hit=[.84], top=[.6, 1.0], way=[(.6, -.8, 0)], two=(.42, 1.3), go=(.35, .9, 1.2),
  keys=[(0, *LOW), (.3, (.46, 1.02, -.12), (.45, .0, -.88)), (.6, (.28, 1.66, .0), (.3, .5, -.8)), (.76, (.30, 1.58, .4), (.35, .85, .4)), (.84, (.1, 1.2, .62), (.0, .15, 1)), (.92, (-.18, .82, .5), (-.5, -.5, .7)), (1.04, (-.34, .72, .24), (-.72, -.55, .1)), (1.35, (-.28, .8, .3), (-.5, -.55, .66)), (2.0, *LOW), (2.3, *LOW)]),
 'gathered': dict(sec=2.4, say='A strong warrior swings his greatsword over his head and smashes it down into the ground in front of him with his whole body.', hit=[.74], top=[.1, .5, .87], way=[(0, -1, 0)], two=(0, 1.5), go=(.25, .85, 1.3),
  keys=[(0, (.40, .88, -.16), (.2, .1, -.95)), (.3, (.42, .9, -.2), (.25, .05, -.95)), (.5, (.24, 1.66, .02), (.15, .75, -.6)), (.65, (.13, 1.62, .45), (.05, .8, .6)), (.74, (.05, 1.05, .64), (0, .0, 1)), (.82, (0, .6, .58), (0, -.4, .9)), (.9, (0, .5, .55), (0, -.38, .92)), (1.3, (0, .54, .54), (0, -.38, .9)), (2.1, *LOW), (2.4, *LOW)]),
 'rise': dict(sec=2.0, say='A swordsman sweeps his sword up from the ground in a powerful rising cut, driving up from his legs.', hit=[.5], top=[.24, .72], way=[(0, 1, 0)], go=(.12, .52, .8),
  keys=[(0, *LOW), (.24, (.46, .72, -.12), (.35, -.6, -.72)), (.42, (.35, .74, .42), (.15, -.65, .75)), (.5, (.18, 1.15, .64), (0, .1, 1)), (.6, (.06, 1.66, .4), (-.1, .95, .2)), (.74, (.10, 1.78, .12), (-.1, .8, -.6)), (1.0, (.16, 1.7, .14), (0, .85, -.5)), (1.75, *LOW), (2.0, *LOW)]),
 'wheel': dict(sec=2.3, say="A warrior steps forward and spins his whole body once around with his sword held out at arm's length, cutting everything around him.", hit=[.6], top=[.25, .42, .8, 1.0], way=[(1, 0, 0)], go=(.2, .7, .5), yaw=[(0, 0), (.25, -.6), (.85, 5.9), (1.05, 6.283), (2.3, 6.283)],
  keys=[(0, *LOW), (.25, (.54, 1.1, -.04), (.7, .05, -.7)), (.42, (.52, 1.12, .40), (.65, 0, .75)), (.6, (.48, 1.1, .46), (.6, 0, .8)), (.82, (.42, 1.08, .5), (.5, 0, .85)), (1.0, (-.1, 1.02, .55), (-.75, -.05, .6)), (1.18, (-.42, .97, .22), (-.75, -.15, -.5)), (1.5, (-.2, .9, .34), (-.45, -.5, .7)), (2.05, *LOW), (2.3, *LOW)]),
 'drive': dict(sec=2.3, say='A swordsman lunges forward and thrusts his sword straight through an opponent with his whole weight behind it, then stands up tall.', hit=[.68], top=[.42, .82], way=[(0, 0, 1)], go=(.2, .8, 1.5), edge=(0, -1, 0),
  keys=[(0, *LOW), (.36, (.36, 1.12, -.12), (.03, .02, 1)), (.52, (.36, 1.12, -.14), (.03, .02, 1)), (.68, (.10, 1.2, .72), (0, 0, 1)), (.85, (.10, 1.18, .74), (0, -.02, 1)), (1.1, (.14, 1.12, .6), (0, -.06, 1)), (2.0, *LOW), (2.3, *LOW)]),
 'dash': dict(sec=1.9, say='A man runs forward with a sword, cuts from left to right across his body as he runs past, and strides on.', hit=[.55], top=[.28, .8], way=[(-1, 0, 0)], go=(0, 1.0, 3.2), steady=1,
  keys=[(0, (-.24, 1.1, .3), (-.6, .3, -.7)), (.3, (-.36, 1.18, .18), (-.7, .3, -.65)), (.47, (-.26, 1.18, .5), (-.85, .1, .5)), (.55, (.10, 1.15, .66), (-.1, 0, 1)), (.63, (.44, 1.12, .48), (.8, -.05, .55)), (.82, (.62, 1.05, .0), (.65, -.15, -.7)), (1.1, (.52, .95, .02), (.6, -.4, -.3)), (1.6, *LOW), (1.9, *LOW)]),
 'turn': dict(sec=1.8, say='A swordsman steps aside, turns his hips and cuts back hard from left to right with one hand.', hit=[.5], top=[.24, .74], way=[(-1, 0, 0)], go=(.05, .5, 1.0), yaw=[(0, 1.2), (.22, 1.0), (.5, 0), (1.8, 0)],
  keys=[(0, (-.2, .95, .4), (-.6, .0, .7)), (.24, (-.36, 1.08, .24), (-.75, .15, -.6)), (.41, (-.26, 1.14, .5), (-.85, .1, .45)), (.5, (.12, 1.17, .64), (-.1, .05, 1)), (.59, (.44, 1.16, .48), (.8, .05, .55)), (.78, (.60, 1.08, .05), (.7, -.1, -.7)), (1.0, (.54, .98, .04), (.65, -.35, -.4)), (1.5, *LOW), (1.8, *LOW)]),
 'riposte': dict(sec=1.9, say="A swordsman steps in and stabs his sword forward through an opponent's chest, then pulls it out and stands tall.", hit=[.5], top=[.3, .64], way=[(0, 0, 1)], go=(.2, .56, 1.0), edge=(0, -1, 0),
  keys=[(0, (-.05, 1.3, .42), (.5, .7, .5)), (.28, (.36, 1.32, -.02), (-.05, -.03, 1)), (.36, (.36, 1.32, -.02), (-.05, -.03, 1)), (.5, (.10, 1.30, .70), (0, -.02, 1)), (.72, (.10, 1.27, .72), (0, -.05, 1)), (.95, (.24, 1.16, .34), (.05, -.05, 1)), (1.6, *LOW), (1.9, *LOW)]),
}
EASE = .25   # He takes his time to draw back from where the sword hangs: a quarter of a second more than the tables say, and all that follows comes later by as much.
for M in CHAINS.values():
    if M['keys'][0][1:] == LOW:
        l = lambda a: [x + EASE for x in a]; M['sec'] += EASE; M['hit'] = l(M['hit']); M['top'] = l(M['top']); M['keys'] = [M['keys'][0], (EASE * .4, *LOW)] + [(k[0] + EASE, *k[1:]) for k in M['keys'][1:]]
        if 'two' in M: M['two'] = tuple(l(M['two']))
        for w in ('path', 'yaw'):
            if w in M: M[w] = [M[w][0]] + [(q[0] + EASE, *q[1:]) for q in M[w][1:]]
def stood(M): n = int(round(M['sec'] * 30)) + 1; return ([0, 1, 2] if M['keys'][0][1:] == LOW else []) + list(range(int(M['keys'][-2][0] * 30), n, 2))   # when he simply stands there
def cues(M): n = int(round(M['sec'] * 30)) + 1; return sorted(set(stood(M)) | {min(n - 1, max(0, round(a * 30) + d)) for a, w in [(h, 1) for h in M['hit']] + [(t, 0) for t in M['top']] + [(0, 0), (M['sec'] - .1, 2)] for d in range(-w, w + 1)})
def blade(d): c, s = np.cos(TILT['R']), np.sin(TILT['R']); R = d['rot'][:, 42]; return d['pos'][:, 42] + R @ grip('R'), R @ np.array([-s, 0, c])
def make(out, which, seeds, steps=30):
    M = CHAINS[which]; text = M['say']
    import torch; K = os.environ['KIMODO']; sys.path.insert(0, K + '/kimodo-main'); m = load(K); p = path(M); n = p['n']; sk = m.motion_rep.skeleton; f = lambda x: torch.tensor(np.asarray(x), dtype=torch.float32); os.makedirs(out, exist_ok=True)
    at = cues(M)
    class Few:
        def update_constraints(s, data, idx):
            fr = torch.arange(n); data['smooth_root_2d'].append(f(p['root'][:, [0, 2]])); idx['smooth_root_2d'].append(fr); hd = fr[::3] if 'yaw' in M else torch.tensor([0, n - 1]); data['global_root_heading'].append(f(np.stack([np.cos(p['yaw']), np.sin(p['yaw'])], 1)[hd.numpy()])); idx['global_root_heading'].append(hd)
            for side, name, P, R in (('R', 'Right', p['P'], p['R']), ('L', 'Left', p['PL'], p['RL'])):
                q = [i for i in at if side == 'R' or 'two' in M and M['two'][0] * 30 <= i <= M['two'][1] * 30]
                if not q: continue
                k = torch.tensor(q); j = sk.bone_index[name + 'Hand']; tip = P + R @ np.array([-.19 if side == 'R' else .19, 0, 0])
                for J, X in ((j, P), (sk.bone_index[name + 'HandMiddleEnd'], tip)): data['global_joints_positions'].append(f(X[q])); idx['global_joints_positions'].append(torch.stack([k, torch.full_like(k, J)], 1))
                data['global_joints_rots'].append(f(R[q])); idx['global_joints_rots'].append(torch.stack([k, torch.full_like(k, j)], 1))
            q = stood(M); r = p['root'][q]; k = torch.tensor(q); w = np.ones(len(q)); data['root_y_pos'].append(f(.95 * w)); idx['root_y_pos'].append(k)
            for J, (x, y, z) in ((6, (0, 1.6, .02)), (sk.bone_index['LeftHand'], (-.30, .86, .06))): data['global_joints_positions'].append(f(np.stack([r[:, 0] - x, w * y, r[:, 2] + z], 1))); idx['global_joints_positions'].append(torch.stack([k, torch.full_like(k, J)], 1))
    for s in seeds:
        torch.manual_seed(s); o = m([text], [n], constraint_lst=[[Few()]], num_denoising_steps=steps, first_heading_angle=[float(p['yaw'][0])], cfg_weight=[2., 2.], return_numpy=True, progress_bar=lambda x: x)
        np.savez(f'{out}/{which}_{s}.npz', rot=o['global_rot_mats'][0, :n], pos=o['posed_joints'][0, :n], contact=o['foot_contacts'][0, :n], hit=M['hit']); print('made', s, flush=True)
def swift(R): S = R[1:] @ R[:-1].transpose(0, 2, 1); return np.convolve(np.degrees(np.arccos(np.clip((np.trace(S, axis1=1, axis2=2) - 1) / 2, -1, 1))) * 30, [.25, .5, .25], 'same')
def score(d, which):
    """For each hit: 0 to 1.2 for how fast the point goes the right way while the blade is before him, the second at which it is best, and how many milliseconds before it hips, chest, upper arm and hand are at their quickest: a sound blow counts down."""
    M = CHAINS[which]; P = d['pos'].astype(float); g, b = blade(d); tip = g + b * .95; o = P[:, 0] * [1, 0, 1]; v = np.gradient(tip - o, axis=0) * 30; r = tip - o; out = []; W = [swift(d['rot'][:, j].astype(float)) for j in (0, 3, 40, 42)]
    l = (P[:, 67] - P[:, 72]) * [1, 0, 1]; l /= np.linalg.norm(l, axis=1, keepdims=True); l = l if which == 'wheel' else np.tile([1., 0, 0], (len(P), 1)); z = np.stack([-l[:, 2], 0 * l[:, 0], l[:, 0]], 1)
    for h, (x, y, f) in zip(M['hit'], M['way']):
        e = lambda i: float(min((v[i] @ l[i] * x + v[i, 1] * y + v[i] @ z[i] * f) / (9 if f else 18), 1.2) * np.clip((r[i] @ z[i] - .7) / .7, 0, 1) * np.clip(b[i] @ z[i] * 2, 0, 1) * (1 if .4 < r[i, 1] < 1.8 else .4))
        s, i = max((e(i), i) for i in range(max(1, int(h * 30) - 5), int(h * 30) + 6)); a = max(0, i - 9); out.append((s, round(i / 30, 2), [int((i - a - int(np.argmax(w[a:i + 3]))) * 1000 / 30) for w in W]))
    return sum(min(s, 1) for s, *_ in out), out
def of(f): return os.path.basename(f).split('_')[0]
if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'make':
        for w in a[2].split(','): make(a[1], w, [int(x) for x in (a[3] if len(a) > 3 else '1,2,3,4').split(',')])
    elif a[0] == 'score':
        for f in sorted(glob.glob(a[1] + '/*.npz')): t, o = score(np.load(f), of(f)); print(f'{os.path.basename(f):22s} {t:.2f} of {len(o)} ', ' '.join(f'{s:.2f}@{x}{k}' for s, x, k in o))
    elif a[0] == 'wrists':
        from wrists import sound
        d = dict(np.load(a[1])); p, r = d['pos'].astype(float).copy(), d['rot'].astype(float).copy(); sound(p, r, list(d['hit'])); np.savez(a[2], **dict(d, pos=p, rot=r))
    elif a[0] == 'clip': # clip <raw.glb> <take.npz>...
        import clips; at = os.path.dirname(a[1]) or '.'; spec = []
        for f in a[2:]: d = dict(np.load(f)); n = of(f); np.savez(f'{at}/{n}-take.npz', **dict(d, settled=1)); spec.append(dict(id='hero/' + ('combo' if n == 'combo' else 'blow-' + n), take=n + '-take', hit=[x[1] for x in score(d, n)[1]]))
        clips.main(spec, at, a[1])
