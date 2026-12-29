import { BufferAttribute, BufferGeometry, DoubleSide, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, MeshStandardNodeMaterial, OctahedronGeometry, Vector3, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mx_noise_float as noise } from '../../noise.ts';
import { cl, hash, V } from './body-rig.ts';
type N = any; const mx_noise_float = noise as unknown as (p: N) => N; const { abs, attribute, cross, float, Fn, mix, normalGeometry, normalLocal, positionGeometry, smoothstep, step, uniformArray, varying, vec3 } = TSL as unknown as Record<keyof typeof TSL, N>;

const LINKS = 9, SEG = 7, a = V(), b = V();
/** A bull's tail: a chain that hangs from his back and lashes. */
export class Tail {
  readonly mesh: Mesh; private at = Array.from({ length: LINKS }, () => new Vector4()); private p = Array.from({ length: LINKS }, () => V()); private o = Array.from({ length: LINKS }, () => V()); private fresh = true; readonly len = 3.3;
  constructor() {
    const P: number[] = [], I: number[] = [], R = 34; for (let i = 0; i <= R; i++) for (let k = 0; k <= SEG; k++) P.push(k / SEG * Math.PI * 2, i / R, 0); for (let i = 0; i < R; i++) for (let k = 0; k < SEG; k++) { const x = i * (SEG + 1) + k; I.push(x, x + 1, x + SEG + 1, x + 1, x + SEG + 2, x + SEG + 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(P.length).fill(0.577), 3)); g.setIndex(I); const m = new MeshStandardNodeMaterial({ side: DoubleSide }), L = uniformArray(this.at, 'vec4') as N, e = positionGeometry.x as N, t = positionGeometry.y as N, tuft = smoothstep(0.7, 0.8, t);
    m.positionNode = Fn(() => {
      const s = t.mul(LINKS - 1.001), i = s.floor().toInt(), f = s.fract(), A = L.element(i).xyz, B = L.element(i.add(1)).xyz, p0 = L.element(i.sub(1).max(0)).xyz, p3 = L.element(i.add(2).min(LINKS - 1)).xyz, f2 = f.mul(f), f3 = f2.mul(f), c = A.mul(2).add(B.sub(p0).mul(f)).add(p0.mul(2).sub(A.mul(5)).add(B.mul(4)).sub(p3).mul(f2)).add(A.mul(3).sub(p0).sub(B.mul(3)).add(p3).mul(f3)).mul(0.5).toVar(), d = B.sub(A).normalize(), x = cross(d, vec3(0.3, 0.1, 0.95)).normalize(), y = cross(d, x);
      const w = mix(mix(float(0.12), float(0.045), t), smoothstep(1.02, 0.82, t).mul(0.17).mul(TSL.sin(e.mul(3)).mul(0.35).add(1)), tuft), n = x.mul(TSL.cos(e)).add(y.mul(TSL.sin(e))); normalLocal.assign(n); return c.add(n.mul(w));
    })();
    const q = varying(vec3(TSL.cos(e).mul(3), t.mul(9), TSL.sin(e).mul(3))) as N, strands = (mx_noise_float(q.mul(vec3(4, 0.7, 4))) as N).mul(0.5).add(0.5); m.colorNode = mix(vec3(0.03, 0.019, 0.014), vec3(0.011, 0.007, 0.006), varying(tuft)).mul(strands.mul(1.3).add(0.3)); m.roughnessNode = float(0.5); m.maskNode = varying(t).lessThan(strands.mul(0.24).add(0.8));
    this.mesh = new Mesh(g, m); this.mesh.name = 'asterion-tail'; this.mesh.frustumCulled = false; this.mesh.castShadow = true;
  }
  reset() { this.fresh = true; }
  /** `root` and the way out of his back, in the fight's frame. `lash`: how angry it is. */
  update(root: Vector3, out: Vector3, time: number, dt: number, lash: number, floor: number) {
    const seg = this.len / (LINKS - 1); if (this.fresh) { this.fresh = false; for (let i = 0; i < LINKS; i++) { this.p[i].copy(root).addScaledVector(out, i * seg * 0.5); this.p[i].y -= i * seg * 0.6; this.o[i].copy(this.p[i]); } }
    const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n, sway = Math.sin(time * 2.3) * Math.sin(time * 0.71); for (let s = 0; s < n && h > 0; s++) {
      for (let i = 1; i < LINKS; i++) { const p = this.p[i], o = this.o[i]; a.copy(p).sub(o).multiplyScalar(Math.exp(-h * 2.2)); if (a.length() > 0.6) a.setLength(0.6); o.copy(p); p.add(a); p.y -= 9 * h * h; const k = Math.max(0, 1 - i / 3.2); p.addScaledVector(out, 60 * k * h * h); b.set(-out.z, 0, out.x); p.addScaledVector(b, h * h * (5.5 + sway * 4 + Math.sin(time * 7.3) * 16 * lash) * (i / LINKS)); }
      for (let it = 0; it < 4; it++) { this.p[0].copy(root); for (let i = 1; i < LINKS; i++) { const p = this.p[i]; a.subVectors(p, this.p[i - 1]); const l = a.length() || 1; a.multiplyScalar((l - seg) / l); if (i > 1) { this.p[i - 1].addScaledVector(a, 0.5); p.addScaledVector(a, -0.5); } else p.sub(a); if (p.y < floor + 0.08) p.y = floor + 0.08; } }
    } for (let i = 0; i < LINKS; i++) this.at[i].set(this.p[i].x, this.p[i].y, this.p[i].z, 0);
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardNodeMaterial).dispose(); }
}

const MOTES = 110;
/** What drips from him and is flung off him: blood, and the lather of his mouth. Stretched along its flight. */
export class Drops {
  readonly mesh: Mesh; private buf: InstancedInterleavedBuffer; private p = Array.from({ length: MOTES }, () => ({ p: V(), v: V(), t: 9, life: 0, s: 0, foam: 0 })); private next = 0; private n = 0;
  constructor() {
    const o = new OctahedronGeometry(1, 1), g = new InstancedBufferGeometry(); g.setAttribute('position', o.getAttribute('position')); g.setAttribute('normal', o.getAttribute('normal')); g.instanceCount = MOTES; this.buf = new InstancedInterleavedBuffer(new Float32Array(MOTES * 8), 8, 1); g.setAttribute('dAt', new InterleavedBufferAttribute(this.buf, 4, 0)); g.setAttribute('dWay', new InterleavedBufferAttribute(this.buf, 4, 4));
    const m = new MeshStandardNodeMaterial(), A = attribute('dAt', 'vec4') as N, W = attribute('dWay', 'vec4') as N, foam = varying(W.w) as N; m.positionNode = Fn(() => { const l = W.xyz.length().max(1e-4), d = W.xyz.div(l), x = cross(d, mix(vec3(0, 1, 0), vec3(1, 0, 0), step(0.95, abs(d.y)))).normalize(), y = cross(d, x), turn = (v: N): N => x.mul(v.x).add(y.mul(v.y)).add(d.mul(v.z)); normalLocal.assign(turn(normalGeometry)); return A.xyz.add(turn(positionGeometry.mul(vec3(1, 1, l.mul(0.75).add(1).min(9)))).mul(A.w)); })();
    m.colorNode = mix(vec3(0.05, 0.003, 0.003), vec3(0.55, 0.5, 0.42), foam); m.roughnessNode = float(0.13); m.metalnessNode = float(0); this.mesh = new Mesh(g, m); this.mesh.name = 'asterion-drops'; this.mesh.frustumCulled = false;
  }
  /** From one point, a few heavy and slow and many fine and fast: that is what makes a spray of it and not a handful of beads. */
  add(at: Vector3, v: Vector3, wild: number, size: number, foam = 0) {
    const q = this.p[this.next = (this.next + 1) % MOTES], k = ++this.n, z = hash(k + 0.3) * 2 - 1, o = hash(k) * 6.283, r = Math.sqrt(1 - z * z), fine = hash(k + 0.7), fast = 0.15 + 1.9 * hash(k + 0.5) ** 2; q.v.set(r * Math.cos(o), z * 0.8 + 0.25, r * Math.sin(o)).multiplyScalar(wild * 7 * fast).addScaledVector(v, 0.45 + 0.75 * hash(k + 0.2)); q.p.copy(at).addScaledVector(q.v, 0.03 * hash(k + 0.8)); q.t = 0; q.life = 1.6; q.s = size * (0.28 + 1.15 * fine ** 4); q.foam = foam;
  }
  update(dt: number, floor: (x: number, z: number) => number) { const B = this.buf.array as Float32Array; this.p.forEach((q, i) => { const o = i * 8; q.t += dt; if (q.t < q.life) { q.v.y -= 11 * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < floor(q.p.x, q.p.z)) q.t = 9; } const on = q.t < q.life; B[o] = q.p.x; B[o + 1] = q.p.y; B[o + 2] = q.p.z; B[o + 3] = on ? q.s * cl((q.life - q.t) * 4) : 0; B[o + 4] = q.v.x; B[o + 5] = q.v.y; B[o + 6] = q.v.z; B[o + 7] = q.foam; }); this.buf.needsUpdate = true; }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardNodeMaterial).dispose(); }
}

const PUFFS = 34;
/** Breath: it comes out between her boards in time with whatever is shut in there. */
export class Reek {
  readonly mesh: Mesh; private buf: InstancedInterleavedBuffer; private p = Array.from({ length: PUFFS }, () => ({ p: V(), v: V(), t: 9, life: 1, s: 0 })); private next = 0; private due = 0; private n = 0;
  constructor() {
    const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = PUFFS; this.buf = new InstancedInterleavedBuffer(new Float32Array(PUFFS * 8), 8, 1); g.setAttribute('rAt', new InterleavedBufferAttribute(this.buf, 4, 0)); g.setAttribute('rSay', new InterleavedBufferAttribute(this.buf, 4, 4));
    const m = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false }), A = attribute('rAt', 'vec4') as N, S = attribute('rSay', 'vec4') as N, say = varying(S) as N, u = varying(positionGeometry.xy) as N; m.positionNode = Fn(() => { const eye = (TSL.modelWorldMatrixInverse as N).mul(TSL.vec4(TSL.cameraPosition as N, 1)).xyz.sub(A.xyz).normalize(), x = cross(vec3(0, 1, 0), eye).normalize(), y = cross(eye, x); return A.xyz.add(x.mul(positionGeometry.x.mul(A.w))).add(y.mul(positionGeometry.y.mul(A.w))); })();
    const n = (mx_noise_float(vec3(u.x.mul(1.5), u.y.mul(1.5).sub(say.x.mul(1.2)), say.y.mul(40))) as N).mul(0.6).add((mx_noise_float(vec3(u.x.mul(4), u.y.mul(4).sub(say.x.mul(2)), say.y.mul(17))) as N).mul(0.3)).add(0.5); m.colorNode = vec3(0.34, 0.29, 0.26); m.roughnessNode = float(1); m.opacityNode = smoothstep(1, 0.1, u.length()).mul(smoothstep(0.3, 0.85, n)).mul(say.z); this.mesh = new Mesh(g, m); this.mesh.name = 'asterion-reek'; this.mesh.frustumCulled = false;
  }
  /** `from`: gives a seam; `hard`: how hard he breathes, 0 for not at all. */
  update(dt: number, breath: number, hard: number, from: (k: number, at: Vector3, out: Vector3) => void) {
    this.due += dt * hard * (breath > 0.1 ? 34 : 2); while (this.due > 1) { this.due--; const q = this.p[this.next = (this.next + 1) % PUFFS], k = ++this.n * 0.73; from(k, q.p, q.v); q.v.multiplyScalar(1.6 + 1.6 * hash(k)); q.t = 0; q.life = 1.1 + hash(k + 1); q.s = 0.22 + 0.25 * hash(k + 2); }
    const B = this.buf.array as Float32Array; let live = false; this.p.forEach((q, i) => { const o = i * 8, on = (q.t += dt) < q.life, u = q.t / q.life; if (on) { live = true; q.v.multiplyScalar(Math.exp(-dt * 2.2)); q.v.y += dt * 0.7; q.p.addScaledVector(q.v, dt); } B[o] = q.p.x; B[o + 1] = q.p.y; B[o + 2] = q.p.z; B[o + 3] = on ? q.s * (1 + u * 3.4) : 0; B[o + 4] = q.t; B[o + 5] = i / PUFFS; B[o + 6] = on ? Math.min(1, u * 8) * (1 - u) * 0.55 : 0; B[o + 7] = 0; }); this.buf.needsUpdate = true; return live;
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardNodeMaterial).dispose(); }
}
