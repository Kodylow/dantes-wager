"""python3 bare.py <head dir> <out.npz> FRONT THREE SIDE [OTHER] [--pale .5] [--heavy .1]
Skin for a face without a beard, laid on a GNM head from three or four clean pictures (visage.py does Dante's). FRONT leads; THREE is turned to the picture's left, OTHER to its right (left out, THREE is mirrored), SIDE is the pure profile, nose to the left.
Broad tones mix over a wide band, pores over a narrow one, and where nobody looked there is plain skin. --pale takes the blood out of it, for a shade; --heavy lowers the lids. The hair in the pictures stays on his scalp, darker, as the ground that real hair grows from (crown.py)."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
import visage as F
S = F.S
def finer(folder, name, pic):
    """The same picture with its pores, if a part of it was drawn again larger: finer/<name>.png, and in finer/boxes.json which part."""
    import json, os
    if not os.path.exists(f'{folder}/finer/{name}.png'): return pic, 1
    box = json.load(open(f'{folder}/finer/boxes.json'))[name]['box']; new = np.asarray(Image.open(f'{folder}/finer/{name}.png').convert('RGB')).astype(np.float32) / 255; zoom = new.shape[1] / (box[2] - box[0]); return F.redrawn(pic, [(box, new)], zoom), zoom
def main(at, out, names, pale=0., heavy=0., N=4096):
    Z = N / 2048
    H = F.Head(at + '/hawk-head.npz'); D, G, T = H.D, H.G, H.T; V = D['vertices']; t = T[H.skin]; uv = H.UV[H.skin].copy(); uv[..., 1] = 1 - uv[..., 1]; ids = [H.names.index(n) for n in names]; P = [D['posed_all'][i] for i in ids]; J = H.J
    im, who, _ = F.raster(uv * N, N, N, np.concatenate([V[t], H.normals(V)[t]] + [p[t] for p in P] + [H.normals(p)[t] for p in P] + [np.stack([G['nose_region'], np.maximum(G['upper_lip'], G['lower_lip']), G['ears']], 1)[t]], 2)); has = who >= 0; x, y, z = (im[..., k] for k in range(3)); m = len(P); nose, lip, ear = (im[..., 6 + 6 * m + k] for k in range(3)); got, see = [], []
    blur = lambda a, s: nd.gaussian_filter(a.astype(np.float32), (s * Z, s * Z, 0) if a.ndim == 3 else s * Z); inner = lambda a, d: S(nd.distance_transform_edt(a), 0, d * Z)   # widths are told for a skin of 2048
    for k, i in enumerate(ids):
        p, n = im[..., 6 + 3 * k:9 + 3 * k], im[..., 6 + 3 * (m + k):9 + 3 * (m + k)]; K = D['K_all'][i]; q = p @ K.T; zz = q[..., 2]; to = q[..., :2] / np.where(np.abs(zz) < 1e-6, 1, zz)[..., None]; pic = np.asarray(Image.open(f'{at}/pictures/{H.names[i]}.png').convert('RGB')).astype(np.float32) / 255; h, w = pic.shape[:2]; big, zoom = finer(f'{at}/pictures', H.names[i], pic); f = P[k] @ K.T
        _, own, deep = F.raster((f[:, :2] / f[:, 2:])[T], h, w, np.zeros((len(T), 3, 1)), z=f[:, 2][T]); take = lambda a, o=0: nd.map_coordinates(a, [to[..., 1], to[..., 0]], order=o, mode='nearest'); eye = nd.binary_dilation((own >= 0) & (G['eyes'] > .5)[T].all(1)[np.maximum(own, 0)], iterations=3)
        cos = -(n * p).sum(-1) / np.maximum(np.linalg.norm(p, axis=-1) * np.linalg.norm(n, axis=-1), 1e-9); near = zz < take(nd.minimum_filter(deep, 3)) + .004; edge = (zz > take(nd.minimum_filter(deep, 41)) + .022) & (y < .215) | (take(nd.distance_transform_edt(own >= 0)) < 12)
        got.append(np.stack([nd.map_coordinates(big[..., c], [(to[..., 1] + .5) * zoom - .5, (to[..., 0] + .5) * zoom - .5], order=1, mode='nearest') for c in range(3)], -1)); c = got[-1]; shirt = (blur(c, 3).max(-1) - blur(c, 3).min(-1) < .10) & (y < .165); see.append((cos, near & ~edge & has & ~shirt & (take(eye.astype(np.uint8)) == 0)))
    fe = lambda w, d: w * inner(w > .02, d); flip = lambda a: a[:, ::-1]; W = lambda k, a, b: S(see[k][0], a, b) * see[k][1]; ax = np.abs(x)
    front = fe(W(0, .18, .5), 10); front = np.maximum(front, np.clip(nose * 2, 0, 1) * see[0][1] * (see[0][0] > .02)); front = np.maximum(front, (lip > .2) * see[0][1]); front = np.where(nose > .05, front, front * (S(ax, .075, .05) * .85 + .15)); part = (nose < .05) * (lip < .05)
    three = fe(W(1, .2, .55) * S(x, 0, .02) * part, 24); side = fe(W(2, .3, .7) * S(x, .03, .06) * part, 24) * .7; L = [(got[0], front * 3), (got[1], three), (got[2], side), (flip(got[2]), flip(side))]; L.append((got[3], fe(W(3, .2, .55) * S(-x, 0, .02) * part, 24)) if m > 3 else (flip(got[1]), flip(three)))
    ref = see[0][1] * S(see[0][0], .4, .65) > .5; M = []
    for c, w in L:   # each is brought to the tone of the front picture
        q = ref & (w > .25) & (y > .19) & (y < .33); c = c * (np.median(got[0][q], 0) / np.median(c[q], 0)) if q.sum() > 500 else c; M.append((c.astype(np.float32), w.astype(np.float32)))
    tot = sum(w for _, w in M); low = sum(blur(c * w[..., None], 16) for c, w in M) / np.maximum(sum(blur(w, 16) for _, w in M), 1e-3)[..., None]; best = np.argmax(np.stack([w for _, w in M]), 0); hi = np.zeros_like(low)
    for k, (c, w) in enumerate(M): on = (w > .02) * 1.; hi += (c - blur(c * on[..., None], 16) / np.maximum(blur(on, 16), 1e-3)[..., None]) * blur((best == k) * (w > .05), 3)[..., None]
    skin = np.median(got[0][ref & (ax > .02) & (ax < .05) & (y > .20) & (y < .235)], 0); g = np.random.default_rng(3).normal(size=(N, N)); tile = ((blur(g, 1.6) * 3.2 + blur(g[::-1], 7) * 7) * .012)[..., None]; kk = tot > .3; wide = lambda s: (blur(low * kk[..., None], s) / np.maximum(blur(kk, s), 1e-3)[..., None], blur(kk, s)[..., None])
    a45, d45 = wide(45); a14, d14 = wide(14); t2 = S(d14, .01, .15); r = S(d45, .02, .2); plain = skin * .92 * (1 - r) + (a14 * t2 + a45 * (1 - t2)) * r * .96 + tile; dark = blur((nose > .15) & (tot < .12) & (ax < .0135), 2.5)[..., None]; plain = plain * (1 - .75 * dark); a = inner(nd.binary_erosion(tot > .12), 10)[..., None]; out_ = np.clip((low + hi) * a + plain * (1 - a), 0, 1)
    k = (blur(tot > .12, 6))[..., None]; lum = blur(out_.mean(-1) * has, 60) / np.maximum(blur(has, 60), 1e-3); hair = S(y + .45 * np.clip(.085 - z, 0, 1), J[2][1] + .064, J[2][1] + .078) * (ear < .2) * has; out_ = np.clip(out_ * (1 + (.60 / np.maximum(lum, .3) - 1) * .45 * (1 - hair))[..., None], 0, 1)   # half of the studio's lamp taken out
    fur = blur(hair, 9)[..., None] * (1 - inner(nd.binary_erosion(tot > .12), 26))[..., None]; hc = np.median(out_[(hair > .9) & (tot > .3)], 0); out_ = out_ * (1 - fur) + (hc * .62 + tile * 3) * fur   # the back of his head, which no picture shows, in the tone of his hair
    if pale:   # A shade: the red goes, blue gathers round the eyes, and the lips keep only a breath of colour.
        gr = (out_ @ np.array([.3, .59, .11]))[..., None]; d = np.hypot((ax - .031) / .024, (y - J[2][1] + .004) / .017); ring = np.exp(-(d / 1.05) ** 4)[..., None] * (z > .05)[..., None]; cold = gr * np.array([.80, .83, .85]); q = np.clip(pale * (1 + .35 * lip), 0, 1)[..., None]; out_ = out_ * (1 - q) + cold * q; out_ = out_ * (1 - ring * pale * np.array([.26, .20, .10])); out_ = np.clip(out_, 0, 1)
    i = nd.distance_transform_edt(~has, return_distances=False, return_indices=True); out_ = out_[i[0], i[1]].astype(np.float32); gr = out_ @ np.array([.3, .59, .11], np.float32); fine = gr - blur(gr, 6); strand = np.clip((-fine - .04) / .06, 0, 1); h = blur(fine * (1 - strand), .8) * .8 + blur(strand, .8) * .05; nm = np.clip(np.stack([.5 - np.gradient(h, axis=1) * 5 * Z, .5 + np.gradient(h, axis=0) * 5 * Z, np.ones_like(h)], -1), 0, 1)
    oil = np.exp(-.5 * ((x / .022) ** 2 + ((y - .30) / .045) ** 2)) * (z > .09); rough = np.clip(.56 - .07 * oil - .04 * blur(np.clip(lip, 0, 1), 3) - fine * .6 + .2 * hair, .3, .9); v = V + (.6 * D['picture_look'] + heavy * H.both('eyes_closed')) * (G['eyes'] <= .5)[:, None]
    np.savez(out, v=v, col=out_, n=nm.astype(np.float32), rough=rough.astype(np.float32), hair=hair.astype(np.float32)); Image.fromarray((out_ * 255).astype(np.uint8)).save(out[:-4] + '.png')
if __name__ == '__main__':
    a = sys.argv[1:]; pale = float(a.pop(a.index('--pale') + 1)) if '--pale' in a else 0.; heavy = float(a.pop(a.index('--heavy') + 1)) if '--heavy' in a else 0.; a = [q for q in a if q[:2] != '--']; main(a[0], a[1], a[2:], pale, heavy)
