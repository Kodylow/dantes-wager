import RAPIER, { type Collider, type ImpulseJoint, type RigidBody, type World } from '@dimforge/rapier3d-simd-compat';
import type { Way } from '../../sim/combat/moves.ts';
import type { Lost, Solid, V3 } from '../../sim/types.ts';

/** Where the dead go. Nothing in the sim reads any of this: who is hit or dead is settled there, and here they only fall. */
export interface Blow { /** Which way he is knocked, over the ground. Any length. */ x: number; z: number; /** Metres a second it gives the whole body: 3 drops him, 7 throws him, 12 is a great blow. */ force: number; way: Way }
export interface Fall {
  /** World matrix, 16 numbers, column-major, of each bone at the moment of death, in skeleton order. */
  bones: Float32Array; vel: V3; blow: Blow | null; lost: Lost[];
  /** 1 is a man. Also read from the matrices, so it only sets his weight. */ size: number;
}
export interface Frame { names: string[]; parents: number[]; /** 16 per bone. */ inverses: Float32Array }
/** Something struck something hard. `speed`: metres a second into the surface. `handle`: whose body, or -1 for rubble. `on`: what it met. */
export interface Knock extends V3 { speed: number; handle: number; on: 'world' | 'body' | 'rubble' }
/** A loose piece of scenery, for scenery.ts. */
export interface Piece { p: V3; q: { x: number; y: number; z: number; w: number }; v: V3; w: V3; shape: 'box' | 'rod' | 'disc' | 'ball'; /** Half sizes; a rod and a disc stand along y. */ h: V3; dense?: number }

const H = 1 / 60, G = 16;
/** Groups: who touches whom. High half: what it is. Low half: what it meets. Arms and shins of two bodies pass each other by: nobody sees it in a heap, and it halves the work. */
const WORLD = 1, TRUNK = 2, BIT = 4, LIMB = 8, BODY = TRUNK | LIMB, meets = (is: number, who: number) => (is << 16 | who) >>> 0;
/** The eleven parts, parents first. `limb`: what must be lost for its joint to be gone. */
interface Part { bone: string; up: number; pivot: string; limb?: Lost; /** From and to, in metres in the bone's own frame, or the names of the bones it runs between. */ r: number; dense: number; /** Least and most turn about x, y and z against the bone it hangs from, in the space of our T-pose. */ lim: [number, number, number, number, number, number]; tone: number }
const flip = (l: Part['lim']): Part['lim'] => [l[0], l[1], -l[3], -l[2], -l[5], -l[4]];
const ARM: Part['lim'] = [-1.1, 1.1, -2, 0.9, -0.9, 1.55], ELBOW: Part['lim'] = [-0.8, 0.8, -2.45, 0, -0.35, 0.35], LEG: Part['lim'] = [-0.45, 1.5, -0.5, 0.6, -0.8, 0.15], KNEE: Part['lim'] = [-2.35, 0, -0.2, 0.2, -0.12, 0.12];
const PARTS: Part[] = [
  { bone: 'Hips', up: -1, pivot: 'Hips', r: 0.115, dense: 1.3, lim: [0, 0, 0, 0, 0, 0], tone: 0 },
  { bone: 'Chest', up: 0, pivot: 'Spine2', limb: 'half', r: 0.14, dense: 1.2, lim: [-0.75, 0.4, -0.5, 0.5, -0.45, 0.45], tone: 1.3 },
  { bone: 'Head', up: 1, pivot: 'Neck2', limb: 'head', r: 0.1, dense: 1, lim: [-0.85, 0.6, -0.7, 0.7, -0.45, 0.45], tone: 1 },
  { bone: 'LeftArm', up: 1, pivot: 'LeftArm', limb: 'armL', r: 0.05, dense: 1.2, lim: ARM, tone: 0.7 },
  { bone: 'LeftForeArm', up: 3, pivot: 'LeftForeArm', r: 0.04, dense: 1.2, lim: ELBOW, tone: 0.7 },
  { bone: 'RightArm', up: 1, pivot: 'RightArm', limb: 'armR', r: 0.05, dense: 1.2, lim: flip(ARM), tone: 0.7 },
  { bone: 'RightForeArm', up: 5, pivot: 'RightForeArm', r: 0.04, dense: 1.2, lim: flip(ELBOW), tone: 0.7 },
  { bone: 'LeftLeg', up: 0, pivot: 'LeftLeg', limb: 'legL', r: 0.068, dense: 1.1, lim: LEG, tone: 1 },
  { bone: 'LeftShin', up: 7, pivot: 'LeftShin', r: 0.05, dense: 1.1, lim: KNEE, tone: 1 },
  { bone: 'RightLeg', up: 0, pivot: 'RightLeg', limb: 'legR', r: 0.068, dense: 1.1, lim: flip(LEG), tone: 1 },
  { bone: 'RightShin', up: 9, pivot: 'RightShin', r: 0.05, dense: 1.1, lim: flip(KNEE), tone: 1 },
];
/** How hard a body straightens as it lets go. */
const UNFOLD = 60;
const N = PARTS.length, TOP = [1, 2, 3, 4, 5, 6];
/** Bones between two parts bend with both. [bone, lower part, upper part, share of the upper]. */
const BETWEEN: [string, number, number, number][] = [['Spine1', 0, 1, 0.2], ['Spine2', 0, 1, 0.55], ['Neck1', 1, 2, 0.25], ['Neck2', 1, 2, 0.6]];
const CUTS: [RegExp, Lost][] = [[/^(Neck2|Head)/, 'head'], [/^Left(Arm|ForeArm|Hand|Thumb|Index|Middle|Ring|Pinky)/, 'armL'], [/^Right(Arm|ForeArm|Hand|Thumb|Index|Middle|Ring|Pinky)/, 'armR'], [/^Left(Leg|Shin|Foot|Toe)/, 'legL'], [/^Right(Leg|Shin|Foot|Toe)/, 'legR']];
/** Which limb a bone goes with when it is cut off. The renderer must not draw a triangle that has corners on both sides of a cut. */
export const limbOf = (bone: string): Lost | null => CUTS.find(([r]) => r.test(bone))?.[1] ?? null;
/** Bones that stay with the legs when a body is parted at the waist. */
export const isLower = (bone: string): boolean => /^(Root|Hips|Spine1$|(Left|Right)(Leg|Shin|Foot|Toe))/.test(bone);

type M = Float64Array;
const mul = (o: M, oi: number, a: ArrayLike<number>, ai: number, b: ArrayLike<number>, bi: number) => { for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) o[oi + c * 4 + r] = a[ai + r]! * b[bi + c * 4]! + a[ai + 4 + r]! * b[bi + c * 4 + 1]! + a[ai + 8 + r]! * b[bi + c * 4 + 2]! + (c === 3 ? a[ai + 12 + r]! : 0); };
/** Matrix of a place and a turn, from seven numbers. */
const mat = (o: M, oi: number, t: ArrayLike<number>, i: number) => {
  const x = t[i + 3]!, y = t[i + 4]!, z = t[i + 5]!, w = t[i + 6]!;
  o[oi] = 1 - 2 * (y * y + z * z); o[oi + 1] = 2 * (x * y + z * w); o[oi + 2] = 2 * (x * z - y * w); o[oi + 4] = 2 * (x * y - z * w); o[oi + 5] = 1 - 2 * (x * x + z * z); o[oi + 6] = 2 * (y * z + x * w);
  o[oi + 8] = 2 * (x * z + y * w); o[oi + 9] = 2 * (y * z - x * w); o[oi + 10] = 1 - 2 * (x * x + y * y); o[oi + 12] = t[i]!; o[oi + 13] = t[i + 1]!; o[oi + 14] = t[i + 2]!;
};
const spin = (t: ArrayLike<number>, i: number, v: V3): V3 => { const x = t[i + 3]!, y = t[i + 4]!, z = t[i + 5]!, w = t[i + 6]!, a = 2 * (y * v.z - z * v.y), b = 2 * (z * v.x - x * v.z), c = 2 * (x * v.y - y * v.x); return { x: v.x + w * a + y * c - z * b, y: v.y + w * b + z * a - x * c, z: v.z + w * c + x * b - y * a }; };
/** Turn of a bone's matrix, whatever its scale. */
function turnOf(b: ArrayLike<number>, i: number, s: number): [number, number, number, number] {
  const m = (r: number, c: number) => b[i + c * 4 + r]! / s, t = m(0, 0) + m(1, 1) + m(2, 2); let q: [number, number, number, number];
  if (t > 0) { const k = 0.5 / Math.sqrt(t + 1); q = [(m(2, 1) - m(1, 2)) * k, (m(0, 2) - m(2, 0)) * k, (m(1, 0) - m(0, 1)) * k, 0.25 / k]; }
  else if (m(0, 0) > m(1, 1) && m(0, 0) > m(2, 2)) { const k = 2 * Math.sqrt(1 + m(0, 0) - m(1, 1) - m(2, 2)); q = [k / 4, (m(0, 1) + m(1, 0)) / k, (m(0, 2) + m(2, 0)) / k, (m(2, 1) - m(1, 2)) / k]; }
  else if (m(1, 1) > m(2, 2)) { const k = 2 * Math.sqrt(1 + m(1, 1) - m(0, 0) - m(2, 2)); q = [(m(0, 1) + m(1, 0)) / k, k / 4, (m(1, 2) + m(2, 1)) / k, (m(0, 2) - m(2, 0)) / k]; }
  else { const k = 2 * Math.sqrt(1 + m(2, 2) - m(0, 0) - m(1, 1)); q = [(m(0, 2) + m(2, 0)) / k, (m(1, 2) + m(2, 1)) / k, k / 4, (m(1, 0) - m(0, 1)) / k]; }
  const l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}
const len = (v: V3) => Math.hypot(v.x, v.y, v.z), sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }), add = (a: V3, b: V3, k = 1): V3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k }), cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }), clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const tmpV = { x: 0, y: 0, z: 0 }, tmpQ = { x: 0, y: 0, z: 0, w: 1 };

/** Anything that tumbles: a body of eleven parts, or one piece of rubble. */
interface Heap {
  handle: number; bodies: RigidBody[]; cols: Collider[]; /** Seven numbers a part: place and turn, now and one tick ago. */ now: M; was: M; held: boolean; age: number; quiet: number; calm: number; c: V3; r: number; doll?: Doll; bump: number; fresh: boolean;
}
interface Doll {
  joints: (ImpulseJoint | null)[]; /** Pivot in the frame of the part above and in its own. */ a1: V3[]; a2: V3[]; /** Turn at each joint when he died, as angles. */ turn: number[][]; /** How he sprawls once he lets go: the same angles. */ sprawl: number[][]; tone: number; loose: boolean;
  /** Each bone, times its inverse bind, seen from the part that carries it; and again from the upper part where two share it. */ low: M; top: M; scale: number;
}
export class Wreck {
  /** Once for the page: a second start while the first is on its way would swap the memory under whatever was made in it. */ private static ready: Promise<void> | null = null;
  static load(): Promise<void> { return this.ready ??= RAPIER.init(); }
  readonly most: number;
  /** Hard contacts of the last `update`. */
  readonly knocks: Knock[] = [];
  /** Where he is and how he moves, as last told. */
  readonly him = { p: { x: 0, y: -1e9, z: 0 } as V3, v: { x: 0, y: 0, z: 0 } as V3 };
  readonly world: World; private events = new RAPIER.EventQueue(true); private left = 0; private frame: Frame; private carry: Int8Array; private carry2: Int8Array; private share: Float64Array; private at: number[]; private idx: Map<string, number>;
  private dolls: (Heap | null)[]; private bits: (Heap | null)[] = []; private free: number[] = []; private gen = 0; private owner = new Map<number, Heap>(); private solids = new Map<string, RigidBody>(); private halves = new Map<string, V3>(); private low = 0; private seed = 1; private world16 = new Float64Array(16 * N);
  constructor(solids: Solid[], skeleton: Frame, opt: { most?: number } = {}) {
    this.most = opt.most ?? 45; this.frame = skeleton; this.dolls = Array.from({ length: this.most }, () => null); const w = this.world = new RAPIER.World({ x: 0, y: -G, z: 0 }); w.timestep = H; w.numSolverIterations = 4; w.lengthUnit = 1; w.integrationParameters.normalizedAllowedLinearError = 0.004; w.integrationParameters.contact_natural_frequency = 60;
    const n = skeleton.names.length; this.idx = new Map(skeleton.names.map((x, i) => [x, i])); this.at = PARTS.map(p => this.of(p.bone)); this.carry = new Int8Array(n).fill(-1); this.carry2 = new Int8Array(n).fill(-1); this.share = new Float64Array(n);
    this.at.forEach((b, k) => { this.carry[b] = k; }); for (const [b, lo, hi, s] of BETWEEN) { const i = this.of(b); this.carry[i] = lo; this.carry2[i] = hi; this.share[i] = s; }
    for (let i = 0; i < n; i++) if (this.carry[i]! < 0) { let p = skeleton.parents[i]!; while (p >= 0 && this.carry[p]! < 0) p = skeleton.parents[p]!; this.carry[i] = p < 0 ? 0 : this.carry[p]!; }
    for (const s of solids) if (!s.off) this.solid(s.id, s.c, s.h, s.yaw);
  }
  private of(name: string): number { const i = this.idx.get(name); if (i === undefined) throw new Error(`wreck: the skeleton has no ${name}`); return i; }
  private solid(id: string, c: V3, h: V3, yaw: number): RigidBody { const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(c.x, c.y, c.z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })); this.world.createCollider(RAPIER.ColliderDesc.cuboid(h.x, h.y, h.z).setFriction(0.9).setCollisionGroups(meets(WORLD, BODY | BIT)), b); this.solids.set(id, b); this.halves.set(id, h); this.low = Math.min(this.low, c.y - h.y); return b; }
  private rand(a = -1, b = 1): number { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return a + (b - a) * this.seed / 4294967296; }
  private doll(handle: number): Heap | null { const d = this.dolls[handle % this.most]; return d && d.handle === handle ? d : null; }

  /** One more dead. His row is `handle % most`: no two bodies share it, and one that is given up hands it on. */
  fall(f: Fall): number {
    let slot = this.dolls.indexOf(null);
    if (slot < 0) { slot = 0; this.dolls.forEach((d, i) => { const o = this.dolls[slot]!; if (Number(d!.held) > Number(o.held) || d!.held === o.held && d!.handle < o.handle) slot = i; }); this.drop(this.dolls[slot]!.handle); }
    const handle = ++this.gen * this.most + slot, F = f.bones, s = Math.hypot(F[this.at[0]! * 16]!, F[this.at[0]! * 16 + 1]!, F[this.at[0]! * 16 + 2]!) || 1, lost = new Set(f.lost), org = (i: number): V3 => ({ x: F[i * 16 + 12]!, y: F[i * 16 + 13]!, z: F[i * 16 + 14]! });
    const now = new Float64Array(N * 7), inFrame = (k: number, p: V3): V3 => { const d = { x: p.x - now[k * 7]!, y: p.y - now[k * 7 + 1]!, z: p.z - now[k * 7 + 2]! }, i = k * 7; return spin([0, 0, 0, -now[i + 3]!, -now[i + 4]!, -now[i + 5]!, now[i + 6]!], 0, d); };
    PARTS.forEach((p, k) => { const o = org(this.at[k]!), q = turnOf(F, this.at[k]! * 16, s), u = p.up * 7; if (p.up >= 0 && q[0] * now[u + 3]! + q[1] * now[u + 4]! + q[2] * now[u + 5]! + q[3] * now[u + 6]! < 0) for (let i = 0; i < 4; i++) q[i]! *= -1; now.set([o.x, o.y, o.z, ...q], k * 7); });
    const vels = this.throwOf(f, now, lost), bodies: RigidBody[] = [], cols: Collider[] = [], d: Doll = { joints: [], a1: [], a2: [], turn: [], sprawl: this.sprawl(), tone: 1, loose: false, low: new Float64Array(F.length), top: new Float64Array(F.length), scale: s };
    const h: Heap = { handle, bodies, cols, now, was: now.slice(), held: false, age: 0, quiet: 0, calm: 0, c: org(this.at[0]!), r: 1, doll: d, bump: 0, fresh: true };
    PARTS.forEach((p, k) => {
      const i = k * 7, b = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(now[i]!, now[i + 1]!, now[i + 2]!).setRotation({ x: now[i + 3]!, y: now[i + 4]!, z: now[i + 5]!, w: now[i + 6]! }).setLinvel(vels[k]!.v.x, vels[k]!.v.y, vels[k]!.v.z).setAngvel(vels[k]!.w).setAngularDamping(1.2).setLinearDamping(0.05).setCanSleep(false).setSoftCcdPrediction(0.25)); bodies.push(b);
      const cap = (a: V3, z: V3, r: number, dense: number) => {
        const e = sub(z, a), l = Math.max(len(e), 1e-4), u = { x: e.x / l, y: e.y / l, z: e.z / l }, half = Math.max(l / 2 - r * 0.6, 0.005), q = u.y < -0.9999 ? { x: 1, y: 0, z: 0, w: 0 } : { x: u.z, y: 0, z: -u.x, w: 1 + u.y }, n = Math.hypot(q.x, q.z, q.w) || 1, m = add(a, e, 0.5);
        const c = this.world.createCollider(RAPIER.ColliderDesc.capsule(half, r).setTranslation(m.x, m.y, m.z).setRotation({ x: q.x / n, y: 0, z: q.z / n, w: q.w / n }).setDensity(dense * f.size).setFriction(0.75).setRestitution(0.08).setCollisionGroups(k < 3 || k === 7 || k === 9 ? meets(TRUNK, WORLD | BODY | BIT) : meets(LIMB, WORLD | TRUNK | BIT)).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS).setActiveHooks(RAPIER.ActiveHooks.FILTER_CONTACT_PAIRS), b); cols.push(c); this.owner.set(c.handle, h);
      };
      const to = (bone: string) => inFrame(k, org(this.of(bone))), O = { x: 0, y: 0, z: 0 }, r = p.r * s, side = p.bone.startsWith('Left') ? 'Left' : 'Right';
      if (k === 0) cap({ x: -0.13 * s, y: -0.02 * s, z: 0 }, { x: 0.13 * s, y: -0.02 * s, z: 0 }, r, p.dense);
      else if (k === 1) cap({ x: -0.15 * s, y: 0.12 * s, z: 0 }, { x: 0.15 * s, y: 0.12 * s, z: 0 }, r, p.dense);
      else if (k === 2) cap({ x: 0, y: 0.02 * s, z: 0 }, { x: 0, y: 0.17 * s, z: -0.02 * s }, r, p.dense);
      else if (k === 4 || k === 6) { const e = to(`${side}Hand`); cap(O, add(e, e, 0.11 * s / Math.max(len(e), 0.01)), r, p.dense); }
      else if (k === 8 || k === 10) { const a = to(`${side}Foot`), t = to(`${side}ToeBase`); cap(O, a, r, p.dense); cap(add(a, sub(t, a), -0.1), add(t, sub(t, a), 0.35), 0.035 * s, 0.7); }
      else cap(O, to(PARTS[k + 1]!.bone), r, p.dense);
      if (p.up < 0) { d.a1.push(O); d.a2.push(O); d.joints.push(null); d.turn.push([0, 0, 0]); return; }
      const j = org(this.of(p.pivot)), a1 = inFrame(p.up, j), a2 = inFrame(k, j), u = p.up * 7, qa = [-now[u + 3]!, -now[u + 4]!, -now[u + 5]!, now[u + 6]!] as const, qb = [now[i + 3]!, now[i + 4]!, now[i + 5]!, now[i + 6]!] as const; d.a1.push(a1); d.a2.push(a2);
      d.turn.push([qa[3] * qb[0] + qa[0] * qb[3] + qa[1] * qb[2] - qa[2] * qb[1], qa[3] * qb[1] - qa[0] * qb[2] + qa[1] * qb[3] + qa[2] * qb[0], qa[3] * qb[2] + qa[0] * qb[1] - qa[1] * qb[0] + qa[2] * qb[3]].map(x => 2 * Math.asin(clamp(x, -1, 1))));
      if (p.limb && lost.has(p.limb)) { d.joints.push(null); return; }
      const joint = this.world.createImpulseJoint(RAPIER.JointData.spherical(a1, a2), bodies[p.up]!, b, false); joint.setContactsEnabled(false); d.joints.push(joint);
    });
    const parts = new Float64Array(16 * N), inv = new Float64Array(16), n = this.frame.names.length; for (let k = 0; k < N; k++) mat(parts, k * 16, now, k * 7);
    const seen = (o: M, i: number, k: number) => { const m = k * 16, t = [parts[m + 12]!, parts[m + 13]!, parts[m + 14]!]; for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) inv[c * 4 + r] = parts[m + r * 4 + c]!; inv[12 + r] = -(parts[m + r * 4]! * t[0]! + parts[m + r * 4 + 1]! * t[1]! + parts[m + r * 4 + 2]! * t[2]!); } const w = new Float64Array(16); mul(w, 0, F, i * 16, this.frame.inverses, i * 16); mul(o, i * 16, inv, 0, w, 0); };
    for (let i = 0; i < n; i++) { seen(d.low, i, this.carry[i]!); if (this.carry2[i]! >= 0) seen(d.top, i, this.carry2[i]!); }
    // A cut neck stays on the shoulders and a cut waist goes with the ribs: nothing hangs between two pieces.
    d.loose = lost.has('half') || lost.has('head'); this.muscle(h, 0); this.dolls[slot] = h; return handle;
  }
  /** How each part leaves the blow. The whole of it is one turning, travelling body, and then the part that was struck goes first. */
  private throwOf(f: Fall, now: M, lost: Set<Lost>): { v: V3; w: V3 }[] {
    const b = f.blow, at = (k: number): V3 => ({ x: now[k * 7]!, y: now[k * 7 + 1]!, z: now[k * 7 + 2]! }), mid = add(at(0), sub(at(1), at(0)), 0.4), n = b ? Math.hypot(b.x, b.z) || 1 : 1, d: V3 = b ? { x: b.x / n, y: 0, z: b.z / n } : { x: 0, y: 0, z: 0 }, F = b ? clamp(b.force, 0, 18) : 0, R = { x: -d.z, y: 0, z: d.x }, over = { x: d.z, y: 0, z: -d.x }, up = { x: 0, y: 1, z: 0 };
    let v = { ...f.vel }, w: V3 = { x: this.rand() * 0.6, y: this.rand() * 0.6, z: this.rand() * 0.6 }; const extra: V3[] = PARTS.map(() => ({ x: 0, y: 0, z: 0 })), more = (ks: number[], e: V3, k: number) => { for (const i of ks) extra[i] = add(extra[i]!, e, k); };
    if (b) switch (b.way) {
      case 'left': case 'right': { const s = b.way === 'right' ? 1 : -1; v = add(add(add(v, d, F * 0.8), R, s * F * 0.55), up, F * 0.32); w = add(add(add(w, up, s * F * 0.95), over, F * 0.45), d, s * F * 0.35); more([1, 2], R, s * F * 0.35); break; }
      case 'up': v = add(add(v, d, F * 0.38), up, F * 0.92); w = add(add(w, over, F * 0.62), up, this.rand() * F * 0.3); more([2], up, F * 0.3); more([1], up, F * 0.2); more([8, 10], d, F * 0.35); break;
      case 'down': v = add(add(v, d, F * 0.22), up, -F * 0.35); w = add(w, over, -F * 0.42); more([1, 2], up, -F * 0.55); more([3, 5], up, F * 0.12); break;
      case 'thrust': v = add(add(v, d, F * 0.72), up, F * 0.14); w = add(w, over, -F * 0.06); more([0], d, F * 0.42); more([1], d, F * 0.12); more([2], d, -F * 0.42); more([4, 6], d, -F * 0.55); more([8, 10], d, -F * 0.5); more([8, 10], up, F * 0.18); break;
      case 'round': v = add(add(v, d, F * 0.85), up, F * 0.42); w = add(add(w, up, clamp(F * 1.7, 0, 17)), over, F * 0.3); more([4, 6, 8, 10], up, F * 0.12); break;
    }
    else more([0], { x: this.rand() * 0.8, y: -0.6, z: this.rand() * 0.8 }, 1);
    const wl = len(w), most = 18; if (wl > most) w = { x: w.x / wl * most, y: w.y / wl * most, z: w.z / wl * most };
    const out = PARTS.map((_, k) => ({ v: add(add(v, cross(w, sub(at(k), mid))), extra[k]!), w: { ...w } }));
    const send = (ks: number[], e: V3, turn: V3) => { for (const k of ks) { out[k]!.v = add(add(out[k]!.v, e), cross(turn, sub(at(k), at(ks[0]!)))); out[k]!.w = add(out[k]!.w, turn); } }, wild = (m: number): V3 => ({ x: this.rand() * m, y: this.rand() * m, z: this.rand() * m });
    if (lost.has('half')) { send(TOP, add({ x: -d.x * F * 0.12, y: 0.5 + F * 0.05, z: -d.z * F * 0.12 }, R, b?.way === 'left' ? -0.6 : 0.6), add(wild(1.5), over, 2)); for (const k of [0, 7, 8, 9, 10]) { const o = out[k]!; o.v = add(f.vel, sub(o.v, f.vel), 0.22); o.w = add({ x: 0, y: 0, z: 0 }, o.w, 0.2); } }
    for (const [limb, ks] of [['head', [2]], ['armL', [3, 4]], ['armR', [5, 6]], ['legL', [7, 8]], ['legR', [9, 10]]] as [Lost, number[]][]) if (lost.has(limb)) { const away = sub(at(ks[ks.length - 1]!), mid), l = Math.max(len(away), 0.1), k = 2.2 + F * 0.16; send(ks, { x: away.x / l * k + d.x * F * 0.3, y: 3 + F * 0.22, z: away.z / l * k + d.z * F * 0.3 }, wild(limb === 'head' ? 11 : 14)); }
    return out;
  }
  /** What is left of his strength holds the pose he died in, and lets go. Joints that were bent too far at that moment are eased back to what a body can do. */
  private muscle(h: Heap, t: number): void {
    const d = h.doll!, k = clamp(1 - t / 0.5, 0, 1), /* then he unfolds */ u = t < 0.3 ? 0 : clamp((t - 0.3) / 0.2, 0, 1) * clamp((1.6 - t) / 0.4, 0, 1), raw = (this.world.impulseJoints as unknown as { raw: { jointSetLimits(h: number, axis: number, a: number, b: number): void; jointConfigureMotor(h: number, axis: number, p: number, v: number, s: number, d: number): void } }).raw; d.tone = k;
    d.joints.forEach((j, i) => { if (!j) return; const p = PARTS[i]!, q = d.turn[i]!; for (let a = 0; a < 3; a++) { const lo = p.lim[a * 2]!, hi = p.lim[a * 2 + 1]!; raw.jointSetLimits(j.handle, 3 + a, Math.min(lo, lo + (q[a]! - 0.03 - lo) * k), Math.max(hi, hi + (q[a]! + 0.03 - hi) * k)); if (u <= 0) raw.jointConfigureMotor(j.handle, 3 + a, q[a]!, 0, 260 * k * k * p.tone, 3 + 14 * k); else raw.jointConfigureMotor(j.handle, 3 + a, d.sprawl[i]![a]!, 0, UNFOLD * u * (i === 1 || i === 7 || i === 9 ? 4 : 1), 3 + (i === 1 || i === 7 || i === 9 ? 14 : 6) * u); } });
    if (Math.round(t * 60) >> 2 === 9) { /* a dead weight rolls over */ const b = h.bodies[1]!, w = b.angvel(), r = this.rand(); b.setAngvel({ x: w.x + r * 2.5, y: w.y, z: w.z + this.rand() * 2.5 }, true); }
  }
  /** Nobody dies curled up on his knees: legs long, back open, arms thrown anywhere, and one knee sometimes drawn up. */
  private sprawl(): number[][] { const r = (a: number, b: number) => this.rand(a, b), leg = () => [r(-0.3, 0.35), r(-0.3, 0.3), r(0, 0.45)], bent = r(0, 1) < 0.35 ? r(-1.5, -0.8) : r(-0.45, -0.05), L = leg(), R = leg(); return [[0, 0, 0], [r(-0.25, 0.3), r(-0.35, 0.35), r(-0.25, 0.25)], [r(-0.4, 0.4), r(-0.6, 0.6), r(-0.3, 0.3)], [r(-0.6, 0.6), r(-1.2, 0.5), r(-0.6, 1.3)], [0, r(-1.6, -0.1), 0], [r(-0.6, 0.6), r(-0.5, 1.2), r(-1.3, 0.6)], [0, r(0.1, 1.6), 0], [L[0]!, L[1]!, -L[2]!], [bent, 0, 0], R, [r(-0.5, -0.05), 0, 0]]; }

  /** A loose piece. It stays until `clear`. */
  loose(o: Piece): number {
    const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(o.p.x, o.p.y, o.p.z).setRotation(o.q).setLinvel(o.v.x, o.v.y, o.v.z).setAngvel(o.w).setLinearDamping(0.1).setAngularDamping(0.8).setCanSleep(false)), h = o.h, D = RAPIER.ColliderDesc;
    const shape = o.shape === 'box' ? D.cuboid(h.x, h.y, h.z) : o.shape === 'ball' ? D.ball(h.x) : o.shape === 'rod' ? D.capsule(Math.max(h.y - h.x, 0.01), h.x) : D.cylinder(h.y, h.x);
    // For its first moment it does not see its neighbours: they stood edge to edge.
    const c = this.world.createCollider(shape.setDensity(o.dense ?? 0.6).setFriction(0.7).setRestitution(0.18).setCollisionGroups(meets(BIT, WORLD | TRUNK)).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), b), now = new Float64Array([o.p.x, o.p.y, o.p.z, o.q.x, o.q.y, o.q.z, o.q.w]);
    const heap: Heap = { handle: -1, bodies: [b], cols: [c], now, was: now.slice(), held: false, age: 0, quiet: 0, calm: 0, c: o.p, r: len(h), bump: 0, fresh: true }; this.owner.set(c.handle, heap); const i = this.free.pop() ?? this.bits.length; this.bits[i] = heap; return i;
  }
  /** Place and turn of a loose piece, seven numbers. False when it lies still and nothing has changed. */
  where(id: number, out: Float64Array): boolean { const h = this.bits[id]; if (!h) return false; this.blend(h, out); const moved = !h.held || h.fresh; h.fresh = false; return moved; }
  /** How fast a loose piece goes. */
  fallOf(id: number): V3 { const v = this.bits[id]?.bodies[0]?.linvel(); return v ? { x: v.x, y: v.y, z: v.z } : { x: 0, y: 0, z: 0 }; }
  clear(id: number): void { const h = this.bits[id]; if (h) { this.gone(h); this.bits[id] = null; this.free.push(id); } }
  /** Every body in the air or on the move: where its middle is and how fast it goes. */
  moving(f: (c: V3, v: V3, handle: number) => void): void { for (const h of this.dolls) if (h && !h.held) for (const k of [0, 1, 2, 8, 10]) { const b = h.bodies[k]!, v = b.linvel(); f({ x: h.now[k * 7]!, y: h.now[k * 7 + 1]!, z: h.now[k * 7 + 2]! }, v, h.handle); } }
  /** It costs him some of his speed to go through a thing. */
  slow(handle: number, k: number): void { const h = this.doll(handle); if (h) for (const b of h.bodies) { const v = b.linvel(); b.setLinvel({ x: v.x * k, y: v.y * k, z: v.z * k }, true); } }

  private blend(h: Heap, out: Float64Array): void {
    const k = h.held ? 1 : clamp(this.left / this.h, 0, 1), a = h.was, b = h.now;
    for (let i = 0; i < b.length; i += 7) { for (let j = 0; j < 3; j++) out[i + j] = a[i + j]! + (b[i + j]! - a[i + j]!) * k; const s = a[i + 3]! * b[i + 3]! + a[i + 4]! * b[i + 4]! + a[i + 5]! * b[i + 5]! + a[i + 6]! * b[i + 6]! < 0 ? -1 : 1; let l = 0; for (let j = 3; j < 7; j++) { const v = a[i + j]! * s + (b[i + j]! - a[i + j]! * s) * k; out[i + j] = v; l += v * v; } l = 1 / Math.sqrt(l || 1); for (let j = 3; j < 7; j++) out[i + j]! *= l; }
  }
  private seven = new Float64Array(N * 7);
  /** Writes twelve numbers a bone, in world space, ready for the skin: three rows of (x, y, z, move). A sleeping body's do not change. */
  pose(handle: number, out: Float32Array, at: number): void {
    const h = this.doll(handle); if (!h) return; const d = h.doll!, t = this.seven, W = this.world16; this.blend(h, t);
    // The solver lets a joint open by a few millimetres in a hard blow. Nobody should see it.
    for (let k = 1; k < N; k++) if (d.joints[k]) { const u = PARTS[k]!.up * 7, i = k * 7, a = spin(t, u, d.a1[k]!), b = spin(t, i, d.a2[k]!); t[i] = t[u]! + a.x - b.x; t[i + 1] = t[u + 1]! + a.y - b.y; t[i + 2] = t[u + 2]! + a.z - b.z; }
    for (let k = 0; k < N; k++) mat(W, k * 16, t, k * 7);
    for (let i = 0, n = this.carry.length; i < n; i++) {
      let c = this.carry[i]!, c2 = this.carry2[i]!, L = d.low, s = this.share[i]!; const o = at + i * 12, li = i * 16;
      if (c2 >= 0 && !d.joints[c2]) { if (c2 === 1 && s < 0.5 || c2 === 2 && s < 0.5) s = 0; else { L = d.top; c = c2; s = 0; } c2 = -1; }
      const m = c * 16; for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) out[o + r * 4 + q] = W[m + r]! * L[li + q * 4]! + W[m + 4 + r]! * L[li + q * 4 + 1]! + W[m + 8 + r]! * L[li + q * 4 + 2]! + (q === 3 ? W[m + 12 + r]! : 0);
      if (c2 >= 0) { const m2 = c2 * 16, T = d.top; for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) out[o + r * 4 + q]! += s * (W[m2 + r]! * T[li + q * 4]! + W[m2 + 4 + r]! * T[li + q * 4 + 1]! + W[m2 + 8 + r]! * T[li + q * 4 + 2]! + (q === 3 ? W[m2 + 12 + r]! : 0) - out[o + r * 4 + q]!); }
    }
  }
  has(handle: number): boolean { return !!this.doll(handle); }
  asleep(handle: number): boolean { return this.doll(handle)?.held ?? true; }
  drop(handle: number): void { const h = this.doll(handle); if (!h) return; this.dolls[handle % this.most] = null; this.gone(h); }
  private gone(h: Heap): void { this.measure(h); this.lift(h); for (const c of h.cols) this.owner.delete(c.handle); for (const b of h.bodies) this.world.removeRigidBody(b); h.bodies = []; }

  private measure(h: Heap): void { const n = h.now, k = n.length / 7, c = { x: 0, y: 0, z: 0 }; for (let i = 0; i < n.length; i += 7) { c.x += n[i]! / k; c.y += n[i + 1]! / k; c.z += n[i + 2]! / k; } h.c = c; if (h.doll) { h.r = 0; for (let i = 0; i < n.length; i += 7) h.r = Math.max(h.r, Math.hypot(n[i]! - c.x, n[i + 1]! - c.y, n[i + 2]! - c.z)); h.r += 0.3 * h.doll.scale; } }
  /** Held: as good as part of the ground, so a heap costs nothing while nobody touches it. */
  private hold(h: Heap): void { h.held = true; h.fresh = true; h.was.set(h.now); this.measure(h); for (const b of h.bodies) if (h.doll) b.setBodyType(RAPIER.RigidBodyType.Fixed, false); else b.setEnabled(false); /* Rubble at rest is taken out of the reckoning, for three hundred pieces cost as much as a dozen bodies. `kick`, `shove` and `lift` find it by where it lies. */ }
  private wake(h: Heap): void { if (!h.held) { h.quiet = 0; return; } h.held = false; h.age = Math.max(0.6, Math.min(h.age, 1)); h.quiet = 0; h.calm = 0; for (const b of h.bodies) { if (h.doll) b.setBodyType(RAPIER.RigidBodyType.Dynamic, true); else b.setEnabled(true); b.setLinearDamping(0.05); b.setAngularDamping(1.2); } this.lift(h); }
  /** Whoever lay on this one can lie there no longer. */
  private lift(h: Heap): void { this.every(o => { if (o !== h && o.held && o.c.y > h.c.y + 0.02 && Math.hypot(o.c.x - h.c.x, o.c.z - h.c.z) < (o.r + h.r) * 0.8 && o.c.y - h.c.y < o.r + h.r && this.touch(o, h)) this.wake(o); }); }
  private touch(a: Heap, b: Heap): boolean { const n = a.now, m = b.now; for (let i = 0; i < n.length; i += 7) for (let j = 0; j < m.length; j += 7) { const x = n[i]! - m[j]!, y = n[i + 1]! - m[j + 1]!, z = n[i + 2]! - m[j + 2]!; if (x * x + y * y + z * z < 0.2) return true; } return false; }
  private every(f: (h: Heap) => void): void { for (const h of this.dolls) if (h) f(h); for (const h of this.bits) if (h) f(h); }

  /** He wades through them. They are kicked aside; he is never stopped. Call it every frame. */
  hero(p: V3, vel: V3): void { Object.assign(this.him.p, p); Object.assign(this.him.v, vel); }
  private kick(): void {
    const { p, v } = this.him, s = Math.hypot(v.x, v.z); if (s < 0.4) return; const reach = 0.42, ux = v.x / s, uz = v.z / s;
    this.every(h => {
      if (h.held && Math.hypot(h.c.x - p.x, h.c.z - p.z) > h.r + reach || h.age < 0.12 && !!h.doll) return;
      for (let k = 0; k < h.bodies.length; k++) {
        const i = k * 7, x = h.now[i]! - p.x, y = h.now[i + 1]! - p.y, z = h.now[i + 2]! - p.z, l = Math.hypot(x, z); if (l > reach + (h.doll ? 0.08 : Math.min(h.r * 0.5, 0.3)) || y < -0.3 || y > 1.7 || x * ux + z * uz < -0.15) continue;
        // Out of his way, and along with him: a boot under a body, not a wall.
        const side = Math.sign(x * -uz + z * ux) || 1, n = { x: ux * 0.75 - uz * side * 0.65, z: uz * 0.75 + ux * side * 0.65 }, want = Math.min(s, 8) * 0.8 + 0.5; this.wake(h); const b = h.bodies[k]!, u = b.linvel(tmpV), have = u.x * n.x + u.z * n.z; if (have < want) { const add = (want - have) * 0.7; b.setLinvel({ x: u.x + n.x * add, y: Math.max(u.y, want * 0.28), z: u.z + n.z * add }, true); }
      }
    });
  }
  /** A blast, a wave, a gale: whatever lies within `r` of `p` goes with `v`, and up by `lift`. */
  shove(p: V3, r: number, v: V3, lift = 0): void {
    this.every(h => { if (Math.hypot(h.now[0]! - p.x, h.now[1]! - p.y, h.now[2]! - p.z) > r + 2) return; const near = h.bodies.map((_, k) => 1 - Math.hypot(h.now[k * 7]! - p.x, h.now[k * 7 + 1]! - p.y, h.now[k * 7 + 2]! - p.z) / r); if (Math.max(...near) <= 0) return; this.wake(h);
      h.age = Math.min(h.age, 0.6); h.bodies.forEach((b, k) => { const g = Math.sqrt(Math.max(near[k]!, 0)); if (!g) return; const u = b.linvel(tmpV); b.setLinvel({ x: u.x + v.x * g, y: u.y + (v.y + lift) * g, z: u.z + v.z * g }, true); const w = b.angvel(tmpV); b.setAngvel({ x: w.x + this.rand() * lift, y: w.y + this.rand() * lift, z: w.z + this.rand() * lift }, true); }); });
  }
  /** A solid that moves. One that is taken away can be sent far below. */
  mover(id: string, c: V3, yaw: number): void {
    const b = this.solids.get(id); if (!b) return; const o = b.translation(tmpV), h = this.halves.get(id)!, d = Math.hypot(o.x - c.x, o.y - c.y, o.z - c.z), q = b.rotation(tmpQ), turned = Math.abs(q.y * Math.cos(yaw / 2) - q.w * Math.sin(yaw / 2)); if (d < 1e-5 && turned < 1e-5) return;
    if (!b.isKinematic()) b.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, false); const R = Math.hypot(h.x, h.z) + 0.6; this.every(k => { if (k.held && Math.abs(k.c.y - o.y) < h.y + k.r + 0.3 && Math.hypot(k.c.x - o.x, k.c.z - o.z) < R + k.r) this.wake(k); });
    const t = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }; if (d > 3) { b.setTranslation(c, true); b.setRotation(t, true); } b.setNextKinematicTranslation(c); b.setNextKinematicRotation(t);
  }
  /** A box that stands only for the dead, such as a cart nobody has broken yet. */
  stand(id: string, c: V3, h: V3, yaw: number): void { this.solid(id, c, h, yaw); }
  unstand(id: string): void { const b = this.solids.get(id); if (!b) return; this.world.removeRigidBody(b); this.solids.delete(id); this.halves.delete(id); }

  /** His own arms and legs pass through his own trunk; everyone else's do not. */
  private hooks = { filterContactPair: (a: number, b: number): number | null => this.owner.get(a) === this.owner.get(b) ? null : 1, filterIntersectionPair: () => false };
  /** Milliseconds a frame after which the dead fall a little slower rather than the game. Catching up with a late frame made the next one later. */ patience = Infinity;
  update(dt: number): void {
    this.knocks.length = 0; this.left += Math.min(dt, 0.1); let n = 0;
    const began = performance.now(); this.pace(); while (this.left >= this.h) { this.left -= this.h; if (++n > 3 || n > 1 && performance.now() - began > this.patience) { this.left = 0; break; } this.tick(); }
  }
  /** Seconds a tick. A handful of bodies are worked out sixty times a second. A crowd of them thirty times, in between which `blend` carries them: the finding of who touches whom costs most, and it costs that much a tick. */
  private h = H;
  /** Not back and forth: slow from nine, quick again at five. Five pieces of rubble weigh as much as a body. */
  private pace(): void { let live = 0; for (const h of this.dolls) if (h && !h.held) live++; for (const h of this.bits) if (h && !h.held) live += 0.2; this.h = this.world.timestep = live > (this.h > H ? 5 : 8) ? 2 * H : H; }
  /** Bodies and pieces that are being worked out now. */
  get awake(): number { let n = 0; this.every(h => { if (!h.held) n++; }); return n; }
  private tick(): void {
    this.kick(); let live = 0; for (const h of this.dolls) if (h && !h.held) { live++; const t = Math.round(h.age * 60), was = Math.round((h.age - this.h) * 60); if (t <= 100 && (t === 0 || t >> 2 !== was >> 2)) this.muscle(h, h.age); } this.world.numSolverIterations = this.h > H ? 4 : live > 4 ? 6 : 10;
    if (!live && !this.bits.some(b => b && !b.held)) { this.world.step(); return; }
    this.world.step(this.events, this.hooks as never);
    this.events.drainCollisionEvents((a, b, on) => { if (on) this.meet(a, b); });
    this.every(h => { if (h.held) return; h.age += this.h; h.bump -= this.h; this.read(h); });
  }
  private read(h: Heap): void {
    let top = 0; const n = h.now, w = h.was; w.set(n);
    for (let k = 0; k < h.bodies.length; k++) { const b = h.bodies[k]!, i = k * 7, t = b.translation(tmpV), q = b.rotation(tmpQ); n[i] = t.x; n[i + 1] = t.y; n[i + 2] = t.z; n[i + 3] = q.x; n[i + 4] = q.y; n[i + 5] = q.z; n[i + 6] = q.w; const v = Math.hypot(t.x - w[i]!, t.y - w[i + 1]!, t.z - w[i + 2]!) / this.h, dot = Math.abs(q.x * w[i + 3]! + q.y * w[i + 4]! + q.z * w[i + 5]! + q.w * w[i + 6]!), r = 2 * Math.acos(Math.min(1, dot)) / this.h; top = Math.max(top, v, r * 0.12); }
    if (!Number.isFinite(n[0]!)) { n.set(w); this.hold(h); return; }
    if (!h.doll && h.age > 0.22 && h.age < 0.22 + this.h * 1.5) for (const c of h.cols) c.setCollisionGroups(meets(BIT, WORLD | TRUNK | BIT));
    // The longer he has lain almost still, the thicker the air: heaps settle instead of simmering.
    h.quiet = top < 0.3 ? h.quiet + this.h : 0; const was = h.calm; if (top < 1.6 && h.age > (h.doll ? 1.1 : 0.5)) h.calm += this.h; else if (top > 3) h.calm = 0; const step = (x: number) => x > 1.4 ? 3 : x > 0.7 ? 2 : x > 0.25 ? 1 : 0;
    if (step(was) !== step(h.calm)) for (const b of h.bodies) { const s = step(h.calm); b.setLinearDamping([0.05, 1.2, 4, 9][s]!); b.setAngularDamping([1.2, 4, 9, 16][s]!); }
    if (h.age > (h.doll ? 1.5 : 0.7) && (h.quiet > 0.22 || h.calm > 1.7 || h.age > 3.2 && top < 2) || n[1]! < this.low - 40) this.hold(h);
  }
  private meet(a: number, b: number): void {
    const A = this.owner.get(a), B = this.owner.get(b); if (A === B) return; const h = A?.doll ? A : B?.doll ? B : A ?? B!, o = h === A ? B : A, ch = h === A ? a : b, k = h.bodies.findIndex(x => x.handle === this.world.getCollider(ch)?.parent()?.handle); if (k < 0) return;
    const i = k * 7, v = { x: (h.now[i]! - h.was[i]!) / this.h, y: (h.now[i + 1]! - h.was[i + 1]!) / this.h, z: (h.now[i + 2]! - h.was[i + 2]!) / this.h }; if (len(v) < 2) return; let into = 0, p: V3 | null = null;
    const ca = this.world.getCollider(a), cb = this.world.getCollider(b); this.world.contactPair(ca, cb, (m) => { const nn = m.normal(); into = Math.max(into, Math.abs(nn.x * v.x + nn.y * v.y + nn.z * v.z)); if (!p && m.numSolverContacts()) p = m.solverContactPoint(0); });
    if (into > 3.5 && h.doll && o?.held) { this.wake(o); }
    if (into < 2.2 || h.bump > 0) return; h.bump = 0.12; p ??= { x: h.now[i]!, y: h.now[i + 1]!, z: h.now[i + 2]! }; this.knocks.push({ x: p.x, y: p.y, z: p.z, speed: into, handle: h.handle, on: !o ? 'world' : o.doll ? 'body' : 'rubble' });
  }
  /** Kills a dozen men in a world nobody sees, a few milliseconds at a time. The first bodies cost 40 ms and more while the browser makes ready what works them out, and that belongs to the loading. `over` stops it. */
  static async warm(skeleton: Frame, over: () => boolean = () => false): Promise<void> {
    const w = new Wreck([{ id: 'floor', c: { x: 0, y: -1, z: 0 }, h: { x: 20, y: 1, z: 20 }, yaw: 0 } as Solid], skeleton, { most: 12 }), n = skeleton.names.length, at = new Float32Array(n * 16), out = new Float32Array(n * 12), WAYS: Way[] = ['left', 'up', 'round', 'thrust', 'right', 'down'];
    // As he was bound: the inverse of each inverse. Its turn is a transpose, for nothing there is stretched but by one size.
    for (let i = 0; i < n; i++) { const m = skeleton.inverses, o = i * 16, k = m[o]! ** 2 + m[o + 1]! ** 2 + m[o + 2]! ** 2; for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) at[o + c * 4 + r] = m[o + r * 4 + c]! / k; at[o + 12 + r] = -(m[o + 12]! * m[o + r * 4]! + m[o + 13]! * m[o + r * 4 + 1]! + m[o + 14]! * m[o + r * 4 + 2]!) / k; } at[o + 15] = 1; }
    for (let t = 0; t < 90 && !over(); t++) {
      if (t % 4 === 0 && t < 72) { const h = w.gen, a = h * 2.4, b = at.slice(); for (let i = 0; i < n; i++) { b[i * 16 + 12]! += Math.sin(a) * h * 0.1; b[i * 16 + 14]! += Math.cos(a) * h * 0.1; } w.fall({ bones: b, vel: { x: 0, y: 0, z: 0 }, blow: { x: Math.sin(a), z: Math.cos(a), force: 8, way: WAYS[h % 6]! }, lost: h % 3 ? [] : ['head', 'armL'], size: 1 }); }
      w.hero({ x: 0, y: 0, z: t * 0.05 - 2 }, { x: 0, y: 0, z: 3 }); if (t === 60) w.shove({ x: 0, y: 0.5, z: 0 }, 4, { x: 3, y: 2, z: 0 }, 3); w.update(H * 1.001); for (const d of w.dolls) if (d) w.pose(d.handle, out, 0); if (t % 3 === 0) await new Promise(f => setTimeout(f, 0));
    }
    w.dispose();
  }
  dispose(): void { this.world.free(); this.events.free(); this.dolls.fill(null); this.bits.length = 0; this.owner.clear(); }
}
