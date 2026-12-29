"""Dante's own head, grown by itself so that all its detail goes into the face (TRELLIS.2, from our pictures of him from before, his left and behind). python3 head.py look <head.npz> sheet.png draws it with a ruler; dante.py sets it in the hood.
After Botticelli's portrait of about 1495: clean-shaven, long and lean, a hooked nose, the lower lip and the chin pushed out, and the linen cap that he wears in all the old pictures, under the red hood."""
import os, sys; os.environ.setdefault('TILE', '2048')
import numpy as np, bpy, bmesh
from scipy import ndimage as N
import bodies as K, grown as G
from onto import View
TILE = K.TILE
BUST = dict(tall=.40, turn=0., tris=15000, ear=(.0, .02, .24), cut=.035)   # metres in the bust's own frame: its height, where the middle between his ears lies, and how much of its foot to drop
left = lambda v: np.stack([v[..., 1], -v[..., 0], v[..., 2]], -1)   # as he is seen from his left
def get(q, n, k=3): a = np.empty(len(q) * k, np.float32); q.foreach_get(n, a); return a.reshape(-1, k)
def grown(path, front, side, bust, kept=None):
    """The thin head and its four maps."""
    o = G.raw(path, bust['tall'], bust['turn']); v, a = get(o.data.vertices, 'co'), get(o.data.attributes['coat'].data, 'color', 4)[:, :3]; high = G.sealed(o, .0011, .003); G.dressed(high, o, .0011); low = G.thinned(o, .0014, bust['tris']); bpy.data.objects.remove(o); G.charted(low)
    if kept and os.path.exists(kept): got = dict(np.load(kept))
    else:
        got = G.laid(high, low, .006); got['ao'] = G.aired(low)
        if kept: np.savez(kept, **got)
    bpy.data.objects.remove(high); P, n = got['P'], got['nw']; f, w = View(front, v, a).lay(P, n, 60); out = got['coat'] * (1 - w[..., None]) + f * w[..., None]
    if side: s = View(side, left(v), a); c, q = s.lay(left(P), left(n), 60); q = q * (1 - w); out = out * (1 - q[..., None]) + c * q[..., None]
    return low, out, got
def skin(col, got):
    """Skin shines on nose, brow and lip and nowhere like plastic; hair is rougher, wet eyes are smooth."""
    g = col @ np.array([.3, .59, .11], np.float32); fine = g - N.gaussian_filter(g, 5); hair = np.clip((.10 - N.gaussian_filter(g, 2)) / .05, 0, 1); return np.clip(col, 0, 1), np.clip(.50 + .12 * hair - 1.2 * fine, .3, .85)
def look(path, out):
    from PIL import Image, ImageDraw; bpy.ops.wm.read_factory_settings(use_empty=True); o = G.raw(path, BUST['tall'], BUST['turn']); S = bpy.context.scene; m = bpy.data.materials.new('m'); m.use_nodes = True; n = m.node_tree; q = n.nodes.new('ShaderNodeAttribute'); q.attribute_name = 'coat'; n.links.new(q.outputs['Color'], n.nodes['Principled BSDF'].inputs['Base Color']); o.data.materials.append(m)
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .52, .56, 1); s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 3; s.rotation_euler = (.9, .2, .6); S.collection.objects.link(s); c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(c); S.camera = c; c.data.type = 'ORTHO'; c.data.ortho_scale = .5; S.render.engine = 'CYCLES'; S.cycles.samples = 16; S.view_settings.view_transform = 'Standard'; S.render.resolution_x = S.render.resolution_y = 1000; I = Image.new('RGB', (2000, 1000)); import mathutils
    for i, d in enumerate(((0, -1, 0), (1, 0, 0))):
        t = mathutils.Vector((0, 0, .2)); c.location = t + mathutils.Vector(d) * 3; c.rotation_euler = (t - c.location).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = '/tmp/head_look.png'; bpy.ops.render.render(write_still=True); I.paste(Image.open('/tmp/head_look.png').convert('RGB'), (i * 1000, 0))
    d = ImageDraw.Draw(I); [d.line((0, 1000 - (k * .05 + .05) * 2000, 2000, 1000 - (k * .05 + .05) * 2000), fill=(200, 40, 40) if k % 2 == 0 else (90, 90, 90)) for k in range(9)]; [d.line((x0 + 500 + k * 100, 0, x0 + 500 + k * 100, 1000), fill=(200, 40, 40) if k % 2 == 0 else (90, 90, 90)) for k in range(-4, 5) for x0 in (0, 1000)]; I.save(out)
if __name__ == '__main__' and sys.argv[1:2] == ['look']: look(*sys.argv[2:])
