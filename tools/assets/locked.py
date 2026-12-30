"""python3 tools/assets/locked.py <a body raw.glb> <out.glb>   Drawn with keys.py: the Locked, up to the neck in the ice of Cocytus, "Setting their teeth unto the note of storks" (Inf. 32.35). Only the neck, the head and the jaw are ever seen; under the floor he stands with his arms bound to him."""
import sys; from keys import *
from damned import m, loop
IN = m(hip=(0, .90, 0), H=(0, 0, 0), C=(6, 0, 0), N=(34, 0, 0), jaw=4, LF=(-.09, .10, 0), RF=(.09, .10, 0), kL=(-.1, 0, 1), kR=(.1, 0, 1), LH=(-.12, .98, .20), RH=(.12, .94, .20), eL=(-1, -.2, -.3), eR=(1, -.2, -.3), cL=.8, cR=.8)
UP = dict(N=(-24, 0, 0), C=(-4, 0, 0))
S = {
 # "Each one his countenance held downward bent", and he shivers
 'locked/still': loop(2.4, IN, [(0, {}), (.5, dict(N=(36, 3, 2))), (1.1, dict(N=(31, -5, -2), jaw=9)), (1.3, dict(N=(33, -4, -2), jaw=2)), (1.45, dict(N=(32, -4, -1), jaw=9)), (1.6, dict(N=(33, -3, 0), jaw=2))], ('N', 1, 7, 1.2, 0)),
 # the head comes up, the teeth go like a stork's bill, and then all the neck there is
 'locked/bite': dict(sec=1.6, base=IN, keys=[(0, {}), (.16, dict(UP, jaw=26)), *[(.22 + .06 * i, dict(UP, N=(-24, 4 * (-1) ** i, 0), jaw=2 if i % 2 else 24)) for i in range(7)], (.68, dict(N=(-44, 0, 6), C=(-12, 0, 0), jaw=48)), (.80, dict(N=(12, 0, 0), C=(22, 0, 0), jaw=46)), (.86, dict(N=(20, 0, 0), C=(24, 0, 0), jaw=2)), (1.0, dict(N=(6, 16, 8), C=(20, 0, 0), jaw=2)), (1.16, dict(N=(26, -10, -4), jaw=14)), (1.6, IN)]),
 # somebody's leg, shaken as a dog shakes it
 'locked/gnaw': loop(.8, {**IN, 'N': (-6, 0, 0), 'C': (16, 0, 0), 'jaw': 16}, [(0, {}), (.2, dict(N=(-8, 30, 12), jaw=8)), (.4, dict(N=(4, 0, 0), jaw=18)), (.6, dict(N=(-8, -30, -12), jaw=8))], ('N', 1, 4, 2, 0)),
 # struck: it hangs
 'locked/numb': loop(2.0, {**IN, 'N': (58, 0, 14), 'jaw': 34}, [(0, {}), (.7, dict(N=(62, 6, 18))), (1.4, dict(N=(56, -5, 10), jaw=28))]),
}
if __name__ == '__main__': write(Rig(sys.argv[1]), S, sys.argv[2])
