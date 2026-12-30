"""Makes the mouth of every recorded line from the recording itself (Audio2Face-3D v3 by NVIDIA, on the processor, about as long as the line lasts), for any figure with a living face.
    pip install onnxruntime huggingface_hub scipy numpy ; ffmpeg must be there
    python3 lips.py hear <folder> public/assets/sound/voices/1.*.mp3      what the network hears: 52 ARKit weights a frame, one .npz for each recording. Lines already there are left alone; may run several times side by side.
    python3 lips.py pack <folder> <head dir>/hawk-head.npz public/assets/face/lips      one .bin for each canto, read by src/render/face/lips.ts
Nothing of NVIDIA's is passed on: only the numbers it gives for our own recordings (NVIDIA Open Model License, which leaves them to us)."""
import sys, os, re, subprocess, json, struct, glob, time, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); R, WHO, FPS = 'nvidia/Audio2Face-3D-v3.0', ['Claire', 'James', 'Mark'], 30
def get(name):
    from huggingface_hub import hf_hub_download
    return hf_hub_download(R, name)
def sound(p): x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).copy(); return x * .9 / max(np.abs(x).max(), 1e-3)
def lips(S):
    """The points of the network's face that meet when its mouth is shut: in the middle, one that stays and one that drops with the jaw."""
    from scipy.spatial import cKDTree
    n, f = S['neutral'], S['frontalMask']; wide = np.ptp(n[f][:, 0]); low = -S['jawOpen'][:, 1]; mid = np.where((np.abs(n[:, 0]) < wide * .03) & (n[:, 2] > np.quantile(n[f][:, 2], .6)))[0]; big = low[mid].max(); up, down = mid[low[mid] < big * .25], mid[low[mid] > big * .6]; d, k = cKDTree(n[down]).query(n[up]); q = np.argsort(d)[:8]; return up[q], down[k[q]], wide
class Ear:
    def __init__(s, who='Mark', threads=2):
        import onnxruntime as ort
        o = ort.SessionOptions(); o.intra_op_num_threads = threads; s.net = ort.InferenceSession(get('network.onnx'), o, providers=['CPUExecutionProvider']); s.i = WHO.index(who); B = np.load(get(f'bs_skin_{who}.npz')); s.names = [n.decode() for n in B['poseNames']][1:]; s.m = B['frontalMask']; s.lips = lips(B); s.A = np.stack([B[n][s.m].ravel() for n in s.names], 1)
        T = np.load(get(f'bs_tongue_{who}.npz')); s.tnames = [n.decode() for n in T['poseNames']][1:]; s.TA = np.stack([T[n][::7].ravel() for n in s.tnames], 1); s.on = np.array(json.load(open(get(f'bs_skin_config_{who}.json')))['blendshape_params']['bsSolveActivePoses'], bool)
    def frames(s, x):
        """Thirty a second. The network looks at a second of sound and gives the half in the middle of it, going on from what it gave before."""
        n = int(np.ceil(len(x) / 8000)); noise = np.random.default_rng(0).standard_normal((1, 3, 60, 88831)).astype(np.float32); st = np.zeros((2, 2, 1, 256), np.float32); who = np.zeros((1, 3), np.float32); who[0, s.i] = 1; pad = np.concatenate([np.zeros(16000), x, np.zeros(24000)]).astype(np.float32); out = []
        for k in range(-2, n):
            a = 12000 + k * 8000; w = pad[max(a, 0):a + 16000]; w = np.pad(w, (16000 - len(w), 0)); p, st = s.net.run(['prediction', 'output_latents'], dict(window=w[None], identity=who, emotion=np.zeros((1, 30, 10), np.float32), input_latents=st, noise=noise))
            if k >= 0: out.append(p[0, 15:45])
        P = np.concatenate(out)[:int(len(x) / 16000 * 60)]; q = len(P) // 2; return (P[:q * 2:2] + P[1::2][:q]) / 2
    def solve(s, P):
        from scipy.optimize import lsq_linear
        def fit(A, y, k): L = np.r_[A, np.eye(A.shape[1]) * k * np.linalg.norm(A, axis=0).mean()]; Q, U = np.linalg.qr(L); return np.stack([lsq_linear(U, Q[:len(A)].T @ t, (0, 1)).x for t in y])
        v = P[:, :72006].reshape(-1, 24002, 3); a, b, wide = s.lips; gap = (v[:, a, 1] - v[:, b, 1]).mean(1) / wide; sk = v[:, s.m].reshape(len(P), -1); W = np.zeros((len(P), len(s.names))); W[:, s.on] = fit(s.A[:, s.on], sk, .02); return W, fit(s.TA, P[:, 72006:88812].reshape(-1, 5602, 3)[:, ::7].reshape(len(P), -1), .1), 1 - ((sk - W @ s.A.T) ** 2).sum() / (sk ** 2).sum(), gap
def hear(to, files):
    os.makedirs(to, exist_ok=True); e = None
    for p in files:
        k = os.path.basename(p)[:-4]; o = f'{to}/{k}.npz'
        if os.path.exists(o): continue
        e = e or Ear(); t = time.time(); W, T, fit, gap = e.solve(e.frames(sound(p))); np.savez(o, W=W.astype(np.float32), T=T.astype(np.float32), gap=gap.astype(np.float32), names=e.names, tnames=e.tnames); print(k, round(time.time() - t, 1), 's; explains', round(fit, 3), flush=True)
# Which of the 52 each of our controls is made of (src/render/face/controls.ts), and which of the head's own shapes it moves (CONTROLS in tools/assets/face.py). Below the nose left and right are evened out: the network has a lasting dimple on one side.
B = lambda n: [n + 'Left', n + 'Right']
FROM = {'jaw': ['jawOpen'], 'close': ['mouthClose'], 'funnel': ['mouthFunnel'], 'pucker': ['mouthPucker'], 'smileL': B('mouthSmile'), 'smileR': B('mouthSmile'), 'frownL': B('mouthFrown'), 'frownR': B('mouthFrown'), 'dimple': B('mouthDimple'), 'stretch': B('mouthStretch'), 'rollLow': ['mouthRollLower'], 'rollUp': ['mouthRollUpper'], 'shrugLow': ['mouthShrugLower'], 'shrugUp': ['mouthShrugUpper'], 'press': B('mouthPress'), 'lowerDown': B('mouthLowerDown'), 'upperUpL': B('mouthUpperUp'), 'upperUpR': B('mouthUpperUp')}
TONGUE = re.compile('up', re.I)
LONG = json.load(open(HERE + '/../../src/story/spoken.times.json'))
def order(): s = open(HERE + '/../../src/render/face/controls.ts').read(); return re.findall(r"'(\w+)'", re.search(r'LIPS[^=]*= \[(.*?)\]', s, re.S)[1])
def gains(head, who='Mark'):
    """A full control moves the network's own face and ours by different shares of a face's width."""
    sys.path.insert(0, HERE + '/../assets'); from face import CONTROLS
    D = np.load(head); O = dict(zip(D['offset_names'].tolist(), D['offsets'])); G = dict(zip(D['group_names'].tolist(), D['groups'])); v = D['vertices']; S = np.load(get(f'bs_skin_{who}.npz')); wide = np.ptp(S['neutral'][S['frontalMask']][:, 0]), np.ptp(v[G['hockey_mask'] > .5][:, 0]); ext = G['skin_exterior'] > .5
    return {k: np.linalg.norm(sum(S[a] for a in (f if len(f) == 1 or k[-1] not in 'LR' else f[:1])), axis=1).max() / wide[0] / (np.linalg.norm(sum(O[b] for b in CONTROLS[k])[ext], axis=1).max() / wide[1]) for k, f in FROM.items()}
def gaps(head):
    """How far every shape of ours opens the lips in the middle, as a share of the face's width."""
    from scipy.spatial import cKDTree
    from face import CONTROLS
    D = np.load(head); O = dict(zip(D['offset_names'].tolist(), D['offsets'])); G = dict(zip(D['group_names'].tolist(), D['groups'])); v = D['vertices']; w = np.ptp(v[G['hockey_mask'] > .5][:, 0]); j = O['jaw_drop'][:, 1]; on = (np.abs(v[:, 0]) < w * .03) & (G['skin'] > .5); A, Bb = np.where(on & (G['upper_lip'] > .5))[0], np.where(on & (G['lower_lip'] > .5))[0]; d, k = cKDTree(v[Bb]).query(v[A]); q = np.argsort(d)[:4]; a, b = A[q], Bb[k[q]]; print('ours within', (d[q] / w).round(4).tolist()[-1])
    return {c: float(sum(O[o] for o in f)[a, 1].mean() - sum(O[o] for o in f)[b, 1].mean()) / w for c, f in CONTROLS.items()}
def pack(src, head, to):
    names = order(); g = gains(head); ours = gaps(head); print({k: round(float(q), 2) for k, q in g.items()}); os.makedirs(to, exist_ok=True); cantos = {}; top = np.zeros(len(names)); over = 0; miss = []
    for f in sorted(glob.glob(src + '/*.npz')):
        z = np.load(f); at = {n: i for i, n in enumerate(z['names'].tolist())}; W = z['W']; tn = [i for i, n in enumerate(z['tnames'].tolist()) if TONGUE.search(n)]
        M = np.stack([W[:, [at[a] for a in FROM[k]]].mean(1) * g[k] if k in FROM else z['T'][:, tn].max(1) for k in names], 1); n = names.index
        M[:, n('dimple')] = np.maximum(0, M[:, n('dimple')] - np.quantile(M[:, n('dimple')], .15)); M[:, n('press')] = np.minimum(M[:, n('press')] * .5, 1)
        # Shut is shut: `close` is set so that our lips stand as far apart as the network's, and meet when they meet.
        M[:, n('lowerDown')] *= .6; M[:, [n('upperUpL'), n('upperUpR')]] *= 1.6   # the upper teeth are the ones a speaker shows
        want = np.clip(z['gap'] - .006, 0, None); have = M @ np.array([0 if q == 'close' else ours[q] for q in names]); M[:, n('close')] = np.clip((have - want) / -ours['close'], 0, 1); left = have + M[:, n('close')] * ours['close'] - want; miss.append(np.abs(left).max()); top = np.maximum(top, M.max(0)); over += (M > 1).sum(); k = os.path.basename(f)[:-4]
        if k in LONG: M *= np.clip((LONG[k] + .4 - np.arange(len(M)) / FPS) / .3, 0, 1)[:, None]   # the voice has ended and only the room still sounds: he shuts his mouth
        cantos.setdefault(k.split('.')[0], {})[k] = np.round(np.clip(M, 0, 1) * 255).astype(np.uint8)
    print('most', dict(zip(names, top.round(2).tolist())), 'cut off', int(over), 'lips off by at most', round(float(np.max(miss)), 4))
    for c, lines in cantos.items():
        t, off = {}, 0
        for k, M in lines.items(): t[k] = [off, M.size]; off += M.size
        j = json.dumps(t, separators=(',', ':')).encode(); open(f'{to}/{c}.bin', 'wb').write(struct.pack('<I', len(j)) + j + b''.join(M.tobytes() for M in lines.values())); print('canto', c, len(lines), 'lines', off // 1024, 'kB')
if __name__ == '__main__':
    if sys.argv[1] == 'hear': hear(sys.argv[2], sys.argv[3:])
    else: pack(*sys.argv[2:5])
