import { BackSide, CylinderGeometry, DynamicDrawUsage, InstancedBufferAttribute, Vector3, type InstancedBufferGeometry, type Material, type Mesh, type Object3D } from 'three/webgpu';
import { type Leap, type Meet } from '../../sim/arsenal/meet.ts';
import { clamp, rng } from '../../sim/math.ts';
import type { V3 } from '../../sim/types.ts';
import { drawn, glaze, strip } from '../fx/env.ts';
import { noiseTexture } from '../fx/noise.ts';
import { tsl, type N } from '../post/nodes.ts';
import type { CastArt, Hands } from './casts.ts';
import { glow } from './flame.ts';
import { ramp } from './gpu.ts';
import { clock } from './ground.ts';
import type { Shimmer } from './haze.ts';
import type { Vapour } from './matter.ts';
import { sceneDistance } from './screen.ts';
const { atan, attribute, cameraPosition, exp, float, Fn, If, int, interleavedGradientNoise, length, Loop, max, min, mix, normalize, positionGeometry, positionWorld, screenCoordinate, texture, uniform, uv, varying, vec2, vec3, vec4 } = tsl;
const ease = (x: number) => 1 - (1 - clamp(x, 0, 1)) ** 3, gold = 2.39996, TALL = 10.5, WIDE = 4.6, STEPS = 46, COALS = 520;

// ---- the whirlwind ----
/** A standing rope of fire, looked through step by step: a thin shell of flame that turns, torn into bands as it climbs, with soot thrown out at the top. */
class Whirl {
  readonly body: Mesh; readonly coals: Mesh; private at = uniform(new Vector3()); private lean = uniform(new Vector3()); private k = uniform(0); private gone = uniform(0); private fat = uniform(1);
  /** Where its middle is at this height, as a share of its height, across the ground. */
  private bend = (h: N): N => vec2(h.mul(3.4).sub(clock.mul(2.1)).sin(), h.mul(2.9).sub(clock.mul(1.7)).cos()).mul(h.mul(0.62)).sub(this.lean.xz.mul(h.mul(h)));
  private wide = (h: N): N => h.pow(1.35).mul(2.3).add(0.42).add(exp(h.mul(-16)).mul(0.75)).mul(this.fat).mul(this.gone.mul(0.7).add(1));
  constructor() {
    const g = new CylinderGeometry(WIDE, WIDE, TALL, 20, 1).translate(0, TALL / 2 - 0.1, 0), m = glaze(); m.side = BackSide; m.depthTest = false; m.name = 'el:whirl'; m.positionNode = positionGeometry.add(this.at);
    m.colorNode = Fn(() => {
      const ray = positionWorld.sub(cameraPosition).toVar(), far = length(ray).toVar(), dir = ray.div(far).toVar(), o = cameraPosition.sub(this.at).toVar(), a = dir.xz.dot(dir.xz).max(1e-5), b = o.xz.dot(dir.xz), q = b.mul(b).sub(a.mul(o.xz.dot(o.xz).sub(WIDE * WIDE))).max(0).sqrt(), lo = float(-0.1).sub(o.y).div(dir.y), hi = float(TALL - 0.1).sub(o.y).div(dir.y);
      const from = max(b.negate().sub(q).div(a), max(min(lo, hi), 0.25)).toVar(), to = min(min(b.negate().add(q).div(a), max(lo, hi)), sceneDistance()).toVar(), len = max(to.sub(from), 0).div(STEPS).toVar(), light = vec3(0).toVar(), clear = float(1).toVar(), jit = interleavedGradientNoise(screenCoordinate.xy).mul(0.7).toVar();
      Loop({ start: int(0), end: int(STEPS), type: 'int', condition: '<' }, ({ i }: N) => {
        If(clear.lessThan(0.03), () => { tsl.Break(); });
        const w = o.add(dir.mul(from.add(float(i).add(jit).mul(len)))).toVar(), h = w.y.div(TALL).clamp(0, 1).toVar(), c = w.xz.sub(this.bend(h)).toVar(), r = length(c).toVar(), R = this.wide(h).toVar(), off = r.div(R).toVar();
        If(off.lessThan(1.9), () => {
          // It turns faster the nearer the middle, so its bands are drawn out into a screw.
          const turn = atan(c.y, c.x).div(6.28318).toVar(), n = texture(noiseTexture(), vec2(turn.mul(2).sub(clock.mul(2.1)).add(h.mul(2.6)), w.y.mul(0.105).sub(clock.mul(0.95)).add(off.mul(0.18)))).level(0).toVar(), f = texture(noiseTexture(), vec2(turn.mul(5).sub(clock.mul(5.4)).add(h.mul(6)), w.y.mul(0.3).sub(clock.mul(2.3)).add(off.mul(0.4)))).level(0).toVar();
          const torn = n.b.mul(0.5).add(n.r.mul(0.22)).add(f.b.mul(0.38)).toVar(), shell = exp(off.sub(0.72).div(0.3).pow(2).negate()).add(exp(off.mul(off).mul(-9)).mul(ramp(0.75, 0.1, h)).mul(0.75)).toVar(), end = ramp(1, 0.55, h.add(n.g.sub(0.5).mul(0.35))).mul(ramp(0, 0.03, h)).toVar();
          const flame = ramp(0.5, 0.98, torn.add(shell.mul(0.3)).sub(0.06).sub(h.mul(0.12)).sub(this.gone.mul(0.75))).mul(shell).mul(end).mul(this.k).toVar(), soot = ramp(0.45, 0.85, n.g.mul(0.7).add(f.r.mul(0.3))).mul(ramp(1.9, 1, off)).mul(ramp(0.2, 0.75, h)).mul(ramp(1, 0.8, h)).mul(this.k).mul(this.gone.oneMinus()).toVar(), dens = flame.mul(1.5).add(soot.mul(1.25)).toVar();
          If(dens.greaterThan(0.004), () => {
            const cover = exp(dens.mul(len).negate()).oneMinus().toVar(), heat = flame.mul(ramp(1.15, 0, h).mul(0.4).add(0.5)).toVar(), lit = glow(heat).mul(flame).mul(3.4).add(vec3(0.012, 0.009, 0.008).add(vec3(0.5, 0.12, 0.02).mul(ramp(0.9, 0.25, h)).mul(ramp(1.7, 0.7, off))).mul(soot));
            light.addAssign(lit.div(dens).mul(cover).mul(clear)); clear.mulAssign(cover.oneMinus());
          });
        });
      });
      return vec4(light, clear.oneMinus());
    })(); this.body = drawn(g, m, 20); this.body.name = m.name;
    // Coals that ride round it, faster than the eye can hold: each is a hair as long as it goes in a hundredth of a second.
    const L = strip(3, 1) as InstancedBufferGeometry, rnd = rng(733); L.instanceCount = COALS; L.setAttribute('wSeed', new InstancedBufferAttribute(Float32Array.from({ length: COALS * 4 }, rnd), 4)); const s = attribute('wSeed', 'vec4') as N, M = glaze(), age = clock.mul(s.y.mul(0.35).add(0.32)).add(s.z.mul(7)).fract(), old = varying(age), show = varying(s.x);
    const path = (t: N): N => { const h = t.pow(0.8).mul(s.w.mul(0.75).add(0.3)), R = this.wide(h).mul(s.x.mul(0.8).add(0.75)).add(ramp(0.55, 1, t).mul(s.x.mul(3.5))), a = s.z.mul(40).add(t.mul(s.w.mul(12).add(17))), c = this.bend(h); return this.at.add(vec3(c.x.add(a.cos().mul(R)), h.mul(TALL), c.y.add(a.sin().mul(R)))); };
    M.positionNode = Fn(() => { const p = path(age).toVar(), way = path(age.add(0.006)).sub(p).toVar(), l = way.length().max(1e-4), dir = way.div(l), side = normalize(dir.cross(cameraPosition.sub(p)).add(vec3(0.0001))), long = l.mul(0.9).clamp(0.03, 0.34); return p.add(dir.mul(positionGeometry.x).mul(long)).add(side.mul(positionGeometry.y).mul(cameraPosition.distance(p).mul(0.0016).max(0.006)).mul(s.w.add(0.5))); })();
    M.colorNode = Fn(() => { const u = uv(), k = this.k.mul(ramp(0, 0.05, old)).mul(ramp(1, 0.45, old)).mul(ramp(1, 0.1, u.y.sub(0.5).abs().mul(2))).mul(u.x.mul(u.x)).mul(ramp(1, 0.85, u.x)).mul(ramp(0.4, 1.4, positionWorld.distance(cameraPosition))).toVar(); return vec4(mix(vec3(5, 1.1, 0.12), vec3(10, 5, 1.7), show.mul(old.oneMinus())).mul(k), k.mul(0.2)); })();
    this.coals = drawn(L, M, 21); this.coals.name = M.name = 'el:whirl-coals'; this.set(null);
  }
  set(p: V3 | null, k = 0, gone = 0, fat = 1, lean: V3 | null = null) { this.body.visible = this.coals.visible = !!p && k > 0.01; if (!p) return; this.at.value.set(p.x, p.y, p.z); this.k.value = k; this.gone.value = gone; this.fat.value = fat; if (lean) this.lean.value.set(lean.x, 0, lean.z); }
}

// ---- the thunderbolt ----
const BITS = 1500, HELD = 0.5;
/** Every leap is broken anew several times while it stands, as lightning strikes again down the same road, and throws off branches that end in nothing. One draw for all of it. */
class Bolts {
  readonly mesh: Mesh; private n = 0; private a: InstancedBufferAttribute; private b: InstancedBufferAttribute; private g: InstancedBufferGeometry;
  constructor() {
    const g = this.g = strip() as InstancedBufferGeometry; this.a = new InstancedBufferAttribute(new Float32Array(BITS * 4), 4); this.b = new InstancedBufferAttribute(new Float32Array(BITS * 4), 4); for (const [n, q] of [['bA', this.a], ['bB', this.b]] as const) { q.setUsage(DynamicDrawUsage); g.setAttribute(n, q); } g.instanceCount = 0;
    const A = attribute('bA', 'vec4') as N, B = attribute('bB', 'vec4') as N, m = glaze(), power = varying(B.w) as N, thin = varying(float(1)); void thin; m.name = 'el:bolt';
    m.positionNode = Fn(() => { const way = B.xyz.sub(A.xyz).toVar(), u = positionGeometry.x.add(0.5), p = A.xyz.add(way.mul(positionGeometry.x.mul(1.06).add(0.5))), side = normalize(way.cross(cameraPosition.sub(p)).add(vec3(0.0001))); void u; return p.add(side.mul(positionGeometry.y).mul(A.w.max(cameraPosition.distance(p).mul(0.009)))); })();
    m.colorNode = Fn(() => { const y = uv().y.sub(0.5).abs().mul(2), core = ramp(0.2, 0.06, y), halo = exp(y.mul(-4.2)).mul(ramp(1, 0.7, y)); return vec4(vec3(13, 16, 24).mul(core).add(vec3(0.6, 1.0, 2.9).mul(halo)).mul(power), core.mul(power.min(1)).mul(0.6)); })();
    this.mesh = drawn(g, m, 22); this.mesh.name = m.name; this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  private bit(p: number[], q: number[], wide: number, k: number) { if (this.n >= BITS) return; const i = this.n++ * 4, A = this.a.array as Float32Array, B = this.b.array as Float32Array; A[i] = p[0]; A[i + 1] = p[1]; A[i + 2] = p[2]; A[i + 3] = wide; B[i] = q[0]; B[i + 1] = q[1]; B[i + 2] = q[2]; B[i + 3] = k; }
  /** From `a` to `b`, broken in the middle again and again. */
  private road(a: number[], b: number[], times: number, rough: number, r: () => number) { let way = [a, b], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * rough; for (let t = 0; t < times; t++, d *= 0.54) { const out = [way[0]]; for (let i = 1; i < way.length; i++) { const p = way[i - 1], q = way[i]; out.push([(p[0] + q[0]) / 2 + (r() * 2 - 1) * d, (p[1] + q[1]) / 2 + (r() * 2 - 1) * d * 0.7, (p[2] + q[2]) / 2 + (r() * 2 - 1) * d], q); } way = out; } return way; }
  /** `n`: which leap of its chain, for its shape. */
  leap(l: Leap, id: number, n: number) {
    if (l.t > HELD) return; const beat = Math.floor(Math.min(l.t, 0.27) / 0.045), r = rng(id * 977 + n * 131 + beat * 17 + 5), k = strength(l.t), sky = l.sky, a = [l.a.x, l.a.y, l.a.z], b = [l.b.x, l.b.y, l.b.z], w = this.road(a, b, sky ? 6 : 4, sky ? 0.13 : 0.17, r), wide = sky ? 0.55 : 0.32; if (k < 0.015) return;
    for (let i = 1; i < w.length; i++) this.bit(w[i - 1], w[i], wide, k);
    const arms = sky ? 7 : 2, long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); for (let i = 0; i < arms; i++) { const s = w[1 + Math.floor(r() * (w.length - 2))], d = long * (sky ? 0.12 + r() * 0.16 : 0.2 + r() * 0.3), x = (b[0] - a[0]) / long, y = (b[1] - a[1]) / long, z = (b[2] - a[2]) / long, e = [s[0] + (x * 0.6 + r() * 1.8 - 0.9) * d, s[1] + (y * 0.6 + r() * 1.2 - 0.7) * d, s[2] + (z * 0.6 + r() * 1.8 - 0.9) * d], q = this.road(s, e, 3, 0.2, r); for (let j = 1; j < q.length; j++) this.bit(q[j - 1], q[j], wide * 0.5, k * 0.5 * (1 - j / q.length)); }
    // Where it goes in, it crawls about on him before it is spent.
    if (l.t < 0.36) for (let i = 0; i < 4; i++) { const c = (): number[] => [b[0] + (r() - 0.5) * 0.9, b[1] + (r() - 0.55) * 1.7, b[2] + (r() - 0.5) * 0.9], q = this.road(c(), c(), 3, 0.24, r); for (let j = 1; j < q.length; j++) this.bit(q[j - 1], q[j], 0.07, 0.5 * (1 - l.t / 0.36)); }
  }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) this.a.needsUpdate = this.b.needsUpdate = true; }
}
/** How bright a leap is `t` seconds after it: it strikes, goes dim, and strikes twice more down the same road. */
export const strength = (t: number) => t > HELD ? 0 : Math.max(Math.exp(-t * 16), t > 0.09 ? 0.75 * Math.exp(-(t - 0.09) * 15) : 0, t > 0.2 ? 0.4 * Math.exp(-(t - 0.2) * 13) : 0);
/** What it lights the stone with now: the strongest of them. */
export function meetLight(live: readonly Meet[]): { p: V3; c: [number, number, number]; power: number } | null {
  let best: { p: V3; c: [number, number, number]; power: number } | null = null; const put = (p: V3, c: [number, number, number], power: number) => { if (power > (best?.power ?? 0.5)) best = { p, c, power }; };
  for (const m of live) { if (m.kind === 'whirl') { const k = m.over ? 1 - ease(m.left / 0.8) : ease(m.t / 0.5); put({ x: m.p.x, y: m.p.y + 2.4, z: m.p.z }, [1, 0.42, 0.12], 95 * k * m.k * (1 + 0.12 * Math.sin(m.t * 23) + 0.08 * Math.sin(m.t * 37))); } else for (const l of m.leaps) put({ x: l.b.x, y: l.b.y + (l.sky ? 1.6 : 0.6), z: l.b.z }, [0.62, 0.78, 1], (l.sky ? 300 : 130) * strength(l.t)); } return best;
}

/** Draws what the wind becomes. */
export class MeetArt {
  readonly objects: Object3D[]; private whirl = new Whirl(); private bolts = new Bolts(); private art: CastArt; private smoke: Vapour; private r = rng(1207); private lit = new Map<number, number>(); private was = new Vector3(); private lean = new Vector3();
  constructor(art: CastArt, smoke: Vapour) { this.art = art; this.smoke = smoke; this.objects = [this.whirl.body, this.whirl.coals, this.bolts.mesh]; }
  draw(live: readonly Meet[], H: Hands, bends: Shimmer[], dt: number, go: boolean) {
    this.bolts.begin(); let whirl = false; for (const m of live) if (m.kind === 'whirl') { if (!whirl) this.turn(m, H, bends, dt, go); whirl = true; } else this.strike(m, H); if (!whirl) this.whirl.set(null); this.bolts.end(); if (!live.length) this.lit.clear();
  }
  private turn(m: Meet, H: Hands, bends: Shimmer[], dt: number, go: boolean) {
    const gone = m.over ? clamp(m.left / 0.95, 0, 1) : 0, k = ease(m.t / 0.55) * (1 - gone ** 2), size = 0.85 + 0.3 * m.k, p = m.p; if (m.t < 0.05) { this.was.set(p.x, p.y, p.z); this.lean.set(0, 0, 0); }
    // Its top hangs back behind its foot.
    if (dt > 0) { const e = 1 - Math.exp(-dt * 2.5); this.lean.x += (clamp((p.x - this.was.x) / dt, -4, 4) * 0.24 - this.lean.x) * e; this.lean.z += (clamp((p.z - this.was.z) / dt, -4, 4) * 0.24 - this.lean.z) * e; this.was.set(p.x, p.y, p.z); }
    this.whirl.set(gone < 1 ? p : null, k, gone, size * (0.55 + 0.45 * ease(m.t / 0.7)), this.lean); if (k < 0.02) return;
    for (let i = 0; i < 12; i++) { const a = i * gold + m.t * 6.2, d = 0.55 + 1.35 * Math.sqrt((i + 0.5) / 12), s = (1.25 - d * 0.32) * k; H.flame({ x: p.x + Math.cos(a) * d, y: p.y - s * 0.2, z: p.z + Math.sin(a) * d, size: s, power: 1, seed: 1 + i * 0.173, high: true }); }
    H.lamp({ x: p.x, y: p.y + 1.6, z: p.z }, 0xff7a2c, 170 * k, 26); H.lamp({ x: p.x, y: p.y + 5, z: p.z }, 0xff6a20, 110 * k, 26); bends.push({ p: new Vector3(p.x, p.y + 3.4, p.z), size: 2.6, power: 0.9 * k, lift: 1.7 }); if (!go) return;
    H.stamp({ x: p.x, z: p.z, r: 1.7, heat: 0.8 * k, mark: 0.45, press: 0.9 }); const a = this.r() * 6.283, e = 2 + this.r() * 1.6, at = { x: p.x + Math.cos(a) * e, y: p.y + 0.15, z: p.z + Math.sin(a) * e }, sp = 8; H.stamp({ x: at.x, z: at.z, r: 1, long: 2.2, yaw: Math.atan2(Math.sin(a), -Math.cos(a)), press: 0.5, ripple: -0.12 });
    this.smoke.puff(at, 1, 0.75, 0.6, 0.34 * k, 0.24, 1.1, { x: -Math.sin(a) * sp - Math.cos(a) * 3, y: 1.6, z: Math.cos(a) * sp - Math.sin(a) * 3 }); if (this.r() < 0.6) this.art.rocks.fling(at, 1, 0.13, 1, p.y, 0.4, { x: -Math.sin(a) * sp, y: 4 + this.r() * 4, z: Math.cos(a) * sp });
    const b = this.r() * 6.283; this.smoke.puff({ x: p.x + Math.cos(b) * 1.6 - this.lean.x, y: p.y + 8.4, z: p.z + Math.sin(b) * 1.6 - this.lean.z }, 1, 1.5, 1.2, 0.34 * k, 0.09, 2.2, { x: -Math.sin(b) * 5, y: 2.6, z: Math.cos(b) * 5 });
  }
  private strike(m: Meet, H: Hands) {
    for (const [i, l] of m.leaps.entries()) this.bolts.leap(l, m.id, i);
    for (let i = this.lit.get(m.id) ?? 0; i < m.leaps.length; i++) { const l = m.leaps[i], y = H.floor(l.b.x, l.b.z, l.b.y), low = l.b.y - y < 2.2; H.stamp({ x: l.b.x, z: l.b.z, r: l.sky ? 1.9 : 0.8, mark: low ? 0.85 : 0.3, heat: low ? 0.9 : 0.2, press: l.sky ? 0.9 : 0.4, ripple: l.sky ? -0.4 : -0.1 }); if (l.sky) { this.art.rocks.fling({ x: l.b.x, y: y + 0.1, z: l.b.z }, 16, 0.2, 6, y, 0.5, { x: 0, y: 4.5, z: 0 }); for (let j = 0; j < 9; j++) { const a = j * 0.698; this.smoke.puff({ x: l.b.x, y: y + 0.3, z: l.b.z }, 1, 0.8, 1.2, 0.4, 0.5, 1.1, { x: Math.cos(a) * 7, y: 1.4, z: Math.sin(a) * 7 }); } } } this.lit.set(m.id, m.leaps.length);
    let top: Leap | null = null; for (const l of m.leaps) if (!top || strength(l.t) >= strength(top.t)) top = l; if (top && top.t < HELD) H.lamp({ x: top.b.x, y: top.b.y + 0.8, z: top.b.z }, 0xa8c8ff, 260 * strength(top.t), 30);
  }
  dispose() { for (const o of this.objects as Mesh[]) { o.geometry.dispose(); (o.material as Material).dispose(); } }
}

