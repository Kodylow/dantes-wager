"""Rounded shapes blended into one skin: the tools avarice_plutus.py and avarice_souls.py model with. Game axes: y up."""
import functools
import numpy as np
import bpy, bmesh
from skimage.measure import marching_cubes
A = np.array
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def ball(c, r):
    c, r = A(c, float), A(np.broadcast_to(r, 3), float)
    def f(P): q = (P - c) / r; k0 = np.sqrt((q * q).sum(-1)); k1 = np.sqrt(((q / r) ** 2).sum(-1)); return k0 * (k0 - 1) / np.maximum(k1, 1e-5)
    return f
def rod(a, b, ra, rb, flat=1.0, bend=0):
    """A tapering limb from a to b, bowed by `bend` metres downward."""
    a, b = A(a, float), A(b, float); d = b - a
    def f(P):
        h = np.clip(((P - a) @ d) / (d @ d), 0, 1); q = P - a - h[..., None] * d; q[..., 1] = (q[..., 1] + bend * np.sin(h * np.pi)) / flat; return np.sqrt((q * q).sum(-1)) - (ra + (rb - ra) * h)
    return f
def grain(P, s, seed=0):
    """Cheap smooth noise from crossed waves, turned at each octave."""
    v = 0; M = A([[.36, .48, -.8], [-.8, .6, 0], [.48, .64, .6]]); q = P * s + seed; a = 1.0
    for _ in range(4): v = v + a * np.sin(q[..., 0] + 1.7 * np.sin(q[..., 1] * .7)) * np.sin(q[..., 1] * 1.1 + 1.3 * np.sin(q[..., 2] * .8)) * np.sin(q[..., 2] + 1.1); q = q @ M.T * 1.93; a *= .52
    return v
def blend(parts, k): return lambda P: functools.reduce(lambda a, f: smin(a, f(P), k), parts[1:], parts[0](P))
def mesh(name, f, lo, hi, step, target):
    X = [np.arange(l, h, step) for l, h in zip(lo, hi)]; V = np.empty([len(x) for x in X], 'f'); G = np.stack(np.meshgrid(X[1], X[2], indexing='ij'), -1)
    for i, x in enumerate(X[0]): V[i] = f(np.concatenate([np.full((*G.shape[:2], 1), x), G], -1))
    v, t, _, _ = marching_cubes(V, 0, spacing=(step,) * 3); v = v + A(lo); me = bpy.data.meshes.new(name); me.from_pydata([(p[0], -p[2], p[1]) for p in v], [], t.tolist()); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, target / len(t)); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d'); o.data.shade_smooth(); print(name, len(t), '->', len(o.data.polygons)); return o
