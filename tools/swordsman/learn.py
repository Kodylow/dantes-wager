"""python3 learn.py <out dir> <clip.npz ...> [--minutes 12 --worlds 4096] : thousands of copies of the figure try to perform the clips at once under gravity, on their own feet, with their own strength, holding a sword that weighs what a sword weighs. What they learn is one policy for all the clips.
Each clip holds q (pictures at 60 a second, 57), from fit.py. The policy says at every picture how far each joint should pull away from where the clip has it; muscles then pull no harder than they can. At the end the policy performs every clip many times over and the best performance is kept: <out dir>/<clip>.npz, q again.
(mujoco-warp 4, torch, one graphics card; `--device cpu --worlds 16 --iters 2` only proves that it runs.)"""
import argparse, os, time, numpy as np, torch, warp as wp, mujoco, mujoco_warp as mjw
from figure import mjcf, JOINTS, BODY, SPRING, bare, D, SWORD, GRIP, TILT
SUB, HZ = 5, 60
a = argparse.ArgumentParser(); a.add_argument('out'); a.add_argument('clips', nargs='+'); a.add_argument('--minutes', type=float, default=12); a.add_argument('--iters', type=int, default=10 ** 9); a.add_argument('--worlds', type=int, default=4096); a.add_argument('--device', default='cuda'); a.add_argument('--hero', type=float, default=1.35, help='how much stronger than a strong man'); a.add_argument('--load', default=''); a.add_argument('--seed', type=int, default=1); a.add_argument('--held', type=float, default=.02, help='an unseen hand helps him to stand at first, and lets go by so much at every round in which few fall; 0 for no hand'); a.add_argument('--kl', type=float, default=.02); a.add_argument('--spread', type=float, default=-.7)
def qmul(a, b): w, x, y, z = a.unbind(-1); W, X, Y, Z = b.unbind(-1); return torch.stack([w * W - x * X - y * Y - z * Z, w * X + x * W + y * Z - z * Y, w * Y - x * Z + y * W + z * X, w * Z + x * Y - y * X + z * W], -1)
def conj(q): return q * q.new_tensor([1., -1, -1, -1])
def rot(q, v): u, w = q[..., 1:], q[..., :1]; t = 2 * torch.linalg.cross(u, v); return v + w * t + torch.linalg.cross(u, t)
def log(q): q = q * torch.where(q[..., :1] < 0, -1., 1.); v = q[..., 1:]; n = v.norm(dim=-1, keepdim=True); return v * torch.where(n < 1e-6, 2 * torch.ones_like(n), 2 * torch.atan2(n, q[..., :1]) / n.clamp(min=1e-6))
def exp(w): n = w.norm(dim=-1, keepdim=True); return torch.cat([torch.cos(n / 2), w * torch.where(n < 1e-6, .5 * torch.ones_like(n), torch.sin(n / 2) / n.clamp(min=1e-6))], -1)
def six(q): return torch.cat([rot(q, q.new_tensor([1., 0, 0]).expand(*q.shape[:-1], 3)), rot(q, q.new_tensor([0., 1, 0]).expand(*q.shape[:-1], 3))], -1)
def heading(q): f = rot(q, q.new_tensor([0., 0, 1]).expand(*q.shape[:-1], 3)); h = torch.atan2(f[..., 0], f[..., 2]) / 2; o = torch.zeros_like(h); return torch.stack([torch.cos(h), o, torch.sin(h), o], -1)
class Book:
    """The clips laid end to end, with everything about each picture worked out beforehand."""
    def __init__(s, files, m, dev):
        s.names, Q, V, X, W, G, S, U, start, size = [os.path.basename(f)[:-4] for f in files], [], [], [], [], [], [], [], [], []; d = mujoco.MjData(m); soles = [m.geom(n).id for n in ('LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase')]; tip, mid, fist = (m.site(n).id for n in ('tip', 'mid', 'fist')); n0 = 0
        for f in files:
            z = np.load(f); q = z['q'].astype(float); n = len(q); v = np.zeros((n, m.nv))
            for i in range(n - 1): mujoco.mj_differentiatePos(m, v[i], 1 / HZ, q[i], q[i + 1])
            v[-1] = v[-2]; from scipy.ndimage import gaussian_filter1d as soft; v = soft(v, 1., axis=0)
            for i in range(n):
                d.qpos[:] = q[i]; mujoco.mj_kinematics(m, d); X.append(d.xpos[1:].copy()); W.append(d.xquat[1:].copy()); S.append(d.site_xpos[[tip, mid, fist]].copy()); G.append([d.geom_xpos[g][1] - np.abs(d.geom_xmat[g].reshape(3, 3)[1]) @ m.geom_size[g] for g in soles])
            Q.append(q); V.append(v); U.append(z['care'] if 'care' in z else np.ones(n)); start.append(n0); size.append(n); n0 += n
        t = lambda x: torch.tensor(np.concatenate(x) if np.ndim(x[0]) and len(x) == len(files) else np.array(x), dtype=torch.float32, device=dev)
        s.q, s.v, s.care = t(Q), t(V), t(U); s.x, s.w, s.site, s.low = [torch.tensor(np.array(y), dtype=torch.float32, device=dev) for y in (X, W, S, G)]; s.start, s.size = torch.tensor(start, device=dev), torch.tensor(size, device=dev); s.down = (s.low < .03).float()
        # How fast the steel goes in the clip: where it is fast it must be right.
        s.vs = torch.zeros_like(s.site)
        for a0, n in zip(start, size): s.vs[a0:a0 + n - 1] = (s.site[a0 + 1:a0 + n] - s.site[a0:a0 + n - 1]) * HZ; s.vs[a0 + n - 1] = s.vs[a0 + n - 2]
class World:
    def __init__(s, o):
        s.o, s.n, s.dev = o, o.worlds, o.device; s.mj = mujoco.MjModel.from_xml_string(mjcf(step=1 / (HZ * SUB))); m = s.mj; s.book = Book(o.clips, m, s.dev); s.m = mjw.put_model(m); s.d = mjw.make_data(m, nworld=s.n, nconmax=24, njmax=170); g = lambda x: wp.to_torch(x)
        s.qpos, s.qvel, s.push, s.xpos, s.xquat, s.sites, s.warm = g(s.d.qpos), g(s.d.qvel), g(s.d.qfrc_applied), g(s.d.xpos), g(s.d.xquat), g(s.d.site_xpos), g(s.d.qacc_warmstart)
        kp, top, s.balls, hq, hv, lo, hi = np.zeros(m.nv), np.zeros(m.nv), [], [], [], [], []
        for j in range(1, m.njnt):
            n = m.joint(j).name; b = 'tilt' if n == 'tilt' else n.split('_')[0]; q, v = m.jnt_qposadr[j], m.jnt_dofadr[j]
            if m.jnt_type[j] == 1: s.balls.append((q, v)); kp[v:v + 3] = SPRING['Arm']; top[v:v + 3] = JOINTS[b][0][3]
            else: hq.append(q); hv.append(v); kp[v] = 35 if n == 'tilt' else SPRING[bare(b)]; top[v] = 16 if n == 'tilt' else next(x[3] for x in JOINTS[b] if x[0] == n.split('_')[1]); lo.append(m.jnt_range[j][0]); hi.append(m.jnt_range[j][1])
        T = lambda x: torch.tensor(np.asarray(x), dtype=torch.float32, device=s.dev); s.kp, s.top, s.kd = T(kp), T(top * o.hero), T(m.dof_damping); s.hq, s.hv = torch.tensor(hq, device=s.dev), torch.tensor(hv, device=s.dev); s.lo, s.hi = T(lo), T(hi); s.nu = m.nv - 6
        s.id = {m.body(i).name: i - 1 for i in range(1, m.nbody)}; key = ['Hips', 'Chest', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand', 'LeftShin', 'RightShin', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase']; s.key = torch.tensor([s.id[k] for k in key], device=s.dev); s.kw = T([1.5, 1, 1, 1, 1, 1, 1, .8, .8, 1, 1, 1.5, 1.5, 1, 1])
        s.site = [m.site(x).id for x in ('tip', 'mid', 'fist')]; s.reach = T([(.10 if abs(x) < 25 else .28) for x in top[6:]]); s.reach[[v - 6 for q, v in s.balls for v in (v, v + 1, v + 2)]] = .45; s.wr = {k: [s.mj.jnt_qposadr[s.mj.joint(k + 'Hand_' + c).id] for c in 'zy'] for k in ('Left', 'Right')}; s.feet = [s.id[k] for k in ('LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase')]
        s.clip = torch.zeros(s.n, dtype=torch.long, device=s.dev); s.t = torch.zeros(s.n, dtype=torch.long, device=s.dev); s.last = torch.zeros(s.n, s.nu, device=s.dev); s.age = torch.zeros(s.n, dtype=torch.long, device=s.dev); s.hand = 0.; s.flat = T([0., 1, 0]); s.weight = torch.ones(len(s.book.names), device=s.dev); s.noise = 1.; s.prev = torch.zeros(s.n, 4, 3, device=s.dev); s.was = torch.zeros(s.n, 3, device=s.dev)
        s.begin(torch.ones(s.n, dtype=torch.bool, device=s.dev)); s.no = s.see().shape[1]
    def at(s, k=0): return s.book.start[s.clip] + torch.minimum(s.t + k, s.book.size[s.clip] - 1)
    def begin(s, who, clip=None, t=None):
        i = who.nonzero()[:, 0]
        if not len(i): return
        s.clip[i] = torch.multinomial(s.weight, len(i), True) if clip is None else clip[i]; s.t[i] = (torch.rand(len(i), device=s.dev) * (s.book.size[s.clip[i]] - 20)).long() if t is None else t; b = s.at()[i]
        q = s.book.q[b].clone(); v = s.book.v[b].clone(); q[:, 7:] += torch.randn_like(q[:, 7:]) * .015 * s.noise; v += torch.randn_like(v) * .08 * s.noise; q[:, 1] += .004
        for x in [3] + [x[0] for x in s.balls]: q[:, x:x + 4] /= q[:, x:x + 4].norm(dim=1, keepdim=True)
        s.qpos[i], s.qvel[i] = q, v; s.push[i] = 0; s.warm[i] = 0; s.last[i] = 0; s.age[i] = 0
        mjw.kinematics(s.m, s.d) if hasattr(mjw, 'kinematics') else mjw.fwd_position(s.m, s.d); s.prev[i] = s.xpos[:, 1:][:, s.feet][i]
    def see(s):
        b = s.at(); h = conj(heading(s.qpos[:, 3:7])); r = s.qpos[:, :3]; X, W = s.xpos[:, 1:], s.xquat[:, 1:]; H = h[:, None]; lay = lambda p: rot(H.expand(-1, p.shape[1], -1), p).flatten(1); o = [r[:, 1:2], six(qmul(h, s.qpos[:, 3:7])), rot(h, s.qvel[:, :3]) * .3, s.qvel[:, 3:6] * .1, s.qvel[:, 6:] * .06, lay(X[:, s.key] - r[:, None]), six(qmul(H.expand(-1, len(s.key), -1), W[:, s.key])).flatten(1), lay(s.sites[:, s.site] - r[:, None]), s.last * .5, (s.t / s.book.size[s.clip])[:, None]]
        for k in (1, 3, 7, 14): c = s.at(k); o += [lay(s.book.x[c][:, s.key] - r[:, None]), lay(s.book.x[c][:, s.key] - X[:, s.key]) * 3, lay(s.book.site[c] - s.sites[:, s.site]) * 2, six(qmul(h, s.book.q[c][:, 3:7]))] + ([six(qmul(H.expand(-1, len(s.key), -1), s.book.w[c][:, s.key])).flatten(1), s.book.v[c][:, 6:] * .06] if k == 1 else [])
        return torch.nan_to_num(torch.cat(o, 1)).clamp(-8, 8)
    def step(s, act):
        """One picture. Gives (what it was worth, who fell, who came to the end)."""
        B = s.book; b = s.at(1); act = act.clamp(-4, 4); pull = act * s.reach; q0 = B.q[b]; vr = B.v[b]; used = 0.
        for _ in range(SUB):
            e = torch.zeros_like(s.qvel); e[:, s.hv] = q0[:, s.hq] + pull[:, s.hv - 6] - s.qpos[:, s.hq]
            for q, v in s.balls: e[:, v:v + 3] = log(qmul(conj(s.qpos[:, q:q + 4]), qmul(q0[:, q:q + 4], exp(pull[:, v - 6:v - 3]))))
            f = torch.maximum(torch.minimum(s.kp * e + s.kd * vr, s.top), -s.top); f[:, :6] = 0
            if s.hand > 0: f[:, :3] = s.hand * (5000 * (q0[:, :3] - s.qpos[:, :3]) + 900 * (vr[:, :3] - s.qvel[:, :3])).clamp(-900, 900); f[:, 3:6] = s.hand * (900 * log(qmul(conj(s.qpos[:, 3:7]), q0[:, 3:7])) + 90 * (vr[:, 3:6] - s.qvel[:, 3:6])).clamp(-250, 250)
            s.push[:] = f; mjw.step(s.m, s.d); used = used + ((f[:, 6:] / s.top[6:].clamp(min=1)) ** 2).mean(1) / SUB
        mjw.kinematics(s.m, s.d) if hasattr(mjw, 'kinematics') else mjw.fwd_position(s.m, s.d); s.t += 1; s.age += 1; b = s.at(); X, W, S = s.xpos[:, 1:], s.xquat[:, 1:], s.sites[:, s.site]; dx = (X[:, s.key] - B.x[b][:, s.key]).pow(2).sum(-1); root = s.qpos[:, :3] - B.q[b][:, :3]
        turn = log(qmul(conj(W[:, s.key]), B.w[b][:, s.key])).pow(2).sum(-1); own = (X[:, s.key] - s.qpos[:, None, :3] - B.x[b][:, s.key] + B.q[b][:, None, :3]).pow(2).sum(-1); ds = (S - B.site[b]).pow(2).sum(-1); care = B.care[b]; vel = (s.qvel[:, 6:] - B.v[b][:, 6:]).pow(2).mean(1)
        foot = X[:, s.feet]; slip = ((foot - s.prev)[..., [0, 2]].norm(dim=-1) * HZ).clamp(max=4) * B.down[b]; s.prev = foot.clone(); bent = sum((s.qpos[:, z] / (62 * D)) ** 2 + (s.qpos[:, y] / (25 * D)) ** 2 for z, y in s.wr.values()); lim = (torch.relu(s.lo + .03 - s.qpos[:, s.hq]) + torch.relu(s.qpos[:, s.hq] - s.hi + .03)).sum(1)
        e = lambda x, k: torch.exp(-x * k); go = (S[:, 0] - s.was) * HZ; s.was = S[:, 0].clone(); n = rot(W[:, s.id['Sword']], s.flat.expand(s.n, 3)); g = go.norm(dim=1); edge = (go * n).sum(1).pow(2) / (g * g + 4) * (g / 15).clamp(max=1) * (s.age > 1)
        r = .22 * e((own * s.kw).mean(1), 60) + .14 * e((turn * s.kw).mean(1), 3.) + .16 * e((dx * s.kw).mean(1), 25) + .10 * e(root.pow(2).sum(1), 25) + .08 * e(vel, .12) + .20 * care * e(ds[:, 0], 14) + .10 * e(ds[:, 2], 60) - .05 * (act - s.last).pow(2).mean(1) - .10 * used - .10 * slip.mean(1) - .08 * edge - .03 * bent.clamp(max=4) - .3 * lim
        far = dx.max(1).values > .55 ** 2; bad = ~torch.isfinite(s.qpos).all(1) | (s.qvel.abs().max(1).values > 120); fell = far | bad | (X[:, s.id['Head'], 1] < .35); end = s.t >= B.size[s.clip] - 2; s.last = act.clone(); return torch.nan_to_num(r).clamp(-1, 2) * ~bad, fell, end & ~fell
class Net(torch.nn.Module):
    def __init__(s, i, u):
        super().__init__(); L = torch.nn.Linear; mk = lambda o: torch.nn.Sequential(L(i, 1024), torch.nn.ELU(), L(1024, 768), torch.nn.ELU(), L(768, 384), torch.nn.ELU(), L(384, o)); s.pi, s.vf = mk(u), mk(1); s.ls = torch.nn.Parameter(torch.full((u,), a.parse_args().spread)); s.register_buffer('m', torch.zeros(i)); s.register_buffer('v', torch.ones(i)); s.register_buffer('c', torch.tensor(1e-4))
        with torch.no_grad(): s.pi[-1].weight *= .01; s.pi[-1].bias *= 0
    def seen(s, x): n = len(x); m, v = x.mean(0), x.var(0); d = m - s.m; t = s.c + n; s.m += d * n / t; s.v[:] = (s.v * s.c + v * n + d * d * s.c * n / t) / t; s.c += n
    def norm(s, x): return ((x - s.m) / (s.v.sqrt() + 1e-3)).clamp(-6, 6)
def main():
    o = a.parse_args(); torch.manual_seed(o.seed); wp.init(); wp.set_device(o.device); os.makedirs(o.out, exist_ok=True); w = World(o); net = Net(w.no, w.nu).to(o.device); T, n = 20, w.n; print('sees', w.no, 'moves', w.nu, 'clips', len(w.book.names), flush=True)
    if o.load: net.load_state_dict(torch.load(o.load, map_location=o.device))
    w.hand = float(o.held > 0 and not o.load); opt = torch.optim.Adam([dict(params=[*net.pi.parameters(), net.ls]), dict(params=net.vf.parameters(), lr=8e-4)], lr=3e-4); lr = 3e-4; t0 = time.time(); it = 0; x = w.see(); fails = torch.ones(len(w.book.names), device=o.device)
    while it < o.iters and time.time() - t0 < o.minutes * 60:
        X, A, P, R, V, E, F = [], [], [], [], [], [], []
        with torch.no_grad():
            if it < 400: net.seen(x)
            for _ in range(T):
                z = net.norm(x); mu = net.pi(z); act = mu + torch.randn_like(mu) * net.ls.exp(); r, fell, end = w.step(act); X.append(z); A.append(act); P.append((mu, (-.5 * ((act - mu) / net.ls.exp()) ** 2 - net.ls).sum(1))); V.append(net.vf(z)[:, 0]); done = fell | end; cut = end | (w.age > 240); x2 = w.see(); r = r + .99 * net.vf(net.norm(x2))[:, 0] * (cut & ~fell); R.append(r); E.append(done | cut); F.append(fell.float().mean())
                fails.scatter_add_(0, w.clip[fell], torch.ones(int(fell.sum()), device=o.device)); w.begin(done | cut); x = w.see()
            last = net.vf(net.norm(x))[:, 0]; adv = []; g = 0
            for k in reversed(range(T)): nx = last if k == T - 1 else V[k + 1]; live = ~E[k]; dl = R[k] + .99 * nx * live - V[k]; g = dl + .99 * .95 * live * g; adv.append(g)
            adv = torch.stack(adv[::-1]); V_ = torch.stack(V); ret = (adv + V_).flatten(); adv = adv.flatten(); X, A, mu0, lp0 = torch.cat(X), torch.cat(A), torch.cat([p[0] for p in P]), torch.cat([p[1] for p in P]); s0 = net.ls.exp().clone(); adv = (adv - adv.mean()) / (adv.std() + 1e-6)
        kl = 0; N = len(X); mb = max(N // 6, 1)
        for ep in range(4):
            for i in torch.randperm(N, device=o.device).split(mb):
                mu = net.pi(X[i]); sd = net.ls.exp(); lp = (-.5 * ((A[i] - mu) / sd) ** 2 - net.ls).sum(1); q = (lp - lp0[i]).exp(); L = -torch.min(q * adv[i], q.clamp(.8, 1.2) * adv[i]).mean() + (net.vf(X[i])[:, 0] - ret[i]).pow(2).mean() - .0004 * net.ls.sum() + .002 * torch.relu(mu.abs() - 2.5).pow(2).mean(); opt.zero_grad(); L.backward(); torch.nn.utils.clip_grad_norm_(net.pi.parameters(), 1.); torch.nn.utils.clip_grad_norm_(net.vf.parameters(), 5.); opt.step()
                with torch.no_grad(): net.ls.clamp_(-3.2, 0.); kl = float((torch.log(sd / s0) + (s0 ** 2 + (mu - mu0[i]) ** 2) / (2 * sd ** 2) - .5).sum(1).mean())
                lr = max(lr / 1.2, 3e-5) if kl > 2 * o.kl else min(lr * 1.1, 1.2e-3) if kl < .5 * o.kl else lr
                opt.param_groups[0]['lr'] = lr
        falls = float(torch.stack(F).mean()); w.hand = max(0., w.hand - o.held) if falls < .010 else min(1., w.hand + o.held * .5) if falls > .02 and w.hand > 0 else w.hand; w.hand = 0. if w.hand < .01 else w.hand
        if it % 25 == 24: w.weight = (fails / fails.sum()).clamp(min=.3 / len(fails)); fails = fails * .5 + 1
        if it % 25 == 0: print(f'{it} {time.time() - t0:.0f}s worth {torch.stack(R).mean():.3f} falls {100 * torch.stack(F).mean():.2f}% helped {w.hand:.2f} spread {net.ls.exp().mean():.3f} lr {lr:.5f} pictures/s {n * T * (it + 1) / (time.time() - t0):.0f}', flush=True)
        if it % 200 == 199: torch.save(net.state_dict(), o.out + '/policy.pt')
        it += 1
    torch.save(net.state_dict(), o.out + '/policy.pt'); perform(o, w, net)
@torch.no_grad()
def perform(o, w, net):
    """Every clip from its first picture, by many copies that begin a hair apart; the one that did best is kept."""
    w.noise = .5; w.hand = 0.; k = len(w.book.names); clip = torch.arange(w.n, device=w.dev) % k; w.begin(torch.ones(w.n, dtype=torch.bool, device=w.dev), clip, 0); worth = torch.zeros(w.n, device=w.dev); up = torch.ones(w.n, dtype=torch.bool, device=w.dev); Q = [w.qpos.clone()]; long = int(w.book.size.max()) - 2
    for t in range(long):
        r, fell, _ = w.step(net.pi(net.norm(w.see()))); on = t < w.book.size[w.clip] - 2; up &= ~(fell & on); worth += r * on * up; Q.append(w.qpos.clone())
    Q = torch.stack(Q)
    for c, name in enumerate(w.book.names):
        who = (clip == c).nonzero()[:, 0]; n = int(w.book.size[c]) - 2; j = who[(worth[who] + 1000 * up[who]).argmax()]; np.savez(f'{o.out}/{name}.npz', q=Q[:n, j].cpu().numpy(), ref=w.book.q[w.book.start[c]:w.book.start[c] + n].cpu().numpy(), stood=float(up[who].float().mean())); print(name, 'stood', round(float(up[who].float().mean()), 2), 'worth', round(float(worth[j]) / n, 3), flush=True)
main()
