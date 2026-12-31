import { Box3, Sphere, BufferAttribute, type BufferGeometry, DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, OctahedronGeometry, PlaneGeometry, Quaternion, Vector3 } from 'three/webgpu';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Sim } from '../../sim/sim.ts';

const N = 640, LOOSE = 110, NEST = 16, HIDE = new Matrix4().makeScale(0, 0, 0), UP = new Vector3(0, 1, 0);
const paint = (g: BufferGeometry, of: (z: number) => [number, number, number]) => { const p = g.attributes.position!, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(of(p.getZ(i)), i * 3); g.setAttribute('color', new BufferAttribute(c, 3)); return g; };
/** One of them, a unit long, its head to -Z: banded, waisted, two smoked wings. */
const hornet = () => {
  const belly = new OctahedronGeometry(0.5, 2); belly.scale(0.42, 0.4, 0.62); belly.translate(0, -0.03, 0.22); const head = new OctahedronGeometry(0.5, 1); head.scale(0.4, 0.42, 0.44); head.translate(0, 0.03, -0.28);
  const wing = (s: number) => { const g = new PlaneGeometry(0.62, 0.26); g.rotateX(-Math.PI / 2); g.translate(0.36, 0, 0); g.rotateZ(0.45); g.rotateY(-0.5); if (s < 0) g.scale(-1, 1, 1); g.translate(0, 0.16, -0.12); return paint(g.toNonIndexed(), () => [0.26, 0.2, 0.13]); };
  return mergeGeometries([paint(belly.index ? belly.toNonIndexed() : belly, z => Math.sin(z * 34) > 0.1 ? [0.62, 0.22, 0.015] : [0.03, 0.02, 0.012]), paint(head.index ? head.toNonIndexed() : head, () => [0.2, 0.08, 0.02]), wing(1), wing(-1)])!;
};
/** The hornets of those who never lived: about their heads while they run, and loose once they fall. Every one of them flies for itself after the place where the swarm is. One draw call. */
export class Hornets {
  readonly mesh: InstancedMesh; private bounds = new Box3(); private reach: number; private s: Sim; private p: Vector3[] = []; private v: Vector3[] = []; private whose: string[] = []; private t = 0;
  constructor(s: Sim) { this.s = s; const m = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.55, side: DoubleSide }); /* Small things in the dark: they must still be seen. */ m.emissiveNode = vertexColor().mul(0.4); this.mesh = new InstancedMesh(hornet(), m, N); this.mesh.name = 'hornets'; this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.boundingSphere = new Sphere();
    this.mesh.geometry.computeBoundingSphere();
    const b = this.mesh.geometry.boundingSphere!;
    // Max scale below, plus room for matrix rounding. Include the off-centre wings.
    this.reach = (b.center.length() + b.radius) * 0.083;
    for (let i = 0; i < N; i++) { this.p.push(new Vector3()); this.v.push(new Vector3()); this.whose.push(''); this.mesh.setMatrixAt(i, HIDE); } }
  update(dt: number) {
    const B = this.s.breeds.stings, m = this.mesh; this.t += dt; const t = this.t; let i = 0; this.bounds.makeEmpty();
    const fly = (id: string, n: number, x: number, y: number, z: number, wide: number, quick: number) => {
      for (let k = 0; k < n && i < N; k++, i++) {
        const p = this.p[i]!, v = this.v[i]!, a = k * 2.399 + t * (3 + (k * 7 % 5) * 0.8) * (k & 1 ? 1 : -1), r = wide * (0.3 + 0.7 * ((k * 13 % 17) / 17)), h = Math.sin(t * (2.3 + k % 4) + k * 1.7) * wide * 0.7;
        G.set(x + Math.cos(a) * r, y + h, z + Math.sin(a) * r); if (this.whose[i] !== id) { this.whose[i] = id; p.copy(G); v.set(0, 0, 0); }
        // Each has its own mind for a moment, then remembers the others.
        const q = quick * (0.7 + (k * 5 % 7) / 10); v.addScaledVector(D.copy(G).sub(p), Math.min(1, dt * q * 4)); v.multiplyScalar(Math.exp(-dt * 3.2)); v.y += Math.sin(t * 31 + k * 2.1) * 5 * dt; v.x += Math.sin(t * 27 + k * 3.7) * 6 * dt; p.addScaledVector(v, dt * 4);
        D.copy(v).setY(v.y * 0.5); if (D.lengthSq() < 1e-6) D.set(0, 0, -1); M.lookAt(ZERO, D.normalize(), UP); Q.setFromRotationMatrix(M); S.setScalar(0.058 + (k % 5) * 0.006); S.x *= 0.75 + 0.25 * Math.sin(t * 160 + k); m.setMatrixAt(i, M.compose(p, Q, S)); this.bounds.expandByPoint(p);
      }
    };
    for (const e of this.s.enemies) if (e.spawn.breed === 'stung' && e.state !== 'dormant' && e.state !== 'dead' && B.of(e).nest) fly(e.id, NEST, e.p.x, e.p.y + 1.62, e.p.z, 0.42, 9);
    for (const w of B.all) fly(w.id, Math.round(LOOSE * Math.min(1, 0.25 + w.left / 5)), w.p.x, w.p.y + 0.1, w.p.z, 0.5, 6);
    m.count = i; m.visible = i > 0;
    if (!i) return;
    this.bounds.getBoundingSphere(m.boundingSphere!).radius += this.reach;
    m.instanceMatrix.needsUpdate = true;
  }
}
const G = new Vector3(), D = new Vector3(), S = new Vector3(), Q = new Quaternion(), M = new Matrix4(), ZERO = new Vector3();
