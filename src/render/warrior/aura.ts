import { AdditiveBlending, InstancedMesh, MeshBasicNodeMaterial, Object3D, PlaneGeometry, type Scene } from 'three/webgpu';
import { mix, smoothstep, uniform, uv, vec3 } from 'three/tsl';
import type { Sim } from '../../sim/sim.ts';
import type { SimEvent } from '../../sim/types.ts';
import { T } from '../../sim/tuning.ts';

/** How hot the sign on his back and breast is, 0 to 1. Iron in a forge: dull red, then orange, then gold. */
export const HEAT = uniform(0);
/** What the sign gives off: multiply by its mask and add it to the emissive of whatever wears it. */
export const signLight = () => { const h = HEAT; return mix(mix(vec3(0.16, 0.022, 0.004), vec3(0.42, 0.085, 0.012), smoothstep(0.1, 0.5, h)), vec3(1.5, 0.6, 0.16), smoothstep(0.62, 1, h)) /* embers in the weave; a lamp on his back only at the very top */.mul(smoothstep(0, 0.12, h)); };
/** Where the heat should stand for a streak of so many: the last step of the streak is white. */
export const heatOf = (n: number) => { const top = T.streak.tiers[T.streak.tiers.length - 1]!; return Math.min(1, Math.sqrt(n / top)); };
const MOST = 28, O = new Object3D(); type Spark = { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number };
/** His aura. It grows with the men he kills untouched, and goes dark the moment somebody hurts him. It only reads the sim. */
export class Aura {
  private scene: Scene; private mesh: InstancedMesh; private sparks: Spark[] = []; private owed = 0; private dark = 0; private n = 0; private was = { x: 0, y: 0, z: 0 };
  constructor(scene: Scene) {
    this.scene = scene; const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending }), r = uv().sub(0.5).length().mul(2); m.colorNode = mix(vec3(5, 1.2, 0.2), vec3(9, 5, 2), HEAT).mul(smoothstep(1, 0, r).pow(2));
    this.mesh = new InstancedMesh(new PlaneGeometry(1, 1), m, MOST); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
  }
  event(e: SimEvent) { if (e.t === 'hurt') { HEAT.value = 0; this.dark = 0.7; } if (e.t === 'respawn' || e.t === 'death') HEAT.value = 0; }
  update(sim: Sim, dt: number, eye: Object3D | null = null) {
    const P = sim.player, want = P.state === 'dead' || sim.cutscene ? 0 : heatOf(P.streak.n); this.dark = Math.max(0, this.dark - dt); if (!this.dark) HEAT.value += (want - HEAT.value) * (1 - Math.exp(-dt * (want > HEAT.value ? 3.2 : 1.1)));
    // From half heat on, sparks leave the cloak and hang behind him as he walks.
    /* Carried off at a gallop, or falling, he would leave them behind him in a row like beads. */ const w = this.was, sped = dt > 0 ? Math.hypot(P.p.x - w.x, P.p.y - w.y, P.p.z - w.z) / dt : 0, near = Math.min(1, Math.max(0, (13 - sped) / 4)); w.x = P.p.x; w.y = P.p.y; w.z = P.p.z;
    const h = HEAT.value; this.owed += near * Math.max(0, h - 0.45) * 60 * dt; while (this.owed >= 1) { this.owed--; if (this.sparks.length >= MOST) break; const k = ++this.n, a = k * 2.399963, q = (k * 0.618034) % 1; this.sparks.push({ x: P.p.x + Math.sin(P.yaw) * 0.22 + Math.sin(a) * 0.2, y: P.p.y + 0.5 + q * 1.1, z: P.p.z + Math.cos(P.yaw) * 0.22 + Math.cos(a) * 0.2, vx: P.vel.x * 0.25 + Math.sin(a) * 0.35, vy: 0.5 + q * 0.9, vz: P.vel.z * 0.25 + Math.cos(a) * 0.35, t: 0, life: 0.5 + q * 0.7 }); }
    this.sparks = this.sparks.filter(s => (s.t += dt) < s.life); this.sparks.forEach((s, i) => { s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; O.position.set(s.x, s.y, s.z); if (eye) O.quaternion.copy(eye.quaternion); O.scale.setScalar(0.04 * Math.min(1, s.t * 14) * (1 - s.t / s.life)); O.updateMatrix(); this.mesh.setMatrixAt(i, O.matrix); });
    this.mesh.count = this.sparks.length; this.mesh.visible = this.sparks.length > 0; if (this.mesh.visible) this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); HEAT.value = 0; }
}
