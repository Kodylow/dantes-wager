"""Small tools for sculptures of a million triangles: cut, thin, split and keep numbers on the points. Used by minotaur.py."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bodies import *
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Q
V = lambda *a: np.array(a, float); unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def mesh(name, co, faces, uv=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(c) for c in co], [], [tuple(int(i) for i in f) for f in faces]); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); [setattr(p, 'use_smooth', True) for p in me.polygons]
    if uv is not None:
        l = me.uv_layers.new()
        for x in me.loops: l.data[x.index].uv = uv[x.vertex_index]
    return o
def pts(o): a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3).astype(float)
def put(o, p): o.data.vertices.foreach_set('co', np.asarray(p, np.float32).ravel()); o.data.update()
def only(o, keep):
    """Keeps the vertices for which keep(points) is true."""
    k = keep(pts(o)); b = bmesh.new(); b.from_mesh(o.data); b.verts.ensure_lookup_table(); bmesh.ops.delete(b, geom=[b.verts[i] for i in np.where(~k)[0]], context='VERTS'); b.to_mesh(o.data); b.free(); return o
def cut(o, at, no):
    """Slices clean through; what lies on the side `no` points to goes."""
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=at, plane_no=no, clear_outer=True, dist=1e-6); b.to_mesh(o.data); b.free(); return o
def copy(o): c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); return c
def size(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def ragged(P, seed=1):
    r = np.random.default_rng(seed); K = r.standard_normal((6, 3)) * 90; f = r.random(6) * 6; return np.mean([np.sin(P @ k + a) for k, a in zip(K, f)], 0)
def rough(n, H, much=.35):
    gy, gx = np.gradient(H * TILE / 1024 * 1.); n = n * 2 - 1; n[..., 0] -= gx * much; n[..., 1] += gy * much; return (n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5).astype(np.float32)
def thin(o, tris, weigh=None):
    m = o.modifiers.new('t', 'DECIMATE'); m.ratio = tris / size(o)
    if weigh is not None:
        g = o.vertex_groups.new(name='w'); w = weigh(pts(o))
        for lv in range(11): g.add([int(i) for i in np.where(np.round(w * 10) == lv)[0]], lv / 10, 'REPLACE')
        m.vertex_group = 'w'; m.vertex_group_factor = 3; m.invert_vertex_group = os.environ.get('INV', '1') == '1'
    settle(o); o.vertex_groups.clear(); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; return o
def join(obs, name):
    # one at a time: Blender joins a whole selection in the order the things were made, not the order given
    for o in obs[1:]: bpy.ops.object.select_all(action='DESELECT'); obs[0].select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join()
    obs[0].name = name; return obs[0]
def split(o, mask):
    """Two objects out of one, face by face."""
    c = copy(o); 
    for q, m in ((o, mask), (c, ~mask)): b = bmesh.new(); b.from_mesh(q.data); b.faces.ensure_lookup_table(); bmesh.ops.delete(b, geom=[b.faces[i] for i in np.where(~m)[0]], context='FACES'); b.to_mesh(q.data); b.free()
    return o, c
def tag(o, ev):
    for i in (0, 1): a = o.data.attributes.new(f'e{i}', 'FLOAT', 'POINT'); a.data.foreach_set('value', ev[:, i].astype(np.float32))
def tagged(o): return np.stack([(lambda x: (o.data.attributes[f'e{i}'].data.foreach_get('value', x), x)[1])(np.empty(len(o.data.vertices), np.float32)) for i in (0, 1)], 1)
def normals(o): a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('normal', a); return a.reshape(-1, 3).astype(float)
