"""python3 tools/assets/pairs.py <takes dir> [ids...]
Locks two bodies together. Each was moved on its own by motion.py, close to its drawn path but not to the other man; here hands close on wrists, steel goes through flesh, and nothing slides. Writes take 7 of both, which clips.py uses as they are."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from motion import *
from strokes import S
from stride import parent, rest, SOMA, AT, Q
ROOT, NECK, HEAD_, CHEST = 0, 4, 6, 3; LEG = {'L': 67, 'R': 72}
class Man:
    def __init__(s, take, m, at=0, gap=0, k=1.):
        """k: how large this body is beside the one the motion was made for. He grows about his own feet, so his steps keep their length."""
        d = np.load(take); s.pos, s.rot, _ = settle(m, d['pos'], d['rot']); s.d = d; s.back = at; s.k = k; foot = s.pos[:, :1] * [1, 0, 1]; s.pos = foot + (s.pos - foot) * k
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
    def pose(s, off, w, of, k=0, hip=None):
        """Bends the body towards a pose given by hand, joint by joint, as far as w says. of(joint, side, name without its side) gives turns from the T pose, facing the way he faces at frame k. His hips stay where they are, or go to the height hip."""
        f = s.rot[k, 0][:, 2]; W = about(np.array([np.arctan2(f[0], f[2])]))[0]; n = s.n; T = np.stack([W @ (lambda a: of(a, -1 if a.startswith('Left') else 1, a[4:] if a.startswith('Left') else a[5:] if a.startswith('Right') else a))(SOMA[i]) for i in range(77)], 1)
        A, B = (Q.from_matrix(x.reshape(-1, 3, 3)) for x in (s.rot, T)); P = s.pos[:, 0].copy(); P[:, 1] += 0 if hip is None else (hip - P[:, 1]) * w; s.rot = (A * Q.from_rotvec((A.inv() * B).as_rotvec() * np.repeat(w, 77)[:, None])).as_matrix().reshape(n, 77, 3, 3); s.stand(off, P)
    def move(s, by): s.pos += by[:, None]
    def save(s, out, hit):
        p, r = s.pos, s.rot
        if s.back: R = about(np.array([np.pi]))[0]; p = (p - [0, 0, s.gap]) @ R; r = R.T @ r
        foot = p[:, :1] * [1, 0, 1]; p = foot + (p - foot) / s.k; np.savez(out, rot=r, pos=p, contact=s.d['contact'], hit=hit, settled=1)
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
def rise(t, a, z): x = np.clip((t - a) / (z - a), 0, 1); return x * x * (3 - 2 * x)
def felled(t):
    """The giant. Stands braced; the cut hamstring drops him on his right knee; the sword in his back bows him; he claws over his shoulders for the man up there; when the blade is dragged out he only sways."""
    def of(a, sd, nm):
        z = np.zeros(len(t)); down = rise(t, .42, .85); land = np.exp(-((t - .92) / .12) ** 2); stab = np.exp(-((t - 1.72) / .16) ** 2); claw = during(t, 1.95, 2.85, .2); tw = claw * 16 * np.sin((t - 1.95) * 5.2); out = rise(t, 3.25, 3.42); spent = rise(t, 3.45, 3.9); sway = spent * 2 * np.sin(t * 3.1)
        lean = 6 + 14 * down * (1 - rise(t, 1.55, 1.68)) + 12 * land - 16 * stab - 10 * claw + 20 * out * (1 - spent) + 6 * spent + sway
        if a == 'Hips': return turn(lean * .3, tw * .3, 0)
        if a == 'Spine1': return turn(lean * .7, tw * .5, 0)
        if a in ('Spine2', 'Chest'): return turn(lean * 1.1 - 6 * stab, tw, sway)
        if a.startswith('Neck') or a in ('Head', 'HeadEnd', 'Jaw', 'LeftEye', 'RightEye'): return turn(lean + 8 - 34 * stab - 22 * claw + 24 * spent, tw * 1.5, 0)
        if nm == 'Leg': return turn(4 - down * 4, 0, 7) if sd > 0 else turn(-14 - 72 * down, 0, 6) if sd < 0 else 0
        if nm == 'Shin': return turn(8 + 80 * down, 0, 5) if sd > 0 else turn(8 - 4 * down, 0, 3)
        if nm == 'Foot' or nm.startswith('Toe'): return turn((130 if nm == 'Foot' else 95) * down) if sd > 0 else turn(z)
        if nm == 'Shoulder': return turn(z, 0, sd * (6 - 26 * claw))
        if a.startswith(('Left', 'Right')):
            low = turn(-26 * (1 - spent) - 14 * down, 0, sd * (62 + 12 * spent)) if nm == 'Arm' else turn(-52 * (1 - spent) - 14, 0, sd * (60 + 18 * spent)); high = turn(z + 20, 0, -sd * 52) if nm == 'Arm' else turn(z + 70, 0, -sd * 110)
            A, B_ = Q.from_matrix(low), Q.from_matrix(high); return (A * Q.from_rotvec((A.inv() * B_).as_rotvec() * claw[:, None])).as_matrix()
        return turn(z)
    return of
def colossus(h, f, t):
    """He is hung from the hilt: wherever the giant's back goes, he goes."""
    F = lambda x: int(round(x * 30)); f.rot[0, 0] = [[-1., 0, 0], [0, 1, 0], [0, 0, -1]]; f.pos[:, ROOT] = f.pos[0, ROOT]; f.pose(f.off, np.ones(len(t)), felled(t), hip=(.95 * (1 - rise(t, .42, .85)) + .50 * rise(t, .42, .85)) * f.k); f.kneel(f.off, t, (3.75, 4.2), 9, 4.35, 4.95)
    # he goes down past Dante, not on him
    kn = f.pos[F(4.3), [AT['LeftShin'], AT['RightShin']]].mean(0) * [1, 0, 1]; R = about(-.80 * rise(t, 4.15, 4.95)); f.pos = np.einsum('tij,tkj->tki', R, f.pos - kn) + kn; f.rot = R[:, None] @ f.rot
    up = np.array([0, 1., 0]); fw = unit(f.rot[:, CHEST][:, :, 2]); spine = unit(f.pos[:, NECK] - f.pos[:, ROOT]); G = f.pos[:, NECK] - fw * .15 + spine * .24; by = G - h.grip('R'); a, z = F(1.6), F(2.88); by[:a] = by[a]; by[z:] = by[z]; on = rise(t, 1.0, 1.55); off_ = np.clip((t - 2.88) / .5, 0, 1); hop = .95 * 4 * off_ * (1 - off_)
    b2 = by * on[:, None]; b2[:, [0, 2]] *= (1 - rise(t, 2.88, 3.35))[:, None]; b2[:, 1] = b2[:, 1] * (1 - off_ ** 1.6) + hop; h.move(b2); print('up', b2[:, 1].max().round(2), 'over', by[a].round(2))
    # the blade goes in along the spine, and stays in line with it while he rides
    w = during(t, 1.58, 2.85, .1); b = unit(-spine + fw * .18); e = unit(np.cross(b, np.cross(fw, b))); R = np.stack([hand(b[i], unit(e[i] - b[i] * (e[i] @ b[i])), 'R') for i in range(h.n)]); g = h.grip('R') * (1 - w)[:, None] + G * w[:, None]; R = ease(h.pos, h.rot, 'R', g - np.einsum('tij,j->ti', R, grip('R')), R, b, np.full(h.n, .02)); print('hilt', reach(h.pos, h.rot, 'R', g - np.einsum('tij,j->ti', R, grip('R')), R, w))
    w = np.maximum(during(t, 1.15, 1.5, .12), during(t, 1.85, 2.75, .15)); collar = f.pos[:, NECK] + np.cross(up, fw) * .13 + spine * .02 - fw * .03; print('collar', h.shift('L', collar - h.grip('L'), w))
    w = during(t, 2.0, 2.85, .18); side = np.cross(up, fw)
    for s_, k in (('R', -1), ('L', 1)): miss = f.pos[:, HEAD_] - fw * (.24 + .07 * np.sin(t * 8 + k))[:, None] + side * (k * (.24 + .05 * np.sin(t * 11 + 2 * k)))[:, None] + spine * (.10 + .08 * np.sin(t * 9 - k))[:, None]; print('claws', f.shift(s_, miss - f.grip(s_), w))
    low = h.pos[:, :, 1].min(1); print('low', low[F(3.45):].min().round(2)); h.move(np.stack([low * 0, np.clip(-low, 0, 1), low * 0], 1))
def turn(x=0, y=0, z=0): return Q.from_euler('ZYX', np.stack(np.broadcast_arrays(*(np.asarray(v, float) for v in (z, y, x))), -1), degrees=True).as_matrix()
def choked(t):
    """Hung up by the throat: long, head forced back, legs running on nothing."""
    def of(a, sd, nm):
        z = np.zeros(len(t)); g = rise(t, .28, .5); run = g * np.sin(t * 11 + (0 if sd < 0 else 2.6)); tw = 5 * np.sin(t * 7)
        if a == 'Hips': return turn(z - 6, tw)
        if a.startswith('Spine'): return turn(z - 3, tw * .5)
        if a == 'Chest': return turn(z + 2)
        if a.startswith('Neck'): return turn(5 - 19 * g)
        if a in ('Head', 'HeadEnd', 'Jaw', 'LeftEye', 'RightEye'): return turn(8 - 38 * g)
        if nm == 'Leg': return turn(-6 - 8 * g + 20 * run - 14 * (1 - g) * (sd < 0), 0, -sd * 6)
        if nm == 'Shin': return turn(12 + g * 18 + g * 26 * np.sin(t * 11 + (1.2 if sd < 0 else 3.8)), 0, -sd * 4)
        if nm == 'Foot' or nm.startswith('Toe'): return turn(z + 62 * g)
        if nm == 'Shoulder': return turn(z, 0, sd * -8)
        if a.startswith(('Left', 'Right')): return turn(z - 30, 0, sd * 40)
        return turn(z)
    return of
def pinned(t, lit, dead):
    """On his back with a man on his chest: he kicks and bridges, goes rigid as the fire gets in at lit, and is slack from dead."""
    fight = 1 - rise(t, lit - .1, lit + .25); stiff = (1 - fight) * (1 - rise(t, dead, dead + .25)); shake = stiff * np.sin(t * 43)
    def of(a, sd, nm):
        z = np.zeros(len(t)); k = np.sin(t * 9.5 + (0 if sd < 0 else 2.4)); buck = fight * np.clip(np.sin(t * 6.3), 0, 1)
        if a.startswith('Neck') or a in ('Head', 'HeadEnd', 'Jaw', 'LeftEye', 'RightEye'): return turn(z - 88 + 14 * fight - 26 * stiff + shake * 2) @ turn(z, 24 * (1 - fight - stiff) + fight * 10 * np.sin(t * 8))
        if a == 'Hips': return turn(z - 88 - 10 * buck - 12 * stiff)
        if nm == 'Leg': return turn(-86 - fight * (26 + 24 * k) + 5 * stiff + shake * 2, 0, -sd * (12 + 6 * fight))
        if nm == 'Shin': return turn(-84 + fight * (34 + 26 * np.sin(t * 9.5 + (1 if sd < 0 else 3.4))) + 5 * stiff + shake * 3, 0, -sd * 12)
        if nm == 'Foot' or nm.startswith('Toe'): return turn(z - 58 + fight * 30 + stiff * 40, sd * 35 * (1 - stiff))
        if nm == 'Shoulder': return turn(z - 88)
        if a.startswith(('Left', 'Right')): return turn(z - 88) @ turn(z, 0, -sd * 12 if nm == 'Arm' else sd * 10)
        return turn(z - 88 + 4 * buck - (8 if a == 'Spine1' else -8 if a == 'Chest' else 0) * stiff)
    return of
def furnace(h, f, t):
    F = lambda x: int(round(x * 30)); up = np.array([0, 1., 0]); fw = lambda: unit(f.rot[:, CHEST][:, :, 2]); throat = lambda: f.pos[:, NECK] * .6 + f.pos[:, HEAD_] * .4 + fw() * .02
    f.rot[0, 0] = [[-1., 0, 0], [0, 1, 0], [0, 0, -1]]; f.pos[:, ROOT] = f.pos[F(1.6), ROOT]; lift = 1 - rise(t, 1.18, 1.38); f.pose(f.off, lift * 0 + 1, pinned(t, 2.75, 3.6), hip=.13 + .06 * (rise(t, 2.7, 2.9) - rise(t, 3.6, 3.8))); f.pose(f.off, lift, choked(t), hip=.95)
    a, z = F(1.5), F(2.2); lie = h.grip('L')[a:z].mean(0) - throat()[a:F(3.4)].mean(0); lie[1] = 0; w2 = rise(t, 1.2, 1.4); f.move(lie * w2[:, None]); stand_ = np.array([0, 0, 1.0]) - f.pos[0, ROOT] * [1, 0, 1]; f.move(stand_ * (1 - rise(t, .2, .34))[:, None])
    w = rise(t, .2, .34) * (1 - rise(t, 1.24, 1.4)); by = h.grip('L') - throat(); f.move(by * w[:, None]); print('held', (by * w[:, None])[F(.9)].round(2))
    w = rise(t, 1.26, 1.4) * (1 - rise(t, 2.05, 2.25)); print('throat', h.shift('L', throat() + up * .02 - h.grip('L'), w))
    jaw = lambda: f.pos[:, HEAD_] + fw() * .13 + unit(f.pos[:, HEAD_] - f.pos[:, NECK]) * .02; w = rise(t, 2.25, 2.45) * (1 - rise(t, 3.5, 3.7)); print('jaw', h.shift('L', jaw() + up * .03 - h.grip('L'), w))
    arm = lambda a: h.pos[:, HA['L']] * (1 - a) + h.pos[:, EL['L']] * a
    for s_, a in (('R', .15), ('L', .45)): w = rise(t, .32, .5) * (1 - rise(t, 1.15, 1.35)); print('claws', s_, f.shift(s_, arm(a) - f.grip(s_), w))
    # the sword nails down the hand on Dante's sword side; the other pulls at his wrist until it goes slack
    pin = f.pos[a_:=F(1.92), SH['L']] * [1, 0, 1] + [-.42, .05, -.10]; w = rise(t, 1.5, 1.8); f.shift('L', pin - f.pos[:, HA['L']], w); palm = pin + unit(f.pos[a_, HA['L'] + 11] - f.pos[a_, HA['L']]) * .07
    w = rise(t, 1.72, 1.9) * (1 - rise(t, 3.62, 3.74)); b = np.repeat(unit(np.array([[.04, -1, .06]])), h.n, 0); g = palm * [1, 0, 1] - b * .80; print('pin at', palm.round(2), 'from', h.grip('R')[a_].round(2)); e = np.repeat(np.array([[0, 0, 1.]]), h.n, 0); R = np.stack([hand(b[i], unit(e[i] - b[i] * (e[i] @ b[i])), 'R') for i in range(h.n)]); R = ease(h.pos, h.rot, 'R', g - np.einsum('tij,j->ti', R, grip('R')), R, b, np.full(h.n, .02)); print('nail', reach(h.pos, h.rot, 'R', g * w[:, None] + h.grip('R') * (1 - w)[:, None] - np.einsum('tij,j->ti', R, grip('R')), R, w))
    w = rise(t, 1.55, 1.8) * (1 - rise(t, 3.45, 3.7)); print('claw', f.shift('R', arm(.3) - f.grip('R') + np.stack([t * 0, t * 0, .03 * np.sin(t * 17)], 1), w))
PAIRS = {'scissors': (scissors, 1.2, 1, 1), 'colossus': (colossus, 1.2, .94, 1.285), 'furnace': (furnace, 1.2, .94, 1)}
if __name__ == '__main__':
    sys.modules['pairs'] = sys.modules['__main__']
    try: from finishers import PAIRS as MORE; PAIRS.update(MORE)
    except ImportError: pass
    D = sys.argv[1]
    for i in sys.argv[2:] or PAIRS:
        fn, gap, kh, kf = PAIRS[i]; seed = os.environ.get('SEED', '00'); off = rest(f'{D}/hero-light1_0.npz'); a, b = f'finish/{i}/hero', f'finish/{i}/foe'; h = Man(f"{D}/{a.replace('/', '-')}_{seed[0]}.npz", S[a], k=kh); f = __import__('prey').Held(i) if kf is None else Man(f"{D}/{b.replace('/', '-')}_{seed[1]}.npz", S[b], 1, gap, kf); f.off = h.off = off; t = np.arange(h.n) / 30; fn(h, f, t)
        for m, q in ((h, a), (f, b))[:1 if kf is None else 2]: m.save(f"{D}/{q.replace('/', '-')}_7.npz", S[q]['hit'])
