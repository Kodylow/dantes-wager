/** The rings of the gate's iron, each on a chain that goes up to the stone over it, or into the dark. The one he would hook now is hot, and hotter the nearer he is. Three draw calls, and none where there are no rings. */
import { Color, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Quaternion, TorusGeometry, Vector3 } from 'three/webgpu';
import { uniform, vec3 } from 'three/tsl';
import type { Sim } from '../../sim/sim.ts';
const LINK = 0.34, MOST = 46, M = new Matrix4(), Q = new Quaternion(), Y = new Vector3(0, 1, 0), P = new Vector3(), S = new Vector3(), HOT = new Color(2.6, 0.62, 0.12);
export class Irons {
  meshes: Mesh[] = []; private glow: Mesh | null = null; private heat = uniform(0); private swing = new Map<string, { t: number; k: number; x: number }>(); private rings: InstancedMesh | null = null; private links: InstancedMesh | null = null; private tall: number[] = []; private was: string | null = null;
  constructor(sim: Sim) {
    const all = sim.level.rings ?? []; if (!all.length) return; const iron = new MeshStandardNodeMaterial({ color: 0x2a2624, roughness: 0.62, metalness: 0.85 });
    this.rings = new InstancedMesh(new TorusGeometry(0.42, 0.065, 8, 26), iron, all.length); this.tall = all.map(r => { const up = sim.world.ceiling(r.p.x, r.p.z, r.p.y + 0.2), d = up - r.p.y; return Math.min(MOST, Math.ceil((Number.isFinite(d) && d < MOST * LINK ? d : 13) / LINK)); });
    this.links = new InstancedMesh(new TorusGeometry(0.13, 0.034, 6, 12), iron, this.tall.reduce((a, b) => a + b, 0)); for (const m of [this.rings, this.links]) { m.castShadow = m.receiveShadow = true; }
    const g = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); g.colorNode = vec3(HOT.r, HOT.g, HOT.b).mul(this.heat); g.opacityNode = this.heat.min(1); this.glow = new Mesh(new TorusGeometry(0.42, 0.07, 8, 26), g); this.glow.visible = false; this.meshes = [this.rings, this.links, this.glow]; this.place(sim, 0);
    // All motion is horizontal, bounded by 0.6 * sin(0.2) metres.
    // Each pass (including shadows) tests these independently.
    for (const m of [this.rings, this.links]) { m.computeBoundingSphere(); m.boundingSphere!.radius += 0.13; }
  }
  private place(sim: Sim, dt: number) {
    let n = 0, changed = false; const W = sim.player.air.swing, at = sim.swing.at; sim.level.rings!.forEach((r, i) => {
      const on = W?.id === r.id, old = this.swing.get(r.id), s = old ?? { t: 0, k: 0, x: 0 }; if (this.was !== W?.id && (on || this.was === r.id)) { s.t = 0; s.k = 0.2; } s.t += dt; s.k *= Math.exp(-dt * 0.9); if (s.k < 1e-6) s.k = 0;
      const x = on || !s.k ? 0 : Math.sin(Math.sin(s.t * 3.1) * s.k) * 0.6, turn = i * 1.7;
      if (this.glow && (at?.id === r.id || on)) { this.glow.position.set(r.p.x + x, r.p.y, r.p.z); this.glow.quaternion.setFromAxisAngle(Y, turn); }
      if (old && s.x === x) { n += this.tall[i]!; return; }
      changed = true; s.x = x; this.swing.set(r.id, s);
      Q.setFromAxisAngle(Y, turn); M.compose(P.set(r.p.x + x, r.p.y, r.p.z), Q, S.set(1, 1, 1)); this.rings!.setMatrixAt(i, M);
      for (let j = 0; j < this.tall[i]!; j++) { Q.setFromAxisAngle(Y, turn + (j % 2) * Math.PI / 2 + 0.1 * j); const h = 0.42 + LINK * (j + 0.4); M.compose(P.set(r.p.x + x * (1 - j / this.tall[i]!), r.p.y + h, r.p.z), Q, S.set(0.72, 1.5, 0.9)); this.links!.setMatrixAt(n++, M); }
    }); this.was = W?.id ?? null; if (changed) this.rings!.instanceMatrix.needsUpdate = this.links!.instanceMatrix.needsUpdate = true;
  }
  update(sim: Sim, dt: number) { if (!this.rings || !this.glow) return; const on = !!sim.swing.at || !!sim.player.air.swing; this.heat.value += ((on ? 1 : 0) - this.heat.value) * (1 - Math.exp(-dt * (on ? 9 : 4))); this.glow.visible = this.heat.value > 0.02; this.place(sim, dt); }
}
