import { Color, Group, type Material, type Mesh, PointLight } from 'three/webgpu';
import type { Sim } from '../../../sim/sim.ts';
import type { V3 } from '../../../sim/types.ts';
import type { GuardianEvent } from '../../../sim/guardians/types.ts';
import { K, RIDES, type Nimrod } from '../../../sim/guardians/nimrod.ts';
import { elbowOf, N, RAMP, shoulderOf, side, STRIDE, wristOf, WOUNDS, type Wound } from '../../../sim/guardians/nimrod/plan.ts';
import { clamp, lerp } from '../../../sim/math.ts';
import type { NimrodPart } from '../nimrod.ts';
import { SADDLE } from '../../body/ridecuts.ts';
import { QUAKE } from '../../camera.ts';
import { Shock } from '../../fight/shock.ts';
import { Tells } from '../../fight/tells.ts';
import { Env } from '../../fx/env.ts';
import { KIND, Particles } from '../../fx/particles.ts';
import { Blood, Gale, Mist } from './storm-air.ts';
import { Jets, Marks, MARK } from './storm-ground.ts';

type RGB = readonly [number, number, number];
const FIRE: RGB = [2.8, 0.95, 0.22], COAL: RGB = [2.6, 0.7, 0.14], PITCH: RGB = [0.012, 0.009, 0.008], GORE: RGB = [0.16, 0.006, 0.006], BRICK: RGB = [0.13, 0.062, 0.038], CLAY: RGB = [0.3, 0.24, 0.2];
const SCARS = 8, SCAR = 2.6, TAU = Math.PI * 2, smooth = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/** Everything about him that is not flesh or stone: the mist, his breath, his weight on the ground, the fire in him, and the blood he brings down out of heaven.
 *  Reads the sim and never writes to it. Ten draws at most, and three lights. `root` is his frame; `free` inside it is the world's, for whatever is placed by events. */
class Storm implements NimrodPart {
  readonly root = new Group(); private free = new Group(); private g: Nimrod; private env: Env; private bits: Particles; private mist: Mist; private gale: Gale; private blood: Blood; private marks: Marks; private jets: Jets; private tells: Tells; private shock = new Shock(); private meshes: Mesh[];
  private kiln = new PointLight(0xff7a2a, 0, 70, 2); private flash = new PointLight(0xffa050, 0, 90, 2); private torch = new PointLight(0xff8a3a, 0, 26, 2);
  private dust: RGB; private spark = 0; private warm = 4; private burnt = 0; private phase = ''; private blown = -1; private slam0 = 0; private owed = new Float32Array(16); private clock = 0; private gust = 0; private sheltered = 0;
  private scars = Array.from({ length: SCARS }, () => ({ x: 0, y: 0, z: 0, r: 1, t: 99, s: 0 })); private scar = 0;
  /** Scratch, so that nothing is made while it runs. */ private a: V3 = { x: 0, y: 0, z: 0 }; private b: V3 = { x: 0, y: 0, z: 0 }; private d: V3 = { x: 0, y: 0, z: 0 }; private hero: V3 = { x: 0, y: 0, z: 0 }; private at: V3 = { x: 0, y: 0, z: 0 };
  constructor(g: Nimrod, sim: Sim) {
    this.g = g; const mood = sim.level.mood, E = this.env = new Env(mood), k = new Color(mood.ambient).lerp(new Color(mood.key), 0.3), l = (k.r + k.g + k.b) / 3; this.dust = [(k.r * 0.35 + l * 0.65) * 0.62, (k.g * 0.35 + l * 0.65) * 0.56, (k.b * 0.35 + l * 0.65) * 0.5];
    this.bits = new Particles(E, 3600, 20); this.mist = new Mist(E, g.spec.yaw); this.gale = new Gale(E); this.blood = new Blood(E); this.marks = new Marks(E); this.jets = new Jets(E); this.tells = new Tells(E);
    this.meshes = [this.mist.mesh, this.marks.mesh, this.bits.mesh, this.gale.streaks, this.gale.front, this.blood.mesh, this.jets.mesh, this.tells.mesh, this.shock.mesh]; this.root.add(this.mist.mesh, this.marks.mesh, this.free); this.free.add(...this.meshes.slice(2), this.kiln, this.flash, this.torch);
    // The parent lays this in his frame; `free` takes that off again.
    const { p, yaw } = g.spec; this.free.rotation.y = -yaw; this.free.position.set(-(p.x * Math.cos(yaw) - p.z * Math.sin(yaw)), -p.y, -(p.x * Math.sin(yaw) + p.z * Math.cos(yaw)));
  }

  // --- matter thrown. Nothing here allocates ---
  private bit(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, grow: number, c: RGB, a: number, gravity: number, drag: number, stretch: number, floor = -1e4, delay = 0) { const q = this.bits.p; q.kind = kind; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.life = life; q.size = kind === KIND.chip ? Math.min(size, 0.4) : size; q.grow = grow; q.r = c[0]; q.g = c[1]; q.b = c[2]; q.a = a; q.gravity = gravity; q.drag = drag; q.stretch = stretch; q.floor = floor; q.delay = delay; this.bits.emit(); }
  /** Dust driven out along the ground all round. */
  private ring(p: V3, n: number, r0: number, speed: number, size: number, life: number, a: number, floor: number, c: RGB = this.dust) { const R = this.bits.rand; for (let i = 0; i < n; i++) { const t = (i + R()) / n * TAU, x = Math.cos(t), z = Math.sin(t), v = speed * (0.35 + R() * 0.9); this.bit(KIND.smoke, p.x + x * r0, p.y + 0.3 + R() * 0.5, p.z + z * r0, x * v, 0.6 + R() * v * 0.16, z * v, life * (0.55 + R() * 0.75), size * (0.5 + R() * 0.4), size * (1.8 + R() * 1.7), c, a, 0.25, 2.5, 0.75, floor); } }
  private billow(p: V3, n: number, r: number, up: number, size: number, life: number, a: number, floor = -1e4, c: RGB = this.dust) { const R = this.bits.rand; for (let i = 0; i < n; i++) this.bit(KIND.smoke, p.x + (R() - 0.5) * 2 * r, p.y + R() * r * 0.5, p.z + (R() - 0.5) * 2 * r, (R() - 0.5) * r, up * (0.25 + R()), (R() - 0.5) * r, life * (0.6 + R() * 0.7), size * (0.5 + R() * 0.4), size * (1.8 + R() * 1.4), c, a, 0.1, 1.5, 0.7, floor, R() * 0.12); }
  private grit(p: V3, n: number, speed: number, size: number, floor: number, c: RGB, dx = 0, dy = 1, dz = 0, spread = 1) { const R = this.bits.rand; for (let i = 0; i < n; i++) { const t = R() * TAU, h = R() * spread, v = speed * (0.3 + R() * 0.95), big = size * (0.25 + R() ** 3 * 1.6); this.bit(KIND.chip, p.x + (R() - 0.5), p.y + 0.2, p.z + (R() - 0.5), (dx + Math.cos(t) * h) * v, (dy * (0.4 + R() * 0.8) + 0.1) * v, (dz + Math.sin(t) * h) * v, 1.3 + R() * 1.4, big, big, c, 1, -22, 0.25, 0, floor); } }
  /** Sparks along a direction. */
  private sparks(p: V3, n: number, speed: number, size: number, life: number, dx: number, dy: number, dz: number, spread: number, floor: number, c: RGB = FIRE, a = 2.2) { const R = this.bits.rand; for (let i = 0; i < n; i++) { const t = R() * TAU, h = R() * 2 - 1, w = Math.sqrt(1 - h * h) * spread, v = speed * (0.2 + R() * R() * 1.3); this.bit(KIND.spark, p.x + (R() - 0.5) * 0.4, p.y + R() * 0.3, p.z + (R() - 0.5) * 0.4, (dx + Math.cos(t) * w) * v, (dy + h * spread) * v, (dz + Math.sin(t) * w) * v, life * (0.35 + R() * 1.1), size * (0.6 + R()), size * 0.3, c, a, -13, 0.9, 0.045, floor, R() * 0.05); } }
  /** Embers that rise and take their time. */
  private embers(p: V3, n: number, wide: number, tall: number, up: number, life: number, size = 0.07, c: RGB = COAL) { const R = this.bits.rand; for (let i = 0; i < n; i++) { const t = R() * TAU, w = wide * Math.sqrt(R()); this.bit(KIND.spark, p.x + Math.cos(t) * w, p.y + R() * tall, p.z + Math.sin(t) * w, -Math.sin(t) * 1.4 + (R() - 0.5) * 2, up * (0.3 + R()), Math.cos(t) * 1.4 + (R() - 0.5) * 2, life * (0.5 + R() * 0.8), size * (0.5 + R()), size * 0.3, c, 1.9, 0.5, 0.35, 0.03, -1e4, R() * 0.2); } }
  private flames(p: V3, n: number, r: number, speed: number, size: number, life: number, dx: number, dy: number, dz: number, spread: number) { const R = this.bits.rand; for (let i = 0; i < n; i++) { const v = speed * (0.3 + R() * 0.9); this.bit(KIND.flame, p.x + (R() - 0.5) * r, p.y + (R() - 0.5) * r, p.z + (R() - 0.5) * r, (dx + (R() - 0.5) * 2 * spread) * v, (dy + (R() - 0.5) * 2 * spread) * v, (dz + (R() - 0.5) * 2 * spread) * v, life * (0.5 + R() * 0.8), size * (0.4 + R() * 0.4), size * (1.2 + R() * 1.1), FIRE, 0.85, 3, 2, 0, -1e4, R() * 0.08); } }
  /** Pitch: black, thick, in ropes that fall; what clings to it burns. */
  private pitch(p: V3, n: number, speed: number, dx: number, dy: number, dz: number, spread: number, c: RGB = PITCH) { const R = this.bits.rand; for (let i = 0; i < n; i++) { const v = speed * (0.25 + R()), x = (dx + (R() - 0.5) * 2 * spread) * v, y = (dy + (R() - 0.5) * 2 * spread) * v, z = (dz + (R() - 0.5) * 2 * spread) * v; this.bit(KIND.smoke, p.x + (R() - 0.5) * 0.6, p.y + (R() - 0.5) * 0.4, p.z + (R() - 0.5) * 0.6, x, y, z, 0.7 + R() * 0.8, 0.12 + R() * 0.26, 0.16 + R() * 0.5, c, 0.98, -15, 0.4, 0, -1e4, R() * 0.06); if (i % 2) this.bit(KIND.chip, p.x, p.y, p.z, x * 1.2, y * 1.2 + 1, z * 1.2, 1 + R() * 0.7, 0.09 + R() * 0.16, 0.05, c, 1, -18, 0.2, 0, -1e4, R() * 0.05); } }
  private star(p: V3, size: number, life: number, a: number, c: RGB = FIRE) { this.bit(KIND.flare, p.x, p.y, p.z, 0, 0, 0, life, size * 0.6, size, c, a, 0, 0.01, 0); }
  private quake(k: number, p: V3, y = -1) { const l = Math.hypot(p.x - this.hero.x, p.y - this.hero.y, p.z - this.hero.z), f = 1 / (1 + (l / 26) ** 2); if (k * f > 0.05) QUAKE.kicks.push({ k: k * f, dir: { x: (this.hero.x - p.x) / (l + 1) * 0.7, y, z: (this.hero.z - p.z) / (l + 1) * 0.7 } }); }
  private light(p: V3, power: number, y = 2.5) { if (power < this.spark) return; this.spark = power; this.flash.position.set(p.x, p.y + y, p.z); }
  private mark(p: V3, r: number) { const s = this.scars[this.scar], q = this.g.mine(p); this.scar = (this.scar + 1) % SCARS; s.x = q.x; s.y = q.y; s.z = q.z; s.r = r; s.t = 0; s.s = this.bits.rand(); }
  /** `rate` a second, over frames of any length. */
  private due(i: number, rate: number, dt: number) { const o = this.owed; o[i] = Math.min(24, o[i] + rate * dt); const n = Math.floor(o[i]); o[i] -= n; return n; }

  // --- places on him, in the world. `out` is written and given back ---
  private put(q: V3, out: V3) { const { p, yaw } = this.g.spec, c = Math.cos(yaw), s = Math.sin(yaw), x = q.x, z = q.z; out.x = p.x + x * c + z * s; out.y = p.y + q.y; out.z = p.z - x * s + z * c; return out; }
  private onChest(x: number, y: number, z: number, out: V3) { const c = this.g.frame.chest, C = Math.cos(c.yaw), S = Math.sin(c.yaw); out.x = x * C + z * S + c.x; out.y = y + c.y; out.z = -x * S + z * C + c.z; return this.put(out, out); }
  private wound(w: Wound, out: V3) {
    const F = this.g.frame; switch (w) {
      case 'palmL': return this.put(F.L.p, out); case 'wristL': return this.put(wristOf(F.L), out); case 'wristR': return this.put(wristOf(F.R), out); case 'shoulderL': return this.put(shoulderOf(F, 'L'), out);
      case 'foreL1': case 'foreL2': { const a = wristOf(F.L), b = elbowOf(F, 'L'), k = w === 'foreL1' ? 0.32 : 0.6; out.x = lerp(a.x, b.x, k); out.y = lerp(a.y, b.y, k) + 0.6; out.z = lerp(a.z, b.z, k); return this.put(out, out); }
      case 'breast': return this.onChest(N.strap.over.x, N.strap.over.y, N.strap.over.z, out); case 'throat': return this.onChest(0, 18.5, 6.5, out); case 'jaw': return this.onChest(N.mouth.x, N.mouth.y, N.mouth.z, out);
    }
  }

  // --- the blows as they land ---
  event(e: GuardianEvent) {
    const p = e.p, g = this.g, y = p.y;
    switch (e.what) {
      case 'slam': {
        const r = e.k ?? 4.7, high = y > 5; this.ring(p, 46, r * 0.55, 25, 1.6, 1.5, 0.6, y); this.ring(p, 16, r * 0.3, 11, 2, 1.7, 0.4, y); this.billow(p, 10, r * 0.6, 8, 1.7, 1.6, 0.42, y); this.grit(p, 64, 17, 0.42, y, [this.dust[0] * 0.55, this.dust[1] * 0.5, this.dust[2] * 0.46]); this.sparks(p, 70, 21, 0.085, 0.9, 0, 0.55, 0, 0.85, y); this.embers(p, 22, r, 1, 5, 2.2);
        this.star({ x: p.x, y: y + 1.4, z: p.z }, r * 3, 0.16, 1.5); this.mark(p, r * 1.5); this.light(p, 900, 1.5); this.quake(high ? 1.35 : 1.5, p); this.shock.hit(p, 0.42, 0.2); break;
      }
      case 'shake': this.quake(1.5, this.hero, 1); this.shock.hit(p, 0.25, 0.2); this.billow({ x: p.x, y: y + 2, z: p.z }, 14, 16, 4, 5, 5, 0.6); break;
      case 'rubble': { const r = e.k ?? 2.7; this.ring(p, 22, r * 0.5, 13, 1.1, 1.2, 0.5, y); this.billow(p, 7, r * 0.6, 3, 1.3, 1.3, 0.5, y); this.grit(p, 46, 12, 0.55, y, [this.dust[0] * 0.5, this.dust[1] * 0.4, this.dust[2] * 0.34]); this.sparks(p, 24, 13, 0.06, 0.6, 0, 0.6, 0, 0.8, y); this.mark(p, r); this.quake(0.95, p); break; }
      case 'crack': this.billow(p, 8, 4, 1.6, 1.1, 1.4, 0.5, y); break;
      case 'give': this.ring(p, 20, 4.5, 3, 1.1, 1.6, 0.65, y - 2); this.embers(p, 18, 5, 0.4, 4, 1.8); break;
      case 'flag-falls': this.billow({ x: p.x, y: y - 3, z: p.z }, 22, 4.6, 5, 2.6, 2.8, 0.75); this.grit({ x: p.x, y: y - 1, z: p.z }, 34, 6, 0.7, -1e4, this.dust, 0, 0.5, 0); this.embers({ x: p.x, y: y - 6, z: p.z }, 40, 4.5, 3, 9, 2.4, 0.1); this.light({ x: p.x, y: y - 6, z: p.z }, 2600, 0); this.quake(0.7, p); break;
      case 'flag-closes': this.billow({ x: p.x, y: y + 0.2, z: p.z }, 8, 4.5, 1.4, 1.6, 1.8, 0.45); this.embers(p, 24, 4.6, 1, 5, 2); this.quake(0.35, p); break;
      case 'rise': this.billow(p, 10, 14, 4, 4, 4, 0.5); break;
      case 'roar': { const d = this.fore(); this.blown = 0; this.gale.burst(p, d.x, d.z, g.spec.p.y, 1.2, 1.5); this.gust = 1.9; this.shock.hit(p, 0.6, 0.5); this.quake(1.7, this.hero); this.embers(p, 90, 6, 3, 9, 3, 0.12); this.sparks(p, 70, 30, 0.14, 1.5, d.x, 0.1, d.z, 0.5, -1e4); this.light(p, 3600, 0); break; }
      case 'inhale': this.embers(p, 10, 3, 2, 1, 1); break;
      case 'horn': { const h = this.wind(); this.gale.burst(p, h.x, h.z, e.k ? RAMP[RAMP.length - 1].p.y + g.spec.p.y : g.spec.p.y, 1.25, 1.35); this.shock.hit(p, 0.55, 0.45); this.quake(1.6, this.hero); this.sparks(p, 60, 34, 0.12, 1.3, h.x, -0.2, h.z, 0.45, -1e4); this.light(p, 3200, 0); break; }
      case 'cut': if (g.act?.mark === 'wall') {
        // Brick that burns. Each blow lets out more of what is behind it.
        const k = e.k ?? 0.3, m = g.mine(p), l = Math.hypot(m.x, m.z) || 1, d = this.turned(m.x / l, m.z / l), dx = d.x, dz = d.z; this.a.x = p.x; this.a.y = y + 0.3; this.a.z = p.z; this.grit(this.a, 16 + Math.round(26 * k), 9 + 9 * k, 0.4 + 0.3 * k, y - 1.2, BRICK, dx * 0.5, 0.8, dz * 0.5, 0.9); this.sparks(this.a, 26 + Math.round(50 * k), 12 + 10 * k, 0.06, 0.9, dx * 0.4, 0.6, dz * 0.4, 0.9, y - 1.2); this.flames(this.a, 5 + Math.round(12 * k), 0.8, 6 + 8 * k, 0.5 + 0.7 * k, 0.4, dx * 0.5, 0.7, dz * 0.5, 0.5); this.billow(this.a, 3, 0.8, 2, 0.6, 0.8, 0.4); this.light(p, 500 + 1300 * k, 1); this.quake(0.35 + 0.5 * k, p); break;
      } this.sparks(p, 16, 9, 0.04, 0.6, 0, 0.5, 0, 0.9, y - 1.2); this.pitch(p, 9, 7, 0, 0.7, 0, 0.7); this.flames(p, 3, 0.3, 3, 0.2, 0.25, 0, 1, 0, 0.5); this.torch.position.set(p.x, p.y + 0.4, p.z); this.burnt = Math.max(this.burnt, 0.5); break;
      case 'opened': this.sparks(p, 60, 15, 0.08, 1.1, 0, 0.9, 0, 0.7, 0); this.flames(p, 22, 1.8, 7, 0.6, 0.45, 0, 1, 0, 0.5); this.pitch(p, 26, 11, 0, 0.9, 0, 0.6); this.light(p, 3600); this.quake(0.7, p, 1); break;
      case 'caught': this.quake(0.9, p, 1); this.billow(p, 8, 2, 3, 0.9, 1, 0.5, 0); break;
      case 'loosed': case 'thrown': this.pitch(p, 22, 10, 0, 0.6, 0, 0.8); this.sparks(p, 40, 12, 0.06, 0.8, 0, 0.6, 0, 0.8, 0); this.quake(0.8, p, 1); break;
      case 'crushed': this.quake(1.3, p); this.pitch(p, 20, 8, 0, 0.4, 0, 0.9, GORE); break;
      case 'loose': this.quake(0.8, this.hero, 1); this.ring(p, 20, 1, 14, 1.4, 1, 0.5, -1e4); break;
      case 'shaft': this.ring(p, 26, 1.2, 15, 1.1, 1.3, 0.65, y); this.grit(p, 34, 13, 0.3, y, this.dust); this.sparks(p, 26, 14, 0.07, 0.7, 0, 0.6, 0, 0.8, y); this.pitch({ x: p.x, y: y + 0.6, z: p.z }, 36, 12, 0, 0.55, 0, 0.85, GORE); this.mark(p, 3.6); this.light(p, 1900); this.quake(0.95, p); break;
      case 'shaft-breaks': this.billow({ x: p.x, y: y + 2, z: p.z }, 12, 1.6, 2, 1.1, 1.3, 0.6, y); this.grit({ x: p.x, y: y + 4, z: p.z }, 40, 7, 0.5, y, BRICK); break;
      case 'pierced': this.pitch({ x: p.x, y: y + 1, z: p.z }, 40, 14, 0, 1, 0, 0.5); this.pitch({ x: p.x, y: y + 1, z: p.z }, 24, 12, 0, 1, 0, 0.6, GORE);  this.sparks(p, 60, 18, 0.07, 1.1, 0, 1, 0, 0.7, 0); this.light(p, 1100, 4); this.quake(1.2, p, 1); this.shock.hit(p, 0.4, 0.2); break;
      case 'spout': this.quake(0.9, this.hero); this.light(p, 6000, 0); break;
      case 'punch-tell': this.sparks(p, 20, 6, 0.06, 0.8, 0, 0.3, 0, 1, y - 2); this.quake(0.3, p); break;
      case 'punch': { const m = g.mine(p), l = Math.hypot(m.x, m.z) || 1, d = this.turned(m.x / l, m.z / l); this.a.x = p.x - d.x * 4.4; this.a.y = y; this.a.z = p.z - d.z * 4.4; this.grit(this.a, 90, 22, 0.75, y - 1.7, BRICK, d.x, 0.35, d.z, 0.6); this.flames(this.a, 30, 2.4, 20, 2, 0.6, d.x, 0.15, d.z, 0.35); this.sparks(this.a, 80, 28, 0.1, 1.1, d.x, 0.25, d.z, 0.5, y - 1.7); this.ring(p, 26, 1, 15, 1.6, 1.4, 0.7, y - 1.9); this.light(p, 2166, 0); this.quake(1.35, p, 0.3); this.shock.hit(p, 0.55, 0.22); break; }
      case 'phase-babel': this.quake(1.5, this.hero, 1); break;
      case 'collapse': this.quake(1.1, this.hero); break;
      case 'stone-falls': this.billow({ x: p.x, y: y - 1.5, z: p.z }, 7, 2.6, -1, 1.8, 1.8, 0.65); this.grit({ x: p.x, y: y - 1, z: p.z }, 9, 4, 0.6, -1e4, BRICK, 0, 0.3, 0); this.embers(p, 4, 2.5, 1, 3, 1.6); this.quake(0.32, p); break;
      case 'severed': { this.pitch(p, 60, 15, 0, 0.5, 0, 0.9); this.flames(p, 18, 3, 15, 1.5, 0.7, 0, 0.8, 0, 0.8); this.sparks(p, 130, 27, 0.12, 1.6, 0, 0.6, 0, 0.9, 0); this.embers(p, 40, 4, 3, 8, 2.6, 0.12); this.light(p, 2600, 0); this.star(p, 9, 0.16, 1.2); this.quake(1.5, this.hero); this.shock.hit(p, 0.8, 0.35); break; }
      case 'fist-bursts': {
        const m = g.mine(p), l = Math.hypot(m.x, m.z) || 1, d = this.turned(m.x / l, m.z / l), dx = d.x, dz = d.z; this.grit(p, 130, 24, 0.9, y - 1.8, BRICK, dx * 0.7, 0.6, dz * 0.7, 0.9); this.grit(p, 40, 12, 1.5, y - 1.8, BRICK, dx * 0.4, 0.7, dz * 0.4, 1); this.flames(p, 40, 2.6, 19, 2.2, 0.7, dx * 0.6, 0.4, dz * 0.6, 0.6); this.sparks(p, 130, 30, 0.1, 1.4, dx * 0.5, 0.4, dz * 0.5, 0.9, y - 1.8); this.embers(p, 40, 3, 3, 8, 2.4, 0.12); this.ring(p, 30, 1, 17, 1.6, 1.4, 0.6, y - 1.8); this.star(p, 11, 0.2, 1.6); this.light(p, 6000, 1); this.quake(1.5, p); this.shock.hit(p, 0.65, 0.28); break;
      }
      case 'ripped': this.pitch(p, 60, 17, 0, 0.8, 0, 0.8, GORE); this.pitch(p, 36, 13, 0, 0.9, 0, 0.7); this.grit(p, 46, 15, 0.4, 0, CLAY, 0, 0.9, 0, 0.9); this.sparks(p, 60, 17, 0.08, 1, 0, 0.8, 0, 0.8, 0); this.flames(p, 16, 1.6, 11, 1, 0.6, 0, 1, 0, 0.5); this.ring(p, 22, 1.4, 14, 1.3, 1.2, 0.5, 0); this.light(p, 2600, 2); this.quake(1.25, p, 1); this.shock.hit(p, 0.45, 0.24); break;
      case 'recoil': this.ring(p, 26, 2.4, 13, 1.2, 1, 0.5, 0); this.grit(p, 34, 11, 0.32, 0, CLAY, 0, 0.8, 0, 1); this.pitch(p, 22, 10, 0, 0.8, 0, 0.8); this.sparks(p, 26, 12, 0.06, 0.7, 0, 0.7, 0, 0.8, 0); this.quake(0.8, p, 1); break;
      case 'merlon': { const h = this.wind(), far = e.k ?? 0; this.grit(p, 110, 25, 0.85, y - 2, BRICK, h.x, 0.28, h.z, 0.45); this.grit(p, 26, 15, 1.7, -1e4, BRICK, h.x, 0.35, h.z, 0.4); this.billow(p, 16, 1.8, 3, 1.4, 1.5, 0.6); this.sparks(p, 50, 26, 0.08, 1, h.x, 0.15, h.z, 0.5, y - 2); this.light(p, 1500, 1); this.quake(1.3 + far * 0.3, this.hero, 0.3); this.shock.hit(p, 0.55, 0.26); break; }
      case 'swat-tell': this.quake(0.35, p, 1); break;
      case 'swat': this.grit(p, 40, 15, 0.3, -1e4, CLAY, 0, 0.7, 0, 1); this.pitch(p, 24, 12, 0, 0.6, 0, 0.9); this.sparks(p, 46, 17, 0.07, 0.8, 0, 0.6, 0, 1, -1e4); this.billow(p, 6, 1.4, 2, 0.8, 0.8, 0.5); this.quake(1.6, p, -0.4); this.shock.hit(p, 0.7, 0.25); break;
      case 'swat-miss': {
        // It goes by a hand's breadth over him and takes the skin off his own arm.
        const o = g.ride?.hand === 'L' ? 1 : -1, d = this.turned(o, 0), dx = d.x, dz = d.z; this.a.x = p.x + dx * 1.5; this.a.y = y + 1.4; this.a.z = p.z + dz * 1.5; this.grit(this.a, 44, 17, 0.34, -1e4, CLAY, dx, 0.45, dz, 0.5); this.sparks(this.a, 60, 21, 0.07, 0.8, dx, 0.25, dz, 0.45, -1e4); this.pitch(this.a, 14, 11, dx, 0.4, dz, 0.4);
        const R = this.bits.rand; for (let i = 0; i < 16; i++) this.bit(KIND.smoke, p.x + dx * (R() * 4 - 5), y + 1.3 + R() * 1.6, p.z + dz * (R() * 4 - 5) + (R() - 0.5) * 2, dx * (15 + R() * 12), 0.5 + R(), dz * (15 + R() * 12), 0.5 + R() * 0.4, 0.4 + R() * 0.4, 1.8 + R(), this.dust, 0.3, 0, 1.6, 0.9); this.quake(1.05, p, 0.2); this.shock.hit(this.a, 0.5, 0.2); break;
      }
      case 'flay-heave': case 'strap-heave': case 'ruin-heave': {
        const k = e.k ?? 0.4; if (e.what === 'ruin-heave') { this.grit(p, 12 + Math.round(20 * k), 8, 0.2, -1e4, CLAY, 0, 0.5, 0, 1); this.sparks(p, 14 + Math.round(26 * k), 12 + 7 * k, 0.035, 0.6, 0, 0.3, 0, 1, -1e4); this.quake(0.45 + 0.5 * k, p, 1); break; }
        this.a.x = p.x; this.a.y = y + 0.1; this.a.z = p.z; this.gash(this.a, 0.25 + 0.45 * k); this.grit(this.a, 14 + Math.round(30 * k), 7 + 7 * k, 0.24 + 0.2 * k, -1e4, CLAY, 0, 0.9, 0, 0.8); this.billow(this.a, 2 + Math.round(3 * k), 0.6, 2, 0.4, 0.6, 0.35); break;
      }
      case 'flay-stab': case 'pierce-stab': this.gash(p, 1); break;
      case 'flay-tear': this.gash(p, 0.7); break;
      case 'pierce-through': this.gash(p, 0.8); break;
      case 'pierce-roar': this.quake(1.4, p, 1); this.shock.hit(p, 0.6, 0.4); this.flames(p, 26, 2, 13, 2, 0.9, 0, 1, 0, 0.4); break;
      case 'strap-cut': case 'strap-part': this.gash(p, e.what === 'strap-part' ? 1.2 : 0.6); break;
      case 'strap-parts': this.quake(1, p, -1); this.grit(p, 30, 9, 0.24, -1e4, PITCH, 0, 0.4, 0); break;
      // Its back is broken: fire out of the crack all round him, and the whole crown jumps under Dante.
      case 'pendent-break': {
        this.quake(2.6, this.hero, 0.6); this.shock.hit(p, 0.9, 0.45); const R = this.bits.rand; for (let i = 0; i < 22; i++) { const a = R() * TAU, d = this.turned(Math.sin(a), Math.cos(a)); this.at.x = g.spec.p.x + d.x * 31; this.at.y = g.spec.p.y + 13 + R() * 4; this.at.z = g.spec.p.z + d.z * 31; this.flames(this.at, 5, 2.4, 13, 2.6, 0.9, d.x * 0.8, 0.4, d.z * 0.8, 0.5); this.sparks(this.at, 16, 26, 0.14, 1.7, d.x * 0.7, 0.4, d.z * 0.7, 0.7, -1e4); this.grit(this.at, 9, 17, 1.4, -1e4, BRICK, d.x * 0.7, 0.4, d.z * 0.7, 0.6); }
        this.at.x = g.spec.p.x; this.at.y = g.spec.p.y + 14; this.at.z = g.spec.p.z; this.light(this.at, 26000, 6); break;
      }
      case 'pendent-slide': this.quake(1.2, this.hero, 0.3); this.grit(p, 40, 12, 0.5, -1e4, BRICK, 0, 0.6, 0, 1); break;
      case 'pendent-leap': this.grit(p, 60, 13, 0.7, -1e4, BRICK, 0, -0.1, 0, 0.9); this.billow(p, 12, 1.8, 3, 1.4, 1.2, 0.6); this.quake(1.4, p, -0.4); break;
      case 'pierce-fling': this.quake(1.6, p, 0.6); this.shock.hit(p, 0.6, 0.3); this.sparks(p, 60, 20, 0.08, 1, 0, 0.6, 0, 0.8, -1e4); break;
      case 'pierce-lift': this.quake(1.8, p, 1); this.grit(p, 60, 13, 0.6, -1e4, BRICK, 0, 0.9, 0, 0.8); this.billow(p, 14, 2.6, 4, 1.8, 1.8, 0.6); this.ring(p, 26, 1.6, 12, 1.6, 1.4, 0.6, y - 1.8); break;
      case 'ring': this.sparks(p, 90, 22, 0.06, 1, 0, 0.5, 0, 0.9, -1e4); this.star(p, 5, 0.14, 1.1); break;
      case 'raft': this.quake(2.4, p, -0.6); this.shock.hit(p, 0.7, 0.35); this.grit(p, 130, 20, 0.9, y - 1.4, BRICK, 0, 0.6, 0.2, 1); this.sparks(p, 90, 22, 0.1, 1.3, 0, 0.4, 0, 1, y - 1.4); this.ring(p, 40, 2, 16, 1.8, 1.7, 0.7, y - 1.4); this.billow(p, 18, 3, 4, 1.8, 2.2, 0.6); break;
      case 'slipped': this.gash(p, 0.4); break;
      case 'ruin-turn': this.quake(0.6, p, 1); this.sparks(p, 40, 8, 0.05, 0.8, 0, 0.2, 0, 1, -1e4); break;
    }
  }
  /** Steel into him, and what was behind the clay comes out past it. */
  private gash(p: V3, k: number) { this.a.x = p.x; this.a.y = p.y + 0.1; this.a.z = p.z; this.pitch(this.a, Math.round(26 * k), 10, 0, 0.75, 0, 0.7); this.sparks(this.a, Math.round(60 * k), 15, 0.05, 0.9, 0, 0.8, 0, 0.75, -1e4); this.flames(this.a, Math.round(8 * k), 0.7, 5, 0.32, 0.3, 0, 1, 0, 0.6); this.torch.position.set(p.x, p.y + 0.8, p.z); this.burnt = Math.max(this.burnt, 1.2 * k); this.quake(0.7 * k, p, -1); }
  /** His own directions, in the world. */
  private turned(x: number, z: number) { const c = Math.cos(this.g.spec.yaw), s = Math.sin(this.g.spec.yaw); this.d.x = x * c + z * s; this.d.y = 0; this.d.z = -x * s + z * c; return this.d; }
  private fore() { return this.turned(0, 1); }
  private wind() { if (this.g.phase !== 'horn') return this.fore(); const c = this.g.crown(), l = Math.hypot(c.x, c.z); return this.turned(c.x / l, c.z / l); }

  // --- every frame ---
  update(sim: Sim, dt: number) {
    const g = this.g, P = sim.player.p, E = this.env, F = g.frame, a = g.act, ride = g.ride, base = g.spec.p.y; dt = Math.min(dt, 0.1); this.clock += dt; E.clock.value += dt; E.sim.value = sim.time; E.eye.value.set(P.x, P.y + 1, P.z); this.hero.x = P.x; this.hero.y = P.y + 1; this.hero.z = P.z;
    this.carried(sim); if (g.phase !== this.phase) { if (g.phase === 'sleep') this.blown = -1; this.phase = g.phase; }
    const near = Math.hypot(P.x - g.spec.p.x, P.z - g.spec.p.z) < 140; this.root.visible = near || g.phase !== 'sleep';

    // Mist. Struck off him once; what is left lies in the well.
    if (this.blown >= 0) this.blown += dt; else if (g.phase !== 'sleep' && g.phase !== 'rise') this.blown = 9; const jaw = this.onChest(N.mouth.x, N.mouth.y - 2, N.mouth.z, this.at), H = this.mist.heat.value, q = g.mine(jaw); this.mist.blown.value = Math.min(this.blown, 20);
    const mouth = clamp(F.jaw, 0, 1) * (0.75 + 0.25 * Math.sin(this.clock * 17) * Math.sin(this.clock * 7.3)); H.set(q.x, q.y, q.z, g.phase === 'sleep' ? 0.06 : 0.1 + mouth * 0.5 + this.spark / 12000);

    // His breath.
    this.gust = Math.max(0, this.gust - dt); let blow = this.gust > 0 ? Math.min(1, this.gust * 1.2) : 0, floor = base; const top = RAMP[RAMP.length - 1].p.y + base;
    if (a?.kind === 'gale') blow = a.t < K.gale.breathe ? -0.42 * smooth(a.t / 0.6) : a.t < K.gale.breathe + K.gale.blow ? 1 : 0;
    if (g.phase === 'horn' && !ride) { floor = top; blow = g.hornState === 'breathe' ? -0.42 * smooth(g.hornT / 0.6) : g.hornState === 'blow' ? 1 : 0; }
    if (ride?.id === 'ruin') { floor = ride.step < 3 ? P.y - 3 : base; blow = ride.step === 2 ? -0.35 - 0.75 * clamp(ride.t, 0, 1) : ride.step === 3 && ride.t > 0.36 ? 1.2 * clamp(1.6 - ride.t, 0, 1) : 0; }
    let lee = 0; if (blow > 0.3) { const m = this.onChest(N.mouth.x, N.mouth.y, N.mouth.z, this.a), e = this.b; e.x = P.x; e.y = P.y + 1; e.z = P.z; m.x = lerp(e.x, m.x, 0.25); m.y = lerp(e.y, m.y, 0.25); m.z = lerp(e.z, m.z, 0.25); this.sheltered = sim.world.ray(e, m) < 1 ? 1 : 0; lee = ride ? 0 : this.sheltered ? 2.6 : sim.player.state === 'guard' || sim.player.state === 'parry' ? 1 : 0.45; }
    const w = this.wind(), sx = w.x, sz = w.z; this.gale.update(dt, blow, sx, sz, floor, P, lee); let hum = Math.max(0, blow) * (this.sheltered && !ride ? 0.45 : 0.8);
    if (blow > 0.5) { const n = this.due(0, 46, dt), R = this.bits.rand; for (let i = 0; i < n; i++) { const s = (R() - 0.5) * 34, b = -16 - R() * 10; this.bit(KIND.smoke, P.x + sx * b + sz * s, floor + 0.3 + R() * 1.2, P.z + sz * b - sx * s, sx * (30 + R() * 16), 0.5 + R() * 1.5, sz * (30 + R() * 16), 1 + R() * 0.7, 0.7 + R(), 3 + R() * 2.4, this.dust, 0.4, 0, 0.5, 0.9, floor); } }

    this.warnings(sim, dt); this.burning(sim, dt);
    // Blood keeps falling as long as his arrows stand.
    let wet = 0; if (g.phase === 'heaven') { for (const s of g.shafts) { if (s.down) wet = Math.max(wet, 0.55 + 0.45 * (1 - s.blood)); else if (s.t > s.land - 1.4) { wet = 1; this.falls(s, dt); } } if (!g.shafts.length) wet = 0.12; } this.blood.update(dt, wet, base);

    if (g.tower > 0 && g.phase !== 'won' && !g.ruin && g.topple < 0) {
      // It breaks up out of the well, all the way round him, and Dante is on it.
      if (g.tower < 1) { hum = Math.max(hum, 0.95 - g.tower * 0.4); const n = this.due(1, 120, dt), R = this.bits.rand, h = lerp(-6, N.tower.y1, g.tower); for (let i = 0; i < n; i++) { const t = R() * TAU, r = N.tower.r + (R() - 0.3) * 8, d = this.turned(Math.sin(t), Math.cos(t)), x = g.spec.p.x + d.x * r, z = g.spec.p.z + d.z * r, up = R(); if (i % 3) this.bit(KIND.smoke, x, base + up * h, z, d.x * (3 + R() * 7), 3 + R() * 9, d.z * (3 + R() * 7), 1.6 + R() * 1.6, 1.6 + R() * 1.4, 5 + R() * 4, this.dust, 0.62, -2, 1, 0.6); else this.bit(KIND.chip, x, base + h, z, d.x * (4 + R() * 9), 6 + R() * 12, d.z * (4 + R() * 9), 2.4, 0.3 + R() * 0.8, 0.3, BRICK, 1, -20, 0.1, 0); } }
      else hum = Math.max(hum, 0.16);
    }
    if (g.topple >= 0 && g.topple < 7) hum = Math.max(hum, 0.95 * (1 - g.topple / 9));
    if (g.shake && g.shake.t < 2.6) hum = Math.max(hum, 0.75 * smooth(g.shake.t / 0.3) * (1 - smooth((g.shake.t - 1.8) / 0.8)));
    // The road he slides on is stone, and there is steel on it.
    if (ride?.id === 'pendent') { const n = this.due(3, ride.step === 1 || ride.step === 2 && !ride.go ? 130 : 30, dt); this.a.x = P.x; this.a.y = P.y + 0.15; this.a.z = P.z; if (n) { this.sparks(this.a, n, 11, 0.05, 0.6, Math.sin(sim.player.yaw) * 0.8, 0.5, Math.cos(sim.player.yaw) * 0.8, 0.4, -1e4); if (this.bits.rand() < 0.5) this.billow(this.a, 1, 0.5, 2, 0.8, 0.8, 0.4); } const R = this.bits.rand; for (let i = this.due(2, 26, dt); i > 0; i--) { const a = R() * TAU, q = 5 + R() * 13; this.bit(KIND.chip, P.x + Math.sin(a) * q, P.y + 6 + R() * 9, P.z + Math.cos(a) * q, (R() - 0.5) * 6, -3 - R() * 5, (R() - 0.5) * 6, 2.2, 0.35 + R() * R() * 1.6, 0.4, BRICK, 1, -16, 0.05, 0); } }
    if (ride) { hum = Math.max(hum, ride.id === 'pierce' && ride.step === 4 ? 0.8 : ride.id === 'ruin' ? (ride.step === 2 ? 0.45 + ride.t * 0.3 : ride.step === 3 ? 0.9 : ride.step === 4 ? 0.65 * (1 - ride.t / 3.4) : 0) : 0.2); }
    if (g.phase === 'rise') hum = Math.max(hum, 0.5 * smooth(g.pt / 3) * (1 - smooth((g.pt - 5) / 1)));
    QUAKE.hum = g.won ? 0 : clamp(hum, 0, 1);

    // Three lights: the kiln in him, the blow that has just landed, and the wound under Dante's hands.
    this.spark *= Math.exp(-dt * 7.5); if (this.spark < 5) this.spark = 0; this.flash.intensity = this.spark; this.burnt = Math.max(0, this.burnt - dt * 1.3); const flick = 0.8 + 0.2 * Math.sin(this.clock * 23) * Math.sin(this.clock * 9.1); this.torch.intensity = this.burnt * 90 * flick;
    const lip = this.onChest(N.mouth.x, N.mouth.y - 2, N.mouth.z + 6, this.a); this.kiln.position.set(lip.x, lip.y, lip.z); this.kiln.intensity = g.phase === 'sleep' ? 0 : (150 + mouth * 600 + (a?.kind === 'spout' && a.t > K.spout.aim * 0.4 ? 5200 : 0) + /* eye to eye */ (g.phase === 'horn' && !ride ? 1500 : 0) + (ride?.id === 'ruin' && ride.step >= 2 ? (ride.step === 2 ? 700 : 3200) * (1 - g.ruin * 0.75) : 0)) * flick; if (a?.kind === 'spout') this.kiln.position.set(this.b.x, this.b.y, this.b.z);

    // On the ramp the kiln is far below, and Dante is a dark man on dark brick: its light comes to him through the arches, over his inner shoulder.
    if (g.phase === 'babel' && !ride && g.pt > 1.6) { const P = sim.player.p, m = g.mine(P), l = Math.hypot(m.x, m.z) || 1, d = this.turned(m.x / l, m.z / l), on = smooth((g.pt - 1.6) / 1); this.kiln.position.set(P.x - d.x * 2 - d.z * 0.5, P.y + 2.5, P.z - d.z * 2 + d.x * 0.5); this.kiln.intensity = 85 * on * flick; }

    // And on the crown it is the glow of the open face that he stands against.
    // On the open court he has a light of his own at his shoulder, or his red is black there. It lies on his back, where the picture looks from.
    const last = !!ride && (ride.id === 'pendent' || ride.id === 'strap' || ride.id === 'ruin' || ride.id === 'pierce' && ride.step >= 5) || g.phase === 'babel' || g.phase === 'horn' && !g.won; if (last || (g.phase === 'hunt' || g.phase === 'heaven') && this.burnt < 0.2) { const P = sim.player.p, H = sim.guardians.camera, c = H?.shot?.eye, q = H?.look, /* where the picture is taken from: told outright, or behind him from what he is shown */ x = c ? c.x - P.x : q ? P.x - q.x : 0, z = c ? c.z - P.z : q ? P.z - q.z : 1, l = Math.hypot(x, z) || 1; this.torch.color.setHex(0xffd2b0); this.torch.position.set(P.x + (x * 2.1 - z * 1.1) / l, P.y + 2.7, P.z + (z * 2.1 + x * 1.1) / l); this.torch.intensity = last ? 95 : 70; } else this.torch.color.setHex(0xff8a3a);

    this.shock.update(dt, sim.player.p); this.bits.flush();
    // Drawn once while there is nothing in them, so that no blow has to wait for its shader.
    if (this.warm > 0) { this.warm--; for (const m of this.meshes) m.visible = true; }
  }
  /** For the body: what it is doing on him, and the slope it stands on. */
  private lit = false; private carried(sim: Sim) { SADDLE.now = sim.guardians.carry; { /* The sword goes into its sheath in the swing, and stays there while he carries the ring out, unless he wants it. */ const r = this.g.ride, st = sim.player.state; SADDLE.bare = r?.id === 'ruin' ? r.step > 0 || r.t > 0.42 : this.g.won && this.g.pt < 4 && SADDLE.bare && st !== 'attack' && st !== 'guard' && st !== 'parry' && st !== 'dodge'; } /* A dark man on dark clay: the ice has his edges. */ const cold = this.g.won ? 0 : this.g.ride ? this.g.topple >= 0 ? 1 : 0.6 : 0.9; if (cold || this.lit) SADDLE.rim += (cold - SADDLE.rim) * 0.12; this.lit = SADDLE.rim > 0.01; const R = this.g.ride; SADDLE.step = R?.step ?? 0; SADDLE.n = R && !R.go ? R.n : 0; SADDLE.of = R ? RIDES[R.id][R.step]?.n ?? 1 : 1; const due = sim.time - this.g['ducked']; SADDLE.duck = R && R.swat !== null && due < 0.8 ? due : -1; let k = 0; if (R && (R.id === 'flay' || R.id === 'pierce')) { const F = this.g.frame, w = wristOf(F[R.hand]), e = R.id === 'flay' || R.t < 0.75 ? elbowOf(F, R.hand) : shoulderOf(F, R.hand), f = R.id === 'pierce' && R.t >= 0.75 ? elbowOf(F, R.hand) : w; if (R.id === 'flay' ? R.step < 4 : R.step === 2) k = (e.y - f.y) / Math.max(2, Math.hypot(e.x - f.x, e.z - f.z)); } SADDLE.slope += (k - SADDLE.slope) * 0.2; }
  /** An arrow on its way down, and what comes down with it. */
  private falls(s: { p: V3; t: number; land: number }, dt: number) { const p = this.put(s.p, this.a), h = Math.max(0, s.land - s.t) * 46, n = this.due(2, 70, dt), R = this.bits.rand; for (let i = 0; i < n; i++) this.bit(KIND.smoke, p.x + (R() - 0.5) * 2, p.y + h + R() * 9, p.z + (R() - 0.5) * 2, (R() - 0.5) * 3, -22 - R() * 16, (R() - 0.5) * 3, 0.7 + R() * 0.5, 0.2 + R() * 0.3, 0.8 + R() * 0.6, GORE, 0.85, -12, 0.2, 0.2, p.y); }

  /** What is about to happen, on the ground it will happen to. */
  private warnings(sim: Sim, dt: number) {
    const g = this.g, a = g.act, M = this.marks, T = this.tells, F = g.frame; M.court(id => g.flags.get(id)!.k === 3); M.begin(); T.begin();
    for (const s of this.scars) if (s.t < SCAR) { s.t += dt; M.put(MARK.scar, s.x, s.y, s.z, 0, s.r, s.r, s.t / SCAR, 1, s.s); }
    for (const s of g.shafts) if (!s.down && s.t > s.land - 1.3) M.put(MARK.disc, s.p.x, s.p.y, s.p.z, 0, K.cast.r, K.cast.r, 1 - (s.land - s.t) / 1.3);
    // Stones off the rim: where each will lie, and the grit that comes before it.
    if (g.shake) for (const s of g.shake.stones) if (!s.down) { const u = clamp(g.shake.t / s.land, 0, 1); M.put(MARK.disc, s.p.x, s.p.y, s.p.z, 0, K.shake.r, K.shake.r, u, smooth(u * 4)); const n = this.due(5, 26, dt), w = this.put(s.p, this.a), R = this.bits.rand; for (let i = 0; i < n; i++) this.bit(KIND.chip, w.x + (R() - 0.5) * 3.4, w.y + 9 + R() * 8, w.z + (R() - 0.5) * 3.4, (R() - 0.5) * 2, -6 - R() * 6, (R() - 0.5) * 2, 1.4, 0.08 + R() * R() * 0.4, 0.4, BRICK, 1, -20, 0.05, 0, w.y); }
    if (g.phase === 'horn' && g.hornState === 'slap') { const u = g.hornT / K.horn.slap; M.put(MARK.disc, g.slapAt.x, g.slapAt.y, g.slapAt.z, 0, K.horn.r, K.horn.r, u, smooth(u * 5)); this.glint(F.L.p, u); }
    if (a && !a.mark) {
      if (a.kind === 'slam') { const end = K.slam.aim + K.slam.fall; if (a.hit || a.t < this.slam0) this.slam0 = 0; if (a.more >= 0 && this.slamN !== a.more) { if (this.slamAct === a) this.slam0 = a.t; this.slamN = a.more; } if (this.slamAct !== a) { this.slamAct = a; this.slam0 = 0; this.slamN = a.more; } const u = clamp((a.t - this.slam0) / (end - this.slam0), 0, 1); if (!a.hit) { M.put(MARK.disc, a.at.x, a.at.y, a.at.z, 0, K.slam.r, K.slam.r, u, smooth(u * 6)); this.glint(F[a.hand].p, u); } }
      else if (a.kind === 'sweep') {
        // Four metres before the arm and thirteen behind it, all across the court, less what it has already passed.
        const s = side(a.hand) * (a.dir ?? 1), z = clamp(a.at.z, 15, 38), S = K.sweep, x = F[a.hand].p.x; if (a.t < S.set) { M.put(MARK.lane, 0, 0, z - 4.5, 0, 31, 8.5, a.t / S.set, smooth(a.t * 4), -s); this.glint(F[a.hand].p, a.t / S.set); }
        else if (a.t < S.set + S.go) { const l = -s * 31, hx = Math.abs(l - x) / 2; if (hx > 0.5) M.put(MARK.lane, (l + x) / 2, 0, z - 4.5, 0, hx, 8.5, 1, 1, -s); }
      }
      else if (a.kind === 'grab') { if (a.t < K.grab.open + K.grab.seek) { const p = F[a.hand].p; M.put(MARK.disc, p.x, 0, p.z, 0, K.grab.r, K.grab.r, a.t / (K.grab.open + 0.25), smooth(a.t * 3)); } }
      else if (a.kind === 'spout') { const S = K.spout, on = a.t < S.aim + S.pour ? 1 : clamp(1 - (a.t - S.aim - S.pour) / 0.3, 0, 1); M.put(MARK.fan, -11 + Math.sin(a.tugs) * 21, 0, 11 + Math.cos(a.tugs) * 21, a.tugs, 14, 21, a.t / S.aim, smooth(a.t * 4) * on, S.half + 0.03); }
      else if (a.kind === 'punch') { const s = RAMP[a.tugs], X = K.punch; if (a.t < X.tell + 0.12) { M.put(MARK.stone, s.p.x, s.p.y, s.p.z, s.a, STRIDE * (X.reach + 0.5), N.tower.wide / 2, a.t / X.tell, smooth(a.t * 5)); const l = N.tower.inner + 0.3; this.a.x = Math.sin(s.a) * l; this.a.y = s.p.y + 2; this.a.z = Math.cos(s.a) * l; this.glint(this.a, a.t / X.tell); const n = this.due(3, 40 + 60 * a.t, dt), p = this.put(this.a, this.b), d = this.turned(Math.sin(s.a), Math.cos(s.a)); if (n) { this.sparks(p, n, 9, 0.05, 0.6, d.x, 0.2, d.z, 0.8, p.y - 2); if (this.bits.rand() < 0.5) this.billow(p, 1, 1.4, 1, 0.7, 0.9, 0.5); } } }
    } else this.slamAct = null;
    M.end(); T.end(); void sim;
  }
  private slamAct: object | null = null; private slamN = 0;
  /** The star that says a fist is meant for him: red, because it cannot be parried. */
  private glint(q: V3, u: number) { const p = this.put(q, this.b); this.tells.star(p.x, p.y + 1, p.z, smooth(u / 0.25) * (1 - smooth((u - 0.85) / 0.15)), 1 - u, true, 1.3); }

  /** The kiln in him, wherever he has been opened. */
  private burning(sim: Sim, dt: number) {
    const g = this.g, J = this.jets, a = g.act, ride = g.ride, R = this.bits.rand, P = this.hero, t = this.clock; J.begin(); if (g.phase === 'sleep') { J.end(); return; }
    // Out of the well, always.
    { const n = this.due(4, g.phase === 'rise' ? 26 : 20, dt); for (let i = 0; i < n; i++) { const s = R() * TAU, r = 7 + R() * 20, d = this.turned(Math.sin(s), Math.cos(s) * 0.7); this.a.x = g.spec.p.x + d.x * r; this.a.y = g.spec.p.y - 6; this.a.z = g.spec.p.z + d.z * r; this.embers(this.a, 1, 1, 2, 9, 4.2, 0.15); } }
    const ruin = ride?.id === 'ruin' && (ride.step === 3 && ride.t > 0.36 || ride.step > 3), burst = ruin ? clamp(1.15 - g.ruin * 1.05, 0.12, 1) : 0;
    for (let i = 0; i < WOUNDS.length; i++) {
      const w = WOUNDS[i], open = g.wounds[w]; if (open < 0.05 && !ruin) continue; const p = this.wound(w, this.a), k = ruin ? burst : open;
      const n = this.due(5 + i % 8, (ruin ? 34 : 7) * k, dt); if (n) { this.embers(p, n, 0.8, 0.8, ruin ? 13 : 3.5, 1.9, ruin ? 0.16 : 0.075); if (R() < (ruin ? 0.9 : 0.35)) this.flames(p, 1, 1, ruin ? 9 : 2.4, ruin ? 3 : 0.45, 0.6, 0, 1, 0, 0.4); if (!ruin && R() < 0.4) this.pitch(p, 1, 1.6, 0, -0.6, 0, 0.5); }
      if (ruin) { const m = this.wayOut(w); const h = (15 + 7 * Math.sin(t * 13 + i * 2.1)) * k * (w === 'jaw' ? 2.1 : w === 'breast' ? 1.5 : 1); J.put(p.x, p.y, p.z, m.x * h, m.y * h, m.z * h, 5 * k + 1.4, 0.35 + k * 0.75); }
    }
    // Under Dante's hands: fire up past him for as long as he pulls.
    if (ride && ride.go && (ride.id === 'flay' && (ride.step === 1 || ride.step === 2 || ride.step === 3) || ride.id === 'pierce' && (ride.step === 1 || ride.step === 3) || ride.id === 'strap' && ride.step > 0)) {
      const tear = ride.id === 'flay' && ride.step > 1, k = ride.t < 0.18 ? 0 : tear ? smooth((ride.t - 0.2) / 0.5) * (1 - smooth((ride.t - 1.1) / 0.35)) : Math.exp(-(ride.t - 0.18) * 3.4), yaw = sim.player.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), x = P.x + fx * 1.9, y = P.y - 0.95, z = P.z + fz * 1.9; this.burnt = Math.max(this.burnt, 0.35 + k * 1.3); this.torch.position.set(x, y + 1.1, z);
      if (k > 0.03) { const s = tear ? 1 : 0.7; J.put(x, y, z, (fx * 1.3 + Math.sin(t * 11) * 0.5) * s, 2.1 * k * s, (fz * 1.3 + Math.cos(t * 9) * 0.5) * s, 0.6 * s, 0.4 + 0.4 * k); if (tear) J.put(x + fz * 0.9, y - 0.1, z - fx * 0.9, fx * 1.6 + fz * 2, 2 * k, fz * 1.6 - fx * 2, 0.5, k * 0.7); this.b.x = x; this.b.y = y; this.b.z = z; const n = this.due(13, 90 * k, dt); if (n) { this.sparks(this.b, n, 11, 0.04, 0.8, fx * 0.4, 0.9, fz * 0.4, 0.6, -1e4); this.pitch(this.b, Math.ceil(n / 3), 8, -fx * 0.2, 0.8, -fz * 0.2, 0.7); } }
    }
    // The stump, turned on him.
    if (a?.kind === 'spout') {
      const S = K.spout, x = -11, z = 11, sx = Math.sin(a.tugs), sz = Math.cos(a.tugs), on = a.t < S.aim ? 0 : a.t < S.aim + S.pour ? smooth((a.t - S.aim) / 0.22) : 1 - smooth((a.t - S.aim - S.pour) / 0.4); let far = 40;
      // An arrow in the way stops it there.
      for (const s of g.shafts) if (s.down) { const dx = s.p.x - x, dz = s.p.z - z, al = dx * sx + dz * sz, ac = Math.abs(dx * sz - dz * sx); if (al > 0 && ac < 1.7 && al < far) far = al; }
      this.a.x = x + sx * 1.5; this.a.y = 5; this.a.z = z + sz * 1.5; const p = this.put(this.a, this.a), d = this.turned(sx, sz);
      if (a.t < S.aim) { const u = a.t / S.aim, n = this.due(14, 20 + 110 * u, dt); this.flames(p, Math.ceil(n / 4), 1.6, 5 + 7 * u, 0.8 + u, 0.4, d.x, 0.1, d.z, 0.35); this.sparks(p, n, 12, 0.07, 0.7, d.x, 0, d.z, 0.5, g.spec.p.y); J.put(p.x, p.y, p.z, d.x * 5 * u, -0.6, d.z * 5 * u, 1.6, 0.3 + u * 0.4); }
      else if (on > 0) {
        for (const c of [-0.075, 0, 0.075]) { const X = d.x + d.z * c, Z = d.z - d.x * c; J.put(p.x, p.y, p.z, X * far, 0, Z * far, c ? 4 : 5.4, on, g.spec.p.y); }
        const n = this.due(14, 120 * on, dt); for (let i = 0; i < n; i++) { const u = R(), s = (R() - 0.5) * 0.24, X = d.x + d.z * s, Z = d.z - d.x * s; if (i % 3) this.bit(KIND.spark, p.x + X * u * far, g.spec.p.y + 0.4 + R(), p.z + Z * u * far, X * 14, 2 + R() * 7, Z * 14, 0.5 + R() * 0.8, 0.09, 0.03, FIRE, 2, -9, 0.7, 0.05, g.spec.p.y); else this.bit(KIND.smoke, p.x + X * u * far, g.spec.p.y + 1.6, p.z + Z * u * far, X * 5, 4 + R() * 3, Z * 5, 1.2 + R(), 0.8, 3.6, PITCH, 0.4, 1, 0.8, 0.5); }
        if (far < 39) { this.at.x = p.x + d.x * (far - 1.5); this.at.y = g.spec.p.y + 1.5; this.at.z = p.z + d.z * (far - 1.5); this.flames(this.at, this.due(15, 26 * on, dt), 1.6, 9, 1.7, 0.5, 0, 0.8, 0, 0.9); }
      }
      const m = Math.min(9, far * 0.5) * (on || 0.3); this.b.x = p.x + d.x * m; this.b.y = p.y + 1; this.b.z = p.z + d.z * m;
    }
    if (ruin) this.fallsDown(dt, burst);
    J.end();
  }
  /** Which way the fire leaves each wound. */
  private wayOut(w: Wound) { const c = this.g.frame.chest.yaw, at = (x: number, y: number, z: number) => { const l = Math.hypot(x, y, z), d = this.turned(x * Math.cos(c) + z * Math.sin(c), -x * Math.sin(c) + z * Math.cos(c)); d.x /= l; d.z /= l; d.y = y / l; return d; }; switch (w) { case 'jaw': return at(0.1, 0.75, 1); case 'throat': return at(-0.5, 0.2, 1); case 'breast': return at(0.5, 0.15, 1); case 'shoulderL': return at(0.8, 1, 0.2); case 'wristL': return at(0.9, 0.7, 0.5); case 'wristR': return at(-0.9, 0.8, 0.4); case 'palmL': return at(0.4, 1, 0.7); case 'foreL1': return at(1, 0.3, 0.3); default: return at(0.5, 0.5, 0.9); } }
  private hit = false;
  /** His breath has gone in, and has nowhere to go. Then the tower comes down round him. */
  private fallsDown(dt: number, burst: number) {
    const g = this.g, t = g.ruin * 5, p = this.onChest(N.mouth.x, N.mouth.y - 5, N.mouth.z, this.a), R = this.bits.rand, base = g.spec.p.y; if (t < 0.4) this.hit = false;
    if (!this.hit && t >= 0.36) { this.hit = true; const d = this.fore(); this.gale.burst({ x: g.spec.p.x, y: base, z: g.spec.p.z }, d.x, d.z, base, 1.5, 3.15); this.light(p, 26000, 6); this.star(p, 42, 0.16, 2.4); this.star(p, 24, 0.4, 2); this.quake(4, this.hero); this.shock.hit(p, 1, 0.6); this.flames(p, 52, 6, 34, 6, 1.1, 0, 0.4, 0, 1); this.sparks(p, 260, 58, 0.26, 2.2, 0, 0.35, 0, 1, base); this.grit(p, 150, 40, 1.3, base, BRICK, 0, 0.6, 0.2, 1.1); this.b.x = g.spec.p.x; this.b.y = base; this.b.z = g.spec.p.z; this.ring(this.b, 60, 14, 38, 4, 2.6, 0.7, base); }
    // Course by course it goes, and the dust of each rolls out over the court.
    const u = clamp((t - 0.8) / 3.6, 0, 1); if (u > 0 && u < 1) { const n = this.due(1, 90, dt); for (let i = 0; i < n; i++) { const s = R() * TAU, r = N.tower.r + R() * 5, d = this.turned(Math.sin(s), Math.cos(s)), h = lerp(N.tower.y1, 0, u) * (0.4 + R() * 0.7), low = i % 2; if (i % 5 === 4) this.bit(KIND.chip, g.spec.p.x + d.x * r, base + h, g.spec.p.z + d.z * r, d.x * R() * 12, R() * 6, d.z * R() * 12, 2.6, 0.4 + R() * 1.1, 0.4, BRICK, 1, -20, 0.05, 0, base); else this.bit(KIND.smoke, g.spec.p.x + d.x * r, base + (low ? R() * 3 : h), g.spec.p.z + d.z * r, d.x * (low ? 9 + R() * 9 : 2), low ? 1.5 : -7, d.z * (low ? 9 + R() * 9 : 2), 2.2 + R() * 1.8, 2 + R() * 2, 7 + R() * 5, this.dust, 0.42, low ? 0.2 : -4, 0.9, 0.6, low ? base - 1 : -1e4); } if (Math.floor(t * 3) !== Math.floor((t - dt) * 3)) { this.b.x = this.hero.x; this.b.y = base; this.b.z = this.hero.z; this.quake(0.9, this.b); } }
    const n = this.due(12, 60 * burst + 12, dt); this.embers(p, n, 14, 10, 12, 3.4, 0.22);
  }
  dispose() { SADDLE.now = null; SADDLE.bare = false; QUAKE.hum = 0; QUAKE.kicks.length = 0; this.marks.dispose(); for (const m of this.meshes) { m.geometry.dispose(); (m.material as Material).dispose(); } for (const l of [this.kiln, this.flash, this.torch]) l.dispose(); }
}
export function nimrodStorm(g: Nimrod, sim: Sim): NimrodPart { return new Storm(g, sim); }
