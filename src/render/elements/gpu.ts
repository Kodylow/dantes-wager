import { HalfFloatType, LinearFilter, NoBlending, NodeMaterial, QuadMesh, RenderTarget, RepeatWrapping, Vector4, type Texture, type WebGPURenderer } from 'three/webgpu';
import { texture } from 'three/tsl';
import { tsl, type N } from '../post/nodes.ts';

/** Smooth 0 to 1 from `a` to `b`, also when `a` is the larger, which the built-in leaves undefined. */
export const ramp = (a: N, b: N, x: N): N => { const f = (v: N) => typeof v === 'number' ? tsl.float(v) : v, t = f(x).sub(a).div(f(b).sub(a)).clamp(0, 1); return t.mul(t).mul(t.mul(-2).add(3)); };

/** A steady random number, 0 to 1, for a place on a whole-number lattice. The built-in hash takes no negatives. */
export const chance = (p: N, k = 0): N => { const q = p.add(k * 17.13 + 0.5).mul(tsl.vec2(0.1031, 0.1127)).fract().toVar(), d = q.x.mul(q.y.add(33.33)).add(q.y.mul(q.x.add(27.17))).toVar(); return q.x.add(d).mul(q.y.add(d).add(7.7)).mul(13.7).fract(); };

/*
 * Simulation on the graphics card without compute shaders. Every step is a small picture painted from the last one, so the same code
 * runs on WebGPU and on the WebGL fallback.
 */
/** A half-float picture that can be read while its successor is painted. `node` always reads the newest. */
export class Twin {
  readonly node: N; readonly w: number; readonly h: number; private a: RenderTarget; private b: RenderTarget;
  constructor(w: number, h: number, tile = false) {
    this.w = w; this.h = h;
    const make = () => { const t = new RenderTarget(w, h, { depthBuffer: false, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false }); if (tile) t.texture.wrapS = t.texture.wrapT = RepeatWrapping; return t; };
    this.a = make(); this.b = make(); this.node = texture(this.a.texture);
  }
  get target() { return this.b; }
  get texture(): Texture { return this.a.texture; }
  swap() { [this.a, this.b] = [this.b, this.a]; this.node.value = this.a.texture; }
  dispose() { this.a.dispose(); this.b.dispose(); }
}
/** One full-screen step. */
export class Step {
  private quad: QuadMesh; private m = new NodeMaterial();
  constructor(name: string, out: N) { const m = this.m; m.name = `el:${name}`; m.fragmentNode = out; m.blending = NoBlending; m.depthTest = m.depthWrite = false; this.quad = new QuadMesh(m); }
  /** Paints into the spare half of `t` and makes it the newest. */
  into(r: WebGPURenderer, t: Twin) { r.setRenderTarget(t.target); this.quad.render(r); t.swap(); }
  /** Paints one rectangle of `t` in place and leaves the rest alone. */
  patch(r: WebGPURenderer, t: RenderTarget, x: number, y: number, w: number, h: number) { t.viewport.set(x, y, w, h); t.scissor.set(x, y, w, h); t.scissorTest = true; r.setRenderTarget(t); this.quad.render(r); }
  dispose() { this.m.dispose(); }
}
const was = new Vector4();
/** Runs simulation steps between frames and puts the renderer back as it was. */
export function offscreen(r: WebGPURenderer, fn: () => void) {
  const t = r.getRenderTarget(), clear = r.autoClear, mrt = r.getMRT(); r.getScissor(was); r.autoClear = false; r.setMRT(null);
  try { fn(); } finally { r.setRenderTarget(t); r.autoClear = clear; r.setMRT(mrt); }
}
