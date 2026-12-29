"""The long finishers, one unbroken movement for each body. Drawn here in the form strokes.py explains, moved by motion.py, locked together by pairs.py.
RIGHT is the hero's right; the foe is drawn in his own measures, facing him from `gap` metres. Both begin where a fight leaves them: Dante on guard, the foe already on his knees."""
G = ((.28, 1.12, .40), (-.25, .75, .6)); U = ((.36, .98, .24), (-.1, -.45, .9)); K = 3.1416
S = {
 # lantern: past him on his sword side, the arm off in passing; round behind; the hood in his left hand; the head off; and he walks out holding it up to see by
 'finish/lantern/hero': dict(sec=3.6, hit=[.36, 1.12], go=(0, 1, 0), text='pair-lantern-hero', say='A swordsman strides forward swinging a sword upward, spins around behind his enemy, grabs him with the left hand, slashes across with the sword, then raises his left hand high and walks forward.', lean=34,
  path=[(0, 0, 0), (.18, -.2, .16), (.36, -.46, .52), (.52, -.62, 1.1), (.68, -.5, 1.66), (.84, -.18, 1.93), (1.0, -.02, 1.90), (1.14, 0, 1.80), (1.45, -.14, 1.82), (1.75, -.48, 1.56), (2.15, -.80, .98), (2.6, -.86, .36), (3.1, -.82, -.16), (3.6, -.8, -.42)],
  yaw=[(0, 0), (.2, -.25), (.36, .1), (.52, -.5), (.68, -1.7), (.84, -2.75), (1.0, -3.3), (1.14, -3.0), (1.3, -2.65), (1.75, -2.9), (2.2, -K), (3.6, -K)],
  hips=[(0, .93), (.2, .82), (.36, .84), (.68, .86), (.95, .88), (1.12, .80), (1.45, .92), (2.0, .95), (3.6, .93)],
  keys=[(0, *G), (.17, (.52, .72, -.02), (.55, -.45, -.7)), (.28, (.46, .78, .30), (.45, -.35, .8)), (.36, (.30, 1.02, .46), (0, .25, .97)), (.44, (.12, 1.45, .40), (-.35, .85, .4)), (.58, (.30, 1.72, .08), (-.1, .8, -.6)), (.78, (.50, 1.50, .02), (.45, .55, -.7)), (.94, (.56, 1.36, .02), (.65, .42, -.62)), (1.05, (.62, 1.22, .08), (.55, .10, .83)), (1.12, (.52, 1.17, .18), (-.74, .02, .67)), (1.19, (.20, 1.14, .36), (-.96, .0, .25)), (1.32, (-.22, 1.10, .30), (-.95, -.05, -.25)), (1.55, (-.18, 1.0, .36), (-.85, -.25, -.1)), (1.85, (.24, .92, .36), (-.2, -.7, .7)), (2.2, (.44, .92, .06), (.25, -.8, .5)), (2.6, (.40, 1.05, .22), (-.2, .3, .9)), (2.8, (.66, 1.0, .22), (.8, -.35, .5)), (3.05, (.62, .92, .08), (.6, -.65, .45)), (3.6, *G)],
  off=[(0, (-.30, 1.02, .28), (-.2, .3, .9)), (.3, (-.52, 1.18, .02), (-.5, .3, .6)), (.52, (-.40, 1.38, .36), (-.1, .4, .9)), (.66, (-.04, 1.32, .52), (.5, .2, .8)), (.84, (-.02, 1.38, .36), (.6, .2, .75)), (1.05, (-.04, 1.42, .34), (.6, .2, .75)), (1.15, (-.08, 1.50, .38), (.6, .25, .75)), (1.3, (-.22, 1.74, .42), (.5, .4, .75)), (1.55, (-.30, 1.94, .36), (.4, .5, .75)), (2.35, (-.30, 1.96, .38), (.4, .5, .75)), (2.55, (-.44, 1.72, .02), (.1, .8, .5)), (2.75, (-.76, 1.30, .26), (-.8, .1, .6)), (3.0, (-.62, 1.0, .20), (-.5, -.3, .8)), (3.6, (-.30, 1.02, .28), (-.2, .3, .9))]),
 'finish/lantern/foe': dict(sec=3.6, hit=[], go=(0, 1, 0), text='pair-lantern-foe', say='A person kneeling on both knees swings one arm, is pulled backward by the head, reaches up with the left hand, then goes limp and falls forward flat on the ground, dead.', free=(.36, 99), lean=90,
  path=[(0, 0, 0), (.6, 0, .02), (.9, 0, -.10), (1.2, 0, -.06), (1.6, 0, .02), (2.1, 0, .18), (3.6, 0, .24)], hips=[(0, .54), (.3, .58), (.7, .54), (.95, .58), (1.2, .54), (1.55, .50), (1.85, .34), (2.1, .14), (3.6, .12)],
  keys=[(0, *U), (.16, (.46, 1.22, .05), (.3, .85, -.3)), (.30, (.40, 1.26, .36), (.1, .8, .55)), (.36, (.36, 1.16, .46), (.0, .5, .85)), (3.6, *U)]),
 # onward: he runs at the man, lands on his chest with a boot, rides him down on to his back and along the stones, the sword through him; and runs on, the blade coming out by way of the head
 'finish/onward/hero': dict(sec=3.0, hit=[.96, 1.36], go=(0, 1, 0), text='pair-onward-hero', say='A swordsman runs forward and leaps up high, lands heavily in a deep crouch stabbing a sword straight down with both hands, then pulls it out swinging it up and walks on without looking back.', lean=45, two=(.45, 1.42),
  path=[(0, 0, 0), (.16, 0, .30), (.32, 0, .85), (.48, 0, 1.42), (.64, 0, 1.86), (.80, 0, 2.26), (.96, 0, 2.62), (1.16, 0, 2.98), (1.36, .04, 3.42), (1.6, .10, 4.12), (2.0, .14, 5.0), (2.5, .15, 5.75), (3.0, .15, 6.2)],
  hips=[(0, .93), (.2, .84), (.36, .90), (.5, 1.22), (.64, 1.44), (.80, 1.08), (.96, .56), (1.12, .55), (1.32, .78), (1.55, .94), (3.0, .93)],
  keys=[(0, *G), (.16, (.42, .98, .14), (.3, -.1, .9)), (.34, (.30, 1.35, .20), (.1, .85, .4)), (.5, (.12, 1.95, .16), (.0, .75, -.6)), (.64, (.06, 2.18, .22), (0, .35, -.9)), (.80, (.05, 1.75, .42), (0, -.75, .55)), (.96, (.05, .92, .38), (0, -.98, .18)), (1.14, (.06, .88, .40), (0, -.98, .0)), (1.28, (.14, 1.02, .52), (.05, -.80, -.55)), (1.36, (.20, 1.12, .60), (.05, -.62, .75)), (1.46, (.30, 1.62, .42), (.1, .55, .85)), (1.6, (.42, 1.60, .10), (.3, .85, -.35)), (1.85, (.62, 1.05, .08), (.75, -.35, .4)), (2.05, (.60, .92, .02), (.65, -.65, .2)), (2.5, (.46, .95, .12), (.4, -.45, .75)), (3.0, *G)]),
 'finish/onward/foe': dict(sec=3.0, hit=[], go=(0, 1, 0), text='pair-onward-foe', say='A person kneeling on both knees throws up both arms in front of the face, is knocked over backward and lies on the back kicking, then goes limp.', free=(.3, 99), lean=99,
  path=[(0, 0, 0), (.6, 0, .02), (3.0, 0, -.1)], hips=[(0, .54), (.6, .54), (.95, .14), (3.0, .13)], keys=[(0, *U), (.3, (.30, 1.30, .35), (.2, .9, .2)), (3.0, *U)]),
 # lifted: in under his guard to the hilt and never stops running, the man folded over the blade; then up over his head with him, and down
 'finish/lifted/hero': dict(sec=3.4, hit=[.42, 1.94], go=(0, 1, 0), text='pair-lifted-hero', say='A strong man charges forward pushing a heavy weight in front of him with both hands, heaves it up over his head, slams it down on the ground in front of him, then steps back and stands.', lean=45, two=(.25, 2.5),
  path=[(0, 0, 0), (.2, 0, .22), (.42, 0, .78), (.7, 0, 1.62), (1.0, 0, 2.55), (1.26, 0, 3.15), (1.5, 0, 3.42), (1.72, 0, 3.55), (1.94, 0, 3.78), (2.3, 0, 3.80), (2.7, .1, 3.5), (3.4, .15, 3.35)],
  hips=[(0, .93), (.2, .76), (.42, .74), (.7, .80), (1.0, .82), (1.26, .70), (1.5, .90), (1.70, .98), (1.94, .58), (2.25, .60), (2.6, .86), (3.4, .93)],
  keys=[(0, *G), (.2, (.36, .86, -.10), (.0, .12, .99)), (.42, (.12, .98, .46), (0, .22, .97)), (.7, (.10, 1.02, .46), (0, .26, .96)), (1.0, (.10, 1.02, .45), (0, .30, .95)), (1.26, (.10, .92, .46), (0, .50, .86)), (1.48, (.08, 1.62, .36), (0, .90, .42)), (1.68, (.06, 1.92, .12), (0, .99, .05)), (1.82, (.06, 1.62, .52), (0, .25, .97)), (1.94, (.08, .78, .62), (0, -.96, .26)), (2.2, (.08, .76, .60), (0, -.96, .26)), (2.42, (.14, 1.30, .34), (0, -.80, .60)), (2.62, (.50, 1.05, .10), (.75, -.1, .6)), (2.85, (.62, .92, .08), (.6, -.65, .45)), (3.4, *G)]),
 'finish/lifted/foe': dict(sec=3.4, hit=[], go=(0, 1, 0), text='pair-lifted-foe', say='A person kneeling is hit hard in the stomach, folds over it, is lifted up in the air with arms and legs hanging, and is thrown down on the ground, dead.', free=(.3, 99), lean=99,
  path=[(0, 0, 0), (3.4, 0, 0)], hips=[(0, .54), (.4, .6), (1.3, .9), (1.94, .14), (3.4, .13)], keys=[(0, *U), (.3, (.42, 1.25, .25), (.2, .9, .2)), (3.4, *U)]),
  # pazzi: the long quiet one, for a man of that name. Three steps like a thought; the hand over the mouth and the sword in beside the spine; he is not dropped but let down, across a knee; the eyes are closed; the prayer; and he is laid by
 'finish/pazzi/hero': dict(sec=6.2, hit=[.72], go=(0, 1, 0), text='pair-pazzi-hero', say='A person sneaks forward crouching, grabs someone from behind, slowly kneels down on one knee lowering a heavy body in the left arm, bows the head and rests a hand on the body, then stands up and walks forward.', lean=45,
  path=[(0, 0, 0), (.25, 0, .34), (.5, 0, .82), (.72, 0, 1.06), (1.1, 0, 1.02), (1.5, 0, .92), (2.0, .02, .82), (2.6, .02, .80), (4.4, .02, .80), (4.9, .04, .86), (5.3, .25, 1.15), (5.7, .5, 1.75), (6.2, .55, 2.3)],
  hips=[(0, .90), (.25, .74), (.5, .76), (.72, .84), (1.1, .84), (1.5, .74), (2.0, .52), (2.4, .47), (4.4, .47), (4.85, .62), (5.2, .84), (5.6, .93), (6.2, .93)],
  keys=[(0, *G), (.25, (.40, .84, .02), (.1, -.1, .98)), (.5, (.36, .98, -.08), (.0, .12, .99)), (.72, (.18, 1.06, .44), (-.05, .18, .98)), (1.0, (.18, 1.04, .42), (-.05, .18, .98)), (1.22, (.36, .98, .0), (.1, .05, .99)), (1.5, (.58, .86, .10), (.5, -.55, .65)), (1.95, (.50, .78, .34), (.12, -.98, .1)), (2.15, (.50, .74, .36), (.10, -.99, .05)), (2.45, (.40, .86, .42), (.1, -.6, .7)), (2.75, (.12, .98, .48), (-.4, .1, .9)), (3.1, (.0, .84, .50), (-.5, -.1, .85)), (4.2, (.02, .80, .48), (-.5, -.1, .85)), (4.6, (.44, .78, .40), (.1, -.9, .3)), (4.8, (.50, .76, .36), (.10, -.99, .05)), (5.05, (.52, 1.0, .20), (.4, -.75, .4)), (5.5, (.48, .95, .10), (.4, -.45, .75)), (6.2, *G)],
  off=[(0, (-.30, 1.02, .28), (-.2, .3, .9)), (.3, (-.34, 1.10, .34), (-.1, .3, .9)), (.55, (-.10, 1.46, .52), (.6, .1, .7)), (.72, (.0, 1.56, .48), (.8, .0, .5)), (1.1, (.0, 1.52, .46), (.8, .0, .5)), (1.5, (-.12, 1.22, .46), (.7, .4, .5)), (2.0, (-.26, .74, .48), (.6, .7, .3)), (2.4, (-.28, .62, .50), (.5, .8, .2)), (4.4, (-.28, .62, .50), (.5, .8, .2)), (4.75, (-.24, .34, .58), (.4, .7, .5)), (4.95, (-.34, .60, .40), (.1, .3, .9)), (5.4, (-.36, .90, .22), (-.3, -.1, .9)), (6.2, (-.30, 1.02, .28), (-.2, .3, .9))]),
 'finish/pazzi/foe': dict(sec=6.2, hit=[], go=(0, 1, 0), text='pair-pazzi-foe', say='A person stands still looking around, is grabbed from behind and arches the back in pain, then goes limp and sinks slowly backward down to the ground and lies still.', free=(.6, 99), lean=99,
  path=[(0, 0, 0), (.6, 0, .0), (.72, 0, -.04), (1.2, 0, .0), (2.2, 0, .1), (6.2, 0, .1)], hips=[(0, .92), (.6, .92), (.76, .94), (1.1, .86), (1.5, .66), (2.0, .34), (2.4, .16), (6.2, .13)], keys=[(0, *U), (.6, *U), (6.2, *U)]),
 # shears: one man is the stair to the other. A boot on the kneeling man's shoulder, over him, the blade down through the one who was coming; the wheel that frees it takes the first man's head from behind; and he goes on round and out
 'finish/shears/hero': dict(sec=3.4, hit=[.92, 1.5], go=(0, 1, 0), text='pair-shears-hero', say='A swordsman runs, steps up high on a box and leaps off it, bringing a sword down with both hands as he lands, then spins all the way around to the right with a wide flat slash and walks on.', lean=45, two=(.5, 1.06),
  path=[(0, 0, 0), (.16, 0, .30), (.32, 0, .82), (.5, .02, 1.36), (.66, .06, 1.88), (.80, .10, 2.36), (.92, .12, 2.68), (1.12, .22, 2.80), (1.32, .44, 2.70), (1.5, .58, 2.58), (1.72, .66, 2.78), (2.0, .66, 3.25), (2.5, .62, 4.05), (3.0, .6, 4.6), (3.4, .6, 4.8)],
  yaw=[(0, 0), (.5, .1), (.92, 0), (1.1, -.35), (1.32, -1.7), (1.5, -2.75), (1.68, -4.0), (1.95, -5.7), (2.2, -2 * K), (3.4, -2 * K)],
  hips=[(0, .93), (.2, .84), (.36, 1.02), (.5, 1.42), (.66, 1.74), (.80, 1.52), (.92, 1.12), (1.06, .70), (1.3, .80), (1.5, .84), (1.8, .92), (3.4, .93)],
  keys=[(0, *G), (.18, (.44, .96, .10), (.3, -.1, .9)), (.36, (.34, 1.30, .16), (.2, .85, .3)), (.54, (.14, 1.86, .12), (.05, .8, -.55)), (.70, (.06, 1.98, .14), (0, .45, -.9)), (.82, (.05, 2.02, .42), (0, .80, .6)), (.92, (.05, 1.62, .60), (0, -.05, .99)), (1.04, (.02, .98, .56), (.05, -.42, .9)), (1.18, (.30, .92, .50), (.35, -.25, .9)), (1.34, (.62, 1.08, .26), (.80, .02, .55)), (1.5, (.60, 1.20, .34), (.45, .06, .89)), (1.62, (.66, 1.26, .12), (.94, .10, .25)), (1.85, (.62, 1.12, .02), (.75, -.15, -.5)), (2.15, (.58, .95, .06), (.7, -.6, .3)), (2.6, (.44, .95, .14), (.4, -.45, .75)), (3.4, *G)]),
 'finish/shears/foe': dict(sec=3.4, hit=[], go=(0, 1, 0), text='pair-shears-foe', say='A person kneeling on both knees is pushed down hard by the shoulder, catches himself with one hand on the floor, pushes himself back up, then goes limp and falls forward, dead.', free=(.3, 99), lean=90,
  path=[(0, 0, 0), (.6, 0, -.04), (1.0, 0, .02), (3.4, 0, .15)], hips=[(0, .54), (.42, .54), (.62, .36), (.9, .42), (1.4, .60), (1.6, .54), (2.0, .34), (2.3, .14), (3.4, .12)], keys=[(0, *U), (.3, (.40, 1.0, .30), (.1, .5, .85)), (3.4, *U)]),
 'finish/shears/foe2': dict(sec=3.4, hit=[], go=(0, 1, 0), text='pair-shears-foe2', say='A person runs forward raising a sword over the head, is struck down from above, drops hard on both knees, sways, and falls over on the side, dead.', free=(.80, 99), lean=80,
  path=[(0, 0, -.9), (.3, 0, -.62), (.6, 0, -.25), (.88, 0, 0), (1.2, 0, -.06), (3.4, 0, -.1)], hips=[(0, .92), (.5, .90), (.93, .90), (1.08, .74), (1.24, .50), (1.7, .46), (2.0, .3), (2.25, .14), (3.4, .13)], keys=[(0, *U), (.4, (.42, 1.3, .15), (.3, .85, .2)), (.7, (.34, 1.78, .02), (.1, .75, -.6)), (.88, (.32, 1.72, .22), (0, .9, .2)), (3.4, *U)]),
}
def near(p, a, d):
    """How far point p is off the line from a along d, and how far along it."""
    v = p - a; u = (v * d).sum(-1, keepdims=True); return v - u * d, u
def lantern(h, f, t):
    import numpy as np, pairs as P
    up = np.array([0, 1., 0]); F = lambda x: int(round(x * 30))
    f.kneel(f.off, t, (.42, .74), .80, 1.30, 1.86)
    # the hood is hauled back and up: he bows from the loins, chest open, and jerks against it; let go, he sags the other way before he goes over
    bow = -34 * P.rise(t, .70, .92) * (1 - P.rise(t, 1.12, 1.24)) + 5 * P.during(t, .84, 1.08, .05) * np.sin((t - .84) * 34) + 30 * P.rise(t, 1.13, 1.5) * (1 - P.rise(t, 1.55, 1.86)); ax = P.unit(f.rot[:, P.CHEST][:, :, 0] * [1, 0, 1]); low = set(range(67, 77))
    for j, w in ((1, .30), (2, .35), (3, .35)):
        up_ = [i for i in range(j, 77) if i not in low]; M = P.Q.from_rotvec(np.radians(bow * w)[:, None] * ax).as_matrix(); c = f.pos[:, j].copy(); f.pos[:, up_] = c[:, None] + np.einsum('tij,tkj->tki', M, f.pos[:, up_] - c[:, None]); f.rot[:, up_] = M[:, None] @ f.rot[:, up_]
    f.lean(np.array([0, 0, .10]), P.rise(t, .66, .96))   # dragged on his knees
    # flat on the stones, not on his fingertips
    lie = P.rise(t, 1.62, 1.88); trunk = f.pos[:, [P.ROOT, P.CHEST, P.LEG['L'], P.LEG['R']]][:, :, 1].min(1); f.move(np.outer(lie * np.minimum(0, .115 - trunk), [0, 1, 0])); hl = f.pos[:, P.HA['L']]; f.shift('L', np.outer(np.maximum(0, .05 - hl[:, 1]), [0, 1, 0]) + np.outer(lie, [.12, 0, 0]), lie)
    crown = f.pos[:, P.HEAD_] + P.unit(f.pos[:, P.HEAD_] - f.pos[:, P.NECK]) * .17; w = P.during(t, .72, 1.12, .12); print('hood', np.linalg.norm((crown - h.grip('L'))[w > .9], axis=1).max().round(2), h.shift('L', crown - h.grip('L'), w))
    wrist = h.pos[:, P.HA['L']] * .8 + h.pos[:, P.EL['L']] * .2; w = P.during(t, .90, 1.10, .14); print('claws', f.shift('L', wrist - f.grip('L'), w))
    import wrists
    held = .10 - .07 * P.during(t, .72, 1.12, .12); wrists.sound(h.pos, h.rot, [.36, 1.12], held); wrists.sound(f.pos, f.rot, [.36], .10 - .07 * P.during(t, .90, 1.10, .14))
    # the edge goes through: his arm in passing, his neck on the way back
    arm = f.pos[:, P.SH['R']] * .35 + f.pos[:, P.EL['R']] * .65; d, u = near(arm, h.grip('R'), h.blade('R')); print('arm off by', d[F(.36)].round(2), 'along', u[F(.36)].round(2)); f.shift('R', -np.repeat(d[F(.36)][None], f.n, 0) , P.during(t, .30, .40, .16))
    neck = f.pos[:, P.NECK] * .55 + f.pos[:, P.HEAD_] * .45; through(h, neck, P.during(t, 1.08, 1.17, .14), 'neck', [.36, 1.12], held, i=F(1.12))
def twin(m):
    import pairs as P
    o = P.Man.__new__(P.Man); o.__dict__.update(m.__dict__); o.pos, o.rot = m.pos.copy(), m.rot.copy(); return o
def mix(a, b, w):
    """a becomes b as far as w says, joint by joint."""
    import pairs as P, numpy as np
    A, B = (P.Q.from_matrix(x.rot.reshape(-1, 3, 3)) for x in (a, b)); root = a.pos[:, 0] * (1 - w)[:, None] + b.pos[:, 0] * w[:, None]; a.rot = (A * P.Q.from_rotvec((A.inv() * B).as_rotvec() * np.repeat(w, 77)[:, None])).as_matrix().reshape(a.rot.shape); a.stand(a.off, root)
def hilt(h, w, back=-.115):
    """The left hand on the hilt behind the right, as far as the arm reaches."""
    import pairs as P, numpy as np, wrists
    b = h.blade('R'); y = h.grip('R') + b * back; far = np.linalg.norm(y - h.pos[:, P.SH['L']], axis=1) > .565; k = np.array([1, 2, 3, 4, 3, 2, 1]) / 16; far = np.array([far[max(0, i - 3):i + 4].any() for i in range(h.n)]); w = w * np.convolve(np.pad(1. - far, 3, 'edge'), k, 'valid')
    _, _, H, E, R = wrists.ease_in(h.pos, h.rot, 'L', np.full(h.n, .08), blade=False, hilt=(y, b, w)); wrists.put(h.pos, h.rot, 'L', H, E, R)
def through(h, spot, w, note, hits, free=None, far=.8, i=None, least=0):
    """The blade is carried sideways until it runs through that spot, no more than `far` from the hand, and the wrists are put right again; and once more, for that moves it."""
    import wrists, numpy as np
    i = int(w.argmax()) if i is None else i
    for k in range(3):
        b = h.blade('R'); d, u = near(spot, h.grip('R'), b); print(note, 'off by', d[i].round(2), 'along', u[i].round(2)); h.shift('R', d + b * (np.maximum(0, u - far) - np.maximum(0, least - u)), w) if len(np.flatnonzero(w > .5)) > 8 else h.shift('R', np.repeat((d + b * (np.maximum(0, u - far) - np.maximum(0, least - u)))[i][None], h.n, 0), w); wrists.sound(h.pos, h.rot, hits, free)
    d, u = near(spot, h.grip('R'), h.blade('R')); print(note, 'end off by', d[i].round(2), 'along', u[i].round(2))
def onward(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); f.kneel(f.off, t, (.03, .3), .35, 99, 100); f.pose(f.off, r(t, .62, .86), P.pinned(t, 1.34, 1.46), hip=.14)
    for s_, k in (('R', -1), ('L', 1)): face = f.pos[:, P.HEAD_] + f.rot[:, P.CHEST][:, :, 2] * .34 + up * .08 + np.cross(up, f.rot[:, P.CHEST][:, :, 2]) * (.14 * k); f.shift(s_, face - f.grip(s_), P.during(t, .34, .62, .14))
    # under his boots from the moment he lands, and then a last few hands' breadths of its own
    chest = f.pos[:, P.CHEST]; want = (h.pos[:, 0] - chest) * [1, 0, 1] + [0, 0, .02]; a = F(1.14); v = (want[a] - want[a - 3]) * 10; T = np.maximum(t - t[a], 0); want[a:] = want[a] + v * (.2 * (1 - np.exp(-T[a:] / .2)))[:, None]; f.move(want * r(t, .56, .70)[:, None])
    top = f.pos[:, P.CHEST, 1] + .12; feet = h.pos[:, :, 1].min(1); w = P.during(t, .66, 1.16, .1); print('boots', (top - feet)[F(.7)].round(2), (top - feet)[F(.96)].round(2), (top - feet)[F(1.1)].round(2)); h.move(np.outer((top - feet) * w, up)); low = h.pos[:, :, 1].min(1); h.move(np.outer(np.maximum(0, .02 - low), up))
    k = r(t, 1.14, 1.34)[:, None]; spot = (f.pos[:, P.CHEST] * .6 + f.pos[:, P.NECK] * .4) * (1 - k) + f.pos[:, P.HEAD_] * k; two = P.during(t, .45, 1.42, .14)
    wrists.sound(h.pos, h.rot, [.96, 1.36]); through(h, spot, P.during(t, .94, 1.34, .14), 'heart', [.96, 1.15, 1.36], None, .7, F(1.0)); hilt(h, two); wrists.say(h.pos, h.rot, 'end ')
def spitted(t):
    """Folded over a blade. Clawing at it while he is run backwards; hanging from it when he is up; flung out as he comes down."""
    import numpy as np, pairs as P
    def of(a, sd, nm):
        z = np.zeros(len(t)); up = P.rise(t, 1.26, 1.62); down = P.rise(t, 1.70, 1.90); run = (1 - up) * np.sin(t * 13 + (0 if sd < 0 else 2.7)); fold = 34 + 14 * up - 70 * down
        if a == 'Hips': return P.turn(z - 14 + 6 * up)
        if a == 'Spine1': return P.turn(fold * .35)
        if a in ('Spine2', 'Chest'): return P.turn(fold * (.7 if a == 'Spine2' else 1))
        if a.startswith('Neck') or a in ('Head', 'HeadEnd', 'Jaw', 'LeftEye', 'RightEye'): return P.turn(fold * 1.35 + 6 * np.sin(t * 17) * (1 - up))
        if nm == 'Leg': return P.turn(z - 42 + 12 * run - 16 * up + 50 * down, 0, -sd * 8)
        if nm == 'Shin': return P.turn(z - 6 + 18 * run + 14 * up + 20 * down, 0, -sd * 6)
        if nm == 'Foot' or nm.startswith('Toe'): return P.turn(z + 10 + 30 * up)
        if nm == 'Shoulder': return P.turn(fold * .8, 0, sd * 4)
        if a.startswith(('Left', 'Right')): return P.turn(z - 58 - 20 * up + 90 * down, 0, sd * (46 - 10 * down)) if nm == 'Arm' else P.turn(z - 84 - 6 * up + 96 * down, 0, sd * (58 - 20 * down))
        return P.turn(z)
    return of
def lifted(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); on = r(t, .34, .46); two = P.during(t, .28, 2.44, .14); wrists.sound(h.pos, h.rot, [.42, 1.94]); hilt(h, two); wrists.say(h.pos, h.rot, 'end ')
    f.kneel(f.off, t, (.03, .3), 99, 99, 100); f.pose(f.off, on, spitted(t), hip=.86); b, g = h.blade('R'), h.grip('R'); belly = lambda: f.pos[:, 1] * .7 + f.pos[:, 2] * .3
    pitch = np.arctan2(b[:, 1], np.linalg.norm(b[:, [0, 2]], axis=1) * np.sign(b[:, 2])); pitch = np.unwrap(pitch); print('pitch', np.degrees(pitch[[F(.5), F(1.6), F(1.82), F(1.94)]]).round()); a = -pitch * on * (t < 5); M = P.Q.from_rotvec(np.outer(a, [1., 0, 0])).as_matrix(); c = belly()[:, None].copy(); f.pos = c + np.einsum('tij,tkj->tki', M, f.pos - c); f.rot = M[:, None] @ f.rot
    deep = .30 + .34 * r(t, 1.80, 1.94); f.move((g + b * deep[:, None] - belly()) * on[:, None]); low = f.pos[:, :, 1].min(1); f.move(np.outer(np.maximum(0, .03 - low), up))
    laid = twin(f); laid.pos[:, 0] = f.pos[F(1.94), 0]; laid.pose(f.off, np.ones(len(t)), P.pinned(t, 1.6, 2.02), hip=.13); mix(f, laid, r(t, 1.90, 2.0))
def third(i, gap, h, D=None):
    """The other foe of a pair, read and written here."""
    import sys, os, pairs as P
    D = sys.argv[1]; q = f'finish/{i}/foe2'; seed = (os.environ.get('SEED', '00') + '00')[2]; m = P.Man(f"{D}/{q.replace('/', '-')}_{seed}.npz", S[q], 1, gap); m.off = h.off; return m, lambda: m.save(f"{D}/{q.replace('/', '-')}_7.npz", S[q]['hit'])
def shears(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); g, keep = third('shears', 3.65, h); two = P.during(t, .5, 1.04, .12)
    f.kneel(f.off, t, (.03, .3), 99, 1.72, 2.2)
    # the shoulder is where the boot is: he gives under it, and is thrust down when it leaves him
    bow = 26 * P.during(t, .46, .72, .1) * 1.0; ax = P.unit(f.rot[:, P.CHEST][:, :, 0] * [1, 0, 1]); low = set(range(67, 77))
    for j, w in ((1, .4), (2, .35), (3, .25)):
        o = [i for i in range(j, 77) if i not in low]; M = P.Q.from_rotvec(np.radians(bow * w)[:, None] * ax).as_matrix(); c = f.pos[:, j].copy(); f.pos[:, o] = c[:, None] + np.einsum('tij,tkj->tki', M, f.pos[:, o] - c[:, None]); f.rot[:, o] = M[:, None] @ f.rot[:, o]
    foot = {s: h.pos[:, P.AT[n + 'Foot']] for s, n in (('L', 'Left'), ('R', 'Right'))}; a = F(.5); s_ = min(foot, key=lambda s: np.linalg.norm((foot[s][a] - f.pos[a, P.SH['L']]) * [1, .3, 1])); sh = min(('L', 'R'), key=lambda q: np.linalg.norm((foot[s_][a] - f.pos[a, P.SH[q]]) * [1, 0, 1])); print('stair', s_, 'on', sh, (foot[s_][a] - f.pos[a, P.SH[sh]]).round(2))
    want = f.pos[:, P.SH[sh]] + up * .16; w = P.during(t, .46, .60, .12); by = want - foot[s_]; h.move(by * w[:, None] * [1, 1, 1]); low_ = h.pos[:, :, 1].min(1); h.move(np.outer(np.maximum(0, .02 - low_), up))
    wrists.sound(h.pos, h.rot, [.92, 1.5]); hilt(h, two)
    # down through the collar into the breast: he comes to the edge, and goes down with it
    spot = lambda: g.pos[:, P.NECK] * .5 + g.pos[:, P.CHEST] * .5; i = F(.92); d, u = near(spot(), h.grip('R'), h.blade('R')); print('collar off', d[i].round(2), 'along', u[i].round(2)); g.move(np.outer(r(t, .5, .92), (-d[i] + h.blade('R')[i] * (.62 - u[i])) * [1, 0, 1]))
    g.kneel(g.off, t, (1.08, 1.28), 99, 1.75, 2.25)
    neck = f.pos[:, P.NECK] * .5 + f.pos[:, P.HEAD_] * .5; d, u = near(neck, h.grip('R'), h.blade('R')); i = F(1.5); print('neck off', d[i].round(2), 'along', u[i].round(2)); h.move(np.outer(P.during(t, 1.42, 1.62, .3), d[i] * [1, 0, 1])); h.shift('R', np.repeat(d[i][None] * [0, 1, 0], h.n, 0), P.during(t, 1.44, 1.56, .14)); wrists.sound(h.pos, h.rot, [.92, 1.5]); hilt(h, two); wrists.say(h.pos, h.rot, 'end '); d, u = near(neck, h.grip('R'), h.blade('R')); print('neck off', d[i].round(2), 'along', u[i].round(2)); keep()
def ahead(f):
    """Turns the foe about, to stand with his back to Dante; `keep` with it, for the game sets him down so."""
    import numpy as np, pairs as P
    R = P.about(np.array([np.pi]))[0]; f.pos = (f.pos - [0, 0, f.gap]) @ R.T + [0, 0, f.gap]; f.rot = R @ f.rot; f.back = 0
def carried(t, stab, down, laid, flat):
    """Run through from behind, he arches; then there is nothing in him: he is let down backward till he lies in an arm, and at the last on the stones."""
    import numpy as np, pairs as P
    def of(a, sd, nm):
        z = np.zeros(len(t)); arch = P.during(t, stab, stab + .35, .1); sag = P.rise(t, stab + .3, down); lie = P.rise(t, laid, flat); trunk = -12 * arch - 60 * sag - 28 * lie; late = P.rise(t, down - .5, down + .25)
        if a == 'Hips': return P.turn(trunk + 10 * arch, 0, 0)
        if a in ('Spine1', 'Spine2', 'Chest'): return P.turn(trunk - {'Spine1': 4, 'Spine2': 10, 'Chest': 16}[a] * arch + {'Spine1': 0, 'Spine2': 4, 'Chest': 8}[a] * sag * (1 - lie), 0, 0)
        if a.startswith('Neck') or a in ('Head', 'HeadEnd', 'Jaw', 'LeftEye', 'RightEye'): return P.turn(trunk - 26 * arch - 8 * sag * (1 - lie), -14 * late, 0)
        if nm == 'Leg': return P.turn(8 * arch - 52 * np.sin(np.pi * np.clip(sag, 0, 1) * .5) - (36 if sd < 0 else 62) * late, 0, -sd * (6 + 9 * late))
        if nm == 'Shin': return P.turn(14 * arch + 62 * sag * (1 - late) - (84 if sd < 0 else 62) * late, 0, -sd * (4 + 8 * late))
        if nm == 'Foot' or nm.startswith('Toe'): return P.turn(24 * arch + 30 * sag * (1 - late) - 62 * late, sd * 30 * late)
        if nm == 'Shoulder': return P.turn(trunk * .8)
        if a.startswith(('Left', 'Right')): return P.turn(-46 * arch * (1 - late), 0, sd * (30 * arch + (72 - 14 * late if nm == 'Arm' else 78 - (40 if sd > 0 else 20) * late) * (1 - arch)))
        return P.turn(z)
    return of
def pazzi(h, f, t):
    import numpy as np, pairs as P, wrists
    F = lambda x: int(round(x * 30)); r = P.rise; up = np.array([0, 1., 0]); ahead(f); stab, down, laid, flat = .72, 2.25, 4.45, 4.95
    f.pose(f.off, r(t, .62, .78), carried(t, stab, down, laid, flat), hip=.94 - .40 * r(t, 1.05, 1.75) - .41 * r(t, 1.55, down)); wrists.sound(h.pos, h.rot, [stab], np.where((t > 2.15) & (t < 4.8), 99., .1) * 1.0)
    # beside the spine and out under the ribs; from then on he hangs on that arm
    heart = lambda: f.pos[:, P.CHEST] * .75 + f.pos[:, 2] * .25 + np.array([-.05, 0, 0]); through(h, heart(), P.during(t, .66, 1.10, .12), 'heart', [stab], None, .75, F(.78), .36)
    knee = h.pos[:, P.ROOT] * [1, 0, 1]; fw = P.unit(h.rot[:, P.ROOT][:, :, 2] * [1, 0, 1]); want = knee + fw * .60 + np.array([.10, 0, 0]); neck = lambda: f.pos[:, P.NECK]; w = r(t, 1.05, down); f.move(((want - neck()) * [1, 0, 1]) * w[:, None])
    trunk = [i for i in range(77) if not P.SOMA[i].startswith(('LeftHand', 'RightHand', 'LeftFore', 'RightFore'))]; low = f.pos[:, trunk, 1].min(1); f.move(np.outer(np.maximum(0, .05 - low), up))
    for s_ in 'LR': y = f.pos[:, P.HA[s_], 1]; f.shift(s_, np.outer(np.maximum(0, .06 - y), up), P.during(t, 1.6, 99, .3))
    mouth = f.pos[:, P.HEAD_] + f.rot[:, P.HEAD_][:, :, 2] * .13 + f.rot[:, P.HEAD_][:, :, 1] * .02; nape = neck() - f.rot[:, P.CHEST][:, :, 2] * .09; k = r(t, 1.2, 1.75)[:, None]; g = mouth * (1 - k) + nape * k; print('mouth', h.shift('L', g - h.grip('L'), P.during(t, .58, laid + .25, .18)))
    # the palm goes down over the face and comes to rest on the breast
    face = f.pos[:, P.HEAD_] + f.rot[:, P.HEAD_][:, :, 2] * .15; brow = face + f.rot[:, P.HEAD_][:, :, 1] * .12; chin = face - f.rot[:, P.HEAD_][:, :, 1] * .07; breast = f.pos[:, P.CHEST] + f.rot[:, P.CHEST][:, :, 2] * .19
    a, b = r(t, 2.62, 2.95)[:, None], r(t, 3.0, 3.35)[:, None]; g = (brow * (1 - a) + chin * a) * (1 - b) + breast * b + up * .05 * (1 - r(t, 2.45, 2.62))[:, None]; R = np.repeat(P.hand(np.array([1., 0, 0]), np.array([0, -.35, .94]), 'R')[None], h.n, 0); w = P.during(t, 2.55, 4.35, .3); print('palm', P.reach(h.pos, h.rot, 'R', g - np.einsum('tij,j->ti', R, P.grip('R')), R, w))
    wrists.sound(h.pos, h.rot, [stab], np.where((t > .6) & (t < 4.6), .03, .1)); i = F(2.15); print('planted', (h.grip('R')[i] * [-1, 1, -1]).round(3), (h.blade('R')[i] * [-1, 1, -1]).round(3), 'taken', (h.grip('R')[F(4.8)] * [-1, 1, -1]).round(3)); f.pos -= [0, 0, f.gap]
PAIRS = {'lantern': (lantern, 1.6, 1, 1), 'onward': (onward, 2.2, 1, 1), 'lifted': (lifted, 1.3, 1, 1), 'shears': (shears, 1.5, 1, 1), 'pazzi': (pazzi, 1.6, 1, 1)}
