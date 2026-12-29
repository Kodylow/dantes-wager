import { DoubleSide, DynamicDrawUsage, InstancedInterleavedBuffer, InterleavedBufferAttribute, MeshPhysicalNodeMaterial, type Mesh } from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, exp, float, Fn, max, min, mix, normalize, output, positionGeometry, select, step, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { rng } from '../../sim/math.ts';
import type { V3 } from '../../sim/types.ts';
import { FIGURE } from '../body/sever.ts';
import { drawn, Env, noise, ramp, strip } from '../fx/env.ts';

const JETS = 820, STAINS = 760, VEILS = 44, J = 20, S = 16, VS = 16;
/** Nothing red may be nearer the lens than this: it would fill the picture. */
const LENS = 1.25;
export const STAIN = { splat: 0, pool: 1, run: 2, smear: 3 } as const;
/** What the world is, to blood: how high the floor is under a point, and what a straight line meets, as a point on stone and the way it faces. */
export interface Ground { floor(x: number, y: number, z: number): number | null; stone(a: V3, b: V3): { at: V3; n: V3 } | null; /** Whether there is stone right behind this point of a wall. */ backed(at: V3, n: V3): boolean }
const buffer = (n: number, stride: number) => { const data = new Float32Array(n * stride), buf = new InstancedInterleavedBuffer(data, stride, 1); buf.setUsage(DynamicDrawUsage); return { data, buf }; };
/** Blood in the air and on stone. Both are solid matter under the level's own lamps, thick and wet, and neither is a sprite: what flies is a ribbon laid along its own fall, and what lands is a stain drawn out the way it was going.
 *  Three draws. The GPU moves everything; the CPU writes each thing once, and works out where it will come down as it does so. */
export class Blood {
  jets: Mesh; stains: Mesh; veils: Mesh; private c = buffer(VEILS, VS); private n = 0; private over = 0; readonly rand = rng(4177); private env: Env; private world: Ground; private a = buffer(JETS, J); private b = buffer(STAINS, S); private i = 0; private k = 0; private until = 0; private any = false;
  /** Its own time. A long finisher slows everything else to a crawl; what is thrown in the air must not hang there. */ readonly clock = uniform(0); /** In a finisher, seen from near: a third of the size, and finer. */ near = false;
  constructor(env: Env, world: Ground) {
    this.env = env; this.world = world; for (let i = 0; i < JETS; i++) this.a.data[i * J + 3] = -1e4; for (let i = 0; i < STAINS; i++) this.b.data[i * S + 3] = 1e9;
    const g = strip(12); g.instanceCount = JETS; ['bAt', 'bFrom', 'bTo', 'bForm', 'bFlat'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(this.a.buf, 4, i * 4))); this.jets = drawn(g, this.air(), 0);
    const f = strip(); f.instanceCount = STAINS; ['sAt', 'sAlong', 'sUp', 'sForm'].forEach((n, i) => f.setAttribute(n, new InterleavedBufferAttribute(this.b.buf, 4, i * 4))); this.stains = drawn(f, this.stone(), 6); for (let i = 0; i < VEILS; i++) this.c.data[i * VS + 3] = -1e4; const h = strip(16, 6); h.instanceCount = VEILS; ['vAt', 'vA', 'vB', 'vForm'].forEach((n, i) => h.setAttribute(n, new InterleavedBufferAttribute(this.c.buf, 4, i * 4))); this.veils = drawn(h, this.skin(), 0); this.veils.receiveShadow = true; this.veils.visible = false; this.jets.receiveShadow = this.stains.receiveShadow = true; this.jets.visible = this.stains.visible = false;
  }
  update(dt: number) { this.clock.value += dt; this.jets.visible = this.clock.value < this.until; this.stains.visible = this.any; this.veils.visible = this.clock.value < this.over; }

  // --- in the air -------------------------------------------------------------
  /** One ribbon. Its head leaves with `u`, its tail `dur` seconds later with `w`. `flat`: the way a sheet lies across its flight, or null for a rope. */
  private jet(p: V3, ux: number, uy: number, uz: number, wx: number, wy: number, wz: number, dur: number, life: number, width: number, floor: number, flat: V3 | null, wait = 0) {
    const d = this.a.data, i = this.i * J, now = this.clock.value + wait; this.i = (this.i + 1) % JETS; d[i] = p.x; d[i + 1] = p.y; d[i + 2] = p.z; d[i + 3] = now; d[i + 4] = ux; d[i + 5] = uy; d[i + 6] = uz; d[i + 7] = dur; d[i + 8] = wx; d[i + 9] = wy; d[i + 10] = wz; d[i + 11] = life; d[i + 12] = width; d[i + 13] = this.rand(); d[i + 14] = floor; d[i + 15] = flat ? 1 : 0; d[i + 16] = flat?.x ?? 0; d[i + 17] = flat?.y ?? 0; d[i + 18] = flat?.z ?? 0; d[i + 19] = DRAG; this.a.buf.needsUpdate = true; this.until = Math.max(this.until, now + dur + life);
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
    const R = this.rand; n = Math.round(n * 2); marks /= 1.9; for (let i = 0; i < n; i++) {
      const a = R() * 6.283, h = R() * 2 - 1, w = Math.sqrt(1 - h * h), s = spread * Math.sqrt(R()), rope = R() < 0.34, v = speed * (0.18 + R() * R() * 1.1); let x = d.x + Math.cos(a) * w * s, y = d.y + h * s + 0.16, z = d.z + Math.sin(a) * w * s; const l = Math.hypot(x, y, z) || 1; x *= v / l; y *= v / l; z *= v / l; const q = rope ? 0.45 + R() * 0.35 : 0.96, at = { x: p.x + (R() - 0.5) * 0.08, y: p.y + (R() - 0.5) * 0.08, z: p.z + (R() - 0.5) * 0.08 };
      this.jet(at, x, y, z, x * q, y * q - 0.3, z * q, rope ? 0.05 + R() * 0.07 : 0.004 + R() * 0.008, rope ? 0.22 + R() * 0.14 : 0.28 + R() * 0.2, (rope ? 0.0038 + R() * R() * 0.0085 : 0.0025 + R() * R() * R() * 0.0095) * thick, floor, null, wait); if (R() < marks) this.land(at, x, y, z, (rope ? 0.13 : 0.07) + R() * R() * 0.22 * thick, wait);
    }
  }
  /** A sheet thrown off the blade: one skin of blood from the wound out along the whole sweep of the edge, which stretches as it flies, tears into strings, and falls. `d`: the way the edge was going. `out`: from the one who struck to the one struck. */
  sheet(p: V3, d: V3, out: V3, speed: number, wide: number, floor: number, wait = 0) {
    const R = this.rand, D = this.c.data, i = this.n * VS, now = this.clock.value + wait, unit = (x: number, y: number, z: number) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l] as const; }, late = 0.2 + R() * 0.25, tilt = (R() - 0.35) * 0.3, A = unit(out.x + d.x * late, out.y + d.y * late + 0.22 + tilt, out.z + d.z * late), B = unit(d.x + out.x * 0.12, d.y + 0.12 - tilt * 0.6, d.z + out.z * 0.12), life = this.near ? 0.36 + R() * 0.08 : 0.42 + R() * 0.1; if (this.near) { speed *= 0.75; wide *= 0.7; } this.n = (this.n + 1) % VEILS;
    D.set([p.x, p.y, p.z, now, ...A, speed * 0.95, ...B, life, floor, R(), wide, 0], i); this.c.buf.needsUpdate = true; this.over = Math.max(this.over, now + life);
    // What the skin comes apart into: marks where it lands, and a haze of drops too fine to follow.
    const go = (k: number, v: number) => unit(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k).map(x => x * v) as [number, number, number]; const n = Math.round(3 + wide * 9); for (let k = 0; k < n; k++) { const [x, y, z] = go(R(), speed * (0.35 + R() * 0.6)); this.land(p, x, y, z, 0.12 + R() * R() * 0.34, wait); }
    for (let k = 0; k < (this.near ? 64 : 14) + wide * 40; k++) { const [x, y, z] = go(R(), speed * (0.5 + R() * 0.85)), w = speed * 0.09; this.jet(p, x + (R() - 0.5) * w, y + (R() - 0.3) * w, z + (R() - 0.5) * w, x, y, z, 0.002, 0.2 + R() * 0.24, 0.0018 + R() * R() * 0.0045, floor, null, wait + 0.02); }
  }
  /** One beat of a cut artery. `k`: how strong it still is. */
  gush(p: V3, d: V3, k: number, floor: number) {
    const R = this.rand, v = 2.6 + 2.6 * k; for (let i = 0; i < 6; i++) { const a = R() * 6.283, s = 0.03 + 0.12 * R(), x = d.x * v + Math.cos(a) * s * v, y = d.y * v + 0.5, z = d.z * v + Math.sin(a) * s * v, b = 0.45 + R() * 0.3, turn = (R() - 0.5) * 0.6; this.jet(p, x, y, z, x * b + turn, y * b, z * b - turn, 0.06 + R() * 0.05, 0.28 + R() * 0.12, (0.0045 + 0.007 * R()) * (0.6 + 0.5 * k), floor, null, i * 0.013); if (i < 3) this.land(p, x * 0.85, y * 0.85, z * 0.85, 0.12 + 0.2 * R() * k, 0.05); } this.spray(p, d, 5 + Math.round(6 * k), v, 0.3, floor, 0.8, 0.16);
  }

  // --- on stone ---------------------------------------------------------------
  stain(kind: number, p: V3, tx: number, ty: number, tz: number, nx: number, ny: number, nz: number, long: number, wide: number, wait = 0, grow = 0) { const d = this.b.data, i = this.k * S; this.k = (this.k + 1) % STAINS; d.set([p.x, p.y, p.z, this.clock.value + wait, tx, ty, tz, long, nx, ny, nz, wide, kind, grow, this.rand(), 0.006 + 0.012 * this.rand()], i); this.b.buf.needsUpdate = true; this.any = true; }
  /** On a wall it runs down. */
  wall(at: V3, n: V3, size: number, wait = 0) {
    // It must have stone behind the whole of it, or it would hang in the air past an edge.
    for (; ; size *= 0.65) { if (size < 0.16) return; const w = size * 0.45; if ([[-w, size * 0.45], [w, size * 0.45], [-w, -size * 1.3], [w, -size * 1.3]].every(([a, b]) => this.world.backed({ x: at.x - n.z * a, y: at.y + b, z: at.z + n.x * a }, n))) break; }
    this.stain(STAIN.run, { x: at.x, y: at.y - size * 0.5, z: at.z }, 0, -1, 0, n.x, 0, n.z, size * 2.1, size * 1.1, wait, 1.6); }
  /** It spreads from under a body for as long as the body has any. */
  pool(p: V3, size: number, secs: number) { const f = this.world.floor(p.x, p.y + 0.3, p.z); if (f === null) return; const a = this.rand() * 6.283; this.stain(STAIN.pool, { x: p.x, y: f, z: p.z }, Math.cos(a), 0, Math.sin(a), 0, 1, 0, size, size * (0.7 + 0.25 * this.rand()), 0, secs); }

  // --- how it looks -------------------------------------------------------------
  private air() {
    const m = new MeshPhysicalNodeMaterial({ side: DoubleSide, metalness: 0 }), at = attribute<'vec4'>('bAt', 'vec4'), from = attribute<'vec4'>('bFrom', 'vec4'), to = attribute<'vec4'>('bTo', 'vec4'), form = attribute<'vec4'>('bForm', 'vec4'), flat = attribute<'vec4'>('bFlat', 'vec4');
    const age = this.clock.sub(at.w), s = uv().x, across = varying(positionGeometry.y.mul(2)), along = varying(s), seed = varying(form.y), sheet = varying(form.w), old = varying(age.sub(s.mul(from.w)).max(0).div(to.w)), floor = varying(form.z), nrm = varying(vec3(0)), high = varying(float(0)), len = varying(float(0)), flew = varying(age.sub(s.mul(from.w)).max(0));
    const place = (u: ReturnType<typeof float>) => { const t = age.sub(u.mul(from.w)).max(0), v = mix(from.xyz, to.xyz, u); // A strand is never straight: it left a moving wound, and it wavers more the longer it flies.
      const k = form.w.greaterThan(0.5).select(float(0.12), float(1)).mul(t.mul(from.xyz.length()).mul(0.03).min(0.055)), q = u.mul(from.w).mul(34).add(form.y.mul(40)); return at.xyz.add(v.mul(exp(t.mul(-DRAG)).oneMinus()).div(DRAG)).add(vec3(0, t.mul(t).mul(-G / 2), 0)).add(vec3(q.sin().add(q.mul(2.3).add(1.7).sin().mul(0.5)), q.mul(1.3).add(form.y.mul(9)).cos(), q.mul(0.9).add(2.1).sin().add(q.mul(2.7).cos().mul(0.4))).mul(k)); };
    m.positionNode = Fn(() => {
      const here = place(s as never).toVar(), way = normalize(place(s.sub(0.04) as never).sub(place(s.add(0.04) as never)).add(vec3(0.0001, 0.0002, 0))).toVar(), eye = normalize(cameraPosition.sub(here)).toVar(), side = normalize(way.cross(eye).add(vec3(0, 0.0001, 0))).toVar(), lie = normalize(flat.xyz.add(vec3(0, 0.0001, 0))), t = age.sub(s.mul(from.w)).max(0), swell = select(form.w.greaterThan(0.5), ramp(0, 0.16, t).mul(0.75).add(0.25), ramp(0, 0.03, t).mul(ramp(0.9, 0.2, t).mul(0.55).add(0.45))), taper = ramp(0, 0.14, s).mul(ramp(1, 0.72, s)).mul(0.85).add(0.15), wide = form.x.mul(swell).mul(taper).mul(ramp(LENS, LENS + 0.9, cameraPosition.distance(here)) /* a drop that comes at the lens would fill it */).max(select(form.w.greaterThan(0.5), float(0), cameraPosition.distance(here).mul(0.0011)));
      const dir = select(form.w.greaterThan(0.5), lie, side).toVar(), n = select(form.w.greaterThan(0.5), normalize(way.cross(lie).add(vec3(0, 0.0001, 0))), eye).toVar(), p = here.add(dir.mul(positionGeometry.y.mul(2).mul(wide))).toVar(); nrm.assign(normalize(n.mul(select(n.dot(eye).lessThan(0), float(-1), float(1))).add(dir.mul(positionGeometry.y.mul(select(form.w.greaterThan(0.5), float(0.5), float(1.7))))))); high.assign(p.y); len.assign(from.xyz.length().mul(from.w));
      return mix(at.xyz, p, step(0, age).mul(step(age, to.w.add(from.w))));
    })();
    const n = noise().sample(vec2(along.mul(len.mul(0.55).add(0.12)).add(seed.mul(7.1)), across.mul(select(sheet.greaterThan(0.5), float(0.3), float(0.03))).add(seed.mul(3.7)))).toVar(), bead = along.mul(len.div(0.1).max(1).floor()).add(n.g.sub(0.5).mul(len.mul(9).min(1.8))).add(0.0001), one = bead.floor().mul(12.99).add(seed.mul(78.2)).sin().mul(43758.5).fract(), mid = bead.fract().sub(0.5).mul(2),
      // Whole for a tenth of a second, then a string of drops of every size, some of them gone; round at both ends.
      burst = ramp(0.04, 0.14, flew), thread = float(1).sub(across.abs().div(ramp(0.42, 0.08, flew).mul(0.34).mul(one.mul(0.5).add(0.5)).max(0.001))).max(0).mul(0.6), drop = one.mul(0.75).add(0.2).mul(ramp(0.12, 0.2, one).max(burst.oneMinus())), rope = mix(across.abs().oneMinus().add(n.r.sub(0.5).mul(1.1)), float(1).sub(vec2(across.div(drop.max(0.05)), mid.div(drop.mul(0.75).add(0.25).max(0.05))).length()).add(0.12).max(thread), burst).sub(old.pow(6)), torn = across.abs().oneMinus().mul(1.6).min(1).mul(0.6).add(n.r.sub(0.5).mul(1.25)).add(n.b.sub(0.5).mul(0.55)).sub(old.mul(1.7)).sub(0.12);
    m.maskNode = select(sheet.greaterThan(0.5), torn.greaterThan(0.08), rope.greaterThan(0.12)).and(high.greaterThan(floor));
    const thin = select(sheet.greaterThan(0.5), ramp(0.5, 0.08, torn), float(0.15)); m.colorNode = mix(vec3(0.075, 0.0016, 0.0016), vec3(0.155, 0.004, 0.0035), thin.add(n.g.sub(0.5).mul(0.5)).clamp(0, 1)); m.roughnessNode = float(0.3); m.specularIntensityNode = mix(float(0.12), float(0.8), ramp(0.55, 0.68, n.g)); m.outputNode = vec4(output.rgb, FIGURE);
    m.normalNode = normalize(cameraViewMatrix.mul(vec4(nrm.add(vec3(n.g.sub(0.5), n.b.sub(0.5), n.r.sub(0.5)).mul(0.9)), 0)).xyz); m.emissiveNode = vec3(0.005, 0.0002, 0.0001); return m;
  }
  /** Across it runs the sweep of the blade, 0 where the edge went in and 1 where it left; along it the flight, 0 still at the wound and 1 at the torn rim. */
  private skin() {
    const m = new MeshPhysicalNodeMaterial({ side: DoubleSide, metalness: 0, transparent: true, depthWrite: false }), at = attribute<'vec4'>('vAt', 'vec4'), A = attribute<'vec4'>('vA', 'vec4'), B = attribute<'vec4'>('vB', 'vec4'), f = attribute<'vec4'>('vForm', 'vec4'), age = this.clock.sub(at.w), t = age.max(0), nrm = varying(vec3(0)), high = varying(float(0)), eye = varying(float(0)), old = varying(age.div(B.w)), floor = varying(f.x), seed = varying(f.y), wide = varying(f.z), flew = varying(t), arc = varying(float(0)), long = varying(float(0));
    type X = ReturnType<typeof float>; const place = (a: X, b: X) => { // The rim is uneven: some of it was thrown harder, and it hangs in folds.
      const q = f.y.mul(40), rim = a.mul(8).add(q).sin().mul(0.2).add(a.mul(19).add(q.mul(1.7)).sin().mul(0.13)).mul(b), v = A.w.mul(b.mul(0.95).add(0.05)).mul(rim.add(1)), dir = normalize(mix(A.xyz, B.xyz, a)), way = B.xyz.sub(A.xyz), gone = exp(t.mul(-DRAG)).oneMinus().div(DRAG);
      return at.xyz.add(way.mul(a.sub(0.5).mul(f.z).mul(0.8))).add(dir.mul(v.mul(gone))).add(normalize(A.xyz.cross(B.xyz).add(vec3(0, 0.0001, 0))).mul(a.mul(11).add(b.mul(3)).add(q).sin().mul(0.07).add(a.mul(5).sub(b.mul(5)).add(q).sin().mul(0.1)).mul(v.mul(gone)))).add(vec3(0, t.mul(t).mul(-G / 2), 0)); };
    m.positionNode = Fn(() => { const a = uv().x, b = uv().y, p = place(a as never, b as never).toVar(), x = place(a.add(0.05) as never, b as never).sub(p), y = place(a as never, b.add(0.1) as never).sub(p), n = normalize(x.cross(y).add(vec3(0, 0.00001, 0))).toVar(), look = cameraPosition.sub(p).toVar(); nrm.assign(n.mul(select(n.dot(look).lessThan(0), float(-1), float(1)))); high.assign(p.y); eye.assign(look.length()); arc.assign(x.length().mul(20)); long.assign(y.length().mul(10)); return mix(at.xyz, p, step(0, age).mul(step(age, B.w))); })();
    // For a tenth of a second it is a film one can see through. Holes open in it, and it is a comb of strings, each its own length and thickness; then the strings leave the wound, bead, and are drops.
    const a = uv().x, b = uv().y, film = noise().sample(vec2(a.mul(wide.mul(2.2).add(0.9)).add(seed.mul(7.3)), b.mul(0.35).add(seed.mul(3.1)))).toVar(), fine = noise().sample(vec2(a.mul(wide.mul(7).add(3)).add(seed.mul(1.9)), b.mul(1.1).add(seed.mul(4.7)))).toVar(), hash = (x: X, k: number) => x.mul(12.9898).add(seed.mul(k)).sin().mul(43758.5453).fract();
    const count = wide.mul(64).add(15).floor(), at1 = a.add(film.g.sub(0.5).mul(0.1).add(fine.g.sub(0.5).mul(0.02)).mul(b)).mul(count), id = at1.floor().toVar(), h = hash(id as never, 78.2).toVar(), h2 = hash(id.add(31.7) as never, 41.3).toVar(), cell = arc.div(count).max(0.0005), off = at1.fract().sub(h2.sub(0.5).mul(0.5).add(0.5)).abs().mul(cell);
    const knot = b.mul(long).div(h.mul(0.05).add(0.035)).add(h2.mul(9)), size = hash(knot.floor().add(id.mul(7)) as never, 23.1).toVar(), bead = float(1).sub(knot.fract().sub(0.5).mul(2).div(size.mul(0.55).add(0.3)).pow(2)).max(0).sqrt().mul(size.mul(1.3).add(0.5)).mul(step(0.3, size)), broken = ramp(0.09, 0.2, flew.sub(h2.mul(0.05)));
    const thick = h.pow(3).mul(0.0105).add(0.002).mul(mix(b.mul(-0.5).add(1.15), bead, broken)), px = eye.mul(0.0008), body = thick.max(px.mul(step(0.0004, thick))), string = ramp(1, 0.45, off.div(body.max(0.0001))).mul(thick.div(px).clamp(0, 1)).mul(step(b, h2.mul(0.55).add(0.45)));
    const gone = ramp(0.03, 0.2, flew).mul(0.85), left = ramp(gone.sub(0.02) as never, gone.add(0.06) as never, b as never), whole = ramp(0.13, 0.01, flew), sheet = ramp(0.42, 0.75, whole.mul(0.75).add(film.r.sub(0.5).mul(1.1)).add(fine.r.sub(0.5).mul(0.7)).add(0.12).sub(b.mul(0.4)).sub(ramp(0.1, 0, a).add(ramp(0.9, 1, a)).mul(0.5))).mul(whole.mul(2).min(1)).toVar();
    m.opacityNode = max(sheet.mul(0.8), string.mul(0.95)).mul(left).mul(ramp(1, 0.7, old)).mul(ramp(LENS, LENS + 0.5, eye)).mul(step(floor, high));
    const deep = max(sheet.mul(sheet).mul(0.8), ramp(0.002, 0.007, thick).mul(string)), glint = ramp(0.58, 0.72, fine.b); m.colorNode = mix(vec3(0.19, 0.0048, 0.004), vec3(0.1, 0.0022, 0.0022), deep); m.roughnessNode = mix(float(0.6), float(0.2), glint); m.specularIntensityNode = mix(float(0.06), float(0.8), glint); m.emissiveNode = vec3(0.007, 0.0002, 0.0001);
    m.normalNode = normalize(cameraViewMatrix.mul(vec4(nrm.add(vec3(film.g.sub(0.5), film.b.sub(0.5), film.r.sub(0.5)).mul(1.1)).add(vec3(fine.g.sub(0.5), fine.b.sub(0.5), fine.r.sub(0.5)).mul(0.9)), 0)).xyz); return m;
  }
  private stone() {
    const E = this.env, m = new MeshPhysicalNodeMaterial({ metalness: 0, transparent: true }), at = attribute<'vec4'>('sAt', 'vec4'), t = attribute<'vec4'>('sAlong', 'vec4'), up = attribute<'vec4'>('sUp', 'vec4'), form = attribute<'vec4'>('sForm', 'vec4'), f = varying(form), age = varying(this.clock.sub(at.w)), size = varying(vec2(t.w, up.w)), T = varying(t.xyz), N = varying(up.xyz);
    m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -4; m.polygonOffsetUnits = -4;
    m.positionNode = Fn(() => { const q = positionGeometry.xy, b = up.xyz.cross(t.xyz); return at.xyz.add(up.xyz.mul(form.w.add(0.012))).add(t.xyz.mul(q.x.mul(t.w)).add(b.mul(q.y.mul(up.w))).mul(step(0, this.clock.sub(at.w)))); })();
    const p = uv().sub(0.5).mul(2), w = p.mul(size), s = f.z.mul(7), r = p.length(), n = noise().sample(w.mul(0.21).add(s)).toVar(), fine = noise().sample(w.mul(0.75).add(s.mul(1.7))).toVar(), grown = exp(age.max(0).div(f.y.max(0.01)).mul(-1.7)).oneMinus(), is = (k: number) => f.x.sub(k).abs().lessThan(0.5);
    // A splat is heaviest where it struck, drawn out ahead, with loose drops round it. A pool is whole, and has a lip. On a wall each run finds its own way down.
    const drops = ramp(0.62, 0.78, fine.r.add(fine.b.mul(0.12))).mul(ramp(1, 0.5, r)), rays = ramp(0.52, 0.74, noise().sample(vec2(w.x.mul(0.12).add(s), w.y.mul(1.5).add(s.mul(2)))).r).mul(ramp(1, 0.1, p.x.abs())).mul(ramp(0.7, 0, p.y.abs())), core = float(0.82).sub(vec2(p.x.add(0.28).mul(select(p.x.lessThan(-0.28), float(1.5), float(0.95))), p.y.mul(1.45)).length()).add(n.r.sub(0.5).mul(1.25)), splat = max(core, max(drops, rays).mul(0.62));
    const pool = grown.mul(0.86).sub(r).add(n.r.sub(0.5).mul(0.5)).mul(2.4), lane = p.y.mul(5).add(s), cell = lane.floor(), h = cell.mul(12.99).sin().mul(43758.5).fract(), run = ramp(0.36, 0.1, lane.fract().sub(0.5).abs().add(n.g.sub(0.5).mul(0.3))).mul(step(p.x, h.mul(1.5).mul(grown).sub(0.55))).mul(ramp(0.9, 0.55, p.y.abs())).mul(step(-0.6, p.x)), blot = float(0.62).sub(vec2(p.x.add(0.52).mul(1.7), p.y).length()).add(fine.r.sub(0.5).mul(1.2)), wall = max(blot, run.mul(0.6)), smear = ramp(0.36, 0.7, noise().sample(vec2(w.x.mul(0.07).add(s), w.y.mul(1.1).add(s))).r).mul(ramp(1, 0.55, p.x.abs())).mul(ramp(1, 0.4, p.y.abs())).mul(0.7);
    const deep = select(is(0), splat, select(is(1), pool, select(is(2), wall, smear))).toVar(), wet = exp(age.max(0).mul(-0.022)), thick = ramp(0.22, 0.75, deep), E1 = E.clear(); m.opacityNode = ramp(0.2, 0.32, deep).mul(ramp(0, 0.04, age)).mul(thick.mul(0.2).add(0.78)).mul(min(E1.mul(4), 1));
    m.colorNode = mix(mix(vec3(0.042, 0.0016, 0.0016), vec3(0.018, 0.002, 0.0018), wet.oneMinus()), mix(vec3(0.034, 0.0014, 0.0018), vec3(0.014, 0.002, 0.002), wet.oneMinus()), thick); m.roughnessNode = mix(float(0.62), mix(float(0.85), float(0.5), thick), wet); /* As in the air: red first, and a wet gleam only where it stands thick. */ m.specularIntensityNode = mix(float(0.1), float(0.65), thick.mul(ramp(0.5, 0.66, fine.g)));
    const B = N.cross(T), k = thick.oneMinus().mul(0.1).add(0.05), tip = T.mul(n.g.sub(0.5)).add(B.mul(fine.g.sub(0.5))).mul(k); m.normalNode = normalize(cameraViewMatrix.mul(vec4(N.add(tip), 0)).xyz); return m;
  }
}
/** Metres a second lost each second, and gravity, for blood in the air. */
const DRAG = 1.9, G = 17;
