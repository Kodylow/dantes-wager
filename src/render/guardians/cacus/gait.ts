import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import type { Cacus } from '../../../sim/guardians/cacus.ts';
import { fall, LEGS, pace, stride, type Leg } from '../../../sim/guardians/cacus/plan.ts';
import { cl, type Frame, mix, sm, V } from './bones.ts';

const X = V(1, 0, 0), Y = V(0, 1, 0), a = V(), b = V(), c = V(), d = V(), q = new Quaternion(), q2 = new Quaternion();
/** One foot. On the ground it stays where it came down, whatever goes on above it. `s`: 1 down; under it, how far it is through the air to where it will be needed. */
interface Foot { leg: Leg; i: number; hind: boolean; s: number; dur: number; from: Vector3; to: Vector3; at: Vector3; yaw: number; yaw0: number; pitch: number; /** 0 on its own business to 1 where the body holds it. */ free: number; sole: Vector3; bones: string[]; r: Vector3[]; hold: Vector3; tuck: number }
const turnX = (v: Vector3, t: number, out: Vector3) => { const k = Math.cos(t), s = Math.sin(t); return out.set(v.x, v.y * k - v.z * s, v.y * s + v.z * k); };
/** How the joints of a leg go together when it folds: hind, the stifle comes forward, the hock goes back; fore, the knee comes forward and the foot folds up behind it. */
const FOLD = { hind: [-0.95, 0.95, -0.95], fore: [0.42, -1.02, 1.5] } as const;
/** Four legs, and what they stand on. All of it in his own frame (the ground under him at 0, +Z ahead, the left at +X); feet are kept in the fight's. */
export class Gait {
  readonly feet: Foot[]; private F: Frame; private up = 0; private was = 0;
  /** What each foot does when it lands. */ onFall: ((p: Vector3, hind: boolean, k: number) => void) | null = null;
  constructor(F: Frame) { this.F = F; this.feet = LEGS.map((leg, i) => { const n = leg, bones = [0, 1, 2, 3].map(k => `${n}${k}`), p = bones.map(k => F.rest[F.at(k)]), end = F.end(bones[3]), sole = V(end.x, 0, mix(p[3].z, end.z, 0.75)); return { leg, i, hind: n[0] === 'H', s: 1, dur: 0.3, from: V(), to: V(), at: V(1e9), yaw: 0, yaw0: 0, pitch: 0, free: 0, sole, bones, r: [p[1].clone().sub(p[0]), p[2].clone().sub(p[1]), p[3].clone().sub(p[2])], hold: V(), tuck: 0 }; }); }
  private world(g: Cacus, x: number, z: number, ahead: number, yaw: number, out: Vector3) { const t = yaw + Math.PI, k = Math.cos(t), s = Math.sin(t), m = g.yaw + g.bend * ahead * 0.5 + Math.PI, l = g.speed * ahead; out.set(g.p.x + Math.sin(m) * l + x * k + z * s, 0, g.p.z + Math.cos(m) * l - x * s + z * k); return out.setY(g.floor(out.z)); }
  /** `hold`: for a foot the body has off the ground, where (in his frame) and how surely. */
  walk(g: Cacus, dt: number, hold: (f: Foot) => number) {
    const v = g.speed, run = pace(v), u = ((g.step % 1) + 1) % 1, S = stride(v), T = S / Math.max(0.5, v), moving = v > 0.8, jump = Math.hypot(this.feet[0].at.x - g.p.x, this.feet[0].at.z - g.p.z) > 14; this.up += dt; let off = 0; for (const f of this.feet) if (f.s < 1) off++;
    for (const f of this.feet) {
      const A = fall(f.leg, v, g.lead), w = (((u - A.at) % 1) + 1) % 1, reach = A.duty * S / 2, n = f.sole, x = n.x * mix(1, 0.8, run), z = n.z + (moving ? (f.hind ? 0.35 : 0.1) * run : 0); if (jump) { this.world(g, x, z, 0, g.yaw, f.at); f.s = 1; f.yaw = g.yaw; }
      const k = hold(f); f.free += (k - f.free) * (1 - Math.exp(-dt * (k > f.free ? 13 : 16)));
      const lift = (dur: number) => { f.s = 0; f.dur = dur; f.from.copy(f.at); f.yaw0 = f.yaw; };
      if (moving) {
        if (w >= A.duty) { const s = (w - A.duty) / (1 - A.duty); if (f.s >= 1 && s < 0.8) lift(0.3); if (f.s < 1) { f.s = Math.min(0.995, f.s + cl(s - f.s, 0, dt * 7)); const left = (1 - w) * T; this.world(g, x, z + reach, left, g.yaw + g.bend * left, f.to); } }
        else if (f.s < 1) { f.s = Math.min(1, f.s + dt / 0.07); if (f.s >= 1) this.lands(f, g, v > 5 ? 1 : 0.4); }
        else { this.world(g, x, z, 0, g.yaw, a); const far = Math.hypot(a.x - f.at.x, a.z - f.at.z); if (far > 2.7) { lift(0.14); this.world(g, x, z + reach * 0.4, 0.14, g.yaw, f.to); } }
      } else if (f.s < 1) { this.world(g, x, z, 0, g.yaw, f.to); f.s = Math.min(1, f.s + dt / f.dur); if (f.s >= 1) this.lands(f, g, 0.35); }
      else { this.world(g, x, z, 0, g.yaw, a); const far = Math.hypot(a.x - f.at.x, a.z - f.at.z), other = this.feet[f.i ^ 1]; if (far > 0.42 && other.s >= 1 && off < 2 && this.was !== f.i) { off++; lift(far > 1.4 ? 0.15 : 0.27); this.was = f.i; } else if (this.was === f.i && off === 0) this.was = -1; }
      if (f.free > 0.6 && f.s >= 1) { lift(0.2); this.world(g, x, z, 0, g.yaw, f.to); }
      if (f.s < 1) { const s = f.s, e = s * s * s * (s * (s * 6 - 15) + 10), high = (f.hind ? mix(0.42, 0.95, run) : mix(0.5, 1.35, run)) * cl(f.from.distanceTo(f.to) / 1.2, 0.5, 1); f.at.lerpVectors(f.from, f.to, e); f.at.y = g.floor(f.at.z) + high * Math.sin(Math.PI * s ** 0.85); let y = f.to ? g.yaw - f.yaw0 : 0; y = Math.atan2(Math.sin(y), Math.cos(y)); f.yaw = f.yaw0 + y * sm(s); const back = Math.sin(Math.PI * cl(s * 1.25)) * (f.hind ? 1.15 : 1.75) * mix(0.5, 1, run), tip = -0.3 * run * sm((s - 0.75) / 0.2); f.pitch = back + tip; }
      else { const k2 = moving && w < A.duty ? sm((w / A.duty - 0.62) / 0.38) : 0; f.pitch += (k2 * 0.62 - f.pitch) * (1 - Math.exp(-dt * 26)); }
    }
  }
  private lands(f: Foot, g: Cacus, k: number) { f.s = 1; f.at.copy(f.to); f.at.y = g.floor(f.at.z); f.yaw = g.yaw; f.pitch = 0; if (f.free < 0.5) this.onFall?.(f.at, f.hind, k); }
  /** Sets the bones. `inv`: from the fight's frame to his; `Q`: how the trunk is turned; `slope`: how the ground lies under him. */
  bend(yaw: number, inv: Matrix4, Q: Quaternion, slope: number, give: number) {
    const F = this.F; for (const f of this.feet) {
      const [B0, B1, B2, B3] = f.bones, parent = f.hind ? 'Croup' : 'Withers', root = F.on(parent, F.rest[F.at(B0)], a), foot = b.copy(f.at).applyMatrix4(inv), Qf = q.setFromAxisAngle(Y, f.yaw - yaw).multiply(q2.setFromAxisAngle(X, f.pitch * (1 - f.free) - slope)); if (f.free > 0.001) { foot.lerp(f.hold, f.free); Qf.slerp(q2.copy(Q).multiply(new2.setFromAxisAngle(X, f.tuck)), f.free); }
      const fet = c.copy(F.rest[F.at(B3)]).sub(f.sole).applyQuaternion(Qf).add(foot), H = f.hind ? FOLD.hind : FOLD.fore, dir = d.subVectors(fet, root); let far = dir.length();
      // The shoulder blade glides; the haunch gives a little.
      const most = this.long(f, H, -0.28); if (far > most) { const g2 = Math.min(far - most, f.hind ? 0.22 : 0.42) * give; root.addScaledVector(dir, g2 / far); far -= g2; }
      let lo = -0.28, hi = 1.75; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (this.long(f, H, m) > far) lo = m; else hi = m; } const k = (lo + hi) / 2; this.long(f, H, k); v0.copy(sum).applyQuaternion(Q).normalize(); dir.subVectors(fet, root).normalize(); const L = qa.setFromUnitVectors(v0, dir).multiply(Q); let at = v1.copy(root);
      [B0, B1, B2].forEach((n, i) => { const o = F.bone(n); o.position.copy(at); o.quaternion.copy(L).multiply(q2.setFromAxisAngle(X, H[i] * k)); o.updateMatrixWorld(true); at.add(v2.copy(f.r[i]).applyQuaternion(o.quaternion)); }); const o = F.bone(B3); o.position.copy(at); o.quaternion.copy(Qf); o.updateMatrixWorld(true);
    }
  }
  private long(f: Foot, H: readonly number[], k: number) { sum.set(0, 0, 0); for (let i = 0; i < 3; i++) sum.add(turnX(f.r[i], H[i] * k, v3)); return sum.length(); }
}
const new2 = new Quaternion(), qa = new Quaternion(), sum = V(), v0 = V(), v1 = V(), v2 = V(), v3 = V();
export type { Foot };
