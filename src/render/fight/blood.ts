import { InstanceRing } from './instances.ts';
import { DoubleSide, DynamicDrawUsage, InstancedInterleavedBuffer, InterleavedBufferAttribute, MeshPhysicalNodeMaterial, type Mesh } from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, exp, float, Fn, max, min, mix, normalize, output, positionGeometry, select, step, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { rng } from '../../sim/math.ts';
import type { V3 } from '../../sim/types.ts';
import { FIGURE } from '../body/sever.ts';
import { drawn, Env, noise, ramp, strip } from '../fx/env.ts';
import { fleeting } from '../post/past.ts';

const JETS = 1500, STAINS = 760, VEILS = 44, J = 20, S = 16, VS = 16;
/** Nothing red may be nearer the lens than this: it would fill the picture. */
const LENS = 1.25;
export const STAIN = { splat: 0, pool: 1, run: 2, smear: 3 } as const;
/** What the world is, to blood: how high the floor is under a point, and what a straight line meets, as a point on stone and the way it faces. */
export interface Ground { floor(x: number, y: number, z: number): number | null; stone(a: V3, b: V3): { at: V3; n: V3 } | null; /** Whether there is stone right behind this point of a wall. */ backed(at: V3, n: V3): boolean }
const buffer = (n: number, stride: number) => { const data = new Float32Array(n * stride), buf = new InstancedInterleavedBuffer(data, stride, 1); buf.setUsage(DynamicDrawUsage); return { data, buf }; };
/** Blood in the air and on stone. Both are solid matter under the level's own lamps, thick and wet, and neither is a sprite: what flies is a ribbon laid along its own fall, and what lands is a stain drawn out the way it was going.
 *  Three draws. The GPU moves everything; the CPU writes each thing once, and works out where it will come down as it does so. */
export class Blood {
  jets: Mesh; stains: Mesh; veils: Mesh; private c = buffer(VEILS, VS); private sheets: InstanceRing; private over = 0; readonly rand = rng(4177); /** How high loose leaves lie on this ground, in metres. */ readonly litter = uniform(0); private env: Env; private world: Ground; private a = buffer(JETS, J); private b = buffer(STAINS, S); private ribbons: InstanceRing; private marksRing: InstanceRing; private until = 0;
  /** Its own time. A long finisher slows everything else to a crawl; what is thrown in the air must not hang there. */ readonly clock = uniform(0); /** In a finisher, seen from near: a third of the size, and finer. */ near = false;
  constructor(env: Env, world: Ground) {
    this.env = env; this.world = world; for (let i = 0; i < JETS; i++) this.a.data[i * J + 3] = -1e4; for (let i = 0; i < STAINS; i++) this.b.data[i * S + 3] = 1e9;
    const g = strip(12); this.ribbons = new InstanceRing(g, JETS); ['bAt', 'bFrom', 'bTo', 'bForm', 'bFlat'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(this.a.buf, 4, i * 4))); this.jets = drawn(g, this.air(), 0);
    const f = strip(); this.marksRing = new InstanceRing(f, STAINS); ['sAt', 'sAlong', 'sUp', 'sForm'].forEach((n, i) => f.setAttribute(n, new InterleavedBufferAttribute(this.b.buf, 4, i * 4))); this.stains = drawn(f, this.stone(), 6); for (let i = 0; i < VEILS; i++) this.c.data[i * VS + 3] = -1e4; const h = strip(16, 6); this.sheets = new InstanceRing(h, VEILS); ['vAt', 'vA', 'vB', 'vForm'].forEach((n, i) => h.setAttribute(n, new InterleavedBufferAttribute(this.c.buf, 4, i * 4))); this.veils = drawn(h, this.skin(), 0); this.veils.receiveShadow = true; this.veils.visible = false; this.jets.receiveShadow = this.stains.receiveShadow = true; this.jets.visible = this.stains.visible = false;
  }
  update(dt: number) { this.clock.value += dt; this.jets.visible = this.clock.value < this.until; this.stains.visible = this.marksRing.count > 0; this.veils.visible = this.clock.value < this.over;
    if (!this.jets.visible) this.ribbons.clear();
    if (!this.veils.visible) this.sheets.clear();
  }

  // --- in the air -------------------------------------------------------------
  /** One ribbon. Its head leaves `p` with `u`, its tail `dur` seconds later with `w`, from `run` further on: where the steel it came off had got to by then. `sway`: strands that carry each other on must waver as one. */
  private jet(p: V3, ux: number, uy: number, uz: number, wx: number, wy: number, wz: number, dur: number, life: number, width: number, floor: number, run: V3 | null, wait = 0, sway = this.rand()) {
    const d = this.a.data, i = this.ribbons.take() * J, now = this.clock.value + wait; d[i] = p.x; d[i + 1] = p.y; d[i + 2] = p.z; d[i + 3] = now; d[i + 4] = ux; d[i + 5] = uy; d[i + 6] = uz; d[i + 7] = dur; d[i + 8] = wx; d[i + 9] = wy; d[i + 10] = wz; d[i + 11] = life; d[i + 12] = width; d[i + 13] = sway; d[i + 14] = floor; d[i + 15] = this.rand(); d[i + 16] = run?.x ?? 0; d[i + 17] = run?.y ?? 0; d[i + 18] = run?.z ?? 0; d[i + 19] = 0; this.a.buf.needsUpdate = true; this.until = Math.max(this.until, now + dur + life);
  }
  /** Follows one drop down and leaves its mark where it lands. */
  private land(p: V3, vx: number, vy: number, vz: number, size: number, wait: number) {
    let x = p.x, y = p.y, z = p.z, t = 0; const h = 0.07; for (let n = 0; n < 16; n++) {
      const k = Math.exp(-DRAG * h), nx = x + vx * h, ny = y + vy * h, nz = z + vz * h; vx *= k; vz *= k; vy = vy * k - G * h; t += h; if (n % 2 === 0) { const w = this.world.stone({ x, y, z }, { x: nx + vx * h, y: ny + vy * h, z: nz + vz * h }); if (w) { this.wall(w.at, w.n, size * 1.5, wait + t); return; } }
      const f = this.world.floor(nx, Math.max(ny, y), nz); if (f !== null && ny <= f + 0.02) { const s = Math.hypot(vx, vz) || 1, long = 1 + Math.min(2.6, s * 0.42); this.laid(STAIN.splat, nx, f, nz, vx / s, vz / s, size * long, size, wait + t, 0); return; } x = nx; y = ny; z = nz;
    }
  }
  /** Drops, gouts and strings along `d`. `n` of them. The heavy ones are few and slow; the fine ones are many and are stopped by the air. */
  spray(p: V3, d: V3, n: number, speed: number, spread: number, floor: number, thick = 1, marks = 0.3, wait = 0) {
    const R = this.rand; n = Math.round(n * 2); marks /= 1.9; const m = this.near ? 0.5 : 1; for (let i = 0; i < n; i++) {
      const a = R() * 6.283, h = R() * 2 - 1, w = Math.sqrt(1 - h * h), s = spread * Math.sqrt(R()), k = R(), rope = k < 0.34, gout = k > 0.86, v = speed * (gout ? 0.16 + R() * 0.5 : 0.18 + R() * R() * 1.1); let x = d.x + Math.cos(a) * w * s, y = d.y + h * s + 0.16, z = d.z + Math.sin(a) * w * s; const l = Math.hypot(x, y, z) || 1; x *= v / l; y *= v / l; z *= v / l; const q = rope ? 0.4 + R() * 0.4 : gout ? 0.8 : 0.94, turn = rope ? (R() - 0.5) * 1.1 : 0, at = { x: p.x + (R() - 0.5) * 0.1, y: p.y + (R() - 0.5) * 0.1, z: p.z + (R() - 0.5) * 0.1 };
      const wide = (rope ? 0.005 + R() * R() * 0.01 : gout ? 0.008 + R() * R() * 0.011 : 0.0028 + R() * R() * R() * 0.011) * thick * m; this.jet(at, x, y, z, x * q + turn, y * q - 0.3, z * q - turn, rope ? 0.05 + R() * 0.08 : gout ? 0.02 + R() * 0.035 : 0.004 + R() * 0.008, 0.55 + R() * 0.45, wide, floor, null, wait); if (R() < marks * (gout ? 2 : 1)) this.land(at, x, y, z, (rope ? 0.13 : 0.07) + wide * 7 + R() * R() * 0.12 * thick, wait);
    }
  }
  /** What steel throws off between two frames. `p` and `q`: one place on the blade then and now; `u` and `w`: how fast it was going there. Joined end to end these are the arc a cut leaves in the air, which hangs an instant, sinks and comes apart. */
  flung(p: V3, q: V3, u: V3, w: V3, dur: number, width: number, floor: number, sway: number, mark: number) {
    this.jet(p, u.x, u.y, u.z, w.x, w.y, w.z, dur, 0.75 + this.rand() * 0.4, width, floor, { x: q.x - p.x, y: q.y - p.y, z: q.z - p.z }, 0, sway); if (mark) this.land(p, u.x, u.y, u.z, mark, 0);
  }
  /** The body of a splash: thick strands that leave together, side by side, so that for a moment they are one mass. `d`: the way the steel came out. */
  splash(p: V3, d: V3, n: number, speed: number, spread: number, floor: number, thick = 1) {
    const R = this.rand, m = this.near ? 0.55 : 1, l = Math.hypot(d.x, d.z) || 1, sx = -d.z / l, sz = d.x / l; for (let i = 0; i < n; i++) {
      const u = (i + R()) / n * 2 - 1, v = speed * (0.45 + R() * 0.65) * (1 - 0.35 * u * u), up = (R() - 0.35) * spread * 1.2, x = (d.x + sx * u * spread) * v, y = (d.y + up) * v + 0.5, z = (d.z + sz * u * spread) * v, q = 0.25 + R() * 0.35, w = (R() - 0.5) * 0.9, at = { x: p.x + sx * u * 0.07, y: p.y + (R() - 0.5) * 0.09, z: p.z + sz * u * 0.07 }, wide = (0.008 + R() * R() * 0.016) * thick * m;
      this.jet(at, x, y, z, x * q + sx * w, y * q - 0.2, z * q + sz * w, 0.05 + R() * 0.07, 0.8 + R() * 0.4, wide, floor, null, R() * 0.03); if (R() < 0.45) this.land(at, x * 0.8, y * 0.8, z * 0.8, 0.12 + R() * 0.2 * thick, 0);
    }
  }
  /** Only what a splash leaves where it lands: the splash itself was solved, and is drawn elsewhere. */
  marks(p: V3, d: V3, n: number, speed: number, spread: number, thick = 1) {
    const R = this.rand, l = Math.hypot(d.x, d.z) || 1, sx = -d.z / l, sz = d.x / l; for (let i = 0; i < n; i++) { const u = (i + R()) / n * 2 - 1, v = speed * (0.3 + R() * 0.7) * (1 - 0.3 * u * u); this.land({ x: p.x + sx * u * 0.1, y: p.y, z: p.z + sz * u * 0.1 }, (d.x + sx * u * spread) * v, (d.y + (R() - 0.35) * spread) * v + 0.4, (d.z + sz * u * spread) * v, 0.07 + R() * R() * 0.24 * thick, 0.02); }
  }
  /** One drop that lets go by itself, from an edge or a hand. */
  drip(p: V3, floor: number, size = 1) { const R = this.rand; this.jet(p, (R() - 0.5) * 0.1, -0.1, (R() - 0.5) * 0.1, 0, -0.05, 0, 0.02 + R() * 0.03, 1, (0.0035 + R() * 0.0035) * size, floor, null); this.land(p, 0, -0.1, 0, (0.045 + R() * 0.05) * size, 0); }
  /** A sheet thrown off the blade: one skin of blood from the wound out along the whole sweep of the edge, which stretches as it flies, tears into strings, and falls. `d`: the way the edge was going. `out`: from the one who struck to the one struck. */
  sheet(p: V3, d: V3, out: V3, speed: number, wide: number, floor: number, wait = 0) {
    const R = this.rand, D = this.c.data, i = this.sheets.take() * VS, now = this.clock.value + wait, unit = (x: number, y: number, z: number) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l] as const; }, late = 0.2 + R() * 0.25, tilt = (R() - 0.35) * 0.3, A = unit(out.x + d.x * late, out.y + d.y * late + 0.22 + tilt, out.z + d.z * late), B = unit(d.x + out.x * 0.12, d.y + 0.12 - tilt * 0.6, d.z + out.z * 0.12), life = this.near ? 0.36 + R() * 0.08 : 0.42 + R() * 0.1; if (this.near) { speed *= 0.75; wide *= 0.7; }
    D.set([p.x, p.y, p.z, now, ...A, speed * 0.95, ...B, life, floor, R(), wide, 0], i); this.c.buf.needsUpdate = true; this.over = Math.max(this.over, now + life);
    // What the skin comes apart into: marks where it lands, and a haze of drops too fine to follow.
    const go = (k: number, v: number) => unit(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k).map(x => x * v) as [number, number, number]; const n = Math.round(3 + wide * 9); for (let k = 0; k < n; k++) { const [x, y, z] = go(R(), speed * (0.35 + R() * 0.6)); this.land(p, x, y, z, 0.12 + R() * R() * 0.34, wait); }
    for (let k = 0; k < (this.near ? 64 : 14) + wide * 40; k++) { const [x, y, z] = go(R(), speed * (0.5 + R() * 0.85)), w = speed * 0.09; this.jet(p, x + (R() - 0.5) * w, y + (R() - 0.3) * w, z + (R() - 0.5) * w, x, y, z, 0.002, 0.2 + R() * 0.24, 0.0018 + R() * R() * 0.0045, floor, null, wait + 0.02); }
  }
  /** One beat of a cut artery. `k`: how strong it still is. `wide`: how far across the end is that bleeds. A cut end that looks up wells over its rim; it is no fountain. */
  gush(p: V3, d: V3, k: number, floor: number, wide = 0.04) {
    const R = this.rand, up = Math.max(0, d.y), v = (2.4 + 2.2 * k) * (1 - 0.62 * up); for (let i = 0; i < 7; i++) {
      const a = R() * 6.283, o = up * (0.55 + 0.75 * R()), s = 0.05 + 0.14 * R(), cx = Math.cos(a), cz = Math.sin(a), x = d.x * v + cx * (s * v + o), y = d.y * v * (0.55 + 0.45 * R()) + 0.35, z = d.z * v + cz * (s * v + o), b = 0.45 + R() * 0.35, turn = (R() - 0.5) * 0.7, at = { x: p.x + cx * wide * R(), y: p.y, z: p.z + cz * wide * R() };
      this.jet(at, x, y, z, x * b + turn, y * b, z * b - turn, 0.06 + R() * 0.06, 0.6 + R() * 0.3, (0.007 + 0.011 * R()) * (0.6 + 0.5 * k), floor, null, i * 0.013); if (i < 3) this.land(at, x * 0.85, y * 0.85, z * 0.85, 0.1 + 0.16 * R() * k, 0.05); }
    this.spray(p, d, 4 + Math.round(5 * k), v, 0.45, floor, 0.8, 0.16);
  }

  // --- on stone ---------------------------------------------------------------
  /** On ground that is not level it lies as the ground does. */
  private laid(kind: number, x: number, y: number, z: number, tx: number, tz: number, long: number, wide: number, wait: number, grow: number) {
    const e = 0.14, h = (a: number, b: number) => { const f = this.world.floor(x + a, y + 0.1, z + b); return f === null || Math.abs(f - y) > 0.12 ? y : f; }, nx = (h(-e, 0) - h(e, 0)) / (2 * e), nz = (h(0, -e) - h(0, e)) / (2 * e), l = Math.hypot(nx, 1, nz), ty = -(tx * nx + tz * nz), m = Math.hypot(tx, ty, tz) || 1; this.stain(kind, { x, y, z }, tx / m, ty / m, tz / m, nx / l, 1 / l, nz / l, long, wide, wait, grow);
  }
  stain(kind: number, p: V3, tx: number, ty: number, tz: number, nx: number, ny: number, nz: number, long: number, wide: number, wait = 0, grow = 0) { const d = this.b.data, i = this.marksRing.take() * S; d.set([p.x, p.y, p.z, this.clock.value + wait, tx, ty, tz, long, nx, ny, nz, wide, kind, grow, this.rand(), 0.006 + 0.012 * this.rand()], i); this.b.buf.needsUpdate = true; }
  /** On a wall it runs down. */
  wall(at: V3, n: V3, size: number, wait = 0) {
    // It must have stone behind the whole of it, or it would hang in the air past an edge.
    for (; ; size *= 0.65) { if (size < 0.16) return; const w = size * 0.45; if ([[-w, size * 0.45], [w, size * 0.45], [-w, -size * 1.3], [w, -size * 1.3]].every(([a, b]) => this.world.backed({ x: at.x - n.z * a, y: at.y + b, z: at.z + n.x * a }, n))) break; }
    this.stain(STAIN.run, { x: at.x, y: at.y - size * 0.5, z: at.z }, 0, -1, 0, n.x, 0, n.z, size * 2.1, size * 1.1, wait, 1.6); }
  /** It spreads from under a body for as long as the body has any. */
  pool(p: V3, size: number, secs: number) { const f = this.world.floor(p.x, p.y + 0.3, p.z); if (f === null) return; const a = this.rand() * 6.283; this.laid(STAIN.pool, p.x, f, p.z, Math.cos(a), Math.sin(a), size, size * (0.7 + 0.25 * this.rand()), 0, secs); }

  // --- how it looks -------------------------------------------------------------
  /** A strand of liquid: whole as it leaves, then drawn thin between its beads, then a row of drops of every size. Lit as the round, wet thing it is. */
  private air() {
    const m = fleeting(new MeshPhysicalNodeMaterial({ side: DoubleSide, metalness: 0 })), at = attribute<'vec4'>('bAt', 'vec4'), from = attribute<'vec4'>('bFrom', 'vec4'), to = attribute<'vec4'>('bTo', 'vec4'), form = attribute<'vec4'>('bForm', 'vec4'), run = attribute<'vec4'>('bFlat', 'vec4');
    const age = this.clock.sub(at.w), s = uv().x; // A card passes sixteen things from corner to pixel and no more, and light and shadow want most of them: ours are packed.
    const own = varying(vec4(positionGeometry.y.mul(2), s, form.w, age.sub(s.mul(from.w)).max(0).div(to.w))), across = own.x, along = own.y, seed = own.z, old = own.w, more = varying(vec2(form.z, age.sub(s.mul(from.w)).max(0))), floor = more.x, flew = more.y, side = varying(vec3(0)), face = varying(vec3(0)), flow = varying(vec3(0)), built = varying(vec3(0)), high = built.x, len = built.y, wide = built.z;
    const place = (u: ReturnType<typeof float>) => { const t = age.sub(u.mul(from.w)).max(0), v = mix(from.xyz, to.xyz, u); // A strand is never straight: it left a moving wound, and it wavers more the longer it flies.
      const k = t.mul(from.xyz.length()).mul(0.035).min(0.06), q = u.mul(from.w).add(at.w).mul(31).add(form.y.mul(40)); return at.xyz.add(run.xyz.mul(u)).add(v.mul(exp(t.mul(-DRAG)).oneMinus()).div(DRAG)).add(vec3(0, t.mul(t).mul(-G / 2), 0)).add(vec3(q.sin().add(q.mul(2.3).add(1.7).sin().mul(0.5)), q.mul(1.3).add(form.y.mul(9)).cos(), q.mul(0.9).add(2.1).sin().add(q.mul(2.7).cos().mul(0.4))).mul(k)); };
    m.positionNode = Fn(() => {
      const here = place(s as never).toVar(), a0 = place(float(0) as never).toVar(), a1 = place(float(1) as never).toVar(), way = normalize(place(s.sub(0.05) as never).sub(place(s.add(0.05) as never)).add(vec3(0.0001, 0.0002, 0))).toVar(), look = cameraPosition.sub(here).toVar(), eye = normalize(look).toVar(), out = normalize(way.cross(eye).add(vec3(0, 0.0001, 0))).toVar(), far = look.length();
      const half = form.x.mul(ramp(LENS, LENS + 0.9, far) /* a drop that comes at the lens would fill it */).mul(ramp(2.5, 6.5, far).mul(0.9).add(1)) /* what is farther off is let grow, or a fight seen from five metres would show none of it */.max(far.mul(0.0009)).toVar(), long = a0.sub(a1).length().toVar(); side.assign(out); face.assign(eye); flow.assign(way);
      // Room beyond both ends, for the drops there are round.
      const p = here.add(out.mul(positionGeometry.y.mul(2.6).mul(half))).add(way.mul(s.sub(0.5).mul(-2.4).mul(half))).toVar(); built.assign(vec3(p.y, long, half)); return mix(at.xyz, p, step(0, age).mul(step(age, to.w.add(from.w))));
    })();
    const whole = len.add(wide.mul(2.4)).toVar(), room = wide.mul(8.5), count = len.div(room).add(0.5).floor().max(1).toVar(), n = noise().sample(vec2(along.mul(whole).mul(1.7).add(seed.mul(7.1)), across.mul(0.05).add(seed.mul(3.7)))).toVar(), slip = count.greaterThan(1.5).select(n.g.sub(0.5).mul(0.7), float(0)), cell = along.mul(count).add(slip).clamp(0, count.sub(0.001)).toVar(), one = cell.floor().mul(12.99).add(seed.mul(78.2)).sin().mul(43758.5).fract().toVar();
    // In metres along the strand, from the middle of its own bead; the bead is what the string between has run into.
    const mid = cell.fract().sub(0.5).mul(whole.div(count)).toVar(), snap = ramp(0.03, 0.17, flew.add(one.mul(0.05))).toVar(), r = wide.mul(count.greaterThan(1.5).select(one.mul(0.8).add(0.3), float(0.95))).toVar(), stretch = mix(float(2.6), float(1.15), ramp(0.02, 0.3, flew)), bead = float(1).sub(mid.div(r.mul(stretch)).pow(2)).max(0).sqrt().mul(r).toVar(), ends = ramp(0, 0.18, along).mul(ramp(1, 0.82, along)), neck = wide.mul(n.r.sub(0.5).mul(0.9).add(0.62)).mul(snap.oneMinus()).mul(count.greaterThan(1.5).select(ends, float(0))).toVar();
    const thick = max(bead.mul(count.greaterThan(1.5).select(step(0.16, one).max(snap.oneMinus()), float(1))), neck).mul(old.pow(6).oneMinus()).toVar(), x = across.mul(1.3).mul(wide).add(n.b.sub(0.5).mul(wide).mul(0.7)).add(mid.mul(seed.mul(19).add(flew.mul(23)).sin()).mul(0.5)).div(thick.max(0.00001)).toVar();
    m.maskNode = x.abs().lessThan(1).and(thick.greaterThan(wide.mul(0.07))).and(high.greaterThan(floor));
    const deep = x.mul(x).oneMinus().max(0).sqrt().toVar(), lean = mid.div(r.mul(stretch)).clamp(-1, 1).mul(-0.7).mul(step(neck, bead)); m.normalNode = normalize(cameraViewMatrix.mul(vec4(side.mul(x).add(face.mul(deep.add(0.08))).add(flow.mul(lean.negate())).add(vec3(n.g.sub(0.5), n.b.sub(0.5), n.r.sub(0.5)).mul(0.5)), 0)).xyz);
    // Thin, light comes through it red; thick, it is all but black, with a wet gleam.
    const body = ramp(0.001, 0.009, thick.mul(deep)); m.colorNode = mix(vec3(0.36, 0.0075, 0.0055), vec3(0.07, 0.0013, 0.0013), body); m.roughnessNode = float(0.2); m.specularIntensityNode = mix(float(0.25), float(0.7), body); m.outputNode = vec4(output.rgb, FIGURE); m.emissiveNode = vec3(0.022, 0.0004, 0.0003).mul(body.mul(-0.7).add(1)); return m;
  }
  /** Across it runs the sweep of the blade, 0 where the edge went in and 1 where it left; along it the flight, 0 still at the wound and 1 at the torn rim. */
  private skin() {
    const m = new MeshPhysicalNodeMaterial({ side: DoubleSide, metalness: 0, transparent: true, depthWrite: false }), at = attribute<'vec4'>('vAt', 'vec4'), A = attribute<'vec4'>('vA', 'vec4'), B = attribute<'vec4'>('vB', 'vec4'), f = attribute<'vec4'>('vForm', 'vec4'), age = this.clock.sub(at.w), t = age.max(0), faced = varying(vec4(0)), nrm = faced.xyz, high = faced.w, built = varying(vec3(0)), eye = built.x, arc = built.y, long = built.z, own = varying(vec4(f.x, f.y, f.z, age.div(B.w))), floor = own.x, seed = own.y, wide = own.z, old = own.w, flew = varying(t);
    type X = ReturnType<typeof float>; const place = (a: X, b: X) => { // The rim is uneven: some of it was thrown harder, and it hangs in folds.
      const q = f.y.mul(40), rim = a.mul(8).add(q).sin().mul(0.2).add(a.mul(19).add(q.mul(1.7)).sin().mul(0.13)).mul(b), v = A.w.mul(b.mul(0.95).add(0.05)).mul(rim.add(1)), dir = normalize(mix(A.xyz, B.xyz, a)), way = B.xyz.sub(A.xyz), gone = exp(t.mul(-DRAG)).oneMinus().div(DRAG);
      return at.xyz.add(way.mul(a.sub(0.5).mul(f.z).mul(0.8))).add(dir.mul(v.mul(gone))).add(normalize(A.xyz.cross(B.xyz).add(vec3(0, 0.0001, 0))).mul(a.mul(11).add(b.mul(3)).add(q).sin().mul(0.07).add(a.mul(5).sub(b.mul(5)).add(q).sin().mul(0.1)).mul(v.mul(gone)))).add(vec3(0, t.mul(t).mul(-G / 2), 0)); };
    m.positionNode = Fn(() => { const a = uv().x, b = uv().y, p = place(a as never, b as never).toVar(), x = place(a.add(0.05) as never, b as never).sub(p), y = place(a as never, b.add(0.1) as never).sub(p), n = normalize(x.cross(y).add(vec3(0, 0.00001, 0))).toVar(), look = cameraPosition.sub(p).toVar(); faced.assign(vec4(n.mul(select(n.dot(look).lessThan(0), float(-1), float(1))), p.y)); built.assign(vec3(look.length(), x.length().mul(20), y.length().mul(10))); return mix(at.xyz, p, step(0, age).mul(step(age, B.w))); })();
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
    m.positionNode = Fn(() => { const q = positionGeometry.xy, b = up.xyz.cross(t.xyz), o = at.xyz.add(up.xyz.mul(form.w.add(0.012))).add(t.xyz.mul(q.x.mul(t.w)).add(b.mul(q.y.mul(up.w))).mul(step(0, this.clock.sub(at.w)))).toVar(), to = cameraPosition.sub(o).toVar(), l = to.length();
      /* Where leaves lie loose on the ground it is they that take it: drawn as if nearer by their height, and at the same place on the screen. */ return o.add(to.div(l).mul(min(this.litter.div(to.y.div(l).max(0.12)), 0.34)).mul(step(0.7, up.y)).mul(step(0.5, to.y))); })();
    const p = uv().sub(0.5).mul(2), w = p.mul(size), s = f.z.mul(7), r = p.length(), n = noise().sample(w.mul(0.21).add(s)).toVar(), fine = noise().sample(w.mul(1.3).add(s.mul(1.7))).toVar(), grown = exp(age.max(0).div(f.y.max(0.01)).mul(-1.7)).oneMinus(), is = (k: number) => f.x.sub(k).abs().lessThan(0.5);
    // A splat is heaviest where it struck, drawn out ahead, with loose drops round it. A pool is whole, and has a lip. On a wall each run finds its own way down.
    const drops = ramp(0.62, 0.78, fine.r.add(fine.b.mul(0.12))).mul(ramp(1, 0.5, r)), rays = ramp(0.52, 0.74, noise().sample(vec2(w.x.mul(0.12).add(s), w.y.mul(1.5).add(s.mul(2)))).r).mul(ramp(1, 0.1, p.x.abs())).mul(ramp(0.7, 0, p.y.abs())), core = float(0.82).sub(vec2(p.x.add(0.28).mul(select(p.x.lessThan(-0.28), float(1.5), float(0.95))), p.y.mul(1.45)).length()).add(n.r.sub(0.5).mul(1.25)), splat = max(core, max(drops, rays).mul(0.62));
    const pool = grown.mul(0.86).sub(r).add(n.r.sub(0.5).mul(0.5)).mul(2.4), lane = p.y.mul(5).add(s), cell = lane.floor(), h = cell.mul(12.99).sin().mul(43758.5).fract(), run = ramp(0.36, 0.1, lane.fract().sub(0.5).abs().add(n.g.sub(0.5).mul(0.3))).mul(step(p.x, h.mul(1.5).mul(grown).sub(0.55))).mul(ramp(0.9, 0.55, p.y.abs())).mul(step(-0.6, p.x)), blot = float(0.62).sub(vec2(p.x.add(0.52).mul(1.7), p.y).length()).add(fine.r.sub(0.5).mul(1.2)), wall = max(blot, run.mul(0.6)), smear = ramp(0.36, 0.7, noise().sample(vec2(w.x.mul(0.07).add(s), w.y.mul(1.1).add(s))).r).mul(ramp(1, 0.55, p.x.abs())).mul(ramp(1, 0.4, p.y.abs())).mul(0.7);
    const deep = select(is(0), splat, select(is(1), pool, select(is(2), wall, smear))).toVar(), wet = exp(age.max(0).mul(-0.022)), thick = ramp(0.22, 0.75, deep), E1 = E.clear(); m.opacityNode = ramp(0.2, 0.32, deep).mul(ramp(0, 0.04, age)).mul(thick.mul(0.34).add(0.6)).mul(min(E1.mul(4), 1));
    m.colorNode = mix(mix(vec3(0.021, 0.0007, 0.0006), vec3(0.011, 0.0011, 0.0009), wet.oneMinus()), mix(vec3(0.0095, 0.0003, 0.0004), vec3(0.006, 0.0007, 0.0007), wet.oneMinus()), thick); m.roughnessNode = mix(float(0.62), mix(float(0.85), float(0.5), thick), wet); /* As in the air: red first, and a wet gleam only where it stands thick. */ m.specularIntensityNode = mix(float(0.1), float(0.65), thick.mul(ramp(0.5, 0.66, fine.g))).mul(select(this.litter.greaterThan(0.01), float(0.2), float(1))); /* Leaves drink it. */
    const B = N.cross(T), k = thick.oneMinus().mul(0.1).add(0.05), tip = T.mul(n.g.sub(0.5)).add(B.mul(fine.g.sub(0.5))).mul(k); m.normalNode = normalize(cameraViewMatrix.mul(vec4(N.add(tip), 0)).xyz); return m;
  }
}
/** Metres a second lost each second, and gravity, for blood in the air. */
const DRAG = 2.3, G = 13;
