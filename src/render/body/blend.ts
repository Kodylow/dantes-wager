import { Quaternion, Vector3 } from 'three/webgpu';

const q = new Quaternion(), QI = new Quaternion();
/** The turn a quaternion stands for, as an axis as long as its angle. Always the short way. */
export function turnOf(r: Quaternion, out: Vector3) { const s = r.w < 0 ? -1 : 1, l = Math.hypot(r.x, r.y, r.z); if (l < 1e-7) return out.set(0, 0, 0); return out.set(r.x, r.y, r.z).multiplyScalar(s * 2 * Math.atan2(l, Math.abs(r.w)) / l); }
export function ofTurn(v: Vector3, out: Quaternion) { const a = v.length(); if (a < 1e-7) return out.set(0, 0, 0, 1); const s = Math.sin(a / 2) / a; return out.set(v.x * s, v.y * s, v.z * s, Math.cos(a / 2)); }

/** Lets go of one motion for another without letting go of its speed. What is left of the old pose, and how fast it was still turning, dies away on a damped spring over the new one:
 *  an arm that was swinging goes on swinging into the next blow and a trunk that was turning goes on round. */
export class Blend {
  private x: Vector3[] = []; private v: Vector3[] = []; private was: Quaternion[] = []; private aim: Quaternion[] = []; private hx = new Vector3(); private hv = new Vector3(); private hw = new Vector3(); private ha = new Vector3(); private dt = 0; private y = 50; on = false;
  /** Hands and feet are nailed to a giant: no limb may be eased off its hold. */ nailed = false; private then: Quaternion[] = []; private step1: number[] = []; private seen = false;
  /** `limb`: which limb each bone belongs to, or -1. */
  private limb: readonly number[];
  constructor(n: number, limb: readonly number[] = []) { this.limb = limb; for (let i = 0; i < n; i++) { this.x.push(new Vector3()); this.v.push(new Vector3()); this.was.push(new Quaternion()); this.aim.push(new Quaternion()); this.then.push(new Quaternion()); this.step1.push(0); } }
  /** The new motion a moment before it is taken up, so that only the difference in speed is carried. */
  before(rot: Quaternion[], hips: Vector3) { rot.forEach((r, i) => this.aim[i].copy(r)); this.ha.copy(hips); this.led = true; } private led = false;
  /** `shown`, `hipsShown`: the last picture. `to`, `hips`: the new motion now. */
  cut(shown: Quaternion[], hipsShown: Vector3, to: Quaternion[], hips: Vector3, span: number, live: number) {
    const f = this.dt > 1e-4 ? 1 / this.dt : 0, g = this.led && live > 1e-4 ? 1 / live : 0; this.y = 5 / Math.max(0.02, span);
    // A bone may bring no more speed than would carry it about half a radian past.
    const most = Math.min(26, this.y * 1.3); shown.forEach((s, i) => {
      turnOf(q.copy(s).multiply(QI.copy(to[i]).invert()), this.x[i]); const v = turnOf(q.copy(s).multiply(QI.copy(this.was[i]).invert()), this.v[i]).multiplyScalar(f); if (g) { turnOf(q.copy(to[i]).multiply(QI.copy(this.aim[i]).invert()), T).multiplyScalar(g); v.sub(T); } v.clampLength(0, most);
    });
    this.hx.copy(hipsShown).sub(hips); this.hv.copy(hipsShown).sub(this.hw).multiplyScalar(f); if (g) this.hv.sub(T.copy(hips).sub(this.ha).multiplyScalar(g)); this.hv.clampLength(0, 5); this.led = false; this.on = true; this.seen = false;
  }
  stop() { this.on = this.seen = false; this.led = false; this.dt = 0; }
  /** Where a knee or an elbow is all but straight, the motion may turn the whole limb over from one picture to the next, though the hand or foot it leads to has hardly moved. What it turned by is taken up here, and the limb comes round in its own time. */
  private flipped(to: Quaternion[], live: number) {
    if (live <= 0) return; let hit = 0;
    if (this.seen && live < 0.04 && !this.nailed) for (let i = 0; i < to.length; i++) { const g = this.limb[i] ?? -1; if (g < 0) continue; const d = this.then[i].angleTo(to[i]); if (d > 1.1 && d > this.step1[i] * 5) hit |= 1 << g; }
    to.forEach((r, i) => { const g = this.limb[i] ?? -1; if (g < 0) return; if (hit & 1 << g) { if (!this.on) { this.x.forEach(x => x.set(0, 0, 0)); this.v.forEach(v => v.set(0, 0, 0)); this.hx.set(0, 0, 0); this.hv.set(0, 0, 0); this.y = 28; this.on = true; } turnOf(ofTurn(this.x[i], q).multiply(this.then[i]).multiply(QI.copy(r).invert()), this.x[i]); this.step1[i] = 0; } else this.step1[i] = this.seen ? this.then[i].angleTo(r) : 0; this.then[i].copy(r); }); this.seen = true;
  }
  /** All that it stands in has been turned about in one tick, and it has not: what is left of the old motion is told anew. `i`: the bone the rest hang from. */
  about(i: number, d: number, shown: Quaternion[], hipsShown: Vector3) { q.setFromAxisAngle(T.set(0, 1, 0), -d); for (const r of [shown[i], this.was[i], this.aim[i]]) r.premultiply(q); for (const p of [this.x[i], this.v[i], this.hx, this.hv, this.hw, this.ha, hipsShown]) p.applyQuaternion(q); }
  /** Writes what is seen, and remembers it. */
  step(to: Quaternion[], hips: Vector3, shown: Quaternion[], hipsShown: Vector3, live: number) {
    if (live > 0) { shown.forEach((s, i) => this.was[i].copy(s)); this.hw.copy(hipsShown); this.dt = live; }
    this.flipped(to, live);
    if (!this.on) { to.forEach((r, i) => shown[i].copy(r)); hipsShown.copy(hips); return; }
    const y = this.y, e = Math.exp(-y * live), go = (x: Vector3, v: Vector3) => { T.copy(v).addScaledVector(x, y); x.addScaledVector(T, live).multiplyScalar(e); v.addScaledVector(T, -y * live).multiplyScalar(e); return x.lengthSq(); }; let most = 0;
    to.forEach((r, i) => { most = Math.max(most, go(this.x[i], this.v[i])); shown[i].copy(r).premultiply(ofTurn(this.x[i], q)); }); most = Math.max(most, go(this.hx, this.hv)); hipsShown.copy(hips).add(this.hx); if (most < 1e-6) this.on = false;
  }
}
const T = new Vector3();
