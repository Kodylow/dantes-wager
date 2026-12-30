import type { Solid, V3 } from './types.ts';
import { clamp } from './math.ts';

export interface Face { s: Solid; nx: number; nz: number; dist: number; top: number; thick: number }
interface S { s: Solid; cos: number; sin: number; top: number; bot: number; r: number; on: boolean; stamp: number; /** A sheet that can have holes in it. */ thin?: boolean }

const CELL = 8;
/** Collision world of yaw-rotated boxes. Still solids sit in a grid of 8 m columns; movers and very wide solids are always checked. */
export class World {
  private all: S[] = []; private byId = new Map<string, S>(); private grid = new Map<number, S[]>(); private always: S[] = []; private stamp = 0;
  private q0: S[] = [];
  /** Where the thin solids are broken through. */ private holed: ((x: number, z: number) => boolean) | null = null;
  /** These solids are a sheet: nobody stands on them where `open` says so, and whoever is beneath their top is in the water and not in a wall. */
  pierce(ids: Iterable<string>, open: (x: number, z: number) => boolean) { this.holed = open; for (const id of ids) { const o = this.byId.get(id); if (o) o.thin = true; } }
  /** `moving` names solids that `place` will move. They are copied, so level data is never written to. */
  constructor(solids: Solid[], moving: Iterable<string> = []) {
    const mv = new Set(moving);
    for (const src of solids) {
      const m = mv.has(src.id), s = m ? { ...src, c: { ...src.c } } : src;
      const o: S = { s, cos: Math.cos(s.yaw), sin: Math.sin(s.yaw), top: s.c.y + s.h.y, bot: s.c.y - s.h.y, r: Math.hypot(s.h.x, s.h.z), on: !s.off, stamp: 0 };
      this.all.push(o); this.byId.set(s.id, o);
      const ex = Math.abs(s.h.x * o.cos) + Math.abs(s.h.z * o.sin), ez = Math.abs(s.h.x * o.sin) + Math.abs(s.h.z * o.cos);
      const x0 = Math.floor((s.c.x - ex) / CELL), x1 = Math.floor((s.c.x + ex) / CELL), z0 = Math.floor((s.c.z - ez) / CELL), z1 = Math.floor((s.c.z + ez) / CELL);
      if (m || (x1 - x0 + 1) * (z1 - z0 + 1) > 256) { this.always.push(o); continue; }
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = this.key(i, j), c = this.grid.get(k); if (c) c.push(o); else this.grid.set(k, [o]); }
    }
  }
  private key(i: number, j: number) { return (i + 32768) * 65536 + (j + 32768); }
  /** Solids that are present and might touch a circle. Fills and returns `out`. */
  private query(x: number, z: number, r: number, out: S[] = this.q0): S[] {
    out.length = 0; const st = ++this.stamp;
    for (const o of this.always) if (o.on && this.near(o, x, z, r)) out.push(o);
    const x1 = Math.floor((x + r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let i = Math.floor((x - r) / CELL); i <= x1; i++) for (let j = Math.floor((z - r) / CELL); j <= z1; j++) {
      const c = this.grid.get(this.key(i, j)); if (!c) continue;
      for (const o of c) if (o.stamp !== st) { o.stamp = st; if (o.on && this.near(o, x, z, r)) out.push(o); }
    }
    return out;
  }
  /** The live solid: for a mover its `c` is the current centre. */
  solid(id: string): Solid | undefined { return this.byId.get(id)?.s; }
  present(id: string) { return this.byId.get(id)?.on ?? false; }
  enable(id: string, on: boolean) { const o = this.byId.get(id); if (o) o.on = on; }
  /** Bring in a solid that its owner moves: call `place` after changing it. It is kept, not copied. */
  add(s: Solid) { const o: S = { s, cos: Math.cos(s.yaw), sin: Math.sin(s.yaw), top: s.c.y + s.h.y, bot: s.c.y - s.h.y, r: Math.hypot(s.h.x, s.h.z), on: !s.off, stamp: 0 }; this.all.push(o); this.byId.set(s.id, o); this.always.push(o); }
  /** Take out a solid that `add` brought in. */
  remove(id: string) { const o = this.byId.get(id); if (!o) return; this.byId.delete(id); this.all = this.all.filter(q => q !== o); this.always = this.always.filter(q => q !== o); }
  /** Move a solid that was named in `moving`, or brought in with `add`. */
  place(id: string, c: V3, yaw?: number) { const o = this.byId.get(id)!; if (yaw !== undefined && yaw !== o.s.yaw) o.s.yaw = yaw; o.cos = Math.cos(o.s.yaw); o.sin = Math.sin(o.s.yaw); o.s.c.x = c.x; o.s.c.y = c.y; o.s.c.z = c.z; o.top = c.y + o.s.h.y; o.bot = c.y - o.s.h.y; }
  private near(o: S, x: number, z: number, r: number) { const dx = x - o.s.c.x, dz = z - o.s.c.z, m = o.r + r; return dx * dx + dz * dz <= m * m; }
  private lx(o: S, x: number, z: number) { return (x - o.s.c.x) * o.cos - (z - o.s.c.z) * o.sin; }
  private lz(o: S, x: number, z: number) { return (x - o.s.c.x) * o.sin + (z - o.s.c.z) * o.cos; }
  private wx(o: S, lx: number, lz: number) { return o.s.c.x + lx * o.cos + lz * o.sin; }
  private wz(o: S, lx: number, lz: number) { return o.s.c.z - lx * o.sin + lz * o.cos; }

  /** Highest surface at or below maxY under a small foot circle. */
  ground(x: number, z: number, maxY: number, r = 0.2): { y: number; s: Solid } | null {
    let y = -Infinity, s: Solid | null = null;
    for (const o of this.query(x, z, r)) {
      if (o.top > maxY || o.top <= y || o.thin && this.holed!(x, z)) continue;
      if (Math.abs(this.lx(o, x, z)) <= o.s.h.x + r && Math.abs(this.lz(o, x, z)) <= o.s.h.z + r) { y = o.top; s = o.s; }
    }
    return s ? { y, s } : null;
  }
  /** Lowest underside at or above minY over a small head circle, or Infinity. */
  ceiling(x: number, z: number, minY: number, r = 0.2): number {
    let y = Infinity;
    for (const o of this.query(x, z, r)) if (!o.thin && o.bot >= minY && o.bot < y && Math.abs(this.lx(o, x, z)) <= o.s.h.x + r && Math.abs(this.lz(o, x, z)) <= o.s.h.z + r) y = o.bot;
    return y;
  }
  /** How far a cylinder reaches into one solid, 0 when clear. */
  depth(id: string, p: V3, r: number, height: number, step: number): number {
    const o = this.byId.get(id); if (!o?.on || o.thin || o.top <= p.y + step || o.bot >= p.y + height || !this.near(o, p.x, p.z, r)) return 0;
    const lx = this.lx(o, p.x, p.z), lz = this.lz(o, p.x, p.z), { x: hx, z: hz } = o.s.h, d = Math.hypot(lx - clamp(lx, -hx, hx), lz - clamp(lz, -hz, hz));
    return d > 0 ? Math.max(0, r - d) : r + Math.min(hx - Math.abs(lx), hz - Math.abs(lz));
  }
  /** Is the point over (or under) this solid's footprint, widened by r? */
  over(id: string, x: number, z: number, r: number): boolean {
    const o = this.byId.get(id); return !!o?.on && Math.abs(this.lx(o, x, z)) <= o.s.h.x + r && Math.abs(this.lz(o, x, z)) <= o.s.h.z + r;
  }
  /** Push a standing cylinder out of walls. Solids whose top is within `step` of the feet are walked onto, not blocked. */
  push(p: V3, r: number, height: number, step: number, only?: string): boolean {
    let hit = false;
    for (let pass = 0; pass < 2; pass++) for (const o of this.query(p.x, p.z, r + 0.5)) {
      if (o.thin || only && o.s.id !== only || o.top <= p.y + step + 1e-4 || o.bot >= p.y + height || !this.near(o, p.x, p.z, r)) continue;
      const lx = this.lx(o, p.x, p.z), lz = this.lz(o, p.x, p.z), { x: hx, z: hz } = o.s.h;
      const cx = clamp(lx, -hx, hx), cz = clamp(lz, -hz, hz);
      let dx = lx - cx, dz = lz - cz; const d = Math.hypot(dx, dz);
      if (d >= r) continue;
      // Already underneath something at head height: it is a ceiling, not a wall. Shoving would fling the body to its far edge.
      if (d < 1e-6 && o.bot > p.y + 1.1) continue;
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
    for (const o of this.query(x, z, r)) {
      if (o.thin || o.s === ignore || o.top <= y + 0.05 || o.bot >= y + height) continue;
      const lx = this.lx(o, x, z), lz = this.lz(o, x, z);
      if (Math.hypot(lx - clamp(lx, -o.s.h.x, o.s.h.x), lz - clamp(lz, -o.s.h.z, o.s.h.z)) < r) return true;
    }
    return false;
  }
  /** Nearest vertical face in front of `p` that spans hand height. */
  face(p: V3, dx: number, dz: number, reach: number, ignore?: Solid): Face | null {
    let best: Face | null = null;
    for (const o of this.query(p.x, p.z, reach)) {
      if (o.thin || o.s === ignore || o.top <= p.y + 0.45 || o.bot >= p.y + 1.7) continue;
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
    for (const o of this.query(x, z, r, [])) {
      const ix = Math.min(0.45, o.s.h.x), iz = Math.min(0.45, o.s.h.z);
      const lx = clamp(this.lx(o, x, z), -o.s.h.x + ix, o.s.h.x - ix), lz = clamp(this.lz(o, x, z), -o.s.h.z + iz, o.s.h.z - iz);
      fn(this.wx(o, lx, lz), o.top, this.wz(o, lx, lz), o.s);
    }
  }
  /** Fraction along a->b of the first hit, or 1 when clear. */
  ray(a: V3, b: V3, pad = 0): number {
    let best = 1; const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, half = Math.hypot(b.x - a.x, b.z - a.z) / 2 + pad * 1.5;
    for (const o of this.all) {
      if (!o.on || !this.near(o, mx, mz, half)) continue;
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
