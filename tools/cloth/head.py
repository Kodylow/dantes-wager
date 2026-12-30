"""python3 head.py <face arrays, without ending> <dir of the body's arrays>: puts his head, neck and all, where it stands on the body, as head.npz for the hood to hang on. The arrays are made by arrays.mjs from public/assets/face/hawk.glb."""
import sys, json, numpy as np
f, S = sys.argv[1:3]; J = json.load(open(f + '.skin.json')); M = np.array(J['meshWorld']).reshape(4, 4).T; p = np.fromfile(f + '.POSITION.f32', np.float32).reshape(-1, 3); top = next(j for j in json.load(open(f'{S}/hawk-raw.skin.json'))['joints'] if j['name'] == 'Head')['world'][12:15]
v = (np.c_[p, np.ones(len(p))] @ M.T)[:, :3] + top; k = np.fromfile(f + '._NECK.f32', np.float32); print(v.min(0), v.max(0)); [print(round(y, 2), v[m].min(0).round(3), v[m].max(0).round(3)) for y in np.arange(1.44, 1.62, .03) if (m := abs(v[:, 1] - y) < .012).any()]
np.savez(f'{S}/head.npz', v=v.astype(np.float32), f=np.fromfile(f + '.idx.u32', np.uint32).reshape(-1, 3).astype(np.int32), neck=k)
