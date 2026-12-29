import { Color, Group, Quaternion, SkinnedMesh, Sphere, Vector3, type BufferGeometry, type Object3D } from 'three/webgpu';
import type { Enemy } from '../../sim/sim.ts';
import type { Pose } from '../../story/types.ts';
import { clamp, ease, mix } from './anim.ts';
import { Geo, n3, type V } from './geo.ts';
import { bodyMaterial, look } from './material.ts';
import { mixW } from './parts.ts';
import { away, DUEL, FAR, HERO, near } from './scene.ts';
import { FoeReader } from './cue.ts';
import { B, euler, limbQuat, side, Skel } from './skel.ts';

/** Gaunt black hunting-hound of the wood of suicides (13.124-126): deep chest, no belly, ridge of spines, smoke for a tail. */
const E = B.extra, HIP = E, MID = E + 1, SHO = E + 2, NECK = E + 3, HEAD = E + 4, JAW = E + 5, TAIL = E + 6, LEG = E + 10, AT: V[] = [[0, 0.74, 0.42], [0, 0.76, 0.06], [0, 0.78, -0.3], [0, 0.9, -0.5], [0, 1.0, -0.72], [0, 0.965, -0.76], [0, 0.78, 0.55], [0, 0.78, 0.72], [0, 0.78, 0.88], [0, 0.78, 1.02]];
/** Upper, lower, foot for: front left, front right, hind left, hind right. */
const L = [[0.33, 0.36], [0.37, 0.42]], ROOT = (i: number): V => i < 2 ? [side(i) * 0.115, 0.72, -0.3] : [side(i - 2) * 0.115, 0.74, 0.42];
let geo: BufferGeometry | null = null;
const skel = () => { const k = new Skel({ extras: [...AT, ...[0, 1, 2, 3].flatMap(i => { const [a, b] = L[i >> 1], r = ROOT(i); return [r, [r[0], r[1] - a, r[2]], [r[0], r[1] - a - b, r[2]]] as V[]; })].map(at => ({ parent: B.pelvis, at: [at[0], at[1] - 0.96, at[2]] as V })) }); return k; };
function sculpt(k: Skel) {
  const g = new Geo(k), c = 0x0d0b0d, u = (b: number, x = 0, y = 0, z = 0): V => { const p = k.bindP[b]; return [p.x + x, p.y + y, p.z + z]; }; g.paint(c, 0.8);
  g.tube([{ p: u(HIP, 0, 0.0, 0.16), r: [0.05, 0.06], w: [HIP, 1] }, { p: u(HIP, 0, 0.0, 0.07), r: [0.115, 0.13], w: [HIP, 1] }, { p: u(HIP, 0, 0.02, -0.06), r: [0.11, 0.12], w: [HIP, 1] }, { p: u(MID, 0, 0.055, 0.06), r: [0.085, 0.085], w: mixW(HIP, MID, 0.7) }, { p: u(MID, 0, 0.02, -0.08), r: [0.11, 0.125], w: [MID, 1] }, { p: u(MID, 0, -0.02, -0.22), r: [0.14, 0.175], w: mixW(MID, SHO, 0.6) }, { p: u(SHO, 0, 0.0, -0.02), r: [0.135, 0.175], w: [SHO, 1] }, { p: u(SHO, 0, 0.05, -0.14), r: [0.1, 0.13], w: mixW(SHO, NECK, 0.4) }, { p: u(NECK, 0, 0.02, -0.03), r: [0.075, 0.095], w: [NECK, 1] }, { p: u(HEAD, 0, 0.0, 0.05), r: [0.068, 0.08], w: mixW(NECK, HEAD, 0.6) }], { seg: 14, sub: 3, mod: (a, t) => 1 + 0.03 * Math.sin(t * 130) * Math.max(0, Math.abs(Math.cos(a)) - 0.2) * (t > 0.4 && t < 0.68 ? 1.4 : 0) - 0.05 * Math.exp(-((Math.cos(a) / 0.2) ** 2)) });
  // Long skull, open cheek, bone teeth.
  g.tube([{ p: u(HEAD, 0, 0.005, 0.06), r: [0.06, 0.066], w: [HEAD, 1] }, { p: u(HEAD, 0, 0.022, -0.03), r: [0.072, 0.066], w: [HEAD, 1] }, { p: u(HEAD, 0, 0.012, -0.1), r: [0.052, 0.045], w: [HEAD, 1] }, { p: u(HEAD, 0, -0.004, -0.2), r: [0.033, 0.028], w: [HEAD, 1] }, { p: u(HEAD, 0, -0.008, -0.31), r: [0.024, 0.021], w: [HEAD, 1] }], { seg: 12, sub: 3, sq: 0.15 });
  g.tube([{ p: u(JAW, 0, -0.015, 0.02), r: [0.05, 0.03], w: [JAW, 1] }, { p: u(JAW, 0, -0.02, -0.1), r: [0.03, 0.018], w: [JAW, 1] }, { p: u(JAW, 0, -0.012, -0.25), r: [0.018, 0.011], w: [JAW, 1] }], { seg: 8, sub: 2 });
  for (const s of [-1, 1]) {
    g.paint(0, 1, 0, 1.4).ball(HEAD, [s * 0.047, 0.042, -0.085], [0.012, 0.0085, 0.016], 8); g.paint(0xa89c84, 0.4); for (let i = 0; i < 5; i++) { g.tube([{ p: u(HEAD, s * (0.036 - i * 0.004), -0.018, -0.14 - i * 0.04), r: 0.006, w: [HEAD, 1] }, { p: u(HEAD, s * (0.036 - i * 0.004), -0.05 - (i === 3 ? 0.028 : 0), -0.145 - i * 0.04), r: 0.0008, w: [HEAD, 1] }], { seg: 4 }); if (i < 4) g.tube([{ p: u(JAW, s * (0.024 - i * 0.003), -0.008, -0.12 - i * 0.034), r: 0.005, w: [JAW, 1] }, { p: u(JAW, s * (0.025 - i * 0.003), 0.024 + (i === 3 ? 0.014 : 0), -0.125 - i * 0.034), r: 0.0008, w: [JAW, 1] }], { seg: 4 }); }
    g.paint(c, 0.85).tube([{ p: u(HEAD, s * 0.045, 0.06, 0.02), r: [0.028, 0.014], w: [HEAD, 1] }, { p: u(HEAD, s * 0.075, 0.13, 0.07), r: [0.02, 0.008], w: [HEAD, 1] }, { p: u(HEAD, s * 0.08, 0.175, 0.13), r: 0.001, w: [HEAD, 1] }], { seg: 6, sub: 2 });
  }
  for (let i = 0; i < 4; i++) { const q = LEG + i * 3, [a, b] = L[i >> 1], s = side(i & 1), h = i > 1, tr = h ? HIP : SHO; g.paint(c, 0.75).tube([{ p: u(q, -s * 0.035, 0.1, 0), r: [0.035, 0.085], w: mixW(tr, q, 0.35) }, { p: u(q, 0, 0, 0), r: [0.05, h ? 0.105 : 0.08], w: mixW(tr, q, 0.75) }, { p: u(q, 0, -a * 0.55, 0), r: [0.036, h ? 0.062 : 0.046], w: [q, 1] }, { p: u(q + 1, 0, 0, 0), r: [0.024, 0.031], w: mixW(q, q + 1, 0.5) }, { p: u(q + 1, 0, -b * 0.3, 0), r: [0.021, 0.027], w: [q + 1, 1] }, { p: u(q + 1, 0, -b * 0.85, 0), r: [0.015, 0.018], w: [q + 1, 1] }, { p: u(q + 2, 0, 0.0, 0), r: [0.018, 0.021], w: mixW(q + 1, q + 2, 0.5) }], { seg: 8, sub: 2 }); g.tube([{ p: u(q + 2, 0, 0.01, 0.015), r: 0.019, w: [q + 2, 1] }, { p: u(q + 2, 0, -0.018, -0.03), r: [0.032, 0.02], w: [q + 2, 1] }, { p: u(q + 2, 0, -0.028, -0.075), r: [0.024, 0.011], w: [q + 2, 1] }], { seg: 7, sub: 2 }); g.paint(0x3a342c, 0.4); for (let t = -1; t < 2; t++) g.tube([{ p: u(q + 2, t * 0.016, -0.024, -0.08), r: 0.006, w: [q + 2, 1] }, { p: u(q + 2, t * 0.02, -0.036, -0.118), r: 0.0008, w: [q + 2, 1] }], { seg: 4 }); }
  // Hackles, ragged into smoke.
  for (let i = 0; i < 46; i++) { const t = i / 45, z = -0.62 + t * 1.15, q = n3(i * 2.7, 1, 8), b = z < -0.42 ? NECK : z < -0.12 ? SHO : z < 0.22 ? MID : HIP, x = (q - 0.5) * 0.13, y = 0.9 + 0.09 * Math.max(0, -z - 0.2) * 2 - 0.035 * smoothBelly(z), l = (0.17 - t * 0.07) * (0.7 + q * 0.6); g.paint(i % 3 ? c : 0x1a1416, 0.95, 0, 0, 0.12).tube([{ p: [x, y - 0.05, z], r: [0.022, 0.03], w: [b, 1] }, { p: [x * 1.7, y + l * 0.5, z + l * 0.55], r: [0.012, 0.018], w: [b, 1] }, { p: [x * 2, y + l * 0.75, z + l * 1.25], r: 0.001, w: [b, 1] }], { seg: 4, sub: 2 }); }
  g.paint(c, 0.95, 0, 0, 0).tube([{ p: u(HIP, 0, 0.03, 0.12), r: 0.035, w: [HIP, 1] }, ...[0, 1, 2, 3].map(i => ({ p: u(TAIL + i), r: 0.045 - i * 0.004, w: [TAIL + i, 1] })), { p: u(TAIL + 3, 0, 0, 0.17), r: 0.004, w: [TAIL + 3, 1] }], { seg: 7, sub: 3, fray: t => Math.max(0, t - 0.82) * 2.2, mod: (a, t) => 1 + 0.25 * Math.sin(a * 3 + t * 22) }); return g.build();
}
const smoothBelly = (z: number) => Math.exp(-(((z - 0.1) / 0.2) ** 2));
const A = new Vector3(), Q = new Vector3(), M = new Vector3(), N = new Vector3(), D = new Vector3(), X = new Vector3(1, 0, 0), POLE = new Vector3(), C = new Color();
/** Body channels that states blend between. */
const CH = { y: 0, pitch: 1, roll: 2, bend: 3, neck: 4, head: 5, jaw: 6, crouchF: 7, crouchH: 8, air: 9, lie: 10, tail: 11, tumble: 12, thrust: 13, paw: 14 }, NC = 15;
export class Hound {
  root: Object3D = new Group(); k = skel(); look = look(0xff8844); private inner = new Group(); private v = new Float32Array(NC); private ph = 0; private t = 0; private last = new Vector3(); private vx = 0; private vz = 0; private fresh = true; private yaw = 0; private tr = 0; private pt = 0; private cue = new FoeReader(); private shiver = false; private kick = 0; private rolled = 0; private dip = 0; private sunk = 0; private turnv = 0; private clock = 0;
  constructor() {
    geo ??= sculpt(this.k); const m = this.body = new SkinnedMesh(geo, bodyMaterial()); m.bind(this.k.skeleton, m.matrixWorld.identity()); m.castShadow = m.receiveShadow = true; m.userData.look = this.look; m.boundingSphere = new Sphere(new Vector3(0, 0.7, 0), 2); this.inner.add(...this.k.bones, m); this.root.add(this.inner); this.root.scale.setScalar(1.12);
  }
  get tris() { return (geo!.index!.count) / 3; }
  private motion(dt: number) {
    const p = this.root.position, a = this.root.rotation.y; if (this.fresh || p.distanceTo(this.last) > 3) { this.last.copy(p); this.vx = this.vz = 0; this.yaw = a; this.fresh = true; }
    if (dt > 0) { const f = clamp(dt * 18), s = Math.sin(a), c = Math.cos(a), dx = (p.x - this.last.x) / dt, dz = (p.z - this.last.z) / dt; this.vx += (dx * c - dz * s - this.vx) * f; this.vz += (dx * s + dz * c - this.vz) * f; const d = Math.atan2(Math.sin(a - this.yaw), Math.cos(a - this.yaw)) / dt; this.tr += (clamp(d, -6, 6) - this.tr) * clamp(dt * 8); } this.last.copy(p); this.yaw = a; this.t += dt;
  }
  private seen = true; private body: SkinnedMesh;
  enemy(e: Enemy, dt: number) {
    const far = away(this.root.position); this.inner.visible = this.seen = this.root.visible && near(far, this.seen); if (!this.seen) { this.fresh = true; return; } this.body.castShadow = far < FAR.shadow;
    if (e.state !== 'idle' && e.state !== 'dead' && far < HERO.next.d) { HERO.next.x = e.p.x; HERO.next.z = e.p.z; HERO.next.d = far; }
    this.clock += dt; const st = e.state, up = st === 'launch' || st === 'fall' || st === 'dead' && e.hurled === 2; this.motion(e.still > 0 ? 0 : dt); const cue = this.cue.read(e, dt, DUEL.bout), w = new Float32Array(NC), S = e.pain?.side === 'left' ? 1 : e.pain?.side === 'right' ? -1 : this.cue.flip ? 1 : -1; let glow = 0xff7a1e, pow = 1, edge = 0, rate = 14; w[CH.tail] = 0.1;
    const t = cue ? cue.t : 0, hit = this.cue.hit && !this.fresh; this.shiver = !!cue?.struck || e.still > 0 && this.cue.since < 0.03; if (hit) { this.kick += S * 9; this.dip += 1.6; }
    if (st === 'idle') { w[CH.neck] = -0.35; w[CH.head] = 0.1; glow = 0x9a5a22; pow = 0.6; w[CH.tail] = -0.5; rate = 5; }
    else if (e.act && e.act.id === 'leap') {
      const go = 0.42, end = 0.84;
      if (t < go) { const u = t / go, g = ease((t - 0.33) / 0.09); w[CH.crouchF] = 0.3 * ease(u * 2) - 0.34 * g; w[CH.crouchH] = 0.34 * ease(u * 1.5) - 0.1 * g; w[CH.pitch] = 0.05 + 0.4 * g; w[CH.neck] = -0.5 + 0.4 * g; w[CH.head] = 0.42; w[CH.jaw] = 0.3 + 0.3 * u; w[CH.bend] = 0.5 * u * (1 - 1.5 * g); w[CH.tail] = -0.4; glow = 0xffe9b0; pow = 1.2 + 1.8 * u; edge = 0.4 + u * 0.5; rate = 24; }
      else if (t < end) { const u = (t - go) / (end - go); w[CH.air] = Math.sin(Math.PI * clamp(u * 1.02)) ** 0.6; w[CH.pitch] = mix(0.5, -0.45, ease(u)); w[CH.neck] = mix(-0.1, 0.15, u); w[CH.head] = 0.15; w[CH.jaw] = u < 0.75 ? 1.05 : 0.1; w[CH.bend] = mix(-0.34, 0.2, ease(u * 1.6 - 0.6)); w[CH.tail] = 0.4; glow = 0xffb060; pow = 2; edge = 0.6; rate = 40; }
      else { const q = 1 - ease((t - end) / 0.7); w[CH.crouchF] = 0.34 * q; w[CH.crouchH] = 0.08 * q; w[CH.pitch] = -0.2 * q; w[CH.neck] = -0.35; w[CH.head] = 0.2; w[CH.jaw] = 0.45 + 0.15 * Math.sin(this.t * 11); w[CH.bend] = 0.35 * q; w[CH.roll] = Math.sin(this.t * 9) * 0.05 * q; pow = 0.6; rate = 20; }
    } else if (e.act) {
      // The head goes back on the neck like a snake's, and out.
      const a = 0.34; if (t < a) { const u = t / a, g = ease((t - 0.27) / 0.07); w[CH.crouchF] = 0.12 * u; w[CH.crouchH] = 0.2 * u - 0.1 * g; w[CH.neck] = 0.75 * ease(u * 1.6) * (1 - g) - 0.5 * g; w[CH.head] = -0.9 * ease(u * 1.6) * (1 - g) + 0.45 * g; w[CH.jaw] = 0.4 + 0.7 * u; w[CH.bend] = 0.4 * u - 0.7 * g; w[CH.thrust] = -0.14 * u + 0.5 * g; glow = 0xffe9b0; pow = 1.2 + 1.6 * u; edge = 0.4 + u * 0.4; rate = 30; }
      else { const b = t - a, q = 1 - ease((b - 0.1) / 0.5); w[CH.neck] = -0.5 * q - 0.15; w[CH.head] = 0.45 * q; w[CH.jaw] = b < 0.05 ? 0.9 : b < 0.2 ? 0 : 0.35; w[CH.thrust] = 0.36 * q; w[CH.bend] = -0.3 * q; w[CH.roll] = b < 0.3 ? Math.sin(b * 42) * 0.22 : 0; w[CH.crouchF] = 0.1 * q; glow = 0xffb060; pow = b > 0.16 ? 0.6 : 1.6; rate = 45; }
    }
    else if (st === 'recover' && e.landed && !e.pain) { w[CH.lie] = clamp(1 - t * 3.2); w[CH.crouchF] = 0.2; w[CH.crouchH] = 0.24; w[CH.neck] = -0.4; w[CH.jaw] = 0.5; rate = 14; }
    else if (st === 'recover') { const q = 1 - ease(t / 0.45); w[CH.crouchF] = 0.26 * q; w[CH.crouchH] = 0.12 * q; w[CH.neck] = -0.25 + 0.5 * q; w[CH.head] = -0.5 * q; w[CH.jaw] = 0.45 + 0.4 * q; w[CH.pitch] = -0.12 * q; w[CH.roll] = 0.5 * S * q; w[CH.bend] = 0.4 * q; w[CH.tail] = -0.5 * q; rate = 26; }
    else if (st === 'stagger') { const q = clamp(e.t * 2.5); w[CH.crouchF] = 0.3 * q; w[CH.crouchH] = 0.16 * q; w[CH.roll] = (0.34 + Math.sin(this.t * 5) * 0.14) * S * q; w[CH.neck] = -0.6 * q; w[CH.head] = (-0.35 + Math.sin(this.t * 6) * 0.4) * q; w[CH.jaw] = 0.7; w[CH.tail] = -0.6; glow = 0x7cc4ff; edge = 0.8; rate = 20; }
    else if (up || st === 'dead' && t < 0.3 && Math.hypot(e.push.x, e.push.z) > 12) { w[CH.tumble] = 1; w[CH.pitch] = 0.2; w[CH.bend] = Math.sin(this.t * 9) * 0.4; w[CH.neck] = 0.4; w[CH.head] = -0.5; w[CH.jaw] = 0.8; w[CH.tail] = 0.5; w[CH.air] = 0.5; glow = 0x7cc4ff; rate = 20; if (st === 'dead') { w[CH.lie] = 1; pow = 0.4; } }
    else if (st === 'broken') { const q = clamp(e.t * 2); w[CH.lie] = 0.5 * q; w[CH.crouchF] = 0.3 * q; w[CH.crouchH] = 0.3 * q; w[CH.neck] = -0.5; w[CH.head] = Math.sin(this.t * 2.6) * 0.3; w[CH.jaw] = 0.5 + 0.15 * Math.sin(this.t * 9); w[CH.tail] = -0.6; glow = 0x7cc4ff; pow = 1.1 + Math.sin(this.t * 4.2) * 0.4; edge = 0.8; rate = 10; }
    else if (st === 'down' || st === 'held') { w[CH.lie] = 1; w[CH.jaw] = 0.7; w[CH.neck] = st === 'held' && t > 0.6 ? 0.7 : -0.1 + Math.sin(this.t * 8) * 0.12; w[CH.head] = -0.3; w[CH.paw] = 1; w[CH.tail] = -0.2; w[CH.bend] = st === 'held' && t > 0.6 ? 0.6 : 0.1; glow = 0x7cc4ff; edge = 0.8; rate = 18; }
    else if (st === 'dead') { w[CH.lie] = 1; w[CH.jaw] = 0.5; w[CH.neck] = -0.2; w[CH.tail] = -0.4; pow = Math.max(0, 1 - e.t * 2.5); rate = 12; glow = 0x9fb6d0; }
    else { const run = clamp(-this.vz / 7); w[CH.neck] = mix(-0.12, -0.32, run); w[CH.head] = mix(0.12, 0.28, run); w[CH.jaw] = 0.2 + 0.1 * Math.sin(this.t * 8); w[CH.crouchF] = 0.06; w[CH.crouchH] = 0.05; }
    // Held at contact it is still where the blow found it, bent round the blade.
    if (this.shiver) { w.fill(0); w[CH.roll] = 0.45 * S; w[CH.crouchF] = 0.2; w[CH.bend] = 0.45; w[CH.neck] = 0.45; w[CH.head] = -0.6; w[CH.jaw] = 1; w[CH.tail] = -0.6; rate = 60; }
    this.look.dissolve = st === 'dead' ? ease((e.t - 0.6) / 1.6) : 0; if (this.look.dissolve > 0) pow = 0.5; const f = this.fresh ? 1 : clamp(dt * 14); C.setHex(glow).multiplyScalar(pow); this.look.glow.lerp(C, f); this.look.edge += (edge - this.look.edge) * f; this.settle(w, rate, dt);
  }
  pose(p: Pose, time: number) {
    let dt = time - this.pt; if (dt < 0 || dt > 0.5) dt = 0; this.pt = time; this.motion(dt); const w = new Float32Array(NC); w[CH.neck] = -0.2; w[CH.head] = 0.15; w[CH.jaw] = 0.25; if (p === 'sit') { w[CH.crouchH] = 0.45; w[CH.pitch] = 0.45; } else if (p === 'fallen' || p === 'frozen') w[CH.lie] = p === 'fallen' ? 1 : 0; else if (p === 'reach' || p === 'point') { w[CH.crouchF] = 0.22; w[CH.jaw] = 0.7; w[CH.neck] = -0.4; } this.settle(w, 8, dt);
  }
  private settle(w: Float32Array, rate: number, dt: number) {
    const v = this.v, a = this.fresh ? 1 : 1 - Math.exp(-dt * rate); for (let i = 0; i < NC; i++) v[i] += (w[i] - v[i]) * a; this.fresh = false; for (let q = 0; q < 2; q++) { const h = dt / 2; this.kick += (-this.rolled * 260 - this.kick * 15) * h; this.rolled += this.kick * h; this.dip += (-this.sunk * 220 - this.dip * 17) * h; this.sunk += this.dip * h; } if (v[CH.tumble] > 0.5) this.turnv += 9 * dt; else { const n = Math.round(this.turnv / 6.2832) * 6.2832; this.turnv += (n - this.turnv) * clamp(dt * 16); if (Math.abs(n - this.turnv) < 0.01) this.turnv = 0; } const k = this.k, b = k.bones, sp = Math.hypot(this.vx, this.vz) / 1.12, go = v[CH.lie] > 0.3 || v[CH.air] > 0.2 ? 0 : ease(sp / 0.8), gal = ease((sp - 4.6) / 2.2), f = sp < 0.05 ? 0 : mix(mix(1.0, 1.9, ease(sp / 4.2)), 2.35, gal), duty = mix(mix(0.62, 0.48, ease(sp / 4)), 0.27, gal); this.ph = (this.ph + f * dt) % 1; const TA = Math.PI * 2 * this.ph;
    // Gallop: the spine is the spring. It folds as the hind feet pass the fore and opens in flight.
    const flex = Math.sin(TA) * gal * go, bob = (Math.sin(TA + 1.1) * 0.05 * gal + Math.sin(TA * 2) * 0.012 * (1 - gal)) * go, lie = v[CH.lie], hy = 0.74 - v[CH.crouchH] + bob, sy = 0.78 - v[CH.crouchF] - bob * 0.6, bend = v[CH.bend] + flex * 0.34, roll = v[CH.roll] + clamp(this.tr * 0.09, -0.3, 0.3) * go + this.rolled;
    this.inner.position.y = v[CH.air] * 0.38 - lie * 0.6; this.inner.position.y -= Math.max(0, this.sunk); this.inner.position.x = this.shiver ? (Math.sin(this.clock * 190) > 0 ? 0.014 : -0.014) : 0; this.inner.position.z = -v[CH.thrust]; this.inner.rotation.set(0, 0, 0);
    const pit = v[CH.pitch] + Math.atan2(sy - hy - 0.04, 0.72), set = (i: number, x: number, y: number, z: number, rx: number, ry: number, rz: number) => { b[i].position.set(x, y, z); euler(rx, ry, rz, b[i].quaternion); }, L2 = 0.36 - Math.abs(bend) * 0.05, my = (hy + sy) / 2 + 0.01 + bend * 0.12, breathe = Math.sin(this.t * 6) * 0.006, tw = clamp(this.tr * 0.05, -0.25, 0.25), LR = lie * 1.42 + roll, up = (y: number) => y;
    const px = Math.sin(v[CH.pitch]) * 0.36; set(HIP, 0, up(hy - px), L2 + 0.06, pit - bend, -tw, LR); set(MID, 0, up(my + breathe), 0.06, pit, 0, LR); set(SHO, 0, up(sy + px), -L2 + 0.06, pit + bend, tw, LR);
    if (this.turnv) { TQ.setFromAxisAngle(AX, this.turnv); for (const i of [HIP, MID, SHO]) { b[i].position.y -= 0.72; b[i].position.applyQuaternion(TQ); b[i].position.y += 0.72; b[i].quaternion.premultiply(TQ); } }
    const chain = (i: number, par: number, rx: number, ry: number) => { b[i].position.copy(k.bindP[i]).sub(k.bindP[par]).applyQuaternion(b[par].quaternion).add(b[par].position); b[i].quaternion.copy(b[par].quaternion).multiply(euler(rx, ry, 0, TMPQ)); };
    chain(NECK, SHO, v[CH.neck] - bend - flex * 0.1, tw); chain(HEAD, NECK, v[CH.head] - v[CH.pitch] * 0.6 + flex * 0.12, tw + Math.sin(this.t * 0.7) * 0.06); chain(JAW, HEAD, -v[CH.jaw] * 0.62, 0); for (let i = 0; i < 4; i++) chain(TAIL + i, i ? TAIL + i - 1 : HIP, (i ? 0.02 : v[CH.tail] < 0 ? -v[CH.tail] : -v[CH.tail]) + Math.sin(this.t * 5 - i * 0.9) * 0.07, Math.sin(this.t * 3.1 - i * 0.8) * 0.16 - tw * 0.6);
    // Trot moves diagonal pairs; the gallop rolls hind to fore.
    const trot = [0, 0.5, 0.5, 0], run = [0.5, 0.6, 0.02, 0.12]; for (let i = 0; i < 4; i++) {
      const q = LEG + i * 3, tr = i < 2 ? SHO : HIP, [l1, l2] = L[i >> 1], h = i > 1, s = side(i & 1); A.copy(k.bindP[q]).sub(k.bindP[tr]).applyQuaternion(b[tr].quaternion).add(b[tr].position); const ph = (this.ph + mix(trot[i], run[i], gal)) % 1, stride = f ? sp / f * duty : 0, dx = sp ? this.vx / 1.12 / sp : 0, dz = sp ? this.vz / 1.12 / sp : -1; let u: number, y = 0.035; if (ph < duty) u = 0.5 - ph / duty; else { const z = (ph - duty) / (1 - duty); u = -0.5 + ease(z); y += Math.sin(Math.PI * z) * mix(0.1, 0.24, gal) * go; }
      Q.set(s * mix(0.125, 0.09, gal) + dx * u * stride * go, y + Math.max(0, this.sunk), v[CH.thrust] + (h ? 0.44 : -0.33) + dz * u * stride * go + (h ? v[CH.crouchH] * -0.45 : v[CH.crouchF] * -0.55)); if (v[CH.air] > 0.01) { M.set(s * 0.1, A.y + (h ? -0.42 : -0.22), A.z + (h ? 0.55 : -0.56)); Q.lerp(M, v[CH.air]); }
      if (v[CH.paw] > 0.01) { Q.z += Math.sin(this.t * 14 + i * 2.1) * 0.12 * v[CH.paw]; Q.y += Math.cos(this.t * 11 + i * 1.7) * 0.06 * v[CH.paw]; }
      if (lie > 0.01) { M.set(0.06 + (i & 1 ? 0.12 : 0), -0.5 - (i & 1 ? 0.12 : 0), h ? 0.05 : -0.1).applyQuaternion(b[tr].quaternion).add(A); Q.lerp(M, lie); }
      POLE.set(0, 0, h ? -1 : 1).applyQuaternion(b[tr].quaternion); k.ik(A, Q, l1, l2, POLE, M, N); b[q].position.copy(A); b[q + 1].position.copy(M); b[q + 2].position.copy(N); X.set(1, 0, 0).applyQuaternion(b[tr].quaternion); limbQuat(D.copy(M).sub(A), X, b[q].quaternion); limbQuat(D.copy(N).sub(M), X, b[q + 1].quaternion); euler(ph > duty ? -0.7 * go * Math.sin(Math.PI * (ph - duty) / (1 - duty)) - v[CH.air] * 0.8 : -v[CH.air] * 0.8, 0, LR, b[q + 2].quaternion);
    }
  }
}
const TMPQ = new Quaternion(), TQ = new Quaternion(), AX = new Vector3(1, 0, 0);
