import { Color, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, RingGeometry, SphereGeometry, Vector3 } from 'three/webgpu';
import { color, float, positionLocal, smoothstep, time } from 'three/tsl';
import { mx_fractal_noise_float, mx_noise_float } from '../../noise.ts';
/** Dust, sparks and gouts of pitch: one instanced mesh, short lives. */
type V = { x: number; y: number; z: number };
const M = new Matrix4(), Q = new Quaternion(), S = new Vector3(), Pt = new Vector3();
export class Motes {
  mesh: InstancedMesh; private p: { p: Vector3; v: Vector3; t: number; life: number; r: number; g: number; drag: number }[] = []; private next = 0; private spent = 0; private n: number;
  constructor(n = 150) { this.n = n; const m = new MeshBasicNodeMaterial(); this.mesh = new InstancedMesh(new IcosahedronGeometry(1, 0), m, n); this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.frustumCulled = false; for (let i = 0; i < n; i++) { this.p.push({ p: new Vector3(), v: new Vector3(), t: 1, life: 1, r: 0, g: 0, drag: 0 }); this.mesh.setColorAt(i, new Color(0)); this.mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); } }
  puff(at: V, count: number, kind: 'dust' | 'spark' | 'pitch', spread: number, vy: number) { if ((this.spent += count) > 70) return; for (let i = 0; i < count; i++) { const k = this.next++ % this.n, o = this.p[k], a = Math.random() * 6.283, r = Math.random(); o.p.set(at.x + Math.cos(a) * r * 0.3, at.y + 0.06, at.z + Math.sin(a) * r * 0.3); o.v.set(Math.cos(a) * spread * (0.4 + r), vy * (0.35 + Math.random() * 0.8), Math.sin(a) * spread * (0.4 + r)); o.t = 0; o.life = kind === 'dust' ? 0.8 + r * 0.5 : kind === 'spark' ? 0.35 + r * 0.35 : 1 + r * 0.6; o.r = kind === 'dust' ? 0.02 + r * 0.035 : kind === 'spark' ? 0.014 + r * 0.012 : 0.05 + r * 0.12; o.g = kind === 'dust' ? 2 : kind === 'spark' ? 7 : 13; o.drag = kind === 'dust' ? 2.4 : 0.4; this.mesh.setColorAt(k, new Color(kind === 'dust' ? 0x120b08 : kind === 'spark' ? 0xff8a3a : 0x0a0505)); } if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
  /** A ring of embers where a blow will land. */
  ring(at: V, r: number) { for (let i = 0; i < 2; i++) { const a = Math.random() * 6.283; this.puff({ x: at.x + Math.cos(a) * r, y: at.y, z: at.z + Math.sin(a) * r }, 1, 'spark', 0.1, 1.2); } }
  update(dt: number) { this.spent = 0; this.p.forEach((o, i) => { if (o.t >= o.life) { if (o.r) { o.r = 0; this.mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); } return; } o.t += dt; o.v.y -= o.g * dt; o.v.multiplyScalar(Math.exp(-o.drag * dt)); o.p.addScaledVector(o.v, dt); const u = o.t / o.life, s = o.r * (1 - u) * (1 + u * 1.5); this.mesh.setMatrixAt(i, M.compose(Pt.copy(o.p), Q.set(u, 0.3, 0.2, 1).normalize(), S.setScalar(Math.max(0, s)))); }); this.mesh.instanceMatrix.needsUpdate = true; }
}
/** Where a blow will fall: a rim of its true reach, and a heat that fills it as the time runs out. Two draws. */
export class Marks {
  rim: InstancedMesh; fill: InstancedMesh; private n = 4;
  constructor() {
    const make = (inner: number, c: number, o: number) => { const g = new RingGeometry(inner, 1, 40, 1); g.rotateX(-Math.PI / 2); const m = new MeshBasicNodeMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), k = new InstancedMesh(g, m, this.n); k.frustumCulled = false; k.instanceMatrix.setUsage(DynamicDrawUsage); k.renderOrder = 2; return k; };
    this.rim = make(0.92, 0xff7a2a, 0.95); this.fill = make(0, 0xc8300a, 0.42); this.update([]);
  }
  update(at: { p: V; r: number; u: number }[]) {
    for (let i = 0; i < this.n; i++) { const o = at[i], put = (m: InstancedMesh, s: number, y: number) => m.setMatrixAt(i, o ? M.compose(Pt.set(o.p.x, o.p.y + y, o.p.z), Q.identity(), S.set(s, 1, s)) : M.makeScale(0, 0, 0)); put(this.rim, o?.r ?? 0, 0.05); put(this.fill, o ? o.r * Math.max(0.05, Math.min(1, o.u)) : 0, 0.04); }
    this.rim.visible = this.fill.visible = at.length > 0; this.rim.instanceMatrix.needsUpdate = this.fill.instanceMatrix.needsUpdate = true;
  }
  dispose() { for (const m of [this.rim, this.fill]) { m.geometry.dispose(); (m.material as MeshBasicNodeMaterial).dispose(); m.dispose(); } }
}
/** Proving ground only: the boiling pitch, black with a sullen red under the skin, and "the bubbles that the boiling raised" (21.20). Levels lay their own. */
export function boiling(y: number, cx: number, cz: number, w: number, d: number) {
  const m = new MeshStandardNodeMaterial(), p = positionLocal.xy, t = time.mul(0.08), swirl = mx_noise_float(p.mul(0.09).add(t)).mul(2.2), crust = mx_fractal_noise_float(p.mul(0.32).add(swirl).add(t.mul(0.6)), 3).abs(), crack = float(1).sub(smoothstep(0, 0.085, crust)), pool = smoothstep(0.1, 0.65, mx_noise_float(p.mul(0.05).sub(t)));
  m.colorNode = color(0x070404); m.roughnessNode = float(0.62).add(crust.mul(0.4)); m.emissiveNode = color(0xd42a08).mul(crack.pow(2).mul(pool.mul(0.8).add(0.12))).add(color(0x5a0c04).mul(pool).mul(0.16)); const sea = new Mesh(new PlaneGeometry(w, d), m); sea.rotation.x = -Math.PI / 2; sea.position.set(cx, y, cz);
  const bub = new InstancedMesh(new SphereGeometry(1, 9, 5, 0, 6.2832, 0, 1.45), new MeshStandardNodeMaterial({ color: 0x0b0605, roughness: 0.12, emissive: 0x3a0a03, emissiveIntensity: 0.6 }), 90); bub.frustumCulled = false; bub.instanceMatrix.setUsage(DynamicDrawUsage); const seed = Array.from({ length: 90 }, (_, i) => ({ a: Math.sin(i * 91.7) * 0.5 + 0.5, b: Math.sin(i * 47.3 + 2) * 0.5 + 0.5, r: 0.25 + (Math.sin(i * 13.1) * 0.5 + 0.5) * 0.8, f: 0.16 + (i % 7) * 0.05 }));
  return { sea, bub, update(time: number, at: V) { seed.forEach((o, i) => { const c = time * o.f + o.a * 7, u = c % 1, k = Math.floor(c), s = u < 0.85 ? Math.sin(u / 0.85 * Math.PI * 0.5) : 0, r = o.r * s, x = Math.sin(k * 3.7 + o.a * 60) * 26, z = Math.cos(k * 2.3 + o.b * 60) * 26; if (at.z + z < cz - d / 2 + 1) S.setScalar(0); else S.set(r, r * 0.6, r); bub.setMatrixAt(i, M.compose(Pt.set(at.x + x, y - 0.05, at.z + z), Q.identity(), S)); }); bub.instanceMatrix.needsUpdate = true; } };
}
