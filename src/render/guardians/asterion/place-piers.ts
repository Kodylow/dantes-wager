import { Group, Vector4, type Mesh } from 'three/webgpu';
import type { Asterion } from '../../../sim/guardians/asterion.ts';
import { rng } from '../../../sim/math.ts';
import { A, PIERS } from '../../../sim/guardians/asterion/plan.ts';
import { EARTH, GYPSUM, horns, labrys, Marks, Mason, now, put, RED, rock, stone, T, turn, V, WOOD, type Q } from './place-stuff.ts';
import { grain } from './thin.ts';
import type { V3 } from '../../../sim/types.ts';
const { attribute, exp, max, select, sin, smoothstep, uniform, uniformArray, vec3 } = T;

/** The piers of the double axe: "pillar crypts" of Knossos stood on end. Each block holds a mason's axe, and on each side hangs one of bronze as wide as a man is tall. They crack round the horn, and stay up until the mountain goes. */
export class Piers {
  root = new Group(); private s = PIERS.map(() => new Vector4()); private k = PIERS.map(() => new Vector4(0, 1, 0, 0)); private was = PIERS.map(() => 0); private fell = uniform(-1) as Q; private mesh: Mesh;
  constructor() {
    const M = new Mason(88), own = new Marks(3), H = A.pier.half, T0 = A.pier.tall; PIERS.forEach((p, n) => {
      const r = rng(50 + n), done = (kind: number) => { M.end(r()); own.to(M, p.p.x, p.p.z, n + kind * 0.25); };
      M.box(-H - 0.16, H + 0.16, -0.4, 0.34, -H - 0.16, H + 0.16, { mat: GYPSUM, side: GYPSUM, bevel: 0.09, worn: 0.05, step: 0.7 }); done(0);
      let y = 0.34, j = 0; while (y < T0 - 1.1) { const h = Math.min(0.94 + r() * 0.25, T0 - 1 - y), split = (r() - 0.5) * 0.7, w = H - 0.02 + r() * 0.05, two = j % 2 === 0; for (const s of [-1, 1]) { const a = s < 0 ? -w : split + 0.008, b = s < 0 ? split - 0.008 : w; if (two) M.box(a, b, y + 0.006, y + h, -w, w, { mat: GYPSUM, side: GYPSUM, bevel: 0.03, worn: 0.03, step: 0.4 }); else M.box(-w, w, y + 0.006, y + h, a, b, { mat: GYPSUM, side: GYPSUM, bevel: 0.03, worn: 0.03, step: 0.4 }); done(0); } y += h; j++; }
      M.box(-H - 0.08, H + 0.08, y, y + 0.3, -H - 0.08, H + 0.08, { mat: WOOD, side: WOOD, bevel: 0.04, step: 1 }); M.box(-H - 0.2, H + 0.2, y + 0.3, T0, -H - 0.2, H + 0.2, { mat: RED, side: RED, bevel: 0.06, worn: 0.04, step: 1 }); done(0); horns(M, 0, T0 - 0.02, 0, 1.9, 0.6); done(0);
      for (let q = 0; q < 4; q++) M.yawed(q * Math.PI / 2, 0, 0, () => labrys(M, 0, 5.5, H + 0.03, 1.72, 0.12)); done(0);
      for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + r(), d = H * 1.35 + r() * 0.4, s = 0.2 + r() * 0.3; rock(M, i * 5 + n, 1, V(Math.sin(a) * d, s * 0.1, Math.cos(a) * d), V(s, s * 0.7, s), i % 3 ? 0 : EARTH); } done(1);
    });
    const S = uniformArray(this.s, 'vec4') as Q, K = uniformArray(this.k, 'vec4') as Q, g = M.geometry(); own.on(g, 'iO');
    const mat = stone(() => {
      const o = attribute('iO', 'vec3'), pc = attribute('aPc', 'vec4'), pos = attribute('position', 'vec3'), n = o.z.floor(), foot = o.z.fract().greaterThan(0.1), i = n.toInt(), s = S.element(i).toVar(), k = K.element(i).toVar(), c = pc.xyz.toVar(), d0 = pos.sub(pc.xyz);
      // The blocks about the horn are driven in and turned; the rest lean from them.
      const from = vec3(k.x, 0, k.y), hit = from.mul(0.95).add(vec3(0, 3.5, 0)), near = exp(T.length(c.sub(hit)).mul(-0.75)).mul(s.y).toVar(), sd = pc.w, a = near.mul(sd.sub(0.5)).mul(0.22), up = vec3(0, 1, 0), lean = vec3(k.y, 0, k.x.negate()), tilt = smoothstep(2.4, 9, c.y).mul(s.y).mul(0.045), ax = turn(up, lean, 0.4);
      const shake = sin(now.mul(67).add(c.y.mul(5))).mul(s.z).mul(0.05), fall = max(0, this.fell.sub(n.mul(0.22)).sub(0.15)), way = vec3(1, 0, 0), th = fall.mul(fall).mul(0.9).min(1.62).negate(), R = (v: Q) => turn(turn(turn(v, ax, a), lean, tilt), way, th), base = vec3(0, 0.3, 0), q = turn(turn(c.sub(from.mul(near.mul(0.16))).sub(base), lean, tilt), way, th).add(base).add(R(d0)).add(vec3(shake, 0, shake.mul(0.7)));
      const lift = s.x.sub(1).mul(11.5), on = s.x.greaterThan(0); return { pos: select(on, q.add(vec3(o.x, select(foot, s.x.sub(1).mul(0.6), lift), o.y)), vec3(0, -60, 0)), X: R(vec3(1, 0, 0)), Y: R(up), P: pos, seed: sd, crack: exp(T.length(pos.sub(hit)).mul(-0.42)).mul(s.y).mul(1.5).clamp(0, 1), dirt: smoothstep(1, 0, pos.y).mul(0.35).add(0.06) };
    }, { name: 'piers' });
    // Too thick to have a hole put through it: all of one that stands before Dante or the bull goes faint, but for its foot.
    { const o = attribute('iO', 'vec3'), faint = T.varying(select(attribute('position', 'vec3').y.lessThan(0.5).or(o.z.fract().greaterThan(0.1)), 0, K.element(o.z.floor().toInt()).z)) as Q; mat.maskNode = faint.mul(0.72).oneMinus().greaterThan(grain()); }
    this.root.add(this.mesh = put(g, mat));
  }
  update(g: Asterion, dt: number, me: V3) {
    this.fell.value = g.phase === 'slide' ? g.pt : g.phase === 'won' ? 99 : -1;
    this.root.visible = this.fell.value < 9; this.mesh.castShadow = !g.gate; PIERS.forEach((p, i) => { const q = g.piers.get(p.id)!, s = this.s[i], c = Math.min(1, q.cracks / 3); if (q.cracks > this.was[i]) { const x = g.p.x - p.p.x, z = g.p.z - p.p.z, l = Math.hypot(x, z) || 1; this.k[i].set(x / l, z / l, this.k[i].z, 0); s.z = 1; } this.k[i].z += (before(g, me, p.p) - this.k[i].z) * Math.min(1, dt * 9); this.was[i] = q.cracks; s.x = q.up <= 0 ? 0 : Math.max(0.001, q.up); s.y += (c - s.y) * Math.min(1, dt * 30); s.z = Math.max(0, s.z - dt * 2.2); });
  }
}
/** 0 to 1: how far a pier at `p` stands before Dante or the bull, from where the lens is. */
function before(g: Asterion, me: V3, p: V3) {
  const s = g.camera?.shot; if (!s) return 0; const e = g.mine(s.eye); let k = 0;
  for (const q of g.heard.hidden && Math.hypot(me.x - g.p.x, me.z - g.p.z) > 7 ? [me] : [me, g.p, g.head]) { const l = Math.hypot(e.x - q.x, e.z - q.z) || 1, x = q.x + (e.x - q.x) / l, z = q.z + (e.z - q.z) / l, a = e.x - x, b = e.z - z, u = Math.min(1, Math.max(0, ((p.x - x) * a + (p.z - z) * b) / (a * a + b * b || 1))), d = Math.min(1, Math.max(0, (1.8 - Math.hypot(x + a * u - p.x, z + b * u - p.z)) / 0.4)); k = Math.max(k, d * d * (3 - 2 * d)); } return k;
}
