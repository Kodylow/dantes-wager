"""python3 tools/assets/nimrod.py <sources dir> <out.glb>
Nimrod, king of Akkad (Genesis 10-11, Inferno 31): sun-baked clay over a tower of burnt brick and pitch. His body is a sculpted man, his face the winged lion that stood at the throne door of Nimrud, the city that keeps his name.
Modelled 1.8 m tall; the game makes him sixty. Skin, brick, hand, horn, strap and crown are meshes of their own. TEXCOORD_1 = (wound / 16, how deep in the wound), so that a shader can open each wound with one number; in the brick it is (wound / 16, heat)."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bodies import *
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Q
from mathutils.bvhtree import BVHTree
V = lambda *a: np.array(a, float); unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
J = sides({k: tuple(v) for k, v in MAN.items()})
for s in ('Left', 'Right'):
    for f in FINGERS: a, b = V(*J[s + f + '1']), V(*J[s + f + '2']); J[s + f + '3'] = tuple(b + (b - a) * .72)
HEAD = .092; AT = V(0, -.05, 1.632)   # the scan's own measures to ours
def mesh(name, co, faces, uv=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(c) for c in co], [], [tuple(int(i) for i in f) for f in faces]); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); [setattr(p, 'use_smooth', True) for p in me.polygons]
    if uv is not None:
        l = me.uv_layers.new()
        for x in me.loops: l.data[x.index].uv = uv[x.vertex_index]
    return o
def pts(o): a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3).astype(float)
def put(o, p): o.data.vertices.foreach_set('co', np.asarray(p, np.float32).ravel()); o.data.update()
def only(o, keep):
    """Keeps the vertices for which keep(points) is true."""
    k = keep(pts(o)); b = bmesh.new(); b.from_mesh(o.data); b.verts.ensure_lookup_table(); bmesh.ops.delete(b, geom=[b.verts[i] for i in np.where(~k)[0]], context='VERTS'); b.to_mesh(o.data); b.free(); return o
def cut(o, at, no):
    """Slices clean through; what lies on the side `no` points to goes."""
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=at, plane_no=no, clear_outer=True, dist=1e-6); b.to_mesh(o.data); b.free(); return o
def copy(o): c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); return c
def size(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def tube(path, rad, n=24, twist=0):
    """A horn: a circle drawn along a curve."""
    path = np.asarray(path, float); T = unit(np.gradient(path, axis=0)); u = unit(np.cross(T[0], V(0, 1, .2))); co, uv = [], []
    for i, p in enumerate(path):
        u = unit(u - T[i] * (u @ T[i])); w = np.cross(T[i], u)
        for k in range(n + 1): a = k / n * 2 * np.pi; co.append(p + (u * np.cos(a) + w * np.sin(a)) * rad[i]); uv.append((k / n, i / (len(path) - 1)))
    m = n + 1; return mesh('tube', co, [(i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k) for i in range(len(path) - 1) for k in range(n)], uv)
# ---- the wounds: (number, kind, places). Depth is 1 at the heart of a wound and 0 at its lip.
wrist = {s: unit(V(*J[s + 'Hand']) - V(*J[s + 'ForeArm'])) for s in ('Left', 'Right')}
PALM = (V(*J['LeftHand']) + V(*J['LeftMiddle1'])) / 2; fore = V(*J['LeftForeArm']), V(*J['LeftHand'])
def arm(P):
    """Along the left forearm, 0 to 1, and round it: 0 is the side that faces the body."""
    a, z = fore; d = z - a; t = (P - a) @ d / (d @ d); c = a + np.clip(t, 0, 1)[:, None] * d; r = P - c; x = unit(V(-1, -.35, 0) - unit(d) * (V(-1, -.35, 0) @ unit(d))); y = np.cross(unit(d), x); return t, np.arctan2(r @ y, r @ x), np.linalg.norm(r, axis=1)
def wounds(P, head=False, grow=1.):
    W, D = np.zeros(len(P)), np.zeros(len(P)); wob = 1 / grow if grow > 1 else 1 + .16 * np.sin(P[:, 0] * 190 + P[:, 2] * 150) * np.sin(P[:, 1] * 170 - P[:, 2] * 120)
    def ball(i, c, r):
        d = np.clip(1 - np.linalg.norm((P - c) / r, axis=1) * wob, 0, 1); k = d > D; W[k] = i; D[k] = d[k]
    if head: ball(9, V(.062, -.075, 1.585), V(.05, .07, .075)); return W, D
    t, a, r = arm(P); near = r < .09
    for i, mid in ((3, -.75), (4, .75)): d = np.clip(np.minimum(1 - np.abs(a - mid) / .62 * wob, np.minimum(t - .08, .84 - t) / .12), 0, 1) * near; k = d > D; W[k] = i; D[k] = d[k]
    ball(1, PALM, V(.03, .06, .034)); ball(2, V(*J['LeftHand']), V(.05, .05, .036)); ball(5, V(*J['RightHand']), V(.05, .05, .04)); ball(6, V(-.225, .02, 1.42), V(.085, .1, .1)); ball(7, V(0, -.13, 1.31), V(.1, .09, .1)); ball(8, V(0, -.05, 1.47), V(.06, .07, .05)); return W, D
# ---- the brick: courses level in the trunk, and ringed about each arm
AXES = [(V(0, 0, 0), V(0, 0, 1), V(1, 0, 0), None)] + [(V(*J[s + a]), unit(V(*J[s + b]) - V(*J[s + a])), None, .1) for s in ('Left', 'Right') for a, b in (('ForeArm', 'Hand'), ('Hand', 'Middle1'))]
def bricks(P, tall=.0125, long=.031):
    """For each point: how far its brick stands out, whether it is pitch, whether the brick is gone and fire shows, and the brick's own number."""
    side = np.where(P[:, 0] > 0, 1, 2); arms = (np.abs(P[:, 0]) > .3); u, v = P[:, 2].copy(), np.arctan2(P[:, 0], -P[:, 1]) * .13
    for i, s in enumerate(('Left', 'Right')):
        for a, b in (('ForeArm', 'Hand'), ('Hand', 'Middle1')):
            A, d = V(*J[s + a]), unit(V(*J[s + b]) - V(*J[s + a])); t = (P - A) @ d; k = arms & (side == i + 1) & ((t > 0) if a == 'Hand' else (((P - V(*J[s + 'Hand'])) @ d) <= 0)); x = unit(np.cross(d, V(0, 1, 0))); y = np.cross(d, x); q = P - A - t[:, None] * d; u[k] = t[k]; v[k] = np.arctan2(q[k] @ y, q[k] @ x) * .042
    c = np.floor(u / tall); fu = u / tall - c; w = v / long + (c % 2) * .5; b = np.floor(w); fw = w - b; h = np.sin(c * 127.1 + b * 311.7 + side * 9) * 43758.5; h = h - np.floor(h); g = h * 13.7 % 1
    e = np.minimum(np.minimum(fu, 1 - fu) * tall, np.minimum(fw, 1 - fw) * long); up = np.clip((e - .0009) / .0011, 0, 1); gone = g < .13; return up, gone & (up > .2), h, e
def ragged(P, seed=1):
    r = np.random.default_rng(seed); K = r.standard_normal((6, 3)) * 90; f = r.random(6) * 6; return np.mean([np.sin(P @ k + a) for k, a in zip(K, f)], 0)
def lay(P, N, deep):
    """Puts the bricks where the flesh was."""
    up, gone, h, _ = bricks(P); return P + N * (-deep + (up * .0028 + (h - .5) * .0022 * up - gone * .009 + ragged(P) * .0006))[:, None], gone, up
def clay(low, P, k, ao, size_, seed=2, cracks=True):
    """Mud dried in the sun: cracked in plates, dusty on top, dark and damp in the hollows."""
    a, b, c = grain(P, seed, (.12, 1), (.04, .6)), grain(P, seed + 1, (.03, 1), (.010, .6)), grain(P, seed + 2, (.006, 1), (.0025, .8)); up = bake(low, [max(v.normal.z, 0) for v in low.data.vertices])
    H = c * .10 + b * .10; F = P.reshape(-1, 3); r = np.random.default_rng(seed); crack = np.zeros(P.shape[:2])
    for cell, w, deep in ((.05, .0016, 1), (.017, .0009, .55)) if cracks else ():
        n = 90000 if cell > .03 else 260000; lo, hi = F.min(0), F.max(0); on = F[r.integers(0, len(F), int(min(n, 4 * 3.2 / cell ** 2)))]; on = on + r.standard_normal(on.shape) * cell * .15; keep = []; seen = set()
        for p in on:
            q = tuple(np.floor(p / cell).astype(int))
            if q not in seen: seen.add(q); keep.append(p)
        d, _ = cKDTree(np.array(keep)).query(F + np.stack([b.ravel(), c.ravel(), b.ravel()], 1) * cell * .06, k=2, workers=-1); x = np.exp(-((d[:, 1] - d[:, 0]) / w) ** 2).reshape(P.shape[:2]); crack = np.maximum(crack, x * deep * np.clip(.75 + a * .4, .1, 1))
    H = H - crack * 1.1; hollow = np.clip(1 - ao, 0, 1) ** .8; k = soft(k, 5 * size_ / 1024); k = (k - np.median(k)) / max(k.std(), 1e-6)
    col = V(.47, .285, .175) * (1 + a[..., None] * .12 + c[..., None] * .05); pale = np.clip(up * .8 + a * .2 + b * .1 - .15, 0, 1)[..., None] * .55; col = col * (1 - pale) + V(.62, .47, .33) * pale; wet = np.clip(hollow * 1.2 + b * .12 - .1, 0, .9)[..., None]; col = col * (1 - wet) + V(.13, .07, .045) * wet; col = col * (1 + np.clip(k, -2, 2) * .10)[..., None] * (1 - crack * .85)[..., None]
    return np.dstack([np.clip(col, 0, 1), np.ones(P.shape[:2])]).astype(np.float32), np.clip(.82 + b * .05 - wet[..., 0] * .12, .4, 1).astype(np.float32), H
def rough(n, H, much=.35):
    gy, gx = np.gradient(H * TILE / 1024 * 1.); n = n * 2 - 1; n[..., 0] -= gx * much; n[..., 1] += gy * much; return (n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5).astype(np.float32)
def carved(high, low, dist=.008):
    """The scan is smooth where the stone is not: its finest carving is only in the photographs. What is darker than its surroundings was cut deeper."""
    S = bpy.context.scene; im = bpy.data.images.new('carved', TILE, TILE, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; m = bpy.data.materials.new('low'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t; low.data.materials.clear(); low.data.materials.append(m)
    for h in high.data.materials:
        if not h: continue
        n = h.node_tree; p = next((x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'), None); e = n.nodes.new('ShaderNodeEmission'); g = next(x for x in n.nodes if x.type == 'OUTPUT_MATERIAL'); e.inputs[0].default_value = (.3, .3, .3, 1)
        if p and p.inputs['Base Color'].links: n.links.new(p.inputs['Base Color'].links[0].from_socket, e.inputs[0])
        n.links.new(e.outputs[0], g.inputs[0])
    S.render.engine = 'CYCLES'; S.cycles.samples = 2; [setattr(o, 'hide_render', o not in (high, low)) for o in S.objects]; bpy.ops.object.select_all(action='DESELECT'); high.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active = low; bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=dist, max_ray_distance=dist * 2, margin=8)
    a = np.empty(TILE * TILE * 4, np.float32); im.pixels.foreach_get(a); l = np.log(a.reshape(TILE, TILE, 4)[::-1, :, :3].mean(-1).clip(.004, 1)); from scipy.ndimage import gaussian_filter as G; f = TILE / 1024; on = (l > -5.4).astype(float); wide = G(l * on, 16 * f) / np.maximum(G(on, 16 * f), 1e-3); d = G((l - wide) * on, .6 * f); return np.clip(d / max(d[on > 0].std(), 1e-6), -2.5, 2.5)
def paint(high, low, seed=2, kind='NORMAL', dist=.02, photo=False):
    cut_ = carved(high, low) if photo else 0
    n = bake_from(high, low, TILE, kind, dist); k = bake_from(high, low, TILE, 'EMIT', dist)[..., 0]; ao = bake_from(high, low, TILE, 'AO', .03)[..., 0]; P = bake_from(high, low, TILE, 'POS', dist) - 4; col, r, H = clay(low, P, k, ao, TILE, seed)
    if photo:   # the beard as the masons cut it: bands of snail curls between bands of plait
        x, y, z = P[..., 0], P[..., 1], P[..., 2]; on = np.clip((1.578 - z) / .012, 0, 1) * (y < -.082) * (np.abs(x) < .085); v = (1.578 - z) / .0088; row = np.floor(v); fv = (v - row) * 2 - 1; u = x / .0098 + (row % 2) * .5; fu = (u - np.floor(u)) * 2 - 1; d = np.hypot(fu, fv); snail = np.clip(1.15 - d, 0, 1) ** .5 + .35 * np.cos(np.arctan2(fv, fu) - d * 7) * (d < .85); plait = .6 + .4 * np.sin(x / .0031 * 2 + np.sin(v * 3.14159) * 1.6); band = ((row % 6) >= 4)[()]; bd = np.where(band, plait * np.clip(1.2 - np.abs(fv) ** 3, 0, 1), snail) * on; H = H * (1 - on * .55) + bd * 1.5 * on; col[..., :3] *= (1 - on * .55 * np.clip(.75 - bd, 0, 1))[..., None]; cut_ = cut_ * (1 - on * .6)
    if photo: H = H * .7 + cut_ * .55; col[..., :3] = np.clip(col[..., :3] * (1 + cut_ * .30)[..., None], 0, 1)
    return col, r, np.zeros((TILE, TILE), np.float32), rough(n, H)
def thin(o, tris, weigh=None):
    m = o.modifiers.new('t', 'DECIMATE'); m.ratio = tris / size(o)
    if weigh is not None:
        g = o.vertex_groups.new(name='w'); w = weigh(pts(o))
        for lv in range(11): g.add([int(i) for i in np.where(np.round(w * 10) == lv)[0]], lv / 10, 'REPLACE')
        m.vertex_group = 'w'; m.vertex_group_factor = 3; m.invert_vertex_group = os.environ.get('INV', '1') == '1'
    settle(o); o.vertex_groups.clear(); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; return o
def lamassu(src):
    ms = [o for o in load(f'{src}/fb3d8912.glb') if o.type == 'MESH']; R = Q.from_euler('ZXY', [-1.2793599485213267, .14153272644949144, .05929523868258607]).as_matrix(); R = Q.from_euler('z', .5).as_matrix() @ R; M = np.eye(4); M[:3, :3] = R * HEAD; M[:3, 3] = AT - R @ V(.3, 3.8, 15.3) * HEAD + V(.23, 0, 0) * HEAD
    for o in ms: freeze(o, mathutils.Matrix(M))
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in ms]; bpy.context.view_layer.objects.active = ms[0]; bpy.ops.object.join(); o = ms[0]; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-6); b.to_mesh(o.data); b.free(); return o
def join(obs, name):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); obs[0].name = name; return obs[0]
MID = .012; LIPS = 1.606
def head(src):
    """The guardian's face and beard; behind it the front of its crown turned about, for the scan has no back; and rows of curls to the shoulders."""
    a = lamassu(src); r = lambda p: np.hypot(p[:, 0], p[:, 1] - MID); crown = only(copy(a), lambda p: (p[:, 2] > 1.742) & (p[:, 1] < MID + .012) & (r(p) < .21) & (np.abs(p[:, 0]) < .15) & (p[:, 2] < 1.95)); face = only(a, lambda p: (p[:, 1] < MID - .01) & (p[:, 2] < 1.752) & (p[:, 2] > 1.32) & (np.abs(p[:, 0]) < np.where(p[:, 2] > 1.6, .11, .078)) & (p[:, 1] < np.where(p[:, 2] < 1.56, -.082, 9)))
    for o in (crown, face):   # crumbs of the wall behind
        v, lab = islands(o); big = np.bincount(lab).argmax(); only(o, lambda p: lab == big)
    back = copy(crown); back.data.transform(mathutils.Matrix.Translation((0, 2 * MID, 0)) @ mathutils.Matrix.Diagonal((1, -1, 1, 1))); back.data.flip_normals()
    nu, nv = 220, 170; co, uv = [], []; A = np.arange(nu + 1) / nu * 2 * np.pi
    for j in range(nv):
        t = (j - 20) / (nv - 21); z = 1.765 - t * .315; w = .098 + .012 * np.sin(t * np.pi) + .035 * np.clip(t - .55, 0, 1) ** 1.3; row = t * 17; lob = (1 - np.abs((row % 1) * 2 - 1) ** 2.4); curl = np.abs(np.sin(A * 15 + (int(row) % 2) * np.pi / 2)) ** .6
        R = w + lob * curl * .0085; tuck = np.clip((np.cos(A) - .35) / .5, 0, 1); R = R * (1 - tuck * .08)   # the face stands in front of it
        if j < 20: z = 1.765 + (20 - j) * .0085; R = np.full(nu + 1, .124 - (20 - j) * .0008)   # and it fills the cap, behind the cracks
        for i in range(nu + 1): co.append((np.sin(A[i]) * R[i] * 1.04, MID + .012 - np.cos(A[i]) * R[i] * .93, z)); uv.append((i / nu, t))
    m = nu + 1; hair = mesh('hair', co, [(j * m + i, (j + 1) * m + i, (j + 1) * m + i + 1, j * m + i + 1) for j in range(nv - 1) for i in range(nu)], uv); jaw = cut(copy(face), (0, 0, LIPS), (0, 0, 1)); cut(face, (0, 0, LIPS), (0, 0, -1)); return dict(face=face, jaw=jaw, crown=crown, back=back, hair=hair)
def crown():
    """The cap goes on up to a point, as on the stele of Naram-Sin, with a bull's horns."""
    nu, nv = 96, 60; co, uv = [], []; prof = np.array([(1.90, .118), (1.945, .106), (1.955, .112), (1.965, .100), (2.03, .078), (2.04, .084), (2.05, .072), (2.11, .048), (2.12, .053), (2.13, .040), (2.18, .016), (2.195, .020), (2.21, .0165), (2.225, .001)]); s = np.linspace(0, len(prof) - 1, nv)
    for j in range(nv):
        z, r = [np.interp(s[j], np.arange(len(prof)), prof[:, c]) for c in (0, 1)]
        for i in range(nu + 1): a = i / nu * 2 * np.pi; q = r * (1 + .02 * np.cos(a * 16)); co.append((np.sin(a) * q, MID - np.cos(a) * q, z)); uv.append((i / nu * .5, j / (nv - 1)))
    m = nu + 1; obs = [mesh('cone', co, [(j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i) for j in range(nv - 1) for i in range(nu)], uv)]
    from scipy.interpolate import PchipInterpolator
    for sx in (1, -1):
        K = V((.06, -.03, 1.80), (.15, -.045, 1.80), (.225, -.07, 1.835), (.262, -.10, 1.915), (.245, -.13, 2.005), (.20, -.145, 2.075)) * V(sx, 1, 1); t = np.linspace(0, 1, 44); P = PchipInterpolator(np.linspace(0, 1, 6), K)(t); rad = .036 * (1 - t ** 1.7) ** .8 * (1 + .035 * np.sin(t * 95) * (1 - t)) + .0008; h = tube(P, rad, 20); l = h.data.uv_layers[0].data
        for x in l: x.uv = (.5 + x.uv[0] * .5, x.uv[1])
        if sx < 0: h.data.flip_normals()
        obs.append(h)
    return join(obs, 'crown')
def strap(body):
    """From the left shoulder over the breast to the right hip and round the back; the horn hangs on it."""
    dg = bpy.context.evaluated_depsgraph_get(); T = BVHTree.FromObject(body, dg); a, z = V(.135, .02, 1.46), V(-.165, .0, 1.06); c = (a + z) / 2; x = unit(a - z); y = V(0, 1, 0); n = np.cross(x, y); th = np.arange(241) / 240 * 2 * np.pi; W = []
    for off in (-.021, .021):
        row = []
        for q in th:
            d = x * np.cos(q) - y * np.sin(q); o = c + n * off; hit = T.ray_cast(mathutils.Vector(o + d * .6), mathutils.Vector(-d), .6)[3]; row.append(.6 - (hit or .45))
        row = np.array(row); row = np.minimum(row, .30); k = np.hanning(27); k /= k.sum(); big = np.maximum.reduce([np.roll(row[:-1], i) for i in range(-7, 8)]); W.append(np.convolve(np.r_[big[-40:], big, big[:40]], k, 'same')[40:-40])
    co, uv = [], []; prof = [(-1, 0), (-1, 1), (-.8, 1.25), (0, 1.3), (.8, 1.25), (1, 1), (1, 0)]
    for i, q in enumerate(th):
        d = x * np.cos(q) - y * np.sin(q)
        for k, (s, h) in enumerate(prof): r = W[0][i % 240] * (1 - s) / 2 + W[1][i % 240] * (1 + s) / 2; co.append(c + n * s * .021 + d * (r + .001 + h * .0055)); uv.append((k / 6, i / 240 * 6 % 1.00001 if i % 40 or not i else 1))
    m = len(prof); return mesh('strap', co, [(i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k) for i in range(240) for k in range(m - 1)], uv), W, (c, x, y, n, th)
def horn(src, fit):
    """A real hunting horn, laid along the strap on his breast, the mouthpiece towards his shoulder."""
    ms = [o for o in load(f'{src}/fbec40f2.glb') if o.type == 'MESH']; [freeze(o, mat(1)) for o in ms]; o = join(ms, 'horn'); K = V((24.6, -.1, 3.9), (22.6, -.1, 3.8), (14.6, .6, 3.6), (5.3, 2.3, 3.5), (-1.3, 2.3, 3.2), (-9.3, -.3, 2.8), (-17.3, -4.3, 2.4), (-22, -7, 2.0), (-24, -8, 1.8))[::-1]
    only(o, lambda p: (np.abs(p[:, 0] - np.interp(p[:, 2], K[:, 0], K[:, 1])) < np.interp(p[:, 2], K[:, 0], K[:, 2]) * 1.02) & (p[:, 2] > -23.5)); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.004); b.to_mesh(o.data); b.free(); v, lab = islands(o); big = np.bincount(lab).argmax(); only(o, lambda p: lab == big); p = pts(o); c0 = p.mean(0); L = unit(V(-7.5, 0, -46)); flat = unit(np.cross(V(0, 1, 0), L)); q = p - c0
    W, (c, x, y, n, th) = fit; k = 60; at = c - y * (W[0][k] + W[1][k]) / 2; s = .0088; put(o, at + V(-.035, -.036, -.04) + ((q @ L)[:, None] * x + (q @ flat)[:, None] * -n * 1 + (q[:, 1:2]) * V(0, 1, 0)) * s); m = np.array([x, -n, V(0, 1, 0)]) @ np.array([L, flat, V(0, 1, 0)]).T
    if np.linalg.det(np.array([L, flat, V(0, 1, 0)])) * np.linalg.det(np.array([x, -n, V(0, 1, 0)])) < 0: o.data.flip_normals()
    return o, at
def split(o, mask):
    """Two objects out of one, face by face."""
    c = copy(o); 
    for q, m in ((o, mask), (c, ~mask)): b = bmesh.new(); b.from_mesh(q.data); b.faces.ensure_lookup_table(); bmesh.ops.delete(b, geom=[b.faces[i] for i in np.where(~m)[0]], context='FACES'); b.to_mesh(q.data); b.free()
    return o, c
def tag(o, ev):
    for i in (0, 1): a = o.data.attributes.new(f'e{i}', 'FLOAT', 'POINT'); a.data.foreach_set('value', ev[:, i].astype(np.float32))
def tagged(o): return np.stack([(lambda x: (o.data.attributes[f'e{i}'].data.foreach_get('value', x), x)[1])(np.empty(len(o.data.vertices), np.float32)) for i in (0, 1)], 1)
def centres(o): a = np.empty(len(o.data.polygons) * 3, np.float32); o.data.polygons.foreach_get('center', a); return a.reshape(-1, 3)
def normals(o): a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('normal', a); return a.reshape(-1, 3).astype(float)
def stump(at, no, rx, ry, wound):
    """What shows when the hand is off: a round of brick, with the fire in the middle."""
    nr, nu = 14, 56; d = unit(no); x = unit(np.cross(d, V(0, 1, 0))); y = np.cross(d, x); co, F = [], []
    for j in range(nr):
        for i in range(nu): r = 1 - j / (nr - .5); a = i / nu * 2 * np.pi; co.append(at + x * np.cos(a) * r * rx + y * np.sin(a) * r * ry)
    F = [(j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i) for j in range(nr - 1) for i in range(nu)] + [tuple((nr - 1) * nu + i for i in range(nu))]; P = np.array(co); up, gone, h, _ = bricks(np.stack([(P - at) @ x + 9, (P - at) @ y * 0, (P - at) @ y], 1) * V(0, 0, 1) + V(1, 0, 0) * ((P - at) @ x)[:, None] * .24 + V(0, -.13, 0)); P = P + d * ((up - .5) * .003 + (h - .5) * .008 - gone * .012 - .002)[:, None]; o = mesh('stump', P, F); return o, np.stack([np.full(len(P), wound / 16), np.maximum(gone * 1., np.clip(1 - np.linalg.norm((P - at) / V(rx, ry, rx).max(), axis=1) * 2, 0, 1))], 1)
def build(src, out):
    bpy.ops.wm.read_factory_settings(use_empty=True); full = man(src); b = Body(); names = list(NAMES); parent = dict(PARENT); extra = {}
    def bone(n, p, at): names.append(n); parent[n] = p; extra[n] = (p, tuple(at))
    bone('Jaw', 'Head', (0, .0, 1.625)); bone('Beard_0', 'Jaw', (0, -.115, 1.545)); bone('Beard_1', 'Beard_0', (0, -.12, 1.47)); bone('Beard_2', 'Beard_1', (0, -.12, 1.40)); [bone(s + f + '3', s + f + '2', J[s + f + '3']) for s in ('Left', 'Right') for f in FINGERS]
    # bones
    rough_ = thin(copy(full), 9000); bm = bmesh.new(); bm.from_mesh(rough_.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); bm.to_mesh(rough_.data); bm.free(); base = {k: v for k, v in J.items() if not k.endswith('3')}; heat(rough_, armature(base)); bw = weights(rough_, rough_.data, names); bv = pts(rough_); ok = bw.sum(1) > .01; print('unweighted', int((~ok).sum())); bv, bw = bv[ok], bw[ok]; at = names.index
    def flesh(P, k=8):
        w = nearest(bv, None, bw, P, k, .012); w = np.pad(w, ((0, 0), (0, len(names) - w.shape[1])))
        for s in ('Left', 'Right'):
            for f in FINGERS: a, z = V(*J[s + f + '2']), V(*J[s + f + '3']); t = np.clip(((P - z) @ unit(z - a)) / .012 + .5, 0, 1); i, j = at(s + f + '2'), at(s + f + '3'); w[:, j] = w[:, i] * t; w[:, i] *= 1 - t
        return w
    def rigid(P, *g):
        w = np.zeros((len(P), len(names)), np.float32)
        for n, x in g: w[:, at(n)] += x
        return w
    W = []
    def part(o, tile, m, w, uv1):
        w = np.pad(w, ((0, 0), (0, len(names) - w.shape[1]))); o.data.materials.clear(); b.add(o, tile); b.parts[-1].update(mesh=m, uv1=uv1); W.append(w)
    # the pieces, fine
    strap_, *fit = strap(full); horn_, hat = horn(src, fit); bone('Horn_0', 'Chest', hat + V(.1, 0, .1)); bone('Horn_1', 'Horn_0', hat); W_ = lambda P: np.pad(flesh(P), ((0, 0), (0, 0)))
    H = head(src); top = cut(cut(full, (0, 0, 1.56), (0, 0, 1)), (0, 0, .93), (0, 0, -1)); wr = V(*J['RightHand']); wd = wrist['Right']; hand_ = cut(copy(top), wr, -wd); far = np.linalg.norm(pts(hand_) - wr, axis=1) < .25; only(hand_, lambda p: far)
    side = np.array([((p - wr) @ wd > 0) and np.linalg.norm(p - wr) < .25 for p in pts(top)]); bm = bmesh.new(); bm.from_mesh(top.data); bm.verts.ensure_lookup_table(); near = [v for v in bm.verts if np.linalg.norm(V(*v.co) - wr) < .25]; e = {x for v in near for x in v.link_edges}; f = {x for v in near for x in v.link_faces}; bmesh.ops.bisect_plane(bm, geom=near + list(e) + list(f), plane_co=wr, plane_no=wd, clear_outer=True, dist=1e-6); bm.to_mesh(top.data); bm.free()
    # brick under every wound
    P = pts(top); N = normals(top); w, d = wounds(P, grow=1.22); keep = d > 0; br = copy(top); P2, gone, _ = lay(P, N, .0065); put(br, P2); only(br, lambda p: keep); heat_ = np.stack([w[keep] / 16, gone[keep] * 1.], 1); ew = heat_
    P = pts(hand_); N = normals(hand_); w, d = wounds(P, grow=1.22); keep = d > 0; bh = copy(hand_); P2, gone, _ = lay(P, N, .0065); put(bh, P2); only(bh, lambda p: keep); eh = np.stack([w[keep] / 16, gone[keep] * 1.], 1)
    P = pts(H['face']); N = normals(H['face']); fw, fd = wounds(P, True, 1.22); keep = fd > 0; bf = copy(H['face']); P2, gone, _ = lay(P, N, .0065); put(bf, P2); only(bf, lambda p: keep); ef = np.stack([fw[keep] / 16, gone[keep] * 1.], 1)
    P = pts(H['jaw']); N = normals(H['jaw']); fw, fd = wounds(P, True, 1.22); keep = fd > 0; bj = copy(H['jaw']); P2, gone, _ = lay(P, N, .0065); put(bj, P2); only(bj, lambda p: keep); ej = np.stack([fw[keep] / 16, gone[keep] * 1.], 1)
    s1, e1 = stump(wr, wd, .030, .024, 5); s2, e2 = stump(wr, -wd, .030, .024, 5)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=30, radius=1); kiln = bpy.data.meshes.new('kiln'); bm.to_mesh(kiln); bm.free(); kiln = bpy.data.objects.new('kiln', kiln); bpy.context.scene.collection.objects.link(kiln); p = pts(kiln); up, gone, h, _ = bricks(p * V(.05, .05, .045) + V(0, -.03, 1.6)); put(kiln, p * V(.052, .05, .046) * (1 + (gone * .12 - up * .05))[:, None] + V(0, -.035, 1.602)); kiln.data.flip_normals(); ek = np.stack([np.zeros(len(p)), np.clip(p[:, 1] * 1.2 + .3, 0, 1)], 1)
    # skin
    hi = join([copy(top), copy(hand_)], 'skinhigh'); HQ = TILE; fine = lambda p: np.clip(1.05 - np.minimum(np.linalg.norm(p - PALM, axis=1), np.linalg.norm(p - PALM * V(-1, 1, 1), axis=1)) * 1.6, .12, 1) * np.clip((p[:, 2] - .7) / .25 * (np.abs(p[:, 0]) < .3) + (np.abs(p[:, 0]) >= .3), .02, 1); a = thin(top, 54000, fine); c = thin(hand_, 14000); print('hand share', (np.abs(pts(a)[:, 0]) > .4).mean().round(2)); n = len(a.data.polygons); low = join([a, c], 'skin'); unwrap(low); t = b.tile(*paint(hi, low)); bpy.data.objects.remove(hi); a, c = split(low, np.arange(len(low.data.polygons)) < n)
    for o, m in ((a, 'skin'), (c, 'hand')): p = pts(o); w, d = wounds(p); part(o, t, m, flesh(p), np.stack([w / 16, d], 1))
    # head
    hi = join([copy(H[k]) for k in ('face', 'jaw', 'crown', 'back', 'hair')], 'headhigh'); [thin(H[k], min(n, size(H[k]))) for k, n in (('hair', 12000), ('crown', 9000), ('back', 5000))]; print('head', {k: size(o) for k, o in H.items()}); lows = [H[k] for k in ('face', 'jaw', 'crown', 'back', 'hair')]; cnt = np.cumsum([len(o.data.polygons) for o in lows]); low = join(lows, 'head'); low.data.uv_layers.active_index = 0; [setattr(p, 'use_smooth', True) for p in low.data.polygons]; unwrap(low); t = b.tile(*paint(hi, low, 7, photo=True)); bpy.data.objects.remove(hi); q = np.searchsorted(cnt, np.arange(cnt[-1]), 'right'); rest = low
    for i in range(5):
        me, rest = split(rest, q == i) if i < 4 else (rest, None); q = q[q != i]; p = pts(me); z = p[:, 2]; w, d = wounds(p, True) if i < 2 else (p[:, 0] * 0, p[:, 0] * 0)
        if i == 1: k = [1.545, 1.47, 1.40]; g = [np.clip((z - 1.53) / .03, 0, 1)]; u = np.clip((1.545 - z) / .073, 0, 2); g += [(1 - g[0]) * np.clip(1 - np.abs(u - j), 0, 1) for j in range(3)]; ww = rigid(p, *zip(('Jaw', 'Beard_0', 'Beard_1', 'Beard_2'), g))
        elif i == 4: h = np.clip((z - 1.47) / .1, 0, 1); ww = rigid(p, ('Head', h)); ww += flesh(p, 16) * (1 - h)[:, None] * 1.
        else: ww = rigid(p, ('Head', 1))
        part(me, t, 'skin', ww, np.stack([w / 16, d], 1))
    if os.environ.get('HEAD'): write(out, b, {k: v for k, v in J.items() if not k.endswith('3')}, W, names, parent, extra, {'who': 'nimrod'}); return
    # brick paint
    obs = [(br, 'brick', ew, 0), (bf, 'brick', ef, 1), (bj, 'brick', ej, 2), (s1, 'brick', e1, 0), (kiln, 'brick', ek, 1), (bh, 'hand', eh, 0), (s2, 'hand', e2, 0)]; [tag(o, ev) for o, _, ev, _ in obs]; thin(br, 22000); cnt = np.cumsum([len(o.data.polygons) for o, *_ in obs]); print('brick', [size(o) for o, *_ in obs]); low = join([o for o, *_ in obs], 'brick'); unwrap(low); hi = copy(low); P = bake_from(hi, low, TILE, 'POS', .002) - 4; ao = bake_from(hi, low, TILE, 'AO', .004)[..., 0]; bpy.data.objects.remove(hi); F = P.reshape(-1, 3); up, gone, h, e = [x.reshape(TILE, TILE) for x in bricks(F)]; c1, c2 = grain(P, 31, (.008, 1), (.003, .8)), grain(P, 32, (.0015, 1), (.004, .5))
    col = V(.40, .15, .075) * (.62 + .75 * h[..., None]) * (1 + c1[..., None] * .16 + c2[..., None] * .1); burnt = np.clip(np.sin(h * 91) - .45, 0, 1)[..., None]; col = col * (1 - burnt) + V(.10, .05, .045) * burnt; u = up[..., None]; col = col * u + V(.018, .015, .014) * (1 + c1[..., None] * .3) * (1 - u); col = col * (.3 + .7 * np.clip(ao * 1.1, 0, 1))[..., None]; hot = np.clip(gone * 1., 0, 1)[..., None]; col = col * (1 - hot) + V(.9, .30, .06) * hot; r = np.clip(.92 * up + .28 * (1 - up) + c1 * .04, .15, 1); n = np.dstack([np.full((TILE, TILE, 2), .5), np.ones((TILE, TILE))]); t = b.tile(np.dstack([np.clip(col, 0, 1), np.ones((TILE, TILE))]).astype(np.float32), r.astype(np.float32), np.zeros((TILE, TILE), np.float32), rough(n, c1 * .1 + c2 * .1 + up * .8, .5)); q = np.searchsorted(cnt, np.arange(cnt[-1]), 'right'); rest = low
    for i, (_, m, ev, h) in enumerate(obs):
        me, rest = split(rest, q == i) if i < len(obs) - 1 else (rest, None); q = q[q != i]; p = pts(me); part(me, t, m, flesh(p) if h == 0 else rigid(p, ('Head' if h == 1 else 'Jaw', 1)), tagged(me))
    # crown, strap, horn
    C = crown(); hi = join([copy(C), copy(strap_), copy(horn_)], 'prophigh'); thin(horn_, 5000); lows = [C, strap_, horn_]; cnt = np.cumsum([len(o.data.polygons) for o in lows]); low = join(lows, 'props'); unwrap(low); n = bake_from(hi, low, TILE, 'NORMAL', .006); k = bake_from(hi, low, TILE, 'EMIT', .006)[..., 0]; ao = bake_from(hi, low, TILE, 'AO', .01)[..., 0]; P = bake_from(hi, low, TILE, 'POS', .006) - 4; bpy.data.objects.remove(hi); q = np.searchsorted(cnt, np.arange(cnt[-1]), 'right')
    kind = np.zeros(len(low.data.vertices)); [kind.__setitem__(list(p.vertices), q[p.index]) for p in low.data.polygons]; kp = pts(low); bull = np.zeros(len(kind), bool); [bull.__setitem__(list(p.vertices), True) for p in low.data.polygons if 59 * 96 <= p.index < cnt[0]]; K = bake(low, (kind + 10 * bull) / 12); K = K * 12; m0 = K < .5; m1 = np.abs(K - 1) < .5; m2 = np.abs(K - 2) < .6; mb = K > 5; a, c = grain(P, 41, (.03, 1), (.008, .6)), grain(P, 42, (.003, 1), (.0012, .7)); k = soft(k, 4); k = (k - np.median(k)) / max(k.std(), 1e-6); dark = np.clip((1 - ao) * 1.4 + a * .2, 0, 1)[..., None]
    gold = V(.62, .40, .15) * (1 + a[..., None] * .12) * (1 - dark * .8) + V(.05, .10, .08) * dark * .5; bone_ = V(.42, .33, .23) * (1 + a[..., None] * .2 + c[..., None] * .08) * (1 - dark * .6) * np.clip(1.25 - (P[..., 2:3] - 1.85) * 3.2, .22, 1); hide = V(.11, .055, .03) * (1 + a[..., None] * .25 + c[..., None] * .15) * (1 + np.clip(k, 0, 2)[..., None] * .5); ox = V(.36, .24, .13) * (1 + a[..., None] * .25 + c[..., None] * .08) * (1 - dark * .6); col = np.where(mb[..., None], bone_, np.where(m2[..., None], ox, np.where(m1[..., None], hide, gold))); r = np.where(mb | m2, .45, np.where(m1, .7, .42)) + a * .06; t = b.tile(np.dstack([np.clip(col, 0, 1), np.ones((TILE, TILE))]).astype(np.float32), np.clip(r, .2, 1).astype(np.float32), (m0 * (1 - dark[..., 0] * .7) * .9).astype(np.float32), rough(n, c * .08 + a * .05)); rest = low
    for i, m in enumerate(('crown', 'strap', 'horn')):
        me, rest = split(rest, q == i) if i < 2 else (rest, None); q = q[q != i]; p = pts(me); ww = [lambda: rigid(p, ('Head', 1)), lambda: flesh(p, 24) * .6 + rigid(p, ('Chest', .4)), lambda: rigid(p, ('Horn_1', 1))][i](); part(me, t, m, ww, np.zeros((len(p), 2)))
    write(out, b, {k: v for k, v in J.items() if not k.endswith('3')}, W, names, parent, extra, {'who': 'nimrod'})
if __name__ == '__main__': build(sys.argv[1], sys.argv[2])
