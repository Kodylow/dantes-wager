"""The chain, link by link: iron that has weight, is pulled by the fist, drags on the ground, cannot stretch and cannot pass through the man who swings it.
Its end is also drawn towards a wished path (`HEAD` in the choreography), the way an animator would lead it, so that it is where the blow needs it; everything between the fist and the end is left to the simulation."""
import numpy as np
from numba import njit
from scipy.interpolate import PchipInterpolator as I
N, STEP, HEAVY = 64, 1 / 1920, 160.
@njit(cache=True)
def run(hand, out, wish, pull, caps, rad, sub, p, q, floor, drag, keep):
    """hand: every substep. p, q: where the points are and were. caps: (frames, limbs, 2, 3)."""
    F = len(caps); n = p.shape[0]; h = STEP; trail = np.zeros((F, n, 3)); w = np.ones(n); w[0] = 0; w[n - 1] = 1 / HEAVY; load = np.zeros(F)
    for f in range(F):
        trail[f] = p
        if f == F - 1: break
        for s in range(sub):
            k = f * sub + s; u = s / sub; L = out[k] / (n - 1); a = drag ** h
            for i in range(1, n):
                for c in range(3):
                    v = (p[i, c] - q[i, c]) * a; q[i, c] = p[i, c]; p[i, c] += v
                p[i, 1] -= 9.8 * h * h
            g = pull[k]
            if g > 0:
                # A spring with its own damping, as strong as it needs to be and no stronger than 3000 m/s².
                A = np.zeros(3); m = 0.
                for c in range(3): A[c] = g * g * (wish[k + 1, c] - p[n - 1, c]) + 2 * g * ((wish[k + 1, c] - wish[k, c]) / h - (p[n - 1, c] - q[n - 1, c]) / h); m += A[c] ** 2
                m = np.sqrt(m); z = min(1., 3000. / max(m, 1e-6))
                for c in range(3): p[n - 1, c] += A[c] * z * h * h
            for c in range(3): p[0, c] = hand[k + 1, c]
            for it in range(10):
                for d in (0, 1):
                    r = range(1, n) if d == 0 else range(n - 1, 0, -1)
                    for i in r:
                        x, y, zz = p[i, 0] - p[i - 1, 0], p[i, 1] - p[i - 1, 1], p[i, 2] - p[i - 1, 2]; l = np.sqrt(x * x + y * y + zz * zz) + 1e-9
                        if l > L or l < L * .55:   # iron folds; it does not stretch
                            e = (l - (L if l > L else L * .55)) / l / (w[i] + w[i - 1]); A0 = e * w[i - 1]; B0 = e * w[i]; p[i - 1, 0] += x * A0; p[i - 1, 1] += y * A0; p[i - 1, 2] += zz * A0; p[i, 0] -= x * B0; p[i, 1] -= y * B0; p[i, 2] -= zz * B0
            for i in range(1, n):
                fl = floor + (.05 if i == n - 1 else 0.)
                if p[i, 1] < fl:
                    p[i, 1] = fl; b = keep if i < n - 1 else .9
                    for c in (0, 2): q[i, c] = p[i, c] - (p[i, c] - q[i, c]) * (1 - b * h * 30)
                    q[i, 1] = fl
                for j in range(rad.shape[0]):
                    if i < 4 and j < 2: continue
                    ax, ay, az = [caps[f, j, 0, c] * (1 - u) + caps[f + 1, j, 0, c] * u for c in range(3)]; bx, by, bz = [caps[f, j, 1, c] * (1 - u) + caps[f + 1, j, 1, c] * u for c in range(3)]
                    dx, dy, dz = bx - ax, by - ay, bz - az; t = ((p[i, 0] - ax) * dx + (p[i, 1] - ay) * dy + (p[i, 2] - az) * dz) / (dx * dx + dy * dy + dz * dz + 1e-9); t = min(1., max(0., t)); x, y, zz = p[i, 0] - ax - dx * t, p[i, 1] - ay - dy * t, p[i, 2] - az - dz * t; l = np.sqrt(x * x + y * y + zz * zz) + 1e-9
                    if l < rad[j]: e = rad[j] / l - 1; p[i, 0] += x * e; p[i, 1] += y * e; p[i, 2] += zz * e
    return trail
LIMBS = [('RightArm', 'RightForeArm', .06), ('RightForeArm', 'RightHand', .05), ('LeftArm', 'LeftForeArm', .07), ('LeftForeArm', 'LeftHand', .07), ('Hips', 'Chest', .19), ('Chest', 'Head', .15), ('LeftLeg', 'LeftShin', .11), ('LeftShin', 'LeftFoot', .08), ('RightLeg', 'RightShin', .11), ('RightShin', 'RightFoot', .08)]
def path(head, man, t):
    """The wished path at seconds t. A key is (s, degrees to his left, out, up, how firmly) or (s, 'at', right, up, forward, how firmly); man(t): where he stands, x and z in the game's axes."""
    T = np.array([k[0] for k in head]); pol = [k for k in head if k[1] != 'at']; car = [k for k in head if k[1] == 'at']; firm = np.interp(t, T, [k[-1] for k in head]); P = np.zeros((len(t), 3)); m = man(t)
    a, r, y = I([k[0] for k in pol], [k[1:4] for k in pol])(np.clip(t, pol[0][0], pol[-1][0])).T; a = np.radians(a); P[:, 0] = m[:, 0] - np.sin(a) * r; P[:, 1] = y; P[:, 2] = m[:, 1] - np.cos(a) * r
    if car: c = I([k[0] for k in car], [k[2:5] for k in car])(np.clip(t, car[0][0], car[-1][0])); Q = np.stack([m[:, 0] + c[:, 0], c[:, 1], m[:, 1] - c[:, 2]], 1); u = np.clip((t - pol[-1][0]) / (car[0][0] - pol[-1][0]), 0, 1)[:, None]; u = u * u * (3 - 2 * u); P = P * (1 - u) + Q * u
    return P, firm
def swing(t, hand, caps, head, man, length, before=1.0):
    """t: seconds of each picture; hand: where the fist is (pictures, 3); caps as LIMBS. Gives (pictures, N, 3)."""
    fps = round(1 / (t[1] - t[0])); sub = int(round(1 / fps / STEP)); lead = int(before * fps); T = np.arange((len(t) + lead) * sub + 1) * STEP - before + t[0]; from scipy.interpolate import CubicSpline
    H = CubicSpline(t, hand)(np.clip(T, t[0], t[-1])); C = np.concatenate([np.repeat(caps[:1], lead, 0), caps]); W, firm = path(head, man, T); far = I([k[0] for k in length], [k[1] for k in length])(np.clip(T, length[0][0], length[-1][0])); s = np.linspace(0, 1, N)[:, None]; e = W[0]; p = H[0] * (1 - s) + e * s; p[:, 1] = np.maximum(p[:, 1], .03)
    r = run(H, far, W, firm, C, np.array([x[2] for x in LIMBS]), sub, p, p.copy(), .02, .45, 2.2)
    return r[lead:], W[lead * sub::sub][:len(t)]
