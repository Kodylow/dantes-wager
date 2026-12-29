import { Euler, Quaternion, Vector3, type Object3D, type Scene } from 'three/webgpu';
import { Wings } from '../assets/wings.ts';
import type { Lopped, Plucked } from '../body/executions/kit.ts';

type Beaten = Partial<Record<'open' | 'lift' | 'sweep' | 'beat', number>>; type P = { x: number; y: number; z: number };
interface Loose { w: Wings; of: Lopped; v: Vector3; from: Quaternion; /** Seconds since it was let go; below 0 it is held. */ free: number }
const D = Math.PI / 180, E = new Euler(), Q = new Quaternion(), A = new Vector3(), REACH = [2.3, 1.75], mix = (a = 0, b = 0, u: number) => a + (b - a) * u, ease = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const between = <K extends readonly [number, ...unknown[]]>(k: readonly K[], t: number): [K, K, number] => { let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++; const a = k[i], b = k[Math.min(k.length - 1, i + 1)]; return [a, b, ease((t - a[0]) / (b[0] - a[0] || 1))]; };
/** Wings taken off a back: how all of them beat until then, the one in his fist, and where they fall. The foe's body carries its pairs in `userData.wings`; what they are to do is left in `userData.pinion`, which `arsenal/cherub.ts` obeys. */
export class Plume {
  private loose: Loose[] = []; private scene: Scene;
  constructor(scene: Scene) { this.scene = scene; }
  /** After the bodies are joined. `hand`: where his fist on that side is; `stage`: which way the stage faces. */
  hold(p: Plucked, t: number, root: Object3D, hand: (side: 'L' | 'R') => Vector3, stage: Quaternion) {
    const pairs = root.userData.wings as Wings[] | undefined; if (!pairs) return; const [a, b, u] = between(p.keys, t), x = a[1], y = b[1], both: Beaten = { open: mix(x.open, y.open, u), lift: mix(x.lift, y.lift, u), sweep: mix(x.sweep, y.sweep, u), beat: mix(x.beat, y.beat, u) };
    root.userData.pinion = [both, { ...both, open: mix(x.low, y.low, u) }];
    for (const of of p.lost) {
      if (t < of.at) continue; let l = this.loose.find(o => o.of === of);
      if (!l) { const up = pairs[of.pair].root.getObjectByName(`${of.off}Up`)!, had = up.scale.x > 0.5; if (!had) continue; A.setFromMatrixPosition(up.matrixWorld); pairs[of.pair].tear(of.off); const w = Wings.loose(of.off, 'black', REACH[of.pair] * 1.22); w.open = 0.9; w.rate = 9; w.snap(); w.root.position.copy(A); this.scene.add(w.root); this.loose.push(l = { w, of, v: new Vector3(), from: new Quaternion(), free: -1 }); }
      if (l.free >= 0) continue; const [c, d, k] = between(of.turn, t); l.w.root.quaternion.copy(stage).multiply(Q.setFromEuler(E.set(mix(c[1], d[1], k) * D, mix(c[2], d[2], k) * D, mix(c[3], d[3], k) * D, 'YXZ')));
      if (t < of.drop) { l.w.root.position.copy(hand(of.off)); l.w.open = 0.75; l.w.beat = t < of.at + 0.5 ? 0.5 : 0; } else { l.free = 0; l.v.set(of.fling[0], of.fling[1], of.fling[2]).applyQuaternion(stage); l.from.copy(l.w.root.quaternion); l.w.beat = 0; }
    }
  }
  /** Each frame, whoever is watching: they fall, lie, and are gone with their owner. */
  update(dt: number, floor: (p: P) => number) {
    for (const l of this.loose) {
      l.w.update(dt); if (l.free < 0) continue; l.free += dt; l.v.y -= 9.8 * dt; const p = l.w.root.position, y = floor(p) + 0.06; if (p.y > y) { p.addScaledVector(l.v, dt); p.y = Math.max(y, p.y); }
      A.set(0, 0, 1).applyQuaternion(l.from); l.w.root.quaternion.copy(l.from).slerp(Q.setFromEuler(E.set(-88 * D, Math.atan2(A.x, A.z), 0, 'YXZ')), ease(l.free / 0.5)); l.w.open = 0.55; l.w.sweep = -26; if (l.free > 2.5) p.y = y - (l.free - 2.5) * 0.25;
    }
    this.loose = this.loose.filter(l => l.free < 4 || (l.w.dispose(), false));
  }
  drop() { for (const l of this.loose) l.w.dispose(); this.loose = []; }
}
