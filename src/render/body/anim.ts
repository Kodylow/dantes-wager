import { Vector3 } from 'three/webgpu';
import { B, P, type Pose, type Skel } from './skel.ts';
import type { Frame } from './cloth.ts';

export const clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export type T3 = [number, number, number];
/** Hand-written key. Hands and blade are given in chest rest space, so they ride the torso. */
export interface Key { x?: number; y?: number; z?: number; pr?: T3; ch?: T3; hd?: T3; L?: T3; R?: T3; b?: T3; sw?: [number, number]; curl?: [number, number]; drawn?: number; two?: number; splay?: [number, number]; palm?: [number, number]; FL?: T3; FR?: T3; fp?: [number, number]; fy?: [number, number] }
export const REST: Required<Key> = { x: 0, y: 0.945, z: 0, pr: [0, 0, 0], ch: [0, 0, 0], hd: [0, 0, 0], L: [-0.27, 0.93, -0.06], R: [0.27, 0.93, -0.06], b: [0.15, -0.55, -0.82], sw: [0, 0], curl: [0.35, 0.35], drawn: 0, two: 0, splay: [0.12, 0.12], palm: [0, 0], FL: [-0.1, 0.08, 0], FR: [0.1, 0.08, 0], fp: [0, 0], fy: [0.12, -0.12] };
export function write(o: Pose, k: Key, base: Required<Key> = REST) {
  const g = <K extends keyof Key>(n: K) => (k[n] ?? base[n]) as Required<Key>[K];
  o[0] = g('x'); o[1] = g('y'); o[2] = g('z'); o.set(g('pr'), 3); o.set(g('ch'), 6); o.set(g('hd'), 9); o.set(g('L'), 12); o.set(g('R'), 15); o.set(g('FL'), 18); o.set(g('FR'), 21); o.set(g('fp'), 24); o.set(g('fy'), 26); o.set(g('sw'), 28); o.set(g('b'), 30); o.set(g('curl'), 33); o.set(g('palm'), 35); o[37] = g('drawn'); o.set(g('splay'), 38); o[40] = g('two'); return o;
}
export const pose = (k: Key, base: Required<Key> = REST) => write(new Float32Array(P.N), k, base);
/** Keys through time with continuous velocity, so a cut arcs instead of stopping at each key. */
export class Clip {
  t: number[]; v: Pose[]; m: Pose[];
  constructor(keys: [number, Key][], base: Required<Key> = REST) {
    this.t = keys.map(k => k[0]); this.v = keys.map(k => pose(k[1], base)); const n = keys.length;
    this.m = this.v.map((v, i) => v.map((x, j) => { if (!i || i === n - 1) return 0; const a = (x - this.v[i - 1][j]) / (this.t[i] - this.t[i - 1]), b = (this.v[i + 1][j] - x) / (this.t[i + 1] - this.t[i]); return a * b <= 0 ? 0 : (a + b) / 2; }) as Pose);
  }
  at(t: number, o: Pose) {
    const T = this.t, n = T.length; let i = 0; while (i < n - 2 && t > T[i + 1]) i++; const h = T[i + 1] - T[i], s = clamp((t - T[i]) / h), a = this.v[i], b = this.v[i + 1], p = this.m[i], q = this.m[i + 1], s2 = s * s, s3 = s2 * s;
    for (let j = 0; j < P.N; j++) o[j] = (2 * s3 - 3 * s2 + 1) * a[j] + (s3 - 2 * s2 + s) * h * p[j] + (3 * s2 - 2 * s3) * b[j] + (s3 - s2) * h * q[j]; return o;
  }
}
const v = new Vector3();
/** Carry chest-space hands (and optionally pelvis-space feet) into body space. */
export function attach(k: Skel, o: Pose, hands = 3, feet = false) {
  k.torso(o);
  for (let i = 0; i < 2; i++) { if (hands & (1 << i)) { k.toChest(o[P.hand[i]], o[P.hand[i] + 1], o[P.hand[i] + 2], v); v.toArray(o, P.hand[i]); } if (feet) { k.toPelvis(o[P.foot[i]], o[P.foot[i] + 1], o[P.foot[i] + 2], v); v.toArray(o, P.foot[i]); } }
  if (hands & 2) { v.set(o[30], o[31], o[32]).applyQuaternion(k.chestQ).normalize(); v.toArray(o, 30); }
}
/** Inertial blending: on a cut, remember how far the new motion is from the body and let that error die with its momentum. */
export class Inertia {
  out = new Float32Array(P.N); private x = new Float32Array(P.N); private vel = new Float32Array(P.N); private prev = new Float32Array(P.N); private half = 0.07; first = true;
  cut(half = 0.07) { this.pending = true; this.half = half; } private pending = false;
  apply(tgt: Pose, dt: number) {
    if (this.first) { this.first = this.pending = false; this.out.set(tgt); this.prev.set(tgt); this.x.fill(0); this.vel.fill(0); return this.out; }
    if (this.pending) { this.pending = false; for (let i = 0; i < P.N; i++) { let d = this.out[i] - tgt[i]; if (i >= 3 && i < 6 || i === 24 || i === 25) d -= Math.round(d / 6.28319) * 6.28319; this.x[i] = d; this.vel[i] = dt > 0 ? clamp((this.out[i] - this.prev[i]) / dt, -9, 9) * 0.5 : 0; } }
    const y = 1.678 / this.half, e = Math.exp(-y * dt); this.prev.set(this.out);
    for (let i = 0; i < P.N; i++) { const j = this.vel[i] + this.x[i] * y; this.x[i] = e * (this.x[i] + j * dt); this.vel[i] = e * (this.vel[i] - j * y * dt); this.out[i] = tgt[i] + this.x[i]; }
    return this.out;
  }
}
const table = (x: number, t: [number, number][]) => { for (let i = 1; i < t.length; i++) if (x < t[i][0]) return mix(t[i - 1][1], t[i][1], (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0])); return t[t.length - 1][1]; };
interface Foot { x: number; y: number; z: number; yaw: number; s: number; rate: number; fx: number; fy: number; fz: number; fyaw: number; lift: number; pitch: number }
const foot = (): Foot => ({ x: 0, y: 0, z: 0, yaw: 0, s: 1, rate: 4, fx: 0, fy: 0, fz: 0, fyaw: 0, lift: 0, pitch: 0 });
/** Where the feet want to be, body space. */
export interface Stance { l: [number, number, number]; r: [number, number, number]; quick?: number; /** Seconds ahead of the body that a stepping foot aims, for one that shuffles on guard. */ lead?: number }
export const EVEN: Stance = { l: [-0.11, 0.02, 0.14], r: [0.11, -0.02, -0.14] };
/** Foot planting in world space. A planted foot does not move until it steps. */
export class Stepper {
  f = [foot(), foot()]; phase = 0; moving = false;
  freq = (v: number) => table(v, [[0, 0.72], [1.4, 0.98], [3, 1.3], [4.6, 1.55], [7.6, 1.81], [12, 2.3]]);
  duty = (v: number) => table(v, [[0, 0.64], [1.4, 0.6], [3, 0.44], [4.6, 0.33], [7.6, 0.22]]);
  /** Take over from wherever the body's feet are right now. */
  grab(o: Pose, w: Frame, floor: number) { for (let i = 0; i < 2; i++) { const a = P.foot[i], F = this.f[i], x = o[a] * w.s, z = o[a + 2] * w.s; F.x = w.x + x * w.cos + z * w.sin; F.z = w.z - x * w.sin + z * w.cos; F.y = floor; F.yaw = Math.atan2(w.sin, w.cos) + o[P.fyaw[i]]; F.s = 1; F.pitch = 0; } this.moving = false; }
  place(w: Frame, st: Stance) { [st.l, st.r].forEach((t, i) => { const F = this.f[i], x = t[0] * w.s, z = t[1] * w.s; F.x = w.x + x * w.cos + z * w.sin; F.z = w.z - x * w.sin + z * w.cos; F.y = w.y; F.yaw = Math.atan2(w.sin, w.cos) + t[2]; F.s = 1; F.pitch = 0; }); this.moving = false; }
  private lift(F: Foot, rate: number, h: number) { F.s = 0; F.rate = rate; F.fx = F.x; F.fy = F.y; F.fz = F.z; F.fyaw = F.yaw; F.lift = h; }
  /** v: world velocity. Writes both feet into `o`. */
  step(o: Pose, w: Frame, vx: number, vz: number, dt: number, st: Stance, walk = true) {
    const sp = Math.hypot(vx, vz) / w.s, yaw = Math.atan2(w.sin, w.cos), go = walk && sp > 0.35, f = this.freq(sp), d = this.duty(sp), run = ease((sp - 1.5) / 4);
    if (go) { if (!this.moving) { this.phase = this.far(w, vx, vz) ? d - 0.5 : d; this.phase += this.phase < 0 ? 1 : 0; } this.phase = (this.phase + f * dt) % 1; } this.moving = go;
    for (let i = 0; i < 2; i++) {
      const F = this.f[i], t = i ? st.r : st.l, ph = (this.phase + i * 0.5) % 1; let tx = t[0] * w.s, tz = t[1] * w.s, ty = t[2]; if (go) { tx *= mix(0.8, 0.45, run); tz = 0; ty *= 0.3; }
      let wx = w.x + tx * w.cos + tz * w.sin, wz = w.z - tx * w.sin + tz * w.cos; // A runner lands nearly under the hips and pushes off far behind them; a walker is even.
      const lead = go ? d / f * mix(0.5, 0.34, run) : st.lead ?? 0;
      if (F.s >= 1) {
        const dx = F.x - wx, dz = F.z - wz, dist = Math.hypot(dx, dz) / w.s;
        if (go) { if (ph > d || dist > 0.72 && dx * vx + dz * vz < 0) this.lift(F, f / Math.max(0.14, 1 - Math.max(ph, d)), mix(0.07, 0.3, run)); }
        else { const other = this.f[1 - i], da = Math.abs(Math.atan2(Math.sin(F.yaw - yaw - ty), Math.cos(F.yaw - yaw - ty))); if ((dist > 0.13 || da > 0.5) && (other.s >= 1 || other.s > 0.55 || dist > 0.6)) this.lift(F, 1 / (st.quick ?? 0.24), 0.05 + Math.min(0.12, dist * 0.15)); }
      }
      if (F.s < 1) {
        F.s = Math.min(1, F.s + F.rate * dt); const left = (1 - F.s) / F.rate; wx += vx * (left + lead); wz += vz * (left + lead);
        const e = go ? mix(ease(F.s), F.s, 0.35) : ease(F.s), big = F.lift > 0.15; F.x = mix(F.fx, wx, e); F.z = mix(F.fz, wz, e); F.yaw = F.fyaw + Math.atan2(Math.sin(yaw + ty - F.fyaw), Math.cos(yaw + ty - F.fyaw)) * e;
        F.y = mix(F.fy, w.y, ease(F.s * 1.6)) + Math.sin(Math.PI * F.s ** (big ? 0.72 : 0.9)) * F.lift * w.s; const heel = go ? ease(F.s * 2 - 0.9) * mix(0.42, 0.2, ease((sp - 4) / 3)) * Math.max(0, -(vx * w.sin + vz * w.cos) / (sp * w.s || 1)) : 0; F.pitch = big ? mix(1.25, 0, ease(F.s * 1.5)) * mix(0.6, 1, run) - heel : Math.sin(Math.PI * F.s) * 0.35 * (1 - ease(F.s * 2 - 1)) - heel;
      } else { const back = -((F.x - w.x) * vx + (F.z - w.z) * vz) / (sp * w.s || 1) / w.s; const want = go ? clamp((back - 0.06) / 0.4) * 0.95 : 0; F.pitch += (want - F.pitch) * clamp(dt * (F.pitch < 0 ? 16 : 25)); }
      const dx = (F.x - w.x) / w.s, dz = (F.z - w.z) / w.s, a = P.foot[i], pp = Math.max(0, F.pitch); let lz = dx * w.sin + dz * w.cos, lx = dx * w.cos - dz * w.sin; const fy = Math.atan2(Math.sin(F.yaw - yaw), Math.cos(F.yaw - yaw));
      // Heel lift rolls about the ball of the foot, so the toes stay put.
      const k = 0.125 * (1 - Math.cos(pp)) + 0.05 * Math.sin(pp); lx -= Math.sin(fy) * k; lz -= Math.cos(fy) * k; o[a] = lx; o[a + 1] = (F.y - w.y) / w.s + 0.08 * Math.cos(pp) + 0.125 * Math.sin(pp) + 0.04 * Math.max(0, -F.pitch); o[a + 2] = lz; o[P.fpitch[i]] = F.pitch; o[P.fyaw[i]] = fy;
    }
    return { sp, run, phase: this.phase, duty: d, go };
  }
  private far(w: Frame, vx: number, vz: number) { const b = this.f.map(F => (F.x - w.x) * vx + (F.z - w.z) * vz); return b[1] < b[0]; }
}
/** Lower the hips until planted legs can reach. Called after all targets are known. */
export function settle(k: Skel, o: Pose) {
  k.torso(o); const L = (k.thigh + k.shin) * 0.992;
  for (let q = 0; q < 2; q++) for (let i = 0; i < 2; i++) {
    v.copy(k.bindP[B.thigh[i]]).sub(k.bindP[B.pelvis]).applyQuaternion(k.pelQ); const a = P.foot[i], hx = o[0] + v.x - o[a], hz = o[2] + v.z - o[a + 2], d2 = Math.min(L * L * 0.8, hx * hx + hz * hz), top = o[a + 1] * 1 + Math.sqrt(L * L - d2) - v.y, over = o[1] * k.legK - top;
    if (over > 0) o[1] -= over * (o[P.fpitch[i]] > 0.3 ? 0.25 : 0.9) / k.legK;
  }
}
