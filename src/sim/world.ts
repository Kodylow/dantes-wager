import type { Solid, V3 } from './types.ts';
import { clamp } from './math.ts';

export interface Face { s: Solid; nx: number; nz: number; dist: number; top: number; thick: number }
interface S { s: Solid; cos: number; sin: number; top: number; bot: number; r: number }

/** Collision world of yaw-rotated boxes. Small enough per level that a radius reject is all the broadphase needed. */
export class World {
  private all: S[];
  constructor(solids: Solid[]) {
    this.all = solids.map(s => ({ s, cos: Math.cos(s.yaw), sin: Math.sin(s.yaw), top: s.c.y + s.h.y, bot: s.c.y - s.h.y, r: Math.hypot(s.h.x, s.h.z) }));
  }
  private near(o: S, x: number, z: number, r: number) { const dx = x - o.s.c.x, dz = z - o.s.c.z, m = o.r + r; return dx * dx + dz * dz <= m * m; }
  private lx(o: S, x: number, z: number) { return (x - o.s.c.x) * o.cos - (z - o.s.c.z) * o.sin; }
  private lz(o: S, x: number, z: number) { return (x - o.s.c.x) * o.sin + (z - o.s.c.z) * o.cos; }
  private wx(o: S, lx: number, lz: number) { return o.s.c.x + lx * o.cos + lz * o.sin; }
  private wz(o: S, lx: number, lz: number) { return o.s.c.z - lx * o.sin + lz * o.cos; }

  /** Highest surface at or below maxY under a small foot circle. */
  ground(x: number, z: number, maxY: number, r = 0.2): { y: number; s: Solid } | null {
    let y = -Infinity, s: Solid | null = null;
    for (const o of this.all) {
      if (o.top > maxY || o.top <= y || !this.near(o, x, z, r)) continue;
      if (Math.abs(this.lx(o, x, z)) <= o.s.h.x + r && Math.abs(this.lz(o, x, z)) <= o.s.h.z + r) { y = o.top; s = o.s; }
    }
    return s ? { y, s } : null;
  }
  /** Push a standing cylinder out of walls. Solids whose top is within `step` of the feet are walked onto, not blocked. */
  push(p: V3, r: number, height: number, step: number): boolean {
    let hit = false;
    for (let pass = 0; pass < 2; pass++) for (const o of this.all) {
      if (o.top <= p.y + step + 1e-4 || o.bot >= p.y + height || !this.near(o, p.x, p.z, r)) continue;
      const lx = this.lx(o, p.x, p.z), lz = this.lz(o, p.x, p.z), { x: hx, z: hz } = o.s.h;
      const cx = clamp(lx, -hx, hx), cz = clamp(lz, -hz, hz);
      let dx = lx - cx, dz = lz - cz; const d = Math.hypot(dx, dz);
      if (d >= r) continue;
      hit = true;
      let nx: number, nz: number;
      if (d > 1e-6) { dx /= d; dz /= d; nx = cx + dx * r; nz = cz + dz * r; }
      else if (hx - Math.abs(lx) < hz - Math.abs(lz)) { nx = (lx < 0 ? -1 : 1) * (hx + r); nz = lz; }
      else { nx = lx; nz = (lz < 0 ? -1 : 1) * (hz + r); }
      p.x = this.wx(o, nx, nz); p.z = this.wz(o, nx, nz);
    }
    return hit;
  }
  blocked(x: number, y: number, z: number, r: number, height: number, ignore?: Solid): boolean {
    for (const o of this.all) {
      if (o.s === ignore || o.top <= y + 0.05 || o.bot >= y + height || !this.near(o, x, z, r)) continue;
      const lx = this.lx(o, x, z), lz = this.lz(o, x, z);
      if (Math.hypot(lx - clamp(lx, -o.s.h.x, o.s.h.x), lz - clamp(lz, -o.s.h.z, o.s.h.z)) < r) return true;
    }
    return false;
  }
  /** Nearest vertical face in front of `p` that spans hand height. */
  face(p: V3, dx: number, dz: number, reach: number, ignore?: Solid): Face | null {
    let best: Face | null = null;
    for (const o of this.all) {
      if (o.s === ignore || o.top <= p.y + 0.45 || o.bot >= p.y + 1.7 || !this.near(o, p.x, p.z, reach)) continue;
      const lx = this.lx(o, p.x, p.z), lz = this.lz(o, p.x, p.z), { x: hx, z: hz } = o.s.h;
      for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const dist = ax ? ax * lx - hx : az * lz - hz;
        if (dist < -0.05 || dist > reach || (ax ? Math.abs(lz) > hz + 0.1 : Math.abs(lx) > hx + 0.1)) continue;
        const nx = ax * o.cos + az * o.sin, nz = -ax * o.sin + az * o.cos;
        if (-(dx * nx + dz * nz) < 0.5) continue;
        if (!best || dist < best.dist) best = { s: o.s, nx, nz, dist, top: o.top, thick: 2 * (ax ? hx : hz) };
      }
    }
    return best;
  }
  /** Tangential offset along a face and its half width: used to clamp or wrap corners while climbing. */
  along(s: Solid, nx: number, nz: number, p: V3) {
    const cos = Math.cos(s.yaw), sin = Math.sin(s.yaw), tx = -nz, tz = nx;
    const onX = Math.abs(nx * cos - nz * sin) > 0.7;
    return { off: (p.x - s.c.x) * tx + (p.z - s.c.z) * tz, half: onX ? s.h.z : s.h.x, depth: onX ? s.h.x : s.h.z, tx, tz };
  }
  /** Closest standable point on each top surface to a probe point. */
  tops(x: number, z: number, r: number, fn: (px: number, y: number, pz: number, s: Solid) => void) {
    for (const o of this.all) {
      if (!this.near(o, x, z, r)) continue;
      const ix = Math.min(0.45, o.s.h.x), iz = Math.min(0.45, o.s.h.z);
      const lx = clamp(this.lx(o, x, z), -o.s.h.x + ix, o.s.h.x - ix), lz = clamp(this.lz(o, x, z), -o.s.h.z + iz, o.s.h.z - iz);
      fn(this.wx(o, lx, lz), o.top, this.wz(o, lx, lz), o.s);
    }
  }
  /** Fraction along a->b of the first hit, or 1 when clear. */
  ray(a: V3, b: V3, pad = 0): number {
    let best = 1;
    for (const o of this.all) {
      const ax = this.lx(o, a.x, a.z), az = this.lz(o, a.x, a.z), bx = this.lx(o, b.x, b.z), bz = this.lz(o, b.x, b.z);
      let t0 = 0, t1 = best, ok = true;
      for (const [s, e, h] of [[ax, bx, o.s.h.x + pad], [a.y - o.s.c.y, b.y - o.s.c.y, o.s.h.y + pad], [az, bz, o.s.h.z + pad]]) {
        const d = e - s;
        if (Math.abs(d) < 1e-9) { if (Math.abs(s) > h) { ok = false; break; } continue; }
        const u = (-h - s) / d, w = (h - s) / d;
        t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w));
        if (t0 > t1) { ok = false; break; }
      }
      if (ok && t0 < best) best = t0;
    }
    return best;
  }
}
