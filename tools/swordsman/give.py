"""python3 give.py <what was learnt.npz> <take.npz> [--from s --to s] : a performance as a take of 77 joints, as tools/assets/clips.py wants it. It keeps all sixty pictures a second, so a second of the take is two of its own (clips.py believes in thirty).
He is turned so that at the blow the man he strikes stands straight ahead. Says the seconds, in the take, at which the blade goes through."""
import sys, os, argparse, numpy as np, mujoco; H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(H, '../blender'), os.path.join(H, '../assets')]
from figure import mjcf, SOMA, AT, bare; from pose import UP, bones as _; from scipy.spatial.transform import Rotation as Q
OFF = np.load(os.path.join(H, 'off.npy'))
def places(q):
    m = mujoco.MjModel.from_xml_string(mjcf()); d = mujoco.MjData(m); R, P, S = [], [], []; name = [m.body(i).name for i in range(m.nbody)]; s = [m.site(x).id for x in ('fist', 'mid', 'tip')]; foot = [m.geom(x).id for x in ('LeftFoot', 'LeftToeBase', 'RightFoot', 'RightToeBase')]; low = []
    for x in q: d.qpos[:] = x; mujoco.mj_kinematics(m, d); R.append(d.xmat.reshape(-1, 3, 3).copy()); P.append(d.xpos.copy()); S.append(d.site_xpos[s].copy()); low.append([d.geom_xpos[g][1] - np.abs(d.geom_xmat[g].reshape(3, 3)[1]) @ m.geom_size[g] for g in foot])
    return name, np.array(R), np.array(P), np.array(S), np.array(low), q[:, m.joint('tilt').qposadr[0]], q
def soma(q):
    name, R, P, S, low, tilt, _ = places(q); n = len(q); B = {k: R[:, i] for i, k in enumerate(name)}; G = np.zeros((n, 77, 3, 3)); half = lambda a, b, w: (Q.from_matrix(a) * Q.from_rotvec((Q.from_matrix(a).inv() * Q.from_matrix(b)).as_rotvec() * w)).as_matrix()
    for i, x in enumerate(SOMA):
        if x in B and x not in ('LeftForeArm', 'RightForeArm'): G[:, i] = B[x]
        elif x in ('Neck2',): G[:, i] = half(B['Neck1'], B['Head'], .5)
        elif x in ('HeadEnd', 'Jaw', 'LeftEye', 'RightEye'): G[:, i] = B['Head']
        elif 'ForeArm' in x: s = x[:-7]; r = B[s + 'ForeArm'].swapaxes(1, 2) @ B[s + 'Roll']; a = np.unwrap(np.arctan2(r[:, 2, 1], r[:, 1, 1])); a -= 2 * np.pi * np.round((np.median(a) + np.pi / 2) / (2 * np.pi)); G[:, i] = B[s + 'ForeArm'] @ Q.from_rotvec(np.stack([a * .6, 0 * a, 0 * a], 1)).as_matrix()
        elif 'Hand' in x: G[:, i] = B[x[:x.index('Hand') + 4]]
        elif 'ToeEnd' in x: G[:, i] = B[x[:-3] + 'Base']
    # The hilt has shifted in the fist: the game's sword is fast in the hand, so the hand takes that turn.
    h = AT['RightHand']; k = [i for i, x in enumerate(SOMA) if x.startswith('RightHand')]; G[:, k] = (G[:, h] @ Q.from_rotvec(np.stack([0 * tilt, tilt, 0 * tilt], 1)).as_matrix())[:, None]
    X = np.zeros((n, 77, 3)); X[:, 0] = P[:, name.index('Hips')]
    for i in range(1, 77): u = AT[UP[i]]; X[:, i] = X[:, u] + np.einsum('tij,j->ti', G[:, u], OFF[i])
    return G, X, S, low, tilt
def hits(S, least=9.):
    v = np.linalg.norm(np.gradient(S[:, 2], axis=0), axis=1) * 60; from scipy.signal import find_peaks; return [i for i in find_peaks(v, height=least, distance=12)[0]], v
def main():
    a = argparse.ArgumentParser(); a.add_argument('clip'); a.add_argument('out'); a.add_argument('--from', dest='a', type=float, default=0); a.add_argument('--to', dest='z', type=float, default=99); a.add_argument('--hit', type=float); a.add_argument('--ahead', type=float, help='degrees he is turned more to his left'); a.add_argument('--faces', type=float, help='a struck man (react.py): the way he looks at the start, degrees from +Z towards +X; that way is ahead, whatever his blade does'); o = a.parse_args()
    f = np.load(o.clip); told = [int(round(h * 60)) for h in f['hits']] if 'hits' in f else []; q = f['q'][int(o.a * 60):int(o.z * 60) + 1]; G, X, S, low, tilt = soma(q); hs, v = hits(S); i = int(o.hit * 60) if o.hit else max(hs, key=lambda h: v[h]) if hs else int(v.argmax()); d = sum((lambda v: v / np.hypot(v[0], v[2]))(S[j, 1] - X[j, 0]) for j in told or [i]); y = -np.arctan2(d[0], d[2]) + np.radians(o.ahead or 0) if o.faces is None else -np.radians(o.faces); W = Q.from_rotvec([0, y, 0]).as_matrix(); o0 = X[0, 0] * [1, 0, 1]; X = (X - o0) @ W.T; G = W @ G; c = low < .02
    np.savez(o.out, rot=G.astype('f4'), pos=X.astype('f4'), contact=np.concatenate([c, c[:, 2:]], 1), hit=[h / 30 for h in hs], main=i / 30, settled=1); print(os.path.basename(o.out), 'pictures', len(q), 'fast at', [f'{h / 60:.2f}s {v[h]:.0f} m/s' for h in hs], 'hilt shifts', np.degrees(tilt).min().round(), np.degrees(tilt).max().round())
if __name__ == '__main__': main()
