"""python3 tools/assets/pairs.py <takes dir> [ids...]
Locks two bodies together. Each was moved on its own by motion.py, close to its drawn path but not to the other man; here hands close on wrists, steel goes through flesh, and nothing slides. Writes take 7 of both, which clips.py uses as they are."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from motion import *
from strokes import S
from stride import parent, rest, SOMA, AT, Q
ROOT, NECK, HEAD_, CHEST = 0, 4, 6, 3; LEG = {'L': 67, 'R': 72}
class Man:
    def __init__(s, take, m, at=0, gap=0):
        d = np.load(take); s.pos, s.rot, _ = settle(m, d['pos'], d['rot']); s.d = d; s.back = at
        if at: R = about(np.array([np.pi]))[0]; s.pos = s.pos @ R.T + [0, 0, gap]; s.rot = R @ s.rot
        s.gap = gap; s.n = len(s.pos)
    def grip(s, side): h = HA[side]; return s.pos[:, h] + np.einsum('tij,j->ti', s.rot[:, h], grip(side))
    def blade(s, side): k = 1 if side == 'L' else -1; return np.einsum('tij,j->ti', s.rot[:, HA[side]], np.array([k * np.sin(TILT[side]), 0, np.cos(TILT[side])]))
    def shift(s, side, by, w, R=None):
        """Moves a hand by so much, the arm following, the hand's own turn kept."""
        h = HA[side]; return reach(s.pos, s.rot, side, s.pos[:, h] + by * w[:, None], s.rot[:, h] if R is None else R, np.where(w > 0, 1., 0.) if R is None else w)
    def lean(s, by, w):
        """Carries the whole body over the floor, feet and all."""
        s.pos += (by * [1, 0, 1])[None] * w[:, None, None] if by.ndim == 1 else (by * [1, 0, 1])[:, None] * w[:, None, None]
    def stand(s, off, P0):
        s.pos[:, 0] = P0
        for i in range(1, 77): p = AT[parent(SOMA[i])]; s.pos[:, i] = s.pos[:, p] + s.rot[:, p] @ off[i]
    def kneel(s, off, t, down, held, fall, land):
        """On both knees, upright, arms hanging dead, from `down` to `fall`; then over on his face, stiff from the knees, by `land`. `held` is when his head is pulled back."""
        rx = lambda a: Q.from_rotvec(np.radians(np.multiply.outer(a, [1., 0, 0]))).as_matrix(); rz = lambda a: Q.from_rotvec(np.radians(np.multiply.outer(a, [0, 0, 1.]))).as_matrix(); k0 = int(down[0] * 30); f = s.rot[k0, 0][:, 2]; W = about(np.array([np.arctan2(f[0], f[2])]))[0]; n = s.n; T = np.repeat(np.eye(3)[None, None], n, 0).repeat(77, 1); breath = np.sin(t * 5.2) * 1.6 * (t < fall); back = during(t, held, fall, .3); done = np.clip((t - fall) / (land - fall), 0, 1); arm = {}
        def of(j): return SOMA[j]
        for i in range(77):
            a = of(i); sd = -1 if a.startswith('Left') else 1; nm = a[4:] if sd < 0 else a[5:] if a.startswith('Right') else a
            if a in ('Spine1', 'Spine2'): R = rx(3 + breath * .4 - 5 * back[:, None].ravel())
            elif a in ('Chest',): R = rx(7 + breath - 12 * back)
            elif a.startswith('Neck') or a in ('Head', 'HeadEnd', 'Jaw', 'LeftEye', 'RightEye'): R = rx(24 + breath * 1.5 - 44 * back)
            elif nm == 'Leg': R = rx(np.full(n, -4.)) @ rz(-sd * 7)
            elif nm == 'Shin': R = rx(np.full(n, 82.))
            elif nm in ('Foot',): R = rx(np.full(n, 150.))
            elif nm.startswith('Toe'): R = rx(np.full(n, 140.))
            elif nm == 'Shoulder': R = rx(4 + breath * .5) @ rz(sd * 6)
            elif a.startswith(('Left', 'Right')): bend = 0 if nm == 'Arm' else 14; R = rx(-6 - bend + breath + 10 * back) @ rz(sd * (74 if nm == 'Arm' else 82 if sd < 0 else 66))
            else: R = rx(np.zeros(n))
            T[:, i] = W @ R
        th = 80 * done ** 2 * (1 + 0 * done); up = [i for i in range(77) if not any(x in SOMA[i] for x in ('Shin', 'Foot', 'Toe'))]; F = W @ rx(th) @ W.T; T[:, up] = F[:, None] @ T[:, up]
        w = np.clip((t - down[0]) / (down[1] - down[0]), 0, 1); w = w * w * (3 - 2 * w); A = Q.from_matrix(s.rot.reshape(-1, 3, 3)); B = Q.from_matrix(T.reshape(-1, 3, 3)); R = (A * Q.from_rotvec((A.inv() * B).as_rotvec() * np.repeat(w, 77)[:, None])).as_matrix().reshape(n, 77, 3, 3)
        kn = [AT['LeftShin'], AT['RightShin']]; c = s.pos[k0:int(down[1] * 30), kn].mean((0, 1)) * [1, 0, 1]; P = s.pos.copy(); m = Man.__new__(Man); m.pos = P.copy(); m.rot = T; m.stand(off, np.zeros((n, 3))); d = m.pos[:, kn].mean(1); hips = c + [0, .055, 0] + np.outer(np.sin(np.radians(th)), [0, .07, 0]) - d; s.rot = R; s.stand(off, P[:, 0] * (1 - w)[:, None] + hips * w[:, None]); low = s.pos[:, :, 1].min(1); s.pos[:, :, 1] += (np.clip(.02 - low, 0, 1) * w)[:, None]
    def save(s, out, hit):
        p, r = s.pos, s.rot
        if s.back: R = about(np.array([np.pi]))[0]; p = (p - [0, 0, s.gap]) @ R; r = R.T @ r
        np.savez(out, rot=r, pos=p, contact=s.d['contact'], hit=hit, settled=1)
def during(t, a, z, soft=.14): x = np.clip(np.minimum((t - a) / soft + 1, (z - t) / soft + 1), 0, 1); return x * x * (3 - 2 * x)
def scissors(h, f, t):
    f.kneel(f.off, t, (1.62, 2.1), 2.75, 3.95, 4.45)
    f.lean(np.array([.03, 0, .24]), during(t, .34, 1.05, .32)); w = during(t, .28, .74, .16); by = h.grip('L') - (f.pos[:, HA['R']] + (f.pos[:, EL['R']] - f.pos[:, HA['R']]) * .22); print('wrist', np.linalg.norm(by[w > .9], axis=1).max().round(2), h.shift('L', -by * .45, w), f.shift('R', by * .55, w))
    w = during(t, 1.46, 1.70, .12); thigh = f.pos[:, LEG['R']] * .45 + f.pos[:, LEG['R'] + 1] * .55; g, b = h.grip('L'), h.blade('L'); d = thigh - g; by = d - (d * b).sum(1, keepdims=True) * b; print('thigh', np.linalg.norm(by[w > .9], axis=1).max().round(2), h.shift('L', by, w))
    # both hands come over his shoulders and the blades cross in front of the throat, edges to it
    rise, drop = np.clip((t - 2.5) / .33, 0, 1), np.clip((3.47 - t) / .1, 0, 1); w = np.minimum(rise * rise * (3 - 2 * rise), drop); fw = unit(f.rot[:, CHEST][:, :, 2] * [1, 0, 1]); up = np.array([0, 1., 0]); rt = np.cross(fw, up); throat = f.pos[:, NECK] * .5 + f.pos[:, HEAD_] * .5; close = .02 * np.sin(np.clip((t - 2.85) / .5, 0, 1) * np.pi)[:, None]
    chest = h.pos[:, CHEST]; by = throat - fw * .34 - chest; h.lean(by, w)
    for s, k in (('R', 1), ('L', -1)):
        b = unit(-k * rt * .90 + fw * .16 - up * .20); g = throat + k * rt * .27 + fw * (.125 - close) + up * .10; e = unit(up * .85 - fw * .5) + 0 * b; R = np.stack([hand(b[i], unit(e[i] - b[i] * (e[i] @ b[i])), s) for i in range(h.n)]); R = ease(h.pos, h.rot, s, g - np.einsum('tij,j->ti', R, grip(s)), R, b, np.full(h.n, .5)); print(s, reach(h.pos, h.rot, s, h.pos[:, HA[s]] * (1 - w)[:, None] + (g - np.einsum('tij,j->ti', R, grip(s))) * w[:, None], R, w))
unit = norm
PAIRS = {'scissors': (scissors, 1.2)}
if __name__ == '__main__':
    D = sys.argv[1]
    for i in sys.argv[2:] or PAIRS:
        fn, gap = PAIRS[i]; seed = os.environ.get('SEED', '00'); off = rest(f'{D}/hero-light1_0.npz'); a, b = f'finish/{i}/hero', f'finish/{i}/foe'; h = Man(f"{D}/{a.replace('/', '-')}_{seed[0]}.npz", S[a]); f = Man(f"{D}/{b.replace('/', '-')}_{seed[1]}.npz", S[b], 1, gap); f.off = h.off = off; t = np.arange(h.n) / 30; fn(h, f, t)
        for m, q in ((h, a), (f, b)): m.save(f"{D}/{q.replace('/', '-')}_7.npz", S[q]['hit'])
