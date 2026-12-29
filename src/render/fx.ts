import { Color, type Mesh, type Scene, type WebGPURenderer } from 'three/webgpu';
import type { Enemy, HazardState, Sim } from '../sim/sim.ts';
import type { SimEvent, V3 } from '../sim/types.ts';
import { exposed, fwd } from '../sim/math.ts';
import { T } from '../sim/tuning.ts';
import { Arcs } from './fx/arcs.ts';
import { Arrows } from './fx/arrows.ts';
import { Env } from './fx/env.ts';
import { KIND, Particles } from './fx/particles.ts';
import { Rings } from './fx/rings.ts';
import { Sense } from './fx/sense.ts';
import { Weather } from './fx/weather.ts';
import { Sky } from './sky.ts';
import { Elements } from './elements/index.ts';

type RGB = readonly [number, number, number];
const STEEL: RGB = [0.75, 0.82, 0.95], WHITE: RGB = [1, 0.92, 0.78], GRACE: RGB = [1, 0.8, 0.5], INK: RGB = [0.016, 0.012, 0.015];
/** Sky, weather, telegraph rings, blade trails and bursts. Reads sim state and events; never writes.
 *  At most 14 draws, all pooled and placed on the GPU. */
export class Fx {
  sky: Sky; private env: Env; private bits: Particles; private rings: Rings; private arcs: Arcs; private arrows: Arrows; private sense: Sense; private weather: Weather;
  private sim: Sim; private scene: Scene; private meshes: Mesh[]; private fire: RGB; private dust: RGB; private struck: boolean[]; private owed = 0; private smoulder: number[];
  /** Fire, snow, water and earth that behave. Needs the renderer, because it paints its own state between frames. */
  elements: Elements | null = null;
  constructor(scene: Scene, sim: Sim, r?: WebGPURenderer) {
    this.scene = scene; this.sim = sim; const env = this.env = new Env(sim.level.mood), m = sim.level.mood, a = new Color(m.accent), d = new Color(m.ambient).lerp(new Color(m.key), 0.25);
    this.fire = [a.r * 2.2, a.g * 2.2, a.b * 2.2]; this.dust = [d.r * 1.1 + 0.02, d.g * 1.1 + 0.02, d.b * 1.1 + 0.02]; this.struck = sim.enemies.map(() => false); this.smoulder = sim.hazards.map(() => 0);
    this.sky = new Sky(scene, env, sim.level); this.weather = new Weather(env, sim); this.bits = new Particles(env); this.rings = new Rings(env); this.arcs = new Arcs(env); this.arrows = new Arrows(env); this.sense = new Sense(env, sim);
    this.meshes = [...this.weather.meshes, this.bits.mesh, this.rings.marks, this.rings.columns, this.arcs.mesh, this.arrows.mesh, this.sense.walls, this.sense.foes]; scene.add(...this.meshes); if (r) this.elements = new Elements(scene, sim, r);
  }

  event(e: SimEvent) {
    const p = e.p, P = this.sim.player; this.elements?.event(e, this.sim);
    switch (e.t) {
      case 'step': this.puffs(p, 2, 0.5, 0.3, 0.22); break;
      case 'jump': case 'leap': this.puffs(p, 5, 1.2, 0.45, 0.32); break;
      case 'land': { const k = Math.min(1, e.speed / 18); this.puffs(p, 6 + Math.round(k * 14), 1.4 + k * 4, 0.45 + k * 0.6, 0.35 + k * 0.25); if (k > 0.55) this.chips(p, 8, 3); break; }
      case 'dodge': this.puffs(p, 7, 1.8, 0.5, 0.35); break;
      case 'vault': case 'mantle': this.puffs(p, 3, 0.8, 0.35, 0.25); break;
      case 'grab': { const f = fwd(P.yaw); this.grit(p.x + f.x * 0.45, p.y + 1.6, p.z + f.z * 0.45); break; }
      case 'dive': this.puffs(p, 8, 2, 0.6, 0.35); break;
      case 'splash': this.splash(p); break;
      case 'swing': this.swing(); break;
      case 'takedown': this.arcs.cut(P.p, P.yaw, 1, 1.35, 0.2, 2.1, ...STEEL); break;
      case 'windup': this.tell(p); break;
      case 'parry': this.clash(p); break;
      case 'hit': this.wound(e.target, p, e.heavy); break;
      case 'kill': this.unmake(e.target, p); break;
      case 'hurt': this.burst(p, 1.1, 9, INK, 2.2, 0.55, 0.7); this.sparks(p.x, p.y + 1.1, p.z, 10, 4, this.fire, 0.35); break;
      case 'death': this.burst(p, 0.9, 22, INK, 2.4, 1.1, 1.8); this.motes(p, 26, this.fire, 1.6); break;
      case 'respawn': this.motes(p, 24, GRACE, 1.4); break;
      case 'wrath': this.flare(p.x, p.y + 1.1, p.z, KIND.ring, 5, 0.45, this.fire, 1.4); this.flare(p.x, p.y + 1.1, p.z, KIND.flare, 3.6, 0.35, this.fire, 1.2); this.sparks(p.x, p.y + 1, p.z, 46, 8, this.fire, 0.8); this.puffs(p, 14, 5, 0.9, 0.4); break;
      case 'checkpoint': this.rings.grace(this.sim.checkpoint); this.motes(p, 40, GRACE, 2.6); break;
      case 'alert': this.flare(p.x, p.y + 2.15, p.z, KIND.flare, 0.9, 0.4, this.fire, 1.1); break;
      case 'strike': if (e.what === 'weight') { this.puffs(p, 26, e.r * 2.4, 1.5, 0.6); this.chips(p, 22, 6); } else this.erupt(p, e.r); break;
      case 'shoot': this.flare(p.x, p.y, p.z, KIND.flare, 1, 0.18, this.fire, 1.2); break;
      case 'burn': this.sparks(p.x, p.y + 0.5, p.z, 8, 3, this.fire, 0.5); this.burst(p, 0.5, 3, INK, 0.8, 0.5, 0.8); break;
      case 'knock': this.puffs(p, 12, 4, 0.7, 0.45); this.chips(p, 8, 4); break;
      case 'crumble': this.crumble(e.id, p, e.gone); break;
    }
  }

  update(sim: Sim, dt: number) {
    const E = this.env, P = sim.player; dt = Math.min(dt, 0.1); E.clock.value += dt; E.sim.value = sim.time; E.beat.value = sim.clock; E.eye.value.set(P.p.x, P.p.y + 1, P.p.z);
    if (!sim.cutscene && sim.time > 0) {
      this.trail(sim, dt);
      for (let i = 0; i < sim.enemies.length; i++) { const e = sim.enemies[i], on = e.state === 'strike'; if (on && !this.struck[i]) this.foeCut(e); this.struck[i] = on; }
      for (let i = 0; i < sim.hazards.length; i++) this.burning(sim.hazards[i], i, dt);
    }
    this.weather.update(sim, dt); this.rings.update(sim); this.arcs.update(); this.arrows.update(sim); this.sense.update(sim, sim.sensing, dt); this.bits.flush(); this.elements?.update(sim, dt);
  }
  dispose() { this.elements?.dispose(); this.sky.dispose(); for (const m of this.meshes) { this.scene.remove(m); m.geometry.dispose(); for (const q of Array.isArray(m.material) ? m.material : [m.material]) q.dispose(); } }

  // --- continuous: dive streamers and the state of Dante's anger ---
  private trail(sim: Sim, dt: number) {
    const P = sim.player, q = this.bits.p, r = this.bits.rand, falling = P.state === 'air' && P.vel.y < -11, band = sim.level.ire && P.state !== 'dead' ? sim.band : 'calm';
    this.owed = Math.min(12, this.owed + dt * (P.state === 'dive' ? 95 : falling ? 45 : band === 'wrath' ? 85 : band === 'righteous' ? 26 : band === 'sullen' ? 9 : 0));
    for (; this.owed >= 1; this.owed--) {
      this.reset(); const a = r() * 6.283, c = Math.cos(a), s = Math.sin(a);
      if (P.state === 'dive' || falling) { const m = P.state === 'dive' && P.move ? P.move : null, k = m ? 1 / m.dur : 0, vx = m ? (m.to.x - m.from.x) * k : P.vel.x, vz = m ? (m.to.z - m.from.z) * k : P.vel.z, vy = m ? (m.to.y - m.from.y) * k * 2 * Math.min(1, P.t * k) : P.vel.y; q.kind = KIND.spark; q.x = P.p.x + c * (0.35 + r() * 0.5) + vx * 0.12; q.y = P.p.y + 0.9 + r() * 0.8 + vy * 0.1; q.z = P.p.z + s * (0.35 + r() * 0.5) + vz * 0.12; q.vx = vx * 0.3; q.vy = vy * 0.3 - 0.5; q.vz = vz * 0.3; q.size = 0.05; q.grow = 0.02; q.stretch = 0.3; q.life = 0.5; this.tint(STEEL, 0.45); }
      else if (band === 'wrath') { const hot = r() < 0.5; q.kind = hot ? KIND.spark : KIND.flame; const w = 0.3 + r() * 0.2; q.x = P.p.x + c * w; q.y = P.p.y + r() * 1.6; q.z = P.p.z + s * w; q.vx = c * 0.5; q.vy = 1.8 + r() * 2.2; q.vz = s * 0.5; q.drag = 1.2; q.life = 0.35 + r() * 0.5; q.size = hot ? 0.05 : 0.18; q.grow = hot ? 0.02 : 0.5; q.stretch = 0.09; hot ? this.tint(this.fire, 1.5) : this.tint(this.fire, 0.28); }
      else if (band === 'righteous') { q.kind = KIND.spark; q.x = P.p.x + c * 0.45; q.y = P.p.y + r() * 0.8; q.z = P.p.z + s * 0.45; q.vx = -s * 0.7; q.vy = 0.9 + r() * 1.1; q.vz = c * 0.7; q.drag = 0.6; q.life = 0.8 + r() * 0.6; q.size = 0.035; q.grow = 0.015; q.stretch = 0.05; this.tint(GRACE, 1.3); }
      else { q.x = P.p.x + c * 0.25; q.y = P.p.y + 0.7 + r() * 0.8; q.z = P.p.z + s * 0.25; q.vx = c * 0.15; q.vy = -0.5; q.vz = s * 0.15; q.life = 1.3; q.size = 0.25; q.grow = 0.8; q.floor = P.p.y; this.tint(INK, 0.4); }
      this.bits.emit();
    }
  }

  /** Fire vents and burning sand. Smoke seeps and sparks spit through the warning; the flame itself runs exactly as long as it can hurt. */
  private burning(h: HazardState, i: number, dt: number) {
    if (h.phase === 'rest' || h.hazard.kind === 'gaze') { this.smoulder[i] = 0; return; }
    const z = h.hazard.zone, P = this.sim.player.p, on = h.phase === 'on', jet = h.hazard.kind === 'jet', near = 18, dx = Math.max(0, Math.abs(P.x - z.c.x) - z.h.x), dz = Math.max(0, Math.abs(P.z - z.c.z) - z.h.z); if (dx * dx + dz * dz > 40 * 40) return;
    // Wide zones burn around the player only, so the pool is spent where it is seen.
    const x0 = Math.max(z.c.x - z.h.x, P.x - near), x1 = Math.min(z.c.x + z.h.x, P.x + near), z0 = Math.max(z.c.z - z.h.z, P.z - near), z1 = Math.min(z.c.z + z.h.z, P.z + near), wide = x1 > x0 && z1 > z0, ax = wide ? x0 : z.c.x - z.h.x, bx = wide ? x1 : z.c.x + z.h.x, az = wide ? z0 : z.c.z - z.h.z, bz = wide ? z1 : z.c.z + z.h.z;
    const area = Math.min(80, (bx - ax) * (bz - az)), base = z.c.y - z.h.y, tall = Math.min(7, z.h.y * 2), q = this.bits.p, R = this.bits.rand; let owe = this.smoulder[i] + dt * (on ? jet ? 80 + area * 6 : 30 + area * 2.5 : 8 + area * 0.6); owe = Math.min(owe, 20);
    for (; owe >= 1; owe--) {
      this.reset(); q.x = ax + R() * (bx - ax); q.z = az + R() * (bz - az); q.y = base + 0.1; q.floor = base - 0.3; if (h.hazard.lee && !exposed(q, h.hazard)) continue;
      if (on && R() < 0.72) { q.kind = KIND.flame; q.life = 0.35 + R() * 0.35; q.vy = jet ? tall / 0.45 * (0.7 + R() * 0.5) : 1.2 + R() * 1.6; q.drag = jet ? 1.4 : 0.8; q.size = jet ? 0.6 : 0.35; q.grow = jet ? 1.8 : 0.9; this.tint(this.fire, jet ? 0.8 : 0.6); }
      else if (R() < 0.6) { q.kind = KIND.spark; q.life = 0.5 + R() * 0.7; q.vx = (R() - 0.5) * 1.6; q.vz = (R() - 0.5) * 1.6; q.vy = (on ? 5 : 2) + R() * 3; q.gravity = -5; q.drag = 0.8; q.size = 0.045; q.grow = 0.015; q.stretch = 0.06; this.tint(this.fire, 1.6); }
      else { q.life = 1 + R(); q.vy = 1 + R() * (on ? 3 : 1); q.drag = 0.8; q.size = 0.35; q.grow = 1.5; this.tint(INK, on ? 0.6 : 0.4); }
      this.bits.emit();
    }
    this.smoulder[i] = owe;
  }
  /** A false ledge sheds grit when it takes weight, then goes all at once. */
  private crumble(id: string, p: V3, gone: boolean) {
    if (!gone) { this.puffs(p, 8, 1.4, 0.5, 0.4); this.chips(p, 10, 2); return; }
    const s = this.sim.world.solid(id), hx = s ? s.h.x : 1, hz = s ? s.h.z : 1, q = this.bits.p, R = this.bits.rand;
    for (let i = 0; i < 44; i++) { this.reset(); const dust = i % 3 === 0; q.kind = dust ? KIND.smoke : KIND.chip; q.x = p.x + (R() * 2 - 1) * hx; q.y = p.y + (R() - 0.5) * 0.6; q.z = p.z + (R() * 2 - 1) * hz; q.vx = (R() - 0.5) * 1.5; q.vz = (R() - 0.5) * 1.5; q.vy = dust ? 0.2 : -R() * 2; q.gravity = dust ? -1.5 : -20; q.drag = dust ? 1.5 : 0.05; q.life = dust ? 1.6 : 1.4; q.size = dust ? 0.6 : 0.1 + R() * R() * 0.45; q.grow = dust ? 2.2 : q.size; if (dust) this.tint(this.dust, 0.5); else this.tint([this.dust[0] * 0.5, this.dust[1] * 0.5, this.dust[2] * 0.5], 1); this.bits.emit(); }
  }

  // --- blades ---
  private swing() {
    const P = this.sim.player, a = T.attack[P.combo] ?? T.attack[0], band = this.sim.level.ire ? this.sim.band : 'calm', c = band === 'wrath' ? this.fire : band === 'righteous' ? WHITE : STEEL, k = band === 'sullen' ? 0.5 : 1;
    this.arcs.cut(P.p, P.yaw, P.combo % 2 ? -1 : 1, P.combo === 2 ? 1.25 : 0.32, a.hit, P.combo === 2 ? 2.5 : 2.2, c[0] * k, c[1] * k, c[2] * k);
  }
  private foeCut(e: Enemy) { const brute = e.spawn.kind === 'brute'; if (e.spawn.kind === 'archer') return; this.arcs.cut(e.p, e.yaw, 1, brute ? 1.3 : 0.4, 0, brute ? 3 : 2.1, this.fire[0] * 0.6, this.fire[1] * 0.6, this.fire[2] * 0.6); if (brute) { const f = fwd(e.yaw), p = { x: e.p.x + f.x * 2, y: e.p.y, z: e.p.z + f.z * 2 }; this.puffs(p, 14, 4, 0.9, 0.5); this.chips(p, 12, 4); } }
  /** The glint before a blow. Red and wide means it cannot be turned. */
  private tell(p: V3) {
    let kind: string = 'umbra'; for (const e of this.sim.enemies) if (e.state === 'windup' && Math.abs(e.p.x - p.x) + Math.abs(e.p.z - p.z) < 0.5) kind = e.spawn.kind;
    const bad = kind === 'brute'; this.flare(p.x, p.y + (bad ? 2.9 : 2), p.z, KIND.flare, bad ? 2.6 : 1.5, bad ? 0.55 : 0.4, bad ? [2.4, 0.12, 0.05] : WHITE, 1.5);
  }
  private clash(p: V3) {
    const f = fwd(this.sim.player.yaw), x = p.x + f.x * 0.7, y = p.y + 1.35, z = p.z + f.z * 0.7;
    this.flare(x, y, z, KIND.flare, 3, 0.22, WHITE, 2.4); this.flare(x, y, z, KIND.ring, 2.6, 0.28, STEEL, 0.9); this.sparks(x, y, z, 34, 9, [2.2, 1.35, 0.55], 0.55); this.sparks(x, y, z, 12, 4, WHITE, 0.3);
  }
  private wound(id: string, p: V3, heavy: boolean) {
    const f = fwd(this.sim.player.yaw), big = this.kindOf(id) === 'brute', y = p.y + (big ? 1.6 : 1.2), k = heavy ? 1.5 : 1;
    this.jet(p.x, y, p.z, f.x, f.z, Math.round(10 * k), 3.6 * k); this.sparks(p.x - f.x * 0.35, y, p.z - f.z * 0.35, Math.round(9 * k), 6 * k, this.fire, 0.35); this.flare(p.x - f.x * 0.35, y, p.z - f.z * 0.35, KIND.flare, 1.3 * k, 0.14, WHITE, 1.3);
  }
  /** An umbra is Dante's own disorder: it comes apart into smoke, then a little ember goes up. */
  private unmake(id: string, p: V3) {
    const f = fwd(this.sim.player.yaw), big = this.kindOf(id) === 'brute', s = big ? 1.6 : 1;
    this.jet(p.x, p.y + 1.2 * s, p.z, f.x, f.z, 14, 5); this.burst(p, 1.1 * s, big ? 40 : 28, INK, 2.8 * s, 1.15 * s, 1.8); this.sparks(p.x, p.y + 1.2 * s, p.z, big ? 40 : 22, 7, this.fire, 0.7); this.motes(p, big ? 26 : 14, this.fire, 1.8);
  }
  private erupt(p: V3, r: number) {
    this.rings.blast(this.sim, p, r); this.flare(p.x, p.y + 0.8, p.z, KIND.flare, r * 3.4, 0.28, WHITE, 1.8); this.chips(p, 26, 9); const q = this.bits.p, R = this.bits.rand;
    for (let i = 0; i < 44; i++) { this.reset(); const a = R() * 6.283, w = Math.sqrt(R()) * r * 0.7; q.kind = KIND.spark; q.x = p.x + Math.cos(a) * w; q.y = p.y + 0.1; q.z = p.z + Math.sin(a) * w; q.vx = Math.cos(a) * 3; q.vy = 6 + R() * 12; q.vz = Math.sin(a) * 3; q.gravity = -16; q.drag = 0.9; q.life = 0.5 + R() * 0.8; q.size = 0.07; q.grow = 0.02; q.stretch = 0.07; this.tint(this.fire, 1.8); this.bits.emit(); }
    for (let i = 0; i < 26; i++) { this.reset(); const a = i / 26 * 6.283 + R() * 0.2, v = r * (2.6 + R() * 1.6); q.x = p.x + Math.cos(a) * r * 0.3; q.y = p.y + 0.35; q.z = p.z + Math.sin(a) * r * 0.3; q.vx = Math.cos(a) * v; q.vy = 1 + R() * 2; q.vz = Math.sin(a) * v; q.drag = 3; q.life = 0.9 + R() * 0.9; q.size = 0.6; q.grow = 2 + R() * 1.4; q.floor = p.y; this.tint(i % 3 ? INK : this.dust, 0.75); this.bits.emit(); }
  }
  private splash(p: V3) {
    const q = this.bits.p, R = this.bits.rand; this.puffs(p, 24, 6.5, 1.7, 0.6); this.chips(p, 18, 6);
    for (let i = 0; i < 26; i++) { this.reset(); const a = i / 26 * 6.283; q.x = p.x + Math.cos(a) * 0.5; q.y = p.y + 0.2; q.z = p.z + Math.sin(a) * 0.5; q.vx = Math.cos(a) * (1.6 + R()); q.vy = 4.5 + R() * 4; q.vz = Math.sin(a) * (1.6 + R()); q.gravity = -11; q.drag = 1; q.life = 0.9 + R() * 0.5; q.size = 0.3; q.grow = 0.95; q.floor = p.y; this.tint(this.dust, 0.65); this.bits.emit(); }
  }

  // --- vocabulary: every burst above is spelled with these ---
  private reset() { const q = this.bits.p; q.kind = KIND.smoke; q.vx = q.vy = q.vz = 0; q.floor = -1e4; q.gravity = 0; q.drag = 0.01; q.stretch = 0; q.delay = 0; }
  private tint(c: RGB, a: number) { const q = this.bits.p; q.r = c[0]; q.g = c[1]; q.b = c[2]; q.a = a; }
  private kindOf(id: string) { for (const e of this.sim.enemies) if (e.id === id) return e.spawn.kind; return 'umbra'; }
  private flare(x: number, y: number, z: number, kind: number, size: number, life: number, c: RGB, a: number) { this.reset(); const q = this.bits.p; q.kind = kind; q.x = x; q.y = y; q.z = z; q.life = life; q.size = size * (kind === KIND.ring ? 0.15 : 0.6); q.grow = size; this.tint(c, a); this.bits.emit(); }
  /** Dust thrown outward along the ground. */
  private puffs(p: V3, n: number, speed: number, size: number, a: number) { const q = this.bits.p, R = this.bits.rand; for (let i = 0; i < n; i++) { this.reset(); const t = (i + R()) / n * 6.283, v = speed * (0.6 + R() * 0.6); q.x = p.x + Math.cos(t) * 0.15; q.y = p.y + 0.12; q.z = p.z + Math.sin(t) * 0.15; q.vx = Math.cos(t) * v; q.vy = 0.3 + R() * 0.5; q.vz = Math.sin(t) * v; q.drag = 3.2; q.life = 0.5 + R() * 0.5 + size * 0.4; q.size = size * 0.4; q.grow = size * (1.3 + R() * 0.8); q.floor = p.y; this.tint(this.dust, a); this.bits.emit(); } }
  private sparks(x: number, y: number, z: number, n: number, speed: number, c: RGB, life: number) { const q = this.bits.p, R = this.bits.rand; for (let i = 0; i < n; i++) { this.reset(); const t = R() * 6.283, h = R() * 1.7 - 0.6, w = Math.sqrt(Math.max(0, 1 - h * h * 0.8)), v = speed * (0.35 + R() * 0.9); q.kind = KIND.spark; q.x = x; q.y = y; q.z = z; q.vx = Math.cos(t) * w * v; q.vy = h * v; q.vz = Math.sin(t) * w * v; q.gravity = -13; q.drag = 1.6; q.life = life * (0.5 + R() * 0.8); q.size = 0.045; q.grow = 0.012; q.stretch = 0.05; this.tint(c, 1.7); this.bits.emit(); } }
  private chips(p: V3, n: number, speed: number) { const q = this.bits.p, R = this.bits.rand; for (let i = 0; i < n; i++) { this.reset(); const t = R() * 6.283, v = speed * (0.3 + R() * 0.7); q.kind = KIND.chip; q.x = p.x + Math.cos(t) * 0.3; q.y = p.y + 0.1; q.z = p.z + Math.sin(t) * 0.3; q.vx = Math.cos(t) * v * 0.6; q.vy = v; q.vz = Math.sin(t) * v * 0.6; q.gravity = -20; q.life = 1.1; q.size = q.grow = 0.05 + R() * R() * 0.2; q.floor = p.y; this.tint([this.dust[0] * 0.5, this.dust[1] * 0.5, this.dust[2] * 0.5], 1); this.bits.emit(); } }
  /** Embers that lift away and take their time. */
  private motes(p: V3, n: number, c: RGB, life: number) { const q = this.bits.p, R = this.bits.rand; for (let i = 0; i < n; i++) { this.reset(); const t = R() * 6.283, w = 0.2 + R() * 1.1; q.kind = KIND.spark; q.x = p.x + Math.cos(t) * w; q.y = p.y + R() * 1.2; q.z = p.z + Math.sin(t) * w; q.vx = -Math.sin(t) * 0.6; q.vy = 0.7 + R() * 1.6; q.vz = Math.cos(t) * 0.6; q.gravity = 0.4; q.drag = 0.5; q.life = life * (0.5 + R() * 0.6); q.size = 0.04; q.grow = 0.015; q.stretch = 0.04; q.delay = R() * 0.3; this.tint(c, 1.5); this.bits.emit(); } }
  /** A round body of smoke that swells and climbs. */
  private burst(p: V3, h: number, n: number, c: RGB, speed: number, size: number, life: number) { const q = this.bits.p, R = this.bits.rand; for (let i = 0; i < n; i++) { this.reset(); const t = R() * 6.283, v = speed * (0.3 + R() * 0.8); q.x = p.x + Math.cos(t) * 0.2; q.y = p.y + h * (0.4 + R() * 1.2); q.z = p.z + Math.sin(t) * 0.2; q.vx = Math.cos(t) * v; q.vy = 0.4 + R() * speed * 0.6; q.vz = Math.sin(t) * v; q.gravity = 0.5; q.drag = 2.6; q.life = life * (0.5 + R() * 0.6); q.size = size * 0.45; q.grow = size * (1.1 + R() * 0.9); q.floor = p.y; this.tint(c, 0.85); this.bits.emit(); } }
  /** Smoke torn out along the cut. */
  private jet(x: number, y: number, z: number, dx: number, dz: number, n: number, speed: number) { const q = this.bits.p, R = this.bits.rand; for (let i = 0; i < n; i++) { this.reset(); const v = speed * (0.4 + R() * 0.8), s = (R() - 0.5) * 1.5; q.x = x; q.y = y + (R() - 0.5) * 0.4; q.z = z; q.vx = (dx - dz * s) * v; q.vy = (R() - 0.3) * v * 0.5; q.vz = (dz + dx * s) * v; q.gravity = -1; q.drag = 3; q.life = 0.35 + R() * 0.5; q.size = 0.18; q.grow = 0.5 + R() * 0.5; this.tint(INK, 0.9); this.bits.emit(); } }
  private grit(x: number, y: number, z: number) { const q = this.bits.p, R = this.bits.rand; for (let i = 0; i < 5; i++) { this.reset(); q.kind = i ? KIND.chip : KIND.smoke; q.x = x + (R() - 0.5) * 0.4; q.y = y; q.z = z + (R() - 0.5) * 0.4; q.vx = (R() - 0.5) * 0.8; q.vz = (R() - 0.5) * 0.8; q.vy = R() * 0.6; q.gravity = i ? -14 : -1; q.life = 0.7; q.size = i ? 0.04 : 0.15; q.grow = i ? 0.04 : 0.5; this.tint(this.dust, i ? 1 : 0.3); this.bits.emit(); } }
}
