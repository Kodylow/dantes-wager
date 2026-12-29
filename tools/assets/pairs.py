"""python3 tools/assets/pairs.py <takes dir> [ids...]
Locks two bodies together. Each was moved on its own by motion.py, close to its drawn path but not to the other man; here hands close on wrists, steel goes through flesh, and nothing slides. Writes take 7 of both, which clips.py uses as they are."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from motion import *
from strokes import S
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
    def save(s, out, hit):
        p, r = s.pos, s.rot
        if s.back: R = about(np.array([np.pi]))[0]; p = (p - [0, 0, s.gap]) @ R; r = R.T @ r
        np.savez(out, rot=r, pos=p, contact=s.d['contact'], hit=hit, settled=1)
def during(t, a, z, soft=.14): x = np.clip(np.minimum((t - a) / soft + 1, (z - t) / soft + 1), 0, 1); return x * x * (3 - 2 * x)
def scissors(h, f, t):
    w = during(t, .28, .74, .16); by = h.grip('L') - (f.pos[:, HA['R']] + (f.pos[:, EL['R']] - f.pos[:, HA['R']]) * .22); print('wrist', np.linalg.norm(by[w > .9], axis=1).max().round(2), f.shift('R', by, w))
    w = during(t, 1.46, 1.70, .12); thigh = f.pos[:, LEG['R']] * .45 + f.pos[:, LEG['R'] + 1] * .55; g, b = h.grip('L'), h.blade('L'); d = thigh - g; by = d - (d * b).sum(1, keepdims=True) * b; print('thigh', np.linalg.norm(by[w > .9], axis=1).max().round(2), h.shift('L', by, w))
    w = during(t, 2.7, 3.34, .25); throat = f.pos[:, NECK] + unit(f.pos[:, HEAD_ + 1] * 0 + f.rot[:, CHEST][:, :, 2]) * .10; gR, bR, gL, bL = h.grip('R'), h.blade('R'), h.grip('L'), h.blade('L'); u = ((throat - gR) * bR).sum(1); v = ((throat - gL) * bL).sum(1); by = throat - (gR + bR * np.clip(u, .2, .9)[:, None] + gL + bL * np.clip(v, .2, .9)[:, None]) / 2; print('throat', by[w > .9].mean(0).round(2)); h.lean(by, w * .75); by = by * [.25, 1, .25]; print(h.shift('R', by, w), h.shift('L', by, w))
unit = norm
PAIRS = {'scissors': (scissors, 1.2)}
if __name__ == '__main__':
    D = sys.argv[1]
    for i in sys.argv[2:] or PAIRS:
        fn, gap = PAIRS[i]; seed = os.environ.get('SEED', '00'); a, b = f'finish/{i}/hero', f'finish/{i}/foe'; h = Man(f"{D}/{a.replace('/', '-')}_{seed[0]}.npz", S[a]); f = Man(f"{D}/{b.replace('/', '-')}_{seed[1]}.npz", S[b], 1, gap); t = np.arange(h.n) / 30; fn(h, f, t)
        for m, q in ((h, a), (f, b)): m.save(f"{D}/{q.replace('/', '-')}_7.npz", S[q]['hit'])
