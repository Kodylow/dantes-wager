"""Photographs of a solved skin, by rays: red, wet, one lamp behind and one in front."""
import numpy as np, warp as wp
from PIL import Image
@wp.kernel
def shade(mesh: wp.uint64, o: wp.array(dtype=wp.vec3), dr: wp.vec3, out: wp.array(dtype=wp.vec3), l1: wp.vec3, l2: wp.vec3):
    i = wp.tid(); q = wp.mesh_query_ray(mesh, o[i], dr, 50.0)
    if not q.result: out[i] = wp.vec3(0.05, 0.055, 0.065); return
    n = q.normal; n = wp.where(wp.dot(n, dr) > 0.0, -n, n); a = wp.max(0.0, wp.dot(n, l1)); b = wp.max(0.0, wp.dot(n, l2)); s = wp.pow(wp.max(0.0, wp.dot(n, wp.normalize(l1 - dr))), 60.0) + 0.5 * wp.pow(wp.max(0.0, wp.dot(n, wp.normalize(l2 - dr))), 30.0)
    out[i] = wp.vec3(0.55, 0.02, 0.015) * (0.12 + 0.7 * a + 0.3 * b) + wp.vec3(0.8, 0.8, 0.85) * s
def sheet(sk, ts, name, box=1.5, W=640, up=0):
    ims = []; pick = np.linspace(0, len(sk) - 1, 8).astype(int)
    for view in ((0, 0, -1), (0, -1, 0)):
        for k in pick:
            v, f = sk[k][0], sk[k][1]; m = wp.Mesh(wp.array(v.astype(np.float32), dtype=wp.vec3), wp.array(f.astype(np.int32).ravel(), dtype=wp.int32)); g = np.linspace(-0.5, 0.5, W) * box; X, Y = np.meshgrid(g + (0 if up else 0.55), g[::-1] + (up if view[2] else 0)); Z = np.zeros_like(X)
            o = np.stack([X, Y, Z + 5], -1) if view[2] else np.stack([X, Z + 5, -Y], -1); out = wp.zeros(W * W, dtype=wp.vec3); n = lambda *q: wp.vec3(*(np.array(q) / np.linalg.norm(q))); wp.launch(shade, W * W, [m.id, wp.array(o.reshape(-1, 3).astype(np.float32), dtype=wp.vec3), wp.vec3(*view), out, n(0.5, 0.8, 0.5), n(-0.7, 0.3, -0.2 if view[2] else 0.6)]); ims.append((np.clip(out.numpy().reshape(W, W, 3), 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))
    Image.fromarray(np.vstack([np.hstack(ims[r * 4:r * 4 + 4]) for r in range(4)])).save(name + '.jpg', quality=88)
