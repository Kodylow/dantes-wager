"""What was read off each figure (greatbeast.py look): how it is straightened, its joints, its hair. Blender's axes, one unit tall, facing -Y, left at +X, feet on 0."""
import numpy as np
A = lambda *p: np.array(p, float)
def hair_wolf(p, bone, bare, ease):
    """How long the hair is, for each point of the pelt: a mane down the neck and over the withers, rags on the haunches, a brush of a tail, and almost nothing over the ribs."""
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; neck = bone('Neck1', 'Neck2') + bone('Chest') * ease((-.18 - y) / .14); ridge = ease((z - .80 - .1 * ease((-.35 - y) / .3) * -1) / .08) * bone('Chest', 'Spine2', 'Spine1', 'Neck1', 'Neck2', 'Hips'); tail = bone(*[f'Tail{i}' for i in range(1, 7)])
    mange = .55 + .45 * np.sin(31 * y + 9 * z + 2 * np.sin(23 * z)) * np.sin(27 * z - 11 * y + 5 * x); foot = bone('ForeL4', 'ForeL5', 'HindL4', 'HindL3'); return (.007 + .013 * mange + .058 * neck + .050 * ridge * ease((.45 - y) / .5) + .050 * tail + .022 * bone('HindL1', 'Hips') + .006 * bone('HindL2')) * (1 - .8 * foot) * (1 - .88 * bare)
def belly_wolf(v, a):
    """She is a she: what the picture hung under the belly goes, and the belly rises to the loins as it does on the starved."""
    v = v.copy(); v[:, 0] *= 1 - .3 * ease_((v[:, 1] - .58) / .12) * ((v[:, 2] > np.interp(v[:, 1], [.58, .62, .66, .69], [.43, .375, .35, .33])) | (v[:, 1] > .69))
    x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; Y = [-.2, -.1, 0, .1, .17, .2, .25, .30]; was = np.interp(y, Y, [.44, .43, .41, .41, .41, .49, .53, .55]); new = np.interp(y, Y, [.44, .44, .455, .485, .51, .52, .54, .56]); a = a.copy()
    on = (y < .27) & (y > -.2) & (x < .20) & (z < .66); on &= ~((y < -.02) & (x > .10)); v[on, 2] += ((new - was) * ease_((.66 - z) / (.66 - was)))[on]
    line = np.interp(y, [.22, .30, .38, .47], [.53, .565, .575, .57]); low = (y > .22) & (y < .47) & (x < .085) & (v[:, 2] < line) & (v[:, 2] > .36); v[low, 2] = line[low] - .06 * (line - v[:, 2])[low] - .012 * (1 - (x / .085) ** 2)[low]; g = a[:, :3].mean(1, keepdims=True); a[low, :3] = (np.clip(g, .10, .24) * [1.1, 1., .82])[low]; return v, a
def mane_wolf(x, y, z, ease):
    """On the head, by the head's own ruler: velvet over the skull, standing thicker down the cheeks to the ruff."""
    return .005 * ease((y + .13) / .06) * ease((z - .42) / .1) + .060 * ease((y + .07) / .22) * (1 - ease((z - .80) / .06) * ease((x - .24) / .05))
def hair_lion(p, bone, mane, ease):
    """Velvet, and where it is mane, a mane; the tuft on the tail."""
    return .007 + .085 * mane * ease((p[:, 2] - .24) / .06) + .045 * ease((bone('Tail6') - .5) / .3) + .004 * bone('Tail1', 'Tail2')
def mane_lion(x, y, z, ease):
    face = 1 - ease((y + .25) / .12); ear = ease((x - .27) / .04) * ease((z - .62) / .05) * ease((.88 - z) / .04) * ease((y + .16) / .03) * ease((.03 - y) / .03); return (.005 * face + .085 * (1 - face)) * (1 - ear) + .010 * ear
def dye_lion(P, c, own=None):
    """The mane is black, going to rust about the face: the head and the body were drawn apart and had two manes."""
    if own is not None: x, y, z = own; m = ease_((y + .24) / .10); ear = ease_((x - .27) / .04) * ease_((z - .62) / .05) * ease_((.88 - z) / .04) * ease_((y + .16) / .03) * ease_((.03 - y) / .03); m = m * (1 - ear); far = ease_((y + .20) / .30)
    else: y, z = P[..., 1], P[..., 2]; m = lion_mane(c, P) * (z > .24); m = np.maximum(m, ease_((y - .74) / .05)); far = np.ones_like(m)
    g = np.clip(c, 0, 1).mean(-1, keepdims=True); far = far[..., None]; dark = (g * .55 + .02) * (np.array([1.35, .80, .42]) * (1 - far) + np.array([.62, .50, .42]) * far); return c * (1 - m[..., None]) + dark * m[..., None]
def lion_mane(c, P):
    """Grey is mane, tawny is lion, and stray flecks go with what is about them."""
    from scipy.spatial import cKDTree; m = 1 - ease_(((c[..., 0] - c[..., 2]) / (c.max(-1) + .02) - .22) / .14); q, f = P.reshape(-1, 3), m.ravel(); e = max(len(q) // 40000, 1); t = cKDTree(q[::e]); near = f[::e][t.query(q, 40, workers=-1)[1]].mean(1); front = ease_((-.33 - q[:, 1]) / .05) * ease_((q[:, 2] - .36) / .05); back = ease_((.04 - q[:, 1]) / .06); low = ease_((.45 - q[:, 2]) / .03) * (np.abs(q[:, 0]) < .13) * (q[:, 1] < .34); return (np.maximum(ease_((near - .45) / .2 + .5), front) * np.maximum(back, low)).reshape(m.shape)
def hair_leopard(p, bone, bare, ease): return .006 + .005 * bone('Neck1', 'Neck2') + .008 * bone(*[f'Tail{i}' for i in range(2, 7)]) + .010 * ease((.52 - p[:, 2]) / .05) * bone('Spine1', 'Spine2', 'Hips', 'Chest')
def mane_leopard(x, y, z, ease): return .004 + .006 * ease((y + .1) / .2) + .012 * ease((.30 - z) / .06) * ease((-.15 - y) / .1)
ease_ = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
class Head:
    """How a head that was grown by itself sits on its body. `at`: the root of the ear on the head's own ruler, `to`: where that goes, k: how large. gape: the line between the teeth, (y, z). hinge: where the jaw turns. ear: over what height and how far out it is ear. eye: middle and size."""
    def __init__(s, at, to, k, gape, hinge, corner, ear, eye, squeeze=.35, back=(.0, .25), rim=.32, throat=.40, lift=.55, nose_y=-.44, gaze=(.35, -1, 0), smear=(), gum=.17, nose_top=9): s.__dict__.update(locals())
    def set(s, v):
        """Its own ruler to the body's."""
        v = v.copy(); under = ease_((v[:, 1] - s.back[0] + .03) / .10) * (v[:, 2] < s.throat); v[:, 2] = np.where(under > 0, s.throat + (v[:, 2] - s.throat) * (1 - under * s.lift), v[:, 2]); v[:, 0] *= s.k * (1 - s.squeeze * ease_((v[:, 1] - s.back[0]) / s.back[1])); v[:, 1] = (v[:, 1] - s.at[0]) * s.k + s.to[0]; v[:, 2] = (v[:, 2] - s.at[1]) * s.k + s.to[1]; return v
    def own(s, p): return np.abs(p[:, 0]) / s.k, (p[:, 1] - s.to[0]) / s.k + s.at[0], (p[:, 2] - s.to[1]) / s.k + s.at[1]
    def weigh(s, p, names):
        x, y, z = s.own(p); W = np.zeros((len(p), len(names)), np.float32); g = np.array(s.gape, float).T; line = np.interp(y, *g); c, h = np.array(s.corner), np.array(s.hinge)
        front = z < line; f = np.clip((y - c[0]) / (h[0] - c[0]), 0, 1.3); mid = c[1] + (h[1] - c[1]) * f; cheek = ease_((mid + .05 - z) / .13) * (1 - ease_((y - h[0] + .02) / .14)); jaw = np.where(y < c[0], np.where(front, 1., 0.), cheek); near = ease_((y - c[0] + .03) / .03); soft = ease_((line + .02 - z) / .05); jaw = np.where(y < c[0], jaw * (1 - near) + near * soft, jaw)
        ear = ease_((z - s.ear[0] + (x - s.ear[1]) * .6) / s.ear[2]) * ease_((x - s.ear[1] + .06) / .08) * (y > s.at[0] - .12); neck = ease_((y - s.rim + .22) / .24); I = names.index; W[:, I('Jaw')] = jaw; left = p[:, 0] > 0; W[:, I('EarL')] = ear * left; W[:, I('EarR')] = ear * ~left; rest = 1 - jaw - ear * (1 - jaw); W[:, I('EarL')] *= 1 - jaw; W[:, I('EarR')] *= 1 - jaw; W[:, I('Head')] = rest * (1 - neck * .75); W[:, I('Neck2')] = rest * neck * .75; return W
    def wet(s, P, coat, rough):
        """Teeth, gums, tongue, nose and eyes shine; blue marks the eyes, which have a light of their own."""
        q = P.reshape(-1, 3); x, y, z = (a.reshape(P.shape[:2]) for a in s.own(q)); r, g, b = coat[..., 0], coat[..., 1], coat[..., 2]; e = np.sqrt((x - s.eye[0]) ** 2 + (y - s.eye[1]) ** 2 + (z - s.eye[2]) ** 2); eye = ease_((s.eye[3] * 1.25 - e) / (s.eye[3] * .35)); mouth = (y < s.corner[0] + .06) & (((r - b > .10) & (np.abs(z - np.interp(y, *np.array(s.gape, float).T)) < s.gum)) | ((r - g > .10) & (z < s.gape[0][1] + s.gum + .08))); nose = (y < s.nose_y) & (z < s.nose_top) & (r < .2) & (z > s.corner[1] + .08)
        from scipy.ndimage import gaussian_filter as G; rough = np.clip(rough, .82, 1); m = G((mouth | nose).astype(np.float32), 2); out = rough * (1 - m) + .2 * m; return out * (1 - eye) + .07 * eye, eye
    def calm(s, P, n):
        """The relief lies flat where a smudge was painted over."""
        x, y, z = (a.reshape(P.shape[:2]) for a in s.own(P.reshape(-1, 3))); n = n.copy()
        for (cx, cy, cz, cr) in s.smear: w = ease_((cr * 1.4 - np.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2)) / (cr * .5))[..., None] * .85; n = n * (1 - w) + np.array([.5, .5, 1]) * w
        return n
    def look(s, P, coat, iris):
        """The eyes as they should have come: sunk in the dark, the white gone to blood, a small pupil."""
        x, y, z = (a.reshape(P.shape[:2]) for a in s.own(P.reshape(-1, 3))); ex, ey, ez, r = s.eye; e = np.sqrt((x - ex) ** 2 + (y - ey) ** 2 * .5 + (z - ez) ** 2); g = np.array(s.gaze) / np.linalg.norm(s.gaze); d = np.stack([x - ex, y - ey, z - ez], -1); off = np.linalg.norm(d - (d @ g)[..., None] * g, axis=-1) / r; dist = np.linalg.norm(d, axis=-1); see = (e < r * 1.3) & (coat.min(-1) > .16); R = np.median(dist[see]) if see.any() else r; ball = see | (off < .66) & ((d @ g) > 0) & (np.abs(dist - R) < r * np.where(off < .45, .5, .22)); pit = ease_((r * 3.4 - e) / (r * 2.6)); out = coat * (1 - .72 * pit)[..., None]; a = off < .62
        for (cx, cy, cz, cr) in s.smear:   # stubs of whiskers came as grey smudges: the skin about them is laid over them
            m = (((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) < (cr * 1.5) ** 2); i = np.where(m)
            if not len(i[0]): continue
            from scipy.spatial import cKDTree; q = np.stack([x[i], y[i], z[i]], 1); c = coat[i]; e_ = max(len(q) // 3000, 1); t = cKDTree(q[::e_]); k = t.query(q, 420)[1]; near = np.median(c[::e_][k], 1) * (.93 + .14 * np.random.default_rng(1).random((len(q), 1))); w_ = ease_((cr * 1.5 - np.linalg.norm(q - [cx, cy, cz], axis=1)) / (cr * .5))[:, None]; out[i] = (c * (1 - w_) + near * w_) * (1 - .72 * pit[i])[:, None]
        white = np.array([.42, .20, .13]) * (.6 + .5 * np.clip(coat, 0, 1).mean(-1, keepdims=True)); ring = np.array(iris) * np.clip(1.15 - np.abs(off - .38) * 1.3, .2, 1)[..., None]; q = np.where(a[..., None], np.where((off < .20)[..., None], .004, ring), white); lit = ball & a & (off > .20)
        return np.where(ball[..., None], q, out).astype(np.float32), lit.astype(np.float32)
WHO = {
 'wolf': dict(turn=0, rump=.055, line=[(-.92, .092), (-.75, .06), (-.6, .03), (-.4, -.005), (-.2, -.03), (0, -.035), (.2, -.022), (.4, 0), (.5, .015)], tail=[(.46, .01), (.55, .04), (.62, .09), (.75, .20), (.88, .32)], under=lambda y: np.where(y > .69, -1, np.interp(y, [.54, .58, .62, .66, .69], [.47, .43, .375, .35, .33])), size=1.087, body=30000, head=36000, pelt=5200, cell=.0032,
  J={'Hips': A(0, .33, .78), 'Spine1': A(0, .17, .80), 'Spine2': A(0, .0, .80), 'Chest': A(0, -.17, .76), 'Neck1': A(0, -.32, .72), 'Neck2': A(0, -.45, .71), 'Head': A(0, -.58, .70), 'Jaw': A(0, -.60, .602), 'EarL': A(.15, -.545, .78),
     'Tail1': A(0, .50, .80), 'Tail2': A(0, .57, .69), 'Tail3': A(0, .63, .60), 'Tail4': A(0, .69, .50), 'Tail5': A(0, .76, .42), 'Tail6': A(0, .82, .375),
     'ForeL1': A(.10, -.20, .84), 'ForeL2': A(.17, -.28, .60), 'ForeL3': A(.21, -.10, .46), 'ForeL4': A(.205, -.18, .17), 'ForeL5': A(.215, -.225, .05), 'HindL1': A(.10, .36, .70), 'HindL2': A(.17, .32, .46), 'HindL3': A(.17, .645, .27), 'HindL4': A(.19, .60, .055)},
  nose=A(0, -.88, .64), tip=A(0, .88, .33), soft={'Hips': .05, 'Spine': .05, 'Chest': .05, 'ForeL1': .05, 'ForeL2': .035, 'ForeL3': .022, 'ForeL4': .016, 'ForeL5': .014, 'HindL1': .04, 'HindL2': .028, 'HindL3': .018, 'HindL4': .015, 'Tail': .03, 'Neck': .05, 'Head': .04}, hair=hair_wolf, mend=belly_wolf, spit=[((.100, -.340, .335), (.078, -.334, .255), .0030, 0), ((.114, -.250, .428), (.075, -.245, .300), .0024, 0), ((-.137, -.210, .430), (-.070, -.200, .350), .0026, 0), ((-.098, -.338, .335), (-.050, -.345, .230), .0022, 0), ((.050, -.400, .345), (.044, -.372, .225), .0018, 0), ((-.105, -.285, .400), (-.062, -.260, .285), .0018, 0)], mane=mane_wolf, tone=(1.15, 1.25, (.95, .96, 1.0)), drab=(.75, .95),
  cut=lambda v: (v[:, 1] < -.445 - .10 * np.clip((v[:, 2] - .60) / .2, -1, 1)), hline=[(-.6, 0), (.6, 0)], hturn=0, hcell=.0016, seam=.05,
  face=Head((.12, .75), (-.545, .77), .60, [(-.6, .305), (-.33, .305), (-.25, .36), (-.15, .41), (-.10, .42)], (.03, .47), (-.135, .39), (.80, .24, .10), (.165, -.185, .687, .035), gaze=(.35, -1, 0), smear=[(.15, -.40, .50, .10)]), iris=(1., .62, .08)),
 'lion': dict(turn=0, rope=.05, line=[(-.86, 0), (-.75, -.01), (-.65, -.03), (-.5, -.06), (-.34, -.08), (0, -.065), (.16, -.07), (.35, -.05), (.5, -.015), (.6, 0)], tail=[(.55, 0), (.62, .03), (.66, .08), (.76, .24), (.83, .37)], under=lambda y: np.where(y > .745, -1, np.interp(y, [.54, .58, .62, .66, .70, .74], [.70, .615, .44, .34, .277, .235])), size=1.06, body=30000, head=38000, pelt=6500, cell=.0032,
  J={'Hips': A(0, .40, .68), 'Spine1': A(0, .22, .69), 'Spine2': A(0, .03, .68), 'Chest': A(0, -.14, .65), 'Neck1': A(0, -.32, .68), 'Neck2': A(0, -.46, .70), 'Head': A(0, -.57, .72), 'Jaw': A(0, -.61, .674), 'EarL': A(.18, -.605, .78),
     'Tail1': A(0, .55, .71), 'Tail2': A(0, .60, .62), 'Tail3': A(0, .65, .50), 'Tail4': A(0, .70, .37), 'Tail5': A(0, .74, .275), 'Tail6': A(0, .79, .265),
     'ForeL1': A(.11, -.22, .82), 'ForeL2': A(.17, -.32, .60), 'ForeL3': A(.19, -.17, .44), 'ForeL4': A(.19, -.25, .16), 'ForeL5': A(.19, -.31, .05), 'HindL1': A(.10, .42, .60), 'HindL2': A(.16, .36, .42), 'HindL3': A(.16, .69, .22), 'HindL4': A(.17, .65, .05)},
  nose=A(0, -.86, .66), tip=A(0, .85, .32), soft={'Hips': .06, 'Spine': .05, 'Chest': .06, 'ForeL1': .06, 'ForeL2': .04, 'ForeL3': .025, 'ForeL4': .018, 'ForeL5': .015, 'HindL1': .05, 'HindL2': .032, 'HindL3': .02, 'HindL4': .016, 'Tail': .03, 'Neck': .06, 'Head': .05}, hair=hair_lion, skin=lion_mane, mane=mane_lion, dye=dye_lion, tone=(1.08, 1.2, (1., .93, .82)),
  cut=lambda v: v[:, 1] < -.52, shave=lambda v: (v[:, 1] < -.27) & (np.abs(v[:, 0]) > .02), hline=[(-.6, 0), (.6, 0)], hturn=0, hcell=.0018,
  face=Head((-.07, .75), (-.615, .80), .55, [(-.6, .32), (-.42, .32), (-.36, .35), (-.30, .395), (-.25, .42), (-.2, .43)], (-.06, .52), (-.24, .41), (9, .3, .1), (.135, -.275, .68, .036), gaze=(.2, -1, 0), gum=.05, squeeze=.08, throat=-9, nose_y=-.47, nose_top=.575, smear=[(.15, -.42, .50, .06)]), iris=(1., .55, .06)),
 'leopard': dict(turn=25, rope=.06, line=[(-1.1, .05), (-.8, .02), (-.6, 0), (-.46, -.015), (-.1, -.027), (.18, -.027), (.44, -.018), (.6, 0)], tail=[(.5, -.01), (.55, .01), (.71, .045), (.89, .09), (1., .13), (1.14, .17)], under=lambda y: np.where(y > .70, -1, .56 - (y - .55) * 1.3), size=.92, body=30000, head=34000, pelt=5200, cell=.0032,
  J={'Hips': A(0, .38, .80), 'Spine1': A(0, .20, .82), 'Spine2': A(0, 0, .82), 'Chest': A(0, -.22, .78), 'Neck1': A(0, -.46, .78), 'Neck2': A(0, -.64, .76), 'Head': A(0, -.78, .77), 'Jaw': A(0, -.854, .671), 'EarL': A(.15, -.79, .80),
     'Tail1': A(0, .52, .80), 'Tail2': A(0, .61, .64), 'Tail3': A(0, .70, .45), 'Tail4': A(0, .81, .31), 'Tail5': A(0, .92, .26), 'Tail6': A(0, 1.02, .28),
     'ForeL1': A(.08, -.40, .90), 'ForeL2': A(.12, -.49, .66), 'ForeL3': A(.13, -.33, .50), 'ForeL4': A(.13, -.42, .17), 'ForeL5': A(.14, -.50, .05), 'HindL1': A(.09, .42, .72), 'HindL2': A(.14, .34, .47), 'HindL3': A(.14, .62, .24), 'HindL4': A(.17, .58, .05)},
  nose=A(0, -1.13, .73), tip=A(0, 1.12, .40), soft={'Hips': .06, 'Spine': .05, 'Chest': .06, 'ForeL1': .055, 'ForeL2': .038, 'ForeL3': .024, 'ForeL4': .017, 'ForeL5': .015, 'HindL1': .05, 'HindL2': .03, 'HindL3': .02, 'HindL4': .016, 'Tail': .03, 'Neck': .05, 'Head': .04}, hair=hair_leopard, skin=lambda c, p: np.zeros(len(c)), mane=mane_leopard, tone=(1.05, 1.15, (1., .96, .88)),
  cut=lambda v: v[:, 1] < -.70, nape=.42, crown=lambda x, y, z: ease_((y + .14) / .10) * (1 - ease_((x - .24) / .05) * ease_((z - .74) / .04)), shave=lambda v: (v[:, 1] < -.10), trim=lambda v: (v[:, 1] > .28) | (v[:, 1] > 0) & (v[:, 2] < .30 + .3 * v[:, 1]), hline=[(-.6, 0), (.6, 0)], hturn=0, hcell=.0018,
  face=Head((.02, .80), (-.78, .82), .62, [(-.6, .40), (-.42, .39), (-.36, .41), (-.32, .44), (-.28, .46), (-.2, .48)], (-.10, .56), (-.28, .45), (.80, .26, .10), (.165, -.34, .765, .036), gaze=(.2, -1, 0), gum=.05, squeeze=.55, back=(0., .28), throat=.50, lift=.6, nose_y=-.51), iris=(.80, .85, .42)),
}
