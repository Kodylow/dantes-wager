"""python3 cavalcante.py <linen folder> <shade.glb, unpacked> <old.glb> <out.glb> : Cavalcante, "a shadow at his side, uncovered to the chin; I think that he had risen upon his knees" (10.52-54), a father looking round for his son.
Our own bare man on his knees in a burnt shroud, one hand held out and one at his breast; the head is Miquel Blay's old man. Dressed, blown and painted with the tools of lovers.py; the fire below him is the wind."""
import bpy, bmesh, mathutils, numpy as np, os, sys
import lovers as L, throng as T, bodies as K
from lovers import V, aim, turn, X, dup, solid, swell, verts, reach, even, grid, settle, handless, skinned, crease, tag, head, blow, joined
L.WIND = V((.42, -.55, .62)).normalized()
SKIN, SHROUD, CLOAK, HAIR = L.SKIN, L.RED, L.MANTLE, L.VEIL
def begging(r):
    turn(r, 'Spine1', X, -4); turn(r, 'Chest', X, -8)
    for s, k in (('Left', -1), ('Right', 1)): aim(r, s + 'Leg', s + 'Shin', (k * .14, .25, -1)); aim(r, s + 'Shin', s + 'Foot', (0, -1, -.2)); aim(r, s + 'Foot', s + 'ToeBase', (0, -1, -.3))
    aim(r, 'LeftArm', 'LeftForeArm', (-.50, .62, -.72)); aim(r, 'LeftForeArm', 'LeftHand', (-.12, .94, .46)); aim(r, 'LeftHand', 'LeftMiddle1', (-.05, 1, .30))
    aim(r, 'RightArm', 'RightForeArm', (.46, .16, -1)); aim(r, 'RightForeArm', 'RightHand', (-.76, .74, .60)); aim(r, 'RightHand', 'RightMiddle1', (-.90, .02, .58))
def sculpt(shade, old):
    bpy.ops.wm.read_factory_settings(use_empty=True); man, a = L.posed(shade, begging, mathutils.Matrix.Translation((0, 0, 1.0)) @ mathutils.Matrix.Diagonal((.94, .92, 1, 1))); n = a['Neck1']
    robe = handless(dup(man)); solid(robe, .009); swell(robe, .025, 5); solid(robe, .006); crease(robe, .0052, 21); L.gone(robe, lambda c: c.z > n.z + .012 or c.z < .34); m = robe.modifiers.new('s', 'SMOOTH'); m.iterations = 2; settle(robe)
    hull = dup(man); solid(hull, .016); swell(hull, .020); m = hull.modifiers.new('t', 'DECIMATE'); m.ratio = min(1, 12000 / len(hull.data.polygons)); settle(hull)
    # An old man's cloak, pinned across the shoulders, open in front, the heat under it.
    nu, nv = 120, 62; A = np.radians(np.linspace(62, 298, nu)); u = np.linspace(-1, 1, nu); P = verts(hull); rows = []
    for t in np.linspace(0, 1, nv):
        z = n.z + .015 - .05 * abs(np.sin(A)) * min(1, t * 6) - .80 * t; k = .115 + .20 * min(1, t * 3.2) ** .8 + .16 * t + .014 * min(1, t * 5) * np.sin(A * 15 + np.sin(A * 4) * 1.3); rows.append(np.stack([n.x + np.sin(A) * k * 1.12, n.y - .015 + np.cos(A) * k * .86, z * np.ones(nu)], 1))
    pin = [1. if j < 2 else 0 for j in range(nv) for _ in range(nu)]; cloak = blow(grid('cloak', rows, False), hull, pin, 34, 46, .25); tag(cloak, CLOAK, np.repeat(np.linspace(0, 1, nv), nu) ** 1.6)
    face = head(old, (-.058, -.66, 1.56), None, .078, -8, -20, 5, a['Head'] + V((0, .012, .070)), lambda c: c.length < .30 and (c.z > -.080 or c.y < -.005 and c.z > -.19 or c.z > -.155 and abs(c.x) < .075 and c.y < .105))
    for s in ('Left', 'Right'):   # skin only from the wrist on: more of it would come through the sleeve
        h = a[s + 'Hand']; d = (h - a[s + 'ForeArm']).normalized(); L.gone(man, lambda c: (c - h).length < .30 and (c - h).dot(d) < -.045)
    # A hood thrown back lies round his neck in a heavy roll.
    B, C = np.linspace(0, 2 * np.pi, 150, endpoint=False), np.linspace(0, 2 * np.pi, 26, endpoint=False); roll = []
    for c in C: f = np.sin(B * 9 + 2.2 * np.sin(B * 2) + c * 1.7) * .0055 + np.sin(B * 21 + c * 3) * .002; k = .036 + .016 * (1 - np.cos(B)) / 2 + f; roll.append(np.stack([n.x + np.sin(B) * (.098 + np.cos(c) * k), n.y + .012 + np.cos(B) * (.098 + np.cos(c) * k), n.z + .024 - .034 * np.cos(B) + np.sin(c) * k * .95], 1))
    cowl = grid('cowl', [*roll, roll[0]]); cowl.data.flip_normals(); tag(cowl, CLOAK)
    skinned(man, lambda c: n.z - .015 < c.z < n.z + .12 and np.hypot(c.x - n.x, c.y - n.y - .35 * (c.z - n.z)) < .075); tag(robe, SHROUD); tag(man, SKIN); tag(face, SKIN); m = cloak.modifiers.new('s', 'SUBSURF'); m.levels = 1; settle(cloak)
    for o in list(bpy.data.objects):
        if o is hull or o.type != 'MESH': bpy.data.objects.remove(o)
    return dict(robe=robe, cloak=cloak, cowl=cowl, man=man, face=face)
if __name__ == '__main__':
    linen, shade, old, out = sys.argv[1:5]; parts = sculpt(shade, old); print({k: (len(o.data.polygons), verts(o).min(0).round(2).tolist(), verts(o).max(0).round(2).tolist()) for k, o in parts.items()})
    if os.environ.get('LOOK'):
        for k, o in parts.items(): m = bpy.data.materials.new(k); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = dict(robe=(.25, .2, .16, 1), cloak=(.16, .03, .03, 1), cowl=(.16, .03, .03, 1)).get(k, (.6, .55, .5, 1)); o.data.materials.clear(); o.data.materials.append(m)
        bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True); print('LOOKED'); sys.exit()
    plan = dict(robe=(7000, (0, .45, .50, 1), 0), face=(8000, (.50, .45, 1, 1), 0), cloak=(6500, (0, 0, .62, .45), 1), cowl=(2400, (.62, .22, 1, .45), 1), man=(2400, (.62, 0, 1, .22), 0))
    high, low, b = L.baked(parts, plan, linen, ('man',)); P, w, hem, hollow, edge, cloth, g1, g2, g3 = (b[k] for k in ('P', 'w', 'hem', 'hollow', 'edge', 'cloth', 'g1', 'g2', 'g3')); rgb = lambda *q: np.array(q)
    # The fire has climbed him from below for sixty years: ash above, char under it, and a live edge between.
    burn = np.clip((.60 - P[..., 2]) / .30 + g1 * .42 + g2 * .16, -1, 2) * cloth + np.clip((hem - .72) * 4 + g2 * .5, 0, 1) * w[CLOAK]; char = np.clip(burn * 2.2, 0, 1); live = np.exp(-((burn - .62 + g3 * .05) / .07) ** 2) * np.clip(g2 * 1.4 + .45, 0, 1) * cloth
    soot = np.clip(.30 + g1 * .5 - (P[..., 2] - 1.05) * 1.0, 0, 1) * .45; mix = lambda x, y, k: x * (1 - k)[..., None] + y * k[..., None]
    skin = mix(rgb(.50, .455, .41) * (1 + g1 * .05 + g2 * .05)[..., None], rgb(.10, .085, .078), soot); linen_ = rgb(.27, .215, .165) * (1 + g1 * .22 + g2 * .12)[..., None]; wool = rgb(.155, .026, .024) * (1 + g1 * .2 + g2 * .1)[..., None]
    base = w[SKIN][..., None] * skin + w[SHROUD][..., None] * linen_ + w[CLOAK][..., None] * wool; base = mix(base, rgb(.018, .015, .014) * (1 + g2 * .3)[..., None], char); base = base * (1 + edge * .2)[..., None] * (.18 + .82 * hollow)[..., None]
    base = mix(base, rgb(1, .16, .0), np.clip(live, 0, 1)); rough = np.clip(w[SKIN] * .62 + cloth * .92 + (1 - hollow) * .1 + g3 * .02, .3, 1); L.write(high, low, base, hollow, rough, b['n'], b['part'], b['sway'], 'cavalcante', out)
