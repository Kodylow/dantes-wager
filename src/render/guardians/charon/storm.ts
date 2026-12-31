import { Color, Group, InstancedMesh, Matrix4, PointLight, Vector3, type Material, type Mesh } from 'three/webgpu';
import type { Sim } from '../../../sim/sim.ts';
import type { V3 } from '../../../sim/types.ts';
import type { GuardianEvent } from '../../../sim/guardians/types.ts';
import { K, PIVOT, RIDES, type Charon } from '../../../sim/guardians/charon.ts';
import { headOf, M, RUNGS } from '../../../sim/guardians/charon/plan.ts';
import type { CharonPart } from '../charon.ts';
import { SADDLE } from '../../body/ridecuts.ts';
import { QUAKE } from '../../camera.ts';
import { Shock } from '../../fight/shock.ts';
import { Tells } from '../../fight/tells.ts';
import { Env } from '../../fx/env.ts';
import { KIND, Particles } from '../../fx/particles.ts';
import { arm, Things } from '../minos/storm.ts';
import { Gale } from '../nimrod/storm-air.ts';
import { Marks, MARK } from '../nimrod/storm-ground.ts';
import type { Ferryman } from './body.ts';
import { SHIP } from './ship.ts';
type RGB = readonly [number, number, number];
const FIRE: RGB = [2.8, 0.95, 0.22], GORE: RGB = [0.16, 0.006, 0.006], WOOD: RGB = [0.11, 0.08, 0.055], WATER: RGB = [0.085, 0.1, 0.105], TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = (u: number) => { u = cl(u); return u * u * (3 - 2 * u); };

/** Everything about him that is not flesh or timber: water thrown, splinters, those in the river, the warnings on the planks, and the light. Reads the sim and never writes to it. */
class Storm implements CharonPart {
  readonly root = new Group(); private free = new Group(); private low = new Group(); private g: Charon; private him: Ferryman; private env: Env; private bits: Particles; private gale: Gale; private marks: Marks; private tells: Tells; private shock = new Shock(); private arms = new Things('arm', arm(), 54); private meshes: Mesh[];
  private flash = new PointLight(0xffb070, 0, 60, 2); private eyes = new PointLight(0xff6a22, 0, 46, 1.8); private rim = new PointLight(0x9fb8d8, 0, 22, 2); private red = new PointLight(0xff2a12, 0, 0, 0); private clock = 0; private spark = 0; private owed = new Float32Array(12); private warm = 4; private hero = V(); private ax = V(); private bolt = 0; private next = 3; private was = V();
  constructor(g: Charon, him: Ferryman, sim: Sim) {
    this.g = g; this.him = him; this.arms.mesh.castShadow = false; const E = this.env = new Env(sim.level.mood); void Color; this.bits = new Particles(E, 3600, 20); this.gale = new Gale(E); this.marks = new Marks(E); this.tells = new Tells(E); this.low.position.y = -2; this.low.add(this.marks.mesh); this.marks.mesh.matrixAutoUpdate = true;
    this.meshes = [this.bits.mesh, this.gale.streaks, this.gale.front, this.tells.mesh, this.shock.mesh, this.arms.mesh, this.marks.mesh]; this.free.add(this.bits.mesh, this.gale.streaks, this.gale.front, this.tells.mesh, this.shock.mesh, this.flash, this.rim, this.eyes, this.red); this.root.add(this.low, this.free, this.arms.mesh); this.root.name = 'charon-storm';
    const { p, yaw } = g.spec; this.free.rotation.y = -yaw; this.free.position.set(-(p.x * Math.cos(yaw) - p.z * Math.sin(yaw)), -p.y, -(p.x * Math.sin(yaw) + p.z * Math.cos(yaw)));
  }
  dispose() { this.marks.dispose(); SADDLE.now = null; QUAKE.hum = 0; QUAKE.kicks.length = 0; for (const m of this.meshes) { m.geometry.dispose(); (m.material as Material).dispose(); } for (const l of [this.flash, this.eyes, this.rim, this.red]) l.dispose(); }

  // --- matter thrown ----
  private bit(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, grow: number, c: RGB, a: number, gravity: number, drag: number, stretch: number, floor = -1e4, delay = 0) { const q = this.bits.p; q.kind = kind; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.life = life; q.size = size; q.grow = grow; q.r = c[0]; q.g = c[1]; q.b = c[2]; q.a = a; q.gravity = gravity; q.drag = drag; q.stretch = stretch; q.floor = floor; q.delay = delay; this.bits.emit(); }
  /** Water thrown up: a crown of heavy drops, and the smoke of it hanging after. */
  private splash(p: V3, n: number, r: number, speed: number, up = 1) { const R = this.bits.rand; for (let i = 0; i < n; i++) { const t = (i + R()) / n * TAU, x = Math.cos(t), z = Math.sin(t), v = speed * (0.3 + R() * 0.9); this.bit(KIND.smoke, p.x + x * r, p.y, p.z + z * r, x * v * 0.45, v * up, z * v * 0.45, 1.1 + R() * 0.9, 0.3 + R() * 0.45, 1.3 + R() * 1.8, WATER, 0.34, -15, 0.35, 0.3); if (i % 2) this.bit(KIND.chip, p.x + x * r, p.y, p.z + z * r, x * v * 0.7, v * 1.15 * up, z * v * 0.7, 1.5, 0.06 + R() * 0.14, 0.05, WATER, 0.9, -19, 0.15, 0.03); if (i % 3 === 0) this.bit(KIND.smoke, p.x + x * r, p.y + 0.6, p.z + z * r, x * v * 0.2, v * 0.24 * up, z * v * 0.2, 2.6, 1.2, 4 + R() * 3, WATER, 0.16, -0.5, 1.2, 0.8); } }
  private chips(p: V3, n: number, speed: number, size: number, up = 1) { const R = this.bits.rand; for (let i = 0; i < n; i++) { const t = R() * TAU, h = R(), v = speed * (0.3 + R() * 0.95), s = size * (0.25 + R() ** 3 * 1.8); this.bit(KIND.chip, p.x + (R() - 0.5), p.y + 0.2, p.z + (R() - 0.5), Math.cos(t) * h * v, (0.4 + R() * 0.8) * v * up, Math.sin(t) * h * v, 1.2 + R() * 1.4, s, s, WOOD, 1, -20, 0.25, 0.02, p.y - 0.2); } for (let i = 0; i < n / 5; i++) { const t = R() * TAU; this.bit(KIND.smoke, p.x, p.y + 0.4, p.z, Math.cos(t) * speed * 0.4, 1 + R() * 2, Math.sin(t) * speed * 0.4, 1.4, 0.6, 2.6, [0.13, 0.11, 0.09], 0.35, 0, 1.8, 0.8); } }
  private sparks(p: V3, n: number, speed: number, size: number, c: RGB = FIRE, floor = -1e4) { const R = this.bits.rand; for (let i = 0; i < n; i++) { const t = R() * TAU, h = R() * 2 - 1, w = Math.sqrt(1 - h * h), v = speed * (0.2 + R() * R() * 1.3); this.bit(KIND.spark, p.x, p.y + R() * 0.3, p.z, Math.cos(t) * w * v, (0.55 + h) * v, Math.sin(t) * w * v, 0.3 + R() * 0.8, size * (0.6 + R()), size * 0.3, c, 2.2, -13, 0.9, 0.045, floor, R() * 0.05); } }
  private blood(p: V3, n: number, speed: number) { const R = this.bits.rand, x = this.hero.x - p.x, z = this.hero.z - p.z, l = Math.hypot(x, z) || 1; for (let i = 0; i < n; i++) { const v = speed * (0.25 + R()), s = R() - 0.5, f = R() * 0.7; this.bit(KIND.smoke, p.x, p.y, p.z, (x / l * f + s) * v, (0.3 + R() * 0.7) * v, (z / l * f + (R() - 0.5)) * v, 0.5 + R() * 0.6, 0.05 + R() * 0.12, 0.1 + R() * 0.4, GORE, 0.95, -16, 0.4, 0, -1e4, R() * 0.05); } }
  private quake(k: number, p: V3, y = -1) { const h = this.hero, l = Math.hypot(p.x - h.x, p.y - h.y, p.z - h.z), f = 1 / (1 + (l / 26) ** 2); if (k * f > 0.05) QUAKE.kicks.push({ k: k * f, dir: { x: (h.x - p.x) / (l + 1) * 0.7, y, z: (h.z - p.z) / (l + 1) * 0.7 } }); }
  private light(p: V3, power: number, y = 2) { if (power < this.spark) return; this.spark = power; this.flash.position.set(p.x, p.y + y, p.z); }
  private due(i: number, rate: number, dt: number) { const o = this.owed; o[i] = Math.min(24, o[i] + rate * dt); const n = Math.floor(o[i]); o[i] -= n; return n; }
  private at(x: number, y: number, z: number) { return this.g.world({ x, y, z }); }

  event(e: GuardianEvent) {
    const p = e.p, w = e.what, g = this.g;
    if (w === 'chop') { const a = g.act, th = a ? Math.atan2(a.at.x - PIVOT.x, a.at.z - PIVOT.z) : 0; for (let d = 8; d < 43; d += 4) { const q = this.at(PIVOT.x + Math.sin(th) * d, 0.1, PIVOT.z + Math.cos(th) * d); this.chips(q, 14, 8, 0.3); } this.quake(1.5, p); this.shock.hit(p, 0.42, 0.2); this.light(p, 260); }
    else if (w === 'sweep' || w === 'swat' || w === 'rake') this.quake(0.35, p, 0); else if (w === 'mast-hit') { this.chips(p, 60, 11, 0.35); this.quake(0.9, p, 0); this.shock.hit(p, 0.3, 0.2); } else if (w === 'grab' || w === 'fist') { this.chips(p, 44, 9, 0.3); this.quake(1.2, p); this.shock.hit(p, 0.34, 0.2); for (const s of [-1, 1]) this.splash(this.at(s * 7.8, M.water, g.mine(p).z), 20, 1, 8); }
    else if (w === 'hurl') this.quake(0.2, p); else if (w === 'mast-falls') { this.chips(p, 60, 9, 0.4); this.quake(0.8, p); } else if (w === 'mast-down') { this.chips(p, 80, 11, 0.4); this.quake(1.5, p); this.shock.hit(p, 0.36, 0.2); }
    else if (w === 'cut') { if (g.phase === 'deck' || g.phase === 'hull') { this.chips(p, 22, 7, 0.16); this.sparks(p, 10, 8, 0.03); } else { this.blood(p, 26, 8); this.sparks(p, 8, 8, 0.03); } } else if (w === 'blade-snaps') { this.chips(p, 160, 16, 0.5); this.quake(1.4, p); this.light(p, 300); this.shock.hit(p, 0.4, 0.3); }
    else if (w === 'stands') { const b = g.frame.base, q = this.at(b.x, M.water, b.z); this.splash(q, 170, 5, 26); this.quake(1.6, q); this.shock.hit(q, 0.4, 0.4); } else if (w === 'cry') { const d = this.dir(Math.sin(g.frame.yaw), Math.cos(g.frame.yaw)); this.gale.burst(p, d.x, d.z, g.spec.p.y, 1); this.quake(1, p, 0); this.shock.hit(p, 0.5, 0.4); this.strikeRed(0.9); }
    else if (w === 'hull' || w === 'pike') { this.chips(p, w === 'hull' ? 190 : 110, 14, 0.5, 1.3); this.splash({ x: p.x, y: p.y - 0.5, z: p.z }, 60, 0.8, 15, 1.1); this.quake(1.6, p, 1); this.shock.hit(p, 0.45, 0.3); this.light(p, 220); } else if (w === 'plank') this.chips(p, 50, 7, 0.4); else if (w === 'heave') { for (let i = -4; i <= 4; i++) this.splash(this.at(-7.8, M.water + 1, i * 5), 16, 1.4, 14); this.quake(1.2, this.hero, 0); }
    else if (w === 'rung') { this.chips(p, 80, 11, 0.36); this.quake(1.2, p); this.shock.hit(p, 0.34, 0.2); } else if (w === 'rock') { for (let i = -2; i <= 2; i++) this.splash(this.at(5.5 * (g.act?.dir ?? 1), M.water + 0.5, i * 4.4), 20, 1, 13); this.quake(0.9, this.hero, 0); }
    else if (w === 'turned') { this.sparks(p, 70, 15, 0.05, [2.4, 2.1, 1.6]); this.light(p, 260); this.quake(0.7, p); this.shock.hit(p, 0.35, 0.16); } else if (w === 'hands') { this.splash(p, 40, 0.6, 10); this.quake(0.4, p); } else if (w === 'pulled-free') this.chips(p, 26, 6, 0.24);
    else if (w === 'halves') { for (let i = -5; i <= 5; i++) { this.chips(this.at(i * 1.3, 0, 0), 34, 17, 0.55, 1.2); this.splash(this.at(i * 1.6, M.water, 0), 22, 1, 20 + 5 * Math.sin(i * 2)); } this.quake(2, p, 1); this.shock.hit(p, 0.6, 0.5); this.strikeRed(1); } else if (w === 'stave-fist' || w === 'stave-heave' || w === 'stave-wheel') { this.blood(p, 40, 9); this.quake(0.5, p); if (w === 'stave-wheel') { this.sparks(p, 220, 20, 0.09); this.light(p, 900, 0); this.shock.hit(p, 0.5, 0.4); for (let i = 0; i < 40; i++) { const R = this.bits.rand; this.bit(KIND.smoke, p.x + (R() - 0.5) * 2, p.y + R() * 2, p.z + (R() - 0.5) * 2, (R() - 0.5) * 3, 2 + R() * 4, (R() - 0.5) * 3, 2.8, 0.8, 3.6, [0.05, 0.045, 0.045], 0.6, 1, 1, 0.8); } } }
    else if (w === 'over-tip' || w === 'over-turn') { for (let i = -6; i <= 6; i++) this.splash(this.at(i * 1.4, M.water, -6 + i), 14, 1, 13); this.quake(1.4, p, 0); } else if (w === 'over-land') { for (const s of [-1, 1]) for (let i = -5; i <= 5; i++) this.splash(this.at(s * 6.5, M.water, i * 2.3), 18, 1, 19); this.quake(2, p); this.shock.hit(p, 0.5, 0.4); }
    else if (w === 'vex-quake') { this.strikeRed(1.5); this.quake(1.6, this.hero, 1); this.gale.burst(this.at(-60, 0, 0), 1, 0, g.spec.p.y, 1.2, 3.15); }
  }
  private strikeRed(k: number) { this.bolt = Math.max(this.bolt, k); }
  private dir(x: number, z: number) { const c = Math.cos(this.g.spec.yaw), s = Math.sin(this.g.spec.yaw); return { x: x * c + z * s, z: -x * s + z * c }; }

  update(sim: Sim, dt: number) {
    const g = this.g, P = sim.player.p, E = this.env, R = this.bits.rand, a = g.act, mine = g.mine(P), t = this.clock += (dt = Math.min(dt, 0.1)); E.clock.value += dt; E.sim.value = sim.time; E.eye.value.set(P.x, P.y + 1, P.z); this.hero.set(P.x, P.y + 1, P.z);
    const r = g.ride; SADDLE.now = sim.guardians.carry; SADDLE.step = r?.step ?? 0; SADDLE.n = r && !r.go ? r.n : 0; SADDLE.of = r ? RIDES[r.id][r.step]?.n ?? 1 : 1; SADDLE.duck = -1; { const up = r?.id === 'stave' && r.step === 0 && r.t > 0.26 && r.t < 1.2 ? Math.min(1.1, (g.frame.R.p.y + 0.8) / Math.max(2, Math.hypot(g.frame.R.p.x - g.seat0.x, g.frame.R.p.z - g.seat0.z))) : 0; SADDLE.slope += (up - SADDLE.slope) * (1 - Math.exp(-dt * 12)); }
    // Those who are in the river already have hold of her sides, and reach for whoever comes near the edge.
    this.arms.begin(); if (g.broken < 0.3 || g.over > 0.9) for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, z = (g.over ? 12 : 22) * (((i * 0.618) % 1) * 2 - 1), slow = 0.5 + 0.5 * Math.sin(t * (0.5 + (i % 5) * 0.11) + i * 1.7), x = s * ((g.over ? 7.2 : 8.4) + ((i * 0.37) % 1) * 5 * (1 - slow * 0.5)), y = M.water - 0.9 + slow * 1.5; this.ax.set(-s * (0.35 + 0.25 * Math.sin(t * 1.3 + i)), 1, 0.3 * Math.sin(t * 0.9 + i * 2)).normalize(); this.arms.aim(x, y, z, this.ax, i * 2.4 + Math.sin(t * 2 + i) * 0.4, 1.35); }
    // And they climb after him between the halves.
    if (g.phase === 'halves') for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, x = ((i * 0.618) % 1 * 2 - 1) * 5.5, y = g.flood - 0.7 + 1.3 * (0.5 + 0.5 * Math.sin(t * 1.4 + i * 2.1)); this.ax.set(0.3 * Math.sin(t + i), 1, 0.3 * Math.cos(t * 1.2 + i)).normalize(); this.arms.aim(x, y, s * (0.6 + ((i * 0.37) % 1) * 3), this.ax, i * 2.4, 1.3); } this.arms.end();
    // He drags the river with him.
    const b = g.frame.base, moved = Math.hypot(b.x - this.was.x, b.z - this.was.z) / Math.max(dt, 0.004); this.was.set(b.x, 0, b.z); if (moved > 3 && moved < 80) for (let n = this.due(0, moved * 6, dt); n > 0; n--) { const an = R() * TAU, q = this.at(b.x + Math.cos(an) * 4.6, M.water + 0.3, b.z + Math.sin(an) * 4.6); this.bit(KIND.smoke, q.x, q.y, q.z, (R() - 0.5) * 7, 4 + R() * 7, (R() - 0.5) * 7, 1.1, 0.5, 2.4, WATER, 0.5, -14, 0.4, 0.3); }
    const tip = g.tip, y = tip.p.y - M.water; if (y < 0.4 && a?.kind !== 'pike') for (let n = this.due(1, 24, dt); n > 0; n--) { const k = tip.d.y < -0.1 ? -y / tip.d.y : 0, q = this.at(tip.p.x + tip.d.x * k, M.water + 0.2, tip.p.z + tip.d.z * k); this.bit(KIND.smoke, q.x, q.y, q.z, (R() - 0.5) * 4, 1 + R() * 3, (R() - 0.5) * 4, 0.9, 0.3, 1.2, WATER, 0.4, -10, 0.5, 0.3); } else if (y > 2 && y < 40 && g.blade > 0.5) for (let n = this.due(2, 26, dt); n > 0; n--) { const u = R() * 9, q = this.at(tip.p.x - tip.d.x * u, tip.p.y - tip.d.y * u, tip.p.z - tip.d.z * u); this.bit(KIND.chip, q.x, q.y, q.z, 0, 0, 0, 1.4, 0.05 + R() * 0.05, 0.04, WATER, 0.8, -14, 0.1, 0.03); }
    if (g.phase === 'halves') for (let n = this.due(3, 40, dt); n > 0; n--) { const q = this.at((R() - 0.5) * 12, g.flood + 0.1, (R() - 0.5) * 7); this.bit(KIND.smoke, q.x, q.y, q.z, (R() - 0.5) * 3, 3 + R() * 6, (R() - 0.5) * 3, 1, 0.4, 1.8, WATER, 0.45, -12, 0.4, 0.3); }
    // What his eyes let fall, and his breath.
    const h = this.at(headOf(g.frame).x, headOf(g.frame).y + 0.8, headOf(g.frame).z), d = this.dir(Math.sin(g.frame.yaw), Math.cos(g.frame.yaw)); if (g.phase !== 'sleep' && g.stilled < 0.8) for (let n = this.due(4, 26 * (0.5 + g.frame.jaw), dt); n > 0; n--) this.bit(KIND.spark, h.x + d.x * 3 + (R() - 0.5) * 2.4, h.y, h.z + d.z * 3 + (R() - 0.5) * 2.4, d.x * 2 + (R() - 0.5) * 3, 1 + R() * 3, d.z * 2 + (R() - 0.5) * 3, 1.6, 0.06, 0.02, FIRE, 2, -2, 0.6, 0.03); if (g.frame.jaw > 0.35) for (let n = this.due(5, 16 * g.frame.jaw, dt); n > 0; n--) this.bit(KIND.smoke, h.x + d.x * 3.4, h.y - 2.4, h.z + d.z * 3.4, d.x * (4 + R() * 5), 0.4, d.z * (4 + R() * 5), 1.7, 0.5, 2.4, [0.2, 0.22, 0.24], 0.14, 0.2, 1.1, 1);

    // The sky: a red that comes and goes far off all the while, and at the end is everything (3.134).
    if ((this.next -= dt) < 0) { this.next = g.quake > 0.1 ? 0.35 + R() * 0.6 : 5 + R() * 7; this.strikeRed(g.quake > 0.1 ? 1.1 + R() * 0.6 : 0.3 + R() * 0.25); } this.bolt *= Math.exp(-dt * (g.quake > 0.1 ? 2.2 : 3.6)); const blink = this.bolt * (0.72 + 0.28 * Math.sin(t * 61) * Math.sin(t * 23)) * (1 - 0.85 * sm(g.sleep)); SHIP.flash.value = blink; { const q = this.at(-70, 60, -90); this.red.position.set(q.x, q.y, q.z); this.red.intensity = blink * 5.5; }
    this.eyes.position.set(h.x + d.x * 6.4, h.y + 0.6, h.z + d.z * 6.4); const burn = (g.phase === 'sleep' ? 0.4 : 1) * g.wheels * 0.5 * (1 - 0.8 * g.stilled) * (0.85 + 0.15 * Math.sin(t * 19) * Math.sin(t * 7.3)); this.eyes.intensity += (burn * 130 - this.eyes.intensity) * (1 - Math.exp(-dt * 8));
    const an = Math.atan2(b.x - mine.x, b.z - mine.z) + (g.phase === 'halves' || g.phase === 'keel' ? Math.PI : 0), c = this.dir(Math.sin(an), Math.cos(an)); /* where the lens has gone round to the open side, so does the light */ this.rim.position.set(P.x + c.x * 0.7 + c.z * 2.1, P.y + 3.6, P.z + c.z * 0.7 - c.x * 2.1); this.rim.intensity += ((g.phase === 'sleep' ? 0 : g.phase === 'halves' ? 46 : r ? 34 : g.phase === 'keel' ? 20 : 30) * (1 - 0.8 * g.sleep) - this.rim.intensity) * (1 - Math.exp(-dt * 3)); this.spark *= Math.exp(-dt * 7.5); this.flash.intensity = this.spark;
    const wind = this.dir(0.8, 0.6), force = g.quake > 0.1 ? 0.9 : g.phase === 'halves' || g.phase === 'keel' ? 0.3 : 0.14; this.gale.update(dt, force * (1 - g.sleep), wind.x, wind.z, P.y - 1.5, P, 0.6); this.warnings();
    QUAKE.hum = g.won ? 0 : cl(Math.max(g.quake * (1 - g.sleep) * 0.95, a?.kind === 'heave' || a?.kind === 'rock' ? 0.5 : 0, g.phase === 'rise' && g.pt > 1 && g.pt < 4 ? 0.6 : 0, r ? (r.id === 'over' && r.step === 2 ? 0.8 : r.id === 'stave' && r.step === 6 ? 0.8 : r.id === 'vex' ? 0 : 0.2) : 0)); this.shock.update(dt, P); this.bits.flush(); void this.him; void RUNGS;
    if (this.warm > 0) { this.warm--; for (const m of this.meshes) { m.visible = true; if (m instanceof InstancedMesh && !m.count) { m.count = 1; m.setMatrixAt(0, new Matrix4().makeTranslation(0, -400, 0)); m.instanceMatrix.needsUpdate = true; } } }
  }

  /** What is about to happen, on the planks it will happen to. */
  private warnings() {
    const g = this.g, a = g.act, Q = this.marks, Z = this.tells, y = 2; Q.begin(); Z.begin(); if (a && !g.ride) {
      if (a.kind === 'chop' && !a.hit) { const th = Math.atan2(a.at.x - PIVOT.x, a.at.z - PIVOT.z), u = a.t / (K.chop.tell + K.chop.fall), d = 25; Q.put(MARK.lane, PIVOT.x + Math.sin(th) * d, y, PIVOT.z + Math.cos(th) * d, th - Math.PI / 2, 19, K.chop.half, u, sm(u * 5), 1); this.star(g.tip.p, u); }
      else if (a.kind === 'sweep' && a.t < K.sweep.tell) { const u = a.t / K.sweep.tell; Q.put(MARK.lane, a.dir * 3.5, y, 2, 0, 3.4, 20, u, 0.8 * sm(u * 5), -a.dir); this.star(g.tip.p, u); }
      else if (a.kind === 'grab' && !a.hit) { const u = a.t / K.grab.tell; Q.put(MARK.disc, a.at.x, y, a.at.z, 0, K.grab.r, K.grab.r, u, sm(u * 5)); this.star(g.frame[a.hand].p, u); }
      else if (a.kind === 'fell' && !a.hit) { const th = Math.atan2(a.at.x, a.at.z - M.mast.z), u = a.t / (K.fell.tell + K.fell.fall), d = M.mast.h / 2; Q.put(MARK.lane, Math.sin(th) * d, y, M.mast.z + Math.cos(th) * d, th - Math.PI / 2, d, K.fell.half, u, sm(u * 5), 1); }
      else if (a.kind === 'pike' && !a.hit) { const u = a.t / (K.pike.tell + K.pike.fall); Q.put(MARK.disc, a.at.x, y, a.at.z, 0, K.pike.r, K.pike.r, u, sm(u * 5)); this.star(g.tip.p, u); }
      else if (a.kind === 'swat' && a.t < K.swat.tell) { const u = a.t / K.swat.tell; Q.put(MARK.lane, 0, y, 0, Math.PI / 2, 22, 5, u, 0.7 * sm(u * 5), -a.dir); this.star(g.frame.R.p, u); }
      else if (a.kind === 'fist' && !a.hit) { const on = g.phase === 'halves', u = a.t / (on ? K.rung.tell : a.dir < 0 ? K.keel.quick : K.keel.tell), s = on ? K.rung.r : K.keel.r; Q.put(MARK.disc, a.at.x, (on ? a.at.y : M.keel.y) + y, a.at.z, 0, s, s, u, sm(u * 5)); this.star(g.frame[a.hand].p, u); }
      else if (a.kind === 'rake' && a.t < K.keel.rake) { const u = a.t / K.keel.rake; Q.put(MARK.lane, 0, M.keel.y + y, 0, Math.PI / 2, 12, 2.2, u, 0.7 * sm(u * 5), -a.dir); this.star(g.frame.R.p, u); }
    } Q.end(); Z.end();
  }
  private star(q: V3, u: number) { const p = this.g.world(q); this.tells.star(p.x, p.y + 1, p.z, sm(u / 0.25) * (1 - sm((u - 0.85) / 0.15)), 1 - u, true, 1.3); }
}
export const charonStorm = (g: Charon, him: Ferryman, sim: Sim): CharonPart => new Storm(g, him, sim);
