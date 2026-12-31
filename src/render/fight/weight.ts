import { Mesh, Quaternion, Vector3, type MeshStandardNodeMaterial, type Scene } from 'three/webgpu';
import { positionGeometry, float, mix, mx_noise_float, smoothstep, uniform, vec3 } from 'three/tsl';
import { WEIGHT, worn } from '../props/avarice/geo.ts';

/** A round stone as big as a man's chest is high: where its middle is on the stage at each second (right, up, back: ahead is below 0). It is out of the ground when it is told to come up, and goes back when nobody has it. `over`: it passes over the foe, from the second it takes the head to the second it is off the feet. */
export interface Rolled { r: number; keys: readonly (readonly [number, number, number, number])[]; over: readonly [number, number]; /** What is left of its height. */ flat: number }
const X = new Vector3(1, 0, 0), Q = new Quaternion(), ease = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
/** The place of a path at a time, without overshooting a key. */
export function roll(K: Rolled['keys'], t: number): [number, number, number] {
  const n = K.length - 1; let i = 0; while (i < n - 1 && t > K[i + 1]![0]) i++; const a = K[i]!, b = K[i + 1]!, h = b[0] - a[0], u = Math.min(1, Math.max(0, (t - a[0]) / h)), u2 = u * u, u3 = u2 * u;
  const m = (j: number, c: number) => { if (j <= 0 || j >= n) return 0; const p = (K[j]![c]! - K[j - 1]![c]!) / (K[j]![0] - K[j - 1]![0]), q = (K[j + 1]![c]! - K[j]![c]!) / (K[j + 1]![0] - K[j]![0]); return p * q <= 0 ? 0 : 2 * p * q / (p + q); };
  return [1, 2, 3].map(c => (2 * u3 - 3 * u2 + 1) * a[c]! + (u3 - 2 * u2 + u) * h * m(i, c) + (3 * u2 - 2 * u3) * b[c]! + (u3 - u2) * h * m(i + 1, c)) as [number, number, number];
}
/** The weight that a miser rolls "by main force of chest". One stone, made with the level and shown when it is wanted. It turns as far as it goes, and what it has gone over stays on it. */
export class Weight {
  private mesh: Mesh; private wet = uniform(0); private band = uniform(0); private warm = 40; private held = 0; private sink = 0; private y = 0; private r = 0.46;
  constructor(scene: Scene) {
    const m = WEIGHT(1).clone() as MeshStandardNodeMaterial, p = positionGeometry, had = WEIGHT(1).colorNode!, rough = WEIGHT(1).roughnessNode!; m.normalNode = WEIGHT(1).normalNode;
    /* A smear as broad as a man, that begins where he first came under it and thins as it goes round. */ const round = p.z.atan(p.y.negate()).sub(this.band).add(12.566).mod(6.2832), n = mx_noise_float(p.mul(5.5)).mul(0.5).add(mx_noise_float(p.mul(17)).mul(0.3)), k = smoothstep(0.62, 0.34, p.x.abs().add(n.mul(0.34))).mul(smoothstep(5.9, 1.2, round.add(n))).mul(this.wet).clamp(0, 1);
    m.colorNode = mix(had as ReturnType<typeof vec3>, vec3(0.075, 0.006, 0.005), k); m.roughnessNode = mix(rough as ReturnType<typeof float>, float(0.2), k); this.mesh = new Mesh(worn(12, 7, 0.09), m); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.scale.setScalar(1e-4); scene.add(this.mesh);
  }
  hold(w: Rolled, t: number, stage: Vector3, turn: Quaternion, floor: number) {
    const m = this.mesh, [x, y, z] = roll(w.keys, t), z0 = roll(w.keys, w.over[0])[2]; this.held = 0.1; this.sink = 0; this.y = floor; this.r = w.r; m.visible = true; m.scale.setScalar(w.r);
    m.position.set(x, 0, z).applyQuaternion(turn).add(stage); m.position.y = floor + y; m.quaternion.copy(turn).multiply(Q.setFromAxisAngle(X, z / w.r));
    /* What touches the ground at `over[0]` is the angle the smear begins at, in the stone's own space. */ this.band.value = ((z0 / w.r) % 6.2832 + 6.2832) % 6.2832; this.wet.value = ease((t - w.over[0]) / 0.1);
  }
  /** Left alone it goes back into the ground it was pulled out of. */
  update(dt: number) { const m = this.mesh; if (this.warm > 0 && --this.warm === 0) { m.frustumCulled = true; if (this.held <= 0) m.visible = false; } if (!m.visible || this.warm > 0 || (this.held -= dt) > 0) return; this.sink += dt; if (this.sink < 1.5) return; m.position.y -= dt * 0.7; if (m.position.y < this.y - this.r * 1.2) m.visible = false; }
  drop() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardNodeMaterial).dispose(); }
}
