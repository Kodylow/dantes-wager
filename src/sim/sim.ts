import type { Action, Blow, Chase, DeathCause, EnemySpawn, EnemyState, Hazard, HazardPhase, Input, IreBand, Level, MoveKind, PlayerState, Siege, SimEvent, SimpleEvent, Solid, Strikes, Surface, Trigger, V3, Verb, Wind } from './types.ts';
import { World, type Face } from './world.ts';
import { Guardians } from './guardians/index.ts';
import { Track, type MoverState } from './movers.ts';
import { Path } from './path.ts';
import { Ground } from './elements/ground.ts';
import { Hand } from './elements/hand.ts';
import { Matter, type MatterEvent } from './elements/matter.ts';
export type { MoverState } from './movers.ts';
import { angDiff, clamp, DT, fwd, hdist, exposed, inZone, lerp, rng, turn, v, yawOf } from './math.ts';
import { T } from './tuning.ts';
import { Flight } from './flight.ts';

export interface Player {
  p: V3; vel: V3; yaw: number; state: PlayerState; t: number; hp: number; ire: number; wrath: number;
  move: { kind: MoveKind; from: V3; to: V3; dur: number; arc: number; on: Solid | null } | null;
  climb: { s: Solid; nx: number; nz: number } | null;
  combo: number; attackHit: boolean; assisted: boolean; dive: V3 | null; /** The stream of air ridden, and how far leaned across it: -1 to 1. */ stream: string | null; lean: number; sinceHurt: number; inWind: boolean;
  /** The solid underfoot (the live one, for a mover), or null when not standing. */
  on: Solid | null;
  /** What the floor is: null on ordinary ground or off the ground. */
  surface: Surface['kind'] | null;
  /** 0 to 1. Sunk in mire: draw the body up to 1.4 m lower. Drowns at 1. */
  sink: number;
  /** 0 to 1. See T.cold for where each verb goes. */
  cold: number;
}
export interface Enemy {
  id: string; spawn: EnemySpawn; p: V3; yaw: number; state: EnemyState; t: number; hp: number; seen: number; speed: number; leg: number;
  /** A hound's lunge has already connected. */
  struck: boolean;
  /** Its last blow drew blood, so it is not open while it recovers. */
  landed: boolean;
  /** Umbra: cuts it will still turn aside before it answers. */
  guard: number;
  /** Blows taken in the present opening, when it last attacked, which way it circles, and how fast it is being driven back. */
  taken: number; /** Seconds it will still hang back after being cut. */ wary: number; /** Going round something: -1 or 1 by which hand, 0 when the way is open; and how long it has been held up. */ skirt: number; balk: number; last: number; side: number; push: { x: number; z: number };
}
/** A shot in flight. `returned` after being parried. */
export interface Arrow { id: number; p: V3; vel: V3; from: V3; shooter: string; dmg: number; t: number; returned: boolean }
/** `left`: seconds until the phase changes. */
export interface HazardState { id: string; hazard: Hazard; phase: HazardPhase; left: number }
export interface SiegeState { id: string; siege: Siege; on: boolean; t: number; wave: number; next: number }
/** `s` and `u`: metres along the path of the pursuer and the player. */
export interface ChaseState { id: string; chase: Chase; on: boolean; s: number; u: number; p: V3; yaw: number; path: Path }
interface Snap {
  p: V3; yaw: number; clock: number; fired: Set<string>; seen: Set<string>; armed: Map<string, number>; off: Set<string>; strikes: Map<string, number>;
  woken: Set<string>; taken: Set<Verb>; objective: string; movers: [number, number][]; sieges: [number, number][]; ground: ReturnType<Ground['save']>; matter: ReturnType<Matter['save']>;
}
export interface Strike { p: V3; t: number; dur: number; r: number; dmg: number; what?: Strikes['what'] }
type Btn = 'jump' | 'attack' | 'parry' | 'dodge' | 'interact';
const BTNS: Btn[] = ['jump', 'attack', 'parry', 'dodge', 'interact'];

export class Sim {
  level: Level; world: World; player: Player; enemies: Enemy[]; strikes: Strike[] = [];
  tick = 0; time = 0; hitstop = 0; objective = ''; hint = ''; done = false; deaths = 0;
  /** While set, gameplay is frozen until the front end (or bot) calls endCutscene. */
  cutscene: string | null = null;
  fired = new Set<string>(); seenScenes = new Set<string>();
  events: SimEvent[] = [];
  /** Sense is held (and has not been taken away): false things are to be drawn as false. */
  sensing = false;
  movers: MoverState[] = []; hazards: HazardState[] = []; sieges: SiegeState[] = []; chases: ChaseState[] = []; arrows: Arrow[] = [];
  /** Ids of solids that are absent now: switched off or fallen away. Do not draw them. */
  hidden = new Set<string>();
  /** False solids that are giving way: id to progress, 0 to 1. */
  crumbling = new Map<string, number>();
  /** Triggers counting down their `delay`: id to seconds left. */
  armed = new Map<string, number>();
  /** Verbs the story has taken. Ask `can(verb)`, which also knows about cold. */
  taken = new Set<Verb>();
  /** Why the player last died, and the id given to an `ending` action. */
  cause: DeathCause = ''; ending: string | null = null;
  /** Answers given in scenes, by scene id. Carried from level to level by the game. */
  choices: Record<string, string>;
  /** Beasts won by the right act. See docs/GUARDIANS.md. */
  guardians: Guardians;
  /** Recent deaths; each checkpoint reached forgives one. From the second on, blows hurt less and cuts bite deeper, and in the end guards stop turning them: the player is learning, not failing. */
  struggle = 0;
  /** Ground that catches fire: `level.tinder`. Powers may `ignite` and `douse` it. */
  ground: Ground;
  /** Loose fire, water, ice, stone and steam, and the hand that takes hold of them. */
  matter: Matter; hand: Hand;
  readonly flight: Flight;
  /** Level clock. Unlike `time` it goes back to the checkpoint on death, so movers, jets and wind stay in step. */
  clock = 0;
  private rand: () => number;
  private held: Record<Btn, boolean> = { jump: false, attack: false, parry: false, dodge: false, interact: false };
  private buf: Record<Btn, number> = { jump: 0, attack: 0, parry: 0, dodge: 0, interact: 0 };
  private coyote = 0; private regrab = 0; private lastWall: Solid | null = null; private stepDist = 0; private token = 0; private phrase = 0; private gaze = 0; private mercy = 0; private stale = 0; private tired = false; private jarred = false;
  private cp: { p: V3; yaw: number }; private strikeOn = new Map<string, number>(); private gusting = false;
  private off = new Set<string>(); private viewed = new Set<string>(); private woken = new Set<string>(); private tracks = new Map<string, { track: Track; m: MoverState }>(); private snap!: Snap; private cpWanted = true; /** Speed of the deck last jumped from: steering in the air is against it, not the shore. */ private deck = v(); /** The weight an aimed leap was reckoned with, kept until it lands. */ private weight = 1; private lastGust = { w: v(), t: -9 }; private scenedBy = '';
  private fallen = new Map<string, number>(); private solidIds = new Set<string>(); private siegeGroups: Set<string>; private bruised = 0; private burnBeat = 0; private shot = 0; private shots = 0;

  constructor(level: Level, seed = 1, choices: Record<string, string> = {}) {
    this.choices = { ...choices };
    this.level = level; this.world = new World(level.solids, level.movers.map(m => m.solid)); this.rand = rng(seed);
    this.cp = { p: { ...level.spawn }, yaw: level.yaw };
    this.player = this.freshPlayer();
    this.enemies = level.enemies.map(s => this.freshEnemy(s));
    for (const o of level.solids) { this.solidIds.add(o.id); if (o.off) { this.off.add(o.id); this.hidden.add(o.id); } }
    for (const o of [...level.movers, ...level.hazards, ...level.surfaces, ...level.colds, ...level.gravities ?? [], ...level.streams ?? []]) if (o.off) this.off.add(o.id);
    for (const o of [...level.sieges, ...level.chases, ...(level.tinder ?? []).filter(t => !t.lit)]) this.off.add(o.id);
    this.siegeGroups = new Set(level.sieges.map(x => x.group));
    for (const m of level.movers) {
      const track = new Track(m, level.solids.find(o => o.id === m.solid)!), clock = m.phase ?? 0, c = track.at(clock);
      const st: MoverState = { id: m.id, solid: m.solid, mover: m, c, prev: { ...c }, vel: v(), travel: 0, on: !m.off, clock };
      this.movers.push(st); this.tracks.set(m.solid, { track, m: st }); this.world.place(m.solid, c);
    }
    this.ground = new Ground(level.tinder, seed);
    this.matter = new Matter({ world: this.world, ground: this.ground, windAt: p => this.windAt(p), cold: p => level.colds.some(z => this.isOn(z.id) && inZone(p, z.zone) && !z.warm.some(w => inZone(p, w))), marks: () => { const P = this.player, safe = P.state === 'dead' || P.state === 'move' || P.state === 'dive' || P.state === 'dodge' && P.t > T.iFrom && P.t < T.iTo; return [{ id: 'hero', p: P.p, r: T.radius, h: T.height, safe }, ...this.live().map(e => ({ id: e.id, p: e.p, r: T.enemy[e.spawn.kind].r, h: T.height }))]; } }, level.springs, seed);
    this.hand = new Hand(this.matter);
    this.hazards = level.hazards.map(h => ({ id: h.id, hazard: h, phase: 'rest', left: 0 })); this.burn(false);
    this.sieges = level.sieges.map(x => ({ id: x.id, siege: x, on: false, t: 0, wave: 0, next: 0 }));
    this.chases = level.chases.map(x => { const path = new Path(x.path); return { id: x.id, chase: x, on: false, s: 0, u: 0, p: { ...x.path[0] }, yaw: path.yaw(0), path }; });
    this.snap = this.save(this.cp.p, this.cp.yaw); this.cpWanted = false;
    this.guardians = new Guardians(this, seed); this.flight = new Flight(this, level.streams ?? []);
  }
  private save(p: V3, yaw: number): Snap {
    return {
      p: { ...p }, yaw, clock: this.clock, fired: new Set(this.fired), seen: new Set(this.seenScenes), armed: new Map(this.armed), off: new Set(this.off), strikes: new Map(this.strikeOn),
      woken: new Set(this.woken), taken: new Set(this.taken), objective: this.objective, movers: this.movers.map(m => [m.clock, m.travel]), sieges: this.sieges.map(x => [x.t, x.wave]), ground: this.ground.save(), matter: this.matter.save(),
    };
  }
  private freshPlayer(): Player {
    return { p: { ...this.cp.p }, vel: v(), yaw: this.cp.yaw, state: 'air', t: 0, hp: T.hp, ire: 20, wrath: 0, move: null, climb: null, combo: 0, attackHit: false, assisted: false, dive: null, stream: null, lean: 0, sinceHurt: 99, inWind: false, on: null, surface: null, sink: 0, cold: 0 };
  }
  private freshEnemy(s: EnemySpawn): Enemy {
    return { id: s.id, spawn: s, p: { ...s.p }, yaw: s.yaw, state: s.dormant ? 'dormant' : 'idle', t: 0, hp: T.enemy[s.kind].hp, seen: 0, speed: 0, leg: 0, struck: false, landed: false, guard: T.guard.hits, taken: 0, wary: 0, skirt: 0, balk: 0, last: -9, side: s.id.charCodeAt(s.id.length - 1) % 2 ? 1 : -1, push: { x: 0, z: 0 } };
  }
  private emit(e: SimEvent) { this.events.push(e); }
  private at(t: SimpleEvent) { this.emit({ t, p: { ...this.player.p } }); }

  get band(): IreBand {
    const { ire, wrath } = this.player;
    return wrath > 0 ? 'wrath' : ire < T.ire.sullen ? 'sullen' : ire >= T.ire.low ? 'righteous' : 'calm';
  }
  get inCombat() { return this.enemies.some(e => e.state !== 'idle' && e.state !== 'dormant' && e.state !== 'dead'); }
  /** At a brink, with a following wind about to rise: a jump pressed a moment early waits for it. */
  private gathering(dx: number, dz: number) {
    const P = this.player; if (!dx && !dz || this.world.ground(P.p.x + dx * 1.7, P.p.z + dz * 1.7, P.p.y + T.step, 0.05)) return false;
    return this.level.winds.some(g => !this.blowing(g) && inZone(P.p, g.zone) && g.dir.x * dx + g.dir.z * dz > 0.5 && g.period - (this.clock + g.phase) % g.period < T.gather);
  }
  windAt(p: V3): V3 {
    const w = v();
    for (const g of this.level.winds) if (this.blowing(g) && inZone(p, g.zone)) { w.x += g.dir.x * g.strength; w.y += g.dir.y * g.strength; w.z += g.dir.z * g.strength; }
    return w;
  }
  blowing(g: Wind) { return (this.clock + g.phase) % g.period < g.on; }
  /** Is anything with an id (solid, mover, hazard, surface, cold, siege, chase) switched on? */
  isOn(id: string) { return !this.off.has(id); }
  /** May the player use this verb now? False when the story or the cold has taken it. */
  can(verb: Verb): boolean {
    const c = this.player.cold, k = T.cold;
    return !this.taken.has(verb) && !(verb === 'sprint' && c >= k.sprint || verb === 'attack' && c >= k.attack || verb === 'assist' && c >= k.assist);
  }
  /** The mover that a solid belongs to, if any. */
  moverOf(solid: string): MoverState | undefined { return this.tracks.get(solid)?.m; }
  /** Where a mover's solid will be centred `secs` from now. */
  foresee(solid: string, secs: number): V3 | null { const t = this.tracks.get(solid); return t ? t.m.on ? t.track.at(t.m.clock + secs) : { ...t.m.c } : null; }
  /** Share of the common weight that the player has here. */
  get gravity() { let g = 1; for (const z of this.level.gravities ?? []) if (z.g < g && this.isOn(z.id) && inZone(this.player.p, z.zone)) g = z.g; return g; }
  surfaceAt(p: V3): Surface | null { return this.level.surfaces.find(f => this.isOn(f.id) && inZone(p, f.zone)) ?? null; }
  endCutscene() { const id = this.cutscene; if (!id) return; this.seenScenes.add(id); this.viewed.add(id); this.cutscene = null;
    // A checkpoint saved as the scene began must remember it as seen, or nothing that waits on it could happen after a death.
    if (this.snap.fired.has(this.scenedBy)) this.snap.seen.add(id);
    this.triggers(); }

  /** What share of a blow lands, after deaths at this checkpoint. */
  get ease() { return Math.max(T.pity.least, 1 - T.pity.per * Math.max(0, this.struggle - T.pity.after)); }
  choose(scene: string, option: string) { this.choices[scene] = option; }
  get checkpoint(): V3 { return this.cp.p; }
  /** Advance exactly one 1/60 s tick. Returns the events it produced. */
  step(inp: Input): SimEvent[] { this.advance(inp); this.guardians.tick(inp); return this.events; }
  private advance(inp: Input): SimEvent[] {
    this.events = []; this.tick++; this.sensing = inp.sense && !this.cutscene && this.player.state !== 'dead' && this.can('sense');
    for (const b of BTNS) {
      if (inp[b] && !this.held[b]) this.buf[b] = T.buffer; else if (this.hitstop <= 0) this.buf[b] = Math.max(0, this.buf[b] - DT);
      this.held[b] = inp[b];
    }
    if (this.cutscene || this.done) return this.events;
    if (this.hitstop > 0) { this.hitstop--; return this.events; }
    this.time += DT; this.clock += DT;
    const P = this.player;
    P.t += DT; P.sinceHurt += DT; this.regrab -= DT; this.coyote -= DT; this.token -= DT; this.shot -= DT; this.bruised -= DT; this.mercy -= DT; this.stale -= DT; this.gaze = Number.isFinite(inp.look) ? inp.look! : P.yaw;
    if (P.state === 'dead') { if (P.t > 1.6) this.respawn(); return this.events; }
    this.moveSolids(); if ((P.state as PlayerState) === 'dead') return this.events;
    if (this.level.winds.length) { const w = this.windAt(P.p); if (w.x || w.z) this.lastGust = { w, t: this.time }; }
    if (this.level.springs || this.matter.bodies.length) this.handle(inp);
    this.movePlayer(inp);
    this.terrain();
    this.anger();
    this.moveEnemies();
    this.shafts();
    this.ruin();
    this.burn(true);
    this.dangers();
    this.encounters();
    if (P.p.y < this.level.killY) this.kill('fall');
    for (const [id, t] of this.armed) this.armed.set(id, t - DT);
    if ((P.state as PlayerState) !== 'dead') { this.triggers(); this.settle(); }
    return this.events;
  }
  private take(b: Btn) { if (this.buf[b] > 0) { this.buf[b] = 0; return true; } return false; }
  private set(s: PlayerState) { this.player.state = s; this.player.t = 0; }

  private get grounded() { const s = this.player.state; return s === 'ground' || s === 'dodge' || s === 'attack' || s === 'parry' || s === 'hurt'; }

  // --- moving and false solids ------------------------------------------------
  private moveSolids() {
    const P = this.player;
    for (const { m, track } of this.tracks.values()) {
      m.prev = m.c; if (!m.on) { m.vel = v(); continue; }
      const lap = track.lap(m.clock), h = this.world.solid(m.solid)!.h; m.clock += DT; const c = track.at(m.clock), was = m.c, d = v(c.x - was.x, c.y - was.y, c.z - was.z), oldTop = was.y + h.y;
      m.c = c; this.world.place(m.solid, c);
      if (m.mover.mode === 'reset' && track.lap(m.clock) !== lap) { m.prev = c; m.vel = v(); if (P.climb?.s.id === m.solid) this.letGo(); continue; }
      if (!d.x && !d.y && !d.z) { m.vel = v(); continue; }
      m.vel = v(d.x / DT, d.y / DT, d.z / DT); m.travel += Math.hypot(d.x, d.y, d.z);
      if (!this.world.present(m.solid)) continue;
      for (const e of this.enemies) if (e.state !== 'dead' && e.state !== 'dormant') {
        if (Math.abs(e.p.y - oldTop) < 0.12 && this.world.over(m.solid, e.p.x, e.p.z, 0.1)) { e.p.x += d.x; e.p.y += d.y; e.p.z += d.z; } else if (this.world.depth(m.solid, e.p, 0.4, 1.8, T.step) > 0) this.nudge(e, 0, 0);
      }
      if (P.state === 'dead') continue;
      if (P.state === 'move') { if (P.move!.on?.id === m.solid) for (const q of [P.move!.from, P.move!.to]) { q.x += d.x; q.y += d.y; q.z += d.z; } continue; }
      if (P.state === 'dive') continue;
      if (this.grounded && P.on?.id === m.solid) {
        P.p.x += d.x; P.p.y += d.y; P.p.z += d.z;
        if (d.y > 0 && this.world.ceiling(P.p.x, P.p.z, P.p.y + 0.5, 0.05) - P.p.y < T.crush) this.kill('crush');
      } else if (P.climb?.s.id === m.solid) {
        P.p.x += d.x; P.p.y += d.y; P.p.z += d.z;
        if (this.world.blocked(P.p.x, P.p.y + 0.1, P.p.z, 0.3, 1.6, P.climb.s)) { this.letGo(); this.squeeze(m); }
      } else this.shove(m, oldTop, d);
    }
  }
  /** A mover the player is not riding may scoop, press, hit or push them. */
  private shove(m: MoverState, oldTop: number, d: V3) {
    const P = this.player, h = this.world.solid(m.solid)!.h, top = m.c.y + h.y, bot = m.c.y - h.y;
    if (P.state === 'air' && oldTop <= P.p.y + 0.1 && top > P.p.y && this.world.over(m.solid, P.p.x, P.p.z, 0.2)) { P.p.y = top; return; }
    if (this.world.depth(m.solid, P.p, T.radius, T.height, this.grounded ? T.step : 0.1) <= 0) return;
    if (bot > P.p.y + T.step && this.world.over(m.solid, P.p.x, P.p.z, 0) && P.state !== 'climb') {
      if (bot > P.p.y + T.crush) { if (P.state === 'air') { const g = this.world.ground(P.p.x, P.p.z, P.p.y + 0.02); P.p.y = Math.max(g?.y ?? -Infinity, Math.min(P.p.y, bot - T.height)); P.vel.y = Math.min(P.vel.y, m.vel.y); } return; }
      if (d.y < 0) { this.kill('crush'); return; }
    }
    const hit = m.mover.hit, sp = Math.hypot(m.vel.x, m.vel.z), ox = P.p.x - m.c.x, oz = P.p.z - m.c.z, ol = Math.hypot(ox, oz) || 1;
    const toward = m.vel.x * ox + m.vel.z * oz > 0 || m.vel.y < -0.5;
    if (P.state === 'climb') this.letGo();
    if (hit && toward && this.bruised <= 0 && Math.hypot(sp, m.vel.y) > 0.4 && this.hurt(hit.damage, null, 'crush')) {
      this.bruised = 0.8; this.at('knock'); if ((P.state as PlayerState) === 'dead') return;
      const x = ox / ol + (sp ? m.vel.x / sp : 0), z = oz / ol + (sp ? m.vel.z / sp : 0), l = Math.hypot(x, z) || 1;
      P.vel = v(x / l * hit.knock, hit.knock * 0.45, z / l * hit.knock); P.assisted = false; this.set('air');
    }
    this.squeeze(m);
  }
  /** Push clear of a mover; if something else holds the player inside it, they are crushed. */
  private squeeze(m: MoverState) {
    const P = this.player, step = this.grounded ? T.step : 0.1; this.world.push(P.p, T.radius, T.height, step, m.solid); this.world.push(P.p, T.radius, T.height, step);
    if (this.world.depth(m.solid, P.p, T.radius, T.height, step) > 0.15 && !(m.c.y - this.world.solid(m.solid)!.h.y > P.p.y + T.crush)) this.kill('crush');
  }
  private letGo() { const P = this.player, c = P.climb; if (!c) return; this.regrab = T.regrab; this.lastWall = c.s; P.climb = null; P.vel = v(c.nx * 1.5, 0, c.nz * 1.5); P.assisted = false; this.set('air'); }
  /** False solids give way under the player. */
  private ruin() {
    const P = this.player, s = this.grounded ? P.on : P.state === 'climb' ? P.climb!.s : null;
    if (s?.lie && !this.fallen.has(s.id)) { this.fallen.set(s.id, 0); this.crumbling.set(s.id, 0); this.emit({ t: 'crumble', p: { ...P.p }, id: s.id, gone: false }); }
    for (const [id, t0] of this.fallen) {
      const o = this.world.solid(id)!, lie = o.lie!, t = t0 + DT; this.fallen.set(id, t);
      if (this.crumbling.has(id)) {
        if (t < lie.delay) { this.crumbling.set(id, t / lie.delay); continue; }
        this.crumbling.delete(id); this.present(id, false); if (P.climb?.s.id === id) this.letGo(); this.emit({ t: 'crumble', p: { ...o.c }, id, gone: true });
      } else if (t >= lie.delay + (lie.back ?? 6)) { this.world.enable(id, true); if (this.world.depth(id, P.p, T.radius, T.height, 0) > 0) { this.world.enable(id, false); continue; } this.fallen.delete(id); this.present(id, this.isOn(id)); }
    }
  }
  private present(id: string, on: boolean) { this.world.enable(id, on); if (on) this.hidden.delete(id); else this.hidden.add(id); }
  /** Mire, river and cold. */
  private terrain() {
    const P = this.player; if (P.state === 'dead') return;
    const f = this.grounded ? this.surfaceAt(P.p) : null; P.surface = f?.kind ?? null;
    if (f?.kind === 'mire' && f.sink !== 0 && Math.hypot(P.vel.x, P.vel.z) < 0.5) { P.sink += DT / (f.sink ?? T.mire.sink); if (P.sink >= 1) { P.sink = 1; return this.kill('mire'); } } else P.sink = Math.max(0, P.sink - DT / T.mire.free);
    const c = this.level.colds.find(z => this.isOn(z.id) && inZone(P.p, z.zone)), was = [this.can('sprint'), this.can('attack'), this.can('assist')];
    if (!c) P.cold = Math.max(0, P.cold - T.cold.fade * DT);
    else if (c.warm.some(w => inZone(P.p, w))) P.cold = Math.max(0, P.cold - T.cold.thaw * DT);
    else { const max = c.max ?? 1; P.cold = P.cold > max ? Math.max(max, P.cold - T.cold.fade * DT) : Math.min(max, P.cold + DT / c.secs); }
    (['sprint', 'attack', 'assist'] as const).forEach((verb, i) => { const on = this.can(verb); if (on !== was[i]) this.emit({ t: 'verb', p: { ...P.p }, verb, on }); });
  }

  // --- player ---------------------------------------------------------------
  private movePlayer(inp: Input) {
    const P = this.player; let mx = inp.mx, mz = inp.mz; if (!Number.isFinite(mx + mz)) mx = mz = 0; const m = Math.hypot(mx, mz);
    if (m > 1) { mx /= m; mz /= m; }
    const mag = Math.min(1, m), dx = m > 0.1 ? mx / mag : 0, dz = m > 0.1 ? mz / mag : 0;
    if (inp.sprint && !this.can('sprint')) inp = { ...inp, sprint: false };
    for (const b of ['jump', 'attack', 'parry', 'dodge'] as const) if (this.buf[b] > 0 && !this.can(b)) this.buf[b] = 0;
    if (P.sink > T.mire.held) this.buf.jump = this.buf.dodge = 0;
    switch (P.state) {
      case 'move': return this.scripted();
      case 'dive': return this.diving();
      case 'climb': return this.climbing(inp, dx, dz);
      case 'fly': return this.flight.step(inp, dx, dz, b => this.take(b));
      case 'dodge': if (P.t >= T.dodgeDur) this.set('ground'); break;
      case 'parry': if (P.t >= T.parryDur) { this.stale = T.parryRest; this.set('ground'); } break;
      case 'hurt': if (P.t >= T.hurtDur) this.set('ground'); break;
      case 'attack': this.attacking(dx, dz); break;
    }
    const cut = P.state === 'attack' ? T.attack[P.combo] : null, free = P.state === 'ground';
    if (free || cut && P.t >= cut.guard || P.state === 'hurt' && P.t >= T.hurtGuard) {
      if (this.take('dodge')) {
        const f = dx || dz ? { x: dx, z: dz } : { x: -fwd(P.yaw).x, z: -fwd(P.yaw).z };
        P.vel.x = f.x * T.dodgeV; P.vel.z = f.z * T.dodgeV; this.set('dodge'); this.at('dodge');
      } else if (P.wrath <= 0 && this.take('parry')) { this.tired = this.stale > 0; this.set('parry'); }
      else if ((free || cut && P.t >= (this.jarred ? cut.dur - DT * 1.5 : cut.cancel)) && this.take('attack')) this.startAttack(dx, dz);
    }
    if (P.state === 'ground') {
      const f = this.surfaceAt(P.p), ice = f?.kind === 'ice', slow = (f ? f.slow ?? (f.kind === 'mire' ? T.mire.slow : f.kind === 'river' ? T.river.slow : 1) : 1) * (1 - P.cold * T.cold.slow) * (1 - P.sink * 0.6);
      const sp = (inp.sprint ? T.sprint : T.walk) * slow, acc = (ice ? dx || dz ? T.ice.accel : T.ice.brake : T.accel) * DT;
      P.vel.x = approach(P.vel.x, dx * sp * mag, acc); P.vel.z = approach(P.vel.z, dz * sp * mag, acc);
      if (dx || dz) P.yaw = turn(P.yaw, yawOf(dx, dz), T.turn * DT);
      if ((dx || dz) && (inp.sprint || this.buf.jump > 0) && this.obstacle(dx, dz, this.buf.jump > 0)) { this.buf.jump = 0; return; }
      if (this.buf.jump > 0 && this.gathering(dx, dz)) { P.vel.x = P.vel.z = 0; this.buf.jump = T.buffer; }
      else if (this.take('jump')) { this.jump(dx, dz, inp.sprint); }
      else if (inp.sprint && P.sink <= T.mire.held && (dx || dz)) {
        const g = this.world.ground(P.p.x + dx * 0.55, P.p.z + dz * 0.55, P.p.y + T.step, 0.05);
        if (!g || g.y < P.p.y - 1.3) { // A gap that the feet span, such as the one round a lift, is run across.
          const far = this.world.ground(P.p.x + dx * 1.15, P.p.z + dz * 1.15, P.p.y + T.step, 0.05), over = !!far && far.y > P.p.y - T.step;
          if (!this.assist(dx, dz) && !ice && !over && (!g || g.y < P.p.y - 5)) { P.vel.x = P.vel.z = 0; } }
      }
    } else if (P.state === 'air') {
      this.flight.idle(); if (this.flight.enter(false)) return;
      if (!P.assisted) {
        const w = this.windAt(P.p), sp = inp.sprint ? T.sprint : T.walk;
        if (dx || dz) { P.vel.x = approach(P.vel.x, dx * sp + this.deck.x, T.airAccel * DT); P.vel.z = approach(P.vel.z, dz * sp + this.deck.z, T.airAccel * DT); }
        P.vel.x += w.x * DT; P.vel.z += w.z * DT; P.vel.y += w.y * DT;
      }
      if (this.coyote > 0 && this.take('jump')) this.jump(dx, dz, inp.sprint);
      const h = Math.hypot(P.vel.x, P.vel.z), ax = dx || (h > 1 ? P.vel.x / h : 0), az = dz || (h > 1 ? P.vel.z / h : 0);
      if ((ax || az) && this.regrab <= 0 && this.grab(ax, az)) return;
      if (h > 1) P.yaw = turn(P.yaw, yawOf(P.vel.x, P.vel.z), T.turn * DT);
    } else if (P.state === 'parry' || P.state === 'hurt') { P.vel.x *= 0.86; P.vel.z *= 0.86; }
    else if (P.state === 'dodge') { const k = P.t > 0.28 ? 0.86 : 0.985; P.vel.x *= k; P.vel.z *= k; }
    this.integrate();
  }

  private integrate() {
    const P = this.player, grounded = P.state !== 'air', prevY = P.p.y;
    if (grounded) {
      const w = this.windAt(P.p), f = this.surfaceAt(P.p), flow = f?.kind === 'river' ? f.flow : undefined; P.inWind = !!(w.x || w.z);
      // Feet hold at a brink: wind on the ground hampers, but never carries anyone over a deadly edge.
      if (P.inWind) { const l = Math.hypot(w.x, w.z), g = this.world.ground(P.p.x + w.x / l * 0.5, P.p.z + w.z / l * 0.5, P.p.y + T.step, 0.05); if (!g || g.y < P.p.y - 5) w.x = w.z = 0; }
      P.p.x += (P.vel.x + w.x * 0.12 + (flow?.x ?? 0)) * DT; P.p.z += (P.vel.z + w.z * 0.12 + (flow?.z ?? 0)) * DT;
      this.world.push(P.p, T.radius, T.height, T.step);
      const g = this.world.ground(P.p.x, P.p.z, P.p.y + T.step + 0.02);
      if (g && g.y >= P.p.y - T.step - 0.05) {
        P.p.y = g.y; P.vel.y = 0; P.on = g.s;
        this.stepDist += Math.hypot(P.vel.x, P.vel.z) * DT;
        if (this.stepDist > 2.1 && P.state === 'ground') { this.stepDist = 0; this.at('step'); }
      } else { this.set('air'); P.vel.y = 0; P.assisted = false; this.coyote = T.coyote; }
      return;
    }
    // In the air: sideways first, at the old height, then straight up or down. Testing walls at the new height would mistake a floor just passed through for a wall.
    P.on = null; P.vel.y = Math.max(-60, P.vel.y - T.gravity * (P.assisted ? this.weight : this.gravity) * DT); P.p.x += P.vel.x * DT; P.p.z += P.vel.z * DT;
    if (this.world.push(P.p, T.radius, T.height, 0.1) && P.assisted) P.assisted = false;
    if (P.vel.y > 0) {
      const roof = this.world.ceiling(P.p.x, P.p.z, prevY + 1.1) - T.height; P.p.y = prevY + P.vel.y * DT;
      if (P.p.y > roof) { P.p.y = Math.max(Math.min(prevY, P.p.y), roof); P.vel.y = 0; }
      return;
    }
    P.p.y += P.vel.y * DT; const g = this.world.ground(P.p.x, P.p.z, prevY + 0.1);
    if (g && P.p.y <= g.y) {
      const speed = -P.vel.y; P.p.y = g.y; P.vel.y = 0; P.assisted = false; P.on = g.s; this.deck = v(); const m = this.moverOf(g.s.id); if (m?.on) { P.vel.x -= m.vel.x; P.vel.z -= m.vel.z; } this.set('ground'); this.emit({ t: 'land', p: { ...P.p }, speed });
      if (speed > T.deathFall) this.kill('fall'); else if (speed > T.hurtFall) this.hurt(Math.round((speed - T.hurtFall) * 8), null, 'fall');
    }
  }

  private jump(dx: number, dz: number, sprint: boolean) {
    const P = this.player;
    for (const l of this.level.leaps) if (inZone(P.p, l.zone)) {
      this.dive(l.to); return;
    }
    if (this.flight.enter(true)) return;
    if ((dx || dz) && this.assist(dx, dz, true)) return;
    const m = P.on && P.state === 'ground' ? this.moverOf(P.on.id) : undefined;
    P.vel.y = T.jumpV; P.assisted = false; this.coyote = 0;
    if (dx || dz) { const s = (sprint ? T.sprint : T.walk) * (1 - P.cold * T.cold.slow); P.vel.x = dx * s; P.vel.z = dz * s; }
    this.deck = m?.on ? v(m.vel.x, 0, m.vel.z) : v();
    if (m?.on) { P.vel.x += m.vel.x; P.vel.y += Math.max(0, m.vel.y); P.vel.z += m.vel.z; }
    this.set('air'); this.at('jump');
  }
  /** Aim a leap at the best landing. A tailwind stretches it only when the player pressed jump: leaping on the wind takes nerve. */
  assist(dx: number, dz: number, pressed = false): boolean {
    if (!this.can('assist')) return false;
    const P = this.player, ahead = this.world.ground(P.p.x + dx * 1.7, P.p.z + dz * 1.7, P.p.y + T.step, 0.05);
    if (ahead && ahead.y > P.p.y - 0.9) return false;
    const now = this.windAt(P.p), late = pressed && !now.x && !now.z && this.time - this.lastGust.t < T.lateGust, w = late ? this.lastGust.w : now, tail = clamp((w.x * dx + w.z * dz) / 20, -0.5, pressed ? 0.6 : 0);
    // Lighter bodies go further and higher from the same spring.
    const g = this.gravity, far = 1 / Math.sqrt(g), rise = T.jumpV ** 2 / (2 * T.gravity), up = T.leapUp + rise * (1 / g - 1) * 0.8;
    const got = this.landing(dx, dz, { min: T.leapMin, max: T.leapMax * (1 + tail) * far, up, down: T.leapDown, cone: T.leapCone, ideal: 4 * far, time: dy => airTime(dy, g) });
    if (!got) return false;
    const to = got.to, t = airTime(to.y - P.p.y, g);
    P.vel = { x: (to.x - P.p.x) / t, y: T.jumpV, z: (to.z - P.p.z) / t }; this.weight = g;
    P.assisted = true; P.yaw = yawOf(P.vel.x, P.vel.z); this.coyote = 0; this.set('air'); this.at('leap'); return true;
  }
  /** The best place to come down, roughly the way the player is heading. `time`: seconds in the air for a landing that much higher. */
  landing(dx: number, dz: number, o: { min: number; max: number; up: number; down: number; cone: number; ideal: number; time: (dy: number) => number }): { to: V3; on: Solid } | null {
    const P = this.player, here = this.world.ground(P.p.x, P.p.z, P.p.y + 0.1)?.s; let best: { to: V3; on: Solid } | null = null, bs = Infinity;
    for (let d = o.min; d <= o.max; d += 0.6) this.world.tops(P.p.x + dx * d, P.p.z + dz * d, 2.2, (x, y, z, s) => {
      if (s === here || s.lie && this.sensing) return;
      // A platform on the move: aim at where it will be when the leap comes down.
      const tr = this.tracks.get(s.id);
      if (tr?.m.on) { const x0 = x, y0 = y, z0 = z; for (let i = 0, t = 0.6; i < 3; i++) { const q = tr.track.at(tr.m.clock + t); x = x0 + q.x - tr.m.c.x; y = y0 + q.y - tr.m.c.y; z = z0 + q.z - tr.m.c.z; t = o.time(y - P.p.y); } }
      const ex = x - P.p.x, ez = z - P.p.z, dist = Math.hypot(ex, ez), dy = y - P.p.y;
      if (dist < o.min || dist > o.max || dy > o.up || dy < -o.down) return;
      const ang = Math.acos(clamp((ex * dx + ez * dz) / dist, -1, 1)); if (ang > o.cone) return;
      const score = ang * 6 + Math.abs(dist - o.ideal) * 0.35 + Math.abs(dy) * 0.4;
      if (score >= bs || this.world.blocked(x, y, z, 0.25, 1.6, s)) return;
      const top = this.world.ground(x, z, y + 1.5, 0.05); if (top && top.s !== s && top.y > y + 0.05) return;
      best = { to: { x, y, z }, on: s }; bs = score;
    });
    return best;
  }
  // --- what flight needs of the body ---
  soar() { const P = this.player; P.assisted = false; P.on = null; this.coyote = 0; this.set('fly'); this.at('fly'); }
  drop(vel: V3, aimed: boolean) { const P = this.player; P.vel = vel; P.assisted = aimed; this.weight = 1; this.deck = v(); this.set('air'); }
  mark(t: SimpleEvent) { this.at(t); }
  /** Is there a wall there that hands can hold? With `take`, hold it. */
  catchWall(dx: number, dz: number, take = false): boolean { const h = Math.hypot(dx, dz) || 1, f = this.can('climb') ? this.world.face(this.player.p, dx / h, dz / h, T.grabReach) : null; if (!f?.s.climb) return false; if (take) this.attach(f); return true; }
  private script(kind: MoveKind, to: V3, dur: number, arc: number, on: Solid | null = null) {
    const P = this.player; P.move = { kind, from: { ...P.p }, to, dur, arc, on }; P.vel = v(); P.climb = null; this.set('move');
    this.at(kind === 'takedown' ? 'takedown' : kind === 'vault' || kind === 'hop' ? 'vault' : kind === 'mantle' ? 'mantle' : 'grab');
  }
  private standAt(f: Face, inset: number): V3 { const P = this.player, k = f.dist + inset; return { x: P.p.x - f.nx * k, y: f.top, z: P.p.z - f.nz * k }; }
  private clear(p: V3) { return !this.world.blocked(p.x, p.y + 0.02, p.z, 0.25, 1.6); }
  /** Ground contact with something in the way: vault it, hop on it, mantle it or start climbing. */
  private obstacle(dx: number, dz: number, jumping: boolean): boolean {
    const P = this.player, f = this.world.face(P.p, dx, dz, 0.75); if (!f) return false;
    const rise = f.top - P.p.y; P.yaw = yawOf(-f.nx, -f.nz);
    if (rise <= T.vaultMax && f.thick < 1.3) {
      const over = this.standAt(f, f.thick + 0.7), g = this.world.ground(over.x, over.z, P.p.y + 0.5);
      if (g && Math.abs(g.y - P.p.y) < 0.6 && !this.world.blocked(over.x, g.y, over.z, 0.3, 1.6)) { this.script('vault', { ...over, y: g.y }, 0.42, f.top - Math.max(P.p.y, g.y) + 0.15, g.s); P.vel = { x: dx * T.sprint, y: 0, z: dz * T.sprint }; return true; }
    }
    const top = this.standAt(f, 0.45);
    if (rise <= T.mantleMax && this.clear(top)) { this.script(rise <= T.vaultMax ? 'hop' : 'mantle', top, rise <= T.vaultMax ? 0.28 : 0.55, rise <= T.vaultMax ? 0.25 : 0, f.s); return true; }
    if (f.s.climb && this.can('climb')) { this.attach(f); return true; }
    if (jumping && rise <= T.wallrunMax && this.clear(top)) { this.script('mantle', top, 0.8, 0, f.s); return true; }
    return false;
  }
  private attach(f: Face) {
    const P = this.player; P.p.x += f.nx * (0.42 - f.dist); P.p.z += f.nz * (0.42 - f.dist);
    P.climb = { s: f.s, nx: f.nx, nz: f.nz }; P.vel = v(); P.assisted = false; P.yaw = yawOf(-f.nx, -f.nz); this.set('climb'); this.at('grab');
  }
  private grab(dx: number, dz: number): boolean {
    const P = this.player; if (P.vel.y > 5) return false; if (P.vel.y < -T.deathFall) return false; // no hand can hold a fall that would kill
    const f = this.world.face(P.p, dx, dz, T.grabReach, this.regrab > 0 ? this.lastWall ?? undefined : undefined); if (!f) return false;
    const rise = f.top - P.p.y, top = this.standAt(f, 0.45);
    if (rise > 0.45 && rise < 2.3 && this.clear(top)) { P.yaw = yawOf(-f.nx, -f.nz); this.script('mantle', top, 0.3 + rise * 0.12, 0, f.s); return true; }
    if (f.s.climb && this.can('climb')) { this.attach(f); return true; }
    return false;
  }
  private climbing(inp: Input, dx: number, dz: number) {
    const P = this.player, c = P.climb!;
    if (!this.can('climb')) return this.letGo();
    if (this.take('dodge')) { this.regrab = T.regrab; this.lastWall = c.s; P.climb = null; P.vel = { x: c.nx, y: 0, z: c.nz }; this.set('air'); return; }
    const into = -(dx * c.nx + dz * c.nz), a = this.world.along(c.s, c.nx, c.nz, P.p), side = dx * a.tx + dz * a.tz;
    if (this.take('jump')) {
      if (into < 0.4) {
        const jx = into < -0.3 || !side ? (dx || c.nx) : a.tx * Math.sign(side) * 0.85 + c.nx * 0.5, jz = into < -0.3 || !side ? (dz || c.nz) : a.tz * Math.sign(side) * 0.85 + c.nz * 0.5, l = Math.hypot(jx, jz);
        this.regrab = 0.12; this.lastWall = c.s; P.climb = null; P.yaw = yawOf(jx, jz);
        P.p.x += c.nx * 0.05; P.p.z += c.nz * 0.05;
        if (!this.assist(jx / l, jz / l, true)) { P.vel = { x: jx / l * T.sprint, y: T.jumpV * 0.9, z: jz / l * T.sprint }; P.assisted = false; this.set('air'); this.at('jump'); }
        return;
      }
      P.vel.y = 6.5;
    }
    const w = this.windAt(P.p); P.inWind = !!(w.x || w.y || w.z); const k = P.inWind ? 0.35 : 1;
    P.vel.y = Math.max(0, P.vel.y - 20 * DT);
    const old = { ...P.p };
    P.p.y += (into > 0.2 ? T.climbUp * (inp.sprint ? 1.25 : 1) : into < -0.2 ? -T.climbDown : 0) * k * DT + P.vel.y * DT;
    const floor = this.world.ground(P.p.x, P.p.z, old.y + 0.05); if (floor && P.p.y < floor.y) P.p.y = floor.y;
    let off = a.off + (Math.abs(side) > 0.3 ? Math.sign(side) * T.climbSide * k * DT : 0);
    if (Math.abs(off) > a.half) {
      const s = Math.sign(off), nx = a.tx * s, nz = a.tz * s, b = this.world.along(c.s, nx, nz, P.p);
      const np = { x: c.s.c.x + nx * (b.depth + 0.42) + c.nx * (b.half - 0.05), y: P.p.y, z: c.s.c.z + nz * (b.depth + 0.42) + c.nz * (b.half - 0.05) };
      if (Math.abs(side) > 0.3 && !this.world.blocked(np.x, np.y, np.z, 0.3, 1.7, c.s)) { P.p = np; c.nx = nx; c.nz = nz; P.yaw = yawOf(-nx, -nz); return; }
      off = s * a.half;
    }
    P.p.x = c.s.c.x + c.nx * (a.depth + 0.42) + a.tx * off; P.p.z = c.s.c.z + c.nz * (a.depth + 0.42) + a.tz * off;
    if (this.world.blocked(P.p.x, P.p.y + 0.1, P.p.z, 0.3, 1.6, c.s)) { P.p = { ...old }; P.vel.y = 0; }
    this.stepDist += Math.abs(P.p.y - old.y) + Math.hypot(P.p.x - old.x, P.p.z - old.z);
    if (this.stepDist > 0.8) { this.stepDist = 0; this.at('grab'); }
    const top = c.s.c.y + c.s.h.y, bot = c.s.c.y - c.s.h.y;
    if (P.p.y + 1.45 >= top) {
      const to = { x: P.p.x - c.nx * 0.87, y: top, z: P.p.z - c.nz * 0.87 };
      if (into > 0.2 && this.clear(to)) return this.script('mantle', to, 0.5, 0, c.s);
      if (into > 0.2) { const f = this.world.face({ ...P.p, y: P.p.y + 0.6 }, -c.nx, -c.nz, 0.9, c.s); if (f?.s.climb) { P.p.y += 0.6; return this.attach(f); } }
      P.p.y = top - 1.45;
    }
    if (P.p.y + 1.6 < bot) P.p.y = bot - 1.6;
    const g = this.world.ground(P.p.x, P.p.z, old.y + 0.05);
    if (g && P.p.y <= g.y) { P.p.y = g.y; if (into < -0.2 || top - g.y < 1.45) { P.climb = null; this.set('ground'); } }
  }
  private scripted() {
    const P = this.player, m = P.move!, u = Math.min(1, P.t / m.dur);
    // A mantle goes up first, then over the lip.
    const h = m.kind === 'mantle' ? Math.max(0, (u - 0.55) / 0.45) : u, y = m.kind === 'mantle' ? Math.min(1, u / 0.7) : u;
    P.p.x = lerp(m.from.x, m.to.x, h); P.p.z = lerp(m.from.z, m.to.z, h); P.p.y = lerp(m.from.y, m.to.y, y) + Math.sin(u * Math.PI) * m.arc;
    if (u >= 1) { P.p = { ...m.to }; P.move = null; P.on = m.on; this.set('ground'); }
  }
  dive(to: V3) {
    const P = this.player; if (P.state === 'dead') return; P.climb = null; P.on = null; P.assisted = false;
    P.dive = { ...to }; P.move = { kind: 'vault', from: { ...P.p }, to: { ...to }, dur: Math.max(0.9, Math.sqrt(2 * Math.max(1, P.p.y - to.y) / T.gravity) * 1.15), arc: 0, on: null };
    P.yaw = yawOf(to.x - P.p.x, to.z - P.p.z); this.set('dive'); this.at('dive');
  }
  private diving() {
    const P = this.player, m = P.move!, u = Math.min(1, P.t / m.dur);
    P.p.x = lerp(m.from.x, m.to.x, u); P.p.z = lerp(m.from.z, m.to.z, u); P.p.y = lerp(m.from.y, m.to.y, u * u) + Math.sin(Math.min(1, u * 1.6) * Math.PI) * 1.1 * (1 - u);
    if (u >= 1) { P.p = { ...m.to }; P.move = null; P.dive = null; P.vel = v(); this.set('ground'); this.at('splash'); }
  }

  // --- combat ---------------------------------------------------------------
  private live() { return this.enemies.filter(e => e.state !== 'dead' && e.state !== 'dormant'); }
  /** The enemy an attack in this direction should go to. */
  target(dx: number, dz: number, range: number = T.lunge): Enemy | null {
    const P = this.player, f = dx || dz ? { x: dx, z: dz } : fwd(P.yaw); let best: Enemy | null = null, bs = Infinity;
    for (const e of this.live()) {
      const d = hdist(e.p, P.p); if (d > range || Math.abs(e.p.y - P.p.y) > 1.6) continue;
      const ang = Math.acos(clamp(((e.p.x - P.p.x) * f.x + (e.p.z - P.p.z) * f.z) / (d || 1), -1, 1)), s = d + ang * 2;
      if (s < bs && (ang < 1.9 || d < 1.5)) { bs = s; best = e; }
    }
    return best;
  }
  /** An unaware enemy in reach, including one below a ledge the player stands on. */
  takedown(): Enemy | null {
    const P = this.player;
    return this.live().find(e => {
      const d = hdist(e.p, P.p), drop = P.p.y - e.p.y; if (e.state !== 'idle' || e.spawn.kind === 'brute' && drop < 2) return false;
      if (drop >= 2 && drop < 9) { // Out over the edge and down: never through a floor.
        const over = { x: e.p.x, y: P.p.y + 1.2, z: e.p.z }; return d < 3.4 && this.world.ray({ ...P.p, y: over.y }, over) >= 1 && this.world.ray(over, { ...e.p, y: e.p.y + 0.5 }) >= 1;
      }
      return Math.abs(drop) < 1 && d < T.takedownRange;
    }) ?? null;
  }
  private startAttack(dx: number, dz: number) {
    const P = this.player, sneak = this.takedown();
    if (sneak) {
      const d = hdist(sneak.p, P.p) || 1;
      P.yaw = yawOf(sneak.p.x - P.p.x, sneak.p.z - P.p.z);
      this.slay(sneak, 0, 'takedown', sneak.hp); const drop = P.p.y - sneak.p.y;
      this.script('takedown', { x: sneak.p.x - (sneak.p.x - P.p.x) / d * 0.7, y: sneak.p.y, z: sneak.p.z - (sneak.p.z - P.p.z) / d * 0.7 }, 0.45 + Math.max(0, drop) * 0.05, drop > 1 ? 0.8 : 0); return;
    }
    P.combo = P.state === 'attack' && !this.jarred ? (P.combo + 1) % 3 : 0; P.attackHit = this.jarred = false;
    const e = this.target(dx, dz);
    if (e) P.yaw = yawOf(e.p.x - P.p.x, e.p.z - P.p.z); else if (dx || dz) P.yaw = yawOf(dx, dz);
    this.set('attack'); this.at('swing');
  }
  private attacking(dx: number, dz: number) {
    const P = this.player, a = T.attack[P.combo], e = this.target(dx, dz), f = fwd(P.yaw);
    const gap = e ? hdist(e.p, P.p) - 1.4 : 0.4, s = P.t < a.hit ? clamp(gap / Math.max(DT, a.hit - P.t), 0, 13) : 0;
    P.vel.x = f.x * s; P.vel.z = f.z * s;
    if (!P.attackHit && P.t >= a.hit) {
      P.attackHit = true; let ire = -1;
      for (const o of this.live()) {
        const d = hdist(o.p, P.p); if (d > T.reach + T.enemy[o.spawn.kind].r || Math.abs(o.p.y - P.p.y) > 1.6) continue;
        if (d > 0.8 && ((o.p.x - P.p.x) * f.x + (o.p.z - P.p.z) * f.z) / d < 0.35) continue;
        ire = Math.max(ire, this.land(o, a.dmg, f));
      }
      if (this.level.ire && this.inCombat) this.addIre(ire < 0 ? T.ire.whiff : ire);
    }
    if (P.t >= a.dur) this.set('ground');
  }
  /** One cut meets one foe. Returns the ire it stirs: little for a blow into an opening, much for flailing at a guard. */
  private land(o: Enemy, base: number, f: { x: number; z: number }): number {
    const P = this.player, kind = o.spawn.kind, band = this.level.ire ? this.band : 'calm', heavy = P.combo === 2, reeling = o.state === 'stagger', was = o.state;
    const open = reeling || was === 'idle' || (was === 'recover' || was === 'strike' && kind !== 'hound') && !o.landed, flank = Math.abs(angDiff(yawOf(P.p.x - o.p.x, P.p.z - o.p.z), o.yaw)) > T.guard.arc && !o.landed;
    const breaks = heavy && (band === 'righteous' || band === 'wrath'), free = !open && !flank && !breaks && this.ease > T.pity.guard, turned = kind === 'umbra' && free && was !== 'windup', set = (kind === 'umbra' || kind === 'hound') && free && (was === 'windup' || was === 'strike');
    const drive = (m: number) => { o.push.x = f.x * m * T.push.fade; o.push.z = f.z * m * T.push.fade; };
    if (kind === 'hound' && free && !set) { this.jarred = true; drive(T.guard.slip); if (--o.guard <= 0) this.begin(o); return T.ire.whiff; }
    const dmg = Math.min(o.hp, (reeling ? T.riposte[kind] : base) * T.band[band] / Math.sqrt(this.ease) * (turned ? T.guard.chip : set ? T.guard.armour : kind === 'brute' && !open ? T.brute.hide : 1)), move: Blow = reeling ? 'riposte' : (['cut', 'cross', 'finisher'] as const)[P.combo];
    o.hp -= dmg; o.seen = 1; if (o.hp <= 0) { this.slay(o, T.stop.kill, move, dmg); return T.ire.clean; }
    this.emit({ t: 'hit', p: { ...o.p }, target: o.id, heavy: heavy || reeling, blocked: turned, move, dmg }); this.hitstop = turned ? T.stop.block : reeling ? T.stop.riposte : heavy ? T.stop.finisher : T.stop.cut;
    // A turned blade jars the arm: the next cut comes later and starts the chain again.
    if (turned) { this.jarred = true; drive(T.push.block); if (--o.guard <= 0) this.begin(o); else if (was === 'circle') o.state = 'chase'; return T.ire.blocked; }
    if (kind === 'brute') { if (reeling) { o.state = 'recover'; o.t = T.reel.riposte; } else if (was === 'idle') { o.state = 'chase'; o.t = 0; } return open ? T.ire.clean : T.ire.swing; }
    // Whoever has begun a blow will finish it, unless struck from behind or by a righteous finisher or in wrath.
    if (set) return T.ire.swing;
    o.taken++; o.state = 'recover'; o.t = o.taken > T.reel.max ? 0.1 : reeling ? T.reel.riposte : heavy ? T.reel.finisher : T.reel.cut; drive(heavy ? T.push.finisher : T.push.cut);
    return open ? T.ire.clean : T.ire.swing;
  }
  private slay(e: Enemy, stop: number, move: Blow, dmg: number) {
    e.state = 'dead'; e.t = 0; e.hp = 0; e.push.x = e.push.z = 0; this.hitstop = stop && !this.inCombat ? T.stop.last : stop; this.emit({ t: 'kill', p: { ...e.p }, target: e.id, move, dmg });
  }
  private nudge(e: Enemy, x: number, z: number) {
    const n = { ...e.p, x: e.p.x + x, z: e.p.z + z }, r = T.enemy[e.spawn.kind].r; this.world.push(n, r, 1.8, T.step);
    const g = this.world.ground(n.x, n.z, n.y + T.step + 0.02, 0.1); if (g && g.y > e.p.y - 0.6) { e.p.x = n.x; e.p.z = n.z; e.p.y = g.y; return true; } return false;
  }
  addIre(d: number) {
    const P = this.player; if (P.wrath > 0) return; P.ire = clamp(P.ire + d, 0, 100);
    if (P.ire >= 100) { P.wrath = T.ire.wrathDur; this.at('wrath'); }
  }
  /** Anger is a good, wrath its excess: it must be bridled by parrying, not spent by flailing. */
  private anger() {
    const P = this.player;
    if (this.level.ire) { if (P.wrath > 0) { P.wrath -= DT; if (P.wrath <= 0) { P.wrath = 0; P.ire = 10; } } else P.ire = clamp(P.ire - (P.ire > T.ire.high ? 2 : 1) * T.ire.idle * DT * (this.inCombat ? 0.5 : 1), this.inCombat ? 0 : 16, 100); }
    if (P.state !== 'dead' && P.sinceHurt > T.regenDelay && !this.inCombat && P.hp < T.hp) P.hp = Math.min(T.hp, P.hp + T.regen * DT);
  }
  /** Straight at the player, or round whatever is in the way: along it by one hand, and by the other if that is no good. */
  private approach(e: Enemy, d: number, to: number, sp: number, walk: (yaw: number, sp: number) => void) {
    const x = e.p.x, z = e.p.z, f = fwd(to); walk(to + e.skirt * 1.5, sp); const mx = e.p.x - x, mz = e.p.z - z, got = (e.skirt ? Math.hypot(mx, mz) : mx * f.x + mz * f.z) / (sp * DT);
    e.balk = got < 0.3 ? e.balk + DT : 0;
    if (e.balk > 0.2) { e.balk = 0; e.skirt = e.skirt ? -e.skirt : e.side; }
    else if (e.skirt) {
      const r = T.enemy[e.spawn.kind].r + 0.1, l = Math.min(d, 3), free = (o: number) => { const a = { x: e.p.x + f.z * o, y: e.p.y + T.step + 0.05, z: e.p.z - f.x * o }; return this.world.ray(a, { x: a.x + f.x * l, y: a.y, z: a.z + f.z * l }) >= 1; };
      if (free(r) && free(-r)) e.skirt = 0;
    }
  }
  /** Where a melee fighter waits for its turn. */
  private hold(e: Enemy) { return e.spawn.kind === 'hound' ? T.hound.hold : T.enemy[e.spawn.kind].reach + 1.7; }
  private begin(e: Enemy) {
    const R = T.rhythm, w = T.enemy[e.spawn.kind].windup; e.state = 'windup'; e.t = w; e.last = this.time; e.guard = T.guard.hits; e.landed = false; this.emit({ t: 'windup', p: { ...e.p } });
    if (this.phrase > 0) this.phrase--; else { const n = this.live().filter(o => o.state !== 'idle' && o.spawn.kind !== 'archer').length; if (this.rand() < (n > 2 ? R.pairOf3 : n > 1 ? R.pairOf2 : 0)) this.phrase = 1; }
    this.token = this.phrase > 0 ? R.beat : (w + R.lull + this.rand() * R.vary) * (this.player.wrath > 0 ? R.wrath : 1);
  }
  /** Gives the turn to attack to one fighter: the one that has waited longest among those the player can see. */
  private direct() {
    const P = this.player, R = T.rhythm; if (this.token > 0) return; if (this.token < -1) this.phrase = 0;
    const melee = this.enemies.filter(e => e.spawn.kind !== 'archer'), busy = melee.filter(e => e.state === 'windup' || e.state === 'strike').length; if (busy > (this.phrase > 0 ? 1 : 0)) return;
    let best: Enemy | null = null, bs = Infinity;
    for (const e of melee) {
      const d = hdist(e.p, P.p); if (e.wary > 0 || e.state !== 'chase' && e.state !== 'circle' || Math.abs(e.p.y - P.p.y) >= 1.5 || d >= this.hold(e) + 0.6) continue;
      if (Math.abs(angDiff(yawOf(e.p.x - P.p.x, e.p.z - P.p.z), this.gaze)) > R.view && this.token > -R.behind) continue;
      const s = d * 0.3 - Math.min(8, this.time - e.last); if (s < bs) { bs = s; best = e; }
    }
    if (best) this.begin(best);
  }
  /** Which way to circle: away from the nearest neighbour, so that a group spreads out around the player. */
  private flank(e: Enemy, to: number) {
    const P = this.player; let near = Infinity, gap = 0;
    for (const o of this.enemies) if (o !== e && o.spawn.kind !== 'archer' && o.state !== 'dead' && o.state !== 'dormant' && o.state !== 'idle') { const g = angDiff(to, yawOf(P.p.x - o.p.x, P.p.z - o.p.z)); if (Math.abs(g) < near) { near = Math.abs(g); gap = g; } }
    if (near < T.rhythm.spread) e.side = gap > 0 ? -1 : 1; else if (this.rand() < DT * 0.3) e.side = -e.side; return e.side;
  }
  private moveEnemies() {
    const P = this.player; this.direct();
    for (const e of this.enemies) {
      if (e.state === 'dead') { e.t += DT; continue; } if (e.state === 'dormant') continue;
      const K = T.enemy[e.spawn.kind], d = hdist(e.p, P.p), same = Math.abs(e.p.y - P.p.y) < 1.5, to = yawOf(P.p.x - e.p.x, P.p.z - e.p.z);
      if (e.push.x || e.push.z) { this.nudge(e, e.push.x * DT, e.push.z * DT); const k = 1 - T.push.fade * DT; e.push.x *= k; e.push.z *= k; if (Math.hypot(e.push.x, e.push.z) < 0.1) e.push.x = e.push.z = 0; }
      e.speed = 0; const walk = (yaw: number, sp: number) => { const f = fwd(yaw); if (this.nudge(e, f.x * sp * DT, f.z * sp * DT)) e.speed = sp; };
      if (e.state === 'idle') {
        const pts = e.spawn.patrol; if (pts?.length) { const q = pts[e.leg % pts.length]; if (hdist(q, e.p) < 0.4) e.leg++; else { e.yaw = turn(e.yaw, yawOf(q.x - e.p.x, q.z - e.p.z), 3 * DT); walk(e.yaw, 1.4); } }
        const near = d < K.sight && Math.abs(e.p.y - P.p.y) < (e.spawn.kind === 'archer' ? 14 : 5), eye = { ...e.p, y: e.p.y + 1.6 }, head = { ...P.p, y: P.p.y + 1.4 };
        const sees = near && Math.abs(angDiff(to, e.yaw)) < T.fov && this.world.ray(eye, head) >= 1;
        const hears = same && d < T.hearing && Math.hypot(P.vel.x, P.vel.z) > 5.5;
        e.seen = clamp(e.seen + (sees ? DT * (d < 5 ? 4 : 1.6) : hears ? DT * 2.5 : -DT * 0.5), 0, 1);
        if (e.seen >= 1) for (const o of this.live()) if (o.state === 'idle' && o.spawn.group === e.spawn.group && hdist(o.p, e.p) < 14) { o.state = 'chase'; o.t = 0; o.seen = 1; this.token = Math.max(this.token, T.rhythm.first); this.emit({ t: 'alert', p: { ...o.p } }); }
        continue;
      }
      e.t -= DT;
      switch (e.state) {
        case 'chase': case 'circle': {
          e.yaw = turn(e.yaw, to, 5.5 * DT);
          if (e.spawn.kind === 'archer') { this.aim(e, d, to, walk); break; }
          if (!this.siegeGroups.has(e.spawn.group) && (d > 32 || P.p.y - e.p.y > 7)) { e.state = 'idle'; e.seen = 0; break; }
          const hound = e.spawn.kind === 'hound', hold = this.hold(e) + (e.wary > 0 ? T.wary.room : 0); e.wary -= DT;
          if (e.wary > T.wary.secs - T.wary.back && d < hold - 0.4) { // Never blind over an edge.
            e.state = 'circle'; const f = fwd(to), g = this.world.ground(e.p.x - f.x * 0.9, e.p.z - f.z * 0.9, e.p.y + T.step, 0.05); if (g && g.y > e.p.y - 0.6) walk(to + Math.PI, T.wary.speed);
          }
          else if (d > hold) this.approach(e, d, to, K.speed, walk);
          else { e.state = 'circle'; const side = this.flank(e, to), tight = d < hold - 0.8; walk(to + side * (tight ? 2.47 : 1.57), hound ? 4.2 : tight ? 2.4 : 1.6); }
          for (const o of this.live()) if (o !== e) { const q = hdist(o.p, e.p); if (q < 1.3 && q > 0.01) this.nudge(e, (e.p.x - o.p.x) / q * 2 * DT, (e.p.z - o.p.z) / q * 2 * DT); }
          break;
        }
        case 'windup':
          if (e.t > 0.15) e.yaw = turn(e.yaw, to, 5 * DT);
          if (e.spawn.kind === 'archer') { if (e.t <= 0) { this.loose(e); e.state = 'strike'; e.t = 0.15; } break; }
          if (e.spawn.kind === 'hound') { if (e.t <= 0) { e.state = 'strike'; e.t = T.hound.dur; e.struck = false; } break; }
          if (e.t < 0.3 && d > K.reach * 0.75) walk(e.yaw, 7.5);
          if (e.t <= 0) { e.state = 'strike'; e.t = 0.12; this.blow(e, K, d, same); if (e.spawn.kind === 'brute') this.trample(e, K.reach); }
          break;
        case 'strike':
          if (e.spawn.kind === 'hound' && !e.struck) { walk(e.yaw, T.hound.leap); if (d < K.reach + 0.2 && Math.abs(e.p.y - P.p.y) < T.hound.low) { e.struck = true; e.t = Math.min(e.t, 0.1); this.blow(e, K, d, true); if (e.state !== 'strike') break; } }
          if (e.t <= 0) { e.state = 'recover'; e.t = K.recover; } break;
        case 'recover':
          // Hurt past half, a brute follows the first blow with a second before it rests.
          if (e.spawn.kind === 'brute' && e.hp <= T.brute.rage && !e.struck && e.t < K.recover - T.brute.again && d < K.reach + 2.5 && same) { this.begin(e); e.struck = true; break; }
          if (e.t <= 0) { this.regroup(e); if (e.spawn.kind === 'brute') e.struck = false; } break;
        case 'stagger': if (e.t <= 0) this.regroup(e); break;
      }
    }
  }
  /** An opening is over. An umbra that was cut in it breaks off for a while if another is there to cover it; the last one fights on, and a siege never lets up. */
  private regroup(e: Enemy) {
    const covered = e.spawn.kind === 'umbra' && !this.siegeGroups.has(e.spawn.group) && this.live().some(o => o !== e && o.spawn.kind === 'umbra' && o.state !== 'idle' && o.wary <= 0 && hdist(o.p, e.p) < 12);
    e.state = 'chase'; e.wary = covered && e.taken > 0 ? T.wary.secs : 0; e.taken = 0; e.guard = T.guard.hits;
  }
  /** A brute does not look where its hammer falls. Stand so that it falls on someone else. */
  private trample(b: Enemy, reach: number) {
    for (const o of this.live()) {
      if (o === b || o.spawn.kind === 'brute' || o.state === 'idle' || hdist(o.p, b.p) > reach || Math.abs(o.p.y - b.p.y) > 1.5 || Math.abs(angDiff(yawOf(o.p.x - b.p.x, o.p.z - b.p.z), b.yaw)) > 0.7) continue;
      const dmg = Math.min(o.hp, T.brute.bystander); o.hp -= dmg; if (o.hp <= 0) this.slay(o, 0, 'brute', dmg); else { o.state = 'stagger'; o.t = T.stagger; this.emit({ t: 'hit', p: { ...o.p }, target: o.id, heavy: true, move: 'brute', dmg }); }
    }
  }
  /** Archers keep their distance and shoot when they have a clear line. */
  private aim(e: Enemy, d: number, to: number, walk: (yaw: number, sp: number) => void) {
    const P = this.player, K = T.enemy.archer, dy = Math.abs(e.p.y - P.p.y);
    if (!this.siegeGroups.has(e.spawn.group) && (d > 36 || dy > 16)) { e.state = 'idle'; e.seen = 0; return; }
    const clear = d < K.reach + 2 && this.world.ray({ ...e.p, y: e.p.y + 1.4 }, { ...P.p, y: P.p.y + 1.1 }) >= 1;
    const seen = this.shot < -T.rhythm.behind || Math.abs(angDiff(to + Math.PI, this.gaze)) < T.rhythm.view;
    e.state = 'chase'; if (clear && this.shot <= 0 && seen) { e.state = 'windup'; e.t = K.windup; this.shot = 1.1 + this.rand() * 0.6; this.emit({ t: 'windup', p: { ...e.p } }); }
    else if (d > K.reach || !clear) walk(e.yaw, K.speed); else if (d < 6) walk(to + Math.PI, 2.4);
  }
  private loose(e: Enemy) {
    const P = this.player, p = { ...e.p, y: e.p.y + 1.4 }, k = hdist(e.p, P.p) / T.arrow.speed * 0.5, moving = P.state === 'climb' ? v() : P.vel;
    const x = P.p.x + moving.x * k - p.x, y = P.p.y + 1.1 - p.y, z = P.p.z + moving.z * k - p.z, l = Math.hypot(x, y, z) || 1, s = T.arrow.speed / l;
    this.arrows.push({ id: this.shots++, p, vel: v(x * s, y * s, z * s), from: { ...e.p }, shooter: e.id, dmg: T.enemy.archer.dmg, t: 0, returned: false }); this.emit({ t: 'shoot', p: { ...p } });
  }
  private shafts() {
    const P = this.player; if (!this.arrows.length) return;
    this.arrows = this.arrows.filter(a => {
      const to = v(a.p.x + a.vel.x * DT, a.p.y + a.vel.y * DT, a.p.z + a.vel.z * DT); a.t += DT;
      if (a.t > T.arrow.life || this.world.ray(a.p, to) < 1) return false;
      const near = (q: V3) => { const ex = to.x - a.p.x, ez = to.z - a.p.z, u = clamp(((q.x - a.p.x) * ex + (q.z - a.p.z) * ez) / (ex * ex + ez * ez || 1), 0, 1), y = a.p.y + (to.y - a.p.y) * u; return Math.hypot(a.p.x + ex * u - q.x, a.p.z + ez * u - q.z) < T.arrow.r && y > q.y - 0.1 && y < q.y + T.height; };
      if (a.returned) {
        const e = this.live().find(o => near(o.p)); a.p = to; if (!e) return true;
        const dmg = Math.min(e.hp, T.arrow.returned); e.hp -= dmg; e.seen = 1; if (e.hp <= 0) this.slay(e, 0, 'arrow', dmg); else { this.emit({ t: 'hit', p: { ...e.p }, target: e.id, heavy: true, move: 'arrow', dmg }); e.state = 'stagger'; e.t = T.stagger; } return false;
      }
      const hit = near(P.p); a.p = to; if (!hit || P.state === 'dead' || P.state === 'move' || P.state === 'dive' || P.state === 'dodge' && P.t > T.iFrom && P.t < T.iTo) return true;
      if (P.state === 'parry' && P.t <= this.parryWindow) {
        this.parried(a.from); const e = this.enemies.find(o => o.id === a.shooter)!, x = e.p.x - to.x, y = e.p.y + 1.1 - to.y, z = e.p.z - to.z, s = T.arrow.speed * 1.4 / (Math.hypot(x, y, z) || 1);
        a.returned = true; a.t = 0; a.vel = v(x * s, y * s, z * s); return true;
      }
      this.hurt(a.dmg, a.from, 'blow', a.shooter); return false;
    });
  }
  get parryWindow() { return this.tired ? T.parryStale : this.level.ire && this.band === 'righteous' ? T.parryWinRight : T.parryWin; }
  private parried(from: V3) {
    const P = this.player; this.hitstop = T.stop.parry; this.stale = 0; this.at('parry'); this.set('ground'); P.yaw = yawOf(from.x - P.p.x, from.z - P.p.z);
    if (this.level.ire) P.ire += (T.ire.parry - P.ire) * 0.6;
  }
  private blow(e: Enemy, K: (typeof T.enemy)[EnemySpawn['kind']], d: number, same: boolean) {
    const P = this.player;
    if (!same || d > K.reach + 0.5 || Math.abs(angDiff(yawOf(P.p.x - e.p.x, P.p.z - e.p.z), e.yaw)) > 1) return;
    if (P.state === 'parry' && P.t <= this.parryWindow && !K.unblockable) { e.state = 'stagger'; e.t = T.stagger; this.parried(e.p); return; }
    if (P.state === 'dodge' && P.t > T.iFrom && P.t < T.iTo) { this.hitstop = T.stop.evade; this.at('evade'); if (this.level.ire && P.wrath <= 0) P.ire += (T.ire.parry - P.ire) * T.ire.evade; return; }
    if (this.hurt(K.dmg, e.p, 'blow', e.id)) e.landed = true;
  }
  /** Returns whether it landed. */
  hurt(dmg: number, from: V3 | null, cause: DeathCause = 'blow', by?: string): boolean {
    const P = this.player;
    if (P.state === 'dead' || P.state === 'move' || P.state === 'dive' || P.state === 'dodge' && P.t > T.iFrom && P.t < T.iTo || this.flight.safe) return false;
    if (by) { if (this.mercy > 0) return false; this.mercy = T.mercy; if (P.wrath > 0) dmg *= T.band.wrathHurt; dmg = Math.min(P.hp, dmg * this.ease); }
    P.hp -= dmg; P.sinceHurt = 0; if (this.level.ire) this.addIre(T.ire.hurt); this.hitstop = T.stop.hurt; this.emit(by ? { t: 'hurt', p: { ...P.p }, by, dmg } : { t: 'hurt', p: { ...P.p } });
    if (P.hp <= 0) { this.kill(cause); return true; }
    if (P.state === 'climb') return true;
    if (P.state !== 'air' && P.state !== 'fly') this.set('hurt');
    if (from) { const d = hdist(from, P.p) || 1; P.vel.x = (P.p.x - from.x) / d * 6; P.vel.z = (P.p.z - from.z) / d * 6; }
    return true;
  }
  kill(cause: DeathCause) { const P = this.player; if (P.state === 'dead') return; P.hp = 0; P.stream = null; P.lean = 0; this.flight.reset(); P.climb = null; P.move = null; P.dive = null; P.on = null; P.vel = v(); this.cause = cause; this.set('dead'); this.deaths++; this.struggle++; this.at('death'); }
  /** Death undoes everything since the checkpoint, except enemy groups wiped out and cutscenes watched. */
  private respawn() {
    const s = this.snap; this.cpWanted = false; this.clock = s.clock;
    this.fired = new Set(s.fired); this.seenScenes = new Set(s.seen); this.armed = new Map(s.armed); this.strikeOn = new Map(s.strikes); this.woken = new Set(s.woken); this.taken = new Set(s.taken); this.objective = s.objective;
    this.fallen.clear(); this.crumbling.clear(); this.off = new Set(s.off); for (const id of this.solidIds) this.present(id, this.isOn(id));
    this.movers.forEach((m, i) => { [m.clock, m.travel] = s.movers[i]; m.on = this.isOn(m.id); m.c = this.tracks.get(m.solid)!.track.at(m.clock); m.prev = { ...m.c }; m.vel = v(); this.world.place(m.solid, m.c); });
    this.player = this.freshPlayer(); this.flight.reset(); this.deck = v(); this.strikes = []; this.arrows = []; this.regrab = this.token = this.shot = this.bruised = this.phrase = this.mercy = this.stale = 0; for (const b of BTNS) this.buf[b] = 0;
    // Groups already cleared stay cleared; everyone else resets.
    this.enemies = this.enemies.map(e => {
      if (this.groupCleared(e.spawn.group)) return e;
      const n = this.freshEnemy(e.spawn); if (e.spawn.dormant && this.woken.has(e.spawn.group)) { n.state = 'chase'; n.seen = 1; } return n; // a group once called is still coming
    });
    this.sieges.forEach((x, i) => { [x.t, x.wave] = s.sieges[i]; x.on = this.isOn(x.id); x.next = 1.5; });
    for (const c of this.chases) { c.on = this.isOn(c.id); if (c.on) this.hunt(c); }
    this.ground.load(s.ground); this.matter.load(s.matter); this.burn(false); this.at('respawn');
  }
  /** Checkpoints are taken only on firm, safe ground, so a respawn can never loop. */
  private settle() {
    const P = this.player; if (!this.cpWanted || P.state !== 'ground' || !P.on || P.on.lie || P.sink > 0.2 || P.p.y < this.level.killY + 1) return;
    if (this.hazards.some(h => this.isOn(h.id) && exposed(P.p, h.hazard))) return;
    this.cpWanted = false; this.struggle = Math.max(0, this.struggle - 1); this.cp = { p: { ...P.p }, yaw: P.yaw }; this.snap = this.save(P.p, P.yaw); this.at('checkpoint');
  }

  // --- the elements in hand -------------------------------------------------
  private handle(inp: Input) {
    const P = this.player, M = this.matter, held = !!M.held('hero'), free = P.state === 'ground' || P.state === 'air' || P.state === 'attack' || P.state === 'parry';
    if (free) { const light = held && this.take('attack'), parry = held && this.buf.parry > 0; this.hand.step({ hand: !!inp.hand, light, heavy: held && !!inp.heavy, parry, look: this.gaze, wrath: P.wrath > 0 }, P.p, P.yaw, this.live()); if ((light || !!inp.hand && held) && P.state === 'ground') P.yaw = turn(P.yaw, this.gaze, 9 * DT); } else M.carry('hero', P.p, P.yaw);
    M.step(P.state === 'dead' ? undefined : P.p);
    for (const m of M.drain()) { this.emit({ t: 'matter', p: { ...m.p }, m }); if (m.t === 'hit') this.touched(m); }
  }
  /** A loose piece has reached a body. Fire burns, stone and ice bruise, water only shoves. */
  private touched(m: MatterEvent & { t: 'hit' }) {
    const E = T.matter, dmg = E.dmg[m.kind] * (m.lingers ? E.linger : 0.5 + m.mass * 0.5);
    if (m.target === 'hero') { const P = this.player; if (m.kind === 'water' || m.lingers) { P.hp -= dmg; P.sinceHurt = 0; if (dmg) this.at('burn'); if (P.hp <= 0) this.kill('burn'); return; } const o = this.enemies.find(e => e.id === m.by); this.hurt(dmg * E.hero, o?.p ?? v(P.p.x - m.dir.x, P.p.y, P.p.z - m.dir.z), 'blow', m.by ?? undefined); return; }
    const e = this.live().find(o => o.id === m.target); if (!e) return; const d = Math.min(e.hp, dmg); e.hp -= d; e.seen = 1; if (e.hp <= 0) { this.slay(e, 0, 'arrow', d); return; }
    if (!m.lingers) { e.state = 'stagger'; e.t = T.stagger * E.reel[m.kind]; e.push.x = m.dir.x * E.push[m.kind] * Math.sqrt(m.mass); e.push.z = m.dir.z * E.push[m.kind] * Math.sqrt(m.mass); } if (d) this.emit({ t: 'hit', p: { ...e.p }, target: e.id, heavy: m.mass > 1.5, move: 'arrow', dmg: d });
  }
  // --- level logic ----------------------------------------------------------
  /** Timed hazards: advance phases and, when `bite`, burn. */
  private burn(bite: boolean) {
    const P = this.player; let dps = 0, by: DeathCause = 'burn'; this.burnBeat -= DT;
    for (const h of this.hazards) {
      const z = h.hazard, on = this.isOn(h.id), all = z.rest + z.warn + z.on, x = (this.clock + z.phase) % all, was = h.phase;
      h.phase = !on || x < z.rest ? 'rest' : x < z.rest + z.warn ? 'warn' : 'on';
      h.left = !on || all === z.on ? Infinity : h.phase === 'rest' ? z.rest - x : h.phase === 'warn' ? z.rest + z.warn - x : all - x;
      if (bite && h.phase !== was) this.emit({ t: 'hazard', p: { ...z.zone.c }, id: h.id, phase: h.phase });
      if (h.phase === 'on' && exposed(P.p, z) && (!z.ground || this.grounded) && z.dps > dps && (!z.from || this.world.ray(z.from, { x: P.p.x, y: P.p.y + 1.2, z: P.p.z }) >= 1)) { dps = z.dps; by = z.kind === 'gaze' ? 'gaze' : 'burn'; }
    }
    if (bite && this.ground.patches.length) { this.ground.step(DT, p => this.windAt(p)); const hot = this.grounded ? this.ground.heat(P.p) : 0; if (hot > dps) { dps = hot; by = 'burn'; } }
    if (!bite || !dps || P.state === 'dead' || P.state === 'dive' || P.state === 'dodge' && P.t > T.iFrom && P.t < T.iTo) return;
    P.hp -= dps * DT; P.sinceHurt = 0; if (this.burnBeat <= 0) { this.burnBeat = 0.4; this.at(by === 'gaze' ? 'hurt' : 'burn'); }
    if (P.hp <= 0) this.kill(by);
  }
  /** Sieges and chases. */
  private encounters() {
    const P = this.player; if (P.state === 'dead') return;
    for (const x of this.sieges) {
      if (!x.on) continue; const S = x.siege, pool = this.enemies.filter(e => e.spawn.group === S.group); x.t += DT; x.next -= DT;
      if (x.t >= S.secs) { x.on = false; this.off.add(x.id); this.fired.add(x.id); for (const e of pool) if (e.state !== 'dead') e.state = 'dormant'; this.arrows = []; this.emit({ t: 'siege', p: { ...P.p }, id: x.id, phase: 'over' }); continue; }
      if (x.next > 0) continue;
      const up = pool.filter(e => e.state !== 'dead' && e.state !== 'dormant').length; let n = Math.min(S.size, S.max - up); x.next = S.every; if (n <= 0) continue;
      for (let i = 0; i < pool.length && n > 0; i++) {
        const e = pool[(i + x.wave * S.size) % pool.length]; if (e.state !== 'dormant' && !(e.state === 'dead' && e.t > 2)) continue;
        Object.assign(e, this.freshEnemy(e.spawn), { state: 'chase', seen: 1 }); this.emit({ t: 'alert', p: { ...e.p } }); n--;
      }
      x.wave++; this.emit({ t: 'siege', p: { ...P.p }, id: x.id, phase: 'wave' });
    }
    for (const c of this.chases) {
      if (!c.on) continue; const C = c.chase; c.u = c.path.near(P.p, c.u - 6, c.u + 15);
      c.s += C.speed * (c.u - c.s > (C.slack ?? C.lead + 8) ? 1.6 : 1) * DT; c.p = c.path.at(c.s); c.yaw = c.path.yaw(c.s);
      if (c.u >= c.path.length - 1 || c.s >= c.path.length) { c.on = false; this.off.add(c.id); this.fired.add(c.id); this.emit({ t: 'chase', p: { ...c.p }, id: c.id, phase: 'escaped' }); continue; }
      if (P.state === 'dive') continue; const reach = C.reach ?? 1.5;
      const caught = C.kind === 'beast' ? Math.hypot(c.p.x - P.p.x, c.p.y - P.p.y, c.p.z - P.p.z) < reach : c.u - c.s < reach && c.path.off(P.p, c.u) < (C.width ?? 12);
      if (caught) { this.emit({ t: 'chase', p: { ...c.p }, id: c.id, phase: 'caught' }); this.kill('caught'); return; }
    }
  }
  private hunt(c: ChaseState) { c.u = c.path.near(this.player.p); c.s = c.u - c.chase.lead; c.p = c.path.at(c.s); c.yaw = c.path.yaw(c.s); }
  private flip(id: string, on: boolean) {
    if (this.isOn(id) === on) return; if (on) this.off.delete(id); else this.off.add(id); this.emit({ t: 'switch', p: { ...this.player.p }, id, on });
    if (this.solidIds.has(id)) { this.fallen.delete(id); this.crumbling.delete(id); this.present(id, on); if (!on && this.player.climb?.s.id === id) this.letGo(); }
    for (const m of this.movers) if (m.id === id) m.on = on;
    if (on) this.ground.spark(id);
    for (const x of this.sieges) if (x.id === id) { x.on = on; if (on) { x.t = x.wave = 0; x.next = 0; this.emit({ t: 'siege', p: { ...this.player.p }, id, phase: 'start' }); } else for (const e of this.enemies) if (e.spawn.group === x.siege.group && e.state !== 'dead') e.state = 'dormant'; }
    for (const c of this.chases) if (c.id === id) { c.on = on; if (on) { this.hunt(c); this.emit({ t: 'chase', p: { ...c.p }, id, phase: 'start' }); } }
  }
  private dangers() {
    const P = this.player;
    for (const s of this.level.strikes) {
      const next = this.strikeOn.get(s.id); if (next === undefined || !inZone(P.p, s.zone)) continue;
      if (next > s.every) { this.strikeOn.set(s.id, 0); const p = { x: P.p.x + P.vel.x * 0.5, y: P.p.y, z: P.p.z + P.vel.z * 0.5 }; this.strikes.push({ p, t: 0, dur: s.warn, r: s.radius, dmg: s.damage, what: s.what }); this.emit({ t: 'warn', p, r: s.radius, dur: s.warn }); }
      else this.strikeOn.set(s.id, next + DT);
    }
    for (const s of this.strikes) { s.t += DT; if (s.t >= s.dur) { this.emit({ t: 'strike', p: s.p, r: s.r, what: s.what }); if (hdist(s.p, P.p) < s.r && Math.abs(P.p.y - s.p.y) < 2.5) this.hurt(s.dmg * this.ease, s.p); } }
    this.strikes = this.strikes.filter(s => s.t < s.dur);
    const g = this.level.winds.some(w => this.blowing(w) && inZone(P.p, w.zone)); if (g && !this.gusting) this.at('gust'); this.gusting = g;
  }
  /** Siege groups are endless, so they are never cleared. */
  groupCleared(group: string) { if (this.siegeGroups.has(group)) return false; const g = this.enemies.filter(e => e.spawn.group === group); return g.length > 0 && g.every(e => e.state === 'dead'); }
  /** Trigger waiting on the interact button here, if any: used for the prompt. */
  prompt(): Trigger | null { return this.guardians.prompt() ?? this.level.triggers.find(t => t.interact && this.ready(t)) ?? null; }
  /** A false prompt here that sense has seen through. `prompt` skips it; draw it as a lie if you like. */
  falsePrompt(): Trigger | null { return this.sensing ? this.level.triggers.find(t => t.lie && t.interact && !this.fired.has(t.id) && (!t.zone || inZone(this.player.p, t.zone))) ?? null : null; }
  private ready(t: Trigger) {
    return !this.fired.has(t.id) && !this.armed.has(t.id) && !(t.lie && this.sensing) && (!t.zone || inZone(this.player.p, t.zone)) && (!t.cleared || this.groupCleared(t.cleared)) && (!t.chose || (this.choices[t.chose.scene] ?? null) === t.chose.option) && (!t.after || [t.after].flat().every(a => this.seenScenes.has(a) || this.fired.has(a)));
  }
  private triggers() {
    for (const t of this.level.triggers) {
      if (this.cutscene || this.done || this.player.state === 'dead') return;
      if (this.armed.has(t.id)) { if (this.armed.get(t.id)! > 0) continue; this.armed.delete(t.id); }
      else if (!this.ready(t) || t.interact && !this.take('interact')) continue;
      else if (t.delay) { this.armed.set(t.id, t.delay); continue; }
      this.fired.add(t.id); for (const a of t.actions) this.act(a, t);
    }
  }
  private act(a: Action, by: Trigger) {
    const P = this.player;
    switch (a.do) {
      case 'cutscene': if (this.viewed.has(a.id)) { this.seenScenes.add(a.id); break; } this.cutscene = a.id; this.scenedBy = by.id; this.emit({ t: 'cutscene', p: { ...P.p }, id: a.id }); break;
      case 'checkpoint': this.cpWanted = true; break;
      case 'objective': this.objective = a.text; this.emit({ t: 'objective', p: { ...P.p }, text: a.text }); break;
      case 'hint': this.hint = a.text; this.emit({ t: 'hint', p: { ...P.p }, text: a.text }); break;
      case 'spawn': this.woken.add(a.group); for (const e of this.enemies) if (e.spawn.group === a.group && e.state === 'dormant') { e.state = 'chase'; e.t = 0; e.seen = 1; this.token = Math.max(this.token, T.rhythm.first); this.emit({ t: 'alert', p: { ...e.p } }); } break;
      case 'strikes': if (a.on) this.strikeOn.set(a.id, 0); else { this.strikeOn.delete(a.id); this.strikes = []; } break;
      case 'heal': P.hp = T.hp; break;
      case 'dive': this.dive(a.to); break;
      case 'switch': this.flip(a.id, a.on); break;
      case 'verb': if (a.on) this.taken.delete(a.verb); else this.taken.add(a.verb); this.emit({ t: 'verb', p: { ...P.p }, verb: a.verb, on: a.on }); break;
      case 'ire': P.ire = clamp(a.to, 0, 99); P.wrath = 0; break;
      case 'hurt': this.hurt(a.damage, null, 'script'); break;
      // The front end already knows 'next' to 'end' as the way out.
      case 'ending': this.done = true; this.ending = a.id; this.emit({ t: 'ending', p: { ...P.p }, id: a.id }); this.emit({ t: 'next', p: { ...P.p }, level: 'end' }); break;
      case 'next': this.done = true; this.emit({ t: 'next', p: { ...P.p }, level: a.level }); break;
    }
  }
  /** Compact fingerprint for replay determinism tests. */
  hash(): string {
    const P = this.player, n = [this.tick, P.p.x, P.p.y, P.p.z, P.hp, P.ire, P.sink, P.cold, this.clock, ...this.movers.flatMap(m => [m.c.x, m.c.y, m.c.z]), ...this.arrows.flatMap(a => [a.p.x, a.p.z]), ...this.chases.map(c => c.s), ...this.enemies.flatMap(e => [e.p.x, e.p.z, e.hp]), ...this.guardians.hash(), ...this.flight.hash()];
    let h = 2166136261; for (const c of n.map(x => x.toFixed(6)).join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(16);
  }
}
/** Seconds from take-off until coming down `dy` higher. */
const airTime = (dy: number, g = 1) => (T.jumpV + Math.sqrt(Math.max(0, T.jumpV ** 2 - 2 * T.gravity * g * dy))) / (T.gravity * g);
const approach = (a: number, b: number, d: number) => a < b ? Math.min(b, a + d) : Math.max(b, a - d);
