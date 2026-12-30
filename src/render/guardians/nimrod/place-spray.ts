import { DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Sphere, Vector3 } from 'three/webgpu';
import { rng } from '../../../sim/math.ts';
import { burnt, CORE, Mason, now, put, T, turn } from './place-stuff.ts';
import { mx_noise_float } from '../../noise.ts';
const { attribute, color, cos, float, Fn, max, mix, modelViewMatrix, normalize, positionGeometry, sin, smoothstep, uv, varyingProperty, vec2, vec3, vec4 } = T;
export interface Burst { n: number; /** Metres a second, upward and outward. */ up: number; out: number; size: number; hot?: number; /** Radius they start in. */ r?: number; /** A way they are all thrown. */ x?: number; y?: number; z?: number }
const BITS = 2600, DUST = 260;
/** Broken brick and dust. A burst writes a few numbers once; after that the graphics card flies every piece from its hour of birth. */
export class Spray {
  root = new Group(); private a: Float32Array; private b: Float32Array; private da: Float32Array; private db: Float32Array; private at = 0; private dat = 0; private A: InstancedBufferAttribute; private B: InstancedBufferAttribute; private C: InstancedBufferAttribute; private D: InstancedBufferAttribute; private r = rng(99); private last = -99; private bits: Mesh; private dust: Mesh; private t = 0;
  constructor() {
    const M = new Mason(61); M.lump(-0.95, 0.95, -0.42, 0.42, -0.6, 0.6, CORE, 0.7, 1); M.end(0.5); const g = M.geometry({ iA: { size: 4, data: new Array(BITS * 4).fill(-99) }, iB: { size: 4, data: new Array(BITS * 4).fill(0) } });
    this.A = g.getAttribute('iA') as InstancedBufferAttribute; this.B = g.getAttribute('iB') as InstancedBufferAttribute; this.a = this.A.array as Float32Array; this.b = this.B.array as Float32Array; this.A.setUsage(DynamicDrawUsage); this.B.setUsage(DynamicDrawUsage);
    const mat = burnt(() => { // iA: place, birth. iB: speed, size with heat behind the point.
      const A = attribute('iA', 'vec4'), B = attribute('iB', 'vec4'), s = B.w.floor().div(100), hot = B.w.fract(), t = max(0, now.sub(A.w)).toVar(), sd = sin(A.x.mul(37).add(A.z.mul(91)).add(B.x.mul(53))).mul(0.5).add(0.5), ax = normalize(vec3(sd.sub(0.5), sin(sd.mul(40)), cos(sd.mul(71)))), life = smoothstep(4.2, 3.2, t);
      const c = A.xyz.add(B.xyz.mul(t)).sub(vec3(0, t.mul(t).mul(8.5), 0)), R = (v: ReturnType<typeof vec3>) => turn(v, ax, t.mul(sd.mul(9).add(2))); return { pos: c.add(R(attribute('position', 'vec3').mul(s).mul(sd.mul(1.2).add(0.4)).mul(life))), X: R(vec3(1, 0, 0)), Y: R(vec3(0, 1, 0)), P: attribute('position', 'vec3').mul(s), seed: sd, heat: hot.mul(1.25).mul(smoothstep(2.2, 0, t)) };
    }, { name: 'bits', thin: true }); this.bits = put(g, mat, false); this.root.add(this.bits);
    const q = new InstancedBufferGeometry(), pl = new PlaneGeometry(2, 2); q.setIndex(pl.getIndex()); q.setAttribute('position', pl.getAttribute('position')); q.setAttribute('uv', pl.getAttribute('uv')); q.setAttribute('normal', pl.getAttribute('normal')); q.setAttribute('iA', this.C = new InstancedBufferAttribute(this.da = new Float32Array(DUST * 4).fill(-99), 4)); q.setAttribute('iB', this.D = new InstancedBufferAttribute(this.db = new Float32Array(DUST * 4), 4)); q.instanceCount = DUST; q.boundingSphere = new Sphere(new Vector3(), 400);
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), age = varyingProperty('float', 'vAge'), sd = varyingProperty('float', 'vSd');
    m.vertexNode = Fn(() => { const A = attribute('iA', 'vec4'), B = attribute('iB', 'vec4'), t = max(0, now.sub(A.w)).toVar(); age.assign(t.div(3.4)); sd.assign(A.x.add(A.z.mul(3)).add(B.x)); const grow = float(1).sub(t.mul(-1.6).exp()), a = sd.add(t.mul(0.12)), p = positionGeometry.xy, r = vec2(p.x.mul(cos(a)).sub(p.y.mul(sin(a))), p.x.mul(sin(a)).add(p.y.mul(cos(a)))), v = modelViewMatrix.mul(vec4(A.xyz.add(B.xyz.mul(grow.mul(1.3))).add(vec3(0, t.mul(0.35), 0)), 1)).toVar(); v.xy.addAssign(r.mul(B.w).mul(grow.mul(0.9).add(0.25)).mul(smoothstep(3.4, 3.3, t))); return T.cameraProjectionMatrix.mul(v); })();
    const w = uv().sub(0.5).mul(2), d = w.length(), f = mx_noise_float(vec3(w.mul(1.7).add(sd), age.mul(1.4))).mul(0.5).add(mx_noise_float(vec3(w.mul(4.3).sub(sd), age.mul(2))).mul(0.25)).add(0.5); m.colorNode = mix(color(0x2c2422), color(0x6d655f), smoothstep(-0.7, 0.8, w.y.add(f.sub(0.5)))).mul(0.42); m.opacityNode = smoothstep(1, 0.15, d.add(f.sub(0.5).mul(0.9))).mul(f).mul(smoothstep(1, 0.25, age)).mul(smoothstep(0, 0.03, age)).mul(0.5);
    this.dust = new Mesh(q, m); this.dust.frustumCulled = false; this.dust.renderOrder = 5; this.root.add(this.dust);
  }
  burst(x: number, y: number, z: number, o: Burst) {
    const { a, b, r } = this; for (let i = 0; i < o.n; i++) { const k = this.at * 4, th = r() * 6.283, R = Math.sqrt(r()) * (o.r ?? 0.5), v = 0.35 + r(); a[k] = x + Math.sin(th) * R; a[k + 1] = y; a[k + 2] = z + Math.cos(th) * R; a[k + 3] = this.t; b[k] = (o.x ?? 0) * v + Math.sin(th) * o.out * v; b[k + 1] = (o.y ?? 0) * v + o.up * (0.2 + r()); b[k + 2] = (o.z ?? 0) * v + Math.cos(th) * o.out * v; b[k + 3] = Math.round(o.size * (0.5 + r()) * 100) + Math.min(0.95, (o.hot ?? 0) * (0.4 + r() * 0.7)); this.at = (this.at + 1) % BITS; } this.A.needsUpdate = this.B.needsUpdate = true; this.last = this.t;
  }
  puff(x: number, y: number, z: number, n: number, r0: number, size: number, vx = 0, vy = 1.2, vz = 0) {
    const { da, db, r } = this; for (let i = 0; i < n; i++) { const k = this.dat * 4, th = r() * 6.283, s = Math.sin(th), c = Math.cos(th); da[k] = x + s * r0 * r(); da[k + 1] = y + r() * 0.8; da[k + 2] = z + c * r0 * r(); da[k + 3] = this.t; db[k] = vx + s * r0 * 1.3; db[k + 1] = vy * (0.4 + r()); db[k + 2] = vz + c * r0 * 1.3; db[k + 3] = size * (0.6 + r() * 0.7); this.dat = (this.dat + 1) % DUST; } this.C.needsUpdate = this.D.needsUpdate = true; this.last = this.t;
  }
  roll() { return this.r(); }
  update(t: number) { this.t = t; this.root.visible = t - this.last < 4.3; }
}
