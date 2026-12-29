"""The last look at a body before it goes into the game: every hinge bends the way a hinge can. Places stay where they are; what changes is how a limb is turned about its own length, which a motion model does not mind and an eye does."""
import numpy as np
from scipy.ndimage import gaussian_filter1d as soft
from scipy.spatial.transform import Rotation as Q
from scipy.spatial.transform import Slerp
D = 180 / np.pi
def rot(axis, a): v = np.zeros((len(a), 3)); v[:, 'xyz'.index(axis)] = a; return Q.from_rotvec(v).as_matrix()
def twist(m, i): q = Q.from_matrix(m).as_quat(); a = 2 * np.arctan2(q[:, i], q[:, 3]); return (a + np.pi) % (2 * np.pi) - np.pi
T = lambda m: np.swapaxes(m, 1, 2)
def least(a, w, lo, hi, most, small=.02):
    """How far to turn a limb about its length, picture by picture, so that the angle a (which counts only where w is near 1) comes between lo and hi: the way through the whole clip that asks least, so nothing jumps where an angle goes round past half a turn. All in degrees but a."""
    g = np.arange(-300, 301, 4.); n = len(a); x = (np.degrees(a)[:, None] + g[None] + 180) % 360 - 180; C = w[:, None] * (np.maximum(x - hi, 0) + np.maximum(lo - x, 0)) ** 2 / 100 + small * (g / 30) ** 2
    s = np.abs(g[:, None] - g[None]); S = (s / 14) ** 2 + np.maximum(s - most, 0) ** 2 / 4; best, back = C[0], []
    for t in range(1, n): m = best[None] + S; k = m.argmin(1); back.append(k); best = m[np.arange(len(g)), k] + C[t]
    k = int(best.argmin()); out = [k]
    for b in back[::-1]: k = b[k]; out.append(k)
    return soft(g[out[::-1]], 1.6) / D
def over(a, lo, hi): return np.maximum(a - hi, 0) + np.minimum(a - lo, 0)
def calm(m, s): 
    v = np.concatenate([Q.from_matrix(m).as_quat()]); 
    for t in range(1, len(v)): v[t] *= 1 if v[t] @ v[t - 1] >= 0 else -1
    v = soft(v, s, axis=0, mode='nearest'); return Q.from_quat(v).as_matrix()
def right(r, side_swing=38):
    """r: name -> (pictures, 3, 3), each turn against the joint above it, as in clips.py."""
    r = {k: v.copy() for k, v in r.items()}; n = len(r['Hips'])
    # Too deep a fold at the hips: the pelvis comes up and the back takes it.
    lift = np.max([np.arctan2(-t[:, 2], np.where(t[:, 1] > .3, -1, 1) * np.hypot(t[:, 0], t[:, 1])) for t in (-r['LeftLeg'][:, :, 1], -r['RightLeg'][:, :, 1])], axis=0) * D; d = soft(np.clip(over(lift, -200, 118), 0, 40), 3) / D; M = rot('x', d); r['Hips'] = r['Hips'] @ M
    for j in ('LeftLeg', 'RightLeg', 'Spine1'): r[j] = T(M) @ r[j]
    for S, k in (('Left', -1.), ('Right', 1.)):
        # Knees.
        s = -r[S + 'Shin'][:, :, 1]; bent = np.arccos(np.clip(-s[:, 1], -1, 1)) * D; w = np.clip((bent - 8) / 14, 0, 1); a = np.arctan2(s[:, 0], s[:, 2]); th = -least(a, w, -30, 30, 14); M = rot('y', th); r[S + 'Leg'] = r[S + 'Leg'] @ M; r[S + 'Shin'] = T(M) @ r[S + 'Shin']
        # An arm that folds right through itself goes round instead: from the last picture before to the first after, by the short way.
        bent = np.degrees(np.arccos(np.clip(r[S + 'ForeArm'][:, 0, 0], -1, 1)))
        for t in np.flatnonzero(bent > 148):
            a, b = t, t
            while a > 0 and bent[a] > 84: a -= 1
            while b < n - 1 and bent[b] > 84: b += 1
            if b - a > 24: a, b = max(a, t - 12), min(b, t + 12)
            u = np.linspace(0, 1, b - a + 1); u = u * u * (3 - 2 * u) * .5 + u * .5
            for j in ('Arm', 'ForeArm', 'Hand'): r[S + j][a:b + 1] = Slerp([0, 1], Q.from_matrix(r[S + j][[a, b]]))(u).as_matrix()
            bent[a:b + 1] = 0
        # Elbows: the forearm swings to the front of the arm.
        f = r[S + 'ForeArm'][:, :, 0] * k; bent = np.arccos(np.clip(f[:, 0] * k, -1, 1)) * D; w = np.clip((bent - 10) / 16, 0, 1); a = np.arctan2(f[:, 1], -f[:, 2]); th = -least(a, w, -side_swing, side_swing, 26); M = rot('x', th); r[S + 'Arm'] = r[S + 'Arm'] @ M; r[S + 'ForeArm'] = T(M) @ r[S + 'ForeArm']
        # The forearm rolls half a turn and no more; the fist gives the rest.
        a = (twist(r[S + 'ForeArm'], 0) + twist(r[S + 'Hand'], 0)) * -k; x = least(a, np.ones(n), -80, 80, 26); r[S + 'Hand'] = rot('x', -x * k) @ r[S + 'Hand']
        # Toes up only so far.
        t = -r[S + 'Foot'][:, :, 2]; x = soft(np.clip(over(np.arcsin(np.clip(t[:, 1], -1, 1)) * D, -58, 34), -30, 30), 1.5) / D; r[S + 'Foot'] = rot('x', -x) @ r[S + 'Foot']
    for j in ('Hips', 'Spine1', 'LeftLeg', 'RightLeg', 'LeftShin', 'RightShin', 'LeftFoot', 'RightFoot'): r[j] = calm(r[j], .9)
    for S in ('Left', 'Right'):
        for j in ('Arm', 'ForeArm', 'Hand'): r[S + j] = calm(r[S + j], .5)
    return r
