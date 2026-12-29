"""Models the damned of the fourth circle: a soul leaning its chest into a weight, seen from behind (Inferno 7.27), and three clerics (7.46-48).
Run: python3 -I tools/places/avarice_souls.py <out.glb> [render.png]. Faces +x, feet at the origin, y up."""
import sys, os, math
import numpy as np
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from avarice_sculpt import A, ball, blend, grain, mesh, rod, smin
OUT = sys.argv[1]; SHOT = sys.argv[2] if len(sys.argv) > 2 else None; bpy.ops.wm.read_factory_settings(use_empty=True); O = []

# --- the pusher: starved, bent, all the weight on the back leg ---
def soul(stride):
    hip, chest, neck, skull = (-.12, .84, 0), (.3, 1.2, 0), (.47, 1.33, 0), (.6, 1.34, 0); a, b = (.13, -.13) if stride else (-.13, .13)
    torso = [rod(hip, chest, .125, .17, .95), ball((.36, 1.24, 0), (.15, .13, .22)), ball((-.16, .84, .07), (.12, .12, .1)), ball((-.16, .84, -.07), (.12, .12, .1)), rod(chest, neck, .08, .055)]
    back = [rod((-.12, .8, a), (-.42, .5, a), .088, .062), rod((-.42, .5, a), (-.78, .13, a), .06, .036), rod((-.78, .1, a), (-.66, .03, a), .04, .03)]; fore = [rod((-.08, .8, b), (.22, .52, b), .088, .062), rod((.22, .52, b), (.0, .1, b), .058, .036), rod((-.02, .06, b), (.16, .03, b), .042, .03)]
    arms = [f for s in (1, -1) for f in (rod((.38, 1.27, s * .2), (.5, .98 + .1 * s, s * .32), .06, .046), rod((.5, .98 + .1 * s, s * .32), (.78, 1.14 + .08 * s, s * .25), .045, .032), ball((.82, 1.16 + .08 * s, s * .25), (.035, .06, .045)))]
    body = blend(torso + back + fore + arms, .055); head = blend([ball(skull, (.115, .1, .085)), ball((.66, 1.27, 0), (.07, .07, .06))], .04)
    def f(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]; d = smin(body(P), head(P), .04); u = (x + y - .7) / 1.4; ribs = np.sin((x * .8 + y * .6) * 62) * np.exp(-((x - .22) / .16) ** 2) * (y > .95) * (np.abs(z) > .05); spine = np.exp(-(z / .018) ** 2) * (y > 1.0) * (.5 + .5 * np.sin((x + y) * 48))
        return d + .004 * ribs - .007 * spine + .006 * np.exp(-(z / .03) ** 2) * (x < -.1) * (y > .74) * (y < .93)
    return f
box = (-.95, -.06, -.5), (.95, 1.55, .5)
O += [mesh('push0', soul(0), *box, .022, 520), mesh('push1', soul(1), *box, .022, 520), mesh('far0', soul(0), *box, .03, 116), mesh('far1', soul(1), *box, .03, 116)]

# --- the clerics: cloaks heavy enough to bow whoever wears them, and no face under the cowl ---
def cleric(kind, seed):
    core = blend([rod((0, .1, 0), (.02, 1.12, 0), .5, .24), ball((.03, 1.22, 0), (.26, .2, .36)), ball((.13, 1.42, 0), (.2, .16, .2)), rod((.12, 1.16, .3), (.34, .82, .1), .13, .1), rod((.12, 1.16, -.3), (.34, .82, -.1), .13, .1), ball((-.5, .08, .05), (.35, .1, .3))], .14); cowl = blend([ball((.24, 1.58, 0), (.2, .22, .19)), ball((.12, 1.5, 0), (.2, .2, .2))], .1); mouth = ball((.42, 1.54, 0), (.17, .16, .11))
    if kind == 'broad': hat = [ball((.24, 1.78, 0), (.17, .11, .17))]; brim = lambda P: np.maximum(np.hypot((P[..., 0] - .25) , P[..., 2]) - .37 - .02 * np.sin(np.arctan2(P[..., 2], P[..., 0]) * 3 + seed), np.abs(P[..., 1] - 1.77 + .9 * np.hypot(P[..., 0] - .25, P[..., 2]) ** 2 + .03 * np.sin(P[..., 2] * 7 + seed)) - .018)
    else: hat = [ball((.2, 1.93, 0), (.165, .34, .165))] + [ball((.2, y, 0), (r, .028, r)) for y, r in ((1.76, .175), (1.92, .18), (2.07, .16))] + [ball((.2, 2.28, 0), .035)]; brim = None
    H = blend(hat, .015)
    def f(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]; a = np.arctan2(z, x + .02); fall = np.clip((1.25 - y) / 1.2, 0, 1); d = core(P); q = a * 9 + 1.3 * np.sin(y * 2.4 + seed) + .8 * np.sin(a * 2 + seed)
        d = d - .05 * fall * (np.abs(np.sin(q)) ** .6 - .5) - .016 * fall * np.sin(a * 23 + y * 3) + .012 * grain(P, 6, seed) * (1 - fall); d = smin(d, cowl(P) + .008 * np.sin(y * 40 + x * 22), .05); d = np.maximum(d, -mouth(P)); d = np.maximum(d, -y); d = np.minimum(d, H(P) + .004 * grain(P, 14))
        return np.minimum(d, brim(P)) if brim else d
    return f
for n, k, s in (('cleric0', 'broad', 1), ('cleric1', 'tiara', 4), ('cleric2', 'broad', 7)): O.append(mesh(n, cleric(k, s), (-1, -.03, -.9), (1, 2.4, .9), .016, 3400))

sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); m = bpy.data.materials.new('soul'); [o.data.materials.append(m) for o in O]
for i, o in enumerate(O): o.location = (i * 2.2, 0, 0)
for o in O: bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; c = o.data.color_attributes.new('A', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = c; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
if SHOT:
    from mathutils import Vector
    w.node_tree.nodes['Background'].inputs[1].default_value = .3; l = bpy.data.lights.new('l', 'SUN'); l.energy = 4; q = bpy.data.objects.new('l', l); q.rotation_euler = (.6, .5, 0); sc.collection.objects.link(q); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 16; cam.location = (6.6, -12, 5); cam.rotation_euler = (Vector((6.6, 0, 1)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.resolution_x = 1600; sc.render.resolution_y = 400; sc.render.filepath = SHOT; bpy.ops.render.render(write_still=True)
for o in O: o.location = (0, 0, 0)
m.node_tree.nodes.clear() if m.node_tree else None
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in O]; bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT', export_yup=True)
