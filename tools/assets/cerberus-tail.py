"""The figure's own tail hung down over one leg; the tail that lashes is made in code, and two are one too many. This lays the hung one flat on the leg and draws its tip in. python3 cerberus-tail.py IN.glb OUT.glb, before pack.sh."""
import json, struct, sys, numpy as np
d = bytearray(open(sys.argv[1], 'rb').read()); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); a = j['accessors'][j['meshes'][0]['primitives'][0]['attributes']['POSITION']]; o = 28 + n + j['bufferViews'][a['bufferView']].get('byteOffset', 0) + a.get('byteOffset', 0)
p = np.frombuffer(d, np.float32, a['count'] * 3, o).reshape(-1, 3).copy(); q = p[:, :2]; D = np.full(len(p), 9e9)
L = np.array([[1.3, 25.5], [1.5, 21], [2, 18], [3.5, 15], [6, 11.8], [9, 9], [12, 8.3], [14.5, 8.4], [17.5, 10.5]])
for u, w in zip(L[:-1], L[1:]): t = np.clip(((q - u) @ (w - u)) / ((w - u) @ (w - u)), 0, 1); D = np.minimum(D, np.linalg.norm(q - u - t[:, None] * (w - u), axis=1))
x, y, z = p.T; leg = np.interp(y, [6, 8, 12, 16, 20, 24, 27], [-35.4, -33.6, -31.2, -32.4, -33, -32.8, -32.8])
z = z + (z < leg) * np.clip((3.6 - D) / .7, 0, 1) * (y > 5.2) * (y < 27) * (leg - z) * .86
tip = (x > 10.4) * (D < 3.2) * (p[:, 2] < -30) * (y > 6.2); far = np.clip((x - 10.4) / 7, 0, 1); x, y, z = np.where(tip, 10.4 + (x - 10.4) * .06, x), np.where(tip, y + (9 - y) * .7 * np.minimum(1, far * 3), y), np.where(tip, z + (-33 - z) * .8 * np.minimum(1, far * 3), z)
p = np.stack([x, y, z], 1).astype(np.float32); d[o:o + p.nbytes] = p.tobytes(); a['max'], a['min'] = [float(k) for k in p.max(0)], [float(k) for k in p.min(0)]
h = json.dumps(j).encode(); h += b' ' * (-len(h) % 4); out = d[:12] + struct.pack('<I', len(h)) + d[16:20] + h + d[20 + n:]; out[8:12] = struct.pack('<I', len(out)); open(sys.argv[2], 'wb').write(out)
