import { Vector3 } from 'three/webgpu';
import type { Binder } from '../body/bind.ts';
import { LASHES } from '../arsenal/lash.ts';
import type { Crack } from '../arsenal/strand.ts';

/** What becomes of a demon's own scourge in a long finisher: seconds of the finisher. */
export interface Corded {
  /** It lashes out; its end is round his left forearm. */ crack: number; caught: number;
  /** The hand that held the stock is off. */ cut: number;
  /** His left hand throws a bight of it; it is round the neck, crossed before the throat, and his right hand has the other side. */ throw: number; round: number; right: number;
  /** It begins to go in, and is through. */ bite: number; through: number;
  /** His hands open. */ drop: number;
}
const smooth = (x: number) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
/** Turns about his forearm, and about the neck, crossed at the throat; how thick each is where the hide lies. */
const TURNS = 3, ARM = 0.058, LOOP = 1.3, NECK = 0.078;
const A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3(), U = new Vector3(), W = new Vector3(), T = new Vector3();
/** Says where each link of the lash is held, from the bodies as they stand, and lets the rest of it swing. */
export class Cord {
  private to = new Float32Array(64 * 4); private was = 0;
  hold(id: string, K: Corded, t: number, bind: Binder, floor: (x: number, z: number) => number, yaw: number) {
    const L = LASHES.get(id), dt = t > this.was ? Math.min(0.05, t - this.was) : 0; this.was = t; if (!L) return; const S = L.strand, n = S.n, to = this.to; to.fill(0);
    const at = (b: string, o: Vector3) => bind.point(b, o), link = S.len / (n - 1), pin = (i: number, p: Vector3, k: number) => { if (i < 0 || i >= n || k <= 0) return; const j = i * 4; to[j] = p.x; to[j + 1] = p.y; to[j + 2] = p.z; to[j + 3] = Math.min(1, k); };
    const out = Math.min(1, S.out + (1 - S.out) * smooth(t / K.crack + 0.2)), stock = at('foe.RightGrip', new Vector3());
    if (t < K.caught) { const blow: Crack = { way: 'left', at: K.caught, reach: S.len }; S.out = Math.max(S.out, out); L.loose = true; L.update(dt, stock, yaw, floor, t > K.crack ? blow : null, t); return; }
    // Round his left forearm, from the wrist up, and its tail hanging from there.
    const wrist = at('hero.LeftHand', new Vector3()), elbow = at('hero.LeftForeArm', new Vector3()), fist = at('hero.LeftGrip', new Vector3()), off = 1 - smooth((t - K.drop + 0.1) / 0.25), way = elbow.clone().sub(wrist).normalize(), k0 = smooth((t - K.caught) / 0.09);
    const w0 = Math.round(n * 0.56), wn = Math.round(TURNS * 2 * Math.PI * ARM / link); U.set(0, 1, 0).addScaledVector(way, -way.y).normalize(); W.crossVectors(way, U);
    if (off > 0) for (let i = 0; i <= wn; i++) { const a = i / wn * TURNS * 6.2832; T.copy(wrist).addScaledVector(way, 0.05 + i / wn * 0.14).addScaledVector(U, Math.cos(a) * ARM).addScaledVector(W, Math.sin(a) * ARM); pin(w0 + i, T, k0 * off); }
    if (t < K.cut) pin(0, stock, 1);
    // Thrown over its head and drawn home: a turn and a third about the neck, crossed at the throat, a hand on either end.
    const thrown = smooth((t - K.throw) / (K.round - K.throw)); if (thrown > 0) {
      const free = t > K.drop, left = 1 - smooth((t - K.drop) / 0.08), fistK = thrown * left; const iL = w0 - Math.max(1, Math.round(0.1 / link)); if (!free) pin(iL, fist, fistK);
      const right = at('hero.RightGrip', new Vector3()), rk = smooth((t - K.right) / 0.12) * left; let iR = iL - Math.round(0.95 / link);
      if (t < K.through) {
        const neck = at('foe.Neck1', A).lerp(at('foe.Neck2', B), 0.6), up = B.clone().sub(at('foe.Neck1', C)); if (up.lengthSq() < 1e-6) up.set(0, 1, 0); up.normalize(); const ahead = fist.clone().add(right).multiplyScalar(0.5).sub(neck); ahead.addScaledVector(up, -ahead.dot(up)).normalize(); const side = D.crossVectors(up, ahead).clone();
        const r = NECK * (1 - 0.86 * smooth((t - K.bite) / (K.through - K.bite)) ** 1.6), wide = 1 + (1 - thrown) * 2.4, front = neck.clone().addScaledVector(ahead, r), dl = Math.max(1, Math.round(front.distanceTo(fist) / link)), ring = Math.max(3, Math.round(LOOP * 6.2832 * r / link)), i0 = iL - dl;
        for (let i = 0; i <= ring; i++) { const u = i / ring, a = (u - 0.5) * LOOP * 6.2832 + Math.PI, x = Math.cos(a) * r * wide, z = Math.sin(a) * r * wide; T.copy(neck).addScaledVector(ahead, x).addScaledVector(side, -z).addScaledVector(up, (u - 0.5) * 0.03 + (1 - thrown) * 0.42); pin(i0 - i, T, thrown); }
        iR = i0 - ring - Math.max(1, Math.round(front.distanceTo(right) / link));
      }
      if (rk > 0) pin(Math.max(1, iR), right, rk);
    }
    // It lies over whoever is down, not through him.
    const lies = ['Hips', 'Spine2', 'Chest', 'LeftShin', 'RightShin', 'LeftLeg', 'RightLeg'].map(b => at(`foe.${b}`, new Vector3())), over = (x: number, z: number) => { let y = floor(x, z); if (t > K.through) for (const b of lies) { const d = Math.hypot(x - b.x, z - b.z), R = 0.2; if (d < R) y = Math.max(y, b.y + Math.sqrt(R * R - d * d) - 0.06); } return y; };
    L.tied(dt, to, 1, over);
  }
}
