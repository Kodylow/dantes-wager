import type { V3 } from '../../sim/types.ts';
import type { Way } from '../../sim/combat/moves.ts';

/** A blow for a lash to make. `at`: seconds into the move when the tip is out at full length and fastest: the middle of the hit. */
export interface Crack { way: Way; at: number; reach: number; /** Drawn home after contact: who it has caught, or null if it caught nothing. */ pulls?: boolean }
/** A line of points somebody else has worked out, x y z each, about its holder's feet and facing as he does. */
export interface Led { p: Float32Array; n: number }
const smooth = (x: number) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
/** Slow to start and still quick when it arrives: that is what cracks. */
const snap = (x: number) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (2 - x); };
const G = 9.8, STEP = 1 / 120;

/** A rope as a line of points: free, it hangs, drags and lies on the ground; struck, a loop runs down it to the tip, as in a real whip, and arrives when the sim says the blow lands.
 *  Pure arithmetic, no three.js, so it can be tested. */
export class Strand {
  p: Float32Array; private q: Float32Array; readonly n: number; readonly len: number;
  /** Share of the length let out of the hand. The rest is held in loops. */
  out: number; private rest: number; private since = 9; private over = 0; private seeded = false;
  /** `rest`: share let out when idle. */
  constructor(len: number, rest = 0.15, n = 44) { this.len = len; this.n = n; this.rest = this.out = rest; this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); }
  /** Length of one link now. */
  get link() { return this.len * this.out / (this.n - 1); }
  /** One frame. `hand`: where it leaves the fist. `yaw`: the way its holder faces. `t`: seconds into the blow. `caught`: the middle of the body it has taken hold of. */
  step(dt: number, hand: V3, yaw: number, floor: (x: number, z: number) => number, blow?: Crack | null, t = 0, caught?: V3 | null) {
    if (!this.seeded) { this.seeded = true; for (let i = 0; i < this.n; i++) { this.p.set([hand.x, hand.y - i * this.link, hand.z], i * 3); } this.q.set(this.p); }
    const strike = !!blow && t < blow.at + (blow.pulls && caught ? 0.5 : 0.1), want = blow ? strike ? Math.min(1, blow.reach / this.len)  : Math.max(this.rest, 0.62) : this.rest;
    // Drawn in hand over hand as the one it holds comes nearer, so that none of it is slack when it lets go.
    if (strike && blow!.pulls && caught && t > blow!.at) this.out = Math.min(this.out, (Math.hypot(caught.x - hand.x, caught.y - hand.y, caught.z - hand.z) + 2.4) / this.len);
    // Let out fast; it falls slack first, and is only then gathered in.
    this.since = strike ? 0 : this.since + dt; this.out += (want - this.out) * (1 - Math.exp(-dt * (want > this.out ? 26 : this.since < 0.4 ? 0.6 : 3.2)));
    this.dt = dt; for (let left = Math.min(dt, 0.05); left > 1e-6; left -= STEP) this.free(Math.min(STEP, left), hand, floor);
    if (strike) this.swing(blow!, t, hand, yaw, floor, caught ?? null); else this.over = 0;
  }
  private grasp = 0; private want = new Float32Array(0);
  /** One frame of a line worked out beforehand. `at`: its holder's feet, `yaw`: the way he faces. It begins where the fist is and is wherever it was meant to be at its end; what it held before gives way in a moment. */
  led(dt: number, hand: V3, at: V3, yaw: number, L: Led, floor: (x: number, z: number) => number) {
    const { p, q, n } = this, c = Math.cos(yaw), s = Math.sin(yaw), W = this.want.length === n * 3 ? this.want : this.want = new Float32Array(n * 3); let long = 0;
    for (let i = 0; i < n; i++) { const f = i / (n - 1) * (L.n - 1), a = Math.min(L.n - 2, Math.floor(f)), u = f - a, j = a * 3, x = L.p[j]! + (L.p[j + 3]! - L.p[j]!) * u, y = L.p[j + 1]! + (L.p[j + 4]! - L.p[j + 1]!) * u, z = L.p[j + 2]! + (L.p[j + 5]! - L.p[j + 2]!) * u; W[i * 3] = at.x + x * c + z * s; W[i * 3 + 1] = at.y + y; W[i * 3 + 2] = at.z - x * s + z * c; }
    const dx = hand.x - W[0]!, dy = hand.y - W[1]!, dz = hand.z - W[2]!; for (let i = 0; i < n; i++) { const k = (1 - i / (n - 1)) ** 2, j = i * 3; W[j] += dx * k; W[j + 1] = Math.max(W[j + 1]! + dy * k, floor(W[j]! + dx * k, W[j + 2]! + dz * k) + 0.03); W[j + 2] += dz * k; }
    if (!this.seeded) { this.seeded = true; p.set(W); q.set(W); this.grasp = 1; } if (this.since > 0) { if (this.since > 0.02) this.grasp = 0; this.since = 0; } this.grasp = Math.min(1, this.grasp + dt / 0.11); const g = smooth(this.grasp), v = dt > 0 ? Math.min(1, STEP / dt) : 0;
    for (let j = 0; j < n * 3; j++) { const was = p[j]!; p[j] = was + (W[j]! - was) * g; if (dt > 0) q[j] = p[j]! - (p[j]! - was) * v; }
    p[0] = hand.x; p[1] = hand.y; p[2] = hand.z; for (let i = 1; i < n; i++) long += Math.hypot(p[i * 3]! - p[i * 3 - 3]!, p[i * 3 + 1]! - p[i * 3 - 2]!, p[i * 3 + 2]! - p[i * 3 - 1]!); this.out = Math.min(1, long / this.len);
  }
  /** Thrown out: a line from the hand to where its end has got to, with a wave in it that dies as it draws tight. */
  taut(dt: number, hand: V3, to: V3, floor: (x: number, z: number) => number) {
    const { p, q, n } = this, x = to.x - hand.x, y = to.y - hand.y, z = to.z - hand.z, d = Math.hypot(x, y, z) || 1e-4, sx = -z / d, sz = x / d; this.seeded = true; this.wave = dt > 0 ? this.wave * Math.exp(-dt * 9) : this.wave; if (d < this.length) this.wave = Math.max(this.wave, 0.02); if (d < 2 && d > this.length) this.wave = 0.22; this.length = d; this.out = Math.min(1, d * 1.01 / this.len); this.since = 0;
    for (let i = 0; i < n; i++) { const u = i / (n - 1), j = i * 3, w = Math.sin(u * 17 - d * 1.6) * this.wave * Math.sin(u * Math.PI); q[j] = p[j]; q[j + 1] = p[j + 1]; q[j + 2] = p[j + 2]; p[j] = hand.x + x * u + sx * w; p[j + 2] = hand.z + z * u + sz * w; p[j + 1] = Math.max(floor(p[j], p[j + 2]) + 0.03, hand.y + y * u + w * 0.6 - Math.sin(u * Math.PI) * 0.015 * d); const h = 0.8; q[j] = p[j] - (p[j] - q[j]) * h * STEP / Math.max(dt, STEP); q[j + 1] = p[j + 1]; q[j + 2] = p[j + 2] - (p[j + 2] - q[j + 2]) * h * STEP / Math.max(dt, STEP); }
  }
  private wave = 0; private length = 0;
  private dt = 0;
  /** The loop: every link turns from behind the hand to straight ahead, the first link first and ever faster, the last one as the blow lands. */
  private swing(b: Crack, t: number, hand: V3, yaw: number, floor: (x: number, z: number) => number, caught: V3 | null) {
    const { p, q, n } = this, L = this.link, fx = -Math.sin(yaw), fz = -Math.cos(yaw), sx = -fz, sz = fx;
    // Held behind until the last third of a second, so that a long tell is a long threat and not a slow whip.
    const run = Math.min(0.5 * b.at, 0.34), wind = b.at - run, round = b.way === 'round', dir = b.way === 'left' ? 1 : -1, up = b.way === 'thrust' || b.way === 'down' || b.way === 'up';
    this.over = Math.min(1, this.over + this.dt * 14); const k = this.over; let x = hand.x, y = hand.y, z = hand.z;
    const hold = b.pulls && caught && t > b.at ? smooth((t - b.at) / 0.06) : 0, turns = 9;
    for (let i = 1; i < n; i++) {
      const s = i / (n - 1), span = run * 0.42 * (1 - 0.5 * s), begin = wind + run * 0.79 * s ** 0.65, u = snap((t - begin) / (span + 1e-4)); let dx: number, dy: number, dz: number;
      if (round) { const a = (1 - smooth((t - wind * 0.6 - 0.1 * s) / (run + 0.1))) * 2 * Math.PI * -dir; dx = fx * Math.cos(a) + sx * Math.sin(a); dz = fz * Math.cos(a) + sz * Math.sin(a); dy = -0.16 * (1 - s) - 0.02; }
      else if (up) { const a = (1 - u) * Math.PI * 0.94; dx = fx * Math.cos(a); dz = fz * Math.cos(a); dy = Math.sin(a) - (1 - u) * 0.15; }
      else { const a = (1 - u) * 2.5 * dir - 0.12 * dir; dx = fx * Math.cos(a) + sx * Math.sin(a); dz = fz * Math.cos(a) + sz * Math.sin(a); dy = 0.3 * Math.sin((1 - u) * Math.PI) - 0.04; }
      const l = Math.hypot(dx, dy, dz) || 1; x += dx / l * L; y += dy / l * L; z += dz / l * L; let gx = x, gy = y, gz = z;
      if (hold > 0) { // Taut to the one it holds, and wound about them.
        const wrap = Math.max(0, i - (n - 1 - turns)), from = n - 1 - turns, a = wrap / turns * 7.6 + yaw, r = 0.34;
        const ex = caught!.x + Math.sin(yaw) * r, ez = caught!.z + Math.cos(yaw) * r; const c = Math.min(1, i / from);
        const tx = wrap ? caught!.x + Math.sin(a) * r : hand.x + (ex - hand.x) * c, tz = wrap ? caught!.z + Math.cos(a) * r : hand.z + (ez - hand.z) * c, ty = wrap ? caught!.y + 0.12 - wrap / turns * 0.26 : hand.y + (caught!.y + 0.12 - hand.y) * c + Math.sin(c * 19 + t * 60) * 0.02 * (1 - hold);
        gx += (tx - gx) * hold; gy += (ty - gy) * hold; gz += (tz - gz) * hold;
      }
      const j = i * 3, w = Math.max(k, hold); gy = Math.max(gy, floor(gx, gz) + 0.03);
      // Its speed is kept for the moment it is let go.
      const ox = p[j], oy = p[j + 1], oz = p[j + 2]; p[j] += (gx - p[j]) * w; p[j + 1] += (gy - p[j + 1]) * w; p[j + 2] += (gz - p[j + 2]) * w;
      const v = this.dt > 0 ? Math.min(1, STEP / this.dt) * 0.6 : 0; q[j] = p[j] - (p[j] - ox) * v; q[j + 1] = p[j + 1] - (p[j + 1] - oy) * v; q[j + 2] = p[j + 2] - (p[j + 2] - oz) * v;
    }
    p[0] = hand.x; p[1] = hand.y; p[2] = hand.z;
  }
  private free(h: number, hand: V3, floor: (x: number, z: number) => number) {
    const { p, q, n } = this, L = this.link;
    for (let i = 1; i < n; i++) {
      const j = i * 3, x = p[j], y = p[j + 1], z = p[j + 2]; p[j] += (x - q[j]) * 0.984; p[j + 1] += (y - q[j + 1]) * 0.984 - G * h * h; p[j + 2] += (z - q[j + 2]) * 0.984; q[j] = x; q[j + 1] = y; q[j + 2] = z;
    }
    p[0] = hand.x; p[1] = hand.y; p[2] = hand.z;
    for (let k = 0; k < 14; k++) {
      for (let i = 1; i < n; i++) {
        const a = (i - 1) * 3, b = i * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.hypot(dx, dy, dz) || 1e-6, e = (d - L) / d, wa = i === 1 ? 0 : 0.5, wb = i === 1 ? 1 : 0.5;
        p[a] += dx * e * wa; p[a + 1] += dy * e * wa; p[a + 2] += dz * e * wa; p[b] -= dx * e * wb; p[b + 1] -= dy * e * wb; p[b + 2] -= dz * e * wb;
      }
      // A rope will not fold flat on itself.
      if (k % 2 === 0) for (let i = 2; i < n; i++) { const a = (i - 2) * 3, b = i * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.hypot(dx, dy, dz) || 1e-6; if (d < L * 1.86) { const e = (d - L * 1.86) / d * 0.32; p[b] -= dx * e; p[b + 1] -= dy * e; p[b + 2] -= dz * e; if (i > 2) { p[a] += dx * e; p[a + 1] += dy * e; p[a + 2] += dz * e; } } }
    }
    // Along the whole of it, never further from the hand than it is long.
    for (let i = 1; i < n; i++) { const j = i * 3, dx = p[j] - hand.x, dy = p[j + 1] - hand.y, dz = p[j + 2] - hand.z, d = Math.hypot(dx, dy, dz), m = L * i; if (d > m) { const e = m / d; p[j] = hand.x + dx * e; p[j + 1] = hand.y + dy * e; p[j + 2] = hand.z + dz * e; } const g = floor(p[j], p[j + 2]) + 0.03; if (p[j + 1] < g) { p[j + 1] = g; q[j] += (p[j] - q[j]) * 0.4; q[j + 1] = g; q[j + 2] += (p[j + 2] - q[j + 2]) * 0.4; } }
  }
  /** One frame of a rope that others have hold of. Every link has a place it is held to and how hard (`to`: x y z and 0 to 1 for each); what nobody holds falls, swings and lies. */
  tied(dt: number, to: Float32Array, out: number, floor: (x: number, z: number) => number) {
    const { p, q, n } = this; this.seeded = true; this.out = out; this.since = 0; const L = this.link, k = (i: number) => to[i * 4 + 3]!;
    for (let left = Math.min(dt, 0.05); left > 1e-6; left -= STEP) {
      const h = Math.min(STEP, left), was = Math.min(1, h / Math.max(dt, 1e-6));
      for (let i = 0; i < n; i++) { const j = i * 3; for (let c = 0; c < 3; c++) { const x = p[j + c]!, v = Math.max(-0.12, Math.min(0.12, (x - q[j + c]!) * 0.988)); p[j + c] = x + v - (c === 1 ? G * h * h : 0); q[j + c] = x; } }
      const hold = () => { for (let i = 0; i < n; i++) { const w = k(i); if (!w) continue; const j = i * 3, a = w >= 1 ? 1 : w * was; for (let c = 0; c < 3; c++) p[j + c] += (to[i * 4 + c]! - p[j + c]!) * a; } };
      hold();
      for (let r = 0; r < 16; r++) {
        for (let i = 1; i < n; i++) { const a = (i - 1) * 3, b = i * 3, dx = p[b]! - p[a]!, dy = p[b + 1]! - p[a + 1]!, dz = p[b + 2]! - p[a + 2]!, d = Math.hypot(dx, dy, dz) || 1e-6, e = (d - L) / d, A = 1 - k(i - 1), B = 1 - k(i), s = A + B; if (s < 1e-4) continue; p[a] += dx * e * A / s; p[a + 1] += dy * e * A / s; p[a + 2] += dz * e * A / s; p[b] -= dx * e * B / s; p[b + 1] -= dy * e * B / s; p[b + 2] -= dz * e * B / s; }
        if (r % 4 === 0) for (let i = 1; i < n - 1; i++) { const w = (1 - k(i)) * 0.06, j = i * 3; for (let c = 0; c < 3; c++) p[j + c] += ((p[j - 3 + c]! + p[j + 3 + c]!) / 2 - p[j + c]!) * w; }
      }
      for (let i = 0; i < n; i++) { const j = i * 3, g = floor(p[j]!, p[j + 2]!) + 0.03; if (p[j + 1]! < g && k(i) < 1) { p[j + 1] = g; q[j] += (p[j]! - q[j]!) * 0.35; q[j + 1] = g; q[j + 2] += (p[j + 2]! - q[j + 2]!) * 0.35; } }
    }
  }
}
