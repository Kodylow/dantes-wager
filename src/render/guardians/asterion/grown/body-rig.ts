import { Bone, BufferAttribute, Matrix4, Quaternion, Skeleton, Vector3, type AnimationClip, type BufferGeometry, type Interpolant, type Object3D, type SkinnedMesh } from 'three/webgpu';
import { makeRig, type Rig } from '../../../assets/index.ts';
import { CLIPS, type ClipId } from '../../../../sim/guardians/asterion/plan.ts';

export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = (u: number) => { u = cl(u); return u * u * (3 - 2 * u); }, mix = (a: number, b: number, k: number) => a + (b - a) * k, UP = V(0, 1, 0);
/** A number that is the same in every run. */
export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** One moment of a body: how every bone is turned, and where the hips are over the ground under him. */
export class Pose { q: Float32Array; hip = V(); constructor(n: number) { this.q = new Float32Array(n * 4); for (let i = 0; i < n; i++) this.q[i * 4 + 3] = 1; } copy(p: Pose) { this.q.set(p.q); this.hip.copy(p.hip); return this; } }
const A = new Quaternion(), B = new Quaternion(), C = new Quaternion();
export const blend = (a: Pose, b: Pose, k: number, out: Pose) => { for (let i = 0; i < a.q.length; i += 4) { A.fromArray(a.q, i); B.fromArray(b.q, i); A.slerp(B, k).toArray(out.q, i); } out.hip.lerpVectors(a.hip, b.hip, k); return out; };

/** The baked clips hold some limbs rolled half round about their own length, with the next joint rolled back: the same place at the key, but between two keys the whole leg spins. So each key is brought to the one form in which knee and elbow are hinges that bend the way they do in life. */
const LIMBS = [['LeftArm', 'LeftForeArm', 'LeftHand', -1], ['RightArm', 'RightForeArm', 'RightHand', 1], ['LeftLeg', 'LeftShin', 'LeftFoot', -1], ['RightLeg', 'RightShin', 'RightFoot', -1]] as const;
const straighten = (clip: AnimationClip) => {
  const of = (n: string) => clip.tracks.find(t => t.name === `${n}.quaternion`)?.values as Float32Array | undefined; for (const [u, m, e, way] of LIMBS) {
    const U = of(u), M = of(m), E = of(e); if (!U || !M || !E || U.length !== M.length || E.length !== M.length) continue; const leg = /Leg/.test(u), h = leg ? 0 : 1, l = 1 - h; A.set(leg ? 0 : 1, leg ? 1 : 0, 0, 0); // A half turn about the bone; back is the same turn.
    for (let k = 0; k < M.length; k += 4) { if (M[k + l] ** 2 + M[k + 2] ** 2 <= M[k + h] ** 2 + M[k + 3] ** 2) continue; B.fromArray(M, k); C.copy(A).multiply(B);
      if ((leg ? C.x : C.y) * C.w * way >= 0) { C.toArray(M, k); C.fromArray(U, k).multiply(A).toArray(U, k); } else { B.multiply(A).toArray(M, k); C.fromArray(E, k).premultiply(A).toArray(E, k); } }
  }
};
interface Reel { dur: number; bones: { i: number; f: Interpolant }[]; hip: Interpolant | null; root: Interpolant | null }
/** His skeleton, read clip by clip at exactly the second the rules name: a mixer would keep time of its own. */
export class Puppet {
  readonly rig: Rig; readonly bones: Object3D[]; readonly ix = new Map<string, number>(); private twin: number[]; private reels = new Map<string, Reel>(); /** Ears are not in the sculpture's skeleton: they are added here. */ ears: [Bone, Bone]; readonly meshes = new Map<string, SkinnedMesh>(); /** See `still`. */ readonly still = new Map<string, Matrix4>();
  constructor() {
    this.rig = makeRig('minotaur-grown'); const skins: SkinnedMesh[] = []; this.rig.root.traverse(o => { if ((o as SkinnedMesh).isSkinnedMesh) skins.push(o as SkinnedMesh); }); for (const s of skins) { this.meshes.set(s.name, s); this.still.set(s.name, still(s)); }
    this.bones = [...skins[0].skeleton.bones]; this.bones.forEach((b, i) => this.ix.set(b.name, i)); this.twin = this.bones.map((b, i) => this.ix.get(b.name.startsWith('Left') ? b.name.replace('Left', 'Right') : b.name.replace('Right', 'Left')) ?? i);
    this.rig.root.updateMatrixWorld(true); const skin = this.meshes.get('skin')!, sk = skin.skeleton, h = this.ix.get('Head')!, Q = still(skin), ear = (s: number) => { const b = new Bone(); b.name = s < 0 ? 'EarL' : 'EarR'; b.position.copy(V(s * 0.17, 1.615, -0.13).applyMatrix4(Q.clone().invert()).applyMatrix4(sk.boneInverses[h])); this.bones[h].add(b); b.updateMatrixWorld(true); return b; };
    // The point of the ear's root in the skin's own packed frame, carried into the head's: from there the ear turns.
    this.ears = [ear(-1), ear(1)]; const inv = this.ears.map(b => new Matrix4().makeTranslation(-b.position.x, -b.position.y, -b.position.z).multiply(sk.boneInverses[h])); this.weigh(skin, Q); skin.bind(new Skeleton([...(sk.bones as Bone[]), ...this.ears], [...sk.boneInverses, ...inv]), skin.bindMatrix);
  }
  private weigh(s: SkinnedMesh, Q: Matrix4) {
    const g = s.geometry = s.geometry.clone() as BufferGeometry, p = g.getAttribute('position'), j = g.getAttribute('skinIndex'), w = g.getAttribute('skinWeight'), n = p.count, J = new Uint8Array(n * 4), W = new Float32Array(n * 4), v = V(), first = this.bones.length;
    for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) { J[i * 4 + k] = j.getComponent(i, k); W[i * 4 + k] = w.getComponent(i, k); } v.fromBufferAttribute(p, i).applyMatrix4(Q); const x = Math.abs(v.x), e = sm((x - 0.165) / 0.05) * sm((1.685 - v.y) / 0.015) * sm((v.y - 1.535) / 0.02) * (v.z > -0.2 && v.z < -0.06 ? 1 : 0); if (e > 0) { for (let k = 0; k < 4; k++) W[i * 4 + k] = 0; J[i * 4] = this.ix.get('Head')!; W[i * 4] = 1 - e; J[i * 4 + 1] = first + (v.x < 0 ? 0 : 1); W[i * 4 + 1] = e; } }
    g.setAttribute('skinIndex', new BufferAttribute(J, 4)); g.setAttribute('skinWeight', new BufferAttribute(W, 4));
  }
  bone(n: string) { return this.bones[this.ix.get(n)!]; }
  private reel(id: string): Reel {
    let r = this.reels.get(id); if (r) return r; const c: AnimationClip = this.rig.clip(`minotaur/${id}`); straighten(c); const n = (k: string) => { const t = c.tracks.find(t => t.name === k); return t ? (t as never as { createInterpolant(): Interpolant }).createInterpolant() : null; }; r = { dur: c.duration, bones: [], hip: n('Hips.position'), root: n('Root.position') };
    for (const t of c.tracks) if (t.name.endsWith('.quaternion')) { const i = this.ix.get(t.name.slice(0, -11)); if (i !== undefined) r.bones.push({ i, f: (t as never as { createInterpolant(): Interpolant }).createInterpolant() }); } this.reels.set(id, r); return r;
  }
  /** `flip`: the same thing done to the other side. */
  read(id: ClipId, t: number, out: Pose, flip = false): Pose {
    const r = this.reel(id), u = 'loop' in CLIPS[id] ? ((t % r.dur) + r.dur) % r.dur : cl(t, 0, r.dur), s = flip ? -1 : 1; for (const { i, f } of r.bones) { const v = f.evaluate(u) as ArrayLike<number>, k = (flip ? this.twin[i] : i) * 4; out.q[k] = v[0]; out.q[k + 1] = v[1] * s; out.q[k + 2] = v[2] * s; out.q[k + 3] = v[3]; }
    if (r.hip) { const v = r.hip.evaluate(u) as ArrayLike<number>; out.hip.set(v[0] * s, v[1], v[2]); } return out;
  }
  /** How far the clip has carried him over the ground, in the body's own metres. */
  travel(id: ClipId, t: number, out: Vector3) { const r = this.reel(id), v = r.root?.evaluate(cl(t, 0, r.dur)) as ArrayLike<number> | undefined; return v ? out.set(v[0], 0, v[2]) : out.set(0, 0, 0); }
  put(p: Pose) { for (let i = 0; i < this.bones.length; i++) if (!/^Skirt/.test(this.bones[i].name)) this.bones[i].quaternion.fromArray(p.q, i * 4); this.bones[this.ix.get('Hips')!].position.copy(p.hip); this.bones[this.ix.get('Root')!].position.set(0, 0, 0); }
}
/** From a mesh's packed numbers to metres on the sculpture as it was modelled: 1.7 m at the hump, arms hanging, facing -Z. Ask before any bone is moved. */
export const still = (s: SkinnedMesh) => { const k = s.skeleton, b = k.bones.findIndex(b => b.name === 'Hips'), p = k.bones[b].position; return new Matrix4().makeTranslation(p.x, p.y, p.z).multiply(k.boneInverses[b]).multiply(s.bindMatrix); };

/** A number, or three, on a damped spring: `f` swings a second, `z` 1 settles at once, less overshoots. */
export class Spring3 { x = V(); v = V(); private a = V(); f: number; z: number; constructor(f: number, z: number) { this.f = f; this.z = z; }
  step(to: Vector3, dt: number, f = this.f, z = this.z) { const w = f * 6.283, n = Math.max(1, Math.ceil(dt * w / 0.5)), h = dt / n; for (let i = 0; i < n; i++) { this.a.copy(to).sub(this.x).multiplyScalar(w * w).addScaledVector(this.v, -2 * z * w); this.v.addScaledVector(this.a, h); this.x.addScaledVector(this.v, h); } return this.x; } }

const a = V(), b = V(), c = V(), d = V(), n = V(), p = V(), m2 = V(), QA = new Quaternion(), QB = new Quaternion(), QC = new Quaternion(), QP = new Quaternion(), EQ = new Quaternion();
/** Turns a bone in the world without moving its root. */
export function swing(o: Object3D, by: Quaternion) { o.getWorldQuaternion(QA).premultiply(by); o.parent!.getWorldQuaternion(QP).invert(); o.quaternion.copy(QP.multiply(QA)); o.updateMatrixWorld(true); }
/** Bends an arm or leg so that its end comes to `to`, in the world. The elbow stays on the side it was on, and the hand keeps its own turn. */
export function reach(up: Object3D, mid: Object3D, end: Object3D, to: Vector3, keep = true, pole?: Vector3, much = 0) {
  up.getWorldPosition(a); mid.getWorldPosition(b); end.getWorldPosition(c); if (keep) end.getWorldQuaternion(EQ); const l1 = a.distanceTo(b), l2 = b.distanceTo(c); d.subVectors(to, a); const L = cl(d.length(), Math.abs(l1 - l2) * 1.05, (l1 + l2) * 0.998); if (L < 1e-4) return; d.normalize();
  n.subVectors(c, a).normalize(); p.subVectors(b, a); p.addScaledVector(n, -p.dot(n)); QB.setFromUnitVectors(n, d); p.applyQuaternion(QB); p.addScaledVector(d, -p.dot(d)); if (p.lengthSq() < 1e-8) p.set(0, 0, 1).addScaledVector(d, -d.z); p.normalize(); if (pole && much > 0) { m2.copy(pole).addScaledVector(d, -pole.dot(d)); if (m2.lengthSq() > 1e-4) { p.lerp(m2.normalize(), much); p.addScaledVector(d, -p.dot(d)); if (p.lengthSq() > 1e-6) p.normalize(); } }
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); n.copy(b).sub(a).divideScalar(l1); b.copy(d).multiplyScalar(x).addScaledVector(p, h).divideScalar(l1); swing(up, QC.setFromUnitVectors(n, b));
  mid.getWorldPosition(b); end.getWorldPosition(c); n.subVectors(c, b).normalize(); p.copy(a).addScaledVector(d, L).sub(b).normalize(); swing(mid, QC.setFromUnitVectors(n, p)); if (keep) { mid.getWorldQuaternion(QP).invert(); end.quaternion.copy(QP.multiply(EQ)); end.updateMatrixWorld(true); }
}

/** A fist or a foot that stays where it was set down. It is picked up when the body has gone too far from it. */
export class Foot {
  private at = V(); private off = V(); private from = V(); private down = false; /** Seconds into a step, or -1. */ step = -1; private out = V(); private far: number;
  constructor(far: number) { this.far = far; }
  /** `to`: where the clip has it. `h`: how high that is over the ground. `free`: it may slide or fly. */
  place(to: Vector3, h: number, dt: number, free: boolean, may: boolean): Vector3 {
    if (free || h > 0.34) { this.down = false; this.step = -1; this.off.multiplyScalar(Math.exp(-dt * 16)); return this.out.copy(to).add(this.off); }
    if (!this.down) { this.down = true; this.at.copy(to).add(this.off); this.step = -1; } this.at.y = to.y;
    if (this.step < 0 && Math.hypot(to.x - this.at.x, to.z - this.at.z) > this.far && may) { this.step = 0; this.from.copy(this.at); }
    if (this.step >= 0) { this.step += dt / 0.2; const u = sm(this.step); this.at.lerpVectors(this.from, to, u); this.at.y = to.y + Math.sin(Math.min(1, this.step) * Math.PI) * 0.42; if (this.step >= 1) { this.step = -1; this.at.copy(to); } }
    else if (Math.hypot(to.x - this.at.x, to.z - this.at.z) > this.far * 3) this.at.lerp(to, 1 - Math.exp(-dt * 14));
    this.off.subVectors(this.at, to); return this.out.copy(this.at);
  }
  forget() { this.down = false; this.off.set(0, 0, 0); this.step = -1; }
}
