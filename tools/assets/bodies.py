"""The recipes. Each source is credited in public/assets/body/<name>.credit.json."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from body import *
def soft(x, k=6): return np.asarray(Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(k)), np.float32) / 255

def uvmask(ob, want):
    """The part of a texture that belongs to some of the body."""
    from PIL import ImageDraw
    I = Image.new('L', (TILE, TILE)); d = ImageDraw.Draw(I); uv = ob.data.uv_layers[0].data; vs = ob.data.vertices
    for p in ob.data.polygons:
        if all(want(vs[i].co) for i in p.vertices): d.polygon([(uv[l].uv[0] * TILE, (1 - uv[l].uv[1]) * TILE) for l in p.loop_indices], fill=255, outline=255)
    return np.asarray(I.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.5)), np.float32)[..., None] / 255
NU, NV = 42, 54   # the cloak's weave
def hero(src, out):
    """Dante: the Medieval Guard's leather and boots, without helmet or mask, under a crimson hood and cloak."""
    bpy.ops.wm.read_factory_settings(use_empty=True); b = Body(); G = Glb(f'{src}/ca548172.glb'); obs = [o for o in load(f'{src}/ca548172.glb') if o.type == 'MESH']; obs.sort(key=lambda o: o.name); S = 1.78 / 199.; M = mat(S, (0, 0, -.2476 * S))
    for o in obs: freeze(o, M)
    red = (.23, .017, .014)
    k = lambda i: G.maps(i, TILE)
    base, r, m, n = k(0); hands = uvmask(obs[0], lambda v: v.z < .935 and abs(v.x) > .3); face = uvmask(obs[0], lambda v: v.z > 1.43)
    glove = tint(base, (.075, .045, .032), .05); base[..., :3] = base[..., :3] * (1 - hands) + glove[..., :3] * hands; base[..., :3] *= 1 - face * .7; r = r * (1 - hands[..., 0]) + np.clip(r * 1.1, .45, .8) * hands[..., 0]; skin = b.tile(base, r, m, n)
    base, r, m, n = k(1); mail = b.tile(tint(base, red, .1), np.clip(r + .25, .55, 1), m * .1, n)
    arms = b.tile(*k(2)); mantle = b.tile(*k(3)); brig = b.tile(*k(5)); boots = b.tile(*k(6))
    b.add(obs[0], skin, 5500, tag='skin'); b.add(obs[1], mail, 1800, tag='skirt'); b.add(obs[2], arms, 2400); b.add(obs[3], mantle, 3200); b.add(obs[5], brig, 5000); b.add(obs[6], brig, 2200); b.add(obs[7], boots, 3400)
    # the mail coif hides behind the hood and the helmet stays in the ground
    bm = bmesh.new(); bm.from_mesh(obs[1].data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > 1.42], context='VERTS'); bm.to_mesh(obs[1].data); bm.free()
    H = Glb(f'{src}/a76f2d5c.glb'); hs = [o for o in load(f'{src}/a76f2d5c.glb') if o.type == 'MESH']; hood = next(o for o in hs if o.name.startswith('set3')); W = [hood.matrix_world @ mathutils.Vector(c) for c in hood.bound_box]; lo = [min(p[i] for p in W) for i in range(3)]; hi = [max(p[i] for p in W) for i in range(3)]
    s = .43 / (hi[2] - lo[2]); freeze(hood, mat((s * 1.08, s * 1.12, s), (-(lo[0] + hi[0]) / 2 * s * 1.08, .012 - (lo[1] + hi[1]) / 2 * s * 1.12, 1.385 - lo[2] * s))); base, r, m, n = H.maps(2, TILE); b.add(hood, b.tile(tint(base, red, .05, .62), np.clip(r, .7, 1), m * 0, n), 2600, tag='hood')
    J = sides({'Hips': (0, .0, .945), 'Spine1': (0, .0, 1.0), 'Spine2': (0, .005, 1.085), 'Chest': (0, .01, 1.17), 'Neck1': (0, .035, 1.455), 'Neck2': (0, .02, 1.515), 'Head': (0, .005, 1.575),
        'LeftShoulder': (.025, -.01, 1.415), 'LeftArm': (.185, .03, 1.375), 'LeftForeArm': (.33, .035, 1.105), 'LeftHand': (.425, -.028, .9), 'LeftThumb1': (.415, -.07, .855), 'LeftThumb2': (.402, -.1, .815),
        'LeftIndex1': (.44, -.085, .815), 'LeftIndex2': (.437, -.097, .775), 'LeftMiddle1': (.443, -.063, .81), 'LeftMiddle2': (.438, -.075, .765), 'LeftRing1': (.441, -.04, .81), 'LeftRing2': (.435, -.048, .768), 'LeftPinky1': (.436, -.017, .815), 'LeftPinky2': (.43, -.022, .782),
        'LeftLeg': (.1, .0, .895), 'LeftShin': (.122, .02, .49), 'LeftFoot': (.145, .05, .09), 'LeftToeBase': (.158, -.05, .03)})
    cape(b, src, red); finish(b, J, out, 'hero', 'skin')

def cape(b, src, red, long=1.32, hem=None):
    """A cloak draped by a cloth simulation over the finished body, so its folds are real folds."""
    nu, nv = NU, NV; me = bpy.data.meshes.new('cape'); co = []; 
    for j in range(nv):
        v = j / (nv - 1)
        for i in range(nu):
            u = i / (nu - 1) * 2 - 1; a = u * 1.5; d = v * long; over = min(d, .2); R = .125 + over + max(d - .2, 0) * .12; co.append((np.sin(a) * R * 1.12, .035 + np.cos(a) * R, 1.535 - over * .3 - max(d - .2, 0)))
    fs = [(j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu - 1)]; me.from_pydata(co, [], fs); uv = me.uv_layers.new()
    for l in me.loops: uv.data[l.index].uv = ((l.vertex_index % nu) / (nu - 1) * .96 + .02, 1 - (l.vertex_index // nu) / (nv - 1) * .96 - .02)
    ob = bpy.data.objects.new('cape', me); sc = bpy.context.scene; sc.collection.objects.link(ob); g = ob.vertex_groups.new(name='pin'); g.add(list(range(nu)), 1, 'REPLACE'); g.add(list(range(nu, nu * 2)), .7, 'REPLACE')
    # one closed, slightly fat body to fall on: thin armour plates let cloth through
    solid = []
    for q in b.parts:
        if q['tag'] == 'hood': continue
        k = q['ob'].copy(); k.data = q['ob'].data.copy(); sc.collection.objects.link(k); solid.append(k)
    bpy.ops.object.select_all(action='DESELECT')
    for k in solid: k.select_set(True)
    bpy.context.view_layer.objects.active = solid[0]; bpy.ops.object.join(); hull = bpy.context.view_layer.objects.active; r = hull.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .022; w = hull.modifiers.new('w', 'DISPLACE'); w.strength = .012; w.mid_level = 0; settle(hull); hull.modifiers.new('t', 'DECIMATE').ratio = min(1, 7000 / len(hull.data.polygons)); settle(hull); hull.modifiers.new('c', 'COLLISION'); hull.collision.thickness_outer = .01; solid = [hull]
    c = ob.modifiers.new('cloth', 'CLOTH'); s = c.settings; s.quality = 5; s.mass = .35; s.tension_stiffness = 25; s.compression_stiffness = 25; s.shear_stiffness = 8; s.bending_stiffness = .6; s.vertex_group_mass = 'pin'; c.collision_settings.collision_quality = 2; c.collision_settings.distance_min = .012; c.point_cache.frame_end = 60
    s.use_sewing_springs = False; s.shrink_min = -.06
    import time; t = time.time()
    for f in range(1, 41): sc.frame_set(f)
    print('cloth', round(time.time() - t), 's', flush=True)
    dg = bpy.context.evaluated_depsgraph_get(); drape = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg)
    for k in solid: bpy.data.objects.remove(k)
    d = bpy.data.objects.new('cloak', drape); sc.collection.objects.link(d); bpy.data.objects.remove(ob); m = d.modifiers.new('s', 'SMOOTH'); m.iterations = 2
    for p in drape.polygons: p.use_smooth = True
    im = lambda n, k=1: np.asarray(Image.open(f'{src}/linen_{n}.jpg').convert('RGB').resize((TILE // 3 + 1,) * 2, Image.LANCZOS), np.float32) / 255; rep = lambda a: np.tile(a, (4, 4, 1))[:TILE, :TILE]
    rs = np.random.default_rng(4); noise = sum(soft(rs.random((TILE, TILE)), s) * w for s, w in ((60, 6), (20, 2.5), (6, 1))); noise = (noise - noise.mean()) / noise.std()
    y = np.linspace(0, 1, TILE)[:, None]; col = tint(np.concatenate([rep(im('diff')), np.ones((TILE, TILE, 1), np.float32)], -1), red, .05, 1.0); dirt = np.clip((y - .72) * 3.2 + noise * .12, 0, 1)[..., None]; col[..., :3] = col[..., :3] * (1 + noise[..., None] * .1) * (1 - dirt * .72) + np.array([.05, .035, .025]) * dirt
    ragged = soft(rs.random((1, TILE)).repeat(8, 0), 3)[0]; ragged = (ragged - ragged.mean()) / ragged.std(); edge = .965 - .02 * np.abs(ragged) - .015 * np.abs(np.sin(np.arange(TILE) * .021)); col[..., 3] = (y < edge[None, :]).astype(np.float32); nm = rep(im('nor_gl'))
    if hem: x = np.linspace(0, 1, TILE)[None]; band = np.maximum(((y > .895) & (y < .945)) * 1., ((np.minimum(x, 1 - x) > .035) & (np.minimum(x, 1 - x) < .075)) * (y < .945))[..., None]; col[..., :3] = tint(np.concatenate([rep(im('diff')), np.ones((TILE, TILE, 1), np.float32)], -1), red, .05)[..., :3] * (1 + noise[..., None] * .06) * (1 - band) + np.array(hem) * (1 + noise[..., None] * .12) * band; col[..., 3] = 1   # woven, and whole
    b.add(d, b.tile(np.clip(col, 0, 1), np.clip(rep(im('rough'))[..., 0], .75, 1), np.zeros((TILE, TILE), np.float32), nm), tag='cape')

def apart(me, pts, w, names, J):
    """Bodies are often modelled with the arms against the ribs or thigh against thigh, and weights leak across the gap. A limb may only hold skin that you can walk to from it without going far out of the way."""
    from scipy.sparse import csr_matrix; from scipy.sparse.csgraph import dijkstra, connected_components; from scipy.spatial import cKDTree
    _, first, inv = np.unique(np.round(pts / .0006).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); P = pts[first]; e = np.array([[inv[x] for x in k.vertices] for k in me.edges]); e = e[e[:, 0] != e[:, 1]]; n = len(P)
    g = lambda e: csr_matrix((np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1), (e[:, 0], e[:, 1])), (n, n)); _, lab = connected_components(g(e), directed=False); more = []; size = np.bincount(lab); mid = [l for l in np.unique(lab) if size[l] > 60]; held = np.where(lab == size.argmax())[0]; mid.remove(size.argmax())
    while mid:   # pieces are strung together by their nearest points, the closest first; then each loose tooth or thorn by its own
        k = cKDTree(P[held]); best = min(((lambda d, j, q: (d.min(), q[d.argmin()], held[j[d.argmin()]], l))(*k.query(P[np.where(lab == l)[0]]), np.where(lab == l)[0]) for l in mid)); more.append(best[1:3]); mid.remove(best[3]); held = np.r_[held, np.where(lab == best[3])[0]]
    k = cKDTree(P[held])
    for l in np.where(size <= 60)[0]: q = np.where(lab == l)[0]; d, j = k.query(P[q]); more.append((q[d.argmin()], held[j[d.argmin()]]))
    G = g(np.concatenate([e, np.array(more, int).reshape(-1, 2)])); limb = lambda a, z, r: np.where((lambda s: (np.linalg.norm(P - (np.array(a) + s * (np.array(z) - a)), axis=1) < r))(np.clip((P - a) @ (np.array(z) - a) / ((np.array(z) - a) @ (np.array(z) - a)), 0, 1)[:, None]))[0]; out = w.copy()
    sets = [([x for x in names if x.startswith(('Hips', 'Spine', 'Chest', 'Neck', 'Head'))], limb(J['Hips'], J['Neck2'], .17 * J['Neck1'][2] / 1.5))]
    for s in ('Left', 'Right'): sets += [([x for x in names if x.startswith(s) and not any(y in x for y in ('Leg', 'Shin', 'Foot', 'Toe', 'Shoulder'))], limb(J[s + 'ForeArm'], J[s + 'Hand'], .09)), ([s + x for x in ('Leg', 'Shin', 'Foot', 'ToeBase')], limb(J[s + 'Shin'], J[s + 'Foot'], .1))]
    for own, seed in sets:
        if not len(seed): out[:, [names.index(x) for x in own]] = 0; continue   # a figure cut off at the waist has no shins
        far = dijkstra(G, directed=False, indices=seed, min_only=True); near, _ = cKDTree(P[seed]).query(P); ok = np.clip(((near * 1.55 + .09) - far) / .04, 0, 1)[inv]
        for x in own: out[:, names.index(x)] *= ok
    for s, k in (('Left', 1), ('Right', -1)):
        for x in ('Leg', 'Shin', 'Foot', 'ToeBase'): out[:, names.index(s + x)] *= np.clip(pts[:, 0] * k / .05 + .5, 0, 1)
    s = out.sum(1); bad = s < .3; out /= np.maximum(s, 1e-9)[:, None]; _, j = cKDTree(pts[~bad]).query(pts[bad]); out[bad] = out[~bad][j]; return out / np.maximum(out.sum(1, keepdims=True), 1e-9)
def parted(ob, w, kind, most, least):
    """`kind` says of every point whether it is cloth, arm or foot. Cuts the faces between two kinds that go different ways (an arm and the sleeve round it, a foot and its hem), then every scrap of fewer than `least` faces that this leaves hanging in the air."""
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table(); far = lambda f: max(np.abs(w[a.index] - w[b.index]).sum() / 2 for a, b in (e.verts for e in f.edges)); cut = {f for f in bm.faces if len({kind[v.index] for v in f.verts}) > 1 and far(f) > most}; seen = set(cut); scraps = []
    for f in bm.faces:
        if f in seen: continue
        island, todo = [], [f]; seen.add(f)
        while todo:
            g = todo.pop(); island.append(g)
            for v in g.verts:
                for h in v.link_faces:
                    if h not in seen: seen.add(h); todo.append(h)
        if len(island) < least: scraps += island
    bmesh.ops.delete(bm, geom=list(cut) + scraps, context='FACES_ONLY'); bm.to_mesh(ob.data); bm.free(); print('parted', len(cut), 'faces, scraps', len(scraps))
def finish(b, J, out, who, skin, hull=0, fists=False, shell=None, mend=None, part=None):
    """hull: weights come from a sealed shell of this coarseness, for sculptures made of many loose pieces. fists: the hand stays as it was modelled."""
    rig = armature(J); body = next(q for q in b.parts if q['tag'] == skin)['ob']; low = (shell or body).copy(); low.data = (shell or body).data.copy(); low.modifiers.clear(); bpy.context.scene.collection.objects.link(low)
    if hull and not (shell and shell.name == 'core'): d = low.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, 2600 / len(low.data.polygons)); m = low.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = hull; settle(low); low.vertex_groups.clear()
    bm = bmesh.new(); bm.from_mesh(low.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); bm.to_mesh(low.data); bm.free(); heat(low, rig)
    for v in (.016, .02, .025) if shell and shell.name == 'core' else ():   # the bones do not always take: a coarser shell then
        if (weights(low, low.data, list(NAMES)).sum(1) > .01).any(): break
        print('coarser shell', v); bpy.data.objects.remove(low); low = shell.copy(); low.data = shell.data.copy(); low.modifiers.clear(); bpy.context.scene.collection.objects.link(low); m = low.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = v; settle(low); low.vertex_groups.clear(); heat(low, rig)
    names = list(NAMES); parent = dict(PARENT); extra = {}; bw = weights(low, low.data, names); print('unweighted', int((bw.sum(1) < .01).sum()), 'of', len(bw)); bv = np.array([v.co for v in low.data.vertices]); ok = bw.sum(1) > .01; bv, bw = bv[ok], bw[ok]
    if fists:
        for i, n in enumerate(names):
            if any(f in n for f in FINGERS): bw[:, names.index(n.split(next(f for f in FINGERS if f in n))[0] + 'Hand')] += bw[:, i]; bw[:, i] = 0
    cols, rowsn = 5, 5
    for c in range(cols):
        for r in range(rowsn):
            u = (c / (cols - 1) * 2 - 1); n = f'Cape{c}_{r}'; names.append(n); parent[n] = 'Chest' if r == 0 else f'Cape{c}_{r - 1}'
    for q in b.parts:   # a part may bring joints of its own
        for n, (p, at) in q.get('joints', {}).items(): names += [] if n in names else [n]; parent[n] = p; extra[n] = (p, at)
    W = []
    for q in b.parts:
        me = arrays(q['ob'])[0]; pts = np.array([v.co for v in me.vertices]); w = np.zeros((len(pts), len(names)), np.float32); w[:, :len(NAMES)] = nearest(bv, None, bw, pts, 24 if q['tag'] in ('skirt', 'hood', 'rag') else 10, .06 if q['tag'] in ('skirt', 'rag') else .02)
        if hull and q['tag'] == skin: w = apart(me, pts, w, names, J)
        if mend: w = mend(pts, w, names)
        if 'weigh' in q: w = q['weigh'](pts, names)   # a part that knows its own bones
        if q['tag'] == 'hood':
            h = np.clip((pts[:, 2] - 1.47) / .1, 0, 1)[:, None]; w *= 1 - h; w[:, names.index('Head')] += h[:, 0]
        if q['tag'] == 'skirt':  # cloth over the thighs follows both of them and the hips
            h = .45; w *= 1 - h; w[:, names.index('Hips')] += h
        if q['tag'] == 'cape':
            nu, nv = NU, NV; w[:] = 0; grid = pts.reshape(nv, nu, 3)
            for c in range(cols):
                for r in range(rowsn): extra[f'Cape{c}_{r}'] = (parent[f'Cape{c}_{r}'], tuple(grid[int(r / rowsn * (nv - 1)), int(round(c / (cols - 1) * (nu - 1)))]))
            i = np.arange(len(pts)); u = (i % nu) / (nu - 1) * (cols - 1); v = (i // nu) / (nv - 1) * rowsn - .5
            for c in range(cols):
                for r in range(rowsn): w[:, names.index(f'Cape{c}_{r}')] = np.clip(1 - np.abs(u - c), 0, 1) * np.clip(1 - np.abs(np.clip(v, 0, rowsn - 1) - r), 0, 1)
            pin = np.clip(1 - (i // nu) / 7, 0, 1); w *= (1 - pin)[:, None]; w[:, names.index('Chest')] += pin
        if part and q['tag'] == skin: parted(q['ob'], w, mend.kind, *part)
        W.append(w)
    if not extra: names = list(NAMES); W = [w[:, :len(names)] for w in W]
    write(out, b, J, W, names, parent, extra, {'who': who})
def cloud(seed, *sizes):
    rs = np.random.default_rng(seed); x = sum(soft(rs.random((TILE, TILE)), k) / soft(rs.random((TILE, TILE)), k).std() * w for k, w in sizes); return (x - x.mean()) / x.std()
def bake(ob, value):
    """One number per vertex, painted into the body's own texture space."""
    from PIL import ImageDraw
    I = Image.new('F', (TILE, TILE), 0.); d = ImageDraw.Draw(I); K = Image.new('L', (TILE, TILE)); e = ImageDraw.Draw(K); uv = ob.data.uv_layers[0].data
    for p in ob.data.polygons: q = [(uv[l].uv[0] % 1.0001 * TILE, (1 - uv[l].uv[1] % 1.0001) * TILE) for l in p.loop_indices]; d.polygon(q, fill=float(np.mean([value[i] for i in p.vertices]))); e.polygon(q, fill=255)
    a, k = np.asarray(I), np.asarray(K) / 255.; from scipy.ndimage import gaussian_filter as g; return g(a, 5) / np.maximum(g(k, 5), .05)
def dead(o, M, base, r, m, seed, cloth=False):
    """Ash lies on what faces up, mud climbs from below, steel has rusted, cloth has rotted from the hem."""
    R = (M @ o.matrix_world).to_3x3().normalized(); up = bake(o, [max((R @ v.normal).normalized().z, 0) for v in o.data.vertices]); z = bake(o, [(M @ o.matrix_world @ v.co).z for v in o.data.vertices]); a, b = cloud(seed, (24, 1), (6, .7), (2, .5)), cloud(seed + 9, (40, 1), (9, .8), (2.5, .5)); steel = m[..., None]; c = base[..., :3]
    wool = np.clip(c * 1.9 + .035, 0, 1) * np.array([1.05, .96, .86]); iron = c * np.array([1.15, 1.08, 1.0]) * 1.25; rust = np.clip((b - .35) * 1.4, 0, 1) * .85; iron = iron * (1 - rust[..., None]) + (np.array([.23, .105, .05]) * (1 + a[..., None] * .22)) * rust[..., None]; c = wool * (1 - steel) + iron * steel
    ash = np.clip(up * 1.1 + a * .22 - .18, 0, 1) * .75; mud = np.clip((.62 - z) * 1.5 + b * .18, 0, 1) * .7; c = c * (1 - ash[..., None]) + np.array([.36, .345, .325]) * ash[..., None]; c = c * (1 - mud[..., None]) + np.array([.10, .082, .066]) * mud[..., None]
    r = np.clip(np.maximum(r * (1 - m) + .42 * (1 - m), r * m * 1.15 + .06) + rust * m * .4 + ash * .4 + mud * .3, .3, .97); m = m * (1 - rust * .85) * (1 - ash * .9) * (1 - mud * .8); out = base.copy(); out[..., :3] = np.clip(c, 0, 1)
    if cloth: lo = min((M @ o.matrix_world @ v.co).z for v in o.data.vertices); t = np.clip((z - lo) / .42, 0, 1); torn = cloud(seed + 3, (16, 1), (5, .6)); warp = cloud(seed + 4, (3, 1)); hole = torn + warp * .25 < -1.55 + (1 - t) ** 2 * 2.1; out[..., 3] = np.where(hole, 0, 1)
    return out, r, m
def head_of(b, src, M, helm, kind, names):
    """Under the helmets there is no man."""
    lo = helm.min(0); hi = helm.max(0); S = Glb(f'{src}/a1c936d7.glb'); obs = [o for o in load(f'{src}/a1c936d7.glb') if o.type == 'MESH']; bpy.context.view_layer.update(); [freeze(o, mat(1)) for o in obs]; bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); o = obs[0]; v = np.array([x.co for x in o.data.vertices]); a, z = v.min(0), v.max(0); k = .262 / (z[2] - a[2]); c = (a + z) / 2; tilt = mathutils.Matrix.Rotation(-.12, 4, 'X')
    freeze(o, mat(1, ((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2 - .012, hi[2] - .15)) @ tilt @ mat(k, tuple(-c * k))); base, r, m, n = S.maps(0, TILE); g = cloud(31, (20, 1), (5, .6)); up = np.clip(g * .3 + .55, 0, 1)[..., None]; grey = base[..., :3].mean(-1, keepdims=True); base[..., :3] = (grey * .7 + base[..., :3] * .3) ** 1.1 * (np.array([.86, .82, .76]) * up + np.array([.34, .28, .23]) * (1 - up)); b.add(o, b.tile(base, np.clip(r + .2, .5, .95), m * 0, n), 5000, tag='head')
    if kind == 'hood':
        H = Glb(f'{src}/a76f2d5c.glb'); hood = next(x for x in load(f'{src}/a76f2d5c.glb') if x.type == 'MESH' and x.name.startswith('set3')); W = np.array([hood.matrix_world @ mathutils.Vector(c) for c in hood.bound_box]); a, z = W.min(0), W.max(0); k = .41 / (z[2] - a[2]); freeze(hood, mat((k * 1.02, k * 1.06, k), (-(a[0] + z[0]) / 2 * k * 1.02 + (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2 + .02 - (a[1] + z[1]) / 2 * k * 1.06, hi[2] + .025 - z[2] * k)))
        base, r, m, n = H.maps(2, TILE); base = tint(base, (.115, .098, .08), .05, 1.2); g = cloud(17, (30, 1), (8, .7), (2, .4)); base[..., :3] *= 1 + g[..., None] * .16; b.add(hood, b.tile(np.clip(base, 0, 1), np.clip(r, .82, 1), m * 0, n), 2600, tag='hood')
def umbra(src, out, kind='helm', seed=1):
    """The shade of a knight: Skeleton Lord on the shared skeleton, its own weights kept, its skirt still on joints of its own."""
    bpy.ops.wm.read_factory_settings(use_empty=True); b = Body(); G = Glb(f'{src}/a3f7b442.glb'); obs = load(f'{src}/a3f7b442.glb'); rig = next(o for o in obs if o.type == 'ARMATURE'); rig.data.pose_position = 'REST'; bpy.context.view_layer.update(); at = {x.name: rig.matrix_world @ x.head_local for x in rig.data.bones}
    ms = {o.data.name: o for o in obs if o.type == 'MESH'}; S = 1.86 / 183.; M = mat(S, (0, .035, 0)); find = lambda p: next(v for k, v in at.items() if k.startswith(p + '_')); D = lambda p: tuple(M @ find(p))
    body = {'hips': 'Hips', 'spine': 'Spine2', 'chest': 'Chest', 'neck': 'Neck2', 'head': 'Head', 'top': 'Head'}
    for a, s in (('L', 'Left'), ('R', 'Right')):
        body |= {f'{a}_{k}': s + v for k, v in {'shoulder': 'Shoulder', 'arm': 'Arm', 'elbow': 'ForeArm', 'wrist': 'Hand', 'leg': 'Leg', 'knee': 'Shin', 'ankle': 'Foot', 'foot': 'ToeBase', 'toes': 'ToeBase'}.items()}
        for f, F in (('thumb', 'Thumb'), ('point', 'Index'), ('middle', 'Middle'), ('ring', 'Ring'), ('pink', 'Pinky')): body |= {f'{a}_{f}1': s + F + '1', f'{a}_{f}2': s + F + '2', f'{a}_{f}3': s + F + '2', f'{a}_{f}4': s + F + '2'}
    J = {v: D(k) for k, v in reversed(list(body.items())) if v == 'Head' and k == 'head' or v != 'Head' and not k.endswith('4') and not k.endswith('3') and k[2:] != 'toes'}; h = np.array(J['Hips']); s2 = np.array(J['Spine2']); J['Spine1'] = tuple(h * .6 + s2 * .4); J['Neck1'] = tuple(np.array(J['Neck2']) + [0, .01, -.04])
    names = list(NAMES); parent = dict(PARENT); extra = {}; bone = {}
    for k in at:
        base = k.rsplit('_', 1)[0]
        if base in body: bone[k] = body[base]
        elif 'cloth' in k.lower():
            chain, num = (base.rstrip('1234').rstrip('_'), base[-1] if base[-1].isdigit() else '1'); n = 'Skirt' + {'L_backwardcloth': 'BL', 'R_backwardcloth': 'BR', 'backwardcloth': 'B', 'L_Forwardcloth': 'FL', 'R_Forwardcloth': 'FR', 'forwardcloth': 'F'}[chain] + '_' + str(int(num) - 1); bone[k] = n
            if (rig.matrix_world.inverted() @ at[k]).length < 1: bone[k] = n[:-1] + str(int(num) - 2); continue
            names.append(n); extra[n] = ('Hips' if num == '1' else n[:-1] + str(int(num) - 2), tuple(M @ at[k])); parent[n] = extra[n][0]
    ms = {k: ms[next(n for n in ms if n.startswith(k))] for k in ('body_body', 'body_cloth', 'helm_helmet')}
    for key, t in (('body_body', 0), ('body_cloth', 1), ('helm_helmet', 2)):
        o = ms[key]; base, r, m, n = G.maps(t, TILE); base, r, m = dead(o, M, base, r, m, seed + t * 20, t == 1)
        if t == 2 and kind != 'helm': head_of(b, src, M, np.array([M @ o.matrix_world @ v.co for v in o.data.vertices]), kind, names); break
        b.add(o, b.tile(base, r, m, n), tag=key); o.modifiers.clear(); freeze(o, M)
    W = []
    for q in b.parts:
        w = np.zeros((len(q['ob'].data.vertices), len(names)), np.float32)
        if q['tag'] in ('head', 'hood'):
            z = np.array([v.co.z for v in q['ob'].data.vertices]); h = np.ones(len(z)) if q['tag'] == 'head' else np.clip((z - J['Head'][2] + .06) / .1, 0, 1); w[:, names.index('Head')] = h; w[:, names.index('Chest')] = 1 - h; W.append(w); continue
        g = {x.index: bone.get(x.name) for x in q['ob'].vertex_groups}
        for v in q['ob'].data.vertices:
            for x in v.groups:
                if g.get(x.group) in names: w[v.index, names.index(g[x.group])] += x.weight
        lost = w.sum(1) < .01; print(q['tag'], 'unweighted', int(lost.sum())); w[lost, names.index('Hips')] = 1; W.append(w)
    write(out, b, J, W, names, parent, extra, {'who': 'umbra'})
def islands(ob):
    """Which loose piece each vertex belongs to, seams ignored."""
    v = np.array([x.co for x in ob.data.vertices]); _, same = np.unique(np.round(v / .0006).astype(np.int64), axis=0, return_inverse=True); up = np.arange(same.max() + 1); same = same.reshape(-1)
    def root(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    for e in ob.data.edges: a, b = root(same[e.vertices[0]]), root(same[e.vertices[1]]); up[a] = b
    return v, np.array([root(i) for i in same])
def mirror(ob, keep):
    """Keeps the character's right half and mirrors it, but leaves whole the pieces `keep` accepts (lowest corner, highest corner)."""
    v, lab = islands(ob); whole = {l for l in np.unique(lab) if keep(v[lab == l].min(0), v[lab == l].max(0))}; bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table(); mark = [x for x in bm.verts if lab[x.index] not in whole]
    f = {q for x in mark for q in x.link_faces}; e = {q for x in mark for q in x.link_edges}; bmesh.ops.bisect_plane(bm, geom=list(mark) + list(e) + list(f), plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_outer=True, dist=1e-5); bm.to_mesh(ob.data); bm.free()
    v, lab = islands(ob); m = bmesh.new(); m.from_mesh(ob.data); m.verts.ensure_lookup_table(); gone = [x for x in m.verts if keep(v[lab == lab[x.index]].min(0), v[lab == lab[x.index]].max(0))] if whole else []; bmesh.ops.delete(m, geom=gone, context='VERTS'); half = bpy.data.meshes.new('half'); m.to_mesh(half); m.free(); half.materials.append(ob.data.materials[0]); half.transform(mathutils.Matrix.Diagonal((-1, 1, 1, 1))); half.flip_normals()
    o = bpy.data.objects.new('half', half); bpy.context.scene.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.join()
def brute(src, out):
    """The great knight of the wall: Bulky Knight, unposed. Its left arm was modelled bent round the axe, so the right side is mirrored; each plate is bound stiff, as steel is."""
    bpy.ops.wm.read_factory_settings(use_empty=True); b = Body(); G = Glb(f'{src}/002a90cb.glb'); obs = {o.name.split('_LP_')[-1]: o for o in load(f'{src}/002a90cb.glb') if o.type == 'MESH' and not o.name.startswith('pasted') and 'Axe' not in o.name}; plate, under = obs['lambert8_0'], obs['lambert9_0']
    lo = min((o.matrix_world @ v.co).z for o in obs.values() for v in o.data.vertices); hi = max((o.matrix_world @ v.co).z for o in obs.values() for v in o.data.vertices); S = 2.45 / (hi - lo)
    for o in obs.values(): freeze(o, mat(S, (-.0012 * S, -.0013 * S, -lo * S)))
    centre = lambda a, z: a[0] < -.03 and z[0] > .03 and z[0] - a[0] < .66 and z[2] - a[2] < 1.2
    mirror(plate, centre); mirror(under, centre)
    J = sides({'Hips': (0, .02, 1.28), 'Spine1': (0, .02, 1.38), 'Spine2': (0, .02, 1.5), 'Chest': (0, .02, 1.64), 'Neck1': (0, .03, 2.07), 'Neck2': (0, .015, 2.13), 'Head': (0, .0, 2.19),
        'LeftShoulder': (.07, .02, 2.03), 'LeftArm': (.36, .03, 1.98), 'LeftForeArm': (.445, .115, 1.62), 'LeftHand': (.515, .075, 1.24), 'LeftThumb1': (.5, .0, 1.175), 'LeftThumb2': (.49, -.02, 1.11),
        'LeftIndex1': (.552, .0, 1.075), 'LeftIndex2': (.537, .0, 1.01), 'LeftMiddle1': (.556, .045, 1.07), 'LeftMiddle2': (.54, .045, 1.0), 'LeftRing1': (.556, .087, 1.065), 'LeftRing2': (.54, .087, 1.0), 'LeftPinky1': (.553, .125, 1.06), 'LeftPinky2': (.54, .125, 1.005),
        'LeftLeg': (.17, .02, 1.22), 'LeftShin': (.28, .035, .64), 'LeftFoot': (.345, .08, .13), 'LeftToeBase': (.4, -.06, .04)})
    rs = np.random.default_rng(7); soot = sum(soft(rs.random((TILE, TILE)), s) * w for s, w in ((40, 6), (12, 2), (4, 1))); soot = np.clip((soot - soot.mean()) / soot.std() * .5 + .5, 0, 1)[..., None]
    def grim(x): x = x.copy(); x[..., :3] = x[..., :3] ** 1.35 * (np.array([.74, .70, .67]) * (1 - soot) + np.array([.30, .23, .19]) * soot); return x
    base, r, m, n = G.maps(0, TILE); b.add(plate, b.tile(grim(base), np.clip(r + soot[..., 0] * .22 - .05, .22, 1), m, n), 15000, tag='plate'); base, r, m, n = G.maps(1, TILE); b.add(under, b.tile(grim(base) * [1.25, 1.1, 1.05, 1], r, m, n), 13000, tag='under')
    names = list(NAMES); parent = dict(PARENT); extra = {}
    for s, y in (('F', -.19), ('B', .195)):
        for i, z in enumerate((1.27, 1.03, .78)): q = f'Skirt{s}_{i}'; names.append(q); parent[q] = 'Hips' if i == 0 else f'Skirt{s}_{i - 1}'; extra[q] = (parent[q], (0, y, z))
    rig = armature(J); low = under.copy(); low.data = under.data.copy(); bpy.context.scene.collection.objects.link(low); v, lab = islands(low); cloth = np.array([(lambda a, z: z[2] - a[2] > .6 and z[0] - a[0] < .45)(v[lab == l].min(0), v[lab == l].max(0)) for l in lab]); bm = bmesh.new(); bm.from_mesh(low.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.where(cloth)[0]], context='VERTS'); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); bm.to_mesh(low.data); bm.free(); heat(low, rig)
    bw = weights(low, low.data, names); print('unweighted', int((bw.sum(1) < .01).sum()), 'of', len(bw)); bv = np.array([x.co for x in low.data.vertices]); ok = bw.sum(1) > .01; bv, bw = bv[ok], bw[ok]; W = []; at = names.index
    for q in b.parts:
        v, lab = islands(q['ob']); w = nearest(bv, None, bw, v, 10, .02)
        for l in np.unique(lab):
            k = lab == l; a, z = v[k].min(0), v[k].max(0); c = (a + z) / 2; side = 'Left' if c[0] > 0 else 'Right'
            def stiff(**d): w[k] = 0; [w.__setitem__((k, at(n)), x) for n, x in d.items()]
            if q['tag'] == 'under':
                if z[2] - a[2] > .6 and z[0] - a[0] < .45:   # the two hanging cloths
                    s = 'F' if c[1] < 0 else 'B'; w[k] = 0; t = np.clip((1.24 - v[k][:, 2]) / .27, 0, 2.6); stay = np.clip(1 - t / .5, 0, 1); i = np.where(k)[0]
                    for j in range(3): w[i, at(f'Skirt{s}_{j}')] = np.clip(1 - np.abs(np.clip(t - .5, 0, 2) - j), 0, 1) * (1 - stay)
                    w[i, at('Hips')] = stay
                continue
            if a[2] > 2.04 and z[2] > 2.245 and abs(c[0]) < .3: stiff(Head=1)
            elif abs(c[0]) < .1 and a[2] > 1.3: stiff(Chest=.7, Spine2=.3) if z[2] < 2 or a[2] < 1.6 else stiff(Chest=1)
            elif a[2] > 1.9 and abs(c[0]) < .34: stiff(**{'Chest': .35, side + 'Shoulder': .35, side + 'Arm': .3})
            elif a[2] > 1.65 and abs(c[0]) > .34: stiff(**{side + 'Arm': 1})
            elif a[2] > 1.4 and abs(c[0]) < .3: stiff(Chest=1)
            elif abs(c[0]) < .12: stiff(Hips=1)
            elif a[2] > .6 and z[2] < 1.36 and z[2] - a[2] > .3: stiff(**{'Hips': .4, side + 'Leg': .6})
            else: g = w[k].mean(0) ** 3; w[k] = g / g.sum()
        W.append(w)
    write(out, b, J, W, names, parent, extra, {'who': 'brute'})
def bake_from(high, low, size, what, dist=.02):
    """What the fine sculpture shows (its relief, its shadowed hollows, its sharp edges), painted on the thin copy's texture."""
    S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = {'NORMAL': 1, 'AO': 48, 'EMIT': 4, 'POS': 1, 'COAT': 1, 'RELIEF': 4}[what]; S.cycles.use_denoising = False; im = bpy.data.images.new('b' + what, size, size, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
    m = bpy.data.materials.new('low'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t; low.data.materials.clear(); low.data.materials.append(m)
    h = bpy.data.materials.new('high'); h.use_nodes = True; n = h.node_tree; e = n.nodes.new('ShaderNodeEmission'); g = n.nodes.new('ShaderNodeNewGeometry')
    if what == 'EMIT': n.links.new(g.outputs['Pointiness'], e.inputs[0]); n.links.new(e.outputs[0], n.nodes['Material Output'].inputs[0])
    if what == 'POS': v = n.nodes.new('ShaderNodeVectorMath'); v.inputs[1].default_value = (4, 4, 4); n.links.new(g.outputs['Position'], v.inputs[0]); n.links.new(v.outputs[0], e.inputs[0]); n.links.new(e.outputs[0], n.nodes['Material Output'].inputs[0])
    if what in ('COAT', 'RELIEF'):   # its own material: the colour laid bare, or the relief it had painted on
        h = high.data.materials[0]; n = h.node_tree; p = next(x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'); out = next(x for x in n.nodes if x.type == 'OUTPUT_MATERIAL')
        if what == 'COAT': e = n.nodes.new('ShaderNodeEmission'); n.links.new(p.inputs['Base Color'].links[0].from_socket, e.inputs[0]); old = out.inputs[0].links[0].from_socket; n.links.new(e.outputs[0], out.inputs[0])
    else: high.data.materials.clear(); high.data.materials.append(h)
    low.visible_shadow = low.visible_diffuse = False; [setattr(o, 'hide_render', o not in (high, low)) for o in S.objects]
    bpy.ops.object.select_all(action='DESELECT'); high.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active = low
    bpy.ops.object.bake(type={'POS': 'EMIT', 'COAT': 'EMIT', 'RELIEF': 'NORMAL'}.get(what, what), use_selected_to_active=True, cage_extrusion=dist, max_ray_distance=dist * 2, margin=max(size // 128, 4))
    if what == 'COAT': n.links.new(old, out.inputs[0])
    a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(size, size, 4)[::-1, :, :3].copy()
    if what == 'NORMAL': q = a[..., 2] < .5; a[q] = 1 - a[q]   # on so fine a skin Cycles loses count of which side it has struck, and every other point came out inside out
    return a
def unwrap(ob):
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    if not ob.data.uv_layers: ob.data.uv_layers.new()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.25, island_margin=.004, area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT')
def man(src):
    """The bare man of the damned and of the centaurs: a sculpture of half a million triangles and a thin copy that wears its relief."""
    ms = [o for o in load(f'{src}/9311f4f8.glb') if o.type == 'MESH']; s = 1.8 / 7.31
    for o in ms: freeze(o, mat(s, (0, .09, 5.47 * s)))
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in ms]; bpy.context.view_layer.objects.active = ms[0]; bpy.ops.object.join(); high = ms[0]
    bm = bmesh.new(); bm.from_mesh(high.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(high.data); bm.free(); [setattr(p, 'use_smooth', True) for p in high.data.polygons]; return high
MAN = {'Hips': (0, -.005, .94), 'Spine1': (0, -.012, 1.0), 'Spine2': (0, -.005, 1.09), 'Chest': (0, .0, 1.18), 'Neck1': (0, .04, 1.475), 'Neck2': (0, .015, 1.53), 'Head': (0, .005, 1.585),
    'LeftShoulder': (.025, .0, 1.43), 'LeftArm': (.205, .045, 1.4), 'LeftForeArm': (.372, .03, 1.135), 'LeftHand': (.475, -.094, .96), 'LeftThumb1': (.456, -.166, .924), 'LeftThumb2': (.452, -.188, .892),
    'LeftIndex1': (.5, -.166, .896), 'LeftIndex2': (.501, -.178, .852), 'LeftMiddle1': (.511, -.14, .892), 'LeftMiddle2': (.512, -.15, .84), 'LeftRing1': (.508, -.114, .89), 'LeftRing2': (.51, -.122, .844), 'LeftPinky1': (.502, -.09, .888), 'LeftPinky2': (.5, -.095, .844),
    'LeftLeg': (.095, .0, .9), 'LeftShin': (.135, -.002, .5), 'LeftFoot': (.155, .075, .09), 'LeftToeBase': (.187, -.06, .03)}
def grain(P, seed, *sizes):
    """Noise in the room, not in the texture, so no seam shows. sizes: (metres, weight)."""
    from scipy.ndimage import map_coordinates; rs = np.random.default_rng(seed); x = 0
    for m, w in sizes: x = x + map_coordinates(rs.standard_normal((32, 32, 32)), (P / m).reshape(-1, 3).T % 32, order=3, mode='grid-wrap').reshape(P.shape[:2]) * w
    return (x - x.mean()) / x.std()
def skin(high, low, size, seed=3):
    """Drowned skin: pale over the bone, bruised in the soft parts, soil in every hollow, veins on the arms."""
    n = bake_from(high, low, size, 'NORMAL'); ao = bake_from(high, low, size, 'AO', .03)[..., 0]; k = bake_from(high, low, size, 'EMIT')[..., 0]; f = size / 1024; k = soft(k, 5 * f); k = (k - np.median(k)) / max(k.std(), 1e-6)
    P = bake_from(high, low, size, 'POS') - 4; z = P[..., 2]; up = bake(low, [max(v.normal.z, 0) for v in low.data.vertices]); a, b, c = grain(P, seed, (.09, 1), (.03, .6)), grain(P, seed + 1, (.05, 1), (.016, .6), (.005, .3)), grain(P, seed + 2, (.008, 1), (.003, .8))
    vein = np.exp(-(grain(P, seed + 5, (.05, 1), (.014, .25)) / .05) ** 2); col = np.array([.50, .43, .37]) * (1 + a[..., None] * .10 + c[..., None] * .035); bruise = np.clip(b * .5 - .35, 0, 1)[..., None]; col = col * (1 - bruise * .55) + np.array([.24, .14, .16]) * bruise * .55
    col = col * (1 - vein[..., None] * .16) + np.array([.22, .26, .32]) * vein[..., None] * .16; col *= (1 + np.clip(k, -2, 2) * .09)[..., None]; hollow = np.clip(1 - ao, 0, 1) ** .8
    dirt = np.clip(hollow * 1.1 + a * .12 + b * .14 - .18, 0, 1); soil = np.clip((.55 - z) * 1.3 + b * .22, 0, 1) * .8; grime = np.clip(np.maximum(dirt, soil), 0, .92)[..., None]; col = col * (1 - grime) + np.array([.085, .066, .052]) * (1 + c[..., None] * .15) * grime
    ash = np.clip(up * .7 + a * .15 - .3, 0, 1)[..., None] * .45; col = col * (1 - ash) + np.array([.42, .40, .375]) * ash; r = np.clip(.56 + grime[..., 0] * .3 + ash[..., 0] * .3 + c * .04 - np.clip(k, 0, 2) * .04, .35, .97)
    gy, gx = np.gradient(grain(P, seed + 9, (.0035, 1), (.009, 1))); n = n * 2 - 1; n[..., 0] -= gx * .05; n[..., 1] += gy * .05; n = n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
    return np.concatenate([np.clip(col, 0, 1) ** (1 / 1.0), np.ones((size, size, 1))], -1).astype(np.float32), r.astype(np.float32), np.zeros((size, size), np.float32), n.astype(np.float32)
def rag(b, src, body, seed=4, long=.42, top=.965, wide=.25):
    """A strip of linen knotted at the hips, hung by a cloth simulation, torn at the hem."""
    nu, nv = 64, 20; v = np.array([x.co for x in body.data.vertices]); v = v[abs(v[:, 0]) < wide]; co = []; at = v[abs(v[:, 2] - top) < .03]; mid = (at[:, 1].min() + at[:, 1].max()) / 2; rs = np.random.default_rng(seed); A = np.arange(nu) / (nu - 1) * 2 * np.pi - np.pi / 2 - .5; R = np.zeros(nu)
    ang = np.arctan2(v[:, 0], mid - v[:, 1]); rad = np.hypot(v[:, 0], v[:, 1] - mid)
    for j in range(nv):
        t = j / (nv - 1); z = top - t * long; near = abs(v[:, 2] - max(z, min(.8, top - .1))) < .025; q = np.array([rad[near & (np.abs((ang - a + np.pi) % (2 * np.pi) - np.pi) < .22)].max(initial=0) for a in A]); q = np.convolve(np.r_[q[-6:], q, q[:6]], np.ones(5) / 5, 'same')[6:-6]; R = np.maximum(R, q)
        for i in range(nu): k = R[i] + .009 + .012 * i / (nu - 1) + (.02 + .012 * np.sin(A[i] * 9)) * t; co.append((np.sin(A[i]) * k, mid - np.cos(A[i]) * k, z + .02 * np.sin(A[i] + 1)))
    me = bpy.data.meshes.new('rag'); me.from_pydata(co, [], [(j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu - 1)]); uv = me.uv_layers.new()
    for l in me.loops: uv.data[l.index].uv = ((l.vertex_index % nu) / (nu - 1) * .96 + .02, 1 - (l.vertex_index // nu) / (nv - 1) * .96 - .02)
    sc = bpy.context.scene; ob = bpy.data.objects.new('rag', me); sc.collection.objects.link(ob); g = ob.vertex_groups.new(name='pin'); g.add(list(range(nu * 2)), 1, 'REPLACE'); hull = body.copy(); hull.data = body.data.copy(); hull.modifiers.clear(); sc.collection.objects.link(hull); r = hull.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .018; settle(hull); hull.modifiers.new('c', 'COLLISION'); hull.collision.thickness_outer = .006
    c = ob.modifiers.new('cloth', 'CLOTH'); s = c.settings; s.quality = 6; s.mass = .3; s.tension_stiffness = 20; s.compression_stiffness = 20; s.shear_stiffness = 6; s.bending_stiffness = .25; s.vertex_group_mass = 'pin'; c.collision_settings.collision_quality = 3; c.collision_settings.distance_min = .006; c.collision_settings.use_self_collision = True; c.collision_settings.self_distance_min = .004; c.point_cache.frame_end = 60
    for f in range(1, 46): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); d = bpy.data.objects.new('cloth', bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg)); sc.collection.objects.link(d); bpy.data.objects.remove(ob); bpy.data.objects.remove(hull); [setattr(p, 'use_smooth', True) for p in d.data.polygons]
    k = 2; im = lambda n: np.tile(np.asarray(Image.open(f'{src}/linen_{n}.jpg').convert('RGB').resize((TILE // k,) * 2, Image.LANCZOS), np.float32) / 255, (k, k, 1)); y = np.linspace(0, 1, TILE)[:, None]; f = TILE / 1024; n = cloud(seed, (50 * f, 1), (14 * f, .6), (3 * f, .3))
    col = tint(np.concatenate([im('diff'), np.ones((TILE, TILE, 1), np.float32)], -1), (.17, .145, .115), .05, 1.); dirt = np.clip((y - .45) * 1.3 + n * .3, 0, 1)[..., None] * .8; col[..., :3] = col[..., :3] * (1 + n[..., None] * .14) * (1 - dirt) + np.array([.045, .034, .026]) * dirt
    e = cloud(seed + 1, (26 * f, 1), (6 * f, .5)); hem = .8 + .07 * cloud(seed + 2, (60 * f, 1))[0] + .02 * cloud(seed + 3, (4 * f, 1))[0]; col[..., 3] = ((y < np.minimum(hem, .975)[None]) & (e > -2.6 + (y - .3) * 1.5)).astype(np.float32); b.add(d, b.tile(np.clip(col, 0, 1), np.full((TILE, TILE), .9, np.float32), np.zeros((TILE, TILE), np.float32), im('nor_gl')), tag='rag')
def shade(src, out, tris=9000):
    """One of the damned. A sculpted man with a blank face, a rag about the hips."""
    bpy.ops.wm.read_factory_settings(use_empty=True); b = Body(); high = man(src); low = high.copy(); low.data = high.data.copy(); low.name = 'low'; bpy.context.scene.collection.objects.link(low)
    m = low.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(low.data.polygons); m.use_symmetry = False; settle(low); [setattr(p, 'use_smooth', True) for p in low.data.polygons]; unwrap(low); t = b.tile(*skin(high, low, TILE)); bpy.data.objects.remove(high); low.data.materials.clear()
    J = sides(dict(MAN)); b.add(low, t, tag='skin'); rag(b, src, low); finish(b, J, out, 'shade', 'skin')
    for q, n in zip(b.parts, (1500, 420)):   # the same man and the same textures, for a crowd
        m = q['ob'].modifiers.new('far', 'DECIMATE'); m.ratio = n / sum(len(p.vertices) - 2 for p in q['ob'].data.polygons); settle(q['ob'])
    finish(b, J, out.replace('.glb', '-far.glb'), 'shade', 'skin')
def weave(src, rgb, seed, k=4):
    im = lambda n: np.tile(np.asarray(Image.open(f'{src}/linen_{n}.jpg').convert('RGB').resize((TILE // k,) * 2, Image.LANCZOS), np.float32) / 255, (k, k, 1)); f = TILE / 1024; n = cloud(seed, (50 * f, 1), (14 * f, .6)); col = tint(np.concatenate([im('diff'), np.ones((TILE, TILE, 1), np.float32)], -1), rgb, .05); col[..., :3] *= 1 + n[..., None] * .05; return np.clip(col, 0, 1), np.full((TILE, TILE), .88, np.float32), np.zeros((TILE, TILE), np.float32), im('nor_gl')
def drop(ob, hull, pin, frames=45, shrink=-.05, bend=.3, keep=.006, itself=True):
    """Lets cloth fall on a body and keeps where it lay."""
    sc = bpy.context.scene; g = ob.vertex_groups.new(name='pin')
    for i, w in enumerate(pin): g.add([i], float(w), 'REPLACE')
    if not any(m.type == 'COLLISION' for m in hull.modifiers): hull.modifiers.new('c', 'COLLISION'); hull.collision.thickness_outer = keep
    c = ob.modifiers.new('cloth', 'CLOTH'); s = c.settings; s.quality = 6; s.mass = .3; s.tension_stiffness = 20; s.compression_stiffness = 20; s.shear_stiffness = 6; s.bending_stiffness = bend; s.vertex_group_mass = 'pin'; s.shrink_min = shrink; q = c.collision_settings; q.collision_quality = 3; q.distance_min = keep; q.use_self_collision = itself; q.self_distance_min = .004; c.point_cache.frame_end = frames + 5
    for f in range(1, frames): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); d = bpy.data.objects.new(ob.name + '-lies', bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg)); sc.collection.objects.link(d); bpy.data.objects.remove(ob); [setattr(p, 'use_smooth', True) for p in d.data.polygons]; sc.frame_set(1); return d
def cut(ob, gone):
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if gone(v.co)], context='VERTS'); bm.to_mesh(ob.data); bm.free()
def tunic(b, src, body, rgb, wool, hem):
    """A long tunic, belted: the skirt hangs in pleats from under a fold of the upper half, which is wide enough to fall in folds itself."""
    sc = bpy.context.scene; hull = body.copy(); hull.data = body.data.copy(); hull.modifiers.clear(); sc.collection.objects.link(hull); r = hull.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .018; settle(hull); tile = b.tile(*weave(src, rgb, 21))
    v = np.array([x.co for x in body.data.vertices]); w = v[(abs(v[:, 0]) < .27)]; nu, nv, top, long = 120, 40, 1.0, .945; at = w[(abs(w[:, 2] - top) < .03) & (abs(w[:, 0]) < .2)]; mid = (at[:, 1].min() + at[:, 1].max()) / 2; A = np.arange(nu) / (nu - 1) * 2 * np.pi; R = np.zeros(nu); co = []; ang, rad = np.arctan2(w[:, 0], mid - w[:, 1]), np.hypot(w[:, 0], w[:, 1] - mid)
    for j in range(nv):
        t = j / (nv - 1); z = top - t * long; near = (abs(w[:, 2] - max(z, .15)) < .025) & (rad < .24); q = np.array([rad[near & (np.abs((ang - a + np.pi) % (2 * np.pi) - np.pi) < .3)].max(initial=0) for a in A]); q = np.convolve(np.r_[q[-10:], q, q[:10]], np.ones(9) / 9, 'same')[10:-10]; R = np.maximum(R, q)
        k = R + .010 + .045 * t + (.006 + .020 * t) * np.sin(A * 19 + np.sin(A * 3)); co += [(np.sin(a) * x, mid - np.cos(a) * x, z) for a, x in zip(A, k)]
    me = bpy.data.meshes.new('skirt'); me.from_pydata(co, [], [(j * nu + i, j * nu + (i + 1) % (nu - 1), (j + 1) * nu + (i + 1) % (nu - 1), (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu - 1)]); uv = me.uv_layers.new()
    for p in me.polygons:
        for l in p.loop_indices: i = me.loops[l].vertex_index; u = i % nu; u = nu - 1 if u == 0 and max(me.loops[x].vertex_index % nu for x in p.loop_indices) > nu // 2 else u; uv.data[l].uv = (u / (nu - 1) * .98 + .01, 1 - (i // nu) / (nv - 1) * .98 - .01)
    ob = bpy.data.objects.new('skirt', me); sc.collection.objects.link(ob); cut(ob, lambda c: c.length < 1e-6); n = len(ob.data.vertices); skirt = drop(ob, hull, [1. if v.co.z > top - .03 else 0 for v in ob.data.vertices], 40, -.02, .5)
    up = body.copy(); up.data = body.data.copy(); up.modifiers.clear(); sc.collection.objects.link(up); m = up.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .017; m = up.modifiers.new('w', 'DISPLACE'); m.strength = .020; m.mid_level = 0; settle(up)
    a, h = np.array(MAN['LeftArm']), np.array(MAN['LeftForeArm']); d = (h - a) / np.linalg.norm(h - a); arm = lambda c: (np.array([abs(c.x), c.y, c.z]) - a) @ d / np.linalg.norm(h - a)
    cut(up, lambda c: c.z < .93 or c.z > 1.50 or (abs(c.x) > .19 and arm(c) > 1.02) or (abs(c.x) < .10 and c.z > 1.478)); m = up.modifiers.new('s', 'SMOOTH'); m.iterations = 14; m.factor = .6; settle(up)
    pin = [1. if v.co.z > 1.43 else 0. for v in up.data.vertices]; up = drop(up, hull, pin, 36, -.07, .5); m = up.modifiers.new('s', 'SMOOTH'); m.iterations = 3; settle(up)
    swag(b, src, up, wool, hem); collar(b, tile)
    for v in up.data.vertices: c = v.co; k = np.clip((1.40 - c.z) / .22, 0, 1) * (abs(c.x) < .24); v.co = c + v.normal * float(k * .0085 * np.sin(np.arctan2(c.x, -c.y) * 27 + 2 * np.sin(c.z * 9) + 1.5 * np.sin(c.x * 31)))
    [setattr(p, 'use_smooth', True) for p in up.data.polygons]; unwrap(up); bpy.data.objects.remove(hull); b.add(skirt, tile, 5600, tag='skirt'); b.add(up, tile, 4500, tag='rag')
def collar(b, tile, nu=72, nv=14):
    """The rolled neck of the tunic: soft folds round the throat, lower in front."""
    co, uv, A = [], [], np.linspace(0, 2 * np.pi, nu)
    for i, a in enumerate(A):
        for j in range(nv):
            v = j / (nv - 1); t = -1.1 + v * 4.0; k = .013 + .0035 * np.sin(a * 7 + np.sin(a * 2) * 2 + v * 5) + .0025 * np.sin(a * 17 + v * 9); R = np.array([.094, .088]) + .003 * np.sin(a * 3 + 1); d = np.array([np.sin(a), -np.cos(a)]); front = .5 + .5 * np.cos(a)
            q = d * (R + np.cos(t) * k * 1.25); co.append((q[0], q[1] + .028 - .018 * front, 1.532 - .062 * front ** 1.5 + np.sin(t) * k * 1.3 - .03 * max(0, -t))); uv.append((i / (nu - 1) * .98 + .01, .3 + v * .2))
    me = bpy.data.meshes.new('collar'); me.from_pydata(co, [], [(i * nv + j, (i + 1) * nv + j, (i + 1) * nv + j + 1, i * nv + j + 1) for i in range(nu - 1) for j in range(nv - 1)]); l = me.uv_layers.new()
    for x in me.loops: l.data[x.index].uv = uv[x.vertex_index]
    o = bpy.data.objects.new('collar', me); bpy.context.scene.collection.objects.link(o); [setattr(p, 'use_smooth', True) for p in me.polygons]; b.add(o, tile, tag='rag')
def swag(b, src, under, rgb, hem, nu=90, nv=26):
    """The mantle's great fold: from behind the left shoulder, down across the breast, under the right arm and up the back again. The left is +X here."""
    from mathutils.bvhtree import BVHTree; from scipy.interpolate import CubicSpline
    dg = bpy.context.evaluated_depsgraph_get(); T = BVHTree.FromObject(under, dg); way = np.array([(.13, .115, 1.40), (.145, .02, 1.50), (.115, -.13, 1.36), (.02, -.19, 1.19), (-.10, -.17, 1.05), (-.21, -.01, .985), (-.13, .15, 1.03), (.02, .18, 1.18), (.13, .115, 1.40)]); wide = np.array([.13, .11, .16, .21, .25, .26, .22, .17, .13]); k = np.linspace(0, 1, len(way)); C, W = CubicSpline(k, way, bc_type='periodic'), CubicSpline(k, wide, bc_type='periodic'); co, uv = [], []
    V = mathutils.Vector; rs = np.random.default_rng(12); ph = rs.uniform(0, 6, 4)
    for i in range(nu):
        t = i / (nu - 1); c, n, _, _ = T.find_nearest(V(C(t % 1))); g = V(C(t % 1, 1)); w = n.cross(g).normalized(); w = w if w.z > 0 or abs(w.z) < .2 and w.x < 0 else -w
        for j in range(nv):
            v = j / (nv - 1); x = (v - .5) * W(t % 1); q, m, _, _ = T.find_nearest(c + n * .03 + w * x); fold = .5 + .5 * np.sin(v * 5.2 * 2 * np.pi + np.sin(t * 2 * np.pi + ph[0]) * 1.1 + np.sin(t * 4 * np.pi + ph[1]) * .5); body = np.sin(np.pi * v) ** .5; co.append(q + (m * .35 + n * .65).normalized() * (.010 + .017 * fold ** 1.5 + .014 * body) - V((0, 0, .02 * body * abs(g.normalized().x)))); uv.append((t * 2.6 % 100, 1 - (v * .96 + .02)))
    me = bpy.data.meshes.new('swag'); me.from_pydata(co, [], [(i * nv + j, i * nv + j + 1, (i + 1) * nv + j + 1, (i + 1) * nv + j) for i in range(nu - 1) for j in range(nv - 1)]); l = me.uv_layers.new(); f = lambda u: abs((u + 1) % 2 - 1) * .96 + .02
    for x in me.loops: u, v = uv[x.vertex_index]; l.data[x.index].uv = (f(u), v)
    o = bpy.data.objects.new('swag', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 3; m.factor = .4; settle(o); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; col, r, m, n = weave(src, rgb, 33); y = np.linspace(0, 1, TILE)[:, None, None]; band = ((y > .90) & (y < .955)) * 1.; col[..., :3] = col[..., :3] * (1 - band) + np.array(hem) * band; b.add(o, b.tile(col, r, m, n), tag='rag')
def laurel(b, at, n=46):
    """Two sprays of leaves that meet over the brow. at(angle) gives the place on the head and which way is out."""
    from math import pi; rs = np.random.default_rng(5); v, f = [], []
    for s in (-1, 1):
        for i in range(n):
            t = i / (n - 1); a = s * (pi - .12 - t * (pi - .25)); p, out = at(a); q, _ = at(a - s * .1); go = np.array(q) - p; go /= np.linalg.norm(go); w = np.cross(go, out); roll = (i % 3 - 1) * .75 + rs.normal() * .15; side = w * np.cos(roll) + np.array(out) * np.sin(roll); L = rs.uniform(.042, .054); up = np.cross(side, go); lean = go * .86 + side * (i % 3 - 1) * .5 - np.array(out) * .22; k = len(v); W = .0098
            for x, y, z in ((0, 0, 0), (.3, .8, .10), (.3, -.8, .10), (.6, .85, .13), (.6, -.85, .13), (1, 0, .02), (.45, 0, .02)): v.append(tuple(np.array(p) + np.array(out) * .004 + lean * L * x + side * W * y + np.array(out) * L * z * .6))
            f += [(k, k + 6, k + 1), (k, k + 2, k + 6), (k + 1, k + 6, k + 3), (k + 6, k + 2, k + 4), (k + 3, k + 6, k + 5), (k + 6, k + 4, k + 5)]; f += [tuple(reversed(x)) for x in f[-6:]]
    me = bpy.data.meshes.new('laurel'); me.from_pydata(v, [], f); uv = me.uv_layers.new(); ob = bpy.data.objects.new('laurel', me); bpy.context.scene.collection.objects.link(ob); c = np.array([[.5, 0], [.1, .3], [.9, .3], [.1, .6], [.9, .6], [.5, 1], [.5, .45]])
    for l in me.loops: uv.data[l.index].uv = tuple(c[l.vertex_index % 7] * .9 + .05)
    x = np.linspace(-1, 1, TILE)[None]; y = np.linspace(0, 1, TILE)[:, None]; rib = np.exp(-(x / .06) ** 2) + .35 * (np.abs(np.sin((y * 9 + np.abs(x) * 1.6) * pi)) > .96); g = cloud(9, (60, 1), (12, .5))[..., None]; col = np.concatenate([np.clip((np.array([.21, .22, .075]) * (1 + g * .18) + np.array([.24, .19, .07]) * rib[..., None]), 0, 1), np.ones((TILE, TILE, 1))], -1).astype(np.float32); flat = np.tile(np.array([.5, .5, 1], np.float32), (TILE, TILE, 1)); b.add(ob, b.tile(col, np.full((TILE, TILE), .42, np.float32), np.full((TILE, TILE), .25, np.float32), flat), tag='hood')
# Triangles: a pair of brackets with one number means that the scan is in crumbs and is sewn up and painted anew.
# Each poet: the scan of his head, metres to its unit, its turn, how far below the crown (in its units) his neck is, the mantle, its border, the tunic, triangles in the three largest pieces.
POETS = {
    'virgil': ('63a44fbc', .240 / 21.3, -.62, (23.5, 26), (.56, .52, .44), (.20, .022, .030), (.50, .465, .40), (4600, 2800, 900)),
    'homer': ('864781a9', .0112, 0, (25, 26.4), (.29, .325, .37), (.38, .30, .15), (.47, .45, .40), (3200, 3200, 1200)),
    'horace': ('9c148f09', .125, 0, (1.95, 2.2), (.41, .30, .185), (.17, .09, .04), (.52, .48, .40), (6500,)),
    'ovid': ('6a08e517', .0258, .42, (9.9, 11.2), (.27, .125, .14), (.38, .30, .15), (.46, .42, .36), (7000,)),
    'lucan': ('a2dca1bd', .0285, 0, (8.8, 9.8), (.245, .275, .20), (.36, .30, .16), (.52, .49, .43), (6500,))}
def poet(who): return lambda src, out: virgil(src, out, who)
def virgil(src, out, who='virgil'):
    """Reason: a man of living marble, in the tunic and mantle of a Roman, with the laurel. The body is the bare man's; the head was carved in the first century."""
    scan, s, face, (n0, n1), wool, hem, linen, tris = POETS[who]; bpy.ops.wm.read_factory_settings(use_empty=True); b = Body(); high = man(src); low = high.copy(); low.data = high.data.copy(); low.name = 'low'; bpy.context.scene.collection.objects.link(low); m = low.modifiers.new('d', 'DECIMATE'); m.ratio = 14000 / len(low.data.polygons); settle(low); [setattr(p, 'use_smooth', True) for p in low.data.polygons]; unwrap(low)
    n = bake_from(high, low, TILE, 'NORMAL'); ao = bake_from(high, low, TILE, 'AO', .03)[..., 0]; P = bake_from(high, low, TILE, 'POS') - 4; bpy.data.objects.remove(high); low.data.materials.clear(); a, c = grain(P, 3, (.11, 1), (.03, .5)), grain(P, 8, (.012, 1), (.004, .7)); vein = np.exp(-(grain(P, 5, (.09, 1), (.02, .3)) / .035) ** 2)[..., None]; stone = np.array([.60, .555, .49])
    col = stone * (1 + a[..., None] * .05 + c[..., None] * .02) * (1 - vein * .16); foul = np.clip((1 - ao) * 1.2 - .1, 0, .8)[..., None]; col = col * (1 - foul) + np.array([.22, .17, .12]) * foul; full = low.copy(); full.data = low.data.copy(); skin = b.tile(np.concatenate([np.clip(col, 0, 1), np.ones((TILE, TILE, 1))], -1).astype(np.float32), np.clip(.46 + foul[..., 0] * .4 + c * .03, .3, .95).astype(np.float32), np.zeros((TILE, TILE), np.float32), n.astype(np.float32)); J = sides(dict(MAN))
    hs = [o for o in load(f'{src}/{scan}.glb') if o.type == 'MESH']; G = Glb(f'{src}/{scan}.glb'); bpy.context.view_layer.update(); [freeze(o, mat(1)) for o in hs]; v = np.concatenate([np.array([x.co for x in o.data.vertices]) for o in hs]); top = v[:, 2].max(); k = v[(v[:, 2] > top - n1) & (v[:, 2] < top - n0)]; mid = (k.min(0) + k.max(0)) / 2
    turned = mathutils.Matrix.Rotation(float(os.environ.get('FACE', face)), 4, 'Z'); M = mat(1, (0, .022, 1.815)) @ mat(s) @ turned @ mat(1, (-mid[0], -mid[1], -top)); [freeze(o, M) for o in hs]
    for o in hs: cut(o, lambda c: c.z < 1.46 or c.z < (1.60 if who == 'ovid' and c.y > .01 else 1.54) and c.x ** 2 + (c.y - .02) ** 2 > (.075 if who == 'ovid' and c.y > .01 else .088) ** 2)
    hs = [o for o in hs if len(o.data.polygons)]; pts = np.concatenate([np.array([x.co for x in o.data.vertices]) for o in hs])
    if len(tris) == 1:
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in hs]; bpy.context.view_layer.objects.active = hs[0]; len(hs) > 1 and bpy.ops.object.join(); high = hs[0]; bm = bmesh.new(); bm.from_mesh(high.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); bm.to_mesh(high.data); bm.free(); [setattr(p, 'use_smooth', True) for p in high.data.polygons]
        t = high.data.materials[0].node_tree   # some scans come without a lit surface
        if not any(x.type == 'BSDF_PRINCIPLED' for x in t.nodes): im = next(x.image for x in t.nodes if x.type == 'TEX_IMAGE'); m = bpy.data.materials.new('lit'); m.use_nodes = True; x = m.node_tree.nodes.new('ShaderNodeTexImage'); x.image = im; m.node_tree.links.new(x.outputs[0], next(y for y in m.node_tree.nodes if y.type == 'BSDF_PRINCIPLED').inputs['Base Color']); high.data.materials.clear(); high.data.materials.append(m)
        o = high.copy(); o.data = high.data.copy(); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris[0] / len(o.data.polygons); settle(o); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; unwrap(o)
        n, base = bake_from(high, o, TILE, 'RELIEF', .012), np.clip(bake_from(high, o, TILE, 'COAT', .012), 0, 1) ** (1 / 2.2); bpy.data.objects.remove(high); o.data.materials.clear(); l = base.mean(-1, keepdims=True); med = np.median(l[l > .08]); col = np.concatenate([np.clip((l * .75 + base * .25) / med * stone, 0, 1), np.ones((TILE, TILE, 1))], -1).astype(np.float32); b.add(o, b.tile(col, np.full((TILE, TILE), .44, np.float32), np.zeros((TILE, TILE), np.float32), n.astype(np.float32)), tag='hood'); hs = []
    for i, o in enumerate(hs):
        for q in o.data.materials: print('head mat', q.name if q else None, len(o.data.polygons))
        base, r, m, nm = G.maps(next(k for k, q in enumerate(G.g['materials']) if o.data.materials[0].name.split('.0')[0] == q.get('name')) if who != 'virgil' else i, TILE); l = base[..., :3].mean(-1, keepdims=True); med = np.median(l[l > .08]); base[..., :3] = np.clip((l * .75 + base[..., :3] * .25) / med * stone, 0, 1); b.add(o, b.tile(base, np.full((TILE, TILE), .44, np.float32), m * 0, nm if nm is not None else np.tile(np.array([.5, .5, 1], np.float32), (TILE, TILE, 1))), (*tris, 600, 600, 600)[i], tag='hood')
    ring = np.linspace(-np.pi, np.pi, 73); c0 = np.array([0, pts[pts[:, 2] > 1.70][:, 1].mean()]); rise = lambda a: 1.748 + .010 * np.cos(a)
    def far(a): d = np.array([np.sin(a), -np.cos(a)]); q = pts[abs(pts[:, 2] - rise(a)) < .02][:, :2] - c0; return np.percentile((q @ d)[(np.abs(q @ np.array([-d[1], d[0]])) < .025) & (q @ d > .04)], 85)
    R = np.array([far(a) for a in ring[:-1]]); R = np.convolve(np.r_[R[-4:], R, R[:4]], np.ones(7) / 7, 'same')[4:-4]; R = np.r_[R, R[0]]
    def at(a): a = (a + np.pi) % (2 * np.pi) - np.pi; d = np.array([np.sin(a), -np.cos(a)]); return np.array([*(c0 + d * np.interp(a, ring, R)), rise(a)]), np.array([*d, 0.])
    laurel(b, at); tunic(b, src, full, linen, wool, hem); arm = lambda c: abs(c.x) > .2 and np.dot(np.array([abs(c.x), c.y, c.z]) - MAN['LeftArm'], np.array(MAN['LeftForeArm']) - MAN['LeftArm']) > .082
    b.add(low, skin, tag='skin'); cape(b, src, wool, 1.36, hem); own = who in ('virgil', 'horace')   # their scans have necks
    for v in low.data.vertices:
        if not own and v.co.z > 1.47: k = 1 - .13 * min(1, (v.co.z - 1.47) / .05); v.co.x *= k; v.co.y = .035 + (v.co.y - .035) * k
    cut(low, lambda c: c.z > (1.50 if own else 1.61) or (c.z > .24 and not arm(c) and not (c.z > 1.45 and c.x ** 2 + (c.y - .03) ** 2 < .10 ** 2))); bpy.context.scene.collection.objects.link(full); n = [sum(len(p.vertices) - 2 for p in q['ob'].data.polygons) for q in b.parts]; print('tris', [(q['ob'].name, k) for q, k in zip(b.parts, n)])
    if who != 'virgil': thinner(b, *[k if q['ob'].name in ('laurel', 'cloak') else k * (.62 if q['tag'] == 'hood' else .42) for q, k in zip(b.parts, n)])   # four of them stand together
    finish(b, J, out, who, 'skin', shell=full)
def thinner(b, *n):
    """The same body and the same textures, thinned for a crowd."""
    for q, k in zip(b.parts, n): m = q['ob'].modifiers.new('far', 'DECIMATE'); m.ratio = min(1, k / sum(len(p.vertices) - 2 for p in q['ob'].data.polygons)); settle(q['ob'])
def sealed(high, tris, grade, tag, voxel=.011):
    """A far version for sculptures of many loose pieces: thinned as they are they come apart, so shrink one skin round them all and paint the fine one on it."""
    low = high.copy(); low.data = high.data.copy(); bpy.context.scene.collection.objects.link(low); m = low.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; settle(low); m = low.modifiers.new('s', 'SHRINKWRAP'); m.target = high; m.wrap_method = 'NEAREST_SURFACEPOINT'; settle(low); m = low.modifiers.new('d', 'DECIMATE'); m.ratio = tris / sum(len(p.vertices) - 2 for p in low.data.polygons); settle(low)
    [setattr(p, 'use_smooth', True) for p in low.data.polygons]; unwrap(low); n, col = bake_from(high, low, TILE, 'RELIEF', .03), bake_from(high, low, TILE, 'COAT', .03); ao = bake_from(high, low, TILE, 'AO', .03)[..., 0]; bpy.data.objects.remove(high); low.data.materials.clear()
    col = np.clip(col, 0, 1) ** (1 / 2.2) * (.35 + .65 * np.clip(ao * 1.15, 0, 1))[..., None]; f = np.ones((TILE, TILE), np.float32); base, r = grade(np.dstack([col, f]).astype(np.float32), f * .62); b = Body(); b.add(low, b.tile(base, r, f * 0, n), tag=tag); return b
def fists(J):
    """Finger joints for a hand that was modelled closed: all that matters is which way it points."""
    for s in ('Left', 'Right'):
        h, m = np.array(J[s + 'Hand']), np.array(J[s + 'Middle1'])
        for i, f in enumerate(FINGERS): J[s + f + '1'] = tuple(m + [0, (i - 2) * .012, 0]); J[s + f + '2'] = tuple(m + (m - h) * .3 + [0, (i - 2) * .012, 0])
    return J
def fiend(src, out):
    """The common demon: hide like bark, ribs split open, a mouth of needles round one eye. It was modelled in mid stride with one arm out."""
    bpy.ops.wm.read_factory_settings(use_empty=True); b = Body(); G = Glb(f'{src}/600fabed.glb'); obs = [o for o in load(f'{src}/600fabed.glb') if o.type == 'MESH' and 'HellSoldier' in o.name]; S = .0093323
    for o in obs: freeze(o, mat(S, (0, -.2, -.018)))
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); o = obs[0]
    def grade(base, r):
        red = np.clip((base[..., :1] - base[..., 1:2]) * 4, 0, 1); f = TILE / 1024; soot = cloud(5, (60 * f, 1), (14 * f, .6))[..., None]
        base[..., :3] = np.clip(base[..., :3] * (1 - red) * np.array([1.12, .98, .86]) * (1 + soot * .16) + base[..., :3] * red * np.array([1.7, .9, .7]), 0, 1); return base, np.clip(r * (1 - red[..., 0] * .5), .22, 1)
    base, r, m, n = G.maps(0, TILE); base, r = grade(base, r)
    J = fists({'Hips': (0, 0, 1.0), 'Spine1': (0, .0, 1.08), 'Spine2': (0, .0, 1.17), 'Chest': (0, .01, 1.28), 'Neck1': (0, .05, 1.6), 'Neck2': (0, .03, 1.66), 'Head': (0, .0, 1.71),
        'LeftShoulder': (.03, .02, 1.53), 'LeftArm': (.2, .07, 1.5), 'LeftForeArm': (.285, .15, 1.21), 'LeftHand': (.385, .13, 1.01), 'LeftMiddle1': (.425, .12, .92), 'RightShoulder': (-.03, .02, 1.53), 'RightArm': (-.22, .02, 1.5), 'RightForeArm': (-.48, .03, 1.365), 'RightHand': (-.755, .0, 1.3), 'RightMiddle1': (-.85, .0, 1.27),
        'LeftLeg': (.1, .02, .95), 'LeftShin': (.12, .03, .57), 'LeftFoot': (.13, .18, .12), 'LeftToeBase': (.2, .05, .03), 'RightLeg': (-.1, -.03, .95), 'RightShin': (-.16, -.13, .6), 'RightFoot': (-.19, -.13, .12), 'RightToeBase': (-.23, -.28, .03)})
    high = o.copy(); high.data = o.data.copy(); bpy.context.scene.collection.objects.link(high); b.add(o, b.tile(base, r, m, n), 14000, tag='hide'); finish(b, J, out, 'fiend', 'hide', hull=.016, fists=True)
    finish(sealed(high, 3000, grade, 'hide'), J, out.replace('.glb', '-far.glb'), 'fiend', 'hide', hull=.016, fists=True)
def scourger(src, out):
    """The hooded torturer of the ditches, ram-horned, thorned at the shoulder and the arm: "Demon" by Daisy.Swart. He is taller than a man."""
    bpy.ops.wm.read_factory_settings(use_empty=True); b = Body(); G = Glb(f'{src}/57a7a026.glb'); obs = {o.name.split('_LP')[0]: o for o in load(f'{src}/57a7a026.glb') if o.type == 'MESH'}; S = .0036163426; k = 1.12
    for o in obs.values(): freeze(o, mat(k) @ mat(S, (.0091, -.0263, .146)))
    J = {'Hips': (0, .04, 1.0), 'Spine1': (0, .05, 1.08), 'Spine2': (0, .05, 1.18), 'Chest': (0, .05, 1.3), 'Neck1': (0, .06, 1.57), 'Neck2': (0, .03, 1.63), 'Head': (0, .0, 1.68), 'LeftShoulder': (.04, .06, 1.54), 'LeftArm': (.24, .08, 1.5), 'LeftForeArm': (.335, .06, 1.22), 'LeftHand': (.375, .0, .98), 'LeftMiddle1': (.385, -.02, .90),
        'RightShoulder': (-.04, .06, 1.54), 'RightArm': (-.24, .08, 1.5), 'RightForeArm': (-.33, .06, 1.22), 'RightHand': (-.365, .0, .98), 'RightMiddle1': (-.36, -.02, .90), 'LeftLeg': (.11, .03, .97), 'LeftShin': (.16, .03, .5), 'LeftFoot': (.2, .07, .1), 'LeftToeBase': (.21, -.08, .03), 'RightLeg': (-.11, .03, .97), 'RightShin': (-.145, .03, .5), 'RightFoot': (-.185, .07, .1), 'RightToeBase': (-.2, -.08, .03)}
    J = fists({n: tuple(np.array(v) * k) for n, v in J.items()}); near = lambda q: next(i for i, m in enumerate(G.g['materials']) if m['name'] == q) if hasattr(G, 'g') else {'Others': 0, 'Body': 1}[q]
    base, r, m, n = G.maps(near('Others'), TILE); soot = cloud(3, (50 * TILE / 1024, 1), (12 * TILE / 1024, .6))[..., None]; blue = np.clip((base[..., 2:3] - base[..., :1]) * 5, 0, 1); base[..., :3] = np.clip(base[..., :3] * (1 - blue * .55) * (.82 + soot * .16) * np.array([1.0, .9, .82]), 0, 1); t0 = b.tile(base, r, m, n)
    base, r, m, n = G.maps(near('Body'), TILE); base[..., :3] = np.clip(base[..., :3] * np.array([.86, .74, .68]) * (1 + soot * .12), 0, 1); t1 = b.tile(base, r, m, n); cs = []
    for o in obs.values(): c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); cs.append(c)
    bpy.ops.object.select_all(action='DESELECT'); [c.select_set(True) for c in cs]; bpy.context.view_layer.objects.active = cs[0]; bpy.ops.object.join()
    for n_, tag in (('Body', 'skin'), ('Boot', 'boot'), ('Spikes', 'thorn'), ('Hood', 'hood'), ('Horn', 'hood'), ('Eyes', 'hood'), ('Skirt', 'skirt')): b.add(obs[n_], t1 if n_ in ('Body', 'Eyes') else t0, tag=tag)
    finish(b, J, out, 'scourger', 'skin', hull=.03, fists=True, shell=cs[0])
HS = .83; HM = lambda y, z, x=0: (x * HS, -(y + .38) * HS, (z + 1.262) * HS)   # the horse's own measures to ours: it faced +Y
HORSE = {'Horse': ('Root', HM(-.45, .22)), 'Rump': ('Horse', HM(-.62, .28)), 'Withers': ('Horse', HM(-.05, .22))}
for s_, x_ in (('L', 1), ('R', -1)):
    for n_, p_, at_ in ((f'Fore{s_}1', 'Withers', (.12, .36, .15)), (f'Fore{s_}2', f'Fore{s_}1', (.42, -.2, .22)), (f'Fore{s_}3', f'Fore{s_}2', (.43, -.62, .24)), (f'Fore{s_}4', f'Fore{s_}3', (.40, -1.0, .24)), (f'Hind{s_}1', 'Rump', (-.93, .22, .17)), (f'Hind{s_}2', f'Hind{s_}1', (-.86, -.14, .22)), (f'Hind{s_}3', f'Hind{s_}2', (-1.28, -.57, .21)), (f'Hind{s_}4', f'Hind{s_}3', (-1.34, -1.0, .22))):
        HORSE[n_] = (p_, HM(at_[0], at_[1], at_[2] * x_))
for i_, at_ in enumerate(((-1.25, .48), (-1.52, .34), (-1.62, .0), (-1.64, -.38))): HORSE[f'SkirtT_{i_}'] = ('Rump' if i_ == 0 else f'SkirtT_{i_ - 1}', HM(*at_))
HOOF = {'Fore': HM(.50, -1.262), 'Hind': HM(-1.26, -1.262)}; WAIST = (0, -(.50 + .38) * HS, 1.34); GIANT = 1.1   # where the man grows out of the horse, and by how much he is larger than a man
def loft(trunk, half, a, nrm, n=64, m=14):
    """The flesh between them: from the edge of the cut it rises and narrows until it lies on the man's hips."""
    t = np.array([x.co for x in trunk.data.vertices]); t = t[np.abs((t - a) @ nrm) < .004]; h = np.array([x.co for x in half.data.vertices]); h = h[np.abs(h[:, 0]) < .27]; ax = np.array([0, WAIST[1]]); A = np.arange(n) / n * 2 * np.pi; dirs = np.stack([np.sin(A), -np.cos(A)], 1); co = []
    def far(p, z=None):
        q = p[:, :2] - ax; g = np.arctan2(q[:, 0], -q[:, 1]); R = np.hypot(q[:, 0], q[:, 1]); o = []
        for i, w in enumerate(A): k = np.abs((g - w + np.pi) % (2 * np.pi) - np.pi) < .1; k = k if z is None else k & (np.abs(p[:, 2] - z[i]) < .02); o.append(R[k].max() if k.any() else np.nan)
        o = np.array(o); bad = np.isnan(o); o[bad] = np.interp(A[bad], A[~bad], o[~bad], period=2 * np.pi); return np.convolve(np.r_[o[-3:], o, o[:3]], np.ones(5) / 5, 'same')[3:-3]
    R1 = far(t); P1 = np.stack([ax[0] + dirs[:, 0] * R1, ax[1] + dirs[:, 1] * R1], 1); z1 = a[2] - ((P1[:, 0] - a[0]) * nrm[0] + (P1[:, 1] - a[1]) * nrm[1]) / nrm[2]; front = (1 + np.cos(A)) / 2; z0 = z1 + .10 + .16 * front; R0 = far(h, z0) - .012; R1 = R1 - .006
    for j in range(m):
        u = j / (m - 1); e = u ** 2.1; R = R0 * (1 - e) + R1 * e; z = z0 + (z1 - .01 - z0) * u ** .85
        co += [(dirs[i, 0] * R[i], ax[1] + dirs[i, 1] * R[i], z[i]) for i in range(n)]
    co += [(0, ax[1], z0.mean()), (0, ax[1], z1.mean() - .05)]; fs = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)] + [(m * n, (i + 1) % n, i) for i in range(n)] + [(m * n + 1, (m - 1) * n + i, (m - 1) * n + (i + 1) % n) for i in range(n)]
    me = bpy.data.meshes.new('loft'); me.from_pydata([tuple(map(float, c)) for c in co], [], fs); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('loft', me); bpy.context.scene.collection.objects.link(o); return o
def centaur(src, out, tris=26000):
    """VapTor's draft horse up to the withers, and out of its chest the sculpted man, grown together in voxels and dressed again in fur and skin."""
    bpy.ops.wm.read_factory_settings(use_empty=True); b = Body(); sc = bpy.context.scene; f = TILE / 1024; T = mathutils.Matrix.Translation(HM(0, 0)) @ mathutils.Matrix.Rotation(np.pi, 4, 'Z') @ mathutils.Matrix.Scale(HS, 4)
    obs = [o for o in load(f'{src}/72506539.glb') if o.type == 'MESH']; coat = next(o for o in obs if o.name.startswith('BASE LOW')); freeze(coat, T); coat.modifiers.clear()
    for o in obs:
        if o is not coat: bpy.data.objects.remove(o)
    man_ = man(src); up = mathutils.Matrix.Translation(WAIST) @ mathutils.Matrix.Scale(GIANT, 4) @ mathutils.Matrix.Translation((0, .01, -.96)); freeze(man_, up)
    a, c = np.array(HM(.0, .53)), np.array(HM(.78, -.02)); d = c - a; nrm = np.array([0, -d[2], d[1]]); nrm = nrm / np.linalg.norm(nrm) * np.sign(nrm @ (np.array(HM(.6, .9)) - a))   # the neck is cut from the withers to the breast
    def cut(o, co, no):   # and every hole closed, or the voxels leak
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.holes_fill(bm, edges=[x for x in bm.edges if x.is_boundary], sides=0); g = bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=co, plane_no=no, clear_outer=True); e = [x for x in g['geom_cut'] if isinstance(x, bmesh.types.BMEdge)]; bmesh.ops.holes_fill(bm, edges=[x for x in bm.edges if x.is_boundary], sides=0); print('open', sum(x.is_boundary for x in bm.edges)); bmesh.ops.triangulate(bm, faces=[x for x in bm.faces if len(x.verts) > 4]); bm.to_mesh(o.data); bm.free()
    trunk = coat.copy(); trunk.data = coat.data.copy(); sc.collection.objects.link(trunk); trunk.modifiers.new('s', 'SUBSURF').levels = 1; settle(trunk); cut(trunk, a, nrm); half = man_.copy(); half.data = man_.data.copy(); sc.collection.objects.link(half); cut(half, (0, 0, WAIST[2] - .13), (0, 0, -1))
    neck = loft(trunk, half, a, nrm); bpy.ops.object.select_all(action='DESELECT'); trunk.select_set(True); half.select_set(True); neck.select_set(True); bpy.context.view_layer.objects.active = trunk; bpy.ops.object.join(); r = trunk.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .0085; settle(trunk); v = np.array([x.co for x in trunk.data.vertices]); print('grown', len(v))
    away = np.abs((v - a) @ nrm); q = np.abs(v[:, 2] - (WAIST[2] + .02)); seam = np.clip(1.25 - np.minimum(away, 9) / .13, 0, 1) * np.clip(1.3 - np.linalg.norm((v - [0, WAIST[1] - .03, WAIST[2] - .02]) * [1, 1, 1], axis=1) / .42, 0, 1); under = np.abs(v - np.array(HM(-.72, -.12))) / [.13, .22, .14]; seam = np.maximum(seam, np.clip((1 - under.max(1)) * 3, 0, 1)); g = trunk.vertex_groups.new(name='seam')
    for i in np.flatnonzero(seam > .02): g.add([int(i)], float(min(seam[i], 1)), 'REPLACE')
    m = trunk.modifiers.new('m', 'SMOOTH'); m.iterations = 45; m.factor = .5; m.vertex_group = 'seam'; m = trunk.modifiers.new('n', 'SMOOTH'); m.iterations = 2; m.factor = .4; settle(trunk); [setattr(p, 'use_smooth', True) for p in trunk.data.polygons]; trunk.vertex_groups.clear()
    low = trunk.copy(); low.data = trunk.data.copy(); sc.collection.objects.link(low); m = low.modifiers.new('d', 'DECIMATE'); m.ratio = tris / sum(len(p.vertices) - 2 for p in low.data.polygons); settle(low); [setattr(p, 'use_smooth', True) for p in low.data.polygons]; unwrap(low)
    base, r1, me1, n1 = skin(trunk, low, TILE, 8); P = bake_from(trunk, low, TILE, 'POS') - 4; ao = bake_from(trunk, low, TILE, 'AO', .05)[..., 0]
    fur, fn, hit = bake_from(coat, low, TILE, 'COAT', .02), bake_from(coat, low, TILE, 'RELIEF', .02), None
    side = (P - a) @ nrm; wob = grain(P, 5, (.07, 1), (.018, .35), (.005, .25)); hair = np.clip((-side - .03 + wob * .03) / .16, 0, 1); own = np.clip(hair + (fur.sum(-1) < .01) * -9, 0, 1)
    x_ = np.abs(P[..., 0]); arm = (x_ > .36) & (P[..., 2] > 1.1) & (P[..., 1] < WAIST[1] + .2); line = np.clip((np.maximum(WAIST[2] + .05 - P[..., 2] + np.clip(x_ - .1, 0, .2) * .3 + np.clip(P[..., 1] - WAIST[1], 0, .22) * .9, np.minimum(P[..., 1] - WAIST[1] - .15, WAIST[2] + .27 - P[..., 2] + np.clip(P[..., 1] - WAIST[1] - .3, 0, 1) * 2)) + wob * .028) / .035, 0, 1) * ~arm; streak = grain(P * [1, 1, .22], 11, (.004, 1), (.0018, .6)); big = grain(P, 12, (.12, 1), (.04, .5))
    made = np.array([.37, .235, .16]) * (1 + streak[..., None] * .16 + big[..., None] * .10); lum = fur.mean(-1, keepdims=True); far = np.clip((lum - .02) / .3, 0, 1) * (1 - .6 * np.clip((.75 - P[..., 2]) / .35, 0, 1)[..., None]); real = np.array([.44, .275, .185]) * (.35 + far * 1.1) * (1 + streak[..., None] * .10 + big[..., None] * .08)
    white = np.clip((.30 - P[..., 2] + wob * .03) / .06, 0, 1)[..., None]; real = real * (1 - white * .75) + np.array([.10, .078, .065]) * white * .75; col = made * (1 - own[..., None]) + real * own[..., None]; col *= (.25 + .75 * ao ** 1.3)[..., None]
    mud = np.clip((.75 - P[..., 2]) * 1.1 + wob * .22, 0, 1)[..., None] * .55; col = col * (1 - mud) + np.array([.12, .092, .07]) * mud; hoof = np.clip((.085 - P[..., 2]) / .012, 0, 1)[..., None]; col = col * (1 - hoof) + np.array([.13, .11, .095]) * (1 + streak[..., None] * .2) * hoof
    gy, gx = np.gradient(streak); y = n1 * 2 - 1; z = fn * 2 - 1; k = (own * (np.abs(fn).sum(-1) > .1))[..., None]; y = y * (1 - k) + z * k; y[..., 0] -= gx * .07 * line; y[..., 1] += gy * .07 * line; y /= np.linalg.norm(y, axis=-1, keepdims=True)
    base[..., :3] = base[..., :3] * (1 - line[..., None]) + np.clip(col, 0, 1) * line[..., None]; rough = r1 * (1 - line) + np.clip(.68 + mud[..., 0] * .3 + streak * .04 - hoof[..., 0] * .15, .45, .97) * line; [bpy.data.objects.remove(o) for o in (trunk, coat, man_)]; low.data.materials.clear()
    b.add(low, b.tile(base, rough.astype(np.float32), me1, (y * .5 + .5).astype(np.float32)), tag='body'); tail(b)
    J = {k: tuple(up @ mathutils.Vector(p)) for k, p in sides(dict(MAN)).items()}; names = list(NAMES) + list(HORSE); parent = dict(PARENT) | {k: p for k, (p, _) in HORSE.items()}; A = bpy.data.objects.new('rig', bpy.data.armatures.new('rig')); sc.collection.objects.link(A); bpy.context.view_layer.objects.active = A; bpy.ops.object.mode_set(mode='EDIT'); E = A.data.edit_bones
    man_tip = {'Hips': 'Spine1', 'Spine1': 'Spine2', 'Spine2': 'Chest', 'Chest': 'Neck1', 'Neck1': 'Neck2', 'Neck2': 'Head'}
    for n, p in TREE:
        if n == 'Root' or any(q in n for q in ('Leg', 'Shin', 'Foot', 'Toe')): continue
        e = E.new(n); e.head = J[n]; c = man_tip.get(n) or ({'Hand': n[:-4] + 'Middle1', 'Head': None}.get('Hand' if n.endswith('Hand') else n) or next((c for c, q in TREE if q == n), None)); e.tail = J[c] if c else (mathutils.Vector(J[n]) + (mathutils.Vector((0, 0, .2)) if n == 'Head' else (mathutils.Vector(J[n]) - mathutils.Vector(J[PARENT[n]])) * .8)); e.parent = E.get(p)
    ends = {'Horse': HM(-.05, .22), 'Rump': HM(-1.1, .3), 'Withers': HM(.45, .15)}
    for n, (p, at) in HORSE.items():
        if n.startswith('Skirt'): continue
        e = E.new(n); e.head = at; kid = n[:-1] + str(int(n[-1]) + 1) if n[-1].isdigit() else None; e.tail = ends.get(n) or (HORSE[kid][1] if kid in HORSE else (at[0], *HOOF[n[:4]][1:])); e.parent = E.get(p)
    bpy.ops.object.mode_set(mode='OBJECT'); w = low.copy(); w.data = low.data.copy(); sc.collection.objects.link(w); bm = bmesh.new(); bm.from_mesh(w.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(w.data); bm.free(); heat(w, A); bw = weights(w, w.data, names); print('unweighted', int((bw.sum(1) < .01).sum()), 'of', len(bw)); bv = np.array([x.co for x in w.data.vertices]); ok = bw.sum(1) > .01; W = []
    for q in b.parts:
        pts = np.array([x.co for x in arrays(q['ob'])[0].vertices])
        if q['tag'] == 'body': W.append(nearest(bv[ok], None, bw[ok], pts, 6, .004)); continue
        W.append(q['w'](pts, names))
    write(out, b, J, W, names, parent, {n: (p, at) for n, (p, at) in HORSE.items()}, {'who': 'centaur'})
def tail(b, n=90, seed=5):
    """Hair for a horse's tail: strips that hang along the tail joints, each a lock."""
    rs = np.random.default_rng(seed); path = np.array([HORSE[f'SkirtT_{i}'][1] for i in range(4)] + [HM(-1.62, -.78)]); u = np.linspace(0, 1, 9); K = np.linspace(0, 1, 5); co, fs, uv, along = [], [], [], []
    for i in range(n):
        a, k, long = rs.random() * 2 * np.pi, rs.random() ** .5, .72 + .28 * rs.random(); w = .012 + .016 * rs.random(); col = rs.integers(0, 4); t0 = rs.random() * .12
        for j, t in enumerate(u):
            s = t0 + t * (long - t0); c = np.array([np.interp(s, K, path[:, x]) for x in range(3)]); R = (.035 + .075 * np.sin(np.pi * min(s * 1.1, 1)) ** .8) * k; o = c + [np.cos(a) * R * .9, np.sin(a) * R, 0]; o = o + [.01 * np.sin(s * 9 + i), 0, 0]; ax = np.array([-np.sin(a + .5), np.cos(a + .5), 0]) * w * (1.15 - .7 * t)
            for g in (-1, 1): co.append(o + ax * g); uv.append(((col + .5 + g * .47) / 4, 1 - t * .98 - .01)); along.append(s)
            if j: q = len(co) - 4; fs.append((q, q + 1, q + 3, q + 2))
    me = bpy.data.meshes.new('tail'); me.from_pydata([tuple(c) for c in co], [], fs); l = me.uv_layers.new(); [setattr(l.data[x.index], 'uv', uv[x.vertex_index]) for x in me.loops]; o = bpy.data.objects.new('tail', me); bpy.context.scene.collection.objects.link(o); [setattr(p, 'use_smooth', True) for p in me.polygons]
    y = np.linspace(0, 1, TILE)[:, None]; h = np.random.default_rng(seed + 1).random((1, TILE)); s = ImageFilter; x = np.clip((np.repeat(h, TILE, 0) - .5) * 1 + .5, 0, 1); wob = cloud(seed, (30 * TILE / 1024, 1), (8 * TILE / 1024, .5)); lane = np.abs((np.arange(TILE) / TILE * 4) % 1 - .5) * 2; dens = 1.25 - y * .75 - np.clip(lane - .72, 0, 1)[None] * 3.2
    col = np.array([.035, .025, .02]) * (.5 + x[..., None] * 1.3) * (1 + wob[..., None] * .15); al = (x < dens).astype(np.float32); gx = np.gradient(x, axis=1); nm = np.stack([-gx * .8, gx * 0, np.ones_like(gx)], -1); nm /= np.linalg.norm(nm, axis=-1, keepdims=True); b.add(o, b.tile(np.concatenate([np.clip(col, 0, 1), al[..., None]], -1).astype(np.float32), np.full((TILE, TILE), .5, np.float32), np.zeros((TILE, TILE), np.float32), (nm * .5 + .5).astype(np.float32)), tag='tail'); al_ = np.array(along)
    def w(pts, names):
        W = np.zeros((len(pts), len(names)), np.float32); s = al_ * 4 - .5
        for j in range(4): W[:, names.index(f'SkirtT_{j}')] = np.clip(1 - np.abs(np.clip(s, 0, 3) - j), 0, 1)
        r = np.clip(1 - al_ / .1, 0, 1); W *= (1 - r)[:, None]; W[:, names.index('Rump')] += r; return W
    b.parts[-1]['w'] = w
if __name__ == '__main__': {'hero': hero, 'umbra': umbra, 'umbra-skull': lambda s, o: umbra(s, o, 'skull', 5), 'umbra-hood': lambda s, o: umbra(s, o, 'hood', 11), 'brute': brute, 'fiend': fiend, **{k: poet(k) for k in POETS}, 'scourger': scourger, 'shade': shade, 'centaur': centaur}[sys.argv[1]](sys.argv[2], sys.argv[3])
