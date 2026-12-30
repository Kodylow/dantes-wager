"""Dante's sword, choreographed with the whole man. Where the hand is and how the steel lies in it comes from the table of cuts in tools/assets/combo.py, which is measured to go through what stands before him; here the rest of him is drawn, for it is the rest of him that cuts.
Each blow is a step and a turn. The back foot pushes, the hips come round before the chest, the chest before the arm, and the weight ends on the other foot. Feet are written where they stand on the ground (right, up, forward, toes down) and not against him: a foot that is not named as stepping cannot move.
A key: (second, the place he has got to going forward, feet, pose)."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets'))
from types import SimpleNamespace as Clip
import numpy as np, combo
from motion import path
F = lambda l, r: dict(LF=l[:3], fL=l[3] if len(l) > 3 else 0, RF=r[:3], fR=r[3] if len(r) > 3 else 0)
# Where the feet stand, one after another: each has its place on the ground until it is lifted.
A = F((-.17, .11, .17), (.19, .11, -.17)); A1 = F((-.17, .11, .17), (.19, .13, -.17, 18))
B = F((-.17, .16, .17, 40), (.24, .11, .84)); B1 = F((-.17, .19, .17, 50), (.24, .11, .84))
C = F((-.26, .11, 1.42), (.24, .16, .84, 38)); C1 = F((-.26, .11, 1.42), (.24, .19, .84, 50))
D = F((-.26, .15, 1.42, 35), (.27, .11, 1.92)); D1 = F((-.26, .13, 1.42, 20), (.27, .11, 1.92)); D2 = F((-.26, .17, 1.42, 45), (.27, .11, 1.92))
E = F((-.24, .11, 2.86), (.27, .17, 1.92, 45)); E1 = F((-.24, .11, 2.86), (.27, .20, 1.92, 55)); Z = F((-.17, .11, 2.86), (.19, .11, 2.52))
fly = lambda foot, x, y, z, toe=20: {foot + 'F': (x, y, z), 'f' + foot: toe}
COMBO = [
 (0, 0, A, dict(hip=(.0, .92, 0), H=(2, 10, 0), C=(2, 14, 0), N=(2, -8, 0), LH=(-.32, .88, .08))),
 (.45, .02, A, dict(hip=(.03, .89, -.05), H=(4, 28, 1), C=(4, 46, 4), N=(2, -2, 0), LH=(-.24, 1.02, .28))),
 # The first: wound to the right over the back foot, the off hand out before him; the right foot goes through and the hips throw the arm.
 (.75, .06, A1, dict(hip=(.05, .84, -.06), H=(5, 44, 2), C=(5, 76, 8), N=(3, 2, 2), LH=(-.10, 1.18, .46), eL=(-.6, -.1, .2))),
 (.88, .28, {**A, **fly('R', .22, .20, .42, 25)}, dict(hip=(.0, .83, .02), H=(6, 4, 0), C=(8, 42, 4), N=(4, 0, 0), LH=(-.26, 1.14, .30))),
 (1.00, .52, B, dict(hip=(-.02, .845, .04), H=(8, -20, -1), C=(12, 2, -5), N=(5, -2, 0), LH=(-.52, 1.06, -.04), eL=(-.6, -.1, -.9))),
 (1.12, .62, B, dict(hip=(-.02, .845, .06), H=(8, -34, -2), C=(14, -40, -8), N=(6, -4, 0), LH=(-.52, .98, -.20))),
 # What is left of it winds him to the left; he sinks into the front leg and comes back out of it.
 (1.29, .70, B1, dict(hip=(.03, .84, .08), H=(8, -40, -2), C=(12, -76, -8), N=(5, -8, 0), LH=(-.42, .96, -.24))),
 (1.43, .92, {**B, **fly('L', -.24, .21, .92, 25)}, dict(hip=(.02, .82, .02), H=(6, -8, 0), C=(9, -46, -4), N=(4, -2, 0), LH=(-.44, 1.00, .10))),
 (1.55, 1.13, C, dict(hip=(.0, .85, .06), H=(8, 18, 1), C=(12, -6, 6), N=(5, 0, 0), LH=(-.44, 1.02, .02), eL=(-.7, -.1, -.8))),
 (1.66, 1.22, C, dict(hip=(.0, .85, .06), H=(9, 30, 2), C=(16, 36, 10), N=(6, 4, 0), LH=(-.36, 1.04, .22))),
 # Down on both legs with the blade behind him, and up from the ground through him.
 (1.88, 1.30, C1, dict(hip=(.03, .77, .04), H=(12, 38, 3), C=(20, 62, 12), N=(2, 2, 0), LH=(-.14, 1.00, .46), eL=(-.7, -.1, .1))),
 (1.99, 1.42, {**C, **fly('R', .27, .17, 1.40, 20)}, dict(hip=(.02, .76, .06), H=(10, 14, 0), C=(16, 34, 6), N=(0, 0, 0), LH=(-.30, 1.04, .30))),
 (2.09, 1.58, D, dict(hip=(-.02, .88, .06), H=(2, -10, -2), C=(0, 2, -4), N=(-2, 0, 0), LH=(-.50, 1.02, .02), eL=(-.7, -.1, -.8))),
 (2.29, 1.68, D1, dict(hip=(.03, .92, -.04), H=(-2, 14, 1), C=(-6, 42, 6), N=(4, -2, 0), LH=(-.32, 1.18, .30), eL=(-.8, .1, .2))),
 # The arm is already up: it comes straight back across, off the same foot.
 (2.45, 1.78, D2, dict(hip=(-.02, .86, .08), H=(8, -22, -2), C=(14, -4, -8), N=(6, 0, 0), LH=(-.52, 1.04, -.06), eL=(-.6, -.1, -.9))),
 (2.71, 1.88, D2, dict(hip=(.03, .86, .08), H=(8, -36, -2), C=(12, -66, -8), N=(5, -8, 0), LH=(-.44, 1.02, -.10))),
 # Both hands on it, the whole of him strung up like a bow, a long step, and everything comes down with the front foot.
 (2.93, 1.98, {**D, **fly('L', -.24, .26, 1.80, 15)}, dict(hip=(.03, .93, .02), H=(-4, -14, 0), C=(-12, -24, 0), N=(6, -2, 0), LH=(-.24, 1.34, .20), eR=(.9, .3, .2), eL=(-.9, .3, .2))),
 (3.11, 2.20, {**D, **fly('L', -.24, .32, 2.40, 5)}, dict(hip=(.02, .95, .02), H=(-8, 4, 0), C=(-20, 4, 0), N=(10, 0, 0), eR=(1, .3, .2), eL=(-1, .3, .2))),
 (3.25, 2.42, {**D, **fly('L', -.24, .17, 2.80, 0)}, dict(hip=(.0, .84, .04), H=(12, 0, 0), C=(16, 2, 0), N=(8, 0, 0), eR=(.9, -.1, .1), eL=(-.9, -.1, .1))),
 (3.33, 2.50, E, dict(hip=(.0, .75, .06), H=(20, -4, 0), C=(34, -2, 0), N=(8, 0, 0), eR=(.8, -.4, -.3), eL=(-.8, -.4, -.3))),
 (3.52, 2.54, E1, dict(hip=(.0, .66, .06), H=(26, -4, 0), C=(50, -4, 0), N=(2, 0, 0), eR=(.8, -.2, -.4), eL=(-.8, -.2, -.4))),
 (3.80, 2.54, E1, dict(hip=(.0, .68, .04), H=(22, -2, 0), C=(42, -2, 0), N=(-6, 0, 0), eR=(.8, -.2, -.4), eL=(-.8, -.2, -.4))),
 (4.35, 2.66, {**E, **fly('R', .22, .18, 2.30, 20)}, dict(hip=(.0, .84, .02), H=(8, 6, 0), C=(12, 10, 0), N=(0, -4, 0), LH=(-.30, .98, .16))),
 (4.85, 2.69, Z, dict(hip=(.0, .92, 0), H=(2, 10, 0), C=(2, 14, 0), N=(2, -8, 0), LH=(-.32, .88, .08))),
]
# The heavy. He takes the time to be seen gathering it: down over the back foot, the hands up behind the shoulder, one breath, and then the foot, the hips, the chest and the steel, in that order, from the shoulder out through the hip.
G = F((-.17, .11, .17), (.19, .11, -.17)); G1 = F((-.17, .11, .17), (.19, .15, -.17, 25)); K = F((-.17, .16, .17, 40), (.27, .11, 1.08)); K1 = F((-.17, .20, .17, 52), (.27, .11, 1.08)); KZ = F((-.17, .11, 1.42), (.27, .11, 1.08))
HEAVY = [
 (0, 0, G, dict(hip=(.0, .92, 0), H=(2, 10, 0), C=(2, 14, 0), N=(2, -8, 0), LH=(-.32, .88, .08))),
 (.55, -.05, G, dict(hip=(.05, .84, -.06), H=(6, 40, 3), C=(6, 62, 8), N=(3, 0, 2), LH=(.10, 1.06, .34), eL=(-.6, -.1, .4))),
 (.85, .04, G, dict(hip=(.05, .87, -.08), H=(0, 48, 3), C=(-6, 74, 6), N=(5, 2, 0), eR=(1, .2, -.3), eL=(-.5, .2, .7))),
 (.97, .36, {**G, **fly('R', .23, .22, .52, 20)}, dict(hip=(.0, .86, .02), H=(4, 14, 1), C=(0, 50, 2), N=(5, 0, 0), eR=(1, .1, -.1), eL=(-.7, .1, .6))),
 (1.09, .70, K, dict(hip=(-.02, .80, .05), H=(12, -18, -2), C=(20, 4, -5), N=(7, -2, 0))),
 (1.17, .82, K, dict(hip=(-.03, .77, .07), H=(15, -32, -3), C=(28, -28, -9), N=(8, -4, 0))),
 (1.29, .90, K1, dict(hip=(-.02, .75, .08), H=(16, -40, -3), C=(32, -60, -10), N=(4, -6, 0))),
 (1.60, .94, K1, dict(hip=(-.01, .78, .06), H=(13, -34, -2), C=(24, -48, -7), N=(-2, -6, 0))),
 (1.95, 1.12, {**K, **fly('L', -.18, .17, .86, 20)}, dict(hip=(.0, .86, .02), H=(6, -6, 0), C=(10, -10, 0), N=(0, -6, 0), LH=(-.30, .96, .14))),
 (2.55, 1.25, KZ, dict(hip=(.0, .92, 0), H=(2, 10, 0), C=(2, 14, 0), N=(2, -8, 0), LH=(-.32, .88, .08))),
]
# Out of the parry: the point drops behind the hand, the hand behind the hip, and then his whole weight goes in after it. In there he does not stand still: he shoves on until they are breast to breast, wrenches it round and out, and steps past.
# Seen in black: at the back of it he stands side on, the off hand out at the man and the steel laid along his ribs behind it; in it he is one line from the back heel to the point, the off arm flung out behind; and he draws it out wide to his right, with air on both sides of the blade.
combo.CHAINS['riposte'].update(top=[.3, .70, .98], keys=[(0, (-.05, 1.3, .42), (.5, .7, .5)), (.28, (.46, 1.24, -.20), (-.10, .02, 1)), (.36, (.46, 1.24, -.16), (-.08, .02, 1)), (.5, (.14, 1.30, .74), (0, -.02, 1)), (.70, (.14, 1.26, .76), (0, -.05, 1)), (.86, (.42, 1.24, .24), (.10, .0, 1)), (.98, (.68, 1.20, .14), (.80, .02, .60)), (1.18, (.66, 1.02, .08), (.75, -.40, .52)), (1.65, *combo.LOW), (1.9, *combo.LOW)])
R1 = F((-.17, .16, .17, 40), (.28, .11, 1.12)); R2 = F((-.17, .21, .17, 55), (.28, .11, 1.12)); RZ = F((-.20, .11, 1.42), (.28, .11, 1.12))
RIPOSTE = [
 (0, 0, A, dict(hip=(.0, .88, .02), H=(4, -6, 0), C=(4, -16, -2), N=(4, 4, 0), LH=(-.34, 1.02, .22))),
 (.28, -.05, A1, dict(hip=(.05, .82, -.08), H=(4, 46, 2), C=(0, 84, 5), N=(3, 0, 0), LH=(-.14, 1.36, .62), eL=(-.6, -.2, .2))),
 (.38, .22, {**A, **fly('R', .25, .20, .50, 15)}, dict(hip=(.0, .81, .02), H=(8, 16, 0), C=(8, 50, 2), N=(4, 0, 0), LH=(-.42, 1.26, .36))),
 (.50, .56, R1, dict(hip=(-.02, .76, .08), H=(12, -26, -2), C=(18, -46, -5), N=(6, 6, 0), LH=(-.56, 1.14, -.40), eL=(-.6, -.2, -.9))),
 (.70, .74, R2, dict(hip=(-.02, .77, .10), H=(13, -32, -2), C=(21, -54, -6), N=(8, 8, 0), LH=(-.58, 1.10, -.42), eL=(-.6, -.2, -.9))),
 (.98, .84, R2, dict(hip=(.03, .82, .02), H=(4, 20, 2), C=(2, 46, 5), N=(4, -6, 0), LH=(-.54, 1.06, .22), eL=(-.8, -.2, -.3))),
 (1.26, 1.02, {**R1, **fly('L', -.20, .18, .82, 20)}, dict(hip=(.01, .87, .02), H=(3, 20, 0), C=(3, 38, 2), N=(2, -12, 0), LH=(-.42, .98, .20))),
 (1.90, 1.20, RZ, dict(hip=(.0, .92, 0), H=(2, 10, 0), C=(2, 14, 0), N=(2, -8, 0), LH=(-.32, .88, .08))),
]
# A man behind him. The head finds him first, over the right shoulder; the left foot stays and turns on its ball, the right foot opens round behind him, the hips follow it, and the blade, left lying at his left hip, comes last and is thrown across by all of it. Written as he stands at the end: he begins with his back to the man and turns to his right.
# `YAW` is that turn. The game turns him itself (T of `swing` in fight.ts, 22 radians a second), so clip.py takes just this much out of the clip again.
YAW = dict(about=[(0, np.pi), (.25, np.pi), (.60, .0), (2, 0)])
combo.CHAINS['about'] = dict(sec=2., hit=[.62], top=[.28, .86], way=[(-1, 0, 0)], yaw=YAW['about'], go=(0, 1, 0), path=[(0, -.29, 0), (.25, -.27, .0), (.47, -.12, .16), (.62, .0, .34), (.8, .02, .46), (1.3, .02, .60), (2, .0, .68)],
  keys=[(0, *combo.LOW), (.14, (.12, .94, .36), (-.35, -.1, .9)), (.28, (-.34, 1.04, .22), (-.75, .05, -.65)), (.50, (-.28, 1.12, .48), (-.9, .1, .35)), (.62, (.10, 1.18, .64), (-.1, .05, 1)), (.71, (.44, 1.18, .48), (.8, .08, .55)), (.86, (.60, 1.10, .06), (.7, -.05, -.7)), (1.1, (.54, .98, .04), (.65, -.35, -.4)), (1.7, *combo.LOW), (2, *combo.LOW)])
P0 = F((-.11, .11, -.17), (-.47, .11, .17)); P1 = F((-.11, .13, -.17, 18), (-.47, .11, .17)); P2 = F((-.13, .15, -.15, 32), (.25, .11, .72)); P3 = F((-.13, .18, -.12, 45), (.25, .11, .72)); P4 = F((-.17, .11, 1.02), (.19, .11, .72))
ABOUT = [
 (0, (-.29, 0), P0, dict(hip=(.0, .92, 0), H=(2, 10, 0), C=(2, 14, 0), N=(2, -8, 0), LH=(-.32, .88, .08))),
 (.28, (-.27, .01), P1, dict(hip=(.0, .85, .0), H=(5, -6, 0), C=(8, -52, -4), N=(4, 58, 0), LH=(-.44, 1.04, .02), eL=(-.6, -.1, -.9))),
 (.45, (-.14, .14), {**P1, **fly('R', .16, .23, .48, 15)}, dict(hip=(.0, .82, .0), H=(6, 10, 2), C=(8, -44, -2), N=(4, 48, 0), LH=(-.50, 1.10, .06), eL=(-.6, -.1, -.9))),
 (.62, (.0, .34), P2, dict(hip=(.0, .82, .04), H=(8, 18, 2), C=(11, -4, 5), N=(5, 6, 0), LH=(-.50, 1.06, -.06), eL=(-.7, -.1, -.8))),
 (.74, (.02, .43), P2, dict(hip=(.0, .82, .05), H=(9, 32, 3), C=(14, 38, 9), N=(5, -20, 0), LH=(-.40, 1.02, .16))),
 (.90, (.02, .49), P3, dict(hip=(.02, .82, .04), H=(8, 38, 3), C=(12, 60, 9), N=(3, -26, 0), LH=(-.22, 1.04, .38), eL=(-.7, -.2, .2))),
 (1.15, (.02, .56), {**P3, **fly('L', -.18, .19, .52, 20)}, dict(hip=(.0, .87, .02), H=(5, 26, 1), C=(7, 38, 4), N=(2, -16, 0), LH=(-.28, 1.0, .24))),
 (1.55, (.0, .67), P4, dict(hip=(.0, .92, 0), H=(2, 12, 0), C=(3, 18, 0), N=(2, -8, 0), LH=(-.32, .9, .10))),
 (2., (.0, .68), P4, dict(hip=(.0, .92, 0), H=(2, 10, 0), C=(2, 14, 0), N=(2, -8, 0), LH=(-.32, .88, .08))),
]
# The parry. It is not a block: he goes to meet the blow, and his hips beat it aside, to his right or across to his left. What the beat leaves behind is the drawn-back arm of the riposte.
GUARD = ((.17, 1.32, .46), (-.62, .72, .25))
combo.CHAINS['beat'] = dict(sec=1.5, hit=[.16], top=[.28, .42, .82], way=[(-1, 0, 0)], go=(0, 1, 0), path=[(0, 0, 0), (.16, .0, .10), (.3, .02, .20), (.8, .02, .22), (1.5, .02, .22)],
  keys=[(0, *GUARD), (.16, (.16, 1.44, .56), (-.45, .86, .22)), (.27, (.46, 1.46, .44), (.45, .86, .22)), (.40, (.56, 1.36, .20), (.80, .58, .05)), (.62, (.46, 1.32, .02), (.30, .22, .92)), (.82, (.36, 1.32, -.04), (-.05, -.03, 1)), (1.2, (.36, 1.32, -.04), (-.05, -.03, 1)), (1.5, (.36, 1.32, -.04), (-.05, -.03, 1))])
combo.CHAINS['across'] = dict(sec=1.5, hit=[.16], top=[.28, .42, .9], way=[(1, 0, 0)], go=(0, 1, 0), path=[(0, 0, 0), (.16, .0, .10), (.3, -.02, .20), (.8, -.02, .22), (1.5, -.02, .22)],
  keys=[(0, *GUARD), (.16, (.18, 1.42, .56), (.15, .96, .22)), (.27, (-.16, 1.42, .52), (-.55, .80, .22)), (.40, (-.30, 1.34, .34), (-.86, .48, -.10)), (.66, (-.24, 1.30, .38), (-.45, .30, .84)), (1.0, (-.18, 1.28, .40), (-.15, .10, .98)), (1.5, (-.18, 1.28, .40), (-.15, .10, .98))])
Q0 = F((-.16, .11, .22), (.20, .11, -.24)); Q1 = {**Q0, **fly('L', -.17, .16, .36, -10)}; Q2 = F((-.18, .11, .52), (.20, .12, -.24, 12)); Q3 = F((-.18, .11, .52), (.20, .14, -.24, 22))
BEAT = [
 (0, 0, Q0, dict(hip=(.0, .86, -.02), H=(3, 14, 0), C=(4, 14, 0), N=(5, -8, 0), LH=(-.22, 1.24, .42), eL=(-.8, -.6, -.1))),
 (.16, .10, Q1, dict(hip=(.0, .84, .0), H=(5, -4, 0), C=(5, -16, -2), N=(5, 12, 0), LH=(-.26, 1.24, .38), eL=(-.8, -.6, -.1))),
 (.28, .19, Q2, dict(hip=(.0, .84, .03), H=(5, 20, 1), C=(3, 36, 3), N=(5, -20, 0), LH=(-.40, 1.14, .20), eL=(-.8, -.4, -.4))),
 (.42, .21, Q2, dict(hip=(.01, .86, .02), H=(3, 30, 1), C=(-2, 58, 4), N=(5, -30, 0), LH=(-.38, 1.12, .26), eL=(-.8, -.4, -.2))),
 (.82, .22, Q3, dict(hip=(.04, .83, -.05), H=(4, 40, 2), C=(2, 74, 5), N=(3, -30, 0), LH=(-.14, 1.28, .50), eL=(-.6, -.2, .2))),
 (1.5, .22, Q3, dict(hip=(.04, .84, -.05), H=(4, 40, 2), C=(2, 74, 5), N=(3, -30, 0), LH=(-.14, 1.28, .50), eL=(-.6, -.2, .2))),
]
ACROSS = [
 (0, 0, Q0, dict(hip=(.0, .86, -.02), H=(3, 14, 0), C=(4, 14, 0), N=(5, -8, 0), LH=(-.22, 1.24, .42), eL=(-.8, -.6, -.1))),
 (.16, .10, Q1, dict(hip=(.0, .84, .0), H=(5, 20, 0), C=(5, 30, 2), N=(5, -16, 0), LH=(-.26, 1.18, .36), eL=(-.8, -.6, -.1))),
 (.28, .19, Q2, dict(hip=(.0, .83, .03), H=(6, -10, -1), C=(8, -24, -3), N=(5, 14, 0), LH=(-.46, 1.04, .10), eL=(-.8, -.3, -.6))),
 (.42, .21, Q2, dict(hip=(-.01, .83, .04), H=(6, -20, -1), C=(8, -46, -4), N=(4, 26, 0), LH=(-.48, 1.0, -.02), eL=(-.8, -.3, -.7))),
 (.90, .22, Q3, dict(hip=(.0, .84, .02), H=(5, -14, 0), C=(6, -34, -2), N=(4, 20, 0), LH=(-.42, 1.02, .10), eL=(-.8, -.4, -.4))),
 (1.5, .22, Q3, dict(hip=(.0, .85, .02), H=(5, -14, 0), C=(6, -34, -2), N=(4, 20, 0), LH=(-.42, 1.02, .10), eL=(-.8, -.4, -.4))),
]
# Between blows. Feet well apart, the weight low between them, the off hand out towards the man, and the steel out to his right with the point low: air on every side of it. It only breathes, and the weight goes a little from foot to foot.
WIDE = ((.50, .88, .14), (.62, -.36, .70))
combo.CHAINS['stance'] = dict(sec=6., hit=[3.], top=[1.5, 4.5], way=[(-1, 0, 0)], go=(0, 1, 0), free=1, path=[(0, 0, 0), (6., 0, 0)], keys=[(0, *WIDE), (1.5, (.51, .90, .13), (.62, -.33, .71)), (3., (.50, .87, .15), (.60, -.38, .70)), (4.5, (.51, .895, .13), (.63, -.34, .70)), (6., *WIDE)])
G0 = F((-.26, .11, .28), (.27, .13, -.34, 15)); _g = lambda x, y, c, n: dict(hip=(x, y, -.02), H=(5, 26, 0), C=(c, 32, 1), N=(4, -26, 0), LH=(-.40, 1.06 + (y - .84), .36), eL=(-.8, -.5, -.2))
STANCE = [(0, 0, G0, _g(.0, .84, 7, 0)), (1.5, 0, G0, _g(.03, .85, 5, 0)), (3., 0, G0, _g(-.02, .835, 8, 0)), (4.5, 0, G0, _g(.02, .848, 5, 0)), (6., 0, G0, _g(.0, .84, 7, 0))]
# The same answer in two other ways, for a man who parries well would see one thrust all day. The clock is that of the thrust.
# B, the draw: the blade goes up behind his right shoulder, is laid between the man's neck and collar with the hilt close to him, and then it is not swung but drawn: hips and chest turn away to the left and pull the whole length of the edge out through him, until the shoulder is towards him and the steel is out on the other side.
combo.CHAINS['draw'] = dict(sec=1.9, hit=[.50], top=[.28, .66, 1.45], way=[(1, 0, 0)], go=(0, 1, 0), path=[(0, 0, 0), (1.9, 0, 0)],
  keys=[(0, (.10, 1.3, .42), (.4, .8, .4)), (.28, (.50, 1.50, -.04), (.22, .80, -.55)), (.40, (.48, 1.50, .30), (-.05, .62, .78)), (.50, (.34, 1.38, .54), (-.52, .02, .85)), (.58, (.06, 1.30, .50), (-.12, -.04, 1)), (.66, (-.26, 1.22, .34), (.10, -.10, .99)), (.84, (-.42, 1.06, .12), (-.62, -.22, .75)), (1.10, (.06, .98, .42), (-.20, -.35, .92)), (1.45, *WIDE), (1.9, *WIDE)])
S1_ = F((-.17, .16, .17, 40), (.36, .11, .98)); S2_ = F((-.17, .20, .17, 52), (.36, .11, .98)); SZ = F((-.24, .11, 1.56), (.32, .13, .98, 15)); ready = dict(hip=(.0, .84, -.02), H=(5, 26, 0), C=(7, 32, 1), N=(4, -26, 0), LH=(-.40, 1.06, .36), eL=(-.8, -.5, -.2))
DRAW = [
 (0, 0, A, dict(hip=(.0, .88, .02), H=(4, 6, 0), C=(4, 4, 0), N=(4, 0, 0), LH=(-.34, 1.02, .22))),
 (.28, -.03, A1, dict(hip=(.05, .84, -.07), H=(2, 42, 3), C=(-6, 74, 6), N=(4, 2, 0), LH=(-.12, 1.34, .56), eL=(-.6, -.2, .2), eR=(1, .1, -.3))),
 (.39, .24, {**A, **fly('R', .32, .20, .46, 15)}, dict(hip=(.0, .84, .02), H=(4, 20, 1), C=(2, 48, 3), N=(5, 0, 0), LH=(-.34, 1.26, .40))),
 (.50, .52, S1_, dict(hip=(.02, .82, .05), H=(7, -6, -1), C=(9, 10, -2), N=(5, -2, 0), LH=(-.54, 1.16, .02), eL=(-.7, -.1, -.7))),
 (.66, .66, S2_, dict(hip=(.03, .82, .06), H=(7, -42, -3), C=(8, -74, -6), N=(4, 34, 0), LH=(-.46, 1.06, -.34), eL=(-.6, -.1, -.9))),
 (.84, .74, S2_, dict(hip=(.03, .83, .05), H=(5, -46, -2), C=(6, -84, -4), N=(4, 44, 0), LH=(-.40, 1.02, -.34), eL=(-.6, -.2, -.9))),
 (1.12, 1.00, {**S1_, **fly('L', -.22, .20, .92, 20)}, dict(hip=(.0, .85, .02), H=(4, -6, 0), C=(6, -14, 0), N=(4, 6, 0), LH=(-.46, 1.04, .10))),
 (1.45, 1.26, SZ, ready), (1.90, 1.27, SZ, ready)]
# C, the low one: he goes in under the man's arm with a long step, his back straight and his knee almost on the ground, and the hips throw the edge through the belly from his left to his right; he rises out of it still turning, the blade far out.
combo.CHAINS['under'] = dict(sec=1.9, hit=[.50], top=[.28, .66, 1.45], way=[(-1, 0, 0)], go=(0, 1, 0), path=[(0, 0, 0), (1.9, 0, 0)],
  keys=[(0, (-.05, 1.3, .42), (-.3, .8, .4)), (.28, (-.30, 1.02, .20), (-.82, .12, -.50)), (.40, (-.28, .94, .42), (-.70, .05, .70)), (.50, (-.12, .92, .60), (.24, .02, .97)), (.58, (.26, .94, .56), (.60, .06, .80)), (.66, (.54, .98, .34), (.92, .10, .38)), (.84, (.66, 1.04, .06), (.88, .12, -.45)), (1.12, (.60, .98, .06), (.86, -.15, .45)), (1.45, *WIDE), (1.9, *WIDE)])
U1 = F((-.17, .16, .17, 42), (.26, .11, 1.18)); U2 = F((-.17, .20, .17, 55), (.26, .11, 1.18)); UZ = F((-.26, .11, 1.76), (.27, .13, 1.18, 15))
UNDER = [
 (0, 0, A, dict(hip=(.0, .88, .02), H=(4, -6, 0), C=(4, -14, 0), N=(4, 4, 0), LH=(-.34, 1.02, .22))),
 (.28, .02, A1, dict(hip=(-.02, .76, .0), H=(8, -26, -2), C=(12, -66, -5), N=(4, 22, 0), LH=(-.46, 1.02, .06), eL=(-.7, -.1, -.7))),
 (.39, .30, {**A, **fly('R', .25, .17, .62, 15)}, dict(hip=(.0, .68, .03), H=(10, -16, 0), C=(15, -44, -2), N=(2, 14, 0), LH=(-.50, .98, .02), eL=(-.7, -.1, -.7))),
 (.50, .62, U1, dict(hip=(.0, .62, .05), H=(10, 4, 0), C=(16, -6, 2), N=(0, 2, 0), LH=(-.54, 1.00, .0), eL=(-.7, .0, -.7))),
 (.66, .76, U2, dict(hip=(.02, .62, .06), H=(9, 28, 2), C=(12, 54, 6), N=(0, -14, 0), LH=(-.44, 1.06, .34), eL=(-.8, -.1, -.1))),
 (.84, .84, U2, dict(hip=(.03, .68, .05), H=(6, 36, 2), C=(6, 72, 6), N=(2, -28, 0), LH=(-.30, 1.12, .46), eL=(-.8, -.2, .1))),
 (1.12, 1.16, {**U1, **fly('L', -.24, .20, 1.12, 20)}, dict(hip=(.0, .82, .02), H=(4, 30, 1), C=(5, 48, 2), N=(3, -28, 0), LH=(-.38, 1.06, .32))),
 (1.45, 1.46, UZ, ready), (1.90, 1.47, UZ, ready)]
# When it is over. The blade is laid flat in the crook of the left arm, shut in there, and drawn out clean to the hilt side; what is left goes off the point with a turn of the wrist. He breathes out and looks up.
combo.CHAINS['wipe'] = dict(sec=4.2, hit=[1.9], top=[1.15, 2.65], way=[(-1, 0, 0)], go=(0, 1, 0), free=1, path=[(0, 0, 0), (4.2, 0, 0)],
  keys=[(0, *combo.LOW), (.35, *combo.LOW), (.8, (.30, 1.12, .36), (-.45, .72, .52)), (1.15, (.04, 1.20, .40), (-.98, .06, -.12)), (1.45, (.04, 1.19, .40), (-.98, .04, -.12)), (1.9, (.34, 1.18, .40), (-.98, .06, -.14)), (2.3, (.64, 1.14, .26), (-.97, .10, .10)), (2.65, (.62, 1.02, .22), (.10, .15, .98)), (2.9, (.52, .88, .16), (.45, -.62, .64)), (3.5, *combo.LOW), (4.2, *combo.LOW)])
W0 = F((-.17, .11, .17), (.19, .11, -.17)); crook = dict(eL=(-.7, -.7, .35))
WIPE = [
 (0, 0, W0, dict(hip=(.0, .92, 0), H=(2, 10, 0), C=(2, 14, 0), N=(2, -8, 0), LH=(-.32, .88, .08))),
 (.35, 0, W0, dict(hip=(.02, .92, -.01), H=(2, 10, 0), C=(5, 14, 0), N=(8, -8, 0), LH=(-.30, .92, .14))),
 (.80, 0, W0, dict(hip=(.03, .92, -.01), H=(2, 8, 0), C=(4, 8, 0), N=(14, -10, 0), LH=(-.10, 1.20, .40), **crook)),
 (1.15, 0, W0, dict(hip=(.03, .92, -.01), H=(3, 2, 0), C=(8, -10, -2), N=(20, -14, 0), LH=(.03, 1.36, .24), **crook)),
 (1.45, 0, W0, dict(hip=(.03, .915, -.01), H=(3, 2, 0), C=(10, -10, -2), N=(22, -14, 0), LH=(.02, 1.34, .20), **crook)),
 (1.90, 0, W0, dict(hip=(.03, .915, -.01), H=(3, 8, 0), C=(9, 12, 0), N=(20, -18, 0), LH=(.02, 1.34, .22), **crook)),
 (2.30, 0, W0, dict(hip=(.02, .92, -.01), H=(3, 14, 0), C=(6, 32, 2), N=(14, -22, 0), LH=(-.04, 1.32, .26), **crook)),
 (2.65, 0, W0, dict(hip=(.0, .92, 0), H=(2, 14, 0), C=(3, 28, 2), N=(6, -16, 0), LH=(-.22, 1.12, .28))),
 (2.90, 0, W0, dict(hip=(.0, .92, 0), H=(2, 12, 0), C=(4, 20, 1), N=(4, -12, 0), LH=(-.30, .96, .14))),
 (3.50, 0, W0, dict(hip=(.0, .92, 0), H=(2, 10, 0), C=(5, 14, 0), N=(2, -8, 0), LH=(-.32, .88, .08))),
 (4.20, 0, W0, dict(hip=(.0, .925, 0), H=(2, 10, 0), C=(0, 14, 0), N=(-2, -8, 0), LH=(-.32, .88, .08))),
]
# The back foot that a lunge leaves behind (polish.py `drag`): which, from, until.
DRAGS = dict(about=[('L', .66, 1.08)], heavy=[('L', 1.06, 1.72)], riposte=[('L', .75, 1.0)], draw=[('L', .62, .92)], under=[('L', .62, .92)], combo=[('R', 3.55, 3.95)])
# Where the steel must come lower his trunk leans into it (clip.py `leant`): from, until, degrees. Tilting the whole man would lift his back foot off the ground.
LEANS = dict(combo=[(.93, 1.08, 8), (1.46, 1.58, 6), (1.99, 2.14, 13), (3.27, 3.45, 9)], heavy=[(1.0, 1.18, 9)], about=[(.55, .72, 15)])
# The game's clock against his, as the buttons bring one cut after another (src/render/body/blows.ts).
WARP = dict(combo=[(0, .70), (.15, 1.0), (.30, 1.29), (.44, 1.55), (.59, 1.88), (.72, 2.09), (.89, 2.45), (1.05, 2.75), (1.36, 3.33), (1.67, 3.85), (2.0, 4.2), (2.4, 4.7)],
            heavy=[(0, .53), (.24, .87), (.4, 1.09), (.68, 1.45), (1, 1.83), (1.5, 2.5)], about=[(0, .25), (.16, .62), (.3, .9), (.66, 1.5), (.9, 1.9)], beat=[(0, .16), (.42, .9), (.8, 1.5)], across=[(0, .16), (.42, .9), (.8, 1.5)], wipe=[(0, 0), (4.2, 4.2)], stance=[(0, 0), (6, 6)], draw=[(0, .16), (.2, .47), (.25, .58), (.33, .72), (.46, .92), (.8, 1.42), (1.2, 1.85)], under=[(0, .16), (.2, .47), (.25, .58), (.33, .72), (.46, .92), (.8, 1.42), (1.2, 1.85)], riposte=[(0, .1), (.2, .5), (.40, .95), (.8, 1.4), (1.2, 1.85)])
# He is hit. A man who is struck does not fold up over his own sword: what was struck goes first, the rest of him comes after it, a foot goes out under his weight and takes it with the knee, and the trunk is upright over that foot again with the point back between him and the other. Four sides; `reel` is the strong blow, two steps, `wince` the light one, one step.
# (second, place, how far each foot has got of the whole way and how high it is, pose). `way`: where the blow drives him, right and forward. All begin and end in the low guard.
def struck(way, rows, blades, sec):
    way = np.array(way, float); feet = lambda l, r: {k + 'F': (x + way[0] * a, .11 + up, z + way[1] * a) for k, (a, up, *_), (x, z) in (('L', l, (-.17, .17)), ('R', r, (.19, -.17)))} | {'f' + k: (q[2] if len(q) > 2 else 20 if q[1] else 0) for k, q in (('L', l), ('R', r))}
    return [(t, tuple(way * g), feet(l, r), pose) for t, g, l, r, pose in rows], dict(sec=sec, hit=[blades[2][0]], top=[blades[3][0], blades[4][0]], way=[(-1, 0, 0)], go=(0, 1, 0), free=1, path=[(0, 0, 0), (sec, 0, 0)], keys=[(0, *combo.LOW), *blades, (sec, *combo.LOW)])
ON = dict(hip=(.0, .92, 0), H=(2, 10, 0), C=(2, 14, 0), N=(2, -8, 0), LH=(-.32, .88, .08)); up = .07
HURT = dict(
 # In the breast: it goes back and takes the shoulders with it, the chin goes down, the right foot goes out behind and he sits into that knee; then he comes forward again behind the point.
 reelF=struck((0, -.78), [
  (0, 0, (0, 0), (0, 0), ON), (.30, 0, (0, 0), (0, 0), dict(ON, hip=(.0, .90, .02), H=(4, 8, 0), C=(5, 10, 0))),
  (.40, .28, (0, 0), (.45, up), dict(hip=(.0, .87, .05), H=(-7, 18, 2), C=(-17, 34, 4), N=(16, -14, 0), LH=(-.48, 1.10, .22), eL=(-.9, -.1, -.2))),
  (.56, .72, (.42, .03), (1.12, 0), dict(hip=(.03, .79, -.03), H=(2, 24, 3), C=(2, 40, 6), N=(8, -26, 0), LH=(-.44, 1.06, .20), eL=(-.8, -.3, -.3))),
  (.80, .95, (.86, 0), (1.12, 0), dict(hip=(.03, .77, -.05), H=(6, 26, 3), C=(10, 38, 5), N=(3, -30, 0), LH=(-.36, 1.02, .24), eL=(-.8, -.4, -.3))),
  (1.10, 1, (.92, 0), (1.08, 0), dict(hip=(.02, .85, -.02), H=(4, 18, 1), C=(6, 26, 2), N=(3, -20, 0), LH=(-.34, .96, .18))),
  (1.55, 1, (1, 0), (1, 0), ON)],
  [(.30, *combo.LOW), (.40, (.44, 1.02, .16), (.50, .15, .85)), (.56, (.44, 1.00, .16), (.18, .22, .95)), (.80, (.34, 1.02, .26), (-.12, .30, .95)), (1.10, (.34, .98, .22), (.02, .05, 1))], 1.55),
 # From behind: the small of his back goes first and his head and arms are left behind; two long steps after his own weight, low in the knee, the back straight.
 reelB=struck((0, .82), [
  (0, 0, (0, 0), (0, 0), ON), (.30, 0, (0, 0), (0, 0), ON),
  (.40, .30, (0, .0, 15), (.45, up), dict(hip=(.0, .88, .04), H=(-4, 0, 0), C=(-15, 4, 0), N=(-10, -2, 0), LH=(-.52, 1.06, -.04), eL=(-.8, -.1, -.6))),
  (.56, .68, (.2, .06, 35), (1.15, 0), dict(hip=(.0, .82, .02), H=(8, -14, 0), C=(4, -14, -2), N=(4, 4, 0), LH=(-.46, 1.04, .20), eL=(-.8, -.2, -.4))),
  (.80, .94, (1.12, 0), (1.05, 0), dict(hip=(.0, .77, .0), H=(10, 4, 0), C=(12, 6, 0), N=(0, 0, 0), LH=(-.42, 1.00, .26), eL=(-.8, -.3, -.3))),
  (1.10, 1, (1.05, 0), (1, 0), dict(hip=(.0, .85, .0), H=(5, 10, 0), C=(6, 16, 0), N=(0, -10, 0), LH=(-.36, .94, .16))),
  (1.55, 1, (1, 0), (1, 0), ON)],
  [(.30, *combo.LOW), (.40, (.48, 1.02, -.02), (.40, .05, .90)), (.56, (.42, .98, .20), (.25, .05, .97)), (.80, (.34, .98, .30), (.0, .20, .98)), (1.10, (.34, .94, .20), (.10, -.10, .98))], 1.55),
 # From his left: the ribs shut over the blow, the hips are thrown out to the right and the right foot goes after them; the off arm guards the side that was struck, his eyes stay where it came from.
 reelL=struck((.76, -.10), [
  (0, 0, (0, 0), (0, 0), ON), (.30, 0, (0, 0), (0, 0), ON),
  (.40, .30, (0, 0), (.5, up), dict(hip=(.05, .87, .0), H=(3, 4, -7), C=(5, 2, -17), N=(4, -26, -6), LH=(-.30, 1.02, .16), eL=(-.8, -.6, -.1))),
  (.56, .70, (.1, .02, 12), (1.22, 0), dict(hip=(.05, .79, .0), H=(5, 6, -3), C=(9, 2, -8), N=(4, -32, -2), LH=(-.26, 1.08, .28), eL=(-.8, -.6, -.1))),
  (.80, .94, (.80, 0), (1.22, 0), dict(hip=(.03, .78, .0), H=(5, 4, 2), C=(9, -8, 3), N=(3, -24, 0), LH=(-.32, 1.10, .32), eL=(-.8, -.5, -.2))),
  (1.10, 1, (.92, 0), (1.10, 0), dict(hip=(.01, .85, .0), H=(4, 6, 0), C=(6, 2, 0), N=(3, -14, 0), LH=(-.34, .98, .20))),
  (1.55, 1, (1, 0), (1, 0), ON)],
  [(.30, *combo.LOW), (.40, (.52, 1.02, .16), (.55, .20, .80)), (.56, (.46, 1.02, .24), (.10, .30, .95)), (.80, (.28, 1.06, .36), (-.42, .40, .82)), (1.10, (.32, .98, .26), (-.10, .10, .99))], 1.55),
 # From his right, into the arm that has the sword: the shoulder is knocked round, the left foot catches him, and the blade comes up and across on that side.
 reelR=struck((-.76, -.10), [
  (0, 0, (0, 0), (0, 0), ON), (.30, 0, (0, 0), (0, 0), ON),
  (.40, .30, (.5, up), (0, 0), dict(hip=(-.05, .87, .0), H=(3, 0, 7), C=(5, -8, 17), N=(4, 26, 6), LH=(-.54, 1.10, .10), eL=(-.8, -.1, -.5))),
  (.56, .70, (1.22, 0), (.1, .02, 12), dict(hip=(-.05, .79, .0), H=(5, -4, 3), C=(9, -10, 8), N=(4, 32, 2), LH=(-.50, 1.04, .16), eL=(-.8, -.2, -.4))),
  (.80, .94, (1.22, 0), (.80, 0), dict(hip=(-.03, .78, .0), H=(5, 6, -2), C=(9, 18, -2), N=(3, 14, 0), LH=(-.42, 1.02, .22), eL=(-.8, -.3, -.4))),
  (1.10, 1, (1.10, 0), (.92, 0), dict(hip=(-.01, .85, .0), H=(4, 10, 0), C=(6, 18, 0), N=(3, 2, 0), LH=(-.36, .96, .16))),
  (1.55, 1, (1, 0), (1, 0), ON)],
  [(.30, *combo.LOW), (.40, (.30, 1.04, .30), (.20, .35, .90)), (.56, (.34, 1.08, .34), (.30, .55, .78)), (.80, (.42, 1.06, .30), (.42, .45, .78)), (1.10, (.38, .98, .22), (.22, .10, .96))], 1.55),
 winceF=struck((0, -.48), [
  (0, 0, (0, 0), (0, 0), ON), (.30, 0, (0, 0), (0, 0), ON),
  (.38, .35, (0, 0), (.6, up), dict(hip=(.0, .88, .03), H=(-3, 16, 1), C=(-10, 32, 4), N=(10, -20, 0), LH=(-.44, 1.02, .20), eL=(-.8, -.2, -.4))),
  (.50, .75, (.4, .03), (1.15, 0), dict(hip=(.02, .83, -.03), H=(3, 20, 2), C=(3, 32, 4), N=(5, -24, 0), LH=(-.38, 1.02, .22), eL=(-.8, -.3, -.3))),
  (.72, 1, (.95, 0), (1.1, 0), dict(hip=(.01, .85, -.02), H=(4, 16, 1), C=(6, 24, 2), N=(3, -18, 0), LH=(-.34, .98, .20))),
  (1.15, 1, (1, 0), (1, 0), ON)],
  [(.30, *combo.LOW), (.38, (.42, .98, .14), (.42, .0, .90)), (.50, (.40, .98, .20), (.12, .15, .98)), (.72, (.34, .98, .26), (-.06, .20, .98)), (.95, (.34, .94, .18), (.12, -.15, .97))], 1.15),
 winceB=struck((0, .50), [
  (0, 0, (0, 0), (0, 0), ON), (.30, 0, (0, 0), (0, 0), ON),
  (.38, .35, (0, 0, 15), (.6, up), dict(hip=(.0, .88, .03), H=(-2, 4, 0), C=(-9, 8, 0), N=(-6, -4, 0), LH=(-.46, 1.00, .0), eL=(-.8, -.1, -.6))),
  (.50, .75, (.1, .03, 25), (1.55, 0), dict(hip=(.0, .84, .02), H=(6, -6, 0), C=(6, -4, 0), N=(2, 0, 0), LH=(-.42, 1.00, .18), eL=(-.8, -.2, -.4))),
  (.72, 1, (1.0, 0), (1.3, 0), dict(hip=(.0, .83, .0), H=(6, 4, 0), C=(8, 8, 0), N=(0, -4, 0), LH=(-.38, .98, .22))),
  (1.15, 1, (1, 0), (1, 0), ON)],
  [(.30, *combo.LOW), (.38, (.44, .98, .02), (.35, -.10, .93)), (.50, (.40, .96, .18), (.20, .0, .98)), (.72, (.34, .96, .26), (.02, .10, .99)), (.95, (.34, .92, .16), (.15, -.25, .95))], 1.15),
 winceL=struck((.46, -.08), [
  (0, 0, (0, 0), (0, 0), ON), (.30, 0, (0, 0), (0, 0), ON),
  (.38, .35, (0, 0), (.6, up), dict(hip=(.03, .88, .0), H=(3, 6, -4), C=(5, 6, -11), N=(3, -24, -3), LH=(-.30, .98, .16), eL=(-.8, -.5, -.2))),
  (.50, .75, (.1, .02, 12), (1.35, 0), dict(hip=(.03, .83, .0), H=(4, 6, -2), C=(8, 4, -5), N=(3, -26, 0), LH=(-.28, 1.04, .26), eL=(-.8, -.5, -.2))),
  (.72, 1, (.85, 0), (1.25, 0), dict(hip=(.02, .84, .0), H=(4, 6, 1), C=(7, 0, 1), N=(3, -18, 0), LH=(-.32, 1.02, .26))),
  (1.15, 1, (1, 0), (1, 0), ON)],
  [(.30, *combo.LOW), (.38, (.46, .98, .14), (.42, .05, .90)), (.50, (.42, .98, .22), (.08, .18, .98)), (.72, (.32, 1.0, .30), (-.22, .24, .95)), (.95, (.33, .94, .18), (.08, -.15, .98))], 1.15),
 winceR=struck((-.46, -.08), [
  (0, 0, (0, 0), (0, 0), ON), (.30, 0, (0, 0), (0, 0), ON),
  (.38, .35, (.6, up), (0, 0), dict(hip=(-.03, .88, .0), H=(3, 6, 4), C=(5, -2, 11), N=(3, 22, 3), LH=(-.48, 1.04, .08), eL=(-.8, -.1, -.5))),
  (.50, .75, (1.35, 0), (.1, .02, 12), dict(hip=(-.03, .83, .0), H=(4, 2, 2), C=(8, 0, 5), N=(3, 22, 0), LH=(-.44, 1.00, .14), eL=(-.8, -.2, -.4))),
  (.72, 1, (1.25, 0), (.85, 0), dict(hip=(-.02, .84, .0), H=(4, 8, -1), C=(7, 16, -1), N=(3, 8, 0), LH=(-.38, .98, .18))),
  (1.15, 1, (1, 0), (1, 0), ON)],
  [(.30, *combo.LOW), (.38, (.32, .98, .24), (.25, .15, .93)), (.50, (.36, 1.02, .28), (.30, .35, .88)), (.72, (.40, 1.0, .26), (.32, .25, .90)), (.95, (.36, .94, .16), (.25, -.15, .95))], 1.15),
)
# Off his feet. He does not lie there: what threw him down takes him over his own shoulder and on to a knee, and he comes up behind the point. `OVER`: from when until when he is head over heels.
OVER = dict(downF=(.66, 1.14), downB=(.50, 1.08)); put = lambda l, r: dict(LF=l[:3], fL=l[3], RF=r[:3], fR=r[3])
def thrown(rows, blades, sec): return rows, dict(sec=sec, hit=[blades[1][0]], top=[blades[-1][0]], way=[(-1, 0, 0)], go=(0, 1, 0), free=1, path=[(0, 0, 0), (sec, 0, 0)], keys=[(0, *combo.LOW), *blades, (sec, *combo.LOW)])
HURT.update(
 downF=thrown([
  (0, 0, A, ON), (.30, 0, A, ON),
  (.42, -.24, put((-.18, .34, .30, -20), (.20, .11, -.17, 0)), dict(hip=(.0, .80, .0), H=(-24, 6, 0), C=(-34, 12, 0), N=(-6, 0, 0), LH=(-.56, 1.10, -.10), eL=(-.8, -.1, -.6))),
  (.62, -.62, put((-.17, .11, .02, 0), (.20, .11, -.16, 0)), dict(hip=(.0, .24, .0), H=(-38, 0, 0), C=(-24, 4, 0), N=(12, 0, 0), LH=(-.44, .16, -.22), eL=(-.7, .3, -.7))),
  (.80, -.84, put((-.14, .74, -.36, 40), (.16, .66, -.30, 40)), dict(hip=(.0, .22, .0), H=(-104, 0, 0), C=(-78, 0, 0), N=(-34, 0, 0), LH=(-.50, .14, -.30), eL=(-.7, .5, -.5))),
  (1.22, -1.20, put((-.18, .11, -.92, 0), (.20, .15, -1.62, 45)), dict(hip=(.0, .48, .0), H=(18, 10, 0), C=(24, 8, 0), N=(-6, -4, 0), LH=(-.30, .30, .40), eL=(-.8, .1, -.4))),
  (1.52, -1.22, put((-.18, .11, -1.00, 0), (.20, .13, -1.46, 20)), dict(hip=(.0, .76, .0), H=(9, 12, 0), C=(12, 16, 0), N=(0, -8, 0), LH=(-.36, .92, .24))),
  (1.95, -1.25, F((-.17, .11, -1.08), (.19, .11, -1.42)), ON)],
  [(.30, *combo.LOW), (.42, (.56, 1.06, .04), (.60, .30, .70)), (.62, (.58, .42, .10), (.80, .25, .55)), (.80, (.58, .30, .0), (.92, .20, .30)), (1.22, (.42, .52, .30), (.25, .10, .96)), (1.52, (.36, .88, .22), (.05, .05, 1))], 1.95),
 downB=thrown([
  (0, 0, A, ON), (.30, 0, A, ON),
  (.42, .30, put((-.17, .16, .17, 35), (.20, .20, .10, 30)), dict(hip=(.0, .84, .06), H=(34, 0, 0), C=(40, 6, 0), N=(10, 0, 0), LH=(-.30, 1.00, .50), eL=(-.8, .1, -.2))),
  (.58, .66, put((-.15, .20, .02, 70), (.18, .30, -.10, 60)), dict(hip=(.0, .74, .0), H=(92, 0, 0), C=(118, 10, 0), N=(140, 10, 0), LH=(-.22, .14, .46), eL=(-.8, .3, .2))),
  (.86, 1.08, put((-.14, .52, 1.50, 10), (.16, .40, 1.40, 10)), dict(hip=(.0, .22, .0), H=(-62, 0, 0), C=(-44, 0, 0), N=(-6, 0, 0), LH=(-.44, .22, .16), eL=(-.8, .2, -.4))),
  (1.16, 1.30, put((-.18, .11, 1.58, 0), (.20, .15, .90, 45)), dict(hip=(.0, .48, .0), H=(18, 10, 0), C=(22, 10, 0), N=(-4, -4, 0), LH=(-.34, .50, .36), eL=(-.8, -.1, -.4))),
  (1.46, 1.32, put((-.18, .11, 1.54, 0), (.20, .13, 1.06, 20)), dict(hip=(.0, .76, .0), H=(9, 12, 0), C=(12, 16, 0), N=(0, -8, 0), LH=(-.36, .92, .24))),
  (1.90, 1.35, F((-.17, .11, 1.52), (.19, .11, 1.18)), ON)],
  [(.30, *combo.LOW), (.42, (.50, .96, .40), (.70, .0, .70)), (.58, (.56, .34, .50), (.95, .10, .30)), (.86, (.56, .40, .20), (.85, .25, .45)), (1.16, (.42, .54, .32), (.25, .10, .96)), (1.46, (.36, .88, .22), (.05, .05, 1))], 1.90),
)
for k, (_, M) in HURT.items(): combo.CHAINS[k] = M; WARP[k] = [(0, .30), (M['sec'] - .30, M['sec'])]
def whole(which, table):
    """The table with the right hand put into it, and what the steel in it asks of that hand. A place is how far he has gone forward, or (right, forward). Where he turns, feet stay written on the ground and the rest against him."""
    M = dict(combo.CHAINS[which]); two = M.get('two', (9, 0)); go = [(x if isinstance(x, tuple) else (0, x)) for _, x, *_ in table]; M.update(path=[(t, *g) for (t, *_), g in zip(table, go)], sec=table[-1][0]); p = path(M); at = lambda t: min(p['n'] - 1, int(round(t * 30))); keys, grips = [], []
    for (t, _, feet, pose), (gx, gz) in zip(table, go):
        i = at(t); a = -float(p['yaw'][i]); c, z = np.cos(a), np.sin(a); mine = lambda x, y, f: ((x - gx) * c - (f - gz) * z, y, (x - gx) * z + (f - gz) * c); q = lambda P: mine(-P[i, 0], P[i, 1], P[i, 2]); k = dict(pose, at=(gx, gz), RH=q(p['P']), **{n: mine(*b) if n in ('LF', 'RF') else b for n, b in feet.items()}); hold = two[0] <= t <= two[1]
        if 'yaw' in M: k['yaw'] = np.degrees(a)
        if hold: k['LH'] = q(p['PL'])
        k.setdefault('eR', (.7, -.5, -.5)); k.setdefault('eL', (-.7, -.4, -.5)); held = any(abs(t - x) < .04 for x in (*M['hit'], *M['top'], 0, table[-1][0])); keys.append((t, k)); grips.append((p['R'][i] if held else None, p['RL'][i] if hold and held else None))
    return Clip(keys=keys, grips=grips, few={t for t, _, feet, _ in table if not any(feet[k] in (20, 25, 15, 5) for k in ('fL', 'fR'))}, head=None, length=None, hits=M['hit'], steel=M['hit'], drag=DRAGS.get(which, []), warp=WARP[which], yaw=YAW.get(which), lean=LEANS.get(which, []))
CLIPS = dict(combo=whole('combo', COMBO), heavy=whole('heavy', HEAVY), riposte=whole('riposte', RIPOSTE), draw=whole('draw', DRAW), under=whole('under', UNDER), about=whole('about', ABOUT), beat=whole('beat', BEAT), across=whole('across', ACROSS), wipe=whole('wipe', WIPE), stance=whole('stance', STANCE))
CLIPS.update({k: whole(k, t) for k, (t, _) in HURT.items()})
for k, o in OVER.items(): CLIPS[k].over = o
