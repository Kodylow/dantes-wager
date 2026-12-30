"""python raw.py IN.npz OUT : the solved frames as plain numbers for pack.mjs."""
import sys, json, numpy as np
q = np.load(sys.argv[1]); v, n, u = q['v'], q['n'], q['u']; at = np.abs(v).max() * 1.0001; go = np.percentile(np.abs(u), 99.9)
V = np.zeros(len(v), dtype=[('p', '<i2', 4), ('n', 'i1', 4), ('u', 'i1', 4)]); V['p'][:, :3] = np.round(v / at * 32767); n = n / np.maximum(1e-6, np.linalg.norm(n, axis=1, keepdims=True)); V['n'][:, :3] = np.round(n * 127); V['u'][:, :3] = np.round(np.clip(u / go, -1, 1) * 127)
V.tofile(sys.argv[2] + '.v'); q['f'].astype('<u4').tofile(sys.argv[2] + '.f'); json.dump(dict(at=float(at), go=float(go), vs=q['vs'].tolist(), fs=q['fs'].tolist(), t=[round(float(x), 5) for x in q['t']]), open(sys.argv[2] + '.json', 'w'))
