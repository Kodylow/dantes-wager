import type { Element } from '../../sim/combat/elements.ts';
import type { Sim } from '../../sim/sim.ts';
import type { V3 } from '../../sim/types.ts';
import type { Blades } from './blades.ts';
import type { Cores } from './cores.ts';
import type { Edge } from './path.ts';
import { HUE, MATTER, type RGB, type Spray } from './spray.ts';
import type { Tells } from './tells.ts';

/** `sim.player.hand`: what Dante holds of the world in his free hand. `size` and `heat` 0 to 1; at heat 1 it turns on him. `t`: seconds into the phase. `from`: where it was taken, if the sim says. */
export interface Hand { element: Element; size: number; heat: number; t: number; phase: 'take' | 'hold' | 'throw' | 'set'; from?: V3 }
/** Draws the matter itself at the palm. The elements thread may put its own here (`Fx.matter`); what joins it to the body stays ours. */
export type Matter = (at: V3, hand: Hand, dt: number) => void;
/** What the sim says he holds, whether or not this build of it can say so. */
export const holding = (sim: Sim): Hand | null => (sim.player as unknown as { hand?: Hand | null }).hand ?? null;
const GIVES: Record<Element, number> = { fire: 13, ice: 6, wind: 0, earth: 0, water: 4, light: 17, dark: 0 }; /** Seconds the blade is thought to carry what was set on it, where the sim does not say. */ const KEEPS = 8;

/** What joins an element to his body: drawn in from its source, streaming round the forearm, thrown, or laid on the blade. */
export class Holding {
  /** The light it throws, for the one lamp of the fight. */ readonly lamp = { p: { x: 0, y: 0, z: 0 }, c: [1, 1, 1] as RGB, power: 0 };
  matter: Matter; private palm: V3 = { x: 0, y: 0, z: 0 }; private elbow: V3 = { x: 0, y: 0, z: 0 }; private owed = 0; private shed = 0; private phase = ''; private set: Element | null = null; private left = 0; private spray: Spray;
  constructor(cores: Cores, spray: Spray) { this.spray = spray; this.matter = (at, h) => { const grown = h.phase === 'take' ? Math.min(1, h.t / 0.3) : h.phase === 'set' || h.phase === 'throw' ? Math.max(0, 1 - h.t / 0.12) : 1, shake = Math.max(0, h.heat - 0.7) * 0.05; cores.put({ x: at.x + Math.sin(h.t * 61) * shake, y: at.y + 0.05 + Math.sin(h.t * 47) * shake, z: at.z + Math.cos(h.t * 53) * shake }, MATTER[h.element], (0.1 + 0.13 * h.size) * (0.35 + 0.65 * grown), grown, h.heat); }; }
  /** What his next blow carries: the sim's word if it has one, else what was last seen set. */
  carried(sim: Sim): Element | null { return (sim as unknown as { arsenal?: { edge?: { element: Element } | null } }).arsenal?.edge?.element ?? this.set; }
  update(sim: Sim, dt: number, blades: Blades, edge: Edge | null, mid: V3, tells: Tells, floor: number) {
    const P = sim.player, S = this.spray, R = S.debris.rand, h = holding(sim), L = this.lamp; L.power = 0; if (this.left > 0 && (this.left -= dt) <= 0) this.set = null;
    if (h) {
      const c = this.palm, e = this.elbow, el = h.element; if (!blades.palm(c, e)) { const s = Math.sin(P.yaw), k = Math.cos(P.yaw); c.x = P.p.x - k * 0.42 - s * 0.4; c.y = P.p.y + 1.15; c.z = P.p.z + s * 0.42 - k * 0.4; e.x = P.p.x - k * 0.34; e.y = P.p.y + 1.15; e.z = P.p.z + s * 0.34; }
      const fresh = this.phase !== h.phase; this.phase = h.phase; const hot = Math.max(0, (h.heat - 0.65) / 0.35), flick = el === 'fire' ? 0.82 + 0.18 * Math.sin(h.t * 23) * Math.sin(h.t * 37) : 1;
      if (h.phase === 'take') { this.owed += dt * (60 + 60 * h.size); const o = h.from ?? this.source(sim, el); for (; this.owed >= 1; this.owed--) { const x = o.x + (R() - 0.5) * 0.5, y = o.y + (R() - 0.5) * 0.3, z = o.z + (R() - 0.5) * 0.5, T = 0.24 + R() * 0.12, a = R() * 6.283, w = 1.1; S.mote(el, x, y, z, (c.x - x) / T + Math.cos(a) * w, (c.y - y) / T + 1.2 + w * Math.sin(a), (c.z - z) / T - Math.sin(a) * w, T, 1.5); } }
      if (h.phase === 'hold' || h.phase === 'take') { this.stream(el, h, hot, dt, floor); L.power = GIVES[el] * (0.5 + 0.5 * h.size) * flick * (1 + hot * 0.7) * (h.phase === 'take' ? Math.min(1, h.t / 0.3) : 1); }
      if (fresh && h.phase === 'throw') { const f = { x: -Math.sin(P.yaw), y: 0.08, z: -Math.cos(P.yaw) }; for (let i = 0; i < 26; i++) { const v = 3 + R() * 9; S.mote(el, c.x, c.y, c.z, f.x * v + (R() - 0.5) * 2.4, f.y * v + (R() - 0.3) * 2.4, f.z * v + (R() - 0.5) * 2.4, 0.3, 1.5, floor); } S.slash(c, f, 0.9 + h.size * 0.6, 0.06, 0.09, HUE[el], 1.1); }
      if (h.phase === 'set' && edge) { // From the hand to the point, in a quarter of a second.
        const u = Math.min(1, h.t / 0.25); if (fresh) { this.set = el; this.left = KEEPS; } tells.gleam(edge, mid, 1.3, u, false, this.shine(el)); this.along(el, edge, Math.max(0, u - 0.15), u, u < 1 ? 5 : 1, 1.4, floor); L.power = GIVES[el] * 1.2;
      }
      this.matter(c, h, dt); L.p.x = c.x; L.p.y = c.y + 0.12; L.p.z = c.z; L.c = HUE[el];
    } else this.phase = '';
    const on = this.carried(sim); if (on && edge && h?.phase !== 'set') {
      tells.gleam(edge, mid, 0.5, 1, false, this.shine(on)); this.shed += dt * (P.act ? 90 : 16); for (; this.shed >= 1; this.shed--) this.along(on, edge, 0.35, 1, 1, 1, floor);
      if (!L.power && GIVES[on]) { L.power = GIVES[on] * 0.4; L.p.x = (edge[0] + edge[3]) / 2; L.p.y = (edge[1] + edge[4]) / 2; L.p.z = (edge[2] + edge[5]) / 2; L.c = HUE[on]; }
    }
  }
  private shine(el: Element): RGB { return el === 'dark' ? [0.35, 0.28, 0.6] : HUE[el]; }
  private along(el: Element, e: Edge, a: number, b: number, n: number, k: number, floor: number) { const R = this.spray.debris.rand; for (let i = 0; i < n; i++) { const u = a + (b - a) * R(); this.spray.mote(el, e[0] + (e[3] - e[0]) * u, e[1] + (e[4] - e[1]) * u, e[2] + (e[5] - e[2]) * u, (R() - 0.5) * 0.7, (R() - 0.4) * 0.7, (R() - 0.5) * 0.7, 0.36, k, floor); } }
  /** Grains that run round the arm, from the palm to the elbow. As it grows too hot they go further, and faster, and up over him. */
  private stream(el: Element, h: Hand, hot: number, dt: number, floor: number) {
    const c = this.palm, e = this.elbow, S = this.spray, R = S.debris.rand; let ax = e.x - c.x, ay = e.y - c.y, az = e.z - c.z; const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; let ux = -az, uz = ax; const m = Math.hypot(ux, uz) || 1; ux /= m; uz /= m; const vx = ay * uz, vy = az * ux - ax * uz, vz = -ay * ux;
    this.shed += dt * (34 + 30 * h.size + 90 * hot); for (; this.shed >= 1; this.shed--) { const u = R() * l * (0.85 + hot * 0.7), a = h.t * 9 + R() * 2.4 + u * 12, r = 0.075 + R() * 0.03, cs = Math.cos(a), sn = Math.sin(a), x = ux * cs + vx * sn, y = vy * sn, z = uz * cs + vz * sn, tx = -ux * sn + vx * cs, ty = vy * cs, tz = -uz * sn + vz * cs, w = 0.9 + hot * 0.8, b = 0.5 + hot * 1.6; S.mote(el, c.x + ax * u + x * r, c.y + ay * u + y * r, c.z + az * u + z * r, tx * w + ax * b, ty * w + ay * b, tz * w + az * b, 0.2 + hot * 0.12, 0.8 + hot * 0.5, floor); }
    if (hot > 0.3 && R() < dt * 24 * hot) S.puff({ x: e.x, y: e.y + 0.05, z: e.z }, { x: 0, y: 1, z: 0 }, 1, 1, 0.4, 0.2, 0.6, 0.3 * hot, floor, [0.05, 0.045, 0.045], 0.05);
  }
  /** Where it seems to come from when nobody has said: the ground before him, the sky, the nearest of them. */
  private source(sim: Sim, el: Element): V3 {
    const P = sim.player, x = P.p.x - Math.sin(P.yaw) * 1.7, z = P.p.z - Math.cos(P.yaw) * 1.7; if (el === 'light') return { x: P.p.x, y: P.p.y + 3.6, z: P.p.z }; if (el === 'wind') return { x: P.p.x + Math.sin(P.yaw) * 1.6, y: P.p.y + 1.4, z: P.p.z + Math.cos(P.yaw) * 1.6 };
    if (el === 'dark') { let b: V3 | null = null, d = 7; for (const e of sim.enemies) { const q = Math.hypot(e.p.x - P.p.x, e.p.z - P.p.z); if (e.state !== 'dead' && e.state !== 'dormant' && q < d) { d = q; b = e.p; } } if (b) return { x: b.x, y: b.y + 1.2, z: b.z }; } return { x, y: P.p.y + 0.1, z };
  }
}
