"""Puts a take inside what a man's joints can do. The figures are read from the one table, src/render/body/man.ts, which says what each means; a body faces -Z with its left hand towards -X, every joint xyzw against the joint above it.
A joint near its limit is slowed over its last degrees and never stops dead. Folded bodies are where a generated take goes wrong most: a knee through the thigh, a chest through the hips."""
import os, re, numpy as np
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/render/body/man.ts')).read()
def table(name): return {k: (float(a), float(b)) for k, a, b in re.findall(r"'([\w ]+)': \[(-?[\d.]+), (-?[\d.]+)\]", SRC.split('const ' + name, 1)[1].split('} as const', 1)[0])}
LIMITS, BEARING = table('LIMITS'), table('BEARING'); D = 180 / np.pi
def mul(a, b): x, y, z, w = np.moveaxis(a, -1, 0); p, q, r, s = np.moveaxis(b, -1, 0); return np.stack([w*p + x*s + y*r - z*q, w*q - x*r + y*s + z*p, w*r + x*q - y*p + z*s, w*s - x*p - y*q - z*r], -1)
inv = lambda q: q * [-1, -1, -1, 1]
def by(q, v): v = np.broadcast_to(np.asarray(v, float), q[..., :3].shape); t = 2 * np.cross(q[..., :3], v); return v + q[..., 3:] * t + np.cross(q[..., :3], t)
def about(axis, deg): axis = np.broadcast_to(np.asarray(axis, float), (len(deg), 3)); a = np.asarray(deg)[:, None] / D / 2; return np.concatenate([axis / np.maximum(np.linalg.norm(axis, axis=1, keepdims=True), 1e-9) * np.sin(a), np.cos(a)], 1)
def onto(a, b): q = np.concatenate([np.cross(a, b), 1 + (a * b).sum(-1, keepdims=True)], 1); return q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)
def ease(x, lim, m=8.):
    lo, hi = lim; lo, hi = np.asarray(lo) + .5, np.asarray(hi) - .5; x = np.where(x > hi - m, hi - m * np.exp(-np.maximum(x - hi + m, 0) / m), x); return np.where(x < lo + m, lo + m * np.exp(-np.maximum(lo + m - x, 0) / m), x)
wrap = lambda d: (d + 180) % 360 - 180
def twist(q): return wrap(2 * np.arctan2(q[:, 0], q[:, 3]) * D)
def keep(names, rot, bear, last=False):
    """rot: frames x joints x 4. bear: 1 and 2 a foot, 4 and 8 a hand that has weight on it. Changes rot, and says how many frames were past a limit."""
    J = {n: i for i, n in enumerate(names)}; g = lambda n: rot[:, J[n]]; wrong = np.zeros(len(rot), bool)
    def put(n, q): rot[:, J[n]] = q / np.linalg.norm(q, axis=1, keepdims=True)
    def held(x, name, on=None):
        lim = LIMITS[name]; lo, hi = np.full(len(x), lim[0]), np.full(len(x), lim[1])
        if on is not None: k = np.convolve(np.pad(on.astype(float), 6, 'edge'), np.ones(13) / 13, 'valid'); lo, hi = lo + (BEARING[name][0] - lo) * k, hi + (BEARING[name][1] - hi) * k
        wrong[:] |= (x < lo) | (x > hi); return ease(x, (lo, hi))
    # No one joint of the back or the neck gives more than its share.
    for n, most in (('Spine1', 34), ('Spine2', 34), ('Chest', 52), ('Neck1', 34), ('Neck2', 30), ('Head', 42)):
        q = g(n); a = 2 * np.arccos(np.clip(q[:, 3], -1, 1)) * D; q = np.where((a > 270)[:, None], -q, q); a = 2 * np.arccos(np.clip(q[:, 3], -1, 1)) * D; wrong |= a > most + 25; put(n, about(np.where((a < 1e-3)[:, None], [1., 0, 0], q[:, :3]), ease(a, (-60, most))))
    for S, k in (('Left', -1.), ('Right', 1.)):
        X = [k, 0, 0]; b = 1 if k < 0 else 2; sh = g(S + 'Shoulder'); v = by(mul(sh, g(S + 'Arm')), X); a = np.arcsin(np.clip(v[:, 2], -1, 1)) * D; flat = v * [1, 1, 0]; ax = np.cross(flat, [0, 0, 1.]); put(S + 'Arm', mul(inv(sh), mul(about(ax, held(a, 'arm goes back') - a), mul(sh, g(S + 'Arm')))))
        # An elbow folded the wrong way for a moment is passed over: the arm goes from the last sound picture to the next.
        f = by(g(S + 'ForeArm'), X); back = (f[:, 2] > .02) & (f[:, 2] > np.abs(f[:, 1])) & (np.arccos(np.clip(f[:, 0] * k, -1, 1)) * D > 7)
        if back.any() and not back.all():
            wrong |= back; good = np.flatnonzero(~np.convolve(back, np.ones(3), 'same').astype(bool)); q = g(S + 'ForeArm')
            for i in np.setdiff1d(np.arange(len(q)), good):
                a, b = good[good < i][-1:], good[good > i][:1]; a, b = (a if len(a) else b)[0], (b if len(b) else a)[0]; u = (i - a) / max(1, b - a); e = q[b] * (1 if (q[a] * q[b]).sum() >= 0 else -1); q[i] = q[a] * (1 - u) + e * u
            put(S + 'ForeArm', q)
        f = by(g(S + 'ForeArm'), X); a = np.arccos(np.clip(f[:, 0] * k, -1, 1)) * D; put(S + 'ForeArm', mul(about(np.cross(np.broadcast_to(X, f.shape), f), held(a, 'elbow bends') - a), g(S + 'ForeArm')))
        t = twist(g(S + 'ForeArm')); h = twist(g(S + 'Hand')); a = wrap((t + h) * -k); d = held(a, 'forearm rolls') - a; put(S + 'ForeArm', mul(g(S + 'ForeArm'), about([1., 0, 0], d * -k)))
        v = by(inv(g(S + 'Hand')), X); bend, lean = np.arctan2(v[:, 1], np.maximum(.05, v[:, 0] * k)) * D, np.arcsin(np.clip(-v[:, 2], -1, 1)) * D; B, L = held(bend, 'wrist bends', bear & (b * 4) > 0) / D, held(lean, 'wrist leans') / D; put(S + 'Hand', mul(g(S + 'Hand'), onto(np.stack([k * np.cos(L) * np.cos(B), np.cos(L) * np.sin(B), -np.sin(L)], 1), v)))
        v = by(g(S + 'Leg'), [0, -1., 0]); a = np.arcsin(np.clip(v[:, 0] * k, -1, 1)) * D; put(S + 'Leg', mul(about(np.cross(v * [0, 1, 1], X), held(a, 'thigh spreads') - a), g(S + 'Leg')))
        v = by(g(S + 'Leg'), [0, -1., 0]); a = np.arctan2(-v[:, 2], np.where(v[:, 1] > .3, -1, 1) * np.hypot(v[:, 0], v[:, 1])) * D; put(S + 'Leg', mul(about([1., 0, 0], held(a, 'thigh lifts') - a), g(S + 'Leg')))
        v = by(g(S + 'Shin'), [0, -1., 0]); a = np.arccos(np.clip(-v[:, 1], -1, 1)) * D; ax = np.cross(np.broadcast_to([0, -1., 0], v.shape), v); round_ = (v[:, 2] < 0) & (a > 60); a = np.where(round_, 360 - a, a); ax = np.where(round_[:, None], -ax, ax); over = (v[:, 2] < 0) & ~round_; a = np.where(over, -a, a); ax = np.where(over[:, None], -ax, ax); put(S + 'Shin', mul(about(ax, held(a, 'knee bends') - a), g(S + 'Shin')))
        v = by(g(S + 'Foot'), [0, 0, -1.]); a = np.arcsin(np.clip(v[:, 1], -1, 1)) * D; put(S + 'Foot', mul(about(np.cross(v * [1, 0, 1], [0, 1., 0]), held(a, 'ankle bends', bear & b > 0) - a), g(S + 'Foot')))
    for n, most in () if last else ((n, m) for n in names for k, m in (('ForeArm', 2600), ('Hand', 3000), ('Leg', 1500), ('Shin', 2000), ('Foot', 2200), ('Spine', 900), ('Chest', 900), ('Neck', 900), ('Head', 900), ('Arm', 4200)) if (n.endswith(k) if k != 'Spine' and k != 'Neck' else k in n) and not (k == 'Arm' and 'Fore' in n)): slow(rot, J[n], most * .8 / 30)
    return int(wrong.sum())
def slow(rot, j, most):
    """Where a joint turns faster than any man's between two pictures, the turn is spread over the pictures beside it."""
    q = rot[:, j]
    for i in range(1, len(q)):
        if (q[i] * q[i - 1]).sum() < 0: q[i] = -q[i]
    for _ in range(60):
        a = 2 * np.arccos(np.clip((q[1:] * q[:-1]).sum(1), -1, 1)) * D; hot = a > most
        if not hot.any(): break
        near = np.zeros(len(q)); near[1:] += hot; near[:-1] += hot; near = np.clip(np.convolve(near, [.5, 1, .5], 'same'), 0, 1) * .5; near[0] = near[-1] = 0; m = q.copy(); m[1:-1] = (q[:-2] + q[2:]) / 2; q[:] = q * (1 - near[:, None]) + m * near[:, None]; q /= np.linalg.norm(q, axis=1, keepdims=True)
    rot[:, j] = q

def smooth(x, k): w = np.hanning(2 * k + 3)[1:-1]; return np.convolve(np.pad(x, k, 'edge'), w / w.sum(), 'valid')
def upright(q): u = by(q, [0, 1., 0]); return np.arctan2(-u[:, 2], u[:, 1]) * D, wrap(2 * np.arctan2(q[:, 1], q[:, 3]) * D), np.arcsin(np.clip(u[:, 0], -1, 1)) * D
def share(q, k): q = np.where(q[:, 3:] < 0, -q, q); a = 2 * np.arccos(np.clip(q[:, 3], -1, 1)) * D; return about(np.where((a < 1e-3)[:, None], [1., 0, 0], q[:, :3]), a * k)
def later(q, s):
    """The same motion s frames late."""
    t = np.clip(np.arange(len(q)) - s, 0, len(q) - 1); i = np.floor(t).astype(int); j = np.minimum(i + 1, len(q) - 1); u = (t - i)[:, None]; b = np.where((q[i] * q[j]).sum(1, keepdims=True) < 0, -q[j], q[j]); r = q[i] * (1 - u) + b * u; return r / np.linalg.norm(r, axis=1, keepdims=True)
def carry(names, rot, path, guard=False, steady=False):
    """How a runner carries himself, which the generator is poor at: it pumps the chest like a jockey and leaves the hips square. path: x, z (metres) and heading of each frame.
    The chest leans as the pace and the push ask and hardly nods; the hips swing round with the leading leg, against the shoulders; the head stays nearly still in the world; and elbow and wrist come after the shoulder."""
    J = {n: i for i, n in enumerate(names)}; g = lambda n: rot[:, J[n]].copy(); n = len(rot); v = np.linalg.norm(np.gradient(path[:, :2], axis=0), axis=1) * 30; v = smooth(v, 5); push = smooth(np.gradient(v) * 30, 6) * (not steady); fast = np.clip((v - .4) / 1.6, 0, 1)
    H = g('Hips'); T = [H]; [T.append(mul(T[-1], g(m))) for m in ('Spine1', 'Spine2', 'Chest', 'Neck1', 'Neck2', 'Head')]; chest, head = T[3], T[6]; legs = {S: mul(H, g(S + 'Leg')) for S in ('Left', 'Right')}
    if not guard:
        lift = [np.arctan2(-by(legs[S], [0, -1., 0])[:, 2], np.maximum(.2, -by(legs[S], [0, -1., 0])[:, 1])) * D for S in ('Left', 'Right')]; swing = np.clip(smooth(lift[0] - lift[1], 1) / (26 + 26 * np.clip(v / 6, 0, 1)), -1, 1)
        H = mul(about([0, 1., 0], -swing * fast * np.interp(v, [1, 4, 7], [4., 8.5, 10.])), H)
    nod, _, _ = upright(chest); slow = smooth(nod, 12); top = np.interp(v, [1.5, 4.6, 7.6], [5, 10, 16]) + np.clip(push * 2.4, -4, 22); lean = np.where(slow > top, top + (slow - top) * (.12 if steady else .25), slow); lean = lean + np.maximum(0, 1 - lean) * fast; # He goes upright, chest open, as one who is not afraid of what he goes to.
    want = lean + (nod - slow) * (1 - .8 * fast); C = mul(about([1., 0, 0], -(want - nod)), chest)
    # Whatever the chest has to turn against the hips is shared among the joints of the back.
    by_ = mul(C, inv(chest)); base = mul(H, inv(T[0])); up = [T[0], T[1], T[2], T[3]]; new = [H] + [None] * 3
    for i, k in ((1, 1 / 3), (2, 2 / 3), (3, 1.)): new[i] = mul(share(mul(by_, inv(base)), k), mul(base, up[i]))
    hn, ht, hs = upright(head); q = 1 - .8 * fast; calm = lambda x, k: smooth(x, 10) * k + (x - smooth(x, 10)) * q; un = np.unwrap(ht / D) * D; level = calm(hn, 1); level = ease(level, (-6., 12.), 6) * fast + level * (1 - fast)
    still = mul(about([0, 1., 0], calm(un, 1)), mul(about([1., 0, 0], -level), about([0, 0, 1.], -calm(hs, .8)))); mix = np.where((still * head).sum(1, keepdims=True) < 0, -still, still); mix = head * (1 - fast[:, None] * .9) + mix * fast[:, None] * .9; mix /= np.linalg.norm(mix, axis=1, keepdims=True)
    to = mul(mix, inv(mul(new[3], mul(inv(chest), head)))); neck = [None] * 3; ride = mul(new[3], inv(chest))
    for i, k in ((0, .3), (1, .6), (2, 1.)): neck[i] = mul(share(to, k), mul(ride, T[4 + i]))
    rot[:, 0] = H; seq = new + neck
    for i, m in enumerate(('Spine1', 'Spine2', 'Chest', 'Neck1', 'Neck2', 'Head')): rot[:, J[m]] = mul(inv(seq[i]), seq[i + 1])
    for S in ('Left', 'Right'):
        rot[:, J[S + 'Leg']] = mul(inv(H), legs[S])
        if not guard: rot[:, J[S + 'ForeArm']] = later(g(S + 'ForeArm'), .9); rot[:, J[S + 'Hand']] = later(g(S + 'Hand'), 1.8)
def limb(rot, J, at, S, to):
    """Bends the left or right leg so that its ankle comes to `to`, the knee keeping its side and the foot its own turn. at: where every joint is, and rot against the joint above, in the body's frame."""
    H, T, K, F = (rot[:, J[n]] for n in ('Hips', S + 'Leg', S + 'Shin', S + 'Foot')); a, b, c = at[S + 'Leg'], at[S + 'Shin'], at[S + 'Foot']; size = lambda v: np.linalg.norm(v, axis=1, keepdims=True); unit = lambda v: v / np.maximum(size(v), 1e-9)
    up, low = size(b - a), size(c - b); d = np.clip(size(to - a), .1, np.maximum(size(c - a), (up + low) * .985)); u, w = unit(c - a), unit(to - a); side = b - a; side = side - (side * u).sum(1, keepdims=True) * u; side = unit(by(onto(u, w), side + by(mul(H, T), [0, 0, -1.]) * .004)); side = unit(side - (side * w).sum(1, keepdims=True) * w)
    m = (up**2 - low**2 + d**2) / (2 * d); k = a + w * m + side * np.sqrt(np.maximum(up**2 - m**2, 0)); e = a + w * d; t = mul(H, T); s = mul(t, K); f = mul(s, F); r = onto(unit(b - a), unit(k - a)); t2 = mul(r, t); s2 = mul(mul(onto(unit(by(r, c - b)), unit(e - k)), r), s)
    rot[:, J[S + 'Leg']], rot[:, J[S + 'Shin']], rot[:, J[S + 'Foot']] = mul(inv(H), t2), mul(inv(t2), s2), mul(inv(s2), f)
def taller(names, rot, at, want):
    """Kimodo's fighters sink to the ground. This one doesn't: his hips are brought most of the way up to `want` (metres), as far as both legs reach with the feet left where they are. Gives back how far, picture by picture."""
    J = {n: i for i, n in enumerate(names)}; y = at['Hips'][:, 1]; dh = np.maximum(0, want - y) * .75; size = lambda v: np.linalg.norm(v, axis=1)
    for S in ('Left', 'Right'):
        a, b, c = at[S + 'Leg'], at[S + 'Shin'], at[S + 'Foot']; r = .975 * (size(b - a) + size(c - b)); side = (a - c)[:, [0, 2]]; dh = np.minimum(dh, np.sqrt(np.maximum(0, r * r - (side ** 2).sum(1))) - (a - c)[:, 1])
    dh = np.maximum(0, dh); dh = smooth(np.array([dh[max(0, i - 4):i + 5].min() for i in range(len(dh))]), 4)
    up = {k: v + dh[:, None] * [0, 1, 0] for k, v in at.items()}
    for S in ('Left', 'Right'): limb(rot, J, up, S, at[S + 'Foot'])
    return dh
def plant(names, rot, path, on, world):
    """A foot that bears weight does not move over the ground: the leg gives, and hands the difference back while it swings through, where the hips drive it. path: x, z (metres) and heading; world(rot): where every joint is, in the path's frame."""
    J = {n: i for i, n in enumerate(names)}; at = world(rot); s, c = np.sin(path[:, 2]), np.cos(path[:, 2]); n = len(rot)
    for bit, S in ((1, 'Left'), (2, 'Right')):
        t = at[S + 'ToeBase']; x, z = path[:, 0] + t[:, 0] * c + t[:, 2] * s, path[:, 1] - t[:, 0] * s + t[:, 2] * c; dx, dz, w = np.zeros(n), np.zeros(n), np.zeros(n); down = on & bit > 0; i = 0
        while i < n:
            if not down[i]: i += 1; continue
            j = i
            while j < n and down[j]: j += 1
            m = (i + j) // 2; dx[i:j], dz[i:j], w[i:j] = np.clip(x[m] - x[i:j], -.12, .12), np.clip(z[m] - z[i:j], -.12, .12), 1; i = j
        # In the swing it goes from what the last step left it with to what the next will ask.
        k = np.flatnonzero(w)
        if not len(k): continue
        f = np.arange(n); near = np.min(np.abs(f[:, None] - k[None]), axis=1); fade = np.cos(np.clip(near / 7, 0, 1) * np.pi / 2) ** 2; dx, dz = np.interp(f, k, dx[k]) * fade, np.interp(f, k, dz[k]) * fade
        limb(rot, J, at, S, at[S + 'Foot'] + np.stack([dx * c - dz * s, np.zeros(n), dx * s + dz * c], 1)); at = world(rot)
