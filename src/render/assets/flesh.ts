import { Quaternion, Vector3, type Object3D } from 'three/webgpu';

/** Bones that no clip knows of, between those it does: they keep a limb's shape when it turns and bends. A forearm turns over along its whole length, not in a ring at the wrist; the shoulder does not turn with the arm that hangs from it; a bent elbow or knee stays round instead of folding like a hose.
 *  Bodies bring them by name (tools/assets/hawk.py, `flesh`). At rest every bone lies square, so a bone's own rotation is all its bend. */
interface Half { at: Object3D; up: Object3D; low: Object3D; rest: Vector3; axis: Vector3; next: Vector3; out: number }
interface Turn { o: Object3D; from: Object3D; axis: Vector3; share: number; last: number }
const D = new Vector3(), Q = new Quaternion(), ID = new Quaternion();
/** How far `q` turns round `axis`, in radians: the turn it makes before it swings. */
export const twist = (q: Quaternion, axis: Vector3) => 2 * Math.atan2(q.x * axis.x + q.y * axis.y + q.z * axis.z, q.w);
/** The same angle, whole turns apart, that lies nearest to where it was: a wrist that passes half a turn does not jump back a whole one. */
export const nearest = (a: number, last: number) => a - 2 * Math.PI * Math.round((a - last) / (2 * Math.PI));
export class Flesh {
  private turns: Turn[] = []; private halves: Half[] = [];
  constructor(root: Object3D) {
    const at = (n: string) => root.getObjectByName(n);
    for (const s of ['Left', 'Right']) {
      const arm = at(`${s}Arm`), fore = at(`${s}ForeArm`), hand = at(`${s}Hand`), ft = at(`${s}ForeTwist`), un = at(`${s}ArmTwist`);
      if (ft && hand) this.turns.push({ o: ft, from: hand, axis: hand.position.clone().normalize(), share: 0.5, last: 0 });
      if (un && arm && fore) this.turns.push({ o: un, from: arm, axis: fore.position.clone().normalize(), share: -0.75, last: 0 });
      for (const [n, up, low, end, out] of [['Elbow', 'Arm', 'ForeArm', 'Hand', 0.012], ['Knee', 'Leg', 'Shin', 'Foot', 0.014]] as const) {
        const o = at(s + n), a = at(s + up), b = at(s + low), c = at(s + end); if (o && a && b && c) this.halves.push({ at: o, up: a, low: b, rest: o.position.clone(), axis: b.position.clone().normalize(), next: c.position.clone().normalize(), out });
      }
    }
  }
  /** Call after the pose is set. */
  update() {
    for (const t of this.turns) { t.last = nearest(twist(t.from.quaternion, t.axis), t.last); if (Math.abs(t.last) > 2 * Math.PI) t.last = nearest(t.last, 0); t.o.quaternion.setFromAxisAngle(t.axis, t.last * t.share); }
    for (const h of this.halves) { Q.copy(h.low.quaternion); if (Q.w < 0) Q.set(-Q.x, -Q.y, -Q.z, -Q.w); h.at.quaternion.slerpQuaternions(ID, Q, 0.5); D.copy(h.next).applyQuaternion(Q); const bend = (1 - D.dot(h.axis)) / 2; D.negate().add(h.axis); if (D.lengthSq() > 1e-6) h.at.position.copy(h.rest).addScaledVector(D.normalize(), h.out * bend); else h.at.position.copy(h.rest); }
  }
}
