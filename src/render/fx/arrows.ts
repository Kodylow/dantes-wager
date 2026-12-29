import { DynamicDrawUsage, InstancedBufferAttribute, type Mesh } from 'three/webgpu';
import { attribute, cameraPosition, float, Fn, max, mix, normalize, positionGeometry, select, step, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { Sim } from '../../sim/sim.ts';
import { drawn, Env, glaze, noise, ramp, strip } from './env.ts';

const SLOTS = 96, /** A volley: how many shafts, how long they can be seen coming, and how fast. */ FLIGHT = 5, SEEN = 0.42, FAST = 46, /** Metres of the quad, and how much of it behind the point is the arrow itself. */ LONG = 2.6, SHAFT = 0.86;
/** Arrows in flight: a dark shaft with a coal at its head and a long tail, so the eye can judge when to turn it. One sent back burns pale. */
export class Arrows {
  mesh: Mesh; private at = new InstancedBufferAttribute(new Float32Array(SLOTS * 4), 4); private way = new InstancedBufferAttribute(new Float32Array(SLOTS * 4), 4); private env: Env; private geo = strip(1, 1);
  constructor(env: Env) {
    this.env = env; this.at.setUsage(DynamicDrawUsage); this.way.setUsage(DynamicDrawUsage); this.geo.setAttribute('aAt', this.at); this.geo.setAttribute('aWay', this.way);
    this.mesh = drawn(this.geo, this.material(), 21); this.mesh.visible = false;
  }
  update(sim: Sim) {
    let n = Math.min(SLOTS, sim.arrows.length);
    for (let i = 0; i < n; i++) { const a = sim.arrows[i]; this.at.setXYZW(i, a.p.x, a.p.y, a.p.z, a.t); this.way.setXYZW(i, a.vel.x, a.vel.y, a.vel.z, a.returned ? 1 : 0); }
    // Those shot at a mark come down on it from high over the water's edge, each to its own place within the ring.
    for (const s of sim.strikes) { const left = s.dur - s.t; if (s.what !== 'shaft' || left > SEEN) continue; for (let k = 0; k < FLIGHT && n < SLOTS; k++, n++) { const a = k * 2.4 + s.p.x * 3, r = s.r * 0.75 * Math.sqrt(k / FLIGHT), vx = 0.42 * FAST * (s.p.x > 0 ? -1 : 1), vy = -0.86 * FAST, vz = 0.28 * FAST, t = left + k * 0.012; this.at.setXYZW(n, s.p.x + Math.cos(a) * r - vx * t, s.p.y - vy * t, s.p.z + Math.sin(a) * r - vz * t, SEEN - left); this.way.setXYZW(n, vx, vy, vz, 0); } }
    this.mesh.visible = n > 0; this.geo.instanceCount = n; if (!n) return;
    this.at.needsUpdate = this.way.needsUpdate = true;
  }
  private material() {
    const E = this.env, m = glaze(), at = attribute('aAt', 'vec4'), way = attribute('aWay', 'vec4'), ours = varying(way.w), age = varying(at.w);
    m.positionNode = Fn(() => {
      const q = positionGeometry.xy, dir = normalize(way.xyz), side = normalize(dir.cross(cameraPosition.sub(at.xyz)).add(vec3(0.0001, 0, 0))), wide = max(float(0.09), cameraPosition.distance(at.xyz).mul(0.006));
      return at.xyz.add(dir.mul(q.x.sub(0.5).mul(LONG).add(0.06))).add(side.mul(q.y.mul(wide)));
    })();
    m.colorNode = Fn(() => {
      // From the tail of its light to its point, in metres; and across, 0 on the line and 1 at the edge. An arrow is wood a finger thick with a head and two vanes, and what glows is only the iron and a thread behind it.
      const x = uv().x.toVar(), y = uv().y.sub(0.5).abs().mul(2).toVar(), m = x.mul(LONG), tip = float(LONG - 0.06), back = tip.sub(m).toVar(), n = noise().sample(vec2(x.mul(0.5).add(E.clock.mul(1.7)), uv().y.mul(0.25))).r, hot = select(ours.greaterThan(0.5), vec3(1, 0.88, 0.62), E.accent.mul(1.6).add(0.05));
      const on = step(0, back), barb = ramp(0, 0.13, back).mul(0.62), head = on.mul(step(back, 0.14)).mul(ramp(barb.add(0.08), barb, y)), shaft = on.mul(step(back, SHAFT)).mul(ramp(0.3, 0.16, y)), vane = step(SHAFT - 0.2, back).mul(step(back, SHAFT)).mul(ramp(0.85, 0.7, y)).mul(0.8), body = head.max(shaft).max(vane).toVar();
      const tail = ramp(0.34, 0, y.add(n.mul(0.12))).mul(ramp(0, LONG * 0.8, m).pow(2)).mul(on).mul(age.mul(8).min(1)), coal = head.mul(ramp(0.14, 0, back)).mul(1.4);
      return vec4(mix(hot.mul(tail).mul(0.45), vec3(0.03, 0.022, 0.018), body).add(hot.mul(coal)), body.mul(0.95)).mul(E.clear().mul(0.7).add(0.3));
    })();
    return m;
  }
}
