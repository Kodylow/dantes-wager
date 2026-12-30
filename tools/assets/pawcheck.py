"""python3 pawcheck.py <anim.glb from paws.py, before packing> <body.glb raw> : faults of four-footed clips, by number. For each clip: does the loop close, how fast does the fastest joint turn, does a planted paw slide over the ground it should stand on, does it sink."""
import json, struct, sys, numpy as np
from scipy.spatial.transform import Rotation as R
def read(p):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); d = b[28 + n:]
    def acc(i): a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]; return np.frombuffer(d, '<f4', a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
    return g, acc
def main(anim, body):
    g, acc = read(anim); B, _ = read(body); marks = json.load(open(anim.replace('.glb', '.json'))); N = B['nodes']; up = {c: i for i, n in enumerate(N) for c in n.get('children', [])}; name = {n['name']: i for i, n in enumerate(N) if 'name' in n}; rest = np.array([n.get('translation', [0, 0, 0]) for n in N]); hip = rest[name['Hips']][1]; bad = 0
    for a in g['animations']:
        q, pos, T = {}, {}, None
        for c in a['channels']:
            s = a['samplers'][c['sampler']]; n = g['nodes'][c['target']['node']]['name']; T = acc(s['input'])[:, 0]; (q if c['target']['path'] == 'rotation' else pos)[n] = acc(s['output'])
        m = marks[a['name']]; F = len(T); fps = (F - 1) / m['dur']; turn = {n: np.degrees((R.from_quat(v[:-1]).inv() * R.from_quat(v[1:])).magnitude()) * fps for n, v in q.items() if len(v) == F}; fast = max(turn, key=lambda n: turn[n].max()); jerk = max(np.abs(np.diff(v)).max() / fps for v in turn.values())
        close = max(np.degrees((R.from_quat(v[0]).inv() * R.from_quat(v[-1])).magnitude()) for v in q.values()) if m['loop'] else 0
        def world(n):
            i = name[n]; P = np.zeros((F, 3)); chain = []
            while i is not None: chain.append(i); i = up.get(i)
            for i in chain:
                k = N[i]['name']; r = R.from_quat(q[k] if k in q and len(q[k]) == F else [[0, 0, 0, 1]] * F); t = pos.get(k); t = np.tile(rest[i], (F, 1)) if t is None or len(t) != F else (t * hip if k == 'Hips' else t); P = r.apply(P) + t
            return P
        slide, sink = 0, 0
        for n in ('ForeL5', 'ForeR5', 'HindL4', 'HindR4'):
            P = world(n); low = P[:, 1] < rest[0][1] + .062 * 1.0; still = low[:-1] & low[1:]; v = np.diff(P[:, 2]) * fps + (0 if 'Root' in pos else abs(m['travel'][2]) / m['dur'] * -1); sink = min(sink, P[:, 1].min()); slide = max(slide, np.percentile(np.abs(v[still]), 80) if still.sum() > 3 and m['loop'] else 0)
        flag = close > 1 or turn[fast].max() > 1600 or slide > .25; bad += flag; print(f"{a['name']:16} loop off {close:5.2f} deg  fastest {fast:7} {turn[fast].max():6.0f} deg/s  jolt {jerk:5.1f} deg a frame  slide {slide:5.2f}/s  sinks {sink:6.3f} {'  <-- look' if flag else ''}")
    return bad
if __name__ == '__main__': main(*sys.argv[1:3])
