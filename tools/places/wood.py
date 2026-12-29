"""Grows the great trees of the Dark Wood and gathers its floor from CC0 scans (Poly Haven, ambientCG).
Run: python3 -I tools/places/wood.py <sources> <out> <trees|cards|scans|pack> . Then: gltf-transform meshopt <out>/kit-raw.glb public/assets/places/wood/kit.glb --level high
A tree is a handful of bent tubes melted into one skin, so that roots run out of the trunk without a crease; bark is then pressed into it and its
grain follows each limb. Blender axes: z up. One unit is one metre, and a trunk is 3.6 m across, as the level's giants are."""
import sys, glob, os, math, random
import numpy as np
SRC, OUT, MODE = sys.argv[1:4]; os.makedirs(OUT, exist_ok=True)
if MODE != 'pack':
    import bpy, bmesh
    from mathutils import Vector, Matrix, noise
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection; vl = bpy.context.view_layer
def only(o): [q.select_set(False) for q in sc.objects]; o.select_set(True); vl.objects.active = o
def add(name, me): o = bpy.data.objects.new(name, me); col.objects.link(o); return o
def coords(me): a = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def modify(o, kind, **kw):
    m = o.modifiers.new('m', kind); [setattr(m, k, v) for k, v in kw.items()]; only(o); bpy.ops.object.modifier_apply(modifier='m'); return o

# ---- the trees ----
class Limb:
    """A bent tube: points, a radius at each, and how much taller than wide it is."""
    def __init__(s, pts, rad): s.p = np.array(pts, 'f'); s.r = np.array(rad, 'f'); s.s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(s.p, axis=0), axis=1))])
    def frame(s, i):
        d = s.p[min(i + 1, len(s.p) - 1)] - s.p[max(i - 1, 0)]; d /= np.linalg.norm(d); a = np.array([1., 0, 0]) if abs(d[0]) < .8 else np.array([0, 1., 0]); u = np.cross(d, a); u /= np.linalg.norm(u); return u, np.cross(d, u), d
def spline(p, r, n):
    p, r = np.array(p, 'f'), np.array(r, 'f'); t = np.linspace(0, len(p) - 1, n); i = np.clip(t.astype(int), 0, len(p) - 2); f = (t - i)[:, None]; g = lambda k: p[np.clip(i + k, 0, len(p) - 1)]
    q = .5 * (2 * g(0) + (g(1) - g(-1)) * f + (2 * g(-1) - 5 * g(0) + 4 * g(1) - g(2)) * f ** 2 + (3 * g(0) - g(-1) - 3 * g(1) + g(2)) * f ** 3); return q, np.interp(t, np.arange(len(r)), r)
def grow(seed, clear=0, H=30.0):
    R = random.Random(seed); U = R.uniform; L = []; n = 9
    lean = [Vector((0, 0, -1.2))]; x = y = 0
    for i in range(1, n + 1): z = H * i / n; x += U(-.45, .45) * (i > 1); y += U(-.45, .45) * (i > 1); lean.append(Vector((x, y, z)))
    rad = [1.75, 1.36, 1.22, 1.16, 1.1, 1.0, .86, .7, .5, .25]; p, r = spline(lean, rad, 40); L.append(Limb(p, r)); at = lambda z: p[np.argmin(abs(p[:, 2] - z))]
    # Roots leave high on the trunk, come down as fins and go off along the ground, turning from one another. Outside the trunk they stay low.
    k = R.randint(8, 10); a0 = U(0, 6.3)
    for i in range(k):
        a = a0 + 6.283 * i / k + U(-.2, .2); big = U(.7, 1.15); q = [(.55 * math.cos(a), .55 * math.sin(a), U(2.1, 3.3) * big)]; w = [.62 * big]; e = 1.35; z = .95 * big; q.append((e * math.cos(a), e * math.sin(a), z)); w.append(.5 * big); c = a
        e = 2.1; q.append((e * math.cos(a), e * math.sin(a), .22)); w.append(.36 * big); px, py = q[-1][:2]
        for j in range(R.randint(3, 6)): c += U(-.55, .55); s = U(.75, 1.15); px += s * math.cos(c); py += s * math.sin(c); q.append((px, py, U(-.06, .1))); w.append(max(.05, w[-1] * U(.7, .86)))
        q.append((px + .5 * math.cos(c), py + .5 * math.sin(c), -.3)); w.append(.04); s, r2 = spline(q, w, 28); L.append(Limb(s, r2))
        if big > .85:
            m = 14; c2 = a + R.choice((-1, 1)) * U(.7, 1.1); q = [tuple(s[m])]; w = [r2[m] * .8]; px, py = q[0][:2]
            for j in range(3): px += .8 * math.cos(c2); py += .8 * math.sin(c2); c2 += U(-.6, .6); q.append((px, py, U(-.05, .07))); w.append(w[-1] * .74)
            q.append((px + .3, py, -.3)); w.append(.03); L.append(Limb(*spline(q, w, 14)))
    # Boughs: heavy, elbowed, reaching out before they rise.
    for i in range(R.randint(8, 10)):
        z = U(7.5, 13) if i < 3 else U(12, 26); z = max(z, clear + U(0, 5)); o = at(z); a = U(0, 6.3) + i * 2.4; big = 1.25 - z / 34; q = [tuple(o)]; w = [.62 * big]; px, py, pz = o; c = a; up = U(-.05, .5)
        for j in range(6): s = U(1.3, 2.3) * big; px += s * math.cos(c); py += s * math.sin(c); pz += s * up; q.append((px, py, pz)); w.append(w[-1] * U(.72, .82)); c += U(-.6, .6); up = max(-.35, min(1.2, up + U(-.45, .6)))
        s, r2 = spline(q, w, 26); L.append(Limb(s, r2))
        for j in range(3):
            m = R.randint(8, 22); c2 = c + R.choice((-1, 1)) * U(.6, 1.4); q = [tuple(s[m])]; w = [r2[m] * .72]; px, py, pz = q[0]; up = U(-.2, .9)
            for h in range(4): l = U(.8, 1.4) * big; px += l * math.cos(c2); py += l * math.sin(c2); pz += l * up; c2 += U(-.6, .6); up += U(-.4, .5); q.append((px, py, pz)); w.append(w[-1] * .72)
            L.append(Limb(*spline(q, w, 14)))
    return L
def melt(L, voxel):
    """All tubes as one skin."""
    v, f = [], []
    for l in L:
        o = len(v); n = 20
        for i in range(len(l.p)):
            a, b, _ = l.frame(i)
            for k in range(n): g = 6.283185 * k / n; v.append(l.p[i] + (a * math.cos(g) + b * math.sin(g)) * l.r[i])
        for i in range(len(l.p) - 1):
            for k in range(n): h = (k + 1) % n; f.append((o + i * n + k, o + i * n + h, o + (i + 1) * n + h, o + (i + 1) * n + k))
        f.append(tuple(o + k for k in range(n))[::-1]); f.append(tuple(o + (len(l.p) - 1) * n + k for k in range(n)))
    me = bpy.data.meshes.new('t'); me.from_pydata([tuple(q) for q in v], [], f); me.update(); o = add('t', me); modify(o, 'REMESH', mode='VOXEL', voxel_size=voxel, adaptivity=0); modify(o, 'SMOOTH', factor=.5, iterations=5); return o
def nearest(L, P):
    """For each point: the limb it belongs to, how far along, and at what angle round it."""
    best = np.full(len(P), 1e9, 'f'); who = np.zeros(len(P), int); S = np.zeros(len(P), 'f'); A = np.zeros(len(P), 'f')
    for n, l in enumerate(L):
        lo, hi = l.p.min(0) - 1.5, l.p.max(0) + 1.5; m = np.where(((P > lo) & (P < hi)).all(1))[0]
        if not len(m): continue
        Q = P[m]; a, d = l.p[:-1], np.diff(l.p, axis=0); t = np.clip(((Q[:, None] - a) * d).sum(2) / (d ** 2).sum(1), 0, 1); c = a + d * t[..., None]; e = np.linalg.norm(Q[:, None] - c, axis=2) / (l.r[:-1] * (1 - t) + l.r[1:] * t); i = e.argmin(1); j = np.arange(len(m)); g = e[j, i]
        fr = [l.frame(q) for q in range(len(l.p))]; u = np.array([q[0] for q in fr]); w = np.array([q[1] for q in fr]); z = Q - c[j, i]; an = np.arctan2((z * w[i]).sum(1), (z * u[i]).sum(1)); g = g + 9 * ((i == 0) & (t[j, 0] <= .001) & (n > 0)); b = g < best[m]  # a limb's buried end claims nothing
        best[m[b]] = g[b]; who[m[b]] = n; S[m[b]] = (l.s[i] + t[j, i] * np.diff(l.s)[i])[b]; A[m[b]] = an[b]
    return who, S, A
TILE = 1.9
def repeats(L): return np.array([max(1, round(6.283185 * l.r[len(l.r) // 3] / TILE)) for l in L], 'f')
def bark(o, L):
    """Presses the scanned bark, and slow deep flutes, into the skin."""
    from PIL import Image
    im = np.asarray(Image.open(f'{SRC}/bark_brown_02/textures/bark_brown_02_disp_2k.png'), 'f'); im = im.reshape(256, im.shape[0] // 256, 256, -1).mean((1, 3)); im = (im - im.mean()) / max(im.std(), 1e-3)
    me = o.data; P = coords(me); who, S, A = nearest(L, P); u = A / 6.283185 * repeats(L)[who]; v = S / TILE; h = im[((1 - v % 1) * 255).astype(int) % 256, (u % 1 * 255).astype(int)]
    N = np.empty(len(P) * 3, 'f'); me.vertices.foreach_get('normal', N); N = N.reshape(-1, 3); r = np.array([np.interp(s, L[w].s, L[w].r) for s, w in zip(S, who)], 'f')
    fl = np.array([noise.noise(Vector((math.cos(a) * 2.6 + w * 7, math.sin(a) * 2.6, s * .16))) + .5 * noise.noise(Vector((math.cos(a) * 6 + w * 3, math.sin(a) * 6, s * .3))) + .35 * noise.noise(Vector(p * 1.1)) for a, s, w, p in zip(A, S, who, P)], 'f')
    P += N * (h * .03 * np.minimum(1, r * 2) + fl * .42 * np.minimum(1.0, r))[:, None]; me.vertices.foreach_set('co', P.astype('f').ravel()); me.update()
def grain(o, L):
    """UVs in tiles: round the limb, and along it."""
    me = o.data; nl = len(me.loops); lv = np.empty(nl, int); me.loops.foreach_get('vertex_index', lv); f = lv.reshape(-1, 3); P = coords(me); C = P[f].mean(1); who, S, A = nearest(L, C); K = repeats(L); uv = np.zeros((nl, 2), 'f')
    for n in np.unique(who):
        fi = np.where(who == n)[0]; _, s, a = nearest([L[n]], P[f[fi]].reshape(-1, 3)); c = np.repeat(A[fi], 3); a = c + (a - c + math.pi) % (2 * math.pi) - math.pi; uv[np.repeat(fi * 3, 3) + np.tile([0, 1, 2], len(fi))] = np.stack([a / 6.283185 * K[n], s / TILE], 1)
    (me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')).data.foreach_set('uv', uv.ravel())
def shade(o, ground=True, reach=3.0):
    """Contact and hollow shadow as vertex colour."""
    only(o); me = o.data; g = None; others = [q for q in sc.objects if q.type == 'MESH' and q != o]; [setattr(q, 'hide_render', True) for q in others]
    if ground: gm = bpy.data.meshes.new('g'); gm.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)]); g = add('g', gm)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = reach
    c = me.color_attributes.new('B', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = c; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); a = np.empty(len(me.vertices) * 4, 'f'); c.data.foreach_get('color', a); a = a.reshape(-1, 4)[:, 0]
    e = np.empty(len(me.edges) * 2, 'i'); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)
    for _ in range(2): s = a.copy(); n = np.ones(len(a)); np.add.at(s, e[:, 0], a[e[:, 1]]); np.add.at(s, e[:, 1], a[e[:, 0]]); np.add.at(n, e[:, 0], 1); np.add.at(n, e[:, 1], 1); a = s / n
    a = np.sqrt(np.clip(a, 0, 1)); c.data.foreach_set('color', np.stack([a, a, a, np.ones_like(a)], 1).astype('f').ravel())
    if g: bpy.data.objects.remove(g)
    [setattr(q, 'hide_render', False) for q in others]
def paint(name): m = bpy.data.materials.get(name) or bpy.data.materials.new(name); return m
def export(path):
    for q in sc.objects: q.data.validate() if q.type == 'MESH' else None
    [q.select_set(q.type == 'MESH') for q in sc.objects]; bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT', export_yup=True, export_image_format='NONE' if 'NONE' in str(bpy.ops.export_scene.gltf.get_rna_type().properties['export_image_format'].enum_items.keys()) else 'AUTO')
if MODE == 'trees':
    for k, seed in enumerate((11, 5, 23, 31)):
        L = grow(seed, 23 if k == 3 else 0);  # the last holds its first bough far up, over a road
        full = L; heavy = [l for l in L if l.r.max() > .3]; stout = [L[0]] + [l for l in L[1:] if l.r.max() > .42]
        for lod, n in (('near', 15000), ('far', 2400), ('dim', 640)):
            # From afar only the trunk and what is heavy enough to be seen: thin twigs fall apart when they are thinned.
            use = full if lod == 'near' else [Limb(l.p[:-3], np.maximum(l.r[:-3], .12)) if l is not L[0] else l for l in (heavy if lod == 'far' else stout)]; q = melt(use, .07 if lod == 'near' else .11); bark(q, use); q.name = q.data.name = f'tree{k}-{lod}'; modify(q, 'TRIANGULATE')
            # The foot is looked at from a step away, the crown from ten: spend the triangles below.
            g = q.vertex_groups.new(name='w'); P = coords(q.data)
            for z0, z1, w in ((-9, 5, .5), (5, 10, .85), (10, 99, 1.0)): g.add([int(i) for i in np.where((P[:, 2] >= z0) & (P[:, 2] < z1))[0]], w, 'REPLACE')
            for _ in range(4):
                if len(q.data.polygons) > n * 1.05: modify(q, 'DECIMATE', vertex_group='w', vertex_group_factor=1.0, ratio=max(.02, n / len(q.data.polygons)))
            grain(q, use); shade(q); q.data.shade_smooth(); q.data.materials.clear(); q.data.materials.append(paint('bark')); print(q.name, len(q.data.polygons), flush=True)
    bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/trees.blend')

def load(i):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=glob.glob(f'{SRC}/{i}/*.gltf')[0]); out = []
    for o in list(set(bpy.data.objects) - before):
        if o.type == 'MESH': o.parent = None; o.data.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4); out.append(o)
        else: bpy.data.objects.remove(o)
    return sorted(out, key=lambda o: o.name)
def foot(o, s=1.0, sink=0.0):
    """Middle to the origin, foot on the ground."""
    P = coords(o.data); lo, hi = P.min(0), P.max(0); o.data.transform(Matrix.Scale(s, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2] - sink * (hi[2] - lo[2]))))
if MODE == 'cards':
    # Leaves are photographed from a real tree into four sprays, which the game hangs in the crowns.
    o = load('island_tree_02')[0]
    for m in o.data.materials:
        t = m.node_tree; b = t.nodes['Principled BSDF']; c = b.inputs['Base Color'].links[0].from_socket; a = b.inputs['Alpha'].links[0].from_socket if b.inputs['Alpha'].links else None; e = t.nodes.new('ShaderNodeEmission'); t.links.new(c, e.inputs[0]); out = t.nodes['Material Output']
        if a: x = t.nodes.new('ShaderNodeBsdfTransparent'); mx = t.nodes.new('ShaderNodeMixShader'); t.links.new(a, mx.inputs[0]); t.links.new(x.outputs[0], mx.inputs[1]); t.links.new(e.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs[0])
        else: t.links.new(e.outputs[0] if 'branches' in m.name or 'leaves' in m.name else t.nodes.new('ShaderNodeBsdfTransparent').outputs[0], out.inputs[0])
    # Where the leaves stand thickest.
    P = coords(o.data); leaf = [i for i, m in enumerate(o.data.materials) if 'leaves' in m.name][0]; mi = np.empty(len(o.data.polygons), 'i'); o.data.polygons.foreach_get('material_index', mi); C = np.empty(len(mi) * 3, 'f'); o.data.polygons.foreach_get('center', C); A = C.reshape(-1, 3); C = A[mi == leaf][::9]; none = bpy.data.materials.new('none'); none.use_nodes = True; none.node_tree.links.new(none.node_tree.nodes.new('ShaderNodeBsdfTransparent').outputs[0], none.node_tree.nodes['Material Output'].inputs[0]); o.data.materials.append(none)
    Q = C[np.random.default_rng(3).choice(len(C), 260)]; score = [-(np.linalg.norm(C - q, axis=1) < .42).sum() for q in Q]; at = []
    for i in np.argsort(score):
        if len(at) < 4 and all(np.linalg.norm(Q[i] - q) > .62 for q in at): at.append(Q[i])
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); col.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.16
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.transparent_max_bounces = 128; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Raw' if False else 'Standard'; sc.render.resolution_x = sc.render.resolution_y = 768; sc.render.image_settings.color_mode = 'RGBA'
    for i, ((x, y, z), a) in enumerate(zip(at, (0, 1, 2, 3.5))):
        # One round spray: whole tufts are kept or dropped, fewer and fewer towards the rim, so that no cut edge shows.
        r = np.linalg.norm(A - np.array([x, y, z], 'f'), axis=1); h = np.abs(np.sin((np.floor(A / .045) * np.array([12.9, 78.2, 37.7])).sum(1)) * 43758.5) % 1; keep = h < np.clip((.56 - r) / .3, 0, 1) ** .8 * .8; mi2 = np.where(keep, mi, len(o.data.materials) - 1); o.data.polygons.foreach_set('material_index', mi2.astype('i')); o.data.update()
        d = Vector((math.sin(a), -math.cos(a), .15)); p = Vector((x, y, z)); cam.data.clip_start = .01; cam.data.clip_end = 1.25; cam.location = p + d * .62; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{OUT}/card-{i}.png'; bpy.ops.render.render(write_still=True)
if MODE == 'scans':
    bpy.ops.wm.open_mainfile(filepath=f'{OUT}/trees.blend'); sc = bpy.context.scene; col = sc.collection; vl = bpy.context.view_layer
    def take(src, names, tris, mat, s=1.0, sink=0.0, ao=True):
        for o in load(src):
            k = o.name.split('.')[0]
            if k not in names: bpy.data.objects.remove(o); continue
            foot(o, s, sink); modify(o, 'TRIANGULATE'); n = tris if isinstance(tris, int) else tris[names[k]]
            if len(o.data.polygons) > n: modify(o, 'DECIMATE', ratio=n / len(o.data.polygons))
            o.name = o.data.name = names[k]; [o.data.uv_layers.remove(o.data.uv_layers[l]) for l in [l.name for l in o.data.uv_layers][1:]]; o.data.uv_layers[0].name = 'UVMap'; [o.data.color_attributes.remove(c) for c in o.data.color_attributes[:]]
            if ao: shade(o, reach=.8)
            o.data.shade_smooth(); o.data.materials.clear(); o.data.materials.append(paint(mat)); print(o.name, len(o.data.polygons), flush=True)
    take('fern_02', {f'fern_02_{a}': f'fern{i}' for i, a in enumerate('abcd')}, 2400, 'fern')
    take('shrub_02', {f'shrub_02_{a}': f'weed{i}' for i, a in enumerate('abd')}, 1900, 'weed', 1.0, 0, True)
    take('rock_moss_set_02', {'rock_moss_set_02_rock12': 'rock0', 'rock_moss_set_02_rock11': 'rock1', 'rock_moss_set_02_rock13': 'rock2', 'rock_moss_set_02_rock10': 'rock3'}, 520, 'rock', 1, .15)
    take('tree_stump_01', {'tree_stump_01': 'stump'}, 5000, 'stump', 1, .06)
    take('dead_tree_trunk_02', {'dead_tree_trunk_02': 'trunk'}, 5000, 'trunk', 1, .12)
    take('dry_branches_medium_01', {f'dry_branches_medium_01_{a}': f'branch{i}' for i, a in enumerate('abc')}, 320, 'branch')
    export(f'{OUT}/kit-raw.glb')
if MODE == 'pack':
    from PIL import Image
    PUB = sys.argv[4]; os.makedirs(PUB, exist_ok=True)
    def pic(src, *keys): return next(p for k in keys for p in sorted(glob.glob(f'{SRC}/{src}/textures/*') + glob.glob(f'{SRC}/{src}/*.jpg')) if k in os.path.basename(p))
    def rgb(p, n): return Image.open(p).convert('RGB').resize((n, n), Image.LANCZOS)
    # Colour with height (or cut-out) in alpha; two slopes of the normal with roughness in blue.
    for name, src, n, alpha in (('litter', 'forest_leaves_03', 1024, 'disp'), ('leaves', 'leaves_forest_ground', 1024, 'disp'), ('mud', 'mud_forest', 1024, 'disp'), ('moss', 'Moss002', 512, 'Displacement'), ('fern', 'fern_02', 1024, None), ('weed', 'shrub_02', 1024, None), ('rock', 'rock_moss_set_02', 1024, None), ('stump', 'tree_stump_01', 1024, None), ('trunk', 'dead_tree_trunk_02', 1024, None), ('branch', 'dry_branches_medium_01', 512, None)):
        c = rgb(pic(src, '_diff', 'Color'), n)
        if alpha:
            c.putalpha(Image.fromarray((np.asarray(Image.open(pic(src, alpha)), 'f') / (257 if Image.open(pic(src, alpha)).mode.startswith('I') else 1)).clip(0, 255).astype('u1') if Image.open(pic(src, alpha)).mode in ('L', 'I', 'I;16') else np.asarray(Image.open(pic(src, alpha)).convert('L'))).resize((n, n), Image.LANCZOS))
        c.save(f'{PUB}/{name}-c.webp', quality=84, method=5, alpha_quality=80)
        q = np.asarray(rgb(pic(src, '_nor', 'NormalGL'), n)).copy(); r = pic(src, '_arm', '_rough', 'Roughness'); q[..., 2] = np.asarray(rgb(r, n))[..., 1]; Image.fromarray(q).save(f'{PUB}/{name}-n.webp', quality=86, method=5)
    sheet = Image.new('RGBA', (1024, 1024))
    for i in range(4): sheet.paste(Image.open(f'{OUT}/card-{i}.png').resize((512, 512), Image.LANCZOS), (i % 2 * 512, i // 2 * 512))
    a = np.asarray(sheet).copy(); m = a[..., 3] > 128; a[~m, :3] = a[m][:, :3].mean(0); Image.fromarray(a).save(f'{PUB}/crown-c.webp', quality=84, method=5, exact=True)
    print(sum(os.path.getsize(f) for f in glob.glob(PUB + '/*')) / 1e6, 'MB')
