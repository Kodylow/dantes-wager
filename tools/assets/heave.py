"""python3 tools/assets/heave.py <roller.glb> <out.glb>   The hoarder and his weight, "per forza di poppa" (Inf. 7.27), drawn with keys.py. The stone is a ball of .8 m whose middle is 1.45 m before him."""
import sys; from keys import *
from damned import m, tread
def on(y, x, out=0.):
    """Where a hand lies on the stone, so high and so far to the side."""
    return 1.45 - np.sqrt(max(.02, .64 - (y - .8) ** 2 - x * x)) - .05 - out
SET = m(hip=(0, .82, -.16), H=(34, 0, 0), C=(50, 0, 0), N=(18, 0, 0), jaw=8, LH=(-.34, 1.18, on(1.18, .34)), RH=(.36, 1.08, on(1.08, .36)), eL=(-1, -.35, -.3), eR=(1, -.35, -.3), pL=1, pR=1, cL=.12, cR=.12, LF=(-.17, .10, -.18), RF=(.17, .10, -.62), fR=24, fL=0)
def walk(T=.92, v=1.6, stay=.62):
    def fn(t, X):
        w = 2 * np.pi * t / T
        for s, x, ph in (('L', -1, 0), ('R', 1, .5)):
            f, u, k = tread(t, T, ph, stay, v * T * stay, .17); X[s + 'F'][:] = np.stack([x * .16 + 0 * t, .10 + u + .10 * np.clip(-f - .15, 0, .5), -.34 + f], 1); X['f' + s][:, 0] = np.where(k > 0, 42 * np.sin(np.pi * np.minimum(k * 1.3, 1)), np.clip(8 - f * 78, 0, 55))
        X['hip'][:, 1] += .03 * np.sin(2 * w + .5); X['hip'][:, 0] = .035 * np.sin(w); X['hip'][:, 2] += .03 * np.sin(2 * w + 2); X['H'][:, 1] = 7 * np.sin(w); X['C'][:, 1] = -6 * np.sin(w); X['C'][:, 2] = 6 * np.sin(w + .3); X['H'][:, 2] = -4 * np.sin(w); X['C'][:, 0] += 4 * np.sin(2 * w + 1); X['N'][:, 0] += 5 * np.sin(2 * w + .4); X['N'][:, 1] = 4 * np.sin(w + 1)
        # the stone turns under his hands: one goes up it while the other gives
        for s, x, ph in (('L', -.34, 0.), ('R', .34, np.pi)):
            y = 1.12 + .11 * np.sin(w + ph); X[s + 'H'][:] = np.stack([0 * t + x, y, np.array([on(a, abs(x)) for a in y])], 1)
    return dict(sec=T, loop=True, speed=v, base=SET, keys=[(0, SET)], fn=fn, palm='wall')
KNEEL = m(hip=(0, .47, -.10), H=(36, 0, 0), C=(62, 0, 0), N=(36, 0, 0), jaw=14, LH=(-.26, .16, .66), RH=(.28, .12, .84), eL=(-1, .3, -.2), eR=(1, .3, -.2), pL=.6, pR=.6, cL=.5, cR=.5, LF=(-.20, .11, -.56), RF=(.22, .11, -.62), fL=66, fR=70)
def rake(T=1.5):
    """On his knees in it. One hand after the other goes out flat, comes in with all it can hold, and is pressed to his chest."""
    def fn(t, X):
        w = 2 * np.pi * t / T
        for s, x, ph in (('L', -1, 0.), ('R', 1, .5)):
            k = (t / T + ph) % 1; out = np.interp(k, [0, .22, .30, .58, .78, 1], [.42, .92, .98, .46, .30, .42]); y = np.interp(k, [0, .22, .30, .58, .78, 1], [.52, .16, .07, .07, .62, .52]); wide = np.interp(k, [0, .22, .30, .58, .78, 1], [.16, .40, .40, .14, .09, .16])
            soft = lambda a: np.convolve(np.concatenate([a, a[1:], a[1:]]), np.hanning(7) / np.hanning(7).sum(), 'same')[len(a) - 1:2 * len(a) - 1]; X[s + 'H'][:] = np.stack([x * soft(wide), soft(y), soft(out)], 1)
        X['C'][:, 1] = 13 * np.sin(w - .6); X['C'][:, 0] += 5 * np.sin(2 * w + .5); X['H'][:, 1] = 5 * np.sin(w - .6); X['N'][:, 1] = -9 * np.sin(w - .3); X['N'][:, 0] += 5 * np.sin(2 * w); X['hip'][:, 2] += .025 * np.sin(2 * w + 1); X['hip'][:, 0] = .02 * np.sin(w)
    return dict(sec=T, loop=True, base=KNEEL, keys=[(0, KNEEL)], fn=fn)
BACK = dict(hip=(0, .70, -.34), H=(26, 0, 0), C=(46, 0, 0), N=(6, 0, 0), jaw=4, LH=(-.36, 1.08, on(1.08, .36)), RH=(.38, 1.02, on(1.02, .38)))
S = {
 'heave/walk': walk(), 'heave/rake': rake(),
 # still, and leaning on it; his breath goes
 'heave/stand': dict(sec=2.6, loop=True, base=SET, keys=[(0, SET), (.9, dict(hip=(0, .80, -.14), C=(53, 0, 0), N=(10, 5, 0))), (1.8, dict(hip=(0, .83, -.17), C=(48, 0, 2), N=(22, -4, 0)))], palm='wall'),
 # a step back, and another, down behind it; then legs, back and arms, one after the other, and it is gone from under his hands
 'heave/shove': dict(sec=2.7, hit=[1.05], thud=[(1.32, 6)], palm='wall', base=SET, keys=[(0, SET),
   (.16, dict(hip=(0, .78, -.24), RF=(.17, .20, -.52), fR=30)), (.3, dict(RF=(.18, .10, -.80), LF=(-.17, .12, -.02), fR=20)), (.44, dict(LF=(-.17, .20, -.30), fL=26)), (.6, dict(BACK, LF=(-.18, .10, -.30), RF=(.19, .11, -.90), fL=6, fR=46)),
   (.74, dict(hip=(0, .72, -.26), H=(38, 0, 0), C=(58, 0, 0), N=(12, 0, 0))), (.9, dict(hip=(0, .84, .02), H=(46, 0, 0), C=(60, 0, 0), N=(4, 0, 0), jaw=22, LH=(-.36, 1.16, .86), RH=(.38, 1.12, .88), RF=(.17, .26, -.40), fR=50)),
   (1.05, dict(hip=(0, .90, .22), H=(44, 0, 0), C=(56, 0, 0), N=(-6, 0, 0), jaw=34, LH=(-.34, 1.20, 1.16), RH=(.36, 1.18, 1.18), RF=(.17, .12, .42), LF=(-.17, .16, -.52), fL=58, fR=0, cL=.05, cR=.05)),
   (1.2, dict(hip=(0, .80, .34), H=(50, 0, 0), C=(68, 0, 0), N=(10, 0, 0), LH=(-.40, .92, 1.12), RH=(.40, .90, 1.10), LF=(-.17, .24, .10), fL=30, jaw=20)), (1.36, dict(hip=(0, .74, .30), H=(48, 0, 0), C=(74, 0, 0), N=(30, 0, 0), LH=(-.36, .62, .74), RH=(.34, .60, .76), LF=(-.19, .10, .30), fL=0, pL=.4, pR=.4)),
   (1.7, dict(hip=(0, .80, .22), H=(40, 0, 0), C=(62, 0, 0), N=(18, 0, 0), LH=(-.22, .66, .56), RH=(.24, .66, .62), pL=0, pR=0, jaw=16)), (2.05, dict(hip=(0, .82, .20), C=(56, 0, 0), N=(2, 0, 0), jaw=6)), (2.7, m(hip=(0, .92, .16), H=(10, 0, 0), C=(24, 0, 0), N=(10, 0, 0), LH=(-.34, .92, .34), RH=(.36, .92, .30), LF=(-.17, .10, .22), RF=(.17, .10, .30), cL=.5, cR=.5))]),
 # a blow upon the stone goes through it into his chest; and he gives it back
 'heave/jolt': dict(sec=.72, hit=[.0], palm='wall', thud=[(.02, 9)], base=SET, keys=[(0, SET), (.07, dict(hip=(0, .80, -.40), H=(18, 0, 0), C=(24, 0, 0), N=(-14, 0, 0), jaw=24, LH=(-.36, 1.16, on(1.16, .36, .1)), RH=(.38, 1.06, on(1.06, .38, .1)))), (.2, dict(hip=(0, .72, -.36), H=(30, 0, 0), C=(44, 0, 0), N=(26, 0, 0))), (.38, dict(hip=(0, .84, .02), H=(44, 0, 0), C=(62, 0, 0), N=(8, 0, 0), jaw=18, LH=(-.34, 1.18, .92), RH=(.36, 1.12, .92))), (.72, SET)]),
}
if __name__ == '__main__': write(Rig(sys.argv[1]), S, sys.argv[2])
