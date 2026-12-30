import { Vector3 } from 'three/webgpu';
import type { Hearth } from '../elements/hearth.ts';
import type { Fire } from '../elements/index.ts';
import { clamp } from '../../sim/math.ts';
import { type Blaze, type Glow, LAMP } from './beats.ts';

interface Tongue { x: number; y: number; z: number; size: number; seed: number; late: number; vx: number }
interface Lit { b: Blaze; age: number; tongues: Tongue[] }
/** The great fires a cutscene lights. They are drawn by the same film of a real flame as every other fire in the game (elements/hearth.ts), many tongues at once, and they light the place. */
export class Flames {
  readonly hearths: Hearth[] = []; readonly lamps: Fire[] = []; private lit: Lit[] = []; private glows: { b: Glow; age: number }[] = []; private n = 0;
  /** `age`: how long it has burned already, for a photograph taken part way through. */
  blaze(b: Blaze, age = 0) {
    const n = b.n ?? 12, h = (i: number) => { const s = Math.sin((i + this.n * 17) * 91.7) * 43758.5; return s - Math.floor(s); }, c = Math.cos(b.yaw ?? 0), s = Math.sin(b.yaw ?? 0); this.n++;
    this.lit.push({ b, age, tongues: Array.from({ length: n }, (_, i) => { const x = ((i + h(i)) / n - 0.5) * (b.wide ?? b.size), z = (h(i + 50) - 0.5) * (b.deep ?? b.size * 0.5); return { x: b.p.x + x * c + z * s, y: b.p.y, z: b.p.z + z * c - x * s, size: b.size * (0.55 + 0.6 * h(i + 100)), seed: 1 + h(i + 150), late: h(i + 200) * 0.35, vx: (h(i + 250) - 0.5) * 0.6 }; }) });
  }
  glow(b: Glow, age = 0) { this.glows.push({ b, age: b.secs >= LAMP ? Math.max(age, 0.06) : age }); }
  dim() { this.glows = this.glows.filter(g => g.b.secs < LAMP); }
  clear() { this.glows.length = this.lit.length = this.hearths.length = this.lamps.length = 0; }
  update(dt: number) {
    this.hearths.length = this.lamps.length = 0; for (const g of this.glows) { g.age += dt; const k = Math.min(1, g.age / 0.06) * clamp(1 - g.age / g.b.secs, 0, 1) ** 1.5; if (k > 0.01) this.lamps.push({ p: new Vector3(g.b.p.x, g.b.p.y, g.b.p.z), colour: g.b.colour, power: g.b.power * k, radius: g.b.radius, flicker: -1 }); } this.glows = this.glows.filter(g => g.age < g.b.secs);
    if (!this.lit.length) return;
    for (const l of this.lit) {
      l.age += dt; const { b } = l, rise = b.rise ?? 0.35; let all = 0;
      for (const q of l.tongues) {
        // Up fast, a little too tall, then steady; it goes down slowly, from the edges.
        const t = l.age - q.late * rise, up = clamp(t / rise, 0, 1), out = clamp((b.secs - t) / Math.min(1.6, b.secs * 0.4), 0, 1), k = (1 - (1 - up) ** 3) * (1 + 0.45 * Math.sin(Math.PI * clamp(t / (rise * 3.5), 0, 1))) * out; if (k <= 0.01) continue; all += k / l.tongues.length;
        const fly = (b.lift ?? 0) * Math.min(t, rise * 2.5) * (1 - 0.5 * clamp(t / (rise * 2.5), 0, 1)) * out; this.hearths.push({ x: q.x + q.vx * t * 0.3, y: q.y + fly, z: q.z, size: q.size * k, power: (b.power ?? 1) * Math.min(1, k * 1.2), seed: q.seed, high: fly > 0.3 });
      }
      if (all > 0.02) this.lamps.push({ p: new Vector3(b.p.x, b.p.y + b.size * 1.2, b.p.z), colour: 0xff7a2c, power: 60 * b.size * all, radius: 16 + b.size * 8, flicker: b.p.x * 0.37 + b.p.z });
    }
    this.lit = this.lit.filter(l => l.age < l.b.secs + 0.5);
  }
}
