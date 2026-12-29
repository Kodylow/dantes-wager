import { DoubleSide, DynamicDrawUsage, InstancedInterleavedBuffer, InterleavedBufferAttribute, MeshStandardNodeMaterial, type Mesh } from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, exp, float, Fn, max, min, mix, normalize, positionGeometry, select, step, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { rng } from '../../sim/math.ts';
import type { V3 } from '../../sim/types.ts';
import { drawn, Env, noise, ramp, strip } from '../fx/env.ts';

const JETS = 1100, STAINS = 760, J = 20, S = 16;
export const STAIN = { splat: 0, pool: 1, run: 2, smear: 3 } as const;
/** What the world is, to blood: how high the floor is under a point, and what a straight line meets, as a point on stone and the way it faces. */
export interface Ground { floor(x: number, y: number, z: number): number | null; stone(a: V3, b: V3): { at: V3; n: V3 } | null; /** Whether there is stone right behind this point of a wall. */ backed(at: V3, n: V3): boolean }
const buffer = (n: number, stride: number) => { const data = new Float32Array(n * stride), buf = new InstancedInterleavedBuffer(data, stride, 1); buf.setUsage(DynamicDrawUsage); return { data, buf }; };
/** Blood in the air and on stone. Both are solid matter under the level's own lamps, thick and wet, and neither is a sprite: what flies is a ribbon laid along its own fall, and what lands is a stain drawn out the way it was going.
 *  Two draws. The GPU moves everything; the CPU writes each thing once, and works out where it will come down as it does so. */
export class Blood {
  jets: Mesh; stains: Mesh; readonly rand = rng(4177); private env: Env; private world: Ground; private a = buffer(JETS, J); private b = buffer(STAINS, S); private i = 0; private k = 0; private until = 0; private any = false;
  constructor(env: Env, world: Ground) {
    this.env = env; this.world = world; for (let i = 0; i < JETS; i++) this.a.data[i * J + 3] = -1e4; for (let i = 0; i < STAINS; i++) this.b.data[i * S + 3] = 1e9;
    const g = strip(12); g.instanceCount = JETS; ['bAt', 'bFrom', 'bTo', 'bForm', 'bFlat'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(this.a.buf, 4, i * 4))); this.jets = drawn(g, this.air(), 0);
    const f = strip(); f.instanceCount = STAINS; ['sAt', 'sAlong', 'sUp', 'sForm'].forEach((n, i) => f.setAttribute(n, new InterleavedBufferAttribute(this.b.buf, 4, i * 4))); this.stains = drawn(f, this.stone(), 6); this.jets.receiveShadow = this.stains.receiveShadow = true; this.jets.visible = this.stains.visible = false;
  }
  update() { this.jets.visible = this.env.clock.value < this.until; this.stains.visible = this.any; }

  // --- in the air -------------------------------------------------------------
  /** One ribbon. Its head leaves with `u`, its tail `dur` seconds later with `w`. `flat`: the way a sheet lies across its flight, or null for a rope. */
  private jet(p: V3, ux: number, uy: number, uz: number, wx: number, wy: number, wz: number, dur: number, life: number, width: number, floor: number, flat: V3 | null, wait = 0) {
    const d = this.a.data, i = this.i * J, now = this.env.clock.value + wait; this.i = (this.i + 1) % JETS; d[i] = p.x; d[i + 1] = p.y; d[i + 2] = p.z; d[i + 3] = now; d[i + 4] = ux; d[i + 5] = uy; d[i + 6] = uz; d[i + 7] = dur; d[i + 8] = wx; d[i + 9] = wy; d[i + 10] = wz; d[i + 11] = life; d[i + 12] = width; d[i + 13] = this.rand(); d[i + 14] = floor; d[i + 15] = flat ? 1 : 0; d[i + 16] = flat?.x ?? 0; d[i + 17] = flat?.y ?? 0; d[i + 18] = flat?.z ?? 0; d[i + 19] = DRAG; this.a.buf.needsUpdate = true; this.until = Math.max(this.until, now + dur + life);
  }
  /** Follows one drop down and leaves its mark where it lands. */
  private land(p: V3, vx: number, vy: number, vz: number, size: number, wait: number) {
    let x = p.x, y = p.y, z = p.z, t = 0; const h = 0.07; for (let n = 0; n < 16; n++) {
      const k = Math.exp(-DRAG * h), nx = x + vx * h, ny = y + vy * h, nz = z + vz * h; vx *= k; vz *= k; vy = vy * k - G * h; t += h; if (n % 2 === 0) { const w = this.world.stone({ x, y, z }, { x: nx + vx * h, y: ny + vy * h, z: nz + vz * h }); if (w) { this.wall(w.at, w.n, size * 1.5, wait + t); return; } }
      const f = this.world.floor(nx, Math.max(ny, y), nz); if (f !== null && ny <= f + 0.02) { const s = Math.hypot(vx, vz) || 1, long = 1 + Math.min(2.6, s * 0.42); this.stain(STAIN.splat, { x: nx, y: f, z: nz }, vx / s, 0, vz / s, 0, 1, 0, size * long, size, wait + t, 0); return; } x = nx; y = ny; z = nz;
    }
  }
  /** Drops and ropes along `d`. `n` of them. */
  spray(p: V3, d: V3, n: number, speed: number, spread: number, floor: number, thick = 1, marks = 0.3, wait = 0) {
    const R = this.rand; n = Math.round(n * 1.5); marks /= 1.4; for (let i = 0; i < n; i++) {
      const a = R() * 6.283, h = R() * 2 - 1, w = Math.sqrt(1 - h * h), s = spread * Math.sqrt(R()), rope = R() < 0.24, v = speed * (0.18 + R() * R() * 1.1); let x = d.x + Math.cos(a) * w * s, y = d.y + h * s + 0.16, z = d.z + Math.sin(a) * w * s; const l = Math.hypot(x, y, z) || 1; x *= v / l; y *= v / l; z *= v / l; const q = rope ? 0.45 + R() * 0.35 : 0.96, at = { x: p.x + (R() - 0.5) * 0.08, y: p.y + (R() - 0.5) * 0.08, z: p.z + (R() - 0.5) * 0.08 };
      this.jet(at, x, y, z, x * q, y * q - 0.3, z * q, rope ? 0.03 + R() * 0.05 : 0.0035 + R() * 0.006, rope ? 0.2 + R() * 0.16 : 0.6 + R() * 0.4, (rope ? 0.015 + R() * R() * 0.026 : 0.009 + R() * R() * 0.028) * thick, floor, null, wait); if (R() < marks) this.land(at, x, y, z, (rope ? 0.13 : 0.07) + R() * R() * 0.22 * thick, wait);
    }
  }
  /** A sheet thrown off the blade: it leaves along the way the edge was going, turns with it, and tears as it goes. `out`: from the one who struck to the one struck. */
  sheet(p: V3, d: V3, out: V3, speed: number, wide: number, floor: number, wait = 0) {
    const R = this.rand, t = 0.55, ux = d.x * speed + out.x * speed * 0.15, uy = d.y * speed + 0.9 + R(), uz = d.z * speed + out.z * speed * 0.15, wx = (d.x * t + out.x * 0.55) * speed * 0.62, wy = d.y * speed * 0.4 + 0.5, wz = (d.z * t + out.z * 0.55) * speed * 0.62, tilt = (R() - 0.5) * 0.5; this.jet(p, ux, uy, uz, wx, wy, wz, 0.06 + R() * 0.035, 0.3 + R() * 0.1, wide, floor, { x: out.x, y: out.y + tilt + 0.35, z: out.z }, wait); for (let i = 0; i < 3; i++) { const k = R(); this.land(p, ux + (wx - ux) * k, uy + (wy - uy) * k, uz + (wz - uz) * k, 0.2 + R() * 0.28, wait); }
  }
  /** One beat of a cut artery. `k`: how strong it still is. */
  gush(p: V3, d: V3, k: number, floor: number) {
    const R = this.rand, v = 2 + 3 * k; for (let i = 0; i < 4; i++) { const a = R() * 6.283, s = 0.05 + 0.2 * R(), x = d.x * v + Math.cos(a) * s * v, y = d.y * v + 0.5, z = d.z * v + Math.sin(a) * s * v, b = 0.45 + R() * 0.3, turn = (R() - 0.5) * 1.1; this.jet(p, x, y, z, x * b + turn, y * b, z * b - turn, 0.05 + R() * 0.05, 0.3 + R() * 0.15, (0.012 + 0.014 * R()) * (0.6 + 0.5 * k), floor, null, i * 0.02); this.land(p, x * 0.85, y * 0.85, z * 0.85, 0.12 + 0.2 * R() * k, 0.05); } this.spray(p, d, 7 + Math.round(8 * k), v, 0.42, floor, 0.8, 0.16);
  }

  // --- on stone ---------------------------------------------------------------
  stain(kind: number, p: V3, tx: number, ty: number, tz: number, nx: number, ny: number, nz: number, long: number, wide: number, wait = 0, grow = 0) { const d = this.b.data, i = this.k * S; this.k = (this.k + 1) % STAINS; d.set([p.x, p.y, p.z, this.env.clock.value + wait, tx, ty, tz, long, nx, ny, nz, wide, kind, grow, this.rand(), 0.006 + 0.012 * this.rand()], i); this.b.buf.needsUpdate = true; this.any = true; }
  /** On a wall it runs down. */
  wall(at: V3, n: V3, size: number, wait = 0) {
    // It must have stone behind the whole of it, or it would hang in the air past an edge.
    for (; ; size *= 0.65) { if (size < 0.16) return; const w = size * 0.45; if ([[-w, size * 0.45], [w, size * 0.45], [-w, -size * 1.3], [w, -size * 1.3]].every(([a, b]) => this.world.backed({ x: at.x - n.z * a, y: at.y + b, z: at.z + n.x * a }, n))) break; }
    this.stain(STAIN.run, { x: at.x, y: at.y - size * 0.5, z: at.z }, 0, -1, 0, n.x, 0, n.z, size * 2.1, size * 1.1, wait, 1.6); }
  /** It spreads from under a body for as long as the body has any. */
  pool(p: V3, size: number, secs: number) { const f = this.world.floor(p.x, p.y + 0.3, p.z); if (f === null) return; const a = this.rand() * 6.283; this.stain(STAIN.pool, { x: p.x, y: f, z: p.z }, Math.cos(a), 0, Math.sin(a), 0, 1, 0, size, size * (0.7 + 0.25 * this.rand()), 0, secs); }

  // --- how it looks -------------------------------------------------------------
  private air() {
    const E = this.env, m = new MeshStandardNodeMaterial({ side: DoubleSide, metalness: 0 }), at = attribute<'vec4'>('bAt', 'vec4'), from = attribute<'vec4'>('bFrom', 'vec4'), to = attribute<'vec4'>('bTo', 'vec4'), form = attribute<'vec4'>('bForm', 'vec4'), flat = attribute<'vec4'>('bFlat', 'vec4');
    const age = E.clock.sub(at.w), s = uv().x, across = varying(positionGeometry.y.mul(2)), along = varying(s), seed = varying(form.y), sheet = varying(form.w), old = varying(age.sub(s.mul(from.w)).max(0).div(to.w)), floor = varying(form.z), nrm = varying(vec3(0)), high = varying(float(0)), len = varying(float(0)), flew = varying(age.sub(s.mul(from.w)).max(0));
    const place = (u: ReturnType<typeof float>) => { const t = age.sub(u.mul(from.w)).max(0), v = mix(from.xyz, to.xyz, u); // A strand is never straight: it left a moving wound, and it wavers more the longer it flies.
      const k = form.w.greaterThan(0.5).select(float(0.12), float(1)).mul(t.mul(from.xyz.length()).mul(0.03).min(0.055)), q = u.mul(from.w).mul(34).add(form.y.mul(40)); return at.xyz.add(v.mul(exp(t.mul(-DRAG)).oneMinus()).div(DRAG)).add(vec3(0, t.mul(t).mul(-G / 2), 0)).add(vec3(q.sin().add(q.mul(2.3).add(1.7).sin().mul(0.5)), q.mul(1.3).add(form.y.mul(9)).cos(), q.mul(0.9).add(2.1).sin().add(q.mul(2.7).cos().mul(0.4))).mul(k)); };
    m.positionNode = Fn(() => {
      const here = place(s as never).toVar(), way = normalize(place(s.sub(0.04) as never).sub(place(s.add(0.04) as never)).add(vec3(0.0001, 0.0002, 0))).toVar(), eye = normalize(cameraPosition.sub(here)).toVar(), side = normalize(way.cross(eye).add(vec3(0, 0.0001, 0))).toVar(), lie = normalize(flat.xyz.add(vec3(0, 0.0001, 0))), t = age.sub(s.mul(from.w)).max(0), swell = select(form.w.greaterThan(0.5), ramp(0, 0.16, t).mul(0.75).add(0.25), ramp(0, 0.03, t).mul(ramp(0.9, 0.2, t).mul(0.55).add(0.45))), taper = ramp(0, 0.14, s).mul(ramp(1, 0.72, s)).mul(0.85).add(0.15), wide = form.x.mul(swell).mul(taper).mul(ramp(0.4, 1.7, cameraPosition.distance(here)) /* a drop that comes at the lens would fill it */).max(select(form.w.greaterThan(0.5), float(0), cameraPosition.distance(here).mul(0.0011)));
      const dir = select(form.w.greaterThan(0.5), lie, side).toVar(), n = select(form.w.greaterThan(0.5), normalize(way.cross(lie).add(vec3(0, 0.0001, 0))), eye).toVar(), p = here.add(dir.mul(positionGeometry.y.mul(2).mul(wide))).toVar(); nrm.assign(normalize(n.mul(select(n.dot(eye).lessThan(0), float(-1), float(1))).add(dir.mul(positionGeometry.y.mul(select(form.w.greaterThan(0.5), float(0.5), float(1.7))))))); high.assign(p.y); len.assign(from.xyz.length().mul(from.w));
      return mix(at.xyz, p, step(0, age).mul(step(age, to.w.add(from.w))));
    })();
    const n = noise().sample(vec2(along.mul(len.mul(0.55).add(0.12)).add(seed.mul(7.1)), across.mul(select(sheet.greaterThan(0.5), float(0.3), float(0.03))).add(seed.mul(3.7)))).toVar(), bead = along.mul(len.div(0.055).max(1).floor()).add(0.0001), one = bead.floor().mul(12.99).add(seed.mul(78.2)).sin().mul(43758.5).fract(), mid = bead.fract().sub(0.5).mul(2),
      // Whole for a tenth of a second, then a string of drops of every size, some of them gone; round at both ends.
      burst = ramp(0.035, 0.13, flew), drop = one.mul(0.75).add(0.2).mul(ramp(0.12, 0.2, one).max(burst.oneMinus())), rope = mix(across.abs().oneMinus().add(n.r.sub(0.5).mul(1.1)), float(1).sub(vec2(across.div(drop.max(0.05)), mid.div(drop.mul(0.55).add(0.25).max(0.05))).length()).add(0.12), burst).sub(old.pow(6)), torn = across.abs().oneMinus().mul(1.6).min(1).mul(0.6).add(n.r.sub(0.5).mul(1.25)).add(n.b.sub(0.5).mul(0.55)).sub(old.mul(1.7)).sub(0.12);
    m.maskNode = select(sheet.greaterThan(0.5), torn.greaterThan(0.08), rope.greaterThan(0.12)).and(high.greaterThan(floor));
    const thin = select(sheet.greaterThan(0.5), ramp(0.5, 0.08, torn), float(0.15)); m.colorNode = mix(vec3(0.048, 0.0014, 0.0016), vec3(0.14, 0.0042, 0.0038), thin.add(n.g.sub(0.5).mul(0.5)).clamp(0, 1)); m.roughnessNode = float(0.3);
    m.normalNode = normalize(cameraViewMatrix.mul(vec4(nrm.add(vec3(n.g.sub(0.5), n.b.sub(0.5), n.r.sub(0.5)).mul(0.9)), 0)).xyz); m.emissiveNode = vec3(0.0022, 0.0001, 0.0001); return m;
  }
  private stone() {
    const E = this.env, m = new MeshStandardNodeMaterial({ metalness: 0, transparent: true }), at = attribute<'vec4'>('sAt', 'vec4'), t = attribute<'vec4'>('sAlong', 'vec4'), up = attribute<'vec4'>('sUp', 'vec4'), form = attribute<'vec4'>('sForm', 'vec4'), f = varying(form), age = varying(E.clock.sub(at.w)), size = varying(vec2(t.w, up.w)), T = varying(t.xyz), N = varying(up.xyz);
    m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -4; m.polygonOffsetUnits = -4;
    m.positionNode = Fn(() => { const q = positionGeometry.xy, b = up.xyz.cross(t.xyz); return at.xyz.add(up.xyz.mul(form.w.add(0.012))).add(t.xyz.mul(q.x.mul(t.w)).add(b.mul(q.y.mul(up.w))).mul(step(0, E.clock.sub(at.w)))); })();
    const p = uv().sub(0.5).mul(2), w = p.mul(size), s = f.z.mul(7), r = p.length(), n = noise().sample(w.mul(0.21).add(s)).toVar(), fine = noise().sample(w.mul(0.75).add(s.mul(1.7))).toVar(), grown = exp(age.max(0).div(f.y.max(0.01)).mul(-1.7)).oneMinus(), is = (k: number) => f.x.sub(k).abs().lessThan(0.5);
    // A splat is heaviest where it struck, drawn out ahead, with loose drops round it. A pool is whole, and has a lip. On a wall each run finds its own way down.
    const drops = ramp(0.62, 0.78, fine.r.add(fine.b.mul(0.12))).mul(ramp(1, 0.5, r)), rays = ramp(0.52, 0.74, noise().sample(vec2(w.x.mul(0.12).add(s), w.y.mul(1.5).add(s.mul(2)))).r).mul(ramp(1, 0.1, p.x.abs())).mul(ramp(0.7, 0, p.y.abs())), core = float(0.82).sub(vec2(p.x.add(0.28).mul(select(p.x.lessThan(-0.28), float(1.5), float(0.95))), p.y.mul(1.45)).length()).add(n.r.sub(0.5).mul(1.25)), splat = max(core, max(drops, rays).mul(0.62));
    const pool = grown.mul(0.86).sub(r).add(n.r.sub(0.5).mul(0.5)).mul(2.4), lane = p.y.mul(5).add(s), cell = lane.floor(), h = cell.mul(12.99).sin().mul(43758.5).fract(), run = ramp(0.36, 0.1, lane.fract().sub(0.5).abs().add(n.g.sub(0.5).mul(0.3))).mul(step(p.x, h.mul(1.5).mul(grown).sub(0.55))).mul(ramp(0.9, 0.55, p.y.abs())).mul(step(-0.6, p.x)), blot = float(0.62).sub(vec2(p.x.add(0.52).mul(1.7), p.y).length()).add(fine.r.sub(0.5).mul(1.2)), wall = max(blot, run.mul(0.6)), smear = ramp(0.36, 0.7, noise().sample(vec2(w.x.mul(0.07).add(s), w.y.mul(1.1).add(s))).r).mul(ramp(1, 0.55, p.x.abs())).mul(ramp(1, 0.4, p.y.abs())).mul(0.7);
    const deep = select(is(0), splat, select(is(1), pool, select(is(2), wall, smear))).toVar(), wet = exp(age.max(0).mul(-0.022)), thick = ramp(0.22, 0.75, deep), E1 = E.clear(); m.opacityNode = ramp(0.2, 0.32, deep).mul(ramp(0, 0.04, age)).mul(thick.mul(0.2).add(0.78)).mul(min(E1.mul(4), 1));
    m.colorNode = mix(mix(vec3(0.042, 0.0016, 0.0016), vec3(0.018, 0.002, 0.0018), wet.oneMinus()), mix(vec3(0.034, 0.0014, 0.0018), vec3(0.014, 0.002, 0.002), wet.oneMinus()), thick); m.roughnessNode = mix(float(0.62), mix(float(0.85), float(0.62), thick), wet);
    const B = N.cross(T), k = thick.oneMinus().mul(0.1).add(0.05), tip = T.mul(n.g.sub(0.5)).add(B.mul(fine.g.sub(0.5))).mul(k); m.normalNode = normalize(cameraViewMatrix.mul(vec4(N.add(tip), 0)).xyz); return m;
  }
}
/** Metres a second lost each second, and gravity, for blood in the air. */
const DRAG = 1.9, G = 17;
