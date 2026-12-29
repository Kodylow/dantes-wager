"""python3 wear.py <raw.glb> <out.glb> [dirt=1] [blood=1] [size=0]
Takes a finished body and ages its paint: grime and old blood in the hollows, mud from the ground up, scratches, rust and bare edges on iron, skin and cloth that are dry here and wet there, and the shadow of every hollow baked in. The shape, the bones and the layout stay as they are. The recipe is `worn` in grown.py."""
import bpy, io, json, os, struct, sys, numpy as np; from PIL import Image
import bodies as K
from grown import worn
def maps(path, size):
    """Where in space each point of the texture lies, and how open it is to the air."""
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=path); S = bpy.context.scene; o = max((q for q in S.objects if q.type == 'MESH'), key=lambda q: len(q.data.polygons)); [setattr(q, 'hide_render', q is not o) for q in S.objects]; [o.modifiers.remove(m) for m in list(o.modifiers)]
    S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.use_denoising = False; w = bpy.data.worlds.new('w'); S.world = w; w.light_settings.distance = .35; m = bpy.data.materials.new('m'); m.use_nodes = True; n = m.node_tree; t, e, g = (n.nodes.new('ShaderNode' + k) for k in ('TexImage', 'Emission', 'NewGeometry')); n.links.new(g.outputs['Position'], e.inputs[0]); n.links.new(e.outputs[0], n.nodes['Material Output'].inputs[0]); o.data.materials.clear(); o.data.materials.append(m); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; out = []
    for kind, many in (('EMIT', 1), ('AO', 48)):
        im = bpy.data.images.new(kind, size, size, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; t.image = im; n.nodes.active = t; S.cycles.samples = many; bpy.ops.object.bake(type=kind, margin=size // 128); a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); out.append(a.reshape(size, size, 4)[::-1, :, :3].copy())
    return out[0], np.clip(out[1][..., 0] * 1.1, 0, 1)
def wear(src, dst, dirt=1., blood=1., size=0):
    b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); d = b[28 + n:]; M = j['materials'][0]; tex = lambda i: j['textures'][i].get('source', 0); ids = [tex(M['pbrMetallicRoughness']['baseColorTexture']['index']), tex(M['pbrMetallicRoughness']['metallicRoughnessTexture']['index']), tex(M['normalTexture']['index'])]
    view = lambda i: j['bufferViews'][j['images'][i]['bufferView']]; pic = lambda i: Image.open(io.BytesIO(d[view(i).get('byteOffset', 0):view(i).get('byteOffset', 0) + view(i)['byteLength']])); base = pic(ids[0]).convert('RGBA'); size = int(size) or base.size[0]; arr = lambda im: np.asarray(im.resize((size, size), Image.LANCZOS), np.float32) / 255
    base, orm, nor = arr(base), arr(pic(ids[1]).convert('RGB')), arr(pic(ids[2]).convert('RGB')); P, ao = maps(src, size); col, r, m, nor = worn(base[..., :3], orm[..., 1], orm[..., 2], nor, ao, P, dirt, blood); col = np.clip(col * (.62 + .38 * ao)[..., None], 0, 1); new = {ids[0]: np.dstack([col, base[..., 3]]), ids[1]: np.dstack([ao, r, m]), ids[2]: nor}
    out, views = bytearray(), {}
    for i, a in new.items(): f = io.BytesIO(); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f, 'PNG'); views[j['images'][i]['bufferView']] = f.getvalue(); j['images'][i]['mimeType'] = 'image/png'
    for i, v in enumerate(j['bufferViews']): x = views.get(i, d[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]); v['byteOffset'], v['byteLength'] = len(out), len(x); out += x + b'\0' * (-len(x) % 4)
    j['buffers'][0]['byteLength'] = len(out); h = json.dumps(j).encode(); h += b' ' * (-len(h) % 4); open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(h) + len(out)) + struct.pack('<II', len(h), 0x4E4F534A) + h + struct.pack('<II', len(out), 0x004E4942) + out); print('WORN', dst, size)
if __name__ == '__main__': wear(sys.argv[1], sys.argv[2], *map(float, sys.argv[3:]))
