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
R1 = F((-.17, .16, .17, 40), (.24, .11, 1.02)); R2 = F((-.17, .21, .17, 55), (.24, .11, 1.02)); RZ = F((-.17, .11, 1.42), (.24, .11, 1.02))
RIPOSTE = [
 (0, 0, A, dict(hip=(.0, .88, .02), H=(4, -6, 0), C=(4, -16, -2), N=(4, 4, 0), LH=(-.34, 1.02, .22))),
 (.28, -.05, A1, dict(hip=(.05, .82, -.08), H=(4, 42, 2), C=(2, 78, 5), N=(3, 2, 0), LH=(-.12, 1.30, .50), eL=(-.6, -.2, .2))),
 (.38, .22, {**A, **fly('R', .22, .20, .46, 15)}, dict(hip=(.0, .82, .02), H=(8, 20, 0), C=(8, 62, 2), N=(4, 0, 0), LH=(-.24, 1.26, .42))),
 (.50, .56, R1, dict(hip=(-.02, .79, .08), H=(12, -22, -2), C=(16, -38, -5), N=(6, 4, 0), LH=(-.50, 1.02, -.12), eL=(-.6, -.1, -.9))),
 (.72, .74, R2, dict(hip=(-.02, .82, .10), H=(13, -30, -2), C=(20, -50, -6), N=(8, 6, 0), LH=(-.30, 1.34, .44), eL=(-.8, -.3, .1))),
 (.95, .84, R2, dict(hip=(.03, .83, .02), H=(4, 16, 2), C=(4, 40, 6), N=(4, 0, 0), LH=(-.18, 1.28, .50), eL=(-.7, -.2, .2))),
 (1.22, 1.02, {**R1, **fly('L', -.18, .18, .82, 20)}, dict(hip=(.01, .88, .02), H=(3, 18, 0), C=(3, 34, 2), N=(2, -8, 0), LH=(-.32, .98, .20))),
 (1.90, 1.20, RZ, dict(hip=(.0, .92, 0), H=(2, 10, 0), C=(2, 14, 0), N=(2, -8, 0), LH=(-.32, .88, .08))),
]
# The game's clock against his, as the buttons bring one cut after another (src/render/body/blows.ts).
WARP = dict(combo=[(0, .70), (.15, 1.0), (.30, 1.29), (.44, 1.55), (.59, 1.88), (.72, 2.09), (.89, 2.45), (1.05, 2.75), (1.36, 3.33), (1.67, 3.85), (2.0, 4.2), (2.4, 4.7)],
            heavy=[(0, .53), (.24, .87), (.4, 1.09), (.68, 1.45), (1, 1.83), (1.5, 2.5)], riposte=[(0, .1), (.2, .5), (.46, .95), (.8, 1.35), (1.2, 1.85)])
def whole(which, table):
    """The table with the right hand put into it, and what the steel in it asks of that hand."""
    M = dict(combo.CHAINS[which], path=[(t, 0, z) for t, z, *_ in table], sec=table[-1][0]); p = path(M); at = lambda t: min(p['n'] - 1, int(round(t * 30))); two = M.get('two', (9, 0)); keys, grips = [], []
    for t, z, feet, pose in table:
        i = at(t); q = lambda P: (-P[i, 0], P[i, 1], P[i, 2] - z); k = dict(pose, at=(0, z), RH=q(p['P']), **{a: (b[0], b[1], b[2] - z) if a in ('LF', 'RF') else b for a, b in feet.items()}); hold = two[0] <= t <= two[1]
        if hold: k['LH'] = q(p['PL'])
        k.setdefault('eR', (.7, -.5, -.5)); k.setdefault('eL', (-.7, -.4, -.5)); held = any(abs(t - x) < .04 for x in (*M['hit'], *M['top'], 0, table[-1][0])); keys.append((t, k)); grips.append((p['R'][i] if held else None, p['RL'][i] if hold and held else None))
    return Clip(keys=keys, grips=grips, few={t for t, _, feet, _ in table if not any(feet[k] in (20, 25, 15, 5) for k in ('fL', 'fR'))}, head=None, length=None, hits=M['hit'], steel=M['hit'], warp=WARP[which])
CLIPS = dict(combo=whole('combo', COMBO), heavy=whole('heavy', HEAVY), riposte=whole('riposte', RIPOSTE))
