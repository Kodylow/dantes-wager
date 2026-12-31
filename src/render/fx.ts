import { Color, type Mesh, type Scene, type WebGPURenderer } from 'three/webgpu';
import { Irons } from './fx/irons.ts';
import { Leaves } from './fx/leaves.ts';
import type { HazardState, Sim } from '../sim/sim.ts';
import type { SimEvent, V3 } from '../sim/types.ts';
import { exposed, fwd } from '../sim/math.ts';
import { Arrows } from './fx/arrows.ts';
import { Env } from './fx/env.ts';
import { KIND, Particles } from './fx/particles.ts';
import { Hands } from './fx/hands.ts';
import { Leaps } from './fx/leaps.ts';
import { Rings } from './fx/rings.ts';
import { SHOW } from './fight/execution.ts';
import { Sense } from './fx/sense.ts';
import { Weather } from './fx/weather.ts';
import { Fight } from './fight/index.ts';
import { Hornets } from './fight/hornets.ts';
import type { Matter } from './fight/hand.ts';
import type { Knock } from './horde/limp.ts';
import { Sky } from './sky.ts';
import { Elements } from './elements/index.ts';
import { field } from './elements/field.ts';
import { Flames } from './cine/flames.ts';
import type { Burst } from './cine/beats.ts';

type RGB = readonly [number, number, number];
const GOLD: RGB = [1, 0.66, 0.26], WHITE: RGB = [1, 0.92, 0.78], GRACE: RGB = [1, 0.8, 0.5], INK: RGB = [0.016, 0.012, 0.015], FROST: RGB = [0.62, 0.86, 1], MIRE: RGB = [0.035, 0.026, 0.017];
/** Sky, weather, telegraph rings and bursts; what blades do is in `fight/`. Reads sim state and events; never writes.
 *  At most 20 draws, all pooled and placed on the GPU. */
export class Fx {
  sky: Sky; private env: Env; private bits: Particles; private rings: Rings; private arrows: Arrows; private sense: Sense; private leaps: Leaps; private hands: Hands; private weather: Weather; private fight: Fight; private warm = 3; private leaves = new Leaves(); private irons: Irons; private hard = 0;
  private hornets: Hornets | null = null; private sim: Sim; private scene: Scene; private meshes: Mesh[]; private fire: RGB; private dust: RGB; private owed = 0; private smoulder: number[];
  /** Fire, snow, water and earth that behave. Needs the renderer, because it paints its own state between frames. */
  elements: Elements | null = null;
  /** The great fires of a cutscene. */ readonly stage = new Flames();
  constructor(scene: Scene, sim: Sim, r?: WebGPURenderer) {
    this.scene = scene; this.sim = sim; const env = this.env = new Env(sim.level.mood), m = sim.level.mood, a = new Color(m.accent), d = new Color(m.ambient).lerp(new Color(m.key), 0.25);
    this.fire = [a.r * 2.2, a.g * 2.2, a.b * 2.2]; this.dust = [d.r * 1.1 + 0.02, d.g * 1.1 + 0.02, d.b * 1.1 + 0.02]; this.smoulder = sim.hazards.map(() => 0);
    this.sky = new Sky(scene, env, sim.level); this.weather = new Weather(env, sim); this.bits = new Particles(env); this.rings = new Rings(env); this.arrows = new Arrows(env); this.sense = new Sense(env, sim); this.leaps = new Leaps(env, sim); this.hands = new Hands(env, sim); this.irons = new Irons(sim); this.fight = new Fight(scene, env, sim, this.bits, this.dust);
    this.meshes = [...this.weather.meshes, this.bits.mesh, this.rings.marks, this.rings.columns, this.arrows.mesh, this.sense.walls, this.sense.foes, ...this.leaps.meshes, ...(this.hands.mesh ? [this.hands.mesh] : []), ...this.fight.meshes, this.leaves.mesh, ...this.irons.meshes]; if (sim.level.enemies.some(e => e.breed === 'stung')) { this.hornets = new Hornets(sim); this.meshes.push(this.hornets.mesh); } scene.add(...this.meshes); if (r) { const el = this.elements = new Elements(scene, sim, r); SHOW.ice = p => el.shatter(p, 0.6); }
  }

  /** Reduced motion, from the game's own switch. */
  set still(v: boolean) { this.fight.still = v; }
  /** The elements thread's own drawing of what he holds in his hand, in place of the simple one in `fight/hand.ts`. */
  set matter(m: Matter) { this.fight.matter = m; }

  /** Whether a dead man's own body is to be put away. */
  buried(id: string) { return this.fight.buried(id); }

  event(e: SimEvent) {
    const p = e.p, P = this.sim.player; this.fight.event(e); this.elements?.event(e, this.sim);
    switch (e.t) {
      case 'step': this.puffs(p, 2, 0.5, 0.3, 0.22); break;
      case 'jump': case 'leap': this.puffs(p, 5, 1.2, 0.45, 0.32); break;
      case 'land': { const k = Math.min(1, e.speed / 18); this.puffs(p, 6 + Math.round(k * 14), 1.4 + k * 4, 0.45 + k * 0.6, 0.35 + k * 0.25); if (k > 0.55 && !field.kick) this.chips(p, 8, 3); break; }
      case 'vault': case 'mantle': this.puffs(p, 3, 0.8, 0.35, 0.25); break;
      case 'grab': { const f = fwd(P.yaw); this.grit(p.x + f.x * 0.45, p.y + 1.6, p.z + f.z * 0.45); break; }
      case 'ring': { const r = P.air.swing; if (r) this.sparks(r.p.x, r.p.y, r.p.z, 26, 5, this.fire, 0.5); break; }
      case 'dive': this.puffs(p, 8, 2, 0.6, 0.35); break;
      case 'splash': { const l = this.heap(p); if (!l || l === 'water') this.splash(p); else { const f = fwd(P.yaw); this.leaves.crash(l, p, { x: f.x * 1.6, z: f.z * 1.6 }, this.hard); this.puffs({ x: p.x, y: p.y + 0.4, z: p.z }, 12, 3.4, 1.3, 0.3); } break; }
      case 'emerge': { const l = this.heap(p); if (l) this.leaves.rise(l, p, fwd(P.yaw)); break; }
      case 'plunge': if (this.sim.level.horde?.liquid !== 'blood') /* there the many do it themselves: horde/gore.ts */ this.splash({ x: p.x, y: this.sim.level.horde?.water ?? 0, z: p.z }); break;
      case 'death': this.burst(p, 0.9, 22, INK, 2.4, 1.1, 1.8); this.motes(p, 26, this.fire, 1.6); break;
      case 'respawn': this.motes(p, 24, GRACE, 1.4); break;
      case 'wrath': this.flare(p.x, p.y + 1.1, p.z, KIND.flare, 2.6, 0.22, this.fire, 1.2); this.sparks(p.x, p.y + 1, p.z, 46, 8, this.fire, 0.8); this.kindle(p, 26); this.puffs(p, 14, 5, 0.9, 0.4); break;
      case 'checkpoint': if (/\.(orb|plate)$/.test(this.sim.player.on?.id ?? '') || this.sim.chases.some(c => c.on) || this.sim.perils.now) break; /* ground that rolls away under him keeps no ring; and no quiet light while something is at his heels */ this.rings.grace(this.sim.checkpoint); this.motes(p, 40, GRACE, 2.6); break;
      case 'alert': this.flare(p.x, p.y + 2.15, p.z, KIND.flare, 0.9, 0.4, this.fire, 1.1); break;
      case 'strike': if (e.what === 'weight') { this.puffs(p, 26, e.r * 2.4, 1.5, 0.6); this.chips(p, 22, 6); } else if (e.what === 'shaft') { this.puffs(p, 5, e.r * 1.3, 0.5, 0.35); this.chips(p, 5, 3); } else this.erupt(p, e.r); break;
      case 'shoot': this.flare(p.x, p.y, p.z, KIND.flare, 1, 0.18, this.fire, 1.2); break;
      case 'burn': this.sparks(p.x, p.y + 0.5, p.z, 8, 3, this.fire, 0.5); this.burst(p, 0.5, 3, INK, 0.8, 0.5, 0.8); break;
      case 'knock': this.puffs(p, 12, 4, 0.7, 0.45); this.chips(p, 8, 4); break;
      case 'crumble': this.crumble(e.id, p, e.gone); break;
      // Dust that had her shape: it goes up as a column and hangs a moment.
      case 'mad': if (e.as === 'burst' || e.as === 'change' || e.as === 'stand') { this.pillar(p, e.as === 'stand' ? 10 : 26, e.as === 'burst' ? 1.6 : 0.7); if (e.as !== 'stand') this.motes(p, 12, GRACE, 0.9); } else if (e.as === 'through') this.pillar(p, 8, 2.2); break;
      case 'tomb': this.grave(e.as, p); break;
      case 'ram': this.frozen(e.as, p); break;
      case 'purse': if (e.as === 'burst' || e.as === 'home') { this.sparks(p.x, p.y + 0.15, p.z, e.as === 'home' ? 70 : 34, e.as === 'home' ? 8 : 5, GOLD, 0.8); this.puffs(p, 8, 2.4, 0.5, 0.4); } else if (e.as === 'back') this.sparks(p.x, p.y, p.z, 24, 7, GOLD, 0.6); break;
      case 'cur': if (e.as !== 'howl') this.mired(p, e.as); break;
      case 'sullen': if (e.as === 'stir') this.mired(p, 'stir'); else if (e.as === 'haul') this.mired(p, 'rise'); else if (e.as !== 'seize') this.mired(p, 'dive'); break;
      case 'locked': if (e.as === 'chatter') this.chips(p, 5, 1.4); else if (e.as === 'out') { this.chips(p, 60, 8); this.sparks(p.x, p.y + 0.3, p.z, 40, 7, FROST, 0.8); this.puffs(p, 14, 2.4, 1.1, 0.8); } else this.chips(p, e.as === 'trod' ? 26 : 12, e.as === 'trod' ? 4.5 : 2.4); break;
      case 'thief': { const q = { ...p, y: p.y + 0.9 }; if (e.as === 'bite' || e.as === 'smoke') { this.puffs(q, 26, 1.1, 1.3, 0.75); this.puffs(p, 14, 1.8, 0.9, 0.6); } else if (e.as === 'rise') { this.puffs(q, 20, 2.6, 1.2, 0.6); this.sparks(p.x, p.y + 1, p.z, 24, 4, GOLD, 0.5); } else if (e.as === 'fall' || e.as === 'keep') this.puffs(q, 18, 2, 1, 0.6); break; }
      case 'ruled': if (e.as === 'climb' || e.as === 'loose') this.chips({ ...p, y: p.y + 0.5 }, 10, 2.6); else if (e.as === 'land') { this.chips(p, 34, 6); this.puffs(p, 16, 4, 0.8, 0.6); } else if (e.as === 'shaken') this.chips({ ...p, y: p.y + 1 }, 24, 4.5); else if (e.as === 'free') { this.sparks(p.x, p.y + 0.5, p.z, 40, 7, FROST, 0.8); this.puffs(p, 14, 2.2, 1.2, 1); } else this.puffs(p, e.as === 'limp' ? 8 : 5, 1.6, 0.6, 0.4); break;
      case 'swarm': this.puffs(p, e.as === 'loose' ? 5 : 2, 1.2, 0.3, 0.25); break;
      case 'roll': this.weight(e.as, p, e.speed); break;
    }
  }

  /** A thing of wood, clay or stone has burst: its dust, and splinters too small to be worked out. */
  smash(b: { x: number; y: number; z: number; kind: string; speed: number }) { const k = Math.min(1, b.speed / 12), stone = b.kind === 'slab' || b.kind === 'urn' || b.kind === 'pier'; this.puffs(b, Math.round((stone ? 16 : 9) * (0.5 + k)), 2 + 3 * k, stone ? 1.5 : 1, stone ? 0.6 : 0.42); if (stone) this.chips(b, 14, 3 + 4 * k); }

  /** The dead who burn. */ alight(at: readonly (V3 & { k: number })[]) { if (this.elements) this.elements.burnt = at; }
  /** The dead and the wreckage: how they struck the floor and where they slid. */
  fell(knocks: readonly Knock[], drags: readonly (V3 & { dx: number; dz: number })[]) { this.fight.fell(knocks, drags); this.elements?.fell(knocks); }
  /** Where steel met stone in this frame. */ get rang() { return this.fight.touch.rang; }

  update(sim: Sim, dt: number, real = dt) {
    const E = this.env, P = sim.player; dt = Math.min(dt, 0.1); E.clock.value += dt; E.sim.value = sim.time; E.beat.value = sim.clock; E.eye.value.set(P.p.x, P.p.y + 1, P.p.z);
    if (!sim.cutscene && sim.time > 0) {
      this.trail(sim, dt); if (P.state === 'dive' && P.move) this.hard = Math.min(45, 2 * Math.abs(P.move.from.y - P.move.to.y) / P.move.dur); else if (P.tumble > 0) { const l = this.heap(P.p, 5); if (l) this.leaves.drag(l, P.p, P.vel, dt, Math.min(1, P.tumble * 2)); }
      for (let i = 0; i < sim.hazards.length; i++) this.burning(sim.hazards[i], i, dt);
    }
    this.weather.update(sim, dt); this.rings.update(sim, this.warm > 0); this.arrows.update(sim); this.sense.update(sim, sim.sensing, dt); this.leaps.update(sim, dt); this.hands.update(sim); this.fight.update(sim, dt, real); this.hornets?.update(dt); this.leaves.update(dt, this.warm > 0); this.irons.update(sim, dt); this.bits.flush(); this.stage.update(dt); if (this.elements) { this.elements.guests = this.stage.hearths; this.elements.lamps = this.stage.lamps; } this.elements?.update(sim, dt);
    // Drawn once while empty, so that the first splash or arrow does not stop the game to build a shader.
    if (SHOW.on) this.rings.marks.visible = this.rings.columns.visible = false; if (this.warm > 0) { this.warm--; this.bits.mesh.visible = this.rings.marks.visible = this.rings.columns.visible = this.arrows.mesh.visible = true; }
  }
  dispose() { this.leaps.dispose(); this.leaves.dispose(); this.elements?.dispose(); this.sky.dispose(); this.fight.dispose(this.scene); for (const m of this.meshes) { this.scene.remove(m); m.geometry.dispose(); for (const q of Array.isArray(m.material) ? m.material : [m.material]) q.dispose(); } }

  /** What a beat of a cutscene throws into the air, at the size of giants. */
  burstOn(b: Burst) {
    const q = this.bits.p, R = this.bits.rand, z = b.size, n = b.n ?? { dust: 26, smoke: 18, sparks: 90, flash: 1, spray: 60, embers: 120 }[b.what], wide = b.wide ?? z * 0.4, deep = b.deep ?? wide, v = Math.sqrt(z) * 2.2, own = b.tint === undefined ? null : new Color(b.tint), of: RGB = own ? [own.r, own.g, own.b] : [this.dust[0] * 0.5, this.dust[1] * 0.46, this.dust[2] * 0.42];
    if (b.what === 'flash') { this.flare(b.p.x, b.p.y, b.p.z, KIND.flare, z, 0.3, WHITE, 1.4); return; }
    for (let i = 0; i < n; i++) {
      this.reset(); const a = (i + R()) / n * 6.283, c = Math.cos(a), s = Math.sin(a), o = 0.4 + R() * 0.8; q.x = b.p.x + (R() - 0.5) * wide; q.y = b.p.y + R() * z * 0.08; q.z = b.p.z + (R() - 0.5) * deep;
      if (b.what === 'dust' || b.what === 'smoke') { const dark = b.what === 'smoke'; q.vx = c * v * o * (b.up ? 0.35 : 1.4); q.vz = s * v * o * (b.up ? 0.35 : 1.4); q.vy = b.up ? v * (0.7 + R() * 1.6) : v * (0.1 + R() * 0.35); q.drag = b.up ? 1.1 : 1.8; q.gravity = dark ? 0.5 : -0.3; q.life = 1.8 + R() * 2.4; q.size = z * (0.1 + R() * 0.08); q.grow = z * (0.35 + R() * 0.35); q.stretch = 0.75; q.floor = b.up ? -1e4 : b.p.y; this.tint(dark ? INK : of, dark ? 0.5 : 0.36); }
      else if (b.what === 'spray') { /* Mostly gobbets that fly and fall; every fifth is the wet haze round them. */ const haze = i % 5 === 0; q.kind = haze ? KIND.smoke : KIND.chip; q.vx = c * v * o * 0.8; q.vz = s * v * o * 0.8; q.vy = v * (haze ? 0.4 + R() * 0.7 : 0.8 + R() * 1.4); q.gravity = haze ? -3 : -14; q.drag = haze ? 1.6 : 0.3; q.life = haze ? 0.7 + R() * 0.5 : 1.3 + R() * 0.7; q.size = haze ? z * 0.08 : 0.03 + R() * R() * 0.035 * z; q.grow = haze ? z * (0.25 + R() * 0.2) : q.size; q.stretch = haze ? 0.8 : 0; q.floor = b.p.y - 6; this.tint(of, haze ? 0.22 : 1); }
      else { const slow = b.what === 'embers'; q.kind = KIND.spark; q.vx = c * v * o * (slow ? 0.4 : 1.1); q.vz = s * v * o * (slow ? 0.4 : 1.1); q.vy = v * (slow ? 0.4 + R() : 0.6 + R() * 1.8); q.gravity = slow ? 0.35 : -7; q.drag = slow ? 0.6 : 0.8; q.life = slow ? 2 + R() * 3 : 0.8 + R() * 1.3; q.size = 0.02 + 0.008 * Math.sqrt(z); q.grow = 0.01; q.stretch = 0.03; q.delay = slow ? R() * 0.8 : 0; this.tint(own ? [own.r * 2, own.g * 2, own.b * 2] : this.fire, 1.5); }
      this.bits.emit();
    }
  }

  // --- continuous: dive streamers and the state of Dante's anger ---
  private trail(sim: Sim, dt: number) { if (field.kick) return; /* Not in the wood, which is lit and weathered as a real place is. */
    const P = sim.player, q = this.bits.p, r = this.bits.rand, falling = P.state === 'air' && P.vel.y < -11, band = sim.level.ire && P.state !== 'dead' ? sim.band : 'calm';
    this.owed = Math.min(12, this.owed + dt * (P.state === 'dive' && P.move ? 95 : falling ? 45 : band === 'wrath' ? 85 : band === 'righteous' ? 7 : band === 'sullen' ? 9 : 0));
    for (; this.owed >= 1; this.owed--) {
      this.reset(); const a = r() * 6.283, c = Math.cos(a), s = Math.sin(a);
      if (P.state === 'dive' && P.move || falling) { const m = P.state === 'dive' && P.move ? P.move : null, k = m ? 1 / m.dur : 0, vx = m ? (m.to.x - m.from.x) * k : P.vel.x, vz = m ? (m.to.z - m.from.z) * k : P.vel.z, vy = m ? (m.to.y - m.from.y) * k * 2 * Math.min(1, P.t * k) : P.vel.y; q.kind = KIND.spark; q.x = P.p.x + c * (0.35 + r() * 0.5) + vx * 0.12; q.y = P.p.y + 0.9 + r() * 0.8 + vy * 0.1; q.z = P.p.z + s * (0.35 + r() * 0.5) + vz * 0.12; q.vx = vx * 0.3; q.vy = vy * 0.3 - 0.5; q.vz = vz * 0.3; q.size = 0.05; q.grow = 0.02; q.stretch = 0.3; q.life = 0.5; this.tint([0.75, 0.82, 0.95], 0.45); }
      else if (band === 'wrath') { // It burns off his shoulders and back and streams away behind him as he moves; embers do most of the work.
        const hot = r() < 0.72, w = 0.16 + r() * 0.16, h = hot ? r() * 1.6 : 0.55 + r() * 0.85; q.kind = hot ? KIND.spark : KIND.flame; q.x = P.p.x + c * w; q.y = P.p.y + h; q.z = P.p.z + s * w; q.vx = c * 0.4 + P.vel.x * 0.35; q.vy = 1.4 + r() * (hot ? 2.6 : 1); q.vz = s * 0.4 + P.vel.z * 0.35; q.drag = 1.6; q.life = hot ? 0.4 + r() * 0.7 : 0.26 + r() * 0.26;
        q.size = hot ? 0.03 : 0.1; q.grow = hot ? 0.012 : 0.2 + r() * 0.16; q.stretch = 0.05; this.tint(this.fire, hot ? 1.6 : 0.8);
      }
      else if (band === 'righteous') { q.kind = KIND.spark; q.x = P.p.x + c * 0.45; q.y = P.p.y + r() * 0.8; q.z = P.p.z + s * 0.45; q.vx = -s * 0.7; q.vy = 0.9 + r() * 1.1; q.vz = c * 0.7; q.drag = 0.6; q.life = 0.8 + r() * 0.6; q.size = 0.014; q.grow = 0.006; q.stretch = 0.03; this.tint(GRACE, 0.6); }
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
  /** Pale dust the height of a woman. */
  private pillar(p: V3, n: number, speed: number) {
    const q = this.bits.p, R = this.bits.rand;
    for (let i = 0; i < n; i++) { this.reset(); const t = R() * 6.283, w = 0.1 + R() * 0.2, v = speed * (0.3 + R() * 0.8); q.x = p.x + Math.cos(t) * w; q.y = p.y + 0.1 + i / n * 1.7; q.z = p.z + Math.sin(t) * w; q.vx = Math.cos(t) * v; q.vz = Math.sin(t) * v; q.vy = 0.15 + R() * 0.5; q.drag = 2.4; q.life = 0.8 + R(); q.size = 0.42; q.grow = 1.1; q.floor = p.y; this.tint(this.dust, 0.13); this.bits.emit(); }
  }
  /** What the fire of an open tomb does as its man goes into it and comes out of it. */
  /** A ton of stone: what it does to the ground, to steel and to another like it. `p`: its middle. */
  private weight(as: string, p: V3, v: number) {
    const low = { ...p, y: p.y - 0.75 };
    if (as === 'stone') { this.sparks(p.x, p.y + 0.3, p.z, 26, 6, GOLD, 0.7); this.chips(p, 6, 3); }
    else if (as === 'jolt' || as === 'back') { this.sparks(p.x, p.y + 0.2, p.z, 60, 9, GOLD, 0.9); this.chips(p, 16, 5); this.puffs(low, as === 'back' ? 18 : 8, 3.4, 0.9, 0.5); }
    else if (as === 'clash') { this.sparks(p.x, p.y + 0.2, p.z, 130, 13, GOLD, 1.2); this.chips(p, 40, 8); this.puffs(low, 30, 5.5, 1.2, 0.6); this.flare(p.x, p.y + 0.3, p.z, KIND.flare, 3.2, 0.2, GOLD, 1.4); }
    else if (as === 'wall' || as === 'fall') { this.puffs(low, 22, 1.5 + v * 0.3, 1.1, 0.6); this.chips(p, 14, 4); }
    else if (as === 'shove' || as === 'grab') this.puffs(low, as === 'shove' ? 14 : 5, 2.4, 0.8, 0.5); else if (as === 'over') this.puffs({ ...p, y: p.y + 0.7 }, 5, 1.4, 0.4, 0.4); else if (as === 'crush') this.puffs(low, 12, 3, 0.8, 0.5);
  }
  /** Mire: it blinks over one who is under it, and is thrown up in ropes where he comes out. `p`: its face. */
  private mired(p: V3, as: 'stir' | 'rise' | 'dive') {
    const q = this.bits.p, R = this.bits.rand, n = as === 'stir' ? 7 : as === 'rise' ? 46 : 26, v = as === 'stir' ? 0.9 : as === 'rise' ? 4.6 : 3;
    for (let i = 0; i < n; i++) { this.reset(); const t = R() * 6.283, w = Math.sqrt(R()) * (as === 'stir' ? 0.45 : 0.6), k = 0.35 + R() * 0.75; q.kind = KIND.chip; q.x = p.x + Math.cos(t) * w; q.y = p.y + 0.04; q.z = p.z + Math.sin(t) * w; q.vx = Math.cos(t) * v * 0.42 * k; q.vz = Math.sin(t) * v * 0.42 * k; q.vy = v * k; q.gravity = -12; q.drag = 0.3; q.life = as === 'stir' ? 0.4 : 0.95; q.size = q.grow = 0.03 + R() * (as === 'stir' ? 0.04 : 0.075); q.floor = p.y; this.tint(MIRE, 1); this.bits.emit(); }
    if (as !== 'stir') for (let i = 0; i < 12; i++) { this.reset(); const t = i / 12 * 6.283; q.x = p.x + Math.cos(t) * 0.4; q.y = p.y + 0.1; q.z = p.z + Math.sin(t) * 0.4; q.vx = Math.cos(t) * 1.3; q.vz = Math.sin(t) * 1.3; q.vy = v * 0.5 * (0.5 + R()); q.gravity = -8; q.drag = 1.4; q.life = 0.6; q.size = 0.22; q.grow = 0.5; q.floor = p.y; this.tint(MIRE, 0.7); this.bits.emit(); }
  }
  /** Ice that is struck, that cracks between them, and that goes. */
  private frozen(as: string, p: V3) {
    if (as === 'ice') { this.sparks(p.x, p.y, p.z, 12, 5, FROST, 0.5); this.chips(p, 7, 3.4); } else if (as === 'crack') { this.sparks(p.x, p.y, p.z, 30, 7, FROST, 0.8); this.chips(p, 22, 5.5); this.puffs(p, 8, 2.6, 0.5, 0.5); }
    else if (as === 'part') { this.sparks(p.x, p.y, p.z, 90, 11, FROST, 1.1); this.chips(p, 60, 8.5); this.puffs(p, 26, 4.5, 1, 0.8); SHOW.ice?.(p); } else if (as === 'butt') { this.sparks(p.x, p.y + 0.35, p.z, 16, 4, FROST, 0.5); this.chips({ ...p, y: p.y + 0.35 }, 6, 2.6); }
    else if (as === 'melt') this.puffs(p, 24, 1.8, 1.2, 1.4); else if (as === 'ram') this.puffs({ ...p, y: p.y - 1.2 }, 14, 3, 0.8, 0.6);
  }
  private grave(as: string, p: V3) {
    if (as === 'ash') { this.motes(p, 40, this.fire, 1.8); this.kindle(p, 12); } else if (as === 'stir') { this.sparks(p.x, p.y + 1.2, p.z, 30, 5, this.fire, 1); this.burst(p, 1.4, 8, INK, 1.4, 0.8, 1.5); }
    else if (as === 'climb' || as === 'beaten') { this.kindle({ ...p, y: p.y + 0.9 }, 26); this.sparks(p.x, p.y + 1.3, p.z, 44, 7, this.fire, 1.1); }
    else if (as === 'shut' || as === 'crush') { this.puffs({ ...p, y: p.y + 0.9 }, 26, 6, 1.1, 0.5); this.chips({ ...p, y: p.y + 1 }, 20, 5); this.sparks(p.x, p.y + 1.1, p.z, 60, 8, this.fire, 0.8); }
    else if (as === 'blast') { this.kindle({ ...p, y: p.y + 0.8 }, 40); this.sparks(p.x, p.y + 1.2, p.z, 80, 12, this.fire, 1.2); this.flare(p.x, p.y + 1.4, p.z, KIND.flare, 4, 0.25, this.fire, 1.6); }
    else if (as === 'push' || as === 'shove') this.puffs({ ...p, y: p.y + 1 }, 10, 2.2, 0.6, 0.4); else if (as === 'foreseen') this.pillar(p, 6, 1.4);
  }
  /** A false ledge sheds grit when it takes weight, then goes all at once. */
  private crumble(id: string, p: V3, gone: boolean) {
    if (!gone) { this.puffs(p, 8, 1.4, 0.5, 0.4); this.chips(p, 10, 2); return; }
    const s = this.sim.world.solid(id), hx = s ? s.h.x : 1, hz = s ? s.h.z : 1, q = this.bits.p, R = this.bits.rand;
    for (let i = 0; i < 44; i++) { this.reset(); const dust = i % 3 === 0; q.kind = dust ? KIND.smoke : KIND.chip; q.x = p.x + (R() * 2 - 1) * hx; q.y = p.y + (R() - 0.5) * 0.6; q.z = p.z + (R() * 2 - 1) * hz; q.vx = (R() - 0.5) * 1.5; q.vz = (R() - 0.5) * 1.5; q.vy = dust ? 0.2 : -R() * 2; q.gravity = dust ? -1.5 : -20; q.drag = dust ? 1.5 : 0.05; q.life = dust ? 1.6 : 1.4; q.size = dust ? 0.6 : 0.1 + R() * R() * 0.45; q.grow = dust ? 2.2 : q.size; if (dust) this.tint(this.dust, 0.5); else this.tint([this.dust[0] * 0.5, this.dust[1] * 0.5, this.dust[2] * 0.5], 1); this.bits.emit(); }
  }

  // --- the sky's blows and the sea's ---
  private erupt(p: V3, r: number) {
    this.rings.blast(this.sim, p, r); this.flare(p.x, p.y + 0.8, p.z, KIND.flare, r * 3.4, 0.28, WHITE, 1.8); this.chips(p, 26, 9); const q = this.bits.p, R = this.bits.rand;
    for (let i = 0; i < 44; i++) { this.reset(); const a = R() * 6.283, w = Math.sqrt(R()) * r * 0.7; q.kind = KIND.spark; q.x = p.x + Math.cos(a) * w; q.y = p.y + 0.1; q.z = p.z + Math.sin(a) * w; q.vx = Math.cos(a) * 3; q.vy = 6 + R() * 12; q.vz = Math.sin(a) * 3; q.gravity = -16; q.drag = 0.9; q.life = 0.5 + R() * 0.8; q.size = 0.07; q.grow = 0.02; q.stretch = 0.07; this.tint(this.fire, 1.8); this.bits.emit(); }
    for (let i = 0; i < 26; i++) { this.reset(); const a = i / 26 * 6.283 + R() * 0.2, v = r * (2.6 + R() * 1.6); q.x = p.x + Math.cos(a) * r * 0.3; q.y = p.y + 0.35; q.z = p.z + Math.sin(a) * r * 0.3; q.vx = Math.cos(a) * v; q.vy = 1 + R() * 2; q.vz = Math.sin(a) * v; q.drag = 3; q.life = 0.9 + R() * 0.9; q.size = 0.6; q.grow = 2 + R() * 1.4; q.floor = p.y; this.tint(i % 3 ? INK : this.dust, 0.75); this.bits.emit(); }
  }
  /** What he has come down in here. */ private heap(p: V3, r = 2.5) { for (const l of this.sim.level.leaps) if (Math.hypot(l.to.x - p.x, l.to.z - p.z) < r && Math.abs(l.to.y - p.y) < 2) return l.into ?? 'leaves'; return null; }
  private splash(p: V3) { /* What catches him in the wood is a drift of leaves, and no water: `fight/` throws them up. */ if (field.kick) return;
    const q = this.bits.p, R = this.bits.rand; this.puffs(p, 24, 6.5, 1.7, 0.6); this.chips(p, 18, 6);
    for (let i = 0; i < 26; i++) { this.reset(); const a = i / 26 * 6.283; q.x = p.x + Math.cos(a) * 0.5; q.y = p.y + 0.2; q.z = p.z + Math.sin(a) * 0.5; q.vx = Math.cos(a) * (1.6 + R()); q.vy = 4.5 + R() * 4; q.vz = Math.sin(a) * (1.6 + R()); q.gravity = -11; q.drag = 1; q.life = 0.9 + R() * 0.5; q.size = 0.3; q.grow = 0.95; q.floor = p.y; this.tint(this.dust, 0.65); this.bits.emit(); }
  }

  // --- vocabulary: every burst above is spelled with these ---
  private reset() { const q = this.bits.p; q.kind = KIND.smoke; q.vx = q.vy = q.vz = 0; q.floor = -1e4; q.gravity = 0; q.drag = 0.01; q.stretch = 0; q.delay = 0; }
  private tint(c: RGB, a: number) { const q = this.bits.p; q.r = c[0]; q.g = c[1]; q.b = c[2]; q.a = a; }
  private flare(x: number, y: number, z: number, kind: number, size: number, life: number, c: RGB, a: number) { this.reset(); const q = this.bits.p; q.kind = kind; q.x = x; q.y = y; q.z = z; q.life = life; q.size = size * (kind === KIND.ring ? 0.15 : 0.6); q.grow = size; this.tint(c, a); this.bits.emit(); }
  /** Dust thrown outward along the ground: low, dark and soon gone. */
  private puffs(p: V3, n: number, speed: number, size: number, a: number) { /* Damp ground gives no dust: leaves and earth fly, and a breath of mist is stirred. */ if (field.kick) { if (n > 5) field.kick(p, 1 + speed * 0.75, Math.min(1, n / 22)); n = Math.ceil(n * 0.35); size *= 1.5; a *= 0.16; speed *= 0.6; } else if (this.sim.level.id === 'wood') { n = Math.ceil(n * 0.4); size *= 1.4; a *= 0.2; speed *= 0.7; } /* no white smoke off wet leaves, there either */ const q = this.bits.p, R = this.bits.rand; for (let i = 0; i < n; i++) { this.reset(); const t = (i + R()) / n * 6.283, v = speed * (0.6 + R() * 0.6); q.x = p.x + Math.cos(t) * 0.15; q.y = p.y + 0.12; q.z = p.z + Math.sin(t) * 0.15; q.vx = Math.cos(t) * v; q.vy = 0.15 + R() * 0.3; q.vz = Math.sin(t) * v; q.gravity = -0.4; q.drag = 3.2; q.stretch = 0.9; q.life = Math.min(0.9, 0.35 + R() * 0.35 + size * 0.12); q.size = size * 0.4; q.grow = size * (1.3 + R() * 0.8); q.floor = p.y; this.tint([this.dust[0] * 0.5, this.dust[1] * 0.46, this.dust[2] * 0.4], a * 0.6); this.bits.emit(); } }
  private sparks(x: number, y: number, z: number, n: number, speed: number, c: RGB, life: number) { const q = this.bits.p, R = this.bits.rand; for (let i = 0; i < n; i++) { this.reset(); const t = R() * 6.283, h = R() * 1.7 - 0.6, w = Math.sqrt(Math.max(0, 1 - h * h * 0.8)), v = speed * (0.35 + R() * 0.9); q.kind = KIND.spark; q.x = x; q.y = y; q.z = z; q.vx = Math.cos(t) * w * v; q.vy = h * v; q.vz = Math.sin(t) * w * v; q.gravity = -13; q.drag = 1.6; q.life = life * (0.5 + R() * 0.8); q.size = 0.045; q.grow = 0.012; q.stretch = 0.05; this.tint(c, 1.7); this.bits.emit(); } }
  private chips(p: V3, n: number, speed: number) { const q = this.bits.p, R = this.bits.rand; for (let i = 0; i < n; i++) { this.reset(); const t = R() * 6.283, v = speed * (0.3 + R() * 0.7); q.kind = KIND.chip; q.x = p.x + Math.cos(t) * 0.3; q.y = p.y + 0.1; q.z = p.z + Math.sin(t) * 0.3; q.vx = Math.cos(t) * v * 0.6; q.vy = v; q.vz = Math.sin(t) * v * 0.6; q.gravity = -20; q.life = 1.1; q.size = q.grow = 0.05 + R() * R() * 0.2; q.floor = p.y; this.tint([this.dust[0] * 0.5, this.dust[1] * 0.5, this.dust[2] * 0.5], 1); this.bits.emit(); } }
  /** Flame thrown up in a low ring about his feet. */
  private kindle(p: V3, n: number) { const q = this.bits.p, R = this.bits.rand; for (let i = 0; i < n; i++) { this.reset(); const t = (i + R()) / n * 6.283, w = 0.35 + R() * 0.4, v = 2.4 + R() * 2; q.kind = KIND.flame; q.x = p.x + Math.cos(t) * w; q.y = p.y + 0.1 + R() * 0.3; q.z = p.z + Math.sin(t) * w; q.vx = Math.cos(t) * v; q.vy = 1 + R() * 2.2; q.vz = Math.sin(t) * v; q.drag = 4; q.life = 0.35 + R() * 0.35; q.size = 0.18; q.grow = 0.4 + R() * 0.35; this.tint(this.fire, 0.9); this.bits.emit(); } }
  /** Embers that lift away and take their time. */
  private motes(p: V3, n: number, c: RGB, life: number) { const q = this.bits.p, R = this.bits.rand; for (let i = 0; i < n; i++) { this.reset(); const t = R() * 6.283, w = 0.2 + R() * 1.1; q.kind = KIND.spark; q.x = p.x + Math.cos(t) * w; q.y = p.y + R() * 1.2; q.z = p.z + Math.sin(t) * w; q.vx = -Math.sin(t) * 0.6; q.vy = 0.7 + R() * 1.6; q.vz = Math.cos(t) * 0.6; q.gravity = 0.4; q.drag = 0.5; q.life = life * (0.5 + R() * 0.6); q.size = 0.04; q.grow = 0.015; q.stretch = 0.04; q.delay = R() * 0.3; this.tint(c, 1.5); this.bits.emit(); } }
  /** A round body of smoke that swells and climbs. */
  private burst(p: V3, h: number, n: number, c: RGB, speed: number, size: number, life: number) { const q = this.bits.p, R = this.bits.rand; for (let i = 0; i < n; i++) { this.reset(); const t = R() * 6.283, v = speed * (0.3 + R() * 0.8); q.x = p.x + Math.cos(t) * 0.2; q.y = p.y + h * (0.4 + R() * 1.2); q.z = p.z + Math.sin(t) * 0.2; q.vx = Math.cos(t) * v; q.vy = 0.4 + R() * speed * 0.6; q.vz = Math.sin(t) * v; q.gravity = 0.5; q.drag = 2.6; q.life = life * (0.5 + R() * 0.6); q.size = size * 0.45; q.grow = size * (1.1 + R() * 0.9); q.floor = p.y; this.tint(c, 0.85); this.bits.emit(); } }
  private grit(x: number, y: number, z: number) { const q = this.bits.p, R = this.bits.rand; for (let i = 0; i < 5; i++) { this.reset(); q.kind = i ? KIND.chip : KIND.smoke; q.x = x + (R() - 0.5) * 0.4; q.y = y; q.z = z + (R() - 0.5) * 0.4; q.vx = (R() - 0.5) * 0.8; q.vz = (R() - 0.5) * 0.8; q.vy = R() * 0.6; q.gravity = i ? -14 : -1; q.life = 0.7; q.size = i ? 0.04 : 0.15; q.grow = i ? 0.04 : 0.5; this.tint(this.dust, i ? 1 : 0.3); this.bits.emit(); } }
}
