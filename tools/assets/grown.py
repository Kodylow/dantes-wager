"""python3 grown.py look <raw.npz> <picture.png> [name]
python3 grown.py <name> <raw.npz> <out.glb>
Demons grown by TRELLIS.2 (MIT, run on a rented card) from pictures we made ourselves. It gives millions of points with a colour, a metal and a roughness each; here they are thinned, laid out, painted and hung on our skeleton, so that every clip we have moves them. The parts of TRELLIS that may only be used non-commercially (nvdiffrast, nvdiffrec, RMBG-2.0) were never run.
`look` draws it from four sides with a ruler, to read off where its joints are."""
import bpy, bmesh, mathutils, numpy as np, os, sys
import bodies as K
from bodies import settle, TILE
WHO = {
    'boar': dict(tall=2.1, turn=0, tris=30000, J={'Hips': (0, .02, .80), 'Spine1': (0, .02, .89), 'Spine2': (0, .02, .98), 'Chest': (0, .03, 1.10), 'Neck1': (0, .02, 1.48), 'Neck2': (0, -.03, 1.55), 'Head': (0, -.09, 1.61), 'LeftShoulder': (.06, .05, 1.40), 'LeftArm': (.32, .07, 1.37), 'LeftForeArm': (.42, .09, 1.13), 'LeftHand': (.50, .01, .80), 'LeftMiddle1': (.49, -.03, .68), 'LeftLeg': (.14, .02, .78), 'LeftShin': (.20, -.05, .46), 'LeftFoot': (.22, .07, .15), 'LeftToeBase': (.24, -.07, .04)}),
    'horned': dict(tall=2.1, turn=0, tris=32000, light=.85, flap=(.07, .19, .48), cut=[((-.2, -.6, .9), (.2, -.255, 1.12)), ((-.3, -.6, .6), (.3, -.24, .8))], J={'Hips': (0, .02, .97), 'Spine1': (0, .02, 1.06), 'Spine2': (0, .02, 1.15), 'Chest': (0, .02, 1.27), 'Neck1': (0, .02, 1.62), 'Neck2': (0, -.03, 1.69), 'Head': (0, -.09, 1.76), 'LeftShoulder': (.06, .06, 1.56), 'LeftArm': (.36, .08, 1.50), 'LeftForeArm': (.45, .11, 1.17), 'LeftHand': (.53, -.07, .90), 'LeftMiddle1': (.56, -.12, .76), 'LeftLeg': (.17, .02, .93), 'LeftShin': (.26, -.07, .52), 'LeftFoot': (.29, .06, .14), 'LeftToeBase': (.34, -.12, .04)}),
}   # name: how tall, how far it is turned, how many triangles, any boxes whose points are thrown away, and its joints with 'Left' ones mirrored where a right one is not given
def coarser(v, f, a, n=1000):
    """Ten million points are more than Blender can hold here: those that share a cell, n of them to its height, become one."""
    c = np.floor((v - v.min(0)) * (n / np.ptp(v[:, 2]))).astype(np.int64); _, i, k = np.unique(c[:, 0] << 42 | c[:, 1] << 21 | c[:, 2], return_inverse=True, return_counts=True); mean = lambda x: np.stack([np.bincount(i, x[:, j]) / k for j in range(x.shape[1])], 1).astype(np.float32); v, a, f = mean(v), mean(a), i[f]
    f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])]; _, u = np.unique(np.sort(f, 1) @ np.array([1, 1 << 21, 1 << 42]), return_index=True); return v, f[u].astype(np.int32), a
def raw(path, tall=2.1, turn=0., cut=()):
    d = np.load(path); v, f, a = coarser(d['v'].astype(np.float32), d['f'], d['a'].astype(np.float32) / 255); c, s = np.cos(np.radians(turn)), np.sin(np.radians(turn)); v = np.stack([v[:, 0] * c - v[:, 1] * s, v[:, 0] * s + v[:, 1] * c, v[:, 2]], 1); lo, hi = v.min(0), v.max(0); k = tall / (hi[2] - lo[2]); mid = v[np.abs(v[:, 2] - lo[2] - (hi[2] - lo[2]) * .42) < .01]; mid = mid[np.abs(mid[:, 0] - np.median(mid[:, 0])) < .16]; v = (v - [(mid[:, 0].min() + mid[:, 0].max()) / 2, (mid[:, 1].min() + mid[:, 1].max()) / 2, lo[2]]) * k   # stood on its own waist
    if cut: off = np.any([np.all((v > p) & (v < q), 1) for p, q in cut], 0); f = f[~off[f].any(1)]; used = np.zeros(len(v), bool); used[f] = True; v, a, f = v[used], a[used], (np.cumsum(used) - 1)[f].astype(np.int32)
    me = bpy.data.meshes.new('raw'); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel()); me.loops.add(len(f) * 3); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(len(f), dtype=np.int32) * 3); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.update(calc_edges=True)
    for n, i in (('coat', slice(0, 3)), ('feel', slice(3, 6))): me.attributes.new(n, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[a[:, i], np.ones(len(a))].astype(np.float32).ravel())
    o = bpy.data.objects.new('raw', me); bpy.context.scene.collection.objects.link(o); print('raw', len(v), len(f), v.min(0).round(3), v.max(0).round(3)); return o
def sealed(o, cell, slit=.018):
    """What it grows is an open skin, often two deep, and Blender's own remesh makes shreds of that. So: every cell the skin passes through, and all that the air outside can't reach, is solid; round that a new closed skin is drawn."""
    from scipy import ndimage as N; from skimage.measure import marching_cubes
    v = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); lo = v.min(0) - 5 * cell; i = np.round((v - lo) / cell).astype(int); g = np.zeros(i.max(0) + 6, bool); g[tuple(i.T)] = True
    out = lambda m: (lambda q: q == q[0, 0, 0])(N.label(~m)[0]); R = slit / cell; far = lambda m: N.distance_transform_edt(m).astype(np.float32); near = far(~g); shut = ~out(near <= R)   # the skin has slits: swollen this far they close
    deep = far(shut); core = (far(~(deep > R + .02 / cell)) <= .02 / cell) & (deep > R + 1); del deep, shut   # the thick of him, and not the gaps between fingers
    solid = N.binary_erosion(~out(near < 1.5), np.ones((3, 3, 3))) | g | core; solid = ~out(solid); foot = 5 + int(.012 / cell); solid[:, :, :foot] &= solid[:, :, foot][..., None]   # and the ground it was grown on is not his
    bits, n = N.label(solid, np.ones((3, 3, 3))); size = np.bincount(bits.ravel()); size[0] = 0; solid = bits == size.argmax()
    p, f, _, _ = marching_cubes(N.gaussian_filter(solid.astype(np.float32), .6), .45); me = bpy.data.meshes.new('low'); me.from_pydata((p * cell + lo).tolist(), [], f[:, ::-1].tolist()); print('sealed', len(p), len(f), 'loose bits left out', n - 1); q = bpy.data.objects.new('low', me); bpy.context.scene.collection.objects.link(q); return q
def glows(o, name):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; e, q = n.nodes.new('ShaderNodeEmission'), n.nodes.new('ShaderNodeAttribute'); q.attribute_name = name; n.links.new(q.outputs['Color'], e.inputs[0]); n.links.new(e.outputs[0], n.nodes['Material Output'].inputs[0]); o.data.materials.clear(); o.data.materials.append(m)
def painted(high, low, name, dist):
    """One of the colours it was grown with, laid on the thin copy."""
    glows(high, name); S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 4; S.cycles.use_denoising = False; im = bpy.data.images.new(name, TILE, TILE, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; m = bpy.data.materials.new('low'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t; low.data.materials.clear(); low.data.materials.append(m)
    bpy.ops.object.select_all(action='DESELECT'); high.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active = low; bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=dist, max_ray_distance=dist * 2, margin=16); a = np.empty(TILE * TILE * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(TILE, TILE, 4)[::-1, :, :3].copy()
def look(path, out, name=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); w = WHO.get(name, {}); o = raw(path, w.get('tall', 2.1), w.get('turn', 0), w.get('cut', ())); S = bpy.context.scene; m = bpy.data.materials.new('m'); m.use_nodes = True; n = m.node_tree; q = n.nodes.new('ShaderNodeAttribute'); q.attribute_name = 'coat'; g = n.nodes.new('ShaderNodeGamma'); g.inputs[1].default_value = 2.2; n.links.new(q.outputs['Color'], g.inputs[0]); n.links.new(g.outputs[0], n.nodes['Principled BSDF'].inputs['Base Color']); o.data.materials.append(m)
    world = bpy.data.worlds.new('w'); S.world = world; world.use_nodes = True; world.node_tree.nodes['Background'].inputs[0].default_value = (.5, .52, .56, 1); sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (.9, .2, .6); S.collection.objects.link(sun); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.4
    S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 12; S.view_settings.view_transform = 'Standard'; S.render.resolution_x = S.render.resolution_y = 960; from PIL import Image, ImageDraw; sheet = Image.new('RGB', (1920, 1920)); J = K.sides(dict(w.get('J', {})))
    for i, a in enumerate((0, 90, 180, 35)):
        r = np.radians(a); at = mathutils.Vector((0, 0, 1.08)); cam.location = at + mathutils.Vector((np.sin(r), -np.cos(r), 0)) * 6; cam.rotation_euler = (at - cam.location).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = f'/tmp/grown_{i}.png'; bpy.ops.render.render(write_still=True); im = Image.open(S.render.filepath).convert('RGB'); d = ImageDraw.Draw(im); px = lambda u, z: ((u / 2.4 + .5) * 960, (.5 - (z - 1.08) / 2.4) * 960)
        for k in range(-11, 24): t = k / 10; d.line([px(t, 0), px(t, 2.3)], fill=(90, 90, 100) if k % 5 else (200, 60, 60)); d.line([px(-1.2, t), px(1.2, t)], fill=(90, 90, 100) if k % 5 else (200, 60, 60))
        for n_, j in J.items(): u, z = j[0] * np.cos(r) + j[1] * np.sin(r), j[2]; x, y = px(u, z); d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=(60, 255, 90))
        sheet.paste(im, (i % 2 * 960, i // 2 * 960))
    sheet.save(out)
def dressed(o, high, cell):
    """The closed skin is made of steps. Each of its points goes to where the grown skin has its nearest ones, and takes their colours."""
    from scipy.spatial import cKDTree; get = lambda q, n, k=3: (lambda a: (q.foreach_get(n, a), a.reshape(-1, k))[1])(np.empty(len(q) * k, np.float32)); me = o.data; p, v = get(me.vertices, 'co'), get(high.data.vertices, 'co'); d, i = cKDTree(v).query(p, 5, workers=-1); near = np.exp(-(d / cell) ** 2) + 1e-9; near = (near / near.sum(1, keepdims=True))[..., None].astype(np.float32)
    k = np.clip(2 - d[:, :1] / cell, 0, 1); me.vertices.foreach_set('co', (p + ((v[i] * near).sum(1) - p) * k).astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    for n in ('coat', 'feel'): me.attributes.new(n, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', (get(high.data.attributes[n].data, 'color', 4)[i] * near).sum(1).ravel())
    me.update()
def charted(o):
    """Few large pieces of texture. Blender's own cuts a hairy hide into thousands."""
    import xatlas; me = o.data; v = np.array([q.co for q in me.vertices], np.float32); f = np.array([q.vertices for q in me.polygons], np.uint32); A = xatlas.Atlas(); A.add_mesh(v, f); c, q = xatlas.ChartOptions(), xatlas.PackOptions(); c.max_cost = 9; c.normal_deviation_weight = .7; c.normal_seam_weight = .5; c.roundness_weight = .05; c.straightness_weight = 2; c.max_iterations = 4; q.resolution = TILE; q.padding = 4; q.bilinear = True; A.generate(c, q); _, i, uv = A[0]
    lay = me.uv_layers.new(name='UVMap'); lay.data.foreach_set('uv', uv[i.ravel()].astype(np.float32).ravel()); print('charts', A.chart_count, 'filled', A.utilization)
def mended(J, metal, flap):
    """Iron does not bend, and what hangs from the belt between the legs is not a leg."""
    from scipy.spatial import cKDTree; at, iron = cKDTree(metal[0]), metal[1]; rise = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    def mend(p, w, names):
        w = w / np.maximum(w.sum(1, keepdims=True), 1e-6); I = names.index; hard = iron[at.query(p, 6)[1]].mean(1) > .45
        def fix(m, **to): w[m] = 0; [w.__setitem__((m, I(k)), v) for k, v in to.items()]
        for s, k in (('Left', 1), ('Right', -1)):
            x, a, e, h = p[:, 0] * k, J['LeftArm'], J['LeftForeArm'], J['LeftHand']; fix(hard & (x > .15) & (p[:, 2] > (a[2] + e[2]) / 2), **{s + 'Shoulder': .86, s + 'Arm': .14}); fix(hard & (x > e[0] - .12) & (p[:, 2] < e[2] + .06) & (p[:, 2] > h[2] - .06), **{s + 'ForeArm': 1})
        if flap: q = (1 - rise(np.abs(p[:, 0]), flap[0], flap[1])) * rise(p[:, 2], flap[2], flap[2] + .1) * (p[:, 2] < J['Hips'][2] + .02) * .85; w *= (1 - q)[:, None]; w[:, I('Hips')] += q
        return w
    return mend
def noise(P, per, seed, squash=(1, 1, 1)):
    """Grain laid through the body and not over its texture, so that no seam shows. About one wide either way."""
    from scipy.ndimage import map_coordinates; g = np.random.default_rng(seed).normal(size=(48, 48, 48)).astype(np.float32); return map_coordinates(g, np.moveaxis(P * per * np.array(squash, np.float32), -1, 0), order=1, mode='grid-wrap')
def worn(coat, rough, metal, n, ao, P, dirt=1., gore=1.):
    """What years in the pitch do: dirt and old blood in the hollows, bare bright edges and scratches on iron, rust beside them, skin that is dry here and wet there."""
    a, b, c, d = noise(P, 7, 1), noise(P, 26, 2), noise(P, 90, 3), noise(P, 330, 4); deep = np.clip((.82 - ao) * 2.4, 0, 1); iron = np.clip((metal - .3) * 3, 0, 1); mix = lambda x, y, t: x * (1 - t)[..., None] + np.array(y, np.float32) * t[..., None]; h = P[..., 2]
    scratch = lambda s, q: np.clip(1 - np.abs(noise(P, 60, s, q)) * 16, 0, 1) * (noise(P, 9, s + 9) > .35); cuts = np.maximum(scratch(5, (1, 1, .06)), scratch(6, (.08, 1, .7))); lean = coat * (1 + (.13 * a + .11 * b + .10 * c + .06 * d))[..., None]
    filth = dirt * np.clip(deep * .75 + (b + a * .8 - .9) * .35, 0, .8) * (1 - iron * .3); foot = dirt * np.clip((.42 - h) * 1.9 + b * .12, 0, .7); blood = gore * np.clip((a * .7 + b * .55 + deep * 1.1 - 1.15) * 1.9, 0, .85) * (1 - iron * .5); rust = iron * np.clip(deep * 1.1 + (b + c * .5 - .75) * .7, 0, .9); shine = iron * np.clip(cuts + (ao - .93) * 5 * (c > .2), 0, 1) * (1 - rust)
    out = mix(mix(mix(lean, (.055, .042, .034), filth), (.07, .055, .046), foot), (.17, .018, .012), blood); out = mix(mix(out, (.27, .115, .045), rust * .8), (.72, .70, .66), shine * .6)
    r = np.clip(rough + .10 * a + .10 * b + .07 * c, .3, .95); r = r * (1 - iron) + iron * np.clip(.42 + .12 * b + .1 * c, .25, .8); r = r + (.92 - r) * np.clip(filth + foot, 0, 1) * .7; r = r + (.26 - r) * blood * .75; r = r + (.9 - r) * rust; r = r + (.22 - r) * shine; pore = np.stack([noise(P, 300, 7), noise(P, 300, 8), np.zeros_like(a)], -1) * .035 * (1 - iron * .6)[..., None]
    return np.clip(out, 0, 1).astype(np.float32), np.clip(r, .2, 1).astype(np.float32), np.clip(metal * (1 - rust) * (1 - blood * .8) * (1 - filth * .5), 0, 1).astype(np.float32), np.clip(n + pore, 0, 1).astype(np.float32)
def grown(name, path, out):
    w = WHO[name]; bpy.ops.wm.read_factory_settings(use_empty=True); grew = raw(path, w['tall'], w['turn'], w.get('cut', ())); cell = w.get('voxel', .003); high = sealed(grew, cell); dressed(high, grew, cell); mv = np.array([q.co for q in high.data.vertices], np.float32)[::4]; fe = np.empty(len(high.data.vertices) * 4, np.float32); high.data.attributes['feel'].data.foreach_get('color', fe); iron = (mv, fe[::4][::4]); bpy.data.objects.remove(grew)
    low = high.copy(); low.data = high.data.copy(); bpy.context.scene.collection.objects.link(low); [low.data.attributes.remove(low.data.attributes[k]) for k in ('coat', 'feel')]; m = low.modifiers.new('m', 'DECIMATE'); m.ratio = w['tris'] / len(low.data.polygons); settle(low)
    charted(low); D, kept = .012, f'/tmp/grown_{name}.npz'
    if os.environ.get('KEPT'): coat, feel, n, ao, P = (np.load(kept)[k] for k in ('coat', 'feel', 'n', 'ao', 'P'))   # to try other dirt or weights without the wait
    else: coat, feel = painted(high, low, 'coat', D), painted(high, low, 'feel', D); n = K.bake_from(high, low, TILE, 'NORMAL', D); ao = np.clip(K.bake_from(high, low, TILE, 'AO', D)[..., 0] * 1.15, 0, 1); P = K.bake_from(high, low, TILE, 'POS', D) / 4; np.savez(kept, coat=coat, feel=feel, n=n, ao=ao, P=P)
    core = sealed(high, .01, 0); core.name = 'core'; bpy.data.objects.remove(high); low.data.materials.clear()
    col, rough, metal, n = worn(np.clip(coat, 0, 1), np.clip(feel[..., 1], .22, 1), feel[..., 0] * (feel[..., 0] > .35), n, ao, P); base = np.clip(col * (.30 + .70 * ao)[..., None] * w.get('light', 1), 0, 1); b = K.Body(); b.add(low, b.tile(np.dstack([base, np.ones((TILE, TILE))]).astype(np.float32), rough, metal, n), tag='hide'); J = K.sides(dict(w['J']))
    K.finish(b, K.fists(J), out, name, 'hide', hull=.012, fists=True, shell=core, mend=mended(J, iron, w.get('flap')))
if __name__ == '__main__': look(*sys.argv[2:]) if sys.argv[1] == 'look' else grown(*sys.argv[1:])
