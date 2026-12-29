import { InstancedBufferAttribute, Vector4, type InstancedBufferGeometry, type Mesh } from 'three/webgpu';
import { rng } from '../../sim/math.ts';
import { drawn, glaze, strip } from '../fx/env.ts';
import { noiseTexture } from '../fx/noise.ts';
import { tsl, type N } from '../post/nodes.ts';
import { surfaceAt } from './field.ts';
import { ramp } from './gpu.ts';
import { breeze, clock, tread } from './ground.ts';
import type { Shimmer } from './haze.ts';
const { attribute, cameraPosition, float, Fn, mix, mod, normalize, positionGeometry, positionWorld, select, texture, uniformArray, uv, varying, vec2, vec3, vec4 } = tsl;
const SPARKS = 420, FIRES = 6, GRAINS = 1500, BOX = 26;
const seeds = (n: number, g: InstancedBufferGeometry, k: number) => { const r = rng(k); g.instanceCount = n; g.setAttribute('mSeed', new InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, r), 4)); return attribute('mSeed', 'vec4') as N; };
/** A thin strip from `a` along `way`, always turned to the eye. */
const streak = (a: N, way: N, wide: N): N => { const side = normalize(way.cross(cameraPosition.sub(a)).add(vec3(0.0001))); return a.add(way.mul(positionGeometry.x)).add(side.mul(positionGeometry.y).mul(wide)); };

/** Sparks that climb from every fire near the player, turning in its draught and dying as they cool. */
export class Embers {
  readonly mesh: Mesh; private at = Array.from({ length: FIRES }, () => new Vector4());
  constructor() {
    const g = strip() as InstancedBufferGeometry, s = seeds(SPARKS, g, 311), m = glaze(), F = uniformArray(this.at, 'vec4') as N, cool = varying(float(0)) as N; void cool;
    const f = F.element(s.x.mul(FIRES).floor().toInt()), age = clock.mul(s.y.mul(0.28).add(0.22)).add(s.z.mul(7)).fract(), life = varying(age), size = f.w, lit = varying(size);
    const path = (t: N): N => { const turn = s.z.mul(40).add(t.mul(s.w.mul(9).add(5))), out = t.mul(1.1).add(0.18).mul(size), up = t.mul(s.w.mul(2.2).add(2.2)).mul(size.add(0.5)); return f.xyz.add(vec3(turn.cos().mul(out).mul(0.55).add(s.w.sub(0.5).mul(size)), up, turn.mul(0.83).sin().mul(out).mul(0.55).add(s.y.sub(0.5).mul(size)))).add(vec3(breeze.x, 0, breeze.y).mul(t.mul(t)).mul(0.9)); };
    m.positionNode = Fn(() => { const a = path(age).toVar(), way = path(age.add(0.012)).sub(a).toVar(), far = cameraPosition.distance(a), l = way.length().max(1e-4);
      // A hair, never a bar: a hand's breadth at the most, two dots of the screen thick at the head and nothing at the tail, however near the eye.
      const thin = far.mul(0.0011).mul(s.w.mul(0.8).add(0.6)).mul(positionGeometry.x.add(0.5).max(0).pow(0.7)).mul(select(size.greaterThan(0.01).and(far.greaterThan(0.5)), 2, 0)); return streak(a, way.div(l).mul(l.clamp(0.02, 0.085).min(far.mul(0.035))), thin); })();
    m.colorNode = Fn(() => { const head = uv().x, k = ramp(1, 0.25, life).mul(ramp(0, 0.05, life)).mul(ramp(1, 0.2, uv().y.sub(0.5).abs().mul(2))).mul(head.mul(head)).mul(ramp(1, 0.86, head)).mul(clock.mul(17).add(life.mul(60)).sin().mul(0.3).add(0.7)).mul(ramp(0, 0.1, lit)).toVar(); return vec4(mix(vec3(6, 1.5, 0.2), vec3(9, 5.5, 2.4), head.pow(6)).mul(k), k.mul(0.15)); })();
    this.mesh = drawn(g, m, 21); this.mesh.name = m.name = 'el:embers';
  }
  /** `hot`: what burns, the nearest first. */
  update(hot: readonly Shimmer[]) { const p = tread.value, near = [...hot].sort((a, b) => a.p.distanceToSquared(p) - b.p.distanceToSquared(p)); this.at.forEach((v, i) => { const h = near[i % Math.max(1, Math.min(FIRES, near.length))]; if (h && h.p.distanceToSquared(p) < 40 * 40) v.set(h.p.x, h.p.y - h.size * 0.4, h.p.z, h.size * 0.62 * Math.min(1, h.power + 0.2)); else v.set(0, -99, 0, 0); }); this.mesh.visible = near.length > 0; }
}
/** Loose snow running low before the wind: only where snow lies, thick in the gusts and gone between them. */
export class Spindrift {
  readonly mesh: Mesh;
  constructor() {
    const g = strip() as InstancedBufferGeometry, s = seeds(GRAINS, g, 877), m = glaze(), show = varying(float(0)), seen = varying(s.w);
    void show; const wind = vec3(breeze.x, 0, breeze.y), fast = wind.mul(s.w.mul(1.6).add(1.7)), eye = tread, k = Fn(() => { const p = mod(s.xz.mul(BOX).add(fast.xz.mul(clock)).sub(eye.xz).add(BOX / 2), BOX).sub(BOX / 2).add(eye.xz); return p; })();
    const at = varying(k), snow = surfaceAt(k).y, gust = texture(noiseTexture(), k.mul(0.035).sub(wind.xz.mul(clock).mul(0.045))).level(0).r, hop = s.y.pow(3).mul(0.85), thick = varying(snow.mul(ramp(0.42, 0.68, gust)).mul(ramp(0.05, 0.3, snow)));
    m.positionNode = Fn(() => { const sway = clock.mul(s.w.mul(3).add(2)).add(s.x.mul(40)).sin().mul(0.05), a = vec3(k.x, eye.y.add(snow.mul(0.42)).add(hop).add(sway).add(0.02), k.y); return streak(a, fast.mul(0.05).add(vec3(0, sway.mul(0.5), 0)), cameraPosition.distance(a).mul(0.0014).max(0.005).mul(s.w.add(0.6))); })();
    m.colorNode = Fn(() => { const d = at.sub(eye.xz).length(), a = thick.mul(ramp(BOX / 2, BOX * 0.3, d)).mul(ramp(1, 0.1, uv().y.sub(0.5).abs().mul(2))).mul(ramp(0, 0.3, uv().x)).mul(ramp(1, 0.7, uv().x)).mul(ramp(0.4, 1.4, positionWorld.distance(cameraPosition))).mul(seen.mul(0.5).add(0.35)).toVar(); return vec4(vec3(0.62, 0.72, 0.9).mul(a), a.mul(0.6)); })();
    this.mesh = drawn(g, m, 21); this.mesh.name = m.name = 'el:spindrift'; void vec2;
  }
}
