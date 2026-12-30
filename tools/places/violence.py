"""Builds the places of the seventh circle, the burning sand (Inferno 14-16) and the river of blood (12), from the sim's own boxes and CC0 scans (Poly Haven), and bakes its light.
Run: node tools/places/boxes.ts violence > boxes.json; python3 -I tools/places/violence.py <sources> <out> <render|bake> <boxes.json> <samples> <sand|river|brink>
Blender axes: x right, y north (game -z), z up, in world metres of the level. Two lights are baked: `cold`, the sky and the bounce of the key;
`fire`, what the glowing sand and the burning air throw on everything from below and from the sides."""
import bpy, bmesh, sys, math, glob, random, os, json
import numpy as np
from mathutils import Vector, Matrix, noise
from math import pi
SRC, OUT, MODE, BOXES = sys.argv[1:5]; SAMPLES = int(sys.argv[5]); PLACE = sys.argv[6]; ON_SAND = PLACE == 'sand'; BRINK = PLACE == 'brink'; RIVER = PLACE == 'river'
os.makedirs(OUT, exist_ok=True); R = random.Random(14); SAND = -46.0; BLOOD = -47.6; Z0, Z1, X = (-390.0, -556.0, 82.0) if ON_SAND else (-160.0, -204.0, 40.0) if RIVER else (-552.0, -572.0, 35.0)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection
boxes = [b for b in json.load(open(BOXES)) if (-553 < b['z'] < -395 if ON_SAND else -300 < b['z'] < -165 if RIVER else -600 < b['z'] < -553)]
def of(*m): return [b for b in boxes if b['matter'] in m]
def n3(x, y, z, k): return noise.noise(Vector((x * k, y * k, z * k)))
def smooth(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def put(m, x, y, z, yaw=0, s=1, name='piece', tilt=(0, 0), sc3=None):
    o = bpy.data.objects.new(name, m); o.location = (x, y, z); o.rotation_euler = (tilt[0], tilt[1], yaw); o.scale = sc3 or (s, s, s); col.objects.link(o); return o
def load(i, foot=True):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=glob.glob(f'{SRC}/{i}/*.gltf')[0]); out = []
    for o in sorted(set(bpy.data.objects) - before, key=lambda o: o.name):
        if o.type == 'MESH':
            m = o.data; m.transform(o.matrix_world); v = np.empty(len(m.vertices) * 3, 'f'); m.vertices.foreach_get('co', v); v = v.reshape(-1, 3); a, b = v.min(0), v.max(0)
            m.transform(Matrix.Translation((-(a[0] + b[0]) / 2, -(a[1] + b[1]) / 2, -a[2] if foot else -(a[2] + b[2]) / 2))); out.append(m)
        bpy.data.objects.remove(o)
    return out
def thin(m, faces):
    """A lighter copy of a mesh."""
    o = bpy.data.objects.new('t', m); col.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, faces / len(m.polygons)); dg = bpy.context.evaluated_depsgraph_get(); q = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); bpy.data.objects.remove(o); return q
def plain(name, c, glow=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .95; b.inputs['Emission Color'].default_value = (1, .36, .09, 1); b.inputs['Emission Strength'].default_value = glow; return m
SANDM, ROCK, STONE = plain('sand', (.2, .18, .17)), plain('rock', (.09, .08, .08)), plain('stone', (.24, .22, .2))

# ---- living rock, carved from its box: beds that step in and out, cracks between them, a top left where the feet are ----
def carve(b, cell, rough, seed):
    w, d, h = b['h']['x'] * 2, b['h']['z'] * 2, b['h']['y'] * 2; q = bmesh.new(); bmesh.ops.create_cube(q, size=1); bmesh.ops.scale(q, vec=(w, d, h), verts=q.verts); bmesh.ops.bevel(q, geom=q.edges[:], offset=min(.35, h * .2), segments=3, affect='EDGES')
    for ax, L in ((0, w), (1, d), (2, h)):
        k = max(2, int(L / cell))
        for i in range(1, k): c = [0, 0, 0]; n = [0, 0, 0]; c[ax] = -L / 2 + L * i / k; n[ax] = 1; bmesh.ops.bisect_plane(q, geom=q.verts[:] + q.edges[:] + q.faces[:], plane_co=c, plane_no=n)
    q.normal_update(); ox, oy = b['x'], -b['z']; oz = b['y']
    for p in q.verts:
        x, y, z = p.co.x + ox, p.co.y + oy, p.co.z + oz; nrm = p.normal; side = math.hypot(nrm.x, nrm.y); down = h / 2 - p.co.z
        bed = (z * .9 + 1.1 * n3(x, y, seed, .16)); step = bed - math.floor(bed); lip = smooth(0, .22, step) * (1 - smooth(.8, 1, step)); vd = noise.voronoi(Vector((x * .5, y * .5, z * .32 + seed)))[0]; crack = smooth(.03, .16, vd[1] - vd[0])
        o = rough * (.45 * lip * (.6 + .8 * noise.hetero_terrain(Vector((x * .22, y * .22, math.floor(bed) * 3.1)), 1, 2, 2, .3)) + .5 * n3(x, y, z, .42) + .22 * n3(x, y, z, 1.3) + .1 * n3(x, y, z, 3.1) + .28 * crack - .2)
        if nrm.z > .7: p.co.z -= abs(n3(x, y, 4, .7)) * .05
        elif nrm.z < -.7: p.co.z -= max(-.1, o * .8)
        else: p.co.x += nrm.x * o; p.co.y += nrm.y * o; p.co.z += rough * .12 * n3(x, y, z + 40, .9) if down > .3 else 0; 
        if side > .3 and z < SAND + 1.6: k = (SAND + 1.6 - z) * .22; p.co.x += nrm.x * k; p.co.y += nrm.y * k
    m = bpy.data.meshes.new('rock'); q.to_mesh(m); q.free(); m.materials.append(ROCK); m.shade_smooth(); return m
CRAG = thin(load("namaqualand_boulder_06")[0], 6000); CRAG.materials.clear(); SCAN = plain('boulder', (.1, .07, .05)); CRAG.materials.append(SCAN); FACE = load('namaqualand_cliff_02')[0]; FACE.materials.clear(); CLM = plain('cliff', (.13, .11, .1)); FACE.materials.append(CLM)
if BRINK: q = bmesh.new(); q.from_mesh(FACE); bmesh.ops.remove_doubles(q, verts=q.verts, dist=.004); q.to_mesh(FACE); q.free(); FACE.shade_smooth(); WALL = thin(FACE, 2800)  # or it splits at the seams of its picture
FACE = thin(FACE, 5000 if BRINK else 9000)
def size(m): v = np.empty(len(m.vertices) * 3, 'f'); m.vertices.foreach_get('co', v); v = v.reshape(-1, 3); return v.min(0), v.max(0)
print('crag', *size(CRAG), 'face', *size(FACE))
def crag(cx, cz, foot, w, d, h, yaw, name='boulder', flat=None, of_=None):
    """One scanned boulder stretched over a box; `flat` cuts its underside level there, a little ragged."""
    m = (of_ or CRAG).copy(); a, b = size(m); c, s = math.cos(yaw), math.sin(yaw); m.transform(Matrix.Rotation(yaw, 4, 'Z')); a, b = size(m); m.transform(Matrix.Diagonal((w / (b[0] - a[0]), d / (b[1] - a[1]), h / (b[2] - a[2]), 1)))
    if flat is not None:
        for p in m.vertices: x, y = p.co.x + cx, p.co.y - cz; f = flat - foot + .16 * n3(x, y, 0, .8) + .07 * n3(x, y, 3, 2.4); p.co.z = max(p.co.z, f) if p.co.z < f + .05 else p.co.z
    return put(m, cx, -cz, foot, name=name)
# ---- the stone margins (15.1-12): laid by someone, long ago, and still true; split, settled and half drowned in sand ----
def block(w, d, h, chip, seed):
    q = bmesh.new(); bmesh.ops.create_cube(q, size=1); bmesh.ops.scale(q, vec=(w, d, h), verts=q.verts); bmesh.ops.bevel(q, geom=q.edges[:], offset=.03, segments=1, affect='EDGES')
    for ax, L in ((0, w), (1, d), (2, h)):
        k = max(1, int(L / .3))
        for i in range(1, k): c = [0, 0, 0]; n = [0, 0, 0]; c[ax] = -L / 2 + L * i / k; n[ax] = 1; bmesh.ops.bisect_plane(q, geom=q.verts[:] + q.edges[:] + q.faces[:], plane_co=c, plane_no=n)
    o = Vector((seed * 3.1, seed * 1.7, seed))
    for p in q.verts: e = sorted((w / 2 - abs(p.co.x), d / 2 - abs(p.co.y), h / 2 - abs(p.co.z)))[1]; edge = max(0, 1 - e / .2); t = noise.noise(p.co * 2.1 + o) + .6 * noise.noise(p.co * 5.3 + o); p.co -= p.co.normalized() * (chip * edge * max(0, .3 + t) + .02 * t)
    m = bpy.data.meshes.new('block'); q.to_mesh(m); q.free(); m.materials.append(STONE); return m
KIT = [(L, W, block(L, W, .92, .2, i * 2 + j)) for i, L in enumerate((1.5, 1.9, 2.4, 3.1)) for j, W in enumerate((1.1, 1.5))]
def lay(b, courses=3, along=None):
    """Courses of stone filling a box: Joints are broken from course to course."""
    w, d, h = b['h']['x'] * 2, b['h']['z'] * 2, b['h']['y'] * 2; top = b['y'] + h / 2; cx, cy = b['x'], -b['z']; along = (d >= w) if along is None else along
    A, B = (d, w) if along else (w, d); rows = max(1, round(B / 1.35)); wide = B / rows; H = .92
    for c in range(courses):
        z = top - H / 2 - c * (H + .01)
        if z < b['y'] - h / 2 - .1: break
        for r in range(rows):
            t = -A / 2 - R.uniform(0, 1.4)
            while t < A / 2 - .02:
                L, W, m = R.choice(KIT); a, e = max(t, -A / 2), min(t + L, A / 2)
                if A / 2 - e < .5: e = A / 2
                inner = c and rows > 2 and 0 < r < rows - 1 and a > -A / 2 + .01 and e < A / 2 - .01
                if e - a > .12 and not inner:
                    u = (a + e) / 2; s = -B / 2 + wide * (r + .5); push = R.uniform(-.09, .09) if c else 0; dz = R.uniform(-.022, .0) if c == 0 else R.uniform(-.02, .02)
                    sx = (e - a - .014) / L; sy = (wide - .014) / W; x, y = (s + push, u) if along else (u, s + push); flip = pi * R.randrange(2)
                    put(m, cx + x, cy + y, z + dz, (pi / 2 if along else 0) + flip, name='stone', sc3=(sx, sy, 1), tilt=(R.uniform(-.008, .008), R.uniform(-.008, .008)))
                t = e if e < A / 2 else A
# ---- what both places are strewn and walled with ----
bm0 = thin(CRAG, 420); bm0.transform(Matrix.Translation((0, 0, -.32))); SM = thin(bm0, 90); [SM.uv_layers.remove(u) for u in SM.uv_layers[:]]; SM.materials.clear(); SM.materials.append(ROCK)
def strew(x, z, s): put(SM if s < .55 else bm0, x, -z, sand(x, z) + s * .1, R.uniform(0, 6.3), s, 'rock' if s < .55 else 'boulder', (R.uniform(-.8, .8), R.uniform(-.8, .8)))
CLT = thin(FACE, 5500); CLF = thin(FACE, 2500)

if ON_SAND:
    # ---- the sand: level where people run, drawn into ripples and low heaps, drifted against whatever stands in it, and rising to the cliffs ----
    stand = [(b['x'], b['z'], b['h']['x'], b['h']['z']) for b in of('butte', 'margin', 'masonry') if b['y'] - b['h']['y'] < SAND + .5]
    def away(x, z): return min(math.hypot(max(0, abs(x - a) - w), max(0, abs(z - b) - d)) for a, b, w, d in stand)
    def sand(x, z):
        open_ = 1 - smooth(56, 61, abs(x)); d = away(x, z); y = .10 * n3(x, z, 1, .11) + .05 * n3(x, z, 5, .34) - .05
        y += .34 * math.exp(-d / .5) * (.65 + .6 * n3(x, z, 9, .4)) if d < 3 else 0
        return SAND + y * (.35 + .65 * open_) + (1 - open_) * (1.2 + (abs(x) - 58) * .33 + 1.6 * n3(x, z, 2, .06) + .5 * n3(x, z, 3, .2))
    nx, nz = 230, 232; v = [(-X + 2 * X * i / nx, -(Z0 + (Z1 - Z0) * j / nz), 0) for j in range(nz + 1) for i in range(nx + 1)]; v = [(x, y, sand(x, -y)) for x, y, _ in v]
    f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)]
    m = bpy.data.meshes.new('sand'); m.from_pydata(v, [], f); m.materials.append(SANDM); m.shade_smooth(); put(m, 0, 0, 0, name='sand')

    LEE = [b for b in of('butte') if abs(b['h']['y'] - .65) < .01]
    for i, b in enumerate(LEE):  # a boulder as big as a house, come to rest on another: the lee under it is the sim's own
        w, d = b['h']['x'] * 2, b['h']['z'] * 2; x, z = b['x'], b['z']; crag(x, z - .3, SAND + 1.6, w * 1.12, d * 1.16, 8.2 + 2.2 * (i % 2), i * 1.9 + .4, flat=SAND + 3.85); crag(x + .3, z - d / 2 + .3, SAND - 1.4, w - .2, 2.1, 7.2, 1.57 + i * 3.14)
    for i, b in enumerate(b for b in of('butte') if b['h']['x'] == 3 or b['h']['x'] == 6):  # the butte: bedded stone on every side of its box
        w, d, h = b['h']['x'] * 2, b['h']['z'] * 2, b['h']['y'] * 2; a, e = size(FACE); L, H_ = e[0] - a[0], e[2] - a[2]
        for k, (ax, az, span, yaw) in enumerate(((0, d / 2, w, 0), (w / 2, 0, d, pi / 2), (0, -d / 2, w, pi), (-w / 2, 0, d, -pi / 2))): put(FACE, b['x'] + ax, -b['z'] - az, b['y'] - h / 2, yaw, name='cliff', sc3=(span * 1.12 / L, 1.1 / (e[1] - a[1]), h * 1.0 / H_))
    for i, b in enumerate(b for b in of('butte') if b not in LEE and b['h']['x'] in (3, 6)): put(carve(b, .3 if b['h']['y'] < 5 else .5, .75 if b['h']['y'] > 1 else .55, i * 3.7), b['x'], -b['z'], b['y'], name='rock')

    for b in [b for b in boxes if b['matter'] == 'rock' and b['z'] < -390]:  # the lip between the wood and the plain: ledges to climb by, and boulders shouldered against its ends
        bb = {**b, 'y': b['y'] + b['h']['y'] - 3.2, 'h': {**b['h'], 'y': 3.2}}; put(carve(bb, .4, 1.15, 6.6), bb['x'], -bb['z'], bb['y'], name='rock'); LUMP = thin(CRAG, 1500)
        for x in (-30, -25, -20.5, -3, 2, 8.5, 14, 19.5, 27): crag(x + R.uniform(-1, 1), b['z'] - R.uniform(.2, 1.6), b['y'] + b['h']['y'] - 1.6, R.uniform(3, 6.4), R.uniform(3, 4.6), R.uniform(2.2, 4), R.uniform(0, 6), of_=LUMP)
        for i in range(12): e = 1 if i % 2 else -1; crag(e * (b['h']['x'] + .5 + (i // 2) * 4.6), b['z'] + R.uniform(-1.5, 1), SAND - 1.5, R.uniform(6, 9), R.uniform(6, 9), R.uniform(6.5, 12), R.uniform(0, 6), of_=LUMP)
    for b in of('margin', 'masonry'): lay(b, 4 if b['h']['y'] > 2 else 3)

    # ---- loose stone: heaped at the foot of things, a few black stones out in the open, none of them big enough to stop a foot ----
    for a, b, w, d in stand:
        for _ in range(int((w + d) * 1.7)):
            s = R.random(); e = R.choice((-1, 1)); x, z = (a + e * (w + .15 + R.random() ** 2 * 1.4), b + R.uniform(-d, d)) if s < d / (w + d) else (a + R.uniform(-w, w), b + e * (d + .15 + R.random() ** 2 * 1.4))
            if away(x, z) > .05: strew(x, z, R.uniform(.12, .5))
    for _ in range(420):
        x, z = R.uniform(-58, 58), R.uniform(-552, -396)
        if away(x, z) > .6 and n3(x, z, 20, .07) > .05: strew(x, z, R.uniform(.08, .34))
    for _ in range(120): e = R.choice((-1, 1)); x, z = e * R.uniform(61, 74), R.uniform(-552, -394); strew(x, z, R.uniform(.8, 3.4))

    # ---- the walls of the circle ----
    HULL = thin(FACE, 420); hull = lambda x, y, z, yaw, s, up: put(HULL, x + math.copysign(s * .55, x), y, z - 1.5, yaw, s, 'cliff', sc3=(s * 1.02, s * .8, s * up * .97))  # a plain double behind each, so that no sky shows through its cracks
    for e in (-1, 1):
        for i, y in enumerate((398, 428, 461, 497, 532, 560)):
            s = R.uniform(4.6, 6.2); at = (e * (76 + R.uniform(-3, 3)), y, SAND - 4 + R.uniform(-2, 1), (pi / 2 if e < 0 else -pi / 2) + R.uniform(-.22, .22), s); up = R.uniform(.95, 1.35); put(CLT, *at, 'cliff', sc3=(s, s, s * up)); hull(*at, up)
        for i, y in enumerate((410, 452, 505, 552)): s = R.uniform(8, 10); put(CLF, e * (100 + R.uniform(-3, 6)), y, SAND + 4, (pi / 2 if e < 0 else -pi / 2) + R.uniform(-.3, .3), s, 'cliff', sc3=(s, s, s * R.uniform(1, 1.4)))



def bust():
    """A tyrant's head (marble_bust_01), cut off under the chin, its crown broken level for feet. One metre wide, the cut at z 0."""
    m = load('marble_bust_01')[0]; m.materials.clear(); m.materials.append(MARBLE); q = bmesh.new(); q.from_mesh(m); a, b = size(m); q.verts.ensure_lookup_table()
    cut = .235 * (b[2] / .51); bmesh.ops.bisect_plane(q, geom=q.verts[:] + q.edges[:] + q.faces[:], plane_co=(0, 0, cut), plane_no=(0, 0, 1), clear_inner=True)
    uvl = q.loops.layers.uv.active; q.verts.ensure_lookup_table(); low = {v for v in q.verts if v.co.z < cut + 1e-5}; drop = (b[2] - a[2]) * .45; bmesh.ops.triangulate(q, faces=q.faces[:])
    span = lambda f: (f.loops[0][uvl].uv - f.loops[1][uvl].uv).length / max(1e-6, (f.verts[0].co - f.verts[1].co).length)
    for f in {f for v in low for f in v.link_faces}:  # the neck goes on down, out of sight, and its marble with it: never drawn out into streaks
        k = span(f)
        for l in f.loops:
            if l.vert in low: l[uvl].uv += Vector((.13, .99)) * drop * k
    for v in low: v.co.z -= drop
    q.to_mesh(m); q.free(); a, b = size(m); print('head', a, b); k = 1 / (b[0] - a[0]); m.transform(Matrix.Scale(k, 4) @ Matrix.Translation((-(a[0] + b[0]) / 2, -(a[1] + b[1]) / 2, -a[2]))); print('head', *size(m)); return m
def tyrant(b, over, yaw, cut, name='marble', lift=0):
    """Stands a head round a box: `over` times as wide as it, `cut` of its height broken off the top, which lies where the box's does."""
    w = b['h']['x'] * 2; m = HEAD.copy(); a, e = size(m); k = w * over; m.transform(Matrix.Scale(k, 4)); m.transform(Matrix.Rotation(yaw, 4, 'Z')); top = b['y'] + b['h']['y'] + lift; foot = top - e[2] * k * (1 - cut); lim = top - foot
    for p in m.vertices:
        x, y = p.co.x, p.co.y; r = math.hypot(x, y) / (w * .5); f = lim - .06 * abs(n3(x, y, 7, .8)) - max(0, r - .92) * w * .10 * (1 + n3(x, y, 1, .7))
        if p.co.z > f: p.co.z = f
    return put(m, b['x'], -b['z'], foot, name=name)
if RIVER:
    MARBLE = plain('marble', (.3, .28, .26)); HEAD = bust(); KING = sorted([b for b in of('king') if b['h']['x'] >= 2.5 and b['h']['z'] == b['h']['x']], key=lambda b: -b['z'])
    for i, b in enumerate(KING): tyrant(b, 1.32 if b['h']['x'] < 3.4 else 1.24, (.35, -.5, .22, .7, -.4)[i], .24 if b['h']['x'] < 3.4 else .16)
    small = [b for b in of('king') if b['h']['x'] < 2]; o = tyrant({**small[0], 'x': 0, 'z': 0, 'y': -small[0]['h']['y']}, 1.3, .3, .24, 'bob'); o.location.x += 21.4; o.location.y += 258; o.location.z += -46.5  # baked where the first of them floats; its top is then moved to the origin
    for i, b in enumerate(b for b in of('king') if b['h']['z'] == 2.5 and b['h']['x'] == 3.5): o = tyrant(b, 1.2, 2.5, .3); o.scale.y = .8
    for b in of('masonry'):  # the isle, the towers and the quay: only what stands out of the blood, and a little of what does not
        top = b['y'] + b['h']['y']; low = max(b['y'] - b['h']['y'], BLOOD - .9); lay({**b, 'y': (top + low) / 2, 'h': {**b['h'], 'y': (top - low) / 2}}, 12)
    for i, b in enumerate(of('rock')): top = b['y'] + b['h']['y']; low = SAND - .8; bb = {**b, 'y': (top + low) / 2, 'h': {**b['h'], 'y': (top - low) / 2}}; put(carve(bb, .32, .5, i * 5.1 + 2), bb['x'], -bb['z'], bb['y'], name='rock')
    # The bank: black shingle, sunk towards the water, broken off where the river has eaten it.
    stand = [(b['x'], b['z'], b['h']['x'], b['h']['z']) for b in of('rock')]
    def away(x, z): return min(math.hypot(max(0, abs(x - a) - w), max(0, abs(z - b) - d)) for a, b, w, d in stand)
    def shore(x): return -199.6 - .9 * n3(x, 0, 3, .16) - .35 * n3(x, 0, 8, .7)
    def sand(x, z):
        d = away(x, z); y = .10 * n3(x, z, 1, .13) + .05 * n3(x, z, 5, .5) - .05 + (.3 * math.exp(-d / .5) * (.65 + .6 * n3(x, z, 9, .4)) if d < 3 else 0); side = smooth(31.5, 34, abs(x)); out = shore(x) - z
        return SAND + y + side * (.8 + (abs(x) - 32) * .7 + 1.1 * n3(x, z, 2, .15)) - smooth(-.5, .35, out) * 2.6 - smooth(-2.5, 0, out) * .12
    nx, nz = 200, 124; v = [(-X + 2 * X * i / nx, -(Z0 + (Z1 - Z0) * j / nz), 0) for j in range(nz + 1) for i in range(nx + 1)]; v = [(x, y, sand(x, -y)) for x, y, _ in v]
    m = bpy.data.meshes.new('sand'); m.from_pydata(v, [], [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)]); m.materials.append(SANDM); m.shade_smooth(); put(m, 0, 0, 0, name='sand')
    for i in range(46):  # the edge of the bank, in living rock
        x = -34 + i * 1.5 + R.uniform(-.4, .4); s = R.uniform(1.2, 2.6); put(bm0, x, -shore(x) + .5 + R.uniform(-.1, .5), SAND - .62 - s * .36 + R.uniform(-.12, .1), R.uniform(0, 6.3), s, 'boulder', (R.uniform(-.3, .3), R.uniform(-.3, .3)))
    for a, b, w, d in stand:
        for _ in range(int((w + d) * 3)): e = R.choice((-1, 1)); q = R.random() < d / (w + d); x, z = (a + e * (w + .15 + R.random() ** 2 * 1.4), b + R.uniform(-d, d)) if q else (a + R.uniform(-w, w), b + e * (d + .15 + R.random() ** 2 * 1.4)); strew(x, z, R.uniform(.12, .5)) if away(x, z) > .05 and z > shore(x) + 1 else None
    for _ in range(420): x, z = R.uniform(-31, 31), R.uniform(-198.5, -166); strew(x, z, R.uniform(.07, .3)) if away(x, z) > .4 and n3(x, z, 20, .12) > -.05 else None
    for i in range(60):  # stones out in the river, drowned to the shoulder; none near where anyone goes
        x, z = R.choice((-1, 1)) * R.uniform(30, 68), R.uniform(-292, -203); s = R.uniform(1.5, 5); put(bm0, x, -z, BLOOD - s * .12, R.uniform(0, 6.3), s, 'boulder', (R.uniform(-.4, .4), R.uniform(-.4, .4))) if not (28 < x < 42 and -256 < z < -243 or -48 < x < -28 and -284 < z < -264) else None
    HULL = thin(FACE, 420); hull = lambda x, y, z, yaw, s, up: put(HULL, x + math.copysign(s * .55, x), y, z - 1.5, yaw, s, 'cliff', sc3=(s * 1.02, s * .8, s * up * .97))  # a plain double behind each, so that no sky shows through its cracks
    for e in (-1, 1):
        for i, y in enumerate((172, 199, 232, 262, 294)):
            s = R.uniform(4.4, 6); x = e * (42 + s * 1.5 if y < 200 else 80 + R.uniform(-4, 4)); at = (x, y, SAND - 5 + R.uniform(-2, 1), (pi / 2 if e < 0 else -pi / 2) + R.uniform(-.22, .22), s); up = R.uniform(1.05, 1.5); put(CLT, *at, 'cliff', sc3=(s, s, s * up)); hull(*at, up)
        for i, y in enumerate((186, 236, 286)): s = R.uniform(8, 10); put(CLF, e * (100 + R.uniform(-3, 6)), y, SAND + 6, (pi / 2 if e < 0 else -pi / 2) + R.uniform(-.3, .3), s, 'cliff', sc3=(s, s, s * R.uniform(1, 1.4)))
    m = bpy.data.meshes.new('sea'); m.from_pydata([(-120, 199, BLOOD), (120, 199, BLOOD), (120, 300, BLOOD), (-120, 300, BLOOD)], [], [(0, 1, 2, 3)]); SEA = plain('sea', (.05, .006, .004)); m.materials.append(SEA); put(m, 0, 0, 0, name='sea')

if BRINK:
    # ---- the edge of the abyss: "the margin, which of stone encloses the sand" (17.24), broken, and beyond it the great well with its walls of "stone of an iron colour" (18.2) ----
    FLOOR = plain('floor', (.2, .19, .2)); LIT = plain('lit', (0, 0, 0)); GLOW = [(LIT, 1.0)]; VERGE = -44.0; WELL = Vector((30, 628, 0))
    CRAG = thin(CRAG, 850)
    HIGH = np.load(f'{OUT}/brink-floor.npy')  # violence_floor.py
    def top(x, z): i = min(840, max(0, (x + 35) * 12)); j = min(252, max(0, (-552 - z) * 12.6)); a, b = int(min(839, i)), int(min(251, j)); u, w = i - a, j - b; q = HIGH[b:b + 2, a:a + 2]; return float((q[0, 0] * (1 - u) + q[0, 1] * u) * (1 - w) + (q[1, 0] * (1 - u) + q[1, 1] * u) * w)
    def eaten(x):  # how far in the lip is broken
        return .12 + .3 * max(0, n3(x, 0, 11, .5)) + .22 * max(0, n3(x, 0, 5, 1.7))
    nx, nz = 420, 126; Hx, z0, z1 = 35.0, -552.0, -572.0; v = []; f = []
    for j in range(nz + 1):
        for i in range(nx + 1):
            x = -Hx + 2 * Hx * i / nx; z = z0 + (z1 - z0) * j / nz; s = min(j, nz - j); y = VERGE + top(x, z)
            if s == 0: y -= .5
            if j <= 1: z += (.25 - eaten(x)) if not j else -.05
            if j >= nz - 1: z -= (.1 - eaten(x + 50)) if j == nz else -.05
            y -= .5 * (1 - smooth(0, .5, min(z0 - z, z - z1) - .1)) * max(0, n3(x, z, 30, .9)); v.append((x, -z, y))
    f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)]
    m = bpy.data.meshes.new('floor'); m.from_pydata(v, [], f); m.materials.append(FLOOR); m.shade_smooth(); put(m, 0, 0, 0, name='floor')
    def body(b, deep, cell, rough, seed):
        """The rock under a floor, as deep as it is looked at closely."""
        t = b['y'] + b['h']['y']; h = min(deep, b['h']['y'] * 2); bb = {**b, 'y': t - h / 2, 'h': {**b['h'], 'y': h / 2}}; me = carve(bb, cell, rough, seed)
        for p in me.vertices:  # under its brink it draws back, and the scanned cliff stands before it
            k = 1 - .9 * smooth(.5, 2.6, h / 2 - p.co.z) / max(1.8, min(b['h']['x'], b['h']['z'])); p.co.x *= 1 - (1 - k) * min(1, 4 / b['h']['x']); p.co.y *= k
        for p in me.vertices:
            if p.co.z > h / 2 - .4: x, z = p.co.x + b['x'], -(p.co.y - b['z']); p.co.z += top(x * 1.7 + 9, -552 - abs(z * 1.3 + 700) % 20) - .02
        q = bmesh.new(); bmesh.ops.create_cube(q, size=1); bmesh.ops.scale(q, vec=(b['h']['x'] * 2 - 3, b['h']['z'] * 2 - 3, 60), verts=q.verts)
        for ax, reach in enumerate((b['h']['x'] - 1.5, b['h']['z'] - 1.5, 30)):  # cut small, so that the bake finds it dark behind the cladding and not lit from its far corners
            for i in range(1, int(reach)): bmesh.ops.bisect_plane(q, geom=q.verts[:] + q.edges[:] + q.faces[:], plane_co=[(-reach + 2 * i * reach / int(reach)) if k == ax else 0 for k in range(3)], plane_no=[float(k == ax) for k in range(3)])
        for v in q.verts: v.co += Vector((v.co.x, v.co.y, 0)).normalized() * .9 * n3(v.co.x + b['x'], v.co.y + v.co.z * .4, seed, .35)
        m2 = bpy.data.meshes.new('rock'); q.to_mesh(m2); q.free(); m2.materials.append(ROCK); put(m2, b['x'], -b['z'], t - h - 29.8 if b['h']['y'] > 5 else t - 33, name='rock') if b['h']['y'] > 5 else None
        return put(me, bb['x'], -bb['z'], bb['y'], name='rock')
    def cladding(b, side, y, s, up, thick, deep_from, seed, n=1, mesh=None, flush=False):
        """Scanned cliff laid against one side of a box, its head at height `y`."""
        a, e = size(FACE); L, D, H_ = e[0] - a[0], e[1] - a[1], e[2] - a[2]; ex, ez = side; W = b['h']['z'] if ex else b['h']['x']; out = b['h']['x'] if ex else b['h']['z']; R2 = random.Random(seed)
        for i in range(n):
            t = -W + 2 * W * (i + .5) / n; w = 2 * W / n * 1.22; h = up * R2.uniform(.9, 1.12); x = b['x'] + (ex * out if ex else t); z = b['z'] + (ez * out if ez else t); yaw = {(0, 1): 0, (1, 0): pi / 2, (0, -1): pi, (-1, 0): -pi / 2}[(ex, ez)] + R2.uniform(-.06, .06); flip = R2.choice((-1, 1))
            me = (mesh or FACE).copy(); lift = .22 * h if flush else 0; head = h - lift - .05
            if flush:  # its own ragged head stands above the floor, and is broken off level there
                for p in me.vertices: zz = p.co.z * h / H_; o = -p.co.y * thick / D + deep_from; p.co.z = min(zz, head - (.1 + .75 * o if o > 0 else -1.1 * o) - .3 * max(0, n3(p.co.x * w / L + x, seed, 3, .9))) * H_ / h
            put(me, x + ex * deep_from, -(z + ez * deep_from), y - h + lift, yaw, name='cliff', sc3=(flip * w / L, thick / D, h / H_))
    big = {('v' if b['h']['x'] == 35 else 's' if b['matter'] == 'rock' and b['h']['y'] == 30 else 'foot' if b['matter'] == 'rock' else f"{b['x']:.0f}{b['z']:.0f}") + (str(i) if b['h']['y'] == 30 else ''): b for i, b in enumerate(boxes)}; print(list(big))
    V_ = big['v']; body({**V_, 'h': {**V_['h'], 'x': 34.6, 'z': 9.7}, 'y': V_['y'] - .22}, 9, .42, .8, 2.2)
    for r_, (y, up, th, o_) in enumerate(((VERGE, 17, 3.0, .75), (-55, 26, 6, 1.5), (-80, 40, 9, 2.2), (-116, 50, 11, 3.4))): cladding(V_, (0, -1), y, 1, up, th, o_, 5 + r_, 5 if r_ < 2 else 3, FACE if r_ < 2 else WALL, not r_)
    for r_, (y, up, th, o_) in enumerate(((VERGE, 18, 3, .4), (-56, 34, 7, 1.4))): cladding(V_, (-1, 0), y, 1, up, th, o_, 15 + r_, 1, FACE, not r_)
    for i, (k, b) in enumerate((k, b) for k, b in big.items() if k[0] == 's'):  # the stacks
        t = b['y'] + b['h']['y']; body(b, 7, .26, .3, i * 7.7 + 1)
        for q, side in enumerate(((0, 1), (1, 0), (0, -1), (-1, 0))):
            cladding(b, side, t, 1, R.uniform(10, 13), 1.7, .55, 40 + i * 8 + q, 1, FACE, True); cladding(b, side, t - 7.2, 1, R.uniform(17, 21), 3.4, 1.1, 90 + i * 8 + q, 1, WALL); cladding(b, side, t - 23, 1, 38, 5, 1.2, 140 + i * 8 + q, 1, CLT)
            x, z = (b['x'] + side[0] * b['h']['x'], b['z'] + side[1] * b['h']['z'])
            for _ in range(2): j = R.uniform(-.8, .8); crag(x + (j * b['h']['x'] if side[1] else side[0] * .1), z + (j * b['h']['z'] if side[0] else side[1] * .1), t - R.uniform(2.2, 4.2), R.uniform(1.6, 3), R.uniform(1.6, 3), R.uniform(1.4, 2.1), R.uniform(0, 6))
        for cx in (-1, 1):  # corners fallen away
            for cz in (-1, 1): crag(b['x'] + cx * (b['h']['x'] - .1), b['z'] + cz * (b['h']['z'] - .1), t - R.uniform(3.6, 5), R.uniform(1.7, 2.9), R.uniform(1.7, 2.9), R.uniform(3.4, 4.7), R.uniform(0, 6))
    for k, b in big.items():  # the spur he comes down by, and the tongue of rock the beast lies against
        if k in ('40-563', '40-577'): body(b, 10, .34, .35, b['z'] * .1); t = b['y'] + b['h']['y']; [cladding(b, s_, t, 1, 16, 2.4, .55, 200 + int(b['z']) % 9 + s_[0], 1, FACE, True) for s_ in ((1, 0), (-1, 0), (0, -1))]; [cladding(b, s_, t - 11, 1, 40, 6, .8, 230 + s_[0], 1, WALL) for s_ in ((1, 0), (-1, 0), (0, -1))]
        elif k == '40-592': body(b, 4, .24, .5, 8.8); [crag(b['x'] + R.uniform(-1.6, 1.6), b['z'] - 7 + i * 3.4, b['y'] - 4.6, R.uniform(4, 5), R.uniform(4, 5.5), R.uniform(3.4, 4.2), i * 1.9) for i in range(5)]
        elif k == '48-553': body(b, 14, .4, .9, 4.4); [crag(b['x'] - 12 + i * 4, b['z'] + (.7 if i % 2 else -.7), SAND - 1, R.uniform(4, 6), R.uniform(2.4, 3.2), R.uniform(5, 8.2), i * 2.3) for i in range(7)]
    x = -35.5
    while x < 35:  # the step up out of the sand: fallen blocks shouldered against it, never higher than it
        w = R.uniform(1.6, 4.2)
        if abs(x + 16) > 3.6: crag(x + w / 2, -551.9 + R.uniform(-.1, .35), SAND - R.uniform(.5, .9), w * 1.2, R.uniform(1.4, 2.4), R.uniform(1.7, 2.55), R.uniform(0, 6))
        x += w * .8
    x = -34.0
    while x < 34:  # and along the lip, torn teeth that hang below it
        w = R.uniform(1.4, 3.6); crag(x + w / 2, -572.1 - R.uniform(0, .5), VERGE - R.uniform(2.6, 3.6), w * 1.25, R.uniform(1.6, 2.8), R.uniform(2, 2.75), R.uniform(0, 6)); x += w * R.uniform(.7, 1.3)
    SM.materials.clear(); SM.materials.append(ROCK)
    for _ in range(520):  # small stones: along the lips and against what stands there; swept thin where people fight
        x = R.uniform(-34, 34); u = R.random() ** 2.6; z = -552.6 - u * 9 if R.random() < .5 else -571.5 + u * 9
        if abs(x + 16) > 2.4: s = R.uniform(.05, .26) * (1.2 - u); put(SM, x, -z, VERGE + top(x, z) + s * .12, R.uniform(0, 6.3), s, 'rock', (R.uniform(-.8, .8), R.uniform(-.8, .8)))
    # ---- the well: three great steps of wall, each further back than the one below ----
    a, e = size(FACE); L, D, H_ = e[0] - a[0], e[1] - a[1], e[2] - a[2]
    for r_, (rad, foot, h, s, n) in enumerate(((58, -164, 62, 3.0, 11), (70, -108, 64, 3.5, 13), (88, -58, 62, 4.3, 14), (118, -14, 58, 5.6, 14))):
        for i in range(n):
            an = 2 * pi * (i + .5 * (r_ % 2)) / n + R.uniform(-.06, .06); rr = rad + R.uniform(-2.5, 4); x, y = WELL.x + math.sin(an) * rr, WELL.y + math.cos(an) * rr
            if y < 574 + (8 if r_ < 1 else 0) and (-52 < x < 60 or r_ > 1): continue
            up = h * R.uniform(.82, 1.3) if r_ else h * 1.05; put(WALL, x, y, foot, -an + R.uniform(-.16, .16), name='cliff', sc3=(R.choice((-1, 1)) * s, s * .95, up / H_)); HULL = thin(FACE, 420) if not i and not r_ else HULL; put(HULL, x + math.sin(an) * s * 1.6, y + math.cos(an) * s * 1.6, foot - 2, -an, name='cliff', sc3=(s * 1.15, s * .8, up * 1.0 / H_))
    for x, y, foot, s, h, yaw in ((58, 563, -92, 2.2, 47, .1), (84, 570, -96, 2.6, 60, .25), (-50, 562, -92, 2.0, 46, -.15), (-72, 566, -96, 2.4, 58, -.3)): put(WALL, x, y, foot, pi + yaw, name='cliff', sc3=(s, s, h / H_)); [crag(x + R.uniform(-9, 9), -y + 1 + R.uniform(-2, 1), SAND - 1, R.uniform(5, 9), R.uniform(4, 7), R.uniform(3, 7), R.uniform(0, 6)) for _ in range(5)]
    # What burns, for the bake: the plain behind, and the fire that comes down over it.
    for (vs, name) in (([(-90, 440, SAND), (90, 440, SAND), (90, 551, SAND), (-90, 551, SAND)], 'lit'), ([(-90, 546, SAND), (-90, 546, SAND + 16), (90, 546, SAND + 16), (90, 546, SAND)], 'lit')): m = bpy.data.meshes.new(name); m.from_pydata(vs, [], [(0, 1, 2, 3)]); m.materials.append(LIT); put(m, 0, 0, 0, name=name)
    BRINK_SHOTS = (((-10, -41.6, -554), (-6, -43.5, -590)), ((14, -42, -553), (-20, -45, -585)), ((0, -39, -590), (-10, -43, -560)), ((24, -40, -566), (60, -60, -680)), ((30, -90, -600), (10, -60, -572)))
    BRINK_EYES = [Vector((x, y, z)) for x in (-30, 0, 30) for y in (500, 540, 555, 568) for z in (-43, -36)] + [Vector((x, y, -36)) for x in (-20, 0) for y in (589,)] + [Vector((30 + 24 * math.sin(q), 628 + 24 * math.cos(q), z)) for q in (0, 1.57, 3.14, 4.71) for z in (-40, -70, -100, -130)] + [Vector((40, 598, -44)), Vector((36, 636, -147)), Vector((18, 660, -147))]

# ---- light ----
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; T = w.node_tree; bg = T.nodes['Background']; tc = T.nodes.new('ShaderNodeTexCoord'); sx = T.nodes.new('ShaderNodeSeparateXYZ'); ra = T.nodes.new('ShaderNodeValToRGB'); T.links.new(tc.outputs['Generated'], sx.inputs[0]); T.links.new(sx.outputs[2], ra.inputs[0]); T.links.new(ra.outputs[0], bg.inputs[0]); E = ra.color_ramp.elements
north = T.nodes.new('ShaderNodeMapRange'); T.links.new(sx.outputs[1], north.inputs[0]); north.inputs[1].default_value = -.1; north.inputs[2].default_value = 1; north.inputs[3].default_value = .18; north.inputs[4].default_value = 2.2; (T.links.new(north.outputs[0], bg.inputs[1]) if RIVER else None)  # over the river the fire of the sand burns beyond the wood, to the north
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); col.objects.link(sun); sun.data.color = (.66, .78, 1); sun.data.angle = .02; sun.rotation_euler = Vector((.5, .6, .62) if BRINK else (-.6, -.42, .6)).to_track_quat('Z', 'Y').to_euler()
GLOW = GLOW if BRINK else []
def light(kind):
    on = kind in ('sky', 'both'); fire = kind in ('fire', 'both')
    E[0].position = 0; E[1].position = 1
    E[0].color = (.0, .0, .0, 1) if kind == 'sky' else ((.03, .012, .006, 1) if BRINK else (.30, .10, .026, 1)) if kind != 'sun' else (0, 0, 0, 1); E[1].color = (.40, .52, .78, 1) if kind == 'sky' else (.09, .03, .01, 1) if kind == 'fire' else (.22, .27, .4, 1) if kind == 'both' else (0, 0, 0, 1)
    bg.inputs[1].default_value = 1; north.inputs[3].default_value, north.inputs[4].default_value = (.18, 2.2) if fire else (1, 1); (setattr(SEA.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'], 'default_value', .3 if fire else 0) if RIVER else None); [setattr(q.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'], 'default_value', k if fire else 0) for q, k in GLOW]; sun.data.energy = 2.6 if kind in ('sun', 'both') else 0; SANDM.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .55 if kind == 'fire' else .06 if kind == 'both' else 0
sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.max_bounces = 5
print('triangles', sum(len(o.data.polygons) * (1 if o.name.split('.')[0] in ('cliff', 'boulder') else 2) for o in sc.objects if o.type == 'MESH'), 'objects', len(sc.objects), flush=True)
if MODE == 'render':
    light('both'); sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = 1.2; cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); col.objects.link(cam); sc.camera = cam; cam.data.angle = 1.25; cam.data.clip_end = 500; sc.render.resolution_x, sc.render.resolution_y = 960, 540
    for i, (p, t) in enumerate((((-12, -41, -416), (-10, -44.5, -470)), ((-22, -44, -430), (-31, -43.5, -462)), ((4, -41.5, -520), (-18, -45, -490))) if ON_SAND else BRINK_SHOTS if BRINK else (((-8, -43.4, -190), (-8, -44, -240)), ((14, -43, -205), (-10, -42, -227)), ((-6, -41, -262), (-20, -43, -277)))):
        cam.location = (p[0], -p[2], p[1]); cam.rotation_euler = (Vector((t[0], -t[2], t[1])) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{OUT}/{PLACE}-{i}.png'; bpy.ops.render.render(write_still=True)
    sys.exit()

# ---- bake ----
dg = bpy.context.evaluated_depsgraph_get(); obs = {}
GROUPS = {'floor': FLOOR, 'rock': ROCK, 'boulder': SCAN, 'cliff': CLM, 'lit': LIT} if BRINK else {'sand': SANDM, 'rock': ROCK, 'stone': STONE, 'boulder': SCAN, 'cliff': CLM, **({} if ON_SAND else {'marble': MARBLE, 'bob': MARBLE, 'sea': SEA})}
EYES = BRINK_EYES if BRINK else [Vector((x, y, z)) for x in (-56, 0, 56) for y in (396, 440, 480, 520, 552) for z in (SAND + .4, SAND + 9)] + [Vector((x, y, -22)) for x in (28, 43, 58) for y in (440, 456, 472)] + [Vector((x, y, SAND + z)) for x in (-24, 0, 24) for y, z in ((372, 1.5), (384, 4), (396, 8))] if ON_SAND else [Vector((x, y, z)) for x in (-34, 0, 34) for y in (170, 196, 225, 250, 276, 296) for z in (SAND + 1, SAND + 11)]
def buried(c): return c.z < -168 if BRINK else c.z < (sand(min(X, max(-X, c.x)), -c.y) - .25 if ON_SAND or c.y < 199 else BLOOD - .7)
for g in GROUPS:
    q = bmesh.new()
    for o in [o for o in sc.objects if o.type == 'MESH' and o.name.split('.')[0] == g]: me = o.data.copy(); me.transform(o.matrix_world); q.from_mesh(me); bpy.data.meshes.remove(me)
    q.normal_update()
    if g not in ('sand', 'sea', 'floor', 'lit'):  # what no eye can see is not shipped
        bmesh.ops.delete(q, geom=[f for f in q.faces if buried(max((v.co for v in f.verts), key=lambda c: c.z) if g in ('marble', 'bob') else f.calc_center_median()) or f.normal.z < -.8 and g == 'stone' or all((e - f.verts[0].co).dot(f.normal) < -.02 for e in EYES)], context='FACES')
    if g != 'sand': bmesh.ops.triangulate(q, faces=q.faces[:])
    me = bpy.data.meshes.new(g); q.to_mesh(me); q.free(); me = thin(me, 72000 if g == "stone" else 110000) if g == "stone" or BRINK and g == "rock" else me; me.materials.clear(); me.materials.append(GROUPS[g]); me.shade_smooth(); (me.set_sharp_from_angle(angle=.62) if g == 'stone' else None); obs[g] = me; print(g, len(me.polygons), flush=True)
for o in [q for q in sc.objects if q.type == 'MESH']: bpy.data.objects.remove(o)
obs = {g: put(me, 0, 0, 0, name=g) for g, me in obs.items()}; vl = bpy.context.view_layer; N = 1536
def only(o): [q.select_set(False) for q in sc.objects]; o.select_set(True); vl.objects.active = o
o = obs.get('sand'); L = o and o.data.uv_layers.new(name='UVMap')
for l in o.data.loops if o else (): c = o.data.vertices[l.vertex_index].co; L.data[l.index].uv = ((c.x + X) / (2 * X), (c.y + Z0) / (Z0 - Z1))
sc.cycles.use_denoising = False; bk = sc.render.bake; bk.margin = 2; res = {}
for k, flt in (('sky', {'DIRECT', 'INDIRECT'}), ('sun', {'INDIRECT'}), ('fire', {'DIRECT', 'INDIRECT'})):
    light(k); sc.cycles.samples = SAMPLES if k != 'sun' else SAMPLES // 2
    for g, o in obs.items():
        only(o); me = o.data
        if g == 'sand':
            im = bpy.data.images.new(f'{g}-{k}', N, N, float_buffer=True, is_data=True); nd = SANDM.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = im; nd.select = True; SANDM.node_tree.nodes.active = nd
            bpy.ops.object.bake(type='DIFFUSE', pass_filter=flt, target='IMAGE_TEXTURES'); a = np.empty(N * N * 4, 'f'); im.pixels.foreach_get(a); res[g, k] = a.reshape(N, N, 4)
        else:
            c = me.color_attributes.get('B') or me.color_attributes.new('B', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = c; bpy.ops.object.bake(type='DIFFUSE', pass_filter=flt, target='VERTEX_COLORS'); a = np.empty(len(me.vertices) * 4, 'f'); me.color_attributes['B'].data.foreach_get('color', a); res[g, k] = a.reshape(-1, 4)
        print('baked', g, k, [round(float(np.percentile(res[g, k][..., :3], p)), 3) for p in (50, 99)], flush=True)
W = np.array([.5, .4, .1], 'f')
for g, o in obs.items():
    cold = res[g, 'sky'][..., :3] + res[g, 'sun'][..., :3]; fire = res[g, 'fire'][..., :3] @ W
    if g == 'sand': np.savez_compressed(f'{OUT}/lm-{PLACE}.npz', cold=cold, fire=fire); continue
    me = o.data; e = np.empty(len(me.edges) * 2, 'i'); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); q = np.concatenate([cold, fire[:, None]], 1)
    for _ in range(2): s = q.copy(); n = np.ones(len(q)); np.add.at(s, e[:, 0], q[e[:, 1]]); np.add.at(s, e[:, 1], q[e[:, 0]]); np.add.at(n, e[:, 0], 1); np.add.at(n, e[:, 1], 1); q = s / n[:, None]
    q[:, 3] /= .5; q = np.sqrt(np.clip(q, 0, 1)); me.color_attributes['B'].data.foreach_set('color', q.astype('f').ravel())
q = bmesh.new()  # shadows are cast by a plain double
for g, n in (('rock', 14000), ('boulder', 6000)) if BRINK else (('rock', 9000), ('stone', 16000), *(() if ON_SAND else (('marble', 9000),))): q.from_mesh(thin(obs[g].data, n))
me = bpy.data.meshes.new('shade'); q.to_mesh(me); [me.color_attributes.remove(l) for l in me.color_attributes[:]]; obs['shade'] = put(me, 0, 0, 0, name='shade')
for m in bpy.data.materials: m.node_tree.nodes.clear()

if BRINK: bpy.data.objects.remove(obs.pop('lit'))
if RIVER: bpy.data.objects.remove(obs['sea']); obs['bob'].data.transform(Matrix.Translation((-21.4, -258, 46.5)))
[q.select_set(q.type == 'MESH') for q in sc.objects]; bpy.ops.export_scene.gltf(filepath=f'{OUT}/{PLACE}-raw.glb', use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT', export_yup=True, export_apply=False, export_tangents=False)
