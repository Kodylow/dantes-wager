import type { Element } from '../../sim/combat/elements.ts';
import type { Hand } from '../../sim/combat/grasp.ts';
import type { Sim } from '../../sim/sim.ts';
import type { V3 } from '../../sim/types.ts';
import type { Blades } from './blades.ts';
import type { Cores } from './cores.ts';
import type { Edge } from './path.ts';
import { HUE, MATTER, type RGB, type Spray } from './spray.ts';
import type { Tells } from './tells.ts';

/** Draws the matter itself at the palm. The elements thread may put its own here (`Fx.matter`); what joins it to the body stays ours. */
export type Matter = (at: V3, hand: Hand, dt: number) => void;
const GIVES: Record<Element, number> = { fire: 13, ice: 6, wind: 0, earth: 0, water: 4, light: 17, dark: 0 };
/** An arrow or a foe is no matter: only the pull on it is seen. */
const made = (h: Hand): Element => h.element === 'arrow' || h.element === 'foe' ? 'wind' : h.element, much = (h: Hand) => (h.size - 1) / 2;

/** What joins an element to his body: drawn in from its source, streaming round the forearm, thrown, or laid on the blade. */
export class Holding {
  /** The light it throws, for the one lamp of the fight. */ readonly lamp = { p: { x: 0, y: 0, z: 0 }, c: [1, 1, 1] as RGB, power: 0 };
  matter: Matter; private palm: V3 = { x: 0, y: 0, z: 0 }; private elbow: V3 = { x: 0, y: 0, z: 0 }; private owed = 0; private shed = 0; private was: Hand | null = null; private laid = 0; private last: Element | null = null; private left = 0; private spray: Spray;
  constructor(cores: Cores, spray: Spray) {
    this.spray = spray; this.matter = (at, h) => {
      if (h.element === 'arrow' || h.element === 'foe') return; const grown = h.phase === 'take' ? Math.min(1, h.t / 0.18) : h.phase === 'hold' ? h.carried ? Math.max(0, 1 - this.laid / 0.12) : 1 : this.laid ? 0 : Math.max(0, 1 - h.t / 0.08), shake = Math.max(0, h.heat - 0.7) * 0.05;
      cores.put({ x: at.x + Math.sin(h.t * 61) * shake, y: at.y + 0.05 + Math.sin(h.t * 47) * shake, z: at.z + Math.cos(h.t * 53) * shake }, MATTER[h.element], (0.085 + 0.065 * much(h)) * (0.35 + 0.65 * grown), grown, h.heat);
    };
  }
  /** What his blow carries: what the hand has laid on the blade, or a prayer that still burns there. */
  carried(sim: Sim): Element | null { const h = sim.player.hand; return h?.carried ? made(h) : this.left > 0 ? this.last : sim.arsenal.edge?.element ?? null; }
  update(sim: Sim, dt: number, blades: Blades, edge: Edge | null, mid: V3, tells: Tells, floor: number) {
    const P = sim.player, S = this.spray, R = S.debris.rand, h = P.hand, L = this.lamp, c = this.palm, e = this.elbow; L.power = 0; this.left -= dt;
    if (h) {
      const el = made(h), s = much(h), hot = Math.max(0, (h.heat - 0.65) / 0.35), flick = el === 'fire' ? 0.82 + 0.18 * Math.sin(h.t * 23) * Math.sin(h.t * 37) : 1;
      if (!blades.palm(c, e)) { const n = Math.sin(P.yaw), k = Math.cos(P.yaw); c.x = P.p.x - k * 0.42 - n * 0.4; c.y = P.p.y + 1.15; c.z = P.p.z + n * 0.42 - k * 0.4; e.x = P.p.x - k * 0.34; e.y = P.p.y + 1.15; e.z = P.p.z + n * 0.34; }
      if (this.was !== h) { this.was = h; this.owed = 14; } if (h.carried) this.laid += dt; else if (h.phase === 'take' || h.phase === 'hold') this.laid = 0;
      if (h.phase === 'take') { this.owed += dt * (160 + 90 * s); for (; this.owed >= 1; this.owed--) this.pull(el, h.from, 0.35, 0.13 + R() * 0.09, 1.5); }
      // A foe hangs in the grip: the air between them is drawn tight.
      else if (h.phase === 'hold' && h.element === 'foe') { const o = sim.enemies.find(q => q.id === h.foe); if (o) for (this.owed += dt * 70; this.owed >= 1; this.owed--) this.pull(el, { x: o.p.x, y: o.p.y + 1.1, z: o.p.z }, 0.4, 0.22, 1.6); }
      if (!h.carried && (h.phase === 'hold' || h.phase === 'take')) { this.stream(el, h, hot, dt, floor); L.power = GIVES[el] * (0.55 + 0.45 * s) * flick * (1 + hot * 0.7) * (h.phase === 'take' ? Math.min(1, h.t / 0.18) : 1); }
      if (h.carried && edge) { // From the hand to the point, before the blow can fall.
        const u = Math.min(1, this.laid / 0.14); if (el !== 'wind') tells.gleam(edge, mid, 0.9 + 0.5 * (1 - u), u, false, this.shine(el)); this.shed += dt * (u < 1 ? 420 : 150); for (; this.shed >= 1; this.shed--) this.along(el, edge, Math.max(0, u - 0.4), u, 1, 1.2 + s * 0.5, floor); this.last = el; this.left = 0.16; L.power = GIVES[el] * (0.7 + 0.5 * s);
        const k = 0.7; L.p.x = edge[0] + (edge[3] - edge[0]) * k; L.p.y = edge[1] + (edge[4] - edge[1]) * k; L.p.z = edge[2] + (edge[5] - edge[2]) * k;
      } else { L.p.x = c.x; L.p.y = c.y + 0.12; L.p.z = c.z; }
      this.matter(c, h, dt); L.c = HUE[el];
    } else { this.was = null; this.laid = 0; }
    const on = h ? null : this.carried(sim); if (on && on !== 'wind' && edge && this.left <= 0) { tells.gleam(edge, mid, 0.5, 1, false, this.shine(on)); this.shed += dt * (P.act ? 90 : 16); for (; this.shed >= 1; this.shed--) this.along(on, edge, 0.35, 1, 1, 1, floor); if (GIVES[on]) { L.power = GIVES[on] * 0.4; L.p.x = (edge[0] + edge[3]) / 2; L.p.y = (edge[1] + edge[4]) / 2; L.p.z = (edge[2] + edge[5]) / 2; L.c = HUE[on]; } }
  }
  /** The moment it is let go. */
  cast(sim: Sim, el: Element, size: number, how: 'throw' | 'sweep' | 'set' | 'burst', edge: Edge | null, floor: number): V3 {
    const S = this.spray, R = S.debris.rand, P = sim.player, s = (size - 1) / 2, f = { x: -Math.sin(P.yaw), y: 0.06, z: -Math.cos(P.yaw) }, c = how === 'sweep' && edge ? { x: edge[3], y: edge[4], z: edge[5] } : { ...this.palm };
    if (how === 'burst') { for (let i = 0; i < 40 + 20 * s; i++) { const a = R() * 6.283, v = 2 + R() * 6; S.mote(el, c.x, c.y, c.z, Math.cos(a) * v, (R() - 0.25) * 5, Math.sin(a) * v, 0.45, 1.9, floor); } S.flare(c, 1.4 + s, 0.14, HUE[el], 1.5); return c; }
    if (how === 'set') { for (let i = 0; i < 22 + 10 * s; i++) { const w = (R() - 0.5) * 2.2, v = 3 + R() * 3; S.mote(el, c.x, c.y, c.z, f.x * v - f.z * w * 2, -2.5 - R() * 2, f.z * v + f.x * w * 2, 0.34, 1.6, floor); } return c; }
    for (let i = 0; i < 24 + 14 * s; i++) { const v = 3 + R() * 10, w = how === 'sweep' ? 5 : 2.2; S.mote(el, c.x, c.y, c.z, f.x * v + (R() - 0.5) * w, f.y * v + (R() - 0.35) * 2.4, f.z * v + (R() - 0.5) * w, 0.3, 1.6, floor); } if (how === 'throw' && el !== 'earth' && el !== 'dark') S.slash(c, f, 1 + s * 0.6, 0.05, 0.08, HUE[el], 0.8); return c;
  }
  /** Drawn to the palm, along a bent path, to arrive in `T` seconds. */
  private pull(el: Element, o: V3, wide: number, T: number, k: number) { const R = this.spray.debris.rand, c = this.palm, x = o.x + (R() - 0.5) * wide * 2, y = o.y + (R() - 0.3) * wide, z = o.z + (R() - 0.5) * wide * 2; this.spray.mote(el, x, y, z, (c.x - x) / T, (c.y - y) / T + 0.8, (c.z - z) / T, T, k); }
  private shine(el: Element): RGB { return el === 'dark' ? [0.35, 0.28, 0.6] : HUE[el]; }
  private along(el: Element, e: Edge, a: number, b: number, n: number, k: number, floor: number) { const R = this.spray.debris.rand; for (let i = 0; i < n; i++) { const u = a + (b - a) * R(); this.spray.mote(el, e[0] + (e[3] - e[0]) * u, e[1] + (e[4] - e[1]) * u, e[2] + (e[5] - e[2]) * u, (R() - 0.5) * 0.7, (R() - 0.4) * 0.7, (R() - 0.5) * 0.7, 0.36, k, floor); } }
  /** Grains that run round the arm, from the palm to the elbow. As it grows too hot they go further, and faster, and up over him. */
  private stream(el: Element, h: Hand, hot: number, dt: number, floor: number) {
    const c = this.palm, e = this.elbow, S = this.spray, R = S.debris.rand; let ax = e.x - c.x, ay = e.y - c.y, az = e.z - c.z; const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; let ux = -az, uz = ax; const m = Math.hypot(ux, uz) || 1; ux /= m; uz /= m; const vx = ay * uz, vy = az * ux - ax * uz, vz = -ay * ux;
    this.shed += dt * (34 + 30 * much(h) + 90 * hot); for (; this.shed >= 1; this.shed--) { const u = R() * l * (0.85 + hot * 0.7), a = h.t * 9 + R() * 2.4 + u * 12, r = 0.075 + R() * 0.03, cs = Math.cos(a), sn = Math.sin(a), x = ux * cs + vx * sn, y = vy * sn, z = uz * cs + vz * sn, tx = -ux * sn + vx * cs, ty = vy * cs, tz = -uz * sn + vz * cs, w = 0.9 + hot * 0.8, b = 0.5 + hot * 1.6; S.mote(el, c.x + ax * u + x * r, c.y + ay * u + y * r, c.z + az * u + z * r, tx * w + ax * b, ty * w + ay * b, tz * w + az * b, 0.2 + hot * 0.12, 0.8 + hot * 0.5, floor); }
    if (hot > 0.3 && R() < dt * 24 * hot) S.puff({ x: e.x, y: e.y + 0.05, z: e.z }, { x: 0, y: 1, z: 0 }, 1, 1, 0.4, 0.2, 0.6, 0.3 * hot, floor, [0.05, 0.045, 0.045], 0.05);
  }
}
