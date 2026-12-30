import { HalfFloatType, LinearFilter, RenderTarget, Vector3, Vector4, type PerspectiveCamera, type Texture, type WebGPURenderer } from 'three/webgpu';
import { noiseTexture } from '../fx/noise.ts';
import { tsl, type N } from '../post/nodes.ts';
import { clock } from './ground.ts';
import { offscreen, ramp, Step } from './gpu.ts';
const { Fn, length, texture, uniform, uv, vec2, vec4 } = tsl;
/** Something that bends the light behind it. `lift`: how many times taller than wide it stands. */
export interface Shimmer { p: Vector3; size: number; power: number; lift: number }
const MAX = 0.012, MOST = 8, W = 192, H = 108;

/** Hot air over fires, and the front of a gust, as a small picture of how far each part of the screen is pushed aside. */
export class Haze {
  private at = Array.from({ length: MOST }, () => uniform(new Vector4()) as N); private lift = Array.from({ length: MOST }, () => uniform(1) as N); private aspect = uniform(1.78) as N; private step: Step; private v = new Vector3();
  private t = new RenderTarget(W, H, { depthBuffer: false, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false });
  constructor() {
    this.step = new Step('haze', Fn(() => {
      const p = vec2(uv().x.mul(this.aspect), uv().y.oneMinus()).toVar(), out = vec2(0).toVar();
      this.at.forEach((a, i) => { const d = vec2(p.x.sub(a.x), p.y.sub(a.y).div(this.lift[i])).div(a.z.max(0.0001)), k = ramp(1, 0.1, length(d)).mul(a.w), q = p.div(a.z.max(0.02)); out.addAssign(texture(noiseTexture(), vec2(q.x.mul(0.21).add(i * 0.37), q.y.mul(0.12).add(clock.mul(0.23)))).rg.add(texture(noiseTexture(), vec2(q.x.mul(0.5), q.y.mul(0.3).add(clock.mul(0.41)))).gb).sub(1).mul(k)); });
      /* However near the front is, a point of the picture is pushed aside by no more than a hundredth or so of its height. More than that tears it into blocks. */ const l = length(out).max(1e-5), kept = out.mul(l.div(MAX).tanh().mul(MAX).div(l)); return vec4(kept.x.div(this.aspect), kept.y, 0, 1);
    })());
  }
  /** Returns null when nothing in view is hot. `clear`: can the eye see there? */
  draw(r: WebGPURenderer, cam: PerspectiveCamera, all: readonly Shimmer[], clear: (p: Vector3) => boolean): Texture | null {
    let n = 0; this.aspect.value = cam.aspect; const scale = 1 / Math.tan(cam.fov * Math.PI / 360) / 2;
    for (const s of all.map(s => ({ s, d: s.p.distanceTo(cam.position) })).filter(x => x.d < 26 && x.d > 0.6).sort((a, b) => a.d / a.s.size - b.d / b.s.size)) {
      if (n >= MOST) break; this.v.copy(s.s.p).applyMatrix4(cam.matrixWorldInverse); if (this.v.z > -0.5 || !clear(s.s.p)) continue; const R = s.s.size * scale / -this.v.z; this.v.applyMatrix4(cam.projectionMatrix);
      (this.at[n].value as Vector4).set((this.v.x * 0.5 + 0.5) * cam.aspect, 0.5 - this.v.y * 0.5 - R * s.s.lift * 0.55, R, 0.03 * s.s.power * Math.min(1, R * 5) * Math.min(1, (26 - s.d) / 8)); this.lift[n++].value = s.s.lift;
    }
    if (!n) return null; for (let i = n; i < MOST; i++) (this.at[i].value as Vector4).set(0, 0, 1, 0); offscreen(r, () => this.step.patch(r, this.t, 0, 0, W, H)); return this.t.texture;
  }
  dispose() { this.t.dispose(); this.step.dispose(); }
}
