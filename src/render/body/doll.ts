import { Matrix4, Vector3, type Object3D } from 'three/webgpu';
import type { Enemy, Sim } from '../../sim/sim.ts';
import type { Lost, V3 } from '../../sim/types.ts';
import { isLower, limbOf, type Frame, type Knock } from '../horde/limp.ts';
import type { Wreck } from '../horde/wreck.ts';

/** One who died on his feet, from then on a thing with weight. His bones are worked out by `Wreck`, which the many of the horde fall by too. */
export interface Doll { handle: number; /** Where each bone was as he died, sixteen numbers each. */ was: Float32Array; /** Where it is, twelve each: three rows. */ now: Float32Array; lost: Lost[]; age: number; at: number }
const m = new Matrix4(), n = new Matrix4();
/** Bones a part takes with it, and the bone that carries it. */
export const HEAD: Record<Lost, string> = { head: 'Head', armL: 'LeftArm', armR: 'RightArm', legL: 'LeftLeg', legR: 'RightLeg', half: 'Chest' };
const rowsTo = (a: Float32Array, i: number, out: Matrix4) => { const o = i * 12; return out.set(a[o]!, a[o + 1]!, a[o + 2]!, a[o + 3]!, a[o + 4]!, a[o + 5]!, a[o + 6]!, a[o + 7]!, a[o + 8]!, a[o + 9]!, a[o + 10]!, a[o + 11]!, 0, 0, 0, 1); };

/** How hard a blow throws one of a few. Among the many he flies; here everybody watches him, and he goes down where he was struck. */
export const FALL = { most: 14, /** Share of the shove the rules gave him. */ push: 0.3, /** and never more, in metres a second, for one struck on his feet. */ swift: 2, fling: 0.12, /** What his boot does to one who lies in his way, at most as if he went at this speed: he shoves him over and doesn't kick him across the wood. */ boot: 1.4, topple: 2.2, force: [2.1, 1.1, 6.5], torn: [1.9, 0.9, 5] } as const;

/** The fallen of a level without a horde. */
export class Dolls {
  private wreck: Wreck | null = null; private over = false; private all: Doll[] = []; private frame: Frame | null = null; private sim: Sim; private index = new Map<string, number>(); private groups: (Lost | null)[] = []; private lower: boolean[] = []; private tick = 0;
  constructor(sim: Sim) { this.sim = sim; void this.load().catch((e: unknown) => console.warn('the fallen: their weight could not be fetched', e)); }
  private async load() { const W = (await import('../horde/wreck.ts')).Wreck; await W.load(); this.make = f => new W(this.sim.level.solids, f, { most: FALL.most }); }
  private make: ((f: Frame) => Wreck) | null = null;
  get ready() { return !!this.make && !this.over; }
  get knocks(): readonly Knock[] { return this.wreck?.knocks ?? []; }
  /** Whether bones of this make can be let go. The first who falls says how they are named; whoever is made otherwise keeps to his recording. */
  private fits(names: string[], parents: number[]): boolean {
    if (this.frame) return this.frame.names.length === names.length && this.frame.names.every((x, i) => x === names[i]); if (!names.includes('Neck2')) return false;
    const inverses = new Float32Array(names.length * 16); for (let i = 0; i < names.length; i++) m.identity().toArray(inverses, i * 16);
    this.frame = { names, parents, inverses }; names.forEach((x, i) => { this.index.set(x, i); this.groups.push(limbOf(x)); this.lower.push(isLower(x)); }); this.wreck = this.make!(this.frame); return true;
  }
  /** He dies as he is drawn now. `bones`: sixteen numbers each, in the world. `only`: nothing strikes him, he is only let go. `before`: where his bones were a moment ago, for one who is falling already. */
  fall(e: Enemy, names: string[], parents: number[], bones: Float32Array, only = false, before: { bones: Float32Array; dt: number } | null = null): Doll | null {
    if (!this.ready || !this.fits(names, parents)) return null; const b = only || before ? null : e.blow, k = e.lost.length ? FALL.torn : FALL.force, was = bones.slice(), sp = Math.hypot(e.push.x, e.push.z) || 1, go = e.hurled === 2 ? 0.75 : only ? 0 : Math.min(FALL.push, FALL.swift / sp);
    const handle = this.wreck!.fall({ bones: was, vel: { x: e.push.x * go, y: Math.max(-14, Math.min(9, e.vy)), z: e.push.z * go }, blow: b ? { ...b, force: Math.min(k[2], k[0] + b.force * k[1]) * (b.way === 'down' ? 0.6 : 1) /* straight down he has the ground against him, and folds up on it */ } : null, lost: e.spawn.breed === 'harpy' ? [...new Set<Lost>([...e.lost, 'armL', 'armR'])] : e.lost /* she has none, and the bones of them would prop her up */, size: 1, fling: FALL.fling, topple: before ? FALL.topple * 0.4 : FALL.topple, before });
    const d: Doll = { handle, was, now: new Float32Array(names.length * 12), lost: [...e.lost], age: 0, at: -1 }; this.all.push(d); this.pose(d); return d;
  }
  /** Whether his breast or his head has come up against something that stands. */
  meets(names: string[], bones: Float32Array): boolean {
    for (const n of ['Chest', 'Head']) { const i = names.indexOf(n) * 16; if (i < 0) continue; const x = bones[i + 12]!, y = bones[i + 13]!, z = bones[i + 14]!; for (const s of this.sim.level.solids) { if (s.off || y > s.c.y + s.h.y - 0.05 || y < s.c.y - s.h.y) continue; const c = Math.cos(s.yaw), k = Math.sin(s.yaw), dx = x - s.c.x, dz = z - s.c.z; if (Math.abs(dx * c - dz * k) < s.h.x + 0.14 && Math.abs(dx * k + dz * c) < s.h.z + 0.14) return true; } }
    return false;
  }
  private pose(d: Doll) { if (d.at === this.tick) return; d.at = this.tick; if (this.wreck!.has(d.handle)) this.wreck!.pose(d.handle, d.now, 0); }
  asleep(d: Doll) { return this.wreck?.asleep(d.handle) ?? true; }
  drag(d: Doll, to: V3, swift: number) { this.wreck?.drag(d.handle, to, swift); }
  drop(d: Doll) { this.wreck?.drop(d.handle); this.all = this.all.filter(q => q !== d); }
  /** Before anybody is posed for this picture. */
  update(dt: number) {
    this.tick++; if (!this.wreck) return; const P = this.sim.player, sp = Math.hypot(P.vel.x, P.vel.z), k = sp > FALL.boot ? FALL.boot / sp : 1; this.wreck.hero(P.p, { x: P.vel.x * k, y: 0, z: P.vel.z * k }); for (const v of this.sim.level.movers) { const s = this.sim.level.solids.find(q => q.id === v.solid); if (s) this.wreck.mover(s.id, s.c, s.yaw); }
    this.wreck.update(dt); for (const d of this.all) d.age += dt; this.all = this.all.filter(d => this.wreck!.has(d.handle));
  }
  /** Where bone `i` is now, on what is left of him (`part` null) or on what was cut off. What went with the other piece is carried along unmoved, so that no skin is stretched from one to the other. */
  bone(d: Doll, i: number, part: Lost | null, out: Matrix4): Matrix4 {
    this.pose(d); const g = this.groups[i]!, low = this.lower[i]!, gone = !!g && g !== part && d.lost.includes(g), cut = d.lost.includes('half'); let by = '';
    if (!part) { if (cut && !low || gone && !low) by = cut ? 'Hips' : 'Chest'; else if (gone) by = 'Hips'; } else if (part === 'half') { if (low || gone) by = 'Chest'; } else if (g !== part) by = HEAD[part];
    if (!by) return rowsTo(d.now, i, out); const c = this.index.get(by)!; return out.fromArray(d.was, i * 16).premultiply(n.fromArray(d.was, c * 16).invert()).premultiply(rowsTo(d.now, c, m));
  }
  at(d: Doll, name: string, out: V3): V3 { this.pose(d); const i = this.index.get(name)! * 12; out.x = d.now[i + 3]!; out.y = d.now[i + 7]!; out.z = d.now[i + 11]!; return out; }
  named(name: string): number { return this.index.get(name) ?? -1; }
  shove(p: V3, r: number, v: V3, lift = 0) { this.wreck?.shove(p, r, v, lift); }
  dispose() { this.over = true; this.wreck?.dispose(); this.wreck = null; this.all.length = 0; }
}
/** The level's own, or null where a horde has its dead. */
export const FALLEN: { now: Dolls | null } = { now: null };
/** Puts bones where they are in the world, each against the one above. `up`: which that is. */
const P = new Matrix4(), W: Matrix4[] = [], S = new Vector3();
export function hang(bones: readonly Object3D[], up: readonly number[], at: (i: number, out: Matrix4) => Matrix4) {
  bones.forEach((b, i) => { const w = W[i] ??= new Matrix4(), u = up[i]!; at(i, w); if (u < 0) { b.parent!.updateWorldMatrix(true, false); P.copy(b.parent!.matrixWorld); } else P.copy(W[u]!); P.invert().multiply(w).decompose(b.position, b.quaternion, S); });
}
