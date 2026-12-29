"""python3 tools/assets/minotaur.py <sources dir> <out.glb>
The Minotaur, "the infamy of Crete" (Inferno 12.12): a bull as far as the shoulders, the rest a man (Diodorus 4.77). From a sculpture by Gabor Kis-Juhasz, CC BY 4.0, stripped of its armour.
Modelled 1.7 m at the hump. Meshes: skin, flesh (what lies under the wounds), hornL, hornR, stubL, stubR (hidden when loaded: show one when its horn breaks off), loin, hair. TEXCOORD_1 = (wound / 16, how deep in it): 1 his own bite in the left forearm (tooth marks first, then meat, then bone), 2 the hump, 3 the right shoulder, 4 the left cheek, 5 the right ribs."""
from sculpt import *
import struct
S = 1 / 42; EYE = (.076, -.270, 1.569)
J = {'Hips': (0, .06, .80), 'Spine1': (0, .075, .90), 'Spine2': (0, .09, 1.02), 'Chest': (0, .10, 1.15), 'Neck1': (0, .08, 1.42), 'Neck2': (0, -.02, 1.50), 'Head': (0, -.10, 1.56), 'LeftShoulder': (.06, .07, 1.36), 'LeftArm': (.30, .07, 1.30), 'LeftForeArm': (.475, .07, .99), 'LeftHand': (.66, -.06, .765), 'LeftLeg': (.125, .05, .74), 'LeftShin': (.135, .02, .43), 'LeftFoot': (.145, .07, .11), 'LeftToeBase': (.165, -.12, .04)}
TIP = {'Index': ((.758, -.212, .668), (.705, -.29, .512)), 'Middle': ((.768, -.17, .655), (.715, -.235, .49)), 'Ring': ((.768, -.125, .645), (.722, -.178, .482)), 'Pinky': ((.76, -.08, .64), (.735, -.115, .51))}
for f_, (a_, b_) in TIP.items():
    a_, b_ = V(*a_), V(*b_)
    for i_, u_ in enumerate((0, .42, .72)): J[f'Left{f_}{i_ + 1}'] = tuple(a_ + (b_ - a_) * u_ + V(.022, 0, 0) * np.sin(u_ * 3.1))
J |= {'LeftThumb1': (.668, -.135, .735), 'LeftThumb2': (.648, -.21, .70), 'LeftThumb3': (.641, -.243, .655)}; J = sides(J)
smooth01 = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1))
def pieces(src, *want):
    """The sculpture came as a heap of triangles. Its pieces, largest first: 0 the body, 11 the head, 17 and 18 the horns, 6 the belt, 24 and 22 the cloths before and behind."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    B = open(f'{src}/b7daaf8a.glb', 'rb').read(); n = struct.unpack('<I', B[12:16])[0]; G = json.loads(B[20:20 + n]); D = B[28 + n:]; P, F, o = [], [], 0
    def acc(i): a = G['accessors'][i]; v = G['bufferViews'][a['bufferView']]; t = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]; k = 3 if a['type'] == 'VEC3' else 1; w = np.dtype(t).itemsize; return np.ndarray((a['count'], k), t, D, v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride', 0) or w * k, w)).copy()
    for m in G['meshes']:
        for p in m['primitives']: v = acc(p['attributes']['POSITION']); P.append(v); F.append(acc(p['indices']).reshape(-1, 3).astype(int) + o); o += len(v)
    u, inv = np.unique(np.round(np.concatenate(P), 4), axis=0, return_inverse=True); F = inv.ravel()[np.concatenate(F)]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; k, l = connected_components(coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), shape=(len(u),) * 2), False); fl = l[F[:, 0]]; rank = np.empty(k, int); rank[np.argsort(-np.bincount(fl, minlength=k))] = np.arange(k); part = rank[fl]; u = (u - [0, 0, 11.95]) * S; out = []
    for w in want: f = F[part == w]; q, i = np.unique(f, return_inverse=True); out.append(mesh(f'piece{w}', u[q], i.reshape(-1, 3)))
    return out
FORE = V(*J['LeftForeArm']), V(*J['LeftHand'])
def teeth():
    """Two rows, upper and lower, closing on the forearm from the front."""
    a, z = FORE; d = unit(z - a); c = a + (z - a) * .5; x = unit(V(.2, -1, .1) - d * (V(.2, -1, .1) @ d)); y = np.cross(d, x); return [c + d * (.055 * np.cos(t)) * (1 if s > 0 else 1) + y * s * (.018 + .035 * np.sin(t)) + x * .05 for s in (-1, 1) for t in np.linspace(.25, np.pi - .25, 6)]
TEETH = np.array(teeth())
def gashes(P, head=False, grow=1.):
    W, D = np.zeros(len(P)), np.zeros(len(P)); wob = 1 / grow if grow > 1 else 1 + .18 * np.sin(P[:, 0] * 190 + P[:, 2] * 150) * np.sin(P[:, 1] * 170 - P[:, 2] * 120)
    def ball(i, c, r, top=1.):
        d = np.clip(1 - np.linalg.norm((P - c) / r, axis=1) * wob, 0, 1) * top; k = d > D; W[k] = i; D[k] = d[k]
    if head: ball(4, V(.085, -.25, 1.53), V(.05, .07, .045)); return W, D
    c = TEETH.mean(0); near = np.linalg.norm(P - c, axis=1) < .16; ball(1, c, V(.10, .075, .10), .85)
    if near.any(): e, _ = cKDTree(TEETH).query(P[near]); t = np.clip(1.15 - e / (.0125 * grow), 0, 1); D[near] = np.where(t > 0, np.maximum(D[near], .35 + t * .65), D[near]); W[near] = np.where(t > 0, 1, W[near])
    ball(2, V(0, .215, 1.44), V(.075, .07, .095)); ball(3, V(-.33, .02, 1.405), V(.075, .05, .055)); ball(5, V(-.215, .02, 1.07), V(.06, .09, .05)); return W, D
def meat(P, N, D, bone=None):
    """Muscle under the skin: bundles of fibre, deeper toward the heart of the wound."""
    d = unit(FORE[1] - FORE[0]); arm_ = (P[:, 0] > .4); ax = np.where(arm_[:, None], d, V(.75, -.25, .6) / 1.0); q = P - ax * (P * ax).sum(1, keepdims=True) * .93; f = ragged(q * 2.2, 5) + .6 * ragged(q * 5, 6); return P + N * (-.0045 - .013 * D ** .8 + .0022 * f)[:, None], f
def mane_at(P): return smooth01((.17 - np.abs(P[:, 0])) / .12) * smooth01((P[:, 1] - .02) / .08) * smooth01((P[:, 2] - 1.22) / .1)
def hide(P):
    """How far a place is bull: all of head and neck, the hump, a point on the breast."""
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; line = 1.30 + .55 * np.clip(x - .15, 0, 1) - .75 * np.clip(y - .02, 0, .2) * np.clip(1 - x / .22, 0, 1) - .10 * np.clip(1 - x / .12, 0, 1) * (y < 0); return z - line
def coat(P, wild=(0, .25, -1)):
    """Short hair, lying the way it falls."""
    d = unit(V(*wild)); q = P - (P @ d)[..., None] * d * .9; return grain(q, 71, (.0042, 1), (.0021, .8)), grain(q, 72, (.016, 1), (.008, .7))
def pelt(high, low, seed=3, head=False):
    n = bake_from(high, low, TILE, 'NORMAL', .012); ao = bake_from(high, low, TILE, 'AO', .03)[..., 0]; k = bake_from(high, low, TILE, 'EMIT', .012)[..., 0]; P = bake_from(high, low, TILE, 'POS', .012) - 4; f = TILE / 1024; k = soft(k, 4 * f); k = (k - np.median(k)) / max(k.std(), 1e-6); x, y, z = P[..., 0], P[..., 1], P[..., 2]
    a, b, c = grain(P, seed, (.12, 1), (.04, .6)), grain(P, seed + 1, (.05, 1), (.016, .6), (.005, .3)), grain(P, seed + 2, (.006, 1), (.0025, .8)); hollow = np.clip(1 - ao, 0, 1) ** .8
    # the man: burnt by the sun, scarred, filthy
    vein = np.exp(-(grain(P, seed + 5, (.06, 1), (.016, .25)) / .05) ** 2) * (np.abs(x) > .28); col = V(.40, .235, .155) * (1 + a[..., None] * .13 + c[..., None] * .045); bruise = np.clip(b * .5 - .45, 0, 1)[..., None]; col = col * (1 - bruise * .5) + V(.17, .07, .075) * bruise * .5; col = col * (1 - vein[..., None] * .22) + V(.15, .13, .15) * vein[..., None] * .22; col *= (1 + np.clip(k, -2, 2) * .16)[..., None]
    scar = np.zeros(P.shape[:2]); r = np.random.default_rng(seed + 20)
    for _ in range(26):
        p0 = V(r.uniform(-.6, .6), r.uniform(-.2, .25), r.uniform(.3, 1.35)); d0 = unit(r.standard_normal(3)); nn = unit(np.cross(d0, r.standard_normal(3))); L = r.uniform(.05, .16); q = P - p0; t = q @ d0; s_ = q @ nn + .012 * np.sin(t / L * 4); scar = np.maximum(scar, np.exp(-(s_ / .0035) ** 2) * np.clip((L - np.abs(t)) / .02, 0, 1) * np.clip((.13 - np.linalg.norm(q, axis=-1)) / .02, 0, 1))
    col = col * (1 - scar[..., None] * .5) + V(.56, .37, .30) * scar[..., None] * .5; H = c * .06 + grain(P, seed + 9, (.0035, 1), (.009, 1)) * .06 + scar * .8 + vein * .35; rgh = .60 + .1 * hollow - np.clip(k, 0, 2) * .05 + c * .03
    dirt = np.clip(hollow * 1.2 + a * .14 + np.clip(.45 - z, 0, 1) * 1.1 + b * .1 - .2, 0, .9)[..., None]; col = col * (1 - dirt) + V(.07, .048, .035) * dirt; rgh = rgh + dirt[..., 0] * .3
    # the bull: hair on hair
    h1, h2 = coat(P, (0, -.8, -.6) if head else (0, .25, -1)); g = np.ones(P.shape[:2]) if head else smooth01((hide(P) + h2 * .022 + h1 * .012) / .055 + .5); bare = smooth01((-.355 - y) / .02 + b * .15) * (z < 1.52) if head else 0 * x; g = g * (1 - bare * .9)
    fur = V(.052, .030, .020) * (1 + h2[..., None] * .35 + h1[..., None] * .32) + V(.13, .075, .04) * np.clip(h2 * .4 + h1 * .3 - .35, 0, 1)[..., None]; fur = fur * (1 - np.clip(hollow, 0, .8))[..., None]; g3 = g[..., None]; col = col * (1 - g3) + np.clip(fur, .004, 1) * g3; rgh = rgh * (1 - g) + (.80 + h1 * .06) * g; H = H * (1 - g) + (h1 * .55 + h2 * .5) * g
    if head:
        nose = V(.10, .058, .05) * (1 + c[..., None] * .2); b3 = bare[..., None]; col = col * (1 - b3) + nose * b3; rgh = rgh * (1 - bare) + .30 * bare; eye = smooth01((.0155 - np.sqrt((np.abs(x) - EYE[0]) ** 2 + (y - EYE[1]) ** 2 + (z - EYE[2]) ** 2)) / .003); col = col * (1 - eye[..., None]) + V(.45, .10, .01) * eye[..., None]; rgh = rgh * (1 - eye) + .08 * eye
    # what he has done today
    splat = np.clip(grain(P, seed + 30, (.05, 1), (.018, .9), (.006, .6)) * .7 - .55, 0, 1); hands = np.clip((.80 - z) / .12, 0, 1) * (np.abs(x) > .5); mouth = np.exp(-(((y + .37) / .09) ** 2 + ((z - 1.40) / .07) ** 2 + (x / .10) ** 2)); chest = np.exp(-((x / .12) ** 2 + ((z - 1.22) / .16) ** 2)) * (y < 0); blood = np.clip(splat * .5 + (hands * .9 + mouth * 1.1 + chest * .7) * np.clip(.6 + b * .5, 0, 1) - .2, 0, .95); b3 = blood[..., None]; col = col * (1 - b3) + V(.115, .008, .006) * (1 + c[..., None] * .2) * b3; rgh = rgh * (1 - blood) + (.28 + .15 * np.clip(b, 0, 1)) * blood
    return np.dstack([np.clip(col, 0, 1), np.ones((TILE, TILE))]).astype(np.float32), np.clip(rgh, .07, 1).astype(np.float32), np.zeros((TILE, TILE), np.float32), rough(n, H, .5)
LIP = lambda y: 1.398 + (y + .345) * .43   # the line where the sculptor closed his lips
CORNER = -.235
def part_lips(o):
    """Cuts the mouth open along the lips and remembers which side of the cut each edge belongs to."""
    b = bmesh.new(); b.from_mesh(o.data); no = unit(V(0, -.43, 1)); f = [x for x in b.faces if min(v.co.y for v in x.verts) < CORNER and abs(x.calc_center_median().z - LIP(x.calc_center_median().y)) < .05]; g = list({v for x in f for v in x.verts} | {e for x in f for e in x.edges}) + f; c = bmesh.ops.bisect_plane(b, geom=g, plane_co=(0, -.345, 1.398), plane_no=no, dist=1e-6)['geom_cut']
    e = [x for x in c if isinstance(x, bmesh.types.BMEdge) and max(v.co.y for v in x.verts) < CORNER]; bmesh.ops.split_edges(b, edges=e); bmesh.ops.triangulate(b, faces=b.faces[:]); y = b.verts.layers.float.new('lower'); inn = b.verts.layers.float.new('inner')
    for v in b.verts:
        m = [x.calc_center_median() for x in v.link_faces]; v[y] = float(len(m) > 0 and np.mean([q.z - LIP(q.y) for q in m]) < 0)
    # the inside of each lip runs in and back, so that no gap shows at the corner
    rim = [x for x in b.edges if x.is_boundary and max(v.co.y for v in x.verts) < CORNER + .004 and all(abs(v.co.z - LIP(v.co.y)) < .0015 for v in x.verts)]; print('lips', len(rim))
    for step, dz in ((.80, .010), (.45, .012)):
        g = bmesh.ops.extrude_edge_only(b, edges=rim)['geom']; vs = [v for v in g if isinstance(v, bmesh.types.BMVert)]; rim = [x for x in g if isinstance(x, bmesh.types.BMEdge)]
        for v in vs:
            low = np.mean([w[y] for x in v.link_edges for w in x.verts if w is not v]) > .5; v[y] = float(low); v[inn] = 1.; v.co.x *= step; v.co.y += .008; v.co.z += -dz if low else dz
    bmesh.ops.triangulate(b, faces=b.faces[:]); b.to_mesh(o.data); b.free(); a = np.empty(len(o.data.vertices), np.float32); o.data.attributes['lower'].data.foreach_get('value', a); return a
def kinds(o, k):
    """Which thing each spot of the texture belongs to: whole numbers, no blending, spread a little past the seams."""
    from PIL import ImageDraw; from scipy.ndimage import distance_transform_edt as near; I = Image.new('L', (TILE, TILE), 255); d = ImageDraw.Draw(I); uv = o.data.uv_layers[0].data
    for p, i in zip(o.data.polygons, k): d.polygon([(uv[l].uv[0] * TILE, (1 - uv[l].uv[1]) * TILE) for l in p.loop_indices], fill=int(i), outline=int(i))
    a = np.asarray(I); j = near(a == 255, return_distances=False, return_indices=True); return a[j[0], j[1]].astype(float)
def ball(at_, r, half=0, flip=False, n=28):
    b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=n, v_segments=n // 2, radius=1)
    if half: bmesh.ops.delete(b, geom=[v for v in b.verts if v.co.z * half < -.01], context='VERTS')
    me = bpy.data.meshes.new('ball'); b.to_mesh(me); b.free(); o = bpy.data.objects.new('ball', me); bpy.context.scene.collection.objects.link(o); q = pts(o) * V(*r); q[:, 0] *= 1 + np.clip((q[:, 1] + .066) / .11, 0, 1) * (.85 if half else .3); q[:, 2] += q[:, 1] * .43; put(o, q + V(*at_)); [setattr(p, 'use_smooth', True) for p in me.polygons]
    if flip: me.flip_normals()
    return o
def fangs(up):
    """Not a bull's teeth. He eats men."""
    r = np.random.default_rng(3 + up); co, F = [], []
    for sd in (-1, 1):
        for i, a in enumerate(np.linspace(.12, 1, 8)): x, y = sd * .030 * np.sin(min(a * 2.6, np.pi / 2)), -.338 + .085 * max(a - .3, 0) / .7 + .004 * (a < .3); h = (.021 if i != 2 else .036) * r.uniform(.8, 1.1); c = len(co); z = LIP(y) + up * .006; co += [(x + .0042 * np.cos(t), y + .0046 * np.sin(t), z) for t in np.arange(7) / 7 * 2 * np.pi] + [(x * .97, y + .002, z - up * h)]; F += [(c + k, c + (k + 1) % 7, c + 7) if up < 0 else (c + (k + 1) % 7, c + k, c + 7) for k in range(7)]
    return mesh('fangs', co, F)
def horn_of(o, side):
    """The horn whole, and the stub that stays when it goes."""
    p = pts(o); root = V(.105 * side, -.125, 1.625); go = unit(V(.09 * side, -.05, .10)); st = copy(o); at = root + go * .085; cut(st, at, go); b = bmesh.new(); b.from_mesh(st.data); rim = [e for e in b.edges if e.is_boundary and all((V(*v.co) - at) @ go > -.004 for v in e.verts)]; f = bmesh.ops.edgeloop_fill(b, edges=rim)['faces']; f = bmesh.ops.triangulate(b, faces=f)['faces']
    for _ in range(4): es = list({e for x in f if x.is_valid for e in x.edges}); bmesh.ops.subdivide_edges(b, edges=es, cuts=1, use_grid_fill=False); f = [x for x in b.faces if abs(x.normal.dot(go)) > .99 and all(abs((V(*v.co) - at) @ go) < .002 for v in x.verts)]; bmesh.ops.triangulate(b, faces=f); f = [x for x in b.faces if all(abs((V(*v.co) - at) @ go) < .002 for v in x.verts)]
    vs = {v for x in f for v in x.verts}
    q = np.array([v.co[:] for v in vs]); j = ragged(q * 1.2, 9) * .012 + ragged(q * 3, 10) * .004
    for v, d in zip(vs, j): v.co = V(*v.co) + go * (d - .004)
    b.to_mesh(st.data); b.free(); q = pts(st); h = (q - root) @ go; c = np.array([q[np.abs(h - x) < .012].mean(0) for x in h]); c -= ((c - q) @ go)[:, None] * go; put(st, c + (q - c) * .93); return o, st
def locks(body, n=1500, seed=4):
    """Hair that stands off the hide: down the ridge of the hump, between the horns, under the throat. Ribbons, each with a lock painted on it."""
    r = np.random.default_rng(seed); P, N = pts(body), normals(body); w = mane_at(P) * 1.; crown = np.exp(-((P[:, 0] / .07) ** 2 + ((P[:, 1] + .16) / .06) ** 2 + ((P[:, 2] - 1.70) / .04) ** 2)) * 1.4; throat = np.exp(-((P[:, 0] / .05) ** 2 + ((P[:, 1] + .20) / .10) ** 2 + ((P[:, 2] - 1.36) / .06) ** 2)) * (P[:, 1] < 0) * (P[:, 1] > -.20) * (P[:, 2] < 1.40); w = w + crown + throat; pick = r.choice(len(P), n, p=w / w.sum()); co, uv, F, root = [], [], [], []; m = 4
    for i in pick:
        p, nn = P[i], unit(N[i]); fall = V(0, .15, -1) if p[1] > -.05 else V(0, -.75, -.25) if p[2] > 1.6 else V(0, .1, -1); t = unit(fall - nn * (fall @ nn) + r.standard_normal(3) * .3); L = r.uniform(.045, .10) * (1.25 if throat[i] > .3 else 1); side = unit(np.cross(nn, t)); wd = r.uniform(.0045, .009); u0 = r.integers(8) / 8; q = p - nn * .003; d = unit(t + nn * r.uniform(.25, .7)); a = len(co)
        for j in range(m): v = j / (m - 1); co += [q - side * wd * (1 - .3 * v), q + side * wd * (1 - .3 * v)]; uv += [(u0 + .004, 1 - v * .97 - .015), (u0 + .121, 1 - v * .97 - .015)]; root += [i, i]; d = unit(d + t * .18 + V(0, 0, -.16)); q = q + d * L / (m - 1)
        F += [(a + 2 * j, a + 2 * j + 1, a + 2 * j + 3, a + 2 * j + 2) for j in range(m - 1)]
    return mesh('hair', co, F, uv), P[root]
def lock_tile(seed=8):
    r = np.random.default_rng(seed); y = np.linspace(0, 1, TILE)[:, None]; A = np.zeros((TILE, TILE), np.float32); K = np.zeros_like(A); xs = np.arange(TILE) / TILE * 8
    for c in range(8):
        for _ in range(30): x0, L, bend, g = r.uniform(.12, .88), r.uniform(.45, 1), r.normal(0, .10), r.uniform(.4, 1.3); mid = c + .5 + (x0 - .5) * (1 - .6 * y) + bend * y ** 2; w = .014 * np.clip(1 - (y / L) ** 3, 0, 1); a = np.clip((w - np.abs(xs[None] - mid)) / .005 + .5, 0, 1) * (y < L); K = np.where(a > .3, g, K); A = np.maximum(A, a)
    K = np.where(A > .01, K, 1); col = V(.045, .027, .018) * K[..., None] + V(.12, .068, .036) * (np.clip(K - .75, 0, 1) * y)[..., None]; n = np.dstack([np.full((TILE, TILE, 2), .5), np.ones((TILE, TILE))]).astype(np.float32); return np.dstack([np.clip(col, 0, 1), A]).astype(np.float32), np.full((TILE, TILE), .58, np.float32), np.zeros((TILE, TILE), np.float32), n
def make(src, out):
    bpy.ops.wm.read_factory_settings(use_empty=True); body, head_, hl, hr, belt, front, back = pieces(src, 0, 11, 17, 18, 6, 24, 22)
    if pts(hl)[:, 0].mean() < 0: hl, hr = hr, hl
    b = Body(); names = list(NAMES); parent = dict(PARENT); extra = {}; base = {k: v for k, v in J.items() if not k.endswith('3')}
    def bone(n, p, at): names.append(n); parent[n] = p; extra[n] = (p, tuple(at))
    bone('Jaw', 'Head', (0, -.13, 1.485)); [bone(s + f + '3', s + f + '2', J[s + f + '3']) for s in ('Left', 'Right') for f in FINGERS]
    for n, o in (('SkirtF', front), ('SkirtB', back)):
        p = pts(o); z0, z1 = p[:, 2].max(), p[:, 2].min()
        for i in range(3): z = z0 + (z1 - z0) * (.12 + i * .28); bone(f'{n}_{i}', 'Hips' if i == 0 else f'{n}_{i - 1}', (0, p[np.abs(p[:, 2] - z) < .02][:, 1].mean(), z))
    at = names.index; r_ = join([copy(body), copy(head_)], 'rough'); m = r_.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .0075; settle(r_); thin(r_, 12000); bm = bmesh.new(); bm.from_mesh(r_.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); bm.to_mesh(r_.data); bm.free(); heat(r_, armature(base)); bw = weights(r_, r_.data, names); bv = pts(r_); ok = bw.sum(1) > .01; print('unweighted', int((~ok).sum()), 'of', len(ok)); bv, bw = bv[ok], bw[ok]; r_.hide_render = True
    def flesh(P, k=8):
        w = nearest(bv, None, bw, P, k, .012); w = np.pad(w, ((0, 0), (0, len(names) - w.shape[1])))
        for s in ('Left', 'Right'):
            for f in FINGERS: a, z = V(*J[s + f + '2']), V(*J[s + f + '3']); t = np.clip(((P - z) @ unit(z - a)) / .014 + .5, 0, 1); i, j = at(s + f + '2'), at(s + f + '3'); w[:, j] = w[:, i] * t; w[:, i] *= 1 - t
        return w
    def skull(P, lower=None):
        """Bone, not flesh: nothing in the head bends, except at the neck and the jaw."""
        n = smooth01((-.10 - P[:, 1]) / .07 + .5) * smooth01((P[:, 2] - 1.42 + np.clip(-.24 - P[:, 1], 0, .1) * 1.2) / .07 + .5); w = flesh(P, 16) * (1 - n)[:, None]; w[:, at('Head')] += n; soft_ = .004 + np.clip((P[:, 1] - CORNER) / .13, 0, 1) * .10; j = smooth01((LIP(P[:, 1]) - P[:, 2]) / soft_ + .5); j = j if lower is None else np.where(P[:, 1] < CORNER + .012, lower, j); j = j * smooth01((-.13 - P[:, 1]) / .10) * smooth01((P[:, 2] - 1.29) / .05); w *= (1 - j)[:, None]; w[:, at('Jaw')] += j; return w
    def rigid(P, n): w = np.zeros((len(P), len(names)), np.float32); w[:, at(n)] = 1; return w
    W = []
    def part(o, tile, m, w, uv1=None): o.data.materials.clear(); b.add(o, tile); b.parts[-1].update(mesh=m, uv1=np.zeros((len(o.data.vertices), 2)) if uv1 is None else uv1); W.append(w)
    # meat under every wound
    raw = []
    for o, h in ((body, False), (head_, True)):
        P, N = pts(o), normals(o); w, d = gashes(P, h, 1.2); k = d > 0; c = copy(o); q, f = meat(P, N, d); put(c, q); only(c, lambda p: k); e = np.stack([w[k] / 16, d[k]], 1); tag(c, e); thin(c, min(size(c), 9000 if not h else 1500)); raw.append((c, h))
    hair, roots = locks(join([copy(body), copy(head_)], 'both'), int(os.environ.get('LOCKS', 4200)))
    fine = lambda p: np.clip(.45 + .55 * np.clip((np.abs(p[:, 0]) - .5) / .1, 0, 1) + .3 * (p[:, 2] > 1.2) - .3 * (p[:, 2] < .6), .1, 1)
    for hi, n, h in ((body, 46000, False), (head_, 16000, True)):
        lo = copy(hi); thin(lo, n, None if h else fine); lips = part_lips(lo) if h else None; unwrap(lo); maps = list(pelt(hi, lo, 3 + h * 40, h))
        if h: a = np.empty(len(lo.data.vertices), np.float32); lo.data.attributes['inner'].data.foreach_get('value', a); m = kinds(lo, [max(a[i] for i in q.vertices) > .5 for q in lo.data.polygons]) > .5; maps[0][m, :3] = V(.16, .022, .02); maps[1][m] = .3; maps[3][m] = V(.5, .5, 1)
        t = b.tile(*maps); p = pts(lo); w, d = gashes(p, h); part(lo, t, 'skin', skull(p, lips), np.stack([w / 16, d], 1)); hi.hide_render = True
    # horns, stubs, the lining of the mouth, belt and cloth on one tile, the meat on another
    (hl, sl), (hr, sr) = horn_of(hl, 1), horn_of(hr, -1); roof, floor_ = ball((0, -.258, LIP(-.258) + .001), (.034, .080, .022), 1, True), join([ball((0, -.258, LIP(-.258) - .001), (.034, .080, .020), -1, True), ball((0, -.283, LIP(-.283) - .007), (.017, .046, .006))], 'floor')
    obs = [(hl, 'hornL', 3000), (hr, 'hornR', 3000), (sl, 'stubL', 1600), (sr, 'stubR', 1600), (roof, 'skin', 600), (floor_, 'skin', 1100), (fangs(1), 'skin', 400), (fangs(-1), 'skin', 400), (belt, 'loin', 5000), (front, 'loin', 2600), (back, 'loin', 2600)]; hi = join([copy(o) for o, *_ in obs], 'prophigh'); [thin(o, min(n, size(o))) for o, _, n in obs]; cnt = np.cumsum([len(o.data.polygons) for o, *_ in obs]); low = join([o for o, *_ in obs], 'props'); unwrap(low); q = np.searchsorted(cnt, np.arange(cnt[-1]), 'right')
    n = bake_from(hi, low, TILE, 'NORMAL', .006); kk = bake_from(hi, low, TILE, 'EMIT', .006)[..., 0]; ao = bake_from(hi, low, TILE, 'AO', .02)[..., 0]; P = bake_from(hi, low, TILE, 'POS', .006) - 4; bpy.data.objects.remove(hi); K = kinds(low, q); a, c, fib = grain(P, 41, (.04, 1), (.012, .6)), grain(P, 42, (.004, 1), (.0016, .7)), grain(P * V(1, 1, .12), 43, (.003, 1), (.0012, .6)); kk = soft(kk, 3); kk = np.clip((kk - np.median(kk)) / max(kk.std(), 1e-6), -2, 2); hol = np.clip((1 - ao) * 1.3 + a * .15, 0, .95)[..., None]
    side = np.sign(P[..., 0:1]); along = np.clip(((P - np.concatenate([side * .105, side * 0 - .125, side * 0 + 1.625], -1)) * np.concatenate([side * .62, side * 0 - .5, side * 0 + .6], -1)).sum(-1) / .30, 0, 1)[..., None]; horn_ = (V(.30, .23, .15) * (1 - along) + V(.035, .028, .024) * along) * (1 + a[..., None] * .16 + fib[..., None] * .16) * (1 - hol * .6); pith = V(.38, .27, .18) * (1 + fib[..., None] * .3 + c[..., None] * .2); red = V(.13, .012, .012) * (1 + a[..., None] * .2); belt_ = V(.085, .045, .024) * (1 + a[..., None] * .25 + kk[..., None] * .22) * (1 - hol * .7); wool = V(.15, .055, .035) * (1 + a[..., None] * .18 + fib[..., None] * .18 + kk[..., None] * .1) * (1 - hol * .6); muck = np.clip((.55 - P[..., 2]) * 2.5 + a * .3, 0, .85)[..., None]; wool = wool * (1 - muck) + V(.05, .035, .026) * muck
    is_ = lambda *i: np.any([np.abs(K - x) < .5 for x in i], 0)[..., None]; broke = is_(2, 3) & (along > .22); ivory = V(.46, .37, .22) * (1 + a[..., None] * .2); col = np.select([broke, is_(0, 1, 2, 3), is_(4, 5), is_(6, 7), is_(8)], [pith, horn_, red, ivory, belt_], wool); r = np.select([broke[..., 0], is_(0, 1, 2, 3)[..., 0], is_(4, 5)[..., 0], is_(6, 7)[..., 0], is_(8)[..., 0]], [np.full(a.shape, .8), .36 + .25 * (1 - along[..., 0]) + c * .04, np.full(a.shape, .2), np.full(a.shape, .3), .6 - kk * .05], .92); t = b.tile(np.dstack([np.clip(col, 0, 1), np.ones((TILE, TILE))]).astype(np.float32), np.clip(r, .1, 1).astype(np.float32), np.zeros((TILE, TILE), np.float32), rough(n, c * .12 + fib * .22, .5)); rest = low
    def cloth(p, n):
        z = p[:, 2]; j = [extra[f'{n}_{i}'][1][2] for i in range(3)]; w = np.zeros((len(p), len(names)), np.float32); u = np.interp(-z, [-j[0] - .05, -j[0], -j[1], -j[2]], [0, 1, 2, 3]); ids = [at('Hips')] + [at(f'{n}_{i}') for i in range(3)]
        for i, k in enumerate(ids): w[:, k] += np.clip(1 - np.abs(u - i), 0, 1)
        return w
    for i, (_, m, _) in enumerate(obs):
        me, rest = split(rest, q == i) if i < len(obs) - 1 else (rest, None); q = q[q != i]; p = pts(me); part(me, t, m, rigid(p, 'Jaw' if i in (5, 7) else 'Head') if i < 8 else flesh(p, 48) if i == 8 else cloth(p, ('SkirtF', 'SkirtB')[i - 9]))
    cnt = np.cumsum([len(o.data.polygons) for o, _ in raw]); low = join([o for o, _ in raw], 'meat'); unwrap(low); hi = copy(low); P = bake_from(hi, low, TILE, 'POS', .002) - 4; ao = bake_from(hi, low, TILE, 'AO', .008)[..., 0]; bpy.data.objects.remove(hi); D = bake(low, tagged(low)[:, 1]); w_ = bake(low, tagged(low)[:, 0]) * 16; d_ = unit(FORE[1] - FORE[0]); ax = np.where(P[..., :1] > .4, d_, unit(V(.75, -.25, .6))); fq = P - ax * (P * ax).sum(-1, keepdims=True) * .93; f1, f2, a = grain(fq, 51, (.0035, 1), (.0016, .7)), grain(fq, 52, (.012, 1)), grain(P, 53, (.02, 1), (.006, .5))
    fat = np.clip(1 - D / .16, 0, 1)[..., None]; col = V(.30, .022, .018) * (1 + f1[..., None] * .22 + f2[..., None] * .22); col = col * (1 - fat * .7) + V(.50, .28, .13) * fat * .7; sin = np.clip(f1 * .6 - .75, 0, 1)[..., None]; col = col * (1 - sin * .5) + V(.6, .42, .36) * sin * .5; deepr = np.clip(D * 1.3 - .5 + a * .1, 0, 1)[..., None]; col = col * (1 - deepr * .7) + V(.055, .004, .005) * deepr * .7; bo = (np.clip((D - .62) / .06 + f2 * .3, 0, 1) * (np.abs(w_ - 1) < .4))[..., None]; col = col * (1 - bo) + V(.62, .50, .38) * (1 + f1[..., None] * .08) * bo; col = col * (.35 + .65 * ao[..., None]); nn = np.dstack([np.full((TILE, TILE, 2), .5), np.ones((TILE, TILE))]); t = b.tile(np.dstack([np.clip(col, 0, 1), np.ones((TILE, TILE))]).astype(np.float32), np.clip(.24 + a * .05 + fat[..., 0] * .15, .1, 1).astype(np.float32), np.zeros((TILE, TILE), np.float32), rough(nn, f1 * .5 + f2 * .7 + a * .2, .5)); q = np.arange(cnt[-1]) >= cnt[0]; A_, B_ = split(low, ~q); [part(o, t, 'flesh', skull(pts(o)), tagged(o)) for o in (A_, B_)]
    t = b.tile(*lock_tile()); part(hair, t, 'hair', skull(roots))
    write(out, b, base, W, names, parent, extra, {'who': 'minotaur', 'masked': ['hair']})
if __name__ == '__main__': make(sys.argv[1], sys.argv[2])
