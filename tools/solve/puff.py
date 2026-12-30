"""Air, solved: mist and dust thrown up by a falling body, by a foot, and breath in the cold. Smoke on a grid, its pressure solved exactly, then photographed under six lamps (from the right, left, above, below, before, behind), so that the game can light it with whatever light stands there.
  python puff.py KIND OUT [--n 160] [--seed 1]
Out: OUT-a.png (right, above, before; cover) and OUT-b.png (left, below, behind; cover), a sheet of 8 by 8 pictures, and OUT.jpg to look at."""
import argparse, math, numpy as np, torch, torch.nn.functional as F
from PIL import Image
A = argparse.ArgumentParser(); A.add_argument('kind'); A.add_argument('out'); A.add_argument('--n', type=int, default=160); A.add_argument('--seed', type=int, default=1); A.add_argument('--px', type=int, default=256); a = A.parse_args()
D = 'cuda' if torch.cuda.is_available() else 'cpu'; torch.manual_seed(a.seed); T = torch.float32
# size of the box in metres (x, y, z), seconds, degrees the lens looks down, what is thrown how
KINDS = {'fall': dict(box=(3.2, 1.6, 2.6), secs=2.6, down=12, curl=2.4, drag=0.35, rise=0.06, thin=0.55, sigma=8.0, aspect=2),
         'kick': dict(box=(1.7, 0.85, 1.2), secs=1.6, down=8, curl=2.4, drag=0.5, rise=0.05, thin=0.9, sigma=15.0, aspect=2),
         'breath': dict(box=(0.9, 0.45, 0.45), secs=1.9, down=0, curl=1.4, drag=0.5, rise=0.7, thin=1.1, sigma=26.0, aspect=2),
         'spray': dict(box=(1.3, 0.65, 0.65), secs=0.6, down=0, curl=2.6, drag=1.6, rise=-0.8, thin=2.4, sigma=20.0, aspect=2)}
K = KINDS[a.kind]; bx, by, bz = K['box']; h = bx / a.n; nx, ny, nz = a.n, max(16, round(by / h)), max(16, round(bz / h)); FR = 64; floor = a.kind in ('fall', 'kick')
ax = lambda n, o: (torch.arange(n, device=D, dtype=T) + 0.5) * h - o
X, Y, Z = ax(nx, bx / 2 if a.kind == 'fall' else 0.22 * bx if a.kind != 'fall' else 0)[None, None, :], ax(ny, 0 if floor else by / 2)[None, :, None], ax(nz, bz / 2)[:, None, None]   # arrays are z, y, x
def lumps(cells, seed):
    g = torch.Generator().manual_seed(seed); q = torch.zeros(nz, ny, nx, device=D); w = 1.0
    for o in range(4): c = cells * 2 ** o; q += w * F.interpolate(torch.randn(1, 1, max(2, round(c * bz / bx)) + 1, max(2, round(c * by / bx)) + 1, c + 1, generator=g).to(D), (nz, ny, nx), mode='trilinear', align_corners=True)[0, 0]; w *= 0.6
    return q
# exact pressure: mirrored in y where there is a floor, round and round in x and z with room to spare
kx, kz = 2 * math.pi * torch.fft.rfftfreq(nx, h).to(D), 2 * math.pi * torch.fft.fftfreq(nz, h).to(D); ky = 2 * math.pi * torch.fft.fftfreq(2 * ny, h).to(D); lap = -((2 - 2 * torch.cos(kx * h))[None, None] + (2 - 2 * torch.cos(ky * h))[None, :, None] + (2 - 2 * torch.cos(kz * h))[:, None, None]) / h ** 2; lap[0, 0, 0] = 1
def project(u):
    # faces: u[0][...,i] is the speed through the face between cell i-1 and i
    if floor: u[1][:, 0] = 0
    div = (torch.roll(u[0], -1, 2) - u[0] + torch.cat([u[1][:, 1:], torch.zeros_like(u[1][:, :1])], 1) - u[1] + torch.roll(u[2], -1, 0) - u[2]) / h; P = torch.fft.rfftn(torch.cat([div, div.flip(1)], 1)); P /= lap; P[0, 0, 0] = 0; p = torch.fft.irfftn(P, s=(nz, 2 * ny, nx))[:, :ny]
    u[0] -= (p - torch.roll(p, 1, 2)) / h; u[2] -= (p - torch.roll(p, 1, 0)) / h; u[1][:, 1:] -= (p[:, 1:] - p[:, :-1]) / h; return u
iz, iy, ix = torch.meshgrid(*[torch.arange(n, device=D, dtype=T) for n in (nz, ny, nx)], indexing='ij')
def at(q, z, y, x): g = torch.stack([2 * x / (nx - 1) - 1, 2 * y / (ny - 1) - 1, 2 * z / (nz - 1) - 1], -1)[None]; return F.grid_sample(q[None, None], g, mode='bilinear', padding_mode='border', align_corners=True)[0, 0]
OFF = [(0, 0, 0.5), (0, 0.5, 0), (0.5, 0, 0)]
def carry(q, u, dt, off=(0, 0, 0), sharp=True):
    z, y, x = iz - off[0], iy - off[1], ix - off[2]; s = dt / h; V = lambda z, y, x: (at(u[2], z + 0.5, y, x), at(u[1], z, y + 0.5, x), at(u[0], z, y, x + 0.5)); w = V(z, y, x); w = V(z - w[0] * s / 2, y - w[1] * s / 2, x - w[2] * s / 2); bz_, by_, bx_ = z - w[0] * s, y - w[1] * s, x - w[2] * s; n = at(q, bz_ + off[0], by_ + off[1], bx_ + off[2])
    if not sharp: return n
    r = at(n, z + w[0] * s + off[0], y + w[1] * s + off[1], x + w[2] * s + off[2]); m = n + 0.5 * (q - r); lo = -F.max_pool3d(-q[None, None], 3, 1, 1)[0, 0]; hi = F.max_pool3d(q[None, None], 3, 1, 1)[0, 0]; b = lambda e: at(e, bz_ + off[0], by_ + off[1], bx_ + off[2]); return torch.minimum(torch.maximum(m, b(lo)), b(hi))
grad = lambda q, d: (torch.roll(q, -1, d) - torch.roll(q, 1, d)) / (2 * h)
L1, L2, L3 = lumps(9, 1 + a.seed), lumps(14, 40 + a.seed), lumps(6, 90 + a.seed)
RN = np.random.default_rng(a.seed); U = RN.uniform; JETS = []   # where, which way (metres a second), how wide, when, for how long, how much
if a.kind == 'fall':   # A long body comes down flat: the air under it goes out on all sides, here hard and there not, and takes the damp and the dust of the floor along.
    for i in range(34): g = 2 * math.pi * (i + U(-0.4, 0.4)) / 34; e = np.array([math.cos(g) / 0.74, 0, math.sin(g) / 0.3]); e /= np.linalg.norm(e); v = U(1.6, 4.6); JETS.append(((math.cos(g) * 0.7, U(0.02, 0.06), math.sin(g) * 0.27), (e[0] * v, U(0.25, 1.9), e[2] * v), U(0.05, 0.12), U(0, 0.05), U(0.08, 0.2), U(8, 26)))
elif a.kind == 'kick':
    for i in range(9): g = U(-0.75, 0.75); v = U(1.4, 4.2); JETS.append(((U(-0.05, 0.05), 0.03, U(-0.07, 0.07)), (math.cos(g) * v, U(0.4, 2.1), math.sin(g) * v), U(0.03, 0.06), U(0, 0.04), U(0.06, 0.14), U(14, 34)))
elif a.kind == 'breath':
    for i in range(4): JETS.append(((U(-0.008, 0.008), U(-0.008, 0.008), U(-0.012, 0.012)), (U(1.1, 1.7), U(-0.5, -0.1), U(-0.2, 0.2)), U(0.012, 0.02), 0.1 * i, U(0.4, 0.5), U(3, 5)))
else:
    for i in range(30): g = U(0, 6.283); c = abs(RN.normal()) * 0.6; v = U(4.0, 13.0) * math.exp(-0.8 * c); JETS.append(((U(-0.02, 0.02), U(-0.07, 0.07), U(-0.07, 0.07)), (v, math.cos(g) * c * v, math.sin(g) * c * v), U(0.01, 0.024), U(0, 0.03), U(0.02, 0.07), U(30, 90)))
def push(u, r, t, dt):
    for p, v, w, t0, T_, m in JETS:
        if not t0 <= t < t0 + T_: continue
        k = math.sin(math.pi * min(1, (t - t0) / T_ + 0.18)) ** 0.7; s = torch.exp(-(((X - p[0]) / w) ** 2 + ((Y - p[1]) / w) ** 2 + ((Z - p[2]) / w) ** 2)); g = (1 - math.exp(-60 * dt)) * s; n = 1 + 0.45 * L1
        u[0] += g * (v[0] * k * n - u[0]); u[1] += g * (v[1] * k * (1 + 0.45 * L2) - u[1]); u[2] += g * (v[2] * k * n + 0.3 * abs(v[0]) * L3 * k - u[2]); r += s * dt * m * k * (1 + 0.6 * L2).clamp(0, 3)
    return u, r
def look(r):
    """What a lens sees of it, under each of six lamps. The light is followed straight through the cloud, and its scattering counted three times over, each softer."""
    W, Hp = a.px, a.px // K['aspect']; dn = math.radians(K['down']); C, S = math.cos(dn), math.sin(dn); m = max(96, a.n * 3 // 4); w2, h2 = bx / 2, bx / 2 / K['aspect']; cy = by / 2; g = lambda n, e: (torch.arange(n, device=D, dtype=T) + 0.5) / n * 2 * e - e
    zz, yy, xx = torch.meshgrid(g(m, bz * 0.6), -g(Hp, h2), g(W, w2), indexing='ij'); py = yy * C + zz * S * 1.0; pz = zz * C - yy * S; q = torch.stack([xx / w2, (py + (0 if floor else 0)) / (by / 2), pz / (bz / 2)], -1)[None]; e = F.grid_sample(r[None, None], q, mode='bilinear', padding_mode='zeros', align_corners=False)[0, 0]   # z runs towards the lens
    dz, dy, dx = 2 * bz * 0.6 / m, 2 * h2 / Hp, bx / W; tau = K['sigma'] * e; fwd = lambda d, s: torch.cumsum(tau, d) * s - tau * s / 2; rev = lambda d, s: torch.flip(torch.cumsum(torch.flip(tau, [d]), d), [d]) * s - tau * s / 2
    depth = {'right': rev(2, dx), 'left': fwd(2, dx), 'up': fwd(1, dy), 'down': rev(1, dy), 'front': rev(0, dz), 'back': fwd(0, dz)}; view = torch.exp(-depth['front']); own = 1 - torch.exp(-tau * dz); cover = 1 - torch.exp(-tau.sum(0) * dz); out = {}
    for n, t in depth.items(): lit = sum(w * torch.exp(-t * s) for w, s in ((0.5, 1.0), (0.3, 0.4), (0.2, 0.13))); out[n] = (view * own * lit).sum(0) / cover.clamp(min=1e-4)
    return out, cover
u = [torch.zeros(nz, ny, nx, device=D) for _ in range(3)]; r = torch.zeros(nz, ny, nx, device=D); t = 0.0; shots = []; edge = lambda n: torch.minimum(torch.arange(n, device=D, dtype=T), torch.arange(n - 1, -1, -1, device=D, dtype=T)).div(n * 0.07).clamp(0, 1); fade = edge(nx)[None, None] * edge(nz)[:, None, None] * torch.flip(torch.arange(ny, device=D, dtype=T).div(ny * 0.1).clamp(0, 1), [0])[None, :, None]; 
if not floor: fade = fade * torch.arange(ny, device=D, dtype=T).div(ny * 0.1).clamp(0, 1)[None, :, None]
for f in range(FR):
    end = K['secs'] * ((f + 1) / FR) ** 1.35   # quick at first, when it is quick
    while t < end - 1e-6:
        top = max(float(q.abs().max()) for q in u); dt = min(end - t, 2.0 * h / max(top, 0.6), 0.012); u, r = push(u, r, t, dt)
        c = [(q + torch.roll(q, -1, d)) / 2 for q, d in zip(u, (2, 1, 0))]; wx, wy, wz = grad(c[2], 1) - grad(c[1], 0), grad(c[0], 0) - grad(c[2], 2), grad(c[1], 2) - grad(c[0], 1); wl = (wx ** 2 + wy ** 2 + wz ** 2).sqrt(); Nx, Ny, Nz = grad(wl, 2), grad(wl, 1), grad(wl, 0); nl = (Nx ** 2 + Ny ** 2 + Nz ** 2).sqrt() + 1e-3; Nx, Ny, Nz = Nx / nl, Ny / nl, Nz / nl; s = K['curl'] * h * dt * (r > 0.01)
        u[0] += s * (Ny * wz - Nz * wy); u[1] += s * (Nz * wx - Nx * wz) + dt * K['rise'] * r.clamp(0, 2); u[2] += s * (Nx * wy - Ny * wx); u = [q * math.exp(-dt * K['drag']) for q in u]; u = project(u); w = [q.clone() for q in u]; u = [carry(q, w, dt, o) for q, o in zip(u, OFF)]; u = project(u); r = carry(r, u, dt).clamp(min=0) * math.exp(-dt * K['thin']) * (1 - (1 - fade) * min(1, dt * 12)); t += dt
    o, cv = look(r); shots.append(torch.stack([o['right'], o['up'], o['front'], cv, o['left'], o['down'], o['back'], cv], -1).cpu().numpy())
    if f % 8 == 0: print(f, f'{t:.3f}', 'fastest', round(top, 2), 'thickest', round(float(r.max()), 2), 'cover', round(float(cv.max()), 2), flush=True)
S = np.stack(shots); S = np.vstack([np.hstack(S[i * 8:i * 8 + 8]) for i in range(8)]); b = (np.clip(S, 0, 1) * 255 + 0.5).astype(np.uint8); Image.fromarray(b[..., :4]).save(a.out + '-a.png'); Image.fromarray(b[..., 4:]).save(a.out + '-b.png')
lit = S[..., 0] * 0.9 + S[..., 1] * 0.35 + S[..., 6] * 0.25 + 0.05; al = S[..., 3]; Image.fromarray((np.clip(np.stack([lit * al * c + 0.09 * (1 - al) for c in (1, 0.95, 0.88)], -1), 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(a.out + '.jpg', quality=88)
