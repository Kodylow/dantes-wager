"""python3 tools/assets/minos-king.py <king|head|hand> <raw.npz> <raw.glb>     then: sh tools/assets/pack.sh raw.glb public/assets/body/minos-<piece>.glb 2048
Minos, grown in three pieces (TRELLIS.2 figures king-1, head-2, hand-1), each made into one closed skin by giant.py, in the measures of src/sim/guardians/minos/plan.ts: metres, waist at the origin, facing +Z.
The king keeps the pose he was grown in; src/render/guardians/minos/body-bind.ts says where his joints lie in it. The hand is a left one in its bone's own frame: fingers +X, back +Y, thumb +Z, wrist at the origin."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import giant
from scipy.spatial import cKDTree
KING, HEAD, HAND = 37., 17.5, 11.5
MID = -.022

def shaved(v, f, a):
    """His first head goes: another is put on him. The beard that lay on his breast is pressed flat on to it and takes the skin from lower down."""
    from scipy.interpolate import RBFInterpolator
    x, y, z = v[:, 0] - MID, v[:, 1], v[:, 2]; hair = (np.abs(x) < .15) & (y > -.12) & (y < .16) & (z > -.02) & (z > -.02 + (np.abs(x) > .1) * .015)
    rim = (np.abs(x) < .2) & (y > -.2) & (y < .1) & (z > -.02) & ~((np.abs(x) < .15) & (y > -.12)); r = np.flatnonzero(rim); r = r[v[r, 2] > .0]; c = np.round(v[r, :2] / .012).astype(int); _, k = np.unique(c @ [1, 1000], return_inverse=True); best = np.full(k.max() + 1, -9.); np.maximum.at(best, k, v[r, 2]); top = r[v[r, 2] > best[k] - .001]; top = top[:: max(1, len(top) // 700)]
    F = RBFInterpolator(np.c_[v[top, 0], v[top, 1]], v[top, 2], smoothing=2e-4, kernel='thin_plate_spline'); h = np.flatnonzero(hair); lie = F(v[h, :2]); slope = np.clip((v[h, 1] - .02) / .1, 0, 1); lie = np.minimum(lie, .085 - slope * .06); move = v[h, 2] > lie; v = v.copy(); v[h[move], 2] = lie[move] + (v[h[move], 2] - lie[move]) * .06
    donor = np.flatnonzero((np.abs(x) < .16) & (y < -.11) & (y > -.26) & (z > .02)); T = cKDTree(v[donor, :2]); q = np.c_[v[h, 0], -.12 - np.abs((v[h, 1] + .12) % .26 - .13)]; _, i = T.query(q, workers=-1); a = a.copy(); a[h] = a[donor[i]]; return v, f, a
def combed(v, f, a):
    """Two threads of spittle as thick as ropes, and the shoulders under the collar, are left out."""
    x, y, z = v.T; wet = (a[:, :3].mean(1) > .5) & (np.abs(x) < .07) & (y < -.045) & (y > -.24) & (z > .3); ring = -.2 - 1.08 * z; beard = (z > .235) & (np.abs(x) < .2); under = (y < ring - .035) & ~beard & (z > -.06); back = (z <= -.06) & (y < -.27) & (z > -.31 - (y + .5) * .2) ; bad = wet | under | back | (np.abs(x) > .36); print('left out', bad.mean()); g = f[~bad[f].any(1)]; use = np.unique(g); ix = np.full(len(v), -1); ix[use] = np.arange(len(use)); return v[use], ix[g].astype(np.int32), a[use]
EDIT = {'king': shaved, 'head': combed}
real = giant.read
def read(path, turn=np.eye(3), n=1000): v, f, a = real(path, turn, n); e = EDIT.get(sys.argv[1]); return e(v, f, a) if e else (v, f, a)
giant.read = read
def thinned():
    """Blender takes nine million triangles down to ninety thousand in an hour, or never. This takes them down to half a million first, in seconds."""
    import body, bpy, fast_simplification; settle = body.settle
    def first(o):
        me = o.data; n = len(me.polygons); m = next((m for m in o.modifiers if m.type == 'DECIMATE'), None)
        if m and n > 6e5:
            p = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', p); f = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', f); p, f = fast_simplification.simplify(p.reshape(-1, 3), f.reshape(-1, 3), target_count=500000); print('first down to', len(f), flush=True)
            q = bpy.data.meshes.new('thin'); q.from_pydata(p, [], f); q.validate(); q.shade_smooth(); want = m.ratio * n; o.data = q; m.ratio = min(1, want / len(q.polygons))
        settle(o)
    body.settle = first
def cropped(path, bad):
    """The open ends come out as lace. They go under the belt, under the collar and into the irons of the other hands."""
    import json, struct; b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); body = bytearray(b[28 + n:]); q = g['meshes'][0]['primitives'][0]; get = lambda i, t, k: (lambda a, v: np.frombuffer(bytes(body), t, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k))(g['accessors'][i], g['bufferViews'][g['accessors'][i]['bufferView']])
    v, f = get(q['attributes']['POSITION'], '<f4', 3), get(q['indices'], '<u4', 1).reshape(-1, 3); f = f[~bad(v)[f].any(1)]
    # what hangs by nothing goes too
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; _, one = np.unique(np.round(v * 1000).astype(np.int64), axis=0, return_inverse=True); one = one.reshape(-1); w = one[f]; _, c = connected_components(coo_matrix((np.ones(len(w) * 2), (np.r_[w[:, 0], w[:, 1]], np.r_[w[:, 1], w[:, 2]])), (one.max() + 1,) * 2)); size = np.bincount(c[w[:, 0]]); f = f[size[c[w[:, 0]]] > 400]
    a = g['accessors'][q['indices']]; o = g['bufferViews'][a['bufferView']].get('byteOffset', 0); d = f.astype('<u4').tobytes(); body[o:o + len(d)] = d; a['count'] = f.size; g['bufferViews'][a['bufferView']]['byteLength'] = len(d); j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(body)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(body), b'BIN\0') + body); print('kept', len(f))
ARMS = [((.274, -.138, -.155), (.378, -.235, .04)), ((-.315, -.125, -.15), (-.413, -.245, .045))]   # elbow and wrist, as in body-bind.ts
def ends(p):
    on = lambda q: (np.array(q) + (-MID, .33, .12)) * KING; bad = (p[:, 1] < -.95) | (p[:, 1] > 16.6) | ((p[:, 1] > 15.1) & (p[:, 2] > -2.5))
    for e, w in ARMS: e, w = on(e), on(w); d = (w - e) / np.linalg.norm(w - e); bad |= (np.sign(p[:, 0]) == np.sign(w[0])) & (np.abs(p[:, 0]) > 9.5) & ((p - w) @ d > .1) & (np.linalg.norm(p - w, axis=1) < 12)
    return bad
CROP = {'king': ends, 'head': lambda p: np.zeros(len(p), bool), 'hand': lambda p: p[:, 0] < -1.55}
giant.WHO |= {
    'king': dict(tall=KING, at=(-MID * KING, .33 * KING, .12 * KING), tris=85000, grain=900, cell=.0028, inside=[(0, 8, 3), (0, 2, 3), (0, 12, 1)], lid=lambda p: (p[:, 1] < -1.5) | ((p[:, 1] > 16.6) & (np.abs(p[:, 0]) < 5)),
        # below the belt is the serpent; past the wrists are the other hands; over the neck the other head
        keep=lambda p: (p[:, 1] > -3) & ~((p[:, 1] > 15.6) & (p[:, 2] > -1.5)) & (p[:, 1] < 17.4) & ~((np.abs(p[:, 0]) > 10) & (p[:, 2] > 6.6))),
    'head': dict(tall=HEAD, at=(0, 21.5, 2), tris=90000, grain=900, cell=.0032, inside=[(0, 23.5, 0), (0, 26.5, 0), (0, 20, -1), (0, 25, 3)],
        # open below, between the hair and the beard, where the neck comes in; and the mouth is a mouth
        lid=lambda p: (lambda x, y, z: (np.abs(x) < .1) & (y > -.21) & (y < -.012) & (z > .11) | (z < .16) & (y < np.where(np.abs(x) > .2, -.17, -.27) - .26 * (z + .2)))(p[:, 0] / HEAD, (p[:, 1] - 21.5) / HEAD, (p[:, 2] - 2) / HEAD)),
    'hand': dict(turn=((0, 1, 0), (0, 0, -1), (-1, 0, 0)), tall=HAND, at=(.2 * HAND, 0, 0), tris=30000, grain=700),
}
if __name__ == '__main__':
    if sys.argv[1] != 'crop': thinned(); giant.made(*sys.argv[1:])
    name, out = (sys.argv[2], sys.argv[3]) if sys.argv[1] == 'crop' else (sys.argv[1], sys.argv[3])   # crop <name> <raw.glb>: only that
    if name in CROP: cropped(out, CROP[name])
