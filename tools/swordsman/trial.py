"""python3 trial.py <folder of performances> <work folder> [names] : every performance as a clip hero/try-<name> in public/assets/anim/learnt.glb (never commit that), and <work>/acts.json for `node tools/swings.mjs <names> --acts <work>/acts.json`, each played under his heavy blow (which lands at .4 s)."""
import sys, os, json, glob, subprocess; H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, '../..'); sys.path[:0] = [H, os.path.join(H, '../assets')]
src, W = sys.argv[1:3]; os.makedirs(W, exist_ok=True); names = sys.argv[3].split(',') if len(sys.argv) > 3 else sorted(os.path.basename(p)[:-4] for p in glob.glob(src + '/*.npz')); import numpy as np
spec, acts = [], {}
for n in names:
    subprocess.run([sys.executable, os.path.join(H, 'give.py'), f'{src}/{n}.npz', f'{W}/{n}.npz'], check=True); d = np.load(f'{W}/{n}.npz'); L = (len(d['rot']) - 1) / 30; hit = float(d['main']) ; spec.append(dict(id='hero/try-' + n, take=n, hit=[hit]))
    a = max(0, hit - .8); acts[n] = {'as': 'heavy', 'take': {'clip': 'hero/try-' + n, 'map': [[.4 - (hit - a) / 2, a], [.4, hit], [min(1, .4 + (L - hit) / 2), min(L, hit + 1.2)]]}}

    if 'hits' in np.load(f'{src}/{n}.npz') and len(np.load(f'{src}/{n}.npz')['hits']) == 5:      # a chain: its five cuts under his four presses
        h = [float(x) for x in np.load(f'{src}/{n}.npz')['hits']]; c = lambda t: round(min(max(2 * t, 0), L), 3); w = [h[0] + (h[1] - h[0]) * .5, h[1] + (h[2] - h[1]) * .5, h[3] + (h[4] - h[3]) * .3]; T = lambda m, span: [{'at': 0, 'clip': 'hero/try-' + n, 'flow': True, 'span': span, 'map': [[round(a, 3), c(b)] for a, b in m]}]
        acts[n] = {'as': 'combo', 'takes': {'light1': T([[0, h[0] - .19], [.15, h[0]], [.3, w[0]], [.62, w[0] + .06]], .13), 'light2': T([[0, w[0]], [.14, h[1]], [.29, w[1]], [.62, w[1] + .05]], .1), 'light3': T([[0, w[1]], [.13, h[2]], [.3, h[3]], [.46, w[2]], [.7, w[2] + .05]], .1), 'light4': T([[0, w[2]], [.31, h[4]], [.45, h[4] + .17], [.95, h[4] + .5]], .1)}}
json.dump(spec, open(f'{W}/spec.json', 'w')); json.dump(acts, open(f'{W}/acts.json', 'w'), indent=1); subprocess.run([sys.executable, os.path.join(H, '../assets/clips.py'), f'{W}/spec.json', W, f'{W}/learnt.glb'], check=True)
subprocess.run(['sh', os.path.join(H, '../assets/pack.sh'), f'{W}/learnt.glb', os.path.join(R, 'public/assets/anim/learnt.glb')], check=True); subprocess.run(['cp', f'{W}/learnt.json', os.path.join(R, 'public/assets/anim/learnt.json')])
