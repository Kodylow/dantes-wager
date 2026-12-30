"""python3 phlegyas.py <folder of sources, as for bodies.py> <out.glb> : Phlegyas, king of the Lapiths, who set fire to Apollo's temple at Delphi in his rage. He is the burnt thing now: our own bare man charred to the bone and still
glowing in the cracks, a skull under a rotted hood with the iron of a crown on it, a singed skirt and cloak. What glows is painted a pure orange, which nothing else on him is; the game lights that (src/render/props/styx/phlegyas.ts)."""
import bpy, bmesh, mathutils, numpy as np, os, sys
import bodies as K
from bodies import settle, TILE
def crown(b, mid, r, z):
    """A band and nine points, none of them straight any more."""
    rs = np.random.default_rng(6); n = 108; A = np.arange(n + 1) / n * 2 * np.pi; H = [0, .006, .030, .036]; O = [0, .004, .004, 0]; top = np.zeros(n + 1); points = 9; bend = rs.uniform(-.25, .25, points); tall = rs.uniform(.045, .085, points); tall[2] = .012; tall[6] = .02
    for i, a in enumerate(A): j = int(a / (2 * np.pi) * points) % points; t = (a / (2 * np.pi) * points) % 1; top[i] = tall[j] * max(0, 1 - abs(t - .5 - bend[j] * .4) / .42) ** 1.25
    ring = lambda i, h, o: (mid[0] + np.sin(A[i]) * (r[0] + o), mid[1] - np.cos(A[i]) * (r[1] + o), z + h + .010 * np.cos(A[i]) + .003 * np.sin(A[i] * 5)); rows = [[ring(i, h + (top[i] if k == 3 else 0), o + (.006 if k == 3 and top[i] > .02 else 0)) for i in range(n + 1)] for k, (h, o) in enumerate(zip(H, O))]; co = [p for q in rows for p in q]; w = n + 1
    me = bpy.data.meshes.new('crown'); me.from_pydata(co, [], [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(3) for i in range(n)]); uv = me.uv_layers.new()
    for l in me.loops: uv.data[l.index].uv = ((l.vertex_index % w) / n * .96 + .02, .02 + (l.vertex_index // w) / 3 * .9)
    o = bpy.data.objects.new('crown', me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = .007; m.offset = 1; settle(o)
    g = K.cloud(12, (30, 1), (8, .7), (2, .4)); rust = np.clip(g * .4 + .45, 0, 1)[..., None]; col = np.array([.13, .125, .12]) * (1 - rust) + np.array([.16, .070, .035]) * rust; f = np.ones((TILE, TILE), np.float32); gy, gx = np.gradient(g * 1.2); nm = np.stack([.5 - gx * .5, .5 + gy * .5, f], -1)
    b.add(o, b.tile(np.dstack([col, f]).astype(np.float32), (.42 + rust[..., 0] * .45).astype(np.float32), (1 - rust[..., 0] * .8).astype(np.float32), nm.astype(np.float32)), tag='hood')
if __name__ == '__main__':
    src, out = sys.argv[1:3]; bpy.ops.wm.read_factory_settings(use_empty=True); b = K.Body(); high = K.man(src); low = high.copy(); low.data = high.data.copy(); low.name = 'low'; bpy.context.scene.collection.objects.link(low)
    m = low.modifiers.new('d', 'DECIMATE'); m.ratio = 12000 / len(low.data.polygons); settle(low); [setattr(p, 'use_smooth', True) for p in low.data.polygons]; K.unwrap(low)
    n = K.bake_from(high, low, TILE, 'NORMAL'); ao = K.bake_from(high, low, TILE, 'AO', .03)[..., 0]; P = K.bake_from(high, low, TILE, 'POS') - 4; bpy.data.objects.remove(high); low.data.materials.clear()
    a, c, fine = K.grain(P, 41, (.10, 1), (.03, .6)), K.grain(P, 44, (.022, 1), (.008, .6)), K.grain(P, 47, (.005, 1), (.0025, .6))
    # Charred flesh breaks into plates; between the plates it still burns, most where he is thickest.
    crack = np.minimum(np.abs(K.grain(P, 51, (.055, 1), (.018, .35))), np.abs(K.grain(P, 57, (.040, 1), (.014, .35)))); gap = np.exp(-(crack / .07) ** 2); core = np.exp(-(crack / .042) ** 2); hot = np.clip(a * .5 + .55 + (P[..., 2] - 1.1) * .5, 0, 1) * np.clip((P[..., 2] - .35) * 3, 0, 1); ash = np.clip(c * .5 + a * .25 - .25, 0, 1) * (1 - gap)
    col = np.array([.050, .043, .040]) * (1 + c[..., None] * .22 + fine[..., None] * .10); col = col * (1 - ash[..., None] * .7) + np.array([.23, .215, .205]) * ash[..., None] * .7; col = col * (1 - gap[..., None] * .85); burn = np.clip(core * hot * 1.4, 0, 1)[..., None]; col = col * np.clip(.3 + .8 * ao, 0, 1)[..., None] * (1 - burn) + np.array([1., .27, .03]) * burn
    gy, gx = np.gradient(gap * -2.4 + c * .35 + fine * .10); v = n * 2 - 1; v[..., 0] -= gx * 1.2; v[..., 1] += gy * 1.2; n = v / np.linalg.norm(v, axis=-1, keepdims=True) * .5 + .5; r = np.clip(.62 + ash * .3 + gap * .2 - np.clip(c, 0, 1) * .12, .35, .98)
    full = low.copy(); full.data = low.data.copy(); skin = b.tile(np.dstack([np.clip(col, 0, 1), np.ones((TILE, TILE))]).astype(np.float32), r.astype(np.float32), np.zeros((TILE, TILE), np.float32), n.astype(np.float32)); J = K.sides(dict(K.MAN))
    v = np.array([x.co for x in low.data.vertices]); face = v[v[:, 2] > 1.585]; dye = K.tint; K.tint = lambda base, rgb, *q: dye(base, (.062, .047, .042), *q); K.head_of(b, src, None, face, 'hood', None); K.tint = dye
    hood = b.parts[-1]['ob']; h = np.array([x.co for x in hood.data.vertices]); band = h[abs(h[:, 2] - (h[:, 2].max() - .085)) < .02]; lo, hi = band.min(0), band.max(0); print('HOOD', h.min(0), h.max(0), 'band', lo, hi); crown(b, (lo + hi) / 2, (hi - lo)[:2] / 2 + .002, h[:, 2].max() - .10)
    b.add(low, skin, tag='skin'); K.rag(b, src, low, 12, .74); K.cape(b, src, (.060, .046, .042), 1.30)
    K.cut(low, lambda c: c.z > 1.545); bpy.context.scene.collection.objects.link(full); K.finish(b, J, out, 'phlegyas', 'skin', shell=full); print('WROTE', os.path.getsize(out) / 1e6)
