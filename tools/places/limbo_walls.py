"""The seven walls of the noble castle (Inferno 4.107), one stretch of each, dressed: the game sets it down 24 times round. Two weights: near, with every stone cut, and far.
Run: python3 -I tools/places/limbo_walls.py <sources> <out> <render|bake> [samples]
A stretch stands on the court below it, its front looking along -y, its middle at the origin. Nothing leaves the sim's box by more than a hand, but the crenels, which stand on it. Shapes come from limbo.py."""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); SRC0, OUT0, MODE0 = sys.argv[1:4]; N0 = sys.argv[4] if len(sys.argv) > 4 else '32'
open(f'{OUT0}/none.json', 'w').write('{"L": []}'); sys.argv = ['x', SRC0, f'{OUT0}/none.json', OUT0, MODE0, N0]
exec(open(f'{HERE}/limbo.py').read().split('# ---- the ground: trodden')[0])
LOW = False; full = block
def toned(m): m.attributes.new('tone', 'FLOAT', 'POINT').data.foreach_set('value', [R.random()] * len(m.vertices)); return m
def block(w, d, h, mat=None, chip=.05, cell=.36, bev=.022):
    """Far off a stone is six faces, and only its front has to be right."""
    if not LOW: return toned(full(w, d, h, mat, chip, max(cell, .55), bev))
    x, y, z = w / 2, d / 2, h / 2; m = finish('b', [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)], [(0, 4, 5, 1), (2, 3, 7, 6), (0, 1, 3, 2), (4, 6, 7, 5), (1, 5, 7, 3)], mat or STONE); return toned(m)
H = [0, 8, 17, 26, 36, 46, 57, 70]; RAD = [0, 150, 128, 106, 86, 66, 46, 28]; T = 3.0
def front(s, x0, x1, z0, z1, arches, r, spring, deep=.45, y=-1.5):
    """A stretch of wall with blind arches cut in it, and a second wall at their backs."""
    n = max(1, arches); p = (x1 - x0) / n; N = 6 if LOW else 14
    for i in range(n):
        cx = x0 + (i + .5) * p; hw = p / 2; off = (R.randrange(8) * .5, 0)
        if not arches:
            k = max(1, round(p / 3)); q = max(1, round((z1 - z0) / 3)); v = [(x0 + p * a / k, y, z0 + (z1 - z0) * b / q) for b in range(q + 1) for a in range(k + 1)]; m = finish('plain', v, [(b * (k + 1) + a, b * (k + 1) + a + 1, (b + 1) * (k + 1) + a + 1, (b + 1) * (k + 1) + a) for b in range(q) for a in range(k)], ASHLAR); boxuv(m, off); s.put(m); continue
        arc = [(-r, z0)] + [(-r * cos(pi * a / N), spring + r * sin(pi * a / N)) for a in range(N + 1)] + [(r, z0)]; L = len(arc); v = [(cx + a, y, b) for a, b in arc] + [(cx + a, y + deep, b) for a, b in arc]; rim = len(v); half = L // 2
        v += [(cx - hw, y, z0), (cx - hw, y, z1), (cx, y, z1), (cx + hw, y, z1), (cx + hw, y, z0), (cx - hw, y, spring), (cx + hw, y, spring)]; A, B, C, D_, E, F, G = range(rim, rim + 7)
        f = [(A, 0, 1, F), (F, 1, 2, B)] + [(B, a, a + 1) for a in range(2, half // 2 + 1)] + [(B, half // 2 + 1, C)] + [(C, a, a + 1) for a in range(half // 2 + 1, L - 2 - half // 2)] + [(C, L - 2 - half // 2, D_)] + [(D_, a, a + 1) for a in range(L - 2 - half // 2, L - 3)] + [(D_, L - 3, L - 2, G), (G, L - 2, L - 1, E)]
        m = finish('bay', v, f, ASHLAR); boxuv(m, off); s.put(m)
        m = finish('reveal', v[:rim], [(a, a + L, a + L + 1, a + 1) for a in range(L - 1)], STONE); s.put(m)
        m = finish('niche', v[L:rim], [tuple(reversed(range(L)))], ASHLAR); boxuv(m, (off[0] + 1.1, .5)); s.put(m)
        k = max(9, round(pi * r / .55)); k += 1 - k % 2; w = pi * (r + .25) / k
        for a in range(k): q = pi * (a + .5) / k; key = a == k // 2; c = r + .24 + (.08 if key else 0); s.put(block(.56 + (.2 if key else 0), .34 + (.12 if key else 0), w - .02, None, .05, .6), cx + c * cos(q), y + .06, spring + c * sin(q), 0, (0, -q))
        for e in (-1, 1):
            s.put(block(.8, .56, .26, None, .04), cx + e * (r + .2), y + .06, spring - .1); s.put(block(.72, .44, .3, None, .05), cx + e * (r + .2), y + .04, z0 + .15); z = z0 + .3
            while z < spring - .24: g = min(R.uniform(.9, 1.6), spring - .23 - z); g = spring - .23 - z if spring - .23 - z - g < .5 else g; s.put(block(.52, .3, g - .015, None, .035, .7), cx + e * (r + .2), y + .06, z + g / 2); z += g
STYLE = {1: (0, 0, 0), 2: (3, 3.1, .5), 3: (4, 2.4, .52), 4: (5, 1.6, .55), 5: (5, 1.25, .56), 6: (3, 1.5, .55), 7: (2, 1.25, .6), 11: (0, 0, 0)}
def stretch(i):
    """Foot, face, crown and walk of one wall. 11 is the long face of the first, which bears the letters."""
    ring = 1 if i == 11 else i; w = 66 if i == 11 else 2 * RAD[ring] * math.tan(pi / 24); top = H[ring] + 4.8 - H[ring - 1]; y = -1.55 if i == 11 else -1.5; s = Site(0, 0, 0, 0, f'w{i}'); n, r, rise = STYLE[i]; crest = top - (2.1 if ring < 7 else 1.0); b = .75
    # The foot, three great courses, each a little back from the one under it.
    for k, (h, o) in enumerate(((.62, .24), (.55, .16), (.5, .09))): s.course(w - .1, 0, y, (0, .62, 1.17)[k], 0, h, o, 1.3, 2.7, .6, chip=.09)
    x = w / 2 - b; front(s, -x, x, 1.6, crest, n, r, 1.6 + (crest - 1.6) * rise)
    if ring in (3, 4, 5): s.course(2 * x, 0, y, 1.6 + (crest - 1.6) * rise + r + .75, 0, .24, .07, 1, 1.8, .34)
    if not n:  # sockets where the scaffold went in, in rows, and long bands of darker stone
        for z in (4.3, 7.4): s.course(2 * x, 0, y, z, 0, .3, .05, 1.1, 2.4, .3)
        for j in range(int(w / 3.3)): [s.put(block(.34, .1, .34, LINE, .02), -x + 1.4 + j * 3.3, y - .01, z) for z in (3.4, 6.3, 9.1)]
    # A buttress where two stretches meet, set back as it climbs.
    for e in ((-1, 1) if i == 11 else (1,)):
        for z, h, bw, o in ((0, .62, 2.3, .98), (.62, .55, 2.1, .88), (1.17, .5, 1.95, .78)): [s.put(block(bw / 2 - .015, o + .5, h - .015, None, .09, .6), e * w / 2 + a * bw / 4, y + .25 - o / 2, z + h / 2) for a in (-1, 1)]
        z = 1.67
        while z < crest - .2:
            u = (z - 1.6) / (crest - 1.6); bw, o = (1.7, .62) if u < .42 else (1.45, .4) if u < .78 else (1.2, .22); h = R.uniform(.62, .95); h = crest - z if crest - z - h < .45 else h; j = int(z * 10) % 2
            for a, q in (((-.25, .5), (.25, .5)) if j else ((-.14, .72), (.36, .28))): s.put(block(bw * q - .015, o + .5, h - .015, None, .07, .6), e * w / 2 + a * bw, y + .25 - o / 2, z + h / 2)
            z += h
    # A roll and corbels, then the breast of the wall, standing out over the drop.
    s.course(w, 0, y, crest, 0, .3, .2, 1.1, 2, .5)
    if ring < 7:
        for j in range(round(w / 1.15)): cx = -w / 2 + (j + .5) * w / round(w / 1.15); s.put(block(.42, .75, .34, None, .05), cx, y - .02, crest + .74); s.put(block(.42, .5, .3, None, .05), cx, y + .05, crest + .44)
        s.course(w, 0, y, crest + .92, 0, .62, .38, .9, 2.1, .7); s.course(w, 0, y, crest + 1.54, 0, .56, .34, .9, 2.1, .7, skip=.02)
        s.put(slab(-w / 2, w / 2, y + .2, 1.44, top - .004, PAVE, 1.6 if not LOW else 6))
        # The side that looks on its own court.
        k = 4.8; q = finish('in', [(w / 2 - w * a / 8, 1.5, top - k + (k - .4) * c / 2) for c in range(3) for a in range(9)], [(c * 9 + a, c * 9 + a + 1, c * 9 + a + 10, c * 9 + a + 9) for c in range(2) for a in range(8)], ASHLAR); s.put(q)
        s.course(w - .1, 0, 1.5, top - k, pi, .45, .12, 1.1, 2.3, .5, chip=.08); s.course(w, 0, 1.5, top - .42, pi, .4, .1, 1, 2, .6)
        for j in range(max(2, round(w / 5))): s.put(block(.6, .36, k - .9, None, .06, .9), -w / 2 + (j + .5) * w / max(2, round(w / 5)), 1.44, top - k / 2)
        c = Site(0, 0, 0, 0, f'c{i}'); m = round(w / 2.35)
        for j in range(m):
            cx = -w / 2 + (j + .5) * w / m
            if R.random() < .1: c.put(block(1.3, .55, .4, None, .14), cx, y + .02, top + .2, .05); continue
            for z, h in ((0, .5), (.5, .46)): c.put(block(1.36, .58, h - .012, None, .06, .6), cx + R.uniform(-.02, .02), y + .02, top + z + h / 2)
            c.put(block(1.54, .8, .17, None, .05), cx, y + .02, top + 1.04)
RINGS = [1, 11, 2, 3, 4, 5, 6, 7]
if MODE == 'render':
    for k, i in enumerate((2, 4, 6)):
        was = set(sc.objects); stretch(i)
        for o in set(sc.objects) - was: o.matrix_world = Matrix.Translation(((0, 32, 56)[k], 0, 0)) @ o.matrix_world
    sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (.75, .1, .6); col.objects.link(sun); w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.3, .42, .7, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .3
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); col.objects.link(cam); sc.camera = cam; cam.data.angle = 1.35; sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = 1400, 640; cam.location = (24, -34, 3); cam.rotation_euler = (Vector((27, 0, 9)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{OUT}/walls.png'; bpy.ops.render.render(write_still=True); sys.exit()
# ---- one mesh for each stretch and weight, with how much open air each corner sees ----
out = []
for LOW in (False, True):
    for i in RINGS:
        R.seed(i * 31); stretch(i)
        for g in (f'w{i}', f'c{i}'):
            obs = [o for o in sc.objects if o.type == 'MESH' and o.get('group') == g]
            if not obs: continue
            bm = bmesh.new(); mats = []
            for o in obs:
                me = o.data.copy(); me.attributes.get('tone') or me.attributes.new('tone', 'FLOAT', 'POINT').data.foreach_set('value', [.5] * len(me.vertices)); me.transform(o.matrix_world); ix = [mats.index(m) if m in mats else (mats.append(m) or len(mats) - 1) for m in me.materials]; idx = np.zeros(len(me.polygons), 'i'); me.polygons.foreach_get('material_index', idx); me.polygons.foreach_set('material_index', np.array(ix, 'i')[idx]); bm.from_mesh(me); bpy.data.meshes.remove(me); bpy.data.objects.remove(o)
            bmesh.ops.triangulate(bm, faces=bm.faces[:]); me = bpy.data.meshes.new(g); bm.to_mesh(me); bm.free(); [me.materials.append(m) for m in mats]; me.shade_smooth(); me.set_sharp_from_angle(angle=.7); o = bpy.data.objects.new(f'{g}-{"far" if LOW else "near"}', me); o['whole'] = 1; out.append(o); print(o.name, len(me.polygons), [m.name for m in mats], flush=True)
for o in out: col.objects.link(o); o.hide_render = True
w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = 2.2; sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES
for o in out:
    [q.select_set(False) for q in sc.objects]; o.hide_render = False; o.select_set(True); bpy.context.view_layer.objects.active = o; a = o.data.color_attributes.new('Color', 'BYTE_COLOR', 'POINT'); o.data.color_attributes.active_color = a; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); o.hide_render = True
    # Red is the open air, green is which stone this is. The game lays the scans on by where a face looks, so no other measure is kept.
    a = o.data.color_attributes['Color']; n = len(o.data.vertices); q = np.zeros(4 * n, 'f'); a.data.foreach_get('color', q); t = np.zeros(n, 'f'); o.data.attributes['tone'].data.foreach_get('value', t); q[1::4] = t; q[2::4] = 0; a.data.foreach_set('color', q); o.data.attributes.remove(o.data.attributes['tone']); o.data.uv_layers.remove(o.data.uv_layers[0])
for m in bpy.data.materials: m.node_tree.nodes.clear()
for o in out: o.hide_render = False
[q.select_set(q in out) for q in sc.objects]; bpy.ops.export_scene.gltf(filepath=f'{OUT}/walls-raw.glb', use_selection=True, export_materials='EXPORT', export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True); print('DONE')
