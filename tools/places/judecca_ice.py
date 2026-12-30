"""Broken ice for the last lake: figures grown on a rented card (Z-Image-Turbo picture, TRELLIS.2 shape), filled, thinned and coloured point by point, so that one material can draw all of them near and far without a picture each.

  python3 -I tools/places/judecca_ice.py OUT_DIR FACES figure.npz [...]      then gltf-transform meshopt

Needs numpy scipy scikit-image fast-simplification trimesh. Longest side 1, foot at 0, Y up. Vertex colour: the figure's own; alpha the open sky it sees."""
import os, sys, numpy as np, trimesh, fast_simplification
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
OUT, FACES = sys.argv[1], int(sys.argv[2]); os.makedirs(OUT, exist_ok=True)
def bow(v, y0=.34, over=.24, a=1.8):
    """Bent on from the hips, towards the side his head is on, till his face is at his feet (34.15)."""
    top = v[v[:, 1] > .8 * v[:, 1].max()]; e = np.argmax(np.abs(top[:, [0, 2]].mean(0))) * 2; d = np.sign(top[:, e].mean()); h = v[:, e] * d; t = np.clip((v[:, 1] - y0) / over, 0, 1) * a; c = v[np.abs(v[:, 1] - y0) < .03][:, e] * d; x0 = np.quantile(c, .5)
    y = np.minimum(v[:, 1] - y0, 0); w = np.maximum(v[:, 1] - y0 - over, 0); q = over / a; s = np.clip(v[:, 1] - y0, 0, over) * 0; u = h - x0; r = q + 0 * u
    nh = x0 + u * np.cos(t) + r * (1 - np.cos(t)) + w * np.sin(t); ny = y0 + y - u * np.sin(t) + r * np.sin(t) + w * np.cos(t); o = v.copy(); o[:, e] = nh * d; o[:, 1] = ny; o -= [(o[:, 0].min() + o[:, 0].max()) / 2, o[:, 1].min(), (o[:, 2].min() + o[:, 2].max()) / 2]; print('bow: axis', e, 'side', d); return o / np.ptp(o, axis=0).max()
for path in sys.argv[3:]:
    name = os.path.basename(path)[:-4]; d = np.load(path); v, c = d['v'].astype('f4'), d['a'][:, :3].astype('f4') / 255; pick = np.random.default_rng(1).permutation(len(v)); v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1); lo, hi = v.min(0), v.max(0); k = (hi - lo).max(); v = (v - (lo + hi) / 2) / k; v[:, 1] -= v[:, 1].min()
    if name == 'bow': v = bow(v)
    if name == 'prone': v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1); v -= (v.min(0) + v.max(0)) / 2; v[:, 1] -= v[:, 1].min()
    cell = 1 / 360; o = v.min(0) - 5 * cell; g = np.zeros(np.ceil(np.ptp(v, axis=0) / cell).astype(int) + 11, bool); i = ((v - o) / cell).astype(int); g[tuple(i.T)] = True; r = 6 if 'ridge' in name or 'berg' in name else 1 if name == 'reach' else 3; g = np.pad(g, r + 1); out, _ = nd.label(~nd.binary_dilation(g, iterations=r)); g = (~nd.binary_dilation(out == out[0, 0, 0], iterations=r))[r + 1:-r - 1, r + 1:-r - 1, r + 1:-r - 1]; 
    # A robe is open at the hem, and a heap has no floor: closed slice by slice, or the skin would have an inside, thinned into the outside.
    for ax in {'reach': (), 'stand': (1,), 'plead': (1,), 'prone': (1,)}.get(name, (1, 0, 2)): g = np.moveaxis(g, ax, 0).copy(); g[:] = [nd.binary_fill_holes(nd.binary_closing(np.pad(q, 8), iterations=4 if name == 'plead' else 7))[8:-8, 8:-8] | q for q in g]; g = np.moveaxis(g, 0, ax)
    l, n = nd.label(g); size = np.bincount(l.ravel()); size[0] = 0; g = np.isin(l, np.nonzero(size > size.max() * .004)[0])
    p, f, _, _ = marching_cubes(nd.gaussian_filter(g.astype('f4'), .7), .5); p = (p + .5) * cell + o; T = cKDTree(v[pick[:900000]]); q = v[pick[:900000]]
    for _ in range(2): e, j = T.query(p, 5, workers=-1); w = np.exp(-(e / cell) ** 2); w /= w.sum(1, keepdims=True) + 1e-9; p = p + ((q[j] * w[..., None]).sum(1) - p) * np.clip(2.5 - e[:, :1] / cell, 0, 1) * .6
    p, f = fast_simplification.simplify(p.astype('f4'), f[:, ::-1].astype('i4'), target_count=FACES); e, j = T.query(p, 12, workers=-1); col = c[pick[:900000]][j].mean(1)
    m = trimesh.Trimesh(p, f, process=False); m = trimesh.Trimesh(p, f[:, ::-1] if m.volume < 0 else f, process=False); N = np.asarray(m.vertex_normals); r = np.random.default_rng(2).normal(size=(24, 3)); r /= np.linalg.norm(r, axis=1, keepdims=True); solid = lambda x: g[tuple(np.clip(((x - o) / cell).astype(int), 0, np.array(g.shape) - 1).T)]; sky = np.zeros(len(p))
    for a in r:
        a = np.where((N @ a)[:, None] < 0, -a, a); a[:, 1] = np.abs(a[:, 1]) * .6 + a[:, 1] * .4; hit = np.zeros(len(p), bool)
        for s in np.linspace(3, 60, 20): x = p + N * 2.5 * cell + a * s * cell; hit |= solid(x) & (x[:, 1] > 0)
        sky += ~hit
    m.visual.vertex_colors = (np.c_[col, sky / len(r)] * 255).round().clip(0, 255).astype('u1'); m.export(f'{OUT}/{name}.glb'); print(name, len(m.vertices), len(m.faces), m.bounds.round(2).tolist())
