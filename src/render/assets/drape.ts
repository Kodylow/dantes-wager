/** Cloth that is worn: a grid of points cut from a flat pattern (tools/cloth), hung on a body. No three.js here, so that it can be tested and timed by itself.
 *  Its lengths are those of the pattern, wider than the space it hangs in, so its folds are its own: they come, travel and go as he moves. Every step it falls, is pushed by the air it moves through, is held to its lengths, and is kept out of him. */
export interface Cut {
  rows: number; cols: number; /** The last row is sewn to itself down the middle: a hood. */ sewn?: boolean;
  /** Where each point is when the garment hangs still on him, x y z, in the pose it was hung in. */ at: Float32Array;
  /** How strongly it is drawn to where his bones would carry it, 0 to 1 a hundredth of a second. 1 is sewn fast. */ hold: Float32Array;
  /** How far it may be from there, in metres, and how far behind it, towards his body. With `behind` of 1 or more the leash only keeps it from lifting: that part lies under other cloth. */ leash: Float32Array; behind: number;
  /** Lengths in the pattern: along each row (rows * (cols - 1)), down each column ((rows - 1) * cols), and both ways across each square. */ along: Float32Array; down: Float32Array; cross: Float32Array; back: Float32Array;
  /** 0 to 1: how much it minds being folded. */ stiff: number; /** How hard the air takes hold of it. */ air: number; /** What is sewn to him nearly everywhere needs only half the steps. */ calm?: boolean; /** What is sewn on as a stiff patch, as [first row, last row, first column, last column]: folds go round it. */ patch?: readonly (readonly number[])[];
}
/** Part of him that cloth may not enter: a rod with round ends, in the world. */
export interface Rod { ax: number; ay: number; az: number; bx: number; by: number; bz: number; r: number }
const G = 9.8, BEAT = /* The same at 60 pictures a second and at 120. */ 1 / 120;
export class Drape {
  readonly cut: Cut; readonly n: number; /** Where it is, x y z. */ readonly p: Float64Array; private o: Float64Array; private v: Float64Array; private u: Float64Array; /** Where his bones would have it now, which way is out there, and where that was a frame ago. */ readonly goal: Float64Array; readonly out: Float64Array; private was: Float64Array;
  private a: Int32Array; private b: Int32Array; private l: Float64Array; private pull: Float64Array; private push: Float64Array; /** How much of each thread's correction falls to either end: none to one that is sewn fast. */ private wa: Float64Array; private wb: Float64Array; private hold: Float64Array; private reach: Float64Array; private top: Int32Array; private fresh = true; private owed = 0; private beat: number; private t = 0;
  constructor(cut: Cut) {
    this.cut = cut; const STEP = this.beat = cut.calm ? 2 * BEAT : BEAT, { rows: R, cols: C } = cut, n = this.n = R * C; this.p = new Float64Array(n * 3); this.o = new Float64Array(n * 3); this.v = new Float64Array(n * 3); this.u = new Float64Array(n * 3); this.goal = Float64Array.from(cut.at); this.out = new Float64Array(n * 3); this.was = new Float64Array(n * 3); this.hold = Float64Array.from(cut.hold, h => h >= 1 ? 1 : 1 - (1 - h) ** (STEP * 100));
    const a: number[] = [], b: number[] = [], l: number[] = [], u: number[] = [], w: number[] = [], add = (i: number, j: number, d: number, pull: number, push: number) => { if (cut.hold[i]! >= 1 && cut.hold[j]! >= 1) return; a.push(i); b.push(j); l.push(d); u.push(pull); w.push(push); }, bend = (r: number, c: number, r2: number, c2: number) => cut.patch?.some(([a, b, d, e]) => Math.min(r, r2) >= a! && Math.max(r, r2) <= b! && Math.min(c, c2) >= d! && Math.max(c, c2) <= e!) ? 0.9 : cut.stiff;
    // From the top down, so that what holds a row up is settled before the row is.
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) { const i = r * C + c; if (r) add(i - C, i, cut.down[(r - 1) * C + c]!, 1, 0.8); if (r > 1) add(i - 2 * C, i, cut.down[(r - 1) * C + c]! + cut.down[(r - 2) * C + c]!, 0, bend(r - 2, c, r, c)); }
      for (let c = 0; c < C - 1; c++) { const i = r * C + c; add(i, i + 1, cut.along[r * (C - 1) + c]!, 1, 0.8); if (c) add(i - 1, i + 1, cut.along[r * (C - 1) + c]! + cut.along[r * (C - 1) + c - 1]!, 0, bend(r, c - 1, r, c + 1)); if (r) { add(i - C, i + 1, cut.cross[(r - 1) * (C - 1) + c]!, 0.25, 0.12); add(i + 1 - C, i, cut.back[(r - 1) * (C - 1) + c]!, 0.25, 0.12); } }
    }
    this.a = Int32Array.from(a); this.b = Int32Array.from(b); this.l = Float64Array.from(l); this.pull = Float64Array.from(u); this.push = Float64Array.from(w); const loose = (i: number) => cut.hold[i]! >= 1 ? 0 : 1; this.wa = Float64Array.from(a, (i, k) => loose(i) / (loose(i) + loose(b[k]!))); this.wb = Float64Array.from(this.wa, x => 1 - x);
    // However hard it is flung, no point gets further from where it is sewn on than its own length of cloth.
    this.top = new Int32Array(n).fill(-1); this.reach = new Float64Array(n); for (let c = 0; c < C; c++) { let s = -1, d = 0; for (let r = 0; r < R; r++) { const i = r * C + c; if (r) d += cut.down[(r - 1) * C + c]!; if (cut.hold[i]! >= 1) { s = i; d = 0; } this.top[i] = s; this.reach[i] = d * 1.02; } }
  }
  /** After a teleport, or when he appears. */
  reset() { this.fresh = true; }
  /** `goal` must be set, for where he is at the end of `dt`. */
  update(dt: number, wind: { x: number; y: number; z: number }, rods: readonly Rod[], floor = -1e9, its = 2) {
    const { p, o, v, goal, was, n } = this; if (this.fresh) { this.fresh = false; p.set(goal); v.fill(0); was.set(goal); for (let i = 0; i < 60; i++) this.step(this.beat, 1, wind, rods, floor, its); }
    /* Its speed is how far it was put right in a step, divided by the step: over next to no time that is a gale. So the time is kept for the next picture. */ dt += this.owed; if (dt < 0.002) { this.owed = Math.max(0, dt); return; } this.owed = 0; /* A slow machine takes longer steps, not more of them, or the cloth would make it slower still. */ const most = this.cut.calm ? 2 : 4, k = Math.max(1, Math.min(most, Math.ceil(dt / this.beat - 0.01))), h = Math.min(dt, 1 / 24) / k; for (let i = 1; i <= k; i++) this.step(h, i / k, wind, rods, floor, its); was.set(goal); void o; void n;
  }
  /** How it is moving, and its lie, for tests: the most any thread is stretched past its length. */
  strain(): number { let m = 0; for (let k = 0; k < this.a.length; k++) if (this.pull[k] === 1) { const i = this.a[k]! * 3, j = this.b[k]! * 3, p = this.p; m = Math.max(m, Math.hypot(p[i]! - p[j]!, p[i + 1]! - p[j + 1]!, p[i + 2]! - p[j + 2]!) / this.l[k]! - 1); } return m; }
  private step(h: number, at: number, wind: { x: number; y: number; z: number }, rods: readonly Rod[], floor: number, its: number) {
    const { p, o, v, goal, was, out, n, hold } = this, { rows: R, cols: C, air, leash, behind } = this.cut; this.t += h; const gust = 0.7 + 0.35 * Math.sin(this.t * 1.7) + 0.2 * Math.sin(this.t * 4.3), wx = wind.x * gust, wy = wind.y * gust, wz = wind.z * gust;
    for (let r = 0, i = 0; r < R; r++) for (let c = 0; c < C; c++, i++) {
      const q = i * 3; o[q] = p[q]!; o[q + 1] = p[q + 1]!; o[q + 2] = p[q + 2]!; if (hold[i] === 1) { p[q] = was[q]! + (goal[q]! - was[q]!) * at; p[q + 1] = was[q + 1]! + (goal[q + 1]! - was[q + 1]!) * at; p[q + 2] = was[q + 2]! + (goal[q + 2]! - was[q + 2]!) * at; continue; }
      // The air pushes on its face and slides along it.
      const l = (c ? i - 1 : i) * 3, e = (c < C - 1 ? i + 1 : i) * 3, u = (r ? i - C : i) * 3, d = (r < R - 1 ? i + C : i) * 3, ax = p[e]! - p[l]!, ay = p[e + 1]! - p[l + 1]!, az = p[e + 2]! - p[l + 2]!, bx = p[d]! - p[u]!, by = p[d + 1]! - p[u + 1]!, bz = p[d + 2]! - p[u + 2]!; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const m = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= m; ny *= m; nz *= m;
      const rx = wx - v[q]!, ry = wy - v[q + 1]!, rz = wz - v[q + 2]!, f = nx * rx + ny * ry + nz * rz, s = Math.min(0.5, air * (0.35 + 0.22 * Math.abs(f)) * h) * f, g = air * 0.10 * h; v[q] = v[q]! + nx * s + rx * g; v[q + 1] = v[q + 1]! + ny * s + ry * g - G * h; v[q + 2] = v[q + 2]! + nz * s + rz * g; p[q] = p[q]! + v[q]! * h; p[q + 1] = p[q + 1]! + v[q + 1]! * h; p[q + 2] = p[q + 2]! + v[q + 2]! * h;
    }
    const { a, b, l, pull, push, wa, wb } = this, K = a.length;
    // At 120 Hz give free cloth an extra constraint pass to hold its shape.
    const passes = this.cut.calm ? its : its + 1;
    for (let it = 0; it < passes; it++) for (let k = 0; k < K; k++) {
      const x = a[k]! * 3, y = b[k]! * 3, dx = p[x]! - p[y]!, dy = p[x + 1]! - p[y + 1]!, dz = p[x + 2]! - p[y + 2]!, d2 = dx * dx + dy * dy + dz * dz, L = l[k]!, s = d2 > L * L ? pull[k]! : push[k]!; if (s === 0 || d2 < 1e-14) continue;
      const m = s * (1 - L / Math.sqrt(d2)), A = m * wa[k]!, B = m * wb[k]!; p[x] = p[x]! - dx * A; p[x + 1] = p[x + 1]! - dy * A; p[x + 2] = p[x + 2]! - dz * A; p[y] = p[y]! + dx * B; p[y + 1] = p[y + 1]! + dy * B; p[y + 2] = p[y + 2]! + dz * B;
    }
    if (this.cut.sewn) for (let c = 0, q = (R - 1) * C; c < C >> 1; c++) { const i = (q + c) * 3, j = (q + C - 1 - c) * 3; for (let e = 0; e < 3; e++) p[i + e] = p[j + e] = (p[i + e]! + p[j + e]!) / 2; }
    for (let i = 0; i < n; i++) {
      const w = hold[i]!; if (w === 1) continue; const q = i * 3; let x = p[q]!, y = p[q + 1]!, z = p[q + 2]!; const t = this.top[i]!; if (t >= 0) { const e = t * 3, dx = x - p[e]!, dy = y - p[e + 1]!, dz = z - p[e + 2]!, d = Math.sqrt(dx * dx + dy * dy + dz * dz), m = this.reach[i]!; if (d > m) { const s = m / d; x = p[e]! + dx * s; y = p[e + 1]! + dy * s; z = p[e + 2]! + dz * s; } }
      for (const c of rods) { const dx = c.bx - c.ax, dy = c.by - c.ay, dz = c.bz - c.az, ex = x - c.ax, ey = y - c.ay, ez = z - c.az, L = dx * dx + dy * dy + dz * dz; let k = L > 1e-9 ? (ex * dx + ey * dy + ez * dz) / L : 0; k = k < 0 ? 0 : k > 1 ? 1 : k; const fx = ex - dx * k, fy = ey - dy * k, fz = ez - dz * k, d2 = fx * fx + fy * fy + fz * fz; if (d2 >= c.r * c.r || d2 < 1e-9) continue; const d = Math.sqrt(d2), s = (c.r - d) / d, gx = fx * s, gy = fy * s, gz = fz * s; x += gx; y += gy; z += gz; /* Wool drags on what it lies on. */ const u = 0.25; o[q] = o[q]! + (x - o[q]!) * u; o[q + 1] = o[q + 1]! + (y - o[q + 1]!) * u; o[q + 2] = o[q + 2]! + (z - o[q + 2]!) * u; }
      if (w > 0 || leash[i]! < 9) {
        const gx = was[q]! + (goal[q]! - was[q]!) * at, gy = was[q + 1]! + (goal[q + 1]! - was[q + 1]!) * at, gz = was[q + 2]! + (goal[q + 2]! - was[q + 2]!) * at; x += (gx - x) * w; y += (gy - y) * w; z += (gz - z) * w; let dx = x - gx, dy = y - gy, dz = z - gz; const s = dx * out[q]! + dy * out[q + 1]! + dz * out[q + 2]!; if (behind >= 1) { const e = s - leash[i]!; if (e > 0) { dx -= out[q]! * e; dy -= out[q + 1]! * e; dz -= out[q + 2]! * e; } } else if (s < -behind) { const e = -behind - s; dx += out[q]! * e; dy += out[q + 1]! * e; dz += out[q + 2]! * e; }
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz), m = behind >= 1 ? 9 : leash[i]!, k = d > m ? m / d : 1; x = gx + dx * k; y = gy + dy * k; z = gz + dz * k;
      }
      if (y < floor + 0.012) { y = floor + 0.012; o[q] = o[q]! + (x - o[q]!) * 0.5; o[q + 2] = o[q + 2]! + (z - o[q + 2]!) * 0.5; } p[q] = x; p[q + 1] = y; p[q + 2] = z;
    }
    const inv = 0.999 / h, u = this.u; for (let q = 0; q < n * 3; q += 3) { let x = (p[q]! - o[q]!) * inv, y = (p[q + 1]! - o[q + 1]!) * inv, z = (p[q + 2]! - o[q + 2]!) * inv; const s = Math.sqrt(x * x + y * y + z * z); if (s > 14) { const k = 14 / s; x *= k; y *= k; z *= k; } u[q] = x; u[q + 1] = y; u[q + 2] = z; }
    // Wool rubs in itself: threads side by side soon move as one, so it swings with weight and does not shiver.
    const K1 = 1 - Math.exp(-h * 60); for (let r = 0, i = 0; r < R; r++) for (let c = 0; c < C; c++, i++) { const q = i * 3, a = (c ? i - 1 : i) * 3, b = (c < C - 1 ? i + 1 : i) * 3, d = (r ? i - C : i) * 3, e = (r < R - 1 ? i + C : i) * 3; for (let k = 0; k < 3; k++) { const w = u[q + k]!; v[q + k] = w + ((u[a + k]! + u[b + k]! + u[d + k]! + u[e + k]!) / 4 - w) * K1; } const s = Math.abs(v[q]!) + Math.abs(v[q + 1]!) + Math.abs(v[q + 2]!); if (s < 0.3) { const m = 1 - h * 12 * (1 - s / 0.3); v[q] = v[q]! * m; v[q + 1] = v[q + 1]! * m; v[q + 2] = v[q + 2]! * m; } }
  }
}
