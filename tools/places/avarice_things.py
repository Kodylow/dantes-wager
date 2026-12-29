"""Cuts scanned treasure down to what a level can hold by the dozen. Run: python3 -I tools/places/avarice_things.py <sources> <out.glb> <texture dir>"""
import sys, glob, bpy
import numpy as np
from PIL import Image
SRC, OUT, TEX = sys.argv[1:4]; bpy.ops.wm.read_factory_settings(use_empty=True); keep = []
def take(src, name, tris, only=None):
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=glob.glob(f'{SRC}/{src}/*.gltf')[0]); new = [o for o in set(bpy.data.objects) - old if o.type == 'MESH' and (only is None or only in o.name)]
    for o in new: o.data = o.data.copy(); o.data.transform(o.matrix_world); o.parent = None; o.matrix_world.identity()
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in new]; bpy.context.view_layer.objects.active = new[0]
    if len(new) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = o.data.name = name; n = len(o.data.polygons); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = tris / sum(len(p.vertices) - 2 for p in o.data.polygons); bpy.ops.object.modifier_apply(modifier='d'); v = o.data.vertices; lo = min(q.co.z for q in v); mid = [(min(q.co[k] for q in v) + max(q.co[k] for q in v)) / 2 for k in (0, 1)]
    for q in v: q.co.x -= mid[0]; q.co.y -= mid[1]; q.co.z -= lo
    o.data.materials.clear(); o.data.materials.append(bpy.data.materials.new(name)); print(name, n, '->', len(o.data.polygons), [round(x, 2) for x in o.dimensions]); keep.append(o)
take('treasure_chest', 'chest', 1100); take('brass_goblets', 'goblet', 300, '_02'); take('brass_vase_02', 'vase', 360)
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in keep]; bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_materials='EXPORT', export_yup=True)
for src, n, z in (('treasure_chest', 'chest', 1024), ('brass_goblets', 'goblet', 512), ('brass_vase_02', 'vase', 512)):
    im = lambda k: Image.open([p for p in glob.glob(f'{SRC}/{src}/textures/*') if k in p][0]).convert('RGB').resize((z, z), Image.LANCZOS); im('_diff').save(f'{TEX}/{n}-c.webp', quality=84); a = np.asarray(im('_nor')).copy(); r = np.asarray(im('_arm')); a[..., 2] = r[..., 1]; Image.fromarray(a).save(f'{TEX}/{n}-n.webp', quality=84); print(n, 'metal', r[..., 2].mean() / 255)
