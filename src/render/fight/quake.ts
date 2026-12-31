import { InstanceRing } from './instances.ts';
import { BufferAttribute, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, MeshStandardNodeMaterial, type Mesh } from 'three/webgpu';
import { abs, attribute, cross, dot, exp, float, Fn, mix, normalize, positionGeometry, positionView, step, transformNormalToView, varying, vec3 } from 'three/tsl';
import { rng } from '../../sim/math.ts';
import type { V3 } from '../../sim/types.ts';
import type { N } from '../post/nodes.ts';
import { readScan } from '../skins/scans.ts';
import { drawn, Env, noise, ramp } from '../fx/env.ts';

const CAP = 96, W = 12;
/** The floor breaks: slabs are thrown up out of it in rings running outward, stand a moment, and go back. Real stone, one draw. */
export class Quake {
  mesh: Mesh; private env: Env; private data = new Float32Array(CAP * W); private buf = new InstancedInterleavedBuffer(this.data, W, 1); private ring: InstanceRing; private until = 0; private rand = rng(771);
  constructor(env: Env, tone: readonly [number, number, number]) {
    this.env = env; this.buf.setUsage(DynamicDrawUsage); for (let i = 0; i < CAP; i++) this.data[i * W + 3] = -1e4; const g = slab(); this.ring = new InstanceRing(g, CAP); ['qAt', 'qLean', 'qForm'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(this.buf, 4, i * 4)));
    const m = new MeshStandardNodeMaterial({ metalness: 0 }), at = attribute<'vec4'>('qAt', 'vec4'), lean = attribute<'vec4'>('qLean', 'vec4'), form = attribute<'vec4'>('qForm', 'vec4'), n = varying(vec3(0)), up = varying(float(0)), age = env.clock.sub(at.w);
    m.positionNode = Fn(() => {
      // Thrown up in a tenth of a second, a little too far; it settles, stands, and sinks.
      const t = age.max(0).toVar(), rise = ramp(0, 0.085, t).mul(exp(t.mul(-9)).mul(t.mul(34).sin()).mul(0.28).add(1)).mul(ramp(form.w, form.w.sub(0.7), t)).toVar(), c = form.z.cos(), s = form.z.sin(), q = positionGeometry.mul(vec3(form.x, form.y, form.x.mul(0.62))).toVar(), axis = normalize(lean.xyz).toVar();
      const turned = vec3(q.x.mul(c).add(q.z.mul(s)), q.y, q.z.mul(c).sub(q.x.mul(s))).toVar(), right = normalize(axis.cross(vec3(0.0001, 0, 1))).toVar(), ahead = right.cross(axis), nn = attribute<'vec3'>('normal', 'vec3'), nt = vec3(nn.x.mul(c).add(nn.z.mul(s)), nn.y, nn.z.mul(c).sub(nn.x.mul(s))); n.assign(right.mul(nt.x).add(axis.mul(nt.y)).add(ahead.mul(nt.z))); up.assign(positionGeometry.y);
      return at.xyz.add(right.mul(turned.x).add(axis.mul(turned.y.sub(form.y.mul(rise.oneMinus())))).add(ahead.mul(turned.z))).add(vec3(0, -0.04, 0)).mul(step(0, age).mul(step(age, form.w)));
    })();
    // The floor's own stone, scanned, laid on each slab so that it goes with it: worn and dusty above, raw and dark where it has just come apart.
    const p: N = varying(positionGeometry.mul(vec3(form.x, form.y, form.x.mul(0.62))).add(vec3(form.z.mul(3.1), 0, form.z.mul(1.7)))), ng: N = varying(attribute<'vec3'>('normal', 'vec3')), k: N = (abs(ng) as N).pow(4), w = k.div(k.x.add(k.y).add(k.z).max(1e-4)), big: N = noise().sample(p.xz.add(p.yy).mul(0.31)).toVar(), q = readScan('rock', p, w, big.r, 1.3), lum: N = dot(q.c, vec3(0.3, 0.59, 0.11)).toVar();
    const V = positionView as N, N0: N = transformNormalToView(normalize(n)), lean2 = q.g.sub(ng.mul(dot(q.g, ng))).mul(1.1), sx = V.dFdx(), sy = V.dFdy(), r1 = cross(sy, N0), r2 = cross(N0, sx), det = dot(sx, r1), size = sx.length().div(p.dFdx().length().max(1e-6));
    m.normalNode = N0.mul(abs(det)).sub(r1.mul(dot(lean2, p.dFdx())).add(r2.mul(dot(lean2, p.dFdy()))).mul(det.sign()).mul(size)).normalize(); const pale = (tone[0] + tone[1] + tone[2]) / 3 * 0.2 + 0.035, above = ramp(0.55, 0.95, ng.y);
    m.colorNode = mix(vec3(0.04, 0.035, 0.032), vec3(pale * 1.05, pale, pale * 0.95), above.mul(0.6).add(big.g.mul(0.3))).mul(mix(q.c, vec3(lum), 0.5)).mul(ramp(0.1, 0.8, lum).mul(0.55).add(0.45)); m.roughnessNode = q.r.max(0.55); this.mesh = drawn(g, m, 0); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.visible = false;
  }
  /** `ok`: whether the floor there is whole. */
  hit(p: V3, r: number, floor: (x: number, z: number) => number | null) {
    const R = this.rand, now = this.env.clock.value; let any = false; for (const [k, n, tall] of [[0.36, 7, 0.3], [0.62, 12, 0.55], [0.95, 18, 0.42]] as const) for (let j = 0; j < n; j++) {
      const a = (j + R() * 0.8) / n * 6.283 + k * 5, d = r * k * (0.88 + R() * 0.26), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, y = floor(x, z); if (y === null) continue; const i = this.ring.take() * W, o = 0.6 + R() * 1.1;
      any = true; this.data.set([x, y, z, now + d / 26, Math.cos(a) * o, 1, Math.sin(a) * o, 0, 0.4 + R() * R() * 0.8, tall * (0.45 + R() * 0.9), R() * 6.283, 1.5 + R() * 0.9], i);
    }
    if (any) { this.buf.needsUpdate = true; this.until = now + 3; }
  }
  update() { this.mesh.visible = this.env.clock.value < this.until; if (!this.mesh.visible) this.ring.clear(); }
}
/** A piece broken out of a floor, one unit across and one high: worn flat above with a chipped rim, ragged below. Faces, not curves. */
function slab() {
  const h = (i: number) => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s); }, P: number[][] = [], K = 10, rows = [[-0.4, 0.5, 0.5], [0.2, 0.98, 0.3], [0.78, 1, 0.12], [0.92, 0.88, 0.1]], out = Array.from({ length: K }, (_, i) => 0.36 + 0.2 * h(i * 3 + 1));
  rows.forEach(([y, r, wild], j) => { for (let i = 0; i < K; i++) { const a = (i + 0.6 * h(i + 40)) / K * 6.283, d = out[i] * r * (1 - wild + 2 * wild * h(i * 7 + j * 31)); P.push([Math.cos(a) * d, y + (h(i * 5 + j * 17) - 0.5) * (j === 3 ? 0.05 : j === 2 ? 0.1 : 0.3), Math.sin(a) * d]); } }); P.push([0.03, 0.94, 0]);
  const F: number[][] = []; for (let j = 0; j < 3; j++) for (let i = 0; i < K; i++) { const b = (i + 1) % K; F.push([j * K + i, (j + 1) * K + i, j * K + b], [j * K + b, (j + 1) * K + i, (j + 1) * K + b]); } for (let i = 0; i < K; i++) F.push([3 * K + i, 4 * K, 3 * K + (i + 1) % K]);
  const g = new InstancedBufferGeometry(), pos: number[] = []; for (const f of F) for (const i of f) pos.push(...P[i]); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals(); return g;
}
