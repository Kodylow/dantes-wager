"""python3 tools/blender/act_out.py <module:clip> <take.npz> <out> [--from 0 --to 5.1] [--views 35,-60] [--n 24] [--film]   a take, played at the game's own speed with the chain simulated, as a sheet of pictures (or a film)."""
import sys, os, importlib, subprocess, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *; from clips import convert; from scipy.interpolate import PchipInterpolator as I; from scipy.spatial.transform import Rotation as Q, Slerp
import links; from joints import right; FPS = 60
def played(m, take, fps=FPS):
    """The take at the game's clock: every joint's turn, the path, the hips."""
    rot, root, hips, feet = convert(take, grip=('Right', 'Left')); n = len(root); w = np.array(m.warp); t = np.arange(int(w[-1, 0] * fps) + 1) / fps; at = np.clip(I(w[:, 0], w[:, 1])(t), 0, (n - 1) / 30); f = np.arange(n) / 30
    r = {j: Slerp(f, Q.from_matrix(x))(at).as_matrix() for j, x in rot.items()}; c = lambda x: np.stack([np.interp(at, f, x[:, k]) for k in range(x.shape[1])], 1); from scipy.interpolate import CubicSpline; c = lambda x: CubicSpline(f, x)(at); return t, at, right(r), c(root), c(hips)
def weighed(m, take, b, fps=FPS):
    """The same with the weight of the chain in him, and the chain as it then swings."""
    from weight import bear; t, at, r, root, hips = played(m, take, fps); P, R = stance(b, r, root, hips)
    if not m.head: return t, at, r, root, hips, P, R, *with_chain(m, b, t, at, P, R)
    C, _ = with_chain(m, b, t, at, P, R); r, root, hips, w = bear(b, r, root, hips, C, t); r = right(r); P, R = stance(b, r, root, hips); return t, at, r, root, hips, P, R, *with_chain(m, b, t, at, P, R)
def stance(b, r, root, hips): 
    L = [b.fk({j: x[i] for j, x in r.items()}, root[i], hips[i]) for i in range(len(root))]; return np.array([x[0] for x in L]), np.array([x[1] for x in L])
def with_chain(m, b, t, at, P, R):
    fist = P[:, b.at['RightHand']] + R[:, b.at['RightHand']] @ b.grip
    if not m.head: return np.repeat(fist[:, None], links.N, 1) + np.arange(links.N)[None, :, None] * [0, -.004, 0], fist   # its chain is the game's own
    caps = np.stack([np.stack([P[:, b.at[a]], P[:, b.at[c]]], 1) for a, c, _ in links.LIMBS], 1); back = I([w[1] for w in m.warp], [w[0] for w in m.warp]); T = lambda s: float(back(np.clip(s, m.warp[0][1], m.warp[-1][1])) + min(0, s - m.warp[0][1]) / 1.6 + max(0, s - m.warp[-1][1])); head = [(T(k[0]), *k[1:]) for k in m.head]; length = [(T(k[0]), k[1]) for k in m.length]
    man = np.stack([np.convolve(np.pad(P[:, 0 if 'Hips' not in b.at else b.at['Hips'], c], 6, 'edge'), np.ones(13) / 13, 'valid') for c in (0, 2)], 1); return links.swing(t, fist, caps, head, lambda s: np.stack([np.interp(s, t, man[:, c]) for c in (0, 1)], 1), length)
def ring(k=14, j=6, r=.032, w=.0115): 
    v, f = [], []
    for a in range(k):
        for c in range(j): A, C = a / k * 2 * np.pi, c / j * 2 * np.pi; d = r + w * np.cos(C); v.append((np.cos(A) * d * .92, w * np.sin(C), np.sin(A) * d + np.sign(np.sin(A)) * .028)); f.append((a * j + c, a * j + (c + 1) % j, (a + 1) % k * j + (c + 1) % j, (a + 1) % k * j + c))
    return np.array(v), np.array(f)
RV, RF = ring(); LINK = .094; MOST = 70
def weight():
    """What hangs at the end, for now: a spiked ball of about its size."""
    import math; v, f = [], []; g = [(np.array([math.sin(p) * math.cos(q), math.cos(p), math.sin(p) * math.sin(q)])) for p in np.linspace(0, np.pi, 9) for q in np.linspace(0, 2 * np.pi, 13)[:-1]]; v = [x * .13 for x in g]; f = [(i * 12 + j, i * 12 + (j + 1) % 12, (i + 1) * 12 + (j + 1) % 12, (i + 1) * 12 + j) for i in range(8) for j in range(12)]
    for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (.6, .6, .6), (-.6, .6, .6), (.6, -.6, .6), (.6, .6, -.6), (-.6, -.6, .6), (-.6, .6, -.6), (.6, -.6, -.6), (-.6, -.6, -.6)):
        d = np.array(d, float); d /= np.linalg.norm(d); a = np.cross(d, [.3, .5, .8]); a /= np.linalg.norm(a); c = np.cross(d, a); k = len(v); v += [d * .11 + a * .035, d * .11 + c * .035, d * .11 - a * .035, d * .11 - c * .035, d * .22]; f += [(k, k + 1, k + 4), (k + 1, k + 2, k + 4), (k + 2, k + 3, k + 4), (k + 3, k, k + 4)]
    return np.array(v), f
def forge(p):
    """Links laid along the simulated line, each a quarter turned from the last."""
    d = np.diff(p, axis=0); l = np.linalg.norm(d, axis=1); s = np.r_[0, np.cumsum(l)]; n = min(MOST, max(2, int(s[-1] / LINK))); a = (np.arange(n) + .5) * LINK; x = np.stack([np.interp(a, s, p[:, c]) for c in range(3)], 1); i = np.clip(np.searchsorted(s, a) - 1, 0, len(d) - 1); T = d[i] / np.maximum(l[i], 1e-9)[:, None]; U = np.array([1., .2, 0]); V = np.zeros((MOST, len(RV), 3)); V[:] = p[0]
    for k in range(n):
        U = U - T[k] * (U @ T[k]); U /= np.linalg.norm(U) + 1e-9; W = np.cross(T[k], U); B = np.stack([U, W, T[k]], 1) if k % 2 else np.stack([W, -U, T[k]], 1); V[k] = x[k] + RV @ B.T
    return V.reshape(-1, 3)
def sword():
    """About his own: the point is -Z, the edge X."""
    v, f = [], []
    for w, th, a, z in ((.026, .005, .06, -.86), (.10, .012, .035, .06), (.014, .014, .06, .20)): k = len(v); v += [(x * w, y * th, q) for q in (a, z) for x, y in ((-1, 0), (0, 1), (1, 0), (0, -1))]; f += [(k + i, k + (i + 1) % 4, k + 4 + (i + 1) % 4, k + 4 + i) for i in range(4)] + [(k, k + 1, k + 2, k + 3), (k + 4, k + 5, k + 6, k + 7)]
    return np.array(v), f
if __name__ == '__main__':
    a = sys.argv[1:]; o = lambda k, d: a[a.index('--' + k) + 1] if '--' + k in a else d; x, _, y = a[0].partition(':'); m = importlib.import_module(x).CLIPS[y]; W, H = int(o('w', 250)), int(o('h', 200)); reset(W, H); b = Body(ROOT + '/public/assets/body/hero.glb'); me = dress(b); floor()
    t, at, r, root, hips, P, R, C, wish = weighed(m, a[1], b); end = C[:, -1]; m.head and print('end at contacts, off the wish by', [round(float(np.linalg.norm(end[int(s * FPS)] - wish[int(s * FPS)])), 2) for s in m.hits], 'fastest', round(float(np.linalg.norm(np.diff(end, axis=0), axis=1).max() * FPS)), 'm/s')
    it = material('iron', (.10, .095, .09), .4, .9); steel = hasattr(m, 'grips'); sv, sf = sword(); blade = mesh('sword', sv, sf, material('steel', (.75, .77, .8), .3, .9), smooth=False) if steel else None; ch = None if steel else mesh('chain', np.tile(RV, (MOST, 1)), np.concatenate([RF + k * len(RV) for k in range(MOST)]), it); wv, wf = weight(); ball = None if steel else mesh('ball', wv, wf, it, smooth=False)
    i0, i1 = int(float(o('from', 0)) * FPS), min(len(t) - 1, int(float(o('to', 99)) * FPS)); V = [float(x) for x in o('views', '35').split(',')]; film = '--film' in a; tmp = f'/tmp/act{os.getpid()}'
    def put(i):
        move(me, b.skin(P[i], R[i])); h = b.at['RightHand']
        if steel: move(blade, P[i, h] + (b.grip + sv @ b.steel.T) @ R[i, h].T); return
        move(ch, forge(C[i])); move(ball, wv + C[i, -1])
    def eye(i, az, d=None): z = np.radians(az); c = P[i, b.at['Hips']] * [1, .35, 1] + [0, .75, 0]; d = d or float(o('far', 7)); lens(c + np.array([np.sin(z) * d, d * .22, -np.cos(z) * d]), c, float(o('fov', 40)))
    if film:
        for v in V:
            os.makedirs(tmp, exist_ok=True); soft = np.stack([np.convolve(np.pad(P[:, b.at['Hips'], c], 15, 'edge'), np.hanning(33)[1:-1] / np.hanning(33).sum(), 'valid') for c in range(3)], 1)
            for k, i in enumerate(range(i0, i1 + 1, int(o('step', 2)))): put(i); z = np.radians(v); d = float(o('far', 7)); c = soft[i] * [1, .5, 1] + [0, .6, 0]; lens(c + np.array([np.sin(z) * d, d * .22, -np.cos(z) * d]), c, float(o('fov', 40))); shoot(f'{tmp}/{k:04d}.jpg')
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS / int(o('step', 2)) / float(o('slow', 1))), '-i', f'{tmp}/%04d.jpg', '-pix_fmt', 'yuv420p', '-crf', '18', a[2].replace('.mp4', f'-{int(v)}.mp4') if len(V) > 1 else a[2]])
    else:
        from PIL import Image, ImageDraw; n = int(o('n', 24)); cols = 8; rows = -(-n // cols); S = Image.new('RGB', (W * cols, H * rows * len(V))); D = ImageDraw.Draw(S)
        for v, az in enumerate(V):
            for k in range(n): i = round(i0 + k * (i1 - i0) / (n - 1)); put(i); eye(i, az); shoot(tmp + '.jpg'); q = (k % cols * W, (k // cols + v * rows) * H); S.paste(Image.open(tmp + '.jpg'), q); D.text((q[0] + 4, q[1] + 4), f'{t[i]:.2f}', fill='white')
        S.save(a[2], quality=88)
