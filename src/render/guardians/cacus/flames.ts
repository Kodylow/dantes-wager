import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, type Mesh, Vector3, Vector4 } from 'three/webgpu';
import { camRight, drawn, glaze, noise, ramp, strip, type Env } from '../../fx/env.ts';
import { T, type Q } from '../nimrod/place-stuff.ts';

const { attribute, cameraPosition, float, Fn, max, mix, normalize, positionGeometry, positionWorld, select, sin, smoothstep, uniform, uniformArray, uv, varying, vec2, vec3, vec4 } = T;
/** Fire by its heat: soot-red, orange, and straw where it is hottest. */
const heat = (h: Q): Q => vec3(smoothstep(0.02, 0.5, h).mul(2.6), h.clamp(0, 1).pow(2).mul(1.35), h.clamp(0, 1).pow(4.2).mul(0.62));
const MOST = 7, ROWS = 4;
/** What the dragon leaves on the road: curtains of it, four deep, the length he ran. In the world. */
export class Curtains {
  readonly mesh: Mesh; /** x, y, z of one end and seconds since; of the other, and how much there is of it. */ readonly a = Array.from({ length: MOST }, () => new Vector4(0, -900, 0, 0)); readonly b = Array.from({ length: MOST }, () => new Vector4(0, -900, 1, 0));
  constructor(E: Env) {
    const g = strip(64, 7), n = MOST * ROWS; g.instanceCount = n; g.setAttribute('fIx', new InstancedBufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => i % 2 ? Math.floor(i / 2) % ROWS : Math.floor(i / 2 / ROWS)), 2)); const ix = attribute('fIx', 'vec2'), A = uniformArray(this.a, 'vec4') as Q, B = uniformArray(this.b, 'vec4') as Q, m = glaze(), i = ix.x.add(0.5).toInt(), a = A.element(i), b = B.element(i), row = varying(ix.y), much = varying(b.w), at = varying(float(0)), long = varying(float(1));
    m.positionNode = Fn(() => { const q = positionGeometry, u = q.x.add(0.5), v = q.y.add(0.5), d = b.xyz.sub(a.xyz), l = T.length(d).max(0.01), f = d.div(l), s = vec3(f.z, 0, f.x.negate()), o = ix.y.sub((ROWS - 1) / 2).mul(0.66), n1 = noise().sample(vec2(u.mul(l).mul(0.045).add(ix.y.mul(0.37)), E.clock.mul(0.21).add(ix.y.mul(0.3)))).r.sub(0.5) as Q; at.assign(u.mul(l)); long.assign(l); return a.xyz.add(d.mul(u)).add(s.mul(o.add(n1.mul(v.add(0.3)).mul(1.5)))).add(f.mul(sin(E.clock.mul(3.1).add(u.mul(l))).mul(0.12).mul(v))).add(vec3(0, v.mul(mix(float(1.35), float(2.5), n1.add(0.5))).mul(b.w).sub(0.04), 0)); })();
    m.colorNode = Fn(() => { const y = uv().y, x = at.mul(0.16).add(row.mul(3.7)), t = E.clock as unknown as Q, w = noise().sample(vec2(x.mul(0.6), y.mul(0.12).sub(t.mul(0.33)))) as Q, n = noise().sample(vec2(x.add(w.g.sub(0.5).mul(0.22)), y.mul(0.24).sub(t.mul(0.86).add(row.mul(0.31))))) as Q, tongue = n.r.mul(0.75).add(n.b.mul(0.45)).sub(y.pow(0.8).mul(0.92)).add(0.02), ends = smoothstep(0, 1.2, at).mul(smoothstep(0, 1.2, long.sub(at))), h = ramp(0.02, 0.62, tongue).mul(ends).mul(much.min(1)) as Q, near = ramp(1.1, 3.2, positionWorld.distance(cameraPosition)); const c = heat(h.mul(y.mul(-0.45).add(1.12))); return vec4(c.mul(near).mul(0.95), h.mul(0.35).mul(near)); })();
    this.mesh = drawn(g, m as never, 17);
  }
}
const LONG = 12;
/** Dante's sword in that fist: a yard of steel, and four of fire. And the sheet of it that hangs in the air behind a cut. In the world. */
export class Brand {
  readonly mesh: Mesh; readonly trail: Mesh; private from = uniform(new Vector3()) as Q; private to = uniform(new Vector3()) as Q; private k = uniform(0) as Q; private drag = uniform(new Vector3()) as Q; private pos = new BufferAttribute(new Float32Array(LONG * 2 * 3), 3); private was = Array.from({ length: LONG }, () => [new Vector3(), new Vector3()] as const); private hot = uniform(0) as Q; private tip = new Vector3(); private v = new Vector3(); private a = new Vector3(); private fresh = true; private clockUp = 0;
  constructor(E: Env, /** Metres across where it begins, and where it ends; and how much of it there is at its end. */ w0 = 0.62, w1 = 0.3, end = 0, fast = 1.5) {
    const g = strip(3, 22); g.instanceCount = 3; g.setAttribute('fIx', new InstancedBufferAttribute(new Float32Array([0, 1, 2]), 1)); const ix = attribute('fIx', 'float'), s = varying(ix), m = glaze(), t = E.clock as unknown as Q;
    m.positionNode = Fn(() => { const q = positionGeometry, v = q.y.add(0.5), d = this.to.sub(this.from), p = this.from.add(d.mul(v)).add(this.drag.mul(v.mul(v))), side = normalize(T.cross(d, cameraPosition.sub(p)).add(vec3(1e-4, 0, 0))), wide = mix(float(w0), float(w1), v).mul(smoothstep(-0.06, 0.12, v)).mul(ix.mul(0.35).add(0.8)); const wob = noise().sample(vec2(v.mul(0.35).sub(t.mul(0.7)), ix.mul(0.3))).r.sub(0.5) as Q; return p.add(side.mul(q.x.mul(2).mul(wide).add(wob.mul(v).mul(0.75)))).add(vec3(0, v.mul(wob).mul(0.3), 0)); })();
    m.colorNode = Fn(() => { const p = uv().toVar(), x = p.x.sub(0.5).mul(2), y = p.y, n = noise().sample(vec2(x.mul(0.13).add(s.mul(0.4)), y.mul(0.42).sub(t.mul(fast)))) as Q, body = ramp(1, 0.1, x.abs().add(y.mul(0.35))).mul(n.r.mul(1.1).add(n.b.mul(0.5)).add(0.12 + end * 0.3)).sub(y.mul(y).mul(0.5 - end * 0.22)).sub(ramp(0.86, 1, y).mul(end)) as Q, core = ramp(0.22, 0, x.abs()).mul(ramp(0.75, 0.05, y)) as Q, h = ramp(0.08, 0.72, body).add(core.mul(0.35)).mul(this.k) as Q; return vec4(heat(h).mul(1.15), h.mul(0.3)); })();
    this.mesh = drawn(g, m as never, 18); this.mesh.visible = false;
    const G = strip(LONG - 1, 1); G.setAttribute('position', this.pos); this.pos.setUsage(DynamicDrawUsage); G.instanceCount = 1; const w = glaze(); w.colorNode = Fn(() => { const p = uv(), old = p.x, n = noise().sample(vec2(p.y.mul(0.5).add(t.mul(0.2)), old.mul(0.5).sub(t.mul(0.5)))) as Q, fine = noise().sample(vec2(p.y.mul(1.7).sub(t.mul(0.3)), old.mul(0.35).add(t.mul(0.9)))).r as Q, eaten = n.r.mul(0.75).add(fine.mul(0.55)).sub(old.mul(0.85)).sub(p.y.sub(0.72).abs().mul(0.75)) as Q, h = ramp(0, 0.42, eaten).mul(ramp(1, 0.6, old)).mul(ramp(0, 0.14, old).mul(0.75).add(0.25)).mul(ramp(1, 0.9, p.y)).mul(this.hot) as Q; return vec4(heat(h.mul(0.72)).mul(0.8), h.mul(0.14)); })(); this.trail = drawn(G, w as never, 17); this.trail.visible = false;
  }
  /** `on` 0 to 1; `long`: metres of it. */
  update(dt: number, on: number, from: Vector3, way: Vector3, long: number) {
    this.k.value = on; this.mesh.visible = on > 0.02; const to = this.a.copy(from).addScaledVector(way, long * (0.25 + 0.75 * on)); if (this.fresh || to.distanceTo(this.tip) > 9) { this.tip.copy(to); this.v.set(0, 0, 0); for (const q of this.was) { q[0].copy(from); q[1].copy(to); } this.fresh = false; } const d = Math.max(dt, 1e-3), s = to.distanceTo(this.tip) / d; this.v.lerp(this.tip.clone().sub(to).divideScalar(d), 1 - Math.exp(-dt * 16)); this.tip.copy(to); this.from.value.copy(from); this.to.value.copy(to); this.drag.value.copy(this.v).multiplyScalar(0.032).clampLength(0, 1.7);
    this.clockUp += dt; if (this.clockUp >= 1 / 62) { this.clockUp = 0; const l = this.was.pop()!; l[0].copy(from).lerp(to, 0.3); l[1].copy(to); this.was.unshift(l); } this.was[0][0].copy(from).lerp(to, 0.3); this.was[0][1].copy(to); const P = this.pos; this.was.forEach((q, i) => { P.setXYZ(i, q[0].x, q[0].y, q[0].z); P.setXYZ(LONG + i, q[1].x, q[1].y, q[1].z); }); P.needsUpdate = true; this.hot.value += (on * smooth((s - 14) / 26) - this.hot.value) * (1 - Math.exp(-dt * (s > 14 ? 40 : 9))); this.trail.visible = this.hot.value > 0.02;
  }
}
const smooth = (u: number) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
/** "By the prints of the feet": what he leaves in the wet, and it shines, and it points the other way. In the world. */
export class Prints {
  readonly mesh: Mesh; readonly at = Array.from({ length: 48 }, () => new Vector4(0, -900, 0, 0)); /** Seconds since. */ readonly t = Array.from({ length: 48 }, () => 99);
  constructor(E: Env) {
    const g = strip(); g.instanceCount = 48; g.setAttribute('fIx', new InstancedBufferAttribute(Float32Array.from({ length: 48 }, (_, i) => i), 1)); const i = attribute('fIx', 'float').add(0.5).toInt(), a = (uniformArray(this.at, 'vec4') as Q).element(i), age = varying((uniformArray(this.t, 'float') as Q).element(i)), m = glaze(); m.polygonOffset = true; m.polygonOffsetFactor = -10; m.polygonOffsetUnits = -10; void camRight;
    m.positionNode = Fn(() => { const q = positionGeometry.xy.mul(vec2(0.95, 1.1)), c = a.w.cos(), s = a.w.sin(); return a.xyz.add(vec3(q.x.mul(c).add(q.y.mul(s)), 0.1, q.y.mul(c).sub(q.x.mul(s)))); })();
    m.colorNode = Fn(() => { const p = uv().sub(0.5).mul(2).toVar(), r = p.mul(vec2(1.15, 1)).length(), wall = ramp(0.17, 0.03, r.sub(0.72).abs()).mul(ramp(0.72, 0.35, p.y)) as Q, frog = ramp(0.2, 0.02, p.x.abs().sub(p.y.sub(0.15).mul(0.33).max(0)).abs()).mul(ramp(-0.25, 0, p.y)).mul(ramp(0.75, 0.5, p.y)) as Q, sole = ramp(0.74, 0.55, r) as Q, n = noise().sample(positionWorld.xz.mul(0.7)).r as Q, k = ramp(11, 3, age).mul(ramp(0, 0.2, age)).mul(n.mul(0.6).add(0.6)) as Q, shine = max(wall, frog.mul(0.7)).mul(k); return vec4(mix(vec3(0.9, 0.2, 0.05), vec3(1.7, 0.66, 0.2), ramp(3, 0, age)).mul(shine).mul(0.75), max(sole.mul(0.55).mul(k), shine)); })(); void E; void select;
    this.mesh = drawn(g, m as never, 7);
  }
}
