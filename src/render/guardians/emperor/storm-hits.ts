import { ConeGeometry, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, type Mesh, MeshStandardNodeMaterial, Quaternion, Vector3, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { drawn, glaze, noise, ramp, strip } from '../../fx/env.ts';
type N = any; const { atan, Fn, instanceIndex, positionGeometry, sin, step, uniform, uniformArray, uv, varying, vec2, vec3, vec4 } = TSL as unknown as Record<keyof typeof TSL, N>;

/** Slabs of the lake, thrown up and come down again. One draw. */
export class Slabs {
  readonly mesh: InstancedMesh; private s = Array.from({ length: 44 }, () => ({ t: 9, p: new Vector3(), v: new Vector3(), ax: new Vector3(1, 0, 0), w: 0, a: 0, h: new Vector3(1, 1, 1), y: 0 })); private i = 0; private m = new Matrix4(); private q = new Quaternion(); private z = new Vector3(0, 0, 0);
  constructor() {
    const g = new IcosahedronGeometry(1, 0), m = new MeshStandardNodeMaterial({ color: 0x4d6675, roughness: 0.55, metalness: 0.05, flatShading: true }); m.name = 'emperor:slabs'; this.mesh = new InstancedMesh(g, m, this.s.length); this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.visible = false; this.mesh.name = 'emperor-slabs'; for (let i = 0; i < this.s.length; i++) this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
  }
  throw(x: number, y: number, z: number, n: number, r: number, speed: number, size: number, R: () => number) { for (let k = 0; k < n; k++) { const s = this.s[this.i = (this.i + 1) % this.s.length], t = R() * 6.283, c = Math.cos(t), e = Math.sin(t), v = speed * (0.45 + R() * 0.7), b = size * (0.12 + R() ** 2 * 0.4); s.t = 0; s.y = y; s.p.set(x + c * r * (0.6 + R() * 0.5), y, z + e * r * (0.6 + R() * 0.5)); s.v.set(c * v * 0.6, v, e * v * 0.6); s.ax.set(R() - 0.5, (R() - 0.5) * 0.4, R() - 0.5).normalize(); s.w = 2 + R() * 5; s.a = R() * 6; s.h.set(b * (0.8 + R() * 0.7), b * (0.18 + R() * 0.2), b * (0.7 + R() * 0.6)); } }
  update(dt: number, eye: { x: number; y: number; z: number }) { let any = false; for (let i = 0; i < this.s.length; i++) { const s = this.s[i]; if (s.t > 4) continue; any = true; s.t += dt; s.v.y -= 19 * dt; s.p.addScaledVector(s.v, dt); s.a += s.w * dt; if (s.p.y < s.y + s.h.y && s.v.y < 0) { s.p.y = s.y + s.h.y; s.v.y *= -0.18; s.v.x *= 0.5; s.v.z *= 0.5; s.w *= 0.3; } /* None of them comes to stand before the lens. */ const near = Math.hypot(s.p.x - eye.x, s.p.y - eye.y, s.p.z - eye.z), k = Math.min(1, (4 - s.t) / 0.8, Math.max(0, (near - 4.5) / 4)); this.m.compose(s.p, this.q.setFromAxisAngle(s.ax, s.a), s.t > 4 ? this.z : this.z.copy(s.h).multiplyScalar(Math.max(0, k))); this.z.set(s.h.x, s.h.y, s.h.z).multiplyScalar(Math.max(0, k)); this.mesh.setMatrixAt(i, this.m); } this.mesh.visible = any; if (any) this.mesh.instanceMatrix.needsUpdate = true; }
}
/** Ice that shuts round a man, blade by blade, to the chest. One draw, and gone when he breaks it. */
export class Cage {
  readonly mesh: InstancedMesh; private m = new Matrix4(); private q = new Quaternion(); private p = new Vector3(); private s = new Vector3(); private up = new Vector3(0, 1, 0); private d = new Vector3();
  constructor() { const m = new MeshStandardNodeMaterial({ color: 0x7fa6b8, roughness: 0.3, metalness: 0.05, flatShading: true, emissive: 0x0c2a36 }); m.name = 'emperor:cage'; this.mesh = new InstancedMesh(new ConeGeometry(1, 1, 5, 1).translate(0, 0.5, 0), m, 22); this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'emperor-cage'; }
  /** `k`: 0 open to 1 shut. */
  update(k: number, x: number, y: number, z: number) {
    if (!(this.mesh.visible = k > 0.01)) return;
    for (let i = 0; i < 22; i++) { const h = (i * 0.618034) % 1, t = i / 22 * 6.283 + h * 0.5, r = 0.46 + ((i * 0.754878) % 1) * 0.34, g = Math.min(1, Math.max(0, k * 1.5 - h * 0.5)), up = (0.55 + ((i * 0.56984) % 1) * 0.85) * g; this.d.set(-Math.cos(t) * (0.25 + h * 0.35), 1, -Math.sin(t) * (0.25 + h * 0.35)).normalize(); this.q.setFromUnitVectors(this.up, this.d); const w = (0.11 + h * 0.12) * Math.min(1, g * 2); this.m.compose(this.p.set(x + Math.cos(t) * r, y - 0.1, z + Math.sin(t) * r), this.q, this.s.set(w, Math.max(0.001, up), w)); this.mesh.setMatrixAt(i, this.m); }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
/** A blow goes through the ice as light: a ring that runs out under the surface, and the flaws in it catching as it passes. */
export class Ripples {
  readonly mesh: Mesh; private at = Array.from({ length: 6 }, () => new Vector4(0, 0, 9, 0)); private i = 0; private eye = uniform(new Vector3()) as N; private hue = uniform(new Vector3(0.5, 0.8, 1)) as N;
  constructor() {
    const g = strip(), m = glaze(), L = uniformArray(this.at as never, 'vec4') as N, q = L.element(instanceIndex), vq = varying(q), p = varying(vec3(0)); g.instanceCount = 6; m.name = 'emperor:ripples'; m.polygonOffset = true; m.polygonOffsetFactor = -8; m.polygonOffsetUnits = -8;
    m.positionNode = Fn(() => { const k = step(q.z, 1.6).mul(110), w = vec3(q.x.add(positionGeometry.x.mul(k)), 0.09, q.y.add(positionGeometry.y.mul(k))); p.assign(w); return w; })();
    m.colorNode = Fn(() => {
      const v = p.sub(this.eye), into = v.xz.div(v.y.abs().max(0.6)).mul(0.9).clamp(-3, 3), t = vq.z, o = p.xz.sub(vq.xy), n = noise().sample(p.xz.mul(0.031)).toVar(), r = o.length().add(n.r.sub(0.5).mul(5)).toVar(), r2 = o.add(into).length().add(n.g.sub(0.5).mul(6)), reach = t.mul(42), ring = ramp(2.2, 0, r.sub(reach).abs()).add(ramp(5, 0, r2.sub(reach.mul(0.86)).abs()).mul(0.45)), trail = ramp(reach, reach.sub(16), r).mul(ramp(reach.sub(30), reach.sub(8), r));
      const vein = noise().sample(p.xz.add(into.mul(0.8)).mul(0.047)).b, ray = noise().sample(vec2(atan(o.y, o.x).mul(1.3), r.mul(0.006).add(vq.x))).b, flaw = ramp(0.68, 0.95, vein).add(ramp(0.72, 0.95, ray)), fade = ramp(1.5, 0.15, t).mul(ramp(52, 30, r)); void uv; void sin; return vec4(this.hue.mul(ring.mul(0.5).add(trail.mul(flaw).mul(0.9))).mul(fade).mul(vq.w), 0);
    })(); this.mesh = drawn(g, m, 9); this.mesh.name = 'emperor-ripples';
  }
  add(x: number, z: number, k: number) { this.at[this.i = (this.i + 1) % 6].set(x, z, 0, k); }
  update(dt: number, eye: { x: number; y: number; z: number }, warm: boolean) { let any = false; for (const a of this.at) if (a.z < 1.6) { a.z += dt; any = true; } this.mesh.visible = any; (this.eye.value as Vector3).set(eye.x, eye.y, eye.z); (this.hue.value as Vector3).set(warm ? 1 : 0.5, warm ? 0.5 : 0.8, warm ? 0.18 : 1); }
}
