import { Quaternion, Vector3 } from 'three/webgpu';
import { SADDLE } from './ridecuts.ts';
import { euler, P, side, type Pose, type Skel } from './skel.ts';

const RAD = Math.PI / 180, cl = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x;
const S = new Vector3(), H = new Vector3(), pole = new Vector3(), E = new Vector3(), W = new Vector3(), a = new Vector3(), u = new Vector3(), b = new Vector3(), n = new Vector3(), palm = new Vector3(), cp = new Vector3(), m = new Vector3(), q = new Quaternion(), clav = new Vector3();
/** The hand sits on a hilt so that the blade goes on from the forearm by about 35 degrees; a wrist gives 38 more to the little finger and 20 to the thumb. So between blade and forearm a man has from this to this, whichever way up he holds it. */
const NEAR = 18 * RAD, FAR = 76 * RAD;
/** Keeps his wrists a man's. Of all the ways his elbows could be out for hands where they are, it takes the one in which neither wrist nor forearm is turned past what they can do; if the blade points back along the arm he has it by the other end of the fist; and what is still too much the blade gives way. `firm`: steel that is in something, and may give only a little. */
export class WristGuard {
  private sw = [0, 0]; private on = false; private flip = 0; private want = 0;
  private shoulder(k: Skel, i: number) {
    // As Skel.arm places it: the collarbone goes some of the way with the hand.
    const s = side(i); k.toChest(s * 0.03, k.bindP[2].y + 0.195, 0, clav); const L = k.upper + k.fore; m.copy(H).sub(clav); a.set(0, 1, 0).applyQuaternion(k.chestQ); const up = cl(m.dot(a) / L, -0.25, 1); a.set(0, 0, 1).applyQuaternion(k.chestQ); const fw = cl(-m.dot(a) / L, -0.6, 1); euler(0, s * fw * 0.35, s * Math.max(0, up) * 0.55 + s * Math.min(0, up) * 0.1, q);
    return S.set(s * 0.158, -0.01, 0.012).applyQuaternion(q).applyQuaternion(k.chestQ).add(clav);
  }
  private bend(k: Skel, i: number, sw: number) { pole.set(side(i) * (0.32 + sw), -0.55 + Math.max(0, sw - 1) * 1.2, 0.62 - Math.abs(sw) * 0.35).applyQuaternion(k.chestQ); k.ik(S, H, k.upper, k.fore, pole, E, W); a.copy(W).sub(E).normalize(); u.copy(E).sub(S).normalize(); }
  /** Radians the forearm is rolled from thumb up, counted only where the arm is bent. */
  private roll(i: number, flip: boolean) {
    n.crossVectors(u, a); const bent = n.length(); if (bent < 0.2) return 0; n.divideScalar(bent); m.copy(b).multiplyScalar(flip ? 1 : -1); m.addScaledVector(a, -m.dot(a)); if (m.lengthSq() < 1e-5) return 0; m.normalize(); /* the back of the thumb: the palm is square to it */ palm.crossVectors(m, a).multiplyScalar(-side(i)); const w = cp.crossVectors(a, n); return Math.atan2(palm.dot(w), -side(i) * palm.dot(n)) * Math.min(1, (bent - 0.2) / 0.25);
  }
  /** Changes `o`: the swing of the elbows, the blade, the turn of an open hand. */
  hold(o: Pose, k: Skel, dt: number, firm: boolean) {
    k.torso(o); const first = !this.on; this.on = true; b.set(o[30], o[31], o[32]).normalize(); const drawn = o[P.drawn] > 0.5 && !SADDLE.bare, both = o[P.two] > 0.5;
    if (drawn) { H.set(o[15], o[16], o[17]); this.shoulder(k, 1); this.bend(k, 1, o[29]); const d = a.dot(b); if (this.want < 0.5 ? d < -0.34 : d < 0.17) this.want = 1; else this.want = 0; } else this.want = 0;
    this.flip = first ? this.want : this.flip + cl(this.want - this.flip, -dt / 0.13, dt / 0.13); SADDLE.flip = this.flip; const rev = this.want > 0.5;
    for (const i of [1, 0]) {
      const h = P.hand[i], armed = drawn && (i === 1 || both); H.set(o[h], o[h + 1], o[h + 2]); if (i === 0 && armed) H.set(o[15], o[16], o[17]).addScaledVector(b, -0.13); this.shoulder(k, i); let best = 1e9, at = o[P.swiv[i]]; const own = at, had = this.sw[i];
      if (armed) for (let g = -1.3; g <= 2.61; g += 0.2) { this.bend(k, i, g); const th = Math.acos(cl(a.dot(b) * (rev ? -1 : 1), -1, 1)), over = Math.max(0, NEAR - th, th - FAR), r = Math.max(0, Math.abs(this.roll(i, rev)) - 1.3), c = over * over * 3 + r * r * 2 + (g - own) ** 2 * 0.04 + (first ? 0 : (g - had) ** 2 * 0.06); if (c < best) { best = c; at = g; } }
      this.sw[i] = first ? at : had + (at - had) * (1 - Math.exp(-dt * 16)); o[P.swiv[i]] = this.sw[i];
      if (i === 1 && armed) {
        this.bend(k, 1, this.sw[1]); m.copy(b).multiplyScalar(rev ? -1 : 1); const th = Math.acos(cl(a.dot(m), -1, 1)), to = cl(th, NEAR, FAR), give = cl(to - th, firm ? -0.3 : -0.9, firm ? 0.3 : 0.9); if (Math.abs(give) > 1e-3) { n.crossVectors(a, m); if (n.lengthSq() > 1e-6) { m.applyQuaternion(q.setFromAxisAngle(n.normalize(), give)); b.copy(m).multiplyScalar(rev ? -1 : 1); o[30] = b.x; o[31] = b.y; o[32] = b.z; } }
      } else if (!armed && o[P.palm[i]] > 0) { /* laid flat on something: only as far back as a hand goes */ this.bend(k, i, this.sw[i]); const d = -a.y; void d; m.set(0, 0, side(i)); n.set(0, -1, 0); /* fingers of the laid hand run away from him */ const back = Math.acos(cl(a.dot(m.set(0, 0, -1)), -1, 1)); o[P.palm[i]] *= cl(0.95 / Math.max(back, 0.95), 0, 1); }
    }
  }
  /** Off him. */
  off() { if (!this.on) return; this.on = false; this.flip = this.want = 0; SADDLE.flip = 0; }
}
