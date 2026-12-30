"""Asks the motion model (Kimodo) to act what happens between key poses. The poses are ours; the weight, the steps and the overlap between them are its own, learnt from people.
python3 act.py keys <module or module:clip> <any take.npz> <out.npz> "sentence" ...      on any machine: the job
python3 act.py run <job.npz> <out dir> [seeds each]                            on a graphics card: the takes (see act.sh)"""
import sys, os, numpy as np
WAYS = {'all': (2., 2.), 'firm': (2., 3.), 'free': (2.5, 1.5), 'few': (2., 2.), 'ends': (2., 2.)}   # how much the sentence and the poses count; `few` leaves out the passing poses, `ends` holds only hands, feet, hips and head
def keys(mod, take, out, *texts):
    import importlib; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from pose import Man, bones, AT; from scipy.interpolate import PchipInterpolator as I; from scipy.ndimage import gaussian_filter1d as soft
    mod, _, which = mod.partition(':'); M = importlib.import_module(mod); m = M.CLIPS[which] if which else __import__('types').SimpleNamespace(keys=M.KEYS, few=M.FEW); man = Man(bones(take)); T = np.array([k[0] for k in m.keys]); X = [man.pose(k[1]) for k in m.keys]; n = int(round(T[-1] * 30)) + 1; t = np.arange(n) / 30; P = np.array([x[0] for x in X]); hold = np.zeros((len(X), 2, 3, 3))
    for i, g in enumerate(getattr(m, 'grips', [])):   # steel in the hand: how it lies there turns the hand, and the fingers with it
        for k, (h, q) in enumerate(((AT['RightHand'], g[0]), (AT['LeftHand'], g[1]))):
            if q is None: continue
            R0 = X[i][1][h].copy(); f = np.arange(h + 1, h + 25); P[i, f] = P[i, h] + (P[i, f] - P[i, h]) @ (q @ R0.T).T; X[i][1][f] = q @ R0.T @ X[i][1][f]; X[i][1][h] = q; hold[i, k] = q
    head = I(T, [-np.radians(k[1].get('yaw', 0) + k[1]['H'][1]) for k in m.keys])(t); root = soft(I(T, P[:, 0][:, [0, 2]])(t), 4, axis=0, mode='nearest')
    np.savez(out, at=np.round(T * 30).astype(int), pos=P, rot=np.array([x[1] for x in X]), n=n, head=head, root=root, few=np.array([k[0] in m.few for k in m.keys]), text=np.array(texts), soma=np.array(__import__('clips').SOMA), hold=hold, over=np.array(getattr(m, 'over', (9e9, 9e9)))); print(n, 'frames', len(T), 'poses')
def run(job, out, each=8):
    import torch; J = np.load(job); K = os.environ['KIMODO']; sys.path.insert(0, K); dev = 'cuda' if torch.cuda.is_available() else 'cpu'; os.makedirs(out, exist_ok=True); text = [str(x) for x in J['text']]; n = int(J['n']); names = [str(x) for x in J['soma']]
    sys.path.insert(0, os.path.dirname(os.environ['ENC_PY'])); import enc; E = dict(zip(text, enc.encode(text)))
    from kimodo.sanitize import sanitize_texts
    for x in text: E[sanitize_texts([x])[0]] = E[x]
    class Text:
        def __call__(s, x): return torch.tensor(np.stack([E[k] for k in x]))[:, None].float(), [1] * len(x)
        def to(s, *a, **k): return s
        def eval(s): return s
    from kimodo.model.load_model import load_model
    m = load_model('Kimodo-SOMA-RP-v1.2', device=dev, text_encoder=Text()); sk = m.motion_rep.skeleton; f = lambda x: torch.tensor(np.asarray(x), dtype=torch.float32, device=dev); L = lambda x: torch.tensor(np.asarray(x), device=dev); B = [(names.index(k), v) for k, v in sk.bone_index.items() if k in names]
    ENDS = {'Hips', 'Head', 'LeftHand', 'RightHand', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase', 'LeftArm', 'RightArm'}
    class Poses:
        def __init__(s, way): s.way = way
        def update_constraints(s, data, idx):
            k = np.flatnonzero(J['few']) if s.way == 'few' else np.arange(len(J['at'])); at = J['at'][k]; b = [x for x in B if s.way != 'ends' or names[x[0]] in ENDS]; fr = np.arange(n)
            data['smooth_root_2d'].append(f(J['root'])); idx['smooth_root_2d'].append(L(fr)); up = np.flatnonzero((fr < J['over'][0] * 30) | (fr > J['over'][1] * 30)) if 'over' in J else fr   # head over heels he faces nowhere
            data['global_root_heading'].append(f(np.stack([np.cos(J['head']), np.sin(J['head'])], 1)[up])); idx['global_root_heading'].append(L(up))
            data['root_y_pos'].append(f(J['pos'][k, 0, 1])); idx['root_y_pos'].append(L(at))
            arms = 'hold' in J and J['hold'].any()
            for i, a in zip(k, at):   # with steel in the hand the elbow finds its own way, and the fingers are asked for only where the hand is
                c = b if not arms else [x for x in b if not (names[x[0]] in ('RightForeArm', 'RightShoulder') or any(names[x[0]].startswith(q + 'Hand') and names[x[0]] != q + 'Hand' and not J['hold'][i, h].any() for h, q in enumerate(('Right', 'Left'))) or names[x[0]] == 'LeftForeArm' and J['hold'][i, 1].any())]
                data['global_joints_positions'].append(f(J['pos'][i][[x[0] for x in c]])); idx['global_joints_positions'].append(L([[a, x[1]] for x in c]))
            for h, name in enumerate(('RightHand', 'LeftHand')):
                q = [i for i in k if 'hold' in J and J['hold'][i, h].any()]
                if q: data['global_joints_rots'].append(f(J['hold'][q, h])); idx['global_joints_rots'].append(L([[J['at'][i], sk.bone_index[name]] for i in q]))
    for way, w in WAYS.items():
        for j, x in enumerate(text):
            torch.manual_seed(hash((way, j)) % 9999); q = int(each); o = m([x] * q, [n] * q, constraint_lst=[[Poses(way)] for _ in range(q)], num_denoising_steps=100, first_heading_angle=torch.full((q,), float(J['head'][0])), cfg_weight=list(w), return_numpy=True, post_processing=False, progress_bar=lambda x: x)
            for i in range(q):
                g = o['posed_joints'][i, :n]; miss = np.linalg.norm(g[J['at']] - J['pos'], axis=2).mean(); np.savez_compressed(f'{out}/{way}{j}_{i}.npz', rot=o['global_rot_mats'][i, :n].astype('f4'), pos=g.astype('f4'), contact=o['foot_contacts'][i, :n] > .5, hit=[]); print(way, j, i, 'off the poses by', round(float(miss), 3), flush=True)
if __name__ == '__main__': {'keys': keys, 'run': run}[sys.argv[1]](*sys.argv[2:])
