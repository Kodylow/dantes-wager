import type { Element } from '../../sim/combat/elements.ts';
import type { V3 } from '../../sim/types.ts';
import type { Env } from '../fx/env.ts';
import { KIND, Particles } from '../fx/particles.ts';
import { TORN, torn } from './debris.ts';

export type RGB = readonly [number, number, number];
export const STEEL: RGB = [2.4, 1.5, 0.62], PALE: RGB = [1.5, 1.6, 1.8], EMBER: RGB = [2.5, 0.8, 0.2], INK: RGB = [0.016, 0.012, 0.015];
/** The light each element gives. */
export const HUE: Record<Element, RGB> = { fire: [2.6, 0.95, 0.24], ice: [1.1, 1.7, 2.3], wind: [0.9, 1, 1.05], earth: [0.42, 0.33, 0.24], water: [0.45, 0.95, 1.15], light: [2.4, 1.75, 0.85], dark: [0.02, 0.015, 0.03] };
/** The same, by number, for the shaders. 0 is nothing, or steel. */
export const MATTER: Record<Element, number> = { fire: 1, ice: 2, wind: 3, earth: 4, water: 5, light: 6, dark: 7 };
/** Handfuls of matter thrown along a direction. Everything in a fight is spelled with these. Writes into pools; makes nothing. */
export class Spray {
  readonly debris: Particles; private bits: Particles; private dust: RGB; private stone: RGB;
  /** Chance, for whoever lays fire by hand. */ get rand() { return this.bits.rand; }
  constructor(env: Env, bits: Particles, dust: RGB) { this.bits = bits; const l = (dust[0] + dust[1] + dust[2]) / 3; this.dust = [(dust[0] * 0.4 + l * 0.6) * 0.72, (dust[1] * 0.4 + l * 0.6) * 0.64, (dust[2] * 0.4 + l * 0.6) * 0.56]; this.stone = [this.dust[0] * 0.42, this.dust[1] * 0.42, this.dust[2] * 0.42]; this.debris = new Particles(env, 1024, 19, torn); }
  /** Wet leaves and earth lie here: there is no dust to raise, and what breaks off is soil. */ damp = false;
  private reset(P: Particles) { const q = P.p; q.kind = 0; q.vx = q.vy = q.vz = 0; q.floor = -1e4; q.gravity = 0; q.drag = 0.01; q.stretch = 0; q.delay = 0; return q; }
  private aim(q: Particles['p'], R: () => number, d: V3, spread: number, v: number) { const a = R() * 6.283, h = R() * 2 - 1, w = Math.sqrt(1 - h * h), s = spread * Math.sqrt(R()); let x = d.x + Math.cos(a) * w * s, y = d.y + h * s, z = d.z + Math.sin(a) * w * s; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; q.vx = x * v; q.vy = y * v; q.vz = z * v; }
  private near(q: Particles['p'], R: () => number, p: V3, r: number) { q.x = p.x + (R() - 0.5) * 2 * r; q.y = p.y + (R() - 0.5) * 2 * r; q.z = p.z + (R() - 0.5) * 2 * r; }
  /** Hot metal: a tight sheaf along the blow, needle thin, that skips off the floor. */
  sparks(p: V3, d: V3, n: number, speed: number, spread: number, life: number, c: RGB, floor: number, a = 1.8) { const P = this.bits, R = P.rand; for (let i = 0; i < n; i++) { const q = this.reset(P), k = R(); q.kind = KIND.spark; this.near(q, R, p, 0.03); this.aim(q, R, d, spread * (0.4 + k), speed * (1.25 - k * 0.95)); q.gravity = -16; q.drag = 2.2; q.life = life * (0.35 + R() * R() * 1.5); q.size = 0.016 + R() * 0.02; q.grow = 0.006; q.stretch = 0.01 + (1 - k) * 0.007; q.floor = floor; q.r = c[0]; q.g = c[1]; q.b = c[2]; q.a = a; P.emit(); } }
  /** A few frames of light drawn along the cut itself. */
  slash(p: V3, d: V3, long: number, thick: number, life: number, c: RGB, a: number) { const P = this.bits, q = this.reset(P), v = 14; q.kind = KIND.spark; q.x = p.x - d.x * long * 0.12; q.y = p.y - d.y * long * 0.12; q.z = p.z - d.z * long * 0.12; q.vx = d.x * v; q.vy = d.y * v; q.vz = d.z * v; q.drag = 9; q.stretch = long / v; q.size = thick; q.grow = 0.01; q.life = life; q.r = c[0]; q.g = c[1]; q.b = c[2]; q.a = a; P.emit(); }
  flare(p: V3, size: number, life: number, c: RGB, a: number, kind: number = KIND.flare) { const P = this.bits, q = this.reset(P); q.kind = kind; q.x = p.x; q.y = p.y; q.z = p.z; q.life = life; q.size = size * 0.55; q.grow = size; q.r = c[0]; q.g = c[1]; q.b = c[2]; q.a = a; P.emit(); }
  /** Dark leaves torn off a shade, burning at the rim until they cool. */
  ash(p: V3, d: V3, n: number, speed: number, spread: number, life: number, heat: number, floor: number, r = 0.15, size = 0.1, fall = 1) { const P = this.debris, R = P.rand; for (let i = 0; i < n; i++) { const q = this.reset(P), k = R(); q.kind = TORN.flake; this.near(q, R, p, r); this.aim(q, R, d, spread, speed * (0.25 + k * 0.95)); q.gravity = -(6 + R() * 6) * fall; q.drag = 1.7 + R() * 1.1; q.life = life * (0.45 + R() * 0.75); q.size = size * (0.4 + R() * R() * R() * 1.7); q.grow = q.size * 1.15; q.floor = floor; q.r = INK[0] * 1.4; q.g = INK[1] * 1.4; q.b = INK[2] * 1.4; q.a = heat * (0.4 + R() * 0.9); P.emit(); } }
  /** Pale ash let go upward from a body `tall` metres high. */
  lift(p: V3, n: number, wide: number, tall: number, speed: number, life: number, c: RGB) { const P = this.debris, R = P.rand; for (let i = 0; i < n; i++) { const q = this.reset(P), t = R() * 6.283, w = wide * Math.sqrt(R()); q.kind = TORN.flake; q.x = p.x + Math.cos(t) * w; q.y = p.y + R() * tall; q.z = p.z + Math.sin(t) * w; q.vx = Math.cos(t) * 0.25; q.vz = Math.sin(t) * 0.25; q.vy = speed * (0.3 + R() * 0.7); q.gravity = 0.5 + R() * 0.5; q.drag = 0.8; q.life = life * (0.5 + R() * 0.6); q.size = 0.035 + R() * R() * 0.075; q.grow = q.size * 0.8; const k = 0.7 + R() * 0.5; q.r = c[0] * k; q.g = c[1] * k; q.b = c[2] * k; q.a = 0; q.delay = R() * 0.1; P.emit(); } }
  /** One grain of an element, on its way. `k`: how large. */
  mote(el: Element, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, k = 1, floor = -1e4) {
    const P = el === 'dark' ? this.debris : this.bits, R = P.rand, q = this.reset(P); q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.life = life * (0.7 + R() * 0.6); q.drag = 0.6; q.floor = floor; const c = HUE[el]; q.r = c[0]; q.g = c[1]; q.b = c[2]; q.kind = KIND.spark; q.a = 1.5;
    switch (el) {
      case 'fire': if (R() < 0.3) { q.kind = KIND.flame; q.size = 0.07 * k; q.grow = 0.02; q.a = 1.1; q.gravity = 2; } else { q.size = 0.018 * k; q.grow = 0.005; q.stretch = 0.03; q.gravity = 1.2; } break;
      case 'ice': if (R() < 0.3) { q.kind = KIND.smoke; q.size = 0.05 * k; q.grow = 0.2 * k; q.stretch = 1; q.a = 0.22; q.r = 0.6; q.g = 0.72; q.b = 0.85; q.gravity = -0.6; } else { q.size = 0.014 * k; q.grow = 0.01; q.stretch = 0.006; q.gravity = -2.5; } break;
      case 'water': q.size = 0.02 * k; q.grow = 0.014; q.stretch = 0.03; q.gravity = -9; q.a = 0.8; break;
      case 'earth': if (R() < 0.35) { q.kind = KIND.smoke; q.size = 0.06 * k; q.grow = 0.24 * k; q.stretch = 0.9; q.a = 0.4; q.r = this.dust[0]; q.g = this.dust[1]; q.b = this.dust[2]; } else { q.kind = KIND.chip; q.size = q.grow = (0.018 + R() * R() * 0.04) * k; q.gravity = -7; q.a = 1; q.r = this.stone[0] * 1.5; q.g = this.stone[1] * 1.4; q.b = this.stone[2] * 1.3; } break;
      case 'light': if (R() < 0.35) { q.kind = KIND.flare; q.size = 0.05 * k; q.grow = 0.02; } else { q.size = 0.012 * k; q.grow = 0.004; q.stretch = 0.02; } q.gravity = 0.4; break;
      case 'wind': q.size = 0.012 * k; q.grow = 0.004; q.stretch = 0.07; q.a = 0.4; break;
      case 'dark': q.kind = TORN.wisp; q.size = 0.05 * k; q.grow = 0.1 * k; q.stretch = 0.06; q.a = 0.9; break;
    }
    P.emit();
  }
  /** Ink drawn out along the blow. `cling`: the velocity of the body it hangs on. */
  ink(p: V3, d: V3, n: number, speed: number, spread: number, life: number, floor: number, a = 0.9, r = 0.12, size = 0.22) { const P = this.debris, R = P.rand; for (let i = 0; i < n; i++) { const q = this.reset(P); q.kind = TORN.wisp; this.near(q, R, p, r); this.aim(q, R, d, spread, speed * (0.35 + R() * 0.9)); q.gravity = -1.1; q.drag = 3.4; q.life = life * (0.5 + R() * 0.7); q.size = size * (0.6 + R() * 0.7); q.grow = q.size * 2; q.stretch = 0.1; q.floor = floor; q.r = INK[0]; q.g = INK[1]; q.b = INK[2]; q.a = a; P.emit(); } }
  /** Stone or horn: dull, heavy, and it lands. */
  chips(p: V3, d: V3, n: number, speed: number, spread: number, floor: number, size = 0.07, c: RGB = this.stone) { const P = this.bits, R = P.rand; for (let i = 0; i < n; i++) { const q = this.reset(P); q.kind = KIND.chip; this.near(q, R, p, 0.1); this.aim(q, R, d, spread, speed * (0.3 + R() * 0.9)); q.gravity = -19; q.drag = 0.4; q.life = 0.9 + R() * 0.7; q.size = q.grow = size * (0.28 + R() * R() * R() * 1.3); q.floor = floor; const k = 0.6 + R() * 0.7; q.r = c[0] * k; q.g = c[1] * k; q.b = c[2] * k; q.a = 1; P.emit(); } }
  /** Dust carried along `d`: dark, thin, close to the ground and gone in under a second, for it must never hide a fight. Another colour than the ground's own is left as it was asked for. */
  puff(p: V3, d: V3, n: number, speed: number, spread: number, size: number, life: number, a: number, floor: number, c: RGB = this.dust, r = 0.12) { const P = this.bits, R = P.rand, own = c === this.dust, k = own ? 0.5 : 1; if (own && this.damp) { n = Math.ceil(n / 3); a *= 0.25; } if (own) { life = Math.min(life, 0.62); a *= 0.62; size *= 0.8; } for (let i = 0; i < n; i++) { const q = this.reset(P); this.near(q, R, p, r); this.aim(q, R, d, spread, speed * (0.4 + R() * 0.8)); q.gravity = own ? -1.1 : 0.15; q.drag = 3.4; q.life = life * (0.55 + R() * 0.7); q.size = size * 0.4; q.grow = size * (1.2 + R() * 1.2); q.stretch = 0.9; q.floor = floor; q.r = c[0] * k; q.g = c[1] * k; q.b = c[2] * k; q.a = a; P.emit(); } }
  /** Dust thrown outward over a surface whose normal is `n`. */
  skirt(p: V3, n: V3, count: number, speed: number, size: number, life: number, a: number, floor: number, r0 = 0.2) {
    const P = this.bits, R = P.rand, flat = Math.abs(n.y) > 0.9, ax = flat ? 1 : -n.z, az = flat ? 0 : n.x, bx = flat ? 0 : 0, by = flat ? 0 : 1, bz = flat ? 1 : 0; life = Math.min(life, 0.72); a *= 0.62; if (this.damp) { count = Math.ceil(count / 3); a *= 0.25; }
    for (let i = 0; i < count; i++) { const q = this.reset(P), t = (i + R()) / count * 6.283, c = Math.cos(t), s = Math.sin(t), x = ax * c + bx * s, y = by * s, z = az * c + bz * s, v = speed * (0.15 + R() * 1.1); q.x = p.x + x * r0 + n.x * 0.1; q.y = p.y + y * r0 + n.y * 0.1; q.z = p.z + z * r0 + n.z * 0.1; const o = 0.12 + R() * 0.22; q.vx = (x + n.x * o) * v; q.vy = (y + n.y * o) * v; q.vz = (z + n.z * o) * v; q.gravity = flat ? -0.5 : -1.4; q.drag = 3.6; q.life = life * (0.55 + R() * 0.7); q.size = size * 0.45; q.grow = size * (1.2 + R() * 1.6); q.stretch = 0.9; q.floor = floor; q.r = this.dust[0] * 0.5; q.g = this.dust[1] * 0.5; q.b = this.dust[2] * 0.5; q.a = a; P.emit(); }
  }
  /** Fire itself, let out of something: tongues of it thrown up and gone. */
  flames(p: V3, n: number, wide: number, speed: number, size: number, life: number) { const P = this.bits, R = P.rand, c = HUE.fire; for (let i = 0; i < n; i++) { const q = this.reset(P), t = R() * 6.283, w = Math.sqrt(R()); q.kind = KIND.flame; q.x = p.x + Math.cos(t) * w * wide; q.y = p.y; q.z = p.z + Math.sin(t) * w * wide; q.vx = Math.cos(t) * w * speed * 0.3; q.vz = Math.sin(t) * w * speed * 0.3; q.vy = speed * (0.3 + R() * 0.8); q.gravity = 1.5; q.drag = 2; q.life = life * (0.5 + R() * 0.6); q.size = size * (0.6 + R() * 0.7); q.grow = q.size * 0.3; q.r = c[0]; q.g = c[1]; q.b = c[2]; q.a = 1.1; P.emit(); } }
  /** Coals thrown up, that come down again. */
  coals(p: V3, n: number, wide: number, tall: number, life: number, c: RGB, up = 1.4) { const P = this.bits, R = P.rand; for (let i = 0; i < n; i++) { const q = this.reset(P), t = R() * 6.283, w = wide * Math.sqrt(R()); q.kind = KIND.spark; q.x = p.x + Math.cos(t) * w; q.y = p.y + R() * tall; q.z = p.z + Math.sin(t) * w; q.vx = -Math.sin(t) * 0.5; q.vy = up * (0.4 + R()); q.vz = Math.cos(t) * 0.5; q.gravity = -0.9 - 1.2 * up; q.drag = 0.7; q.life = life * (0.5 + R() * 0.7); q.size = 0.022; q.grow = 0.008; q.stretch = 0.011; q.delay = R() * 0.15; q.r = c[0]; q.g = c[1]; q.b = c[2]; q.a = 1.5; P.emit(); } }
}
