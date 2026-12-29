"""python3 dante.py <figure.npz> <front.png> <back.png> <cloth.png> <sources> <out.glb>        (python3 grown.py look <figure.npz> sheet.png dante draws him with a ruler)
Dante the Warrior. The body is grown by TRELLIS.2 from two pictures of ours, one from before and one from behind, without cloak and wreath (grown.py), and the pictures' own grain is laid back on it (onto.py). His hands are the old body's, whose fingers close on a sword. The cloak is cloth draped over him, cut in three points; the laurel is built leaf by leaf."""
import os, sys; os.environ.setdefault('TILE', '2048')
import numpy as np, bpy, bmesh, mathutils
from PIL import Image
from scipy import ndimage as N
from scipy.spatial import cKDTree
import bodies as K, grown as G
from canon import FINGERS, straighten
from onto import View, onto
import head as D
TILE = K.TILE; g2 = K.g2; back = lambda a: np.stack([-a[..., 0], a[..., 2], a[..., 1]], -1)   # game axes to Blender's (the same swap undoes itself)
OLD = K.sides({'Hips': (0, .0, .945), 'Spine1': (0, .0, 1.0), 'Spine2': (0, .005, 1.085), 'Chest': (0, .01, 1.17), 'Neck1': (0, .035, 1.455), 'Neck2': (0, .02, 1.515), 'Head': (0, .005, 1.575),
    'LeftShoulder': (.025, -.01, 1.415), 'LeftArm': (.185, .03, 1.375), 'LeftForeArm': (.33, .035, 1.105), 'LeftHand': (.425, -.028, .9), 'LeftThumb1': (.415, -.07, .855), 'LeftThumb2': (.402, -.1, .815),
    'LeftIndex1': (.44, -.085, .815), 'LeftIndex2': (.437, -.097, .775), 'LeftMiddle1': (.443, -.063, .81), 'LeftMiddle2': (.438, -.075, .765), 'LeftRing1': (.441, -.04, .81), 'LeftRing2': (.435, -.048, .768), 'LeftPinky1': (.436, -.017, .815), 'LeftPinky2': (.43, -.022, .782),
    'LeftLeg': (.1, .0, .895), 'LeftShin': (.122, .02, .49), 'LeftFoot': (.145, .05, .09), 'LeftToeBase': (.158, -.05, .03)})

def hands(b, src, J, size=1.06):
    """The Medieval Guard's gloves, turned from the way his arms hung to the way these do. Also gives the finger joints."""
    glb = K.Glb(f'{src}/ca548172.glb'); obs = sorted((o for o in K.load(f'{src}/ca548172.glb') if o.type == 'MESH'), key=lambda o: o.name); S = 1.78 / 199.; hand = obs[0]; K.freeze(hand, K.mat(S, (0, 0, -.2476 * S))); [bpy.data.objects.remove(o) for o in obs[1:]]
    Jo = {k: g2(np.array(v, float)) for k, v in OLD.items()}; Jo['Root'] = np.zeros(3); Ao, _ = straighten(Jo); half = {k: g2(np.array(v, float)) for k, v in J.items()}
    for s in ('Left', 'Right'):   # which way this hand points is known from its middle finger alone
        for f in FINGERS:
            for i in '12': half.setdefault(s + f + i, half[s + 'Middle1'])
    half['Root'] = np.zeros(3); An, _ = straighten(half); bm = bmesh.new(); bm.from_mesh(hand.data); cut = OLD['LeftHand'][2] + .028; bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > cut or abs(v.co.x) < .3], context='VERTS')
    for s in ('Left', 'Right'):
        R = An[s + 'Hand'].T @ Ao[s + 'Hand']; o, n = Jo[s + 'Hand'], half[s + 'Hand']; put = lambda p: back(n + R @ ((p - o) * size)); k = 1 if s == 'Left' else -1
        for v in bm.verts:
            if v.co.x * k > 0 and not v.tag: v.co = put(g2(np.array(v.co, float))); v.tag = True
        for f in FINGERS:
            for i in '12': J[s + f + i] = tuple(put(Jo[s + f + i]))
    bm.normal_update(); bm.to_mesh(hand.data); bm.free(); base, r, m, nr = glb.maps(0, TILE // 2); up = lambda a: np.repeat(np.repeat(a, 2, 0), 2, 1); base = K.tint(base, (.035, .033, .034), .1)
    b.add(hand, b.tile(up(base), up(np.clip(r * 1.05, .42, .8)), up(m) * 0, up(nr)), 5200, tag='glove'); b.parts[-1]['weigh'] = lambda p, names: fingers(p, names, J)
def fingers(p, names, J):
    """Each point of a glove goes with the finger it is nearest to, and bends where the knuckle is."""
    W = np.zeros((len(p), len(names)), np.float32); I = names.index; ease = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    for s, k in (('Left', 1), ('Right', -1)):
        m = np.where(p[:, 0] * k > 0)[0]; q = p[m]; h = np.array(J[s + 'Hand']); arm = h - np.array(J[s + 'ForeArm']); arm /= np.linalg.norm(arm); far = []; al = []
        for f in FINGERS:
            a, c = np.array(J[s + f + '1']), np.array(J[s + f + '2']); d = c - a; l = np.linalg.norm(d); d /= l; t = (q - a) @ d; far.append(np.linalg.norm(q - a - np.clip(t, -.035, l * 2.2)[:, None] * d, axis=1)); al.append((t, l))
        who = np.argmin(far, 0)
        for i, f in enumerate(FINGERS):
            t, l = al[i]; mine = who == i; one = ease(t, -.011, .011) * mine; two = ease(t, l - .009, l + .009) * mine; W[m, I(s + f + '2')] = two; W[m, I(s + f + '1')] = one * (1 - two)
        rest = 1 - W[m].sum(1); up = ease(-(q - h) @ arm, 0, .035); W[m, I(s + 'ForeArm')] = rest * up; W[m, I(s + 'Hand')] = rest * (1 - up)
    return W

def laurel(b, hull, front=None, nape=None, seed=3):
    """Two boughs of old gilded bronze laid on the hood, that meet over the brow and part at the nape: nine leaves a side and nine berries, for the nine circles."""
    rs = np.random.default_rng(seed); V, F, U = [], [], []; brow = hull[(np.abs(hull[:, 0]) < .012) & (hull[:, 2] > 1.58)]; mid = np.median(brow[:, 1]); brow = brow[brow[:, 1] < mid - .03]; front = brow[:, 2].min() + .026; nape = front - .085; near = hull[(hull[:, 2] > nape - .04) & (hull[:, 2] < front + .05)]; at = np.array([0, (near[:, 1].min() + near[:, 1].max()) / 2, front])
    high = lambda t: front + (nape - front) * t ** .8
    def far(a, z): d = np.array([np.sin(a), -np.cos(a)]); q = near[np.abs(near[:, 2] - z) < .006]; q = q[:, :2] - at[:2]; s = q @ d; s = s[np.abs(q @ [d[1], -d[0]]) < .016]; return s.max() if len(s) else np.nan
    ts = np.linspace(0, 1, 48); reach = {}
    for k in (1, -1): g = np.array([far(k * np.pi * (.012 + .93 * t), high(t)) for t in ts]); ok = np.isfinite(g); reach[k] = N.gaussian_filter1d(np.interp(ts, ts[ok], g[ok]), 1.5) + .003
    def ring(t, k): t = min(max(t, 0), 1); a = np.pi * (.012 + .93 * t); r = np.interp(t, ts, reach[k]); return np.array([at[0] + k * np.sin(a) * r, at[1] - np.cos(a) * r, high(t)])
    def leaf(p, along, out, up, l, w):
        """A blade folded along its rib and bent back at the tip."""
        i = len(V); n = 5
        for q in range(n + 1):
            t = q / n; c = p + along * l * t + out * (.35 * l * t * t) + up * (.10 * l * np.sin(t * 3)); s = w * np.sin(np.pi * min(1, t * .92 + .08)) ** .8 * (1 if q < n else 0); side = np.cross(along, out); side /= np.linalg.norm(side)
            V.extend([c + side * s + out * s * .35, c, c - side * s + out * s * .35]); U.extend([(.1, t), (.5, t), (.9, t)])
        for q in range(n): a = i + q * 3; F.extend([(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)])
    for k in (1, -1):
        stem = [ring(t, k) for t in np.linspace(0, 1, 19)]
        for q, p in enumerate(stem[:-1]):   # the twig
            d = stem[q + 1] - p; d /= np.linalg.norm(d); o = np.array([p[0] - at[0], p[1] - at[1], 0]); o /= np.linalg.norm(o); u = np.cross(d, o); i = len(V); r = .0042
            for c in (p, stem[q + 1]): V.extend([c + o * r, c + u * r, c - o * r, c - u * r]); U.extend([(.02, .5)] * 4)
            F.extend([(i + e, i + (e + 1) % 4, i + 4 + (e + 1) % 4, i + 4 + e) for e in range(4)])
        for q in range(9):
            t = .0 + q * .104; p, z = ring(t, k), ring(t + .03, k); d = z - p; d /= np.linalg.norm(d); o = np.array([p[0] - at[0], p[1] - at[1], 0]); o /= np.linalg.norm(o); up = np.array([0, 0, 1.])
            for j, s in enumerate((1.7, -.55, .85)): a = d * (.72 + .1 * rs.normal()) + up * s * (.48 + .06 * rs.normal()) + o * (.10 + .10 * (j == 2)); leaf(p + o * (.002 + .004 * (j == 2)), a / np.linalg.norm(a), o, up, (.056 - .010 * (j == 2)) * (1 + .1 * rs.normal()), .0088)
    me = bpy.data.meshes.new('laurel'); me.from_pydata([tuple(p) for p in V], [], F); uv = me.uv_layers.new(name='UVMap'); [setattr(uv.data[l.index], 'uv', U[l.vertex_index]) for l in me.loops]; [p.flip() for p in me.polygons if (p.center[0] - at[0]) * p.normal[0] + (p.center[1] - at[1]) * p.normal[1] < 0]; me.update(); [setattr(p, 'use_smooth', True) for p in me.polygons]; o = bpy.data.objects.new('laurel', me); bpy.context.scene.collection.objects.link(o)
    y, x = np.mgrid[0:TILE, 0:TILE] / TILE; rib = np.exp(-((x - .5) / .02) ** 2); vein = np.clip(np.sin((y * 9 + np.abs(x - .5) * 6) * 2 * np.pi) * 4 - 2.6, 0, 1) * .5; n = K.cloud(5, (60, 1), (16, .7), (4, .5)); edge = np.clip((np.abs(x - .5) - .30) / .1, 0, 1); shine = np.clip(edge * .7 + rib * .6 + (n > 1.1) * .4, 0, 1); rust = np.clip(n * .5 - .35, 0, .6)
    c = np.array([.42, .325, .155]) * (1 + n[..., None] * .12) + shine[..., None] * np.array([.30, .25, .14]); c = c * (1 - rust[..., None]) + np.array([.055, .085, .055]) * rust[..., None]; nm = np.dstack([.5 + .25 * np.gradient(rib + vein * .4, axis=1) * 60, .5 + .2 * np.gradient(rib + vein * .4, axis=0) * 60, np.ones_like(x)])
    b.add(o, b.tile(np.dstack([np.clip(c, 0, 1), np.ones_like(x)]).astype(np.float32), np.clip(.5 - shine * .2 + rust * .4, .2, 1).astype(np.float32), np.clip(.62 - rust * .6, 0, 1).astype(np.float32), np.clip(nm, 0, 1).astype(np.float32)), tag='laurel'); b.parts[-1]['weigh'] = lambda p, names: np.eye(len(names), dtype=np.float32)[np.full(len(p), names.index('Head'))]

def sword(x, y, size=1.):
    """The sign he wears: a long plain cross whose lower arm is the blade of a sword, its crossing inside nine rings. x to the side and y up from the crossing, in metres on the cloak; gives how much of it is there."""
    x, y = np.abs(x) / size, y / size; px = .0011; inside = lambda d: np.clip(.5 - d / (2 * px), 0, 1); blade = np.maximum(x - np.interp(y, [-.62, -.52, -.03, 0], [0, .019, .026, .026]), np.maximum(y, -.62 - y)); rib = np.maximum(x - .0035, np.maximum(y + .03, -.44 - y)); guard = np.maximum(np.abs(y) - (.013 + .012 * np.clip((x - .10) / .06, 0, 1) ** 2), x - .165); grip = np.maximum(x - .011, np.maximum(-y, y - .135)); knob = np.hypot(x, y - .150) - .024; r = np.hypot(x, y); rings = np.max([inside(np.abs(r - .042 - .0105 * i) - .0016) for i in range(9)], 0) * (np.maximum(np.maximum(-blade, -guard), -grip) < -.006)
    return np.maximum(inside(np.minimum(np.minimum(blade, guard), np.minimum(grip, knob))) * (1 - inside(rib)), rings * .8).astype(np.float32)
def gilt(col, rough, metal, normal, sign, wear, relief=1.):
    """Lays the sign on a surface as worn gold."""
    m = sign * np.clip(1.25 - wear, 0, 1); h = N.gaussian_filter(sign, 1.2); gx, gy = np.gradient(h, axis=1), np.gradient(h, axis=0); g = np.array([.50, .36, .16], np.float32); lift = np.stack([-gx, gy, gx * 0], -1) * 1.1 * relief; return col * (1 - m[..., None]) + g * m[..., None] * (1 - .35 * wear[..., None]).clip(.3, 1), rough * (1 - m) + .42 * m, metal * (1 - m) + .85 * m, np.clip(normal + lift, 0, 1), m
NU, NV = K.NU, K.NV = 57, 40
def cloak(b, hull, wool, top, long, tone=(1, 1, 1), wide=(.235, .335), pleats=7):
    """Heavy wool that hangs from the shoulders, under the edge of the hood, in deep pleats that run its whole length. (A draped cloth has sharper folds, but they lie across the joints and crease like card when it moves.) Its weave and its three tails come from a picture of a cloth hung flat."""
    me = bpy.data.meshes.new('cape'); xs, zs = np.linspace(-.40, .40, 41), np.arange(.2, top[0] + .03, .02); lie = np.full((len(zs), len(xs)), -9.)
    a, c = np.round((hull[:, 0] + .40) / .02).astype(int), np.round((hull[:, 2] - .2) / .02).astype(int); ok = (a >= 0) & (a < 41) & (c >= 0) & (c < len(zs)); np.maximum.at(lie, (c[ok], a[ok]), hull[ok, 1])   # how far back he reaches there
    lie = N.maximum_filter(lie, (3, 5)); lie[lie < -1] = -.02; lie[zs < 1.15] = np.minimum(lie[zs < 1.15], .16); lie = np.maximum.accumulate(lie[::-1])[::-1]; lie = N.gaussian_filter(lie, (1.5, 2.2), mode='nearest')   # cloth falls plumb from whatever last held it
    v, u = np.mgrid[0:NV, 0:NU]; v = v / (NV - 1); u = u / (NU - 1) * 2 - 1; d = v * long; drop = np.clip(d / .9, 0, 1); x = u * (wide[0] + (wide[1] - wide[0]) * drop ** .8); z = top[0] - d - .105 * np.abs(u) ** 1.7 * (1 - drop * .8); y = N.map_coordinates(lie, [(z - .2) / .02, (x + .40) / .02], order=1, mode='nearest') + .018 + .05 * drop ** 1.5
    rs = np.random.default_rng(11); knots = np.linspace(-1, 1, 9); way = np.interp(u + .05 * np.sin(v * 2.2 + u * 3), knots, np.cumsum(1 + .5 * rs.normal(size=9).clip(-1, 1))); ph = (way - way.min()) / np.ptp(way) * pleats * 2 * np.pi; deep = (.004 + .030 * np.clip(d / .8, 0, 1) ** .8) * (.75 + .35 * np.sin(u * 5 + 1)); y = y + deep * (np.cos(ph) + .22 * np.cos(2 * ph + .7)); x = x + deep * .55 * np.sin(ph); y = y - .055 * np.clip(1 - d / .06, 0, 1) * np.clip(1.5 - np.abs(u) * 1.7, 0, 1) - .06 * np.abs(u) ** 3 * drop
    co = np.stack([x, y, z], -1).reshape(-1, 3); fs = [(j * NU + i, j * NU + i + 1, (j + 1) * NU + i + 1, (j + 1) * NU + i) for j in range(NV - 1) for i in range(NU - 1)]; me.from_pydata(co.tolist(), [], fs); uv = me.uv_layers.new(name='UVMap')
    for l in me.loops: uv.data[l.index].uv = ((l.vertex_index % NU) / (NU - 1) * .96 + .02, 1 - (l.vertex_index // NU) / (NV - 1) * .96 - .02)
    d = bpy.data.objects.new('cloak', me); bpy.context.scene.collection.objects.link(d); [setattr(p, 'use_smooth', True) for p in me.polygons]
    im = np.asarray(Image.open(wool).convert('RGBA'), np.float32) / 255; m = im[..., 3] > .5; m = N.binary_opening(m, iterations=3); across = m.sum(1); ys = np.where(across > across.max() * .3)[0]; y0, y1 = ys[0] + int(np.ptp(ys) * .09), np.where(m.any(1))[0][-1]   # the picture of a cloth hung from a rod: the rod stays behind
    rows = np.arange(y0, y1 + 1); L = np.array([np.where(m[y])[0][0] if m[y].any() else 0 for y in rows], float); R = np.array([np.where(m[y])[0][-1] if m[y].any() else m.shape[1] for y in rows], float); straight = int(len(rows) * .7); fl, fr = np.polyfit(rows[:straight], N.median_filter(L[:straight], 41), 1), np.polyfit(rows[:straight], N.median_filter(R[:straight], 41), 1)   # its long sides, ruled
    full = np.array([m[y, int(l):int(r)].mean() if r - l > 9 else 0 for y, l, r in zip(rows, np.maximum(np.polyval(fl, rows), 0), np.polyval(fr, rows))]); f0 = next((i for i in range(int(len(rows) * .4), len(rows)) if full[i] < .95), int(len(rows) * .7)) / len(rows); print('tails from', round(f0, 2)); yy = y0 + np.interp(np.linspace(0, 1, TILE), [0, .74, 1], [0, f0, 1]) * (y1 - y0 + 6);   # torn only near the hem
    xx = np.linspace(.008, .992, TILE); q = np.stack([np.repeat(yy[:, None], TILE, 1), np.polyval(fl, yy)[:, None] + xx[None] * (np.polyval(fr, yy) - np.polyval(fl, yy))[:, None]]); solid = N.distance_transform_edt(~m, return_distances=False, return_indices=True); full = im[..., :3][solid[0], solid[1]]
    take = lambda a, o=1: N.map_coordinates(a, q, order=o, mode='nearest').astype(np.float32); col = np.stack([take(full[..., c]) for c in range(3)], -1); cut = (take(m.astype(np.float32)) > .5) | (np.arange(TILE)[:, None] < TILE * .5); l = col @ np.array([.3, .59, .11], np.float32); broad = N.gaussian_filter(l, 90); ember = np.clip((col[..., 0] - .75) * 4, 0, 1) * np.clip((col[..., 1] - .22) * 4, 0, 1)
    cloth = col / (.55 + .45 * (broad / np.median(broad)))[..., None]; cloth = np.clip(cloth, 0, 1) * np.array(tone, np.float32); y = np.linspace(0, 1, TILE)[:, None]; n = K.cloud(4, (70, 1), (22, .6), (7, .3)); dirt = np.clip((y - .62) * 1.5 + n * .10, 0, .6)[..., None] * (1 - ember[..., None]); cloth = cloth * (1 - dirt) + np.array([.040, .030, .025]) * dirt; cloth = np.where(ember[..., None] > .3, col, cloth)
    fine = l - N.gaussian_filter(l, 6); hgt = fine * 1.2; gx, gy = np.gradient(N.gaussian_filter(hgt, .7), axis=1), np.gradient(N.gaussian_filter(hgt, .7), axis=0); nm = np.dstack([.5 - gx * 2.4, .5 + gy * 2.4, np.ones_like(l)])
    v, u = np.mgrid[0:TILE, 0:TILE] / TILE; sign = sword((u - .5) / .96 * 2 * np.interp(v * long, [0, .9], wide), .37 - v * long, .92); worn = np.clip(K.cloud(9, (50, 1), (14, .8), (4, .5)) * .45 + .15, 0, 1.2); cloth, rough, metal, nm, b.sign = gilt(np.clip(cloth, 0, 1), np.clip(.86 + n * .05, .7, 1), np.zeros((TILE, TILE), np.float32), nm, sign, worn, .8)
    b.add(d, b.tile(np.dstack([np.clip(cloth, 0, 1), cut]).astype(np.float32), rough.astype(np.float32), metal.astype(np.float32), np.clip(nm, 0, 1).astype(np.float32)), tag='cape')

def void(b, J):
    """Nobody sees his face. A head and neck of plain dark fill the hood, so that no light comes through it."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=28, radius=1); o = bpy.context.object; H = np.array(J['Head']); bump = lambda q, at, wide, up: up * np.exp(-(((q - np.array(at)) / np.array(wide)) ** 2).sum())
    for v in o.data.vertices:   # a head bound in black cloth: brow, sockets, the ridge of a nose, cheeks and jaw, and no features
        q = np.array(v.co); s = [q[0], 1e-9 + q[1], q[2]]; out = 1 + bump(q, (0, -.95, .02), (.13, .5, .20), .17) + bump(q, (0, -.95, -.10), (.17, .5, .10), .06) + bump(q, (0, -.92, .30), (.50, .4, .09), .07) - bump(abs(q) * [1, 0, 0] + q * [0, 1, 1], (.36, -.88, .12), (.17, .4, .11), .10) + bump(abs(q) * [1, 0, 0] + q * [0, 1, 1], (.50, -.75, -.12), (.2, .4, .14), .05) + bump(q, (0, -.8, -.62), (.3, .5, .16), .08); wrap = .006 * np.sin((q[2] * 1.0 + q[0] * .35) * 26)
        p = q * out * (1 + wrap); jaw = 1 - .30 * np.clip(-p[2] - .15, 0, 1); v.co = H + p * .82 * [.078 * jaw, .096 * (1 - .12 * np.clip(-p[2], 0, 1)), .122] + [0, .010, .045]
    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=1, depth=1); c = bpy.context.object
    for v in c.data.vertices: p = np.array(v.co); v.co = H + p * [.066, .066, .24] + [0, .02, -.10]
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); c.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.join()
    if not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
    for l in o.data.uv_layers[0].data: l.uv = (.74 + l.uv[0] % 1 * .02, .1)
    b.parts.append(dict(ob=o, tile=1, tag='void', weigh=lambda p, names: (lambda t, W: (W.__setitem__((slice(None), names.index('Head')), t), W.__setitem__((slice(None), names.index('Neck1')), 1 - t), W)[2])(np.clip((p[:, 2] - H[2] + .10) / .1, 0, 1), np.zeros((len(p), len(names)), np.float32))))
def face(b, J, hv, files, at=(0, -.020, .050), size=.82, kept=None):
    """His own head (head.py), set in the hood. at: where the middle between his ears comes, from the head's joint. The hood hides the back of it, so only what can be seen is kept."""
    H = np.array(J['Head']); w = D.BUST; low, col, got = D.grown(files[0], files[1], files[2], w, kept); ear = np.array(w['ear']); put = lambda p: (p - ear) * size + H + at
    v = D.get(low.data.vertices, 'co'); lo = v[:, 2].min(); low.data.vertices.foreach_set('co', put(v).astype(np.float32).ravel()); bm = bmesh.new(); bm.from_mesh(low.data); bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=mathutils.Vector(put(np.array([0, 0, lo + w['cut']]))), plane_no=mathutils.Vector((0, 0, -1)), clear_outer=True)
    foot = put(np.array([0, 0, lo + w['cut']]))[2]; bmesh.ops.triangulate(bm, faces=bm.faces)
    for q in bm.verts:   # shoulders of the bust are drawn in under the collar
        own = (np.array(q.co) - H - at) / size + ear; chin = np.clip((-.066 - own[1]) / .02, 0, 1) * np.clip((own[2] - .080) / .012, 0, 1); t = np.clip((H[2] - .015 - q.co.z) / .05, 0, 1) * (1 - chin); q.co.x *= 1 - t * (1 - min(1, .062 / max(abs(q.co.x), .062))); q.co.y = H[1] + .02 + (q.co.y - H[1] - .02) * (1 - t * (1 - min(1, .062 / max(abs(q.co.y - H[1] - .02), .062))))
        if D.collar(own[1]) > own[2]: d = np.array([q.co.x, q.co.y - H[1] - .02]); d = d / (np.linalg.norm(d) + 1e-6) * .005; q.co.x += d[0]; q.co.y += d[1]
    c = H + [0, .01, .06]; near = hv[(hv[:, 2] > H[2] - .02) & (np.linalg.norm(hv - c, axis=1) < .26)] - c; far = np.linalg.norm(near, axis=1); tree = cKDTree(near / far[:, None])
    for q in bm.verts:   # the cap may nowhere come through the hood
        d = np.array(q.co) - c; l = np.linalg.norm(d)
        if d[2] > -.09 and l > .03: a, i = tree.query(d / l, 24, distance_upper_bound=.09); i = i[np.isfinite(a)]; m = far[i].min() - .011 if len(i) > 11 else 9; q.co = mathutils.Vector(c + d / l * min(l, max(m, .03)))
    bm.to_mesh(low.data); bm.free(); col, rough, got['n'] = D.skin(col, got); base = np.clip(col, 0, 1) * (.35 + .65 * got['ao'])[..., None]
    b.add(low, b.tile(np.dstack([base, np.ones((TILE, TILE))]).astype(np.float32), rough.astype(np.float32), np.zeros((TILE, TILE), np.float32), got['n']), tag='head')
    def weigh(p, names): t = np.clip((p[:, 2] - H[2] + .055) / .06, 0, 1); W = np.zeros((len(p), len(names)), np.float32); W[:, names.index('Head')] = t; W[:, names.index('Neck1')] = 1 - t; return W
    b.parts[-1]['weigh'] = weigh
def opened(p, J):
    """The mouth of the hood drawn back, so that his cheek, the linen cap and his profile are seen."""
    p = np.array(p, np.float64); H = np.array(J['Head']); ease = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1)); y, z = p[:, 1] - H[1], p[:, 2] - H[2]; w = ease((.03 - y) / .10) * ease((z + .13) / .09) * (np.abs(p[:, 0]) < .19) * (z < .3); p[:, 1] += w * (.058 - .034 * ease((z - .07) / .08)); return p
def under(b, J, r=(.080, .060, .046, .036)):
    """Plain dark hose inside the grown clothes. Where a coat tail lifts off a thigh the figure has nothing behind it; this is what is seen there."""
    V, F, who = [], [], []; n = 12
    for s in ('Left', 'Right'):
        a, k, f = (np.array(J[s + x]) for x in ('Leg', 'Shin', 'Foot')); top = a + [0, .012, .05]; mid = (a + k) / 2 + [0, .004, 0]; low = k + (f - k) * .75; base = len(V)
        for i, (c, q, w) in enumerate(((top, r[0] * .9, 0), (a - [0, 0, .06], r[0], 0), (mid, r[0] * .9, 0), (k + (a - k) * .15, r[1], .15), (k, r[1] * .95, .5), (k + (low - k) * .15, r[1] * .9, .85), (k + (low - k) * .5, r[2] * 1.05, 1), (low, r[3], 1))):
            for e in range(n): g = e / n * 2 * np.pi; V.append(c + np.array([np.cos(g), np.sin(g), 0]) * q); who.append((s, w))
            if i: j = base + (i - 1) * n; F.extend([(j + e, j + (e + 1) % n, j + n + (e + 1) % n, j + n + e)[::-1] for e in range(n)])
    me = bpy.data.meshes.new('under'); me.from_pydata([tuple(p) for p in V], [], F); [setattr(p, 'use_smooth', True) for p in me.polygons]; me.uv_layers.new(name='UVMap'); o = bpy.data.objects.new('under', me); bpy.context.scene.collection.objects.link(o)
    for l in me.uv_layers[0].data: l.uv = (.75, .1)
    def weigh(p, names):
        W = np.zeros((len(p), len(names)), np.float32); near = cKDTree(np.array(V)).query(p)[1]
        for i, q in enumerate(near): s, w = who[q]; W[i, names.index(s + 'Leg')] = 1 - w; W[i, names.index(s + 'Shin')] = w
        return W
    b.parts.append(dict(ob=o, tile=1, tag='under', weigh=weigh))
def skirts(b, hull, J, belt, hem, n, apron=0, tail=.06):
    """The skirts of his coat hang from the belt on joints of their own. They are what lies outermost below it; whatever is nearer his middle is leg. apron: how far round from the front, in radians, the cloth lies on the thighs and goes with them, as cloth does that a knee pushes up."""
    c = np.array([0, J['Hips'][1]]); polar = lambda p: (np.arctan2(p[:, 0], -(p[:, 1] - c[1])), np.hypot(p[:, 0], p[:, 1] - c[1])); q = hull[(hull[:, 2] < belt + .02) & (hull[:, 2] > hem - .05) & (np.abs(hull[:, 0]) < .36)]; a, r = polar(q); A, Z = 72, 24
    i, k = ((a + np.pi) / (2 * np.pi) * A).astype(int) % A, np.clip(((q[:, 2] - hem) / (belt - hem) * (Z - 1)).round().astype(int), 0, Z - 1); far = np.zeros((A, Z)); np.maximum.at(far, (i, k), r); wide = N.gaussian_filter(N.maximum_filter(far, (7, 1), mode=('wrap', 'nearest')), (1.5, 1), mode=('wrap', 'nearest'))
    at = lambda th, z: N.map_coordinates(wide, [((np.asarray(th) + np.pi) / (2 * np.pi) * A) % A, np.clip((np.asarray(z) - hem) / (belt - hem) * (Z - 1), 0, Z - 1)], order=1, mode='nearest'); joints = {}; th = [(e + .5) / n * 2 * np.pi - np.pi for e in range(n)]; zs = np.linspace(belt - .03, hem, 4)
    for e in range(n):
        for g in range(3): R = float(at([th[e]], [zs[g]])[0]) - .01; joints[f'Skirt{e}_{g}'] = ('Hips' if g == 0 else f'Skirt{e}_{g - 1}', (np.sin(th[e]) * R, c[1] - np.cos(th[e]) * R, float(zs[g])))
    b.parts[0]['joints'] = joints
    me = b.parts[0]['ob'].data; ed = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
    def spread(on, times):   # one cloth: no point of it may belong to the leg while its neighbours swing
        nb = np.bincount(ed.ravel(), minlength=len(on)) + 1e-6
        for _ in range(times): on = .4 * on + .6 * (np.bincount(ed[:, 0], on[ed[:, 1]], len(on)) + np.bincount(ed[:, 1], on[ed[:, 0]], len(on))) / nb
        return on
    def hang(p, W, names):
        a, r = polar(p); on = np.clip((r - at(a, p[:, 2]) + .045) / .02, 0, 1) * np.clip((belt - .01 - p[:, 2]) / .05, 0, 1) * np.clip((p[:, 2] - hem + tail) / .03, 0, 1) * (np.abs(p[:, 0]) < .36); low = np.clip((belt - .01 - p[:, 2]) / .05, 0, 1); on = on * np.clip((np.abs(a) - apron + .15) / .3, 0, 1) if apron else on; on = np.clip((spread(on, 14) - .30) / .4, 0, 1); on = spread(on * on * (3 - 2 * on), 6) * low; u = ((a + np.pi) / (2 * np.pi) * n - .5) % n; v = np.clip((belt - .03 - p[:, 2]) / (belt - .03 - hem) * 3 - .5, 0, 2); W = W * (1 - on)[:, None]
        for e in range(n):
            d = np.abs(u - e); d = np.minimum(d, n - d)
            for g in range(3): W[:, names.index(f'Skirt{e}_{g}')] += on * np.clip(1 - d, 0, 1) * np.clip(1 - np.abs(v - g), 0, 1)
        print('coat', int((on > .5).sum()), 'of', len(p)); return W
    return hang
def shared(b):
    """Cloak, head, gloves and wreath share one square of the texture. What is left of it is plain dark."""
    T = TILE; h = T // 2; k = T // 4; big = [np.zeros((T, T, 4), np.float32), np.ones((T, T), np.float32), np.zeros((T, T), np.float32), np.full((T, T, 3), (.5, .5, 1), np.float32)]; spot = {'cape': (0, 0, h, T), 'head': (h, 0, h, h), 'glove': (h, h, k, k), 'laurel': (h + k, h, k, k)}; big[0][h + k:, h:] = (.003, .003, .004, 1); sign = np.zeros((T, T), np.float32); w = b.sign; sign[:, :h] = np.asarray(Image.fromarray(w).resize((h, T), Image.BOX))
    for q in b.parts:
        if q['tag'] not in spot: continue
        x, y, w, h = spot[q['tag']]
        for k, im in enumerate(b.tiles[q['tile']]):
            im = np.asarray(im, np.float32); z = np.dstack([np.asarray(Image.fromarray(e).resize((w, h), Image.BOX if q['tag'] != 'cape' else Image.LANCZOS)) for e in np.moveaxis(im if im.ndim == 3 else im[..., None], -1, 0)]); big[k][y:y + h, x:x + w] = z if im.ndim == 3 else z[..., 0]
        uv = q['ob'].data.uv_layers[0].data; at = np.empty(len(uv) * 2, np.float32); uv.foreach_get('uv', at); at = at.reshape(-1, 2) % 1.000001; at = np.stack([(x + at[:, 0] * w) / T, 1 - (y + (1 - at[:, 1]) * h) / T], 1); uv.foreach_set('uv', at.astype(np.float32).ravel()); q['tile'] = 1
    big[0] = np.clip(big[0], 0, 1);
    b.tiles = [b.tiles[0], tuple(big)]; b.sign = sign
def lean(p, k=1.):
    """The figures come out as a drawing model would stand: broad and big-headed. A hero is eight heads tall: this narrows him, draws in his waist and makes hood and head smaller. Heights below the neck stay, so every move still fits."""
    p = np.array(p, np.float64); x, y, z = p[..., 0], p[..., 1], p[..., 2]; ease = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1)); body = ease((.34 - np.abs(x)) / .12) * ease((z - .55) / .3); slim = 1 - k * body * (.05 + .085 * np.exp(-((z - 1.08) / .13) ** 2)); x = x * slim; y = y * (1 - k * body * (.05 + .07 * np.exp(-((z - 1.08) / .15) ** 2)))
    n = np.array([0, .03, 1.485]); t = ease((z - 1.44) / .12) * ease((.20 - np.abs(p[..., 0])) / .04); f = 1 - .15 * k * t; return np.stack([x * f, n[1] + (y - n[1]) * f, z - k * t * .15 * np.maximum(z - n[2], 0)], -1)
def unlean(p, k=1.):
    q = np.array(p, np.float64)
    for _ in range(25): q = q + (p - lean(q, k))
    return q.astype(np.float32)
def neutral(col, coat, metal):
    """Steel has no colour of its own: what the picture shows there is the light it stood in. Brass has."""
    brass = np.clip((coat[..., 0] / (coat[..., 2] + .01) - 1.4) / .4, 0, 1) * np.clip((coat[..., 0] - .12) / .1, 0, 1) * np.clip((metal - .25) / .2, 0, 1) * np.clip((2.9 - coat[..., 0] / (coat[..., 1] + .01)) / .6, 0, 1); rust = np.clip((col[..., 0] / (col[..., 2] + .01) - 1.7) / 1.2, 0, 1); iron = np.clip((metal - .35) / .2, 0, 1) * (1 - brass) * (1 - .75 * rust); g = col @ np.array([.3, .59, .11], np.float32); return col * (1 - iron[..., None]) + (g[..., None] * np.array([1.0, .985, .96], np.float32)) * iron[..., None], brass
def dante(path, front, behind, wool, src, out, who='dante'):
    w = G.sized(G.WHO[who]); bpy.ops.wm.read_factory_settings(use_empty=True); grew = G.raw(path, w['tall'], w['turn'], w.get('cut', ())); n = len(grew.data.vertices); v = np.empty(n * 3, np.float32); grew.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); a = np.empty(n * 4, np.float32); grew.data.attributes['coat'].data.foreach_get('color', a); a = a.reshape(-1, 4)[:, :3]; thin = w.get('lean', 1); grew.data.vertices.foreach_set('co', lean(v, thin).astype(np.float32).ravel()); grew.data.update(); J = K.sides({q: tuple(lean(np.array(p), thin)) for q, p in w['J'].items()}); kept = f'/tmp/dante_{who}.npz'
    high = G.sealed(grew, .0026, .009); G.dressed(high, grew, .0026); G.ironed(high); low = G.thinned(grew, .0045, w['tris'], .46); bpy.data.objects.remove(grew); hv = np.empty(len(high.data.vertices) * 3, np.float32); high.data.vertices.foreach_get('co', hv); hv = hv.reshape(-1, 3); fe = np.empty(len(hv) * 4, np.float32); high.data.attributes['feel'].data.foreach_get('color', fe); iron = (hv[::4], fe[::4][::4])
    bm = bmesh.new(); bm.from_mesh(low.data)   # his grown hands go; the gloves come out from under the bracers
    for s, k in (('Left', 1), ('Right', -1)): h, e = np.array(J[s + 'Hand']), np.array(J[s + 'ForeArm']); d = (h - e) / np.linalg.norm(h - e); bmesh.ops.bisect_plane(bm, geom=[g for g in list(bm.verts) + list(bm.edges) + list(bm.faces) if (g.co.x if isinstance(g, bmesh.types.BMVert) else g.verts[0].co.x) * k > .3 and (g.co.z if isinstance(g, bmesh.types.BMVert) else g.verts[0].co.z) > .6], plane_co=mathutils.Vector(h + d * w['wrist']), plane_no=mathutils.Vector(d), clear_outer=True)
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(low.data); bm.free(); G.charted(low); c = np.array(J['Head']) + [0, .01, .06]
    for q in low.data.vertices:   # the lining of the hood is drawn in a little, or it comes through where the wool is thin
        d = np.array(q.co) - c; l = np.linalg.norm(d)
        if d[2] > .02 and l < .24 and np.dot(d, q.normal) < -.3 * l: q.co = mathutils.Vector(c + d * (1 - .007 / l))
    low.data.update()
    if os.environ.get('KEPT'): got = dict(np.load(kept))
    else: got = G.laid(high, low); got['ao'] = G.aired(low); np.savez(kept, **got)
    lv = D.get(low.data.vertices, 'co'); low.data.vertices.foreach_set('co', opened(lv, J).astype(np.float32).ravel()); low.data.update(); hv = opened(hv, J).astype(np.float32)
    coat, feel, nr, ao, P, nw = (got[k] for k in ('coat', 'feel', 'n', 'ao', 'P', 'nw'))
    own = coat; coat = onto(coat, unlean(P, thin), nw, [View(front, v, a), View(behind, v, a, True)]); core = G.sealed(high, .01, 0); core.name = 'core'; bpy.data.objects.remove(high); low.data.materials.clear()
    col, rough, metal, nr = G.worn(np.clip(coat, 0, 1), np.where(feel[..., 0] > .35, np.clip(feel[..., 1] * .7 + .28, .50, 1), np.clip(feel[..., 1] * .5 + .46, .64, 1)), feel[..., 0] * (feel[..., 0] > .35), nr, ao, P, .3, 0); col, brass = neutral(col, own, feel[..., 0]); g = col @ np.array([.3, .59, .11], np.float32); streak = g - N.gaussian_filter(g, 9); rough = np.clip(rough - np.where(feel[..., 0] > .35, .8, 1.2) * streak, .46, 1).astype(np.float32); metal = np.maximum(metal, brass * .95); rough = rough * (1 - brass) + np.clip(.34 - streak, .2, .6) * brass; col = col * (1 - brass[..., None]) + brass[..., None] * np.array([.78, .50, .20], np.float32) * np.clip(g / .30, .25, 1.25)[..., None]
    red = np.clip(col[..., 0] / (col[..., 1] + .01) - 2.3, 0, 1)[..., None]; col = col * (1 - red + red * np.array([1.05, .42, .36], np.float32)); hole = w.get('dark')   # a face nobody sees
    if hole: d = np.clip(1 - np.linalg.norm((P - np.array(hole[0], np.float32)) / np.array(hole[1], np.float32), axis=-1), 0, 1); d = np.clip(d * 6, 0, 1); col *= (1 - d)[..., None]; rough = rough + (1 - rough) * d; metal = metal * (1 - d)
    on = np.clip((-nw[..., 1] - .35) / .2, 0, 1) * (np.abs(P[..., 0]) < .16); k = w.get('sign', (1.33, .40)); col, rough, metal, nr, sign = gilt(col, rough, metal, nr, sword(P[..., 0], P[..., 2] - k[0], k[1]) * on, np.clip(K.cloud(9, (50, 1), (14, .8), (4, .5)) * .35, 0, .9))
    base = np.clip(col * (.42 + .58 * ao)[..., None] * w.get('light', 1), 0, 1); b = K.Body(); b.add(low, b.tile(np.dstack([base, np.ones((TILE, TILE))]).astype(np.float32), rough, metal, nr), tag='hide'); cloak(b, hv[::7], wool, w['cloak'], w['long'], w.get('tone', (.78, .19, .13))); hands(b, src, J); laurel(b, hv); his = os.environ.get('HEAD', '').split(',')
    if len(his) > 1: face(b, J, hv, his, kept='/tmp/dante_head.npz')
    shared(b); void(b, J) if len(his) < 2 else None; under(b, J); hang = skirts(b, hv, J, *w['coat']) if 'coat' in w else None; mend0 = G.mended(J, iron, None, w.get('hold', ()))
    def mend(p, W, names):
        """The hood goes with the head, the plates with the shoulder, the skirts with the wind."""
        if len(p) != len(low.data.vertices): return W
        W = mend0(p, W, names); I = names.index
        for s, k in (('Left', 1), ('Right', -1)):
            a, e, h = (np.array(J[s + x]) for x in ('Arm', 'ForeArm', 'Hand')); off = np.min([np.linalg.norm(p - q - np.clip((p - q) @ (r - q) / ((r - q) @ (r - q)), 0, 1)[:, None] * (r - q), axis=1) for q, r in ((a, e), (e, h))], 0); far = np.clip((off - .115) / .03, 0, 1) * (p[:, 2] < a[2] - .06)   # what an arm at rest hangs beside is not arm
            for n in [n for n in names if n.startswith(s) and not any(y in n for y in ('Leg', 'Shin', 'Foot', 'Toe', 'Shoulder'))]: W[:, I('Chest' if n == s + 'Arm' else 'Hips')] += W[:, I(n)] * far * 1; W[:, I(n)] *= 1 - far
            d = e - a; t = np.clip((p - a) @ d / (d @ d), -.4, 1); off = np.linalg.norm(p - a - t[:, None] * d, axis=1); z = np.clip((off - .066) / .02, 0, 1) * (p[:, 0] * k > .13) * np.clip((p[:, 2] - e[2] - .06) / .03, 0, 1); W *= (1 - z)[:, None]; W[:, I(s + 'Shoulder')] += z * .7; W[:, I(s + 'Arm')] += z * .3
        t = np.clip((p[:, 2] - w['hood'][0]) / (w['hood'][1] - w['hood'][0]), 0, 1) * np.clip((.19 - np.abs(p[:, 0])) / .02, 0, 1); W *= (1 - t)[:, None]; W[:, I('Head')] += t
        return hang(p, W, names) if hang else W
    b.sign = [sign, b.sign]; K.finish(b, J, out, 'hero', 'hide', hull=.012, fists=True, shell=core, mend=mend)
if __name__ == '__main__': dante(*sys.argv[1:])
