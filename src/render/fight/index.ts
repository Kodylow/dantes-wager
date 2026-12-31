import { Color, PointLight, Vector3, type Mesh, type Object3D, type Scene } from 'three/webgpu';
import { actOf } from '../../sim/combat/fight.ts';
import { movesOf } from '../../sim/arsenal/keeper.ts';
import { lands, TAIL_END } from '../arsenal/led.ts';
import { FINISH, heroMove, type FinishId, type Hit, type HeroMoveId, type Way } from '../../sim/combat/moves.ts';
import type { Element } from '../../sim/combat/elements.ts';
import type { Enemy, Sim } from '../../sim/sim.ts';
import { T } from '../../sim/tuning.ts';
import { heroNow } from '../body/flow.ts';
import type { SimEvent, V3 } from '../../sim/types.ts';
import type { Env } from '../fx/env.ts';
import type { Particles } from '../fx/particles.ts';
import { STIR } from '../elements/stir.ts';
import { field } from '../elements/field.ts';
import { Bog } from './bog.ts';
import { Plume } from './plume.ts';
import { Vise } from './vise.ts';
import { Globe } from './globe.ts';
import { Coils } from './coils.ts';
import { Weight } from './weight.ts';
import { Shaft } from './shaft.ts';
import { Coin } from './coin.ts';
import { Airs } from './air.ts';
import { Solved } from './solved.ts';
import { Blades } from './blades.ts';
import { executionOf } from '../../sim/combat/executions.ts';
import { SHOW } from './execution.ts';
import { Carnage } from './carnage.ts';
import { Cores, EMBERS, SHAFT } from './cores.ts';
import { Holding, type Matter } from './hand.ts';
import { along, glint, PEAK, weight, type Edge } from './path.ts';
import type { Knock } from '../horde/limp.ts';
import { MARK, Scuffs } from './scuffs.ts';
import { Shock } from './shock.ts';
import { EMBER, HUE, MATTER, PALE, Spray, STEEL, type RGB } from './spray.ts';
import { Openings, Tells } from './tells.ts';
import { LAMP } from './lamp.ts';
import { meetLight } from '../elements/meet.ts';
import { Touch } from './touch.ts';
import { Tread, Turf } from './turf.ts';
import { Trails, type Paint } from './trails.ts';

/** The gilding, and the lead under it. */
const GILT: RGB = [1.1, 0.62, 0.16], DULL: RGB = [0.075, 0.078, 0.085];
const UP: V3 = { x: 0, y: 1, z: 0 }, HOT: RGB = [1, 0.72, 0.4], COLD: RGB = [0.8, 0.88, 1];
/** How far each cut is rolled out of level, so that a chain does not lie in one plane. */
const LEAN: Record<string, number> = { light1: 0.42, light2: 0.3, light3: 0.5, light4: 0.35, heavy: -0.3, gathered: 0.2, rise: 0.3, dash: -0.28, turn: 0.24, cut: 0.4, pair: 0.3, high: 0.15, swipes: 0.18 };
/** What the renderer keeps of each foe between frames. `n`: the hit of its blow last seen landing. */
interface Shade { act: object | null; n: number; state: string; walked: number; x: number; y: number; z: number; leak: number; edge: Edge; mid: V3; has: boolean; /** On its knees, waiting to be ended or let go. */ knelt: boolean; /** Seconds on its knees. */ low: number }
/** A body that has been let go: the light stays a breath or two. */
interface Gone { p: V3; t: number; s: number; owed: number }
/** What the three steps of a killing streak do to his blade. */
const STEP: { k: number; edge: RGB; trail: RGB }[] = [{ k: 0.16, edge: [1.2, 1.15, 1.05], trail: [1.25, 1.1, 1] }, { k: 0.26, edge: [1.6, 0.34, 0.16], trail: [1.5, 0.62, 0.48] }, { k: 0.4, edge: [2.1, 0.72, 0.2], trail: [2, 0.6, 0.24] }];
/** Damp earth and mist, thrown up. */ const DAMP: RGB = [0.66, 0.53, 0.4], BREATH: RGB = [0.8, 0.84, 0.9], REDMIST: RGB = [0.3, 0.012, 0.01];
const MIST: RGB = [0.06, 0.0028, 0.0025];
/** Steel torn off by steel. */ const SHED: RGB = [2.6, 1.75, 0.85], PEACE: RGB = [1, 0.8, 0.52], ASHES: RGB = [0.5, 0.46, 0.4], REST = 2.6;
/** Every effect of a fight. Reads the sim's state and events, never writes. Ten draws at most, all pooled and warmed as the level loads. */
export class Fight {
  meshes: Mesh[]; private sim: Sim; private lamp = new PointLight(0xffffff, 0, 9, 1.7); private spot = new Vector3(); private tone = new Color(); private glow = 0; /** How far the streak's light is out on the steel, 0 to 1. */ private lively = 0; private fade = 1; private warm = 3; /** The light stands where steel met stone, close as that may be. */ private close = false;
  private trails: Trails; private tells: Tells; private shine: Tells; private openings: Openings; private scuffs: Scuffs; private shock = new Shock(); private bog = new Bog(); private plume: Plume; private vise: Vise; private globe: Globe; private coin: Coin; private coils: Coils; private weight: Weight; private shaft: Shaft; private spray: Spray; private blades: Blades; private cores: Cores; private hold: Holding; private gone: Gone[] = []; private gore: Carnage; private tier = 0; private next = ''; private rose = 0; readonly touch: Touch; private turf: Turf; private tread: Tread; private airs: Airs; private solved: Solved; private fetched = false; private breath = { t: 1.2, hard: 0 };
  private foes = new Map<string, Shade>(); private mine: Edge = [0, 0, 0, 0, 0, 0]; private bow: V3 = { x: 0, y: 0, z: 0 }; private armed = false; private plunged: object | null = null; private struck: object | null = null; private full = 0; /** Steel shows as much as there is light to show it by. */ private day = 1; private slid = 0;
  constructor(scene: Scene, env: Env, sim: Sim, bits: Particles, dust: RGB) {
    this.sim = sim; this.trails = new Trails(env); this.tells = new Tells(env); this.shine = new Tells(env, true); this.openings = new Openings(env); this.scuffs = new Scuffs(env); this.spray = new Spray(env, bits, dust); this.blades = new Blades(scene); this.cores = new Cores(env); this.hold = new Holding(this.cores, this.spray); this.gore = new Carnage(scene, env, sim, dust); this.touch = new Touch(sim, this.spray, this.scuffs); const soft = (p: V3) => this.soft(p); this.turf = new Turf(env, soft); this.turf.splash = (p, d, k) => this.touch.splash(p, k, d); this.tread = new Tread(this.turf, this.scuffs, soft); this.gore.severed.onLand = (p, hard, heavy) => { if (!this.isEarth) return; const k = hard * (0.4 + 0.6 * heavy); this.turf.gust(p, 0.2 + 0.24 * heavy, k); this.turf.burst(p, UP, 1.1 + 1.8 * k, 0.4 * k, 0.9); if (heavy > 0.7) this.turf.air('fall', p, { x: 1, y: 0, z: 0 }, 0.3 + 0.5 * k, 0.6); }; this.gore.soft = (x, y, z) => (this.isEarth ? field.round?.(x, z, y) ?? 0 : 0) + (this.isEarth ? field.soft?.(x, z, y)?.up ?? 0 : 0); const m = env.mood, c = new Color(m.key); this.day = Math.min(1.1, 0.5 + 0.5 * (c.r * 0.3 + c.g * 0.6 + c.b * 0.1) * (m.sun ?? 3.4) / 3.4);
    this.meshes = [this.trails.warp, this.trails.mesh, this.cores.mesh, this.tells.mesh, this.shine.mesh, this.openings.mesh, this.scuffs.mesh, this.spray.debris.mesh, this.shock.mesh, this.bog.mesh, this.turf.mesh, ...this.gore.meshes]; scene.add(this.lamp);
    this.airs = new Airs(env); this.meshes.push(this.airs.mesh); this.solved = new Solved(o => scene.add(o)); this.turf.air = (kind, p, d, k, size) => { if (kind === 'fall') STIR.fall(p.x, p.z, 0.75 * size, 1.4 + 2 * k); this.airs.puff(kind, p, d, k, size, DAMP, p.y); }; this.plume = new Plume(scene); this.vise = new Vise(scene); this.globe = new Globe(scene); this.coin = new Coin(scene); this.coils = new Coils(scene); this.weight = new Weight(scene); this.shaft = new Shaft(scene); SHOW.tools = { scene, plume: this.plume, vise: this.vise, globe: this.globe, coin: this.coin, coils: this.coils, weight: this.weight, shaft: this.shaft, spray: this.spray, gore: this.gore, shock: this.shock, mire: (p, y, k) => this.bog.strike(p, y, k), crack: (p, size, life) => this.crack(p, size, life), wave: (p, size) => this.wave(p, size), flash: (p, c, power, secs) => this.flash(p, c, power, secs) };
  }
  /** Reduced motion: no smear across the view. */
  set still(v: boolean) { this.shock.still = v; }
  /** Hands the drawing of what he holds to someone else. The joining of it to his body stays here. */
  set matter(m: Matter) { this.hold.matter = m; }
  /** Whether this dead man's own body is no longer to be drawn: he lies among the rest, or has gone into the ground. */
  buried(id: string) { return this.gore.buried(id); }
  dispose(scene: Scene) { this.airs.dispose(); this.turf.dispose(); STIR.off(); LAMP.glow.value.setRGB(0, 0, 0); this.plume.drop(); this.vise.drop(); this.globe.drop(); this.coin.drop(); this.coils.drop(); this.weight.drop(); this.shaft.drop(); this.gore.dispose(); scene.remove(this.lamp); this.lamp.dispose(); }

  /** The dead and the wreckage, where they struck the floor and how far they slid. */
  fell(knocks: readonly Knock[], drags: readonly (V3 & { dx: number; dz: number })[]) { let n = 0; for (const k of knocks) if (k.speed > 2.6 && n++ < 8) this.touch.knock(k); for (const d of drags) this.touch.drag(d, d.dx, d.dz); }

  // --- what is told --------------------------------------------------------
  event(e: SimEvent) {
    const S = this.sim, P = S.player, p = e.p;
    switch (e.t) {
      case 'kneel': { const o = this.foe(e.target), s = o ? this.size(o) : 1; this.spray.skirt(this.low(p), UP, 10, 1.8, 0.5, 0.9, 0.34, p.y, 0.3); this.spray.ink({ x: p.x, y: p.y + 0.9 * s, z: p.z }, { x: 0, y: -1, z: 0 }, 6, 1.4, 0.8, 0.6, p.y, 0.7, 0.25 * s, 0.22); break; }
      case 'splash': if (this.isEarth) this.turf.drift(p); break;
      case 'hailed': { const g = this.low(p); this.wave(g, e.r * 1.5); this.crack(g, e.r * 0.8, 13); this.shock.hit({ x: p.x, y: p.y + 0.8, z: p.z }, 0.35 + e.r * 0.07, 0.26); this.spray.skirt(g, UP, 34, 5 + e.r * 1.2, 0.8, 1.3, 0.55, p.y, 0.5); this.spray.chips(g, UP, 30, 6 + e.r * 0.6, 1, p.y, 0.12); break; }
      case 'wrath': this.wave(this.low(p), 6.5); this.shock.hit({ x: p.x, y: p.y + 1.1, z: p.z }, 0.7, 0.26); this.flash({ x: p.x, y: p.y + 1.3, z: p.z }, HOT, 45, 0.3); break;
      case 'spare': { const o = this.foe(e.target); this.gone.push({ p: { ...p }, t: 0, s: o ? this.size(o) : 1, owed: 0 }); if (this.gone.length > 3) this.gone.shift(); break; }
      case 'cast': { const el = e.element === 'arrow' || e.element === 'foe' ? 'wind' : e.element, at = this.hold.cast(S, el, e.size, e.how, this.armed ? this.mine : null, P.p.y), c = HUE[el], m = Math.max(...c); if (el === 'fire' || el === 'light' || el === 'ice') this.flash(at, [c[0] / m, c[1] / m, c[2] / m], (e.how === 'burst' ? 40 : 20) + 6 * e.size, 0.16); break; }
      case 'hit': case 'kill': {
        const o = this.foe(e.target), dies = e.t === 'kill', mv = e.move; if (!o) break;
        if (mv === 'finish' && SHOW.owns(S, o.id)) { if (dies) this.gore.fall(o, SHOW.way(S, o.id), 1, o.lost); break; }
        if (dies && !this.theirs(o)) { const way = (e.t === 'kill' ? e.way : undefined) ?? 'thrust'; this.gore.fall(o, mv === 'finish' || mv === 'slam' || mv === 'cast' ? this.away(o) : along(way, P.yaw), mv === 'finish' ? 1 : 0.6, mv === 'ledge' ? [] : o.lost); }
        if (mv === 'slam') { if (dies) this.unmake(o, this.away(o), 0.6); break; } // the slam itself has been drawn
        if (mv === 'finish') { this.finisher(o, dies); break; }
        if (mv === 'ledge') { if (!(p.y < S.level.killY + 2)) this.unmake(o, UP, 0.5); break; }
        if (mv === 'arrow' || mv === 'takedown' || !mv) { const d = this.away(o), at = this.point(o, 'thrust'); this.shade(o, at, d, 0.55, dies); break; }
        if (mv === 'burn') { this.spray.coals({ x: o.p.x, y: o.p.y + 0.4, z: o.p.z }, 10, 0.3, 1.1, 0.9, EMBER, 1.8); if (dies) this.unmake(o, UP, 0.5); break; }
        if (mv === 'cast') { const d = this.away(o); this.shade(o, this.point(o, 'thrust'), { x: d.x, y: 0.25, z: d.z }, e.t === 'hit' && e.heavy ? 0.8 : 0.45, dies); break; }
        if (mv === 'brute') { const d = this.away(o); this.shade(o, this.point(o, 'down'), { x: d.x * 0.6, y: 0.5, z: d.z * 0.6 }, 0.8, dies, 'down'); break; }
        const h = this.blow(mv, e.t === 'hit' ? e.n ?? 0 : P.act?.n ?? 0), w = weight(e.t === 'hit' ? e.stop ?? h.stop : h.stop, h.push), d = along(h.way, P.yaw), at = this.point(o, h.way);
        if (e.t === 'hit' && e.blocked) this.steel(this.crossed(o, 1.3), { x: d.x - this.facing(o).x * -0.6, y: d.y + 0.25, z: d.z - this.facing(o).z * -0.6 }, 0.25 + w * 0.5, p.y);
        else if (o.spawn.kind === 'brute' && !dies && e.t === 'hit' && e.react !== 'broken') this.hide(at, d, w, p.y, e.react === 'turned');
        else this.shade(o, at, d, w, dies, h.way);
        if (w > 0.72 && o.spawn.kind === 'brute') this.shock.hit(at, w * 0.5, 0.17);
        if (e.t === 'hit' && e.react === 'launch') { this.spray.skirt(this.low(o.p), UP, 12, 2.6, 0.5, 0.8, 0.4, p.y); }
        break;
      }
      case 'parry': { const f = this.look(), o = e.by ? this.foe(e.by) : undefined, w = e.way ?? 'thrust', at = this.crossed(o, 1.35), a = o ? along(w, o.yaw) : { x: -f.x, y: 0.3, z: -f.z };
        this.steel(at, { x: a.x - f.x * 0.2, y: a.y * 0.6 + 0.35, z: a.z - f.z * 0.2 }, 1, p.y); this.spray.sparks(at, { x: -a.x + f.x * 0.6, y: 0.5, z: -a.z + f.z * 0.6 }, 22, 9, 0.6, 0.5, SHED, p.y); this.scrape(P.p, -f.x, -f.z, 0.9, 0.5); break; }
      case 'clash': { const o = this.foe(e.by), at = this.crossed(o, 1.25), a = along(e.way, o?.yaw ?? P.yaw + Math.PI), h = o && this.landing(o), w = h ? weight(h.stop, h.push) : 0.4; this.steel(at, { x: a.x, y: a.y * 0.5 + 0.3, z: a.z }, 0.35 + w * 0.5, p.y); const f = this.look(); this.scrape(P.p, -f.x, -f.z, 1, 0.45); this.spray.puff(this.low(P.p), { x: -f.x, y: 0.15, z: -f.z }, 6, 2.6, 0.5, 0.45, 0.7, 0.32, p.y); break; }
      case 'guardbreak': { const f = this.look(), at = this.between(undefined, 1.25), back = { x: -f.x, y: 0.45, z: -f.z }; this.steel(at, back, 1, p.y); this.spray.sparks(at, { x: 0, y: 1, z: 0 }, 26, 10, 1.4, 0.7, SHED, p.y); this.scrape(P.p, back.x, back.z, 1.6, 0.6); this.spray.puff(this.low(P.p), back, 12, 4, 0.6, 0.6, 0.9, 0.42, p.y); break; }
      case 'broken': { const o = this.foe(e.target), s = o ? this.size(o) : 1, at = { x: p.x, y: p.y + 1.25 * s, z: p.z }; this.spill(o, at, UP, 0.5, p.y); this.spray.sparks(at, UP, 24, 8, 3, 0.45, STEEL, p.y); this.spray.skirt(this.low(p), UP, 16, 4.2, 0.55, 0.9, 0.4, p.y); if (o?.spawn.kind === 'brute') this.shock.hit(at, 0.45); break; }
      case 'roar': this.roar(p); break;
      case 'respawn': this.gore.risen(); this.tread.risen(); this.touch.forget(); break;
      case 'streak': if (e.tier > this.tier) this.rose = 1; this.tier = e.tier; break;
      case 'burst': { // Red mist that hangs a moment, and lumps of him that do not.
        const at = { x: p.x, y: p.y + 1.1, z: p.z }, S = this.spray; S.puff(at, UP, 9, 2.6, 1.6, 0.4, 0.7, 0.5, p.y, [0.12, 0.007, 0.006]); for (let i = 0; i < 4; i++) { const a = i * 1.571 + p.x * 5; S.chips(at, { x: Math.cos(a), y: 0.9, z: Math.sin(a) }, 9, 4.5, 0.8, p.y, 0.06, [0.13, 0.012, 0.01]); } break;
      }
      case 'gorge': { // At his meal, blood off the dead man; then what he has eaten and what he was made of, all at once, and a floor that is red as far as it reached.
        const S = this.spray, B = this.gore.blood; if (e.as === 'bite') { B.spray({ x: p.x, y: p.y - 0.75, z: p.z }, UP, 16, 2.6, 0.9, p.y - 1, 1.2, 0.4); break; }
        if (e.as === 'swell') { /* nothing is left of him but what is on the floor */ if (e.meal) this.gore.swallow(e.meal); const at = { x: p.x + Math.sin(p.x) * 0.1, y: p.y - 0.8, z: p.z }; B.splash(at, UP, 20, 3.4, 1.1, p.y - 1, 1.3); B.marks(at, UP, 10, 3, 1.4, 1.5); S.chips(at, UP, 16, 2.4, 0.9, p.y - 1, 0.05, [0.13, 0.012, 0.01]); break; }
        if (e.as === 'groan') { B.spray({ x: p.x, y: p.y + 0.6, z: p.z }, this.look(), 10, 2, 1, p.y - 1, 1, 0.3); break; } if (e.as !== 'burst') break;
        const y = p.y - 1, at = { x: p.x, y: p.y + 0.15, z: p.z }, k = 1 + e.had * 0.22, low = this.low({ ...p, y }); S.puff(at, { x: 0, y: 0.35, z: 0 }, 34, 3.4 * k, 2.4, 0.9, 2.1 * k, 0.75, y, [0.15, 0.008, 0.006]); B.pool({ x: p.x, y, z: p.z }, 1.9 * k, 1.1); for (let i = 0; i < 5; i++) { const a = i * 1.257 + p.z * 3; S.chips(at, { x: Math.cos(a) * 0.8, y: 1.1, z: Math.sin(a) * 0.8 }, 5, 5 * k, 0.7, y, 0.15, [0.16, 0.02, 0.016]); } this.shock.hit(at, 0.8 * k); this.crack(low, 1.6, 9); this.wave(low, 3 * k);
        for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + p.x * 5, d = { x: Math.cos(a), y: 0.5 + 0.5 * (i % 3), z: Math.sin(a) }; S.chips(at, d, 9, 6 * k, 0.6, y, 0.075, [0.13, 0.012, 0.01]); B.splash(at, d, 12, 6.5 * k, 0.5, y, 1.5); B.marks(at, { x: d.x, y: 0.1, z: d.z }, 6, 5 * k, 0.5, 1.6); if (i % 3 === 0) B.sheet(at, d, d, 6 * k, 0.4, y); } break;
      }
      case 'lead': { // Gilt goes in bright flakes; under it, dull metal, and the floor feels the whole of it.
        const S = this.spray, y = p.y - (e.as === 'ring' ? 1.2 : 0.3), f = this.look(), at = e.as === 'ring' ? this.between(this.foe(e.id), 1.25) : { ...p }; if (e.as === 'ring') { this.steel(at, { x: -f.x, y: 0.4, z: -f.z }, 0.6, y); S.chips(at, { x: -f.x, y: 0.7, z: -f.z }, 6, 3, 0.8, y, 0.02, GILT); break; }
        if (e.as === 'topple') { S.skirt(this.low({ ...p, y }), UP, 8, 2.4, 0.5, 0.8, 0.35, y, 0.3); break; }
        const n = e.as === 'split' ? 5 : e.as === 'crack' ? 2 : 1; for (let i = 0; i < n * 2; i++) { const a = i * 2.4 + p.x * 5, d = { x: Math.cos(a) * 0.8, y: 0.9, z: Math.sin(a) * 0.8 }; S.chips(at, d, 5, 2.6 + n * 0.7, 0.7, y, 0.05 + n * 0.012, DULL); S.chips(at, d, 6, 3.4 + n * 0.7, 0.8, y, 0.028, GILT); } S.sparks(at, UP, 14 * n, 6 + n, 1.6, 0.4, SHED, y);
        if (e.as !== 'crack') { const g = { x: p.x - Math.sin(e.yaw) * 0.8, y, z: p.z - Math.cos(e.yaw) * 0.8 }; S.skirt(this.low(g), UP, 18, 4.6, 0.6, 1.1, 0.5, y, 0.4); this.shock.hit({ ...g, y: y + 0.3 }, 0.5); this.crack(this.low(g), e.as === 'split' ? 1.2 : 1.5, 8); } break;
      }
      case 'cleft': { const o = this.foe(e.id), y = o ? o.p.y : p.y - 1.25, B = this.gore.blood; if (e.as === 'torn') { B.gush(p, UP, 0.9, y); B.spray(p, { x: -this.look().x, y: 0.8, z: -this.look().z }, 34, 4, 0.8, y, 1.3, 0.4); B.marks(p, UP, 8, 2.6, 1.2, 1.4); } else if (e.as === 'walk') B.marks(p, UP, 4, 1.2, 1, 1); else B.spray(p, UP, 5, 1.2, 0.8, y, 0.8, 0.3); break; }
      case 'tear': { const o = this.foe(e.id), up = o ? o.p.y : p.y, at = { x: p.x, y: up + 1.42, z: p.z }; if (e.as === 'bite') { this.gore.blood.spray(at, { x: Math.sin(p.x * 9), y: 0.7, z: Math.cos(p.x * 9) }, 26, 3.4, 0.7, up, 1.2, 0.35); this.gore.blood.gush(at, UP, 0.6, up); } else if (e.as === 'clawed') this.gore.blood.spray(at, this.look(), 18, 3.4, 0.6, up, 1.1, 0.3); else this.spray.skirt(this.low({ ...p, y: up }), UP, 8, 2.4, 0.5, 0.8, 0.35, up, 0.3); break; }
      case 'topple': { // The foot cracks and lets its dust go; then it lies, and the floor jumps along all of it.
        const S = this.spray, f = e.f, at = (l: number, y = 0) => ({ x: p.x + f.x * l, y: p.y + y, z: p.z + f.z * l }); if (!e.down) { S.skirt(this.low(p), UP, 14, 2.4, 0.5, 1, 0.45, p.y, 0.3); S.chips(at(0, 0.5), UP, 16, 4, 0.9, p.y, 0.05); break; }
        for (let l = 0.6; l < e.long; l += 1.1) { S.skirt(this.low(at(l)), UP, 12, 5.5, 0.6, 1.2, 0.55, p.y, 0.4); for (const w of [-1, 1]) S.puff({ x: at(l).x + f.z * w * 0.6, y: p.y + 0.25, z: at(l).z - f.x * w * 0.6 }, { x: f.z * w, y: 0.5, z: -f.x * w }, 7, 4.2, 0.8, 1, 1.7, 0.85, p.y, [0.36, 0.31, 0.26], 0.35); S.chips(at(l, 0.3), UP, 9, 6, 0.9, p.y, 0.07); } this.crack(this.low(at(e.long * 0.55)), 2.6, 11); this.wave(this.low(at(e.long * 0.6)), 6); break;
      }
      case 'spill': { // The whole bowl goes over them: a sheet of flame the way he flew, and coals that skip along the floor.
        const S = this.spray, R = S.debris.rand, f = e.f; this.flash({ x: p.x + f.x, y: p.y + 1, z: p.z + f.z }, HOT, 70, 0.55); S.flare({ x: p.x + f.x * 0.6, y: p.y + 0.6, z: p.z + f.z * 0.6 }, 1.5, 0.2, EMBER, 1);
        for (let i = 0; i < 110; i++) { const a = (R() - 0.5) * 1.5, c = Math.cos(a), s = Math.sin(a), v = 3 + R() * 8; S.mote('fire', p.x, p.y + 0.3 + R() * 0.3, p.z, (f.x * c - f.z * s) * v, 0.6 + R() * 3, (f.z * c + f.x * s) * v, 0.7, i % 3 ? 3.4 : 1.8, p.y - 0.8); } break;
      }
      case 'slam': this.slam(e.target, p, e.on, e.speed); break;
      case 'finish': this.spray.puff(this.low(P.p), this.look(), 5, 2, 0.6, 0.4, 0.6, 0.3, P.p.y); break;
      case 'hurt': this.hurt(p, e.by, e.way, e.stop ?? 4); break;
      case 'evade': { const v = P.vel, l = Math.hypot(v.x, v.z) || 1, d = { x: -v.x / l, y: 0.1, z: -v.z / l }; for (const y of [0.5, 1, 1.5]) this.spray.slash({ x: p.x, y: p.y + y, z: p.z }, d, 1.7, 0.02, 0.2, COLD, 0.7); this.spray.puff(this.low(p), d, 8, 3, 0.5, 0.45, 0.6, 0.35, p.y); break; }
      case 'heavy': { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; this.spray.slash({ x: p.x + Math.sin(a) * 0.45, y: p.y + 2.1, z: p.z + Math.cos(a) * 0.45 }, { x: 0, y: -1, z: 0 }, 1.8, 0.014, 0.22, PALE, 0.35); } break; }
      case 'sunder': case 'upburst': { // The ice gives: once under his heels, and once over his head, with what he drags up after him.
        const up = e.t === 'upburst', S = this.spray, R = S.debris.rand, g = this.low(p), I: RGB = [0.62, 0.78, 0.9]; this.crack(g, up ? 5 : 3, 16); this.wave(g, up ? 6 : 3.4); this.shock.hit({ x: p.x, y: p.y + 0.5, z: p.z }, up ? 0.7 : 0.4, 0.25); this.flash({ x: p.x, y: p.y + 0.6, z: p.z }, COLD, up ? 60 : 24, 0.4); S.chips(g, UP, up ? 90 : 36, up ? 10 : 5, up ? 0.7 : 1.1, p.y, up ? 0.17 : 0.1, I); S.skirt(g, UP, up ? 40 : 18, up ? 6 : 3.4, 0.8, 1.2, 0.5, p.y, 0.5);
        for (let i = 0; i < (up ? 120 : 40); i++) { const a = R() * 6.283, v = R() * (up ? 3.2 : 4), h = up ? 5 + R() * 9 : 1 + R() * 3; S.mote(i % 3 ? 'water' : 'ice', p.x + Math.cos(a) * 0.4, p.y + 0.1, p.z + Math.sin(a) * 0.4, Math.cos(a) * v, h, Math.sin(a) * v, 0.8, 1.6 + R() * 1.6, p.y); } break;
      }
      case 'ablaze': { // It closes behind him like a door, and what he drags out of it goes the way he goes.
        const S = this.spray, R = S.debris.rand, v = P.vel, l = Math.hypot(v.x, v.z) || 1, f = { x: v.x / l, z: v.z / l }, at = { x: p.x, y: p.y + 1.1, z: p.z }; this.flash(at, HOT, 90, 0.5); S.flare(at, 1.7, 0.2, EMBER, 1.2); this.shock.hit(at, 0.4, 0.2);
        for (let i = 0; i < 80; i++) { const w = (R() - 0.5) * 7, u = 2 + R() * 9; S.mote('fire', p.x, p.y + 0.2 + R() * 1.7, p.z, f.x * u - f.z * w, (R() - 0.2) * 3.4, f.z * u + f.x * w, 0.6, i % 3 ? 2.6 : 1.5, p.y - 2); } S.coals(at, 26, 0.7, 1.2, 1.1, EMBER, 1.5); break;
      }
      case 'dash': { const v = P.vel, l = Math.hypot(v.x, v.z) || 1, d = { x: -v.x / l, y: 0.04, z: -v.z / l }, side = { x: -d.z, z: d.x }; for (const [y, w] of [[0.35, 0.2], [0.8, -0.25], [1.2, 0.22], [1.55, -0.1]]) this.spray.slash({ x: p.x + side.x * w, y: p.y + y, z: p.z + side.z * w }, d, 1.7, 0.011, 0.16, PALE, 0.28); this.spray.puff({ x: p.x, y: p.y + 0.5, z: p.z }, d, 10, 4, 0.5, 0.45, 0.45, 0.3, p.y); break; }
      case 'special': {
        const at = { x: p.x, y: p.y + 1.3, z: p.z }; if (e.phase === 'open') { this.flash(at, PALE, 16, 0.12); break; } if (e.phase !== 'answer') break;
        this.wave(this.low(p), 4.2); this.shock.hit(at, 0.6, 0.22); this.flash(at, HOT, 48, 0.32); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; this.spray.slash({ x: p.x + Math.cos(a) * 0.9, y: p.y + 0.12, z: p.z + Math.sin(a) * 0.9 }, { x: Math.cos(a), y: 0.04, z: Math.sin(a) }, 2.2, 0.02, 0.26, HOT, 0.8); } this.spray.coals(at, 14, 0.5, 2.4, 0.8, EMBER, 1.8); break; }
      case 'last': { this.wave(this.low(p), 3.2); this.shock.hit({ x: p.x, y: p.y + 1.1, z: p.z }, 0.5, 0.24); this.flash({ x: p.x, y: p.y + 1.4, z: p.z }, HOT, 30, 0.45); this.spray.coals({ x: p.x, y: p.y + 1, z: p.z }, 16, 0.4, 1.6, 0.9, EMBER, 1.6); break; }
      case 'dodge': { const v = P.vel, l = Math.hypot(v.x, v.z) || 1; this.scrape(p, v.x / l, v.z / l, 1.3, 0.4); this.spray.puff(this.low(p), { x: -v.x / l, y: 0.25, z: -v.z / l }, 9, 3.4, 0.5, 0.45, 0.7, 0.4, p.y); break; }
    }
  }

  // --- what is watched -----------------------------------------------------
  /** `real`: how long the frame is to the one who looks. Blood in the air never slows as far as the bodies do. */
  update(sim: Sim, dt: number, real = dt) {
    this.sim = sim; this.cores.begin(); const quiet = !!sim.cutscene || sim.time <= 0, P = sim.player; this.tells.begin(); this.shine.begin(); this.openings.begin(); this.touch.begin(); this.soil(quiet, dt);
    if (!quiet) { this.armed = this.blades.hero(sim, this.mine); Object.assign(this.bow, this.blades.mid); if (this.armed) this.touch.blade('hero', this.mine, dt, !!P.act || !!P.fin); /* The chain's end rings on whatever it meets, and scores the floor when he drags it. */ if (TAIL_END.on) this.touch.blade('chain', TAIL_END.tip, dt, true); this.heroes(sim, dt); this.hold.update(sim, dt, this.blades, this.armed ? this.mine : null, this.bow, this.shine, P.p.y); this.resting(dt); this.soonest(sim); for (const e of sim.enemies) if (!SHOW.on || !this.theirs(e)) this.watch(sim, e, dt); /* The sparks light the stone from a hand's breadth off it. */ for (const r of this.touch.rang) this.flash({ x: r.x + r.on.x * 0.3, y: r.y + r.on.y * 0.3 + 0.05, z: r.z + r.on.z * 0.3 }, HOT, 3 + 5 * r.k, 0.13, true); }
    { const a = P.act, f = a && sim.enemies.find(q => q.id === (a.struck[0] ?? a.foe)); this.gore.blade(this.armed && a && !P.fin ? this.mine : null, f ? f.p : null, this.armed && !quiet ? this.mine : null); }
    const sled = quiet ? null : P.state === 'air' ? P.air.slide : null; if (sled && dt > 0) { // Rubble goes before his heel, dust stands up behind him, and the point of the sword writes on the stone.
      const S = this.spray, R = S.debris.rand, f = { x: -Math.sin(sled.yaw), z: -Math.cos(sled.yaw) }, k = sled.sp / 14, down = sled.grade, on = (m: number, w: number) => ({ x: P.p.x + f.x * m - f.z * w, y: P.p.y - m * down + 0.06, z: P.p.z + f.z * m + f.x * w });
      for (this.ploughs += dt * 34 * k; this.ploughs >= 1; this.ploughs--) { const h = on(0.85, -0.1 + (R() - 0.5) * 0.3), b = on(-0.2, (R() - 0.5) * 0.5); S.chips(h, { x: f.x * 0.8 - f.z * sled.lean, y: 0.7, z: f.z * 0.8 + f.x * sled.lean }, 2, 3 + 5 * k, 0.9, h.y - 0.4 * down, 0.05 + R() * 0.05); S.puff(b, { x: -f.x * 0.3 + (R() - 0.5), y: 0.7, z: -f.z * 0.3 + (R() - 0.5) }, 1, 1.6, 0.8, 0.9 + R() * 0.7, 1.3, 0.4 + 0.3 * k, b.y - 1); }
    }
    const K = quiet ? null : P.skate, U = quiet ? null : P.air.under; if (K && dt > 0) { // Shavings off the blade that pushes, and a wall of them when he brakes.
      const S = this.spray, R = S.debris.rand, f = { x: -Math.sin(K.yaw), z: -Math.cos(K.yaw) }, side = Math.sin(K.stride / 12.5 * Math.PI * 2) > 0 ? -1 : 1, B = K.brake; for (this.ploughs += dt * (26 * K.sp / 12 + 60 * Math.abs(K.lean) + 190 * B); this.ploughs >= 1; this.ploughs--) { const w = side * 0.35 * (1 - B), v = 1 + R() * (1.6 + 4 * B); S.mote('ice', P.p.x - f.z * w + f.x * (0.35 * B - 0.3 * (1 - B)), P.p.y + 0.04, P.p.z + f.x * w + f.z * (0.35 * B - 0.3 * (1 - B)), f.x * v * (B ? 1.6 : 0.4) - f.z * side * v * (1 - B) + (R() - 0.5) * 1.4, 0.6 + R() * (0.9 + 2.2 * B), f.z * v * (B ? 1.6 : 0.4) + f.x * side * v * (1 - B) + (R() - 0.5) * 1.4, 0.4, 0.8 + R() * 0.7, P.p.y); }
    }
    if (U && U.far - this.rent > 1.1) { this.rent = U.far; this.crack(this.low(P.p), 1.5, 9); this.spray.chips(this.low(P.p), UP, 5, 2.4, 0.9, P.p.y, 0.05, [0.62, 0.78, 0.9]); this.flash({ x: P.p.x, y: P.p.y + 0.3, z: P.p.z }, COLD, 14, 0.25); } else if (!U) this.rent = 0;
    if (sim.flame.proof > 0 && !quiet && dt > 0) { // It has hold of his cloak and can do nothing with it.
      const S = this.spray, R = S.debris.rand, q = P.p, k = Math.min(1, sim.flame.proof / 0.4); for (this.alight += dt * 330 * k; this.alight >= 1; this.alight--) { const a = R() * 6.283, w = 0.18 + R() * 0.2; S.mote('fire', q.x + Math.cos(a) * w, q.y + 0.15 + R() * 1.5, q.z + Math.sin(a) * w, P.vel.x * 0.35 + (R() - 0.5), 0.4 + R() * 1.6, P.vel.z * 0.35 + (R() - 0.5), 0.5, 2.2 + 1.6 * R(), q.y - 2); }
    }
    this.gore.blood.near = SHOW.on; SHOW.play(sim);
    this.gore.update(sim, dt, dt > 0 ? Math.max(dt, Math.min(0.05, real) * (SHOW.on ? 0.8 : 0.5)) : 0);
    this.trails.update(dt, k => sim.hitstop > 0 || (k === P.act ? P.still > 0 : sim.enemies.some(e => e.act === k && e.still > 0)));
    this.tells.end(); this.shine.end(); this.openings.end(); this.cores.end(); this.scuffs.update(); this.bog.update(dt); this.vise.update(dt); this.globe.update(dt); this.coin.update(dt); this.coils.update(dt); this.weight.update(dt); this.shaft.update(dt); this.plume.update(dt, q => sim.world.ground(q.x, q.z, q.y + 0.5, 0)?.y ?? P.p.y); this.shock.update(dt, P.p); this.spray.debris.flush();
    this.glow *= Math.exp(-dt * this.fade); this.lit(quiet);
    // The first frames draw every pool once, empty, so that no pipeline is built in the middle of a fight.
    if (this.warm > 0) { this.warm--; for (const m of this.meshes) m.visible = true; }
  }
  private isEarth = false; private alight = 0; private ploughs = 0; private rent = 0;
  /** The wood is the one place with soft ground so far. */
  private soil(quiet: boolean, dt: number) {
    const on = this.sim.level.id === 'wood' && !!field.soft; if (on !== this.isEarth) { this.isEarth = on; this.gore.blood.litter.value = on ? 0.075 : 0; field.kick = on ? (p, v, k) => this.turf.burst(this.low(p), UP, v, k, 0.9) : null; this.spray.damp = on; this.touch.earth = on ? { burst: (p, d, v, k, s) => this.turf.burst(p, d, v, k, s), tear: (a, b, w, k) => this.tread.tear(a, b, w, k) } : null; } this.turf.update(); if (!on) { STIR.off(); return; } this.stir(dt);
    if (!this.fetched) { this.fetched = true; const dir = new URL('assets/solved/', new URL(import.meta.env.BASE_URL, document.baseURI)).href; this.solved.fetch(`${dir}blood.bin`).then(() => { this.gore.solved = this.solved; this.gore.mist = (p, d, k, y) => this.airs.puff('spray', p, d, k, 0.7 + 0.4 * k, REDMIST, y); }, e => console.error('solved blood', e)); this.airs.fetch(dir).catch(e => console.error('solved air', e)); }
    this.airs.update(dt); if (!quiet) this.breathe(dt);
    field.lie ??= (x, z) => { const y = this.sim.world.ground(x, z, this.sim.player.p.y + 1, 0.05)?.y; return { ash: 1, water: (y === undefined ? 0 : field.soft!(x, z, y)?.wet ?? 0) > 0.72 ? 1 : 0, of: 'earth' }; }; if (quiet) return;
    const P = this.sim.player, me = this.gore.bodyOf('hero'); if (me) this.tread.walk('hero', me, dt); for (const e of this.sim.enemies) { if (e.state === 'dormant' || Math.hypot(e.p.x - P.p.x, e.p.z - P.p.z) > 18) continue; const b = this.gore.bodyOf(e.id); if (!b) continue; if (e.state === 'dead' || e.state === 'down') this.tread.fall(e.id, b, dt, this.size(e)); else this.tread.walk(e.id, b, dt, this.size(e)); }
  }
  /** Whoever goes through the mist takes it along; so does the steel, a little. */
  private stir(dt: number) {
    const P = this.sim.player; STIR.follow(P.p.x, P.p.z); const go = (q: { p: V3 }, id: string, r: number) => { const w = this.was.get(id), x = q.p.x, z = q.p.z; if (w && dt > 1e-4) { const vx = (x - w.x) / dt, vz = (z - w.z) / dt, v = Math.hypot(vx, vz); if (v < 14) STIR.push(x, z, vx * 1.15, vz * 1.15, r, Math.min(0.5, 0.05 + v * 0.05) * Math.min(1, dt * 60)); } this.was.set(id, { x, z }); };
    go(P, 'hero', 0.4); for (const e of this.sim.enemies) if (e.state !== 'dormant' && Math.hypot(e.p.x - P.p.x, e.p.z - P.p.z) < 9) go(e, e.id, 0.4 * this.size(e)); if (this.armed && (P.act || P.fin)) { const m = this.mine, w = this.was.get('steel'), x = m[3], z = m[5]; if (w && dt > 1e-4) { const vx = (x - w.x) / dt, vz = (z - w.z) / dt; if (Math.hypot(vx, vz) < 40) STIR.push(x, z, vx * 0.22, vz * 0.22, 0.3, 0.06); } this.was.set('steel', { x, z }); } else this.was.delete('steel'); STIR.step(dt);
  }
  private was = new Map<string, { x: number; z: number }>();
  /** The cold shows who is alive. Of all who fight here only one draws breath: "He by the action of his throat seems living" (Inferno 23.88). It comes faster after hard work, and slowly settles. */
  private breathe(dt: number) {
    const P = this.sim.player, b = this.breath, me = this.gore.bodyOf('hero'); if (!me || P.state === 'dead') return; const work = P.act || P.state === 'dodge' ? 1 : Math.min(0.6, Math.hypot(P.vel.x, P.vel.z) / 9); b.hard += (work - b.hard) * Math.min(1, dt * (work > b.hard ? 0.5 : 0.16)); b.t -= dt; if (b.t > 0) return; b.t = 3.1 - 1.9 * b.hard;
    let h: Object3D | null = null; me.traverse(o => { if (!h && o.name === 'Head') h = o; }); if (!h) return; const e = (h as Object3D).matrixWorld.elements, f = this.look(); this.airs.puff('breath', { x: e[12] + f.x * 0.15, y: e[13] + 0.03, z: e[14] + f.z * 0.15 }, { x: f.x + P.vel.x * 0.05, y: -0.12, z: f.z + P.vel.z * 0.05 }, 0.55 + 0.4 * b.hard, 0.75 + 0.35 * b.hard, BREATH, P.p.y - 1, 1 + 0.35 * b.hard);
  }
  /** Where the drawn earth is under a point, or null where there is none. */
  private soft(p: V3) { if (!this.isEarth) return null; const g = this.sim.world.ground(p.x, p.z, p.y + 0.6, 0.02); if (!g) return null; const s = field.soft!(p.x, p.z, g.y); return s && { y: g.y + s.up, wet: s.wet, flat: g.y }; }
  private heroes(sim: Sim, dt: number) {
    // Each step of the streak changes the steel itself: the edge catches first, then runs red, then glows as iron does.
    // It lives in the blow. Between blows it sinks to a breath of itself, and with nobody left to fight it goes out: a glow wider than the blade, on steel at rest and seen edge-on, is a pane of haze and no sword.
    const Q = sim.player.p, on = sim.player.act ? 1 : sim.enemies.some(e => e.state !== 'dormant' && e.state !== 'dead' && e.state !== 'down' && Math.hypot(e.p.x - Q.x, e.p.z - Q.z) < 14) ? 0.3 : 0; this.lively += (on - this.lively) * (1 - Math.exp(-dt * (on > this.lively ? 14 : 3.2)));
    this.tier = sim.player.streak.tier; this.rose *= Math.exp(-dt * 2.4); if (this.tier && this.armed) { const h = STEP[this.tier - 1], q = 0.92 + 0.08 * Math.sin(sim.time * 7), up = 1 + this.rose * 1.6; this.shine.gleam(this.mine, this.bow, h.k * q * up * this.lively, 1.2, false, h.edge); }
    const P = sim.player, A = P.act, held = P.still > 0 || sim.hitstop > 0; if (!A) {
      // The parry or perfect dodge leaves a silver line running back to the hilt.
      if (this.armed && P.edge > 0 && !P.fin && P.state !== 'hurt') {
        const remaining = Math.min(1, P.edge / T.edge);
        this.shine.gleam(this.mine, this.bow, 0.85 * Math.min(1, remaining * 5), 0.1 + remaining * 0.8, false);
      }
      this.full = 0; return;
    } const m = heroMove(A.id), band = sim.level.ire ? sim.band : 'calm';
    /* The chain is its own trail, and what is thrown leaves none in the hand. */ if (sim.warrior.armed !== 'chain') m.hits.forEach((h, n) => h.reach > 0 && this.trails.follow(A, n, { hit: h, t: heroNow(P).act?.t ?? A.t, p: P.p, yaw: P.yaw, since: n ? m.hits[n - 1].to + 0.03 : 0, edge: this.armed ? this.mine : null }, () => { const w = weight(h.stop, h.push), c: RGB = band === 'wrath' ? [1.3, 1.02, 0.86] : band === 'righteous' ? [1.16, 1.1, 1] : this.tier ? STEP[this.tier - 1].trail : [1, 1.1, 1.28]; return this.paint(c, /* a smear of steel as film would catch it, never a ribbon */ (band === 'sullen' ? 0.28 : 0.4) + w * 0.25 + this.tier * 0.05, 0.055 + w * 0.015 + this.tier * 0.008, LEAN[A.id] ?? 0, 1, w > 0.4 ? w : 0, this.hold.carried(sim)); }));
    // A held heavy draws light in along the blade, and rings once when it is full.
    if (A.id === 'heavy' && A.gather > 0) { const k = Math.min(1, A.gather / T.gather2.full), e = this.mine; if (this.armed) { this.tells.gleam(e, this.bow, 0.25 + k * 0.6, k, false); if (this.full < 1 && k >= 1) { this.spray.flare({ x: e[3], y: e[4], z: e[5] }, 1.1, 0.16, PALE, 1); this.flash({ x: e[3], y: e[4], z: e[5] }, COLD, 14, 0.16); } } this.full = k; }
    const h = m.hits.find(h => h.way === 'down') ?? m.hits[m.hits.length - 1], f = this.look(), far = lands(A.id, h.reach) ?? 1.75;
    if (A.id === 'plunge' && this.plunged !== A) { this.plunged = A; const g = this.low(P.p); this.crack(g, 2.7, 9); this.spray.skirt(g, UP, 28, 7.5, 0.7, 1.1, 0.5, P.p.y, 0.4); this.spray.chips(g, UP, 22, 7, 0.9, P.p.y, 0.09); this.wave(g, 5); }
    // A great downward blow goes on into the ground.
    if (h.way === 'down' && A.id !== 'plunge' && A.t >= h.to && this.struck !== A) { this.struck = A; const w = weight(h.stop, h.push), g = this.ground({ x: P.p.x + f.x * far, y: P.p.y, z: P.p.z + f.z * far }); if (g) { this.crack(g, 0.7 + w * 1.5, 8); this.spray.skirt(g, UP, 6 + Math.round(w * 14), 2 + w * 4, 0.35 + w * 0.3, 0.8, 0.4, g.y); if (this.isEarth) this.turf.burst(g, { x: f.x * 0.6, y: 0.5, z: f.z * 0.6 }, 2.4 + w * 2.4, 0.35 + w * 0.6, 0.6); else this.spray.chips(g, { x: f.x * 0.5, y: 1, z: f.z * 0.5 }, 5 + Math.round(w * 14), 3.5 + w * 4, 0.6, g.y, 0.06); if (!this.isEarth) this.spray.sparks(g, { x: f.x, y: 0.7, z: f.z }, 6 + Math.round(w * 12), 7, 0.5, 0.4, STEEL, g.y); } }
    // Feet dragged by the travel of a blow.
    const sp = Math.hypot(P.vel.x, P.vel.z); this.slid = sp > 5 && !held ? this.slid + sp * dt : 0; if (this.slid > 0.9) { this.slid = 0; this.spray.puff(this.low(P.p), { x: -P.vel.x / sp, y: 0.2, z: -P.vel.z / sp }, 3, 1.6, 0.6, 0.4, 0.7, 0.3, P.p.y); }
  }
  private watch(sim: Sim, e: Enemy, dt: number) {
    let k = this.foes.get(e.id); if (!k) this.foes.set(e.id, k = { act: null, n: 0, state: e.state, walked: 0, x: e.p.x, y: e.p.y, z: e.p.z, leak: 0, edge: [0, 0, 0, 0, 0, 0], mid: { x: 0, y: 0, z: 0 }, has: false, knelt: false, low: 0 }); const P = sim.player, s = this.size(e), kind = e.spawn.kind;
    if (e.state === 'dormant' || e.state === 'dead' && e.t > 0.6 || Math.hypot(e.p.x - P.p.x, e.p.z - P.p.z) > 45) { k.state = e.state; return; }
    const m = actOf(e), A = e.act; k.has = (kind !== 'hound' && !!A || e.state === 'held') && this.blades.foe(e, k.edge); if (k.has) Object.assign(k.mid, this.blades.mid); if (k.has) this.touch.blade(e.id, k.edge, e.still > 0 ? 0 : dt, !!A); if (k.act !== A) { k.act = A; k.n = 0; }
    if (m && A) {
      const red = m.tell === 'red', bladed = kind === 'umbra' || kind === 'brute' && (A.id === 'slam' || A.id === 'swipes'), held = e.still > 0 || sim.hitstop > 0;
      if (bladed) m.hits.forEach((h, n) => this.trails.follow(A, n, { hit: h, t: A.t, p: e.p, yaw: e.yaw, since: n ? m.hits[n - 1].to + 0.03 : 0, edge: k.has ? k.edge : null }, () => { const w = weight(h.stop, h.push); return this.paint(red ? [1.5, 0.42, 0.26] : [0.72, 0.74, 0.8], red ? (0.6 + w * 0.3) / this.day : 0.32 + w * 0.22, 0.06 + w * 0.015, LEAN[A.id] ?? 0, s, w > 0.5 ? w * 0.7 : 0); }));
      // A hound has no blade: its whole body is the stroke, and draws the dark out behind it.
      if (kind === 'hound') { const h = m.hits[0]; this.trails.follow(A, 0, { hit: h, t: A.t, p: e.p, yaw: e.yaw, since: 0, edge: null }, () => this.paint([0.62, 0.7, 0.9], 0.7, 0.115, 0, s)); if (A.t > m.go.from && A.t < m.go.to && !held) { k.leak += dt * 80; const f = this.facing(e); for (; k.leak >= 1; k.leak--) this.spray.ink({ x: e.p.x - f.x * 0.3, y: e.p.y + 0.45 + 0.6 * Math.sin(Math.min(1, (A.t - m.go.from) / (m.go.to - m.go.from)) * Math.PI), z: e.p.z - f.z * 0.3 }, { x: f.x, y: 0.1, z: f.z }, 1, 3, 0.3, 0.32, e.p.y, 0.85, 0.16, 0.2); } }
      this.warnOf(e, k, red); while (k.n < m.hits.length && A.t >= m.hits[k.n].from) this.lands(e, A.id, m.hits[k.n++], s);
      if (A.id === 'charge' && A.t > m.go.from && A.t < m.go.to && !held) { k.leak += dt * 110; const f = this.facing(e); for (; k.leak > 1; k.leak -= 1) { this.spray.puff(this.low(e.p), { x: -f.x * 0.5, y: 0.35, z: -f.z * 0.5 }, 1, 3, 0.7, 0.9, 1, 0.45, e.p.y, undefined, 0.5); if (k.leak < 2) this.spray.sparks(this.low(e.p), { x: -f.x, y: 0.5, z: -f.z }, 3, 7, 0.7, 0.4, EMBER, e.p.y); if (k.leak < 1.5) this.spray.chips(this.low(e.p), { x: -f.x, y: 0.8, z: -f.z }, 1, 5, 0.7, e.p.y); } }
    }
    // Weight on the ground: a brute's tread, and any body driven along it.
    if (e.state !== 'launch' && e.state !== 'fall' && e.state !== 'down' && e.state !== 'dead' && e.hurled !== 2 && kind !== 'hound' && field.lie && this.touch.step(e.id, e.p, e.yaw, s, dt)) this.crack({ x: e.p.x, y: e.p.y, z: e.p.z }, 1.5, 40);
    const step = Math.hypot(e.p.x - k.x, e.p.z - k.z), push = Math.hypot(e.push.x, e.push.z), onFloor = e.state !== 'launch' && e.state !== 'fall' && e.hurled !== 2; if (step < 2) k.walked += step; else k.walked = 0;
    if (onFloor && push > 3 && k.walked > 0.55) { k.walked = 0; const x = e.push.x / push, z = e.push.z / push, w = Math.min(1, push / 16); this.scrape(e.p, x, z, 0.9 + w * 0.8, 0.4 * s); this.spray.puff(this.low(e.p), { x: x * 0.6, y: 0.3, z: z * 0.6 }, 2 + Math.round(w * 4), 1.5 + w * 3, 0.7, 0.45 * s, 0.8, 0.36, e.p.y, undefined, 0.2 * s); }
    else if (onFloor && kind === 'brute' && k.walked > 1.25) { k.walked = 0; this.spray.skirt(this.low(e.p), UP, 7, 1.7, 0.5, 0.8, 0.34, e.p.y, 0.35); }
    if (e.state === 'down' && k.state !== 'down' && k.state !== 'launch' && onFloor) { this.spray.skirt(this.low(e.p), UP, 14, 3, 0.55, 0.9, 0.42, e.p.y, 0.4); this.scrape(e.p, Math.cos(e.yaw), -Math.sin(e.yaw), 1.5, 0.7); }
    if (e.state === 'kneel') this.kneeling(e, k, s, dt); else if (e.state !== 'held' && e.state !== 'dead') k.knelt = false;
    if (e.state === 'broken') { const left = Math.max(0, e.t / T.broken), beat = left < 0.3 ? 0.72 + 0.28 * Math.sin(e.t * 22) : 0.9 + 0.1 * Math.sin(e.t * 6); this.openings.open(e.p, 1.7 * s, (0.5 + 0.5 * left) * beat * 0.35, left); k.leak += dt * 4 * s; for (; k.leak >= 1; k.leak--) { this.spray.coals({ x: e.p.x, y: e.p.y + 0.7 * s, z: e.p.z }, 1, 0.32 * s, 0.9 * s, 0.9, EMBER, 1.2); } }
    k.state = e.state; k.x = e.p.x; k.y = e.p.y; k.z = e.p.z;
  }
  /** Of the many, only the one whose blow lands first may show a star to be parried. */
  private soonest(sim: Sim) {
    this.next = ''; let best = 1e9; const P = sim.player.p; for (const e of sim.enemies) { const A = e.act, m = A && e.common ? actOf(e) : null; if (!A || !m || m.tell === 'red') continue; const h = m.hits[A.n], left = h ? h.from - A.t : e.spawn.kind === 'archer' && A.id === 'shot' && !A.n ? T.archer.loose - A.t : -1; if (left <= 0 || left >= best || Math.hypot(e.p.x - P.x, e.p.z - P.z) > 45) continue; if (sim.world.ray({ x: P.x, y: P.y + 1.5, z: P.z }, { x: e.p.x, y: e.p.y + 1.3, z: e.p.z }) >= 0.98) { best = left; this.next = e.id; } }
  }
  /** The glint, timed to the answer and not to the wind-up. Nothing is shown for a foe that stone hides. */
  private warnOf(e: Enemy, k: Shade, red: boolean) {
    const F = this.sim.player.fin, X = F && executionOf(F.id); if (X && X.dur - this.sim.player.t > 0.6) return; // Nobody can touch him yet, and there is nothing to answer.
    const A = e.act!, m = actOf(e)!, h = m.hits[A.n], left = h ? h.from - A.t : e.spawn.kind === 'archer' && A.id === 'shot' && !A.n ? T.archer.loose - A.t : -1; if (left <= 0) return;
    const g = glint(left, red ? 'red' : 'white'), P = this.sim.player.p, s = this.size(e), chest = { x: e.p.x, y: e.p.y + 1.3 * s, z: e.p.z }; if (g <= 0 && !red) return; if (this.sim.world.ray({ x: P.x, y: P.y + 1.5, z: P.z }, chest) < 0.98) return;
    const sword = k.has && e.spawn.kind !== 'archer' && A.id !== 'charge' && A.id !== 'stamp', f = this.facing(e), q = k.edge, x = sword ? q[0] + (q[3] - q[0]) * 0.55 : chest.x + f.x * 0.5, y = sword ? Math.min(e.p.y + 1.6 * s, Math.max(e.p.y + 0.7, q[1] + (q[4] - q[1]) * 0.55)) : e.p.y + (e.spawn.kind === 'hound' ? 0.8 : 1.45 * s), z = sword ? q[2] + (q[5] - q[2]) * 0.55 : chest.z + f.z * 0.5;
    // A red blade smoulders from the start, so that it is known early; the moment is told by the cross alone.
    if (sword) this.tells.gleam(q, k.mid, red ? Math.min(0.3, A.t * 0.6) + g * 0.35 : g, Math.min(1, Math.max(0, 1.15 - (left - PEAK) / 0.3)), red); if (red || !e.common || this.next === e.id) this.tells.star(x, y, z, g, Math.max(0, (left - PEAK) / 0.3), red, (red ? 0.95 : 0.7) * (s > 1.2 ? 1.25 : 1));
  }
  /** A foe's blow comes down, whether or not it finds anyone. */
  private lands(e: Enemy, id: string, h: Hit, s: number) {
    const f = this.facing(e), w = weight(h.stop, h.push), y = e.p.y;
    if (e.spawn.kind === 'brute' && (h.way === 'down' || h.way === 'round')) { const g = this.ground(h.way === 'down' ? { x: e.p.x + f.x * h.reach * 0.8, y, z: e.p.z + f.z * h.reach * 0.8 } : e.p); if (!g) return; const k = h.way === 'down' ? 1 : 0.82; this.crack(g, 3.4 * k, 12); this.spray.skirt(g, UP, Math.round(30 * k), 7.5 * k, 0.85, 1.3, 0.5, g.y, 0.4); this.spray.chips(g, UP, Math.round(30 * k), 8 * k, 0.8, g.y, 0.11); this.spray.coals(g, 12, 1.2, 0.3, 0.8, EMBER, 2.6); this.wave(g, 6 * k); this.shock.hit(g, 0.4 * k, 0.2); this.flash({ x: g.x, y: g.y + 0.5, z: g.z }, HOT, 14, 0.16); }
    else if (id === 'charge') { const g = this.low(e.p), back = { x: -f.x, y: 0.4, z: -f.z }; this.spray.puff(g, back, 16, 6.5, 0.7, 0.9, 1, 0.5, y, undefined, 0.4); this.spray.chips(g, back, 18, 8, 0.7, y, 0.08); this.crack(g, 2.2, 10); }
    else if (id === 'sweep') this.spray.skirt(this.low(e.p), UP, 14, 3.6, 0.4, 0.6, 0.2, y, 1.1); else if (h.way === 'thrust' || w > 0.35) this.spray.puff(this.low(e.p), { x: -f.x, y: 0.2, z: -f.z }, 5, 2, 0.6, 0.4 * s, 0.7, 0.3, y);
  }

  // --- what met what --------------------------------------------------------
  /** Steel on steel: a sheaf of sparks along the blow, a white-hot point, and light on both bodies. */
  private steel(p: V3, d: V3, k: number, floor: number) { const S = this.spray; S.sparks(p, d, Math.round(26 + 60 * k), 7 + 8 * k, 0.5, 0.46, STEEL, floor); S.sparks(p, d, Math.round(10 + 22 * k), 3.2, 1.5, 0.75, SHED, floor); S.flare(p, 0.14 + 0.1 * k, 0.045, HOT, 1.6); this.flash(p, HOT, 5 + 9 * k, 0.07 + k * 0.03); }
  /** Where his edge and this one's really cross, if they are near enough to have met; else halfway between the two men. */
  private crossed(o: Enemy | undefined, y: number): V3 {
    const m = this.between(o, y), k = o && this.foes.get(o.id); if (!k?.has || !this.armed) return m; let best = 0.45, at = m; const A = this.mine, B = k.edge; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const u = i / 12, v = j / 12, x = A[0] + (A[3] - A[0]) * u, h = A[1] + (A[4] - A[1]) * u, z = A[2] + (A[5] - A[2]) * u, X = B[0] + (B[3] - B[0]) * v, H = B[1] + (B[4] - B[1]) * v, Z = B[2] + (B[5] - B[2]) * v, d = Math.hypot(x - X, h - H, z - Z); if (d < best) { best = d; at = { x: (x + X) / 2, y: (h + H) / 2, z: (z + Z) / 2 }; } } return at;
  }
  /** A blade through a body: blood along the cut, and no light. A blow that kills opens far more than one that wounds. */
  private shade(o: Enemy, p: V3, d: V3, k: number, dies = false, way: Way = 'thrust') { if (o.state === 'launch' && !dies && this.sim.player.sky) this.gore.rained(o, p, d, k); if (this.theirs(o)) { this.gore.slashed(o, p, d, k, dies); if (dies) this.spray.puff(p, d, 4, 4 + k * 2, 0.5, 0.26, 0.4, 0.3, o.p.y, MIST); return; } this.gore.wound(o, p, d, k, way, dies); this.spray.puff(p, d, dies ? 8 + Math.round(k * 4) : 4, dies ? 3.8 + k * 2 : 2.6, 0.6, dies ? 0.3 : 0.2, 0.34, dies ? 0.36 : 0.26, o.p.y, MIST); }
  /** A brute's hide: horn and dust, and no light. Turned aside, it rings a little. */
  private hide(p: V3, d: V3, k: number, floor: number, turned: boolean) { const S = this.spray, back = { x: -d.x * 0.5, y: 0.55, z: -d.z * 0.5 }; S.chips(p, turned ? back : d, Math.round(8 + 20 * k), 3.5 + 3.5 * k, 0.8, floor, 0.055, [0.075, 0.062, 0.055]); S.puff(p, turned ? back : d, 4 + Math.round(6 * k), 2.2 + 2 * k, 0.8, 0.38 + 0.2 * k, 0.6, 0.45, floor); if (turned) S.sparks(p, back, Math.round(5 + 8 * k), 6, 0.6, 0.28, STEEL, floor, 1.1); else this.gore.burst(p, d, 0.2 + k * 0.4, floor); }
  private hurt(p: V3, by: string | undefined, way: Way | undefined, stop: number) {
    const o = by ? this.foe(by) : undefined, d = o && way ? along(way, o.yaw) : { x: 0, y: 0.6, z: 0 }, k = Math.min(1, 0.3 + (stop - 3) / 8), at = { x: p.x, y: p.y + 1.15, z: p.z }; // Cloth and dust are beaten out of him, never more than that.
    this.spray.puff(at, d, Math.round(5 + 7 * k), 3 + 3 * k, 0.6, 0.42, 0.6, 0.4, p.y); this.gore.burst(at, d, k * 0.35, p.y); if (o?.spawn.kind === 'brute') this.shock.hit(at, 0.35);
  }
  /** Each stop of a finisher is a harder contact than the last; the one that kills is the whole effect. */
  private finisher(o: Enemy, dies: boolean) {
    const P = this.sim.player, X = P.fin, f = this.look(), s = this.size(o), at = { x: o.p.x - f.x * 0.2, y: o.p.y + (X?.id === 'ground' ? 0.45 : 1.25 * s), z: o.p.z - f.z * 0.2 }; if (dies && this.foes.get(o.id)?.knelt) { this.struckDown(o, f, s); return; } if (dies) { this.shade(o, at, X?.id === 'ground' ? { x: f.x * 0.4, y: 1, z: f.z * 0.4 } : { x: f.x, y: 0.3, z: f.z }, 1, true, 'round'); this.spill(o, at, UP, 0.9, o.p.y); if (o.spawn.kind === 'brute') this.shock.hit(at, 0.7); return; }
    const F = FINISH[(X?.id ?? 'front1') as FinishId], last = !X || X.stop >= F.stops.length, d = last ? { x: f.x, y: 0.25, z: f.z } : along((X!.stop % 2 ? 'left' : 'right'), P.yaw); this.shade(o, at, d, last ? 1 : 0.65, last); if (X?.id === 'wall') this.slam(o.id, o.p, 'wall', last ? 16 : 10);
    if (o.spawn.kind === 'brute') this.shock.hit(at, last ? 0.9 : 0.3);
  }
  /** One of the many, where a level has a horde: `horde/` draws him, tears him and bleeds him, and only what lands on Dante is ours. */
  private theirs(o: Enemy | undefined) { return !!o && !!this.sim.level.horde && o.common && o.spawn.kind === 'umbra'; }
  /** Blood with no blade in it, from this one. */
  private spill(o: Enemy | undefined, p: V3, n: V3, k: number, floor: number) { if (!this.theirs(o)) this.gore.burst(p, n, k, floor); }
  /** One that dies with no blade in it: thrown, burnt or fallen. */
  private unmake(o: Enemy, d: V3, k: number) { const s = this.size(o); this.spill(o, { x: o.p.x, y: o.p.y + 1.1 * s, z: o.p.z }, { x: d.x, y: d.y + 0.2, z: d.z }, Math.min(1, k), o.p.y); }
  /** The shock that knocks the many down: the floor is broken outward from under him. */
  private roar(p: V3) { const g = this.low(p); this.gore.roar(p, T.streak.wave); this.crack(g, 4.6, 16); this.wave(g, T.streak.wave * 2.3); this.spray.skirt(g, UP, 26, 12, 0.6, 0.8, 0.34, p.y, 0.9); this.spray.chips(g, UP, 40, 9, 1, p.y, 0.1); this.shock.hit({ x: p.x, y: p.y + 0.8, z: p.z }, 1, 0.34); }
  private slam(id: string, p: V3, on: 'wall' | 'foe' | 'floor', speed: number) {
    const o = this.foe(id), s = o ? this.size(o) : 1, k = Math.min(1, speed / 18), S = this.spray;
    if (on === 'floor') { const g = this.low(p); S.skirt(g, UP, Math.round(14 + 14 * k), 3 + 4 * k, 0.6 * s, 1, 0.46, p.y, 0.35 * s); S.chips(g, UP, Math.round(6 + 14 * k), 3 + 4 * k, 0.8, p.y, 0.06); if (k > 0.35) this.crack(g, 1.1 + k * 1.2, 9); else this.scrape(p, 1, 0, 1.4, 0.8); this.spill(o, { x: p.x, y: p.y + 0.35, z: p.z }, UP, 0.25 + k * 0.4, p.y); return; }
    const chest = { x: p.x, y: p.y + 1.1 * s, z: p.z }; if (on === 'foe') { S.puff(this.low(p), UP, 2, 2, 2, 0.4, 0.5, 0.3, p.y); this.spill(o, chest, UP, 0.3 + k * 0.5, p.y); return; }
    const w = this.wall(chest); if (!w) { S.puff(this.low(p), UP, 4, 2.6, 2, 0.5, 0.6, 0.36, p.y); return; } const { at, n } = w, up = { x: n.x, y: 0.5, z: n.z };
    S.skirt(at, n, Math.round(18 + 18 * k), 4.5 + 4 * k, 0.65, 1.2, 0.5, p.y, 0.3); S.chips(at, up, Math.round(16 + 22 * k), 4 + 4.5 * k, 0.8, p.y, 0.09); S.puff(at, n, 7, 3.5 + 3 * k, 0.7, 0.7, 0.8, 0.3, p.y); if (!this.theirs(o)) this.gore.blood.wall(at, n, 0.9 + k * 0.8); this.spill(o, chest, n, 0.4 + k * 0.6, p.y);
    // Dust shaken loose from above comes down after.
    S.puff({ x: at.x + n.x * 0.2, y: at.y + 1.6, z: at.z + n.z * 0.2 }, { x: 0, y: -1, z: 0 }, 7, 1.6, 0.4, 0.5, 1.6, 0.3, p.y, undefined, 0.45); for (let q = 1.5 + k * 1.3; q > 0.5; q *= 0.7) if (this.backed(at, n, q * 0.45)) { this.scuffs.put(MARK.crack, at, 0, 1, 0, n.x, n.y, n.z, q, q, 14); break; } if (o?.spawn.kind === 'brute') this.shock.hit(at, 0.3 + 0.25 * k);
  }

  // --- judgment -------------------------------------------------------------
  /** All its fire has gone down to one coal at the breast. As it is let off, the black begins to leave it and the coal turns from red to gold. */
  private kneeling(e: Enemy, k: Shade, s: number, dt: number) {
    k.low = k.knelt ? k.low + dt : 0; k.knelt = true; const sunk = Math.min(1, k.low / 0.45), m = Math.min(1, Math.max(0, e.mercy)), f = this.facing(e), beat = 0.8 + 0.2 * Math.sin(this.sim.time * 2.6 + e.p.x); this.cores.put({ x: e.p.x + f.x * 0.2 * s, y: e.p.y + (1.3 - 0.34 * sunk) * s, z: e.p.z + f.z * 0.2 * s }, EMBERS, 0.105 * s, beat * (1.6 - 0.75 * sunk + 0.1 * m), m);
    k.leak += dt * (4 + 75 * m * m); for (; k.leak >= 1; k.leak--) if (m > 0.02) this.spray.lift(e.p, 1, 0.3 * s, 1.15 * s, 0.9 + m, 1.5, ASHES); else this.spray.coals({ x: e.p.x, y: e.p.y + 0.75 * s, z: e.p.z }, 1, 0.12, 0.15, 0.8, EMBER, 0.5);
    if (m > 0) this.cores.put(e.p, SHAFT, 5, m * m * 0.3);
  }
  /** What was let go rises, and a warm light from above stays a breath or two. No blow, no noise. */
  private resting(dt: number) {
    for (const g of this.gone) { g.t += dt; const u = g.t / REST, k = Math.min(1, 0.4 + g.t / 0.5) * Math.max(0, 1 - u) ** 0.8; this.cores.put(g.p, SHAFT, 5.4, k * 0.7); if (g.t < 1.3) { g.owed += dt * 260 * (1 - g.t / 1.3); for (; g.owed >= 1; g.owed--) this.spray.lift(g.p, 1, 0.32 * g.s, (1.3 + g.t * 0.5) * g.s, 1.7, 1.7, ASHES); } }
    while (this.gone.length && this.gone[0].t > REST) this.gone.shift();
  }
  /** One who might have been spared. The heaviest thing in the game to look at. */
  private struckDown(o: Enemy, f: V3, s: number) {
    const S = this.spray, y = o.p.y, at = { x: o.p.x, y: y + 0.95 * s, z: o.p.z }, g = this.low(o.p); this.shade(o, at, { x: f.x * 0.8, y: 0.45, z: f.z * 0.8 }, 1, true, 'down'); this.spill(o, at, UP, 1, y); this.crack(g, 3.2, 14); S.skirt(g, UP, 22, 6, 0.8, 1.1, 0.46, y, 0.4); S.chips(g, UP, 18, 6, 0.9, y, 0.08); this.shock.hit(at, 1, 0.32);
  }
  /** The one lamp: a contact takes it for a tenth of a second, then it goes back to what he holds, or to the light over the one he spared. */
  private lit(quiet: boolean) {
    // Never within a metre and a half of his back: so near, a lamp paints the whole of him one flat colour.
    const c = this.sim.player.p, lx = this.spot.x - c.x, lz = this.spot.z - c.z, ld = Math.hypot(lx, lz); if (ld < 1.5 && !this.close) { const y = this.sim.player.yaw, f = ld > 0.05 ? { x: lx / ld, z: lz / ld } : { x: -Math.sin(y), z: -Math.cos(y) }; this.spot.x = c.x + f.x * 1.5; this.spot.z = c.z + f.z * 1.5; }
    const h = this.hold.lamp, g = this.gone[this.gone.length - 1]; let power = this.glow; if (power < 0.05) power = 0; else this.lamp.position.copy(this.spot), this.lamp.color.copy(this.tone); if (quiet) { this.kindle(power); return; }
    if (h.power > power) { power = h.power; this.lamp.position.set(h.p.x, h.p.y, h.p.z); this.lamp.color.setRGB(h.c[0], h.c[1], h.c[2]).multiplyScalar(1 / Math.max(h.c[0], h.c[1], h.c[2])); }
    if (g) { const k = 24 * Math.max(0, 1 - g.t / REST); if (k > power) { power = k; this.lamp.position.set(g.p.x, g.p.y + 2.7, g.p.z); this.lamp.color.setRGB(PEACE[0], PEACE[1], PEACE[2]); } }
    const w = this.sim.rites.dooms.meets.live.length ? meetLight(this.sim.rites.dooms.meets.live) : null; if (w && w.power > power) { power = w.power; this.lamp.position.set(w.p.x, w.p.y, w.p.z); this.lamp.color.setRGB(w.c[0], w.c[1], w.c[2]); } this.kindle(power);
  }
  /** The lamp for figures, and the same light for the stone. */
  private kindle(power: number) { this.lamp.intensity = power; LAMP.at.value.copy(this.lamp.position); LAMP.glow.value.copy(this.lamp.color).multiplyScalar(power); }

  // --- where things are ------------------------------------------------------
  private paint(c: RGB, gain: number, life: number, lean: number, size: number, air = 0, on: Element | null = null): Paint { const q = on && on !== 'dark' ? HUE[on] : c; return { r: q[0], g: q[1], b: q[2], gain: gain * (on && on !== 'earth' && on !== 'dark' ? 1 : this.day * (on || Math.max(...c) > 2.2 /* a blow of theirs that he must see coming */ ? 1 : 0.16) /* Plain steel gives no light: what is seen of it is the edge itself, and the air it bends. */), life, lean, size, kind: on ? MATTER[on] : 0, air: this.shock.still ? 0 : air }; }
  private flash(p: V3, c: RGB, power: number, secs: number, close = false) { if (power < this.glow) return; this.close = close; this.spot.set(p.x, p.y, p.z); this.tone.setRGB(c[0], c[1], c[2]); this.glow = power; this.fade = 2.2 / secs; }
  private foe(id: string) { return this.sim.enemies.find(e => e.id === id); }
  private size(e: Enemy) { return e.spawn.kind === 'brute' ? 1.42 : e.spawn.kind === 'hound' ? 0.62 : 1; }
  private facing(e: Enemy) { return { x: -Math.sin(e.yaw), z: -Math.cos(e.yaw) }; }
  private look() { const y = this.sim.player.yaw; return { x: -Math.sin(y), y: 0, z: -Math.cos(y) }; }
  private away(o: Enemy): V3 { const P = this.sim.player.p, x = o.p.x - P.x, z = o.p.z - P.z, l = Math.hypot(x, z) || 1; return { x: x / l, y: 0.15, z: z / l }; }
  private blow(id: string, n: number): Hit { const m = heroMove(id as HeroMoveId) ?? /* thrown, or asked for: it lands as a thrust does */ heroMove('riposte'); return m.hits[Math.min(n, m.hits.length - 1)]; }
  /** The hit a foe is landing now, or the first of its move. */
  private landing(e: Enemy): Hit | undefined { const m = e.act ? movesOf(e)[e.act.id] : null; return m?.hits[Math.min(e.act!.n, m.hits.length - 1)]; }
  /** Where an edge meets this body: on the near side, at the height that way of striking finds. */
  private point(o: Enemy, way: Way): V3 { const a = this.away(o), s = this.size(o), r = T.enemy[o.spawn.kind].r * 1.15, y = way === 'down' ? 1.42 : way === 'up' ? 1.05 : way === 'round' ? 1.1 : 1.24; return { x: o.p.x - a.x * r, y: o.p.y + Math.min(1.65, y * s) * (this.foes.get(o.id)?.state === 'down' ? 0.35 : 1), z: o.p.z - a.z * r }; }
  /** Where two blades cross: before the hero, towards whoever struck. */
  private between(o: Enemy | undefined, y: number): V3 { const P = this.sim.player.p, a = o ? this.away(o) : this.look(); return { x: P.x + a.x * 0.8, y: P.y + y, z: P.z + a.z * 0.8 }; }
  private low(p: V3, up = 0.06): V3 { return { x: p.x, y: p.y + up, z: p.z }; }
  /** The floor here, unless it moves: a mark left on a ferry would stay behind in the air. */
  private ground(p: V3): V3 | null { const g = this.sim.world.ground(p.x, p.z, p.y + 0.6, 0.05); return g && p.y - g.y < 1.2 && !this.sim.level.movers.some(m => m.solid === g.s.id) ? { x: p.x, y: g.y, z: p.z } : null; }
  private firm(p: V3, r: number) { for (const [x, z] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const g = this.ground({ x: p.x + x, y: p.y, z: p.z + z }); if (!g || Math.abs(g.y - p.y) > 0.08) return false; } return true; }
  private crack(p: V3, size: number, life: number) { const g = this.ground(p); if (!g) return; if (field.lie) { this.touch.shatter(g, size); return; } /* there the stone itself breaks, for good */ for (let s = size; s > 0.5; s *= 0.6) if (this.firm(g, s * 0.42)) { this.scuffs.put(MARK.crack, g, 1, 0, 0, 0, 1, 0, s, s, life); return; } }
  private wave(p: V3, size: number) { const g = this.ground(p); if (!this.isEarth && g && this.firm(g, size * 0.4)) this.scuffs.put(MARK.wave, g, 1, 0, 0, 0, 1, 0, size, size, 0.6); }
  private scrape(p: V3, x: number, z: number, long: number, wide: number) { const g = this.ground(p); if (g && this.isEarth) { this.tread.tear(g, { x: g.x + x * long * 0.5, y: g.y, z: g.z + z * long * 0.5 }, 0.14, 0.7); this.turf.burst(g, { x: x * 0.8, y: 0.15, z: z * 0.8 }, 2, 0.16 * long); return; } if (g && this.firm(g, 0.35)) this.scuffs.put(MARK.scrape, g, x, 0, z, 0, 1, 0, long, wide, 7, 0.8); }
  /** Whether there is flat stone behind all of a mark on a wall: over the edge of a block or above it the mark would stand in the air. What the sim takes for a box may be drawn as living rock, a hand or a metre behind the box's face, and there none is put. */
  private backed(p: V3, n: V3, r: number) { const W = this.sim.world, x = -n.z, z = n.x; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) { const q = { x: p.x + x * a * r, y: p.y + b * r, z: p.z + z * a * r }; if (W.ray({ x: q.x + n.x * 0.3, y: q.y, z: q.z + n.z * 0.3 }, { x: q.x - n.x * 0.12, y: q.y, z: q.z - n.z * 0.12 }) >= 1) return false; } return !this.sim.level.solids.some(s => (s.round || s.hidden && (s.skin === 'rock' || s.skin === 'earth')) && Math.abs(p.x - s.c.x) < Math.hypot(s.h.x, s.h.z) + 0.1 && Math.abs(p.z - s.c.z) < Math.hypot(s.h.x, s.h.z) + 0.1 && Math.abs(p.y - s.c.y) < s.h.y); }
  /** The nearest stone round a body, and which way it faces. */
  private wall(p: V3): { at: V3; n: V3 } | null {
    const W = this.sim.world, L = 1.9, hit = (a: number) => W.ray(p, { x: p.x + Math.cos(a) * L, y: p.y, z: p.z + Math.sin(a) * L }); let best = 1, dir = 0; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, d = hit(a); if (d < best) { best = d; dir = a; } } if (best >= 1) return null;
    // Two rays either side of the shortest give the face, whichever way it is turned.
    const spot = (a: number, d: number) => ({ x: p.x + Math.cos(a) * L * d, z: p.z + Math.sin(a) * L * d }), l = hit(dir - 0.25), r = hit(dir + 0.25); let nx = -Math.cos(dir), nz = -Math.sin(dir); if (l < 1 && r < 1) { const a = spot(dir - 0.25, l), b = spot(dir + 0.25, r), x = b.z - a.z, z = a.x - b.x, m = Math.hypot(x, z) || 1, s = x * nx + z * nz > 0 ? 1 : -1; nx = x / m * s; nz = z / m * s; }
    const c = spot(dir, best); return { at: { x: c.x + nx * 0.02, y: p.y, z: c.z + nz * 0.02 }, n: { x: nx, y: 0, z: nz } };
  }
}
