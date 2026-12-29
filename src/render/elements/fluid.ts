import { Vector3, Vector4, type WebGPURenderer } from 'three/webgpu';
import { tsl, type N } from '../post/nodes.ts';
import { noiseTexture } from '../fx/noise.ts';
import { ramp, Step, Twin } from './gpu.ts';
const { cross, exp, float, floor, Fn, length, max, min, mix, mod, normalize, select, texture, uniform, uniformArray, uv, vec2, vec3, vec4 } = tsl;

export interface Grid { x: number; y: number; z: number; /** Layers of the volume side by side in its picture. */ cols: number }
export const FINE: Grid = { x: 48, y: 76, z: 48, cols: 10 }, COARSE: Grid = { x: 36, y: 60, z: 36, cols: 10 };
/** Fires are worked out thirty times a second. A little under, so that at sixty frames it is every other one. */
export const BEAT = 1 / 33, /** The longest step that still looks right. */ LONG = 1 / 24;
const SOURCES = 8, BODIES = 5;

/**
 * Fire as a gas in a box. Hot gas rises, drags the air round it into rolls, and is held together by pressure (stable fluids: advect, confine
 * vorticity, project). Fuel burns to heat, heat fades to soot. Bodies push the air as they pass, so a fire leans away from a blade or a runner.
 * The volume lives as horizontal layers laid out in one flat picture.
 */
export class Fluid {
  /** Metres: middle of the floor of the box, and its size. */
  readonly at = uniform(new Vector3()); readonly size = uniform(new Vector3(4, 6.3, 4));
  /** Air moving through the box, m/s. */
  readonly wind = uniform(new Vector3());
  /** How fast heat rises, how restless the air is, how quickly flame cools, and how much soot it leaves. */
  readonly lift = uniform(15); readonly unrest = uniform(1); readonly cool = uniform(1.15); readonly soot = uniform(0.5);
  /** Metres, world space: xyz and radius; and heat 0 to 1.5, gas speed upwards, flicker seed. */
  readonly sources = Array.from({ length: SOURCES }, () => new Vector4(0, 0, 0, 0)); readonly power = Array.from({ length: SOURCES }, () => new Vector4(0, 0, 0, 0));
  readonly bodies = Array.from({ length: BODIES }, () => new Vector4(0, 0, 0, 0)); readonly motion = Array.from({ length: BODIES }, () => new Vector4(0, 0, 0, 0));
  private vel: Twin; private gas: Twin; private prs: Twin; private spin: Twin; private steps: Record<'curl' | 'push' | 'div' | 'relax' | 'project' | 'burn', Step>; private time = uniform(0); private dt = uniform(1 / 60); private shift = uniform(new Vector3()); private rows: number; private iters: number;
  readonly g: Grid; constructor(g: Grid = FINE, iters = 10) {
    this.g = g; this.iters = iters; this.rows = Math.ceil(g.y / g.cols); const w = g.x * g.cols, h = g.z * this.rows; this.vel = new Twin(w, h); this.gas = new Twin(w, h); this.prs = new Twin(w, h); this.spin = new Twin(w, h);
    const { dt, time } = this, cell = this.size.x.div(g.x), px = vec3(1 / g.x, 1 / g.y, 1 / g.z);
    const src = uniformArray(this.sources, 'vec4'), pow = uniformArray(this.power, 'vec4'), bod = uniformArray(this.bodies, 'vec4'), mot = uniformArray(this.motion, 'vec4');
    /** Where in the box this texel is, 0 to 1. */
    const here = () => { const p = uv().mul(vec2(w, h)), c = floor(p.x.div(g.x)), r = floor(p.y.div(g.z)); return vec3(p.x.sub(c.mul(g.x)).div(g.x), r.mul(g.cols).add(c).add(0.5).div(g.y), p.y.sub(r.mul(g.z)).div(g.z)); };
    const six = (t: N, p: N) => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(([x, y, z]) => this.layer(t, p.add(px.mul(vec3(x, y, z)))));
    const grain = (p: N, k: number) => texture(noiseTexture(), p.xz.mul(k).add(vec2(p.y.mul(k * 0.7).sub(time.mul(0.31)), p.y.mul(k * 1.1).add(time.mul(0.17)))));
    const curl = Fn(() => { const p = here().toVar(), [a, b, c, d, e, f] = six(this.vel.node, p), v = vec3(e.y.sub(f.y).negate().add(c.z.sub(d.z)), a.z.sub(b.z).negate().add(e.x.sub(f.x)), c.x.sub(d.x).negate().add(a.y.sub(b.y))).div(cell.mul(2)).toVar(); return vec4(v, length(v)); })();
    const push = Fn(() => {
      const p = here().toVar(), v0 = this.layer(this.vel.node, p).xyz, from = p.sub(v0.mul(dt).div(this.size)).add(this.shift).toVar(), v = this.sample(this.vel.node, from).xyz.toVar(), s = this.layer(this.gas.node, p).toVar();
      // Rolls that the coarse grid would smear away are spun back up.
      const [a, b, c, d, e, f] = six(this.spin.node, p), eta = vec3(a.w.sub(b.w), c.w.sub(d.w), e.w.sub(f.w)).toVar(), n = eta.div(length(eta).add(0.001)); v.addAssign(cross(n, this.layer(this.spin.node, p).xyz).mul(cell).mul(this.unrest.mul(5)).mul(dt).mul(ramp(0, 0.2, s.x.add(s.y))));
      v.y.addAssign(s.x.mul(this.lift).sub(s.y.mul(0.25)).mul(dt));
      const w0 = this.world(p).toVar(), g1 = grain(w0, 0.23), g2 = grain(w0.add(7.7), 0.61); v.addAssign(vec3(g1.r.sub(g2.g), g2.r.sub(g1.g).mul(0.4), g1.g.sub(g2.r)).mul(this.unrest).mul(34).mul(dt).mul(s.x.min(1)));
      // The air outside keeps moving through, a little slower near the ground.
      const edge = ramp(0.14, 0, min(min(p.x, p.x.oneMinus()), min(p.z, p.z.oneMinus()))); v.assign(mix(v, this.wind.mul(p.y.mul(0.8).add(0.35)), max(edge, dt.mul(1.32))));
      for (let i = 0; i < SOURCES; i++) { const q = src.element(i), k = pow.element(i), o = w0.sub(q.xyz).toVar(), r = max(q.w, 0.001), d2 = length(vec3(o.x, o.y.mul(1.6), o.z)).div(r); v.y.assign(mix(v.y, k.y, ramp(1, 0.4, d2).mul(k.x.greaterThan(0).select(0.35, 0)))); }
      for (let i = 0; i < BODIES; i++) { const q = bod.element(i), m = mot.element(i), o = w0.sub(q.xyz).toVar(); o.y.mulAssign(m.w); const r = max(q.w, 0.001), d2 = length(o).div(r); v.assign(mix(v, m.xyz.add(normalize(o.add(0.0001)).mul(0.6)), ramp(1.35, 0.7, d2).mul(q.w.greaterThan(0).select(1, 0)))); }
      return vec4(v.clamp(-18, 18), 0);
    })();
    const wall = (p: N) => ramp(0, 0.001, p.y.sub(px.y.mul(0.5)));
    const div = Fn(() => { const p = here().toVar(), [a, b, c, d, e, f] = six(this.vel.node, p); return vec4(this.layer(this.prs.node, p).r.mul(0.85), a.x.sub(b.x).add(c.y.sub(d.y.mul(wall(p.sub(vec3(0, px.y, 0))))).add(e.z.sub(f.z))).mul(cell).mul(0.5), 0, 0); })();
    const relax = Fn(() => { const p = here().toVar(), o = this.layer(this.prs.node, p).toVar(), n = six(this.prs.node, p); const e = min(min(p.x, p.x.oneMinus()), min(p.z, min(p.z.oneMinus(), p.y.oneMinus()))); return vec4(n.reduce((s: N, t: N) => s.add(t.r), float(0)).sub(o.g).div(6).mul(e.greaterThan(1.2 / g.x).select(1, 0)), o.g, 0, 0); })(); // open to the air on every side but the floor
    const project = Fn(() => { const p = here().toVar(), [a, b, c, d, e, f] = six(this.prs.node, p), v = this.layer(this.vel.node, p).xyz.sub(vec3(a.r.sub(b.r), c.r.sub(d.r), e.r.sub(f.r)).div(cell.mul(2))).toVar(); v.y.assign(select(p.y.lessThan(px.y), max(v.y, 0), v.y)); return vec4(v, 0); })();
    const burn = Fn(() => {
      const p = here().toVar(), v = this.layer(this.vel.node, p).xyz, from = p.sub(v.mul(dt).div(this.size)).add(this.shift).toVar(), s = this.sample(this.gas.node, from).toVar();
      const heat = s.x.toVar(), smoke = s.y.toVar(), fuel = s.z.toVar(), used = min(fuel, dt.mul(1.5)).mul(ramp(0.02, 0.2, heat));
      fuel.subAssign(used); heat.addAssign(used.mul(1.6)); const lost = heat.mul(heat).mul(0.55).add(0.35).mul(this.cool).mul(dt).min(heat).toVar(); heat.subAssign(lost); smoke.addAssign(lost.mul(this.soot).mul(ramp(0.75, 0.15, heat))); smoke.mulAssign(exp(dt.mul(-0.55)));
      const w0 = this.world(p).toVar(), g1 = grain(w0.mul(vec3(1, 0.4, 1)), 0.34).r;
      for (let i = 0; i < SOURCES; i++) { const q = src.element(i), k = pow.element(i), o = w0.sub(q.xyz), r = max(q.w, 0.001), d = length(vec3(o.x, o.y.mul(1.8), o.z)).div(r), m = ramp(1, 0.55, d.add(g1.sub(0.42).mul(1.7))).mul(k.x); heat.assign(max(heat, m)); fuel.assign(max(fuel, m.mul(0.75))); }
      const e = min(min(p.x, p.x.oneMinus()), min(p.z, p.z.oneMinus())).mul(g.x), edge = ramp(0.5, 4, e).mul(ramp(1, 0.88, p.y)), out = from.sub(0.5).abs(), kept = select(max(out.x, max(out.y, out.z)).greaterThan(0.5), 0, 1);
      return vec4(vec3(heat, smoke, fuel).mul(mix(1, edge, 0.3)).mul(kept).max(0), 1);
    })();
    this.steps = { curl: new Step('curl', curl), push: new Step('push', push), div: new Step('div', div), relax: new Step('relax', relax), project: new Step('project', project), burn: new Step('burn', burn) };
  }
  world(p: N): N { return p.sub(vec3(0.5, 0, 0.5)).mul(this.size).add(this.at); }
  box(w: N): N { return w.sub(this.at).div(this.size).add(vec3(0.5, 0, 0.5)); }
  /** Nearest layer: exact at texel centres, and cheap. */
  private layer(t: N, p: N): N { const g = this.g, j = floor(p.y.mul(g.y)).clamp(0, g.y - 1); return this.slice(t, p, j); }
  private slice(t: N, p: N, j: N): N { const g = this.g, c = mod(j, g.cols), r = floor(j.add(0.01).div(g.cols)); return t.sample(vec2(c.add(p.x.clamp(0.5 / g.x, 1 - 0.5 / g.x)).div(g.cols), r.add(p.z.clamp(0.5 / g.z, 1 - 0.5 / g.z)).div(this.rows))); }
  private sample(t: N, p: N): N { const g = this.g, y = p.y.mul(g.y).sub(0.5).clamp(0, g.y - 1.001).toVar(), j = floor(y).toVar(); return mix(this.slice(t, p, j), this.slice(t, p, j.add(1)), y.sub(j)); }
  /** Heat, soot, unburnt fuel at a point in the box, 0 to 1 on each side. */
  gasAt(p: N): N { return this.sample(this.gas.node, p); }
  /** Moves the box and carries the gas with it, so a fire can travel. */
  private last = new Vector3(NaN); step(r: WebGPURenderer, dt: number) {
    const a = this.at.value, s = this.size.value; if (Number.isNaN(this.last.x) || this.last.distanceTo(a) > s.x) this.shift.value.set(this.last.x === this.last.x ? 9 : 0, 0, 0); else this.shift.value.subVectors(a, this.last).divide(s); this.last.copy(a);
    this.dt.value = dt; this.time.value = (this.time.value + dt) % 1000; const q = this.steps;
    q.curl.into(r, this.spin); q.push.into(r, this.vel); q.div.into(r, this.prs); for (let i = 0; i < this.iters; i++) q.relax.into(r, this.prs); q.project.into(r, this.vel); this.shift.value.multiplyScalar(1); q.burn.into(r, this.gas); this.shift.value.set(0, 0, 0);
  }
  dispose() { for (const t of [this.vel, this.gas, this.prs, this.spin]) t.dispose(); for (const s of Object.values(this.steps)) s.dispose(); }
}
