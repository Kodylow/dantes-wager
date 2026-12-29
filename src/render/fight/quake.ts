import { BufferAttribute, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, MeshStandardNodeMaterial, type Mesh } from 'three/webgpu';
import { attribute, exp, float, Fn, mix, normalize, positionGeometry, positionWorld, step, transformNormalToView, varying, vec3 } from 'three/tsl';
import { rng } from '../../sim/math.ts';
import type { V3 } from '../../sim/types.ts';
import { drawn, Env, noise, ramp } from '../fx/env.ts';

const CAP = 96, W = 12;
/** The floor breaks: slabs are thrown up out of it in rings running outward, stand a moment, and go back. Real stone, one draw. */
export class Quake {
  mesh: Mesh; private env: Env; private data = new Float32Array(CAP * W); private buf = new InstancedInterleavedBuffer(this.data, W, 1); private i = 0; private until = 0; private rand = rng(771);
  constructor(env: Env, tone: readonly [number, number, number]) {
    this.env = env; this.buf.setUsage(DynamicDrawUsage); for (let i = 0; i < CAP; i++) this.data[i * W + 3] = -1e4; const g = slab(); g.instanceCount = CAP; ['qAt', 'qLean', 'qForm'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(this.buf, 4, i * 4)));
    const m = new MeshStandardNodeMaterial({ metalness: 0 }), at = attribute<'vec4'>('qAt', 'vec4'), lean = attribute<'vec4'>('qLean', 'vec4'), form = attribute<'vec4'>('qForm', 'vec4'), n = varying(vec3(0)), up = varying(float(0)), age = env.clock.sub(at.w);
    m.positionNode = Fn(() => {
      // Thrown up in a tenth of a second, a little too far; it settles, stands, and sinks.
      const t = age.max(0).toVar(), rise = ramp(0, 0.085, t).mul(exp(t.mul(-9)).mul(t.mul(34).sin()).mul(0.28).add(1)).mul(ramp(form.w, form.w.sub(0.7), t)).toVar(), c = form.z.cos(), s = form.z.sin(), q = positionGeometry.mul(vec3(form.x, form.y, form.x.mul(0.62))).toVar(), axis = normalize(lean.xyz).toVar();
      const turned = vec3(q.x.mul(c).add(q.z.mul(s)), q.y, q.z.mul(c).sub(q.x.mul(s))).toVar(), right = normalize(axis.cross(vec3(0.0001, 0, 1))).toVar(), ahead = right.cross(axis), nn = attribute<'vec3'>('normal', 'vec3'), nt = vec3(nn.x.mul(c).add(nn.z.mul(s)), nn.y, nn.z.mul(c).sub(nn.x.mul(s))); n.assign(right.mul(nt.x).add(axis.mul(nt.y)).add(ahead.mul(nt.z))); up.assign(positionGeometry.y);
      return at.xyz.add(right.mul(turned.x).add(axis.mul(turned.y.sub(form.y.mul(rise.oneMinus())))).add(ahead.mul(turned.z))).add(vec3(0, -0.04, 0)).mul(step(0, age).mul(step(age, form.w)));
    })();
    const grit = noise().sample(positionWorld.xz.add(positionWorld.yy).mul(0.31)).toVar(); m.normalNode = transformNormalToView(normalize(n.add(vec3(grit.r, grit.g, grit.b).sub(0.5).mul(0.5)))); m.colorNode = mix(vec3(tone[0], tone[1], tone[2]).mul(0.07), vec3(tone[0], tone[1], tone[2]).mul(0.26), grit.g.mul(0.8).add(up.mul(0.3))); m.roughnessNode = float(0.86); this.mesh = drawn(g, m, 0); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.visible = false;
  }
  /** `ok`: whether the floor there is whole. */
  hit(p: V3, r: number, floor: (x: number, z: number) => number | null) {
    const R = this.rand, now = this.env.clock.value; for (const [k, n, tall] of [[0.36, 7, 0.3], [0.62, 12, 0.55], [0.95, 18, 0.42]] as const) for (let j = 0; j < n; j++) {
      const a = (j + R() * 0.8) / n * 6.283 + k * 5, d = r * k * (0.88 + R() * 0.26), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, y = floor(x, z); if (y === null) continue; const i = this.i * W, o = 0.6 + R() * 1.1; this.i = (this.i + 1) % CAP;
      this.data.set([x, y, z, now + d / 26, Math.cos(a) * o, 1, Math.sin(a) * o, 0, 0.4 + R() * R() * 0.8, tall * (0.45 + R() * 0.9), R() * 6.283, 1.5 + R() * 0.9], i);
    } this.buf.needsUpdate = true; this.until = now + 3;
  }
  update() { this.mesh.visible = this.env.clock.value < this.until; }
}
/** A broken slab, one unit across and one high, with faces and not curves. */
function slab() {
  const h = (i: number) => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s); }, P: number[][] = [], N = 6; for (let j = 0; j < 2; j++) for (let i = 0; i < N; i++) { const a = i / N * 6.283 + h(i) * 0.5, r = (j ? 0.62 : 1) * (0.42 + 0.16 * h(i + j * 9 + 3)); P.push([Math.cos(a) * r, j ? 0.72 + 0.4 * h(i + 20) : -0.4, Math.sin(a) * r]); } P.push([0.05, 0.98, 0]);
  const F: number[][] = []; for (let i = 0; i < N; i++) { const b = (i + 1) % N; F.push([i, N + i, b], [b, N + i, N + b], [N + i, 2 * N, N + b]); } const g = new InstancedBufferGeometry(), pos: number[] = [], uvs: number[] = []; for (const f of F) for (const i of f) { pos.push(...P[i]); uvs.push(P[i][0], P[i][1]); }
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); g.computeVertexNormals(); return g;
}
