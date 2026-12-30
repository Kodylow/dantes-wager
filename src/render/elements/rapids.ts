import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, Mesh, MeshPhysicalNodeMaterial, RGBAFormat } from 'three/webgpu';
import { F, type Course } from '../../sim/elements/flow.ts';
import { noiseTexture } from '../fx/noise.ts';
import { bounded, metresAt, solidAt } from './screen.ts';
import { tsl, type N } from '../post/nodes.ts';
import { liquidAt } from './field.ts';
import { clock } from './ground.ts';
import { ramp } from './gpu.ts';
const { cameraPosition, exp, float, Fn, fract, length, mix, normalize, positionGeometry, positionWorld, screenUV, texture, transformNormalToView, vec2, vec3, vec4 } = tsl;
const noise = (p: N): N => texture(noiseTexture(), p);

/** Running water, drawn from the rules' own columns: its skin is carried along with it, it whitens where it is quick or thrown about, and thins away at its edge. */
export class Rapids {
  readonly mesh: Mesh; private c: Course; private data: Uint16Array; private map: DataTexture; private y: Float32Array; private wet: Float32Array; private vx: Float32Array; private vz: Float32Array; private base: number; private first = true;
  constructor(c: Course) {
    this.c = c; const { w, d } = c, n = w * d, fine = 2; this.base = c.s.zone.c.y; this.data = new Uint16Array(n * 4); this.y = new Float32Array(n); this.wet = new Float32Array(n); this.vx = new Float32Array(n); this.vz = new Float32Array(n);
    this.map = new DataTexture(this.data, w, d, RGBAFormat, HalfFloatType); this.map.minFilter = this.map.magFilter = LinearFilter; this.map.wrapS = this.map.wrapT = ClampToEdgeWrapping; this.map.generateMipmaps = false;
    const W = w * fine, D = d * fine, p = new Float32Array((W + 1) * (D + 1) * 3), ix: number[] = []; for (let k = 0; k <= D; k++) for (let i = 0; i <= W; i++) p.set([c.x0 + i / W * w * F.cell, 0, c.z0 + k / D * d * F.cell], (k * (W + 1) + i) * 3);
    // Only where water could ever come is there a net for it.
    const may = (i: number, k: number) => { const j = Math.min(d - 1, Math.floor(k / fine)) * w + Math.min(w - 1, Math.floor(i / fine)); return c.bed[j] < c.s.zone.c.y + c.s.zone.h.y - 0.05; };
    for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) if (may(i, k)) { const a = k * (W + 1) + i, b = a + W + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(p.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix);
    const m = new MeshPhysicalNodeMaterial(), size = vec2(w * F.cell, d * F.cell), at = (q: N): N => texture(this.map, q.sub(vec2(c.x0, c.z0)).div(size)), cell = F.cell; m.name = 'el:rapids'; m.transparent = true; m.depthWrite = true;
    m.positionNode = Fn(() => { const q = positionGeometry.xz, s = at(q).toVar(), sp = length(s.zw), chop = noise(q.mul(0.31).sub(s.zw.mul(clock.mul(0.05)))).r.sub(0.5).mul(ramp(0.3, 3, sp)).mul(0.16); return vec3(q.x, s.x.add(this.base).add(chop.mul(ramp(0.05, 0.4, s.y))).add(liquidAt(q).x.mul(0.6)), q.y); })();
    // Two copies of the ripples, each carried off downstream and begun again while the other is seen.
    const ripple = (q: N, v: N): N => { const one = (k: number): N => { const t = fract(clock.mul(0.8).add(k)), o = q.sub(v.mul(t.sub(0.5)).mul(1.1)).add(k * 7.3), a = noise(o.mul(0.23)), b = noise(o.mul(0.71).add(3.1)); return vec3(a.r.add(b.g.mul(0.7)).sub(0.85), a.g.add(b.b.mul(0.7)).sub(0.85), b.r.mul(0.6).add(a.b.mul(0.4))).mul(t.sub(0.5).abs().mul(2).oneMinus()); }; return one(0).add(one(0.5)); };
    const look = Fn(() => {
      const q = positionWorld.xz.toVar(), s = at(q).toVar(), e = cell, tilt = vec2(at(q.add(vec2(e, 0))).x.sub(at(q.sub(vec2(e, 0))).x), at(q.add(vec2(0, e))).x.sub(at(q.sub(vec2(0, e))).x)).div(e * 2).clamp(-1.5, 1.5).toVar(), sp = length(s.zw).toVar(), r = ripple(q, s.zw).toVar();
      return vec4(tilt.add(r.xy.mul(ramp(0, 2.2, sp).mul(0.55).add(0.13))), r.z, sp);
    })().toVar();
    const n0 = normalize(vec3(look.x.negate(), 1, look.y.negate()));
    const under = Fn(() => {
      const here = positionWorld.distance(cameraPosition).toVar(), bent = screenUV.add(look.xy.mul(vec2(0.045, -0.045)).div(here.mul(0.22).add(0.6))).clamp(0.002, 0.998).toVar(), far = metresAt(bent).sub(here).toVar(), to = far.greaterThan(0).select(bent, screenUV).toVar(), depth = metresAt(to).sub(here).max(0).toVar(), q = positionWorld.xz, s = at(q).toVar();
      const bed = solidAt(to).mul(exp(vec3(1.1, 0.42, 0.34).mul(depth).negate())).mul(0.78), churn = ramp(1.1, 3.4, look.w).max(ramp(0.25, 0.9, length(look.xy)).mul(ramp(0.5, 1.6, look.w))).max(ramp(0.16, 0.03, s.y).mul(ramp(0.25, 1, look.w)).mul(0.7)).max(ramp(0.05, 0.2, liquidAt(q).y.abs().mul(2)));
      const foam = ramp(float(0.86).sub(churn.mul(0.62)), float(1.02).sub(churn.mul(0.45)), look.z).mul(ramp(0.02, 0.2, churn)); return vec4(bed.add(vec3(0.004, 0.018, 0.022)), foam.mul(0.85));
    })().toVar();
    m.colorNode = vec4(mix(vec3(0.004, 0.018, 0.022), vec3(0.6, 0.67, 0.69), under.w), 1); m.emissiveNode = under.xyz.mul(under.w.oneMinus()); m.normalNode = normalize(transformNormalToView(n0)); m.roughnessNode = mix(float(0.07), float(0.65), under.w); m.metalnessNode = float(0); m.ior = 1.34; m.envMapIntensity = 1.6;
    m.opacityNode = ramp(0.012, 0.05, at(positionWorld.xz).y); m.alphaTest = 0.02;
    this.mesh = new Mesh(g, m); this.mesh.name = m.name; const z = c.s.zone; bounded(this.mesh, z.c.x, z.c.y, z.c.z, z.h.x + 1, z.h.y + 2, z.h.z + 1); this.mesh.receiveShadow = true; this.mesh.renderOrder = 6; this.update(1);
  }
  /** `near`: where he stands. Beyond a hundred metres the mist has it, and it is not drawn. */
  update(dt: number, near?: { x: number; z: number }) {
    if (near) { const z = this.c.s.zone; this.mesh.visible = Math.hypot(Math.max(0, Math.abs(near.x - z.c.x) - z.h.x), Math.max(0, Math.abs(near.z - z.c.z) - z.h.z)) < 100; if (!this.mesh.visible) return; }
    const { c, y, wet, vx, vz, data } = this, { w } = c, k = this.first ? 1 : 1 - Math.exp(-dt * 14), H = DataUtils.toHalfFloat; this.first = false;
    for (let j = 0; j < y.length; j++) {
      const h = c.deep[j]; let to = c.rise[j] + h;
      // Where it is dry the skin keeps the height of the water beside it, and so runs into the bank and not up it.
      if (h < F.thin) { let low = 1e9; const i = j % w; if (i > 0 && c.deep[j - 1] >= F.thin) low = Math.min(low, c.rise[j - 1] + c.deep[j - 1]); if (i < w - 1 && c.deep[j + 1] >= F.thin) low = Math.min(low, c.rise[j + 1] + c.deep[j + 1]); if (j >= w && c.deep[j - w] >= F.thin) low = Math.min(low, c.rise[j - w] + c.deep[j - w]); if (j < y.length - w && c.deep[j + w] >= F.thin) low = Math.min(low, c.rise[j + w] + c.deep[j + w]); if (low < 1e9) to = low; }
      y[j] += (to - y[j]) * (Math.abs(to - y[j]) > 1.5 ? 1 : k); const bank = h < F.thin && to < c.rise[j] - 0.02; wet[j] += ((bank ? 0.3 : h) - wet[j]) * k; vx[j] += (c.vx[j] - vx[j]) * k; vz[j] += (c.vz[j] - vz[j]) * k;
      const q = j * 4; data[q] = H(y[j] - this.base); data[q + 1] = H(wet[j]); data[q + 2] = H(vx[j]); data[q + 3] = H(vz[j]);
    }
    this.map.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshPhysicalNodeMaterial).dispose(); this.map.dispose(); }
}
