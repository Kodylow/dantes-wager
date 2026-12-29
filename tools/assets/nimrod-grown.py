"""python3 tools/assets/nimrod-grown.py <nimrod-head|nimrod-horn> <raw.npz> <raw.glb>          then: sh tools/assets/pack.sh raw.glb public/assets/body/<name>.glb 2048
Nimrod's head and horn, grown alone and brought into the measures of the fight by giant.py, which is only borrowed from here.
The head lies in the sculpture's own rest frame (src/sim/guardians/nimrod/plan.ts): lips where `N.mouth` is, the foot of the beard on the breast. He was grown crying out; body-head.ts shuts the jaw. The horn is ten metres from tip to rim, about its own middle, in the plane of X and Y, tip at -X."""
import sys, giant
S, Y, Z = 19., 23.3, 2.3   # metres to one length of the grown head, and where its middle comes to lie
giant.WHO |= {
    'nimrod-head': dict(tall=S, at=(0, Y, Z), tris=90000, inside=[(0, Y, Z - 1), (0, Y - .3 * S, Z - 1)], lid=lambda p: (p[:, 1] > Y + .2 * S) | (p[:, 1] < Y - .488 * S), light=1.1),
    'nimrod-horn': dict(tall=10, tris=24000, cell=.0035)}
if __name__ == '__main__': giant.look(*sys.argv[2:]) if sys.argv[1] == 'look' else giant.made(*sys.argv[1:])
