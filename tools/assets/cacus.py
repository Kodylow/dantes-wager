"""python3 tools/assets/cacus.py look <raw.npz> <picture.png> <name>
python3 tools/assets/cacus.py <name> <raw.npz> <raw.glb>          then: sh tools/assets/pack.sh raw.glb public/assets/body/cacus-<name>.glb 4096
Cacus as he was grown (see grown.py): `body`, the man and the horse in one skin, and `dragon`, who lies on his shoulders. Made by giant.py's own hands; here is only what each of them needs: metres, Y up, +Z ahead of him, his left at +X, the ground under his middle at the origin. The bones are laid in by the game (src/render/guardians/cacus/bones.ts).
From the body go a slab that grew behind one foreleg and a strap that hung in the air before his breast. The horse has no sex: what there was under the belly and between the thighs is made smooth."""
import os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import giant
R2 = 2 ** -.5; TALL = 6.95; LONG = 4.7
def slab(p):
    x, y, z = p.T; return (x < -.03) & (y > -.43) & (y < -.185) & (z > .08) & (z < np.where(y > -.285, .139, .16)) | (z > .302) & (np.abs(x + .02) < .04) & (y < .022)
def smooth_belly(p):
    p = p.copy(); x, y, z = p.T; X, Z = x / TALL, (z - .24) / TALL; flat = (.5 - .099) * TALL; k = (np.abs(X) < .07) & (Z > -.16) & (Z < .11) & (y < flat) & (y > flat - .2); p[k, 1] = flat - (flat - y[k]) * .12; return p
def black(p, a):
    """A black horse under a red sky, and not a blue one."""
    a = a.copy(); c = a[:, :3]; g = c.mean(1, keepdims=True); k = (c[:, 2] > c[:, 0] * 1.02)[:, None]; a[:, :3] = np.where(k, g * (1.02, .97, .93), c); return a
BODY = dict(tall=TALL, at=(0, TALL / 2, .24), tris=int(os.environ.get('TRIS', 92000)), grain=1100, cell=.0026, dye=black, mend=smooth_belly, cut=slab, inside=[(0, 3.6, 0), (0, 5.4, 1.3), (0, 6.2, 2.6), (1.5, 4.9, 1.1), (-1.5, 4.9, 1.1), (.6, 2, -2), (-.6, 2, -2), (.6, 1.8, 1.6), (-.6, 1.8, 1.6)])
DRAGON = dict(tall=LONG, turn=((R2, 0, R2), (0, 1, 0), (-R2, 0, R2)), tris=int(os.environ.get('TRIS', 40000)), grain=1000, cell=.0028, inside=[(0, -.15, .47), (0, .38, 1.32), (0, -.55, -.6)])
giant.WHO |= {'body': BODY, 'dragon': DRAGON}; read = giant.read
def cut_read(path, turn=np.eye(3), n=1000):
    v, f, a = read(path, turn, n); w = giant.WHO.get(NAME, {})
    if w.get('cut'): bad = w['cut'](v); f = f[~bad[f].any(1)]; keep = np.zeros(len(v), bool); keep[f.ravel()] = True; to = np.cumsum(keep) - 1; v, a, f = v[keep], a[keep], to[f].astype(np.int32)
    return v, f, a
giant.read = cut_read
if __name__ == '__main__':
    if sys.argv[1] == 'look': NAME = sys.argv[4]; giant.look(sys.argv[2], sys.argv[3], NAME)
    else: NAME = sys.argv[1]; giant.made(NAME, sys.argv[2], sys.argv[3])
