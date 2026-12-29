import type { V3 } from '../../../sim/types.ts';
import { KIND, Particles } from '../../fx/particles.ts';
import type { Env } from '../../fx/env.ts';

export type RGB = readonly [number, number, number];
export const TAU = Math.PI * 2, GORE: RGB = [0.13, 0.004, 0.005], STONE: RGB = [0.2, 0.145, 0.105], PLASTER: RGB = [0.34, 0.225, 0.14], WOOD: RGB = [0.11, 0.055, 0.03], BONE: RGB = [0.42, 0.34, 0.24], FIRE: RGB = [2.8, 1.15, 0.32], STEAM: RGB = [0.13, 0.105, 0.09];
/** Matter that is thrown: dust, stones, sparks, blood and breath, all in one draw. Places are the world's. Nothing here allocates. */
export class Bits {
  readonly bits: Particles; readonly R: () => number; dust: RGB; /** Told where and when each gout of blood comes down. */ falls: ((x: number, y: number, z: number, vx: number, vz: number, size: number, secs: number) => void) | null = null;
  constructor(E: Env, dust: RGB) { this.bits = new Particles(E, 3400, 20); this.R = this.bits.rand; this.dust = dust; }
  one(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, grow: number, c: RGB, a: number, gravity: number, drag: number, stretch: number, floor = -1e4, delay = 0) { const q = this.bits.p; q.kind = kind; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.life = life; q.size = size; q.grow = grow; q.r = c[0]; q.g = c[1]; q.b = c[2]; q.a = a; q.gravity = gravity; q.drag = drag; q.stretch = stretch; q.floor = floor; q.delay = delay; this.bits.emit(); }
  /** Dust driven out along the ground all round. */
  ring(p: V3, n: number, r0: number, speed: number, size: number, life: number, a: number, floor: number, delay = 0) { const R = this.R; for (let i = 0; i < n; i++) { const t = (i + R()) / n * TAU, x = Math.cos(t), z = Math.sin(t), v = speed * (0.35 + R() * 0.9); this.one(KIND.smoke, p.x + x * r0, floor + 0.2 + R() * 0.4, p.z + z * r0, x * v, 0.5 + R() * v * 0.16, z * v, life * (0.55 + R() * 0.75), size * (0.5 + R() * 0.4), size * (1.8 + R() * 1.7), this.dust, a, 0.25, 2.5, 0.7, floor, delay); } }
  billow(p: V3, n: number, r: number, up: number, size: number, life: number, a: number, floor = -1e4, c: RGB = this.dust, delay = 0) { const R = this.R; for (let i = 0; i < n; i++) this.one(KIND.smoke, p.x + (R() - 0.5) * 2 * r, p.y + R() * r * 0.5, p.z + (R() - 0.5) * 2 * r, (R() - 0.5) * r, up * (0.25 + R()), (R() - 0.5) * r, life * (0.6 + R() * 0.7), size * (0.5 + R() * 0.4), size * (1.8 + R() * 1.4), c, a, 0.1, 1.5, 0.7, floor, delay + R() * 0.12); }
  /** Stones, splinters. `dx, dy, dz`: which way; `spread`: how far to the side of it. */
  grit(p: V3, n: number, speed: number, size: number, floor: number, c: RGB, dx = 0, dy = 1, dz = 0, spread = 1, delay = 0) { const R = this.R; for (let i = 0; i < n; i++) { const t = R() * TAU, h = R() * spread, v = speed * (0.3 + R() * 0.95), big = size * (0.12 + R() ** 3 * 0.75), k = 0.6 + R() * 0.6; this.one(KIND.chip, p.x + (R() - 0.5), p.y + 0.2, p.z + (R() - 0.5), (dx + Math.cos(t) * h) * v, (dy * (0.4 + R() * 0.8) + 0.1) * v, (dz + Math.sin(t) * h) * v, 1.3 + R() * 1.6, big, big, this.tinted(c, k), 1, -22, 0.25, 0, floor, delay); } }
  private tint: [number, number, number] = [0, 0, 0]; private tinted(c: RGB, k: number): RGB { const t = this.tint; const L = this.light; t[0] = c[0] * k * L[0]; t[1] = c[1] * k * L[1]; t[2] = c[2] * k * L[2]; return t; }
  /** The light of the hour on whatever is thrown: chips and dust are drawn without any of their own. */ light: RGB = [1, 1, 1];
  sparks(p: V3, n: number, speed: number, size: number, life: number, dx: number, dy: number, dz: number, spread: number, floor: number, delay = 0, c: RGB = FIRE, a = 2) { const R = this.R; for (let i = 0; i < n; i++) { const t = R() * TAU, h = R() * 2 - 1, w = Math.sqrt(1 - h * h) * spread, v = speed * (0.2 + R() * R() * 1.3); this.one(KIND.spark, p.x + (R() - 0.5) * 0.3, p.y + (R() - 0.5) * 0.3, p.z + (R() - 0.5) * 0.3, (dx + Math.cos(t) * w) * v, (dy + h * spread) * v, (dz + Math.sin(t) * w) * v, life * (0.35 + R() * 1.1), size * (0.6 + R()), size * 0.3, c, a, -15, 0.8, 0.04, floor, delay + R() * 0.03); } }
  star(p: V3, size: number, life: number, a: number, delay = 0, c: RGB = FIRE) { this.one(KIND.flare, p.x, p.y, p.z, 0, 0, 0, life, size * 0.6, size, c, a, 0, 0.01, 0, -1e4, delay); }
  /** Blood: ropes and gouts that arc, and come down somewhere, and stay there. */
  gore(p: V3, n: number, speed: number, dx: number, dy: number, dz: number, spread: number, floor: number, delay = 0, size = 1) {
    const R = this.R, G = 17; for (let i = 0; i < n; i++) {
      const v = speed * (0.25 + R()), x = (dx + (R() - 0.5) * 2 * spread) * v, y = (dy + (R() - 0.5) * 2 * spread) * v, z = (dz + (R() - 0.5) * 2 * spread) * v, big = size * (0.045 + R() ** 3 * 0.17), late = delay + R() * 0.07, h = Math.max(0, p.y - floor), secs = Math.min(3, (y + Math.sqrt(Math.max(0, y * y + 2 * G * h))) / G);
      // A drop, one that nearly keeps up with it, and one flung off to the side: round, and no two together.
      for (let k = 0; k < 3; k++) { const j = k * 0.16; this.one(KIND.smoke, p.x, p.y, p.z, x * (1 + (R() - 0.5) * j) + (R() - 0.5) * k * 0.7, y * (1 + (R() - 0.5) * j), z * (1 + (R() - 0.5) * j) + (R() - 0.5) * k * 0.7, secs, big * (1 - k * 0.27), big * 0.8, GORE, 1, -G, 0.05, 0, floor - 0.05, late + k * 0.015); }
      if (this.falls && i % 4 === 0 && floor > -90) this.falls(p.x + x * secs * 0.97, floor, p.z + z * secs * 0.97, x, z, 0.08 + big * 1.35, late + secs);
    }
    // The red breath of it, that hangs a moment where it was let out.
    for (let i = 0; i < Math.min(6, 1 + n / 6); i++) this.one(KIND.smoke, p.x, p.y, p.z, (dx + (R() - 0.5) * spread) * speed * 0.5, (dy + (R() - 0.5) * spread) * speed * 0.4, (dz + (R() - 0.5) * spread) * speed * 0.5, 0.35 + R() * 0.35, 0.16 * size, (0.6 + R() * 0.6) * size, GORE, 0.45, -2, 3, 0.6, -1e4, delay);
  }
}
