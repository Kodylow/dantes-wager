/** A limp body as numbers: which parts it has, where they were when he died, and how its bones follow them. What the reckoning (wreck.ts), which may run beside the game, and the picture both need. No Rapier here. */
import type { Way } from '../../sim/combat/moves.ts';
import type { Lost, V3 } from '../../sim/types.ts';

/** Where the dead go. Nothing in the sim reads any of this: who is hit or dead is settled there, and here they only fall. */
export interface Blow { /** Which way he is knocked, over the ground. Any length. */ x: number; z: number; /** Metres a second it gives the whole body: 3 drops him, 7 throws him, 12 is a great blow. */ force: number; way: Way }
export interface Fall {
  /** World matrix, 16 numbers, column-major, of each bone at the moment of death, in skeleton order. */
  bones: Float32Array; vel: V3; blow: Blow | null; lost: Lost[];
  /** Where they were `dt` seconds before, for one who was already falling: each part goes on as fast as it was going. */ before?: { bones: Float32Array; dt: number } | null;
  /** 1 is a man. Also read from the matrices, so it only sets his weight. */ size: number;
  /** What he hangs on, in the world: his chest is held there until `unpin`. */ pin?: V3 | null; /** How far what is cut off him flies, 1 among the many. */ fling?: number; /** Metres a second to one side that his trunk gets as his legs go, so that he comes to lie long and not in a heap over his own knees. */ topple?: number;
}
export interface Frame { names: string[]; parents: number[]; /** 16 per bone. */ inverses: Float32Array }
/** Something struck something hard. `speed`: metres a second into the surface. `handle`: whose body, or -1 for rubble. `on`: what it met. */
export interface Knock extends V3 { speed: number; handle: number; on: 'world' | 'body' | 'rubble' | /** He, or it, went into the water. */ 'water' }
/** A loose piece of scenery, for scenery.ts. */
export interface Piece { p: V3; q: { x: number; y: number; z: number; w: number }; v: V3; w: V3; shape: 'box' | 'rod' | 'disc' | 'ball'; /** Half sizes; a rod and a disc stand along y. */ h: V3; dense?: number }

/** The eleven parts, parents first. `limb`: what must be lost for its joint to be gone. */
export interface Part { bone: string; up: number; pivot: string; limb?: Lost; /** From and to, in metres in the bone's own frame, or the names of the bones it runs between. */ r: number; dense: number; /** Least and most turn about x, y and z against the bone it hangs from, in the space of our T-pose. */ lim: [number, number, number, number, number, number]; tone: number }
const flip = (l: Part['lim']): Part['lim'] => [l[0], l[1], -l[3], -l[2], -l[5], -l[4]];
const ARM: Part['lim'] = [-1.1, 1.1, -2, 0.9, -0.9, 1.55], ELBOW: Part['lim'] = [-0.8, 0.8, -2.45, 0, -0.35, 0.35], LEG: Part['lim'] = [-0.45, 1.5, -0.5, 0.6, -0.8, 0.15], KNEE: Part['lim'] = [-2.35, 0, -0.2, 0.2, -0.12, 0.12];
export const PARTS: Part[] = [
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
export const N = PARTS.length, TOP = [1, 2, 3, 4, 5, 6];
/** Bones between two parts bend with both. [bone, lower part, upper part, share of the upper]. */
const BETWEEN: [string, number, number, number][] = [['Spine1', 0, 1, 0.2], ['Spine2', 0, 1, 0.55], ['Neck1', 1, 2, 0.25], ['Neck2', 1, 2, 0.6]];
const CUTS: [RegExp, Lost][] = [[/^(Neck2|Head)/, 'head'], [/^Left(Arm|ForeArm|Hand|Thumb|Index|Middle|Ring|Pinky)/, 'armL'], [/^Right(Arm|ForeArm|Hand|Thumb|Index|Middle|Ring|Pinky)/, 'armR'], [/^Left(Leg|Shin|Foot|Toe)/, 'legL'], [/^Right(Leg|Shin|Foot|Toe)/, 'legR']];
/** Which limb a bone goes with when it is cut off. The renderer must not draw a triangle that has corners on both sides of a cut. */
export const limbOf = (bone: string): Lost | null => CUTS.find(([r]) => r.test(bone))?.[1] ?? null;
/** Bones that stay with the legs when a body is parted at the waist. */
export const isLower = (bone: string): boolean => /^(Root|Hips|Spine1$|(Left|Right)(Leg|Shin|Foot|Toe))/.test(bone);

export type M = Float64Array;
export const mul = (o: M, oi: number, a: ArrayLike<number>, ai: number, b: ArrayLike<number>, bi: number) => { for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) o[oi + c * 4 + r] = a[ai + r]! * b[bi + c * 4]! + a[ai + 4 + r]! * b[bi + c * 4 + 1]! + a[ai + 8 + r]! * b[bi + c * 4 + 2]! + (c === 3 ? a[ai + 12 + r]! : 0); };
/** Matrix of a place and a turn, from seven numbers. */
export const mat = (o: M, oi: number, t: ArrayLike<number>, i: number) => {
  const x = t[i + 3]!, y = t[i + 4]!, z = t[i + 5]!, w = t[i + 6]!;
  o[oi] = 1 - 2 * (y * y + z * z); o[oi + 1] = 2 * (x * y + z * w); o[oi + 2] = 2 * (x * z - y * w); o[oi + 4] = 2 * (x * y - z * w); o[oi + 5] = 1 - 2 * (x * x + z * z); o[oi + 6] = 2 * (y * z + x * w);
  o[oi + 8] = 2 * (x * z + y * w); o[oi + 9] = 2 * (y * z - x * w); o[oi + 10] = 1 - 2 * (x * x + y * y); o[oi + 12] = t[i]!; o[oi + 13] = t[i + 1]!; o[oi + 14] = t[i + 2]!;
};
export const spin = (t: ArrayLike<number>, i: number, v: V3): V3 => { const x = t[i + 3]!, y = t[i + 4]!, z = t[i + 5]!, w = t[i + 6]!, a = 2 * (y * v.z - z * v.y), b = 2 * (z * v.x - x * v.z), c = 2 * (x * v.y - y * v.x); return { x: v.x + w * a + y * c - z * b, y: v.y + w * b + z * a - x * c, z: v.z + w * c + x * b - y * a }; };
/** Turn of a bone's matrix, whatever its scale. */
export function turnOf(b: ArrayLike<number>, i: number, s: number): [number, number, number, number] {
  const m = (r: number, c: number) => b[i + c * 4 + r]! / s, t = m(0, 0) + m(1, 1) + m(2, 2); let q: [number, number, number, number];
  if (t > 0) { const k = 0.5 / Math.sqrt(t + 1); q = [(m(2, 1) - m(1, 2)) * k, (m(0, 2) - m(2, 0)) * k, (m(1, 0) - m(0, 1)) * k, 0.25 / k]; }
  else if (m(0, 0) > m(1, 1) && m(0, 0) > m(2, 2)) { const k = 2 * Math.sqrt(1 + m(0, 0) - m(1, 1) - m(2, 2)); q = [k / 4, (m(0, 1) + m(1, 0)) / k, (m(0, 2) + m(2, 0)) / k, (m(2, 1) - m(1, 2)) / k]; }
  else if (m(1, 1) > m(2, 2)) { const k = 2 * Math.sqrt(1 + m(1, 1) - m(0, 0) - m(2, 2)); q = [(m(0, 1) + m(1, 0)) / k, k / 4, (m(1, 2) + m(2, 1)) / k, (m(0, 2) - m(2, 0)) / k]; }
  else { const k = 2 * Math.sqrt(1 + m(2, 2) - m(0, 0) - m(1, 1)); q = [(m(0, 2) + m(2, 0)) / k, (m(1, 2) + m(2, 1)) / k, k / 4, (m(1, 0) - m(0, 1)) / k]; }
  const l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}
export const len = (v: V3) => Math.hypot(v.x, v.y, v.z), sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }), add = (a: V3, b: V3, k = 1): V3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k }), cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }), clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const tmpV = { x: 0, y: 0, z: 0 }, tmpQ = { x: 0, y: 0, z: 0, w: 1 };


/** How the bones of one make of body hang on the parts. */
export class Bones {
  readonly frame: Frame; readonly at: number[]; private carry: Int8Array; private carry2: Int8Array; private share: Float64Array; private idx: Map<string, number>; private world16 = new Float64Array(16 * N);
  constructor(frame: Frame) {
    this.frame = frame; const n = frame.names.length; this.idx = new Map(frame.names.map((x, i) => [x, i])); this.at = PARTS.map(p => this.of(p.bone)); this.carry = new Int8Array(n).fill(-1); this.carry2 = new Int8Array(n).fill(-1); this.share = new Float64Array(n);
    this.at.forEach((b, k) => { this.carry[b] = k; }); for (const [b, lo, hi, s] of BETWEEN) { const i = this.of(b); this.carry[i] = lo; this.carry2[i] = hi; this.share[i] = s; }
    for (let i = 0; i < n; i++) if (this.carry[i]! < 0) { let p = frame.parents[i]!; while (p >= 0 && this.carry[p]! < 0) p = frame.parents[p]!; this.carry[i] = p < 0 ? 0 : this.carry[p]!; }
  }
  of(name: string): number { const i = this.idx.get(name); if (i === undefined) throw new Error(`wreck: the skeleton has no ${name}`); return i; }
  /** Him at the moment of death, as parts. */
  lay(F: Float32Array, lost: Set<Lost>): Laid {
    const s = Math.hypot(F[this.at[0]! * 16]!, F[this.at[0]! * 16 + 1]!, F[this.at[0]! * 16 + 2]!) || 1, org = (i: number): V3 => ({ x: F[i * 16 + 12]!, y: F[i * 16 + 13]!, z: F[i * 16 + 14]! }), now = new Float64Array(N * 7);
    PARTS.forEach((p, k) => { const o = org(this.at[k]!), q = turnOf(F, this.at[k]! * 16, s), u = p.up * 7; if (p.up >= 0 && q[0] * now[u + 3]! + q[1] * now[u + 4]! + q[2] * now[u + 5]! + q[3] * now[u + 6]! < 0) for (let i = 0; i < 4; i++) q[i]! *= -1; now.set([o.x, o.y, o.z, ...q], k * 7); });
    const L: Laid = { now, a1: [], a2: [], hangs: [], low: new Float64Array(F.length), top: new Float64Array(F.length), scale: s }, O = { x: 0, y: 0, z: 0 };
    PARTS.forEach((p, k) => { if (p.up < 0) { L.a1.push(O); L.a2.push(O); L.hangs.push(false); return; } const j = org(this.of(p.pivot)); L.a1.push(within(now, p.up, j)); L.a2.push(within(now, k, j)); L.hangs.push(!(p.limb && lost.has(p.limb))); });
    const parts = new Float64Array(16 * N), inv = new Float64Array(16), n = this.frame.names.length; for (let k = 0; k < N; k++) mat(parts, k * 16, now, k * 7);
    const seen = (o: M, i: number, k: number) => { const m = k * 16, t = [parts[m + 12]!, parts[m + 13]!, parts[m + 14]!]; for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) inv[c * 4 + r] = parts[m + r * 4 + c]!; inv[12 + r] = -(parts[m + r * 4]! * t[0]! + parts[m + r * 4 + 1]! * t[1]! + parts[m + r * 4 + 2]! * t[2]!); } const w = new Float64Array(16); mul(w, 0, F, i * 16, this.frame.inverses, i * 16); mul(o, i * 16, inv, 0, w, 0); };
    for (let i = 0; i < n; i++) { seen(L.low, i, this.carry[i]!); if (this.carry2[i]! >= 0) seen(L.top, i, this.carry2[i]!); }
    return L;
  }
  /** Writes twelve numbers a bone, in world space, ready for the skin: three rows of (x, y, z, move). `t`: seven numbers a part, which it may straighten. */
  draw(d: Laid, t: Float64Array, out: Float32Array, at: number): void {
    const W = this.world16;
    // The solver lets a joint open by a few millimetres in a hard blow. Nobody should see it.
    for (let k = 1; k < N; k++) if (d.hangs[k]) { const u = PARTS[k]!.up * 7, i = k * 7, a = spin(t, u, d.a1[k]!), b = spin(t, i, d.a2[k]!); t[i] = t[u]! + a.x - b.x; t[i + 1] = t[u + 1]! + a.y - b.y; t[i + 2] = t[u + 2]! + a.z - b.z; }
    for (let k = 0; k < N; k++) mat(W, k * 16, t, k * 7);
    for (let i = 0, n = this.carry.length; i < n; i++) {
      let c = this.carry[i]!, c2 = this.carry2[i]!, L = d.low, s = this.share[i]!; const o = at + i * 12, li = i * 16;
      // A cut neck stays on the shoulders and a cut waist goes with the ribs: nothing hangs between two pieces.
      if (c2 >= 0 && !d.hangs[c2]) { if (c2 === 1 && s < 0.5 || c2 === 2 && s < 0.5) s = 0; else { L = d.top; c = c2; s = 0; } c2 = -1; }
      const m = c * 16; for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) out[o + r * 4 + q] = W[m + r]! * L[li + q * 4]! + W[m + 4 + r]! * L[li + q * 4 + 1]! + W[m + 8 + r]! * L[li + q * 4 + 2]! + (q === 3 ? W[m + 12 + r]! : 0);
      if (c2 >= 0) { const m2 = c2 * 16, T = d.top; for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) out[o + r * 4 + q]! += s * (W[m2 + r]! * T[li + q * 4]! + W[m2 + 4 + r]! * T[li + q * 4 + 1]! + W[m2 + 8 + r]! * T[li + q * 4 + 2]! + (q === 3 ? W[m2 + 12 + r]! : 0) - out[o + r * 4 + q]!); }
    }
  }
}
/** A body as it was laid out. Pivots in the frame of the part above and in its own; whether each part still hangs on the one above; and each bone, times its inverse bind, seen from the part that carries it, and again from the upper part where two share it. */
export interface Laid { now: M; a1: V3[]; a2: V3[]; hangs: boolean[]; low: M; top: M; scale: number }
/** A point of the world, seen from part `k`. */
export const within = (now: M, k: number, p: V3): V3 => { const i = k * 7; return spin([0, 0, 0, -now[i + 3]!, -now[i + 4]!, -now[i + 5]!, now[i + 6]!], 0, { x: p.x - now[i]!, y: p.y - now[i + 1]!, z: p.z - now[i + 2]! }); };

/** Whoever works the bodies out: `Wreck` here and now, or `Afar` beside the game and a frame late. */
export interface Tumbler {
  /** Hard contacts of the last `update`. */ readonly knocks: Knock[]; /** Where he is and how he moves, as last told. */ readonly him: { p: V3; v: V3 }; /** Bodies and pieces on the move. */ readonly awake: number;
  fall(f: Fall): number; pose(handle: number, out: Float32Array, at: number): void; has(handle: number): boolean; asleep(handle: number): boolean; drop(handle: number): void; unpin(handle: number): void; slow(handle: number, k: number): void; moving(f: (c: V3, v: V3, handle: number) => void): void;
  loose(o: Piece): number; where(id: number, out: Float64Array): boolean; fallOf(id: number): V3; clear(id: number): void;
  hero(p: V3, vel: V3): void; shove(p: V3, r: number, v: V3, lift?: number): void; mover(id: string, c: V3, yaw: number): void; stand(id: string, c: V3, h: V3, yaw: number): void; unstand(id: string): void; frozen(s: Sheet): void; holes(open: number[]): void; update(dt: number): void; dispose(): void;
}
/** A floor of ice in plates, as sim/ice.ts has it: every place belongs to the nearest of a scatter of points, one to a cell. */
export interface Sheet { ids: string[]; y: number; plate: number; i0: number; j0: number; w: number; d: number; px: Float32Array; pz: Float32Array }
export function plateAt(s: Sheet, x: number, z: number): number {
  const i = Math.floor(x / s.plate) - s.i0, j = Math.floor(z / s.plate) - s.j0; if (i < 1 || j < 1 || i > s.w - 2 || j > s.d - 2) return -1; let best = Infinity, k = -1;
  for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) { const q = b * s.w + a, dx = s.px[q]! - x, dz = s.pz[q]! - z, l = dx * dx + dz * dz; if (l < best) { best = l; k = q; } } return k;
}
/** How many numbers a body, a piece and a knock take in `Wreck.report`. */
export const BODY_LONG = 2 + N * 7, PIECE_LONG = 12, KNOCK_LONG = 6;
