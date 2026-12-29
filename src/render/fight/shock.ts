import { Vector2, Vector3, type Mesh } from 'three/webgpu';
import { cameraProjectionMatrix, cameraViewMatrix, float, Fn, Loop, mix, positionGeometry, screenSize, screenUV, uniform, varying, vec2, vec3, vec4, viewportSharedTexture } from 'three/tsl';
import type { V3 } from '../../sim/types.ts';
import { drawn, glaze, noise, ramp, strip } from '../fx/env.ts';

/** The air itself is struck: for a few frames the picture smears away from the point of contact and a ring of bent light runs outward. Kept for a quake, a brute and the long finishers, and gone in four frames whether or not the world stands still: it must never hide the blow it belongs to.
 *  Drawn last in the scene from what is already there, so it needs nothing from the image pipeline, and costs nothing while it is off. */
export class Shock {
  mesh: Mesh; still = false; private at = uniform(new Vector3()); private him = uniform(new Vector3()); private k = uniform(0); private u = uniform(0); private way = uniform(new Vector2()); private t = 9; private dur = 0.2; private power = 0;
  constructor() {
    try { this.still = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* no DOM */ }
    const m = glaze(); m.depthTest = false; m.vertexNode = vec4(positionGeometry.xy.mul(2), 0.5, 1); const g = strip(); g.instanceCount = 1; this.mesh = drawn(g, m, 99); this.mesh.visible = false;
    const eye = cameraViewMatrix.mul(vec4(this.at, 1)), clip = varying(cameraProjectionMatrix.mul(eye)), ahead = clip.w, own = varying(cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(this.him, 1))));
    m.colorNode = Fn(() => {
      const c = vec2(clip.x.div(ahead).mul(0.5).add(0.5), clip.y.div(ahead).mul(-0.5).add(0.5)).toVar(), wide = vec2(screenSize.x.div(screenSize.y), 1), p = screenUV.toVar(), d = p.sub(c).toVar(), r = d.mul(wide).length().toVar(), h = p.sub(vec2(own.x.div(own.w).mul(0.5).add(0.5), own.y.div(own.w).mul(-0.5).add(0.5))).mul(wide).length(), clear = ramp(0.2, 0.42, h);
      // The point of contact stays sharp, and so does he; the smear grows towards the edges.
      const ring = ramp(0.1, 0, r.sub(this.u.mul(0.75)).abs()).mul(ramp(1, 0.3, this.u)), smear = ramp(0.24, 0.75, r).mul(clear).mul(this.k), pull = d.mul(smear.mul(0.043)).add(this.way.mul(smear).mul(0.012)).toVar(), bend = d.div(r.max(0.02)).div(wide).mul(ring).mul(this.k).mul(0.016), grain = noise().sample(p.mul(9)).a, sum = vec3(0).toVar();
      Loop(7, ({ i }) => { sum.addAssign(viewportSharedTexture(p.sub(bend).sub(pull.mul(float(i).add(grain).div(7)))).rgb.min(8)); });
      const on = smear.mul(3).max(ring.mul(this.k).mul(2)).min(1).mul(ramp(0, 0.4, ahead)); return vec4(sum.div(7).mul(mix(1, 1.12, ring.mul(this.k))).mul(on), on);
    })();
  }
  /** `power` 0 to 1. `dx`, `dy`: a push across the screen, for blows with a clear side. */
  hit(p: V3, power: number, dur = 0.2, dx = 0, dy = 0) { if (this.still || this.t < this.dur && this.power * (1 - this.t / this.dur) > power) return; this.at.value.set(p.x, p.y, p.z); this.way.value.set(dx, dy); this.power = power; this.dur = Math.min(dur, 0.066); this.t = 0; }
  /** On real time: a frame drawn is a frame spent, even when the game's clock has stopped or is slowed. */
  update(dt: number, him: V3) { this.him.value.set(him.x, him.y + 1.1, him.z); this.t += Math.max(dt, 1 / 60); const u = Math.min(1, this.t / this.dur); this.u.value = u; this.k.value = this.power * (1 - u) ** 1.6; this.mesh.visible = u < 1; }
}
