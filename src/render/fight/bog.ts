/** A patch of ground gone to mud: it opens where a body is driven in, heaves with every blow, and closes over what it has taken. One disc, one draw, hidden while there is none. */
import { CircleGeometry, Mesh, MeshPhysicalNodeMaterial, Vector4 } from 'three/webgpu';
import { float, mix, normalize, positionLocal, smoothstep, transformNormalToView, uniform, vec2, vec3 } from 'three/tsl';
import type { V3 } from '../../sim/types.ts';
import { speck } from '../body/speck.ts';

const SPAN = 2.4, OPEN = 5, SHUT = 3;
export class Bog {
  mesh: Mesh; private size = uniform(0); private now = uniform(0); /** Where, on the disc, it was last struck, when, and how hard. */ private blow = uniform(new Vector4(0, 0, -9, 0)); private want = 0; private left = 0;
  constructor() {
    const m = new MeshPhysicalNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), p = positionLocal.xy, t = this.now;
    const at = (q: typeof p) => speck(vec3(q.mul(2.1), t.mul(0.12))), slow = at(p).toVar(), fine = speck(vec3(p.mul(7.3), t.mul(0.2).add(3))).toVar();
    const off = p.sub(this.blow.xy), d = off.length().max(0.001).toVar(), age = t.sub(this.blow.z).toVar(), ring = d.mul(17).sub(age.mul(15)).cos().mul(d.sub(age.mul(0.95)).abs().mul(-3.4).exp()).mul(age.mul(-1.5).exp()).mul(this.blow.w);
    const slope = vec2(slow.y, slow.z).mul(0.2).add(vec2(fine.x, fine.w).mul(0.3)).add(off.div(d).mul(ring).mul(0.75)), edge = p.length().add(slow.x.mul(0.2)).add(fine.y.mul(0.05)).toVar();
    const deep = smoothstep(this.size, this.size.sub(0.4), edge).toVar(); m.opacityNode = smoothstep(this.size, this.size.sub(0.16), edge).mul(0.98);
    m.colorNode = mix(vec3(0.052, 0.036, 0.022), vec3(0.018, 0.013, 0.009), deep).mul(fine.z.mul(0.35).add(1)); m.roughnessNode = mix(float(0.85), float(0.42), deep.mul(slow.w.mul(0.35).add(0.7)).clamp(0, 1)); m.metalnessNode = float(0); m.envMapIntensity = 0.25; m.specularIntensity = 0.45;
    // The disc is made facing +Z and laid on its back: its x, y are the world's x, -z.
    m.normalNode = transformNormalToView(normalize(vec3(slope, 1))); this.mesh = new Mesh(new CircleGeometry(SPAN, 40), m); this.mesh.rotation.x = -Math.PI / 2; this.mesh.renderOrder = 3; this.mesh.receiveShadow = true; this.mesh.visible = false; this.mesh.frustumCulled = false;
  }
  /** A body goes in at `p`, on ground of height `y`. A second blow near the first widens the same patch. */
  strike(p: V3, y: number, k: number) {
    const M = this.mesh.position; if (this.left <= 0 || Math.hypot(p.x - M.x, p.z - M.z) > 1.4) { M.set(p.x, y + 0.012, p.z); this.size.value = 0; this.want = 0; }
    this.want = Math.min(1.75, Math.max(this.want, 1.0) + k * 0.25); this.left = OPEN + SHUT; this.blow.value.set(p.x - M.x, -(p.z - M.z), this.now.value, k);
  }
  update(dt: number) { this.now.value += dt; if (this.left <= 0) { this.mesh.visible = false; return; } this.left -= dt; const want = this.left > SHUT ? this.want : -0.3; this.size.value += (want - this.size.value) * (1 - Math.exp(-dt * (want > 0 ? 7 : 1))); this.mesh.visible = true; }
}
