import { Matrix4, Quaternion, type SkinnedMesh, Vector3 } from 'three/webgpu';
import { cl, DRAGON, Frame, grown, mix, skinned, sm, V } from './bones.ts';
import { skin } from './skin.ts';

const M = new Matrix4(), N = new Matrix4(), a = V(), b = V(), c = V(), d = V(), e = V(), q = new Quaternion(), q2 = new Quaternion();
/** A turn that lays `y` along `t` and `z` as near `u` as it goes. */
export function lay(t: Vector3, u: Vector3, M: Matrix4) { const x = e.crossVectors(t, u).normalize(), z = d.crossVectors(x, t); return M.set(x.x, t.x, z.x, 0, x.y, t.y, z.y, 0, x.z, t.z, z.z, 0, 0, 0, 0, 1); }
export function swing(t0: Vector3, u0: Vector3, t1: Vector3, u1: Vector3, out: Quaternion) { return out.setFromRotationMatrix(lay(t1, u1, M).multiply(lay(t0, u0, N).transpose())); }
/** A joint of his that a joint of the dragon's hangs on: which bone of Cacus, and where on the sculpture. */
type Pin = [string, Vector3];
const PINS: Record<string, Pin> = {
  Hip: ['Waist', V(-0.05, 5.02, -0.42)], Rib: ['Chest', V(-0.06, 5.72, -0.22)], Neck0: ['Yoke', V(-0.06, 6.42, 0.02)],
  Tail0: ['Barrel', V(-0.05, 4.86, -0.72)], Tail1: ['Barrel', V(-0.12, 4.83, -1.22)], Tail2: ['Croup', V(-0.3, 4.8, -1.72)], Tail3: ['Croup', V(-0.62, 4.52, -2.15)], Tail4: ['Croup', V(-0.95, 4.02, -2.42)], TailE: ['Croup', V(-1.12, 3.4, -2.4)],
  AL1: ['Yoke', V(0.92, 6.3, 0.35)], AL2: ['Yoke', V(0.98, 6.62, 1.05)], ALE: ['Yoke', V(0.78, 6.2, 1.62)], AR1: ['Yoke', V(-1.02, 6.3, 0.35)], AR2: ['Yoke', V(-1.08, 6.62, 1.05)], ARE: ['Yoke', V(-0.86, 6.2, 1.62)],
  BL1: ['Waist', V(0.86, 5.1, -0.1)], BL2: ['Waist', V(0.95, 4.72, 0.45)], BLE: ['Waist', V(0.9, 4.5, 1.0)], BR1: ['Waist', V(-0.96, 5.1, -0.1)], BR2: ['Waist', V(-1.05, 4.72, 0.45)], BRE: ['Waist', V(-1.0, 4.5, 1.0)],
};
const UP = V(0, 1, 0);
/** "Upon the shoulders, just behind the nape, / With wings wide open was a dragon lying." It holds on to him with all four, and goes where he goes; its neck and its head are its own. */
export class Dragon {
  readonly F = new Frame(DRAGON); readonly mesh: SkinnedMesh; /** Where its mouth is, and which way it looks; in his frame. */ readonly mouth = V(); /** 0 to 1: what held his right shoulder has let go of it. */ loose = 0; readonly look = V(0, 0, 1); private head = V(0, 8, 1); private way = V(0, 0, 1); private jaw = 0; private rest = new Map<string, Vector3>();
  constructor() { const g = grown('dragon')!; this.mesh = skinned(g, this.F, skin(g.map, 'dragon')); }
  private pin(body: Frame, n: string, out: Vector3) { const [on, p] = PINS[n]; return body.on(on, p, out); }
  /** One bone from here to there, its back towards `back`. */
  private bone(n: string, at: Vector3, to: Vector3, back: Vector3, end: Vector3, twist = 0) { const F = this.F, o = F.bone(n), r = F.rest[F.at(n)], t0 = a.subVectors(end, r).normalize(), t1 = b.subVectors(to, at).normalize(); swing(t0, UP, t1, back, o.quaternion); if (twist) o.quaternion.multiply(q.setFromAxisAngle(t0, twist)); o.position.copy(at); o.updateMatrixWorld(true); }
  /** `goal`: where its head wants to be; `aim`: which way it wants to look; `gape` 0 to 1; `k`: how fast. All in his frame. */
  update(body: Frame, dt: number, goal: Vector3, aim: Vector3, gape: number, k: number, t: number, writhe: number) {
    const F = this.F, f = 1 - Math.exp(-dt * k), P = this.P, back = this.back.set(0, 0, -1).applyQuaternion(body.bone('Chest').quaternion), up = this.up.set(0, 1, 0).applyQuaternion(body.bone('Chest').quaternion); this.head.lerp(goal, f); this.way.lerp(aim, f).normalize(); this.jaw += (gape - this.jaw) * (1 - Math.exp(-dt * 16));
    for (const n of ['Hip', 'Rib', 'Neck0', 'Tail0', 'Tail1', 'Tail2', 'Tail3', 'Tail4', 'TailE']) { this.pin(body, n, P(n)); } for (let i = 2; i < 6; i++) { const p = P(i === 5 ? 'TailE' : `Tail${i}`); p.x += Math.sin(t * 1.7 - i * 0.8) * 0.1 * (i - 1) * writhe; p.y += Math.max(0, Math.sin(t * 1.1 - i * 0.7)) * 0.12 * (i - 1) * writhe; }
    // The neck: a swan's, thrown forward over the crown of his head.
    const n0 = P('Neck0'), sk = this.head, out = c.copy(up).multiplyScalar(0.95).addScaledVector(back, 0.35), hold = this.way; const at = (u: number, o: Vector3) => { const v = 1 - u, k0 = v * v * v, k1 = 3 * v * v * u, k2 = 3 * v * u * u, k3 = u * u * u; o.set(0, 0, 0).addScaledVector(n0, k0 + k1).addScaledVector(out, k1).addScaledVector(sk, k2 + k3).addScaledVector(hold, -0.55 * k2); return o; };
    const n1 = at(0.36, P('Neck1')), n2 = at(0.7, P('Neck2')), back2 = this.b2.copy(back).multiplyScalar(0.8).addScaledVector(up, 0.4), neckUp = (o: Vector3, t1: Vector3) => o.copy(this.rolled).addScaledVector(t1, -o.dot(t1)).normalize(); this.rolled.copy(up).addScaledVector(back, 0.9); void neckUp;
    this.bone('Hip', P('Hip'), P('Rib'), back, F.rest[F.at('Rib')]); this.bone('Rib', P('Rib'), n0, back, F.rest[F.at('Neck0')], Math.sin(t * 1.3) * 0.05); this.bone('Neck0', n0, n1, back2, F.rest[F.at('Neck1')]); this.bone('Neck1', n1, n2, this.rolled, F.rest[F.at('Neck2')]); this.bone('Neck2', n2, sk, this.rolled, F.rest[F.at('Skull')]);
    const S = F.bone('Skull'); S.position.copy(sk); swing(a.subVectors(F.end('Skull'), F.rest[F.at('Skull')]).setY(0.02).normalize(), UP, b.copy(hold), up, S.quaternion); S.updateMatrixWorld(true); const J = F.bone('Jaw'); F.on('Skull', F.rest[F.at('Jaw')], J.position); J.quaternion.copy(S.quaternion).multiply(q2.setFromAxisAngle(X, 0.08 + this.jaw * 0.85)); J.updateMatrixWorld(true); F.on('Skull', a.copy(F.end('Jaw')).lerp(F.rest[F.at('Jaw')], 0.3), this.mouth); this.look.copy(hold);
    for (let i = 0; i < 5; i++) { const n = `Tail${i}`, to = P(i === 4 ? 'TailE' : `Tail${i + 1}`); this.bone(n, P(n), to, this.b2.copy(up).addScaledVector(back, i < 1 ? 1 : 0.1), i === 4 ? F.end(n) : F.rest[F.at(`Tail${i + 1}`)]); }
    for (const l of ['AL', 'AR', 'BL', 'BR']) { const on = l[0] === 'A' ? 'Rib' : 'Hip', p0 = F.on(on, F.rest[F.at(`${l}0`)], P('l0')), p1 = this.pin(body, `${l}1`, P('l1')), p2 = this.pin(body, `${l}2`, P('l2')), p3 = this.pin(body, `${l}E`, P('l3')); if (l === 'AR' && this.loose > 0.01) { const k = this.loose; const len = (i: number) => (i < 3 ? F.rest[F.at(`AR${i}`)] : F.end('AR2')).distanceTo(F.rest[F.at(`AR${i - 1}`)]), go = (p: Vector3, from: Vector3, x: number, y: number, z: number, i: number) => p.lerp(a.set(x, y, z).applyQuaternion(body.bone('Chest').quaternion).setLength(len(i)).add(from), k); go(p1, p0, -0.75, -0.55, -0.35, 1); go(p2, p1, -0.1, -0.9, -0.45, 2); go(p3, p2, 0.1, -0.5, 0.8, 3); } this.bone(`${l}0`, p0, p1, back, F.rest[F.at(`${l}1`)]); this.bone(`${l}1`, p1, p2, l === 'AR' ? this.b2.copy(up).lerp(back, this.loose).normalize() : up, F.rest[F.at(`${l}2`)]); this.bone(`${l}2`, p2, p3, this.b2.set(0, 0.5, 0.8).applyQuaternion(body.bone('Yoke').quaternion), F.end(`${l}2`)); }
  }
  private P = (n: string) => { let v = this.rest.get(n); if (!v) this.rest.set(n, v = V()); return v; }; private back = V(); private up = V(); private b2 = V(); private rolled = V();
}
const X = V(1, 0, 0); void cl; void mix; void sm;
