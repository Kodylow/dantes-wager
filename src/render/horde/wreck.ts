import RAPIER, { type Collider, type ImpulseJoint, type RigidBody, type World } from '@dimforge/rapier3d-simd-compat';
import type { Way } from '../../sim/combat/moves.ts';
import type { Lost, Solid, V3 } from '../../sim/types.ts';

import { add, BODY_LONG, Bones, clamp, cross, KNOCK_LONG, len, N, PARTS, PIECE_LONG, sub, tmpQ, tmpV, TOP, within, type Fall, type Frame, type Knock, type Laid, type M, type Piece, plateAt, type Sheet, type Tumbler, spin } from './limp.ts';
export { isLower, limbOf, type Blow, type Fall, type Frame, type Knock, type Piece } from './limp.ts';
const H = 1 / 60, G = 16;
/** Groups: who touches whom. High half: what it is. Low half: what it meets. Arms and shins of two bodies pass each other by: nobody sees it in a heap, and it halves the work. */
const WORLD = 1, TRUNK = 2, BIT = 4, LIMB = 8, /** Ice that may open. */ SHEET = 16, BODY = TRUNK | LIMB, meets = (is: number, who: number) => (is << 16 | who) >>> 0;
/** How hard a body straightens as it lets go. */
const UNFOLD = 60;
/** Anything that tumbles: a body of eleven parts, or one piece of rubble. */
interface Heap {
  handle: number; bodies: RigidBody[]; cols: Collider[]; /** Seven numbers a part: place and turn, now and one tick ago. */ now: M; was: M; held: boolean; age: number; quiet: number; calm: number; c: V3; r: number; doll?: Doll; bump: number; fresh: boolean; /** In the water. */ wet: boolean; /** Metres a second upward at the last tick. */ vy: number; dense: number; /** What he hangs from. */ post?: RigidBody; /** Seconds his boots have been in it without a break: he kicks a body aside once and then steps over it. */ shoved?: number; /** One bit for each part that is in a hole of the ice, or under it: the ice is nothing to it. */ thru?: number;
}
interface Doll extends Laid {
  joints: (ImpulseJoint | null)[]; /** Turn at each joint when he died, as angles. */ turn: number[][]; /** How he sprawls once he lets go: the same angles. */ sprawl: number[][]; tone: number; loose: boolean; topple: number;
}
/** How fast each part goes that was at `was` and is at `now`: along, and round. No part of a man falls faster than `most`, and a turn of the take's own making is held to `spun`. */
export function goingOn(was: ArrayLike<number>, now: ArrayLike<number>, dt: number, most = 6, spun = 9): { v: V3; w: V3 }[] {
  return PARTS.map((_, k) => {
    const i = k * 7, v = { x: (now[i]! - was[i]!) / dt, y: (now[i + 1]! - was[i + 1]!) / dt, z: (now[i + 2]! - was[i + 2]!) / dt }, a = [-was[i + 3]!, -was[i + 4]!, -was[i + 5]!, was[i + 6]!] as const, b = [now[i + 3]!, now[i + 4]!, now[i + 5]!, now[i + 6]!] as const;
    let x = b[3] * a[0] + b[0] * a[3] + b[1] * a[2] - b[2] * a[1], y = b[3] * a[1] - b[0] * a[2] + b[1] * a[3] + b[2] * a[0], z = b[3] * a[2] + b[0] * a[1] - b[1] * a[0] + b[2] * a[3], r = b[3] * a[3] - b[0] * a[0] - b[1] * a[1] - b[2] * a[2]; if (r < 0) { x = -x; y = -y; z = -z; r = -r; }
    const s = Math.hypot(x, y, z), t = s < 1e-6 ? 0 : 2 * Math.atan2(s, r) / dt, g = s < 1e-6 ? 0 : Math.min(t, spun) / s, l = Math.hypot(v.x, v.y, v.z), h = l > most ? most / l : 1;
    return { v: { x: v.x * h, y: v.y * h, z: v.z * h }, w: { x: x * g, y: y * g, z: z * g } };
  });
}
export class Wreck implements Tumbler {
  /** Once for the page: a second start while the first is on its way would swap the memory under whatever was made in it. */ private static ready: Promise<void> | null = null;
  static load(): Promise<void> { return this.ready ??= RAPIER.init(); }
  readonly most: number;
  /** Hard contacts of the last `update`. */
  readonly knocks: Knock[] = [];
  /** Where he is and how he moves, as last told. */
  readonly him = { p: { x: 0, y: -1e9, z: 0 } as V3, v: { x: 0, y: 0, z: 0 } as V3 };
  readonly world: World; private events = new RAPIER.EventQueue(true); private left = 0; private body: Bones;
  private dolls: (Heap | null)[]; private bits: (Heap | null)[] = []; private free: number[] = []; private gen = 0; private owner = new Map<number, Heap>(); private solids = new Map<string, RigidBody>(); private halves = new Map<string, V3>(); private low = 0; private seed = 1;
  constructor(solids: Solid[], skeleton: Frame, opt: { most?: number; /** Height of the water, or the blood, where no floor lies above it. */ water?: number } = {}) { this.water = opt.water ?? -Infinity;
    this.most = opt.most ?? 45; this.body = new Bones(skeleton); this.dolls = Array.from({ length: this.most }, () => null); const w = this.world = new RAPIER.World({ x: 0, y: -G, z: 0 }); w.timestep = H; w.numSolverIterations = 4; w.lengthUnit = 1; w.integrationParameters.normalizedAllowedLinearError = 0.004; w.integrationParameters.contact_natural_frequency = 60;
    for (const s of solids) if (!s.off) this.solid(s.id, s.c, s.h, s.yaw, s.round);
  }
  private solid(id: string, c: V3, h: V3, yaw: number, round = false): RigidBody { const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(c.x, c.y, c.z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })); this.world.createCollider((round ? RAPIER.ColliderDesc.cylinder(h.y, Math.min(h.x, h.z)) : RAPIER.ColliderDesc.cuboid(h.x, h.y, h.z)).setFriction(round ? 0.35 : 0.9).setCollisionGroups(meets(WORLD, BODY | BIT)), b); this.solids.set(id, b); this.halves.set(id, h); this.low = Math.min(this.low, c.y - h.y); return b; }
  private rand(a = -1, b = 1): number { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return a + (b - a) * this.seed / 4294967296; }
  private doll(handle: number): Heap | null { const d = this.dolls[handle % this.most]; return d && d.handle === handle ? d : null; }

  private water: number;
  /** What the water does to whatever is in it: it holds back, and bears up nearly the weight of a body, so the dead go under slowly; wood swims and stone sinks. */
  private soak(h: Heap): void {
    if (h.now[1]! - h.r > this.water + 1) return; let deep = 0; for (let k = 0; k < h.bodies.length; k++) {
      const i = k * 7, in_ = clamp((this.water + 0.12 - h.now[i + 1]!) / 0.3, 0, 1); if (in_ <= 0) continue; deep++; const b = h.bodies[k]!, v = b.linvel(tmpV), light = h.doll ? 0.86 : Math.min(1 / (h.dense || 0.6), 1.6), drag = Math.exp(-((h.doll ? 2.5 : 2) + 1.4 * Math.hypot(v.x, v.y, v.z)) * in_ * this.h);
      if (!h.wet && v.y < -1.2) { h.wet = true; this.knocks.push({ x: h.now[i]!, y: this.water, z: h.now[i + 2]!, speed: Math.hypot(v.x, v.y, v.z), handle: h.handle, on: 'water' }); }
      b.setLinvel({ x: v.x * drag, y: (v.y + G * light * in_ * this.h) * drag, z: v.z * drag }, true); const w = b.angvel(tmpV); b.setAngvel({ x: w.x * drag, y: w.y * drag, z: w.z * drag }, true);
    } if (!deep) h.wet = false;
  }

  private ice: Sheet | null = null; private open = new Uint8Array(0);
  /** The floor that is ice: which solids, where its plates are. Whole until `holes` says otherwise. */
  frozen(s: Sheet): void { this.ice = s; this.open = new Uint8Array(s.w * s.d); for (const id of s.ids) { const b = this.solids.get(id); if (b) for (let i = 0; i < b.numColliders(); i++) b.collider(i).setCollisionGroups(meets(SHEET, BODY | BIT)); } this.every(h => this.pass(h)); }
  /** Which plates are open now. Whoever lay on one goes in. */
  holes(open: number[]): void {
    const was = this.open; if (!this.ice) return; this.open = new Uint8Array(was.length); for (const k of open) this.open[k] = 1; if (!open.some(k => !was[k])) return;
    this.every(h => { if (h.held && Math.abs(h.c.y - this.ice!.y) < h.r + 0.6) for (let i = 0; i < h.now.length; i += 7) { const k = plateAt(this.ice!, h.now[i]!, h.now[i + 2]!); if (k >= 0 && this.open[k] && !was[k] && h.now[i + 1]! > this.ice!.y - 0.15) { this.wake(h); break; } } });
  }
  /** Which of his parts the ice still bears. */
  private pass(h: Heap): void {
    const I = this.ice; if (!I) return; if (Math.abs(h.now[1]! - I.y) > 6 && h.thru === undefined) { h.thru = 0; this.regroup(h, -1); } let bits = 0;
    for (let k = 0; k < h.bodies.length; k++) { const i = k * 7, y = h.now[i + 1]!, q = plateAt(I, h.now[i]!, h.now[i + 2]!), over = q >= 0 && this.open[q] === 1; if (y < I.y - 0.06 || over && y < I.y + 1.2) bits |= 1 << k; /* The ice over him holds him down. */ if (!over && y < I.y - 0.06 && y > I.y - 0.5) { const b = h.bodies[k]!, v = b.linvel(tmpV); if (v.y > -0.3) b.setLinvel({ x: v.x * 0.9, y: -0.3, z: v.z * 0.9 }, true); } }
    if (bits !== h.thru) { const was = h.thru; h.thru = bits; this.regroup(h, was === undefined ? -1 : bits ^ was); }
  }
  /** Tells the colliders of the parts in `which` whether they meet the ice. */
  private regroup(h: Heap, which: number): void { h.bodies.forEach((b, k) => { if (!(which >> k & 1)) return; const to = (h.thru ?? 0) >> k & 1 ? 0 : SHEET; for (let i = 0; i < b.numColliders(); i++) { const c = b.collider(i), g = c.collisionGroups(); c.setCollisionGroups(((g >>> 16) << 16 | (g & 0xffff & ~SHEET) | to) >>> 0); } }); }

  /** One more dead. His row is `handle % most`: no two bodies share it, and one that is given up hands it on. */
  fall(f: Fall, as = -1): number {
    let slot = as < 0 ? this.dolls.indexOf(null) : as % this.most; if (as >= 0 && this.dolls[slot]) this.drop(this.dolls[slot]!.handle);
    if (slot < 0) { slot = 0; this.dolls.forEach((d, i) => { const o = this.dolls[slot]!; if (Number(d!.held) > Number(o.held) || d!.held === o.held && d!.handle < o.handle) slot = i; }); this.drop(this.dolls[slot]!.handle); }
    const F = f.bones, lost = new Set(f.lost), laid = this.body.lay(F, lost), { now, scale: s } = laid, handle = as < 0 ? ++this.gen * this.most + slot : as, org = (i: number): V3 => ({ x: F[i * 16 + 12]!, y: F[i * 16 + 13]!, z: F[i * 16 + 14]! });
    const vels = f.before && f.before.dt > 0 ? goingOn(this.body.lay(f.before.bones, lost).now, now, f.before.dt) : this.throwOf(f, now, lost), bodies: RigidBody[] = [], cols: Collider[] = [], d: Doll = { ...laid, joints: [], turn: [], sprawl: this.sprawl(), tone: 1, loose: false, topple: f.topple ?? 0 };
    const h: Heap = { handle, bodies, cols, now, was: now.slice(), held: false, age: 0, quiet: 0, calm: 0, c: org(this.body.at[0]!), r: 1, doll: d, bump: 0, fresh: true, wet: false, vy: 0, dense: 0 };
    PARTS.forEach((p, k) => {
      const i = k * 7, b = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(now[i]!, now[i + 1]!, now[i + 2]!).setRotation({ x: now[i + 3]!, y: now[i + 4]!, z: now[i + 5]!, w: now[i + 6]! }).setLinvel(vels[k]!.v.x, vels[k]!.v.y, vels[k]!.v.z).setAngvel(vels[k]!.w).setAngularDamping(k === 2 && lost.has('head') ? 6 /* its horns and its jaw catch: it does not bowl away */ : 1.2).setLinearDamping(0.05).setCanSleep(false).setSoftCcdPrediction(0.25)); bodies.push(b);
      const cap = (a: V3, z: V3, r: number, dense: number) => {
        const e = sub(z, a), l = Math.max(len(e), 1e-4), u = { x: e.x / l, y: e.y / l, z: e.z / l }, half = Math.max(l / 2 - r * 0.6, 0.005), q = u.y < -0.9999 ? { x: 1, y: 0, z: 0, w: 0 } : { x: u.z, y: 0, z: -u.x, w: 1 + u.y }, n = Math.hypot(q.x, q.z, q.w) || 1, m = add(a, e, 0.5);
        const c = this.world.createCollider(RAPIER.ColliderDesc.capsule(half, r).setTranslation(m.x, m.y, m.z).setRotation({ x: q.x / n, y: 0, z: q.z / n, w: q.w / n }).setDensity(dense * f.size).setFriction(0.75).setRestitution(0.08).setCollisionGroups(k < 3 || k === 7 || k === 9 ? meets(TRUNK, WORLD | BODY | BIT) : meets(LIMB, WORLD | TRUNK | BIT)).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS).setActiveHooks(RAPIER.ActiveHooks.FILTER_CONTACT_PAIRS), b); cols.push(c); this.owner.set(c.handle, h);
      };
      const to = (bone: string) => within(now, k, org(this.body.of(bone))), O = { x: 0, y: 0, z: 0 }, r = p.r * s, side = p.bone.startsWith('Left') ? 'Left' : 'Right';
      if (k === 0) cap({ x: -0.13 * s, y: -0.02 * s, z: 0 }, { x: 0.13 * s, y: -0.02 * s, z: 0 }, r, p.dense);
      else if (k === 1) cap({ x: -0.15 * s, y: 0.12 * s, z: 0 }, { x: 0.15 * s, y: 0.12 * s, z: 0 }, r, p.dense);
      else if (k === 2) cap({ x: 0, y: 0.02 * s, z: 0 }, { x: 0, y: 0.17 * s, z: -0.02 * s }, r, p.dense);
      else if (k === 4 || k === 6) { const e = to(`${side}Hand`); cap(O, add(e, e, 0.11 * s / Math.max(len(e), 0.01)), r, p.dense); }
      else if (k === 8 || k === 10) { const a = to(`${side}Foot`), t = to(`${side}ToeBase`); cap(O, a, r, p.dense); cap(add(a, sub(t, a), -0.1), add(t, sub(t, a), 0.35), 0.035 * s, 0.7); }
      else cap(O, to(PARTS[k + 1]!.bone), r, p.dense);
      if (p.up < 0) { d.joints.push(null); d.turn.push([0, 0, 0]); return; }
      const u = p.up * 7, qa = [-now[u + 3]!, -now[u + 4]!, -now[u + 5]!, now[u + 6]!] as const, qb = [now[i + 3]!, now[i + 4]!, now[i + 5]!, now[i + 6]!] as const;
      d.turn.push([qa[3] * qb[0] + qa[0] * qb[3] + qa[1] * qb[2] - qa[2] * qb[1], qa[3] * qb[1] - qa[0] * qb[2] + qa[1] * qb[3] + qa[2] * qb[0], qa[3] * qb[2] + qa[0] * qb[1] - qa[1] * qb[0] + qa[2] * qb[3]].map(x => 2 * Math.asin(clamp(x, -1, 1))));
      if (!d.hangs[k]) { d.joints.push(null); return; }
      const joint = this.world.createImpulseJoint(RAPIER.JointData.spherical(d.a1[k]!, d.a2[k]!), bodies[p.up]!, b, false); joint.setContactsEnabled(false); d.joints.push(joint);
    });
    if (f.pin) { const post = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(f.pin.x, f.pin.y, f.pin.z)); h.post = post; this.world.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: 0, z: 0 }, { x: 0, y: 0.1 * s, z: 0 }), post, bodies[1]!, true); }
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
    /* Burst: every part goes its own way. */ const all = lost.size > 3 ? 1.9 : 1;
    const send = (ks: number[], e: V3, turn: V3) => { for (const k of ks) { out[k]!.v = add(add(out[k]!.v, e), cross(turn, sub(at(k), at(ks[0]!)))); out[k]!.w = add(out[k]!.w, turn); } }, wild = (m: number): V3 => ({ x: this.rand() * m, y: this.rand() * m, z: this.rand() * m });
    if (lost.has('half')) { send(TOP, add({ x: -d.x * F * 0.12, y: 0.5 + F * 0.05, z: -d.z * F * 0.12 }, R, b?.way === 'left' ? -0.6 : 0.6), add(wild(1.5), over, 2)); for (const k of [0, 7, 8, 9, 10]) { const o = out[k]!; o.v = add(f.vel, sub(o.v, f.vel), 0.22); o.w = add({ x: 0, y: 0, z: 0 }, o.w, 0.2); } }
    for (const [limb, ks] of [['head', [2]], ['armL', [3, 4]], ['armR', [5, 6]], ['legL', [7, 8]], ['legR', [9, 10]]] as [Lost, number[]][]) if (lost.has(limb)) { const away = sub(at(ks[ks.length - 1]!), mid), l = Math.max(len(away), 0.1), g = f.fling ?? 1, k = (2.2 + F * 0.16) * all * g; send(ks, { x: away.x / l * k + d.x * F * 0.3 * g, y: (3 + F * 0.22) * (all > 1 ? 1.25 : 1) * g, z: away.z / l * k + d.z * F * 0.3 * g }, wild((limb === 'head' ? 11 : 14) * g)); }
    return out;
  }
  /** What is left of his strength holds the pose he died in, and lets go. Joints that were bent too far at that moment are eased back to what a body can do. */
  private muscle(h: Heap, t: number): void {
    const d = h.doll!, k = clamp(1 - t / 0.5, 0, 1), /* then he unfolds */ u = t < 0.3 ? 0 : clamp((t - 0.3) / 0.2, 0, 1) * clamp((1.6 - t) / 0.4, 0, 1), raw = (this.world.impulseJoints as unknown as { raw: { jointSetLimits(h: number, axis: number, a: number, b: number): void; jointConfigureMotor(h: number, axis: number, p: number, v: number, s: number, d: number): void } }).raw; d.tone = k;
    d.joints.forEach((j, i) => { if (!j) return; const p = PARTS[i]!, q = d.turn[i]!; for (let a = 0; a < 3; a++) { const lo = p.lim[a * 2]!, hi = p.lim[a * 2 + 1]!; raw.jointSetLimits(j.handle, 3 + a, Math.min(lo, lo + (q[a]! - 0.03 - lo) * k), Math.max(hi, hi + (q[a]! + 0.03 - hi) * k)); if (u <= 0) raw.jointConfigureMotor(j.handle, 3 + a, q[a]!, 0, 260 * k * k * p.tone, 3 + 14 * k); else raw.jointConfigureMotor(j.handle, 3 + a, d.sprawl[i]![a]!, 0, UNFOLD * u * (i === 1 || i === 7 || i === 9 ? 4 : 1), 3 + (i === 1 || i === 7 || i === 9 ? 14 : 6) * u); } });
    if (d.topple && d.hangs[1] && t >= 0.2 && ( h.now[8]! - h.now[1]! > -0.05)) { // Across the line of his hips, to the side he leans to already, and a little back.
      const q = h.now, x = spin(q, 0, { x: 1, y: 0, z: 0 }), z = spin(q, 0, { x: 0, y: 0, z: 1 }), a = { x: q[7]! - q[0]!, y: 0, z: q[9]! - q[2]! }, s = (a.x * x.x + a.z * x.z || this.rand()) < 0 ? -1 : 1, k = d.topple; d.topple = 0; for (const i of [1, 2, 3, 5]) { if (i > 1 && !d.hangs[i]) continue; const b = h.bodies[i]!, v = b.linvel(), g = i === 2 ? 1.3 : 1; b.setLinvel({ x: v.x + (x.x * s + z.x * 0.7) * k * g, y: v.y, z: v.z + (x.z * s + z.z * 0.7) * k * g }, true); }
    }
    if (Math.round(t * 60) >> 2 === 9) { /* a dead weight rolls over */ const b = h.bodies[1]!, w = b.angvel(), r = this.rand(); b.setAngvel({ x: w.x + r * 2.5, y: w.y, z: w.z + this.rand() * 2.5 }, true); }
  }
  /** Nobody dies curled up on his knees: legs long, back open, arms thrown anywhere, and one knee sometimes drawn up. */
  private sprawl(): number[][] { const r = (a: number, b: number) => this.rand(a, b), leg = () => [r(-0.3, 0.35), r(-0.3, 0.3), r(0, 0.45)], bent = r(0, 1) < 0.35 ? r(-1.5, -0.8) : r(-0.45, -0.05), L = leg(), R = leg(); return [[0, 0, 0], [r(-0.25, 0.3), r(-0.35, 0.35), r(-0.25, 0.25)], [r(-0.4, 0.4), r(-0.6, 0.6), r(-0.3, 0.3)], [r(-0.6, 0.6), r(-1.2, 0.5), r(-0.6, 1.3)], [0, r(-1.6, -0.1), 0], [r(-0.6, 0.6), r(-0.5, 1.2), r(-1.3, 0.6)], [0, r(0.1, 1.6), 0], [L[0]!, L[1]!, -L[2]!], [bent, 0, 0], R, [r(-0.5, -0.05), 0, 0]]; }

  /** A loose piece. It stays until `clear`. */
  loose(o: Piece, as = -1): number {
    const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(o.p.x, o.p.y, o.p.z).setRotation(o.q).setLinvel(o.v.x, o.v.y, o.v.z).setAngvel(o.w).setLinearDamping(0.1).setAngularDamping(0.8).setCanSleep(false)), h = o.h, D = RAPIER.ColliderDesc;
    const shape = o.shape === 'box' ? D.cuboid(h.x, h.y, h.z) : o.shape === 'ball' ? D.ball(h.x) : o.shape === 'rod' ? D.capsule(Math.max(h.y - h.x, 0.01), h.x) : D.cylinder(h.y, h.x);
    // For its first moment it does not see its neighbours: they stood edge to edge.
    const c = this.world.createCollider(shape.setDensity(o.dense ?? 0.6).setFriction(0.7).setRestitution(0.18).setCollisionGroups(meets(BIT, WORLD | TRUNK)).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), b), now = new Float64Array([o.p.x, o.p.y, o.p.z, o.q.x, o.q.y, o.q.z, o.q.w]);
    const heap: Heap = { handle: -1, bodies: [b], cols: [c], now, was: now.slice(), held: false, age: 0, quiet: 0, calm: 0, c: o.p, r: len(h), bump: 0, fresh: true, wet: false, vy: 0, dense: o.dense ?? 0.6 }; this.owner.set(c.handle, heap); const i = as < 0 ? this.free.pop() ?? this.bits.length : as; while (this.bits.length < i) this.bits.push(null); this.bits[i] = heap; return i;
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
  /** A sleeping body's numbers do not change. */
  pose(handle: number, out: Float32Array, at: number): void {
    const h = this.doll(handle); if (!h) return; this.blend(h, this.seven); this.body.draw(h.doll!, this.seven, out, at);
  }
  has(handle: number): boolean { return !!this.doll(handle); }
  asleep(handle: number): boolean { return this.doll(handle)?.held ?? true; }
  drop(handle: number): void { const h = this.doll(handle); if (!h) return; this.dolls[handle % this.most] = null; this.gone(h); }
  /** Somebody has him by the coat and pulls him along the ground until his middle is at `to`. */
  drag(handle: number, to: V3, swift: number): void {
    const h = this.doll(handle); if (!h || h.post) return; const x = to.x - h.now[7]!, z = to.z - h.now[9]!, d = Math.hypot(x, z); if (d < 0.14) return; this.wake(h); const v = Math.min(swift, d * 5) / d;
    for (const i of [0, 1, 2]) { const b = h.bodies[i]!, q = b.linvel(); b.setLinvel({ x: x * v, y: Math.min(q.y, 0.4), z: z * v }, true); }
  }
  /** What held him is gone, and he drops. */
  unpin(handle: number): void { const h = this.doll(handle); if (!h?.post) return; this.world.removeRigidBody(h.post); h.post = undefined; this.wake(h); }
  private gone(h: Heap): void { this.measure(h); this.lift(h); if (h.post) this.world.removeRigidBody(h.post); for (const c of h.cols) this.owner.delete(c.handle); for (const b of h.bodies) this.world.removeRigidBody(b); h.bodies = []; }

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
      if (h.shoved && Math.hypot(h.c.x - p.x, h.c.z - p.z) > h.r + 1.8) h.shoved = 0; if ((h.shoved ?? 0) > 0.3) return; let met = false;
      if (h.held && Math.hypot(h.c.x - p.x, h.c.z - p.z) > h.r + reach || h.age < 0.12 && !!h.doll) return;
      for (let k = 0; k < h.bodies.length; k++) {
        const i = k * 7, x = h.now[i]! - p.x, y = h.now[i + 1]! - p.y, z = h.now[i + 2]! - p.z, l = Math.hypot(x, z); if (l > reach + (h.doll ? 0.08 : Math.min(h.r * 0.5, 0.3)) || y < -0.3 || y > 1.7 || x * ux + z * uz < -0.15) continue;
        // Out of his way, and along with him: a boot under a body, not a wall.
        const side = Math.sign(x * -uz + z * ux) || 1, out = h.doll ? 0.96 : 0.65, on = h.doll ? 0.28 : 0.75, n = { x: ux * on - uz * side * out, z: uz * on + ux * side * out }, want = Math.min(s, 8) * 0.8 + 0.5; met = true; this.wake(h); const b = h.bodies[k]!, u = b.linvel(tmpV), have = u.x * n.x + u.z * n.z; if (have < want) { const add = (want - have) * 0.7; b.setLinvel({ x: u.x + n.x * add, y: Math.max(u.y, want * (h.doll ? 0.2 : 0.28)), z: u.z + n.z * add }, true); }
      }
      if (met) h.shoved = (h.shoved ?? 0) + this.h;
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
  /** Everything that has moved since it was last asked, for `Afar`: how many bodies, pieces and knocks; for each body its handle, whether it is at rest and seventy-seven numbers; for each piece its id, whether it is at rest, seven numbers and its speed; the knocks. Fills `into`, or a longer one if that is too short. */
  report(into: Float32Array<ArrayBuffer>): Float32Array<ArrayBuffer> {
    let D = 0, B = 0; const due = (h: Heap | null): h is Heap => !!h && (!h.held || h.fresh); for (const h of this.dolls) if (due(h)) D++; for (const h of this.bits) if (due(h)) B++;
    const need = 3 + D * BODY_LONG + B * PIECE_LONG + this.knocks.length * KNOCK_LONG, o = into.length < need ? new Float32Array(need * 2) : into, t = this.seven; let i = 3; o[0] = D; o[1] = B; o[2] = this.knocks.length;
    for (const h of this.dolls) if (due(h)) { this.blend(h, t); o[i] = h.handle; o[i + 1] = h.held ? 1 : 0; o.set(t, i + 2); i += BODY_LONG; h.fresh = false; }
    this.bits.forEach((h, id) => { if (!due(h)) return; this.blend(h, t); const v = h.held ? null : h.bodies[0]!.linvel(tmpV); o[i] = id; o[i + 1] = h.held ? 1 : 0; for (let k = 0; k < 7; k++) o[i + 2 + k] = t[k]!; o[i + 9] = v?.x ?? 0; o[i + 10] = v?.y ?? 0; o[i + 11] = v?.z ?? 0; i += PIECE_LONG; h.fresh = false; });
    for (const k of this.knocks) { o[i] = k.x; o[i + 1] = k.y; o[i + 2] = k.z; o[i + 3] = k.speed; o[i + 4] = k.handle; o[i + 5] = k.on === 'world' ? 0 : k.on === 'body' ? 1 : k.on === 'rubble' ? 2 : 3; i += KNOCK_LONG; } return o;
  }
  /** Bodies and pieces that are being worked out now. */
  get awake(): number { let n = 0; this.every(h => { if (!h.held) n++; }); return n; }
  private tick(): void {
    this.kick(); let live = 0; for (const h of this.dolls) if (h && !h.held) { live++; const t = Math.round(h.age * 60), was = Math.round((h.age - this.h) * 60); if (t <= 100 && (t === 0 || t >> 2 !== was >> 2)) this.muscle(h, h.age); } this.world.numSolverIterations = this.h > H ? 4 : live > 4 ? 6 : 10;
    if (!live && !this.bits.some(b => b && !b.held)) { this.world.step(); return; }
    if (this.water > -1e6) this.every(h => { if (!h.held) { this.soak(h); this.pass(h); } }); this.world.step(this.events, this.hooks as never);
    this.events.drainCollisionEvents((a, b, on) => { if (on) this.meet(a, b); });
    this.every(h => { if (h.held) return; h.age += this.h; h.bump -= this.h; this.read(h); });
  }
  private read(h: Heap): void {
    let top = 0; const n = h.now, w = h.was; w.set(n);
    for (let k = 0; k < h.bodies.length; k++) { const b = h.bodies[k]!, i = k * 7, t = b.translation(tmpV), q = b.rotation(tmpQ); n[i] = t.x; n[i + 1] = t.y; n[i + 2] = t.z; n[i + 3] = q.x; n[i + 4] = q.y; n[i + 5] = q.z; n[i + 6] = q.w; const v = Math.hypot(t.x - w[i]!, t.y - w[i + 1]!, t.z - w[i + 2]!) / this.h, dot = Math.abs(q.x * w[i + 3]! + q.y * w[i + 4]! + q.z * w[i + 5]! + q.w * w[i + 6]!), r = 2 * Math.acos(Math.min(1, dot)) / this.h; top = Math.max(top, v, r * 0.12); }
    if (!Number.isFinite(n[0]!)) { n.set(w); this.hold(h); return; }
    if (!h.doll && h.age > 0.22 && h.age < 0.22 + this.h * 1.5) for (const c of h.cols) c.setCollisionGroups(meets(BIT, WORLD | TRUNK | BIT | (h.thru ? 0 : SHEET)));
    // At the top of his flight he is slow as well, and nothing bears him: that is not rest.
    const vy = (n[1]! - w[1]!) / this.h, flies = (vy - h.vy) / this.h < -G * 0.6; h.vy = vy; if (flies) { h.quiet = 0; h.calm = 0; return; } if (n[1]! < this.water - 3) { this.hold(h); return; }
    // The longer he has lain almost still, the thicker the air: heaps settle instead of simmering.
    const sinks = !!this.ice && !!h.thru && n[1]! < this.water; /* he goes on down, slowly, until the dark has him */ h.quiet = top < 0.3 && !sinks ? h.quiet + this.h : 0; const was = h.calm; if (sinks) h.calm = 0; else if (top < 1.6 && h.age > (h.doll ? 1.1 : 0.5)) h.calm += this.h; else if (top > 3) h.calm = 0; const step = (x: number) => x > 1.4 ? 3 : x > 0.7 ? 2 : x > 0.25 ? 1 : 0;
    if (step(was) !== step(h.calm)) for (const b of h.bodies) { const s = step(h.calm); b.setLinearDamping([0.05, 1.2, 4, 9][s]!); b.setAngularDamping([1.2, 4, 9, 16][s]!); }
    if (h.age > (h.doll ? 1.5 : 0.7) && (h.quiet > 0.22 || h.calm > 1.7 || h.age > 3.2 && top < 2 && !sinks) || n[1]! < this.low - 40) this.hold(h);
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
