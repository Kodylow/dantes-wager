"""python3 strokes.py <folder of performances> : every single stroke in every clip, from the moment the steel is wound to the moment it has run out, with what a judge of swordsmanship would ask of it. `strokes()` is used by chain.py."""
import sys, os, glob, numpy as np, mujoco; H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H]
from figure import mjcf; from scipy.ndimage import gaussian_filter1d as soft; from scipy.signal import find_peaks
M = mujoco.MjModel.from_xml_string(mjcf()); D = mujoco.MjData(M); QA = {M.joint(i).name: M.jnt_qposadr[i] for i in range(M.njnt)}; B = {M.body(i).name: i for i in range(M.nbody)}
def look(q):
    """Where everything is in every picture: parts, tip, middle of the blade, fist, and the soles' height."""
    X, S, F, com = [], [], [], []; s = [M.site(n).id for n in ('tip', 'mid', 'fist')]; f = [M.geom(n).id for n in ('LeftFoot', 'LeftToeBase', 'RightFoot', 'RightToeBase')]
    for x in q: D.qpos[:] = x; mujoco.mj_kinematics(M, D); mujoco.mj_comPos(M, D); X.append(D.xpos.copy()); S.append(D.site_xpos[s].copy()); com.append(D.subtree_com[1].copy()); F.append([D.geom_xpos[g][1] - np.abs(D.geom_xmat[g].reshape(3, 3)[1]) @ M.geom_size[g] for g in f])
    return dict(X=np.array(X), S=np.array(S), low=np.array(F), com=np.array(com))
def strokes(name, q, least=14):
    k = look(q); tip = k['S'][:, 0]; v = np.gradient(tip, axis=0) * 60; s = soft(np.linalg.norm(v, axis=1), 1); out = []; P = find_peaks(s, height=least, distance=8)[0]; low = [0, *find_peaks(-s, distance=5)[0], len(q) - 1]
    for h in P:
        a = max([x for x in low if x < h], default=0); b = min([x for x in low if x > h], default=len(q) - 1)
        while a > 0 and s[a] > s[h] * .5 and [x for x in low if x < a]: a = max(x for x in low if x < a)
        d = k['S'][h, 1] - k['X'][h, B['Hips']]; yaw = np.arctan2(d[0], d[2]); c, z = np.cos(-yaw), np.sin(-yaw); R = np.array([[c, 0, z], [0, 1, 0], [-z, 0, c]]); w = R @ v[h]; w /= np.linalg.norm(w); arm = np.linalg.norm(k['X'][h, B['RightHand']] - k['X'][h, B['RightArm']]) / .558; j = slice(max(a, 0), b + 1)
        bent = np.sqrt((q[j, QA['RightHand_z']] / np.radians(70)) ** 2 + (q[j, QA['RightHand_y']] / np.radians(30)) ** 2).max(); hipsyaw = lambda i: np.degrees(np.arctan2(*(lambda f: (f[0], f[2]))(turn(q[i, 3:7], (0, 0, 1))))); feet = k['X'][:, [B['LeftFoot'], B['RightFoot']]]; down = k['low'].reshape(len(q), 2, 2).min(2) < .025
        slide = np.linalg.norm(np.diff(feet[j][..., [0, 2]], axis=0), axis=2) * 60; slide = float((slide * down[j][1:]).sum() / max(down[j][1:].sum(), 1))
        out.append(dict(clip=name, a=int(a), h=int(h), b=int(b), yaw=float(yaw), way=w.round(2), fast=float(s[h]), high=float(k['S'][h, 1, 1]), reach=float(np.hypot(d[0], d[2])), arm=float(arm), wrist=float(bent), slide=slide, step=float(np.linalg.norm((k['com'][b] - k['com'][a])[[0, 2]])), ahead=float((k['com'][b] - k['com'][a])[[0, 2]] @ [np.sin(yaw), np.cos(yaw)]), chest=float(((hipsyaw(h) - np.degrees(yaw) + 180) % 360) - 180), high0=float(k['X'][h, 1, 1])))
    return out
def turn(q, v): r = np.zeros(3); mujoco.mju_rotVecQuat(r, np.array(v, float), q); return r
if __name__ == '__main__':
    print('clip         wound  hit  end | goes (right->left +x, up, away) | m/s  height reach arm wrist slide step  hips from target')
    for f in sorted(glob.glob(sys.argv[1] + '/*.npz')):
        for i, o in enumerate(strokes(os.path.basename(f)[:-4], np.load(f)['q'])): print(f"{o['clip']:10s} {i} {o['a']:4d} {o['h']:4d} {o['b']:4d} | {o['way']} | {o['fast']:4.0f} {o['high']:.2f} {o['reach']:.2f} {o['arm']:.2f} {o['wrist']:.2f} {o['slide']:.2f} {o['ahead']:.2f} {o['chest']:.0f}")
