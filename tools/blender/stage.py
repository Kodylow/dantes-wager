"""The stage: Dante and his foes in Blender, in any pose, photographed from any side. Blender is used as a Python module (`pip install bpy numpy scipy`), so nothing has to be open.
A body is skinned here from the game's own packed file, so what is seen is what the game will show. Game space throughout: metres, Y up, facing -Z; only `up()` turns it for Blender."""
import os, sys, json, struct, subprocess, tempfile, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, os.path.join(ROOT, 'tools/assets'))
from canon import NAMES, PARENT
KIND = {5120: 'i1', 5121: 'u1', 5122: 'i2', 5123: 'u2', 5125: 'u4', 5126: 'f4'}; WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
up = lambda v: np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)   # game to Blender

def plain(src, size=1024):
    """The packed file without its packing, kept beside the others in the temporary folder."""
    out = os.path.join(os.environ.get('STAGE', tempfile.gettempdir()), f'stage-{os.path.basename(src)[:-4]}-{size}.glb')
    if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(src):
        a = out[:-4] + '.a.glb'; T = ['npx', '--yes', '@gltf-transform/cli@4.5.1']; q = dict(check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        subprocess.run([*T, 'resize', src, a, '--width', str(size), '--height', str(size)], **q); subprocess.run([*T, 'dequantize', a, out], **q); os.remove(a)
    return out

class Glb:
    def __init__(s, path):
        d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; s.j = json.loads(d[20:20 + n]); s.b = d[28 + n:]
    def view(s, i): v = s.j['bufferViews'][i]; o = v.get('byteOffset', 0); return s.b[o:o + v['byteLength']], v.get('byteStride', 0)
    def acc(s, i):
        a = s.j['accessors'][i]; k, w = np.dtype(KIND[a['componentType']]), WIDE[a['type']]; b, st = s.view(a['bufferView']); st = st or k.itemsize * w; o = a.get('byteOffset', 0)
        r = np.lib.stride_tricks.as_strided(np.frombuffer(b, 'u1', offset=o), (a['count'], k.itemsize * w), (st, 1)).copy().view(k).reshape(a['count'], w)
        return r / np.iinfo(k).max if a.get('normalized') else r
def quat(q): x, y, z, w = np.asarray(q, float) / np.linalg.norm(q); return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])

class Body:
    def __init__(s, src, size=1024):
        g = s.g = Glb(plain(src, size)); N = g.j['nodes']; sk = g.j['skins'][0]; p = g.j['meshes'][0]['primitives'][0]; A = p['attributes']; s.name = os.path.basename(src)[:-4]
        s.joint = [N[i]['name'] for i in sk['joints']]; s.at = {n: i for i, n in enumerate(s.joint)}; up_ = {c: i for i, n in enumerate(N) for c in n.get('children', [])}; s.par = [s.at.get(N[up_[i]]['name'], -1) if i in up_ else -1 for i in sk['joints']]
        s.off = np.array([N[i].get('translation', [0, 0, 0]) for i in sk['joints']], float); s.turn = [quat(N[i]['rotation']) if 'rotation' in N[i] else np.eye(3) for i in sk['joints']]; s.ibm = g.acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
        s.v = g.acc(A['POSITION']).astype(float); s.n = g.acc(A['NORMAL']).astype(float); s.uv = g.acc(A['TEXCOORD_0']).astype(float); s.jn = g.acc(A['JOINTS_0']).astype(int); w = g.acc(A['WEIGHTS_0']).astype(float); s.w = w / w.sum(1, keepdims=True); s.f = g.acc(p['indices']).reshape(-1, 3).astype(int); s.mat = g.j['materials'][p.get('material', 0)]
        s.order = []; todo = [i for i, q in enumerate(s.par) if q < 0]
        while todo: i = todo.pop(0); s.order.append(i); todo += [k for k, q in enumerate(s.par) if q == i]
        s.hip = s.off[s.at['Hips']][1]; s.steel = quat(next((n['rotation'] for n in N if n.get('name') == 'RightGrip' and 'rotation' in n), (0, 0, 0, 1))); s.grip = np.array(next((n.get('translation') for n in N if n.get('name') == 'RightGrip'), (.085, -.03, 0)), float)
    def fk(s, rot, root=(0, 0, 0), hips=(0, 0, 0), yaw=0.):
        """rot: joint -> 3x3 against the joint above. root: metres. hips: in units of this body's hip height. Gives the place and turn of every joint."""
        n = len(s.joint); P, R = np.zeros((n, 3)), np.zeros((n, 3, 3)); c, z = np.cos(yaw), np.sin(yaw); W = np.array([[c, 0, z], [0, 1, 0], [-z, 0, c]])
        for i in s.order:
            q = s.par[i]; nm = s.joint[i]; r = rot.get(nm, s.turn[i]); o = s.off[i]
            if q < 0: P[i] = np.asarray(root, float); R[i] = W @ (r if nm == 'Root' else np.eye(3)); continue
            if nm == 'Hips': o = np.asarray(hips, float) * s.hip if np.ndim(hips) else o
            P[i] = P[q] + R[q] @ o; R[i] = R[q] @ r
        return P, R
    def skin(s, P, R):
        M = np.zeros((len(P), 3, 4)); M[:, :, :3] = R @ s.ibm[:, :3, :3]; M[:, :, 3] = np.einsum('nij,nj->ni', R, s.ibm[:, :3, 3]) + P
        B = np.einsum('vk,vkij->vij', s.w, M[s.jn]); return np.einsum('vij,vj->vi', B[:, :, :3], s.v) + B[:, :, 3]

import bpy
def reset(w=640, h=360, engine='BLENDER_WORKBENCH'):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = engine; s.render.resolution_x, s.render.resolution_y = w, h; s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 88; s.render.fps = 30; s.view_settings.view_transform = 'Standard' if engine == 'BLENDER_WORKBENCH' else 'AgX'
    if engine == 'BLENDER_WORKBENCH':
        d = s.display.shading; d.light = 'STUDIO'; d.color_type = 'TEXTURE'; d.show_shadows = True; d.show_cavity = True; d.shadow_intensity = .45; s.display.render_aa = '5'; s.display.light_direction = (.4, .5, .77)
    W = bpy.data.worlds.new('w'); s.world = W; W.color = (.32, .33, .36); s.view_settings.exposure = .7; return s
def material(name, colour=(.5, .5, .5), rough=.6, metal=0., image=None, normal=None, mr=None):
    m = bpy.data.materials.new(name); m.diffuse_color = (*colour, 1); m.use_nodes = True; T = m.node_tree; b = next(n for n in T.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*colour, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    def tex(im, data): t = T.nodes.new('ShaderNodeTexImage'); t.image = im; im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return t
    if mr: t = tex(mr, 1); p = T.nodes.new('ShaderNodeSeparateColor'); T.links.new(t.outputs[0], p.inputs[0]); T.links.new(p.outputs[1], b.inputs['Roughness']); T.links.new(p.outputs[2], b.inputs['Metallic'])
    if normal: t = tex(normal, 1); p = T.nodes.new('ShaderNodeNormalMap'); T.links.new(t.outputs[0], p.inputs['Color']); T.links.new(p.outputs[0], b.inputs['Normal'])
    if image: t = tex(image, 0); T.links.new(t.outputs[0], b.inputs['Base Color']); T.links.new(t.outputs[1], b.inputs['Alpha']); T.nodes.active = t
    return m
def mesh(name, v, f, mat=None, uv=None, smooth=True):
    m = bpy.data.meshes.new(name); m.from_pydata(up(np.asarray(v, float)).tolist(), [], [list(map(int, q)) for q in f])
    if uv is not None: L = m.uv_layers.new(name='uv'); i = np.concatenate([np.asarray(q) for q in f]); q = uv[i].copy(); q[:, 1] = 1 - q[:, 1]; L.data.foreach_set('uv', q.astype('f4').ravel())
    if smooth: m.polygons.foreach_set('use_smooth', np.ones(len(m.polygons), bool))
    if mat: m.materials.append(mat)
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
def move(o, v): o.data.vertices.foreach_set('co', up(v).astype('f4').ravel()); o.data.update()
def picture(g, tex):
    i = g.j['textures'][tex]; i = i.get('source', i.get('extensions', {}).get('EXT_texture_webp', {}).get('source')); im = g.j['images'][i]; p = os.path.join(tempfile.gettempdir(), f'stage-{os.getpid()}-{id(g)}-{i}.webp'); open(p, 'wb').write(g.view(im['bufferView'])[0]); q = bpy.data.images.load(p); q.pack(); os.remove(p); return q
def dress(b, tint=(1, 1, 1)):
    m = b.mat; p = m['pbrMetallicRoughness']; k = lambda d: picture(b.g, d['index']) if d else None; return mesh(b.name, b.v, b.f, material(b.name, image=k(p.get('baseColorTexture')), normal=k(m.get('normalTexture')), mr=k(p.get('metallicRoughnessTexture'))), b.uv)
def lens(at, to, fov=42):
    s = bpy.context.scene; c = s.camera
    if not c: c = bpy.data.objects.new('lens', bpy.data.cameras.new('lens')); s.collection.objects.link(c); s.camera = c; c.data.sensor_fit = 'VERTICAL'
    from mathutils import Vector
    a, t = Vector(up(np.array(at, float))), Vector(up(np.array(to, float))); c.location = a; c.rotation_euler = (t - a).to_track_quat('-Z', 'Y').to_euler(); c.data.angle = np.radians(fov); c.data.clip_start = .05; return c
def floor(size=40, step=1., mat=(.30, .31, .34), line=(.42, .43, .47)):
    n = int(size / step); a = material('floor-a', mat, .85); b = material('floor-b', line, .85); v, f, w = [], [], []
    for i in range(n):
        for j in range(n): x, z = (i - n / 2) * step, (j - n / 2) * step; k = len(v); v += [(x, 0, z), (x + step, 0, z), (x + step, 0, z + step), (x, 0, z + step)]; f.append((k, k + 3, k + 2, k + 1)); w.append((i + j) % 2)
    o = mesh('floor', v, f, a, smooth=False); o.data.materials.append(b); o.data.polygons.foreach_set('material_index', w); return o
def shoot(path): s = bpy.context.scene; s.render.filepath = path; bpy.ops.render.render(write_still=True)
