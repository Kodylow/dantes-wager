"""python3 steel.py <film.mp4> <take.npz> <out.npz> [sheet.jpg] : where the blade points in every picture of a film. The body model does not see swords, so the steel is found in the picture itself: a thin line that begins at the fist.
How long it looks tells how far it leans towards the lens or away from it; which of the two is settled by the hand that holds it and by the way before and after. Adds `blade` (pictures, 3) in the take's own axes and `seen` (0 to 1)."""
import sys, numpy as np, cv2, subprocess
from figure import AT, TILT
def pictures(f, n):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vf', 'fps=30,scale=1280:720', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True).stdout; x = np.frombuffer(r, 'u1').reshape(-1, 720, 1280); return x[np.minimum(np.arange(n), len(x) - 1)]
def look(I, hand, ppm, bg):
    """For every way out of the fist: how much of a thin line lies along it, and how far it goes."""
    n = len(I); A = np.radians(np.arange(0, 360, 1.5)); far = 1.15; R = np.arange(.13, far, .01); S = np.zeros((n, len(A))); L = np.zeros((n, len(A)))
    for i in range(n):
        g = cv2.GaussianBlur(I[i], (3, 3), 0).astype(np.float32); d = np.abs(g - bg); m = (d > 14).astype(np.uint8); k = max(5, int(ppm[i] * .055)) | 1; thin = cv2.dilate(m & (1 - cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))), np.ones((3, 3), np.uint8))
        # Against the dark suit the steel is a bright line.
        t = cv2.morphologyEx(g, cv2.MORPH_TOPHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))) > 30; z = ((thin > 0) | t).astype(np.float32)
        x = hand[i, 0] + np.cos(A)[:, None] * R[None] * ppm[i]; y = hand[i, 1] + np.sin(A)[:, None] * R[None] * ppm[i]; v = cv2.remap(z, x.astype('f4'), y.astype('f4'), cv2.INTER_NEAREST, borderValue=0); inside = (x > 2) & (x < 1277) & (y > 2) & (y < 717)
        run = np.cumsum(v, 1) / np.arange(1, len(R) + 1); good = (run > .72) & (v > 0); end = np.where(good.any(1), len(R) - 1 - good[:, ::-1].argmax(1), 0); S[i] = np.where(end > 0, np.take_along_axis(np.cumsum(v, 1), end[:, None], 1)[:, 0] * .01, 0); L[i] = R[end] * (end > 0); out = ~np.take_along_axis(inside, np.minimum(end + 4, len(R) - 1)[:, None], 1)[:, 0]; L[i] = np.where(out & (end > 0), -L[i], L[i])   # it goes out of the picture: longer than it looks
    return A, S, L
def main(film, take, out, sheet=None):
    d = dict(np.load(take)); cam, K, raw = d['cam'].astype(float), d['K'], d['raw'].astype(float); n = len(cam); I = pictures(film, n); W, H = K[0, 2] * 2, K[1, 2] * 2; K = np.diag([1280 / W, 720 / H, 1]) @ K; bg = np.median(I[:: max(1, n // 60)], 0).astype(np.float32); kp = d['kp'][..., :2] * [1280 / W, 720 / H]
    pj = lambda p: np.stack([p[..., 0] / p[..., 2] * K[0, 0] + K[0, 2], p[..., 1] / p[..., 2] * K[1, 1] + K[1, 2]], -1); f = cam[:, [AT['RightHandIndex1'], AT['RightHandPinky1'], AT['RightHandMiddle3']]].mean(1); see = kp[:, [AT['RightHandIndex1'], AT['RightHandPinky1'], AT['RightHandMiddle3']]].mean(1); hand = see if np.median(np.linalg.norm(see - pj(f), axis=1)) < 80 else pj(f); ppm = K[0, 0] / f[:, 2]
    A, S, L = look(I, hand, ppm, bg)
    # The way through all the pictures that has the most steel and turns no faster than steel can.
    m = len(A); best, back = S[0].copy(), []; step = np.abs((np.arange(m)[:, None] - np.arange(m)[None] + m // 2) % m - m // 2) * 1.5; cost = (step / 38) ** 2 * .22
    for i in range(1, n): q = best[None] - cost; k = q.argmax(1); back.append(k); best = q[np.arange(m), k] + S[i]
    j = [int(best.argmax())]
    for b in back[::-1]: j.append(int(b[j[-1]]))
    j = np.array(j[::-1]); a = A[j]; s = S[np.arange(n), j]; l = L[np.arange(n), j]; full = np.percentile(np.abs(l[s > .3]), 92) if (s > .3).any() else .85; seen = np.clip((s - .12) / .3, 0, 1); r = np.where(l < 0, np.maximum(-l / full, .9), l / full).clip(.05, 1); r = np.where(r > .93, 1, r)
    # From the lens's axes to the take's: one turn for the whole clip, for the lens stands still.
    X = np.stack([(cam[i] - cam[i].mean(0)).T @ (raw[i] - raw[i].mean(0)) for i in range(n)]).sum(0); U, _, V = np.linalg.svd(X); Rt = V.T @ np.diag([1, 1, np.linalg.det(V.T @ U.T)]) @ U.T
    flat = np.stack([np.cos(a) * r, np.sin(a) * r, 0 * a], 1); depth = np.sqrt(np.maximum(1 - r ** 2, 0)); two = np.stack([flat + depth[:, None] * [0, 0, g] for g in (-1, 1)], 1)
    # What the hand says: across the palm towards the thumb, leaning out to the fingers.
    g = lambda x: cam[:, AT['RightHand' + x]]; un = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True); across = un(g('Index1') - g('Pinky1')); out_ = un(g('Middle1') - cam[:, AT['RightHand']]); say = un(np.cos(TILT) * across + np.sin(TILT) * out_); e = (two * say[:, None]).sum(2) * .5; b, bk = e[0].copy(), []
    for i in range(1, n): q = b[None] + 2.5 * (two[i][:, None] * two[i - 1][None]).sum(2); k = q.argmax(1); bk.append(k); b = q[np.arange(2), k] + e[i]
    c = [int(b.argmax())]
    for x in bk[::-1]: c.append(int(x[c[-1]]))
    D3 = two[np.arange(n), np.array(c[::-1])]; print(film.split('/')[-1], 'seen', round(float(seen.mean()), 2), 'length', round(float(full), 2), 'm; agrees with the hand', round(float(((D3 * say).sum(1) * seen).sum() / max(seen.sum(), 1)), 2)); d['blade'] = D3 @ Rt.T; d['seen'] = seen; np.savez_compressed(out, **d)
    if sheet:
        c = subprocess.run(['ffmpeg', '-v', 'error', '-i', film, '-vf', 'fps=30,scale=1280:720', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], capture_output=True).stdout; c = np.frombuffer(c, 'u1').reshape(-1, 720, 1280, 3); t = []
        for i in np.linspace(0, min(n, len(c)) - 1, 24).astype(int):
            p = c[i].copy(); h = tuple(int(x) for x in hand[i]); e = tuple(int(hand[i][k] + flat[i][k] * full * ppm[i]) for k in (0, 1)); cv2.line(p, h, e, (0, 0, 255) if seen[i] > .5 else (0, 200, 255), 4); cv2.circle(p, h, 7, (0, 255, 0), -1); t.append(cv2.resize(p, (320, 180)))
        cv2.imwrite(sheet, np.concatenate([np.concatenate(t[k:k + 6], 1) for k in range(0, 24, 6)], 0))
main(*sys.argv[1:])
