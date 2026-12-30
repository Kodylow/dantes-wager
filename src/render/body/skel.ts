import { Bone, Euler, Matrix4, Quaternion, Skeleton, Vector3 } from 'three/webgpu';

/** Side index: 0 is left (-X), 1 is right (+X). Bodies face -Z and are authored for a 1.8 m human in metres. */
export const side = (i: number) => i ? 1 : -1;
export const B = { pelvis: 0, spine: 1, chest: 2, neck: 3, head: 4, clav: [5, 14], arm: [6, 15], fore: [7, 16], hand: [8, 17], fing: [9, 18], thigh: [10, 19], shin: [11, 20], foot: [12, 21], toe: [13, 22], prop: 23, extra: 24 };

/** Pose vector layout. A pose is plain numbers in body space so any two can be blended or inertialised. */
export const P = { pel: 0, pr: 3, ch: 6, hd: 9, hand: [12, 15], foot: [18, 21], fpitch: [24, 25], fyaw: [26, 27], swiv: [28, 29], blade: 30, curl: [33, 34], palm: [35, 36], drawn: 37, splay: [38, 39], two: 40, N: 41 };
export type Pose = Float32Array;

export interface Extra { parent: number; at: [number, number, number]; rot?: [number, number, number] }
/** Proportions as multipliers of the base human. */
export interface Build { shoulder?: number; arm?: number; leg?: number; torso?: number; neck?: number; hip?: number; headFwd?: number; extras?: Extra[]; sheath?: { p: [number, number, number]; d: [number, number, number] } }

const X = new Vector3(1, 0, 0), tmpA = new Vector3(), tmpB = new Vector3(), tmpC = new Vector3(), tmpM = new Matrix4(), tmpE = new Euler(), q1 = new Quaternion(), q2 = new Quaternion();
/** Frame whose -Y runs along `dir` and whose X is as close as possible to `x`. */
export function limbQuat(dir: Vector3, x: Vector3, out: Quaternion) {
  const y = tmpA.copy(dir).negate().normalize(), xx = tmpB.copy(x).addScaledVector(y, -x.dot(y)); if (xx.lengthSq() < 1e-8) xx.copy(X).addScaledVector(y, -y.x); xx.normalize();
  return out.setFromRotationMatrix(tmpM.makeBasis(xx, y, tmpC.crossVectors(xx, y)));
}
export const euler = (x: number, y: number, z: number, out: Quaternion) => out.setFromEuler(tmpE.set(x, y, z, 'YXZ'));

/** Flat skeleton: every bone is placed directly in body space, so IK never has to walk a hierarchy. */
export class Skel {
  bones: Bone[] = []; bindP: Vector3[] = []; bindQ: Quaternion[] = []; skeleton: Skeleton; b: Build;
  upper: number; fore: number; thigh: number; shin: number; legK: number; ankle = 0.08;
  constructor(b: Build = {}) {
    this.b = b; const sh = b.shoulder ?? 1, a = b.arm ?? 1, l = b.leg ?? 1, t = b.torso ?? 1, hip = b.hip ?? 1, n = B.extra + (b.extras?.length ?? 0);
    this.upper = 0.285 * a; this.fore = 0.255 * a; this.thigh = 0.43 * l; this.shin = 0.42 * l; this.legK = l;
    for (let i = 0; i < n; i++) { this.bones.push(new Bone()); this.bindP.push(new Vector3()); this.bindQ.push(new Quaternion()); }
    const base = this.ankle + 0.85 * l, set = (i: number, x: number, y: number, z: number) => this.bindP[i].set(x, y, z);
    const hf = b.headFwd ?? 0;
    set(B.pelvis, 0, base + 0.03, 0); set(B.spine, 0, base + 0.03 + 0.12 * t, 0); set(B.chest, 0, base + 0.03 + 0.3 * t, 0.012); const top = base + 0.03 + 0.3 * t;
    set(B.neck, 0, top + 0.235 * t, 0.018 - hf * 0.5); set(B.head, 0, top + 0.235 * t + 0.09 * (b.neck ?? 1), -0.005 - hf);
    for (let i = 0; i < 2; i++) {
      const s = side(i), dir = new Vector3(s * Math.SQRT1_2, -Math.SQRT1_2, 0), sx = s * 0.188 * sh, sy = top + 0.185 * t;
      set(B.clav[i], s * 0.03, sy + 0.01, 0); set(B.arm[i], sx, sy, 0.012);
      this.bindP[B.fore[i]].copy(this.bindP[B.arm[i]]).addScaledVector(dir, this.upper); this.bindP[B.hand[i]].copy(this.bindP[B.fore[i]]).addScaledVector(dir, this.fore); this.bindP[B.fing[i]].copy(this.bindP[B.hand[i]]).addScaledVector(dir, 0.088);
      const q = limbQuat(dir, X, new Quaternion()); for (const k of [B.arm[i], B.fore[i], B.hand[i], B.fing[i]]) this.bindQ[k].copy(q);
      const hx = s * 0.095 * hip; set(B.thigh[i], hx, base, 0); set(B.shin[i], hx, base - this.thigh, 0); set(B.foot[i], hx, this.ankle, 0); set(B.toe[i], hx, 0.028, -0.125);
    }
    b.extras?.forEach((e, k) => { this.bindP[B.extra + k].copy(this.bindP[e.parent]).add(tmpA.set(...e.at).applyQuaternion(this.bindQ[e.parent])); if (e.rot) euler(...e.rot, this.bindQ[B.extra + k]).premultiply(this.bindQ[e.parent]); else this.bindQ[B.extra + k].copy(this.bindQ[e.parent]); });
    const inv = this.bones.map((o, i) => { o.position.copy(this.bindP[i]); o.quaternion.copy(this.bindQ[i]); return new Matrix4().compose(this.bindP[i], this.bindQ[i], new Vector3(1, 1, 1)).invert(); });
    this.skeleton = new Skeleton(this.bones, inv);
  }
  /** Rest-space offset between two bones. */
  private off(a: number, b: number, out: Vector3) { return out.copy(this.bindP[b]).sub(this.bindP[a]); }
  chestP = new Vector3(); chestQ = new Quaternion(); pelP = new Vector3(); pelQ = new Quaternion(); private spP = new Vector3(); private spQ = new Quaternion();
  /** Pelvis, spine and chest only: used while authoring to carry hands with the torso. */
  torso(p: Pose) {
    this.pelP.set(p[0], p[1] * this.legK, p[2]); euler(p[3], p[4], p[5], this.pelQ);
    this.spP.copy(this.off(B.pelvis, B.spine, tmpC)).applyQuaternion(this.pelQ).add(this.pelP);
    euler(p[6] * 0.5, p[7] * 0.45, p[8] * 0.5, q1); this.spQ.copy(this.pelQ).multiply(q1);
    this.chestP.copy(this.off(B.spine, B.chest, tmpC)).applyQuaternion(this.spQ).add(this.spP);
    euler(p[6], p[7], p[8], q1); this.chestQ.copy(this.pelQ).multiply(q1);
  }
  toChest(x: number, y: number, z: number, out: Vector3) { return out.set(x, y, z).sub(this.bindP[B.chest]).applyQuaternion(this.chestQ).add(this.chestP); }
  toPelvis(x: number, y: number, z: number, out: Vector3) { return out.set(x, y, z).sub(this.bindP[B.pelvis]).applyQuaternion(this.pelQ).add(this.pelP); }
  /** Two-bone IK. Places `mid` and the clamped `end`. */
  ik(root: Vector3, target: Vector3, a: number, b: number, pole: Vector3, mid: Vector3, end: Vector3) {
    const d = end.copy(target).sub(root), len = d.length() || 1e-4, l = Math.min(Math.max(len, Math.abs(a - b) + 0.02), (a + b) * 0.9985); d.multiplyScalar(1 / len);
    const pp = mid.copy(pole).addScaledVector(d, -pole.dot(d)); if (pp.lengthSq() < 1e-6) pp.set(0, 0, 1); pp.normalize();
    const c = (a * a + l * l - b * b) / (2 * a * l), s = Math.sqrt(Math.max(0, 1 - c * c));
    mid.multiplyScalar(a * s).addScaledVector(d, a * c).add(root); end.multiplyScalar(l).add(root);
  }
  private tgt = new Vector3(); private pole = new Vector3(); private d1 = new Vector3(); private hx = new Vector3(); private e = new Vector3(); private m = new Vector3(); private headQ = new Quaternion();
  solve(p: Pose, extra?: (s: Skel) => void) {
    const o = this.bones; this.torso(p);
    o[B.pelvis].position.copy(this.pelP); o[B.pelvis].quaternion.copy(this.pelQ); o[B.spine].position.copy(this.spP); o[B.spine].quaternion.copy(this.spQ); o[B.chest].position.copy(this.chestP); o[B.chest].quaternion.copy(this.chestQ);
    euler(p[9], p[10], p[11], q1); this.headQ.copy(this.chestQ).multiply(q1);
    o[B.neck].position.copy(this.off(B.chest, B.neck, tmpC)).applyQuaternion(this.chestQ).add(this.chestP); o[B.neck].quaternion.copy(this.chestQ).slerp(this.headQ, 0.5);
    o[B.head].position.copy(this.off(B.neck, B.head, tmpC)).applyQuaternion(o[B.neck].quaternion).add(o[B.neck].position); o[B.head].quaternion.copy(this.headQ);
    for (let i = 0; i < 2; i++) { this.arm(p, i); this.leg(p, i); }
    // Weapon or hand prop: slides between its sheath and the right hand.
    const pr = o[B.prop], h = o[B.hand[1]], sh = this.b.sheath, w = p[P.drawn];
    pr.quaternion.copy(h.quaternion); pr.position.set(-0.012, -0.086, -0.012).applyQuaternion(h.quaternion).add(h.position);
    if (sh && w < 0.999) { this.toPelvis(...sh.p, this.tgt); this.d1.set(...sh.d).applyQuaternion(this.pelQ).normalize(); limbQuat(this.hx.set(0, 0, 1).applyQuaternion(this.pelQ).cross(this.d1).cross(this.d1), X, q2); this.aim(this.d1, q2); pr.position.lerp(this.tgt, 1 - w); pr.quaternion.slerp(q2, 1 - w); }
    this.b.extras?.forEach((e, k) => { const c = o[B.extra + k], par = o[e.parent]; c.position.set(...e.at).applyQuaternion(par.quaternion).add(par.position); c.quaternion.copy(par.quaternion); if (e.rot) c.quaternion.multiply(euler(...e.rot, q1)); });
    extra?.(this);
  }
  /** Orientation whose -Z is `d`. */
  private aim(d: Vector3, out: Quaternion) { const z = tmpA.copy(d).negate(), x = tmpB.set(0, 1, 0).cross(z); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); out.setFromRotationMatrix(tmpM.makeBasis(x, tmpC.crossVectors(z, x), z)); }
  /** Seconds since the last picture, on a giant: an elbow then swings round no faster than one can. 0: it goes where it is asked. */
  calm = 0; private out = [new Vector3(), new Vector3()]; private perp = new Vector3(); private had = new Vector3();
  /** Forgets where the elbows were. */
  loosen() { this.calm = 0; this.out[0].set(0, 0, 0); this.out[1].set(0, 0, 0); }
  private ease(i: number, root: Vector3) {
    const d = this.d1.copy(this.tgt).sub(root).normalize(), was = this.out[i], w = this.perp.copy(this.pole).addScaledVector(d, -this.pole.dot(d)); if (w.lengthSq() < 1e-6) return; w.normalize();
    if (was.lengthSq() > 0.5) { const h = this.had.copy(was).applyQuaternion(this.chestQ); h.addScaledVector(d, -h.dot(d)); if (h.lengthSq() > 0.01) { h.normalize(); const an = Math.atan2(this.hx.crossVectors(h, w).dot(d), h.dot(w)), most = 9 * this.calm, go = Math.max(-most, Math.min(most, an * (1 - Math.exp(-this.calm * 20)))); w.copy(h).applyAxisAngle(d, go); } }
    this.pole.copy(w); was.copy(w).applyQuaternion(q2.copy(this.chestQ).invert());
  }
  private arm(p: Pose, i: number) {
    const o = this.bones, s = side(i), h = P.hand[i], cl = o[B.clav[i]], sh = o[B.arm[i]], el = o[B.fore[i]], ha = o[B.hand[i]], fi = o[B.fing[i]];
    cl.position.copy(this.off(B.chest, B.clav[i], tmpC)).applyQuaternion(this.chestQ).add(this.chestP);
    this.tgt.set(p[h], p[h + 1], p[h + 2]);
    if (!i && p[P.two] > 0.001) { const r = P.hand[1], b = P.blade; this.e.set(p[r] - p[b] * 0.13, p[r + 1] - p[b + 1] * 0.13, p[r + 2] - p[b + 2] * 0.13); this.tgt.lerp(this.e, p[P.two]); }
    // The collarbone follows the reach, which is what makes an overhead arm look attached.
    const L = this.upper + this.fore; this.e.copy(this.tgt).sub(cl.position); this.m.set(0, 1, 0).applyQuaternion(this.chestQ); const up = Math.max(-0.25, Math.min(1, this.e.dot(this.m) / L)); this.m.set(0, 0, 1).applyQuaternion(this.chestQ); const fw = Math.max(-0.6, Math.min(1, -this.e.dot(this.m) / L));
    euler(0, s * fw * 0.35, s * Math.max(0, up) * 0.55 + s * Math.min(0, up) * 0.1, q1); cl.quaternion.copy(this.chestQ).multiply(q1);
    sh.position.copy(this.off(B.clav[i], B.arm[i], tmpC)).applyQuaternion(cl.quaternion).add(cl.position);
    const sw = p[P.swiv[i]]; this.pole.set(s * (0.32 + sw), -0.55 + Math.max(0, sw - 1) * 1.2, 0.62 - Math.abs(sw) * 0.35).applyQuaternion(this.chestQ);
    if (this.calm > 0) this.ease(i, sh.position);
    this.ik(sh.position, this.tgt, this.upper, this.fore, this.pole, this.m, this.e);
    el.position.copy(this.m); ha.position.copy(this.e);
    this.d1.copy(el.position).sub(sh.position); const d2 = tmpD.copy(ha.position).sub(el.position); this.hx.crossVectors(this.d1, d2); if (this.hx.lengthSq() < 1e-6) this.hx.crossVectors(this.pole, tmpA.copy(this.tgt).sub(sh.position)); /* The hinge is square to the line from shoulder to hand, on whichever side of it the elbow is. Held against the upper arm alone, it turned over whenever that arm lay along the pole. */
    limbQuat(this.d1, this.hx, sh.quaternion); limbQuat(d2, this.hx, el.quaternion);
    // Natural hand: carried by the forearm with the palm turned in.
    ha.quaternion.copy(el.quaternion); const pw = p[P.palm[i]];
    if (pw > 0.001) { tmpM.makeBasis(tmpA.set(0, 0, s), tmpB.set(0, -1, 0), tmpC.set(s, 0, 0)); q1.setFromRotationMatrix(tmpM); ha.quaternion.slerp(q1, pw); }
    const grip = i ? p[P.drawn] : p[P.two];
    if (grip > 0.001) { const z = tmpA.set(-p[P.blade], -p[P.blade + 1], -p[P.blade + 2]).normalize(), y = tmpB.copy(d2).negate(); y.addScaledVector(z, -y.dot(z)); if (y.lengthSq() > 1e-5) { y.normalize(); q1.setFromRotationMatrix(tmpM.makeBasis(tmpC.crossVectors(y, z), y, z)); ha.quaternion.slerp(q1, grip); } }
    fi.position.set(0, -0.088, 0).applyQuaternion(ha.quaternion).add(ha.position); euler(0, 0, -s * p[P.curl[i]] * 1.75, q1); fi.quaternion.copy(ha.quaternion).multiply(q1);
  }
  private leg(p: Pose, i: number) {
    const o = this.bones, s = side(i), f = P.foot[i], th = o[B.thigh[i]], sh = o[B.shin[i]], fo = o[B.foot[i]], to = o[B.toe[i]];
    th.position.copy(this.off(B.pelvis, B.thigh[i], tmpC)).applyQuaternion(this.pelQ).add(this.pelP); this.tgt.set(p[f], p[f + 1], p[f + 2]);
    const yaw = p[P.fyaw[i]], k = p[P.splay[i]] * s; this.pole.set(k - Math.sin(yaw - p[4]) * 0.6, 0.12, -1).applyQuaternion(this.pelQ);
    this.ik(th.position, this.tgt, this.thigh, this.shin, this.pole, this.m, this.e); sh.position.copy(this.m); fo.position.copy(this.e);
    this.d1.copy(sh.position).sub(th.position); this.hx.copy(this.tgt).sub(th.position).cross(this.pole); /* By the line from hip to ankle and not by the thigh, or a knee lifted along the pole bends the wrong way. */ const d2 = tmpD.copy(fo.position).sub(sh.position);
    limbQuat(this.d1, this.hx, th.quaternion); limbQuat(d2, this.hx, sh.quaternion);
    const pitch = p[P.fpitch[i]]; euler(-pitch, yaw, 0, fo.quaternion); to.position.set(0, 0.028 - this.ankle, -0.125).applyQuaternion(fo.quaternion).add(fo.position); to.quaternion.copy(fo.quaternion).multiply(euler(Math.abs(pitch) < 1.7 ? Math.max(0, pitch) * 0.7 : 0, 0, 0, q1));
  }
}
const tmpD = new Vector3();
