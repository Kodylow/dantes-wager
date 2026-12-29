import { Group, Quaternion, Vector3, type Bone, type Mesh } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { GuardianEvent } from '../../sim/guardians/index.ts';
import type { Minotaur } from '../../sim/guardians/minotaur.ts';
import { angDiff, clamp } from '../../sim/math.ts';
import type { GuardianRig } from './index.ts';
import { AT, makeBody, makeHard, makeHead } from './minotaur/body.ts';
import { Debris, rockMaterial, rockMesh, SlabRig, Wave } from './minotaur/stone.ts';
import { brokenMountain } from './minotaur/ground.ts';

/** Damped spring: critically damped by default; `z` below 1 lets it swing past. */
class Spring { x: number; v = 0; w: number; z: number; constructor(x: number, w: number, z = 1) { this.x = x; this.w = w; this.z = z; } to(t: number, dt: number) { for (let n = Math.ceil(dt * this.w / 0.4) || 1, h = dt / n, i = 0; i < n; i++) { this.v += ((t - this.x) * this.w * this.w - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; } }
/** Pose of the trunk in radians and metres, and of the hands as (out, up, forward) from the shoulder in the chest's own frame. Leaning forward is negative pitch. */
const REST = { hipY: 1.76, hipZ: 0, hipP: -0.12, hipR: 0, hipT: 0, spP: -0.14, spT: 0, spR: 0, chP: -0.16, chT: 0, chR: 0, nkP: 0.16, nkT: 0, nkR: 0, hdP: 0.08, hdT: 0, hdR: 0, jaw: 0.05, Lx: 0.42, Ly: -1.5, Lz: 0.5, Rx: 0.42, Ry: -1.5, Rz: 0.5, curl: 0.3 };
type Pose = typeof REST; type Key = keyof Pose;
/** Followers lag their parents: hips lead, the head arrives late and swings past. */
const FEEL: Partial<Record<Key, [number, number?]>> = { spP: [13], spT: [13], chP: [11], chT: [11], chR: [10, 0.8], nkP: [10, 0.75], nkT: [9, 0.75], nkR: [8, 0.7], hdP: [9, 0.65], hdT: [8, 0.65], hdR: [8, 0.6], jaw: [20, 0.8], curl: [12] };
const LOW: Partial<Pose> = { hipY: 1.42, hipZ: 0.85, hipP: -1.02, spP: -0.16, chP: -0.1, nkP: 0.75, hdP: 0.02, jaw: 0.25 };
const ease = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); }, over = (t: number, a: number, b: number) => ease((t - a) / (b - a)), mix = (a: number, b: number, t: number) => a + (b - a) * t;
const A = new Vector3(), B = new Vector3(), C = new Vector3(), N = new Vector3(), X = new Vector3(), Y = new Vector3(), Z = new Vector3(), Q = new Quaternion(), Q2 = new Quaternion(), X1 = new Vector3(1, 0, 0), Y1 = new Vector3(0, 1, 0), Z1 = new Vector3(0, 0, 1);
/** Orientation whose X runs along `d`, with `n` as near Z as may be. */
function frame(d: Vector3, n: Vector3, out: Quaternion) { X.copy(d).normalize(); Z.copy(n).addScaledVector(X, -n.dot(X)).normalize(); Y.copy(Z).cross(X); const m = [X, Y, Z]; const t = m[0].x + m[1].y + m[2].z; if (t > 0) { const s = Math.sqrt(t + 1) * 2; out.set((m[1].z - m[2].y) / s, (m[2].x - m[0].z) / s, (m[0].y - m[1].x) / s, s / 4); } else if (m[0].x > m[1].y && m[0].x > m[2].z) { const s = Math.sqrt(1 + m[0].x - m[1].y - m[2].z) * 2; out.set(s / 4, (m[1].x + m[0].y) / s, (m[2].x + m[0].z) / s, (m[1].z - m[2].y) / s); } else if (m[1].y > m[2].z) { const s = Math.sqrt(1 + m[1].y - m[0].x - m[2].z) * 2; out.set((m[1].x + m[0].y) / s, s / 4, (m[2].y + m[1].z) / s, (m[2].x - m[0].z) / s); } else { const s = Math.sqrt(1 + m[2].z - m[0].x - m[1].y) * 2; out.set((m[2].x + m[0].z) / s, (m[2].y + m[1].z) / s, s / 4, (m[0].y - m[1].x) / s); } return out.normalize(); }
interface Frame { p: Vector3; q: Quaternion }
interface Limb { side: number; n: 'L' | 'R'; foot: Vector3; from: Vector3; to: Vector3; t: number; dur: number; down: boolean; at: Vector3; palm: Vector3 }

export function minotaurRig(g: Minotaur, sim: Sim): GuardianRig { return new Rig(g, sim); }

class Rig implements GuardianRig {
  root = new Group(); private g: Minotaur; private him = new Group(); private bone: Record<string, Bone>; private f: Record<string, Frame> = {}; private rest: Record<string, Quaternion> = {};
  private pose: Record<Key, Spring>; private limbs: Limb[]; private phase = 0; private last = -1; private breath = 0; private tail = [0, 1, 2, 3].map(i => [new Spring(0.1, 7 - i, 0.4), new Spring(0, 6 - i, 0.35)]); private ears = [new Spring(0, 16, 0.5), new Spring(0, 16, 0.5)]; private yaw = new Spring(0, 14); private roll = 0;
  private slabs: SlabRig[]; private debris: Debris; private wave: Wave; private rocks: Mesh[]; private snort = 0; private down = 0;
  constructor(g: Minotaur, sim: Sim) {
    this.g = g; const body = makeBody(), head = makeHead(), hard = makeHard(); this.him.add(body.mesh); this.bone = { ...head.bone, ...body.bone };
    head.mesh.position.set(-AT.head[0], -AT.head[1], -AT.head[2]); body.bone.head.add(head.mesh); this.bone.jaw = head.bone.jaw; this.bone.earL = head.bone.earL; this.bone.earR = head.bone.earR;
    const hang = (m: Mesh, b: Bone, at: readonly number[]) => { m.position.set(-at[0], -at[1], -at[2]); b.add(m); m.frustumCulled = false; }; hang(hard.horns, body.bone.head, AT.head); hang(hard.eyes, body.bone.head, AT.head); hang(hard.teeth, head.bone.jaw, AT.jaw);
    for (const k of Object.keys(body.bone)) this.f[k] = { p: new Vector3(), q: new Quaternion() };
    this.pose = Object.fromEntries(Object.entries(REST).map(([k, x]) => [k, new Spring(x, ...(FEEL[k as Key] ?? [15] as [number, number?]))])) as Record<Key, Spring>;
    this.limbs = ([[-1, 'L'], [1, 'R']] as const).map(([side, n]) => ({ side, n, foot: new Vector3(), from: new Vector3(), to: new Vector3(), t: 1, dur: 0.3, down: true, at: new Vector3(), palm: new Vector3() }));
    // Rest frames: along the bone, with the plane of the joint.
    const V = (a: readonly number[], s = 1) => new Vector3(a[0] * s, a[1], a[2]);
    for (const [s, n] of [[-1, 'L'], [1, 'R']] as const) {
      const sh = V(AT.arm, s), el = V(AT.fore, s), wr = V(AT.hand, s), arm = B.copy(el).sub(sh).cross(C.copy(wr).sub(el)).clone(); this.rest['arm' + n] = frame(A.copy(el).sub(sh), arm, new Quaternion()); this.rest['fore' + n] = frame(A.copy(wr).sub(el), arm, new Quaternion());
      for (const [k, a, b] of [['thigh', AT.thigh, AT.shin], ['shin', AT.shin, AT.cannon], ['cannon', AT.cannon, AT.hoof]] as const) this.rest[k + n] = frame(A.copy(V(b, s)).sub(V(a, s)), X1, new Quaternion());
    }
    const rock = rockMaterial(); this.slabs = g.slabs.map((s, i) => new SlabRig(s, i + 1, rock, i === g.slabs.length - 1)); this.debris = new Debris(rock); this.wave = new Wave(g, rock, this.debris); this.rocks = [rockMesh(rock, 4, 0.62), rockMesh(rock, 11, 0.55)];
    this.root.add(this.him, this.debris.root, this.wave.mesh, ...this.rocks, ...this.slabs.map(s => s.mesh)); if (sim.level.id === 'arena-minotaur') this.root.add(brokenMountain(sim.level, rock));
    this.snap(sim);
  }

  // --- pose from state ------------------------------------------------------
  private want(sim: Sim): Pose {
    const g = this.g, t = g.t, p: Pose = { ...REST }, s = g.side, time = sim.time, b = Math.sin(this.breath), low = ease(g.low), walk = Math.min(1, g.speed / 3) * (1 - low), P = sim.player.p;
    const set = (q: Partial<Pose>, k = 1) => { for (const n in q) p[n as Key] = mix(p[n as Key], q[n as Key]!, k); };
    /** One arm: side -1 is his left. */
    const arm = (side: number, x: number, y: number, z: number, k = 1) => set(side < 0 ? { Lx: x, Ly: y, Lz: z } : { Rx: x, Ry: y, Rz: z }, k);
    const L = Math.sin(this.phase * Math.PI), anger = g.fury;
    // Standing: heavy breath, weight hung from the hump. Fury draws him down and forward.
    set({ hipP: -0.12 - anger * 0.08, chP: -0.16 - anger * 0.12 + b * 0.022, spP: -0.14 + b * 0.012, nkP: 0.16 + b * 0.03 - anger * 0.06, hipY: 1.76 + b * 0.01 - anger * 0.05, curl: 0.3 + anger * 0.6, hipR: Math.sin(time * 0.7) * 0.02 }); p.Ly += b * 0.02; p.Ry += b * 0.02;
    p.Lz += -L * 0.55 * walk; p.Rz += L * 0.55 * walk; p.chT += -L * 0.13 * walk; p.hipT += L * 0.12 * walk; p.hipR += L * 0.05 * walk; p.chR -= L * 0.05 * walk; p.hipY -= (0.04 + 0.05 * Math.cos(this.phase * 2 * Math.PI)) * walk; p.hipP -= 0.06 * walk; p.nkP += 0.05 * walk;
    // Eyes on the player.
    const to = Math.atan2(-(g.look.x - g.p.x), -(g.look.z - g.p.z)), aim = clamp(angDiff(to, g.yaw), -1, 1), near = Math.hypot(P.x - g.p.x, P.z - g.p.z), dip = clamp((near < 6 ? (6 - near) * 0.07 : 0), 0, 0.3); p.nkT += aim * 0.45; p.hdT += aim * 0.45; p.nkP -= dip; p.hdP -= dip * 0.4;
    switch (g.state) {
      case 'guard': set({ hipY: 1.62, hipP: -0.22, chP: -0.3, nkP: 0.3, Lx: 1.45, Ly: -0.35, Lz: 0.45, Rx: 1.45, Ry: -0.35, Rz: 0.45, curl: -0.1, jaw: 0.12 }); p.chR += Math.sin(time * 1.1) * 0.03; break;
      case 'gore': {
        const w = over(t, 0, 0.55), go = over(t, 0.86, 0.98), back = over(t, 1.25, 1.8); // the head goes down and aside, then rips up
        set({ hipY: 1.46, hipZ: 0.28, hipP: -0.42, chP: -0.42, spP: -0.2, nkP: -0.35, nkR: s * 0.45, hdP: -0.55, hdR: s * 0.3, Lx: 0.95, Ly: -1.0, Lz: -0.7, Rx: 0.95, Ry: -1.0, Rz: -0.7, curl: 1 }, w * (1 - go)); set({ hipY: 1.66, hipZ: -0.3, hipP: -0.5, chP: -0.2, spP: -0.1, nkP: 0.75, nkR: -s * 0.35, hdP: 0.5, hdR: -s * 0.4, jaw: 0.3, Lx: 0.9, Ly: -0.8, Lz: -0.9, Rx: 0.9, Ry: -0.8, Rz: -0.9, curl: 1 }, go * (1 - back)); break;
      }
      case 'sweep': {
        const w = over(t, 0, 0.7), go = over(t, 0.93, 1.23), back = over(t, 1.35, 1.9), a = -s; // side 1 is his left arm, drawn far back
        set({ hipY: 1.6, hipT: s * 0.35, spT: s * 0.42, chT: s * 0.42, chR: -s * 0.2, nkT: -s * 0.42, hdT: -s * 0.25, jaw: 0.3, curl: 0.1 }, w * (1 - go)); arm(a, 1.35, 1.05, -0.3, w * (1 - go)); arm(-a, 0.6, -0.9, 1.0, w * (1 - go));
        set({ hipY: 1.5, hipP: -0.4, hipT: -s * 0.35, spT: -s * 0.5, chT: -s * 0.75, chR: -s * 0.25, nkT: s * 0.4, jaw: 0.45, curl: 0 }, go * (1 - back)); arm(a, -0.55, -0.75, 1.45, go * (1 - back)); arm(-a, 1.0, -0.8, -0.8, go * (1 - back)); break;
      }
      case 'stamp': { const w = over(t, 0, 0.8), go = over(t, 0.93, 1.03), back = over(t, 1.3, 1.7); set({ hipY: 1.95, hipP: 0.16, spP: 0.18, chP: 0.24, nkP: 0.3, hdP: 0.3, jaw: 0.7, Lx: 0.45, Ly: 1.35, Lz: 0.35, Rx: 0.45, Ry: 1.35, Rz: 0.35, curl: 1 }, w * (1 - go)); set({ hipY: 1.2, hipZ: 0.35, hipP: -0.75, spP: -0.35, chP: -0.35, nkP: 0.7, jaw: 0.5, Lx: 0.1, Ly: -1.15, Lz: 1.25, Rx: 0.1, Ry: -1.15, Rz: 1.25, curl: 1 }, go * (1 - back)); break; }
      case 'hurl': { const dig = over(t, 0, 0.3), up = over(t, 0.42, 0.95), go = over(t, 1.02, 1.16), back = over(t, 1.3, 1.6); set({ hipY: 1.15, hipZ: 0.3, hipP: -0.8, spP: -0.35, chP: -0.35, nkP: 0.6, Lx: -0.1, Ly: -1.2, Lz: 1.2, Rx: -0.1, Ry: -1.2, Rz: 1.2, curl: -0.2 }, dig * (1 - up)); set({ hipY: 1.8, hipP: 0.08, spP: 0.2, chP: 0.22, nkP: 0.1, jaw: 0.5, Lx: -0.3, Ly: 1.35, Lz: 0.1, Rx: -0.3, Ry: 1.35, Rz: 0.1, curl: -0.2 }, up * (1 - go)); set({ hipY: 1.6, hipP: -0.45, spP: -0.3, chP: -0.35, nkP: 0.4, jaw: 0.6, Lx: -0.1, Ly: -0.4, Lz: 1.6, Rx: -0.1, Ry: -0.4, Rz: 1.6, curl: -0.3 }, go * (1 - back)); break; }
      case 'shove': { const w = over(t, 0, 0.5), go = over(t, 0.7, 0.8), back = over(t, 0.95, 1.25); set({ hipY: 1.55, hipZ: 0.25, chP: 0.05, nkP: -0.1, hdP: -0.2, Lx: 0.75, Ly: -0.4, Lz: -0.25, Rx: 0.75, Ry: -0.4, Rz: -0.25, curl: -0.2 }, w * (1 - go)); set({ hipZ: -0.35, hipP: -0.5, chP: -0.4, nkP: 0.6, jaw: 0.6, Lx: 0.05, Ly: -0.35, Lz: 1.75, Rx: 0.05, Ry: -0.35, Rz: 1.75, curl: -0.3 }, go * (1 - back)); break; }
      case 'bellow': { const u = over(t, 0, 0.25) * (1 - over(t, 0.85, 1.15)); set({ hipY: 1.68, hipP: 0.05, spP: 0.12, chP: 0.2, nkP: 0.62, nkT: 0, hdT: 0, hdP: 0.55, jaw: 0.95, Lx: 1.0, Ly: -1.1, Lz: 0.1, Rx: 1.0, Ry: -1.1, Rz: 0.1, curl: 1 }, u); p.hdR += Math.sin(t * 34) * 0.035 * u; p.jaw += Math.sin(t * 41) * 0.05 * u; break; }
      case 'bite': {
        // "He bit himself": the forearm is dragged up into his own jaws and worried like meat.
        const u = over(t, 0.02, 0.34) * (1 - over(t, g.dur - 0.5, g.dur - 0.25)), k = Math.sin(t * 19) * u, clamped = over(t, 0.24, 0.36);
        set({ hipY: 1.62, hipP: -0.08, spP: -0.1, chP: -0.14, chT: 0.12, nkP: 0.12, nkT: 0.34, hdT: 0.3, hdP: -0.06, hdR: 0.22, jaw: mix(0.85, 0.5, clamped), curl: 1 }, u); arm(-1, -0.84, -0.1, 1.42, u); arm(1, 0.75, -0.95, -0.35, u); p.nkT += k * 0.16; p.hdR += k * 0.2; p.chT += k * 0.07; break;
      }
      case 'paw': p.hdP += Math.sin(t * 13) * 0.05; break;
      case 'turned': { const u = over(t, 0, 0.12) * (1 - over(t, 0.7, 1.3)); set({ hipP: 0.05, hipZ: 0.2, spT: -s * 0.25, chT: -s * 0.35, chP: 0.12, chR: -s * 0.3, nkT: -s * 0.7, nkP: 0.4, hdT: -s * 0.4, hdR: -s * 0.5, jaw: 0.6, Lx: 1.2, Ly: -0.5, Lz: 0.1, Rx: 1.3, Ry: -0.1, Rz: 0.2, curl: 0 }, u); break; }
      case 'dazed': { const u = 1 - over(t, g.dur - 0.5, g.dur), k = Math.sin(t * 15) * Math.exp(-t * 1.2); set({ hipY: 1.42, hipP: -0.35, chP: -0.35, nkP: -0.15, hdP: -0.25, jaw: 0.3, Lx: 0.7, Ly: -1.3, Lz: 0.8, curl: 0.2 }, u); arm(1, -0.55, 0.15, 0.95, u); p.nkR += k * 0.4 * u; p.hdT += k * 0.5 * u; break; }
      case 'reel': case 'won': {
        // Every part of him falls a different way, and is caught late.
        const u = g.state === 'won' ? 1 - over(t, 2.5, 4) : 1 - over(t, g.dur - 0.6, g.dur), a = time * 2.6, y = clamp(g.lurch, -1.6, 1.6);
        set({ hipY: 1.44 + Math.sin(a * 1.3) * 0.14, hipP: -0.3 + Math.sin(a * 0.9) * 0.22, hipR: Math.sin(a) * 0.17 - y * 0.08, spR: Math.sin(a - 0.5) * 0.16, chR: Math.sin(a - 0.9) * 0.24, chP: -0.3 + Math.sin(a * 0.9 - 0.9) * 0.2, chT: Math.sin(a * 0.7) * 0.3, nkP: 0.05 + Math.sin(a * 1.1 - 1.5) * 0.4, nkT: Math.sin(a * 0.8 - 1) * 0.5, nkR: Math.sin(a - 1.6) * 0.45, hdR: Math.sin(a - 2.1) * 0.45, hdT: Math.sin(a * 0.8 - 1.6) * 0.35, jaw: 0.4 + Math.sin(a * 1.7) * 0.15, Lx: 1.15 + Math.sin(a) * 0.35, Ly: -0.65 + Math.sin(a * 1.2) * 0.6, Lz: 0.3 + Math.sin(a * 0.8) * 0.6, Rx: 1.05 - Math.sin(a) * 0.4, Ry: -0.8 - Math.sin(a * 1.2 - 0.6) * 0.6, Rz: 0.35 - Math.sin(a * 0.8 - 0.4) * 0.6, curl: 0.1 }, u);
        if (g.state === 'won') { const k = over(t, 3, 5.4); set({ hipY: 0.92, hipP: -0.35, spP: -0.35, chP: -0.42 + b * 0.05, nkP: -0.25, hdP: -0.3, hdT: 0, nkT: 0.1, jaw: 0.3, Lx: 0.1, Ly: -1.0, Lz: 1.0, Rx: 0.3, Ry: -1.1, Rz: 0.85, curl: 0.5 }, k); } break;
      }
      case 'plant': { const u = 1 - over(t, 0.9, 2); set({ hipY: 1.05, hipP: -0.5, spP: -0.35, chP: -0.45, nkP: -0.1, hdP: -0.2, jaw: 0.4, Lx: 0.3, Ly: -1.2, Lz: 0.95, Rx: 0.5, Ry: -1.2, Rz: 0.75, curl: 0.4 }, u); set({ Lx: 1.45, Ly: -0.35, Lz: 0.45, Rx: 1.45, Ry: -0.35, Rz: 0.45, curl: -0.1 }, (1 - u) * 0.9); break; }
    }
    if (g.laugh > 0 && low < 0.3) { const u = Math.min(1, g.laugh * 3), k = Math.sin(g.laugh * 24); set({ nkP: p.nkP + 0.28, hdP: p.hdP + 0.12, jaw: 0.32 + k * 0.14 }, u); p.chP += k * 0.05 * u; p.Ly += k * 0.05 * u; p.Ry += k * 0.05 * u; }
    if (low > 0) {
      // On all fours the back rocks between hands and hooves, and the horns are carried level with a man's chest.
      const a = this.phase * Math.PI * 2, go = Math.min(1, g.speed / 8), charge = g.state === 'charge' ? 1 : 0; set({ ...LOW, hdT: aim * 0.2 * (1 - go), nkT: aim * 0.3 * (1 - go), hipT: 0, hipR: 0, chT: 0, chR: 0, spT: 0, nkR: 0, hdR: 0 }, low);
      p.hipY += (Math.sin(a + 0.6) * 0.17 * go) * low; p.hipP += Math.sin(a + 1.9) * 0.15 * go * low; p.spP += Math.sin(a + 1.2) * 0.13 * go * low; p.nkP += (-Math.sin(a + 1.5) * 0.16 * go - charge * 0.32) * low; p.hdP += (-charge * 0.3 - Math.sin(a + 1.1) * 0.06 * go) * low;
      if (g.state === 'skid') { p.hipZ += 0.25 * low; p.hipP += 0.28 * low; p.hipY -= 0.16 * low; p.nkP += 0.2 * low; }
      if (g.state === 'bite' || g.state === 'paw') { p.hipZ += 0.22 * low; p.hipY -= 0.12 * low; p.nkP -= 0.22 * low; p.hdP -= 0.3 * low; }
    }
    return p;
  }

  // --- skeleton -------------------------------------------------------------
  private set(name: string, parent: string | null, q: Quaternion) { const b = this.bone[name], f = this.f[name]; f.q.copy(q); if (parent) { const a = this.f[parent]; f.p.copy(b.position).applyQuaternion(a.q).add(a.p); b.quaternion.copy(a.q).invert().multiply(q); } else { f.p.copy(b.position); b.quaternion.copy(q); } }
  private turn(name: string, parent: string | null, pitch: number, yaw: number, roll: number) { Q.setFromAxisAngle(Y1, yaw).multiply(Q2.setFromAxisAngle(X1, pitch)).multiply(Q2.setFromAxisAngle(Z1, roll)); if (parent) Q.premultiply(this.f[parent].q); this.set(name, parent, Q.clone()); }
  /** Point a limb bone along `d` in the plane of `n`. */
  private along(name: string, parent: string, d: Vector3, n: Vector3) { frame(d, n, Q).multiply(Q2.copy(this.rest[name]).invert()); this.set(name, parent, Q.clone()); }
  /** Where the middle joint goes: `pole` is the way it bends. */
  private joint(a: Vector3, b: Vector3, l1: number, l2: number, pole: Vector3, out: Vector3) { const d = B.copy(b).sub(a), l = clamp(d.length(), 0.25, (l1 + l2) * 0.999); d.normalize(); const x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); N.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); return out.copy(a).addScaledVector(d, x).addScaledVector(N, h); }

  private solve(p: Pose, dt: number, time: number) {
    const g = this.g, low = ease(g.low), dist = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    this.bone.pelvis.position.set(0, p.hipY, AT.pelvis[2] + p.hipZ); this.turn('pelvis', null, p.hipP, p.hipT, p.hipR); this.turn('spine', 'pelvis', p.spP, p.spT, p.spR); this.turn('chest', 'spine', p.chP, p.chT, p.chR); const swell = 1 + Math.sin(this.breath) * 0.014; this.bone.chest.scale.set(swell, 1, swell);
    this.turn('neck', 'chest', p.nkP, p.nkT, p.nkR); this.turn('head', 'neck', p.hdP, p.hdT, p.hdR); this.bone.jaw.rotation.x = -clamp(p.jaw, 0, 1.05) * 0.62;
    const l = this.limbs, un = -this.him.rotation.y;
    for (const m of l) {
      const s = m.side, n = m.n;
      // Leg: hoof on the ground, hock behind it, knee before.
      const foot = m.at.copy(m.foot).sub(this.him.position).applyAxisAngle(Y1, un), hip = C.copy(this.bone['thigh' + n].position).applyQuaternion(this.f.pelvis.q).add(this.f.pelvis.p).clone(), lift = foot.y, lean = clamp((hip.z - foot.z) * 0.35, -0.5, 0.5) + lift * 0.9;
      foot.y += AT.hoof[1]; const lc = dist(AT.cannon, AT.hoof), hock = new Vector3(foot.x, foot.y + lc * Math.cos(0.52 + lean), foot.z + lc * Math.sin(0.52 + lean)), l1 = dist(AT.thigh, AT.shin), l2 = dist(AT.shin, AT.cannon);
      // A leg at full stretch comes up on its toe.
      const far = hock.distanceTo(hip), most = (l1 + l2) * 0.995; if (far > most) hock.lerp(hip, 1 - most / far);
      const knee = this.joint(hip, hock, l1, l2, A.set(s * 0.25, 0.25, -1), new Vector3()); this.along('thigh' + n, 'pelvis', A.copy(knee).sub(hip), X1); this.along('shin' + n, 'thigh' + n, A.copy(hock).sub(knee), X1); this.along('cannon' + n, 'shin' + n, A.copy(foot).sub(hock), X1); this.set('hoof' + n, 'cannon' + n, new Quaternion().setFromAxisAngle(X1, -clamp(lift * 1.6, 0, 1.1)));
      // Arm: from the chest when he stands, to the earth when he runs.
      const out = n === 'L' ? p.Lx : p.Rx, up = n === 'L' ? p.Ly : p.Ry, f = n === 'L' ? p.Lz : p.Rz, sh = new Vector3(s * AT.arm[0], AT.arm[1] - AT.chest[1], AT.arm[2] - AT.chest[2]).applyQuaternion(this.f.chest.q).add(this.f.chest.p), hand = new Vector3(s * out, up, -f).applyQuaternion(this.f.chest.q).add(sh);
      if (low > 0) hand.lerp(A.copy(m.palm).sub(this.him.position).applyAxisAngle(Y1, un).add(B.set(0, 0.34, 0)), ease(low * 1.4));
      const a1 = dist(AT.arm, AT.fore), a2 = dist(AT.fore, AT.hand), d = hand.distanceTo(sh); if (d > (a1 + a2) * 0.995) hand.sub(sh).setLength((a1 + a2) * 0.995).add(sh);
      const pole = new Vector3(s * 0.75, -0.35, 0.9).applyQuaternion(this.f.chest.q).lerp(A.set(s * 0.8, 0.1, 0.9), low), elbow = this.joint(sh, hand, a1, a2, pole, new Vector3()), up1 = elbow.clone().sub(sh), fo = hand.clone().sub(elbow), nn = up1.clone().cross(fo); if (nn.lengthSq() < 1e-5) nn.copy(X1);
      this.along('arm' + n, 'chest', up1, nn); this.along('fore' + n, 'arm' + n, fo, nn); const flat = Q.copy(this.f['fore' + n].q).slerp(Q2.setFromAxisAngle(X1, 0.25), low * 0.85).clone(); this.set('hand' + n, 'fore' + n, flat); this.bone['fist' + n].rotation.set(0, 0, s * mix(p.curl, 0.5, low) * 0.9);
    }
    // Tail: whip at the end of a long chain.
    this.tail.forEach(([a, b], i) => { const lash = Math.sin(time * (1.3 + g.fury * 2.4) - i * 0.9) * (0.1 + g.fury * 0.16) * (1 + i * 0.3); a.to((i ? 0.02 : 0.35) + low * (i ? 0.16 : 0.75) + Math.min(0.3, g.speed * 0.03), dt); b.to(lash - this.roll * 0.25, dt); this.bone['tail' + i].rotation.set(a.x - (i ? 0 : p.hipP * 0.6), 0, b.x); });
    const back = Math.max(low, p.jaw > 0.55 ? 0.8 : 0); this.ears.forEach((e, i) => { const s = i ? 1 : -1; e.to(back * 0.6 + Math.max(0, Math.sin(time * 1.7 + i * 2.4) - 0.93) * 6 * (1 - back), dt); this.bone[i ? 'earR' : 'earL'].rotation.set(0, -s * e.x, -s * e.x * 0.5); });
  }

  // --- feet -----------------------------------------------------------------
  private home(m: Limb, out: Vector3) { const g = this.g, wide = g.state === 'guard' || g.state === 'plant' ? 0.72 : g.state === 'reel' || g.state === 'won' ? 0.62 : 0.52, split = g.state === 'guard' ? 0 : m.side * 0.16; return out.set(m.side * wide, 0, 0.05 + split + this.pose.hipZ.x * 0.8).applyAxisAngle(Y1, this.him.rotation.y).add(this.him.position); }
  private feet(dt: number, snap: boolean) {
    const g = this.g, low = ease(g.low), y = this.him.rotation.y, run = low > 0.45 && g.speed > 2;
    if (run) this.phase += g.speed * dt / 5; else if (g.low < 0.3) this.phase += g.speed * dt / 1.75;
    for (const m of this.limbs) {
      if (run) {
        // Bounding: a foot on the ground travels back exactly as fast as he goes forward.
        const cyc = (off: number, z0: number, hold: number, high: number, out: Vector3, x: number) => { const u = (((this.phase + off) % 1) + 1) % 1, L = 5 * hold; let z: number, h = 0; if (u < hold) z = z0 - L / 2 + u / hold * L; else { const k = (u - hold) / (1 - hold); z = z0 + L / 2 - ease(k) * L; h = Math.sin(k * Math.PI) * high; } const was = out.y; out.set(x, h, z).applyAxisAngle(Y1, y).add(this.him.position); return was > this.him.position.y + 0.04 && h === 0; };
        const a = cyc(m.side * 0.035, 0.75, 0.28, 0.5, m.foot, m.side * 0.46), b = cyc(0.5 + m.side * 0.05, -1.0, 0.27, 0.42, m.palm, m.side * 0.62); if (a) this.thud(m.foot, 1); if (b) this.thud(m.palm, 1.2); m.t = 1; m.down = true; continue;
      }
      const want = this.home(m, A).clone(), v = g.speed; if (snap) { m.foot.copy(want); m.t = 1; m.down = true; }
      const other = this.limbs[m.side < 0 ? 1 : 0], gap = Math.hypot(m.foot.x - want.x, m.foot.z - want.z);
      if (m.down) { m.foot.y += (this.him.position.y - m.foot.y) * Math.min(1, dt * 20); if (gap > (v > 1 ? 0.42 : 0.2) && (other.down || gap > 1.5)) { m.down = false; m.t = 0; m.dur = clamp(0.62 - v * 0.055, 0.2, 0.46); m.from.copy(m.foot); } }
      if (!m.down) { m.t += dt / m.dur; if (v > 0.5) { const l = Math.hypot(want.x - m.from.x, want.z - m.from.z) || 1, k = Math.min(0.62, v * 0.17); want.x += (want.x - m.from.x) / l * k; want.z += (want.z - m.from.z) / l * k; } const u = ease(m.t); m.foot.set(mix(m.from.x, want.x, u), this.him.position.y + Math.sin(Math.min(1, m.t) * Math.PI) * 0.34, mix(m.from.z, want.z, u)); if (m.t >= 1) { m.down = true; this.thud(m.foot, 0.7); } }
      // Palms wait under the shoulders; one tears at the ground before he goes.
      const paw = g.low > 0.6 && (g.state === 'bite' || g.state === 'paw') && m.side > 0 ? 1 : 0, c = Math.max(0, Math.sin(g.t * 15)) * paw; m.palm.set(m.side * 0.7, c * 0.3, -0.98 + (paw ? Math.cos(g.t * 15) * 0.32 : 0)).applyAxisAngle(Y1, y).add(this.him.position); if (paw && dt && Math.random() < dt * 14) this.debris.chip(m.palm, 1, 3, this.him.position.y, 0.06);
    }
    if (g.state === 'stamp') { const u = over(g.t, 0.1, 0.75) * (1 - over(g.t, 0.93, 1.02)), m = this.limbs[g.side < 0 ? 0 : 1]; if (u > 0) { this.home(m, m.foot); m.foot.y += u * 0.85; m.foot.add(A.set(0, 0, -0.35 * u).applyAxisAngle(Y1, y)); m.down = true; } }
  }
  private thud(p: Vector3, k: number) { this.down = Math.max(this.down, k); this.debris.puff(p, k > 0.9 ? 2 : 1, 0.3 + k * 0.25, 1.1 + k); if (k > 0.9) this.debris.chip(p, 2, 3.2, this.him.position.y, 0.07); }

  // --- frame ----------------------------------------------------------------
  private snap(sim: Sim) { this.yaw.x = this.g.yaw; this.yaw.v = 0; this.place(); this.feet(0, true); const p = this.want(sim); for (const k in p) { const s = this.pose[k as Key]; s.x = p[k as Key]; s.v = 0; } this.feet(0, true); for (const t of this.tail) for (const s of t) s.v = 0; this.last = sim.time; }
  private place() { const g = this.g; this.him.position.set(g.p.x, g.p.y, g.p.z); this.him.rotation.y = this.yaw.x; }
  update(sim: Sim, dt: number) {
    const g = this.g; if (Math.abs(sim.time - this.last) > 0.25) this.snap(sim); this.last = sim.time; this.breath += dt * (1.5 + g.fury * 2.2 + (g.state === 'reel' ? 3 : 0));
    const y0 = this.yaw.x; this.yaw.to(this.yaw.x + angDiff(g.yaw, this.yaw.x), dt); this.roll = this.roll * 0.9 + clamp((this.yaw.x - y0) / Math.max(dt, 0.001), -4, 4) * 0.1; this.place(); this.feet(dt, false);
    const w = this.want(sim), p = {} as Pose; w.chR += this.roll * 0.05; w.hipR += this.roll * 0.03; this.down = Math.max(0, this.down - dt * 5); w.hipY -= this.down * 0.05 * (1 - g.low); w.chP -= this.down * 0.04 * (1 - g.low);
    const quick = g.state === 'gore' || g.state === 'sweep' || g.state === 'stamp' || g.state === 'shove' || g.state === 'hurl' || g.state === 'turned' ? 1.9 : 1; for (const k in w) { const s = this.pose[k as Key], o = s.w; s.w = o * quick; p[k as Key] = s.to(w[k as Key], dt); s.w = o; }
    this.solve(p, dt, sim.time); this.him.updateMatrixWorld(true);
    for (const s of this.slabs) s.update(); this.wave.update(); this.debris.update(dt); this.stones(); this.breathe(dt);
  }
  private stones() {
    const g = this.g, held = g.state === 'hurl' && g.t > 0.3 && g.t < 1.06, [a, b] = this.rocks; a.visible = held; if (held) { this.bone.fistL.getWorldPosition(A); this.bone.fistR.getWorldPosition(B); a.position.copy(A).add(B).multiplyScalar(0.5); a.position.y += 0.12; a.rotation.set(g.t * 0.6, 1, 0.3); a.scale.setScalar(over(g.t, 0.3, 0.45)); }
    const s = g.stones[0]; b.visible = !!s; if (s) { const u = s.t / s.dur; b.position.set(mix(s.from.x, s.to.x, u), mix(s.from.y, s.to.y, u) + Math.sin(u * Math.PI) * 1.8, mix(s.from.z, s.to.z, u)); b.rotation.set(-u * 7, u * 3, 0); }
  }
  /** Breath from the nostrils: the lungs of something four times a man's weight. */
  private breathe(dt: number) { this.snort -= dt; if (this.snort > 0 || Math.sin(this.breath) < 0.6 && this.g.laugh <= 0) return; this.snort = this.g.laugh > 0 ? 0.16 : 0.7; const h = this.bone.head; for (const s of [-1, 1]) { A.set(s * 0.1, -0.32, -0.95); h.localToWorld(A); B.set(s * 0.3, -0.5, -0.9).applyQuaternion(h.getWorldQuaternion(Q)).multiplyScalar(1.6); this.debris.puff(A, 1, 0.1 + this.g.fury * 0.07, 0.3, B, 0.7); } }
  event(e: GuardianEvent) {
    const p = e.p, y = this.g.p.y, d = this.debris;
    switch (e.what) {
      case 'shatter': d.puff({ ...p, y: y + 1 }, 16, 1.5, 6, { x: this.g.dir.x * 3, y: 1, z: this.g.dir.z * 3 }, 2.4); d.chip(p, 34, 8, y, 0.16); break;
      case 'crack': case 'wall': d.puff(p, 8, 0.9, 4, undefined, 1.6); d.chip(p, 16, 5, y, 0.11); break;
      case 'split': d.puff({ ...p, y: p.y + 3 }, 6, 0.8, 1.5, undefined, 2); break;
      case 'stamp': d.puff(p, 10, 0.9, 6); d.chip(p, 14, 5, y); break;
      case 'stone': d.puff(p, 7, 0.8, 4, undefined, 1.5); d.chip(p, 16, 5, y, 0.13); break;
      case 'tear': d.puff(p, 3, 0.6, 2); d.chip(p, 8, 4, y); break;
      case 'skid': case 'feint': d.puff(p, 7, 0.8, 3, { x: this.g.dir.x * 4, y: 0.5, z: this.g.dir.z * 4 }, 1.5); d.chip(p, 8, 4, y); break;
    }
  }
  dispose() { this.root.traverse(o => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => x.dispose()); } }); }
}
