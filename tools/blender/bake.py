"""python3 tools/blender/bake.py <out dir> <module:clip>=<polished take.npz>=<clip id> ...   writes chain.glb (then `sh tools/assets/pack.sh`), chain.json (the marks) and chain.bin (where every link runs), all at the game's own clock, 60 pictures a second."""
import sys, os, json, importlib, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from act_out import played, stance, with_chain, Body, ROOT, FPS
from clips import quat, spans, NAMES, PARENT, HIP
from glb import Out
def main(out, *jobs):
    b = Body(ROOT + '/public/assets/body/hero.glb'); o = Out(); idx = {n: i for i, n in enumerate(NAMES)}; o.g['animations'] = []; o.g['nodes'] = [{'name': n} for n in NAMES]; o.g['scenes'][0]['nodes'] = [0]; marks, lines, blob = {}, {}, b''
    for n in NAMES[1:]: o.g['nodes'][idx[PARENT[n]]].setdefault('children', []).append(idx[n])
    for j in jobs:
        which, take, name = j.split('='); mod, _, y = which.partition(':'); m = importlib.import_module(mod).CLIPS[y]; t, at, r, root, hips = played(m, take); P, R = stance(b, r, root, hips); n = len(t); T = o.acc(t.astype('f4'), 'SCALAR', mm=True); S = o.acc(np.array([0, t[-1]], 'f4'), 'SCALAR', mm=True); ch, sm = [], []
        def add(node, path, vals, tt=T): sm.append({'input': tt, 'output': vals, 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': idx[node], 'path': path}})
        add('Root', 'translation', o.acc(root.astype('f4'), 'VEC3')); add('Hips', 'translation', o.acc(hips.astype('f4'), 'VEC3'))
        for k, x in r.items():
            if k in idx and k != 'Root': still = (np.abs(x - x[0]) < 1e-5).all(); add(k, 'rotation', o.acc(quat(np.stack([x[0], x[0]]) if still else x).astype('f4'), 'VEC4'), S if still else T)
        feet = {}
        for s in ('Left', 'Right'): B = P[:, b.at[s + 'ToeBase']]; v = np.r_[0, np.linalg.norm(np.diff(B, axis=0), axis=1) * FPS]; lo = np.percentile(B[:, 1], 8); feet[s.lower()] = [[round(a / 2, 3), round(c / 2, 3)] for a, c in spans((B[:, 1] < lo + .05) & (v < 1.6)) if c - a > .12]
        marks[name] = dict(dur=round(float(t[-1]), 3), hit=m.hits, loop=False, travel=np.round(root[-1], 3).tolist(), root=np.round(root[::2][:, [0, 2]], 3).tolist(), plant=feet); o.g['animations'].append({'name': name, 'channels': ch, 'samplers': sm, 'extras': {'hit': m.hits, 'loop': False, 'travel': marks[name]['travel']}})
        if m.head:
            C, wish = with_chain(m, b, t, at, P, R); C = C - (root * [1, 0, 1])[:, None]; k = 1 if len(C) < 2 else 1; q = np.round(C * 1000).astype('<i2'); lines[name] = dict(at=len(blob), frames=len(q), points=q.shape[1], fps=FPS); blob += q.tobytes()
        print(name, n, 'pictures', 'with its chain' if m.head else '')
    os.makedirs(out, exist_ok=True); o.save(out + '/chain-raw.glb'); json.dump(marks, open(out + '/chain.json', 'w'), separators=(',', ':')); open(out + '/chain.bin', 'wb').write(blob); json.dump(lines, open(out + '/chain-lines.json', 'w'), separators=(',', ':')); print(round(len(blob) / 1e3), 'KB of chain')
if __name__ == '__main__': main(*sys.argv[1:])
