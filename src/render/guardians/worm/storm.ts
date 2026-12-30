import { type BufferAttribute, DynamicDrawUsage, Group, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardNodeMaterial, PointLight, Quaternion, Vector3, type Material, type Mesh } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Sim } from '../../../sim/sim.ts';
import type { V3 } from '../../../sim/types.ts';
import type { GuardianEvent } from '../../../sim/guardians/types.ts';
import { K, RIDES, type Worm } from '../../../sim/guardians/worm.ts';
import { HEADS, LINKS, M } from '../../../sim/guardians/worm/plan.ts';
import type { WormPart } from '../worm.ts';
import { SADDLE } from '../../body/ridecuts.ts';
import { QUAKE } from '../../camera.ts';
import { Shock } from '../../fight/shock.ts';
import { Tells } from '../../fight/tells.ts';
import { Env } from '../../fx/env.ts';
import { KIND, Particles } from '../../fx/particles.ts';
import { mx_noise_float } from '../../noise.ts';
import { arm, Things } from '../minos/storm.ts';
import { Gale } from '../nimrod/storm-air.ts';
import { Marks, MARK } from '../nimrod/storm-ground.ts';
import { cl, sm, type Skull, V, WORM } from './shared.ts';
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
type RGB = readonly [number, number, number];
const FIRE: RGB = [2.4, 1.6, 0.9], GORE: RGB = [0.17, 0.007, 0.006], MUD: RGB = [0.07, 0.055, 0.042], ICE: RGB = [0.62, 0.7, 0.74], RAIN: RGB = [0.16, 0.18, 0.19], BILE: RGB = [0.2, 0.17, 0.04], TAU = Math.PI * 2;

/** Lumps of the field with the roots still in them, for what is too big to be a speck. They fly, turn, land, and are gone into the mud. */
class Lumps {
  readonly mesh: InstancedMesh; private a: { x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; f: number; t: number; w: number; o: number; e: Vector3 }[]; private i = 0; private m = new Matrix4(); private q = new Quaternion(); private s = new Vector3(); private p = new Vector3();
  constructor(n: number) {
    const g = new IcosahedronGeometry(1, 2), P = g.getAttribute('position') as BufferAttribute; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 0.86 + 0.2 * Math.sin(x * 3.1 + y * 1.3) * Math.sin(z * 2.7 + x) + 0.12 * Math.sin(y * 7 + z * 5) * Math.sin(x * 6.3); P.setXYZ(i, x * k, y * k * 0.72, z * k * 1.12); } g.deleteAttribute('uv'); { const N = g.getAttribute('normal') as BufferAttribute, n = new Vector3(); for (let i = 0; i < P.count; i++) { n.set(P.getX(i), P.getY(i) * 1.9, P.getZ(i) * 0.8).normalize(); N.setXYZ(i, n.x, n.y, n.z); } }
    const mat = new MeshStandardNodeMaterial({ roughness: 0.82 }), f = mx_noise_float(T.positionGeometry.mul(4.3)).mul(0.5).add(0.5), h = mx_noise_float(T.positionGeometry.mul(T.vec3(17, 5, 17))).mul(0.5).add(0.5); mat.colorNode = T.mix(T.color(0x120e0a), T.color(0x3c3024), f.mul(h)); mat.normalNode = T.transformNormalToView(T.normalize(T.normalGeometry.add(T.vec3(f.sub(0.5), h.sub(0.5), f.sub(h)).mul(1.1)))); mat.name = 'worm:lump';
    this.mesh = new InstancedMesh(g, mat, n); this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.name = 'worm-lumps'; this.a = Array.from({ length: n }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, s: 0, f: 0, t: 9, w: 0, o: 0, e: new Vector3(0, 1, 0) })); this.step(0);
  }
  throw(x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number, f: number, R: () => number) { const q = this.a[this.i++ % this.a.length]; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.s = s; q.f = f; q.t = 0; q.w = (R() - 0.5) * 14; q.o = R() * TAU; q.e.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize(); }
  step(dt: number) {
    this.a.forEach((q, i) => {
      if (q.t < 6) { q.t += dt; q.vy -= 20 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.f && q.vy < 0) { q.y = q.f; q.vy *= -0.16; q.vx *= 0.4; q.vz *= 0.4; q.w *= 0.3; } }
      const k = q.t > 6 ? 0 : Math.min(1, (6 - q.t) / 1.5) * q.s; this.mesh.setMatrixAt(i, this.m.compose(this.p.set(q.x, q.y - q.s * (1 - Math.min(1, (6 - q.t) / 1.5)), q.z), this.q.setFromAxisAngle(q.e, q.o + q.w * q.t), this.s.setScalar(Math.max(1e-4, k))));
    }); this.mesh.instanceMatrix.needsUpdate = true;
  }
}
/** Everything about him that is not flesh or ground: mud and hail thrown, blood, drool, the arms in the mire, the warnings, and the light. Reads the sim and never writes to it. */
class Storm implements WormPart {
  readonly root = new Group(); private free = new Group(); private low = new Group(); private g: Worm; private S: Skull[]; private env: Env; private bits: Particles; private gale: Gale; private marks: Marks; private tells: Tells; private shock = new Shock(); private arms = new Things('arm', arm(), 70); private lumps = new Lumps(260); private meshes: Mesh[];
  private flash = new PointLight(0xcfe0ff, 0, 60, 2); private eyes = new PointLight(0xff2a12, 0, 30, 1.8); private rim = new PointLight(0xaec4d6, 0, 24, 2); private sky = new PointLight(0xc8dcff, 0, 0, 0); private clock = 0; private spark = 0; private owed = new Float32Array(16); private warm = 4; private hero = V(); private ax = V(); private bolt = 0; private side = 0; private next = 2;
  constructor(g: Worm, S: Skull[], sim: Sim) {
    this.g = g; this.S = S; this.arms.mesh.castShadow = false; const E = this.env = new Env(sim.level.mood); this.bits = new Particles(E, 4200, 20); this.gale = new Gale(E); this.marks = new Marks(E); this.tells = new Tells(E); this.low.position.y = -2; this.low.add(this.marks.mesh); this.marks.mesh.matrixAutoUpdate = true;
    this.meshes = [this.bits.mesh, this.gale.streaks, this.gale.front, this.tells.mesh, this.shock.mesh, this.arms.mesh, this.marks.mesh, this.lumps.mesh]; this.free.add(this.bits.mesh, this.gale.streaks, this.gale.front, this.tells.mesh, this.shock.mesh, this.lumps.mesh, this.flash, this.rim, this.eyes, this.sky); this.root.add(this.low, this.free, this.arms.mesh); this.root.name = 'worm-storm';
    const { p, yaw } = g.spec; this.free.rotation.y = -yaw; this.free.position.set(-(p.x * Math.cos(yaw) - p.z * Math.sin(yaw)), -p.y, -(p.x * Math.sin(yaw) + p.z * Math.cos(yaw)));
  }
  dispose() { SADDLE.now = null; QUAKE.hum = 0; QUAKE.kicks.length = 0; for (const m of this.meshes) { m.geometry.dispose(); (m.material as Material).dispose(); } for (const l of [this.flash, this.eyes, this.rim, this.sky]) l.dispose(); }

  // --- matter thrown ----
  private bit(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, grow: number, c: RGB, a: number, gravity: number, drag: number, stretch: number, floor = -1e4, delay = 0) { const q = this.bits.p; q.kind = kind; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.life = life; q.size = size; q.grow = grow; q.r = c[0]; q.g = c[1]; q.b = c[2]; q.a = a; q.gravity = gravity; q.drag = drag; q.stretch = stretch; q.floor = floor; q.delay = delay; this.bits.emit(); }
  /** Ground thrown up: clods that fall again, wet mud in strings, and hail that lay on it. */
  private clods(p: V3, n: number, r: number, speed: number, size: number, up = 1, floor = p.y - 0.2) { const R = this.bits.rand; for (let i = 0; i < n; i++) { const t = (i + R()) / n * TAU, x = Math.cos(t), z = Math.sin(t), v = speed * (0.25 + R() * 0.95), s = size * (0.25 + R() ** 3 * 1.9); const vy = (0.5 + R() * 0.8) * v * up; if (s > 0.13) this.lumps.throw(p.x + x * r, p.y + 0.15, p.z + z * r, x * v * 0.6, vy, z * v * 0.6, s * 0.62, floor, R); else this.bit(KIND.chip, p.x + x * r, p.y + 0.15, p.z + z * r, x * v * 0.6, vy, z * v * 0.6, 1.3 + R() * 1.5, s, s, MUD, 1, -20, 0.2, 0.02, floor); if (i % 2) this.bit(KIND.smoke, p.x + x * r, p.y, p.z + z * r, x * v * 0.4, v * 0.8 * up, z * v * 0.4, 0.8 + R() * 0.7, 0.16 + R() * 0.3, 0.7 + R() * 1.1, MUD, 0.7, -16, 0.4, 0.2); if (i % 3 === 0) this.bit(KIND.chip, p.x + x * r, p.y + 0.2, p.z + z * r, x * v * 0.8, v * 1.1 * up, z * v * 0.8, 1.6, 0.05 + R() * 0.06, 0.05, ICE, 1, -18, 0.1, 0.02, p.y); } }
  private blood(p: V3, n: number, speed: number, big = 1) { const R = this.bits.rand, x = this.hero.x - p.x, z = this.hero.z - p.z, l = Math.hypot(x, z) || 1; n *= 3; for (let i = 0; i < n; i++) { const v = speed * (0.25 + R()), s = R() - 0.5, f = R() * 0.7; const mist = i % 7 === 0, z0 = mist ? 0.12 + R() * 0.2 : 0.02 + R() ** 2 * 0.075; this.bit(KIND.smoke, p.x + (R() - 0.5) * big, p.y + (R() - 0.5) * big, p.z + (R() - 0.5) * big, (x / l * f + s) * v, (0.2 + R() * 0.8) * v, (z / l * f + (R() - 0.5)) * v, mist ? 0.5 : 0.7 + R() * 0.9, z0 * big, mist ? 0.9 * big : z0 * big * 0.8, GORE, mist ? 0.3 : 1, mist ? -5 : -17, mist ? 1.5 : 0.2, mist ? 0 : 0.055, -1e4, R() * 0.08); } }
  private sparks(p: V3, n: number, speed: number, size: number) { const R = this.bits.rand; for (let i = 0; i < n; i++) { const t = R() * TAU, h = R() * 2 - 1, w = Math.sqrt(1 - h * h), v = speed * (0.2 + R() * R() * 1.3); this.bit(KIND.spark, p.x, p.y + R() * 0.3, p.z, Math.cos(t) * w * v, (0.55 + h) * v, Math.sin(t) * w * v, 0.3 + R() * 0.8, size * (0.6 + R()), size * 0.3, FIRE, 2.2, -13, 0.9, 0.045); } }
  private quake(k: number, p: V3, y = -1) { const h = this.hero, l = Math.hypot(p.x - h.x, p.y - h.y, p.z - h.z), f = 1 / (1 + (l / 26) ** 2); if (k * f > 0.05) QUAKE.kicks.push({ k: k * f, dir: { x: (h.x - p.x) / (l + 1) * 0.7, y, z: (h.z - p.z) / (l + 1) * 0.7 } }); }
  private light(p: V3, power: number, y = 2) { if (power < this.spark) return; this.spark = power; this.flash.position.set(p.x, p.y + y, p.z); }
  private due(i: number, rate: number, dt: number) { const o = this.owed; o[i] = Math.min(24, o[i] + rate * dt); const n = Math.floor(o[i]); o[i] -= n; return n; }
  private at(x: number, y: number, z: number) { return this.g.world({ x, y, z }); }
  private dir(x: number, z: number) { const c = Math.cos(this.g.spec.yaw), s = Math.sin(this.g.spec.yaw); return { x: x * c + z * s, z: -x * s + z * c }; }

  event(e: GuardianEvent) {
    const p = e.p, w = e.what, g = this.g;
    if (w === 'bucks') { for (let i = 0; i < 9; i++) this.clods(this.at((this.bits.rand() - 0.5) * 34, 0, 8 + this.bits.rand() * 30), 14, 0.8, 5, 0.18); this.quake(1.3, this.hero, 1); }
    else if (w === 'neck') { this.clods(p, 190, 4.6, 19, 0.7, 1.2); this.quake(1.6, p, 1); this.shock.hit(p, 0.45, 0.4); this.strike(0.7); } else if (w === 'cry') { const d = this.dir(0, 1); this.gale.burst(p, d.x, d.z, g.spec.p.y, 1); this.quake(1.1, p, 0); this.shock.hit(p, 0.55, 0.5); this.strike(1.1); }
    else if (w === 'bite') { this.clods(p, 90, 1.6, 12, 0.4); this.quake(1.3, p); this.shock.hit(p, 0.4, 0.2); } else if (w === 'torn') { const q = { x: p.x, y: p.y + 2.4, z: p.z }; this.blood(q, 130, 15, 1.7); this.clods(p, 40, 2, 8, 0.3); this.quake(1.4, p); this.shock.hit(q, 0.5, 0.3); this.light(q, 260); }
    else if (w === 'cut') { this.blood(p, 26, 8); this.sparks(p, 5, 8, 0.03); } else if (w === 'sweep' || w === 'swept') this.quake(0.4, p, 0); else if (w === 'under') { this.clods(p, 60, 3, 10, 0.4); this.quake(0.7, p); } else if (w === 'bursts') { this.clods(p, 170, 2.4, 18, 0.65, 1.3); this.quake(1.7, p, 1); this.shock.hit(p, 0.5, 0.4); }
    else if (w === 'gulp-open') { this.clods(p, 120, 3.6, 13, 0.5, 1.2); this.quake(1.4, p, 1); } else if (w === 'gulp-shut') { this.clods(p, 150, 3.4, 16, 0.6, 1.4); this.quake(1.5, p); this.shock.hit(p, 0.5, 0.3); } else if (w === 'fangs') { for (const s of [-1, 1]) this.blood(this.at(s * 3, M.throat.y + 3, g.mine(p).z), 70, 9, 1.3); this.quake(1.4, p); this.shock.hit(p, 0.4, 0.2); this.light(p, 160); }
    else if (w === 'swallow') this.quake(0.8, this.hero, 0); else if (w === 'burst-heave') this.blood(p, 34, 7, 1.1); else if (w === 'burst-slit') this.blood(p, 60, 9, 1.4); else if (w === 'burst-out') { this.blood(p, 260, 22, 2.2); this.quake(1.6, p); this.shock.hit(p, 0.6, 0.4); this.light(p, 300); this.strike(1); }
    else if (w === 'field-goes') { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; this.clods(this.at(Math.sin(a) * 20, 2, Math.cos(a) * 20), 22, 3, 15, 0.9, 1.1); } this.quake(2, this.hero, 1); this.shock.hit(p, 0.6, 0.6); this.strike(1.3); } else if (w === 'link-falls') { this.sparks(p, 60, 13, 0.05); this.quake(0.8, p); } else if (w === 'snap') { this.sparks(p, 50, 14, 0.05); this.clods(p, 16, 0.6, 7, 0.14); this.quake(1.2, p); this.shock.hit(p, 0.36, 0.2); } else if (w === 'yank') { for (const q of LINKS) this.sparks(this.g.world(q), 6, 8, 0.04); this.quake(0.8, this.hero, 1); }
    else if (w === 'shake') { for (let i = 0; i < 12; i++) this.clods(this.at((this.bits.rand() - 0.5) * 14, M.back.y, M.back.c.z + (this.bits.rand() - 0.5) * 15), 9, 0.4, 9, 0.2); this.quake(1.2, this.hero, 0); }
    else if (w === 'earth-scoop') this.clods(p, 26, 0.4, 4, 0.12); else if (w === 'earth-leap') { this.gale.burst(this.at(0, M.back.y, -20), this.dir(0.3, 1).x, this.dir(0.3, 1).z, g.spec.p.y + M.back.y, 1, 3.1); this.strike(0.9); } else if (w === 'earth-miss') { this.quake(1.5, p); this.shock.hit(p, 0.5, 0.25); } else if (w === 'earth-heave') this.clods(p, 26, 0.6, 5, 0.16, 1, this.g.spec.p.y + M.back.y); else if (w === 'earth-ram') { this.clods(p, 90, 0.9, 9, 0.24, 1.3, this.g.spec.p.y + M.back.y); this.quake(1, p); this.shock.hit(p, 0.45, 0.3); this.light(p, 160); } else if (w === 'earth-sinks') { this.quake(1.4, this.hero, 1); this.strike(0.8); }
  }
  private strike(k: number) { this.bolt = Math.max(this.bolt, k); }

  update(sim: Sim, dt: number) {
    const g = this.g, P = sim.player.p, E = this.env, R = this.bits.rand, t = this.clock += (dt = Math.min(dt, 0.1)), r = g.ride, cue = r ? RIDES[r.id][r.step]?.cue : '', deep = g.phase === 'throat'; E.clock.value += dt; this.lumps.step(dt); E.sim.value = sim.time; E.eye.value.set(P.x, P.y + 1, P.z); this.hero.set(P.x, P.y + 1, P.z);
    SADDLE.now = sim.guardians.carry; SADDLE.step = r?.step ?? 0; SADDLE.n = r && !r.go ? r.n : 0; SADDLE.of = r ? RIDES[r.id][r.step]?.n ?? 1 : 1; SADDLE.duck = -1; SADDLE.slope = 0;
    // Hands in the mire, wherever the ground moves.
    this.arms.begin(); if (!deep && g.ground > 0.6 && g.phase !== 'won') for (let i = 0; i < 70; i++) { const a = i * 2.399, d = 5 + 36 * Math.sqrt((i * 0.618) % 1), x = Math.sin(a) * d, z = 24 + Math.cos(a) * d * 0.6, slow = 0.5 + 0.5 * Math.sin(t * (0.5 + (i % 5) * 0.11) + i * 1.7); if (Math.hypot(x - g.mine(P).x, z - g.mine(P).z) < 2.4 || Math.hypot(x, z) > 42) continue; this.ax.set(0.4 * Math.sin(t * 1.3 + i), 1, 0.4 * Math.sin(t * 0.9 + i * 2)).normalize(); this.arms.aim(x, -1.05 + slow * 0.75, z, this.ax, i * 2.4 + Math.sin(t * 2 + i) * 0.4, 1.15); } this.arms.end();
    // Hail: it comes down slantwise with the wind, and leaps where it strikes.
    const wind = this.dir(0.8, 0.35), hail = WORM.hail.value as number, y0 = g.phase === 'back' || g.phase === 'chain' || r?.id === 'earth' ? P.y - 0.2 : g.spec.p.y; if (!deep && hail > 0.05) for (let n = this.due(0, 210 * hail, dt); n > 0; n--) { const a = R() * TAU, d = Math.sqrt(R()) * 17, x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d, h = 9 + R() * 7; this.bit(KIND.chip, x - wind.x * h * 0.4, P.y + h, z - wind.z * h * 0.4, wind.x * 10, -24, wind.z * 10, 1.5, 0.022 + R() ** 3 * 0.045, 0.02, ICE, 0.95, -4, 0, 0.045, y0); }
    // The whirl that carries Dante: hail and black rain going round the neck.
    if (r?.id === 'earth' && r.step >= 2 && r.step <= 5) for (let n = this.due(1, 420, dt); n > 0; n--) { const a = R() * TAU, d = 4 + R() * 6.4, y = M.back.y + 4 + R() * 24, q = this.at(Math.sin(a) * d, y, M.back.c.z + 6 + Math.cos(a) * d), v = this.dir(Math.cos(a) * 17, -Math.sin(a) * 17); const ice = R() < 0.6; this.bit(KIND.smoke, q.x, q.y, q.z, v.x - (q.x - this.at(0, 0, -3).x) * 1.1, 4 + R() * 5, v.z - (q.z - this.at(0, 0, -3).z) * 1.1, 0.8, ice ? 0.02 + R() * 0.03 : 0.3, ice ? 0.03 : 0.9, ice ? ICE : RAIN, ice ? 0.95 : 0.35, 0, 0.1, 0.05); }
    if (cue === 'sinks' || cue === 'stands') for (let n = this.due(2, 60, dt); n > 0; n--) { const a = R() * TAU, d = 8 + R() * 34, q = this.at(Math.sin(a) * d, 0.5, Math.cos(a) * d); this.clods(q, 5, 0.8, 10, 0.5, 1.2); }
    // Where a head runs under the ground, the ground boils.
    const D = g.acts.find(a => a.kind === 'dive'); if (D && !D.hit && D.t > K.dive.tell) for (let n = this.due(3, 40, dt); n > 0; n--) this.clods(this.at(D.at.x + (R() - 0.5) * 2, 0.8, D.at.z + (R() - 0.5) * 2), 2, 0.4, 6, 0.24); const W = g.acts.find(a => a.kind === 'sweep'); if (W && W.t > K.sweep.tell && g.phase === 'field') { const h = g.frame.heads[W.head].p; for (let n = this.due(4, 34, dt); n > 0; n--) this.clods(this.at(h.x + (R() - 0.5) * 3, 0.3, h.z - R() * 12), 4, 0.8, 9, 0.3); }
    // Drool and breath, and what runs out of the bitten.
    if (!deep) for (const i of HEADS) { const S = this.S[i], f = g.frame.heads[i]; if (f.life < 0.5 || f.p.y < -3) continue; const q = this.ax.set((R() - 0.5) * 1.6, -2.2 - S.jaw * 1.2, 3 + R()).applyMatrix4(S.m), w = this.g.world(q); for (let n = this.due(5 + i, 16, dt); n > 0; n--) this.bit(KIND.smoke, w.x, w.y, w.z, 0, -1, 0, 1.6, 0.06, 0.1, [0.4, 0.4, 0.36], 0.5, -12, 0.2, 0.12); if (S.jaw > 0.45) { const d = this.ax.set(0, 0, 1).transformDirection(S.m), v = this.dir(d.x, d.z); for (let n = this.due(8 + i, 22 * S.jaw, dt); n > 0; n--) this.bit(KIND.smoke, w.x, w.y + 1.2, w.z, v.x * (6 + R() * 6), d.y * 7, v.z * (6 + R() * 6), 1.5, 0.6, 2.8, [0.3, 0.32, 0.32], 0.16, 0.6, 1.1, 1); } if (f.torn) for (let n = this.due(11 + i, 7 * f.torn, dt); n > 0; n--) { const u = this.ax.copy(S.neck).addScaledVector(S.way, 1 + R() * 4), v = this.g.world(u); this.bit(KIND.smoke, v.x, v.y - 2, v.z, 0, -0.5, 0, 1.4, 0.09, 0.2, GORE, 0.9, -14, 0.1, 0.05); } }
    if (deep) for (let n = this.due(14, 26, dt); n > 0; n--) { const m = g.mine(P), q = this.at((R() - 0.5) * 5, M.throat.y + 5 + R(), m.z - 6 + R() * 18); this.bit(KIND.smoke, q.x, q.y, q.z, 0, -0.5, 0, 1.1, 0.04, 0.05, BILE, 0.8, -10, 0, 0.12); }

    if ((this.next -= dt) < 0) { this.next = 4 + R() * 7; this.strike(0.35 + R() * 0.4); } this.bolt *= Math.exp(-dt * 4); const blink = deep ? 0 : this.bolt * (0.7 + 0.3 * Math.sin(t * 61) * Math.sin(t * 23)); WORM.flash.value = blink; { const q = this.at(-50, 80, -60); this.sky.position.set(q.x, q.y, q.z); this.side += ((cue === 'stands' && r!.t < 3.4 ? 1 : 0) - this.side) * (g.frame.up < 0.05 ? 1 : 1 - Math.exp(-dt * 1.4)); const back = !deep && g.frame.up > 0.02 ? (g.phase === 'back' ? 0.7 : 1.9 + 1.3 * this.side) * g.frame.up : 0, q2 = this.at(-30 + 100 * this.side, 70 - 25 * this.side, 70); /* While he gets up it comes round to the side he is seen from. */ if (blink < 0.12) this.sky.position.set(q2.x, q2.y, q2.z); this.sky.intensity = Math.max(blink * 5, back); }
    const near = HEADS.filter(i => g.frame.heads[i].life > 0.5 && g.frame.heads[i].p.y > -3).sort((a, b) => this.S[a].m.elements[13] - this.S[b].m.elements[13])[0]; if (near !== undefined && !deep) { const q = this.g.world(this.ax.set(0, 3.2, 1.6).applyMatrix4(this.S[near].m)); this.eyes.position.lerp(this.ax.set(q.x, q.y, q.z), 1 - Math.exp(-dt * 9)); } this.eyes.intensity += ((near === undefined || deep ? 0 : 11) - this.eyes.intensity) * (1 - Math.exp(-dt * 6));
    const m = g.mine(P), an = Math.atan2(-m.x, -m.z + (g.phase === 'back' ? 8 : 0)) + (g.phase === 'chain' ? Math.PI * 0.6 : 0), c = this.dir(Math.sin(an), Math.cos(an)); this.rim.position.set(P.x + c.x * 0.8 + c.z * 2.1, P.y + 3.6, P.z + c.z * 0.8 - c.x * 2.1); this.rim.intensity += ((g.phase === 'sleep' ? 0 : deep ? 7 : r?.id === 'earth' && r.step < 2 ? 8 : r ? 32 : 24) - this.rim.intensity) * (1 - Math.exp(-dt * 3)); this.spark *= Math.exp(-dt * 7.5); this.flash.intensity = this.spark;
    this.gale.update(dt, deep ? 0 : (g.phase === 'back' || r?.id === 'earth' ? 0.7 : g.phase === 'chain' ? 0.45 : 0.24) * hail, wind.x, wind.z, P.y - 1.5, P, 0.6); this.warnings(); const shaking = g.acts.some(a => a.kind === 'shake' && a.t > K.shake.tell && a.t < K.shake.tell + K.shake.dur); WORM.shake.value += ((shaking ? 1 : 0) - WORM.shake.value) * Math.min(1, dt * 9);
    QUAKE.hum = g.won ? 0 : cl(Math.max(g.buck * 0.7, shaking ? 0.8 : 0, cue === 'stands' ? 0.75 : cue === 'sinks' ? 0.5 : cue === 'down' ? 0.5 : 0, D && !D.hit && D.t > K.dive.tell ? 0.3 : 0)); this.shock.update(dt, P); this.bits.flush();
    if (this.warm > 0) { this.warm--; for (const m of this.meshes) { m.visible = true; if (m instanceof InstancedMesh && !m.count) { m.count = 1; m.setMatrixAt(0, new Matrix4().makeTranslation(0, -400, 0)); m.instanceMatrix.needsUpdate = true; } } }
  }

  /** What is about to happen, on the ground it will happen to. */
  private warnings() {
    const g = this.g, Q = this.marks, Z = this.tells, y = 2 + (g.phase === 'back' ? M.back.y : 0); Q.begin(); Z.begin(); if (!g.ride) for (const a of g.acts) {
      if (a.kind === 'bite' && !a.hit) { const u = a.t / (K.bite.tell + K.bite.fall); Q.put(MARK.disc, a.at.x, y, a.at.z, 0, K.bite.r, K.bite.r, u, sm(u * 5)); this.star(g.frame.heads[a.head].p, u); }
      else if (a.kind === 'sweep' && a.t < K.sweep.tell) { const u = a.t / K.sweep.tell, r = g.frame.roots[a.head], high = g.phase === 'back'; if (high) Q.put(MARK.lane, 0, y, M.back.c.z, 0, M.back.w, M.back.l, u, 0.7 * sm(u * 5), -a.dir); else Q.put(MARK.lane, r.x * 0.4, y, M.field.c.z, 0, 24, 15, u, 0.6 * sm(u * 5), -a.dir); this.star(g.frame.heads[a.head].p, u); }
      else if (a.kind === 'dive' && !a.hit && a.t > K.dive.tell) { const u = (a.t - K.dive.tell) / (K.dive.run + K.dive.up); Q.put(MARK.disc, a.at.x, y, a.at.z, 0, K.dive.r, K.dive.r, u, sm(u * 5)); }
      else if (a.kind === 'snap' && !a.hit) { const u = a.t / K.snap.tell; Q.put(MARK.disc, a.at.x, a.at.y + 2, a.at.z, 0, K.snap.r * 0.8, K.snap.r * 0.8, u, sm(u * 5)); this.star(g.frame.tail, u); }
      else if (a.kind === 'fangs' && !a.hit) { const u = a.t / K.fangs.tell; Q.put(MARK.disc, a.at.x, M.throat.y + 2, a.at.z, 0, K.fangs.r, K.fangs.r, u, sm(u * 5)); } else if (a.kind === 'shake' && a.t < K.shake.tell) this.star(g.frame.heads[a.head].p, a.t / K.shake.tell);
    } Q.end(); Z.end();
  }
  private star(q: V3, u: number) { const p = this.g.world(q); this.tells.star(p.x, p.y + 1, p.z, sm(u / 0.25) * (1 - sm((u - 0.85) / 0.15)), 1 - u, true, 1.3); }
}
export const wormStorm = (g: Worm, S: Skull[], sim: Sim): WormPart => new Storm(g, S, sim);
