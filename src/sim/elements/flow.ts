import type { V3, Zone } from '../types.ts';
import type { World } from '../world.ts';
import { clamp, DT } from '../math.ts';

/** Water that runs. It finds its own way over whatever the level is built of, fills what is hollow, and goes round or over what is put in it. */
export interface Brook {
  id: string; /** What it may cover. The bed is read from the level's own solids; the bottom of the zone is where the search for a floor ends. */ zone: Zone;
  /** Where water wells up, and how much: cubic metres a second. */ from: { p: V3; rate: number; r?: number }[];
  /** Seconds it has already been running when the level opens. Default 90. */ settled?: number;
  /** How near he must come, along the ground and in height, for it to be reckoned. Further off it keeps the shape it had and only looks as if it ran. */ wakes?: number;
}
export const F = { cell: 0.5, g: 9.8, /** Share of its speed the bed takes each second. */ drag: 0.6, thin: 0.02, /** Deep enough to take up, wade in and drown a fire. */ wades: 0.12, /** Speed times depth that takes a man off his feet. */ sweeps: 1.1, near: 70, fastest: 7 } as const;

const SETTLED = new WeakMap<Brook, Float32Array[]>();

/** Columns of water joined by pipes: what stands higher runs to what stands lower. Fixed ticks, no chance in it. */
export class Course {
  readonly s: Brook; readonly w: number; readonly d: number; readonly x0: number; readonly z0: number;
  /** Floor under each column, and what has been set on it. */ readonly bed: Float32Array; readonly rise: Float32Array; readonly deep: Float32Array;
  /** Speed of the water, metres a second. */ readonly vx: Float32Array; readonly vz: Float32Array;
  private e: Float32Array; private o: Float32Array; private feeds: { i: number; k: number }[] = []; /** Counts up when the water has moved: for the picture. */ beat = 0;
  constructor(s: Brook, world: World) {
    this.s = s; const z = s.zone, c = F.cell; this.w = Math.round(z.h.x * 2 / c); this.d = Math.round(z.h.z * 2 / c); this.x0 = z.c.x - z.h.x; this.z0 = z.c.z - z.h.z; const n = this.w * this.d, a = () => new Float32Array(n); this.bed = a(); this.rise = a(); this.deep = a(); this.vx = a(); this.vz = a(); this.e = a(); this.o = a();
    for (let k = 0; k < this.d; k++) for (let i = 0; i < this.w; i++) this.bed[k * this.w + i] = world.ground(this.x0 + (i + 0.5) * c, this.z0 + (k + 0.5) * c, z.c.y + z.h.y, 0)?.y ?? z.c.y - z.h.y;
    this.rise.set(this.bed);
    for (const f of s.from) { const near: number[] = [], r = f.r ?? 1; for (let k = 0; k < this.d; k++) for (let i = 0; i < this.w; i++) if (Math.hypot(this.x0 + (i + 0.5) * c - f.p.x, this.z0 + (k + 0.5) * c - f.p.z) < r) near.push(k * this.w + i); for (const i of near) this.feeds.push({ i, k: f.rate / near.length / (c * c) }); }
    // A level is opened many times, and its water has always run the same way before anyone came.
    const was = SETTLED.get(s); if (was && was[0].length === n) this.load(was); else { for (let t = 0; t < (s.settled ?? 90) * 60; t++) this.step(); SETTLED.set(s, this.save()); }
  }
  index(x: number, z: number) { const i = Math.floor((x - this.x0) / F.cell), k = Math.floor((z - this.z0) / F.cell); return i < 0 || k < 0 || i >= this.w || k >= this.d ? -1 : k * this.w + i; }
  /** What stands in the water now: stones, ice. Whatever is not listed is gone. */
  dam(blocks: readonly { p: V3; r: number; top: number }[]) {
    this.rise.set(this.bed); const c = F.cell;
    for (const b of blocks) { const a = Math.max(0, Math.floor((b.p.x - b.r - this.x0) / c)), A = Math.min(this.w - 1, Math.floor((b.p.x + b.r - this.x0) / c)), q = Math.max(0, Math.floor((b.p.z - b.r - this.z0) / c)), Q = Math.min(this.d - 1, Math.floor((b.p.z + b.r - this.z0) / c)); for (let k = q; k <= Q; k++) for (let i = a; i <= A; i++) if (Math.hypot(this.x0 + (i + 0.5) * c - b.p.x, this.z0 + (k + 0.5) * c - b.p.z) <= b.r) { const j = k * this.w + i; this.rise[j] = Math.max(this.rise[j], b.top); } }
  }
  step() {
    const { w, d, rise: b, deep: h, e, o } = this, c = F.cell, keep = 1 - F.drag * DT, pull = F.g * DT / c, most = F.fastest; this.beat++;
    for (const f of this.feeds) h[f.i] += f.k * DT;
    // Each joint between two columns carries a speed, driven by the difference of their surfaces.
    for (let k = 0; k < d; k++) for (let i = 0; i < w; i++) {
      const j = k * w + i, H = b[j] + h[j];
      if (i < w - 1) { const q = j + 1, G = b[q] + h[q], top = Math.max(b[j], b[q]); e[j] = Math.max(H, G) - top < F.thin ? 0 : clamp((e[j] + (H - G) * pull) * keep, -most, most); }
      if (k < d - 1) { const q = j + w, G = b[q] + h[q], top = Math.max(b[j], b[q]); o[j] = Math.max(H, G) - top < F.thin ? 0 : clamp((o[j] + (H - G) * pull) * keep, -most, most); }
    }
    // Nobody gives more than he has.
    const vx = this.vx, vz = this.vz, share = DT / c; vx.fill(0); // vx holds what each column gives away, for a moment
    const give = (j: number, q: number, u: number) => { const top = Math.max(b[j], b[q]), from = u > 0 ? j : q; return Math.max(0, b[from] + h[from] - top) * Math.abs(u) * share; };
    for (let k = 0; k < d; k++) for (let i = 0; i < w; i++) { const j = k * w + i; if (i < w - 1 && e[j]) vx[e[j] > 0 ? j : j + 1] += give(j, j + 1, e[j]); if (k < d - 1 && o[j]) vx[o[j] > 0 ? j : j + w] += give(j, j + w, o[j]); }
    for (let j = 0; j < vx.length; j++) vz[j] = vx[j] > h[j] && vx[j] > 0 ? h[j] / vx[j] : 1; const lim = vz, add = vx; add.fill(0);
    for (let k = 0; k < d; k++) for (let i = 0; i < w; i++) {
      const j = k * w + i;
      if (i < w - 1 && e[j]) { const s = e[j] > 0 ? j : j + 1, t = s === j ? j + 1 : j, m = give(j, j + 1, e[j]) * lim[s]; add[t] += m; add[s] -= m; }
      if (k < d - 1 && o[j]) { const s = o[j] > 0 ? j : j + w, t = s === j ? j + w : j, m = give(j, j + w, o[j]) * lim[s]; add[t] += m; add[s] -= m; }
    }
    for (let j = 0; j < h.length; j++) h[j] = Math.max(0, h[j] + add[j]);
    for (let k = 0; k < d; k++) for (let i = 0; i < w; i++) {
      const j = k * w + i; // the rim of the zone is a brink: what comes there is gone
      if (i === 0 || k === 0 || i === w - 1 || k === d - 1) h[j] *= 0.9;
      const wet = h[j] > F.thin; vx[j] = wet ? ((i > 0 ? e[j - 1] : 0) + e[j]) / 2 : 0; vz[j] = wet ? ((k > 0 ? o[j - w] : 0) + o[j]) / 2 : 0;
    }
  }
  /** The water at a place, or null where it is dry. `y` is its surface. */
  at(x: number, z: number): { y: number; deep: number; vx: number; vz: number } | null { const j = this.index(x, z); return j < 0 || this.deep[j] < F.thin ? null : { y: this.rise[j] + this.deep[j], deep: this.deep[j], vx: this.vx[j], vz: this.vz[j] }; }
  /** Takes out as much as it can of `m` cubic metres round a place. */
  dip(x: number, z: number, m: number) { const j = this.index(x, z); if (j >= 0) this.deep[j] = Math.max(0, this.deep[j] - m / (F.cell * F.cell)); }
  /** How much water there is in all, in cubic metres. */
  get volume() { let v = 0; for (const h of this.deep) v += h; return v * F.cell * F.cell; }
  save() { return [this.deep, this.e, this.o].map(a => a.slice()); }
  load(s: Float32Array[]) { this.deep.set(s[0]); this.e.set(s[1]); this.o.set(s[2]); }
}
