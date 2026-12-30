"""Builds the green meadow of Limbo (Inferno 4.106-120) from its own boxes and CC0 scans (Poly Haven), and bakes what its one fire does after the first strike.
Run: node tools/places/limbo_boxes.ts boxes.json; python3 tools/places/limbo.py <sources> <boxes.json> <out> <render|bake> [samples] [views]
Blender axes: x right, y north (game -z), z up; the meadow's grass lies at z = 0. One unit is one metre."""
import bpy, bmesh, sys, math, glob, random, os, json
import numpy as np
from mathutils import Vector, Matrix, noise
from math import pi, sin, cos
SRC, BOX, OUT, MODE = sys.argv[1:5]; SAMPLES = int(sys.argv[5]) if len(sys.argv) > 5 else 32
R = random.Random(4); BASE = 70.0; D = json.load(open(BOX)); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection
FIRE = (0, 0, 8.4)  # must agree with LAMP in src/render/props/limbo/place.ts

# ---- materials: only for judging and baking here; the game brings its own ----
def tiled(name, src, scale, tint=(1, 1, 1), metal=0.0, rough=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Metallic'].default_value = metal
    if not src: b.inputs['Base Color'].default_value = (*tint, 1); b.inputs['Roughness'].default_value = rough or .6; return m
    f = lambda k: next((q for q in glob.glob(f'{SRC}/{src}/**/*', recursive=True) if k in os.path.basename(q)), None); uv = t.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'; mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / scale,) * 3; t.links.new(uv.outputs[0], mp.inputs[0])
    def tex(p, data): n = t.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(p, check_existing=True); n.image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; t.links.new(mp.outputs[0], n.inputs[0]); return n
    mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; t.links.new(tex(f('_diff_'), False).outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*tint, 1); t.links.new(mx.outputs[2], b.inputs['Base Color'])
    n = t.nodes.new('ShaderNodeNormalMap'); t.links.new(tex(f('_nor_gl_'), True).outputs[0], n.inputs[1]); t.links.new(n.outputs[0], b.inputs['Normal']); s = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(tex(f('_arm_') or f('_rough_'), True).outputs[0], s.inputs[0]); t.links.new(s.outputs[1], b.inputs['Roughness']); return m
ASHLAR = tiled('ashlar', 'large_sandstone_blocks_01', 2.0, (.86, .8, .74)); STONE = tiled('stone', 'cracked_concrete', 2.2, (.92, .82, .7)); PAVE = tiled('paving', 'monastery_stone_floor', 3.0, (.9, .82, .74)); EARTH = tiled('earth', 'leafy_grass', 2.0, (.42, .55, .26)); BRONZE = tiled('bronze', None, 1, (.34, .2, .09), .85, .42); WOOD = tiled('wood', None, 1, (.16, .1, .06), 0, .8); LINE = tiled('line', None, 1, (.75, .62, .42), 0, .5)

# ---- shapes, each in its own frame ----
def finish(name, v, f, mat, uvs=None, smooth=False):
    m = bpy.data.meshes.new(name); m.from_pydata(v, [], f); m.update(); boxuv(m) if uvs is None else None; m.materials.append(mat); m.shade_smooth() if smooth else None; return m
def boxuv(m, off=(0, 0)):
    uv = (m.uv_layers.get('UVMap') or m.uv_layers.new(name='UVMap')).data
    for p in m.polygons:
        n = p.normal; a = max(range(3), key=lambda k: abs(n[k]))
        for l in p.loop_indices: c = m.vertices[m.loops[l].vertex_index].co; q = (c.y, c.z) if a == 0 else (c.x, c.z) if a == 1 else (c.x, c.y); uv[l].uv = (q[0] + off[0], q[1] + off[1])
def block(w, d, h, mat=None, chip=.05, cell=.36, bev=.022):
    """One dressed stone with worn, broken edges, centred."""
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1); bmesh.ops.scale(b, vec=(w, d, h), verts=b.verts); bmesh.ops.bevel(b, geom=b.edges[:], offset=min(bev, min(w, d, h) * .2), segments=1, affect='EDGES')
    for ax, L in ((0, w), (1, d), (2, h)):
        k = max(1, round(L / cell))
        for i in range(1, k): c = [0, 0, 0]; n = [0, 0, 0]; c[ax] = -L / 2 + L * i / k; n[ax] = 1; bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=c, plane_no=n)
    o = Vector((R.uniform(0, 90), R.uniform(0, 90), R.uniform(0, 90)))
    for v in b.verts:
        e = sorted((w / 2 - abs(v.co.x), d / 2 - abs(v.co.y), h / 2 - abs(v.co.z)))[1]; edge = max(0, 1 - e / .14); q = noise.noise(v.co * 2.3 + o) + .6 * noise.noise(v.co * 6 + o); v.co -= v.co.normalized() * (chip * edge * max(0, .3 + q) + .008 * q)
    m = bpy.data.meshes.new('block'); b.to_mesh(m); b.free(); boxuv(m, (R.uniform(0, 9), R.uniform(0, 9))); m.materials.append(mat or STONE); return m
def lathe(prof, seg, mat, rough=0.0, flute=0.0, flutes=0, smooth=True):
    v, f = [], []; s = R.uniform(0, 50)
    for r, z in prof:
        for i in range(seg): a = 2 * pi * i / seg; q = r * (1 - (flute * (.5 + .5 * cos(a * flutes)) if flutes and r > .3 else 0)); p = Vector((q * cos(a), q * sin(a), z)); w = noise.noise(p * 1.7 + Vector((s, 3, 1))) + .5 * noise.noise(p * 5); v.append(p + Vector((cos(a), sin(a), .3)) * rough * w)
    for j in range(len(prof) - 1):
        for i in range(seg): k = (i + 1) % seg; f.append((j * seg + i, j * seg + k, (j + 1) * seg + k, (j + 1) * seg + i))
    m = finish('lathe', v, f, mat, smooth=smooth); uv = m.uv_layers['UVMap'].data
    for p in m.polygons:
        i, j = p.index % seg, p.index // seg; r = max(prof[j][0], .2)
        for l, (di, dj) in zip(p.loop_indices, ((0, 0), (1, 0), (1, 1), (0, 1))): uv[l].uv = ((i + di) / seg * 2 * pi * r, prof[j + dj][1])
    return m
def tube(pts, r0, r1, seg, mat):
    v, f = [], []; P = [Vector(p) for p in pts]; n = len(P)
    for i, p in enumerate(P):
        d = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized(); a = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).normalized(); b = d.cross(a); r = r0 + (r1 - r0) * i / (n - 1); v += [p + (a * cos(2 * pi * k / seg) + b * sin(2 * pi * k / seg)) * r for k in range(seg)]
    for i in range(n - 1):
        for k in range(seg): f.append((i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k))
    return finish('tube', v, f, mat, smooth=True)
def slab(x0, x1, y0, y1, z, mat, cell=1.2, wave=.012):
    """A floor, laid a finger's breadth out of true."""
    nx, ny = max(1, round((x1 - x0) / cell)), max(1, round((y1 - y0) / cell)); v = [(x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny, z + wave * noise.noise(Vector((i * 1.3 + z, j * 1.3 + x0, 2)))) for j in range(ny + 1) for i in range(nx + 1)]; f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    m = finish('slab', v, f, mat); boxuv(m, (R.uniform(0, 9), R.uniform(0, 9))); return m

class Site:
    """Puts shapes down in the frame of one box: x along it, y out of its front, z up from the grass (or from its own middle, for things that move)."""
    def __init__(s, x, y, z, yaw, group='stone'): s.M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z'); s.group = group
    def put(s, m, x=0, y=0, z=0, yaw=0, tilt=(0, 0)): o = bpy.data.objects.new('piece', m); o.matrix_world = s.M @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(tilt[0], 4, 'X') @ Matrix.Rotation(tilt[1], 4, 'Y'); col.objects.link(o); o['group'] = s.group; return o
    def face(s, w, h, x, y, z0, yaw, off=None, mat=None):
        """A flat stretch of coursed wall looking along -y before it is turned."""
        k = max(1, round(w / 1.6)); q = max(1, round(h / 1.6)); v = [(-w / 2 + w * i / k, 0, h * j / q) for j in range(q + 1) for i in range(k + 1)]; f = [(j * (k + 1) + i, j * (k + 1) + i + 1, (j + 1) * (k + 1) + i + 1, (j + 1) * (k + 1) + i) for j in range(q) for i in range(k)]; m = finish('face', v, f, mat or ASHLAR); boxuv(m, off or (R.randrange(8) * .5 + R.uniform(0, .3), 0)); return s.put(m, x, y, z0, yaw)
    def round(s, hx, hy):
        """The four sides of a box: (width, x, y, turn)."""
        return ((2 * hx, 0, -hy, 0), (2 * hy, hx, 0, pi / 2), (2 * hx, 0, hy, pi), (2 * hy, -hx, 0, -pi / 2))
    def course(s, w, x, y, z, yaw, h, out, lo=.7, hi=1.3, deep=.4, mat=None, chip=.05, skip=0.0):
        """A row of separate stones along one side, standing `out` from it."""
        a = -w / 2 - out; end = w / 2 + out; M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(yaw, 4, 'Z')
        while a < end - .05:
            L = min(R.uniform(lo, hi), end - a); L = end - a if end - a - L < lo * .5 else L; p = M @ Vector((a + L / 2, deep / 2 - out, z + h / 2))
            if R.random() >= skip: s.put(block(L - .012, deep, h - .01, mat, chip), p.x, p.y, p.z, yaw)
            a += L
    def holds(s, hx, hy, h):
        """Stones left standing out of the wall, polished by hands: this is how you know that a face can be climbed."""
        for w, x, y, yaw in s.round(hx, hy):
            M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(yaw, 4, 'Z'); z = .5; j = 0
            while z < h - .45:
                for i in range(max(1, round(w / 1.15))): n = max(1, round(w / 1.15)); p = M @ Vector((-w / 2 + (i + .5) * w / n + (.2 if j % 2 else -.2) + R.uniform(-.1, .1), -.02, z)); s.put(block(R.uniform(.34, .52), .2, .13, PALE, .03, .2), p.x, p.y, p.z, yaw)
                z += .62; j += 1
    def pier(s, hx, hy, h, foot=True, crown=True, body=None):
        """Dressed and moulded on all sides: a footing, coursed ashlar with quoins, a cornice, and a paved top."""
        q = .0; e = .05
        for w, x, y, yaw in s.round(hx - e, hy - e): s.face(w, h - .2, x, y, 0, yaw, mat=body)
        for cx in (-1, 1):
            for cy in (-1, 1):
                z = .42 if foot else 0; j = 0
                while z < h - .55: a, b = (.62, .4) if j % 2 else (.4, .62); a = min(a, hx); b = min(b, hy); s.put(block(a, b, .488, None, .055, .3), cx * (hx - a / 2 + .012), cy * (hy - b / 2 + .012), z + .25); z += .5; j += 1
        for w, x, y, yaw in s.round(hx, hy):
            if foot: s.course(w, x, y, 0, yaw, .42, .07)
            if crown: s.course(w, x, y, h - .55, yaw, .22, .05, .9, 1.6); s.course(w, x, y, h - .33, yaw, .33, .12, .9, 1.7)
        s.put(slab(-hx + .2, hx - .2, -hy + .2, hy - .2, h - .004, PAVE))
PALE = tiled('worn', 'cracked_concrete', 2.2, (1.15, 1.04, .9))

at = lambda b, z=None, g='stone': Site(b['c'][0], -b['c'][2], (0 if z is None else z), b['yaw'], g)
Lb = D['L']; by = lambda st: [b for b in Lb if b['st'] == st]; top = lambda b: b['c'][1] + b['h'][1] - BASE

# ---- the ground: trodden where feet have gone round the fire ----
n = 72; S = 25.6; v = []; f = []
for j in range(n + 1):
    for i in range(n + 1): x = -S + 2 * S * i / n; y = -S + 2 * S * j / n; v.append((x, y, .03 * noise.noise(Vector((x * .3, y * .3, 1))) - .015))
for j in range(n):
    for i in range(n):
        a = j * (n + 1) + i
        if min(math.hypot(*v[k][:2]) for k in (a, a + 1, a + n + 2, a + n + 1)) < 25.4: f.append((a, a + 1, a + n + 2, a + n + 1))
Site(0, 0, 0, 0, 'ground').put(finish('ground', v, f, EARTH, smooth=True))

# ---- the seventh wall, from inside: a blind arcade between piers, a string course, a coping, and battlements beyond the walk ----
def arcade(s, w, H):
    """One bay: the arch is cut into the wall, and a second wall shows at its back."""
    y = 1.5; T = pi; r = 1.92; spring = 2.0; deep = .42; N = 18; hw = w / 2; arc = [(-r, 0)] + [(-r * cos(pi * i / N), spring + r * sin(pi * i / N)) for i in range(N + 1)] + [(r, 0)]
    off = (R.randrange(8) * .5 + .13, 0); v = []; f = []
    def P(x, z, d=0): v.append((-x, y - d, z)); return len(v) - 1
    ring = [P(x, z) for x, z in arc]; back = [P(x, z, deep) for x, z in arc]; L0, L1, R1, R0 = P(-hw, 0), P(-hw, H), P(hw, H), P(hw, 0); m = len(arc); half = m // 2; T0 = P(0, H)
    f.append((L0, ring[0], ring[1])); f.append((L0, ring[1], L1)); f += [(L1, ring[i], ring[i + 1]) for i in range(1, half // 2 + 2)]; k = half // 2 + 2; f.append((L1, ring[k], T0)); f += [(T0, ring[i], ring[i + 1]) for i in range(k, m - 1 - k)]; e = m - 1 - k; f.append((T0, ring[e], R1)); f += [(R1, ring[i], ring[i + 1]) for i in range(e, m - 2)]; f.append((R1, ring[m - 2], R0)); f.append((R0, ring[m - 2], ring[m - 1]))
    q = finish('bay', v, f, ASHLAR); boxuv(q, off); s.put(q)
    q = finish('reveal', [tuple(v[i]) for i in ring + back], [(i, i + m, i + 1 + m, i + 1) for i in range(m - 1)], STONE); s.put(q)
    bk = finish('niche', [(-x, y - deep, z) for x, z in arc], [tuple(reversed(range(m)))], ASHLAR); boxuv(bk, (off[0] + 1.1, .5)); s.put(bk)
    for i in range(13):  # the ring of the arch, each stone cut to its place
        a = pi * (i + .5) / 13; c = r + .21 + (.05 if i == 6 else 0); s.put(block(.46, .24, .42 + (.1 if i == 6 else 0), None, .045, .3), -(-c * cos(a)), y - .02, spring + c * sin(a), 0, (0, -(a - pi / 2)))
    for x in (-1, 1): s.put(block(.55, .5, .2, None, .04), x * (r + .1), y - .02, spring - .06); s.put(block(.42, .34, spring - .2, None, .04), x * (r + .16), y - .02, (spring - .2) / 2)
gate = D['gate'][1] % 360
for b in by('wall'):
    s = at(b); H = 4.8; w = 2 * 25 * math.tan(pi / 24); a = math.degrees(b['yaw']) % 360; arcade(s, w + .02, H - .3)
    s.put(block(.62, .4, H - .5, None, .05, .5), w / 2, 1.5 - .02, (H - .5) / 2)  # a pier where two bays meet
    s.course(w - .1, 0, 1.5, .0, pi, .34, .06, .8, 1.5, .3)
    s.course(w + .1, 0, 1.5, H - .52, pi, .2, .08, .9, 1.7); s.course(w + .16, 0, 1.5, H - .32, pi, .33, .16, .9, 1.8, .6)
    s.group = 'crown'; s.put(slab(-3.7, 3.7, -1.6, 1.2, H - .004, PAVE))
    if min(abs(a - gate), 360 - abs(a - gate)) > 9:
        for x in (-2.45, -.05, 2.35):  # merlons on the outer edge, some of them down
            if R.random() < .12: s.put(block(1.35, .5, .4, None, .12), x, -1.25, H + .18); s.put(block(.6, .45, .4, None, .1), x + .6, -.6, H + .18, R.uniform(0, 3), (.1, .2)); continue
            s.put(block(1.42, .52, .62, ASHLAR, .06), x, -1.25, H + .3); s.put(block(1.38, .5, .5, ASHLAR, .07), x + R.uniform(-.02, .02), -1.25, H + .86); s.put(block(1.56, .7, .16, None, .05), x, -1.25, H + 1.18)

# ---- what stands on the grass ----
def wreath(r=.44, n=22):
    """Laurel, cut in bronze: "the honoured name of them" (4.76)."""
    v, f = [], []
    for i in range(n):
        for side in (-1, 1):
            a = pi * (i + .5) / n * side - pi / 2 + (.04 if side > 0 else 0); c = Vector((r * cos(a), 0, r * sin(a))); t = Vector((-sin(a), 0, cos(a))) * side; o = Vector((cos(a), 0, sin(a)))
            for lean in (-1, 1): d = (t + o * lean * .75).normalized(); q = d.cross(Vector((0, 1, 0))); k = len(v); v += [c, c + d * .1 + q * .032 - Vector((0, .035, 0)), c + d * .21, c + d * .1 - q * .032 - Vector((0, .035, 0)), c + d * .1 + Vector((0, .01, 0))]; f += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    return finish('wreath', v, f, BRONZE)
def order(s, hx, hy, h):
    """Pilasters round a pier, and a wreath in every other bay. They stand out from it by less than a hand."""
    for w, x, y, yaw in s.round(hx, hy):
        n = max(2, round((w - .5) / 1.75)); M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(yaw, 4, 'Z')
        def lay(m, a, z, d=.0): p = M @ Vector((a, d, z)); s.put(m, p.x, p.y, p.z, yaw)
        for i in range(1, n):
            a = -w / 2 + .25 + (w - .5) * i / n; z = .72
            lay(block(.6, .26, .2, None, .03), a, .54); lay(block(.62, .28, .16, None, .03), a, h - .68); lay(block(.54, .24, .12, None, .03), a, h - .84)
            while z < h - .95: q = min(R.uniform(.8, 1.3), h - .9 - z); q = h - .9 - z if h - .9 - z - q < .4 else q; lay(block(.42, .2, q - .012, None, .035, .4), a, z + q / 2 - .06, .02); z += q
        for i in range(n):
            if i % 2 == (n % 2 == 0): continue
            lay(wreath(), -w / 2 + .25 + (w - .5) * (i + .5) / n, h * .56, .02)
for b in by('dais'): s = at(b); s.pier(b['h'][0], b['h'][2], top(b)); order(s, b['h'][0], b['h'][2], top(b))
for b in by('plinth') + by('prism'): s = at(b); s.pier(b['h'][0], b['h'][2], top(b)); s.holds(b['h'][0], b['h'][2], top(b))
def shaft(r, z0, z1, fl=20): 
    p = [(r, z0)]; z = z0
    while z < z1 - .1: e = min(z1, z + 1.05); p += [(r, z + .03), (r, e - .03), (r * .965, e)]; z = e
    return lathe(p, 48, STONE, .012, .06, fl)
for b in by('number') + by('true'):
    s = at(b); h = top(b); r = b['h'][0]; s.put(lathe([(r * 1.0, 0), (r * 1.0, .16), (r * .97, .2), (r * .99, .27), (r * .95, .34), (r * .84, .4)], 40, STONE, .01)); s.put(shaft(r * .82, .38, h - .6)); s.put(lathe([(r * .8, h - .62), (r * .84, h - .56), (r * .82, h - .5), (r * .98, h - .36), (r * 1.0, h - .3)], 40, STONE, .008)); s.put(block(r * 2 - .02, r * 2 - .02, .3, None, .06, .4), 0, 0, h - .15)
    if b['climb']: s.holds(r * .86, r * .86, h - .3)
for b in by('stump'):
    s = at(b); h = top(b); r = b['h'][0]; m = lathe([(r, 0), (r, .16), (r * .9, .3), (r * .86, .34), (r * .86, h * .62), (r * .84, h - .25), (r * .7, h - .1), (r * .35, h - .16), (.02, h - .05)], 40, STONE, .03, .06, 20); s.put(m)
    for v in m.vertices:
        if v.co.z > h * .7: v.co.z += .22 * noise.noise(v.co * 2.1) - .06
    for i in range(7): a = R.uniform(0, 6.3); q = r + R.uniform(.1, .7); e = R.uniform(.14, .4); s.put(block(e, e * .8, e * .7, None, .1, .2), q * cos(a), q * sin(a), e * .22, R.uniform(0, 3), (R.uniform(-.4, .4), R.uniform(-.4, .4)))
for b in by('step'):
    s = at(b); h = top(b); hx, hy = b['h'][0], b['h'][2]
    if h > 6: s.group = 'crown'; s.M = s.M @ Matrix.Translation((0, 0, 4.8)); s.pier(hx, hy, h - 4.8, False); continue
    s.course(2 * hx, 0, -hy, h - .3, 0, .3, 0, 1.1, 1.9, 2 * hy, chip=.05); [s.face(2 * hy, h - .28, x * (hx - .03), 0, 0, x * pi / 2) for x in (-1, 1)]; s.face(2 * hx - .06, h - .28, 0, hy - .02, 0, pi) if h > 4.7 else None
for b in by('balcony'):
    s = at(b, None, 'crown'); s.M = s.M @ Matrix.Translation((0, 0, top(b) - 1.2)); hx, hy = b['h'][0], b['h'][2]; s.put(slab(-hx + .1, hx - .1, -hy + .1, hy - .1, 1.196, PAVE)); s.put(block(2 * hx - .1, 2 * hy - .1, .8, ASHLAR, .05, .9), 0, 0, .45)
    for w, x, y, yaw in s.round(hx, hy): s.course(w, x, y, .8, yaw, .4, .04, .9, 1.7)
    for y in (-3.5, -1.2): [s.put(block(.42, .9, .7, None, .06), x, y, -.3) for x in (-1.9, -.6, .6, 1.9)]
for b, (w0, z0, z1) in zip(sorted(by('altar'), key=top), ((4.6, 0, .35), (3.9, .35, .7), (3.2, .7, 1.05), (1.2, 1.05, 3.8))):
    s = at(b)
    if z1 < 3: [s.course(w, x, y, z0, yaw, z1 - z0, 0, 1, 1.9, .9) for w, x, y, yaw in s.round(w0, w0)]; s.put(slab(-w0 + .7, w0 - .7, -w0 + .7, w0 - .7, z1 - .006, PAVE))
    else: s.M = s.M @ Matrix.Translation((0, 0, z0)); s.pier(w0, w0, z1 - z0)
BOWL = [(r * .78, z) for r, z in [(.02, 3.7), (.9, 3.74), (1.7, 3.98), (2.25, 4.42), (2.5, 4.95), (2.62, 5.0), (2.66, 5.1), (2.58, 5.14), (2.4, 5.08), (2.1, 4.62), (1.5, 4.3), (.02, 4.2)]]
hearth = Site(0, 0, 0, 0); hearth.put(lathe(BOWL, 64, BRONZE, .012))
for i in range(12): a = i * pi / 6; hearth.put(tube([(1.89 * cos(a), 1.89 * sin(a), 4.75), (1.79 * cos(a), 1.79 * sin(a), 4.4), (1.36 * cos(a), 1.36 * sin(a), 3.96)], .07, .05, 6, BRONZE))
for i in range(26): a = R.uniform(0, 6.3); q = 1.4 * R.random() ** .5; hearth.put(tube([(q * cos(a), q * sin(a), 4.5), (q * cos(a) + R.uniform(-.8, .8), q * sin(a) + R.uniform(-.8, .8), 5.3 + R.uniform(-.2, .5))], .13, .09, 7, WOOD))

# ---- the arch over the way in ----
g = D['gate']; q = math.radians(g[1]); s = Site(g[2] * sin(q), -g[2] * cos(q), 4.8, q, 'crown')
for x in (-3.1, 3.1):
    z = 0
    for i in range(8): s.put(block(1.02 if i % 2 else .96, 1.5, .54, ASHLAR if i % 3 else None, .06), x, 0, z + .27); z += .55
    s.put(block(1.34, 1.8, .3, None, .06), x, 0, z + .15)
for i in range(15):
    a = pi * (i + .5) / 15; c = 3.12 + .1 * (i == 7); s.put(block(.68, 1.42, .92 + (.25 if i == 7 else 0), None if i % 2 else ASHLAR, .06), c * cos(a), 0, 4.68 + c * sin(a), 0, (0, -(a - pi / 2)))

# ---- what each company has about it ----
dais = {b['id'][5:]: b for b in by('dais')}
def on(c, out, t, turn=0, z=5.0): s = at(dais[c]); s.M = s.M @ Matrix.Translation((t, -out, z)) @ Matrix.Rotation(turn, 4, 'Z'); return s
def spear(s, a, b): s.put(tube([a, b], .022, .02, 6, WOOD)); d = (Vector(b) - Vector(a)).normalized(); s.put(tube([Vector(b), Vector(b) + d * .1, Vector(b) + d * .34], .03, .002, 6, BRONZE))
s = on('heroes', 1.9, 0); [spear(s, (.5 * k, -.05 * k, 0), (-.13 * k, .04 * k, 2.5)) for k in (-1, 0, 1)]
SHIELD = [(.55, .0), (.57, .03), (.5, .06), (.44, .09), (.22, .17), (.16, .2), (.02, .22)]
for t in (-1.9, 1.95): on('heroes', 2.1, t).put(lathe(SHIELD, 40, BRONZE), 0, 0, .06, 0, (-1.2, .1 * t))
s = on('others', 1.6, .5); s.put(block(2.3, .66, .14, None, .05), 0, 0, .43); [s.put(block(.3, .56, .36, None, .04), x, 0, .18) for x in (-.8, .8)]; on('others', 2.2, -1.9).put(tube([(0, 0, 0), (.3, 0, .5), (.34, 0, .75), (.27, 0, .95), (.34, 0, 1.15), (.3, 0, 1.4), (0, 0, 1.9)], .022, .018, 6, WOOD))
s = on('makers', 1.5, 0); s.put(lathe([(.42, 0), (.42, .1), (.34, .14), (.14, .22), (.1, .7), (.13, .98), (.02, 1.0)], 28, BRONZE))
for e in range(5): s.put(tube([Matrix.Rotation((0, 1.571, .8, .41, 1.2)[e], 3, 'X') @ Matrix.Rotation((0, 0, .5, 1.2, 2)[e], 3, 'Y') @ Vector((.6 * cos(u * pi / 20), .6 * sin(u * pi / 20), 0)) + Vector((0, 0, 1.6)) for u in range(41)], .02, .02, 6, BRONZE))
s.put(lathe([(.02, -.11), (.08, -.08), (.11, 0), (.08, .08), (.02, .11)], 16, BRONZE), 0, 0, 1.6)
on('family', 1.4, 0).put(block(2.7, 1.9, .24, None, .06), 0, 0, .12)
e = D['EMPTY']; q = math.radians(e['a']); s = Site(e['r'] * sin(q), -e['r'] * cos(q), 0, q)
for i in range(-3, 4): s.put(block(.84, .8, .2, None, .05), i * .86, abs(i) * .12, .52, -i * .1); s.put(block(.5, .6, .44, None, .05), i * .86, abs(i) * .12, .21, -i * .1)
# The post the balance hangs from.
p = by('pan')[0]; px, py = p['c'][0], -p['c'][2]; u = Vector((px, py, 0)).normalized(); o = Vector((px, py, 0)) + u * 4; Site(0, 0, 0, 0).put(tube([o, o + Vector((0, 0, 9.6)), o - u * .5 + Vector((0, 0, 10.8)), o - u * 1.6 + Vector((0, 0, 11.5)), Vector((px, py, 11.6))], .24, .1, 10, BRONZE)); Site(o.x, o.y, 0, 0).put(lathe([(.62, 0), (.62, .3), (.4, .42), (.3, .5)], 24, STONE, .02))

# ---- things that move: each about its own middle, named for the solid it is ----
def moving(b): return Site(0, 0, 0, 0, b['id'])
for b in by('heaven'):
    s = moving(b); hx, hy = b['h'][0], b['h'][1]; q = hx * 1.12; P = [(max(.02, cos(-pi / 2 + j / 14 * pi / 2) * q), hy - .1 + sin(-pi / 2 + j / 14 * pi / 2) * q * .95) for j in range(15)]; SKY = bpy.data.materials.get('sky') or tiled('sky', None, 1, (.05, .075, .15), .3, .35); s.put(lathe(P, 40, SKY, .004))
    for e in range(4): s.put(tube([Matrix.Rotation(e * pi / 4, 3, 'Z') @ Vector((cos(j / 24 * pi) * q * 1.012, 0, hy - .1 - sin(j / 24 * pi) * q * .96)) for j in range(25)], .05, .05, 6, BRONZE))
    s.put(tube([(cos(j / 40 * 2 * pi) * q, sin(j / 40 * 2 * pi) * q, hy - .09) for j in range(41)], .09, .09, 8, BRONZE)); s.put(block(2 * hx, 2 * hx, .1, BRONZE, 0, .9, .01), 0, 0, hy - .075); [s.put(block(hx * .92, hx * .92, .04, None, .03, .5), x * hx * .485, y * hx * .485, hy - .02) for x in (-1, 1) for y in (-1, 1)]
for b in by('pan'):
    s = moving(b); s.M = Matrix.Rotation(b['yaw'], 4, 'Z'); hx, hy = b['h'][0], b['h'][1]; s.put(lathe([(.02, hy - .75), (.7, hy - .72), (1.3, hy - .5), (1.75, hy - .12), (1.9, hy - .02), (1.86, hy + .03), (1.7, hy - .06)], 48, BRONZE, .008)); s.put(block(2 * hx - .1, 2 * hx - .1, .08, None, .04, .5), 0, 0, hy - .045)
    for i in range(4): a = pi / 4 + i * pi / 2; [s.put(tube([(1.8 * cos(a) * (1 - j / 14), 1.8 * sin(a) * (1 - j / 14), hy + 6 * j / 14), (1.8 * cos(a) * (1 - (j + .8) / 14), 1.8 * sin(a) * (1 - (j + .8) / 14), hy + 6 * (j + .8) / 14)], .03, .03, 5, BRONZE)) for j in range(14)]
    s.put(tube([(0, 0, hy + 5.9), (0, 0, hy + 11)], .04, .04, 6, BRONZE))
for b in by('raised'):
    s = moving(b); s.M = Matrix.Rotation(b['yaw'], 4, 'Z') @ Matrix.Translation((0, 0, -b['h'][1])); h = 2 * b['h'][1]; hx = b['h'][0]; z = 0
    while z < h - .4: e = min(.8, h - .34 - z); s.put(block(2 * hx - .04, 2 * hx - .04, e - .012, PALE, .02, .7), 0, 0, z + e / 2); z += e
    s.put(block(2 * hx + .06, 2 * hx + .06, .34, PALE, .02, .7), 0, 0, h - .17)
for b in by('false'):
    s = moving(b); r = b['h'][0]; hy = b['h'][1]; m = lathe([(.02, -hy + .1), (r * .5, -hy - .1), (r * .8, -hy + .1), (r * .82, 0), (r * .84, hy - .56), (r * .98, hy - .34), (r, hy - .3)], 40, STONE, .02, .05, 20); s.put(m, yaw=b['yaw']); s.put(block(2 * r - .02, 2 * r - .02, .3, None, .06, .4), 0, 0, hy - .15, b['yaw'])
    for v in m.vertices:
        if v.co.z < -hy + .2: v.co.z += .2 * noise.noise(v.co * 2.3)
for b in by('ray'): s = moving(b); s.M = Matrix.Rotation(b['yaw'], 4, 'Z'); s.put(block(2 * b['h'][0] - .04, 2 * b['h'][2], .28, PALE, .015, .8)); [s.put(block(.06, 2 * b['h'][2], .3, LINE, 0, 3, .005), x * (b['h'][0] - .02), 0, .01) for x in (-1, 1)]
MOVERS = [b['id'] for b in Lb if b['st'] in ('heaven', 'pan', 'raised', 'false', 'ray')]

# ---- light: one fire, and round it the dark, which is not quite black ----
def lamp(x, y, z, e, c, size): l = bpy.data.lights.new('fire', 'POINT'); l.energy = e; l.color = c; l.shadow_soft_size = size; o = bpy.data.objects.new('fire', l); o.location = (x, y, z); col.objects.link(o); return o
WARM = (1, .6, .27); fire = lamp(*FIRE, 26000, WARM, .9); w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.3, .42, .75, 1); COLD = .055; bg.inputs[1].default_value = COLD
print('pieces', len(sc.objects), 'triangles', sum(len(p.vertices) - 2 for o in sc.objects if o.type == 'MESH' for p in o.data.polygons), flush=True)
sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .3
HOME = {b['id']: (b['c'][0], -b['c'][2], b['c'][1] - BASE) for b in Lb}
if MODE == 'render':
    for o in sc.objects:
        if o.get('group') in HOME and o['group'] not in ('stone', 'ground'): o.matrix_world = Matrix.Translation(HOME[o['group']]) @ o.matrix_world
    for i, (nm, d, x, y, turn) in enumerate((('homer', 'heroes', .2, -1.2, 0), ('horace', 'others', -1.6, -1, .4), ('queen', 'others', 1.4, -1, 0), ('master', 'family', 0, -1.4, 0), ('ovid', 'family', -2.4, -1, .5), ('lucan', 'family', 2.3, -1, -.5), ('horace', None, -8, 4, 2), ('lucan', None, -9, 5, 1), ('queen', None, 5, -8, 3))):
        if not os.path.exists(f'/tmp/sh/{nm}.glb'): continue
        was = set(sc.objects); bpy.ops.import_scene.gltf(filepath=f'/tmp/sh/{nm}.glb')
        for o in set(sc.objects) - was:
            if 'near' not in o.name: bpy.data.objects.remove(o); continue
            s = on(d, 0, 0) if d else Site(x, y, 0, turn); m = bpy.data.materials.get('shade') or tiled('shade', None, 1, (.4, .4, .43), 0, .8); o.data.materials.clear(); o.data.materials.append(m); o.matrix_world = s.M @ (Matrix.Translation((x, y, 0)) @ Matrix.Rotation(turn, 4, 'Z') if d else Matrix()) @ o.matrix_world
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); col.objects.link(cam); sc.camera = cam; cam.data.angle = 1.5; sc.render.resolution_x, sc.render.resolution_y = 1120, 630
    VIEWS = (((-24, 4, 2.3), (4, -1, 3.2)), ((-13, 13, 2.2), (6, -10, 2.6)), ((3, 20, 2.2), (-2, -14, 2.8)))
    for i, (p, t) in enumerate(VIEWS):
        if len(sys.argv) > 6 and str(i) not in sys.argv[6]: continue
        cam.location = p; cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{OUT}/limbo-{i}.png'; bpy.ops.render.render(write_still=True)
    sys.exit()

# ---- one mesh for each group, and the light worked out ----
def gather(name, obs):
    bm = bmesh.new(); mats = []
    for o in obs:
        me = o.data.copy(); me.transform(o.matrix_world); ix = []
        for m in me.materials:
            if m not in mats: mats.append(m)
            ix.append(mats.index(m))
        idx = np.zeros(len(me.polygons), 'i'); me.polygons.foreach_get('material_index', idx); me.polygons.foreach_set('material_index', np.array(ix, 'i')[idx]); sm = me.attributes.get('sharp_face'); bm.from_mesh(me); bpy.data.meshes.remove(me)
    if name in ('stone', 'crown'):  # what lies against the grass, or inside a wall, is not shipped
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -.9 and f.calc_center_median().z < .06], context='FACES')
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); [me.materials.append(m) for m in mats]; print(name, len(me.polygons), [m.name for m in mats], flush=True); return me
names = ['ground', 'stone', 'crown'] + MOVERS; done = [(g, gather(g, [o for o in sc.objects if o.type == 'MESH' and o['group'] == g])) for g in names]
for o in [q for q in sc.objects if q.type == 'MESH']: bpy.data.objects.remove(o)
obs = {}
for g, me in done: o = bpy.data.objects.new(g, me); col.objects.link(o); obs[g] = o; o.location = HOME.get(g, (0, 0, 0)) if g in MOVERS else (0, 0, 0); o.hide_render = g in MOVERS and not g.startswith('false')
vl = bpy.context.view_layer; ATLAS = {'ground': 1024, 'stone': 2048, 'crown': 1024}
def only(o): [q.select_set(False) for q in sc.objects]; o.select_set(True); vl.objects.active = o
for g in ATLAS:
    o = obs[g]; me = o.data; only(o); L = me.uv_layers.new(name='LM'); me.uv_layers.active = L
    if g == 'ground':
        for l in me.loops: c = me.vertices[l.vertex_index].co; L.data[l.index].uv = ((c.x + S) / (2 * S), (c.y + S) / (2 * S))
    else: bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.0, island_margin=.0009, area_weight=0, correct_aspect=True); bpy.ops.object.mode_set(mode='OBJECT')
for g, o in obs.items(): o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=.7)
sc.cycles.use_denoising = False; sc.cycles.max_bounces = 6; bk = sc.render.bake; bk.margin = 5; bk.use_clear = True; power = fire.data.energy
for k, (sky, hot, flt) in {'cold': (COLD, 0, {'DIRECT', 'INDIRECT'}), 'fire': (0, power, {'INDIRECT'})}.items():
    bg.inputs[1].default_value = sky; fire.data.energy = hot
    for g, size in ATLAS.items():
        o = obs[g]; me = o.data; only(o); im = bpy.data.images.new(f'{g}-{k}', size, size, float_buffer=True, is_data=True)
        for m in me.materials: nd = m.node_tree.nodes.get('bake') or m.node_tree.nodes.new('ShaderNodeTexImage'); nd.name = 'bake'; nd.image = im; nd.select = True; m.node_tree.nodes.active = nd; [setattr(q, 'select', q == nd) for q in m.node_tree.nodes]
        me.uv_layers.active = me.uv_layers['LM']; bpy.ops.object.bake(type='DIFFUSE', pass_filter=flt, target='IMAGE_TEXTURES'); a = np.empty(size * size * 4, 'f'); im.pixels.foreach_get(a); a = a.reshape(size, size, 4)[..., :3]; np.save(f'{OUT}/lm-{g}-{k}.npy', a.astype('f2')); print('baked', g, k, float(np.percentile(a, 99)), flush=True)
for m in bpy.data.materials: m.node_tree.nodes.clear()
for g, o in obs.items(): o.data.uv_layers.active = o.data.uv_layers['UVMap']; o.location = (0, 0, 0); o.hide_render = False
[q.select_set(q.type == 'MESH') for q in sc.objects]; bpy.ops.export_scene.gltf(filepath=f'{OUT}/limbo-raw.glb', use_selection=True, export_materials='EXPORT', export_yup=True, export_tangents=False)
print('DONE')
