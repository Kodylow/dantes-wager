import { DataTexture, LinearFilter, RGBAFormat, UnsignedByteType, Vector4 } from 'three/webgpu';
import { texture, uniform } from 'three/tsl';

/** Cells along one side, and metres each is wide. */
export const N = 96, CELL = 0.21;
const SPAN = N * CELL, at = (x: number, y: number) => y * N + x;
/** The mist that lies on the ground round the traveller, as a sheet of air that is really pushed about: whoever walks through it drives it before him, it closes behind him in eddies, a body that falls sends it off in a ring, and it slowly creeps back.
 *  Worked out by the processor, 96 by 96 cells, in a few tenths of a millisecond; the picture of the mist (post/mist.ts) reads it. */
export class Stir {
  /** How much mist stands in each cell: 1 as the place has it. */ readonly d = new Float32Array(N * N).fill(1); private d2 = new Float32Array(N * N); readonly u = new Float32Array(N * N); readonly v = new Float32Array(N * N); private u2 = new Float32Array(N * N); private v2 = new Float32Array(N * N); private p = new Float32Array(N * N); private w = new Float32Array(N * N); /** Air pressed out from under something that comes down. */ private out = new Float32Array(N * N); private bytes = new Uint8Array(N * N * 4).fill(128);
  private ox = Number.NaN; private oz = Number.NaN; readonly map: DataTexture; readonly pic; /** Where the sheet lies: its corner, one over its width, and whether it is there at all. */ readonly frame = uniform(new Vector4(0, 0, 1 / SPAN, 0));
  constructor() { this.map = new DataTexture(this.bytes, N, N, RGBAFormat, UnsignedByteType); this.map.minFilter = this.map.magFilter = LinearFilter; this.map.needsUpdate = true; this.pic = texture(this.map); }
  get on() { return this.frame.value.w > 0; }
  off() { if (this.on) { this.frame.value.w = 0; this.ox = Number.NaN; } }
  /** Keeps him in the middle. What goes out on one side comes in still on the other. */
  follow(x: number, z: number) {
    const cx = Math.round(x / CELL) - N / 2, cz = Math.round(z / CELL) - N / 2; this.frame.value.set(cx * CELL, cz * CELL, 1 / SPAN, 1); if (Number.isNaN(this.ox) || Math.abs(cx - this.ox) >= N || Math.abs(cz - this.oz) >= N) { this.d.fill(1); this.u.fill(0); this.v.fill(0); this.ox = cx; this.oz = cz; return; }
    const sx = cx - this.ox, sz = cz - this.oz; if (!sx && !sz) return; this.ox = cx; this.oz = cz; for (const [a, b, still] of [[this.d, this.d2, 1], [this.u, this.u2, 0], [this.v, this.v2, 0]] as const) { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i + sx, y = j + sz; b[at(i, j)] = x >= 0 && y >= 0 && x < N && y < N ? a[at(x, y)] : still; } a.set(b); }
  }
  /** Something at `x`, `z`, so wide, that goes with `vx`, `vz`. `solid`: how much of the mist it leaves no room for. */
  push(x: number, z: number, vx: number, vz: number, r: number, solid = 0) {
    const gx = x / CELL - this.ox - 0.5, gz = z / CELL - this.oz - 0.5, R = r / CELL, m = Math.ceil(R * 2); for (let j = Math.max(1, Math.floor(gz - m)); j <= Math.min(N - 2, gz + m); j++) for (let i = Math.max(1, Math.floor(gx - m)); i <= Math.min(N - 2, gx + m); i++) {
      const dx = i - gx, dz = j - gz, q = Math.hypot(dx, dz) / R, k = Math.exp(-q * q * 1.4), c = at(i, j); if (k < 0.02) continue; this.u[c] += (vx - this.u[c]) * k * 0.55; this.v[c] += (vz - this.v[c]) * k * 0.55; this.d[c] *= 1 - solid * k; }
  }
  private falls: { x: number; z: number; r: number; k: number; t: number }[] = [];
  /** Something comes down flat, so wide: for a third of a second the air under it is pressed out on all sides, at about `k` metres a second. */
  fall(x: number, z: number, r: number, k: number) { if (this.falls.length < 12) this.falls.push({ x, z, r, k, t: 0 }); }
  private press(dt: number) {
    for (const f of this.falls) { const gx = f.x / CELL - this.ox - 0.5, gz = f.z / CELL - this.oz - 0.5, R = f.r / CELL, m = Math.ceil(R * 1.6), k = f.k * 1.6 / R * (1 - f.t / 0.35); f.t += dt; for (let j = Math.max(1, Math.floor(gz - m)); j <= Math.min(N - 2, gz + m); j++) for (let i = Math.max(1, Math.floor(gx - m)); i <= Math.min(N - 2, gx + m); i++) { const q = Math.hypot(i - gx, j - gz) / R; this.out[at(i, j)] += k * Math.exp(-q * q * 1.4); } } this.falls = this.falls.filter(f => f.t < 0.35);
  }
  private walk(from: Float32Array, to: Float32Array, dt: number) {
    const s = dt / CELL, { u, v } = this; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = at(i, j), x = Math.min(N - 1.001, Math.max(0, i - u[c] * s)), y = Math.min(N - 1.001, Math.max(0, j - v[c] * s)), a = x | 0, b = y | 0, f = x - a, g = y - b, k = at(a, b); to[c] = (from[k] * (1 - f) + from[k + 1] * f) * (1 - g) + (from[k + N] * (1 - f) + from[k + N + 1] * f) * g; }
  }
  step(dt: number) {
    if (!this.on || dt <= 0) return; dt = Math.min(dt, 0.034); const { u, v, d, p, w } = this;
    // Eddies are kept up, or so coarse a sheet would smooth them away.
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const c = at(i, j); w[c] = (v[c + 1] - v[c - 1] - u[c + N] + u[c - N]) * 0.5; }
    for (let j = 2; j < N - 2; j++) for (let i = 2; i < N - 2; i++) { const c = at(i, j), o = w[c]; if (Math.abs(o) < 0.01) continue; const x = Math.abs(w[c + 1]) - Math.abs(w[c - 1]), y = Math.abs(w[c + N]) - Math.abs(w[c - N]), l = Math.hypot(x, y) + 1e-5; u[c] += y / l * o * dt * 5; v[c] -= x / l * o * dt * 5; }
    this.press(dt);
    // Air does not pile up: what is driven in at one side must leave at another. Some of it goes up and over, so not all of it is made good.
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const c = at(i, j); w[c] = (u[c + 1] - u[c - 1] + v[c + N] - v[c - N]) * 0.4 - this.out[c]; if (this.out[c] > 0) d[c] *= Math.exp(-this.out[c] * dt * 3); } this.out.fill(0); for (let n = 0; n < 8; n++) for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const c = at(i, j); p[c] = (p[c - 1] + p[c + 1] + p[c - N] + p[c + N] - w[c]) * 0.25; }
    const slow = Math.exp(-dt * 0.9); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const c = at(i, j); u[c] = (u[c] - (p[c + 1] - p[c - 1]) * 0.5) * slow; v[c] = (v[c] - (p[c + N] - p[c - N]) * 0.5) * slow; }
    this.walk(u, this.u2, dt); this.walk(v, this.v2, dt); this.walk(d, this.d2, dt); u.set(this.u2); v.set(this.v2); const back = 1 - Math.exp(-dt * 0.14), b = this.bytes;
    for (let c = 0; c < N * N; c++) { const m = d[c] = this.d2[c] + (1 - this.d2[c]) * back; b[c * 4] = Math.min(255, Math.max(0, m * 127.5)); /* Where the air is quick the mist is torn up from the ground. */ b[c * 4 + 1] = Math.min(255, Math.hypot(u[c], v[c]) * 90); } this.map.needsUpdate = true;
  }
}
/** The one sheet there is: whoever draws the fight moves it, whoever draws the mist looks at it. */
export const STIR = new Stir();
