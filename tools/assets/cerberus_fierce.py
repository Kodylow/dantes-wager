"""python3 tools/assets/cerberus_fierce.py <raw.glb> <out.glb>, between cerberus-worm.py head and pack.sh. He was grown as somebody's dog. Here his ears go flat, his brows come down over his eyes, his lip comes up off his teeth, and he is given all the teeth he has a use for."""
import bpy, bmesh, sys, numpy as np
from mathutils import Vector, Quaternion
from mathutils.bvhtree import BVHTree
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=sys.argv[1]); o = [q for q in bpy.context.scene.objects if q.type == 'MESH'][0]; me = o.data
if me.has_custom_normals: bpy.context.view_layer.objects.active = o; bpy.ops.mesh.customdata_custom_splitnormals_clear()
nt = me.materials[0].node_tree; bs = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]; q = [bs.inputs['Base Color'].links[0].from_node]; im = None
while q and not im:
    n = q.pop(); im = n.image if n.type == 'TEX_IMAGE' else None
    for i in n.inputs: q += [l.from_node for l in i.links]
W, H = im.size; A = np.array(im.pixels[:], np.float32).reshape(H, W, 4)[..., :3]
b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4); b.verts.ensure_lookup_table(); L = b.loops.layers.uv.active; N = len(b.verts); uv = np.zeros((N, 2))
for v in b.verts:
    if v.link_loops: uv[v.index] = v.link_loops[0][L].uv
C = A[np.clip((uv[:, 1] * H).astype(int), 0, H - 1), np.clip((uv[:, 0] * W).astype(int), 0, W - 1)]
# In the game's measures: Y up, he looks along +Z.
P = np.array([(v.co.x, v.co.z, -v.co.y) for v in b.verts]); sm = lambda a, z, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (z - a), 0, 1)); x, y, z = P.T
red = (C[:, 0] > .25) & (C[:, 0] > 2.6 * C[:, 1]) & (y > .2) & (z > .2); eyes = [P[red & (s * (x - .23) > 0)].mean(0) for s in (-1, 1)]; print('eyes', eyes, red.sum())
mid = (eyes[0][0] + eyes[1][0]) / 2; tooth = (C[:, 0] > .3) & (C[:, 0] - C[:, 2] > .1) & (np.abs(C[:, 1] - (C[:, 0] + C[:, 2]) / 2) < .07) & (C[:, 1] > .24) & (y < -.6) & (z > 1.2); print('tooth', tooth.sum()); D = np.zeros_like(P)
for e, s in zip(eyes, (-1, 1)):
    c = e + [0, .62, .1]; k = np.exp(-(((x - c[0]) / .85) ** 2 + ((y - c[1]) / .5) ** 2 + ((z - c[2]) / .8) ** 2)); inner = np.clip((c[0] - x) * s / .8, -1, 1); D += k[:, None] * np.stack([0 * x, -.2 - .34 * inner, .3 + .22 * inner], 1)
mz = np.clip((x - .05) / 1.1, -1.4, 1.4); top = sm(1.5, 2.1, z) * sm(3.9, 3.2, z) * sm(-.9, -.1, y) * sm(1.5, .9, np.abs(x - .05)); D[:, 1] += top * .1 * np.sin((z - np.abs(mz) * .55) * 11)
lip = sm(1.1, 2., z) * sm(-2.3, -1.6, y) * sm(-.55, -1.1, y) * sm(.3, .8, np.abs(x - .05)) * ~tooth; D[:, 1] += lip * .42; D[:, 0] += np.sign(x - .05) * lip * .16; P = P + D; x, y, z = P.T
# The ears, hinged where they leave the skull.
for s in (-1, 1):
    r = (x - .2) * s; w = sm(2.1, 3.1, r) * sm(-.35, .25, y - (.3 - (r - 3.2) * 1.05)) * sm(-3.2, -2.4, z); a, d = Vector((s * .8, -.85, .45)).normalized(), Vector((s * .5, .02, -1.)).normalized(); R = a.rotation_difference(d); c = Vector((.2 + s * 2.5, 1.5, -.9))
    for i in np.where(w > .001)[0]:
        t = Quaternion().slerp(R, float(w[i])); far = max(0, r[i] - 3) / 2.6; p = Vector(P[i]) - c; P[i] = c + t @ p * (1 + .18 * far)
# His own teeth, longer.
seen = np.zeros(N, bool); teeth = 0
for i in np.where(tooth)[0]:
    if seen[i]: continue
    st, g = [i], []; seen[i] = True
    while st:
        j = st.pop(); g.append(j)
        for e in b.verts[j].link_edges:
            k = e.other_vert(b.verts[j]).index
            if tooth[k] and not seen[k]: seen[k] = True; st.append(k)
    g = np.array(g)
    if len(g) < 40: continue
    G = P[g]; up = G[:, 1].mean() > -2.6; h = np.ptp(G[:, 1])
    if h < .25: continue
    root = G[:, 1].max() if up else G[:, 1].min(); c = G.mean(0); u = np.abs(G[:, 1] - root) / h; ax = np.array([G[u > .8].mean(0) - G[u < .25].mean(0)])[0]; P[g] = G + u[:, None] * ax * 1.05 + (G - c) * [.28, 0, .28] * (1 - u[:, None]) ; teeth += 1; ivory = uv[g[len(g) // 2]]
print('teeth', teeth)
# And the ones between, down both jaws.
b.verts.ensure_lookup_table()
for i, v in enumerate(b.verts): v.co = (P[i][0], -P[i][2], P[i][1])
b.normal_update(); T = BVHTree.FromBMesh(b); rng = np.random.default_rng(6); made = 0; best = np.argmax((C[:, 0] + C[:, 1]) * tooth); ivory = uv[best]
for up in (1, 0):
    for s in (-1, 1):
        for n in range(8):
            f = n / 7; zz = 3.0 - 2.05 * f if up else 2.75 - 1.7 * f; m = hit = None
            for wide in (1, .9, .8, .68, .55):
                xx = .05 + s * ((.86 + .3 * f) if up else (.66 + .34 * f)) * wide; m = Vector((xx, -zz, -1.15 - (zz + 1.1) * .357)); hit = T.ray_cast(m, Vector((0, 0, 1 if up else -1)), 3)
                if hit[0] and (hit[0].z < -.35 if up else hit[0].z > -4.6): break
            else: print('none', up, s, n); continue
            h = (.62 if n % 2 else .85) * (1 - .45 * f) * rng.uniform(.85, 1.15); rad = .15 * (1.1 - .3 * f); d = Vector((s * .16, .12 + .1 * rng.uniform(-1, 1), -1 if up else 1)).normalized(); base = hit[0] - d * .14; X = d.orthogonal().normalized(); Y = d.cross(X); rings = []
            for t in (0, .35, .7, .92): rr = rad * (1 - t ** 1.5) + .012; rings.append([b.verts.new(base + d * (h * t) + Vector((0, .1 * h * t * t, 0)) + (X * np.cos(a) + Y * np.sin(a)) * rr) for a in np.arange(9) / 9 * 2 * np.pi])
            tip = b.verts.new(base + d * h + Vector((0, .1 * h, 0))); fs = [b.faces.new((A0[i], A0[(i + 1) % 9], B0[(i + 1) % 9], B0[i])) for A0, B0 in zip(rings, rings[1:]) for i in range(9)] + [b.faces.new((rings[-1][i], rings[-1][(i + 1) % 9], tip)) for i in range(9)]; made += 1
            for q in fs:
                q.material_index = 0
                for l in q.loops: l[L].uv = ivory + rng.uniform(-3, 3, 2) / W
print('new teeth', made)
for v in b.verts:
    f = -v.co.y - 1.1
    if f > 0: v.co.y -= .2 * f
bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 3]); b.normal_update()
for f in b.faces: f.smooth = True
b.to_mesh(me); b.free(); print('eyes now', [[e[0], e[1], e[2] + .2 * max(0, e[2] - 1.1)] for e in eyes]); bpy.ops.export_scene.gltf(filepath=sys.argv[2], export_format='GLB', export_yup=True, export_image_format='AUTO')
