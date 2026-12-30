"""python3 tools/assets/ditch.py <a body raw.glb> <out.glb> <leaden|cloven|stung>   Drawn with keys.py: the Leaden of the sixth ditch, "wearied and overcome" under gilded lead (Inf. 23.58-67); the Cloven of the ninth, whose wounds "are closed again / Ere any one in front of him repass" (28.41-42); and the Stung of the shore, "stung exceedingly / By gadflies and by hornets" (3.65-66)."""
import sys; from keys import *
from damned import m, tread, loop
# --- the Leaden. The cloak hangs from his neck, and all of him goes to hold it up.
LEAD = m(hip=(0, .86, 0), H=(14, 0, 0), C=(36, 0, 0), N=(40, 0, 0), LF=(-.17, .10, .06), RF=(.17, .10, -.10), LH=(-.24, .92, .30), RH=(.24, .92, .30), eL=(-1, -.3, -.4), eR=(1, -.3, -.4), cL=.7, cR=.7, kL=(-.3, 0, 1), kR=(.3, 0, 1))
def trudge(T=2.2, v=.62):
    """The step, and then the weight, which comes after it and has to be stopped."""
    def fn(t, X):
        w = 2 * np.pi * t / T
        for s, x, ph in (('L', -1, 0), ('R', 1, .5)): f, u, k = tread(t, T, ph, .68, v * T * .68, .07); X[s + 'F'][:] = np.stack([x * .17 + 0 * t, .10 + u, .0 + f], 1); X['f' + s][:, 0] = np.where(k > 0, 26 * np.sin(np.pi * np.minimum(k * 1.3, 1)), np.clip(-f * 60, 0, 26))
        X['hip'][:, 0] = -.07 * np.sin(w + .2); X['hip'][:, 1] = .855 + .022 * np.sin(2 * w + .8); X['hip'][:, 2] = .025 * np.sin(2 * w + 2); X['H'][:, 2] = -5 * np.sin(w + .2); X['C'][:, 2] = -7 * np.sin(w - .5); X['C'][:, 0] = 36 + 5 * np.sin(2 * w - .4); X['N'][:, 0] = 40 + 8 * np.sin(2 * w - 1.1); X['N'][:, 2] = -6 * np.sin(w - .9)
    return dict(sec=T, loop=True, speed=v, base=LEAD, keys=[(0, LEAD)], fn=fn)
FLAT = m(hip=(0, .20, 0), H=(86, 0, 0), C=(88, 0, 0), N=(80, 0, 0), LF=(-.20, .10, -.86), RF=(.22, .10, -.84), kL=(-.3, -1, .2), kR=(.3, -1, .2), fL=86, fR=86, LH=(-.52, .07, .62), RH=(.50, .07, .56), eL=(-1, .4, -.3), eR=(1, .4, -.3), pL=1, pR=1, cL=.2, cR=.2)
at = lambda b, z: {**b, **{k: (b[k][0], b[k][1], b[k][2] + z) for k in ('hip', 'LH', 'RH', 'LF', 'RF')}}
# --- the Cloven. One forearm holds him shut.
SHUT = m(hip=(0, .92, 0), H=(4, 0, 0), C=(22, 0, 0), N=(22, 0, 0), LH=(.02, 1.16, .26), RH=(.05, 1.02, .24), eL=(-1, -.3, .1), eR=(1, -.4, 0), cL=.35, cR=.35, tL=60, tR=60)
def round_(T=1.10, v=1.35):
    def fn(t, X):
        w = 2 * np.pi * t / T
        for s, x, ph in (('L', -1, 0), ('R', 1, .5)): f, u, k = tread(t, T, ph, .60, v * T * .60, .10); X[s + 'F'][:] = np.stack([x * .12 + 0 * t, .10 + u, .0 + f], 1); X['f' + s][:, 0] = np.where(k > 0, 44 * np.sin(np.pi * np.minimum(k * 1.3, 1)), np.clip(-f * 60, 0, 34))
        X['hip'][:, 0] = -.03 * np.sin(w); X['hip'][:, 1] = .915 + .018 * np.sin(2 * w + 1.6); X['H'][:, 1] = 6 * np.cos(w); X['C'][:, 1] = -6 * np.cos(w); X['C'][:, 0] = 22 + 3 * np.sin(2 * w); X['C'][:, 2] = 3 * np.sin(w)
    return dict(sec=T, loop=True, speed=v, base=SHUT, keys=[(0, SHUT)], fn=fn)
# --- the Stung. He runs because it is worse to stand, and beats at his own head.
SORE = m(hip=(0, .84, 0), H=(16, 0, 0), C=(28, 0, 0), N=(30, 0, 0), jaw=22, LF=(-.14, .10, .12), RF=(.14, .10, -.12), LH=(-.20, 1.52, .20), RH=(.20, 1.50, .22), eL=(-1, .1, .3), eR=(1, .1, .3), cL=.25, cR=.25, tL=70, tR=70)
def driven(T=.52, n=3, v=5.6):
    def fn(t, X):
        w = 2 * np.pi * t / T; W = 2 * np.pi * t / t[-1]
        for s, x, ph in (('L', -1, 0), ('R', 1, .5)):
            f, u, k = tread(t, T, ph, .34, v * T * .34, .32); X[s + 'F'][:] = np.stack([x * .11 + 0 * t, .10 + u, -.10 + f], 1); X['f' + s][:, 0] = np.where(k > 0, 66 * np.sin(np.pi * np.minimum(k * 1.35, 1)), np.clip(-f * 60, 0, 40))
        g = np.clip(1.6 * np.sin(W), -1, 1) * .5 + .5; a = np.cos(w)   # now the one hand is at his head, now the other
        X['LH'][:] = np.stack([-.18 - .20 * (1 - g), 1.06 + .46 * g + .05 * np.sin(4 * w) * g, .30 - .12 * g - .22 * a * (1 - g)], 1); X['RH'][:] = np.stack([.18 + .20 * g, 1.52 - .46 * g + .05 * np.sin(4 * w + 1) * (1 - g), .18 + .12 * g + .22 * a * g], 1)
        X['hip'][:, 1] = .84 + .035 * np.sin(2 * w + 2.4); X['H'][:, 1] = 9 * np.cos(w); X['C'][:, 1] = -10 * np.cos(w) + 8 * np.sin(W); X['C'][:, 2] = 7 * np.sin(W); X['N'][:, 1] = 20 * np.sin(W + .6); X['N'][:, 2] = 10 * np.sin(2 * W)
    return dict(sec=T * n, loop=True, speed=v, base=SORE, keys=[(0, SORE)], fn=fn)
S = {
 'leaden/walk': trudge(),
 'leaden/stand': loop(3.6, LEAD, [(0, {}), (1.6, dict(hip=(.03, .84, 0), C=(42, 0, 3), N=(48, 0, 4))), (2.6, dict(hip=(-.03, .86, 0), C=(34, 0, -3), N=(36, 0, -4)))], ('LH', 1, .012, 1, .2), ('RH', 1, .012, 1, .3)),
 # a turn on his heel, and the cloak follows him round at the height of a man's knees and hips
 'leaden/sweep': dict(sec=2.4, hit=[1.0], base=LEAD, thud=[(1.45, 4)], keys=[(0, LEAD), (.55, dict(H=(10, -34, 0), C=(28, -62, 0), N=(28, -40, 0), hip=(-.05, .82, -.05), LH=(-.60, 1.02, -.06), RH=(-.06, 1.02, .42), LF=(-.20, .10, .02), RF=(.20, .10, .06))), (.78, dict(C=(28, -66, 0))),
   (1.0, dict(H=(12, 20, 0), C=(24, 26, -8), N=(24, 40, 0), hip=(.02, .86, .05), LH=(-.50, 1.18, .52), RH=(.70, 1.12, .10), LF=(-.22, .10, .16), RF=(.20, .10, -.16), fL=12)), (1.24, dict(H=(16, 46, 0), C=(34, 78, -10), N=(38, 60, 0), hip=(.10, .82, .06), LH=(.10, 1.06, .62), RH=(.62, .98, -.34), LF=(-.20, .10, .24), fL=30)), (1.7, dict(hip=(.12, .76, .06), H=(22, 34, 6), C=(48, 50, 10), N=(54, 30, 0), LH=(-.08, .70, .52), RH=(.52, .78, .10), fL=10)), (2.4, LEAD)]),
 # he has no other way to strike hard than to stop holding it up
 'leaden/drop': dict(sec=1.6, hit=[1.05], go=[(0, 0, 0), (.80, 0, 0), (1.06, 0, .86), (1.6, 0, .90)], thud=[(1.06, 14)], base=LEAD, keys=[(0, LEAD), (.50, dict(hip=(0, .92, -.10), H=(-8, 0, 0), C=(-4, 0, 0), N=(-14, 0, 0), jaw=24, LH=(-.62, 1.24, .10), RH=(.62, 1.24, .10), cL=.1, cR=.1)), (.74, dict(hip=(0, .96, .06), H=(4, 0, 0), C=(8, 0, 0), fL=16, fR=16)),
   (.92, dict(hip=(0, .70, .54), H=(52, 0, 0), C=(58, 0, 0), N=(38, 0, 0), LH=(-.58, .92, 1.10), RH=(.58, .92, 1.10), LF=(-.18, .12, .0), RF=(.18, .12, -.06), fL=50, fR=50)), (1.06, at(FLAT, .86)), (1.16, dict(hip=(0, .23, .88), C=(84, 0, 0))), (1.6, at(FLAT, .90))]),
 # struck while it swings, or as he turns: it takes him down with it
 'leaden/topple': dict(sec=.9, go=[(0, 0, 0), (.16, 0, .06), (.62, 0, .80), (.9, 0, .85)], thud=[(.62, 12)], base=LEAD, keys=[(0, LEAD), (.18, dict(hip=(.05, .86, .16), H=(28, 0, 8), C=(48, 0, 14), N=(20, 0, 0), jaw=30, LH=(-.60, 1.06, .50), RH=(.66, 1.12, .40), cL=.1, cR=.1, RF=(.20, .12, .10))), (.40, dict(hip=(.03, .56, .52), H=(60, 0, 6), C=(70, 0, 8), LH=(-.52, .52, 1.08), RH=(.52, .50, 1.08), fL=56, fR=50, LF=(-.18, .12, -.04))), (.62, at(FLAT, .80)), (.70, dict(hip=(0, .23, .82), C=(84, 0, 0), N=(66, 0, 0))), (.9, at(FLAT, .85))]),
 # on both hands, and up a hand's breadth, and no further
 'leaden/lie': dict(sec=2.0, loop=True, palm='flat', base=FLAT, keys=[(0, FLAT), (.5, dict(LH=(-.36, .07, .48), RH=(.36, .07, .46), C=(80, 0, 0), N=(56, 0, 0))), (.95, dict(hip=(0, .22, 0), C=(66, 4, 0), N=(34, 8, 0), jaw=26)), (1.2, dict(C=(68, -4, 0), N=(38, -8, 0))), (1.42, dict(hip=(0, .20, 0), C=(87, 0, 0), N=(84, 0, 0), jaw=4))]),
 # and once more under it
 'leaden/rise': dict(sec=1.8, palm='flat', base=FLAT, keys=[(0, FLAT), (.45, dict(LH=(-.30, .07, .42), RH=(.30, .07, .42), C=(62, 0, 0), N=(40, 0, 0), hip=(0, .32, -.08), LF=(-.18, .10, -.50), RF=(.20, .10, -.44))), (.95, dict(hip=(0, .56, -.16), H=(58, 0, 0), C=(74, 0, 0), N=(60, 0, 0), LF=(-.18, .10, .10), RF=(.20, .10, -.40), fL=0, fR=60, kL=(-.3, .3, 1), kR=(.3, -.4, 1), LH=(-.30, .08, .40), RH=(.30, .30, .38))), (1.4, dict(hip=(0, .74, -.04), H=(32, 0, 0), C=(54, 0, 0), LH=(-.26, .62, .34), RH=(.26, .70, .34), pL=0, pR=0)), (1.8, LEAD)]),
 'cloven/walk': round_(),
 'cloven/stand': loop(2.6, SHUT, [(0, {}), (1.2, dict(C=(28, 4, 2), N=(30, 6, 0), hip=(0, .90, 0))), (1.9, dict(C=(20, -3, -1), N=(16, -6, 0)))], ('C', 0, 1.2, 2, 0)),
 # the edges come together, and it hurts as much as when they were parted
 'cloven/close': dict(sec=1.1, base=SHUT, keys=[(0, SHUT), (.35, dict(hip=(0, .82, -.03), H=(18, 0, 0), C=(52, 0, 0), N=(52, 0, 0), LH=(.05, 1.00, .30), RH=(.02, .92, .30), cL=.8, cR=.8)), (.70, dict(hip=(0, .95, .02), H=(-6, 0, 0), C=(-14, 0, 0), N=(-22, 0, 0), jaw=44, LH=(-.44, 1.18, .12), RH=(.44, 1.12, .12), cL=.2, cR=.2)), (1.1, SHUT)]),
 'stung/run': driven(),
 'stung/stand': loop(1.5, SORE, [(0, {}), (.3, dict(LH=(-.14, 1.58, .12), N=(38, 20, 10))), (.5, dict(RH=(.16, 1.24, .24), LH=(-.30, 1.36, .26), C=(34, 12, 0))), (.85, dict(RH=(.12, 1.58, .10), N=(24, -22, -10), C=(22, -10, 4))), (1.15, dict(LH=(-.10, 1.20, .28), RH=(.26, 1.40, .28)))], ('hip', 1, .02, 4, 0), ('C', 2, 4, 3, .2)),
 # both arms flung out at whatever is before him; it might be Dante, it might be the wasps
 'stung/lash': dict(sec=1.2, hit=[.50], go=[(0, 0, 0), (.30, 0, .30), (.56, 0, 1.75), (.85, 0, 2.2), (1.2, 0, 2.3)], base=SORE, keys=[(0, SORE), (.30, dict(hip=(0, .82, .28), H=(12, 24, 0), C=(20, 46, 0), N=(16, -20, 0), RH=(.64, 1.42, .10), LH=(.06, 1.30, .56), RF=(.16, .12, -.16), LF=(-.14, .10, .56), fR=40, cL=.1, cR=.1)),
   (.50, dict(hip=(0, .80, 1.40), H=(24, -18, 0), C=(40, -40, 0), N=(18, 24, 0), jaw=44, RH=(-.12, 1.16, 2.16), LH=(-.66, 1.12, 1.44), RF=(.16, .10, 1.84), LF=(-.14, .14, 1.00), fL=50, fR=0)), (.72, dict(hip=(0, .80, 1.95), C=(34, 30, 0), RH=(.60, 1.08, 2.02), LH=(-.10, 1.14, 2.56), LF=(-.14, .10, 2.26), RF=(.16, .14, 1.60), fL=0, fR=46)), (1.2, at(SORE, 2.3))]),
}
if __name__ == '__main__': write(Rig(sys.argv[1]), {k: v for k, v in S.items() if k.split('/')[0] in sys.argv[3].split(',')}, sys.argv[2])
