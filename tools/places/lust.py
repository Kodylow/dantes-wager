"""The carried souls of Lust: six bodies thrown by the wind, each in a torn shroud. Needs `pip install bpy numpy`.
Source: Human Base Meshes 1.4.1 (Blender Studio; the two realistic bodies are by Dan Ulrich), CC0, from https://download.blender.org/demo/asset-bundles/human-base-meshes/
  python3 tools/places/lust.py <human_base_meshes_bundle.blend> <out folder> [name]   writes <name>.npz, and <name>.png to judge it by
  python3 tools/places/lust.py pack <out folder> public/assets/places/lust            joins them into souls.bin and souls.json
Bodies keep Blender's own axes: head towards +Z, back towards +Y, the hips at the origin."""
import sys, os, json, math
import numpy as np

J = {  # joints of the standing body, metres from the soles; x is his left
  'male': dict(pelvis=(0, .02, .93), belly=(0, .01, 1.06), chest=(0, .02, 1.2), neck=(0, .035, 1.41), head=(0, 0, 1.5), top=(0, -.01, 1.69), sh=(.165, .025, 1.345), el=(.285, .02, 1.1), wr=(.385, -.03, .87), hand=(.42, -.06, .73), hip=(.095, 0, .88), kn=(.135, 0, .48), an=(.17, .055, .09), toe=(.21, -.1, .02)),
  'female': dict(pelvis=(0, .02, .9), belly=(0, .0, 1.03), chest=(0, .01, 1.17), neck=(0, .03, 1.37), head=(0, -.01, 1.45), top=(0, -.01, 1.64), sh=(.145, .015, 1.305), el=(.245, .01, 1.06), wr=(.34, -.03, .84), hand=(.38, -.05, .71), hip=(.085, 0, .86), kn=(.11, 0, .47), an=(.125, .045, .09), toe=(.15, -.11, .02)),
}
BONES = [('pelvis', 'pelvis', 'belly', None), ('belly', 'belly', 'chest', 'pelvis'), ('chest', 'chest', 'neck', 'belly'), ('neck', 'neck', 'head', 'chest'), ('head', 'head', 'top', 'neck')]
for s in 'LR':
  BONES += [(f'arm{s}', f'sh{s}', f'el{s}', 'chest'), (f'fore{s}', f'el{s}', f'wr{s}', f'arm{s}'), (f'hand{s}', f'wr{s}', f'hand{s}', f'fore{s}'), (f'leg{s}', f'hip{s}', f'kn{s}', 'pelvis'), (f'shin{s}', f'kn{s}', f'an{s}', f'leg{s}'), (f'foot{s}', f'an{s}', f'toe{s}', f'shin{s}')]
# Where each limb points, in the body's own space: x to his left, y to his back, z to his crown. Spine bones bend by degrees: (forward, sideways, twist).
POSES = {
  # Thrown forward, one arm reaching for whoever is ahead.
  'reach': ('male', dict(belly=(-10, 4, 8), chest=(-14, 5, 10), neck=(-14, 0, 4), head=(-16, 4, 6)), dict(armL=(.35, -.35, .9), foreL=(.1, -.45, .9), handL=(0, -.2, 1), armR=(-.75, .5, -.35), foreR=(-.5, .35, -.8), handR=(-.3, .5, -.8), legL=(.12, .25, -1), shinL=(.05, .6, -.8), footL=(.0, .3, -1), legR=(-.2, -.35, -.95), shinR=(-.1, .55, -.85), footR=(0, .3, -1))),
  # Folded over herself, face in her arms.
  'fold': ('female', dict(belly=(16, 0, -6), chest=(20, -4, -8), neck=(20, 0, 0), head=(22, 6, 0)), dict(armL=(.45, -.75, .35), foreL=(-.75, -.35, .5), handL=(-.7, .1, .5), armR=(-.4, -.8, .2), foreR=(.7, -.25, .6), handR=(.5, .3, .6), legL=(.15, -.85, -.5), shinL=(.05, .55, -.85), footL=(0, .1, -1), legR=(-.15, -.55, -.85), shinR=(-.05, .7, -.7), footR=(0, .4, -.9))),
  # Bent backwards by the wind, arms dragged behind.
  'arch': ('male', dict(belly=(-16, -4, 0), chest=(-20, -6, -6), neck=(-18, 0, 0), head=(-26, -6, -10)), dict(armL=(.8, .55, .1), foreL=(.45, .75, -.45), handL=(.2, .5, -.8), armR=(-.7, .6, .35), foreR=(-.55, .8, .05), handR=(-.3, .8, -.5), legL=(.22, .2, -1), shinL=(.1, .75, -.65), footL=(0, .6, -.8), legR=(-.1, .3, -.95), shinR=(-.05, .35, -.95), footR=(0, .2, -1))),
  # Falling as if asleep, one arm across, hair before her.
  'swoon': ('female', dict(belly=(-6, 8, 10), chest=(-10, 10, 12), neck=(-10, 12, 8), head=(-18, 16, 14)), dict(armL=(.7, -.1, .7), foreL=(.55, .3, .75), handL=(.3, .6, .7), armR=(-.6, -.5, -.6), foreR=(.3, -.75, -.55), handR=(.6, -.4, -.6), legL=(.2, -.1, -1), shinL=(.05, .5, -.85), footL=(0, .3, -1), legR=(-.05, .15, -1), shinR=(.1, .7, -.7), footR=(.1, .5, -.85))),
  # Swimming against it, both arms out.
  'strive': ('male', dict(belly=(6, -6, -12), chest=(8, -8, -14), neck=(-14, 0, 6), head=(-14, 0, 10)), dict(armL=(.85, -.45, .3), foreL=(.4, -.75, .55), handL=(.1, -.5, .85), armR=(-.55, -.2, .85), foreR=(-.2, -.5, .85), handR=(0, -.1, 1), legL=(.25, -.6, -.8), shinL=(.1, .5, -.85), footL=(0, .3, -1), legR=(-.15, .4, -.9), shinR=(-.1, .5, -.85), footR=(0, .4, -.9))),
  # Turned to look back for somebody.
  'back': ('female', dict(belly=(-6, -4, 16), chest=(-8, -6, 20), neck=(-6, 0, 22), head=(-4, 6, 26)), dict(armL=(.55, .6, .5), foreL=(.35, .85, .2), handL=(.2, .9, -.1), armR=(-.6, .1, -.75), foreR=(-.35, -.45, -.8), handR=(-.2, -.3, -.9), legL=(.1, -.3, -.95), shinL=(0, .5, -.85), footL=(0, .3, -1), legR=(-.15, .1, -1), shinR=(-.05, .45, -.9), footR=(0, .3, -1))),
}

def make(blend, out, name):
  import bpy, bmesh
  from mathutils import Matrix, Vector, Euler, noise
  sex, spine, limbs = POSES[name]; seed = list(POSES).index(name)
  bpy.ops.wm.read_factory_settings(use_empty=True)
  mesh = f'GEO-body_{sex}_realistic'
  with bpy.data.libraries.load(blend) as (src, dst): dst.objects = [mesh]
  body = bpy.data.objects[mesh]; scene = bpy.context.scene; scene.collection.objects.link(body); body.parent = None; body.modifiers.clear()
  co = np.array([v.co for v in body.data.vertices]); mid = Vector(((co[:, 0].min() + co[:, 0].max()) / 2, 0, co[:, 2].min())); body.matrix_world = Matrix.Identity(4); body.data.transform(Matrix.Translation(-mid))
  j = {}
  for k, p in J[sex].items():
    if k in ('sh', 'el', 'wr', 'hand', 'hip', 'kn', 'an', 'toe'): j[k + 'L'] = Vector(p); j[k + 'R'] = Vector((-p[0], p[1], p[2]))
    else: j[k] = Vector(p)
  arm = bpy.data.objects.new('arm', bpy.data.armatures.new('arm')); scene.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
  for n, a, b, par in BONES:
    e = arm.data.edit_bones.new(n); e.head, e.tail = j[a], j[b]
    if par: e.parent = arm.data.edit_bones[par]
  bpy.ops.object.mode_set(mode='OBJECT'); body.select_set(True); arm.select_set(True); bpy.ops.object.parent_set(type='ARMATURE_AUTO')
  # Pose from the root out. A limb is swung so that it points where the table says; the spine is bent a little at each joint.
  for n, a, b, par in BONES:
    p = arm.pose.bones[n]; bpy.context.view_layer.update(); M = p.matrix.copy(); at = M.translation.copy(); R = M.to_3x3()
    if n in spine: f, s, t = (math.radians(q) for q in spine[n]); R = Euler((f, s, t)).to_matrix() @ R
    elif n in limbs: R = R.col[1].normalized().rotation_difference(Vector(limbs[n]).normalized()).to_matrix() @ R
    p.matrix = Matrix.Translation(at) @ R.to_4x4()
  bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); posed = bpy.data.meshes.new_from_object(body.evaluated_get(dg)); body.modifiers.clear(); body.parent = None; body.data = posed
  hips, chest = arm.pose.bones['pelvis'].head.copy(), arm.pose.bones['chest'].tail.copy(); crown = arm.pose.bones['head'].tail.copy(); skull = (arm.pose.bones['head'].head + crown) / 2
  # Held under the arms, in the plane of the ribs, close to the skin all the way round.
  cb = arm.pose.bones['chest']; ribs = cb.head.lerp(chest, .62); cup = (chest - cb.head).normalized(); cx = cb.matrix.to_3x3() @ (arm.data.bones['chest'].matrix_local.to_3x3().inverted() @ Vector((1, 0, 0))); cx = (cx - cup * cx.dot(cup)).normalized(); cy = cup.cross(cx)
  from mathutils.bvhtree import BVHTree
  skin = BVHTree.FromPolygons([v.co for v in body.data.vertices], [tuple(q.vertices) for q in body.data.polygons])
  # The shroud: a loose sleeve about the trunk, held at the ribs, that the wind drags out far past the feet and tears.
  rows, cols = 74, 56; length = 2.5; vs, fs = [], []; w = .235 if sex == 'male' else .215
  axis = (hips - ribs); down = Vector((0, .1, -1)).normalized(); ring = []
  for q in range(cols):
    a = q / cols * math.tau; d = cx * math.sin(a) - cy * math.cos(a); reach = []
    for k in range(7):
      h = skin.ray_cast(ribs - cup * .035 * k, d, .4); reach.append(h[3] if h[0] else .16)
    ring.append(min(.21, max(reach)))
  for _ in range(3): ring = [max(ring[q], (ring[q - 1] + ring[q] + ring[(q + 1) % cols]) / 3) for q in range(cols)]
  for r in range(rows):
    t = r / (rows - 1) * length; c = ribs + axis * (t / axis.length) if t < axis.length else hips + down * (t - axis.length); u = min(1, t / .5); u = u * u * (3 - 2 * u)
    for q in range(cols):
      # Gathered at the ribs, full below: the spare cloth is what folds.
      a = q / cols * math.tau; flat = cx * math.sin(a) - cy * math.cos(a); wide = Vector((flat.x, flat.y, flat.z * (1 - u))).normalized(); k = ring[q] + .016; full = w * (1.16 + .13 * math.sin(7 * a + seed) + .07 * math.sin(11 * a)); vs.append(c + wide * (k + (full - k) * u))
  for r in range(rows - 1):
    for q in range(cols): fs.append((r * cols + q, r * cols + (q + 1) % cols, (r + 1) * cols + (q + 1) % cols, (r + 1) * cols + q))
  me = bpy.data.meshes.new('shroud'); me.from_pydata(vs, [], fs); shroud = bpy.data.objects.new('shroud', me); scene.collection.objects.link(shroud)
  g = shroud.vertex_groups.new(name='pin'); g.add(list(range(cols)), 1, 'REPLACE')
  c = body.modifiers.new('c', 'COLLISION'); body.collision.thickness_outer = .012; body.collision.cloth_friction = 12
  m = shroud.modifiers.new('cloth', 'CLOTH'); st = m.settings; st.quality = 6; st.mass = .16; st.air_damping = .6; st.tension_stiffness = 15; st.compression_stiffness = 6; st.shear_stiffness = 2; st.bending_stiffness = .03; st.vertex_group_mass = 'pin'; st.shrink_min = 0; st.effector_weights.gravity = 0
  m.collision_settings.collision_quality = 3; m.collision_settings.distance_min = .008; m.collision_settings.use_self_collision = True; m.collision_settings.self_distance_min = .008
  F = 46; m.point_cache.frame_end = F; scene.frame_end = F
  def field(kind, strength, loc, rot, **o):
    bpy.ops.object.effector_add(type=kind, location=loc, rotation=rot); f = bpy.context.object.field; f.strength = strength
    for k, v in o.items(): setattr(f, k, v)
  field('WIND', 620, (0, 0, 4), (math.pi, 0, 0), noise=2, seed=seed + 3); field('WIND', 170, (0, -4, 0), (-math.pi / 2, 0, 0), noise=4, seed=seed + 9); field('TURBULENCE', 150, (.3 * seed, 0, 0), (0, 0, 0), size=.55, noise=2, seed=seed + 20)
  for f in range(1, F + 1): scene.frame_set(f)
  cloth = bpy.data.meshes.new_from_object(shroud.evaluated_get(bpy.context.evaluated_depsgraph_get())); shroud.modifiers.clear(); shroud.data = cloth
  # Tears: long slits that open towards the hem, and an edge that is nowhere straight.
  bm = bmesh.new(); bm.from_mesh(cloth); bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table(); gone = []
  for i, f in enumerate(bm.faces):
    r, q = divmod(i, cols); a = q / cols * math.tau; t = r / rows; n = noise.noise(Vector((math.sin(a) * 1.9, math.cos(a) * 1.9, t * 1.2 + seed * 7))); slit = noise.noise(Vector((math.sin(a) * 6, math.cos(a) * 6, t * .5 + seed * 3)))
    if t > .72 + n * .5 or t > .42 and slit > .5 - (t - .42) * .75: gone.append(f)
  bmesh.ops.delete(bm, geom=gone, context='FACES')
  seen, parts = set(), []
  for f in bm.faces:
    if f in seen: continue
    part, todo = [], [f]; seen.add(f)
    while todo:
      x = todo.pop(); part.append(x)
      for e in x.edges:
        for y in e.link_faces:
          if y not in seen: seen.add(y); todo.append(y)
    parts.append(part)
  parts.sort(key=len); bmesh.ops.delete(bm, geom=[f for p in parts[:-1] for f in p], context='FACES'); bm.to_mesh(cloth); bm.free()
  # Hair: locks that leave the back of the skull and stream with the cloth.
  rnd = np.random.default_rng(seed); hv, hf = [], []; locks = 26 if sex == 'female' else 13; far = .62 if sex == 'female' else .2; up = (crown - arm.pose.bones['head'].head).normalized(); back = Vector((0, 1, 0)); back = (back - up * back.dot(up)).normalized(); side = up.cross(back)
  for l in range(locks):
    a = rnd.uniform(-1.9, 1.9); h = rnd.uniform(-.1, 1.25); n = (back * math.cos(a) + side * math.sin(a)) * math.cos(h) + up * math.sin(h); p = skull + n * .092; d = n * .6 + Vector((0, .15, -1)); L = far * rnd.uniform(.5, 1.1); wd = rnd.uniform(.014, .03); ph = rnd.uniform(0, 6); o = len(hv); N = 9
    for k in range(N):
      u = k / (N - 1); q = p + n * .012 + (n * .5 * u * (1 - u) + d.normalized() * u) * L + Vector((math.sin(ph + u * 5), math.cos(ph * 2 + u * 4), 0)) * .05 * u; tw = side * math.cos(ph) + back * math.sin(ph); z = wd * (1 - u) ** .6
      for s in (-1, 0, 1): hv.append(q + tw * z * s + n * (0 if s else z * .6))
    for k in range(N - 1):
      for s in range(2): x = o + k * 3 + s; hf.append((x, x + 1, x + 4, x + 3))
  hm = bpy.data.meshes.new('hair'); hm.from_pydata(hv, [], hf); hair = bpy.data.objects.new('hair', hm); scene.collection.objects.link(hair)
  # Occlusion, worked out on the full bodies: what is folded under is dark.
  def merged(ratio):
    pos, nor, idx, kind = [], [], [], []; o = 0
    for ob, k in ((body, 0), (shroud, 1), (hair, 2)):
      r = ratio[k]
      if r <= 0: continue
      dup = ob.copy(); dup.data = ob.data.copy(); scene.collection.objects.link(dup); dup.modifiers.clear()
      if r < 1: d = dup.modifiers.new('d', 'DECIMATE'); d.ratio = r
      me = bpy.data.meshes.new_from_object(dup.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.calc_loop_triangles()
      P = np.array([v.co for v in me.vertices]); N = np.array([v.normal for v in me.vertices]); I = np.array([t.vertices for t in me.loop_triangles]) + o; pos.append(P); nor.append(N); idx.append(I); kind.append(np.full(len(P), k)); o += len(P); bpy.data.objects.remove(dup)
    return [np.concatenate(q) for q in (pos, nor, idx, kind)]
  P, N, I, K = merged((1, 1, 0)); tree = BVHTree.FromPolygons([Vector(p) for p in P], I.tolist())
  dirs = rnd.normal(size=(72, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]
  res = {}
  for lod, ratio in (('near', NEAR), ('mid', MID), ('far', FAR)):
    P, N, I, K = merged(ratio); ao = np.ones(len(P))
    for i, (p, n) in enumerate(zip(P, N)):
      if K[i] == 2: ao[i] = .75; continue
      hit = tot = 0
      for d in dirs:
        w8 = float(d @ n)
        if K[i] == 1: w8 = abs(w8)
        elif w8 <= .05: continue
        tot += w8; h = tree.ray_cast(Vector(p + (n if d @ n > 0 else -n) * .012), Vector(d), .7)
        if h[0]: hit += w8 * (1 - h[3] / .7) ** .5
      ao[i] = 1 - hit / max(tot, 1e-6)
    res.update({f'{lod}P': (P - np.array(hips)).astype('f4'), f'{lod}N': N.astype('f4'), f'{lod}I': I.astype('u4'), f'{lod}K': K.astype('u1'), f'{lod}A': ao.astype('f4')}); print(name, lod, len(P), 'verts', len(I), 'tris')
  os.makedirs(out, exist_ok=True); np.savez(f'{out}/{name}.npz', **res)
  picture(res, f'{out}/{name}.png')

NEAR, MID, FAR = (.2, .3, 1), (.026, .05, 0), (.0024, .0065, 0)
def picture(res, path):
  import bpy
  from mathutils import Vector
  bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
  for lod, dx in (('near', 0), ('mid', 1.9), ('far', 3.4)):
    me = bpy.data.meshes.new(lod); P = res[lod + 'P'] + np.array([dx, 0, 0]); me.from_pydata(P.tolist(), [], res[lod + 'I'].tolist()); a = me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.repeat(np.stack([res[lod + 'A']] * 3 + [np.ones(len(P))], 1), 1, 0).ravel()); me.shade_smooth()
    m = bpy.data.materials.new(lod); m.use_nodes = True; n = m.node_tree.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'ao'; m.node_tree.links.new(n.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Base Color']); me.materials.append(m); s.collection.objects.link(bpy.data.objects.new(lod, me))
  for loc, e, c in (((-4, -5, 3), 500, (1, .95, .9)), ((5, 4, 2), 420, (.7, .75, 1))):
    l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); l.data.energy = e; l.data.color = c; l.data.size = 2; l.location = loc; l.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(l)
  cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(cam); s.camera = cam; cam.location = (-3.4, -5.4, 1.2); cam.rotation_euler = (Vector((1.5, 0, -.35)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 40
  w = bpy.data.worlds.new('w'); s.world = w; s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.render.resolution_x, s.render.resolution_y = 900, 640; s.render.filepath = path; bpy.ops.render.render(write_still=True)

if __name__ == '__main__':
  if sys.argv[1] == 'pack':
    src, dst = sys.argv[2:4]; os.makedirs(dst, exist_ok=True); head, blob = [], b''
    for n in POSES:
      d = np.load(f'{src}/{n}.npz'); e = {'id': n}
      for lod in ('near', 'mid', 'far'):
        P, N, A, K, I = (d[lod + q] for q in 'PNAKI'); q = np.clip(np.round(P / 3 * 32767), -32767, 32767).astype('<i2'); v = np.concatenate([q, np.zeros((len(P), 1), '<i2')], 1).astype('<i2'); nn = np.concatenate([np.round(N * 127), np.zeros((len(P), 1))], 1).astype('i1'); c = np.stack([np.round(np.clip(A, 0, 1) * 255), K * 100, 0 * A, 0 * A], 1).astype('u1')
        e[lod] = {'at': len(blob), 'verts': len(P), 'tris': len(I)}; blob += v.tobytes() + nn.tobytes() + c.tobytes() + I.astype('<u2').tobytes(); blob += b'\0' * (-len(blob) % 4)
      head.append(e)
    open(f'{dst}/souls.bin', 'wb').write(blob); json.dump({'span': 3, 'souls': head}, open(f'{dst}/souls.json', 'w')); print(len(blob), 'bytes')
  else:
    for n in (sys.argv[3:] or POSES): make(sys.argv[1], sys.argv[2], n)
