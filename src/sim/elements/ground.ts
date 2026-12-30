import type { V3, Zone } from '../types.ts';
import { clamp, rng } from '../math.ts';

/** Ground that burns: dry grass, thorn, pitch, spilt oil. Fire runs through it cell by cell, faster before the wind and slower against it. */
export interface Tinder {
  id: string; /** Its middle lies on the ground; the height only says how far above the floor it still counts. */ zone: Zone; kind: 'grass' | 'pitch';
  /** Metres per second in still air. Default grass 1.1, pitch 2.2. A wind of strength 10 along the front trebles it. */ speed?: number;
  /** Seconds a cell burns. Default grass 5, pitch 14. */ burns?: number;
  /** Damage a second to feet in it. Default 26. */ dps?: number;
  /** Where it catches when a `switch` action turns `id` on. */ spark?: V3;
  /** Already alight at the start. */ lit?: boolean;
}
export const NEVER = 1e9; const KINDS = { grass: { speed: 1.1, burns: 5 }, pitch: { speed: 2.2, burns: 14 } } as const;
/** Sixteen ways a flame can step, so that a front stays round. */
const STEPS: [number, number, number][] = []; for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) if ((x || z) && (Math.abs(x) !== 2 || Math.abs(z) !== 2) && !(x % 2 === 0 && z % 2 === 0)) STEPS.push([x, z, Math.hypot(x, z)]);
export const CELL = 0.5;

export class Patch {
  readonly w: number; readonly d: number; readonly x0: number; readonly z0: number; readonly y: number; readonly t: Tinder;
  /** When each cell catches fire, in ground time. NEVER until a neighbour or a spark sets it; may lie a little in the future. */
  readonly lit: Float64Array; readonly wet: Float32Array; private dry: Float32Array; private front: number[] = []; readonly speed: number; readonly burns: number; readonly dps: number;
  constructor(t: Tinder, seed: number) {
    this.t = t;
    const z = t.zone, k = KINDS[t.kind]; this.w = Math.max(1, Math.round(z.h.x * 2 / CELL)); this.d = Math.max(1, Math.round(z.h.z * 2 / CELL)); this.x0 = z.c.x - z.h.x; this.z0 = z.c.z - z.h.z; this.y = z.c.y;
    this.speed = t.speed ?? k.speed; this.burns = t.burns ?? k.burns; this.dps = t.dps ?? 26; const r = rng(seed); this.lit = new Float64Array(this.w * this.d).fill(NEVER); this.wet = new Float32Array(this.lit.length); this.dry = Float32Array.from(this.lit, () => 0.7 + r() * 0.75);
  }
  index(x: number, z: number) { const i = Math.floor((x - this.x0) / CELL), k = Math.floor((z - this.z0) / CELL); return i < 0 || k < 0 || i >= this.w || k >= this.d ? -1 : k * this.w + i; }
  /** Calls `fn` for each cell whose middle is within `r`. */
  private within(p: V3, r: number, fn: (i: number) => void) {
    const a = Math.max(0, Math.floor((p.x - r - this.x0) / CELL)), b = Math.min(this.w - 1, Math.floor((p.x + r - this.x0) / CELL)), c = Math.max(0, Math.floor((p.z - r - this.z0) / CELL)), e = Math.min(this.d - 1, Math.floor((p.z + r - this.z0) / CELL));
    for (let k = c; k <= e; k++) for (let i = a; i <= b; i++) if (Math.hypot(this.x0 + (i + 0.5) * CELL - p.x, this.z0 + (k + 0.5) * CELL - p.z) <= Math.max(r, CELL * 0.75)) fn(k * this.w + i);
  }
  near(p: V3) { const z = this.t.zone; return Math.abs(p.y - z.c.y) <= z.h.y; }
  ignite(p: V3, r: number, now: number) { if (this.near(p)) this.within(p, r, i => { if (this.lit[i] > now && this.wet[i] < 0.5) { if (this.lit[i] === NEVER) this.front.push(i); this.lit[i] = now; } }); }
  /** Puts out what burns there and leaves the ground too wet to catch until it dries. */
  douse(p: V3, r: number, now: number) { if (this.near(p)) this.within(p, r, i => { this.wet[i] = 1; if (this.lit[i] !== NEVER && now - this.lit[i] < this.burns) this.lit[i] = this.lit[i] > now ? NEVER : now - this.burns; }); }
  /** Cells whose middle is within `r`, with where they are. */
  cells(p: V3, r: number) { const out: { i: number; x: number; z: number }[] = []; this.within(p, r, i => out.push({ i, x: this.x0 + (i % this.w + 0.5) * CELL, z: this.z0 + (Math.floor(i / this.w) + 0.5) * CELL })); return out; }
  /** Sets alight the cells ahead of this one, one after another, as fast as a gust carries flame. */
  catchLater(x: number, z: number, d: { x: number; z: number }, far: number, now: number) { for (let s = CELL; s <= far; s += CELL) { const i = this.index(x + d.x * s, z + d.z * s), at = now + s / 9; if (i < 0 || this.wet[i] >= 0.5 || this.lit[i] <= at) continue; if (this.lit[i] === NEVER) this.front.push(i); this.lit[i] = at; } }
  burning(i: number, now: number) { const a = now - this.lit[i]; return i >= 0 && a >= 0 && a < this.burns; }
  get alight() { return this.front.length > 0; }
  step(now: number, wind: V3, dt: number) {
    for (let i = 0; i < this.wet.length; i++) if (this.wet[i] > 0) this.wet[i] = Math.max(0, this.wet[i] - dt / 20);
    if (!this.front.length) return; const next: number[] = [], { w, d, lit } = this;
    for (const i of this.front) {
      if (lit[i] === NEVER) continue; if (lit[i] > now) { next.push(i); continue; } if (this.wet[i] >= 0.5) { lit[i] = now - this.burns; continue; }
      const x = i % w, z = (i - x) / w;
      for (const [sx, sz, len] of STEPS) {
        const nx = x + sx, nz = z + sz; if (nx < 0 || nz < 0 || nx >= w || nz >= d) continue; const n = nz * w + nx; if (lit[n] <= now || this.wet[n] >= 0.5) continue;
        // The front leans on the wind: quick before it, slow against it.
        const lean = clamp(1 + (wind.x * sx + wind.z * sz) / len * 0.2, 0.25, 5), at = lit[i] + len * CELL / (this.speed * lean * this.dry[n]);
        if (at < lit[n]) { if (lit[n] === NEVER) next.push(n); lit[n] = at; }
      }
    }
    this.front = next;
  }
  /** For the picture: seconds since this cell caught (negative: about to), or null. */
  age(i: number, now: number) { return this.lit[i] === NEVER ? null : now - this.lit[i]; }
  save() { return { lit: this.lit.slice(), wet: this.wet.slice(), front: [...this.front] }; }
  load(s: ReturnType<Patch['save']>) { this.lit.set(s.lit); this.wet.set(s.wet); this.front = [...s.front]; }
}

/** All the burning ground of a level. Pure and deterministic: the picture follows it and never leads. */
export class Ground {
  readonly patches: Patch[]; now = 0; private beat = 0;
  constructor(tinder: readonly Tinder[] = [], seed = 1) { this.patches = tinder.map((t, i) => new Patch(t, seed * 977 + i * 131)); tinder.forEach(t => { if (t.lit) this.spark(t.id); }); }
  spark(id: string) { const q = this.patches.find(p => p.t.id === id); if (q) q.ignite(q.t.spark ?? q.t.zone.c, 0.6, this.now); return !!q; }
  ignite(p: V3, r = 0.5) { for (const q of this.patches) q.ignite(p, r, this.now); }
  douse(p: V3, r = 0.5) { for (const q of this.patches) q.douse(p, r, this.now); }
  /** A gust along `d` (unit) from `p`: whatever burns before it throws its flame on ahead, up to `far` metres. */
  fan(p: V3, d: { x: number; z: number }, len: number, far: number) {
    for (const q of this.patches) if (q.alight && q.near(p)) for (const a of q.cells(p, len)) { const dx = a.x - p.x, dz = a.z - p.z, l = Math.hypot(dx, dz) || 1; if (q.burning(a.i, this.now) && (dx * d.x + dz * d.z) / l > 0.7) q.catchLater(a.x, a.z, d, far, this.now); }
  }
  /** The nearest thing burning on the ground within `r`. */
  nearest(p: V3, r: number): V3 | null {
    let best: V3 | null = null, bd = Infinity; for (const q of this.patches) if (q.near(p)) for (const a of q.cells(p, r)) if (q.burning(a.i, this.now)) { const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < bd) { bd = d; best = { x: a.x, y: q.y, z: a.z }; } } return best;
  }
  /** Damage a second to feet at `p`: 0 where nothing burns. */
  heat(p: V3) { let h = 0; for (const q of this.patches) if (q.alight || this.now > 0) { if (q.near(p) && q.burning(q.index(p.x, p.z), this.now)) h = Math.max(h, q.dps); } return h; }
  step(dt: number, windAt: (p: V3) => V3) { if (!this.patches.length) return; this.now += dt; this.beat += dt; if (this.beat < 0.1) return; for (const q of this.patches) q.step(this.now, windAt(q.t.zone.c), this.beat); this.beat = 0; }
  save() { return { now: this.now, patches: this.patches.map(p => p.save()) }; }
  load(s: ReturnType<Ground['save']>) { this.now = s.now; s.patches.forEach((p, i) => this.patches[i].load(p)); }
}
