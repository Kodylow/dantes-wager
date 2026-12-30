"""What the bosses' own scripts add to giant.py: a first quick thinning of nine million triangles, and cutting ends off a finished piece."""
import numpy as np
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
