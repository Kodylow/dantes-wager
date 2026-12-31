import { DynamicDrawUsage, InstancedInterleavedBuffer, InterleavedBufferAttribute, type Mesh, type MeshBasicNodeMaterial } from 'three/webgpu';
import { attribute, cameraPosition, exp, float, Fn, max, mix, normalize, positionGeometry, positionWorld, select, step, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { rng } from '../../sim/math.ts';
import { camRight, camUp, drawn, Env, glaze, noise, ramp, strip } from './env.ts';

/** What a particle looks like. Motion is the same ballistic formula for all of them. */
export const KIND = { smoke: 0, spark: 1, flare: 2, ring: 3, chip: 4, flame: 5, pool: 6 } as const;
const STRIDE = 20, CAP = 2048;
/** What a spark keeps of its speed when it skips off stone: along it, and up from it. */
const SKID = 0.6, SKIP = 0.4, NEVER = 1e3;
/** Seconds until a spark comes down on its floor, by the formula the card moves it with. */
export function lands(p: Pick<Puff, 'y' | 'vy' | 'floor' | 'gravity' | 'drag' | 'life'>): number {
  if (p.floor < -9e3 || p.gravity >= 0) return NEVER; const k = Math.max(0.01, p.drag), n = 24, f = p.floor + 0.012, y = (t: number) => p.y + p.vy * (1 - Math.exp(-k * t)) / k + p.gravity * t * t / 2; let was = p.y;
  for (let i = 1; i <= n; i++) { const t = i / n * p.life, now = y(t); if (now <= f && now < was) return (i - 1 + Math.min(1, Math.max(0, (was - f) / (was - now)))) / n * p.life; was = now; } return NEVER;
}
/** A spark that has a floor skips off it once and dies where it next comes down; for those `grow` is not read. `size` grows to `grow` over life. `floor` is the ground height that hides smoke below it. `stretch` lengthens sparks by speed; for smoke it is softness, 0 a hard billow, 1 thin dust; a flame that has any lies along its way. */
export interface Puff {
  kind: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; size: number; grow: number;
  r: number; g: number; b: number; a: number; floor: number; gravity: number; drag: number; stretch: number; delay: number;
}

/** One pooled draw. `fx.ts` holds one for smoke, sparks and stars, the fight another for torn ash and ink; each brings its own material. The CPU writes a particle once and the GPU does the rest.
 *  Callers fill the shared `p` and call `emit`, so bursts allocate nothing. */
export class Particles {
  mesh: Mesh; readonly rand = rng(9091);
  readonly p: Puff = { kind: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, size: 1, grow: 1, r: 1, g: 1, b: 1, a: 1, floor: -1e4, gravity: 0, drag: 0.01, stretch: 0, delay: 0 };
  private geometry: ReturnType<typeof strip>; private used = 0; private cap: number; private data: Float32Array; private buf: InstancedInterleavedBuffer; private head = 0; private from = 0; private fresh = 0; private until = 0; private env: Env; /** Its own paint, whose sparks skip. */ private own: boolean;
  constructor(env: Env, cap = CAP, order = 20, material: (env: Env) => MeshBasicNodeMaterial = paint) { this.own = material === paint;
    this.cap = cap; this.data = new Float32Array(cap * STRIDE); this.buf = new InstancedInterleavedBuffer(this.data, STRIDE, 1); this.env = env; for (let i = 0; i < cap; i++) this.data[i * STRIDE + 3] = -1e4;
    this.buf.setUsage(DynamicDrawUsage); const g = this.geometry = strip();
    ['pBorn', 'pVel', 'pForm', 'pTint', 'pBody'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(this.buf, 4, i * 4)));
    this.mesh = drawn(g, material(env), order); this.mesh.visible = false;
  }
  emit() {
    const p = this.p, d = this.data, i = this.head * STRIDE, born = this.env.clock.value + p.delay;
    d[i] = p.x; d[i + 1] = p.y; d[i + 2] = p.z; d[i + 3] = born; d[i + 4] = p.vx; d[i + 5] = p.vy; d[i + 6] = p.vz; d[i + 7] = p.life;
    d[i + 8] = p.size; d[i + 9] = p.grow; d[i + 10] = p.kind; d[i + 11] = this.rand(); d[i + 12] = p.r; d[i + 13] = p.g; d[i + 14] = p.b; d[i + 15] = p.a;
    d[i + 16] = p.floor; d[i + 17] = p.gravity; d[i + 18] = Math.max(0.01, p.drag); d[i + 19] = p.stretch;
    this.head = (this.head + 1) % this.cap; this.fresh++; this.until = Math.max(this.until, born + p.life);
    if (!this.own || p.kind !== KIND.spark) return; const t = d[i + 9] = lands(p); if (t >= NEVER || d[i + 11] > 0.4 || p.a < 0.9) return;
    // Some of them light the stone where they come down.
    const o = this.head * STRIDE, k = Math.exp(-d[i + 18] * t), far = (1 - k) / d[i + 18]; d.fill(0, o, o + STRIDE); d[o] = p.x + p.vx * far; d[o + 1] = p.floor; d[o + 2] = p.z + p.vz * far; d[o + 3] = born + t; d[o + 7] = 0.22; d[o + 8] = d[o + 9] = 0.34 + d[i + 11] * 0.5; d[o + 10] = KIND.pool; d[o + 11] = d[i + 11] * 2.5; d[o + 12] = p.r; d[o + 13] = p.g; d[o + 14] = p.b; d[o + 15] = p.a * 0.06 * (1 - t / p.life); d[o + 16] = p.floor; d[o + 18] = 1;
    this.head = (this.head + 1) % this.cap; this.fresh++; this.until = Math.max(this.until, born + t + 0.22);
  }
  /** Upload only what was written since last frame, and draw nothing when nothing is alive. */
  flush() {
    // Preserve blend order and ring overwrite semantics. Only trim the suffix,
    // never holes inside it. Pending births (including spark reflections) count.
    const now = Math.fround(this.env.clock.value);
    if (this.fresh) this.used = Math.max(this.used, Math.min(this.cap, this.from + this.fresh));
    while (this.used) {
      const i = (this.used - 1) * STRIDE;
      if (Math.fround(now - this.data[i + 3]) <= this.data[i + 7]) break;
      this.used--;
    }
    this.mesh.visible = this.used > 0 && this.env.clock.value < this.until;
    this.geometry.instanceCount = Math.max(1, this.used); // one inert card for shader warmup
    if (!this.used) { this.head = this.from = this.fresh = 0; return; }
    if (!this.fresh) return;
    if (this.fresh < this.cap) { const n = Math.min(this.fresh, this.cap - this.from); this.buf.addUpdateRange(this.from * STRIDE, n * STRIDE); if (this.fresh > n) this.buf.addUpdateRange(0, (this.fresh - n) * STRIDE); }
    else this.buf.clearUpdateRanges();
    this.buf.needsUpdate = true; this.from = this.head; this.fresh = 0;
  }
}
/** Smoke, sparks, stars, rings, chips and flame, told apart by `kind`. */
function paint(E: Env): MeshBasicNodeMaterial {
    const m = glaze(), born = attribute('pBorn', 'vec4'), vel = attribute('pVel', 'vec4'), form = attribute('pForm', 'vec4'), tint = attribute('pTint', 'vec4'), body = attribute('pBody', 'vec4');
    const age = E.clock.sub(born.w), kind = varying(form.z), seed = varying(form.w), u = varying(age.div(vel.w)), floor = varying(body.x), col = varying(tint), soft = varying(body.w);
    m.positionNode = Fn(() => {
      const t = max(age, 0).toVar(), k = body.z, damp = exp(k.mul(t).negate()).toVar(), pull = vec3(0, body.y, 0);
      const at = born.xyz.add(vel.xyz.mul(damp.oneMinus()).div(k)).add(pull.mul(t.mul(t).mul(0.5))).toVar(), now = vel.xyz.mul(damp).add(pull.mul(t)).toVar();
      // A spark strikes the floor at a time worked out when it was made (`form.y`), and flies on from there, slower and to one side.
      const isSpark = form.z.greaterThan(0.5).and(form.z.lessThan(1.5)), T = form.y, s = t.sub(T).toVar(), skips = isSpark.and(s.greaterThan(0)), d0 = exp(k.mul(T).negate()), hits = vel.xyz.mul(d0).add(pull.mul(T)).toVar(), way = form.w.mul(43.98), off = hits.y.abs().mul(0.3);
      const out = vec3(hits.x.mul(SKID).add(way.cos().mul(off)), hits.y.abs().mul(form.w.mul(0.5).add(SKIP - 0.2)), hits.z.mul(SKID).add(way.sin().mul(off))).toVar(), d1 = exp(k.mul(s).negate()), from = born.xyz.add(vel.xyz.mul(d0.oneMinus()).div(k)), next = vec3(from.x, body.x.add(0.012), from.z).add(out.mul(d1.oneMinus()).div(k)).add(pull.mul(s.mul(s).mul(0.5))).toVar();
      at.assign(select(skips, next, at)); now.assign(select(skips, out.mul(d1).add(pull.mul(s)), now)); const spent = skips.and(next.y.lessThan(body.x));
      // Chips hop, each time lower, and come to rest.
      const hard = form.z.greaterThan(3.5).and(form.z.lessThan(4.5)).and(body.x.greaterThan(-9e3)), under = body.x.add(0.03).sub(at.y).max(0).toVar(), hop = under.mul(2.4).sin().abs().mul(exp(under.mul(-0.55))).mul(0.3);
      at.y.assign(select(hard.and(under.greaterThan(0)), body.x.add(0.03).add(hop), at.y)); now.y.assign(select(hard.and(under.greaterThan(0)), under.mul(2.4).cos().mul(1.5), now.y));
      const size = mix(form.x, select(isSpark, form.x.mul(0.35), form.y), exp(t.div(vel.w).mul(-3.2)).oneMinus()).toVar(), q = positionGeometry.xy, fine = isSpark.and(form.x.lessThan(0.05)), thick = max(select(fine, size.mul(0.3), size), cameraPosition.distance(at).mul(0.0022));
      // Sparks lie along their own velocity. Everything else faces the eye; smoke turns slowly and chips tumble.
      const axis = normalize(now.add(vec3(0, 0.0001, 0))), side = normalize(axis.cross(cameraPosition.sub(at)).add(vec3(0.0001, 0, 0)));
      const streak = axis.mul(q.x.mul(size.add(now.length().mul(body.w)).min(select(fine, size.mul(3).add(0.09), size.mul(3).add(0.3))))).add(side.mul(q.y.mul(thick).mul(0.75)).mul(q.x.add(0.5).max(0).pow(0.6)));
      const spin = form.w.sub(0.5).mul(t).mul(select(form.z.greaterThan(3.5).and(form.z.lessThan(4.5)), float(24), float(0.9))).add(form.w.mul(6.283)), a = select(form.z.greaterThan(1.5).and(form.z.lessThan(3.5)).or(form.z.greaterThan(4.5)), float(0), spin).toVar(), tall = select(form.z.greaterThan(4.5), float(2.1), float(1)), flat = vec3(q.x, 0, q.y).mul(size).add(vec3(0, 0.05, 0));
      // A flame stands up; one with `stretch` is blown, and lies along its way as the eye sees it, the longer the faster it goes.
      const V = normalize(at.sub(cameraPosition)), W = now.sub(V.mul(now.dot(V))), blown = form.z.greaterThan(4.5).and(form.z.lessThan(5.5)).and(body.w.greaterThan(0)), up = normalize(W.add(camUp().mul(now.length().mul(0.12).add(0.05)))), lick = up.mul(q.y.mul(size.mul(2.1).add(W.length().mul(body.w)))).add(normalize(up.cross(V)).mul(q.x.mul(size)));
      const board = camRight().mul(q.x.mul(a.cos()).sub(q.y.mul(a.sin()))).add(camUp().mul(q.x.mul(a.sin()).add(q.y.mul(a.cos()).mul(tall)))).mul(size);
      const alive = step(0, age).mul(step(age, vel.w)).mul(select(spent, 0, 1));
      return at.add(select(isSpark, streak, select(form.z.greaterThan(5.5), flat, select(blown, lick, board))).mul(alive));
    })();
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(2).toVar(), r = p.length().toVar(), left = u.oneMinus().toVar(), clear = E.clear().toVar(), lens = ramp(0.3, 1.5, positionWorld.distance(cameraPosition));
      // Smoke is a billow eaten from its edges by noise as it ages. Two taps of the noise give it a lit side.
      const at = uv().mul(0.4).add(vec2(seed.mul(7.3), seed.mul(3.1).sub(u.mul(0.12)))).toVar(), n = noise().sample(at).r.toVar(), shade = noise().sample(at.add(vec2(0.022, 0.04))).r;
      const mass = r.oneMinus().add(n.sub(0.5).mul(1.1)).sub(u.mul(0.5)), dens = ramp(0.04, soft.clamp(0, 1).mul(0.75).add(0.42), mass).mul(ramp(1, 0.7, r));
      const cover = dens.mul(col.a).mul(ramp(0, 0.05, u)).mul(left.mul(1.8).min(1)).mul(lens).mul(ramp(-0.02, 0.45, positionWorld.y.sub(floor)));
      const lit = n.sub(shade).mul(2.4).add(0.6).clamp(0.12, 1.5), edge = mix(E.ambient, E.key, 0.5).mul(ramp(0.7, 1.4, lit).mul(0.07).mul(soft.clamp(0, 1).mul(-0.75).add(1))), /* Far off it thins into the haze: laid over it in the haze's own colour, it stood there as a flat white cloud. */ far = cover.mul(clear), smoke = vec4(mix(E.fog, col.rgb.mul(lit).add(edge), clear).mul(far), far);
      // Flame is a rounded foot torn into tongues: broad noise bends it as it climbs, fine noise bites it from the edges and the tip, and what is left is coloured by its heat.
      const v = uv().y, bend = noise().sample(vec2(uv().x.mul(0.16).add(seed.mul(9)), v.mul(0.2).sub(u.mul(0.5)).add(seed.mul(4)))).r.sub(0.5), bite = noise().sample(vec2(uv().x.mul(0.5).add(seed.mul(5)), v.mul(0.42).sub(u.mul(1.1)).add(seed.mul(2)))).r;
      const girth = v.max(0.001).pow(0.4).mul(v.oneMinus().max(0.001).pow(0.9)).mul(1.15), reach = girth.sub(p.x.add(bend.mul(v).mul(2.2)).abs()).sub(bite.sub(0.38).max(0).mul(v.mul(2.2).add(0.7))).sub(u.mul(u).mul(0.45)).toVar();
      const hot = ramp(0, 0.62, reach).mul(ramp(1, 0.8, p.x.abs())).mul(ramp(0, 0.12, u)).toVar(), tongue = ramp(0, 0.16, hot).mul(left.mul(2).min(1)).mul(lens).mul(clear).toVar();
      const flame = vec4(col.rgb.mul(vec3(1, 0.5, 0.35)).mul(hot.mul(0.9).add(0.12)).add(vec3(1.5, 0.95, 0.42).mul(ramp(0.42, 1, hot).pow(1.6)).mul(left)).mul(tongue).mul(col.a), tongue.mul(hot).mul(0.35).mul(col.a.min(1)));
      // A spark burns white at the head and dies back to its colour; hot metal goes on through orange to red. A flare is a four-point star.
      const heat = ramp(1, 0.1, p.y.abs()).mul(ramp(0, 0.9, uv().x)).mul(ramp(1, 0.84, uv().x)).mul(left.pow(0.7)).mul(col.a).mul(clear), cools = ramp(1.3, 1.8, col.r.div(col.b.max(0.01))).mul(ramp(0.1, 0.9, u)), spark = vec4(mix(col.rgb, vec3(1), ramp(0.55, 1, uv().x).mul(left).mul(0.6)).mul(mix(vec3(1), vec3(0.85, 0.3, 0.06), cools)).mul(heat), 0);
      const star = p.x.abs().mul(p.y.abs()).mul(26).add(1).reciprocal().pow(2).mul(ramp(1, 0.05, r)), flare = vec4(col.rgb.mul(star.add(ramp(0.7, 0, r).pow(2).mul(0.8))).mul(left.mul(left)).mul(col.a).mul(clear), 0);
      const hoop = ramp(0.78, 0.92, r).mul(ramp(1, 0.93, r)).add(ramp(0.35, 0.92, r).mul(ramp(1, 0.93, r)).mul(0.12)), ring = vec4(col.rgb.mul(hoop).mul(left.mul(left)).mul(col.a).mul(clear), 0);
      // A chip is a splinter with three broken faces, no two alike. Before the very glass it is gone: there it was a grey card.
      const w = seed.mul(6.283), e1 = p.x.mul(w.cos()).add(p.y.mul(w.sin())).abs().mul(seed.mul(0.5).add(0.95)), e2 = p.x.mul(w.add(1).cos()).add(p.y.mul(w.add(1).sin())).mul(1.25), e3 = p.x.mul(w.add(2.9).cos()).add(p.y.mul(w.add(2.9).sin())).mul(seed.mul(-0.4).add(1.5)), e4 = p.x.mul(w.add(4.6).cos()).add(p.y.mul(w.add(4.6).sin())).mul(1.7), wide = max(max(e1, e2), max(e3, e4));
      const shard = step(wide, 0.72).mul(left.mul(6).min(1)).mul(step(0, positionWorld.y.sub(floor))).mul(ramp(1.4, 3.4, positionWorld.distance(cameraPosition))), face = select(e2.greaterThan(max(e1, e3)), float(1.08), select(e3.greaterThan(e1), float(0.42), float(0.7))), chip = vec4(mix(E.fog, col.rgb.mul(face), clear).mul(shard), shard);
      // The light of a spark on the stone it falls on: strongest right under it, and broken by the stone's own grain.
      const grain = noise().sample(positionWorld.xz.mul(1.7)).r, glow = r.mul(r).mul(30).add(1).reciprocal().sub(0.033).max(0).mul(grain.mul(1.5).add(0.25)), pool = vec4(col.rgb.mul(vec3(1, 0.62, 0.34)).mul(glow).mul(left.mul(left)).mul(col.a).mul(clear), 0);
      return select(kind.lessThan(0.5), smoke, select(kind.lessThan(1.5), spark, select(kind.lessThan(2.5), flare, select(kind.lessThan(3.5), ring, select(kind.lessThan(4.5), chip, select(kind.lessThan(5.5), flame, pool))))));
    })();
    return m;
  }