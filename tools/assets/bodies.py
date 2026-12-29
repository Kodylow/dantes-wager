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

def cape(b, src, red):
    """A cloak draped by a cloth simulation over the finished body, so its folds are real folds."""
    nu, nv = NU, NV; me = bpy.data.meshes.new('cape'); co = []; 
    for j in range(nv):
        v = j / (nv - 1)
        for i in range(nu):
            u = i / (nu - 1) * 2 - 1; a = u * 1.5; d = v * 1.32; over = min(d, .2); R = .125 + over + max(d - .2, 0) * .12; co.append((np.sin(a) * R * 1.12, .035 + np.cos(a) * R, 1.535 - over * .3 - max(d - .2, 0)))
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
    b.add(d, b.tile(np.clip(col, 0, 1), np.clip(rep(im('rough'))[..., 0], .75, 1), np.zeros((TILE, TILE), np.float32), nm), tag='cape')

def finish(b, J, out, who, skin):
    rig = armature(J); body = next(q for q in b.parts if q['tag'] == skin)['ob']; low = body.copy(); low.data = body.data.copy(); low.modifiers.clear(); bpy.context.scene.collection.objects.link(low); bm = bmesh.new(); bm.from_mesh(low.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); bm.to_mesh(low.data); bm.free(); heat(low, rig)
    names = list(NAMES); parent = dict(PARENT); extra = {}; bw = weights(low, low.data, names); print('unweighted', int((bw.sum(1) < .01).sum()), 'of', len(bw)); bv = np.array([v.co for v in low.data.vertices]); ok = bw.sum(1) > .01; bv, bw = bv[ok], bw[ok]
    cols, rowsn = 5, 5
    for c in range(cols):
        for r in range(rowsn):
            u = (c / (cols - 1) * 2 - 1); n = f'Cape{c}_{r}'; names.append(n); parent[n] = 'Chest' if r == 0 else f'Cape{c}_{r - 1}'
    W = []
    for q in b.parts:
        me = arrays(q['ob'])[0]; pts = np.array([v.co for v in me.vertices]); w = np.zeros((len(pts), len(names)), np.float32); w[:, :len(NAMES)] = nearest(bv, None, bw, pts, 24 if q['tag'] in ('skirt', 'hood') else 10, .06 if q['tag'] == 'skirt' else .02)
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
if __name__ == '__main__': {'hero': hero, 'umbra': umbra, 'umbra-skull': lambda s, o: umbra(s, o, 'skull', 5), 'umbra-hood': lambda s, o: umbra(s, o, 'hood', 11), 'brute': brute}[sys.argv[1]](sys.argv[2], sys.argv[3])
