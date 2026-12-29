"""Key poses for a man, drawn on the skeleton the motion model was taught on (SOMA, 77 joints), so that it can be asked to act what happens between them.
A pose is written as in tools/assets/keys.py, (right, up, forward) metres and degrees, but in the frame of the man himself: `at` (right, forward) is where he stands and `yaw` how far he has turned to his right in all.
What was not said is as in STAND. Give whole poses, never half of one."""
import os, sys, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../assets'))
import keys; from clips import SOMA, AT, Y, HIP; from canon import NAMES, PARENT
KIN = {'HeadEnd': 'Head', 'Jaw': 'Head', 'LeftEye': 'Head', 'RightEye': 'Head'}
def par(n):
    if n in KIN: return KIN[n]
    if n == 'Hips': return None
    if n in PARENT and n in AT: return PARENT[n]
    s = 'Left' if n.startswith('Left') else 'Right'; r = n[len(s):]
    if r == 'ToeEnd': return s + 'ToeBase'
    f, k = r[:-3] if r.endswith('End') else r[:-1], r[-3:] if r.endswith('End') else r[-1]; last = '3' if 'Thumb' in f else '4'; return s + 'Hand' if k == '1' else s + f + (last if k == 'End' else str(int(k) - 1))
UP = [par(n) for n in SOMA]
def bones(take):
    """The length of every bone, read off any take of the model's own."""
    d = np.load(take); P, G = d['pos'].astype(float), d['rot'].astype(float); return np.array([[0, 0, 0] if u is None else np.median(np.einsum('tji,tj->ti', G[:, AT[u]], P[:, i] - P[:, AT[u]]), 0) for i, u in enumerate(UP)])
class Man:
    """`off`: the model's bones; `rig`: the same in the game's axes, for keys.py."""
    def __init__(s, off):
        s.off = off; r = s.rig = object.__new__(keys.Rig); r.names = [n for n in NAMES if n in AT or n == 'Root']; r.parent = {n: PARENT[n] for n in r.names}; r.off = {n: Y @ off[AT[n]] if n in AT else np.zeros(3) for n in r.names}; r.hip = HIP; r.off['Hips'] = np.array([0, HIP, 0])
    def pose(s, p):
        """Global turn and place of all 77 joints, in the model's own axes (it faces +Z, his left is +X)."""
        p = dict(keys.STAND, hip=(0, .93, 0), H=(0, 0, 0), C=(4, 0, 0), N=(0, 0, 0), jaw=0, **{}) | dict(p); at, yaw = p.pop('at', (0, 0)), np.radians(p.pop('yaw', 0.)); m = keys.make(s.rig, dict(sec=1 / 30, keys=[(0, p)], base=keys.STAND)); s.short = m['short']
        from scipy.spatial.transform import Rotation as Q
        c, z = np.cos(-yaw), np.sin(-yaw); W = np.array([[c, 0, z], [0, 1, 0], [-z, 0, c]]); G = np.tile(np.eye(3), (77, 1, 1)); L = {n: Q.from_quat(q[0]).as_matrix() for n, q in m['rot'].items()}
        for i, n in enumerate(SOMA):
            u = UP[i]; q = L.get(n, np.eye(3)); G[i] = q if u is None else G[AT[u]] @ q
        G = np.array([Y @ W @ g @ Y for g in G]); P = np.zeros((77, 3)); P[0] = Y @ (W @ (m['hips'][0] * HIP) + np.array([at[0], 0, -at[1]]))
        for i in range(1, 77): P[i] = P[AT[UP[i]]] + G[AT[UP[i]]] @ s.off[i]
        return P, G
