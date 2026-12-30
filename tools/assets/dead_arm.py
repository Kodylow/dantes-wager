"""python3 tools/assets/dead_arm.py: the right arm of a shade, from above the elbow to the nails, reaching, as numbers in src/render/guardians/arm.json. The bosses use it by the hundred, so it has no texture of its own: each corner carries how light the skin is there."""
import bpy, bmesh, json, base64, numpy as np
from mathutils import Matrix, Quaternion, Vector
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='/tmp/mk/shade-plain.glb'); S = bpy.context.scene
o = [q for q in S.objects if q.type == 'MESH' and q.find_armature()][0]; arm = o.find_armature(); bpy.context.view_layer.objects.active = arm
if arm.animation_data: arm.animation_data_clear()
for b in arm.pose.bones: b.matrix_basis.identity()
bpy.context.view_layer.update(); K = 'RightHand'; W = lambda n, t=0: arm.matrix_world @ (arm.pose.bones[n].tail if t else arm.pose.bones[n].head)
wrist, elbow, mid, ind, pin = W('RightHand'), W('RightForeArm'), W('RightMiddle1'), W('RightIndex1'), W('RightPinky1'); fore = (wrist - elbow).normalized(); across = (ind - pin).normalized(); palm = fore.cross(across).normalized(); thumb = W('RightThumb1'); print('fore', fore, 'palm', palm)
# Fingers half shut, each a little otherwise; the wrist bent back.
def bend(n, a, ax):
    b = arm.pose.bones[n]; m = arm.matrix_world @ b.matrix; h = m.translation.copy(); R = Matrix.Translation(h) @ Matrix.Rotation(a, 4, ax) @ Matrix.Translation(-h); b.matrix = arm.matrix_world.inverted() @ R @ m; bpy.context.view_layer.update()
def world(n): return arm.matrix_world @ arm.pose.bones[n].head
grip = float(np.sign((thumb - wrist).dot(palm)) or 1)
bend('RightHand', -.45 * grip, across)
for n, a, c in (('Index', .3, .5), ('Middle', .5, .75), ('Ring', .7, .8), ('Pinky', .45, .6)): bend(f'Right{n}1', a * grip, across); bend(f'Right{n}2', c * grip, across)
for m in o.modifiers:
    if m.type == 'ARMATURE': m.use_deform_preserve_volume = True
d = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(d)); X = o.matrix_world; names = {g.index: g.name for g in o.vertex_groups}
keep = np.array([sum(g.weight for g in v.groups if names[g.group].startswith(('RightForeArm', 'RightHand', 'RightThumb', 'RightIndex', 'RightMiddle', 'RightRing', 'RightPinky', 'RightArm'))) > .5 for v in o.data.vertices]); shoulder = W('RightArm'); up = (elbow - shoulder); keep &= np.array([((X @ v.co) - elbow).dot(up.normalized()) > -.55 * up.length for v in me.vertices])
im = [n.image for n in o.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and 'Base Color' in str([l.to_socket.name for x in n.outputs for l in x.links])] or [n.image for n in o.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE']; im = im[0]; w, h = im.size; A = np.array(im.pixels[:], np.float32).reshape(h, w, 4)[..., :3] @ [.3, .59, .11]
uv = np.zeros((len(me.vertices), 2)); L = me.uv_layers[0].data
for l in me.loops: uv[l.vertex_index] = L[l.index].uv
from scipy import ndimage as nd
A = nd.gaussian_filter(A, 2); tone = A[np.clip((uv[:, 1] * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)]
b = bmesh.new(); b.from_mesh(me); T = b.verts.layers.float.new('tone'); b.verts.ensure_lookup_table()
for v in b.verts: v[T] = tone[v.index]
bmesh.ops.delete(b, geom=[v for v in b.verts if not keep[v.index]], context='VERTS'); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4); b.transform(X)
Y = fore; Z = (palm * grip - Y * (palm * grip).dot(Y)).normalized(); Q = Y.cross(Z); R = Matrix((Q, Y, Z)); b.transform((R @ Matrix.Identity(3)).to_4x4() @ Matrix.Translation(-elbow)); print('faces', len(b.faces))
b.normal_update(); b.verts.ensure_lookup_table(); b.verts.index_update(); P = np.array([v.co[:] for v in b.verts]); N = np.array([v.normal[:] for v in b.verts]); t = np.array([v[T] for v in b.verts]); bmesh.ops.triangulate(b, faces=b.faces); F = np.array([[v.index for v in f.verts] for f in b.faces]); lo, hi = P[:, 1].min(), P[:, 1].max(); print('from', P.min(0), 'to', P.max(0), 'tone', t.min(), t.mean(), t.max()); k = 1.25 / (hi - lo); P = P * k; P[:, 1] -= lo * k + .35
t = np.clip((t - np.percentile(t, 2)) / (np.percentile(t, 98) - np.percentile(t, 2)), 0, 1); e = lambda a: base64.b64encode(a.tobytes()).decode()
open('src/render/guardians/arm.json', 'w').write(json.dumps(dict(about='A shade\'s right arm, by tools/assets/dead_arm.py. p: positions over 16000; n: normals; t: how light the skin is; i: triangles.', p=e(np.round(P * 16000).astype('<i2')), n=e(np.round(N * 127).astype('i1')), t=e((t * 255).astype('u1')), i=e(F.astype('<u2')))) + '\n'); print(len(P), len(F))
