"""python3 lovers.py <linen folder> <shade.glb, unpacked> <folder with psyche.glb and youth.glb> <out.glb> : Paolo and Francesca, "who go together, and seem upon the wind to be so light" (5.74-75), as one still group.
Two of our own bare man, dressed as people of Rimini in 1285, he holding her from behind; her head is Thorvaldsen's Psyche and his a Roman youth, both looking down. Her skirt and veil and his mantle are blown out by a cloth simulation with a wind in it.
In here they face +Y. A second texture channel says how far each point may flutter (x) and which cloth it is (y); src/render/body/lovers.ts moves them."""
import bpy, bmesh, mathutils, numpy as np, os, sys
import throng as T, bodies as K
from farinata import dup, solid, swell, verts, reach, even, grid
from bodies import settle, unwrap, bake_from, bake, TILE
V = mathutils.Vector; aim, turn, X = T.aim, T.turn, T.X; WIND = V((.80, -.55, .10)).normalized()
SKIN, RED, BLUE, MANTLE, VEIL, HOSE = range(6)
def legs(r, bend, part=.10):
    for s, k in (('Left', -1), ('Right', 1)): b = bend if s == 'Right' else bend * .55; aim(r, s + 'Leg', s + 'Shin', (k * part + .16, .10 - b * .1, -1)); aim(r, s + 'Shin', s + 'Foot', (.26 + k * .02, -.25 - b, -1)); aim(r, s + 'Foot', s + 'ToeBase', (.2, .35 - b * .6, -1))
def hers(r):
    turn(r, 'Spine1', X, 6); turn(r, 'Chest', X, 4); legs(r, .55, .04)
    aim(r, 'RightArm', 'RightForeArm', (.34, .34, -1)); aim(r, 'RightForeArm', 'RightHand', (-.80, .86, .12)); aim(r, 'RightHand', 'RightMiddle1', (-1, .15, .05))     # on his arm, at her waist
    aim(r, 'LeftArm', 'LeftForeArm', (-.55, .42, -.80)); aim(r, 'LeftForeArm', 'LeftHand', (-.45, .95, .16)); aim(r, 'LeftHand', 'LeftMiddle1', (-.25, 1, -.25))        # held out to the one who listens
def his(r):
    turn(r, 'Spine1', X, -4); turn(r, 'Chest', X, -8); legs(r, .8, .12)
    aim(r, 'LeftArm', 'LeftForeArm', (-.50, .42, -1)); aim(r, 'LeftForeArm', 'LeftHand', (.62, .90, -.16)); aim(r, 'LeftHand', 'LeftMiddle1', (1, .12, -.1))
    aim(r, 'RightArm', 'RightForeArm', (.42, .52, -.86)); aim(r, 'RightForeArm', 'RightHand', (-.72, .82, .06)); aim(r, 'RightHand', 'RightMiddle1', (-1, .10, .1))
def posed(shade, pose, M):
    bpy.ops.import_scene.gltf(filepath=shade); rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); mine = [rig, *rig.children_recursive]; skin = max((o for o in mine if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); rig.animation_data_clear(); pose(rig); bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); o = bpy.data.objects.new('man', bpy.data.meshes.new_from_object(skin.evaluated_get(dg), depsgraph=dg)); bpy.context.scene.collection.objects.link(o); hold = {g.index for g in skin.vertex_groups if any(k in g.name for k in ('Hand', *K.FINGERS))}; h = np.array([sum(g.weight for g in v.groups if g.group in hold) for v in skin.data.vertices], np.float32); o.data.attributes.new('hand', 'FLOAT', 'POINT').data.foreach_set('value', h); at = {b.name: rig.matrix_world @ b.matrix.translation for b in rig.pose.bones}; o.data.transform(skin.matrix_world); n = at['Neck1'].copy()
    F = M @ mathutils.Matrix.Translation(-n); o.data.transform(F); o.data.materials.clear(); at = {k: F @ p for k, p in at.items()}; [bpy.data.objects.remove(x) for x in list(bpy.data.objects) if x.type in ('ARMATURE', 'EMPTY') or x in mine and x.type == 'MESH']; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0006); bm.to_mesh(o.data); bm.free(); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; return o, at
def handless(o):
    bm = bmesh.new(); bm.from_mesh(o.data); h = bm.verts.layers.float['hand']; bmesh.ops.delete(bm, geom=[v for v in bm.verts if v[h] > .55], context='VERTS'); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bm.to_mesh(o.data); bm.free(); return o
def skinned(o, more):
    """Only the hands, and what else is asked for."""
    bm = bmesh.new(); bm.from_mesh(o.data); h = bm.verts.layers.float['hand']; bmesh.ops.delete(bm, geom=[v for v in bm.verts if v[h] < .25 and not more(v.co)], context='VERTS'); bm.to_mesh(o.data); bm.free(); return o
def joined(obs): bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); return obs[0]
def tag(o, part, sway=None):
    n = len(o.data.vertices); s = np.zeros(n) if sway is None else sway
    for k, x in (('part', np.full(n, float(part))), ('sway', s)): (o.data.attributes.get(k) or o.data.attributes.new(k, 'FLOAT', 'POINT')).data.foreach_set('value', x.astype(np.float32))
    return o
def gone(o, f): K.cut(o, f); return o
def head(path, ear, up, s, yaw, pitch, roll, at, keep):
    """A statue's head, brought to our measure: `ear` is the middle of it in the scan, `keep` says in our metres, from there, what stays."""
    bpy.ops.import_scene.gltf(filepath=path); bpy.context.view_layer.update(); ms = [o for o in bpy.context.selected_objects if o.type == 'MESH']; R = mathutils.Euler((np.radians(pitch), np.radians(roll), np.radians(yaw + 180)), 'XYZ').to_matrix().to_4x4()
    for o in ms: M = o.matrix_world.copy(); o.parent = None; o.matrix_world = mathutils.Matrix(); o.data.transform(mathutils.Matrix.Scale(s, 4) @ mathutils.Matrix.Translation(-V(ear)) @ M)
    o = joined(ms) if len(ms) > 1 else ms[0]; [bpy.data.objects.remove(x) for x in list(bpy.data.objects) if x.type == 'EMPTY']; K.cut(o, lambda c: not keep(c)); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(o.data); bm.free(); o.data.transform(mathutils.Matrix.Translation(at) @ R); o.data.materials.clear(); [setattr(p, 'use_smooth', True) for p in o.data.polygons]
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    return o
def blow(o, hull, pin, force, frames, bend=.12):
    """Cloth in the gale."""
    sc = bpy.context.scene; sc.gravity = (0, 0, -3.2); w = next((x for x in bpy.data.objects if x.field and x.field.type == 'WIND'), None)
    if not w: bpy.ops.object.effector_add(type='WIND', location=tuple(-WIND * 3)); w = bpy.context.object; w.rotation_euler = WIND.to_track_quat('Z', 'Y').to_euler(); w.field.flow = .3; w.field.noise = 1.6; w.field.seed = 5
    w.field.strength = force; g = o.vertex_groups.new(name='pin'); [g.add([i], float(x), 'REPLACE') for i, x in enumerate(pin) if x > 0]
    if not any(m.type == 'COLLISION' for m in hull.modifiers): hull.modifiers.new('c', 'COLLISION'); hull.collision.thickness_outer = .008
    c = o.modifiers.new('cloth', 'CLOTH'); s = c.settings; s.quality = 7; s.mass = .25; s.tension_stiffness = s.compression_stiffness = 22; s.shear_stiffness = 8; s.bending_stiffness = bend; s.air_damping = 1.2; s.vertex_group_mass = 'pin'; q = c.collision_settings; q.collision_quality = 3; q.distance_min = .008; q.use_self_collision = True; q.self_distance_min = .006; c.point_cache.frame_end = frames + 5
    for f in range(1, frames): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); d = bpy.data.objects.new(o.name + '-blown', bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)); sc.collection.objects.link(d); bpy.data.objects.remove(o); d.vertex_groups.clear(); [setattr(p, 'use_smooth', True) for p in d.data.polygons]; sc.frame_set(1); print('BLOWN', d.name, np.ptp(verts(d), 0).round(2), flush=True); return d
def crease(o, amp, seed):
    """Close cloth pulls into small folds across the limb."""
    p = verts(o); n = np.empty(len(p) * 3, np.float32); o.data.vertex_normals.foreach_get('vector', n); n = n.reshape(-1, 3); g = K.grain(p[None] * [1, 1, 2.1] + 5, seed, (.085, 1), (.032, .30))[0]; o.data.vertices.foreach_set('co', (p + n * (amp * (1 - 1.6 * np.abs(g).clip(0, 1.4)))[:, None]).astype(np.float32).ravel()); o.data.update()
def sculpt(shade, heads):
    bpy.ops.wm.read_factory_settings(use_empty=True); R = lambda d: mathutils.Matrix.Rotation(np.radians(d), 4, 'Z'); she, a = posed(shade, hers, mathutils.Matrix.Translation((-.03, .06, 1.37)) @ R(12) @ mathutils.Matrix.Diagonal((.86, .84, .92, 1))); he, b = posed(shade, his, mathutils.Matrix.Translation((.06, -.17, 1.50)) @ R(-14)); high = []
    red, blue = handless(dup(she)), handless(dup(he)); [solid(o, .009) for o in (red, blue)]; swell(red, .013, 4); swell(blue, .017, 5); [solid(o, .006) for o in (red, blue)]; crease(red, .0030, 3); crease(blue, .0036, 9)
    waist = a['Spine2'].z - .02; belt = b['Spine1'].z + .01
    for o, at, low in ((red, a, a['Hips'].z - .05), (blue, b, b['Hips'].z - .06)): gone(o, lambda c: c.z > at['Neck1'].z + .045 or c.z < low); m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 3; settle(o)
    hull = dup(she); hull = joined([hull, dup(he)]); solid(hull, .016); swell(hull, .012); m = hull.modifiers.new('t', 'DECIMATE'); m.ratio = min(1, 14000 / len(hull.data.polygons)); settle(hull)
    def skirt(name, body, at, z0, long, flare, nu, nv, force, frames):
        c = np.array([at['Spine1'].x, at['Spine1'].y]); A = np.arange(nu) / nu * 2 * np.pi; P = verts(body); q = P[np.abs(P[:, 2] - z0) < .02]; q = q[np.hypot(*(q[:, :2] - c).T) < .24]; r = even(np.maximum(reach(q, c, A, .16), .07), 6) + .001; rows = []
        for j in range(nv): t = j / (nv - 1); k = r * (1 + flare * t) + .05 * t + .012 * min(1, t * 6) * np.sin(A * 14 + np.sin(A * 3)); rows.append(np.stack([c[0] + np.sin(A) * k + WIND.x * .35 * t * t, c[1] + np.cos(A) * k + WIND.y * .35 * t * t, z0 + .012 * (j == 0) - long * t * np.ones(nu)], 1))
        o = grid(name, rows); o = blow(o, hull, [1. if j < 3 else 0 for j in range(nv) for _ in range(nu)], force, frames); return tag(o, 0, np.repeat(np.linspace(0, 1, nv), nu) ** 1.4)
    def sheet(name, top, spread, long, nv, force, frames, bend=.12):
        """A free length of cloth: `top` is where it is held, `spread` which way it opens."""
        nu = len(top); u = np.linspace(-1, 1, nu)[:, None]; rows = [np.array(top) + np.array(WIND)[None] * long * t + u * np.array(spread)[None] * t ** .8 + np.stack([np.zeros(nu), np.zeros(nu), .02 * t * np.sin(np.linspace(0, 19, nu))], 1) for t in np.linspace(0, 1, nv)]
        o = blow(grid(name, rows, False), hull, [1. if j < 2 else 0 for j in range(nv) for _ in range(nu)], force, frames, bend); return tag(o, 0, np.repeat(np.linspace(0, 1, nv), nu) ** 1.4)
    gown = skirt('gown', red, a, waist, 1.28, 1.05, 120, 70, 260, 44); tunic = skirt('tunic', blue, b, belt, .62, .5, 110, 34, 200, 34)
    def girdle(name, body, at, z0, h):
        c = np.array([at['Spine1'].x, at['Spine1'].y]); A = np.arange(120) / 120 * 2 * np.pi; P = verts(body); q = P[np.abs(P[:, 2] - z0) < .02]; q = q[np.hypot(*(q[:, :2] - c).T) < .24]; r = even(np.maximum(reach(q, c, A, .16), .07), 6); sag = -.012 * np.cos(A)
        return grid(name, [np.stack([c[0] + np.sin(A) * (r + o), c[1] + np.cos(A) * (r + o), z0 + y + sag], 1) for y, o in ((-h, .002), (-h, .013), (-h * .4, .016), (h * .4, .016), (h, .013), (h, .002))])
    sash, strap = girdle('sash', red, a, waist, .020), girdle('strap', blue, b, belt, .017); tag(sash, HOSE), tag(strap, HOSE)
    n = b['Neck1']; arc = [(n.x + np.sin(t) * (.165 + .02 * abs(np.sin(t))), n.y + .02 + np.cos(t) * .12, n.z - .045 - .035 * abs(np.sin(t))) for t in np.linspace(np.radians(72), np.radians(288), 74)]; mantle = sheet('mantle', arc, (-.10, .0, -.62), 1.75, 92, 240, 40, .2)
    psyche = head(f'{heads}/psyche.glb', (-7113.70, 18802.35, -6851.55), None, .094, 14, 8, 6, a['Head'] + V((.0, .035, .062)), lambda c: c.length < .26 and c.z > -.140 and (c.z > -.088 or abs(c.x) < .062 and c.y < .125))
    youth = head(f'{heads}/youth.glb', (-.62, -10.40, 8.0), None, .0885, -4, 6, -4, b['Head'] + V((.0, .02, .070)), lambda c: c.length < .26 and c.z > -.150 and (c.z > -.075 or np.hypot(c.x + .005, c.y + .01) < .105 or abs(c.x) < .058 and 0 < c.y < .14 and c.z > -.13))
    h = a['Head'] + V((0, -.005, .13)); band = [(h.x + np.sin(t) * .088, h.y + np.cos(t) * .10 - .02, h.z - .01 + .045 * np.cos((t - np.pi) * .9)) for t in np.linspace(np.radians(95), np.radians(265), 40)]; veil = sheet('veil', band, (.0, .1, -.34), 1.15, 66, 170, 40, .05)
    # Of the bodies only hands, feet and the root of the neck are ever seen; his legs are in dark hose.
    hose = handless(dup(he)); gone(hose, lambda c: c.z > b['Hips'].z - .45); swell(hose, .004)
    for o, at in ((she, a), (he, b)): n = at['Neck1']; skinned(o, lambda c: n.z - .03 < c.z < n.z + .15 and np.hypot(c.x - n.x, c.y - n.y - .35 * (c.z - n.z)) < .072 or at is a and c.z < a['LeftFoot'].z + .15)
    for o, k in ((red, RED), (blue, BLUE), (she, SKIN), (he, SKIN), (psyche, SKIN), (youth, SKIN), (hose, HOSE)): tag(o, k)
    for o, k in ((gown, RED), (tunic, BLUE), (mantle, MANTLE), (veil, VEIL)): o.data.attributes['part'].data.foreach_set('value', np.full(len(o.data.vertices), float(k), np.float32)); m = o.modifiers.new('s', 'SUBSURF'); m.levels = 1; settle(o)
    for o in list(bpy.data.objects):
        if o is hull or o.type != 'MESH': bpy.data.objects.remove(o)
    return dict(red=red, blue=blue, she=she, he=he, psyche=psyche, youth=youth, hose=hose, gown=gown, tunic=tunic, mantle=mantle, veil=veil, sash=sash, strap=strap)
def baked(parts, plan, linen, plain=()):
    """Thin copies laid out on one sheet as `plan` says, name = (triangles, room, already flat), and everything the painter needs to know about each point of it."""
    lows = []
    for k, (n, (x0, y0, x1, y1), sheet_) in plan.items():
        o = parts[k]; k in ('sash', 'strap') and o.data.flip_normals(); l = dup(o); m = l.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / sum(len(p.vertices) - 2 for p in l.data.polygons)); settle(l); lows.append(l)
        if not sheet_:
            while l.data.uv_layers: l.data.uv_layers.remove(l.data.uv_layers[0])
            unwrap(l)
        u = l.data.uv_layers[0]; u.name = 'uv'; q = np.empty(len(u.data) * 2, np.float32); u.data.foreach_get('uv', q); q = q.reshape(-1, 2); lo, hi = q.min(0), q.max(0); q = (q - lo) / (hi - lo) * [x1 - x0 - .006, y1 - y0 - .006] + [x0 + .003, y0 + .003]; u.data.foreach_set('uv', q.astype(np.float32).ravel())
    for x in list(parts.values()): [x.data.uv_layers.remove(u) for u in list(x.data.uv_layers)]
    high, low = joined(list(parts.values())), joined(lows); [setattr(p, 'use_smooth', True) for x in (high, low) for p in x.data.polygons]; high.data.materials.clear(); low.data.materials.clear()
    n = bake_from(high, low, TILE, 'NORMAL', .010); ao = bake_from(high, low, TILE, 'AO', .010)[..., 0]; edge = np.clip((bake_from(high, low, TILE, 'EMIT', .010)[..., 0] - .5) * 6, -1, 1); P = bake_from(high, low, TILE, 'POS', .010) - 4
    read = lambda k: np.array([d.value for d in low.data.attributes[k].data]); part, sway = read('part'), read('sway'); w = [np.clip(bake(low, (part == k).astype(float)), 0, 1) for k in range(6)]; tot = np.maximum(sum(w), .01); w = [x / tot for x in w]; hem = np.clip(bake(low, sway), 0, 1)
    g1, g2, g3 = K.grain(P, 3, (.20, 1), (.05, .6)), K.grain(P, 5, (.030, 1), (.010, .6)), K.grain(P, 8, (.005, 1)); rooms = [(k, slice(int((1 - y1) * TILE), int((1 - y0) * TILE)), slice(int(x0 * TILE), int(x1 * TILE))) for k, (_, (x0, y0, x1, y1), _) in plan.items()]
    for k, r, c in rooms: a = ao[r, c]; top = np.percentile(a[a > .02], 88) if (a > .02).any() else 1; print('AO', k, round(float(top), 2)); ao[r, c] = np.clip(a / max(top, .2), 0, 1)   # each against its own lightest: a bodice in his arms is not black
    hollow = np.maximum(np.clip(ao, 0, 1) ** 1.2, .45 * w[SKIN]);
    for k, r, c in rooms:
        if k in plain: n[r, c] = (.5, .5, 1); hollow[r, c] = np.maximum(hollow[r, c], .75)   # hands and necks are no finer in the sculpture, and what lies close to them spoils the bake
    weft = np.tile(np.asarray(K.Image.open(f'{linen}/linen_nor_gl.jpg').convert('RGB').resize((TILE // 8,) * 2, K.Image.LANCZOS), np.float32) / 255, (8, 8, 1)); cloth = 1 - w[SKIN] - w[HOSE]; v = n * 2 - 1; v[..., :2] += (weft[..., :2] * 2 - 1) * cloth[..., None] * .45; v[..., 0] += g3 * .02; n = v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-6) * .5 + .5
    return high, low, dict(n=n, P=P, w=w, hem=hem, hollow=hollow, edge=edge, cloth=cloth, g1=g1, g2=g2, g3=g3, part=part, sway=sway)
def write(high, low, base, hollow, rough, n, part, sway, name, out):
    K.freeze(low, mathutils.Matrix.Rotation(np.pi, 4, 'Z')); m = bpy.data.materials.new(name); m.use_nodes = True; m.use_backface_culling = False; nt = m.node_tree; pr = nt.nodes['Principled BSDF']; im = lambda a, col: (lambda i: (setattr(i.colorspace_settings, 'name', 'sRGB' if col else 'Non-Color'), i.pixels.foreach_set(np.dstack([a, np.ones((TILE, TILE))]).astype(np.float32)[::-1].ravel()), i.pack(), i)[-1])(bpy.data.images.new('t', TILE, TILE))
    def tex(a, col): t = nt.nodes.new('ShaderNodeTexImage'); t.image = im(a, col); return t
    nt.links.new(tex(np.clip(base, 0, 1) ** (1 / 2.2), True).outputs[0], pr.inputs['Base Color']); sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tex(np.dstack([hollow, rough, rough * 0]), False).outputs[0], sep.inputs[0]); nt.links.new(sep.outputs[1], pr.inputs['Roughness']); nt.links.new(sep.outputs[2], pr.inputs['Metallic']); nn = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tex(n, False).outputs[0], nn.inputs['Color']); nt.links.new(nn.outputs[0], pr.inputs['Normal'])
    low.data.materials.clear(); low.data.materials.append(m); u = low.data.uv_layers.new(name='sway'); i = np.array([l.vertex_index for l in low.data.loops]); u.data.foreach_set('uv', np.stack([sway[i], 1 - part[i] / 8], 1).astype(np.float32).ravel()); low.data.uv_layers.active = low.data.uv_layers[0]; low.data.uv_layers[0].active_render = True
    for k in ('part', 'sway', 'hand'):
        if k in low.data.attributes and low.data.attributes[k].data_type == 'FLOAT': low.data.attributes.remove(low.data.attributes[k])
    low.name = name; bpy.data.objects.remove(high); bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True); print('WROTE', out, os.path.getsize(out) / 1e6, 'tris', sum(len(p.vertices) - 2 for p in low.data.polygons))
if __name__ == '__main__':
    linen, shade, heads, out = sys.argv[1:5]; parts = sculpt(shade, heads); print({k: (len(o.data.polygons), verts(o).min(0).round(2).tolist(), verts(o).max(0).round(2).tolist()) for k, o in parts.items()})
    if os.environ.get('LOOK'):
        for k, o in parts.items(): m = bpy.data.materials.new(k); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = [(.6, .55, .5, 1), (.35, .05, .06, 1), (.06, .09, .25, 1), (.05, .06, .12, 1), (.6, .55, .5, 1), (.05, .04, .05, 1)][int(o.data.attributes['part'].data[0].value)]; o.data.materials.clear(); o.data.materials.append(m)
        bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True); print('LOOKED'); sys.exit()
    # Each piece has its own place on the one sheet; the blown cloths keep the flat grid they were woven on.
    plan = dict(red=(5200, (0, .55, .36, 1), 0), blue=(5400, (.36, .55, .70, 1), 0), she=(2600, (.70, .82, .85, 1), 0), he=(1600, (.85, .82, 1, 1), 0), psyche=(4600, (.70, .55, .86, .82), 0), youth=(4600, (.86, .55, 1, .82), 0), hose=(1800, (.90, .30, 1, .55), 0), gown=(5600, (0, 0, .34, .55), 1), tunic=(3000, (.34, .30, .62, .55), 1), mantle=(5400, (.34, 0, .72, .30), 1), veil=(2400, (.62, .30, .90, .55), 1), sash=(500, (.72, 0, .74, .30), 1), strap=(500, (.75, 0, .77, .30), 1))
    high, low, b = baked(parts, plan, linen, ('she', 'he')); P, w, hem, hollow, edge, cloth, g1, g2, g3 = (b[k] for k in ('P', 'w', 'hem', 'hollow', 'edge', 'cloth', 'g1', 'g2', 'g3'))
    rgb = lambda *q: np.array(q)
    # One sword went through both of them. It went in at his back.
    d = P - np.array([.10, -.27, 1.24]); wound = np.exp(-(np.hypot(np.hypot(d[..., 0], d[..., 1] * .6), np.where(d[..., 2] < 0, d[..., 2] * .28, d[..., 2])) / (.062 * (1 + .22 * g2))) ** 4) * np.clip(w[BLUE] + w[MANTLE] * .6, 0, 1)
    vein = np.exp(-(K.grain(P, 15, (.09, 1), (.02, .3)) / .035) ** 2); worn = np.clip(hem * 1.2 - .35 + g1 * .10, 0, .7); fade = lambda c, to: (rgb(*c) * (1 + g1 * .14 + g2 * .07)[..., None]) * (1 - worn)[..., None] + rgb(*to) * worn[..., None]
    base = w[SKIN][..., None] * rgb(.62, .565, .52) * (1 + g1 * .04 - vein * .12)[..., None] + w[RED][..., None] * fade((.36, .035, .045), (.13, .020, .035)) + w[BLUE][..., None] * fade((.060, .100, .24), (.035, .05, .11)) + w[MANTLE][..., None] * fade((.045, .055, .125), (.022, .024, .050)) + w[VEIL][..., None] * fade((.62, .56, .53), (.36, .31, .36)) + w[HOSE][..., None] * rgb(.045, .036, .036) * (1 + g2 * .2)[..., None]
    base = base * (1 + edge * .16)[..., None] * (.25 + .75 * hollow)[..., None]; base = base * (1 - wound * .92)[..., None] + rgb(.090, .006, .008) * wound[..., None] * .92; rough = np.clip(w[SKIN] * .46 + cloth * .88 + w[HOSE] * .6 - wound * .5 + (1 - hollow) * .2 + g3 * .02, .25, 1)
    write(high, low, base, hollow, rough, b['n'], b['part'], b['sway'], 'lovers', out)
