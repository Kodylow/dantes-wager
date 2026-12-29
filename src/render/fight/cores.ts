import { DynamicDrawUsage, InstancedBufferAttribute, type Mesh } from 'three/webgpu';
import { attribute, cameraPosition, float, Fn, mix, positionGeometry, positionWorld, select, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { V3 } from '../../sim/types.ts';
import { camRight, camUp, drawn, Env, glaze, noise, ramp, strip } from '../fx/env.ts';

const SLOTS = 12;
/** What is not an element and is drawn here too: the last of a broken body's fire, low at the breast, and a warm light let down from above. Elements go by `MATTER`. */
export const EMBERS = 8, SHAFT = 9;
const buffer = () => { const a = new InstancedBufferAttribute(new Float32Array(SLOTS * 4), 4); a.setUsage(DynamicDrawUsage); return a; };
/** Small bodies of matter and light, one quad each, one draw for all. */
export class Cores {
  mesh: Mesh; private at = buffer(); private form = buffer(); private n = 0; private env: Env; private geo = strip();
  constructor(env: Env) { this.env = env; const g = this.geo; g.setAttribute('cAt', this.at); g.setAttribute('cForm', this.form); this.mesh = drawn(g, this.material(), 24); this.mesh.visible = false; }
  begin() { this.n = 0; }
  /** `r`: its radius, or the height of a shaft. `k`: how bright. `heat`: 0 to 1, how near it is to turning. */
  put(p: V3, kind: number, r: number, k: number, heat = 0) { if (this.n >= SLOTS || k <= 0.01) return; const i = this.n++; this.at.setXYZW(i, p.x, p.y, p.z, kind); this.form.setXYZW(i, r, k, heat, i * 0.31); }
  end() { this.mesh.visible = this.n > 0; this.geo.instanceCount = Math.max(1, this.n); if (this.n) this.at.needsUpdate = this.form.needsUpdate = true; }
  private material() {
    const E = this.env, m = glaze(), at = attribute<'vec4'>('cAt', 'vec4'), form = attribute<'vec4'>('cForm', 'vec4'), kind = varying(at.w), f = varying(form), is = (n: number) => kind.sub(n).abs().lessThan(0.5);
    m.positionNode = Fn(() => {
      const q = positionGeometry.xy, r = form.x, tall = at.w.greaterThan(8.5), toEye = cameraPosition.sub(at.xyz).normalize(), board = at.xyz.add(camRight().mul(q.x).add(camUp().mul(q.y.add(select(at.w.lessThan(1.5), float(0.22), float(0))))).mul(r.mul(3.2))).add(toEye.mul(r.mul(0.6)));
      return select(tall, at.xyz.add(camRight().mul(q.x.mul(r).mul(0.5))).add(vec3(0, q.y.add(0.5).mul(r), 0)), board);
    })();
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(2).toVar(), r = p.length().toVar(), t = E.clock, k = f.y, heat = f.z, clear = E.clear(), s = f.w, ang = p.y.atan(p.x), ball = ramp(0.6, 0.5, r).toVar(), rim = ramp(0.25, 0.58, r).mul(ball).toVar();
      const n = noise().sample(p.mul(0.13).add(vec2(s, t.mul(0.07)))).toVar(), up = noise().sample(vec2(p.x.mul(0.17).add(s), p.y.mul(0.13).sub(t.mul(0.55)))).toVar();
      // Fire: a tongue that stands up from the palm.
      const girth = ramp(-0.85, -0.35, p.y).mul(ramp(1, -0.5, p.y)), tongue = ramp(0, 0.45, girth.mul(0.75).sub(p.x.add(up.r.sub(0.5).mul(p.y.add(0.9)).mul(0.7)).abs()).add(up.g.sub(0.5).mul(0.35))), fire = vec4(mix(vec3(2.1, 0.42, 0.06), vec3(2.6, 1.7, 0.75), tongue.mul(tongue).mul(ramp(0.7, -0.5, p.y))).mul(tongue).mul(heat.mul(0.6).add(1)), tongue.mul(0.35));
      // Ice: a cluster of splinters, bright where two faces meet.
      const sector = ang.add(s.mul(9)).mul(1.35), id = sector.floor(), h = id.mul(12.99).sin().mul(43758.5).fract().toVar(), mid = sector.fract().sub(0.5).abs().mul(2), spike = r.add(mid.mul(r).mul(0.42)), shard = ramp(h.mul(0.3).add(0.36), h.mul(0.3).add(0.32), spike).toVar(), seam = ramp(0.86, 1, mid).mul(0.5), ice = vec4(mix(vec3(0.07, 0.15, 0.22), vec3(0.6, 0.85, 1.05), h.mul(0.45).add(seam).add(ramp(0.6, 0.95, n.b).mul(0.35)).add(ramp(0.3, 0, r).mul(0.3))).mul(shard), shard.mul(0.82));
      // Wind: threads going round nothing.
      const thread = noise().sample(vec2(ang.div(6.283).add(t.mul(1.3)).add(r.mul(0.9)), r.mul(0.33))).b, gust = ramp(0.5, 0.95, thread).mul(ramp(0.95, 0.5, r)).mul(ramp(0.08, 0.35, r)), wind = vec4(vec3(0.75, 0.85, 0.95).mul(gust).mul(0.7), gust.mul(0.3));
      // Earth: a clod that keeps itself together.
      const lump = r.add(n.r.sub(0.5).mul(0.75)).add(n.b.sub(0.5).mul(0.2)).toVar(), clod = ramp(0.5, 0.46, lump), round = p.y.mul(0.9).sub(p.x.mul(0.35)).add(n.g.sub(0.5).mul(1.6)).add(0.35).clamp(0.05, 1), earth = vec4(mix(vec3(0.02, 0.016, 0.013), vec3(0.2, 0.16, 0.125), round).mul(ramp(0.5, 0.25, lump).mul(0.55).add(0.45)).add(vec3(0.5, 0.17, 0.04).mul(ramp(0.8, 0.98, n.b)).mul(heat)).mul(clod), clod);
      // Water: a held drop, dark within and bright round the edge.
      const wob = r.add(ang.mul(3).add(t.mul(6)).sin().mul(0.025)).add(n.r.sub(0.5).mul(0.14)), drop = ramp(0.57, 0.52, wob), brim = ramp(0.28, 0.54, wob).mul(drop), glint = ramp(0.17, 0.03, p.sub(vec2(-0.2, 0.24)).length()), water = vec4(vec3(0.03, 0.09, 0.12).mul(drop).add(vec3(0.2, 0.42, 0.52).mul(brim.mul(brim))).add(vec3(1.4).mul(glint)).add(vec3(0.3, 0.6, 0.7).mul(ramp(0.7, 0.95, n.b)).mul(drop)), drop.mul(0.5));
      // Light: a heart, and rays that never settle.
      const ray = noise().sample(vec2(ang.div(6.283).mul(0.5).add(s), t.mul(0.09))).b, light = vec4(vec3(2.5, 1.85, 0.95).mul(ramp(0.3, 0, r).pow(2).mul(1.8).add(ramp(1, 0.05, r).pow(3).mul(ray.mul(0.9).add(0.12)))), 0);
      const pit = ramp(0.6, 0.35, r.add(up.r.sub(0.5).mul(0.4))), dark = vec4(vec3(0.008, 0.006, 0.012).mul(pit).add(vec3(0.3, 0.26, 0.5).mul(rim).mul(pit).mul(0.6)), pit.mul(0.95));
      const coal = ramp(1, 0, r).pow(4).mul(0.55).add(ramp(0.42, 0.05, r.add(n.r.sub(0.5).mul(0.55))).mul(ramp(0.35, 0.75, n.b).add(0.35))), ember = vec4(vec3(1.9, 0.5, 0.11).add(vec3(0.1, 0.6, 0.45).mul(heat)).mul(coal).mul(0.6), 0);
      // The light from above has no edge and shows itself by what drifts in it.
      const y = uv().y, wide = y.mul(0.35).add(0.5), beam = ramp(wide, 0, p.x.abs()).pow(2.4).mul(ramp(1, 0.45, y)).mul(ramp(0, 0.12, y).mul(0.7).add(0.3)), veil = noise().sample(vec2(p.x.mul(0.22).add(s), y.mul(0.05).add(t.mul(0.03)))).r, shaft = vec4(vec3(1, 0.8, 0.52).mul(beam).mul(veil.mul(0.6).add(0.35)), beam.mul(0.05));
      const all = select(is(1), fire, select(is(2), ice, select(is(3), wind, select(is(4), earth, select(is(5), water, select(is(6), light, select(is(7), dark, select(is(8), ember, shaft)))))))); return all.mul(k).mul(clear).mul(ramp(0.25, 0.9, positionWorld.distance(cameraPosition)));
    })();
    return m;
  }
}
