import { Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardNodeMaterial, Vector3, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Emperor } from '../../../sim/guardians/emperor.ts';
import { E, FLOES } from '../../../sim/guardians/emperor/plan.ts';
import type { V3 } from '../../../sim/types.ts';
import { clamp } from '../../../sim/math.ts';
import { shard } from './storm-hits.ts';
import { drawn, glaze, noise as haze, ramp as soft, strip } from '../../fx/env.ts';
type N = any; const { attribute, cos, cross, float, floor, Fn, fract, max, mix, normalize, positionGeometry, select, sin, step, transformNormalToView, uniform, uniformArray, uv, varying, vec2, vec3, vec4 } = TSL as unknown as Record<keyof typeof TSL, N>;
const noise = haze as () => N, ramp = soft as (a: N, b: N, x: N) => N;

const MANY = 5200, PUFFS = 520, SHARDS = 150, SHEETS = 5, STAND = 4;
const seeds = (n: number, k: number) => { const a = new Float32Array(n * 4); let s = k; for (let i = 0; i < a.length; i++) { s = (s * 16807) % 2147483647; a[i] = s / 2147483647; } return new InstancedBufferAttribute(a, 4); };
/** Three winds that are three weathers (34.51-52), in his own frame. All of it is laid out at the start and moved by its shaders: how far the air has run, where the front stands, and the ice that is up. */
export class Winds {
  readonly root = new Group(); /** Where the front is along Z. */ front = 0;
  private W = uniform(new Vector3(0, 0, 0)) as N; private air = uniform(new Vector3()) as N; private run = uniform(new Vector3()) as N; private way = uniform(new Vector3(0, 0, 1)) as N; private F = uniform(new Vector3()) as N; private eye = uniform(new Vector3()) as N; private T = uniform(0) as N;
  /** Speed 0 to 1; where the front is; how much hangs in still air, 0 to 1; how far the front has raised itself. */ private s = uniform(new Vector4(0, 0, 0.3, 0)) as N;
  private stands = Array.from({ length: STAND }, () => new Vector4(0, -999, 0, 0)); private L = uniformArray(this.stands as never, 'vec4') as N; private meshes: Mesh[]; private wall: Mesh; private puffs: Mesh; private mat: Mesh; private ice: Mesh; private t = 0; private beat = ''; private near = 300; private blown = false;
  constructor(seen: Mesh['onBeforeRender']) {
    this.meshes = [this.mat = this.drift(), this.wall = this.sheets(), this.streaks(), this.puffs = this.plumes(), this.ice = this.shards()]; for (const m of this.meshes) { m.name = 'emperor-wind'; m.onBeforeRender = seen; this.root.add(m); }
  }
  /** What each wind is made of, in the light of its hour. `r`: a throw of the dice for each piece. */
  private hue(r: N): N { const W = this.W, sum = W.x.add(W.y).add(W.z).max(0.001), a = W.x.div(sum), b = W.y.div(sum).add(a); return select(r.lessThan(a), vec3(0.92, 0.92, 0.87), select(r.lessThan(b), vec3(1, 0.3, 0.16), vec3(0.1, 0.2, 0.2))); }
  /** Over 0 where one of the standing floes keeps the wind off: how deep in its lee. */
  private lee(p: N): N { let k: N = float(0); for (let i = 0; i < STAND; i++) { const q = this.L.element(i), z = p.z.sub(q.y); k = k.max(ramp(E.floe.w / 2 + 0.7, E.floe.w / 2 - 0.9, p.x.sub(q.x).abs()).mul(ramp(-E.floe.d - 1.5, -E.floe.d + 1, z)).mul(ramp(17, 5, z)).mul(q.w)); } return k; }
  /** Snow, sleet, embers and motes: the same grains hang when the air is still and are drawn out into lines by its speed. */
  private streaks() {
    const g = strip(), m = glaze(), S = attribute('iS', 'vec4'), B = vec3(58, 22, 74), vq = varying(uv()), vc = varying(vec3(0)), va = varying(float(0)); g.setAttribute('iS', seeds(MANY, 77)); g.instanceCount = MANY; m.name = 'emperor:grains';
    m.positionNode = Fn(() => {
      const { s, F, T } = this, own = fract(S.w.mul(17.3)), fast = own.mul(0.5).add(0.75), F0 = F.add(vec3(0, 5, -12).mul(this.way.z)), adv = this.run.mul(fast), c = F0.add(fract(S.xyz.add(adv.sub(F0).div(B))).sub(0.5).mul(B)).toVar();
      c.addAssign(vec3(sin(T.mul(own.mul(0.9).add(0.4)).add(S.x.mul(40))), sin(T.mul(own.add(0.3)).add(S.y.mul(50))).mul(0.5), sin(T.mul(0.7).add(S.z.mul(60)))).mul(s.x.oneMinus().mul(0.5).add(0.1)));
      // Over the lip of the ice that stands, never through it.
      const k = this.lee(c).mul(this.way.z), top = float(E.floe.lift + 0.5); c.y.assign(mix(c.y, max(c.y, top.add(c.y.max(0).mul(0.7))), k));
      const here = ramp(s.y.add(3), s.y.sub(9), c.z), sp = s.x.mul(here), far = c.distance(this.eye).toVar(), hot = step(0.86, own).mul(this.hue(S.w).x.sub(this.hue(S.w).z).greaterThan(0.5).select(float(1), float(0))), d = normalize(this.way.add(vec3(sin(S.x.mul(90).add(T.mul(3))).mul(0.07), sin(S.y.mul(70).add(T.mul(4))).mul(0.07).sub(0.04), 0))), len = sp.mul(own.mul(1.3).add(0.7)).mul(mix(1, 0.35, hot)), r = max(float(0.011).add(S.y.mul(0.017)).mul(mix(1, 1.5, hot)), far.mul(0.00085)) as N, side = normalize(cross(d, this.eye.sub(c)));
      const some = step(S.w, max(s.z, sp)), keep = some.mul(ramp(0.9, 2.6, far)).mul(ramp(-0.2, 0.05, c.y).max(this.way.y)), hue = this.hue(S.w);
      vc.assign(mix(hue.mul(this.air).mul(1.25), vec3(5, 1.5, 0.3), hot)); va.assign(keep.mul(mix(0.85, 0.5, sp)).mul(ramp(44, 24, far))); return c.add(d.mul(positionGeometry.x.mul(len.add(r.mul(2)))).mul(keep.greaterThan(0).select(float(1), float(0)))).add(side.mul(positionGeometry.y.mul(r).mul(2).mul(keep.greaterThan(0).select(float(1), float(0)))));
    })();
    m.colorNode = Fn(() => { const p = vq.sub(0.5).mul(2), a = ramp(1, 0.2, p.y.abs()).mul(ramp(1, 0.3, p.x.abs())).mul(va); return vec4(vc.mul(a), a.mul(0.8)); })(); return drawn(g, m, 21);
  }
  /** The front: walls of driven snow a hundred feet high, one behind another, that come over the lake with their feet running ahead of them. */
  private sheets() {
    const g = strip(64, 14), m = glaze(), S = attribute('iS', 'vec4'), vp = varying(vec3(0)), vi = varying(S.x), vk = varying(float(0)); const a = new Float32Array(SHEETS * 4); for (let i = 0; i < SHEETS; i++) a.set([i / (SHEETS - 1), (i * 0.618) % 1, 0, 0], i * 4); g.setAttribute('iS', new InstancedBufferAttribute(a, 4)); g.instanceCount = SHEETS; m.name = 'emperor:front';
    m.positionNode = Fn(() => { const q = positionGeometry, x = q.x.mul(380), u = q.y.add(0.5), h = S.x.mul(52).add(30).mul(this.s.w.mul(0.8).add(0.2)), n = noise().sample(vec2(x.mul(0.006).add(S.y), u.mul(0.3).sub(this.T.mul(0.09)))).level(0), z = this.s.y.sub(S.x.mul(26)).sub(x.mul(x).mul(0.0016)).add(n.r.sub(0.5).mul(26)).add(sin(u.mul(3.1)).mul(9)).add(ramp(0.35, 0, u).mul(14)), p = vec3(x, u.mul(h).sub(0.4), z); vp.assign(vec3(x, u, p.distance(this.eye))); vk.assign(ramp(1.5, 9, p.distance(this.eye))); return p; })();
    m.colorNode = Fn(() => {
      const u = vp.y, sd = S.y, T = this.T, p = vec2(vp.x.mul(0.0062).add(vi.mul(3.7)), u.mul(vi.mul(0.3).add(0.2)).add(vi.mul(1.3))).toVar(); void sd;
      const w = noise().sample(p.mul(0.7).add(vec2(T.mul(0.02), T.mul(-0.05)))).toVar(), q = p.add(w.rg.sub(0.5).mul(0.2)).add(vec2(0, T.mul(-0.21))).toVar(), a = noise().sample(q).r.toVar(), b = noise().sample(q.mul(3.1).add(vec2(0.3, T.mul(-0.16)))).g.toVar(), above = noise().sample(q.add(vec2(0.018, 0.045))).r, body = a.mul(0.7).add(b.mul(0.3)).toVar();
      // It comes on like a breaker of powder, boiling up its own face: torn at the top and solid at the foot; lit from behind him, so the edges burn and the bellies are dark.
      const al = ramp(u.mul(u).mul(0.75).sub(0.12), u.mul(u).mul(0.75).add(0.16), body).mul(ramp(1, 0.7, u)).mul(ramp(190, 150, vp.x.abs())).mul(this.s.w).mul(vk).mul(mix(0.95, 0.72, vi)).toVar(), lit = a.sub(above).mul(4.2).add(b.sub(0.5).mul(0.7)).add(0.3).add(u.mul(0.5)).clamp(0.05, 1.7), W = this.W;
      const c = vec3(0.86, 0.86, 0.8).mul(lit.mul(0.75).add(0.2)).mul(W.x).add(vec3(0.4, 0.05, 0.034).mul(lit.mul(1.05).add(0.05)).mul(W.y)).add(vec3(0.004, 0.012, 0.013).mul(lit).mul(W.z)).mul(mix(vec3(1), this.air, 0.35)).mul(0.62); return vec4(c.mul(al), al);
    })(); return drawn(g, m, 17);
  }
  /** Where it breaks on the ice: spindrift torn from the lip and thrown past both ends. */
  private plumes() {
    const g = strip(), m = glaze(), S = attribute('iS', 'vec4'), vq = varying(uv()), va = varying(float(0)), vs = varying(S.w), vu = varying(float(0)); g.setAttribute('iS', seeds(PUFFS, 991)); g.instanceCount = PUFFS; m.name = 'emperor:spindrift';
    m.positionNode = Fn(() => {
      const i = floor(S.x.mul(STAND * 0.9999)), q = this.L.element(i.toInt()), o = fract(S.x.mul(STAND)), life = S.y.mul(0.4).add(0.5), u = fract(this.T.div(life).add(S.z)), hw = float(E.floe.w / 2), over = step(0.42, S.w), sgn = select(S.y.greaterThan(0.5), float(1), float(-1)), h = fract(S.w.mul(31.7)), d = float(E.floe.d);
      const top = vec3(q.x.add(o.sub(0.5).mul(2).mul(hw)), q.z.add(0.1).add(u.mul(1.7).mul(h.add(0.35))), q.y.sub(1).add(u.mul(15))), end = vec3(q.x.add(sgn.mul(hw.add(0.3).add(u.mul(h.mul(2.4))))), h.mul(q.z.max(0.1)).add(0.3), q.y.sub(d.mul(o)).add(u.mul(17))), c = mix(end, top, over).toVar(), far = c.distance(this.eye), size = u.mul(2.6).add(0.5).mul(h.mul(0.6).add(0.7));
      const on = q.w.mul(this.s.x).mul(ramp(this.s.y, this.s.y.sub(4), q.y)), d2 = normalize(vec3(mix(sgn.mul(0.22), 0, over), mix(0.02, u.mul(-0.35).add(0.28), over), 1)), side = normalize(cross(d2, this.eye.sub(c))); va.assign(on.mul(ramp(0, 0.12, u)).mul(ramp(1, 0.35, u)).mul(ramp(2.2, 5.5, far))); vu.assign(u); return c.add(d2.mul(positionGeometry.x.mul(size).mul(3.4))).add(side.mul(positionGeometry.y.mul(size).mul(0.8)));
    })();
    m.colorNode = Fn(() => { const p = vq.sub(0.5).mul(2), n = noise().sample(vq.mul(vec2(0.22, 0.5)).add(vec2(vs.mul(7), vs.mul(3))).sub(vec2(vu.mul(0.16), 0))), a = ramp(1, 0.2, p.length()).mul(ramp(0.38, 0.85, n.r.mul(0.6).add(n.g.mul(0.5)))).mul(va).mul(0.62); return vec4(this.hue(vs).mul(this.air).mul(n.g.mul(0.8).add(0.75)).mul(a), a); })(); return drawn(g, m, 20);
  }
  /** Snow that runs along the ice in ropes, and parts round whatever stands. */
  private drift() {
    const g = strip(), m = glaze(), p = varying(vec3(0)); g.instanceCount = 1; m.name = 'emperor:drift'; m.polygonOffset = true; m.polygonOffsetFactor = -6; m.polygonOffsetUnits = -6;
    m.positionNode = Fn(() => { const q = positionGeometry, w = vec3(this.F.x.add(q.x.mul(150)), 0.07, this.F.z.sub(28).add(q.y.mul(150))); p.assign(w); return w; })();
    m.colorNode = Fn(() => { const r = this.run.z, w = noise().sample(vec2(p.x.mul(0.02), p.z.mul(0.013).sub(r.mul(0.004)))).r, x = p.x.add(w.sub(0.5).mul(9)), a = noise().sample(vec2(x.mul(0.085), p.z.mul(0.0125).sub(r.mul(0.0125)))).r, b = noise().sample(vec2(x.mul(0.23).add(0.4), p.z.mul(0.03).sub(r.mul(0.036)))).g, k = ramp(0.52, 0.86, a.mul(0.62).add(b.mul(0.42))).mul(this.lee(p).mul(0.93).oneMinus()).mul(ramp(this.s.y.add(12), this.s.y.sub(4), p.z)).mul(this.s.x).mul(ramp(74, 35, p.distance(this.eye))).mul(0.8).toVar(); return vec4(this.hue(fract(b.mul(7))).mul(this.air).mul(k).mul(0.9), k); })(); return drawn(g, m, 8);
  }
  /** Ice that he has torn off the lake and drives before him: it comes low over it, turning, strikes, leaps, and goes by Dante on both sides. It has weight, where the snow has none. */
  private shards() {
    const b = shard(), g = new InstancedBufferGeometry(); for (const k of ['position', 'normal']) g.setAttribute(k, b.getAttribute(k)); g.setAttribute('iS', seeds(SHARDS, 4411)); g.instanceCount = SHARDS; const m = new MeshStandardNodeMaterial(), S = attribute('iS', 'vec4'), n0 = varying(vec3(0)), hue = varying(vec3(0)); m.name = 'emperor:shards';
    m.positionNode = Fn(() => {
      const { s, F } = this, own = fract(S.w.mul(23.7)), long = float(120), run = S.z.add(this.run.z.mul(own.mul(0.35).add(0.7)).div(long)), z = F.z.sub(88).add(fract(run).mul(long)), leap = own.mul(3).add(2), hop = fract(run.mul(leap)), big = S.y.pow(3).mul(1.25).add(0.13), x = F.x.add(S.x.sub(0.5).mul(76)).add(fract(run.add(0.5)).sub(0.5).mul(S.w.sub(0.5)).mul(14)), y = hop.mul(hop.oneMinus()).mul(4).mul(own.mul(own).mul(6).add(0.5)).add(big.mul(0.3)), c = vec3(x, y, z).toVar();
      const k = this.lee(c); c.y.assign(mix(c.y, max(c.y, float(E.floe.lift + 0.6).add(own.mul(2.5))), k)); const far = c.distance(this.eye), size = big.mul(ramp(0.1, 0.5, s.x)).mul(ramp(s.y, s.y.sub(7), z)).mul(ramp(3, 7, far)).mul(ramp(0, 0.06, fract(run))), a = run.mul(own.mul(70).add(50)).add(S.x.mul(30)), t = normalize(vec3(S.x.sub(0.5), S.y.sub(0.5).mul(0.5), S.w.sub(0.5)).add(vec3(0.5, 0, 0))), spin = (v: N): N => v.mul(cos(a)).add(cross(t, v).mul(sin(a))).add(t.mul(t.dot(v)).mul(cos(a).oneMinus()));
      n0.assign(spin(attribute('normal', 'vec3'))); hue.assign(this.hue(S.w)); return c.add(spin(positionGeometry.mul(vec3(1, 0.5, 0.8)).mul(size)));
    })();
    m.normalNode = transformNormalToView(normalize(n0)); m.colorNode = mix(vec3(0.2, 0.29, 0.34), vec3(0.62, 0.66, 0.68), ramp(0.1, 0.8, normalize(n0).y)).mul(mix(vec3(1), hue, 0.6)); m.roughnessNode = float(0.4); m.metalnessNode = float(0); m.emissiveNode = vec3(0.01, 0.1, 0.09).mul(this.W.z).mul(0.5); const o = new Mesh(g, m); o.frustumCulled = false; return o;
  }
  /** `me` and `eye` in his frame. `pale`: what the light makes of a white thing. */
  update(g: Emperor, dt: number, me: V3, eye: V3, pale: readonly number[]) {
    const S = this.s.value as Vector4, down = g.phase === 'descent', gale = g.phase === 'gales', small = g.phase === 'sphere' || g.phase === 'rise', on = g.phase !== 'won' && !small && g.ride?.id !== 'turn' && g.ride?.id !== 'jaws'; this.T.value += dt; this.blown ||= g.beat === 'blow'; if (this.beat !== g.beat) { this.beat = g.beat; this.t = 0; } this.t += dt; if (gale && this.beat === 'opening' && this.t <= dt) this.near = me.z;
    const u = gale ? this.beat === 'opening' ? clamp(this.t / 1.7, 0, 1) : this.beat === 'blow' ? 1 + this.t * 1.2 : 0 : 9; // It starts under his wings and is on Dante when they have come down.
    this.front = gale ? u <= 0 ? -200 : u <= 1 ? 45 + (this.near - 50) * u ** 1.15 : this.near - 5 + (u - 1) * 150 : 9999; S.y = this.front; S.w = gale ? clamp(u * 5, 0, 1) * clamp(2.2 - u, 0, 1) : 0; this.wall.visible = S.w > 0.01;
    const wind = !on ? 0 : gale ? this.beat === 'still' ? 0 : this.beat === 'opening' ? 1 : g.wind : g.wind; S.x += (wind - S.x) * (1 - Math.exp(-dt * (wind > S.x ? 9 : 3.2)));
    const W = this.W.value as Vector3, k = 1 - Math.exp(-dt * (gale && g.beat === 'still' ? 0.35 : 8)), say = gale && g.beat === 'still' ? null : g.faces, to = (f: 'pale' | 'red' | 'black') => say ? say.includes(f) ? 1 : 0 : f === 'pale' ? 1 : 0; const red = g.phase === 'eyes' && g.healed || g.phase === 'beast'; W.x += ((red ? 0.6 : to('pale')) - W.x) * k; W.y += ((red ? 0.4 : to('red')) - W.y) * k; W.z += ((red ? 0 : to('black')) - W.z) * k;
    // Out of still air it comes straight down, and slowly: the pale wind leaves the most behind it.
    const hang = g.phase === 'won' || small || g.ride?.id === 'turn' ? 0 : gale ? 0.16 + 0.6 * W.x * (this.blown ? 1 : 0.3) : down ? 0.35 : g.phase === 'wound' ? 0.22 : 0.18; S.z += (hang - S.z) * (1 - Math.exp(-dt * (g.phase === 'won' ? 4 : 1.1)));
    const v = this.way.value as Vector3; v.set(0, down ? 1 : 0, down ? 0.12 : 1).normalize(); const R = this.run.value as Vector3, sp = S.x * (down ? 34 : 46); R.x += v.x * sp * dt; R.y += (v.y * sp - (1 - S.x) * 0.55) * dt; R.z += v.z * sp * dt; (this.F.value as Vector3).set(me.x, down || me.y > 20 ? me.y - 5 : 0, me.z); (this.eye.value as Vector3).set(eye.x, eye.y, eye.z); const A = this.air.value as Vector3; A.set(pale[0], pale[1], pale[2]);
    if (gale) { for (const q of this.stands) q.w = 0; let n = 0; for (const f of FLOES) { const s = g.floes.get(f.id)!; if (s.up < 0.15 || Math.abs(f.p.z - me.z) > 45) continue; const q = this.stands[n++ % STAND]; const near = Math.hypot(f.p.x - me.x, f.p.z + 6 - me.z); if (n > STAND && near > Math.hypot(q.x - me.x, q.y - me.z)) continue; q.set(f.p.x, f.p.z + E.floe.d / 2, s.up * E.floe.lift, s.up); } } else for (const q of this.stands) q.w = 0;
    this.puffs.visible = gale && S.x > 0.02; this.ice.visible = gale && S.x > 0.1; this.mat.visible = (gale || g.phase === 'eyes') && S.x > 0.02; this.meshes[2].visible = S.x > 0.02 || S.z > 0.02;
  }
  dispose() { for (const m of this.meshes) { m.geometry.dispose(); (m.material as { dispose(): void }).dispose(); } }
}
