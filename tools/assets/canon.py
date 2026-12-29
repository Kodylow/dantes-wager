"""The one humanoid skeleton. Every body is bound to it and every clip is written for it, so any clip plays on any body.
Game space: metres, Y up, facing -Z, so the character's left is -X. At rest every joint has no rotation and the body stands in a T."""
import numpy as np
FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']
def _tree():
    t = [('Root', None), ('Hips', 'Root'), ('Spine1', 'Hips'), ('Spine2', 'Spine1'), ('Chest', 'Spine2'), ('Neck1', 'Chest'), ('Neck2', 'Neck1'), ('Head', 'Neck2')]
    for s in ('Left', 'Right'):
        t += [(s + 'Shoulder', 'Chest'), (s + 'Arm', s + 'Shoulder'), (s + 'ForeArm', s + 'Arm'), (s + 'Hand', s + 'ForeArm')]
        for f in FINGERS: t += [(s + f + '1', s + 'Hand'), (s + f + '2', s + f + '1')]
    for s in ('Left', 'Right'): t += [(s + 'Leg', 'Hips'), (s + 'Shin', s + 'Leg'), (s + 'Foot', s + 'Shin'), (s + 'ToeBase', s + 'Foot')]
    return t
TREE = _tree(); NAMES = [n for n, _ in TREE]; PARENT = dict(TREE)
def turn(a, b):
    """The smallest rotation that takes direction a to direction b."""
    a = np.asarray(a, float) / np.linalg.norm(a); b = np.asarray(b, float) / np.linalg.norm(b); v = np.cross(a, b); c = float(a @ b)
    if c < -.9999: return np.diag([-1., -1., 1.])
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def straighten(J):
    """J: joint -> place in the modelled pose. Gives A: the rotation of each limb from that pose into the T, and T: joint places in the T.
    Skin with inverse bind [A | -A J], which moves the mesh into the T for free, without touching a vertex."""
    A = {n: np.eye(3) for n in NAMES}
    for s, x in (('Left', -1.), ('Right', 1.)):
        out = np.array([x, 0, 0]); chain = [s + 'Arm', s + 'ForeArm', s + 'Hand']; prev = np.eye(3)
        for j, c in zip(chain, [s + 'ForeArm', s + 'Hand', s + 'Middle1']): A[j] = prev = turn(prev @ (J[c] - J[j]), out) @ prev
        for f in FINGERS:
            A[s + f + '1'] = A[s + f + '2'] = A[s + 'Hand']
            if f != 'Thumb': A[s + f + '1'] = turn(A[s + 'Hand'] @ (J[s + f + '2'] - J[s + f + '1']), out) @ A[s + 'Hand']; A[s + f + '2'] = A[s + f + '1']
        A[s + 'Leg'] = turn(J[s + 'Shin'] - J[s + 'Leg'], [0, -1, 0]); A[s + 'Shin'] = turn(A[s + 'Leg'] @ (J[s + 'Foot'] - J[s + 'Shin']), [0, -1, 0]) @ A[s + 'Leg']
        d = J[s + 'ToeBase'] - J[s + 'Foot']; A[s + 'Foot'] = A[s + 'ToeBase'] = turn([d[0], 0, d[2]], [0, 0, -1])
    T = {}
    for n, p in TREE: T[n] = J[n] if p is None else T[p] + A[p] @ (J[n] - J[p])
    return A, T
