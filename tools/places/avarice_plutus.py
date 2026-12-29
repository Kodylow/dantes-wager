"""Models Plutus, the swollen wolf at the gate of the fourth circle (Inferno 7.1-15), as five parts that the game poses.
Run: python3 -I tools/places/avarice_plutus.py <out.glb> [render.png]. Needs bpy and scikit-image. Units are metres, y up, he faces +z."""
import sys, math, random
import numpy as np
import bpy, bmesh
from mathutils import Vector, noise
from skimage.measure import marching_cubes
OUT = sys.argv[1]; SHOT = sys.argv[2] if len(sys.argv) > 2 else None; R = random.Random(4); A = np.array
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def ball(c, r):
    c, r = A(c, float), A(np.broadcast_to(r, 3), float)
    def f(P): q = (P - c) / r; k0 = np.sqrt((q * q).sum(-1)); k1 = np.sqrt(((q / r) ** 2).sum(-1)); return k0 * (k0 - 1) / np.maximum(k1, 1e-5)
    return f
def rod(a, b, ra, rb, flat=1.0, bend=0):
    """A tapering limb from a to b, bowed by `bend` metres downward."""
    a, b = A(a, float), A(b, float); d = b - a
    def f(P):
        h = np.clip(((P - a) @ d) / (d @ d), 0, 1); q = P - a - h[..., None] * d; q[..., 1] = (q[..., 1] + bend * np.sin(h * np.pi)) / flat; return np.sqrt((q * q).sum(-1)) - (ra + (rb - ra) * h)
    return f
def grain(P, s, seed=0):
    """Cheap smooth noise from crossed waves, turned at each octave."""
    v = 0; M = A([[.36, .48, -.8], [-.8, .6, 0], [.48, .64, .6]]); q = P * s + seed; a = 1.0
    for _ in range(4): v = v + a * np.sin(q[..., 0] + 1.7 * np.sin(q[..., 1] * .7)) * np.sin(q[..., 1] * 1.1 + 1.3 * np.sin(q[..., 2] * .8)) * np.sin(q[..., 2] + 1.1); q = q @ M.T * 1.93; a *= .52
    return v
def blend(parts, k): return lambda P: __import__('functools').reduce(lambda a, f: smin(a, f(P), k), parts[1:], parts[0](P))
def mesh(name, f, lo, hi, step, target):
    X = [np.arange(l, h, step) for l, h in zip(lo, hi)]; V = np.empty([len(x) for x in X], 'f'); G = np.stack(np.meshgrid(X[1], X[2], indexing='ij'), -1)
    for i, x in enumerate(X[0]): V[i] = f(np.concatenate([np.full((*G.shape[:2], 1), x), G], -1))
    v, t, _, _ = marching_cubes(V, 0, spacing=(step,) * 3); v = v + A(lo); me = bpy.data.meshes.new(name); me.from_pydata([(p[0], -p[2], p[1]) for p in v], [], t.tolist()); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, target / len(t)); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d'); o.data.shade_smooth(); print(name, len(t), '->', len(o.data.polygons)); return o
bpy.ops.wm.read_factory_settings(use_empty=True)
both = lambda c: ((c[0], c[1], c[2]), (-c[0], c[1], c[2]))

# --- the bulk: roll on roll of fat, each creased where it hangs over the next ---
rolls = [ball((0, 2.5, .7), (5.6, 2.7, 4.7)), ball((0, 4.5, .9), (5.05, 2.0, 4.3)), ball((0, 6.2, .55), (4.5, 1.75, 3.7)), ball((0, 7.8, 0), (4.4, 1.9, 2.9))]
breast = [ball(c, (2.15, 1.55, 1.6)) for c in both((1.75, 7.35, 2.15))]; shoulder = [ball(c, (2.05, 1.7, 1.75)) for c in both((3.9, 9.0, -.5))]; hump = [ball((0, 9.6, -1.5), (3.1, 1.9, 1.9)), ball((0, 10.1, -.2), (2.1, 1.3, 1.7))]
thigh = [rod((s * 3.6, 1.5, .6), (s * 5.4, 1.35, 4.4), 2.0, 1.5) for s in (1, -1)]; shin = [rod((s * 5.3, 1.1, 4.7), (s * 1.6, .75, 6.3), 1.25, .75) for s in (1, -1)]; foot = [ball((s * .9, .6, 6.7), (1.15, .6, .7)) for s in (1, -1)]
trunk = blend(rolls, .28); upper = blend(shoulder + hump, 1.3); chest = blend(breast, .3); legs = [blend([t, s, f], .5) for t, s, f in zip(thigh, shin, foot)]; navel = ball((0, 4.05, 5.35), (.42, .3, .7))
def body(P):
    d = smin(smin(trunk(P), upper(P), .8), chest(P), .32)
    for l in legs: d = smin(d, l(P), .3)
    d = np.maximum(d, -navel(P)); x, y, z = P[..., 0], P[..., 1], P[..., 2]
    # Stretch marks run down the belly, wrinkles gather in the folds, veins stand between.
    d = d + .035 * np.sin(x * 5.5 + 1.2 * np.sin(y * 1.3)) * np.exp(-((y - 4) / 2.4) ** 2) * (z > 0) + .05 * grain(P, .9) + .022 * grain(P, 3.1, 5); vein = np.abs(grain(P * A([1, .55, 1]), .75, 9)); return d - .05 * np.exp(-(vein / .05) ** 2)
O = [mesh('body', body, (-7.6, -.3, -4), (7.6, 12, 8), .1, 30000)]

# --- the head, about the pivot at the neck: a wolf's skull, thin beside that body, with its lip lifted ---
eye = [ball(c, (.36, .25, .4)) for c in both((.72, 2.02, 1.95))]; sock = blend([ball((0, 1.75, .1), (1.55, 1.45, 1.75)), ball((0, 2.15, .9), (1.1, .85, 1.0)), rod((0, 1.75, 1.3), (0, 1.38, 4.35), 1.0, .5, .82), ball((0, 1.62, 4.55), (.44, .36, .36))] + [ball(c, (.62, .7, .8)) for c in both((1.0, 1.1, 1.0))], .38)
brow = [rod((s * .2, 2.45, 2.0), (s * 1.25, 2.7, 1.25), .22, .3) for s in (1, -1)]; ears = [rod((s * 1.0, 2.75, -.2), (s * 1.75, 4.5, -1.3), .55, .06, 1) for s in (1, -1)]; hollow = [rod((s * 1.1, 2.95, .12), (s * 1.75, 4.2, -.95), .34, .03) for s in (1, -1)]; nos = [ball(c, (.13, .12, .3)) for c in both((.2, 1.6, 4.85))]; neck = ball((0, .1, -.7), (2.0, 1.6, 1.6)); lip = [rod((s * .66, 1.1, 1.6), (s * .36, 1.12, 4.3), .2, .15) for s in (1, -1)]
def head(P):
    d = blend([sock, neck], .5)(P); d = smin(d, blend(brow, .2)(P), .22); d = smin(d, blend(lip, .05)(P), .12); x, y, z = P[..., 0], P[..., 1], P[..., 2]
    for e, h in zip(ears, hollow): d = smin(d, np.maximum(e(P), -h(P)), .25)
    d = np.maximum(d, -rod((0, .72, 1.2), (0, .8, 5.2), .55, .34)(P))                                              # the roof of the mouth
    for q in eye + nos: d = np.maximum(d, -q(P))
    snarl = np.exp(-((y - 1.7) / .45) ** 2) * (z > 2) * (z < 4.2); fur = np.clip(1.4 - z, 0, 1); return d + .055 * snarl * np.sin(z * 11 + np.abs(x) * 5) + .02 * grain(P, 3.4) + .012 * grain(P, 9, 2) + fur * .05 * np.sin(np.arctan2(x, y) * 31 + z * 3) 
O.append(mesh('head', head, (-2.6, -1.8, -2.6), (2.6, 4.8, 5.3), .055, 14000))
jawf = blend([rod((0, .05, .2), (0, .12, 3.0), .8, .4, .5), ball((0, .1, 3.05), (.42, .25, .35)), ball((0, -.35, .6), (.95, .6, 1.1)), ball((0, -.75, .1), (1.2, .7, .9))], .3); tongue = rod((0, .42, .5), (0, .36, 2.7), .34, .24, .4, -.1)
O.append(mesh('jaw', lambda P: np.minimum(np.maximum(jawf(P), -rod((0, .52, .2), (0, .5, 3.0), .5, .26)(P)), tongue(P)) + .015 * grain(P, 4), (-1.6, -1.7, -1.3), (1.6, 1, 3.8), .05, 5000))

# --- arms that gather everything inward ---
def arm(s):
    up, el, wr = (s * .4, -.3, 0), (s * 1.75, -4.0, 1.0), (s * -.1, -5.5, 4.2); fat = [rod(up, el, 1.45, 1.2, 1, .25), rod(el, wr, 1.3, .72, 1, .2), ball((s * 1.2, -3.2, .5), (1.35, 1.3, 1.2)), ball((s * -.35, -5.6, 4.8), (.85, .5, .85))]
    fin = []; tip = []
    for i in range(4): x = s * (.35 - .42 * i); k = (x - s * .35, -5.4, 5.75 - .12 * abs(i - 1.4)); e = (k[0] - s * .12, -5.98, 6.5 - .1 * abs(i - 1.4)); fin += [rod((s * (.1 - .28 * i), -5.55, 5.2), k, .3, .25), rod(k, e, .25, .15)]; tip.append(e)
    t0 = (s * -.95, -5.65, 4.7); t1 = (s * -1.45, -5.9, 5.5); fin.append(rod(t0, t1, .3, .18)); tip.append(t1); F = blend(fat, .35); H = blend(fin, .1)
    return (lambda P: smin(F(P), H(P), .22) + .045 * grain(P, 1.1, s) + .02 * grain(P, 3.7, 3) + .02 * np.sin(P[..., 1] * 7 + np.sin(P[..., 0] * 3)) * np.exp(-((P[..., 1] + 3.9) / .6) ** 2)), tip
tips = {}
for s, n in ((-1, 'arm0'), (1, 'arm1')): f, tips[n] = arm(s); O.append(mesh(n, f, (-3.6, -7, -2), (3.6, 1.8, 7.2), .075, 10000))

# --- hair, teeth and claws: rows of bent horns ---
hair = bpy.data.materials.new('hair'); bone = bpy.data.materials.new('bone'); hide = bpy.data.materials.new('hide'); V3 = Vector
def horn(o, base, way, length, r, droop, mat, sides=5, seg=4, flat=1.0):
    m = o.data; b = bmesh.new(); b.from_mesh(m); w = V3(way).normalized(); side = w.cross(V3((0, 0, 1)) if abs(w.z) < .9 else V3((1, 0, 0))).normalized(); up = side.cross(w); rows = []; p = V3(base)
    for i in range(seg + 1): u = i / seg; q = r * (1 - u) ** .8 + .004; rows.append([b.verts.new(p + side * math.cos(a * 6.2832 / sides) * q * flat + up * math.sin(a * 6.2832 / sides) * q) for a in range(sides)]); w = (w + V3((0, 0, -droop / seg))).normalized(); p = p + w * length / seg
    for a, c in zip(rows, rows[1:]):
        for j in range(sides): f = b.faces.new((a[j], a[(j + 1) % sides], c[(j + 1) % sides], c[j])); f.material_index = mat; f.smooth = True
    b.to_mesh(m); b.free()
g = lambda x, y, z: (x, -z, y)
for o in O: [o.data.materials.append(m) for m in (hide, hair, bone)]
def tufts(o, keep, n, length, r, droop):
    from mathutils.bvhtree import BVHTree
    F = [f for f in o.data.polygons if keep(V3((f.center.x, f.center.z, -f.center.y)))]; w = [f.area for f in F]; pick = [(f.center.copy(), f.normal.copy()) for f in R.choices(F, w, k=n)]; b = bmesh.new(); b.from_mesh(o.data)
    for c, N in pick:
        L = length * R.uniform(.6, 1.35); back = V3((R.uniform(-.25, .25), .9, R.uniform(-.1, .25))); d = (N * .55 + back).normalized(); side = d.cross(N).normalized(); p = c - N * .05; rows = []
        for i in range(4): u = i / 3; q = r * R.uniform(.8, 1.2) * (1 - u) + .003; rows.append((b.verts.new(p - side * q), b.verts.new(p + N * q * .5), b.verts.new(p + side * q))); d = (d + V3((0, 0, -droop / 3)) - N * .12).normalized(); p = p + d * L / 3
        for a, e in zip(rows, rows[1:]):
            for j in range(2): f = b.faces.new((a[j], a[j + 1], e[j + 1], e[j])); f.material_index = 1; f.smooth = True
    b.to_mesh(o.data); b.free()
B, Hd, J = O[:3]
tufts(Hd, lambda p: p.z < 1.0 and p.y > -.6 and not (p.y > 3 and abs(p.x) > .8), 1500, .95, .085, .5); tufts(B, lambda p: p.y > 8.4 and p.z < 1.7 - (p.y - 8.4) * .2 and abs(p.x) < 4.6, 1900, 1.2, .11, .9); tufts(B, lambda p: 7.2 < p.y and 1 < p.z and abs(p.x) < 1.3, 620, .8, .08, 1.3)
for a in O[3:]: tufts(a, lambda p: p.y > -4.6 and p.z < 1.4, 800, .8, .08, .9)
for s in (1, -1):
    for i in range(7): z = 1.7 + i * .42; big = i == 5; horn(Hd, g(s * (.66 - i * .05), 1.12, z), (s * .12, 0, -1), .95 if big else R.uniform(.34, .5), .13 if big else .1, 0, 2, 6)
    for i in range(6): z = .75 + i * .4; big = i == 5; horn(J, g(s * (.56 - i * .05), .42, z), (s * .1, 0, 1), .75 if big else R.uniform(.28, .42), .11 if big else .085, 0, 2, 6)
    for i in range(4): horn(B, g(s * (.35 + i * .4), .5, 7.25 - .06 * i), (0, -1, -.1), .5, .13, .9, 2, 6)
for i in range(4): x = (i - 1.5) * .16; horn(Hd, g(x, 1.2, 4.62), (0, -.1, -1), .22, .06, 0, 2); horn(J, g(x, .38, 3.2), (0, -.1, 1), .2, .055, 0, 2)
for a in O[3:]:
    for t in tips[a.name]: horn(a, g(*t), (0, -1, -.55), .8, .15, .8, 2, 6)

# --- how open each point is, for the folds ---
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
seat = dict(body=(0, 0, 0), head=(0, 10.6, .6), jaw=(0, 11.3, 1.6), arm0=(-5, 9, 0), arm1=(5, 9, 0))
for o in O: o.location = g(*seat[o.name])
O[2].rotation_euler = (.2, 0, 0)
for o in O:
    [q.select_set(False) for q in O]; o.select_set(True); bpy.context.view_layer.objects.active = o; c = o.data.color_attributes.new('A', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = c; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); print(o.name, len(o.data.polygons))
if SHOT:
    for m, c, r in ((hide, (.16, .1, .07, 1), .5), (hair, (.03, .022, .018, 1), .6), (bone, (.55, .45, .3, 1), .35)): m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = r
    w.node_tree.nodes['Background'].inputs[1].default_value = .12
    for p, e, c in (((5, 3, 14), 2600, (1, .5, .2)), ((-14, 18, 3), 5000, (.6, .75, 1))): l = bpy.data.lights.new('l', 'POINT'); l.energy = e; l.color = c; l.shadow_soft_size = .6; q = bpy.data.objects.new('l', l); q.location = g(*p); sc.collection.objects.link(q)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.angle = .75; cam.location = g(4.5, 4, 25); cam.rotation_euler = (V3(g(0, 7, 0)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.resolution_x = 900; sc.render.resolution_y = 800; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'; sc.render.filepath = SHOT; bpy.ops.render.render(write_still=True)
for o in O: o.location = (0, 0, 0); o.rotation_euler = (0, 0, 0); o.select_set(True)
for m in (hide, hair, bone): m.node_tree.nodes.clear() if m.node_tree else None
[q.select_set(q in O) for q in sc.objects]; bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT', export_yup=True)
