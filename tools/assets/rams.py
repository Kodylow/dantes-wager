"""python3 tools/assets/rams.py <ram-a.glb> <out.glb>   Two brothers frozen breast to breast, who "even as two he-goats, butted together, so great wrath o'ercame them" (Inf. 32.50-51), drawn with keys.py. The plane where they touch is .28 m before each. Their forearms are gone at that plane, so a hand here is a stump."""
import sys; from keys import *
from damned import m, tread
ARMS = dict(LH=(-.30, 1.15, .235), RH=(.30, 1.15, .235), eL=(-1, -.5, -.6), eR=(1, -.5, -.6), cL=.2, cR=.2)
SET = m(hip=(0, .87, 0), H=(2, 0, 0), C=(3, 0, 0), N=(4, 0, 0), jaw=4, LF=(-.15, .12, .0), RF=(.15, .12, .0), **ARMS)
def shuffle(T=.95, v=1.15, stay=.62):
    """Forward, the other before him. Backward is the same, read from its end."""
    def fn(t, X):
        w = 2 * np.pi * t / T
        for s, x, ph in (('L', -1, 0), ('R', 1, .5)): f, u, k = tread(t, T, ph, stay, v * T * stay, .10); X[s + 'F'][:] = np.stack([x * .15 + 0 * t, .12 + u, .0 + f], 1); X['f' + s][:, 0] = np.where(k > 0, 26 * np.sin(np.pi * np.minimum(k * 1.3, 1)), np.clip(-f * 60, 0, 26))
        X['hip'][:, 1] += .018 * np.sin(2 * w + .5); X['hip'][:, 0] = .03 * np.sin(w); X['H'][:, 2] = -3 * np.sin(w); X['C'][:, 2] = 4 * np.sin(w + .3); X['H'][:, 1] = 4 * np.sin(w); X['C'][:, 1] = -4 * np.sin(w)
    return dict(sec=T, loop=True, speed=v, base=SET, keys=[(0, SET)], fn=fn)
DRIVE = m(hip=(0, .74, -.16), H=(24, 0, 0), C=(26, 0, 0), N=(12, 0, 0), jaw=22, LF=(-.15, .15, -.10), RF=(.15, .15, -.55), fR=48, LH=(-.31, 1.10, .24), RH=(.31, 1.10, .24), eL=ARMS['eL'], eR=ARMS['eR'], cL=.2, cR=.2)
def drive(T=.44, v=3.4):
    def fn(t, X):
        w = 2 * np.pi * t / T
        for s, x, ph in (('L', -1, 0), ('R', 1, .5)): f, u, k = tread(t, T, ph, .5, v * T * .5, .20); X[s + 'F'][:] = np.stack([x * .15 + 0 * t, .13 + u, -.26 + f], 1); X['f' + s][:, 0] = np.where(k > 0, 50 * np.sin(np.pi * np.minimum(k * 1.3, 1)), np.clip(14 - f * 70, 0, 52))
        X['hip'][:, 1] += .025 * np.sin(2 * w); X['H'][:, 1] = 7 * np.sin(w); X['C'][:, 1] = -5 * np.sin(w)
    return dict(sec=T, loop=True, speed=v, base=DRIVE, keys=[(0, DRIVE)], fn=fn)
DRIVEN = m(hip=(0, .76, -.04), H=(-15, 0, 0), C=(-10, 0, 0), N=(8, 0, 0), jaw=26, LF=(-.20, .13, .34), RF=(.19, .13, .50), fL=-14, fR=-20, LH=(-.31, 1.06, .24), RH=(.31, 1.06, .24), eL=ARMS['eL'], eR=ARMS['eR'], cL=.2, cR=.2)
LOOSE = m(hip=(0, .84, 0), H=(8, 0, 0), C=(22, 0, 0), N=(16, 0, 0), jaw=12, LF=(-.16, .12, .12), RF=(.17, .12, -.14), LH=(-.32, 1.02, .22), RH=(.32, 1.04, .22), eL=(-1, -.3, -.7), eR=(1, -.3, -.7), cL=.2, cR=.2)
def run(T=.60, v=5.4):
    def fn(t, X):
        w = 2 * np.pi * t / T
        for s, x, ph in (('L', -1, 0), ('R', 1, .5)):
            f, u, k = tread(t, T, ph, .34, v * T * .34, .30); X[s + 'F'][:] = np.stack([x * .12 + 0 * t, .13 + u, -.12 + f], 1); X['f' + s][:, 0] = np.where(k > 0, 62 * np.sin(np.pi * np.minimum(k * 1.35, 1)), np.clip(-f * 60, 0, 40)); a = -np.cos(w - 2 * np.pi * ph + .4); X[s + 'H'][:] = np.stack([x * (.33 - .03 * a), 1.02 + .06 * a, .17 + .15 * a], 1)
        X['hip'][:, 1] = .84 + .03 * np.sin(2 * w + 2.4); X['H'][:, 1] = 9 * np.cos(w); X['C'][:, 1] = -10 * np.cos(w); X['N'][:, 0] += 4 * np.sin(2 * w)
    b = dict(LOOSE, H=(20, 0, 0), C=(36, 0, 0), N=(30, 0, 0)); return dict(sec=T, loop=True, speed=v, base=b, keys=[(0, b)], fn=fn)
S = {
 'ram/walk': shuffle(), 'ram/drive': drive(), 'ram/run': run(),
 'ram/driven': dict(sec=.5, loop=True, base=DRIVEN, keys=[(0, DRIVEN), (.12, dict(hip=(.02, .74, -.04), C=(-13, 0, 3), N=(14, 0, 0))), (.27, dict(hip=(-.02, .77, -.03), C=(-7, 0, -3), N=(2, 0, 0)))]),
 # each strains to be rid of the other, and cannot
 'ram/stand': dict(sec=2.4, loop=True, base=SET, keys=[(0, SET), (.7, dict(hip=(.03, .86, .01), H=(2, 5, 2), C=(5, -5, -3), N=(8, 7, 3))), (1.5, dict(hip=(-.03, .87, -.01), H=(1, -4, -2), C=(1, 5, 3), N=(1, -8, -4)))]),
 # as far back as the ice lets the neck go, and in
 'ram/butt': dict(sec=.8, hit=[.42], thud=[(.42, 8)], base=SET, keys=[(0, SET), (.24, dict(hip=(0, .86, -.05), H=(-3, 0, 0), C=(-13, 0, 0), N=(-34, 0, 0), jaw=24)), (.34, dict(hip=(0, .86, -.02), C=(-4, 0, 0), N=(-22, 0, 0))), (.42, dict(hip=(0, .85, .02), H=(5, 0, 0), C=(8, 0, 0), N=(12, 0, 0), jaw=2)), (.56, dict(hip=(0, .86, -.02), C=(-2, 0, 4), N=(-8, 6, 6), jaw=12)), (.8, SET)]),
 # alone: forehead first, all of him behind it
 'ram/gore': dict(sec=1.3, hit=[.62], go=[(0, 0, 0), (.30, 0, -.12), (.42, 0, .15), (.64, 0, 1.75), (.8, 0, 2.0), (1.3, 0, 2.05)], thud=[(.64, 7)], base=LOOSE, keys=[(0, LOOSE),
   (.30, dict(hip=(0, .74, -.22), H=(14, 0, 0), C=(24, 0, 0), N=(-6, 0, 0), jaw=30, LH=(-.42, 1.08, -.06), RH=(.42, 1.08, -.06), LF=(-.17, .12, .18), RF=(.17, .14, -.62), fR=40)),
   (.46, dict(hip=(0, .72, .35), H=(38, 0, 0), C=(54, 0, 0), N=(48, 0, 0), jaw=8, LF=(-.17, .13, .32), RF=(.16, .30, .30))), (.62, dict(hip=(0, .72, 1.62), H=(46, 0, 0), C=(66, 0, 0), N=(66, 0, 0), LH=(-.44, .96, 1.35), RH=(.44, .96, 1.35), LF=(-.17, .18, 1.0), RF=(.17, .12, 1.95), fL=52, fR=0)),
   (.80, dict(hip=(0, .70, 1.86), H=(30, 0, 0), C=(46, 0, 0), N=(58, 0, 0), LH=(-.36, .90, 2.0), RH=(.36, .92, 2.0), LF=(-.18, .13, 1.55), fL=26, jaw=18)), (1.3, m(**{**LOOSE, 'hip': (0, .84, 2.05), 'LH': (-.32, 1.02, 2.27), 'RH': (.32, 1.04, 2.27), 'LF': (-.16, .12, 1.93), 'RF': (.17, .12, 2.12)}))]),
}
if __name__ == '__main__': write(Rig(sys.argv[1]), S, sys.argv[2])
