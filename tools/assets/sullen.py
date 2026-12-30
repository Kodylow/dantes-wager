"""python3 tools/assets/sullen.py <a body raw.glb> <out.glb>   Drawn with keys.py: the Sullen, who lie under the Styx and "make this water bubble at the surface" (Inf. 7.119). He stands on the bottom; the clips say how high the water is: UP metres over his feet while only an arm is out, OUT while he is hauled up to the waist."""
import sys; from keys import *
from damned import m, loop
UP, OUT = 1.62, .85
DEEP = m(hip=(0, .74, -.06), H=(6, 0, 0), C=(12, 0, 0), N=(-6, 0, 0), jaw=10, LF=(-.16, .10, .10), RF=(.16, .10, -.14), kL=(-.3, 0, 1), kR=(.3, 0, 1), LH=(-.30, 1.10, .20), RH=(.16, 1.40, .24), eL=(-1, -.3, -.4), eR=(1, 0, -.2), cL=.4, cR=.3)
HOLD = dict(RH=(.06, UP + .10, .56), LH=(-.16, UP - .16, .40), hip=(0, .76, .06), C=(20, -14, 0), eR=(.8, -.6, 0), cR=.85, tR=40)
HUNG = m(hip=(0, .84, -.06), H=(24, 0, 0), C=(58, 0, 0), N=(46, 0, 0), jaw=26, LF=(-.17, .10, .06), RF=(.17, .10, -.18), fR=20, LH=(-.30, OUT + .05, .56), RH=(.30, OUT + .05, .60), eL=(-1, .5, -.2), eR=(1, .5, -.2), pL=1, pR=1, cL=.2, cR=.2)
S = {
 # an arm, black to the shoulder, and the hand opens
 'sullen/reach': dict(sec=.7, base=DEEP, keys=[(0, DEEP), (.30, dict(hip=(0, .84, -.02), RH=(.14, UP + .30, .26), C=(4, -10, 4), cR=.7, tR=20)), (.52, dict(hip=(0, .87, 0), RH=(.12, UP + .42, .34), C=(2, -14, 5), N=(-20, 0, 0), cR=.02, tR=50)), (.7, dict(RH=(.10, UP + .36, .46), cR=.10))]),
 # shut on an ankle, and all his weight on it
 'sullen/grip': loop(.9, {**DEEP, **HOLD}, [(0, {}), (.22, dict(RH=(.06, UP + .05, .46), C=(26, -18, 2), hip=(0, .70, 0))), (.5, dict(RH=(.06, UP + .11, .57)))], ('C', 1, 3, 2, 0)),
 # shut on nothing
 'sullen/miss': dict(sec=.9, base=DEEP, keys=[(0, dict(RH=(.10, UP + .36, .46), cR=.10, tR=50, hip=(0, .87, 0))), (.12, dict(HOLD, RH=(.08, UP + .16, .70))), (.35, dict(RH=(.24, UP + .18, .58), cR=.2)), (.55, dict(RH=(-.06, UP + .14, .60), cR=.7)), (.9, DEEP)]),
 # out to the waist after his own arm, and he has not breathed for thirteen hundred years
 'sullen/haul': dict(sec=.7, palm='flat', base=HUNG, thud=[(.42, 8)], keys=[(0, dict(DEEP, RH=(.06, 1.5, .62))), (.25, dict(hip=(0, .88, .06), H=(10, 0, 0), C=(8, -20, 0), N=(-24, 0, 0), jaw=46, RH=(.10, 1.30, .74), LH=(-.44, 1.06, .30), cR=.1, cL=.1, pR=0, pL=0)), (.46, dict(hip=(0, .82, 0), H=(26, 0, 0), C=(66, 0, 0), N=(36, 0, 0), LH=HUNG['LH'], RH=HUNG['RH'], pL=1, pR=1)), (.7, HUNG)]),
 'sullen/open': dict(loop(1.8, HUNG, [(0, {}), (.35, dict(C=(70, 0, 0), N=(66, 0, 0), jaw=44)), (.55, dict(C=(54, 0, 4), N=(38, 0, 8), jaw=20)), (.8, dict(C=(68, 0, 0), N=(62, 0, 0), jaw=46)), (1.25, dict(C=(46, 0, -3), N=(6, 10, 0), jaw=34, hip=(0, .87, -.05)))]), palm='flat'),
 # and is taken down again, hands last
 'sullen/sink': dict(sec=1.0, palm='flat', base=HUNG, keys=[(0, HUNG), (.3, dict(C=(40, 10, 0), N=(-10, 0, 0), jaw=40, LH=(-.34, 1.02, .52), RH=(.36, 1.00, .58), pL=0, pR=0)), (.7, dict(hip=(0, .80, 0), H=(4, 0, 0), C=(4, 0, 0), N=(-26, 0, 0), LH=(-.18, 1.80, .30), RH=(.20, 1.86, .28), cL=.1, cR=.1)), (1.0, dict(LH=(-.16, 1.62, .24), RH=(.18, 1.66, .24), jaw=20))]),
}
if __name__ == '__main__': write(Rig(sys.argv[1]), S, sys.argv[2])
