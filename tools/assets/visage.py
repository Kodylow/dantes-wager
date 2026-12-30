"""Dante's own face. The head is GNM Head v4 (a clean head learned from scans, that can blink, snarl and roar), fitted to our pictures of him; here it is pushed the last bit, the pictures are laid on it as skin, and it gets eyes.
python3 visage.py <head dir> <out.npz> [size]     The dir holds hawk-head.npz (vertices, uvs, masks, controls, and the camera of every picture) and pictures/. Its frame: metres, x to his left, y up, he faces +z."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
S = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
FRONT, THREE, SIDE = 'hwf2-s1', 'hx-tql-s2', 'hw-side-s3'
class Head:
    def __init__(s, path):
        D = s.D = dict(np.load(path)); s.T, s.UV, s.J = D['triangles'], D['triangle_uvs'], D['joints']; s.G = dict(zip(D['group_names'].tolist(), D['groups'])); s.O = dict(zip(D['offset_names'].tolist(), D['offsets'])); s.names = [p.split('/')[-1][:-4] for p in D['pictures'].tolist()]; s.skin = (s.G['skin_exterior'] > .5)[s.T].all(1)
    def both(s, n): return s.O[n + '_l'] + s.O[n + '_r']
    def normals(s, v):
        n = np.cross(v[s.T[:, 1]] - v[s.T[:, 0]], v[s.T[:, 2]] - v[s.T[:, 0]]); o = np.zeros_like(v); [np.add.at(o, s.T[:, i], n) for i in range(3)]; return o / np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-12)
    def shape(s):
        """The nose a little finer than it was carved, cheeks a touch hollower, the lids drawn down on the eyes, and half of the frown he wears in the picture."""
        D = s.D; v = D['before_wrap'] + .85 * D['wrap']; w = (s.G['eyes'] <= .5) * 1.; v = v + (.45 * D['picture_look'] + .35 * s.both('lid_tightener') + .17 * s.both('eyes_closed')) * w[:, None]; at = lambda c, r: np.exp(-.5 * (((v - np.array(c)) / r) ** 2).sum(1)) * w; n = s.G['nose_region']; f = np.clip(v[:, 2] - .118, 0, 1); v[:, 2] -= .07 * n * f; v[:, 0] *= 1 - .10 * n * np.clip(f / .02, 0, 1)
        for k in (-1, 1): v -= s.normals(v) * (.0022 * at((k * .047, .243, .100), .0135))[:, None]; v += s.normals(v) * (.0012 * at((k * .052, .205, .070), .012))[:, None]
        return v
def redrawn(pic, parts, zoom, tone=45):
    """`pic` `zoom` times as large, with each part (box in pixels of pic, the same place drawn again finer) laid over it where it fits. What was drawn again may have shifted by a hair: flow puts it back. Its broad tones stay those of the first."""
    import cv2; full = cv2.resize(pic, (round(pic.shape[1] * zoom), round(pic.shape[0] * zoom)), interpolation=cv2.INTER_CUBIC).clip(0, 1); g = lambda q: (cv2.GaussianBlur(cv2.cvtColor(q, cv2.COLOR_RGB2GRAY), (0, 0), 3) * 255).clip(0, 255).astype(np.uint8); low = lambda q: cv2.GaussianBlur(q, (0, 0), tone)
    for (a, b, c, d), new in parts:
        x0, y0, size = round(a * zoom), round(b * zoom), (round((c - a) * zoom), round((d - b) * zoom)); size = min(size[0], full.shape[1] - x0), min(size[1], full.shape[0] - y0); new = cv2.resize(new, size, interpolation=cv2.INTER_AREA if new.shape[1] > size[0] else cv2.INTER_CUBIC).astype(np.float32).clip(0, 1); old = full[y0:y0 + size[1], x0:x0 + size[0]].copy()
        flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM).calc(g(old), g(new), None); small = cv2.resize(flow, (size[0] // 8, size[1] // 8), interpolation=cv2.INTER_AREA); small = nd.gaussian_filter(nd.median_filter(small, (19, 19, 1)), (6, 6, 0)); flow = cv2.resize(small, size, interpolation=cv2.INTER_CUBIC)   # hairs look alike and mislead it: only what a whole neighbourhood agrees on
        Y, X = np.mgrid[:size[1], :size[0]].astype(np.float32); new = cv2.remap(new, X + flow[..., 0], Y + flow[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); print('drawn again', round(zoom, 2), 'times as large, shifted', np.percentile(np.linalg.norm(flow, axis=-1), [50, 95]).round(1))
        new = np.clip(new - low(new) + low(old), 0, 1); e = np.minimum.reduce([X, Y, size[0] - 1 - X, size[1] - 1 - Y])[..., None]; t = np.clip(e / 60, 0, 1); full[y0:y0 + size[1], x0:x0 + size[0]] = old * (1 - t) + new * t
    return full
def finer(folder, name, pic):
    """The same picture with its pores, if a part of it was drawn again larger: finer/<name>.png, and in finer/boxes.json which part."""
    import json, os
    if not os.path.exists(f'{folder}/finer/{name}.png'): return pic, 1
    box = json.load(open(f'{folder}/finer/boxes.json'))[name]['box']; new = np.asarray(Image.open(f'{folder}/finer/{name}.png').convert('RGB')).astype(np.float32) / 255; zoom = new.shape[1] / (box[2] - box[0]); return redrawn(pic, [(box, new)], zoom), zoom
def raster(tri, h, w, attr, z=None):
    """Fills triangles (in pixels) with whatever their corners carry. Given depths, the nearest wins."""
    img = np.zeros((h, w, attr.shape[2]), np.float32); who = np.full((h, w), -1, np.int32); deep = np.full((h, w), 9., np.float32); lo, hi = np.floor(tri.min(1)).astype(int), np.ceil(tri.max(1)).astype(int); e = -.02 if z is None else 0
    for k in range(len(tri)):
        x0, y0, x1, y1 = max(lo[k, 0], 0), max(lo[k, 1], 0), min(hi[k, 0], w - 1), min(hi[k, 1], h - 1); a, b, c = tri[k]; d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if x1 < x0 or y1 < y0 or abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5); p = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / d; q = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / d; r = 1 - p - q; m = (p >= e) & (q >= e) & (r >= e); ys, xs, B = (Y[m] - .5).astype(int), (X[m] - .5).astype(int), np.stack([p[m], q[m], r[m]], 1)
        if z is not None: t = B @ z[k]; ok = t < deep[ys, xs]; ys, xs, B = ys[ok], xs[ok], B[ok]; deep[ys, xs] = t[ok]
        img[ys, xs] = B @ attr[k]; who[ys, xs] = k
    return img, who, deep
def skin(H, pics, N=2048):
    """Colour, relief and shine of his skin. The front picture gives the face; one from three quarters gives cheek, beard and neck, and serves for his other side turned about; one from the side gives what lies behind the ear."""
    T, D, G = H.T, H.D, H.G; t = T[H.skin]; uv = H.UV[H.skin].copy(); uv[..., 1] = 1 - uv[..., 1]; ids = [H.names.index(n) for n in (FRONT, THREE, SIDE)]; ref = D['vertices']; V = [D['posed_all'][i] for i in ids]
    im, who, _ = raster(uv * N, N, N, np.concatenate([ref[t], H.normals(ref)[t]] + [v[t] for v in V] + [H.normals(v)[t] for v in V] + [np.stack([G['nose_region'], G['upper_lip'] + G['lower_lip']], 1)[t]], 2)); has = who >= 0; pos = im[..., :3]; x = pos[..., 0]; k0 = N / 2048; got, see = [], []
    for k, i in enumerate(ids):
        p, n = im[..., 6 + 3 * k:9 + 3 * k], im[..., 15 + 3 * k:18 + 3 * k]; K = D['K_all'][i]; q = p @ K.T; z = q[..., 2]; at = q[..., :2] / np.where(np.abs(z) < 1e-6, 1, z)[..., None]; pic = np.asarray(Image.open(f'{pics}/{H.names[i]}.png').convert('RGB')).astype(np.float32) / 255; h, w = pic.shape[:2]; f = V[k] @ K.T
        _, own, deep = raster((f[:, :2] / f[:, 2:])[T], h, w, np.zeros((len(T), 3, 1)), z=f[:, 2][T]); take = lambda a, o=0: nd.map_coordinates(a, [at[..., 1], at[..., 0]], order=o, mode='nearest'); big, zoom = finer(pics, H.names[i], pic); got.append(np.stack([nd.map_coordinates(big[..., c], [(at[..., 1] + .5) * zoom - .5, (at[..., 0] + .5) * zoom - .5], order=1, mode='nearest') for c in range(3)], -1)); eye = nd.binary_dilation((own >= 0) & (G['eyes'] > .5)[T].all(1)[np.maximum(own, 0)], iterations=5)
        near = z < take(nd.minimum_filter(deep, 3)) + .006; edge = (z > take(nd.minimum_filter(deep, 25)) + .022) & (pos[..., 1] < .20)   # not the eyeball, and nothing from just past the edge of the jaw
        cos = -(n * p).sum(-1) / np.maximum(np.linalg.norm(p, axis=-1) * np.linalg.norm(n, axis=-1), 1e-9); see.append((cos, near & ~edge & (take(eye.astype(np.uint8)) == 0) & has))
    blur = lambda a, s: nd.gaussian_filter(a, (s * k0, s * k0, 0) if a.ndim == 3 else s * k0); grey = lambda c: (c.max(-1) - c.min(-1) < .055) & (c.mean(-1) > .42)   # his shirt, and the wall behind him
    def sees(k, a, b): cos, vis = see[k]; bad = nd.binary_dilation(grey(blur(got[k], 3)) & (pos[..., 1] < .17) | (grey(got[k]) & (cos < .45) & (k > 0)), iterations=int(4 * k0)); return S(cos, a, b) * vis * ~bad
    feather = lambda w, d: w * S(nd.distance_transform_edt(w > .02), 0, d * k0); flip = lambda a: a[:, ::-1]; y = pos[..., 1]; nose = S(blur(im[..., 24], 6), .1, .6); front = np.maximum(sees(0, .30, .62), nose * sees(0, .02, .12)); three = feather(sees(1, .25, .6) * S(x, -.004, .012) * (1 - nose) * (y > .118), 24); side = sees(2, .3, .7) * S(x, .03, .06) * (1 - nose) * (y > .118); beard = S(np.abs(x), .026, .040) * (1 - S(y, .262, .285)); both = np.maximum(three, flip(three))
    front = front * (1 - beard * (three + flip(three) > .5)); low = 1 - S(y, .170, .185); front = np.where(low > 0, feather(front * (y > .105), 70), front) * (1 - low * S(both, .05, .4) * S(np.abs(x), .006, .022)); out, own = got[0].copy(), front.copy()
    for c, w in ((got[1], three), (flip(got[1]), flip(three)), (got[2], side), (flip(got[2]), flip(side))):   # each is brought to the colour of what is there; the broad tone mixes over a wide band, the hairs over a narrow one
        both = (own > .5) & (w > .5) & (c.mean(-1) > .3); c = c * (np.median(out[both], 0) / np.median(c[both], 0)); m = own; la, lb = (blur(a * b[..., None], 14) / np.maximum(blur(b, 14), 1e-3)[..., None] for a, b in ((out, m), (c, w))); a = S(m, 0, 1) * np.where(w > 0, np.minimum(blur(m, 30), 1) * (m > 0), 1); a = np.where(m > .98, np.maximum(a, .9), a); h = S(m, .35, .65); a, h = (np.where(w <= .01, (m > 0) * 1., q)[..., None] for q in (a, h)); out = np.where(((m > 0) | (w > 0))[..., None], la * a + lb * (1 - a) + (out - la) * h + (c - lb) * (1 - h), 0); own = np.maximum(m, w)
    good = (own > .15) & has; i = nd.distance_transform_edt(~good, return_distances=False, return_indices=True); soft = blur(out[i[0], i[1]], 10); r, cy, cx = (int(q * k0) for q in (70, 1190, 560)); s0 = out[cy - r:cy + r, cx - r:cx + r]; s0 = s0 - blur(s0, 18); tile = np.concatenate([np.concatenate([s0, s0[:, ::-1]], 1), np.concatenate([s0[::-1], s0[::-1, ::-1]], 1)], 0); n = N // tile.shape[0] + 1; tile = np.tile(tile, (n, n, 1))[:N, :N]
    yy, xx = np.mgrid[0:N, 0:N] / k0; chin = np.exp(-.5 * (((xx - 1024) / 150) ** 4 + ((yy - 1355) / 75) ** 4))[..., None]; soft = soft * (1 - chin) + (np.array([.36, .27, .22]) + tile * .9) * chin; f = blur(good.astype(np.float32), 4)[..., None]; out = np.clip(np.where(good[..., None], out, soft) * f + soft * (1 - f), 0, 1).astype(np.float32)   # under the chin nobody looked: stubble as on the jaw beside it
    cy, cx, r, sy, sx = (int(q * N) for q in (.5642, .4494, .0185, -.0125, -.0125)); yy, xx = np.mgrid[-r:r, -r:r]; t = S(np.hypot(xx, yy) / r, 1, .6)[..., None]; at = lambda q, dy=0, dx=0: q[cy + dy - r:cy + dy + r, cx + dx - r:cx + dx + r]; low = blur(out, 14); out[cy - r:cy + r, cx - r:cx + r] = (at(out) * (1 - t) + (at(low) + at(out, sy, sx) - at(low, sy, sx)) * t).copy()   # a curl of the brush by his mouth that reads as a scar
    g = out @ np.array([.3, .59, .11], np.float32); b = blur(g, 7); fine = g - b; hair = np.clip((-fine - .035) / .06, 0, 1); furry = np.clip(blur(hair, 8) * 3.5, 0, 1); h = nd.gaussian_filter(fine * (1 - hair), .8) * .9 + nd.gaussian_filter(hair, .8) * .030; nm = np.clip(np.stack([.5 - np.gradient(h, axis=1) * 5.5, .5 + np.gradient(h, axis=0) * 5.5, np.ones_like(h)], -1), 0, 1); z = pos[..., 2]
    oil = np.exp(-.5 * ((x / .022) ** 2 + ((y - .30) / .045) ** 2)) * (z > .09); lid = np.exp(-.5 * ((np.abs(x) - .031) / .017) ** 2 - .5 * ((y - .304) / .011) ** 2) * (z > .08); rough = .56 - .10 * oil - .12 * np.clip(nd.gaussian_filter(im[..., 25], 3), 0, 1) - .10 * lid - fine * (1 - hair); rough = np.clip(rough + (.74 - rough) * np.maximum(hair, furry * .6), .3, .9); scalp = furry * S(y + .35 * np.clip(.09 - z, 0, 1), .325, .345); return dict(col=out, n=nm.astype(np.float32), rough=rough.astype(np.float32), hair=blur(scalp, 5).astype(np.float32))
def eye(n, white=(.74, .69, .64), rim=(.20, .27, .28), iris_=(.47, .56, .55), gold=.45, blood=1.):
    """An eyeball seen from in front, unrolled by angle: the rim of the square is the back of it. Pale grey-green, dark at the ring, a little gold by the pupil, blood in the white."""
    y, x = np.mgrid[0:n, 0:n]; x, y = (x + .5) / n - .5, .5 - (y + .5) / n; r = np.hypot(x, y) * 180; r = np.where(r < 30, r * .82, r - 5.4)   # the iris fills the cornea: 27 degrees each way. Smaller, he stares
    a = np.arctan2(y, x) % (2 * np.pi); g = np.random.default_rng(13); ring = sum(np.sin(np.arange(720) / 720 * 2 * np.pi * f + g.uniform(0, 6.3)) * g.uniform(.5, 1) for f in (9, 17, 31, 53, 90)); fib = np.interp(a / (2 * np.pi) * 720, np.arange(721), np.append(ring, ring[0])) / 3; mix = lambda p, q, t: p * (1 - t[..., None]) + q * t[..., None]
    red = S(r, 26, 60); vein = np.clip(nd.gaussian_filter(g.normal(size=(n, n)), 2) * 6, 0, .4); white = np.array(white) * (1 - red[..., None] * np.array([.12, .34, .36]) * blood) - (vein * red)[..., None] * np.array([.02, .12, .12]) * blood; iris = mix(np.array(rim), np.array(iris_), np.clip(.62 + .30 * fib, 0, 1)); iris = mix(iris, np.array([.46, .40, .26]), (1 - S(r, 8, 12.5)) * gold) * (1 - .80 * S(r, 16.5, 21.5))[..., None] * (1 - .35 * S(y, -.02, .10))[..., None]
    return np.clip(mix(iris, white, S(r, 19.5, 24)) * (S(r, 6, 7.6)[..., None] * .97 + .03), 0, 1).astype(np.float32)
def balls(H, v):
    """The two eyeballs' outer skins: triangles, and the uv of each corner in eye()."""
    out = []
    for s, j in (('left', 2), ('right', 3)): t = H.T[((H.G['eye_exteriors'] > .5) & (H.G[s + '_eye'] > .5))[H.T].all(1)]; d = v[t] - H.J[j]; a = np.arccos(np.clip(d[..., 2:] / np.linalg.norm(d, axis=2, keepdims=True), -1, 1)) / np.pi; out.append((t, .5 + d[..., :2] / np.maximum(np.linalg.norm(d[..., :2], axis=2, keepdims=True), 1e-9) * a))
    return np.concatenate([o[0] for o in out]), np.concatenate([o[1] for o in out])
if __name__ == '__main__': H = Head(sys.argv[1] + '/hawk-head.npz'); np.savez(sys.argv[2], v=H.shape(), **skin(H, sys.argv[1] + '/pictures', int(sys.argv[3]) if len(sys.argv) > 3 else 2048))
