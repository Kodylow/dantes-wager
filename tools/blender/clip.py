"""python3 tools/blender/clip.py <raw.glb> <name>=<module:clip>=<polished take.npz> ...   for what has no chain: the takes as clips `hero/<name>`, every hinge a hinge, with their marks beside them. Then `sh tools/assets/pack.sh <raw.glb> public/assets/anim/sword.glb` and copy the marks to sword.json.
The marks' `hit` is where the blade truly passes at its fastest through what stands before him; the rows in src/render/body/blows.ts are set by it."""
import sys, os, importlib, numpy as np; sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets')]
import clips, combo; from joints import right
was = clips.convert
def convert(*a, **k): r, root, hips, feet = was(*a, **k); return right(r), root, hips, feet
clips.convert = convert
def facing(d, which):
    """The game turns him on the spot itself. What it will do is taken out here (`yaw` of the clip: seconds and radians to his left), about the ground under his hips, so that in the game his feet stand still."""
    mod, _, y = which.partition(':'); yaw = getattr(importlib.import_module(mod).CLIPS[y], 'yaw', None)
    if not yaw: return d
    n = len(d['pos']); a = -np.interp(np.arange(n) / 30, *zip(*yaw)); c, z, o = np.cos(a), np.sin(a), np.zeros(n); W = np.stack([np.stack([c, o, z], 1), np.stack([o, o + 1, o], 1), np.stack([-z, o, c], 1)], 1); m = d['pos'][:, :1] * [1, 0, 1]
    return dict(d, pos=np.einsum('tij,tkj->tki', W, d['pos'] - m) + m, rot=np.einsum('tij,tkjl->tkil', W, d['rot']))
def leant(d, which):
    """His trunk, and all it carries, leans forward about the small of the back; the hips and legs stay as they are."""
    from pose import AT, UP
    mod, _, y = which.partition(':'); n = len(d['pos']); t = np.arange(n) / 30; root = AT['Spine1']; up = [root]
    for i in range(77):
        if UP[i] is not None and AT[UP[i]] in up and i not in up: up.append(i)   # parents come before their children
    for a, z, deg in getattr(importlib.import_module(mod).CLIPS[y], 'lean', []):
        w = np.clip(np.minimum((t - a) / .16 + 1, (z - t) / .3 + 1), 0, 1); q = np.radians(deg) * w * w * (3 - 2 * w); c, s, o = np.cos(q), np.sin(q), np.zeros(n); X = np.stack([np.stack([o + 1, o, o], 1), np.stack([o, c, -s], 1), np.stack([o, s, c], 1)], 1)
        p = d['pos'].astype(float).copy(); r = d['rot'].astype(float).copy(); m = p[:, root:root + 1]; p[:, up] = np.einsum('tij,tkj->tki', X, p[:, up] - m) + m; r[:, up] = np.einsum('tij,tkjl->tkil', X, r[:, up]); d = dict(d, pos=p, rot=r)
    return d
spec, at = [], os.path.dirname(os.path.abspath(sys.argv[1]))
for j in sys.argv[2:]:
    name, which, take = j.split('='); d = leant(facing(dict(np.load(take)), which), which); s = combo.score(d, which.partition(':')[2])[1]; print(name, ' '.join(f'{q:.2f}@{x}' for q, x, _ in s)); np.savez(f'{at}/{name}-take.npz', **dict(d, settled=1)); spec.append(dict(id='hero/' + name, take=name + '-take', hit=[x[1] for x in s], grip=['Right', 'Left']))
clips.main(spec, at, sys.argv[1])
