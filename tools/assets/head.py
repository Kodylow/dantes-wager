"""Dante's own head, grown by itself so that all its detail goes into the face (TRELLIS.2, from our pictures of him from before, his left and behind). python3 head.py look <head.npz> sheet.png draws it with a ruler; dante.py sets it in the hood.
After Botticelli's portrait of about 1495: clean-shaven, long and lean, a hooked nose, the lower lip and the chin pushed out, and the linen cap that he wears in all the old pictures, under the red hood."""
import os, sys; os.environ.setdefault('TILE', '2048')
import numpy as np, bpy, bmesh
from scipy import ndimage as N
import bodies as K, grown as G
from onto import View
TILE = K.TILE
BUST = dict(tall=.40, turn=0., tris=15000, ear=(.0, .032, .232), cut=.008, collar=.122, eye=(.034, .271))   # metres in the bust's own frame: its height, where the middle between his ears lies, and how much of its foot to drop
left = lambda v: np.stack([v[..., 1], -v[..., 0], v[..., 2]], -1)   # as he is seen from his left
def get(q, n, k=3): a = np.empty(len(q) * k, np.float32); q.foreach_get(n, a); return a.reshape(-1, k)
def grown(path, front, side, bust, kept=None):
    """The thin head and its four maps."""
    o = G.raw(path, bust['tall'], bust['turn']); v, a = get(o.data.vertices, 'co'), get(o.data.attributes['coat'].data, 'color', 4)[:, :3]; high = G.sealed(o, .0011, .003); G.dressed(high, o, .0011); low = G.thinned(o, .0014, bust['tris']); bpy.data.objects.remove(o); G.charted(low)
    if kept and os.path.exists(kept): got = dict(np.load(kept))
    else:
        got = G.laid(high, low, .006); got['ao'] = G.aired(low)
        if kept: np.savez(kept, **got)
    bpy.data.objects.remove(high); P, n = got['P'], got['nw']; f, w = View(front, v, a).lay(P, n, 200); out = got['coat'] * (1 - w[..., None]) + f * w[..., None]
    s = View(side, left(v), a)   # the picture of his left serves for his right as well
    for turn in (left, lambda q: left(q * [-1, 1, 1])):
        c, q = s.lay(turn(P), turn(n), 200); q = q * (1 - w) * (turn(P)[..., 1] < .01); out = out * (1 - q[..., None]) + c * q[..., None]
    return low, out, got
def collar(y): return BUST['collar'] - .050 * np.clip((-.050 - y) / .035, 0, 1)   # it comes up to his jaw and dips under his chin
def skin(col, got):
    """What the picture could not give: his scar, a cloth collar where the neck goes into the armour, and where skin shines (nose, brow and lip; hair is rough, eyes are wet)."""
    P, n = got['P'], got['n'].copy(); grey = lambda c: c @ np.array([.3, .59, .11], np.float32); x, z = P[..., 0], P[..., 2]; low = np.stack([N.gaussian_filter(col[..., c], 24) for c in range(3)], -1); hole = np.clip((grey(low) * .60 - grey(col)) / .03, 0, 1) * (z < .135) * (n[..., 2] > 0); hole = np.clip(N.gaussian_filter(hole, 3) * 4, 0, 1)[..., None]; col = col * (1 - hole) + low * 1.15 * hole
    t = np.clip((.302 - z) / .072, 0, 1); off = np.abs(x - (.036 + .017 * t ** .7 + .0012 * np.sin(z * 260))); there = np.clip((z - .230) / .006, 0, 1) * np.clip((.302 - z) / .006, 0, 1) * (P[..., 1] < .0); wide = .0011 + .0008 * np.sin(t * 3.1); scar = np.clip(1.6 - off / wide, 0, 1) * there; rim = np.clip(1.6 - off / (wide * 2.4), 0, 1) * there * (1 - scar)
    col = col * (1 - .75 * scar[..., None]) + np.array([.50, .33, .27], np.float32) * .75 * scar[..., None]; col = col * (1 - .35 * rim[..., None]) + np.array([.26, .10, .075], np.float32) * .35 * rim[..., None]; h = -N.gaussian_filter(scar, 1.2); n[..., 0] = np.clip(n[..., 0] - np.gradient(h, axis=1) * 1.2, 0, 1); n[..., 1] = np.clip(n[..., 1] + np.gradient(h, axis=0) * 1.2, 0, 1)
    g = grey(col); fine = g - N.gaussian_filter(g, 5); hair = np.clip((.10 - N.gaussian_filter(g, 2)) / .05, 0, 1); rough = np.clip(.50 + .12 * hair - 1.2 * fine, .3, .85); ex, ez = BUST['eye']; e = np.max([np.clip(1.6 - np.hypot((x - k * ex - .001) / .0145, (z - ez) / .0060) * 1.1, 0, 1) for k in (1, -1)], 0) * (P[..., 1] < .0); white = np.clip((g - .10) / .12, 0, 1); col = col * (1 + e * (.8 + 1.7 * white))[..., None]; col = col + (grey(col)[..., None] * np.array([1.03, 1., .95], np.float32) - col) * (e * white * .7)[..., None]; rough = rough + (.09 - rough) * np.clip(e * 1.5, 0, 1); cap = np.clip((z - .335) / .01, 0, 1); rough = rough + (.92 - rough) * cap
    edge = np.interp(z, [.08, .125, .169, .232, .285, .313, .327], [.0, -.030, -.013, -.013, -.028, -.049, -.146]) + .0015 * np.sin(z * 160); y = P[..., 1]; m = np.clip((y - edge) / .0016 + .5, 0, 1); seam = np.exp(-((y - edge - .0065) / .0009) ** 2) * m; weave = np.sin(z * 4300) * .5 + np.sin((x + y) * 3900) * .5; soot = N.gaussian_filter(np.random.default_rng(4).normal(size=z.shape), 60, mode='wrap'); soot = soot / soot.std()   # the linen cap of the old portraits, over his ears and down to the jaw
    linen = np.array([.56, .51, .42], np.float32) * (1 + .08 * weave - .45 * seam + .07 * soot - .10 * np.clip(soot - .8, 0, 1))[..., None]; col = col * (1 - m[..., None]) + linen * m[..., None]; rough = rough * (1 - m) + .94 * m; h = m * 1.5 - seam * .8; h = N.gaussian_filter(h, 1); n[..., 0] = np.clip(n[..., 0] - np.gradient(h, axis=1) * .5, 0, 1); n[..., 1] = np.clip(n[..., 1] + np.gradient(h, axis=0) * .5, 0, 1)
    c = np.clip((collar(P[..., 1]) - z - .002 * np.sin(x * 90)) / .002, 0, 1); weave = .5 + .25 * (np.sin(z * 5200) + np.sin((x + P[..., 1]) * 4100)); cloth = np.array([.075, .056, .043], np.float32) * (.7 + .6 * weave)[..., None]; col = col * (1 - c[..., None]) + cloth * c[..., None]; return np.clip(col, 0, 1), rough * (1 - c) + .92 * c, n
def look(path, out):
    from PIL import Image, ImageDraw; bpy.ops.wm.read_factory_settings(use_empty=True); o = G.raw(path, BUST['tall'], BUST['turn']); S = bpy.context.scene; m = bpy.data.materials.new('m'); m.use_nodes = True; n = m.node_tree; q = n.nodes.new('ShaderNodeAttribute'); q.attribute_name = 'coat'; n.links.new(q.outputs['Color'], n.nodes['Principled BSDF'].inputs['Base Color']); o.data.materials.append(m)
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .52, .56, 1); s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 3; s.rotation_euler = (.9, .2, .6); S.collection.objects.link(s); c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(c); S.camera = c; c.data.type = 'ORTHO'; c.data.ortho_scale = .5; S.render.engine = 'CYCLES'; S.cycles.samples = 16; S.view_settings.view_transform = 'Standard'; S.render.resolution_x = S.render.resolution_y = 1000; I = Image.new('RGB', (2000, 1000)); import mathutils
    for i, d in enumerate(((0, -1, 0), (1, 0, 0))):
        t = mathutils.Vector((0, 0, .2)); c.location = t + mathutils.Vector(d) * 3; c.rotation_euler = (t - c.location).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = '/tmp/head_look.png'; bpy.ops.render.render(write_still=True); I.paste(Image.open('/tmp/head_look.png').convert('RGB'), (i * 1000, 0))
    d = ImageDraw.Draw(I); [d.line((0, 1000 - (k * .05 + .05) * 2000, 2000, 1000 - (k * .05 + .05) * 2000), fill=(200, 40, 40) if k % 2 == 0 else (90, 90, 90)) for k in range(9)]; [d.line((x0 + 500 + k * 100, 0, x0 + 500 + k * 100, 1000), fill=(200, 40, 40) if k % 2 == 0 else (90, 90, 90)) for k in range(-4, 5) for x0 in (0, 1000)]; I.save(out)
if __name__ == '__main__' and sys.argv[1:2] == ['look']: look(*sys.argv[2:])
