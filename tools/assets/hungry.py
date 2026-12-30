"""python3 tools/assets/hungry.py <a body raw.glb> <out.glb> <gorged|tearer,cur>   Drawn with keys.py: the Gorged of the third circle, who eats the fallen and swells (Inf. 6); the Tearers of the Styx, "tearing each other piecemeal with their teeth" (7.114); and the Curs, whom "the rain maketh howl like unto dogs" (6.19)."""
import sys; from keys import *
from damned import m, tread, loop
# --- the Gorged. All of him hangs before him, so he leans back from it, and sways to get a foot off the ground.
FAT = m(hip=(0, .98, 0), H=(-4, 0, 0), C=(-6, 0, 0), N=(14, 0, 0), jaw=10, LF=(-.21, .11, .02), RF=(.21, .11, -.02), LH=(-.50, .90, .10), RH=(.50, .90, .10), eL=(-1, .1, -.5), eR=(1, .1, -.5), kL=(-.4, 0, 1), kR=(.4, 0, 1), cL=.35, cR=.35)
def waddle(T=1.30, v=1.05, stay=.64):
    def fn(t, X):
        w = 2 * np.pi * t / T
        for s, x, ph in (('L', -1, 0), ('R', 1, .5)): f, u, k = tread(t, T, ph, stay, v * T * stay, .11); X[s + 'F'][:] = np.stack([x * .20 + 0 * t, .11 + u, .02 + f], 1); X['f' + s][:, 0] = np.where(k > 0, 22 * np.sin(np.pi * np.minimum(k * 1.3, 1)), np.clip(-f * 50, 0, 20)); a = np.cos(w - 2 * np.pi * ph); X[s + 'H'][:, 2] = .10 - .14 * a; X[s + 'H'][:, 1] = .92 + .03 * np.sin(2 * w)
        X['hip'][:, 0] = -.085 * np.sin(w + .35); X['hip'][:, 1] = .98 + .022 * np.sin(2 * w + .6); X['H'][:, 2] = -7 * np.sin(w + .35); X['C'][:, 2] = 9 * np.sin(w); X['N'][:, 2] = -5 * np.sin(w); X['H'][:, 1] = 8 * np.cos(w); X['C'][:, 1] = -7 * np.cos(w)
    return dict(sec=T, loop=True, speed=v, base=FAT, keys=[(0, FAT)], fn=fn)
FED = m(hip=(0, .50, -.02), H=(16, 0, 0), C=(38, 0, 0), N=(44, 0, 0), LF=(-.24, .08, -.40), RF=(.24, .08, -.40), kL=(-.5, -.7, 1), kR=(.5, -.7, 1), fL=78, fR=78, LH=(-.20, .24, .58), RH=(.20, .24, .58), eL=(-1, 0, -.1), eR=(1, 0, -.1), cL=.7, cR=.7, jaw=20)
MOUTH = dict(LH=(-.08, 1.02, .38), RH=(.08, 1.02, .38), C=(24, 0, 0), N=(30, 0, 0))
# --- the Tearer. Bent forward from the hips, hands open before him, never still.
TEAR = m(hip=(0, .82, 0), H=(14, 0, 0), C=(32, 0, 0), N=(8, 0, 0), jaw=16, LF=(-.18, .11, .16), RF=(.19, .11, -.18), LH=(-.36, 1.02, .42), RH=(.34, .96, .46), eL=(-1, -.1, -.6), eR=(1, -.1, -.6), tL=30, tR=30, cL=.35, cR=.35)
def rush(T=.58, v=5.6):
    def fn(t, X):
        w = 2 * np.pi * t / T
        for s, x, ph in (('L', -1, 0), ('R', 1, .5)):
            f, u, k = tread(t, T, ph, .34, v * T * .34, .30); X[s + 'F'][:] = np.stack([x * .12 + 0 * t, .11 + u, -.12 + f], 1); X['f' + s][:, 0] = np.where(k > 0, 62 * np.sin(np.pi * np.minimum(k * 1.35, 1)), np.clip(-f * 60, 0, 40)); a = -np.cos(w - 2 * np.pi * ph + .4); X[s + 'H'][:] = np.stack([x * (.34 - .05 * a), .98 + .10 * a, .36 + .22 * a], 1)
        X['hip'][:, 1] = .82 + .03 * np.sin(2 * w + 2.4); X['H'][:, 1] = 9 * np.cos(w); X['C'][:, 1] = -11 * np.cos(w); X['N'][:, 0] += 4 * np.sin(2 * w)
    b = dict(TEAR, H=(24, 0, 0), C=(42, 0, 0), N=(6, 0, 0)); return dict(sec=T, loop=True, speed=v, base=b, keys=[(0, b)], fn=fn)
GRIP = m(hip=(0, .80, -.02), H=(18, 0, 0), C=(30, 0, 0), N=(18, 0, 0), jaw=22, LF=(-.20, .11, .14), RF=(.22, .11, -.34), fR=30, LH=(-.20, 1.32, .50), RH=(.24, 1.16, .52), eL=(-1, -.2, -.2), eR=(1, -.3, -.2), cL=.75, cR=.75)
# --- the Cur. On hands and feet, the hips higher than the shoulders, the head up by force.
CUR = m(hip=(0, .50, -.12), H=(76, 0, 0), C=(90, 0, 0), N=(20, 0, 0), jaw=14, LF=(-.17, .10, -.30), RF=(.17, .10, -.40), fL=38, fR=38, kL=(-.5, -.1, 1), kR=(.5, -.1, 1), LH=(-.21, .06, .34), RH=(.21, .06, .42), eL=(-.7, 0, -1), eR=(.7, 0, -1), pL=1, pR=1, cL=.2, cR=.2)
def lope(T=.92, v=1.7):
    def fn(t, X):
        w = 2 * np.pi * t / T
        for s, x, ph in (('L', -1, 0), ('R', 1, .5)):
            f, u, k = tread(t, T, ph, .60, v * T * .60, .09); X[s + 'F'][:] = np.stack([x * .15 + 0 * t, .10 + u, -.34 + f * .8], 1); X['f' + s][:, 0] = np.clip(38 - f * 60, 0, 66)
            f, u, k = tread(t, T, ph + .30, .60, v * T * .60, .11); X[s + 'H'][:] = np.stack([x * .20 + 0 * t, .06 + u, .36 + f * .7], 1); X['p' + s][:, 0] = 1 - .7 * np.sin(np.pi * k)
        X['hip'][:, 0] = .03 * np.sin(w); X['hip'][:, 1] = .50 + .015 * np.sin(2 * w); X['H'][:, 2] = 6 * np.sin(w); X['C'][:, 2] = -7 * np.sin(w); X['N'][:, 1] = 7 * np.sin(w + .5); X['N'][:, 0] += 4 * np.sin(2 * w)
    return dict(sec=T, loop=True, speed=v, base=CUR, keys=[(0, CUR)], fn=fn, palm='flat')
def gallop(T=.46, v=7.0):
    """The two hands almost together, then the two feet past them: the back opens and shuts."""
    def fn(t, X):
        w = 2 * np.pi * t / T
        for s, x, d in (('L', -1, 0), ('R', 1, .10)):
            f, u, k = tread(t, T, .0 + d, .30, v * T * .30, .20); X[s + 'H'][:] = np.stack([x * .17 + 0 * t, .06 + u, .38 + f * .8], 1); X['p' + s][:, 0] = 1 - np.sin(np.pi * k)
            f, u, k = tread(t, T, .46 + d, .30, v * T * .30, .26); X[s + 'F'][:] = np.stack([x * .15 + 0 * t, .11 + u, -.22 + f * .9], 1); X['f' + s][:, 0] = np.where(k > 0, 38 + 34 * np.sin(np.pi * k), np.clip(30 - f * 60, 0, 66))
        X['hip'][:, 1] = .53 + .05 * np.sin(w + .6); X['hip'][:, 2] = -.08 + .05 * np.sin(w); X['H'][:, 0] = 78 + 14 * np.sin(w + 2.0); X['C'][:, 0] = 90 - 12 * np.sin(w + 2.0); X['N'][:, 0] = 14 + 9 * np.sin(w + .8)
    return dict(sec=T, loop=True, speed=v, base=CUR, keys=[(0, CUR)], fn=fn, palm='flat')
S = {
 'gorged/walk': waddle(),
 'gorged/stand': loop(3.0, FAT, [(0, {}), (1.4, dict(C=(-10, 3, 2), N=(20, -6, 0), hip=(.03, .98, 0))), (2.2, dict(C=(-3, -4, -2), N=(8, 8, 3), hip=(-.03, .97, 0)))], ('LH', 1, .02, 1, .2), ('RH', 1, .02, 1, .3)),
 # everything he is made of, thrown forward from the hips
 'gorged/bump': dict(sec=1.4, hit=[.60], go=[(0, 0, 0), (.34, 0, -.10), (.46, 0, .05), (.66, 0, .95), (.85, 0, 1.12), (1.4, 0, 1.15)], thud=[(.62, 6)], base=FAT, keys=[(0, FAT),
   (.36, dict(hip=(0, .91, -.18), H=(16, 0, 0), C=(24, 0, 0), N=(-4, 0, 0), LH=(-.56, 1.02, -.16), RH=(.56, 1.02, -.16), LF=(-.22, .11, .16), RF=(.22, .13, -.36), fR=30)),
   (.60, dict(hip=(0, .98, .92), H=(-22, 0, 0), C=(-26, 0, 0), N=(18, 0, 0), jaw=26, LH=(-.66, .98, .50), RH=(.66, .98, .50), LF=(-.22, .11, 1.02), RF=(.22, .20, .30), fL=0, fR=40)), (.86, dict(hip=(0, .96, 1.02), H=(-10, 0, 0), C=(-8, 0, 0), N=(16, 0, 0), RF=(.22, .11, .92), fR=0)), (1.4, m(**{**FAT, 'hip': (0, .98, 1.15), 'LH': (-.50, .90, 1.25), 'RH': (.50, .90, 1.25), 'LF': (-.21, .11, 1.17), 'RF': (.21, .11, 1.13)}))]),
 # up on his toes, both fists over his head, and the whole hill comes down
 'gorged/slam': dict(sec=2.2, hit=[1.05], thud=[(1.07, 11)], base=FAT, keys=[(0, FAT), (.34, dict(hip=(0, .89, -.06), H=(8, 0, 0), C=(16, 0, 0), LH=(-.42, .70, .30), RH=(.42, .70, .30), cL=.9, cR=.9)), (.78, dict(hip=(0, 1.08, -.05), H=(-12, 0, 0), C=(-24, 0, 0), N=(-20, 0, 0), jaw=34, LH=(-.20, 1.96, -.10), RH=(.20, 1.96, -.10), eL=(-1, 0, -.3), eR=(1, 0, -.3), LF=(-.22, .15, .0), RF=(.22, .15, .0), fL=20, fR=20)), (.92, dict(hip=(0, 1.08, .0), H=(-8, 0, 0), C=(-20, 0, 0))),
   (1.05, dict(hip=(0, .52, .08), H=(36, 0, 0), C=(70, 0, 0), N=(48, 0, 0), LH=(-.22, .16, .74), RH=(.22, .16, .74), LF=(-.26, .11, .12), RF=(.26, .11, -.10), fL=0, fR=16)), (1.50, dict(hip=(0, .53, .06), H=(34, 0, 0), C=(64, 0, 0), N=(34, 0, 0), LH=(-.26, .16, .70), RH=(.26, .16, .70))), (2.2, FAT)]),
 # with both hands, as if somebody might take it from him
 'gorged/eat': dict(sec=1.6, loop=True, base=FED, keys=[(0, FED), (.28, dict(LH=(-.24, .16, .62), RH=(.22, .16, .62), C=(46, 0, 0), N=(50, 0, 0))), (.62, dict(**MOUTH, jaw=44)), (.76, dict(LH=(-.12, 1.00, .40), RH=(.12, .98, .40), C=(18, 0, 3), N=(16, 0, 8), jaw=2)), (.92, dict(LH=(-.20, .68, .58), RH=(.18, .66, .58), N=(4, 0, -8), C=(16, 0, -3), jaw=30)), (1.10, dict(**MOUTH, jaw=6)), (1.28, dict(jaw=26, N=(38, 0, 4)))]),
 'gorged/kneel': dict(sec=.7, base=FAT, keys=[(0, FAT), (.35, dict(hip=(0, .66, .0), C=(24, 0, 0), LH=(-.34, .50, .44), RH=(.34, .50, .44), LF=(-.22, .11, .05), RF=(.24, .10, -.30), fR=60)), (.7, FED)]),
 # what he has eaten finds room
 'gorged/swell': dict(sec=1.3, base=FAT, thud=[(.8, 5)], keys=[(0, FED), (.35, dict(hip=(0, .84, 0), H=(4, 0, 0), C=(8, 0, 0), LF=(-.22, .11, .05), RF=(.24, .11, -.10), fL=0, fR=0, kL=(-.4, 0, 1), kR=(.4, 0, 1), LH=(-.42, .92, .22), RH=(.42, .92, .22))), (.72, dict(hip=(0, 1.01, .02), H=(-14, 0, 0), C=(-28, 0, 0), N=(-34, 0, 0), jaw=46, LH=(-.70, 1.06, -.10), RH=(.70, 1.06, -.10))), (1.3, FAT)]),
 # there is no more room
 'gorged/burst': loop(.44, dict(FAT, H=(-12, 0, 0), C=(-20, 0, 0), N=(-22, 0, 0), jaw=44, LH=(-.34, .98, .38), RH=(.34, .98, .38), eL=(-1, .3, 0), eR=(1, .3, 0)), [(0, {})], ('hip', 0, .018, 2, 0), ('C', 2, 4, 2, .2), ('N', 1, 9, 2, .1), ('H', 2, 3, 2, .4), ('LH', 1, .02, 4, 0), ('RH', 1, .02, 4, .3)),
 'tearer/stand': loop(1.9, TEAR, [(0, {}), (.5, dict(LH=(-.30, 1.08, .50), RH=(.40, .90, .38), C=(34, 8, 3), N=(4, -10, 0))), (1.2, dict(LH=(-.42, .94, .36), RH=(.28, 1.06, .52), C=(29, -8, -3), N=(10, 10, 0)))], ('C', 0, 1.6, 2, 0), ('hip', 1, .012, 2, .2)),
 'tearer/run': rush(),
 # one hand to get hold, the other to have it off him
 'tearer/rend': dict(sec=1.15, hit=[.48], go=[(0, 0, 0), (.24, 0, -.10), (.34, 0, .12), (.52, 0, 1.15), (.8, 0, 1.35), (1.15, 0, 1.40)], thud=[(.50, 3)], base=TEAR, keys=[(0, TEAR),
   (.26, dict(hip=(0, .76, -.16), H=(8, 16, 0), C=(18, 34, 0), N=(8, -26, 0), jaw=8, RH=(.52, 1.30, -.12), LH=(-.30, 1.10, .46), LF=(-.18, .11, .14), RF=(.20, .13, -.38), fR=36, eR=(1, .4, -.4))),
   (.48, dict(hip=(0, .74, 1.02), H=(26, -20, 0), C=(44, -36, 0), N=(8, 26, 0), jaw=40, RH=(-.06, .96, 1.86), LH=(-.44, .92, 1.24), RF=(.20, .11, 1.34), LF=(-.18, .13, .72), fL=44, fR=0, cR=.6)), (.68, dict(hip=(0, .74, 1.20), H=(24, -26, 0), C=(42, -46, 0), RH=(-.46, .66, 1.52), N=(12, 30, 0), jaw=16)), (1.15, m(**{**TEAR, 'hip': (0, .82, 1.40), 'LH': (-.36, 1.02, 1.82), 'RH': (.34, .96, 1.86), 'LF': (-.18, .11, 1.56), 'RF': (.19, .11, 1.22)}))]),
 # both arms round him, and the teeth
 'tearer/maul': dict(sec=1.7, hit=[.74], go=[(0, 0, 0), (.40, 0, -.16), (.52, 0, .1), (.76, 0, 1.55), (1.0, 0, 1.75), (1.7, 0, 1.75)], thud=[(.76, 6)], base=TEAR, keys=[(0, TEAR),
   (.42, dict(hip=(0, .68, -.26), H=(20, 0, 0), C=(26, 0, 0), N=(-14, 0, 0), jaw=46, LH=(-.70, 1.24, .06), RH=(.70, 1.24, .06), cL=.15, cR=.15, LF=(-.20, .11, .12), RF=(.22, .14, -.62), fR=44)),
   (.74, dict(hip=(0, .84, 1.50), H=(28, 0, 0), C=(38, 0, 0), N=(10, 0, 0), jaw=50, LH=(-.22, 1.26, 2.06), RH=(.22, 1.22, 2.08), cL=.8, cR=.8, LF=(-.20, .16, .98), RF=(.20, .11, 1.74), fL=50, fR=0)), (.86, dict(N=(34, 0, 0), jaw=2)), (.98, dict(N=(24, 16, 10), C=(34, 8, 4))), (1.10, dict(N=(24, -16, -10), C=(34, -8, -4))), (1.24, dict(N=(6, 0, 0), jaw=24)), (1.7, m(**{**TEAR, 'hip': (0, .82, 1.75), 'LH': (-.36, 1.02, 2.17), 'RH': (.34, .96, 2.21), 'LF': (-.18, .11, 1.91), 'RF': (.19, .11, 1.57)}))]),
 # held by each other, and neither will be first to let go
 'tearer/grip': dict(sec=1.5, loop=True, base=GRIP, keys=[(0, GRIP), (.22, dict(N=(-10, 14, 6), jaw=48, C=(22, 6, 4))), (.36, dict(N=(42, 10, 8), jaw=6, C=(40, 6, 4), hip=(0, .79, .05))), (.52, dict(N=(30, 22, 16), jaw=2)), (.66, dict(N=(30, -4, -6), C=(34, -6, -5), hip=(.03, .80, 0))), (.92, dict(N=(2, -14, -8), jaw=30, C=(24, -10, -6), RH=(.14, 1.34, .56), LH=(-.28, 1.14, .48))), (1.10, dict(RH=(.34, 1.02, .40), C=(30, 14, 4), hip=(-.03, .79, -.04)))]),
 'cur/stand': loop(1.7, CUR, [(0, {}), (.6, dict(N=(12, 22, 4), C=(88, 3, 2), RH=(.21, .06, .36))), (1.1, dict(N=(26, -16, -4), C=(92, -3, -2)))], ('C', 0, 2, 4, 0), ('hip', 1, .008, 4, .2), palm='flat'),
 'cur/walk': lope(), 'cur/run': gallop(),
 # gathers under himself, and is off the ground with all four
 'cur/leap': dict(sec=1.25, hit=[.62], palm='flat', go=[(0, 0, 0), (.30, 0, -.12), (.40, 0, .10), (.66, 0, 2.2), (.86, 0, 2.7), (1.25, 0, 2.75)], thud=[(.80, 5)], base=CUR, keys=[(0, CUR),
   (.32, dict(hip=(0, .38, -.38), H=(76, 0, 0), C=(84, 0, 0), N=(6, 0, 0), jaw=6, LH=(-.22, .06, .14), RH=(.22, .06, .18), LF=(-.18, .10, -.40), RF=(.18, .10, -.46))),
   (.48, dict(hip=(0, .94, .75), H=(48, 0, 0), C=(44, 0, 0), N=(-8, 0, 0), jaw=46, LH=(-.28, 1.24, 1.30), RH=(.28, 1.24, 1.34), LF=(-.16, .36, .06), RF=(.16, .32, .0), fL=70, fR=70, pL=0, pR=0, cL=.15, cR=.15)), (.62, dict(hip=(0, .98, 1.85), H=(56, 0, 0), C=(56, 0, 0), N=(6, 0, 0), LH=(-.20, 1.16, 2.50), RH=(.20, 1.14, 2.52), LF=(-.18, .62, 1.30), RF=(.18, .56, 1.22), jaw=10, cL=.6, cR=.6)),
   (.82, dict(hip=(0, .48, 2.52), H=(78, 0, 0), C=(94, 0, 0), N=(26, 0, 0), LH=(-.22, .06, 2.98), RH=(.22, .06, 3.04), pL=1, pR=1, LF=(-.17, .12, 2.34), RF=(.17, .12, 2.20), fL=40, fR=40)), (1.25, m(**{**CUR, 'hip': (0, .50, 2.63), 'LF': (-.17, .10, 2.45), 'RF': (.17, .10, 2.35), 'LH': (-.21, .06, 3.09), 'RH': (.21, .06, 3.17)}))]),
 'cur/howl': dict(sec=2.0, palm='flat', base=CUR, keys=[(0, CUR), (.45, dict(hip=(0, .30, -.26), H=(48, 0, 0), C=(52, 0, 0), N=(-46, 0, 0), jaw=34, LH=(-.20, .06, .24), RH=(.20, .06, .26), LF=(-.24, .10, -.16), RF=(.24, .10, -.20))), (1.0, dict(N=(-56, 8, 0), jaw=40)), (1.5, dict(N=(-50, -8, 0), jaw=36)), (2.0, CUR)]),
 # out of the mire: a hand, the other, then all of him
 'cur/rise': dict(sec=1.2, palm='flat', base=CUR, keys=[(0, dict(CUR, hip=(0, -.62, -.34), H=(58, 0, 0), C=(50, 0, 0), N=(-10, 0, 0), jaw=0, LH=(-.24, -.42, .30), RH=(.24, -.60, .24), LF=(-.17, -1.2, -.50), RF=(.17, -1.2, -.60))), (.28, dict(LH=(-.24, .06, .54), RH=(.24, -.20, .44), hip=(0, -.42, -.30), jaw=30, N=(-24, 0, 0))), (.50, dict(RH=(.24, .06, .60), LH=(-.24, .06, .52), hip=(0, -.08, -.22), jaw=44)), (.80, dict(hip=(0, .42, -.16), LF=(-.17, -.10, -.46), RF=(.17, .10, -.30), H=(70, 0, 0), C=(84, 0, 0), N=(4, 12, 0))), (1.0, dict(LF=(-.17, .10, -.26), N=(6, -26, 10), C=(88, 8, 6))), (1.1, dict(N=(6, 24, -10), C=(88, -8, -6))), (1.2, CUR)]),
}
if __name__ == '__main__': write(Rig(sys.argv[1]), {k: v for k, v in S.items() if k.split('/')[0] in sys.argv[3].split(',')}, sys.argv[2])
