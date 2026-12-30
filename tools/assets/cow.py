"""python3 tools/assets/cow.py <wooden-cow raw.npz> <raw.glb>          then: sh tools/assets/pack.sh raw.glb public/assets/body/minotaur-cow.glb 2048
The hollow cow that Daedalus made (Z-Image-Turbo picture, TRELLIS.2 figure; see grown.py), as boards that can fly apart. She was grown as one skin: she is given the thickness of a plank, then sawn along her length and across, each course at other places, and every sawn end is closed.
One mesh, 1 long, facing -y (Blender), hooves on the ground. TEXCOORD_1 = ((number of the board + .5) / 256, .1 her outside, .5 her inside, .9 a sawn end)."""
from sculpt import *; import grown, asterion as A; from body import arrays; from glb import Out
CELL, SZ = float(os.environ.get('CELL', .0025)), 2048 if not os.environ.get('QUICK') else 1024
def shell(path):
    from scipy import ndimage as N
    d = np.load(path); v, _, a = A.coarser(d['v'].astype(np.float32), None, d['a'].astype(np.float32) / 255, int(.6 / CELL * 1.8)); del d; v = v - (v.min(0) + v.max(0)) / 2; v[:, 2] -= v[:, 2].min(); lo = v.min(0) - 8 * CELL; size = tuple((np.ceil((v.max(0) - lo) / CELL).astype(int) + 8).tolist()); g = np.zeros(size, bool); g[tuple(np.round((v - lo) / CELL).astype(int).T)] = True
    s = N.binary_closing(g, np.ones((3, 3, 3)), 1); s = A.swell(s, 2); s = A.swell(s, 1, True); l, n = N.label(s, np.ones((3, 3, 3))); k = np.bincount(l.ravel()); keep = k > 400; keep[0] = False; s = keep[l]; print('bits', n, 'kept', keep.sum()); p, f = A.surface(s, CELL, lo); q, col, _ = A.dress(p, v, a, CELL); print('shell', len(p), len(f)); return q, f, col
def saw(o, at_, no):
    """In two, both halves closed where the saw went."""
    out = []
    for s in (1, -1):
        q = copy(o); b = bmesh.new(); b.from_mesh(q.data); r = bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=at_, plane_no=no * s, clear_outer=True, dist=1e-7); rim = [e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge) and e.is_boundary]; cap = b.faces.layers.int.get('cap') or b.faces.layers.int.new('cap')
        if rim:
            for x in bmesh.ops.triangle_fill(b, use_beauty=True, use_dissolve=False, edges=rim, normal=no * s)['geom']:
                if isinstance(x, bmesh.types.BMFace): x[cap] = 1; x.smooth = False; (x.normal_flip() if x.normal.dot(no * s) < 0 else None)
        b.to_mesh(q.data); b.free(); out.append(q) if len(q.data.polygons) else bpy.data.objects.remove(q)
    bpy.data.objects.remove(o); return out
def boards(o):
    r = np.random.default_rng(12); tilt = lambda n, k=.03: unit(V(*n) + r.standard_normal(3) * k); done = []
    def rows(os_, axis, cuts, k=.02):
        out = []
        for q in os_:
            P = pts(q); lo, hi = P[:, axis].min(), P[:, axis].max(); rest = [q]
            for c in cuts:
                c = c + r.uniform(-1, 1) * k; n = [0, 0, 0]; n[axis] = 1
                if not lo + .012 < c < hi - .012 or not rest: continue
                h = saw(rest.pop(), V(*[c if i == axis else 0 for i in range(3)]) + V(0, 0, .37 if axis != 2 else 0), tilt(n)); rest += h[:1] + h[1:] if len(h) == 2 and pts(h[0])[:, axis].mean() < pts(h[1])[:, axis].mean() else h[::-1]
            out += rest
        return out
    body, tail = (lambda h: sorted(h, key=lambda q: pts(q)[:, 1].mean()))(saw(o, V(0, .425, .4), V(0, 1, .12))); done += rows([tail], 2, (.30,), .01)
    head, body = (lambda h: sorted(h, key=lambda q: pts(q)[:, 1].mean()))(saw(body, V(0, -.315, .42), unit(V(0, 1, -.35))))
    crown, face = (lambda h: sorted(h, key=lambda q: -pts(q)[:, 2].mean()))(saw(head, V(0, -.40, .515), unit(V(0, .25, 1)))); done += rows([crown], 0, (-.045, .045), .004); done += rows(rows([face], 2, (.425,), .004), 0, (0,), .004)
    legs, trunk = (lambda h: sorted(h, key=lambda q: pts(q)[:, 2].mean()))(saw(body, V(0, 0, .215), V(0, 0, 1)))
    for q in rows(rows([legs], 1, (.1,), .001), 0, (0,), .001): done += rows([q], 2, (.12, .055), .012)
    sides = rows([trunk], 0, (-.052, .052), .004)   # the ridge of her back and the keel under her run whole
    for q in sides: 
        if abs(pts(q)[:, 0].mean()) < .04: done += rows(rows([q], 2, (.40,), .01), 1, (-.17, -.02, .13, .28), .035)
        else: done += rows(rows([q], 2, (.262, .305, .345, .388, .43, .472), .008), 1, (-.19, -.05, .10, .25), .05)
    return [q for q in done if len(q.data.polygons) > 8]
def make(path, out):
    bpy.ops.wm.read_factory_settings(use_empty=True); kept = f'{A.KEEP}/cow.npz'; os.makedirs(A.KEEP, exist_ok=True)
    if os.path.exists(kept) and not os.environ.get("ANEW"): d = np.load(kept); v, f, a = d['v'], d['f'], d['a']
    else: v, f, a = shell(path); np.savez(kept, v=v, f=f, a=a)
    me = bpy.data.meshes.new('cow'); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(len(f) * 3); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(len(f), dtype=np.int32) * 3); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.update(calc_edges=True)
    for n, k in (('coat', slice(0, 3)), ('feel', slice(3, 6))): me.attributes.new(n, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[a[:, k], np.ones(len(a))].astype(np.float32).ravel())
    high = bpy.data.objects.new('cow', me); bpy.context.scene.collection.objects.link(high); low = copy(high); [low.data.attributes.remove(low.data.attributes[k]) for k in ('coat', 'feel')]; thin(low, 200000); thin(low, int(os.environ.get('TRIS', 44000))); grown.TILE = SZ; grown.charted(low); D = .004; coat, feel = grown.painted(high, low, 'coat', D), grown.painted(high, low, 'feel', D); nm = bake_from(high, low, SZ, 'NORMAL', D); ao = np.clip(bake_from(high, low, SZ, 'AO', D)[..., 0] * 1.1, 0, 1); bpy.data.objects.remove(high); low.data.materials.clear(); print('baked', flush=True)
    bs = boards(low); print('boards', len(bs)); P, N, U, W, F, base = [], [], [], [], [], 0
    for i, q in enumerate(bs):
        b = bmesh.new(); b.from_mesh(q.data); L = b.faces.layers.int.get('cap'); bmesh.ops.triangulate(b, faces=b.faces[:]); b.faces.ensure_lookup_table(); cap = np.array([x[L] for x in b.faces]) if L else np.zeros(len(b.faces), int); b.to_mesh(q.data); b.free(); me, co, vi, nr, uv, tr = arrays(q); c3 = np.repeat(cap[:len(tr) // 3], 3); own = np.zeros(len(vi), int); own[tr] = c3
        key = np.round(np.concatenate([vi[:, None], nr * 50, uv * 8192, own[:, None]], 1)).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); p, n = co[vi[first]], nr[first]; w = p - np.stack([0 * p[:, 0], p[:, 1], np.full(len(p), .37)], 1); inside = (n * w).sum(1) < 0; kind = np.where(own[first] == 1, .9, np.where(inside & (p[:, 2] > .2) & (np.abs(p[:, 1]) < .43), .5, .1))
        P.append(A.g2(p)); N.append(A.g2(n)); U.append(np.stack([uv[first][:, 0], 1 - uv[first][:, 1]], 1)); W.append(np.stack([np.full(len(p), (i + .5) / 256), kind], 1)); F.append(inv[tr] + base); base += len(first)
    P, N, U, W, F = map(np.concatenate, (P, N, U, W, F)); o = Out(); at_ = {'POSITION': o.acc(P.astype('f4'), 'VEC3', 34962, True), 'NORMAL': o.acc(N.astype('f4'), 'VEC3', 34962), 'TEXCOORD_0': o.acc(U.astype('f4'), 'VEC2', 34962), 'TEXCOORD_1': o.acc(W.astype('f4'), 'VEC2', 34962)}; col = np.clip(np.clip(coat, 0, 1) * (.4 + .6 * ao)[..., None], 0, 1); r = np.clip(feel[..., 1], .35, 1)
    o.g['materials'] = [{'name': 'cow', 'pbrMetallicRoughness': {'baseColorTexture': o.png(col, 'base'), 'metallicRoughnessTexture': o.png(np.stack([ao, r, 0 * r], -1), 'orm')}, 'normalTexture': o.png(nm, 'normal')}]; o.g['meshes'] = [{'name': 'cow', 'primitives': [{'attributes': at_, 'indices': o.acc(F.astype('u4'), 'SCALAR', 34963), 'material': 0}]}]; o.g['nodes'] = [{'name': 'cow', 'mesh': 0}]; o.g['scenes'][0]['nodes'] = [0]; o.save(out); print('WROTE', out, 'verts', len(P), 'tris', len(F) // 3, P.min(0).round(2), P.max(0).round(2))
if __name__ == '__main__': make(sys.argv[1], sys.argv[2])
