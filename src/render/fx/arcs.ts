import { DynamicDrawUsage, InstancedBufferAttribute, type Mesh } from 'three/webgpu';
import { attribute, cameraPosition, Fn, mix, positionGeometry, positionWorld, select, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { V3 } from '../../sim/types.ts';
import { drawn, Env, glaze, noise, ramp, strip } from './env.ts';

const SLOTS = 8;
interface Cut { of: V3 | null; born: number }
/** Blade trails. Timed on sim.time, so a trail hangs in the air during hitstop, and it follows whoever swung it. */
export class Arcs {
  mesh: Mesh; private place: InstancedBufferAttribute; private sweep: InstancedBufferAttribute; private tint: InstancedBufferAttribute; private cuts: Cut[] = Array.from({ length: SLOTS }, () => ({ of: null, born: 0 })); private next = 0; private env: Env;
  constructor(env: Env) {
    this.env = env; const make = () => { const a = new InstancedBufferAttribute(new Float32Array(SLOTS * 4), 4); a.setUsage(DynamicDrawUsage); return a; }, g = strip(28, 1); g.instanceCount = SLOTS;
    g.setAttribute('cPlace', this.place = make()); g.setAttribute('cSweep', this.sweep = make()); g.setAttribute('cTint', this.tint = make());
    this.mesh = drawn(g, this.material(), 22); this.mesh.visible = false;
  }
  /** `side` +1 sweeps right to left, -1 left to right. `tilt` 0 is level, 1.5 is overhead. `at` is seconds until the blow lands. */
  cut(of: V3, yaw: number, side: number, tilt: number, at: number, reach: number, r: number, g: number, b: number) {
    const i = this.next, c = this.cuts[i]; this.next = (i + 1) % SLOTS; c.of = of; c.born = this.env.sim.value + at;
    this.sweep.setXYZW(i, c.born, side, tilt, reach); this.tint.setXYZW(i, r, g, b, i * 0.31); this.place.setW(i, yaw); this.sweep.needsUpdate = this.tint.needsUpdate = true;
  }
  update() {
    let on = false; for (let i = 0; i < SLOTS; i++) { const c = this.cuts[i]; if (!c.of) continue; if (this.env.sim.value - c.born > 0.3) { c.of = null; continue; } on = true; this.place.setXYZ(i, c.of.x, c.of.y + 1.15, c.of.z); }
    this.mesh.visible = on; if (on) this.place.needsUpdate = true;
  }
  private material() {
    const E = this.env, m = glaze(), place = attribute('cPlace', 'vec4'), sweep = attribute('cSweep', 'vec4'), tint = varying(attribute('cTint', 'vec4')), t = varying(E.sim.sub(sweep.x));
    m.positionNode = Fn(() => {
      // Blade frame: x across the body, z forward, rolled by tilt, then turned to face yaw (0 is -Z).
      const a = uv().x.sub(0.5).mul(2.5).mul(sweep.y), rad = mix(sweep.w.mul(0.52), sweep.w, uv().y), x = a.sin().mul(rad), f = a.cos().mul(rad), roll = sweep.z.mul(sweep.y), lx = x.mul(roll.cos()), ly = x.mul(roll.sin()).negate(), c = place.w.cos(), s = place.w.sin();
      const on = select(E.sim.sub(sweep.x).abs().lessThan(0.32), 1, 0);
      return place.xyz.add(vec3(lx.mul(c).sub(f.mul(s)), ly.add(positionGeometry.z), lx.mul(s).negate().sub(f.mul(c))).mul(on));
    })();
    m.colorNode = Fn(() => {
      // `head` is where the edge is now. The trail behind it tears along the cut.
      const head = ramp(-0.09, 0.07, t).mul(1.12), back = head.sub(uv().x).toVar(), n = noise().sample(vec2(uv().x.mul(0.35).add(tint.w), uv().y.mul(0.9))).r, fade = ramp(0.26, 0.06, t);
      const trail = ramp(0, 0.02, back).mul(ramp(0.75, 0, back)), edge = ramp(0.72, 0.98, uv().y).mul(ramp(1, 0.985, uv().y)), torn = ramp(0.25, 0.7, n.add(uv().y.mul(0.45)).sub(back.mul(0.6)));
      const light = trail.mul(torn).mul(edge.mul(1.4).add(uv().y.mul(uv().y).mul(0.42))).mul(fade), near = ramp(0.3, 1.2, positionWorld.distance(cameraPosition));
      return vec4(mix(tint.rgb, vec3(1), edge.mul(ramp(0.3, 0, back)).mul(0.7)).mul(light).mul(near).mul(E.clear()), light.mul(0.12).mul(near));
    })();
    return m;
  }
}
