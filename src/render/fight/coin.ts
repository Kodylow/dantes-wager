import { Color, CylinderGeometry, Mesh, MeshStandardNodeMaterial, Quaternion, Vector3, type Scene } from 'three/webgpu';
import type { Tossed } from '../body/executions/kit.ts';

const X = new Vector3(1, 0, 0), Q = new Quaternion(), A = new Vector3(), R = 0.032;
/** A gold florin, of Dante's own city. It turns through the air, rings twice on the stones, and runs round on its edge till it lies flat. */
export class Coin {
  private mesh: Mesh; private from = new Vector3(); private to = new Vector3(); private lies = 0; /** Drawn from the first, so that nothing has to be made ready when it is thrown. */ private warm = 40;
  constructor(scene: Scene) { const m = new MeshStandardNodeMaterial({ color: 0xffc65a, metalness: 1, roughness: 0.24 }); m.emissive = new Color(0xc47a18); m.emissiveIntensity = 0.55; this.mesh = new Mesh(new CylinderGeometry(R, R, 0.006, 20), m); this.mesh.scale.setScalar(1e-4); this.mesh.frustumCulled = false; scene.add(this.mesh); }
  /** `hand`: where it leaves; `stage` and `way`: where the stage stands and which way it faces. True on the frame it strikes the ground. */
  hold(c: Tossed, t: number, hand: Vector3, stage: Vector3, way: Quaternion, floor: number) {
    const m = this.mesh; this.lies = 6; m.visible = true; m.scale.setScalar(1); if (t < c.from) { m.position.copy(hand); m.quaternion.copy(way); this.from.copy(hand); return; }
    this.to.set(c.at[0], 0, c.at[1]).applyQuaternion(way).add(stage); this.to.y = floor + R; const air = c.lands - c.from, u = (t - c.from) / air;
    if (u < 1) { m.position.copy(this.from).lerp(this.to, u); m.position.y += c.high * 4 * u * (1 - u); m.quaternion.copy(way).multiply(Q.setFromAxisAngle(X, u * 34)); return; }
    // Two short hops, each lower; then it spins down on its edge.
    const s = t - c.lands, hops = [0.2, 0.12], on = A.set(0.05, 0, -0.35).applyQuaternion(way); let k = 0, a = s; while (k < 2 && a > hops[k]) a -= hops[k++]; const along = Math.min(1, s / 0.6); m.position.copy(this.to).addScaledVector(on, along);
    if (k < 2) { m.position.y += 4.9 * a * (hops[k] - a); m.quaternion.copy(way).multiply(Q.setFromAxisAngle(X, 34 + s * 26)); return; }
    const flat = Math.min(1, a / 0.55), tilt = Math.PI / 2 * (1 - flat) ** 1.4; m.position.y = floor + 0.004 + R * Math.sin(tilt); m.quaternion.setFromAxisAngle(A.set(Math.cos(a * 19), 0, Math.sin(a * 19)), tilt);
  }
  update(dt: number) { if (this.warm > 0 && --this.warm === 0) { this.mesh.frustumCulled = true; if (this.lies <= 0) this.mesh.visible = false; } if (this.lies > 0 && (this.lies -= dt) <= 0) this.mesh.visible = false; }
  drop() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardNodeMaterial).dispose(); }
}
