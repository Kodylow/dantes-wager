"""python3 sets.py <name> <dir> <hawk arrays> <out.glb>
The armour Dante can choose (docs/WARRIOR.md, src/sim/warrior/sets.ts). Every set is a figure grown from our own two pictures of it. Here it is stood on the hawk's bones, so that his face, hood, cloak, gloves and every move fit it unchanged, and made ready as his body is in hawk.py.
dir holds <name>.npz (the grown figure), <name>-even.npz (unfacet.py), <name>-front.png and <name>-back.png, cut out. `hawk arrays` is what tools/cloth/arrays.mjs makes of body/hawk-bare2.glb: gloves, wreath and hose are taken from there.
KEPT=1 keeps the painted maps in /tmp, to try other weights without the wait. A new set is one more entry in WHO; its joints come from `grown.py look`."""
import os, sys, json
import numpy as np, bpy, bmesh
import hawk as H, grown as G, bodies as K, dante as A
from head import get
from scipy import ndimage as N
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from PIL import Image
from trophies import trophy
J, TILE, SIZE, ease = H.J, H.TILE, H.SIZE, H.ease
dye = lambda a, k: (a[:, 0] / (a[:, 1] + .02) > k) & (a[:, 0] > .02)
BODY = {'Hips': (0, .015, .95), 'Spine1': (0, .015, 1.01), 'Spine2': (0, .015, 1.10), 'Chest': (0, .015, 1.19), 'Neck1': (0, .035, 1.50), 'Neck2': (0, .025, 1.56), 'Head': (0, .01, 1.615), 'LeftShoulder': (.03, .03, 1.455)}
def man(arm, elbow, wrist, knuckle, knee, foot, toe, hip=(.10, .012, .90)): return {**BODY, 'LeftArm': arm, 'LeftForeArm': elbow, 'LeftHand': wrist, 'LeftMiddle1': knuckle, 'LeftLeg': hip, 'LeftShin': knee, 'LeftFoot': foot, 'LeftToeBase': toe}
lum = lambda a: a[:, :3] @ np.array([.3, .59, .11], np.float32); round_ = lambda v: np.hypot(v[:, 0], (v[:, 1] - .02) * .85); iron = lambda a: a[:, 3] > .4
bone = lambda v, a: (a[:, 0] > .16) & (a[:, 0] > a[:, 2] * 1.25) & (v[:, 2] > 1.62)
def cowl(v, a): return ~iron(a) & (((round_(v) < .155) & (v[:, 2] > 1.45)) | ((np.abs(v[:, 0]) < .105) & (v[:, 1] < -.02) & (v[:, 2] > 1.39)))   # a drawn hood that has the colour of what it lies on
WHO = {   # J: read off the ruler at 1.87 m. hood: which points above his breast are the drawn hood, which makes way for the real one; crown: what of it stays. hem: where the skirts end. belt: from where they hang. foot: from where up his own trousers are drawn for him; below it all is as it was grown. skirt: what is skirt, by its dye, where trousers show between.
    'strider': dict(over=('cloak', 'hood'), J=G.WHO['strider']['J'], hood=lambda v, a: dye(a, 1.45), hem=.60, foot=.56, belt=1.00, light=1.25),
    'ember': dict(over=('cloak', 'hood'), J=G.WHO['ember']['J'], hood=lambda v, a: dye(a, 1.7), hem=.40, foot=.44, belt=1.07, skirt=lambda v, a: dye(a, 1.9), dyed=(.075, .014, .014), light=1.1),
    'florentine': dict(over=('cloak', 'hood'), J=man((.205, .06, 1.43), (.375, .07, 1.15), (.50, -.03, .955), (.54, -.06, .87), (.155, .02, .48), (.21, .06, .12), (.27, -.07, .03)), hood=lambda v, a: dye(a, 1.6) & ~iron(a), hem=.77, foot=.74, belt=1.08, skirt=lambda v, a: a[:, 3] > .25, dyed=(.085, .018, .018), light=1.1),
    'hound': dict(over=(), J=man((.21, .06, 1.42), (.355, .08, 1.17), (.47, -.02, .915), (.505, -.04, .83), (.16, .0, .48), (.261, .045, .133), (.338, -.085, .03)), hood=cowl, hem=.62, foot=.55, belt=1.04, light=1.25),
    'messenger': dict(over=('hood',), J=man((.205, .04, 1.44), (.325, .032, 1.215), (.505, .0, 1.01), (.565, -.03, .93), (.17, .016, .49), (.256, .07, .12), (.327, -.048, .03)), hood=lambda v, a: (lum(a) > .16) & ~iron(a) & (v[:, 2] > 1.43), hem=.40, foot=.44, belt=1.08, skirt=lambda v, a: ~iron(a) & (lum(a) > .05), dyed=(.27, .25, .225), light=1.0),
    'labyrinth': dict(over=('cloak',), tall=1.075, J=man((.215, .04, 1.43), (.335, .06, 1.225), (.52, .0, 1.045), (.585, -.035, .93), (.16, .005, .53), (.234, .042, .13), (.303, -.097, .03)), helm=True, hood=lambda v, a: False, hem=.68, foot=.64, belt=1.04, light=1.15),
    'weaver': dict(over=('hood',), J=man((.20, .06, 1.44), (.335, .08, 1.205), (.47, .01, 1.03), (.54, -.03, .905), (.175, .016, .50), (.223, .076, .12), (.289, -.054, .03)), hood=cowl, hem=.36, foot=.44, belt=1.09, skirt=lambda v, a: a[:, :3].max(1) > .055, dyed=(.020, .050, .030), light=1.15),
    'claws': dict(over=('cloak', 'hood'), tall=1.045, J=man((.205, .045, 1.45), (.32, .06, 1.235), (.495, -.035, 1.04), (.56, -.08, .925), (.168, .017, .50), (.241, .041, .13), (.311, -.094, .03)), hood=cowl, crown=bone, hem=.62, foot=.56, belt=1.08, skirt=lambda v, a: ~dye(a, 2.2), dyed=(.12, .022, .020), light=1.2),
    'tower': dict(over=('hood',), J=man((.205, .05, 1.44), (.355, .08, 1.22), (.535, -.03, 1.0), (.565, -.03, .905), (.14, .044, .49), (.21, .081, .12), (.287, -.065, .03)), hood=lambda v, a: ((a[:, 2] > a[:, 0] * 1.25) & ~iron(a)) | cowl(v, a), hem=.70, foot=.66, belt=1.06, light=1.2),
    'stars': dict(over=('cloak', 'hood'), J=man((.20, .02, 1.43), (.325, .04, 1.18), (.495, -.06, .935), (.536, -.078, .855), (.16, -.02, .515), (.20, .02, .13), (.269, -.12, .03)), hood=cowl, hem=.70, foot=.66, belt=1.02, light=1.15),
}
def neutral(col, coat, metal, was=A.neutral):
    """Steel has no colour of its own, but bronze, enamel and gilding have."""
    out, brass = was(col, coat, metal); hi, lo = coat.max(-1), coat.min(-1); k = ease((hi - lo) / (hi + .02), .16, .32)[..., None]; return (out * (1 - k) + col * k).astype(np.float32), brass
A.neutral = neutral
def pieces(v, f, a, least):
    n = len(v); e = np.r_[f[:, :2], f[:, 1:]]; c = connected_components(coo_matrix((np.ones(len(e)), e.T), (n, n)), directed=False)[1]; return H.kept(v, f, a, np.bincount(c)[c] > least)
def stood(v, f, Js):
    """How to take any point of the drawn figure to where it lies on his own bones. Each limb is turned and stretched as one, and they pass into each other as the skin of a man does."""
    small = H.mesh(v, f, np.zeros((len(v), 6), np.float32), 'small'); shell = G.sealed(small, .012, .012); bpy.data.objects.remove(small); full = dict(J)
    for s in ('Left', 'Right'):
        for q in K.FINGERS if hasattr(K, 'FINGERS') else ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky'):
            for i in '12': Js.setdefault(s + q + i, tuple(np.array(Js[s + 'Middle1']) + (.0, .0, -.03 * (i == '2')))); full.setdefault(s + q + i, tuple(np.array(full[s + 'Middle1']) + (.0, .0, -.03 * (i == '2'))))
    rig = K.armature(Js); names = list(K.NAMES)
    for fine in (.014, .017, .02, .025, .03):   # the bones do not always take: a coarser shell then
        q = shell.copy(); q.data = shell.data.copy(); bpy.context.scene.collection.objects.link(q); m = q.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = fine; K.settle(q); q.vertex_groups.clear(); K.heat(q, rig); W = K.weights(q, q.data, names)
        if (W.sum(1) > .01).mean() > .9: break
        bpy.data.objects.remove(q)
    bpy.data.objects.remove(shell); shell = q; p = get(shell.data.vertices, 'co'); ok = W.sum(1) > .01; print('stood: unweighted', int((~ok).sum()), 'of', len(ok)); tree = cKDTree(p[ok]); W = W[ok] / W[ok].sum(1, keepdims=True); bpy.data.objects.remove(shell); bpy.data.objects.remove(rig)
    M = {}; kid = {'Arm': 'ForeArm', 'ForeArm': 'Hand', 'Hand': 'Middle1', 'Leg': 'Shin', 'Shin': 'Foot'}
    from canon import turn
    for n in names:
        if n == 'Root': M[n] = np.eye(3), np.zeros(3), np.zeros(3); continue
        s = next((s for s in ('Left', 'Right') if n.startswith(s)), ''); k = n[len(s):]; a, b = np.array(Js[n]), np.array(full[n]); k = 'Hand' if k[:-1] in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky') else k; m = s + k
        if k == 'ToeBase' or k == 'Foot': d, e = (np.array(q[s + 'ToeBase']) - q[s + 'Foot'] for q in (Js, full)); d[2] = e[2] = 0; R = turn(d, e)
        elif k in kid: d, e = (np.array(q[s + kid[k]]) - np.array(q[m]) for q in (Js, full)); u = d / np.linalg.norm(d); R = turn(d, e) @ (np.eye(3) + np.outer(u, u) * ((np.linalg.norm(e) / np.linalg.norm(d) if k != 'Hand' else 1) - 1))
        else: R = np.eye(3)
        if m != n: a, b = np.array(Js[m]), np.array(full[m])
        M[n] = R, a, b
    def go(q):
        out = np.empty(q.shape, np.float32)
        for m in np.array_split(np.arange(len(q)), max(1, len(q) // 200000)):
            d, i = tree.query(q[m], 24, workers=-1); w = 1 / (d + .02) ** 2; w = (W[i] * (w / w.sum(1, keepdims=True))[..., None]).sum(1); x = q[m].astype(np.float64); out[m] = sum(w[:, [j]] * ((x - M[n][1]) @ M[n][0].T + M[n][2]) for j, n in enumerate(names) if w[:, j].any())
        return out
    return go
def unhooded(v, f, a, hood, crown=None, helm=False):
    """Without the drawn hood and the dark head in it. Where cloth was cut away no rags are left hanging."""
    h = np.array(J['Head']); keep = np.zeros(len(v), bool)
    if helm: e = (v - (h + [0, -.035, .06])) / [.092, .125, .17]; off = ((e ** 2).sum(1) < 1) & (lum(a) < .035); r = np.linalg.norm(v - (h + [0, .0, .07]), axis=1); off |= (r < .105) & (v[:, 2] > 1.50)
    else: off = (hood(v, a) & (v[:, 2] > 1.36) & (np.abs(v[:, 0]) < .20)) | ((v[:, 2] > 1.53) & (np.abs(v[:, 0]) < .175)) | ((np.hypot(v[:, 0], v[:, 1] - h[1] - .02) < .075) & (v[:, 2] > 1.44))
    keep = crown(v, a) & off if crown else np.zeros(len(v), bool); off &= ~keep
    e = np.r_[f[:, :2], f[:, 1:]]; g = e[off[e[:, 0]] != off[e[:, 1]]]; rim = v[np.unique(np.where(off[g[:, 0]], g[:, 1], g[:, 0]))]; v, f, a = H.kept(v, f, np.c_[a, keep], ~off); a, keep = a[:, :-1], a[:, -1] > .5; r = .012; firm = cKDTree(rim).query(v, workers=-1, distance_upper_bound=.05)[0] > r
    firm |= keep
    on = cKDTree(v[firm]).query(v, workers=-1, distance_upper_bound=.05)[0] < r * 1.05; return pieces(*H.kept(v, f, a, on), 3000)
def beneath(v, cloth, name):
    """Neck, shoulders and back drawn in under the cloth that is hung on every one of them: it was cut on the hawk, and these armours are thicker."""
    x = K.g2(np.load(cloth)['x'].astype(np.float64)); x = x[:int(len(x) * (.42 if name == 'hood' else .60))]; x = x[::3, ::3] if len(x) > 60 else x; m = np.cross(np.gradient(x, axis=1), np.gradient(x, axis=0)); m /= np.linalg.norm(m, axis=-1, keepdims=True) + 1e-9; out = x - [0, .02, 1.25]; m *= np.sign((m * out).sum(-1, keepdims=True).mean()); q, m = x.reshape(-1, 3), m.reshape(-1, 3)
    on = np.flatnonzero((np.abs(v[:, 0]) < .24) & (v[:, 2] > .98) & (v[:, 2] < 1.56) & ((v[:, 1] > .03) | (name == 'hood'))); d, i = cKDTree(q).query(v[on], 8, workers=-1); w = 1 / (d + .004); w /= w.sum(1, keepdims=True); at, n = (q[i] * w[..., None]).sum(1), (m[i] * w[..., None]).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; e = v[on] - at; gap = (e * n).sum(1); side = np.linalg.norm(e - gap[:, None] * n, axis=1)
    k = np.clip(gap + (.016 if name == 'hood' else .016 + .018 * ease(v[on, 2], 1.12, 1.24) + .040 * ease(v[on, 2], 1.16, 1.24) * ease(v[on, 2], 1.43, 1.38)), 0, .12) * ease(side, .045, .015) * ease(np.abs(v[on, 0]), .235, .185); v = v.copy(); v[on] -= (n * k[:, None]).astype(np.float32); print('beneath', name, 'drawn in', int((k > .001).sum()), 'by at most', k.max().round(3)); return v
def objects(low, face):
    """The thin body as one object for each kind of face, with the normals it had as a whole."""
    me = low.data; v, n = get(me.vertices, 'co'), get(me.vertices, 'normal'); f = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', f); f = f.reshape(-1, 3); out = []
    for k in range(face.max() + 1):
        g = f[face == k]; used = np.zeros(len(v), bool); used[g] = True; m = bpy.data.meshes.new(f'part{k}'); m.from_pydata(v[used].tolist(), [], (np.cumsum(used) - 1)[g].tolist()); m.polygons.foreach_set('use_smooth', np.ones(len(g), bool)); o = bpy.data.objects.new(m.name, m); bpy.context.scene.collection.objects.link(o); m['n'] = k; out.append((o, n[used]))
    return out
def joined(obs):
    vs, fs = [], []; at = 0; own = []
    for i, o in enumerate(obs): v = get(o.data.vertices, 'co'); f = np.empty(len(o.data.loops), np.int32); o.data.loops.foreach_get('vertex_index', f); vs.append(v); fs.append(f.reshape(-1, 3) + at); at += len(v); own.append(np.full(len(v), i))
    m = bpy.data.meshes.new('low'); m.from_pydata(np.concatenate(vs).tolist(), [], np.concatenate(fs).tolist()); m.polygons.foreach_set('use_smooth', np.ones(len(m.polygons), bool)); o = bpy.data.objects.new('low', m); bpy.context.scene.collection.objects.link(o); [bpy.data.objects.remove(q) for q in obs]; return o, np.concatenate(own)
def armed(Js, at):
    """His arms stay as the figure held them, clear of his sides, at the hawk's own lengths. Gives the way from the hawk's pose to this one, for his gloves."""
    g2 = K.g2; from canon import straighten; old = {**J, **fingers(at)}; full = {k: g2(np.array(p, float)) for k, p in old.items()}; full['Root'] = np.zeros(3); A0, T0 = straighten(full); new = {k: np.array(p, float) for k, p in old.items()}
    for s in ('Left', 'Right'):
        for p, q in (('Arm', 'ForeArm'), ('ForeArm', 'Hand'), ('Hand', 'Middle1')): d = np.array(Js[s + q]) - Js[s + p]; new[s + q] = new[s + p] + d / np.linalg.norm(d) * np.linalg.norm(np.array(old[s + q]) - old[s + p])
    now = {k: g2(p) for k, p in new.items()}; now['Root'] = np.zeros(3); A1, T1 = straighten(now)
    for s in ('Left', 'Right'):
        h = s + 'Hand'
        for n in old:
            if n[-1] in '12' and n.startswith(s): new[n] = g2(A1[h].T @ (T0[n] - T0[h]) + now[h])
    now = {k: g2(np.array(p)) for k, p in new.items()}; now['Root'] = np.zeros(3); A1, T1 = straighten(now); J.update({k: tuple(map(float, p)) for k, p in new.items()})
    twin = {**{s + 'ArmTwist': s + 'Arm' for s in ('Left', 'Right')}, **{s + 'ForeTwist': s + 'ForeArm' for s in ('Left', 'Right')}}
    def carry(p, jo, we, joints, turn=False):
        out = np.zeros_like(p, dtype=np.float64)
        for i, n in enumerate(joints):
            w = (we * (jo == i)).sum(1); m = w > 0; n = twin.get(n, n)
            if not m.any(): continue
            if n not in A0: out[m] += w[m, None] * p[m]; continue
            x = p[m] @ A0[n].T; out[m] += w[m, None] * ((x @ A1[n]) if turn else ((x - full[n] @ A0[n].T + T0[n] - T1[n]) @ A1[n] + now[n]))
        return out
    return carry
def borrowed(b, at, carry, wreath=True, more=None):
    """Gloves, their plates, the wreath and the hose, just as the hawk wears them, with their weights and their square of the picture."""
    s = json.load(open(at + '.skin.json')); r = lambda n, k: np.fromfile(f'{at}.{n}.f32', np.float32).reshape(-1, k); hip = next(j for j in s['joints'] if j['name'] == 'Hips'); inv = np.array(hip['inv']).reshape(4, 4).T; g2 = K.g2; p = r('POSITION', 3) @ inv[:3, :3].T + inv[:3, 3] + g2(np.array(J['Hips'], float)); n = r('NORMAL', 3); uv = r('TEXCOORD_0', 2); jo, we = r('JOINTS_0', 4).astype(int), r('WEIGHTS_0', 4); f = np.fromfile(at + '.idx.u32', np.uint32).reshape(-1, 3).astype(int); c = uv[f].mean(1); f = f[(c > .5).all(1)]; f = f[(p[f][..., 1].min(1) > 1.1) | (np.abs(p[f][..., 0]).min(1) > .30)]; f = f if wreath else f[p[f][..., 1].min(1) < 1.6]; used = np.unique(f); new = np.zeros(len(p), int); new[used] = np.arange(len(used)); f = new[f]; p, n, uv, jo, we = (q[used] for q in (p, n, uv, jo, we)); we = we / we.sum(1, keepdims=True); joints = [j['name'] for j in s['joints']]; p = carry(p, jo, we, joints); n = carry(n, jo, we, joints, True)
    me = bpy.data.meshes.new('kit'); me.from_pydata(g2(p).tolist(), [], f.tolist()); l = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', l); t = uv[l] * 2 - 1; t[:, 1] = 1 - t[:, 1]; me.uv_layers.new(name='UVMap').data.foreach_set('uv', t.astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.normals_split_custom_set_from_vertices(g2(n).tolist()); o = bpy.data.objects.new('kit', me); bpy.context.scene.collection.objects.link(o)
    im = [np.asarray(Image.open(f'{at}-tex{i}.webp').convert('RGBA' if i == 0 else 'RGB').crop((2048, 2048, 4096, 4096)).resize((TILE, TILE), Image.LANCZOS), np.float32) / 255 for i in range(3)]; orm = next(i for i in (1, 2) if im[i][..., 2].mean() < .8); nm = im[3 - orm]; base = im[0].copy()
    for q, dark in ((base, (.05, .034, .026, 1)),): q[:, :TILE // 2] = dark   # the hawk's old cloak lay here
    ro, mt = im[orm][..., 1].copy(), im[orm][..., 2].copy(); nm = nm.copy()
    if more: c, *q = more[1]; base[:, :TILE // 2, :3] = c; ro[:, :TILE // 2], mt[:, :TILE // 2], nm[:, :TILE // 2] = q
    t = b.tile(base, ro, mt, nm); b.add(o, t, tag='kit'); b.signs.append(np.zeros((TILE, TILE), np.float32))
    def weigh(p, names):
        W = np.zeros((len(p), len(names)), np.float32)
        for k in range(4): np.add.at(W, (np.arange(len(p)), [names.index(joints[i]) for i in jo[:, k]]), we[:, k])
        return W
    b.parts[-1]['weigh'] = weigh
    if more: b.add(more[0], t, tag='trophy'); b.parts[-1]['weigh'] = more[2]
    ex = {j['name']: (j['parent'], tuple(g2(np.array(j['world'][12:15])))) for j in s['joints'] if j['name'].startswith('Cape')}; return ex
def fingers(at):
    s = json.load(open(at + '.skin.json')); inv = {j['name']: np.array(j['inv']).reshape(4, 4).T for j in s['joints']}; h = inv['Hips']; place = lambda n: h[:3, :3] @ np.linalg.inv(inv[n])[:3, 3] + h[:3, 3] + K.g2(np.array(J['Hips'], float)); return {n: tuple(K.g2(place(n))) for n in inv if n[-1] in '12' and n.startswith(('Left', 'Right'))}
def hung(b, v, hem, n=10, belt=.945):
    """The bones that carry the skirts, set in the cloth itself."""
    c = np.array([0, J['Hips'][1]]); a = np.arctan2(v[:, 0], -(v[:, 1] - c[1])); r = np.hypot(v[:, 0], v[:, 1] - c[1]); zs = np.linspace(belt - .03, hem, 4); at = {}; joints = {}
    for e in range(n):
        th = (e + .5) / n * 2 * np.pi - np.pi
        for g in range(3):
            near = (np.abs((a - th + np.pi) % (2 * np.pi) - np.pi) < .35) & (np.abs(v[:, 2] - zs[g]) < .05); R = float(np.median(r[near])) if near.sum() > 20 else at.get((e, g - 1), .19); at[e, g] = R; joints[f'Skirt{e}_{g}'] = ('Hips' if g == 0 else f'Skirt{e}_{g - 1}', (np.sin(th) * R, c[1] - np.cos(th) * R, float(zs[g])))
    def hang(p, names):
        a = np.arctan2(p[:, 0], -(p[:, 1] - c[1])); u = ((a + np.pi) / (2 * np.pi) * n - .5) % n; on = np.clip((belt - .01 - p[:, 2]) / .05, 0, 1); q = np.clip((belt - .03 - p[:, 2]) / (belt - .03 - hem) * 3 - .5, 0, 2); W = np.zeros((len(p), len(names)), np.float32); W[:, names.index('Hips')] = 1 - on
        for e in range(n):
            d = np.abs(u - e); d = np.minimum(d, n - d)
            for g in range(3): W[:, names.index(f'Skirt{e}_{g}')] += on * np.clip(1 - d, 0, 1) * np.clip(1 - np.abs(q - g), 0, 1)
        return W
    return joints, hang
def build(name, at, kit, out):
    w = WHO[name]; bpy.ops.wm.read_factory_settings(use_empty=True); P = lambda q: f'{at}/{name}{q}'; Js = K.sides({k: tuple(SIZE * x for x in p) for k, p in w['J'].items()})
    carry = armed(Js, kit); v, f, a = H.figure(P('.npz')); lo, hi = v.min(0), v.max(0); k = H.TALL * w.get('tall', 1) / (hi[2] - lo[2]); mid = v[np.abs(v[:, 2] - lo[2] - (hi[2] - lo[2]) * .42) < .01]; mid = mid[np.abs(mid[:, 0] - np.median(mid[:, 0])) < .16]; mid = np.array([(mid[:, 0].min() + mid[:, 0].max()) / 2, (mid[:, 1].min() + mid[:, 1].max()) / 2, lo[2]]); v = ((v - mid) * k).astype(np.float32); raw_v, raw_a = v.copy(), a[:, :3].copy()
    go = stood(v[::1], f, Js); pose = lambda p: H.slim(go(p)).astype(np.float32); v = pose(v); print('posed', v.min(0).round(3), v.max(0).round(3), flush=True); whole = G.sealed(H.mesh(v, f, a, 'full'), .0045, .009); bpy.data.objects.remove(bpy.data.objects['full'])
    back = cKDTree(v); shift = raw_v - v; H.unslim = lambda p: (lambda q: (lambda d, i: (q + (shift[i] * (1 / (d + .001))[..., None]).sum(1) / (1 / (d + .001)).sum(1)[:, None]).reshape(p.shape))(*back.query(q, 6, workers=-1)))(np.asarray(p, np.float32).reshape(-1, 3)).astype(np.float32); views = lambda: [H.View(P('-front.png'), raw_v, raw_a), H.View(P('-back.png'), raw_v, raw_a, True)]
    v, f, a = unhooded(v, f, a, w['hood'], w.get('crown'), w.get('helm')); foot = w.get('foot', .50); long_ = np.zeros(len(v), bool)
    if w.get('helm'): red = dye(a, 1.6) & (v[:, 2] > 1.46) & (v[:, 2] < 1.62) & (np.hypot(v[:, 0], v[:, 1] - .02) < .17); v[red, :2] = np.array([0, .015]) + (v[red, :2] - [0, .015]) * .70   # his scarf lies on his neck
    for c in w.get('over', ()): v = beneath(v, f'{os.path.dirname(kit)}/{c}-3.npz', c)
    was = v.copy(); axes = [H.limb(v, np.array(J[s + p]), np.array(J[s + q])) for s in ('Left', 'Right') for p, q in (('Leg', 'Shin'), ('Shin', 'Foot'))]; far = np.min([np.linalg.norm(v - x, axis=1) for x in axes], 0); dyed = w['skirt'](v, a) if 'skirt' in w else np.ones(len(v), bool)
    if w['hem'] < .5: long_ = dyed & (v[:, 2] < foot + .02) & (v[:, 2] > w['hem'] - .16) & (far > .085)
    if w['hem'] < .5: long_ |= (v[:, 2] < foot) & (v[:, 2] > .17) & (far > .10)
    plate = iron(a) & (v[:, 2] > foot - .02) & (v[:, 2] < .64) & (far < .135) & (~dyed if 'skirt' in w and w['hem'] < .5 else w['hem'] > .5); knee = pieces(*H.kept(v, f, a, plate), 1500)
    v2, f2, a2 = H.trousered(*H.kept(v, f, a, ~long_), foot=foot, own=foot + .03); near = cKDTree(v2).query(was, workers=-1, distance_upper_bound=.02)[0]; drawn = cKDTree(was).query(v2, workers=-1, distance_upper_bound=.01)[0] > 1e-5; tube = v2[drawn]; gone = (near > 1e-5) & ~plate; gone &= ~((cKDTree(tube).query(was, workers=-1, distance_upper_bound=.02)[0] < .016) & ~dyed & (was[:, 2] < .88))
    hip = np.array([0, J['Hips'][1]]); shy = np.clip((v2[:, 2] - foot - .03) / .06, 0, 1) * np.clip((.945 - v2[:, 2]) / .03, 0, 1) * drawn; v2[:, :2] -= (v2[:, :2] - np.where(v2[:, 2:] > .82, hip, H.limb(v2, *(np.array(J['LeftLeg']) * [0, 1, 1], np.array(J['LeftShin']) * [0, 1, 1]))[:, :2] + np.c_[np.sign(v2[:, 0]) * .125, v2[:, 0] * 0])) * (.10 * shy)[:, None]
    if len(knee[0]): f2 = np.concatenate([f2, knee[1] + len(v2)]); a2 = np.concatenate([a2, knee[2]]); v2 = np.concatenate([v2, knee[0]]).astype(np.float32)
    top = w['belt'] * SIZE; belt = (np.abs(was[:, 0]) < .30) & (was[:, 2] > .85) & (was[:, 2] < top); d = was[:, :2] - hip; r = np.hypot(*d.T); cell = np.clip(((np.arctan2(*d.T) / np.pi + 1) * 48).astype(int), 0, 95) * 200 + np.clip((was[:, 2] / .015).astype(int), 0, 199); most = np.zeros(96 * 200); on = gone | belt; np.maximum.at(most, cell[on], r[on]); most = N.maximum_filter(most.reshape(96, 200), (3, 3), mode=('wrap', 'nearest')).ravel(); on &= r > most[cell] - .045   # what lies deeper is hose and lining
    under = (np.abs(v2[:, 0]) < .30) * ease(v2[:, 2], .84, .87) * ease(v2[:, 2], top, top - .025); v2[:, :2] -= (v2[:, :2] - hip) * (.080 * under)[:, None]   # his hips under the skirts, or they show through
    on |= long_; cloth = pieces(*H.kept(was, f, a, on), 6000); lift = np.clip((cloth[0][:, 2] - .80) / .05, 0, 1)[:, None]; cloth[0][:, :2] += (cloth[0][:, :2] - hip) * .018 * lift; print('skirts', len(cloth[0]), flush=True)
    grew = H.mesh(np.concatenate([v2, cloth[0]]), np.concatenate([f2, cloth[1] + len(v2)]), np.concatenate([a2, cloth[2]]), 'grew'); legs = H.mesh(v2, f2, a2, 'legs'); skirt = H.mesh(*cloth, 'skirt'); del was
    high = []; low = []
    for o, cell, slit, tris in ((legs, .0024, .006, w.get('tris', 74000)), (skirt, .0024, .004, 13000)):
        h = G.sealed(o, cell, slit, .02); G.dressed(h, o, cell); G.ironed(h); high.append(h); q = G.thinned(o, .0036, tris, .46 if o is legs else 0, .02); H.patched(q); low.append(q); bpy.data.objects.remove(o)
    bpy.data.objects.remove(grew); high, _ = joined_fine(high)
    # his grown hands go; the gloves come out from under the bracers
    import mathutils; bm = bmesh.new(); bm.from_mesh(low[0].data)
    for s, sg in (('Left', 1), ('Right', -1)):
        h, e = np.array(J[s + 'Hand']), np.array(J[s + 'ForeArm']); d = (h - e) / np.linalg.norm(h - e); far = lambda c: c.x * sg > .28 and c.z > .6; bmesh.ops.bisect_plane(bm, geom=[g for g in list(bm.verts) + list(bm.edges) + list(bm.faces) if far(g.co if isinstance(g, bmesh.types.BMVert) else g.verts[0].co)], plane_co=mathutils.Vector(h + d * .004), plane_no=mathutils.Vector(d), clear_outer=True)
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(low[0].data); bm.free(); body, own = joined(low); fv = get(body.data.vertices, 'co'); fi = np.empty(len(body.data.loops), np.int32); body.data.loops.foreach_get('vertex_index', fi); fi = fi.reshape(-1, 3); c = fv[fi].mean(1); face = np.where(own[fi[:, 0]] == 1, 1, np.where((c[:, 2] < 1.02) | ((np.abs(c[:, 0]) > .20) & (c[:, 2] < 1.27)), 0, 2)); parts = objects(body, face); bpy.data.objects.remove(body)
    b = K.Body(); b.signs = []; lower, own = joined([parts[0][0], parts[1][0]]); upper = parts[2][0]; hv = get(high.data.vertices, 'co'); fe = get(high.data.attributes['feel'].data, 'color', 4)
    for o, tag, n in ((lower, 'hide', np.concatenate([parts[0][1], parts[1][1]])), (upper, 'bust', parts[2][1])):
        G.charted(o); m, got = H.painted(tag, high, o, views, cache=f'/tmp/set-{name}-{tag}.npz' if os.environ.get('KEPT') else None, even=lambda: H.evened(high, P('-even.npz'), lambda p: pose(((p - mid) * k).astype(np.float32)))); Q = got['P']
        if tag == 'hide':   # his trousers are one dark cloth from knee to belt, taken from what shows of them below the hem
            z = Q[..., 2]; mine = (np.abs(Q[..., 0]) < .32) & (m[2] < .3); seen = mine & (z > foot - .05) & (z < foot); cloth_ = w.get('dyed', np.median(m[0][seen], 0)); on = legmask(o, own) * ease(z, foot, foot + .035) * ease(z, .905, .897); d = np.asarray(cloth_) * .8 * (1 + .30 * K.cloud(35, (40, 1), (12, .8), (3, .4)))[..., None]; print('trousers', np.round(cloth_, 3)); m[0] = (m[0] * (1 - on[..., None]) + d * on[..., None]).astype(np.float32); m[1] = m[1] * (1 - on) + .86 * on; m[2] = m[2] * (1 - on)
        else:
            if w.get('helm'): crest = (Q[..., 2] > 1.66) & (m[0][..., 0] > 1.5 * m[0][..., 1:].max(-1)); m[0][crest] *= np.array([.42, .16, .14], np.float32); m[1][crest] = .9
            # brass on his breast is the sign that warms with his anger
            x, y, z = np.moveaxis(Q, -1, 0); gold = np.clip((m[0][..., 0] / (m[0][..., 2] + .02) - 1.6) / .5, 0, 1) * (m[2] > .4) * (np.abs(x) < .13) * (z > 1.20) * (z < 1.44) * (y < 0); m[4] = gold.astype(np.float32)
        H.bed(b, o, m, got['ao'], tag, w.get('light', 1.2)); o.data.normals_split_custom_set_from_vertices(n.tolist())
    b.tile(np.zeros((TILE, TILE, 4), np.float32) + (.05, .034, .026, 1), np.ones((TILE, TILE), np.float32), np.zeros((TILE, TILE), np.float32), np.zeros((TILE, TILE, 3), np.float32) + (.5, .5, 1)); b.signs.append(np.zeros((TILE, TILE), np.float32)); capes = borrowed(b, kit, carry, not w.get('helm') and 'crown' not in w, trophy(name, f'{at}/pieces')); lv = get(lower.data.vertices, 'co'); joints, hang = hung(b, lv[own == 1], w['hem']); b.parts[0]['joints'] = joints; H.flesh(b); b.parts[0]['joints'].update(capes); b.sign = b.signs
    steel = hv[::4], fe[::4, 0]; mend0 = G.mended(J, steel, None); bpy.data.objects.remove(high); edges = {len(o.data.vertices): get(o.data.edges, 'vertices', 2).astype(int) for o in (lower, upper)}; every = np.concatenate([lv, get(upper.data.vertices, 'co')])
    def laid(p, W, names):
        """Above their bones the skirts go with the body they lie on, and with a leg only as far as it lies on the thigh."""
        W = W.copy(); I = names.index
        for n in [n for n in names if any(y in n for y in ('Leg', 'Shin', 'Foot', 'Toe', 'Knee', 'Arm', 'Hand'))]: W[:, I('Hips')] += W[:, I(n)]; W[:, I(n)] = 0
        W[:, [i for i, n in enumerate(names) if n.startswith('Skirt')]] = 0; W /= np.maximum(W.sum(1, keepdims=True), 1e-6); h = hang(p, names); still = h[:, I('Hips')].copy(); h[:, I('Hips')] = 0; W = h + W * still[:, None]; t = (.52 + .30 * ease(p[:, 1], .02, -.06)) * ease(p[:, 2], .93, .72); l = ease(p[:, 0], -.07, .07); W *= (1 - t)[:, None]; W[:, I('LeftLeg')] += t * l; W[:, I('RightLeg')] += t * (1 - l); return W   # cloth lies on a thigh that lifts, or the knee comes through it
    def mend(p, W, names):
        """Collar and breast are one harness and go with the chest. Shoulder plates ride on the arm. Cloth turns round an elbow and does not come to a point there."""
        if len(p) not in edges: return W
        W = mend0(p, W, names); I = names.index; arms = [n for n in names if n.startswith(('Left', 'Right')) and not any(y in n for y in ('Leg', 'Shin', 'Foot', 'Toe', 'Shoulder'))]
        for s, k in (('Left', 1), ('Right', -1)):
            a, e, h = (np.array(J[s + x]) for x in ('Arm', 'ForeArm', 'Hand')); off = np.min([np.linalg.norm(p - H.limb(p, q, r), axis=1) for q, r in ((a, e), (e, h))], 0); far = np.clip((off - .115) / .03, 0, 1) * (p[:, 2] < a[2] - .10) * ease(p[:, 0] * k, .26, .21)
            for n in [n for n in arms if n.startswith(s)]: W[:, I('Chest' if n == s + 'Arm' else 'Hips')] += W[:, I(n)] * far; W[:, I(n)] *= 1 - far
            u, d = (e - a) / np.linalg.norm(e - a), (h - e) / np.linalg.norm(h - e); m = u + d; x = p * [k, 1, 1]; along = (x - e * [k, 1, 1]) @ (m * [k, 1, 1] / np.linalg.norm(m)); both = W[:, I(s + 'Arm')] + W[:, I(s + 'ForeArm')]; soft = (both > .5) & (W[:, I(s + 'ForeArm')] < .995) & (np.abs(along) < .13); t = ease(along, -.085, .075); W[soft, I(s + 'Arm')] = (both * (1 - t))[soft]; W[soft, I(s + 'ForeArm')] = (both * t)[soft]
            q = x[:, 0]; edge = np.interp(p[:, 2], (1.26, 1.34, 1.44), (.178, .180, .165)); out = ease(q, edge - .012, edge + .030) * ease(p[:, 2], e[2] + .035, e[2] + .085); down = ease(p[:, 2], a[2] + .03, a[2] - .10); W *= (1 - out)[:, None]; W[:, I(s + 'Arm')] += out * (.40 + .52 * down); W[:, I(s + 'Shoulder')] += out * (.60 - .52 * down)
        far = ease(np.abs(p[:, 0]), .13, .19); high_ = ease(p[:, 2], 1.12, 1.22)
        for n in arms + ['LeftShoulder', 'RightShoulder']: g = W[:, I(n)] * (1 - far) * high_; W[:, I('Chest')] += g; W[:, I(n)] -= g
        core = ease(np.abs(p[:, 0]), .185, .150) * high_; W *= (1 - core)[:, None]; W[:, I('Chest')] += core; W = W / np.maximum(W.sum(1, keepdims=True), 1e-6)
        t = ease(p[:, 2], 1.500, 1.560) * (np.abs(p[:, 0]) < .175 if not w.get('helm') else 1) * (w.get('helm', False) or 'crown' in w); W *= (1 - t)[:, None]; W[:, I('Head')] += t
        if len(p) == len(lv): s_ = own == 1; W[s_] = laid(p[s_], W[s_], names)
        else: s_ = np.zeros(len(p), bool)
        W = smoothed(W, edges[len(p)], ~s_); W = H.fleshed(p, W, names)
        if s_.any(): W[s_] = laid(p[s_], W[s_], names)
        return W
    whole.name = 'core'; K.finish(b, J, out, 'hero', 'hide', hull=.012, fists=True, shell=whole, mend=mend); H.pressed(out)
def smoothed(W, ed, on, times=3):
    """No point of the skin may belong to another bone than its neighbours do."""
    n = len(W); M = coo_matrix((np.ones(len(ed) * 2, np.float32), (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), (n, n)).tocsr(); d = np.maximum(np.asarray(M.sum(1)).ravel(), 1)
    for _ in range(times): W = np.where(on[:, None], .5 * W + .5 * (M @ W) / d[:, None], W)
    return W.astype(np.float32)
def legmask(o, own):
    """Where on the picture lies trouser and not skirt."""
    from PIL import ImageDraw; me = o.data; f = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', f); uv = get(me.uv_layers[0].data, 'uv', 2).reshape(-1, 3, 2) * TILE; uv[..., 1] = TILE - uv[..., 1]; leg = own[f.reshape(-1, 3)[:, 0]] == 0; I = Image.new('L', (TILE, TILE)); d = ImageDraw.Draw(I); [d.polygon([tuple(map(float, x)) for x in t], fill=255, outline=255) for t in uv[leg]]; v = get(me.vertices, 'co'); arm = np.abs(v[f.reshape(-1, 3)].mean(1)[:, 0]) > .30; [d.polygon([tuple(map(float, x)) for x in t], fill=0) for t in uv[leg & arm]]; return N.grey_dilation(np.asarray(I), 5).astype(np.float32) / 255
def joined_fine(obs):
    a = np.concatenate([np.concatenate([get(o.data.attributes[n].data, 'color', 4)[:, :3] for n in ('coat', 'feel')], 1) for o in obs]); o, own = joined(obs);
    for n, i in (('coat', slice(0, 3)), ('feel', slice(3, 6))): o.data.attributes.new(n, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[a[:, i], np.ones(len(a))].astype(np.float32).ravel())
    return o, own
if __name__ == '__main__': build(*sys.argv[1:])
