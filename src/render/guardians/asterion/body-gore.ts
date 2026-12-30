import { BufferAttribute, DoubleSide, InstancedBufferGeometry, Mesh, MeshStandardNodeMaterial, Vector3, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mx_noise_float as noise } from '../../noise.ts';
import { cl, hash, V } from './body-rig.ts';
import { fleeting } from '../../post/past.ts';
type N = any; const { attribute, cross, float, Fn, instanceIndex, mix, normalLocal, positionGeometry, smoothstep, uniformArray, varying, vec3 } = TSL as unknown as Record<keyof typeof TSL, N>, mx = noise as unknown as (p: N) => N;

const MANY = 60, K = 9, a = V(), b = V(), c = V();
interface Strip { p: Vector3[]; v: Vector3[]; t: number; life: number; wide: number; seed: number; rest: number; /** Skin and slime between two things that are moving apart, until it is stretched too far. */ tied: { from: (o: Vector3) => Vector3; to: (o: Vector3) => Vector3; snap: number } | null; on: boolean }
/** Blood as it leaves a beast that whips round: a sheet, drawn out to ribbons, then to threads, then gone. And the caul he is born in. */
export class Ribbons {
  readonly mesh: Mesh; private strips: Strip[] = Array.from({ length: MANY }, () => ({ p: Array.from({ length: K }, () => V()), v: Array.from({ length: K }, () => V()), t: 9, life: 1, wide: 0, seed: 0, rest: 1, tied: null, on: false })); private at = Array.from({ length: MANY * K }, () => new Vector4()); private say = Array.from({ length: MANY }, () => new Vector4()); private next = 0; private n = 0; /** Breadth of what is flung. In a staged shot the lens is within three metres, and there blood has to be thread and drops, not sheets. */ fine = 1;
  constructor() {
    const g = new InstancedBufferGeometry(), P: number[] = [], I: number[] = [], R = 26, C = 4; for (let i = 0; i <= R; i++) for (let k = 0; k <= C; k++) P.push(i / R, k / C * 2 - 1, 0); for (let i = 0; i < R; i++) for (let k = 0; k < C; k++) { const x = i * (C + 1) + k; I.push(x, x + 1, x + C + 1, x + 1, x + C + 2, x + C + 1); } g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(P.length).fill(0.577), 3)); g.setIndex(I); g.instanceCount = 1;
    const m = fleeting(new MeshStandardNodeMaterial({ side: DoubleSide })), L = uniformArray(this.at, 'vec4') as N, S = uniformArray(this.say, 'vec4') as N, row = instanceIndex.toInt() as N, t = positionGeometry.x as N, y = positionGeometry.y as N, info = S.element(row), told = varying(info) as N, T = varying(t) as N, Y = varying(y) as N;
    m.positionNode = Fn(() => {
      const s = t.mul(K - 1.001), i = s.floor().toInt(), f = s.fract(), j = row.mul(K), A = L.element(j.add(i)), B = L.element(j.add(i).add(1)), p0 = L.element(j.add(i.sub(1).max(0))).xyz, p3 = L.element(j.add(i.add(2).min(K - 1))).xyz, f2 = f.mul(f), f3 = f2.mul(f), q = A.xyz.mul(2).add(B.xyz.sub(p0).mul(f)).add(p0.mul(2).sub(A.xyz.mul(5)).add(B.xyz.mul(4)).sub(p3).mul(f2)).add(A.xyz.mul(3).sub(p0).sub(B.xyz.mul(3)).add(p3).mul(f3)).mul(0.5).toVar();
      const d = B.xyz.sub(A.xyz).add(vec3(0, 1e-4, 0)).normalize(), eye = (TSL.modelWorldMatrixInverse as N).mul(TSL.vec4(TSL.cameraPosition as N, 1)).xyz.sub(q).normalize(), x = cross(d, eye).add(vec3(1e-4, 0, 0)).normalize(), up = cross(x, d), bead = smoothstep(-0.35, 0.5, TSL.sin(t.mul(info.y.mul(9).add(34)).add(mx(vec3(t.mul(9), info.y.mul(13), 2)).mul(3.5))) as N), wide = mix(A.w, B.w, f).mul(mix(float(1), bead.mul(1.25), smoothstep(0.12, 0.42, info.z).mul(info.y.lessThan(9).select(1, 0)))), lump = mx(vec3(t.mul(7), info.y.mul(31), y.mul(0.8))).mul(0.45), n = up.mul(float(1).sub(y.mul(y)).max(0.03).sqrt()).add(x.mul(y)).add(d.mul(lump)).normalize(); normalLocal.assign(n); return q.add(x.mul(y.add(lump.mul(0.8))).mul(wide)).add(up.mul(lump.mul(wide).mul(0.8)));
    })();
    // It opens in holes that grow long the way it is pulled; what is left between them is thread.
    const old = told.x, thin = told.z, h = mx(vec3(T.mul(told.w.mul(1.1)), Y.mul(2.6), told.y.mul(57))).mul(0.62).add(mx(vec3(T.mul(told.w.mul(3.4)), Y.mul(6.5), told.y.mul(23))).mul(0.38)), rag = float(1).sub(Y.abs()).add(h.mul(0.7)); const whole = smoothstep(0.35, 0.05, thin); /* A strip drawn thin stays whole, or its holes would cut it into dashes. */ m.maskNode = h.greaterThan(mix(float(-1.5), float(0.12), old.mul(0.8).mul(whole))).and(rag.greaterThan(mix(float(0.12), float(0.42), old.mul(whole))));
    const caul = smoothstep(9.5, 10.5, told.y) as N; m.colorNode = mix(mix(vec3(0.085, 0.003, 0.003), vec3(0.03, 0.0015, 0.002), smoothstep(-0.2, 0.4, h)), mix(vec3(0.115, 0.012, 0.011), vec3(0.3, 0.15, 0.115), smoothstep(0, 0.4, h)), caul); m.roughnessNode = float(0.16); m.metalnessNode = float(0); void attribute;
    this.mesh = new Mesh(g, m); this.mesh.name = 'asterion-ribbons'; this.mesh.frustumCulled = false;
  }
  private take() { const s = this.strips[this.next = (this.next + 1) % MANY]; s.t = 0; s.on = true; s.tied = null; s.seed = hash(++this.n * 1.7); return s; }
  /** Thrown from a place with a way of its own. `spread`: how far apart its two ends are driven, metres a second. */
  fling(at: Vector3, v: Vector3, spread: number, wide: number, life = 0.65) { const s = this.take(), k = s.seed; a.set(hash(k + 1) - 0.5, hash(k + 2) * 0.7 - 0.15, hash(k + 3) - 0.5).normalize(); b.set(hash(k + 4) - 0.5, hash(k + 5) - 0.5, hash(k + 6) - 0.5); s.life = life * (0.7 + 0.6 * hash(k + 7)); s.wide = wide * (0.5 + hash(k + 8)) * this.fine; s.rest = 0.4; for (let i = 0; i < K; i++) { const u = i / (K - 1), q = Math.sin(u * 5 + k * 9) * spread * 0.3, w = Math.cos(u * 8.3 + k * 23) * spread * 0.22; s.p[i].copy(at).addScaledVector(a, u * 0.12); s.v[i].copy(v).multiplyScalar(0.55 + 0.6 * u).addScaledVector(a, spread * u).addScaledVector(b, q); s.v[i].y += w; s.v[i].x += w * (hash(k + 11) - 0.5); } }
  tie(from: (o: Vector3) => Vector3, to: (o: Vector3) => Vector3, wide: number, snap: number) { const s = this.take(); s.seed = 10.6 + s.seed * 0.8; s.wide = wide; s.life = 9; from(a); to(b); s.rest = Math.max(0.5, a.distanceTo(b)); s.tied = { from, to, snap: s.rest + snap }; for (let i = 0; i < K; i++) { s.p[i].lerpVectors(a, b, i / (K - 1)); s.v[i].set(0, 0, 0); } }
  clear() { for (const s of this.strips) s.on = false; }
  update(dt: number, floor: (x: number, z: number) => number) {
    let row = 0; for (const s of this.strips) {
      if (!s.on) continue; s.t += dt; if (s.t > s.life) { s.on = false; continue; } let long = 0; const T = s.tied;
      if (T) { T.from(a); T.to(b); long = a.distanceTo(b); const sag = Math.max(0, s.rest * 1.1 - long) * 0.4 + 0.12 * long; for (let i = 0; i < K; i++) { const u = i / (K - 1); c.copy(s.p[i]); s.p[i].lerpVectors(a, b, u).y -= Math.sin(u * Math.PI) * sag; if (dt > 0) s.v[i].subVectors(s.p[i], c).divideScalar(dt).clampLength(0, 9); } if (long > T.snap || s.t > 2.3) { s.tied = null; s.t = 0; s.life = 0.55; for (let i = 0; i < K; i++) { const u = i / (K - 1) - 0.5; s.v[i].multiplyScalar(0.5).addScaledVector(c.subVectors(b, a).normalize(), Math.sign(u) * 7 * (1 - Math.abs(u))); } } }
      else for (let i = 0; i < K; i++) { const p = s.p[i], v = s.v[i]; v.y -= 12 * dt; v.multiplyScalar(Math.exp(-dt * 0.7)); p.addScaledVector(v, dt); const f = floor(p.x, p.z) + 0.03; if (p.y < f) { p.y = f; v.set(v.x * 0.2, 0, v.z * 0.2); } }
      if (!T) for (let i = 1; i < K; i++) long += s.p[i].distanceTo(s.p[i - 1]); const thin = cl(Math.sqrt(s.rest / Math.max(s.rest, long)), 0.2, 1), old = s.tied ? 0 : cl(s.t / s.life), caul = s.seed > 9; if (!T) s.t += dt * 3 * (1 - thin); // A thread does not hang about.
     
      for (let i = 0; i < K; i++) { const u = i / (K - 1), end = caul ? 0.35 + 0.65 * Math.abs(u * 2 - 1) ** 1.5 + 0.1 : Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.09)) ** 0.7, q = s.p[i]; this.at[row * K + i].set(q.x, q.y, q.z, s.wide * end * thin * (caul ? 1 : Math.min(1, 0.4 + s.t * 5)) * (1 - old) ** 0.8); }
      this.say[row].set(old, s.seed, 1 - thin, 2 + Math.min(9, long * 2.2)); row++;
    }
    const g = this.mesh.geometry as InstancedBufferGeometry; g.instanceCount = Math.max(1, row); if (!row) for (let i = 0; i < K; i++) this.at[i].set(0, -90, 0, 0);
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardNodeMaterial).dispose(); }
}
