import { InstancedBufferAttribute, Vector3, Vector4, type Mesh, type Node } from 'three/webgpu';
import { abs, attribute, cameraPosition, exp, float, Fn, max, mix, mod, normalize, positionGeometry, positionLocal, positionWorld, select, step, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { rng } from '../../../sim/math.ts';
import type { V3 } from '../../../sim/types.ts';
import { sceneDistance } from '../../elements/screen.ts';
import { camRight, camUp, drawn, glaze, noise, ramp, strip, type Env } from '../../fx/env.ts';

const seeds = (n: number, r: () => number) => new InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, r), 4);

/** What he stands in, and stands hidden in: banks of it as tall as he is. The horn tears it off him from the mouth outwards. Laid in his own frame. */
export class Mist {
  mesh: Mesh; /** Seconds since the horn blew it away; under 0 it hangs. */ readonly blown = uniform(-1); /** How much there is at all. */ readonly much = uniform(1); /** The kiln behind it: where, and how bright. */ readonly heat = uniform(new Vector4(0, 14, 0, 0)); private E: Env; private cos: number; private sin: number;
  /** `yaw`: how his frame is turned in the world. */
  constructor(E: Env, yaw: number) {
    this.cos = Math.cos(yaw); this.sin = Math.sin(yaw); this.E = E; const n = 74, r = rng(311), g = strip(), at = new Float32Array(n * 4), s = seeds(n, r); g.instanceCount = n;
    for (let i = 0; i < n; i++) {
      // A third lies in the well for good. Of the rest most stands between him and whoever comes.
      const low = i % 3 === 0, a = (r() - 0.5) * (low ? 6.283 : 3.6), d = low ? 8 + r() * 24 : 10 + r() * 14; at.set([Math.sin(a) * d * (low ? 1 : 1.5), low ? -7 - r() * 6 : 1 + r() ** 1.2 * 34, low ? Math.cos(a) * d * 0.8 - 8 : Math.cos(a) * d - 2, low ? 1 : 0], i * 4);
    }
    g.setAttribute('mAt', new InstancedBufferAttribute(at, 4)); g.setAttribute('mSeed', s); const m = this.material(); this.mesh = drawn(g, m, 15);
  }
  private material() {
    const E = this.E, m = glaze(), at = attribute<'vec4'>('mAt', 'vec4'), seed = attribute<'vec4'>('mSeed', 'vec4'), low = varying(at.w), s = varying(seed), gone = varying(float(0)), mid = varying(at.xyz);
    m.positionNode = Fn(() => {
      const t = max(this.blown.sub(seed.x.mul(0.35)), 0).mul(at.w.oneMinus()).toVar(), off = at.xyz.sub(vec3(0, 20, 2)), way = normalize(off.mul(vec3(1, 0.55, 1)).add(vec3(0, 0, 9))), far = exp(t.mul(-1.5)).oneMinus().mul(seed.y.mul(30).add(34));
      gone.assign(exp(t.mul(-1.7)).mul(select(at.w.greaterThan(0.5), 1, this.much))); const sway = vec3(E.clock.mul(0.09).add(seed.z.mul(6.3)).sin().mul(3.4), E.clock.mul(0.13).add(seed.x.mul(6.3)).sin().mul(0.9), E.clock.mul(0.07).add(seed.w.mul(6.3)).cos().mul(2));
      const p = at.xyz.add(way.mul(far)).add(sway).toVar(); mid.assign(p); const size = mix(float(15), float(21), seed.w).mul(t.mul(0.3).min(0.8).add(1)).mul(select(at.w.greaterThan(0.5), 1.15, 1)), q = positionGeometry.xy, a = seed.y.sub(0.5).mul(0.8), R = camRight(), U = camUp(), mine = (v: typeof R) => vec3(v.x.mul(this.cos).sub(v.z.mul(this.sin)), v.y, v.x.mul(this.sin).add(v.z.mul(this.cos)));
      return p.add(mine(R).mul(q.x.mul(a.cos()).sub(q.y.mul(a.sin())).mul(1.5)).add(mine(U).mul(q.x.mul(a.sin()).add(q.y.mul(a.cos())))).mul(size));
    })();
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(2).toVar(), r = p.length(), o = vec2(s.x.mul(5.3), s.y.mul(3.7)), t = E.clock, n = noise().sample(uv().mul(vec2(0.34, 0.2)).add(o).add(vec2(t.mul(0.006), 0))).r.toVar(), f = noise().sample(uv().mul(vec2(0.8, 0.44)).add(o.yx).sub(vec2(t.mul(0.011), t.mul(0.004)))).g, over = noise().sample(uv().mul(vec2(0.34, 0.2)).add(o).add(vec2(t.mul(0.006), 0.03))).r;
      const mass = r.oneMinus().mul(1.1).add(n.sub(0.5).mul(0.95)).add(f.sub(0.5).mul(0.35)), d = positionWorld.distance(cameraPosition).toVar(), soft = ramp(0, 6, sceneDistance(cameraPosition).sub(d)), near = ramp(3, 13, d);
      const a = ramp(0.08, 0.95, mass).mul(ramp(1, 0.55, r)).mul(gone).mul(soft).mul(near).mul(select(low.greaterThan(0.5), 0.5, 0.62)).toVar();
      const lit = n.sub(over).mul(3.2).add(0.55).clamp(0.12, 1.5), moon = mix(E.fog.mul(0.85), mix(E.ambient, E.key, 0.42).mul(0.34), lit.mul(ramp(-6, 30, mid.y).mul(0.75).add(0.25))), glow = E.accent.mul(this.heat.w).mul(exp(positionLocal.distance(this.heat.xyz).mul(-0.085)));
      return vec4(moon.add(glow.mul(lit.mul(0.8).add(0.2))).add(E.accent.mul(low).mul(0.05)).mul(a), a);
    })();
    return m;
  }
}

/** A breath that can be seen: a wall of struck air, ash drawn out into needles, and the dust coming off the flags in sheets. Behind what shelters him the air stands still, and the needles part round it. In world coordinates. */
export class Gale {
  streaks: Mesh; front: Mesh;
  private dir = uniform(new Vector3(0, 0, 1)); private force = uniform(0); private run = uniform(0); private calm = uniform(new Vector4(0, 0, 0, 0)); private floor = uniform(0); private from = uniform(new Vector3()); private wave = uniform(9); private power = uniform(0); private span = uniform(1.3); private E: Env;
  constructor(E: Env) {
    this.E = E; const n = 560, g = strip(6), r = rng(77); g.instanceCount = n; g.setAttribute('gSeed', seeds(n, r)); this.streaks = drawn(g, this.needles(), 14); this.streaks.visible = false;
    const w = strip(64, 1); w.instanceCount = 2; w.setAttribute('gSeed', seeds(2, r)); this.front = drawn(w, this.wall(), 16); this.front.visible = false;
  }
  /** `p`: whence, `span`: half the angle it covers, 3.15 for all round. */
  burst(p: V3, x: number, z: number, floor: number, power: number, span = 1.3) { this.from.value.set(p.x, p.y, p.z); this.dir.value.set(x, 0, z).normalize(); this.floor.value = floor; this.power.value = power; this.span.value = span; this.wave.value = 0; }
  /** `force` -1 drawn in to 1 blown out, along `x`, `z`. `lee`: how large the still place round `at` is, in metres. */
  update(dt: number, force: number, x: number, z: number, floor: number, at: V3, lee: number) {
    const f = this.force, k = 1 - Math.exp(-dt * (Math.abs(force) > Math.abs(f.value) ? 14 : 3)); f.value += (force - f.value) * k; if (force) { this.dir.value.set(x, 0, z).normalize(); this.floor.value = floor; } this.run.value = (this.run.value + dt * (f.value * 62 + Math.sign(f.value) * 4)) % 5760; const c = this.calm.value; c.x = at.x; c.y = at.y; c.z = at.z; c.w += (lee - c.w) * (1 - Math.exp(-dt * 9));
    this.streaks.visible = Math.abs(f.value) > 0.02; this.wave.value += dt; this.front.visible = this.wave.value < 1.25;
  }
  private needles() {
    const E = this.E, m = glaze(), seed = attribute<'vec4'>('gSeed', 'vec4'), s = varying(seed), kind = varying(float(0)), hush = varying(float(1)), BX = 48, BY = 17;
    m.positionNode = Fn(() => {
      const f = this.dir, side = vec3(f.z, 0, f.x.negate()), flat = seed.w.lessThan(0.13).toVar(), q = positionGeometry.xy, eye = cameraPosition, pace = seed.w.mul(0.5).add(0.75); kind.assign(select(flat, 1, 0));
      const u = mod(seed.x.mul(BX).add(this.run.mul(pace)).sub(eye.dot(f)).add(BX / 2 - 12), BX).sub(BX / 2 - 12).toVar(), v = mod(seed.y.mul(BX).sub(eye.dot(side)).add(BX / 2), BX).sub(BX / 2).toVar(), h = select(flat, seed.z.mul(0.7).add(0.12), seed.z.pow(1.5).mul(BY).add(0.15));
      const p = f.mul(u.add(eye.dot(f))).add(side.mul(v.add(eye.dot(side)))).add(vec3(0, this.floor.add(h), 0)).toVar();
      // Round the still place, and closing again a good way down the wind.
      const c = this.calm, rel = p.sub(c.xyz), al = rel.dot(f).toVar(), ac = rel.dot(side).toVar(), girth = c.w.mul(ramp(c.w.mul(-2.2), c.w.mul(-0.3), al)).mul(ramp(c.w.mul(6), c.w, al)).mul(ramp(c.w.mul(2.4), c.w.mul(1.2), h.sub(c.y.sub(this.floor)))).toVar(), push = max(girth.sub(ac.abs()), 0);
      p.addAssign(side.mul(select(ac.greaterThan(0), 1, -1)).mul(push.mul(1.05)).add(vec3(0, push.mul(0.35), 0))); hush.assign(ramp(girth.mul(1.02).add(0.001), girth.mul(0.55), ac.abs()).mul(step(0.05, girth)).oneMinus());
      const amt = abs(this.force), long = select(flat, seed.x.mul(5).add(7), seed.x.mul(3.2).add(1.3)).mul(amt.mul(0.8).add(0.2)), wide = select(flat, seed.y.mul(2.4).add(2.6), max(seed.x.mul(0.035).add(0.014), eye.distance(p).mul(0.0022))), across = normalize(f.cross(eye.sub(p)).add(vec3(0.0001, 0.0001, 0))), wave = q.x.mul(5).add(seed.z.mul(20)).add(E.clock.mul(9)).sin();
      return p.add(f.mul(q.x.mul(long))).add(select(flat, side, across).mul(q.y.mul(wide))).add(vec3(0, select(flat, wave.mul(0.12), float(0)), 0));
    })();
    m.colorNode = Fn(() => {
      const x = uv().x.toVar(), y = uv().y.sub(0.5).mul(2).toVar(), d = positionWorld.distance(cameraPosition), amt = abs(this.force), edge = ramp(BX * 0.5, BX * 0.3, d).mul(ramp(0.7, 2.6, d)), pale = mix(E.ambient, E.key, 0.5);
      const hot = step(0.86, s.z), a = ramp(1, 0, y.abs()).mul(ramp(0, 0.75, x)).mul(ramp(1, 0.86, x)).mul(edge).mul(hush).mul(amt).mul(s.y.mul(0.5).add(0.16)), needle = mix(vec4(pale.mul(a).mul(0.9), a.mul(0.55)), vec4(E.accent.mul(a).mul(3.4), 0), hot);
      // Sheets: torn lengthways, thick at the head and combed out behind.
      const n = noise().sample(vec2(x.mul(0.35).sub(E.clock.mul(1.1)).add(s.x.mul(9)), y.mul(0.17).add(s.y.mul(7)))), b = ramp(0.38, 0.85, n.r.mul(0.6).add(n.b.mul(0.55))).mul(ramp(1, 0.25, y.abs())).mul(ramp(0, 0.4, x)).mul(ramp(1, 0.75, x)).mul(edge).mul(hush).mul(amt).mul(0.62), sheet = vec4(mix(E.fog, pale.mul(0.62), 0.75).mul(b).mul(n.g.mul(0.9).add(0.45)), b);
      return select(kind.greaterThan(0.5), sheet, needle);
    })();
    return m;
  }
  /** The front itself, twice over: a low skirt that tears the dust up, and behind it a tall thin wall that only bends the light of things. */
  private wall() {
    const E = this.E, m = glaze(), seed = attribute<'vec4'>('gSeed', 'vec4'), which = varying(step(seed.x, 0.5)), t = this.wave;
    const R = exp(t.mul(-1.5)).oneMinus().mul(78).add(3);
    m.positionNode = Fn(() => { const q = positionGeometry.xy, a = q.x.mul(2).mul(this.span), f = this.dir, side = vec3(f.z, 0, f.x.negate()), w = f.mul(a.cos()).add(side.mul(a.sin())), up = q.y.add(0.5), k = step(seed.x, 0.5), r = R.sub(k.mul(4)), tall = mix(float(3.2), float(15), k).mul(t.mul(1.4).add(0.5).min(1.4)); return vec3(this.from.x, this.floor, this.from.z).add(w.mul(r.add(up.mul(up).mul(k.mul(-5).add(2.2))))).add(vec3(0, up.mul(tall).sub(0.1), 0)); })();
    m.colorNode = Fn(() => {
      const x = uv().x.toVar(), y = uv().y.toVar(), wide = x.mul(this.span).mul(2.4), n = noise().sample(vec2(wide, y.mul(0.35).sub(t.mul(0.9)))).toVar(), lines = noise().sample(vec2(wide.mul(3.1), y.mul(0.06).sub(t.mul(0.3)))).b, life = ramp(1.2, 0.25, t).mul(ramp(0, 0.04, t)).mul(this.power), ends = select(this.span.greaterThan(3), float(1), ramp(0, 0.12, x).mul(ramp(1, 0.88, x))), lens = ramp(1.5, 7, positionWorld.distance(cameraPosition));
      const skirt = ramp(0.2, 0.75, n.r.add(y.oneMinus().mul(0.45)).sub(y.mul(0.5))).mul(ramp(1, 0.4, y)).mul(0.9), high = ramp(0.45, 0.95, lines).mul(ramp(1, 0.1, y)).mul(ramp(0, 0.12, y)).mul(0.05), pale = mix(E.ambient, E.key, 0.55);
      const a = mix(skirt, high, which).mul(life).mul(ends).mul(lens).toVar(); return vec4(pale.mul(mix(n.g.mul(0.8).add(0.25), float(0.9), which)).mul(a), a.mul(mix(float(0.95), float(0.25), which)));
    })();
    return m;
  }
}

/** "And all the arrows fell upon them filled with blood." It comes down with them and does not stop with them. In world coordinates. */
export class Blood {
  mesh: Mesh; private much = uniform(0); private floor = uniform(0); private E: Env;
  constructor(E: Env) { this.E = E; const n = 820, g = strip(), r = rng(9); g.instanceCount = n; g.setAttribute('bSeed', seeds(n, r)); this.mesh = drawn(g, this.material(), 13); this.mesh.visible = false; }
  update(dt: number, much: number, floor: number) { const m = this.much; m.value += (much - m.value) * (1 - Math.exp(-dt * (much > m.value ? 1.6 : 0.8))); this.floor.value = floor; this.mesh.visible = m.value > 0.02; }
  private material() {
    const E = this.E, m = glaze(), seed = attribute<'vec4'>('bSeed', 'vec4'), splash = varying(step(seed.w, 0.26)), age = varying(float(0)), B = 42, H = 20;
    m.positionNode = Fn(() => {
      const eye = cameraPosition, q = positionGeometry.xy, on = step(seed.x, this.much), low = seed.w.lessThan(0.26), way = normalize(vec3(0.13, -1, 0.07)), beat = E.clock.mul(2.3).add(seed.x.mul(9)), cell = beat.floor(), hop = fractOf(cell.mul(0.618).add(seed.y));
      const w = vec3(mod(seed.y.mul(B).add(select(low, hop.mul(17), float(0))).sub(eye.x).add(B / 2), B).sub(B / 2).add(eye.x), float(0), mod(seed.z.mul(B).add(select(low, hop.mul(29), float(0))).sub(eye.z).add(B / 2), B).sub(B / 2).add(eye.z)).toVar();
      const fall = mod(seed.x.mul(H * 7.3).sub(E.clock.mul(seed.w.mul(8).add(25))).sub(eye.y).add(H / 2), H).sub(H / 2).add(eye.y); age.assign(beat.sub(cell));
      const p = vec3(w.x, fall, w.z), side = normalize(way.cross(eye.sub(p)).add(vec3(0.0001, 0, 0))), drop = p.add(way.mul(q.x.mul(seed.y.mul(0.9).add(1.1)))).add(side.mul(q.y.mul(max(seed.y.mul(0.012).add(0.012), eye.distance(p).mul(0.002)))));
      const r = age.mul(0.5).add(0.12), crown = w.add(vec3(0, this.floor.add(0.03), 0)).add(camRight().mul(q.x.mul(r))).add(vec3(0, q.y.add(0.5).mul(r).mul(0.8), 0)); return mix(eye, select(low, crown, drop), on);
    })();
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(2), d = positionWorld.distance(cameraPosition), edge = ramp(B * 0.5, B * 0.3, d).mul(ramp(0.6, 2, d)), wet = mix(E.ambient, E.key, 0.6), above = ramp(-0.1, 0.05, positionWorld.y.sub(this.floor)), a = ramp(1, 0.1, p.y.abs()).mul(ramp(0, 0.4, uv().x)).mul(edge).mul(above).mul(0.72).toVar();
      const drop = vec4(vec3(0.3, 0.008, 0.008).add(wet.mul(vec3(0.34, 0.1, 0.1)).mul(ramp(0.5, 0, p.y.abs()))).mul(a), a);
      const y = uv().y, crown = ramp(0.22, 0.02, p.x.abs().sub(y.mul(0.55).add(0.2)).abs()).mul(ramp(1, 0.3, y.add(age.mul(0.6)))).add(ramp(0.2, 0, y).mul(ramp(0.9, 0.5, p.x.abs()))).min(1).mul(age.oneMinus()).mul(edge).mul(0.7);
      return select(splash.greaterThan(0.5), vec4(vec3(0.34, 0.012, 0.012).add(wet.mul(0.1)).mul(crown), crown), drop);
    })();
    return m;
  }
}
const fractOf = (x: Node<'float'>) => x.sub(x.floor());
