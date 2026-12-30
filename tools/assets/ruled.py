"""python3 tools/assets/ruled.py <a body raw.glb> <out.glb>   Drawn with keys.py: the Ruled. "His body by a demon / Is taken from him, who thereafter rules it" (Inf. 33.130-131). Whoever wears him has not learnt which way a man bends."""
import sys; from keys import *
from damned import m, tread, loop
# low, wide, the knees and elbows higher than the back, the head hung to one side as on a hook
SPID = m(hip=(0, .46, -.16), H=(72, 0, 0), C=(84, 0, 0), N=(58, 26, 34), jaw=30, LF=(-.42, .10, -.24), RF=(.42, .10, -.34), fL=34, fR=34, kL=(-1, .9, .5), kR=(1, .9, .5), LH=(-.46, .06, .42), RH=(.46, .06, .54), eL=(-1, .8, -.3), eR=(1, .8, -.3), pL=1, pR=1, cL=.1, cR=.1)
def scuttle(T=.6, v=4.2, turn=1):
    """Crosswise, as a spider goes; and every other step comes a little late."""
    def fn(t, X):
        w = 2 * np.pi * t / T
        for s, x, ph in (('L', -1, 0), ('R', 1, .5)):
            f, u, k = tread(t, T, ph, .52, v * T * .52, .15); X[s + 'F'][:] = np.stack([x * (.42 + .06 * np.sin(np.pi * k)), .10 + u, -.26 + f * .8], 1); X['f' + s][:, 0] = 34 + 26 * np.sin(np.pi * k)
            f, u, k = tread(t, T, ph + .56, .52, v * T * .52, .20); X[s + 'H'][:] = np.stack([x * (.46 + .08 * np.sin(np.pi * k)), .06 + u, .46 + f * .8], 1); X['p' + s][:, 0] = 1 - np.sin(np.pi * k)
        X['hip'][:, 0] = .05 * np.sin(w); X['hip'][:, 1] = .45 + .03 * np.sin(2 * w + 1); X['H'][:, 1] = 12 * np.sin(w); X['C'][:, 1] = -14 * np.sin(w); X['C'][:, 2] = 8 * np.sin(w + .6); X['N'][:, 2] = 34 + 12 * np.sin(w + 1.6); X['N'][:, 0] = 58 + 10 * np.sin(2 * w + .5)
    return dict(sec=T, loop=True, speed=v, base=SPID, keys=[(0, SPID)], fn=fn, palm='flat')
# belly to the ice. WALL metres before him it stands
WALL = .44
HANG = m(hip=(0, .92, .10), H=(-4, 0, 0), C=(4, 0, 0), N=(-14, 0, 20), jaw=20, LF=(-.40, .44, WALL - .10), RF=(.40, .62, WALL - .10), fL=-30, fR=-30, kL=(-1, .5, .1), kR=(1, .5, .1), LH=(-.44, 1.72, WALL - .05), RH=(.44, 1.52, WALL - .05), eL=(-1, .1, -.5), eR=(1, .1, -.5), pL=1, pR=1, cL=.5, cR=.5)
def climb(T=.56, v=3.2):
    def fn(t, X):
        w = 2 * np.pi * t / T
        for s, x, ph in (('L', -1, 0), ('R', 1, .5)):
            f, u, k = tread(t, T, ph, .56, v * T * .56, .10); X[s + 'F'][:] = np.stack([x * .40 + 0 * t, .56 + f * .42, WALL - .10 - u], 1)
            f, u, k = tread(t, T, ph + .5, .56, v * T * .56, .14); X[s + 'H'][:] = np.stack([x * .42 + 0 * t, 1.62 + f * .46, WALL - .05 - u], 1)
        X['hip'][:, 0] = .07 * np.sin(w); X['hip'][:, 1] = .94 + .03 * np.sin(2 * w); X['H'][:, 2] = 12 * np.sin(w); X['C'][:, 2] = -14 * np.sin(w); X['N'][:, 2] = 20 + 16 * np.sin(w + 1)
    return dict(sec=T, loop=True, speed=0, base=HANG, keys=[(0, HANG)], fn=fn, palm='wall')
FLAT = m(hip=(0, .15, -.10), H=(88, 20, 0), C=(90, 34, 0), N=(60, 50, 40), jaw=24, LF=(-.30, .10, -.92), RF=(.44, .10, -.62), fL=88, fR=80, kL=(-1, -.4, .3), kR=(1, .1, .6), LH=(-.62, .06, .20), RH=(.14, .06, .78), eL=(-1, .1, -.6), eR=(1, .1, -.4), pL=0, pR=0, cL=.4, cR=.4)
S = {
 'ruled/crawl': scuttle(), 'ruled/creep': scuttle(1.1, 1.5),
 'ruled/stand': loop(2.8, SPID, [(0, {}), (.5, dict(N=(30, -40, -30))), (.62, dict(N=(10, -60, -50), jaw=44)), (1.5, dict(N=(14, -54, -44), hip=(.05, .50, -.16), LH=(-.46, .06, .42))), (1.62, dict(N=(64, 40, 48), jaw=12)), (2.2, dict(hip=(-.04, .44, -.18)))], ('C', 0, 2, 5, 0), palm='flat'),
 'ruled/climb': climb(),
 # it hangs there, and only the head comes round to look, further than a head goes
 'ruled/cling': loop(2.0, HANG, [(0, dict(N=(-8, 128, 10))), (.6, dict(N=(-4, 150, 22), jaw=40)), (1.2, dict(N=(6, 142, -14), jaw=16, hip=(.04, .90, .08))), (1.6, dict(N=(-10, 156, 8)))], palm='wall'),
 # it lets go backwards, and turns over on the way down; the sim carries it. On all four, and the ice breaks under them
 'ruled/drop': dict(sec=2.2, hit=[.98], palm='flat', base=SPID, thud=[(.98, 12)], keys=[(0, dict(HANG, N=(-6, 150, 10))),
   (.42, dict(HANG, hip=(0, .78, -.20), H=(10, 0, 0), C=(30, 0, 0), N=(-30, 150, 0), jaw=46)),
   (.62, m(**{**SPID, 'hip': (0, 1.0, -.1), 'H': (40, 0, 0), 'C': (30, 0, 0), 'N': (-20, 0, 20), 'jaw': 50, 'LH': (-.80, 1.55, .30), 'RH': (.80, 1.62, .34), 'LF': (-.55, .72, -.40), 'RF': (.55, .60, -.44), 'fL': 70, 'fR': 70, 'pL': 0, 'pR': 0})),
   (.86, dict(hip=(0, .86, -.06), H=(56, 0, 0), C=(66, 0, 0), N=(10, 0, 10), LH=(-.55, .86, .74), RH=(.55, .92, .80), LF=(-.50, .40, -.30), RF=(.50, .36, -.34), pL=0, pR=0, jaw=50)),
   (.98, dict(hip=(0, .30, -.10), H=(82, 0, 0), C=(96, 0, 0), N=(40, 0, 20), jaw=8, LH=(-.52, .06, .56), RH=(.52, .06, .62), LF=(-.52, .10, -.20), RF=(.52, .10, -.26))),
   (1.25, dict(hip=(.03, .26, -.12), N=(80, 0, 30), C=(98, 6, 0))), (1.8, dict(hip=(-.02, .38, -.14), N=(66, 30, 40), RH=(.46, .06, .50))), (2.2, SPID)]),
 # up on the feet for as long as one arm takes, with the icicles of the sleeve before it
 'ruled/rake': dict(sec=1.4, hit=[.56], base=SPID, go=[(0, 0, 0), (.36, 0, -.10), (.60, 0, 1.25), (.9, 0, 1.5), (1.4, 0, 1.5)], keys=[(0, SPID),
   (.36, dict(hip=(-.06, .62, -.40), H=(30, 30, 0), C=(24, 60, 0), N=(10, -60, 30), jaw=44, RH=(.76, 1.30, -.42), LH=(-.44, .40, .10), pL=0, pR=0)),
   (.56, dict(hip=(.04, .60, .92), H=(40, -20, 0), C=(46, -46, 0), N=(20, 30, -20), jaw=20, RH=(-.20, .92, 1.52), LH=(-.60, .50, .90), LF=(-.42, .10, 1.10), RF=(.42, .10, .74), pL=0, pR=0)),
   (.72, dict(hip=(.02, .50, 1.25), C=(70, -60, 0), RH=(-.50, .56, 1.52), LF=(-.42, .10, 1.24), RF=(.42, .10, 1.10), pR=0)), (1.4, dict(hip=(0, .46, 1.34), H=SPID['H'], C=SPID['C'], N=SPID['N'], LF=(-.42, .10, 1.26), RF=(.42, .10, 1.16), LH=(-.46, .06, 1.92), RH=(.46, .06, 2.04)))]),
 # nobody holds him any more
 'ruled/limp': dict(sec=1.6, base=SPID, thud=[(.34, 8)], keys=[(0, SPID), (.12, dict(hip=(.02, .40, -.14), N=(90, 0, 50), LH=(-.60, .06, .36))), (.34, FLAT), (.44, dict(FLAT, hip=(0, .17, -.10))), (.56, FLAT), (1.6, FLAT)]),
 # and somebody does: by the breast, straight up, and the rest of him hangs from it
 'ruled/jerk': dict(sec=1.1, base=FLAT, keys=[(0, FLAT), (.18, dict(hip=(0, .34, -.10), C=(60, 20, 0), N=(100, 20, 30), LH=(-.44, .10, .30))), (.42, m(hip=(0, 1.02, -.10), H=(-14, 0, 0), C=(-38, 0, 0), N=(-46, 0, 40), jaw=54, LF=(-.14, .16, -.10), RF=(.16, .22, .06), fL=60, fR=60, LH=(-.44, .78, -.30), RH=(.46, .72, -.26), eL=(-1, 0, .2), eR=(1, 0, .2), cL=.2, cR=.2)),
   (.60, dict(hip=(0, .98, -.10), H=(-10, 0, 0), C=(-30, 24, 0), N=(-20, 0, -44), jaw=40, LF=(-.14, .16, -.10), RF=(.16, .22, .06), fL=60, fR=60, LH=(-.56, 1.10, .06), RH=(.54, .72, -.10), pL=0, pR=0)), (.84, dict(SPID, hip=(0, .34, -.16))), (1.1, SPID)]),
}
if __name__ == '__main__': write(Rig(sys.argv[1]), S, sys.argv[2])
