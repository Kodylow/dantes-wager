"""python3 tools/assets/rivals.py <brute|umbra> <body.glb> <out.glb>   What those who come back do, each with the wound Dante gave him, drawn with keys.py.
The times of the blows are those of src/sim/rivals/forms.ts, so that nothing has to be bent to fit. A giant's axe, an archer's bow and a cut arm are in the right hand; a cut head is in the left."""
import sys, keys; from keys import *
BIG = dict(STAND, hip=(0, 1.17, 0), H=(4, 0, 0), C=(14, 0, 0), N=(4, 0, 0), jaw=0, LH=(-.56, 1.36, .22), RH=(.60, 1.36, .20), LF=(-.30, .13, .14), RF=(.30, .13, -.12), kL=(-.35, 0, 1), kR=(.35, 0, 1), cL=.8, cR=1)
SLIM = dict(STAND, hip=(0, .94, 0), H=(4, -46, 0), C=(4, -58, 0), N=(2, 0, 0), jaw=0, LH=(-.26, 1.08, .04), RH=(.18, 1.14, .34), LF=(-.17, .19, -.20), RF=(.09, .19, .20), eL=(-.8, -.3, -.6), eR=(.7, -.7, -.2), kL=(-.9, 0, .6), kR=(-.15, 0, 1), cL=.4, cR=1)
MANLY = dict(STAND, hip=(0, .92, 0), H=(6, 0, 0), C=(14, 0, 0), N=(0, 0, 0), jaw=0, LH=(-.30, 1.02, .16), RH=(.32, 1.00, .12), LF=(-.14, .19, .08), RF=(.14, .19, -.10), kL=(-.25, 0, 1), kR=(.25, 0, 1), cL=.5, cR=1)
def b(**k): return {**BIG, **k}
def a(**k): return {**SLIM, **k}
def grope(base, T, v, hip, foot, hand, wide):
    """Blind: bent to the ground, one hand sweeping it from side to side, feeling with each foot before he trusts it."""
    def fn(t, X):
        u = t / T; w = 2 * np.pi * u; stay = .62; L = v * T * stay
        for s_, x, ph in (('L', -1, 0), ('R', 1, .5)):
            p = (u - ph) % 1; d = p < stay; k = np.clip((p - stay) / (1 - stay), 0, 1); e = k * k * (3 - 2 * k); f = np.where(d, .5 - p / stay, -.5 + e); X[s_ + 'F'][:] = np.stack([x * wide + 0 * u, foot + foot * .9 * np.sin(np.pi * k), f * L], 1); X['f' + s_][:, 0] = np.where(d, np.clip((p - stay + .15) / .15, 0, 1) * 24, 24 - 30 * e)
        X['hip'][:, 0] = -.06 * hip * np.sin(w); X['hip'][:, 1] = hip + .02 * np.cos(2 * w); X['C'][:, 1] = -18 + 26 * np.sin(w); X['C'][:, 2] = 9 * np.sin(w + .5); X['C'][:, 0] += 4 * np.sin(2 * w)
        X['LH'][:] = np.stack([-.10 * hand + .62 * hand * np.sin(w), foot * .9 + .10 * hand * np.clip(np.cos(2 * w + .6), 0, 1), .92 * hand - .16 * hand * np.sin(w) ** 2], 1); X['tL'][:, 0] = 50
    return dict(sec=T, aim=[(0, (.75, .30, -.45))], loop=True, speed=v, base=base, keys=[(0, base)], fn=fn)
BRUTE = {
 # back and high behind the hip, down in a long step, and off the ends of the fingers a hand above the stones; the arm goes on up after it
 'brute/bowl': dict(sec=1.75, hit=[.98], aim=[(0, (.55, .25, .8)), (.58, (.45, .5, .75)), (.80, (.9, .25, -.1)), (.98, (.85, .40, -.45)), (1.18, (.9, .30, -.3)), (1.42, (.75, .25, .55)), (1.75, (.55, .25, .8))], base=BIG, thud=[(.80, 5)], keys=[(0, b(LH=(-.40, 1.46, .52))),
   (.28, dict(hip=(.03, 1.12, -.10), H=(6, -12, 0), C=(20, -24, 4), LH=(-.62, 1.30, .10), RH=(.62, 1.40, .30))),
   (.58, dict(hip=(.04, 1.10, -.18), H=(14, -30, 0), C=(34, -58, 8), LH=(-.74, 1.74, -.66), eL=(-.4, .2, -1), RH=(.40, 1.30, .66), RF=(.26, .34, .20), LF=(-.30, .13, .02), tL=40)),
   (.80, dict(hip=(.03, .86, .20), H=(30, -12, 0), C=(58, -26, 6), LH=(-.58, .60, -.16), RH=(.86, 1.10, .20), RF=(.28, .13, .82), LF=(-.30, .15, -.30), fL=30, cL=.6)),
   (.98, dict(hip=(.02, .76, .36), H=(40, 6, 0), C=(74, 12, 0), LH=(-.22, .24, 1.12), RH=(1.00, 1.12, -.02), LF=(-.30, .22, -.42), fL=52, cL=.05)),
   (1.18, dict(hip=(.02, .80, .38), H=(34, 14, 0), C=(50, 28, -4), LH=(-.02, 1.28, 1.32), RH=(.92, 1.02, -.10), cL=.1)),
   (1.42, dict(hip=(.02, .98, .22), H=(16, 6, 0), C=(30, 10, 0), LH=(-.40, 1.40, .74), RH=(.72, 1.20, .08), LF=(-.30, .22, -.10), fL=24)),
   (1.75, b(C=(24, 0, 0), LH=(-.50, 1.26, .52), LF=(-.30, .13, .06), RF=(.30, .13, .20), fL=0, tL=0, cL=.3))]),
 # his own arm for a club. The first stroke drags him half round, and he lets it, and comes back with all of that behind the second
 'brute/thrash': dict(sec=2.4, hit=[.80, 1.40], aim=[(0, (.55, .25, .8)), (.24, (.7, .5, .5)), (.54, (.35, .75, -.6)), (.72, (.85, .3, .45)), (.80, (.12, .02, 1)), (.94, (-.9, -.12, .4)), (1.14, (-.75, .15, -.6)), (1.30, (-.75, .05, .65)), (1.40, (.12, .0, 1)), (1.56, (.9, .35, .15)), (1.90, (.6, -.25, .75)), (2.4, (.55, .25, .8))], base=BIG, thud=[(.84, 4), (1.46, 6)], keys=[(0, b()),
   (.24, dict(hip=(.06, 1.10, -.04), H=(4, 16, 0), C=(12, 34, 6), RH=(.86, 1.44, .08), LH=(-.44, 1.40, .40))),
   (.54, dict(hip=(.10, 1.04, -.14), H=(2, 30, 0), C=(2, 74, 12), RH=(.84, 1.98, -.42), eR=(.6, .5, -.8), LH=(-.10, 1.50, .66), LF=(-.32, .34, .30))),
   (.72, dict(hip=(-.02, .98, .06), H=(12, 10, 0), C=(24, 34, 0), RH=(.92, 1.62, .42), LF=(-.34, .13, .56), RF=(.32, .13, -.20))),
   (.80, dict(hip=(-.06, .96, .12), H=(16, -6, 0), C=(30, -4, -4), RH=(.34, 1.36, .94), eR=(.8, -.1, -.4))),
   (.94, dict(hip=(-.10, .96, .14), H=(16, -28, 0), C=(32, -50, -10), RH=(-.52, 1.10, .74), eR=(.6, .3, .7), LH=(-.60, 1.40, -.30))),
   (1.14, dict(hip=(-.10, .92, .10), H=(12, -40, 0), C=(30, -78, -12), RH=(-.78, 1.18, .12), RF=(.24, .36, .20), LH=(-.44, 1.50, -.46))),
   (1.30, dict(hip=(.02, .90, .20), H=(18, -16, 0), C=(36, -38, -4), RH=(-.42, 1.00, .78), RF=(.34, .13, .66), LF=(-.34, .15, .26))),
   (1.40, dict(hip=(.06, .88, .26), H=(20, 6, 0), C=(36, 4, 4), RH=(.32, 1.14, 1.06), eR=(.9, -.2, -.2))),
   (1.56, dict(hip=(.10, .92, .24), H=(12, 32, 0), C=(18, 58, 10), RH=(.98, 1.62, .26), eR=(.5, -.4, -.8), LH=(-.44, 1.36, .56))),
   (1.90, dict(hip=(.06, 1.02, .16), H=(10, 20, 0), C=(30, 34, 8), RH=(.88, 1.02, .22), LF=(-.32, .13, .20), RF=(.32, .13, .40))),
   (2.4, b(C=(22, 0, 0), LF=(-.30, .13, .22), RF=(.30, .13, .06)))]),
 # everything goes up, and hangs, and comes down through one heel
 'brute/quake': dict(sec=2.5, hit=[1.08], aim=[(0, (.55, .25, .8)), (.30, (.6, .1, .8)), (.66, (-.1, .9, -.35)), (.92, (-.15, .85, -.5)), (1.08, (.55, .05, .85)), (1.70, (.5, .1, .85)), (2.5, (.55, .25, .8))], base=BIG, thud=[(1.08, 11), (1.24, 5)], keys=[(0, b()),
   (.30, dict(hip=(-.05, 1.00, -.04), H=(14, 0, 0), C=(34, 6, 0), N=(20, 0, 0), LH=(-.66, 1.00, .30), RH=(.70, 1.02, .26))),
   (.66, dict(hip=(-.20, 1.20, -.04), H=(-10, -6, -6), C=(-14, -8, -6), N=(-24, 0, 0), jaw=30, LH=(-.98, 2.16, .14), RH=(.72, 2.34, .10), eL=(-.6, -.4, -.6), eR=(.6, -.4, -.6), RF=(.30, .92, .44), kR=(.45, .4, 1), fR=-10, LF=(-.24, .13, .02))),
   (.92, dict(hip=(-.20, 1.23, -.06), H=(-14, -8, -6), C=(-20, -10, -8), N=(-30, 0, 0), jaw=40, LH=(-1.00, 2.26, .10), RH=(.74, 2.44, .04), RF=(.32, 1.06, .50))),
   (1.08, dict(hip=(.10, .88, .10), H=(20, 4, 4), C=(44, 6, 6), N=(16, 0, 0), jaw=10, LH=(-.80, .96, .34), RH=(.84, 1.00, .42), RF=(.40, .13, .42), LF=(-.32, .13, -.14), fR=0)),
   (1.26, dict(hip=(.10, .80, .10), C=(52, 4, 4), LH=(-.76, .78, .36), RH=(.82, .84, .44))),
   (1.70, dict(hip=(.04, .92, .08), H=(16, 0, 0), C=(38, 0, 2), N=(-16, 0, 0), jaw=16, LH=(-.66, 1.04, .34), RH=(.72, 1.08, .34))),
   (2.5, b(RF=(.30, .13, .14), LF=(-.30, .13, -.06)))]),
 'brute/grope': grope(b(H=(38, 0, 0), C=(70, 0, 0), N=(30, 0, 0), RH=(.80, .94, .04), eL=(-1, .2, -.2), eR=(.8, .2, -.9), cL=.1), 1.3, 1.85, .80, .13, 1.0, .30),
 # there it is: up with it, and on with it
 'brute/lift': dict(sec=.9, aim=[(0, (.7, .3, -.4)), (.9, (.55, .25, .8))], base=BIG, keys=[(0, b(hip=(0, .72, .02), H=(42, 0, 0), C=(78, -12, 0), LH=(-.30, .20, .86), RH=(.84, .92, .10), eL=(-1, .2, -.2))), (.22, dict(hip=(0, .80, 0), C=(62, -8, 0), LH=(-.34, .62, .84))), (.52, dict(hip=(0, 1.16, -.06), H=(-2, 0, 0), C=(-8, -10, 0), LH=(-.50, 1.96, .48), RH=(.76, 1.26, .08))), (.9, b(LH=(-.50, 1.50, .46)))]),
}
def shot(t, u):
    """One of three: to the quiver, to the string, back to the jaw, and gone."""
    return [(t - .36 * u, dict(LH=(-.17, 1.62, -.17), eL=(-1, .5, -.4), C=(2, -50, -5), N=(6, 0, 0), RH=(.13, 1.30, .56), cL=.3)), (t - .24 * u, dict(LH=(.05, 1.44, .40), eL=(-1, .2, -.2), C=(8, -52, 2), RH=(.15, 1.46, .60), cL=.9)), (t - .09, dict(LH=(-.03, 1.55, .12), eL=(-1, .35, -.7), C=(-1, -72, -2), N=(3, 0, 8), RH=(.13, 1.50, .72))), (t, dict(LH=(-.05, 1.55, .09), C=(-2, -74, -2), RH=(.13, 1.50, .73), cL=.9)), (t + .05, dict(LH=(-.30, 1.56, -.16), eL=(-1, .1, -.6), C=(-3, -80, -3), RH=(.12, 1.48, .74), cL=0))]
UMBRA = {
 # the bow pushed out and the string held in his teeth: he bows to it, bites, and tears his whole body back from it
 'archer/fan': dict(sec=2.5, hit=[1.05], aim=[(0, (-.2, .95, .1)), (.4, (.05, .95, .25)), (.8, (.05, 1, .05)), (1.05, (.05, 1, .05)), (1.35, (-.1, .85, .5)), (2.5, (-.2, .95, .1))], base=SLIM, thud=[(1.06, 3)], keys=[(0, a()),
   (.24, dict(hip=(0, .88, .04), H=(12, -34, 0), C=(28, -40, 0), N=(34, 0, 12), jaw=26, RH=(.13, 1.34, .44), LH=(-.30, 1.16, -.10))),
   (.40, dict(hip=(.01, .87, .07), H=(14, -36, 0), C=(32, -44, 0), N=(24, 0, 16), jaw=30, RH=(.10, 1.40, .50))),
   (.48, dict(jaw=2)),
   (.80, dict(hip=(-.02, .85, -.07), H=(-4, -52, -2), C=(-10, -70, -4), N=(-6, 0, 14), RH=(.12, 1.42, .66), LH=(-.44, 1.22, -.26), RF=(.09, .19, .30), LF=(-.19, .19, -.26))),
   (1.03, dict(hip=(-.02, .83, -.10), H=(-6, -56, -3), C=(-15, -76, -5), N=(-12, 0, 16), jaw=4, RH=(.12, 1.43, .68), LH=(-.48, 1.26, -.30))),
   (1.10, dict(hip=(-.02, .83, -.12), C=(-22, -80, -6), N=(-36, 14, 10), jaw=36, RH=(.13, 1.40, .66), LH=(-.52, 1.34, -.22))),
   (1.35, dict(hip=(0, .87, -.04), H=(6, -44, 0), C=(12, -54, 0), N=(14, 6, 0), jaw=20, RH=(.24, 1.14, .56), LH=(-.34, 1.10, -.10))),
   (1.8, dict(hip=(0, .89, 0), C=(18, -48, 0), N=(8, -4, 0), jaw=10, RH=(.24, 1.02, .40))), (2.5, a())]),
 'archer/volley': dict(sec=3.0, hit=[.95, 1.40, 1.85], aim=[(0, (-.2, .95, .1)), (.5, (.05, 1, .05)), (1.9, (.05, 1, .05)), (2.2, (-.1, .85, .5)), (3, (-.2, .95, .1))], base=SLIM, keys=[(0, a()), (.22, dict(hip=(0, .90, 0), LH=(-.20, 1.40, -.06), RH=(.16, 1.22, .50))), *shot(.95, 1.2), *shot(1.40, .9), *shot(1.85, .9), (2.15, dict(hip=(0, .86, .02), C=(16, -56, 0), N=(10, 0, 0), LH=(-.30, 1.12, .02), RH=(.20, 1.08, .52), eL=(-.8, -.3, -.6))), (2.55, dict(C=(18, -54, 0))), (3.0, a())]),
 # out of the air before his face, round once, and back where it came from
 'archer/catch': dict(sec=.75, aim=[(0, (-.2, .95, .1))], base=SLIM, keys=[(0, a(hip=(0, .90, -.06), C=(-4, -30, 0), N=(-6, 0, 0), LH=(-.04, 1.50, .40), eL=(-1, .1, -.2), RH=(.34, 1.18, .20), cL=1)), (.12, dict(C=(-10, -92, -6), LH=(-.38, 1.60, -.24), eL=(-1, .2, -.5))), (.26, dict(hip=(0, .88, .08), C=(24, -10, 4), N=(8, 0, 0), LH=(-.10, 1.36, .52), cL=0)), (.42, dict(C=(28, 4, 4), LH=(.06, 1.06, .44))), (.75, a())]),
 'umbra/grope': grope(dict(MANLY, H=(36, 0, 0), C=(68, 0, 0), N=(30, 0, 0), RH=(.44, .74, .02), eL=(-1, .2, -.2), eR=(.8, .2, -.9), cL=.1), 1.0, 2.1, .66, .19, .66, .15),
 'umbra/lift': dict(sec=.8, aim=[(0, (.7, .2, -.5)), (.8, (.3, .1, .9))], base=MANLY, keys=[(0, dict(MANLY, hip=(0, .58, .02), H=(42, 0, 0), C=(76, -10, 0), LH=(-.18, .24, .56), RH=(.44, .72, .08), eL=(-1, .2, -.2))), (.2, dict(hip=(0, .64, 0), C=(60, -8, 0), LH=(-.2, .5, .56))), (.46, dict(hip=(0, .92, -.04), H=(-2, 0, 0), C=(-6, -10, 0), LH=(-.32, 1.52, .30), RH=(.42, .98, .06))), (.8, dict(MANLY, LH=(-.32, 1.16, .30)))]),
}
if __name__ == '__main__':
    who, body, out = sys.argv[1:4]; b_ = open(body, 'rb').read(); grip = Q.from_quat(next(n.get('rotation', [0, 0, 0, 1]) for n in json.loads(b_[20:20 + struct.unpack('<I', b_[12:16])[0]])['nodes'] if n.get('name') == 'RightGrip')); ankle = .13 if who == 'brute' else .19; whole = keys.make
    def make(rig, c):
        # keys.py takes a foot to be down below the Minotaur's ankle; these stand higher or lower.
        seen = {}; own = c.get('fn')
        def fn(t, X):
            if own: own(t, X)
            seen.update({k: X[k][:, 1].copy() for k in ('LF', 'RF')})
        m = whole(rig, {**c, 'fn': fn}); m['feet'] = [seen[k] < ankle + .025 for k in ('LF', 'RF')]
        if 'aim' in c:
            # The hand is where the pose puts it; the wrist turns so that what it holds points this way (right, up, forward).
            k = c['aim']; tm = np.arange(m['n']) / FPS; want = unit(np.stack([v for _, v in k]).astype(float)); want = np.repeat(want, m['n'], 0) if len(k) == 1 else unit(PchipInterpolator([x for x, _ in k], want, axis=0)(np.clip(tm, k[0][0], k[-1][0]))); want = want * G
            chain, j = [], 'RightForeArm'
            while j and j != 'Root': chain.append(j); j = rig.parent[j]
            up = Q.identity(m['n'])
            for j in reversed(chain): up = up * Q.from_quat(m['rot'][j])
            hand = up * Q.from_quat(m['rot']['RightHand']); now = (hand * grip).apply([0, 0, -1.]); ax = np.cross(now, want); s_ = np.linalg.norm(ax, axis=1, keepdims=True); ang = np.arctan2(s_[:, 0], (now * want).sum(1)); q = (up.inv() * Q.from_rotvec(ax / np.maximum(s_, 1e-9) * ang[:, None]) * hand).as_quat(); sg = np.sign((q[1:] * q[:-1]).sum(1)); q[1:] *= np.cumprod(np.where(sg == 0, 1, sg))[:, None]; m['rot']['RightHand'] = q
        return m
    keys.make = make; keys.write(Rig(body), BRUTE if who == 'brute' else UMBRA, out)
