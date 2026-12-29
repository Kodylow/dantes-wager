import { BufferAttribute, BufferGeometry, DataTexture, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardNodeMaterial, RepeatWrapping, TextureLoader } from 'three/webgpu';
import type { V3 } from '../../sim/types.ts';
import { noiseTexture } from '../fx/noise.ts';
import { tsl, type N } from '../post/nodes.ts';
import { liquidAt } from './field.ts';
import { ramp } from './gpu.ts';
const { attribute, cameraViewMatrix, cos, Fn, length, mix, normalize, positionGeometry, positionWorld, sin, texture, varying, vec2, vec3, vec4 } = tsl;

const MOST = 8, RINGS = 14, SPOKES = 40;
/** A round net, close in the middle and at the rim, a metre across. */
function disc() {
  const p: number[] = [0, 0, 0], ix: number[] = []; for (let r = 1; r <= RINGS; r++) for (let i = 0; i < SPOKES; i++) { const a = i / SPOKES * Math.PI * 2, d = r / RINGS; p.push(Math.cos(a) * d, 0, Math.sin(a) * d); }
  const at = (r: number, i: number) => r ? 1 + (r - 1) * SPOKES + i % SPOKES : 0; for (let r = 0; r < RINGS; r++) for (let i = 0; i < SPOKES; i++) { ix.push(at(r, i), at(r + 1, i + 1), at(r + 1, i)); if (r) ix.push(at(r, i), at(r, i + 1), at(r + 1, i + 1)); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); return g;
}
/** A scan of trodden mud (tools/places/mud.py): slope, light and dark, height. Grey until it arrives, so that the material may be built at any time. */
const scan: N = (() => { const t = new DataTexture(new Uint8Array([128, 128, 128, 160]), 1, 1); t.needsUpdate = true; return texture(t); })(); let asked: Promise<void> | null = null;
export function loadMud(): Promise<void> {
  return asked ??= new TextureLoader().loadAsync('assets/places/elements/mud.webp').then(t => { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; scan.value = t; }, e => console.error('the scan of mud could not be fetched', e));
}
const REPEAT = 2.4;
/** Earth gone soft. It swells a hand's breadth out of the floor, shines where the water stands in it, and quakes under whoever treads in it. */
export class Mud {
  readonly mesh: Mesh; private g = new InstancedBufferGeometry(); private a: InstancedBufferAttribute[]; private n = 0;
  constructor() {
    const d = disc(); this.g.setAttribute('position', d.getAttribute('position')); this.g.setIndex(d.index); this.a = ['mAt', 'mBe'].map(k => { const b = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4); b.setUsage(DynamicDrawUsage); this.g.setAttribute(k, b); return b; });
    const m = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false }), at: N = attribute('mAt', 'vec4'), be: N = attribute('mBe', 'vec4'), rough = (p: N): N => texture(noiseTexture(), p);
    // The scan laid flat at `w`, turned a little for each patch so that two side by side are not the same mud.
    const turn = (seed: N) => vec2(cos(seed.mul(9)), sin(seed.mul(9))), laid = (w: N, t: N): N => vec2(w.x.mul(t.x).sub(w.y.mul(t.y)), w.x.mul(t.y).add(w.y.mul(t.x))).div(REPEAT), tall = (a: N): N => a.sub(0.25).div(0.75);
    const local = positionGeometry.xz, world = local.mul(at.w).add(at.xz), out = length(local), rim = (r: N): N => ramp(0.86, 0.5, r);
    m.positionNode = Fn(() => { const h = tall(scan.sample(laid(world, turn(be.y))).level(2).a), up = rim(out).mul(h.mul(0.13).add(0.015)).add(liquidAt(world).x.clamp(-0.1, 0.1).mul(rim(out))); return vec3(world.x, at.y.add(0.01).add(up), world.y); })();
    const v = varying(vec3(be.x, be.y, at.w)), mid = varying(at.xz);
    const part = (pick: (o: Record<string, N>) => N) => Fn(() => {
      const w: N = positionWorld.xz.toVar(), t = turn(v.y).toVar(), s = scan.sample(laid(w, t)).toVar(), big = rough(w.mul(0.09).add(v.y)).toVar(), h = tall(s.a).toVar(), r = length(w.sub(mid)).div(v.z).toVar();
      // Water stands in what is low, and more of it here than there.
      return pick({ s, t, big, h, r, pool: ramp(0.06, -0.03, h.sub(big.r.mul(0.34).add(0.24))) }); })();
    m.colorNode = part(o => mix(vec3(0.07, 0.044, 0.026), vec3(0.034, 0.024, 0.016), o.big.g).mul(o.s.z.mul(2).pow(1.5)).mul(o.pool.mul(0.62).oneMinus()));
    m.opacityNode = part(o => ramp(0, 0.16, o.r.oneMinus().mul(2.6).add(o.h.mul(0.9)).add(o.big.b.sub(0.5).mul(0.8)).sub(1.05)).mul(ramp(1, 0.9, o.r)).mul(v.x));
    m.roughnessNode = part(o => mix(o.h.mul(0.3).add(0.36), 0.045, o.pool));
    m.normalNode = part(o => { const g = o.s.xy.mul(2).sub(1).mul(o.pool.mul(0.96).oneMinus()).mul(1.2), n = normalize(vec3(g.x.mul(o.t.x).add(g.y.mul(o.t.y)), 1, g.y.mul(o.t.x).sub(g.x.mul(o.t.y)))); return normalize(cameraViewMatrix.mul(vec4(n, 0)).xyz); });
    this.mesh = new Mesh(this.g, m); this.mesh.name = m.name = 'el:mud'; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 4; this.end(); // none yet: left unsaid, the count is without end, and WebGPU throws away the frame that draws it
  }
  begin() { this.n = 0; }
  /** `k`: how much of it is there, 0 to 1. */
  put(p: V3, r: number, k: number, seed: number) { if (this.n >= MOST) return; const i = this.n++; this.a[0].setXYZW(i, p.x, p.y, p.z, r); this.a[1].setXYZW(i, k, seed, 0, 0); }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const a of this.a) a.needsUpdate = true; }
  dispose() { this.g.dispose(); (this.mesh.material as MeshStandardNodeMaterial).dispose(); }
}
