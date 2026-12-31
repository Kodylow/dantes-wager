import type { Action, Chase, DeathCause, EnemySpawn, EnemyState, Hazard, HazardPhase, Input, IreBand, Leap, Level, Lost, MoveKind, PlayerState, Siege, SimEvent, SimpleEvent, Solid, Strikes, Surface, Trigger, V3, Verb, Wind } from './types.ts';
import { Known } from './known.ts';
import { World, type Face } from './world.ts';
import { Guardians } from './guardians/index.ts';
import { Breeds, type Wing } from './breeds/breeds.ts';
import { Track, type MoverState } from './movers.ts';
import { Path } from './path.ts';
import { Ground } from './elements/ground.ts';
import { M as MATTER, Matter } from './elements/matter.ts';
export type { MoverState } from './movers.ts';
import { angDiff, clamp, DT, fwd, hdist, exposed, inZone, lerp, rng, turn, v, yawOf } from './math.ts';
import { T } from './tuning.ts';
import { WEAPONS } from './arsenal/weapons.ts';
import { circle } from '../levels/order.ts';
import { pack, unpack, type Bears, type Kept } from './keep.ts';
import { Fight, sideOf, type FoeAct, type HeroAct, type Pain } from './combat/fight.ts';
import { Ice } from './ice.ts';
import { Horde } from './horde/horde.ts';
import { Rivals, type Body as RivalBody } from './rivals/rivals.ts';
import type { Rival } from './rivals/record.ts';
import { SHOTS } from './rivals/forms.ts';
import { POWERS } from './arsenal/powers.ts';
import { DOOM, type DoomKind } from './arsenal/doom.ts';
import type { Aloft } from './combat/sky.ts';
import { Grasp, type Hand, type Source } from './combat/grasp.ts';
import { executionOf } from './combat/executions/index.ts';
import { heroMove, quickOf, type FinishId, type Hit, type React, type Side } from './combat/moves.ts';
import { Flight } from './flight.ts';
import type { WayId } from './ways.ts';
import { Swing, type OnChain } from './swing.ts';
import { Wheel, type Spread } from './wheel.ts';
import { Hail } from './hail.ts';
import { Force } from './force.ts';
import { Flame } from './flame.ts';
import { Slide, type Sled } from './slide.ts';
import { Glass, type Skate, type Under } from './glass.ts';
import { brink, clearFall, FAITH, faith, falling, meant, outward, reached } from './offer.ts';
import { Perils } from './perils.ts';
import { Soar, type OnWall, type Soaring } from './soar.ts';
import { Rites } from './arsenal/keeper.ts';
import { Calling } from './warrior/calling.ts';
import { Warrior, type Forms } from './warrior/index.ts';
import type { ArmsMove, PowerId, WeaponId } from './arsenal/types.ts';
import { Boons } from './book/boons.ts';

export interface Player {
  p: V3; vel: V3; yaw: number; /** Which way is down for him, of length 1: the one place where it is kept. Whoever turns it over turns him over with it. */ down: V3; state: PlayerState; t: number; hp: number; ire: number; wrath: number;
  move: { kind: MoveKind; from: V3; to: V3; dur: number; arc: number; on: Solid | null; /** How a fall of faith bends: see `falling`. */ bend?: number; by?: V3; /** In her claws: seconds since he cut at her. */ cut?: number; /** How he comes down from it, made up in the last half second by whether he is still steering: over his shoulder and out running, or on his back in the heap. */ out?: 'roll' | 'lie' } | null;
  climb: { s: Solid; nx: number; nz: number } | null;
  combo: number; attackHit: boolean; assisted: boolean; dive: V3 | null; /** Seconds he has lain in the heap he leapt into (state `dive`, no `move`): 0 when he does not. And seconds left of rolling out of one. */ nest: number; tumble: number; /** The stream of air ridden, and how far leaned across it: -1 to 1. */ stream: string | null; lean: number; sinceHurt: number; inWind: boolean;
  /** In the air: whether he judged this jump by hand and from what height, the speed gained by falling faster than the world does, whether a dash is left, and seconds of the one under way. */
  air: { hand: boolean; from: number; extra: number; ready: boolean; dash: number; /** The second leap is his to use, the wall he runs on, and the last thing he did up there. */ leap: boolean; wall: OnWall | null; soar: Soaring; /** Seconds left of having been flung by the wind, and whom he stoops on. */ fling: number; stoop: string | null; /** The ring he hangs from by the chain. */ swing: OnChain | null; /** The cloak spread, bearing him. */ wheel: Spread | null; /** Down a slope on his back foot. */ slide: Sled | null; /** Beneath the ice. */ under: Under | null }; /** Gliding on the ice. */ skate: Skate | null;
  /** The one blow in each fight that does not kill him: whether it has been, how long there has been peace, and the dead since. */
  last: { spent: boolean; quiet: number; kills: number };
  /** The solid underfoot (the live one, for a mover), or null when not standing. */
  on: Solid | null;
  /** What the floor is: null on ordinary ground or off the ground. */
  surface: Surface['kind'] | null;
  /** 0 to 1. Sunk in mire: draw the body up to 1.4 m lower. Drowns at 1. */
  sink: number;
  /** 0 to 1. See T.cold for where each verb goes. */
  cold: number;
  /** The blow in progress, the finisher in progress, and the wound being suffered (state `hurt`). */
  act: HeroAct | null; fin: { id: FinishId; foe: string; from: V3; to: V3; killed: boolean; stop: number; at: V3; rate: number; also: string | null; /** Who is moved over the first step, and where to, so that the place fits. */ slid?: { id: string; from: V3; to: V3 }[]; /** How far a long one takes him from `to`, where its stage is. He is there when it ends. Null if the place is taken. */ far?: V3 | null } | null; pain: Pain | null;
  /** Id of the foe the player has fixed on. */
  lock: string | null;
  /** What is left of the guard, ticks this body holds still at contact, and seconds for which a foe just evaded lies open to a riposte. */
  guard: number; still: number; edge: number; counterFoe?: string; /** The way the last blow parried was coming. */ met: Hit['way'] | null; /** What he has taken up. */ hand: Hand | null; sinceGuard: number; sinceDodge: number; plunge: boolean; /** Fighting in the air. */ sky: Aloft | null;
  /** What he fights with, what he is asking for, and the last move that met a foe. */
  /** Kills without a pause, seconds until it is lost, the step reached (0 to 3), and the best so far. */
  streak: { n: number; t: number; tier: number; best: number };
  weapon: WeaponId; ask: { id: PowerId | 'wrath'; t: number; let: boolean; kind?: DoomKind; foe?: string | null } | null; lastHit: string | null;
}
export interface Enemy {
  /** What its circle has made of it, if it belongs to one. `up`: the wind has it. */ wing: Wing | null;
  id: string; spawn: EnemySpawn; p: V3; yaw: number; state: EnemyState; t: number; hp: number; seen: number; speed: number; leg: number;
  /** A hound's lunge has already connected. */
  struck: boolean;
  /** Its last blow drew blood, so it is not open while it recovers. */
  landed: boolean;
  /** Cuts it will still turn aside before it answers. */
  guard: number;
  /** The blow in progress, the last one, and the latest wound. */
  act: FoeAct | null; lastMove: string; pain: Pain | null;
  /** At none it is broken. `calm`: seconds since it was last struck. */
  poise: number; calm: number;
  /** How far its sin has been named, 0 to 1. `spared`: let go, not struck down. */
  mercy: number; spared: boolean;
  /** One of the many. What the last blow took off it, and how that blow went: the body falls by it. */
  common: boolean; lost: Lost[]; /** He hangs on this one of the horde's things. */ spit?: number; /** He was burning when he died, and burns on. */ alight?: boolean; blow: { x: number; z: number; force: number; way: Hit['way'] } | null; /** Thrown by his hand and still flying. */ thrown: boolean;
  /** Who he is, if he has come back for Dante. */ rival: RivalBody | null;
  /** Ticks this body holds still at contact. */
  still: number;
  /** In the air: upward speed, times lifted, where a fall began. `hurled`: 1 driven hard enough to go over an edge, 2 a body falling. */
  vy: number; lifted: number; from: number; hurled: number; /** Seconds for which it falls slowly, held up by his cuts; and whether it is being driven into the ground. */ float: number; crash: boolean;
  /** Its place in the ring: 0 and 1 press, the rest wait further out. `trod`: whom its great blow has already met. */
  rank: number; /** Where it wants to stand, as an angle from where the player looks. */ place: number; trod: string[]; /** Called to strike but out of reach: it steps in. */ eager: boolean;
  /** Going round something: -1 or 1 by which hand, 0 when the way is open; and how long it has been held up. */
  skirt: number; balk: number;
  /** Leaping up or down a ledge after him: where from, where to, and since when. `eye`: how long it has had that ledge before it. */
  vault: { from: V3; to: V3; /** Metres above the straight line, and how long. */ arc?: number; secs?: number; /** It is not seen again. */ gone?: boolean } | null; eye: number; /** Seconds it has wanted to come and had no way. */ marooned: number;
  /** Blows taken in the present opening, when it last attacked, which way it circles, and how fast it is being driven back. */
  taken: number; last: number; side: number; push: { x: number; z: number };
}
/** A shot in flight. `returned` after being parried. */
export interface Arrow { id: number; p: V3; vel: V3; from: V3; shooter: string; dmg: number; t: number; returned: boolean }
/** `left`: seconds until the phase changes. */
export interface HazardState { id: string; hazard: Hazard; phase: HazardPhase; left: number }
export interface SiegeState { id: string; siege: Siege; on: boolean; t: number; wave: number; next: number }
/** `s` and `u`: metres along the path of the pursuer and the player. */
export interface ChaseState { id: string; chase: Chase; on: boolean; s: number; u: number; p: V3; yaw: number; path: Path }
export interface Snap {
  /** True if p already includes the clearance in a stored checkpoint. Never serialized. */
  raised?: boolean;
  p: V3; yaw: number; clock: number; fired: Set<string>; seen: Set<string>; armed: Map<string, number>; off: Set<string>; strikes: Map<string, number>;
  woken: Set<string>; taken: Set<Verb>; objective: string; movers: [number, number][]; sieges: [number, number][]; ground: ReturnType<Ground['save']>; matter: ReturnType<Matter['save']>; forms: Forms; /** Prayers he has been given. */ prayers: PowerId[]; /** Ways to move that he has won. */ ways: WayId[];
}
export interface Strike { id?: string; p: V3; t: number; dur: number; r: number; dmg: number; what?: Strikes['what']; all?: boolean }
type Btn = 'jump' | 'attack' | 'parry' | 'dodge' | 'interact' | 'heavy' | 'lock' | 'hand' | 'judge' | 'arm' | 'armBack';
const BTNS: Btn[] = ['jump', 'attack', 'parry', 'dodge', 'interact', 'heavy', 'lock', 'hand', 'judge', 'arm', 'armBack'];
const asking = (id: PowerId | 'wrath') => id === 'wrath' ? DOOM : POWERS[id];

export class Sim {
  level: Level; world: World; player: Player; enemies: Enemy[]; strikes: Strike[] = [];
  tick = 0; time = 0; hitstop = 0; objective = ''; hint = ''; done = false; /** Where he has gone, once he is done here. */ going: { level: string; at?: string } | null = null; deaths = 0;
  /** While set, gameplay is frozen until the front end (or bot) calls endCutscene. */
  cutscene: string | null = null;
  fired = new Set<string>(); seenScenes = new Set<string>();
  events: SimEvent[] = [];
  /** What happened between two ticks, as a scene ended. The next tick tells it with its own, or nobody would ever hear of it: a set won by a scene, or the way out. */ private late: SimEvent[] = [];
  /** Sense is held (and has not been taken away): false things are to be drawn as false. */
  sensing = false;
  movers: MoverState[] = []; hazards: HazardState[] = []; sieges: SiegeState[] = []; chases: ChaseState[] = []; arrows: Arrow[] = [];
  /** Ids of solids that are absent now: switched off or fallen away. Do not draw them. */
  hidden = new Set<string>();
  /** False solids that are giving way: id to progress, 0 to 1. */
  crumbling = new Map<string, number>(); /** What springs at him while he is hunted. */ readonly perils = new Perils(this);
  /** Triggers counting down their `delay`: id to seconds left. */
  armed = new Map<string, number>();
  /** Verbs the story has taken. Ask `can(verb)`, which also knows about cold. */
  taken = new Set<Verb>();
  /** Why the player last died, and the id given to an `ending` action. */
  cause: DeathCause = ''; /** The words of the hazard that killed him, if it has its own. */ words: [string, string] | null = null; ending: string | null = null;
  /** Answers given in scenes, by scene id. Carried from level to level by the game. */
  choices: Record<string, string>;
  /** Beasts won by the right act. See docs/GUARDIANS.md. */
  guardians: Guardians;
  /** Recent deaths; each checkpoint reached forgives one. From the second on, blows hurt less and cuts bite deeper, and in the end guards stop turning them: the player is learning, not failing. */
  struggle = 0;
  /** Ground that catches fire: `level.tinder`. Powers may `ignite` and `douse` it. */
  ground: Ground;
  /** Loose fire, water, ice, stone and steam, and the hand that takes hold of them. */
  matter: Matter;
  /** The lake, where there is one that breaks. */ readonly ice: Ice | null;
  /** Ways to move that he has won. */ readonly ways = new Set<WayId>(); /** Whether he can move in this way here. */ has(w: WayId) { return this.level.soar === true || this.ways.has(w) && (w === 'storm' || w === 'chain' || w === 'glass' || this.level.soar !== false && !this.weighed(this.player.p)); } /** Something here holds him to the ground: see `heavy` in types.ts. */ weighed(p: V3) { return !!this.level.heavy?.some(z => inZone(p, z)); }
  readonly flight: Flight; readonly height: Soar; readonly swing: Swing; readonly wheel: Wheel; readonly hail: Hail; readonly force: Force; readonly flame: Flame; readonly slide: Slide; readonly glass: Glass;
  /** Level clock. Unlike `time` it goes back to the checkpoint on death, so movers, jets and wind stay in step. */
  clock = 0;
  /** Blows, foes and how they answer. */
  fight: Fight; /** The foes that belong to one circle. */ breeds: Breeds; horde: Horde; grasp: Grasp; /** Men who come back for him. `rivals.list` outlives the level. */ rivals: Rivals;
  /** Elements, prayers and what clings to bodies. `sim.arsenal.live`, `arsenal.of(id)`, `arsenal.grace`. */
  rites: Rites; /** The arms he has won, what they do at a distance, and the measure of his blows. */ readonly warrior: Warrior; /** What he can call on, and the one now going. */ readonly calling: Calling; private asked = 0;
  get arsenal() { return this.rites.arsenal; }
  /** The gifts of the three Ladies that he wears. See docs/LOOP.md. */ readonly boons = new Boons(this);
  /** What the hand takes from and gives to. */
  source: Source;
  rand: () => number;
  private held: Record<Btn, boolean> = { jump: false, attack: false, parry: false, dodge: false, interact: false, heavy: false, lock: false, hand: false, judge: false, arm: false, armBack: false };
  private pressed = 0; /** The press now being answered was made longer ago than a buffer lasts. */ get stalePress() { return this.time - this.pressed > T.buffer; }
  /** Presses still waiting to be taken, in seconds. */ readonly buf: Record<Btn, number> = { jump: 0, attack: 0, parry: 0, dodge: 0, interact: 0, heavy: 0, lock: 0, hand: 0, judge: 0, arm: 0, armBack: 0 };
  private coyote = 0; private regrab = 0; private lastWall: Solid | null = null; private stepDist = 0; gaze = 0; private mercy = 0; private stale = 0; private sure = 0; private tired = false; jarred = false; /** How long this dodge keeps the body from harm: one straight after another keeps it less. */ dodgeTo: number = T.iTo;
  private cp: { p: V3; yaw: number }; private strikeOn = new Map<string, number>(); private gusting = false;
  private off = new Set<string>(); private viewed = new Set<string>(); private woken = new Set<string>(); private tracks = new Map<string, { track: Track; m: MoverState }>(); private snap!: Snap; private cpWanted = true; /** Speed of the deck last jumped from: steering in the air is against it, not the shore. */ private deck = v(); /** The weight an aimed leap was reckoned with, kept until it lands. */ private weight = 1; private lastGust = { w: v(), t: -9 }; private scenedBy = '';
  private fallen = new Map<string, number>(); private solidIds = new Set<string>(); private siegeGroups: Set<string>; private bruised = 0; private burnBeat = 0; private bakeBeat = 0; private shot = 0; private shots = 0;

  /** Whom he has met and killed on the way down. The game puts in what the story so far has. */ known = new Known();
  /** True the first time he meets one of this sort, and never again. */ meet(type: string) { return this.known.meet(type); }
  constructor(level: Level, seed = 1, choices: Record<string, string> = {}, rivals: Rival[] = []) {
    this.choices = { ...choices };
    this.level = level; this.world = new World(level.solids, level.movers.map(m => m.solid)); this.rand = rng(seed); this.ice = level.lake ? new Ice(this, level.lake) : null; this.fight = new Fight(this); this.breeds = new Breeds(this); this.horde = new Horde(this); this.grasp = new Grasp(this); this.rivals = new Rivals(this, rivals);
    this.cp = { p: { ...level.spawn }, yaw: level.yaw };
    this.player = this.freshPlayer();
    this.enemies = [...level.enemies, ...this.rivals.spawns()].map(s => this.freshEnemy(s));
    for (const o of level.solids) { this.solidIds.add(o.id); if (o.off) { this.off.add(o.id); this.hidden.add(o.id); } }
    for (const o of [...level.movers, ...level.hazards, ...level.surfaces, ...level.colds, ...level.gravities ?? [], ...level.streams ?? [], ...level.winds]) if (o.off && o.id) this.off.add(o.id);
    for (const o of [...level.sieges, ...level.chases, ...(level.tinder ?? []).filter(t => !t.lit)]) this.off.add(o.id);
    this.siegeGroups = new Set(level.sieges.map(x => x.group));
    for (const m of level.movers) {
      const track = new Track(m, level.solids.find(o => o.id === m.solid)!), clock = m.phase ?? 0, c = track.at(clock);
      const st: MoverState = { id: m.id, solid: m.solid, mover: m, c, prev: { ...c }, vel: v(), travel: 0, on: !m.off, clock };
      this.movers.push(st); this.tracks.set(m.solid, { track, m: st }); this.world.place(m.solid, c);
    }
    this.ground = new Ground(level.tinder, seed);
    this.matter = new Matter({ world: this.world, ground: this.ground, windAt: p => this.windAt(p), cold: p => level.colds.some(z => this.isOn(z.id) && inZone(p, z.zone) && !z.warm.some(w => inZone(p, w))), marks: () => { const P = this.player, safe = P.state === 'dead' || P.state === 'move' || P.state === 'dive' || P.state === 'dodge' && P.t > T.iFrom && P.t < T.iTo || this.dashing; return [{ id: 'hero', p: P.p, r: T.radius, h: T.height, safe }, ...this.fight.live().map(e => ({ id: e.id, p: e.p, r: T.enemy[e.spawn.kind].r, h: T.height }))]; } }, level.springs, seed, level.water);
    this.warrior = new Warrior(this); this.calling = new Calling(this); this.rites = new Rites(this); this.source = this.rites;
    this.hazards = level.hazards.map(h => ({ id: h.id, hazard: h, phase: 'rest', left: 0 })); this.burn(false);
    this.sieges = level.sieges.map(x => ({ id: x.id, siege: x, on: false, t: 0, wave: 0, next: 0 }));
    this.chases = level.chases.map(x => { const path = new Path(x.path); return { id: x.id, chase: x, on: false, s: 0, u: 0, p: { ...x.path[0] }, yaw: path.yaw(0), path }; });
    this.snap = this.save(this.cp.p, this.cp.yaw); this.cpWanted = false;
    this.guardians = new Guardians(this, seed); for (const w of level.gifts?.ways ?? []) this.ways.add(w); this.flight = new Flight(this, level.streams ?? []); this.height = new Soar(this); this.swing = new Swing(this); this.wheel = new Wheel(this); this.hail = new Hail(this); this.force = new Force(this); this.flame = new Flame(this); this.slide = new Slide(this); this.glass = new Glass(this);
  }
  private save(p: V3, yaw: number): Snap {
    return {
      p: { ...p }, yaw, clock: this.clock, fired: new Set(this.fired), seen: new Set(this.seenScenes), armed: new Map(this.armed), off: new Set(this.off), strikes: new Map(this.strikeOn),
      woken: new Set(this.woken), taken: new Set(this.taken), objective: this.objective, movers: this.movers.map(m => [m.clock, m.travel]), sieges: this.sieges.map(x => [x.t, x.wave]), ground: this.ground.save(), matter: this.matter.save(), forms: { ...this.warrior.forms }, prayers: [...this.calling.prayers], ways: [...this.ways],
    };
  }
  /** The save as plain JSON, or null during a scene, and where the fight with a guardian leaves none that could be taken up again: the last one then stands, and this can be asked again later. It is what he would wake to if he died now. */
  keep(): Kept | null {
    const guardians = this.guardians.keep(); if (!guardians || this.done || this.cutscene) return null; const horde = this.level.horde?.group;
    const kept = pack(this.level, this.snap, { viewed: [...this.viewed], dead: this.enemies.filter(e => e.state === 'dead' && (e.spawn.group === horde || this.groupCleared(e.spawn.group))).map(e => e.id), slain: this.horde.dead, grace: this.arsenal.grace.have, weapon: this.player.weapon, guardians });
    kept.objective = this.guardians.restartObjective(guardians) ?? kept.objective;
    return kept;
  }
  /** Takes up a save from another day in a sim just made. False if it does not fit the level as it is built now: then throw this sim away and make another. */
  resume(kept: unknown): boolean {
    const got = unpack(kept, this.level, this.snap); if (!got) return false; const { snap, rest } = got;
    // A save from an earlier build can have a new phase and the previous instruction.
    snap.objective = this.guardians.restartObjective(rest.guardians) ?? snap.objective;
    this.snap = snap; this.cp = { p: { ...snap.p }, yaw: snap.yaw }; this.viewed = new Set(rest.viewed); if (rest.weapon in WEAPONS) this.player.weapon = rest.weapon; this.arsenal.grace.have = rest.grace; this.horde.dead = rest.slain;
    // Whoever had fallen lies out of sight: nobody saw it happen today.
    const dead = new Set(rest.dead); for (const e of this.enemies) if (dead.has(e.id)) { e.state = 'dead'; e.hp = 0; e.t = 99; e.p = { ...e.p, y: this.level.killY - 60 }; }
    this.breeds.tombs.reset(); /* whoever is gone for good lies under his lid, or his group would count as living */ this.respawn(); this.guardians.restore(rest.guardians); this.events = []; this.mercy = 2;
    // The level may have been rebuilt since. If there is nothing under his feet, or something about his ears, the save is worth nothing.
    // A guardian whose place has been rebuilt sets him down himself, and there he comes back to from now on.
    const p = this.player.p; if (Math.hypot(p.x - snap.p.x, p.y - snap.p.y, p.z - snap.p.z) > 0.5) { snap.p = { ...p }; snap.raised = false; this.cp = { p: { ...p }, yaw: this.player.yaw }; }
    const under = this.world.ground(p.x, p.z, p.y + 0.5); return !!under && under.y > p.y - 3 && !this.world.blocked(p.x, p.y + T.step + 0.1, p.z, 0.2, 1);
  }
  /** What goes with him out of here. */
  bears(): Bears { return { grace: this.arsenal.grace.have, weapon: this.player.weapon, forms: { ...this.warrior.forms }, prayers: [...this.calling.prayers], ways: [...this.ways] }; }
  /** This place as he leaves it, wherever his last checkpoint was. Null in the middle of a fight that cannot be kept. */
  leave(): Kept | null { const { done } = this; this.done = false; this.cp = { p: { ...this.player.p }, yaw: this.player.yaw }; this.snap = this.save(this.cp.p, this.cp.yaw); const k = this.keep(); this.done = done; return k; }
  /** Comes into a sim just made by a door, or at its beginning, with what he has on him. False if what was kept of the place does not fit it: throw this sim away. */
  enter(way: { at?: string; held?: unknown; bears?: Bears }): boolean {
    const door = way.at ? this.level.doors?.[way.at] : undefined, { p, yaw } = door ?? this.cp, b = way.bears; if (way.at && !door || way.held && !door) return false;
    const was = (way.held ?? pack(this.level, this.snap, { viewed: [], dead: [], slain: 0, grace: this.arsenal.grace.have, weapon: this.player.weapon, guardians: {} })) as Kept, own = this.warrior.forms, forms = { ...own, ...was.forms };
    for (const w of Object.keys(own) as (keyof typeof own)[]) forms[w] = Math.max(Number(forms[w]) || 0, Number(b?.forms[w]) || 0);
    this.done = false; this.going = null; return this.resume({ ...was, p: [p.x, p.y + 0.001, p.z], yaw, fired: [...Array.isArray(was.fired) ? was.fired : [], ...way.at ? [way.at] : [], /* how the place begins is behind him */ ...door && !way.held ? this.level.triggers.filter(t => !t.zone && !t.after && !t.cleared && !t.slain && !t.did && !t.chose && !t.interact).map(t => t.id) : []], forms, prayers: [...Array.isArray(was.prayers) ? was.prayers : [], ...b?.prayers ?? []], ways: [...Array.isArray(was.ways) ? was.ways : [], ...b?.ways ?? []], ...b ? { grace: b.grace, weapon: b.weapon } : {} });
  }
  private freshPlayer(): Player {
    return { p: { ...this.cp.p }, vel: v(), yaw: this.cp.yaw, down: v(0, -1, 0), state: 'air', t: 0, hp: T.hp, ire: 20, wrath: 0, move: null, climb: null, combo: 0, attackHit: false, assisted: false, dive: null, nest: 0, tumble: 0, stream: null, lean: 0, sinceHurt: 99, inWind: false, air: { hand: false, from: 0, extra: 0, ready: true, dash: 0, leap: true, wall: null, soar: '', fling: 0, stoop: null, swing: null, wheel: null, slide: null, under: null }, skate: null, last: { spent: false, quiet: 0, kills: 0 }, on: null, surface: null, sink: 0, cold: 0, act: null, fin: null, pain: null, lock: null, guard: T.block.most, still: 0, edge: 0, met: null, hand: null, sinceGuard: 99, sinceDodge: 99, plunge: false, sky: null, streak: { n: 0, t: 0, tier: 0, best: this.player?.streak.best ?? 0 }, weapon: this.player?.weapon ?? 'blade', ask: null, lastHit: null };
  }
  freshEnemy(s: EnemySpawn): Enemy {
    const common = (s.rank ?? (T.common.hp[s.kind] ? this.level.foes : 'elite') ?? 'elite') === 'common', hp = common ? T.common.hp[s.kind] ?? 40 : T.enemy[s.kind].hp;
    return { wing: Breeds.born(s.breed, s.id), common, lost: [], blow: null, thrown: false, id: s.id, spawn: s, p: { ...s.p }, yaw: s.yaw, state: s.dormant ? 'dormant' : 'idle', t: 0, hp, seen: 0, speed: 0, leg: 0, struck: false, landed: false, guard: T.guard.hits, act: null, lastMove: '', pain: null, poise: T.enemy[s.kind].poise, calm: 99, mercy: 0, spared: false, rival: null, still: 0, vy: 0, lifted: 0, from: 0, hurled: 0, float: 0, crash: false, rank: 9, place: 0, trod: [], eager: false, taken: 0, skirt: 0, balk: 0, vault: null, eye: 0, marooned: 0, last: -9, side: s.id.charCodeAt(s.id.length - 1) % 2 ? 1 : -1, push: { x: 0, z: 0 } };
  }
  emit(e: SimEvent) { this.events.push(e); }
  at(t: SimpleEvent) { this.emit({ t, p: { ...this.player.p } }); }

  get band(): IreBand {
    const { ire, wrath } = this.player;
    return wrath > 0 ? 'wrath' : ire < T.ire.sullen ? 'sullen' : ire >= T.ire.low ? 'righteous' : 'calm';
  }
  get inCombat() { return this.breeds.tombs.restless || this.enemies.some(e => e.state !== 'idle' && e.state !== 'dormant' && e.state !== 'dead'); }
  /** At a brink, with a following wind about to rise: a jump pressed a moment early waits for it. */
  private gathering(dx: number, dz: number) {
    const P = this.player; if (!dx && !dz || this.world.ground(P.p.x + dx * 1.7, P.p.z + dz * 1.7, P.p.y + T.step, 0.05)) return false;
    return this.level.winds.some(g => inZone(P.p, g.zone) && !this.blowing(g) && g.dir.x * dx + g.dir.z * dz > 0.5 && g.period - (this.clock + g.phase) % g.period < T.gather);
  }
  windAt(p: V3): V3 {
    const w = v();
    for (const g of this.level.winds) if (inZone(p, g.zone) && this.blowing(g)) { w.x += g.dir.x * g.strength; w.y += g.dir.y * g.strength; w.z += g.dir.z * g.strength; }
    return w;
  }
  blowing(g: Wind) { return (!g.id || this.isOn(g.id)) && (this.clock + g.phase) % g.period < g.on; }
  /** Is anything with an id (solid, mover, hazard, surface, cold, siege, chase) switched on? */
  tell(text: string) { this.hint = text; this.emit({ t: 'hint', p: { ...this.player.p }, text }); }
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
  endCutscene() { const id = this.cutscene; if (!id) return; this.seenScenes.add(id); this.viewed.add(id); this.cutscene = null; this.hitstop = 0; /* a blow held still when the scene began is not taken up again after it */
    // A checkpoint saved as the scene began must remember it as seen, or nothing that waits on it could happen after a death.
    if (this.snap.fired.has(this.scenedBy)) this.snap.seen.add(id);
    const n = this.events.length; this.triggers(); this.late.push(...this.events.slice(n)); }

  /** What share of a blow lands, after deaths at this checkpoint. */
  /** What the player has asked for in the settings: the share of each wound that is felt, and how wide his hand looks for something to throw at. It is no part of a save. */
  aid = { hurt: 1, aim: 1 };
  get ease() { return Math.max(T.pity.least, 1 - T.pity.per * Math.max(0, this.struggle - T.pity.after)); }
  choose(scene: string, option: string) { this.choices[scene] = option; }
  get checkpoint(): V3 { return this.cp.p; }
  /** Advance exactly one 1/60 s tick. Returns the events it produced. */
  step(inp: Input): SimEvent[] { this.advance(inp); this.guardians.tick(inp); if (!this.cutscene && !this.done) this.boons.tick(); return this.events; }
  private advance(inp: Input): SimEvent[] {
    this.events = this.late; this.late = []; this.tick++; this.sensing = inp.sense && !this.cutscene && this.player.state !== 'dead' && this.can('sense');
    for (const b of BTNS) {
      const on = !!inp[b]; if (on && !this.held[b] && (b === 'attack' || b === 'heavy')) this.pressed = this.time; if (on && !this.held[b]) this.buf[b] = (b === 'attack' || b === 'heavy' || b === 'hand' || b === 'arm' || b === 'armBack') && this.player.act ? T.queue : T.buffer; else if (this.hitstop <= 0 && this.player.still <= 0) this.buf[b] = Math.max(0, this.buf[b] - DT);
      this.held[b] = on;
    }
    if (this.cutscene || this.done) return this.events;
    if (this.hitstop > 0) { this.hitstop--; if (this.player.still > 0) this.player.still--; for (const e of this.enemies) if (e.still > 0) e.still--; return this.events; } // the two holds run together, not one after the other
    this.time += DT; this.clock += DT; const mine = this.calling.mine; this.asked = this.calling.hear(inp.ask ?? 0, !!inp.judge); if (mine) this.buf.judge = 0; /* a blow asked for too early does not break off a special: it follows it */ const busy = this.calling.going; if (busy && busy.open < 0 && (busy.id === 'rise' || busy.id === 'mill')) this.buf.attack = this.buf.heavy = 0;
    const P = this.player;
    const frozen = P.still > 0; if (frozen) P.still--; else P.t += DT; P.sinceHurt += DT; P.sinceGuard += DT; P.sinceDodge += DT; P.edge -= DT; if (P.pain) P.pain.t += DT; this.regrab -= DT; this.coyote -= DT; this.fight.token -= DT; this.shot -= DT; this.bruised -= DT; this.mercy -= DT; this.stale -= DT; this.sure -= DT; this.gaze = Number.isFinite(inp.look) ? inp.look! : P.yaw;
    if (P.state === 'dead') { if (P.t > T.again.wait || P.t > T.again.press && (['jump', 'attack', 'dodge', 'interact'] as const).some(b => this.buf[b] > 0)) this.respawn(); return this.events; }
    this.moveSolids(); if ((P.state as PlayerState) === 'dead') return this.events;
    if (this.level.winds.length) { const w = this.windAt(P.p); if (w.x || w.z) this.lastGust = { w, t: this.time }; }
    if (P.sinceGuard > T.block.rest) P.guard = Math.min(T.block.most, P.guard + T.block.back * DT); if (P.lock && !this.fight.foe(P.lock)) P.lock = null; if (this.take('lock')) this.fight.lock(); if (inp.swap && P.lock) this.fight.shift(inp.swap);
    if (!frozen) { this.movePlayer(inp); this.grasp.tick(!!inp.hand, () => this.freehand() && this.take('hand')); if (this.held.interact && this.fight.kneeling()) this.buf.interact = 0; this.fight.judge(this.held.interact); }
    if (P.tumble > 0) P.tumble = Math.max(0, P.state === 'ground' ? P.tumble - DT : 0); this.look(); this.terrain();
    this.anger();
    this.fight.count();
    this.fight.debts(); this.fight.foes(); this.rites.step(); this.warrior.step(); this.calling.step(); this.rivals.step();
    this.shafts();
    this.ruin();
    this.burn(true);
    this.dangers(); this.perils.step();
    this.encounters();
    this.ice?.step();
    if (P.p.y < this.level.killY) this.kill('fall');
    for (const [id, t] of this.armed) this.armed.set(id, t - DT);
    this.reprieve();
    if ((P.state as PlayerState) !== 'dead') { if (this.teaches) this.count(); this.triggers(); this.settle(); }
    return this.events;
  }
  /** The story has left the sword behind, but the place still offers something to lift. The cold, when it takes the sword arm, takes the hand too. */
  private get unarmed() { return this.taken.has('attack') && this.player.cold < T.cold.attack && this.matter.wells.length > 0; }
  /** Is there a gap for the hand? The same one a cut would have. */
  private freehand() { const P = this.player, m = P.state === 'attack' && P.act ? heroMove(P.act.id) : null; return (this.can('attack') || this.unarmed) && (this.fight.freed && P.state === 'attack' || P.state === 'ground' || P.state === 'guard' || P.state === 'air' || P.state === 'dodge' && P.t >= T.dodgeCut || !!m && !P.hand && P.act!.t >= m.light); }
  private take(b: Btn) { if (this.buf[b] > 0) { this.buf[b] = 0; return true; } return false; }
  /** What was pressed while he could not yet do it is still wanted, for so many seconds more. */
  keeps(secs: number) { for (const b of ['attack', 'heavy'] as const) if (this.buf[b] > 0) this.buf[b] = Math.max(this.buf[b], secs + 3 * DT); }
  set(s: PlayerState) { const P = this.player; if (P.sky) { P.sky = null; P.act = null; } P.state = s; P.t = 0; this.fight.close.on = null; P.air.hand = false; P.air.dash = 0; P.air.wall = null; P.air.soar = ''; P.air.fling = 0; P.air.stoop = null; P.air.swing = null; P.air.under = null; if (P.air.wheel || P.air.slide || P.skate) { P.air.wheel = P.air.slide = P.skate = null; P.lean = 0; } if (s !== 'dive') P.nest = 0; if (s !== 'air') { P.air.ready = P.air.leap = true; this.height.land(); } }
  /** Going through the air too fast to be touched. */
  get dashing() { const P = this.player; return P.state === 'air' && P.air.dash > T.dash.secs - T.dash.safe; }
  /** When the one blow that spares him comes round again. */
  private reprieve() {
    const L = this.player.last; if (!L.spent) return; L.quiet = this.inCombat || this.guardians.active ? 0 : L.quiet + DT; for (const e of this.events) if (e.t === 'kill') L.kills++;
    if (L.quiet >= T.last.quiet || L.kills >= T.last.kills) L.spent = false;
  }

  private get grounded() { const s = this.player.state; return s === 'ground' || s === 'dodge' || s === 'attack' || s === 'parry' || s === 'guard' || s === 'ask' || s === 'finish' || s === 'hurt'; }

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
        if (Math.abs(e.p.y - oldTop) < 0.12 && this.world.over(m.solid, e.p.x, e.p.z, 0.1)) { e.p.x += d.x; e.p.y += d.y; e.p.z += d.z; } else if (this.world.depth(m.solid, e.p, 0.4, 1.8, T.step) > 0) this.fight.nudge(e, 0, 0);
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
  /** What last struck him in passing, and when it last touched him. */ private swept = { id: '' as MoverState['solid'], t: -9 };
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
    // One pass is one wound: until it has been off him for a second it only pushes him, and off its nearer side, not the whole length of its lane before it.
    const again = this.swept.id === m.solid && this.time - this.swept.t < 1; if (again) { this.swept.t = this.time; if (sp > 1) { const nx = -m.vel.z / sp, nz = m.vel.x / sp, k = Math.sign(ox * nx + oz * nz || 1) * T.shoulder * DT; P.p.x += nx * k; P.p.z += nz * k; } }
    if (hit && toward && !again && !this.perils.busy && this.bruised <= 0 && Math.hypot(sp, m.vel.y) > 0.4 && this.hurt(hit.damage, null, 'crush')) {
      this.bruised = 0.8; this.swept = { id: m.solid, t: this.time }; this.at('knock'); if ((P.state as PlayerState) === 'dead') return;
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
    // It takes whoever stands still. A blow keeps it from closing, and nobody goes under in the middle of a finisher.
    const busy = P.state === 'attack' || P.state === 'finish';
    if ((busy || this.breeds.sullens.holds) && f?.kind === 'mire') { /* as deep as he was */ } else if (f?.kind === 'mire' && f.sink !== 0 && Math.hypot(P.vel.x, P.vel.z) < 0.5) { P.sink += DT / (f.sink ?? T.mire.sink); if (P.sink >= 1) { P.sink = 1; return this.kill('mire'); } } else P.sink = Math.max(0, P.sink - DT / T.mire.free);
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
    // Ice has him: struggling breaks it sooner. Earth has his feet: he can fight, and a dodge tears him free.
    const A = this.arsenal; if (A.held('hero') && P.state !== 'air' && P.state !== 'climb') { if (this.take('dodge') || this.take('attack') || this.take('jump')) A.of('hero').struggle(); P.act = null; P.ask = null; P.vel.x = P.vel.z = 0; if (P.state !== 'ground' && P.state !== 'hurt') this.set('ground'); return this.integrate(); }
    if (this.breeds.sullens.holds) { if (this.buf.dodge > 0 || this.buf.jump > 0) { this.buf.dodge = this.buf.jump = 0; this.breeds.sullens.torn(); } else { mx = mz = 0; } }
    if (this.buf.dodge > 0 && A.ails.get('hero')?.has('bound')) { this.buf.dodge = 0; A.of('hero').end('bound'); }
    const mag = Math.min(1, m), dx = m > 0.1 ? mx / mag : 0, dz = m > 0.1 ? mz / mag : 0;
    if (inp.sprint && !this.can('sprint')) inp = { ...inp, sprint: false };
    for (const b of ['jump', 'attack', 'parry', 'dodge'] as const) if (this.buf[b] > 0 && !this.can(b)) this.buf[b] = 0; if (!this.can('attack')) this.buf.heavy = 0;
    if (P.sink > T.mire.held) this.buf.jump = this.buf.dodge = 0;
    this.force.tick(DT); if (this.hail.step(dx, dz)) return this.integrate();
    this.swing.look(inp.look); if (this.swing.at && this.buf.hand > 0 && this.swing.hook()) this.buf.hand = 0;
    switch (P.state) {
      case 'move': if (this.breeds.talons.carry(inp, dx, dz, b => this.take(b))) return; return this.scripted();
      case 'dive': return this.diving(dx, dz);
      case 'climb': return this.climbing(inp, dx, dz);
      case 'fly': return this.flight.step(inp, dx, dz, b => this.take(b));
      case 'finish': this.fight.finishing(); if (!this.fight.freed || (P.state as PlayerState) !== 'finish') return; if (!this.buf.attack && !this.buf.heavy && !this.buf.dodge && !((inp.mx || inp.mz) && quickOf(P.fin!.id))) return; this.fight.leave(); this.set('ground'); break;
      case 'ask': this.rites.asking(); break;
      case 'dodge': if (P.t >= T.dodgeDur) this.set('ground'); P.sinceDodge = 0; break;
      case 'parry': if (inp.parry && P.t >= this.parryWindow + 0.05) { this.stale = this.sure > 0 ? 0 : T.parryRest; this.set('guard'); } else if (P.t >= T.parryDur) { this.stale = this.sure > 0 ? 0 : T.parryRest; this.set('ground'); } break;
      case 'guard': if (!inp.parry || P.wrath > 0 || !this.can('parry')) this.set('ground'); break;
      case 'hurt': if (P.t >= (P.pain?.dur ?? T.hurtDur)) { P.pain = null; this.set('ground'); } break;
      case 'attack': this.fight.swing(dx, dz, !!inp.heavy, this.buf.jump > 0, inp.attack); if (P.sky) this.buf.heavy = this.buf.jump = 0; break;
    }
    const cut = P.state === 'attack' && P.act ? heroMove(P.act.id) as ArmsMove : null, at = P.act?.t ?? 0, free = P.state === 'ground' || P.state === 'guard' || P.state === 'ask' && P.ask!.t >= asking(P.ask!.id).guard, gathering = P.act?.id === 'heavy' && P.act.gather > 0;
    if (free || cut && (at >= cut.guard || P.act!.met && !cut.hits[P.act!.n] && at >= cut.hits[cut.hits.length - 1].to + T.landed /* it has landed and is over: he is free to go; a miss holds him longer */ || gathering || P.act!.late && at < cut.hits[0].from) || P.state === 'hurt' && P.t >= (P.pain ? P.pain.dur * T.recoverEarly : T.hurtGuard)) {
      const asks = this.rites.press(this.asked, this.buf.arm > 0 ? 1 : this.buf.armBack > 0 ? -1 : 0); this.buf.arm = this.buf.armBack = 0; if (this.buf.judge > 0 && P.state !== 'ask' && this.can('attack') && (this.buf.judge = 0, this.rites.judge())) { /* he calls it down */ } else if (asks && P.state !== 'ask' && this.calling.call(asks, dx, dz)) { /* he asks */ }
      else if (this.buf.dodge > 0 && (this.slide.begin(dx, dz) || this.glass.dive())) { this.buf.dodge = 0; return; }
      else if (this.take('dodge')) {
        P.ask = null; const f = dx || dz ? { x: dx, z: dz } : { x: -fwd(P.yaw).x, z: -fwd(P.yaw).z };
        P.vel.x = f.x * T.dodgeV; P.vel.z = f.z * T.dodgeV; P.act = null; P.pain = null; this.dodgeTo = P.sinceDodge < T.dodgeRest ? T.iStale : T.iTo; this.set('dodge'); this.at('dodge');
      } else if (P.wrath <= 0 && P.state !== 'guard' && this.take('parry')) { this.grasp.set(); this.tired = this.stale > 0; P.act = null; P.pain = null; const e = this.fight.foe(P.lock) ?? this.fight.target(dx, dz, 5); if (e) P.yaw = yawOf(e.p.x - P.p.x, e.p.z - P.p.z); this.set('parry'); }
    }
    if ((P.state as PlayerState) === 'ground' && !this.fight.close.on || (P.state as PlayerState) === 'guard' || P.state === 'dodge' && P.t >= T.dodgeCut || P.state === 'ask' && P.ask!.t >= asking(P.ask!.id).light || P.state === 'attack' && cut || this.fight.freed) {
      const late = this.fight.freed ? 0 : this.jarred && cut ? cut.dur - DT * 1.5 : 0, at = this.fight.freed ? 99 : P.act?.t ?? 0, heavy = this.buf.heavy > 0 && (!cut || at >= Math.max(cut.heavy, late)), light = !heavy && this.buf.attack > 0 && (!cut || at >= Math.max(cut.light, late));
      if ((heavy || light) && this.warrior.soon) { const b = heavy ? 'heavy' : 'attack'; this.buf[b] = Math.max(this.buf[b], 2 * DT); } else if (heavy || light) { this.buf.heavy = this.buf.attack = 0; const sneak = P.state === 'ground' ? this.takedown() : null; if (sneak) { if (this.fight.quietly(sneak)) return; this.pounce(sneak); } else if ((P.state === 'guard' || inp.parry && !!cut?.lets) && this.warrior.far(heavy, dx, dz)) return; else this.fight.begin(heavy, dx, dz, inp.sprint); if ((P.state as PlayerState) === 'move') return; }
    }
    if (this.vow && P.state !== 'ground') this.vow = null;
    if (this.vow) { const v = this.vow, o = outward(v.to), x = o.x - P.p.x, z = o.z - P.p.z; if ((dx || dz) && x * dx + z * dz < -0.3 * Math.hypot(x, z)) this.vow = null; else if (!this.runUp(v.to, v.t)) { this.dive(v.to.to, v.to.by); return; } }
    if (this.vow) { /* he is on his way to the brink */ }
    else if (P.state === 'ground' && this.fight.close.step(dx, dz)) { /* he is on his way to a man */ }
    else if (P.state === 'ground') {
      const f = this.surfaceAt(P.p), ice = f?.kind === 'ice', slow = (f ? f.slow ?? (f.kind === 'mire' ? T.mire.slow : f.kind === 'river' ? T.river.slow : 1) : 1) * (1 - P.cold * T.cold.slow) * (1 - P.sink * 0.6) * (P.hand ? T.hand.pace : 1) * (1 - Math.min(0.5, (this.matter.current(P.p)?.deep ?? 0) * 0.7)) * (this.matter.mud(P.p) ? MATTER.mud.hero : 1) * this.rites.arsenal.slow('hero');
      const held = inp.sprint ? undefined : this.fight.foe(P.lock), sp = (inp.sprint ? T.sprint : held ? T.lock.walk : T.walk) * slow, acc = (ice ? dx || dz ? T.ice.accel : T.ice.brake : T.accel) * DT;
      const glides = !held && this.glass.step(inp, dx * mag, dz * mag, slow); if (!glides) { P.skate = null; P.vel.x = approach(P.vel.x, dx * sp * mag, acc); P.vel.z = approach(P.vel.z, dz * sp * mag, acc); }
      if (this.buf.jump > 0 && !held && !this.gathering(dx, dz) && this.glass.leap()) { this.buf.jump = 0; return this.integrate(); } if (glides) { /* he faces the way he goes */ } else if (held) P.yaw = turn(P.yaw, yawOf(held.p.x - P.p.x, held.p.z - P.p.z), T.turn * DT); else if (dx || dz) P.yaw = turn(P.yaw, yawOf(dx, dz), T.turn * DT);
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
      if (P.air.under && this.glass.below(dx, dz, () => this.take('jump') || this.take('dodge') || this.take('attack'))) return; if (P.air.slide && this.slide.step(inp, dx, dz, () => this.take('jump'))) return; this.flight.idle(); if (this.flight.enter(false)) return;
      if (this.flight.fall(dx, dz, this.buf)) return this.integrate();
      const A = P.air; if (A.swing && this.swing.step({ ...inp, mx: dx * mag, mz: dz * mag }, this.held.hand, () => this.take('jump'))) return this.integrate(); if (A.wall && this.height.run(inp, () => this.take('jump'))) return this.integrate();
      if (this.wheel.step(inp, dx, dz, this.held.jump)) return (P.state as PlayerState) === 'air' ? this.integrate() : undefined;
      if (A.dash > 0 && (A.dash -= DT) <= 0) { const l = Math.hypot(P.vel.x, P.vel.z) || 1, k = this.flame.proof > 0 ? T.flame.after : T.dash.after; A.dash = 0; P.vel.x *= k / l; P.vel.z *= k / l; }
      if (A.ready && P.t > T.dash.from && this.take('dodge')) { // once, whichever way he leans, and level while it lasts
        const f = dx || dz ? { x: dx, z: dz } : fwd(P.yaw); this.grasp.drop(); A.ready = A.hand = false; A.dash = T.dash.secs; P.assisted = P.plunge = false; P.vel = v(f.x * T.dash.v, 0, f.z * T.dash.v); P.yaw = yawOf(f.x, f.z); this.at('dash');
      }
      if (A.hand && this.windAt(P.p).y > 0) A.hand = false; // a rising wind has him now, and letting go of the button is no matter
      if (A.dash > 0 && P.act) P.act = null; if (this.fight.sky.step(dx, dz, this.buf)) { this.integrate(); return; }
      if (A.hand && !this.held.jump && P.t >= T.hop.least && P.vel.y > T.hop.cut) P.vel.y = T.hop.cut;
      if (!P.assisted && !A.dash && !(A.fling > 0)) {
        const w = this.windAt(P.p), sp = inp.sprint ? T.sprint : T.walk;
        if ((dx || dz) && !(A.soar === 'kick' && P.t < T.soar.free) /* thrown off a wall, he goes where it threw him */) { P.vel.x = approach(P.vel.x, dx * sp + this.deck.x, T.airAccel * DT); P.vel.z = approach(P.vel.z, dz * sp + this.deck.z, T.airAccel * DT); }
        P.vel.x += w.x * DT; P.vel.z += w.z * DT; P.vel.y += w.y * DT;
      }
      if (this.buf.jump > 0 && P.t > 0.05 && this.force.press(dx, dz)) { this.buf.jump = 0; return this.integrate(); }
      if (this.coyote <= 0 && this.buf.jump > 0 && P.t > 0.05 && this.ways.has('leap') && this.weighed(P.p)) this.height.refuse();
      if (this.left < T.faith.late && this.buf.jump > 0) { const l = this.faithful(dx, dz); if (l) { this.buf.jump = 0; this.dive(l.to, l.by); return; } }
      if (this.coyote > 0 && this.take('jump')) this.jump(dx, dz, inp.sprint); else if (this.buf.jump > 0 && (this.has('leap') || this.has('walls')) && P.t > 0.05 && this.height.press(dx, dz, inp.sprint)) this.buf.jump = 0;
      if (this.buf.judge > 0 && P.t > 0.1 && this.can('attack')) { this.buf.judge = 0; this.rites.judge(); }
      // Out of the air, blade first.
      if (!P.plunge && (this.buf.attack > 0 || this.buf.heavy > 0) && P.t > 0.12 && (!P.assisted || P.vel.y < 0)) {
        const g = this.world.ground(P.p.x, P.p.z, P.p.y + 0.1), below = g && this.fight.below(g.y), hail = this.hail.ready; if (g && P.p.y - g.y > 0.7 && (hail || below || this.inCombat && !P.assisted) /* a man who has not seen him will do as well; and a leap that is carrying him somewhere is broken off only for a man under him */) { this.buf.attack = this.buf.heavy = 0; P.plunge = true; P.vel.y = Math.min(P.vel.y, -T.plunge); if (hail) this.hail.take(); const e = this.fight.target(dx, dz, 3.4) ?? below; if (e) { P.assisted = false; const d = hdist(e.p, P.p) || 1, k = clamp((d - 1.2) / 0.2, 0, 7); P.vel.x = (e.p.x - P.p.x) / d * k; P.vel.z = (e.p.z - P.p.z) / d * k; P.yaw = yawOf(e.p.x - P.p.x, e.p.z - P.p.z); } }
      }
      const h = Math.hypot(P.vel.x, P.vel.z), ax = dx || (h > 1 ? P.vel.x / h : 0), az = dz || (h > 1 ? P.vel.z / h : 0);
      if ((ax || az) && this.regrab <= 0 && this.grab(ax, az)) return;
      if (h > 1) P.yaw = turn(P.yaw, yawOf(P.vel.x, P.vel.z), T.turn * DT);
    } else if ((P.state as PlayerState) === 'guard') { const e = this.fight.foe(P.lock) ?? this.fight.target(0, 0, 5), k = T.block.walk; P.vel.x = approach(P.vel.x, dx * k * mag, 40 * DT); P.vel.z = approach(P.vel.z, dz * k * mag, 40 * DT); if (e) P.yaw = turn(P.yaw, yawOf(e.p.x - P.p.x, e.p.z - P.p.z), 9 * DT); }
    else if (P.state === 'parry' || P.state === 'hurt') { P.vel.x *= 0.86; P.vel.z *= 0.86; /* a blow lays him down at a brink, never over it */ const l = Math.hypot(P.vel.x, P.vel.z); if (P.state === 'hurt' && l > 0.2) this.lip({ x: P.vel.x / l, z: P.vel.z / l }); }
    else if (P.state === 'dodge') { const l = Math.hypot(P.vel.x, P.vel.z); if (l > 1) this.lip({ x: P.vel.x / l, z: P.vel.z / l }); const k = P.t > 0.28 ? 0.86 : 0.985; P.vel.x *= k; P.vel.z *= k; }
    this.integrate();
  }

  /** A living body is a body: whoever walks into one shoulders it aside, and is slowed by it. The great ones do not give way. */
  private jostle(from: { x: number; z: number }) {
    const P = this.player, most = Math.hypot(P.p.x - from.x, P.p.z - from.z); if (most < 1e-4) return;
    for (const e of this.fight.live()) {
      if (e.state === 'broken' || e.state === 'launch' || Math.abs(e.p.y - P.p.y) > 1) continue; const big = e.spawn.kind === 'brute', x = e.p.x - P.p.x, z = e.p.z - P.p.z, d = Math.hypot(x, z), room = T.radius + T.enemy[e.spawn.kind].r * T.jostle.close, deep = room - d; if (deep <= 0 || d < 0.01) continue;
      const give = big ? 0 : T.jostle.give, aside = Math.min(deep * give, T.jostle.pace * DT), went = aside > 0 && this.fight.nudge(e, x / d * aside, z / d * aside) === 'ok', back = Math.min(went ? deep - aside : deep, most); P.p.x -= x / d * back; P.p.z -= z / d * back;
    }
  }
  private integrate() {
    // He has just given himself to a leap of faith: the lip he goes from is no longer his ground, and its edge must not turn the leap into a plain fall.
    if (this.player.state === 'dive') return;
    const P = this.player, grounded = P.state !== 'air', prevY = P.p.y;
    if (grounded) {
      const w = this.windAt(P.p), f = this.surfaceAt(P.p), run = this.matter.current(P.p), flow = f?.kind === 'river' ? f.flow : run ? { x: run.x * Math.min(0.6, run.deep), z: run.z * Math.min(0.6, run.deep) } : undefined; P.inWind = !!(w.x || w.z);
      // Feet hold at a brink: wind on the ground hampers, but never carries anyone over a deadly edge.
      if (P.inWind) { const l = Math.hypot(w.x, w.z), g = this.world.ground(P.p.x + w.x / l * 0.5, P.p.z + w.z / l * 0.5, P.p.y + T.step, 0.05); if (!g || g.y < P.p.y - 5) w.x = w.z = 0; }
      const from = { ...P.p }; P.p.x += (P.vel.x + w.x * 0.12 + (flow?.x ?? 0)) * DT; P.p.z += (P.vel.z + w.z * 0.12 + (flow?.z ?? 0)) * DT;
      if (P.state === 'ground') this.jostle(from); this.world.push(P.p, T.radius, T.height, T.step);
      // Pushed out on the far side of a wall: he never went through it.
      if (hdist(from, P.p) > 0.3 && this.world.ray({ ...from, y: from.y + 1.2 }, { ...P.p, y: from.y + 1.2 }) < 1) { P.p = from; P.vel.x = P.vel.z = 0; }
      const g = this.world.ground(P.p.x, P.p.z, P.p.y + T.step + 0.02);
      if (g && g.y >= P.p.y - T.step - 0.05) {
        P.p.y = g.y; P.vel.y = 0; P.on = g.s;
        this.stepDist += Math.hypot(P.vel.x, P.vel.z) * DT;
        if (this.stepDist > 2.1 && P.state === 'ground') { this.stepDist = 0; this.at('step'); }
      } else { this.set('air'); P.vel.y = 0; P.assisted = false; this.coyote = T.coyote; }
      return;
    }
    // In the air: sideways first, at the old height, then straight up or down. Testing walls at the new height would mistake a floor just passed through for a wall.
    const A = P.air, light = P.assisted ? this.weight : this.gravity, floor = A.hand && P.vel.y < 0 && P.p.y > A.from && light === 1 ? this.world.ground(P.p.x, P.p.z, P.p.y) : null, quick = floor && floor.y > A.from - T.hop.floor ? T.hop.fall : 1; if (quick > 1) A.extra -= 2 * T.gravity * (quick - 1) * P.vel.y * DT;
    P.on = null; if (!A.dash) P.vel.y = Math.max(-60, P.vel.y - (P.sky && P.sky.hang > 0 ? T.sky.g : T.gravity * light * quick) * DT); P.p.x += P.vel.x * DT; P.p.z += P.vel.z * DT;
    if (this.world.push(P.p, T.radius, T.height, 0.1) && P.assisted) P.assisted = false;
    if (P.vel.y > 0) {
      const roof = this.world.ceiling(P.p.x, P.p.z, prevY + 1.1) - T.height; P.p.y = prevY + P.vel.y * DT;
      if (P.p.y > roof) { P.p.y = Math.max(Math.min(prevY, P.p.y), roof); P.vel.y = 0; }
      return;
    }
    P.p.y += P.vel.y * DT; const g = this.world.ground(P.p.x, P.p.z, prevY + 0.1);
    if (g && P.p.y <= g.y) {
      const hail = P.plunge && this.hail.from > 0, speed = hail || P.air.stoop !== null || P.plunge && this.fight.below(g.y, T.under) ? 0 /* he came down on purpose, and on somebody, who breaks his fall */ : P.plunge ? Math.sqrt(Math.max(0, P.vel.y ** 2 - T.plunge ** 2)) /* the stroke spends the speed he gave it */ : Math.sqrt(Math.max(0, P.vel.y ** 2 - (A.hand ? A.extra : 0))) /* and falling fast from a jump must not hurt more */; P.p.y = g.y; P.vel.y = 0; P.assisted = false; P.on = g.s; this.deck = v(); const m = this.moverOf(g.s.id); if (m?.on) { P.vel.x -= m.vel.x; P.vel.z -= m.vel.z; } this.set('ground'); this.emit({ t: 'land', p: { ...P.p }, speed }); if (P.plunge) { P.plunge = false; this.fight.play('plunge', null); if (hail) this.hail.land(); }
      if (speed > T.deathFall) this.kill('fall'); else if (speed > T.hurtFall) this.hurt(Math.round((speed - T.hurtFall) * 8), null, 'fall');
    }
  }

  private jump(dx: number, dz: number, sprint: boolean) {
    const P = this.player;
    // He looks for the leap of faith he faces, runs up to the brink of it if he stands back from it, and goes.
    const l = this.faithful(dx, dz); if (l) { if (P.state === 'ground' && this.runUp(l, 0)) return; this.dive(l.to, l.by); return; }
    if (this.flight.enter(true)) return;
    if ((dx || dz) && this.assist(dx, dz, true)) return;
    const m = P.on && P.state === 'ground' ? this.moverOf(P.on.id) : undefined;
    P.vel.y = T.jumpV; P.assisted = false; this.coyote = 0;
    if (dx || dz) { const s = (sprint ? T.sprint : T.walk) * (1 - P.cold * T.cold.slow); P.vel.x = dx * s; P.vel.z = dz * s; }
    this.deck = m?.on ? v(m.vel.x, 0, m.vel.z) : v();
    if (m?.on) { P.vel.x += m.vel.x; P.vel.y += Math.max(0, m.vel.y); P.vel.z += m.vel.z; }
    this.set('air'); P.air.hand = true; P.air.from = P.p.y; P.air.extra = 0; this.at('jump');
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
    this.at(kind === 'emerge' ? 'emerge' : kind === 'takedown' ? 'takedown' : kind === 'vault' || kind === 'hop' ? 'vault' : kind === 'mantle' ? 'mantle' : 'grab');
  }
  private standAt(f: Face, inset: number): V3 { const P = this.player, k = f.dist + inset; return { x: P.p.x - f.nx * k, y: f.top, z: P.p.z - f.nz * k }; }
  /** Out of the water, hand over hand, on to `to`. */ haul(to: V3, secs: number) { this.script('mantle', { ...to }, secs, 0); }
  clear(p: V3) { return !this.world.blocked(p.x, p.y + 0.02, p.z, 0.25, 1.6); }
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
      P.vel.y = this.has('walls') ? T.soar.spring : T.soar.hitch;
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
  /** The leap of faith near him, or null. `k`: 0 to 1 as he comes up to where he can go from. `ready`: a press of jump now is that leap. `p` and `dir`: the lip and the way out over it, unless the ledge itself moves. Whatever shows him the leap reads this, so that sign and rule are one. */
  brink: { leap: Leap; to: V3; k: number; ready: boolean; p: V3 | null; dir: { x: number; z: number } } | null = null;
  /** 0 to 1: he stands still at a deadly edge with his face to it, and no leap is there. */ verge = 0;
  private lips = new Map<Leap, ReturnType<typeof brink>>(); private left = Infinity; private had: Leap | null = null;
  /** The leap a press would make. It may come a little before he is there, while he runs at it, and a little after he has walked off the edge. */
  private faithful(dx = 0, dz = 0): Leap | null {
    const P = this.player, F = T.faith, d = meant(this, dx, dz), leaps = this.level.leaps; if (!leaps.length) return null; if (P.state === 'air') { const l = this.left < F.late ? this.had : null; if (!l) return null; const o = outward(l), x = o.x - P.p.x, z = o.z - P.p.z; return x * d.x + z * d.z > FAITH.cone * Math.hypot(x, z) ? l : null; }
    const sure = (l: Leap | null) => l && this.reaches(l) ? l : null, here = faith(leaps, P.p, d) ?? sure(faith(leaps, P.p, d, F.near)); if (here) return here; const x = P.p.x + P.vel.x * F.soon, z = P.p.z + P.vel.z * F.soon, g = Math.hypot(P.vel.x, P.vel.z) > 1 ? this.world.ground(x, z, P.p.y + T.step) : null; return g && Math.abs(g.y - P.p.y) < 1 ? sure(faith(leaps, { x, y: g.y, z }, d, F.near)) : null;
  }
  /** Nothing stands between him and the place it is made from: what is forgiven him is a step too few, never a gate that is shut. */
  private reaches(l: Leap): boolean { const P = this.player, { c, h } = l.zone, x = clamp(P.p.x, c.x - h.x, c.x + h.x), z = clamp(P.p.z, c.z - h.z, c.z + h.z), y = P.p.y + 0.9; return this.world.ray({ ...P.p, y }, { x, y, z }, 0.1) >= 1; }
  /** What stands before him, once a tick. */
  private look() {
    const P = this.player, F = T.faith, free = !this.cutscene && P.sink <= 0.3 && this.can('jump'); this.left = P.state === 'ground' ? 0 : P.state === 'air' && !P.air.hand && !P.air.soar && !P.assisted && !(P.air.fling > 0) ? this.left + DT : Infinity; this.brink = null;
    const f = fwd(P.yaw), afoot = P.state === 'ground' && free; if (free && (afoot || P.state === 'air' && this.left < F.late)) {
      const now = this.faithful(); if (afoot) this.had = now; const near = now ? { leap: now, d: 0 } : afoot ? reached(this.level.leaps, P.p, f, F.see) : null;
      if (near) { const l = near.leap; let lip = this.lips.get(l); if (lip === undefined) this.lips.set(l, lip = brink((x, z, y) => this.world.ground(x, z, y), l)); const o = outward(l), x = o.x - P.p.x, z = o.z - P.p.z, h = Math.hypot(x, z) || 1; this.brink = { leap: l, to: l.to, k: 1 - clamp(near.d / F.see, 0, 1), ready: !!now, p: lip?.p ?? null, dir: lip?.dir ?? { x: x / h, z: z / h } }; }
    }
    let deep = false; if (afoot && !this.brink && !this.inCombat && Math.hypot(P.vel.x, P.vel.z) < 0.6) { const g = this.world.ground(P.p.x + f.x * 0.7, P.p.z + f.z * 0.7, P.p.y + T.step, 0.05); deep = (!g || P.p.y - g.y > F.deep) && this.world.ray({ ...P.p, y: P.p.y + 1 }, { x: P.p.x + f.x * 1.2, y: P.p.y + 1, z: P.p.z + f.z * 1.2 }) >= 1; } this.verge = approach(this.verge, deep ? 1 : 0, DT * 3.5);
  }
  /** The leap he has said yes to and is running up to. A blow, or a step the other way, and he thinks better of it. */ vow: { to: Leap; t: number } | null = null;
  /** One stride towards the brink. False: this is the place to go from. */
  private runUp(l: Leap, t: number): boolean {
    const P = this.player, o = outward(l), x = o.x - P.p.x, z = o.z - P.p.z, d = Math.hypot(x, z), f = { x: x / (d || 1), z: z / (d || 1) }, g = this.world.ground(P.p.x + f.x * 0.55, P.p.z + f.z * 0.55, P.p.y + T.step, 0.05);
    if (d < 1.5 || t > T.faith.most || !g || g.y < P.p.y - 0.9 || this.world.face(P.p, f.x, f.z, 0.6) || t > 0.2 && Math.hypot(P.vel.x, P.vel.z) < 1) { this.vow = null; return false; }
    this.vow = { to: l, t: t + DT }; P.vel.x = approach(P.vel.x, f.x * T.sprint, T.accel * DT); P.vel.z = approach(P.vel.z, f.z * T.sprint, T.accel * DT); P.yaw = turn(P.yaw, yawOf(f.x, f.z), T.turn * DT); return true;
  }
  dive(to: V3, by?: V3) {
    const P = this.player; if (P.state === 'dead') return; P.climb = null; P.on = null; P.assisted = false;
    P.dive = { ...to }; P.move = { kind: 'vault', from: { ...P.p }, to: { ...to }, dur: Math.max(0.9, Math.sqrt(2 * Math.max(1, P.p.y - to.y) / T.gravity) * 1.15), arc: 0, on: null, by, bend: by ? 1 : clearFall(p => this.world.blocked(p.x, p.y + 0.3, p.z, 0.25, 1.2), P.p, to) }; this.vow = null;
    P.yaw = yawOf((by ?? to).x - P.p.x, (by ?? to).z - P.p.z); this.set('dive'); this.at('dive');
  }
  private diving(dx: number, dz: number) {
    const P = this.player, m = P.move, F = T.faith; if (!m) { P.nest += DT; if (P.nest > F.lie || P.nest > F.still && (dx || dz || (['jump', 'attack', 'heavy', 'dodge', 'parry'] as const).some(b => this.buf[b] > 0))) this.emerge(dx, dz); return; }
    const u = Math.min(1, P.t / m.dur), f = fwd(P.yaw); P.p = falling(m.from, m.to, u, m.bend, m.by); if (!m.out && P.t > m.dur - F.turn) m.out = dx * f.x + dz * f.z > 0.2 ? 'roll' : 'lie';
    if (u < 1) return; P.p = { ...m.to }; P.move = null; P.dive = null; P.vel = v(); this.at('splash');
    if (m.out === 'roll') { P.vel.x = f.x * F.out; P.vel.z = f.z * F.out; this.set('ground'); P.tumble = F.tumble; } else P.nest = DT;
  }
  /** Up and out of the heap, the way he pushes, if there is floor there. */
  private emerge(dx: number, dz: number) {
    const P = this.player, F = T.faith, f = dx || dz ? { x: dx, z: dz } : fwd(P.yaw), to = { x: P.p.x + f.x * F.step, y: P.p.y, z: P.p.z + f.z * F.step }, g = this.world.ground(to.x, to.z, P.p.y + T.step), ok = g && Math.abs(g.y - P.p.y) < T.step && !this.world.blocked(to.x, g.y, to.z, T.radius, T.height);
    P.nest = 0; if (dx || dz) P.yaw = yawOf(f.x, f.z); this.script('emerge', ok ? { ...to, y: g.y } : { ...P.p }, F.rise, 0, ok ? g.s : null);
  }

  // --- combat ---------------------------------------------------------------
  /** An unaware enemy in reach, including one below a ledge the player stands on. */
  takedown(): Enemy | null {
    const P = this.player;
    return this.fight.live().find(e => {
      const d = hdist(e.p, P.p), drop = P.p.y - e.p.y; if (e.state !== 'idle' || e.spawn.kind === 'brute' && drop < 2 || this.breeds.thieves.low(e) || this.breeds.lockeds.fast(e)) return false;
      if (drop >= 2 && drop < 9) { // Out over the edge and down: never through a floor.
        const over = { x: e.p.x, y: P.p.y + 1.2, z: e.p.z }; return d < 3.4 && this.world.ray({ ...P.p, y: over.y }, over) >= 1 && this.world.ray(over, { ...e.p, y: e.p.y + 0.5 }) >= 1;
      }
      return Math.abs(drop) < 1 && d < T.takedownRange;
    }) ?? null;
  }
  private pounce(e: Enemy) {
    const P = this.player, d = hdist(e.p, P.p) || 1; P.yaw = yawOf(e.p.x - P.p.x, e.p.z - P.p.z);
    this.fight.slay(e, 'takedown', e.hp); const drop = P.p.y - e.p.y;
    this.script('takedown', { x: e.p.x - (e.p.x - P.p.x) / d * 0.7, y: e.p.y, z: e.p.z - (e.p.z - P.p.z) / d * 0.7 }, 0.45 + Math.max(0, drop) * 0.05, drop > 1 ? 0.8 : 0);
  }
  /** A blow that meets nobody does not carry the hero over an edge. */
  lip(f: { x: number; z: number }) { const P = this.player, g = this.world.ground(P.p.x + f.x * 0.6, P.p.z + f.z * 0.6, P.p.y + T.step, 0.05); if (!g || g.y < P.p.y - 1.3) P.vel.x = P.vel.z = 0; }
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
  approach(e: Enemy, d: number, to: number, sp: number, walk: (yaw: number, sp: number) => unknown) {
    const x = e.p.x, z = e.p.z, f = fwd(to); walk(to + e.skirt * 1.5, sp); const mx = e.p.x - x, mz = e.p.z - z, got = (e.skirt ? Math.hypot(mx, mz) : mx * f.x + mz * f.z) / (sp * DT);
    e.balk = got < 0.3 ? e.balk + DT : 0;
    if (e.balk > 0.2) { e.balk = 0; e.skirt = e.skirt ? -e.skirt : e.side; }
    else if (e.skirt) {
      const r = T.enemy[e.spawn.kind].r + 0.1, l = Math.min(d, 3), free = (o: number) => { const a = { x: e.p.x + f.z * o, y: e.p.y + T.step + 0.05, z: e.p.z - f.x * o }; return this.world.ray(a, { x: a.x + f.x * l, y: a.y, z: a.z + f.z * l }) >= 1; };
      if (free(r) && free(-r) && free(0) /* a post may stand between the shoulders of a brute */) e.skirt = 0;
    }
  }
  /** A group that slept until now comes. */
  summon(group: string) { this.woken.add(group); for (const e of this.enemies) if (e.spawn.group === group && e.state === 'dormant') { e.state = 'chase'; e.t = 0; e.seen = 1; this.fight.token = Math.max(this.fight.token, T.rhythm.first); this.emit({ t: 'alert', p: { ...e.p } }); } }
  sieged(e: Enemy) { return this.siegeGroups.has(e.spawn.group); }
  /** Not yet aware: on patrol, watching and listening. */
  idle(e: Enemy, d: number, to: number, walk: (yaw: number, sp: number) => unknown) {
    const P = this.player, K = T.enemy[e.spawn.kind], same = Math.abs(e.p.y - P.p.y) < 1.5;
    const pts = e.spawn.patrol; if (pts?.length) { const q = pts[e.leg % pts.length]; if (hdist(q, e.p) < 0.4) e.leg++; else { e.yaw = turn(e.yaw, yawOf(q.x - e.p.x, q.z - e.p.z), 3 * DT); walk(e.yaw, 1.4); } }
    const near = d < K.sight && Math.abs(e.p.y - P.p.y) < (e.spawn.kind === 'archer' ? 14 : 5), eye = { ...e.p, y: e.p.y + 1.6 }, head = { ...P.p, y: P.p.y + 1.4 };
    const waits = same && d < 9 && this.woken.has(e.spawn.group), /* it hunted him until he climbed out of reach, and knows he will be back */ sees = waits || near && Math.abs(angDiff(to, e.yaw)) < T.fov && this.world.ray(eye, head) >= 1;
    const hears = same && d < T.hearing && Math.hypot(P.vel.x, P.vel.z) > 5.5;
    e.seen = clamp(e.seen + (sees ? DT * (d < 5 ? 4 : 1.6) : hears ? DT * 2.5 : -DT * 0.5), 0, 1);
    if (e.seen >= 1) for (const o of this.fight.live()) if (o.state === 'idle' && o.spawn.group === e.spawn.group && hdist(o.p, e.p) < 14) { o.state = 'chase'; o.t = 0; o.seen = 1; this.fight.token = Math.max(this.fight.token, T.rhythm.first); this.emit({ t: 'alert', p: { ...o.p } }); }
  }
  /** Archers keep their distance and shoot when they have a clear line. */
  aim(e: Enemy, d: number, to: number, walk: (yaw: number, sp: number) => unknown) {
    const P = this.player, K = T.enemy.archer, dy = Math.abs(e.p.y - P.p.y); if (this.breeds.seers.grope(e, d, walk)) return;
    if (this.horde.still) return; // before the one who is sent, the archer on his wall fights no more than the rest
    if (!this.siegeGroups.has(e.spawn.group) && (d > 36 || dy > 16)) { e.state = 'idle'; e.seen = 0; return; }
    if (P.state === 'finish') this.shot = Math.max(this.shot, 1.2); // no arrow meets him as he turns from the dead: he could not have seen it
    const clear = d < K.reach + 2 && this.world.ray({ ...e.p, y: e.p.y + 1.4 }, { ...P.p, y: P.p.y + 1.1 }) >= 1;
    const seen = this.shot < -T.rhythm.behind || Math.abs(angDiff(to + Math.PI, this.gaze)) < T.rhythm.view;
    e.state = 'chase'; const kick = d < 2 && dy < 1.2 && this.shot < 0.6; const blade = this.shot > -2 && this.enemies.some(o => o !== e && o.spawn.kind !== 'archer' && o.state === 'windup'); /* archers let a friend's blow go first */ if (kick || clear && this.shot <= 0 && !this.horde.still && seen && !blade) { this.fight.start(e, kick ? 'kick' : e.rival ? Object.keys(e.rival.moves).find(k => k in SHOTS)! : e.spawn.breed === 'seer' ? 'foretold' : 'shot'); const L = SHOTS[e.act!.id]; this.shot = 1.4 + this.rand() * 0.8 + (L ? L[L.length - 1]!.at - L[0]!.at : 0); }
    else if (d > K.reach || !clear) this.approach(e, d, to, K.speed, walk); /* round whatever is in the way */ else if (d < 6) { const b = fwd(to + Math.PI), g = this.world.ground(e.p.x + b.x * 0.6, e.p.z + b.z * 0.6, e.p.y + T.step, 0.1); if (g && g.y > e.p.y - 0.6) walk(to + Math.PI, 2.4); } // gives ground, but not off its own ledge
  }
  loose(e: Enemy, off = 0) {
    const P = this.player, p = { ...e.p, y: e.p.y + 1.4 }, k = hdist(e.p, P.p) / T.arrow.speed * (e.spawn.breed === 'seer' ? 0.95 : 0.5), moving = P.state === 'climb' ? v() : P.vel;
    const x = P.p.x + moving.x * k - p.x, y = P.p.y + 1.1 - p.y, z = P.p.z + moving.z * k - p.z, l = Math.hypot(x, y, z) || 1, s = T.arrow.speed / l;
    this.arrows.push({ id: this.shots++, p, vel: v((x * Math.cos(off) - z * Math.sin(off)) * s, y * s, (x * Math.sin(off) + z * Math.cos(off)) * s), from: { ...e.p }, shooter: e.id, dmg: T.enemy.archer.dmg, t: 0, returned: false }); this.emit({ t: 'shoot', p: { ...p } });
  }
  private shafts() {
    const P = this.player; if (!this.arrows.length) return;
    this.arrows = this.arrows.filter(a => {
      const to = v(a.p.x + a.vel.x * DT, a.p.y + a.vel.y * DT, a.p.z + a.vel.z * DT); a.t += DT;
      if (a.t > T.arrow.life || this.world.ray(a.p, to) < 1) return false;
      const near = (q: V3, r: number = T.arrow.r) => { const ex = to.x - a.p.x, ez = to.z - a.p.z, u = clamp(((q.x - a.p.x) * ex + (q.z - a.p.z) * ez) / (ex * ex + ez * ez || 1), 0, 1), y = a.p.y + (to.y - a.p.y) * u; return Math.hypot(a.p.x + ex * u - q.x, a.p.z + ez * u - q.z) < r && y > q.y - 0.1 && y < q.y + T.height; };
      if (a.returned) {
        const e = this.fight.live().find(o => near(o.p)); a.p = to; if (this.breeds.rolls.stops(to)) return false; if (!e || this.breeds.seers.foresees(e, a.vel.x, a.vel.z) || this.breeds.mad.burst(e)) return true; if (this.rivals.catches(e)) { const x = P.p.x - to.x, y = P.p.y + 1.1 - to.y, z = P.p.z - to.z, k = T.arrow.speed / (Math.hypot(x, y, z) || 1); a.returned = false; a.t = 0; a.vel = v(x * k, y * k, z * k); a.from = { ...e.p }; a.shooter = e.id; return true; }
        const dmg = Math.min(e.hp, T.arrow.returned); e.hp -= dmg; e.seen = 1; if (e.hp <= 0) this.fight.slay(e, 'arrow', dmg); else { this.emit({ t: 'hit', p: { ...e.p }, target: e.id, heavy: true, move: 'arrow', dmg }); e.act = null; e.state = 'stagger'; e.t = T.stagger; } return false;
      }
      const hit = near(P.p, T.arrowR); a.p = to; if (!hit || P.state === 'dead' || P.state === 'move' || P.state === 'dive' || P.state === 'finish' || P.state === 'ask' && P.ask?.id === 'wrath' || P.state === 'dodge' && P.t > T.iFrom && P.t < this.dodgeTo || this.dashing) return true;
      if (P.state === 'parry' && P.t <= this.parryWindow) {
        this.parried(a.from); const e = this.enemies.find(o => o.id === a.shooter)!, x = e.p.x - to.x, y = e.p.y + 1.1 - to.y, z = e.p.z - to.z, s = T.arrow.speed * 1.4 / (Math.hypot(x, y, z) || 1);
        a.returned = true; a.t = 0; a.vel = v(x * s, y * s, z * s); return true;
      }
      if (P.state === 'guard' && Math.abs(angDiff(yawOf(a.from.x - P.p.x, a.from.z - P.p.z), P.yaw)) < T.block.arc) { P.guard -= 12; P.sinceGuard = 0; this.bruise(a.dmg * T.block.chip, a.shooter); this.emit({ t: 'clash', p: { ...P.p }, by: a.shooter, way: 'thrust' }); return false; }
      if (Math.abs(angDiff(yawOf(a.from.x - P.p.x, a.from.z - P.p.z), P.yaw)) < T.block.arc && this.grasp.shield(a.dmg)) return false;
      this.hurt(a.dmg * (this.enemies.find(o => o.id === a.shooter)?.common ? T.common.shot : 1), a.from, 'blow', a.shooter); const o = this.enemies.find(o => o.id === a.shooter), L = o?.act && SHOTS[o.act.id]; if (o?.rival && L) o.act!.n = L.length; /* one mistake costs one arrow: he is reeling, and could not answer the rest */ return false;
    });
  }
  get parryWindow() { return this.tired ? T.parryStale : this.level.ire && this.band === 'righteous' ? T.parryWinRight : T.parryWin; }
  parried(from: V3, way: Hit['way'] = 'thrust', by?: string) {
    const P = this.player; this.hitstop = T.stop.parry; this.stale = 0; this.buf.parry = 0; this.sure = T.sure; P.met = way; this.rites.gain('parry'); this.emit({ t: 'parry', p: { ...P.p }, way, by }); this.set('ground'); P.edge = T.edge; P.counterFoe = by; P.yaw = yawOf(from.x - P.p.x, from.z - P.p.z);
    if (this.level.ire) P.ire += (T.ire.parry - P.ire) * 0.6;
  }
  /** Nothing can touch him now. */
  get untouchable() { const P = this.player; return this.calling.safe || !!P.air.under || P.state === 'dead' || P.state === 'move' || P.state === 'dive' || P.state === 'finish' || P.state === 'ask' && P.ask?.id === 'wrath' || P.state === 'dodge' && P.t > T.iFrom && P.t < this.dodgeTo || this.dashing || this.rites.falling /* coming down with the wrath he has paid for */ || this.flight.safe; }
  /** Health lost through a guard. It never kills. */
  bruise(dmg: number, _by: string) { const P = this.player; P.hp = Math.max(1, P.hp - dmg * this.ease * this.aid.hurt); P.sinceHurt = Math.min(P.sinceHurt, 1); }
  /** Returns whether it landed. */
  hurt(dmg: number, from: V3 | null, cause: DeathCause = 'blow', by?: string, h?: Pick<Hit, 'react' | 'way' | 'push' | 'stop'>, mv?: { move: string; n: number }): boolean {
    const P = this.player;
    if (this.untouchable) return false; if (cause !== 'fall') dmg *= this.aid.hurt;
    if (by) { if (this.mercy > 0) return false; this.mercy = T.mercy; this.fight.shaken(by); if (P.wrath > 0) dmg *= T.band.wrathHurt; dmg = Math.min(P.hp, dmg * this.ease); if (cause === 'blow') dmg = this.boons.soften(dmg); if (dmg >= T.grave.dmg) this.mercy = T.grave.mercy; }
    const kept = cause === 'blow' && dmg >= P.hp && P.hp >= T.last.least && !P.last.spent; if (kept) { P.last = { spent: true, quiet: 0, kills: 0 }; dmg = P.hp - 1; }
    P.hp -= dmg; P.sinceHurt = 0; if (this.level.ire) this.addIre(T.ire.hurt); if (h) P.still = h.stop; else this.hitstop = T.stop.hurt; this.emit(by ? { t: 'hurt', p: { ...P.p }, by, dmg, ...mv, ...(h ? { react: h.react, way: h.way, stop: h.stop, side: from ? sideOf(from, P.p, P.yaw) : 'front' as Side } : {}) } : { t: 'hurt', p: { ...P.p } });
    if (kept) { this.mercy = T.last.safe; this.at('last'); }
    if (P.hp <= 0) { if (by && this.rivals.saves()) { this.mercy = 2; return true; } this.kill(cause); this.rivals.slew(by); return true; }
    if (P.state === 'climb') return true;
    // Strong blows of his own carry him through a light one.
    if (by && (h?.react ?? 'flinch') !== 'down' && this.enemies.find(e => e.id === by)?.common && (P.state === 'attack' || this.fight.close.on || P.streak.tier > 0)) return true; // One of the many does not break his stride.
    const armour = P.state === 'attack' && P.act ? heroMove(P.act.id).armour : undefined; if (armour && P.act!.t >= armour.from && P.act!.t <= armour.to && (h?.react ?? 'flinch') === 'flinch') return true;
    if (P.act && heroMove(P.act.id).hits[P.act.n]) this.emit({ t: 'cease', p: { ...P.p }, by: 'hero', move: P.act.id });
    const react: React = h?.react ?? 'flinch', side: Side = from ? sideOf(from, P.p, P.yaw) : 'front'; if (react !== 'flinch') this.grasp.drop(); P.act = null; P.ask = null; P.plunge = false; P.pain = { react, side, way: h?.way ?? 'left', t: 0, dur: react === 'flinch' ? T.hurtDur : react === 'stagger' ? T.hurtLong : T.hurtDown };
    if (P.state !== 'air' && P.state !== 'fly') this.set('hurt');
    if (from) { const d = hdist(from, P.p) || 1, k = h ? 3 + h.push * 2 : 6; P.vel.x = (P.p.x - from.x) / d * k; P.vel.z = (P.p.z - from.z) / d * k; }
    return true;
  }
  kill(cause: DeathCause) { const P = this.player; if (P.state === 'dead') return; this.words = null; P.hp = 0; P.stream = null; P.lean = 0; this.flight.reset(); P.climb = null; P.move = null; P.dive = null; P.act = null; P.ask = null; P.fin = null; P.lock = null; P.on = null; P.vel = v(); this.cause = cause; this.set('dead'); this.deaths++; this.struggle++; this.at('death'); }
  /** The player asks for his last checkpoint: from a corner with no way out, or a fight begun badly. It is a death that nobody counts. The next tick wakes him there. */
  giveUp() { if (this.cutscene || this.done || this.player.state === 'dead') return; const n = this.events.length, { deaths, struggle } = this; this.kill('fall'); this.events.length = n; this.deaths = deaths; this.struggle = struggle; this.player.t = T.again.wait + 1; this.player.still = this.hitstop = 0; /* not even a blow landing holds him */ }
  /** Death undoes everything since the checkpoint, except enemy groups wiped out and cutscenes watched. */
  private respawn() {
    const s = this.snap; this.cpWanted = false; this.clock = s.clock;
    this.fired = new Set(s.fired); this.seenScenes = new Set(s.seen); this.armed = new Map(s.armed); this.strikeOn = new Map(s.strikes); this.woken = new Set(s.woken); this.taken = new Set(s.taken); this.objective = s.objective;
    this.fallen.clear(); this.crumbling.clear(); this.off = new Set(s.off); for (const id of this.solidIds) this.present(id, this.isOn(id));
    this.movers.forEach((m, i) => { [m.clock, m.travel] = s.movers[i]; m.on = this.isOn(m.id); m.c = this.tracks.get(m.solid)!.track.at(m.clock); m.prev = { ...m.c }; m.vel = v(); this.world.place(m.solid, m.c); });
    this.ice?.reset(); this.player = this.freshPlayer(); this.flight.reset(); this.swing.reset(); this.wheel.reset(); this.hail.reset(); this.force.reset(); this.flame.reset(); this.glass.reset(); this.deck = v(); this.strikes = []; this.arrows = []; this.perils.reset(); this.fight.reset(); this.horde.reset(); this.rivals.reset(); this.warrior.forms = { ...s.forms }; this.warrior.reset(); this.calling.reset(s.prayers); this.ways.clear(); for (const w of s.ways) this.ways.add(w); this.rites.arsenal.reset(); this.rites.dooms.reset(); this.rites.turners.reset(); if (this.rites.sent?.phase !== 'gone') this.rites.sent?.reset(); this.rites.falling = false; this.regrab = this.shot = this.bruised = this.stale = 0; this.mercy = T.again.safe; for (const b of BTNS) this.buf[b] = 0;
    // Groups already cleared stay cleared; everyone else resets.
    this.enemies = this.enemies.map(e => {
      if (this.groupCleared(e.spawn.group) || this.level.horde?.group === e.spawn.group && e.state === 'dead') return e;
      const n = this.freshEnemy(e.spawn); if (e.spawn.dormant && this.woken.has(e.spawn.group)) { n.state = 'chase'; n.seen = 1; } return n; // a group once called is still coming
    });
    this.breeds.tombs.reset(); this.breeds.rolls.reset(); this.breeds.purses.reset(); this.breeds.rams.reset(); this.breeds.gorge.reset(); this.breeds.tears.reset(); this.breeds.curs.reset(); this.breeds.leads.reset(); this.breeds.clefts.reset(); this.breeds.stings.reset(); this.breeds.sullens.reset(); this.breeds.ruleds.reset(); this.breeds.thieves.reset(); this.breeds.lockeds.reset(); this.breeds.neutrals.reset();
    this.sieges.forEach((x, i) => { [x.t, x.wave] = s.sieges[i]; x.on = this.isOn(x.id); x.next = 1.5; });
    for (const c of this.chases) { c.on = this.isOn(c.id); if (c.on) this.hunt(c); }
    this.ground.load(s.ground); this.matter.load(s.matter); this.burn(false); this.at('respawn');
  }
  /** Checkpoints are taken only on firm, safe ground, so a respawn can never loop. */
  private settle() {
    const P = this.player; if (!this.cpWanted || P.state !== 'ground' || !P.on || P.on.lie || P.on.astray || P.sink > 0.2 || P.p.y < this.level.killY + 1) return;
    if (this.hazards.some(h => this.isOn(h.id) && exposed(P.p, h.hazard))) return;
    const under = this.world.ground(P.p.x, P.p.z, P.p.y + 0.5); if (!under || under.y < P.p.y - 0.6) return; // on the last few centimetres of an edge he would wake over the drop
    this.cpWanted = false; this.struggle = Math.max(0, this.struggle - 1); this.cp = { p: { ...P.p }, yaw: P.yaw }; this.snap = this.save(P.p, P.yaw); this.player.last.spent = false; this.at('checkpoint');
  }

  // --- level logic ----------------------------------------------------------
  /** Timed hazards: advance phases and, when `bite`, burn. */
  private burn(bite: boolean) {
    const P = this.player; let dps = 0, by: DeathCause = 'burn', words: [string, string] | null = null, sheer = false; this.burnBeat -= DT;
    for (const h of this.hazards) {
      const z = h.hazard, on = this.isOn(h.id), all = z.rest + z.warn + z.on, x = (this.clock + z.phase) % all, was = h.phase;
      h.phase = !on || x < z.rest ? 'rest' : x < z.rest + z.warn ? 'warn' : 'on';
      h.left = !on || all === z.on ? Infinity : h.phase === 'rest' ? z.rest - x : h.phase === 'warn' ? z.rest + z.warn - x : all - x;
      if (bite && h.phase !== was) this.emit({ t: 'hazard', p: { ...z.zone.c }, id: h.id, phase: h.phase });
      if (h.phase === 'on' && exposed(P.p, z) && (!z.ground || this.grounded) && z.dps > dps && (!z.from || this.world.ray(z.from, { x: P.p.x, y: P.p.y + 1.2, z: P.p.z }) >= 1)) { dps = z.dps; by = z.kind === 'gaze' ? 'gaze' : 'burn'; words = z.words ?? null; sheer = z.dps > T.flame.most; }
    }
    if (bite && (this.bakeBeat -= DT) <= 0) { // What bites the rest as well as him, and bakes the mud they stand in.
      const hot = this.hazards.filter(h => h.phase === 'on' && h.hazard.foes); if (hot.length) { this.bakeBeat = T.bake.every; for (const e of [...this.fight.live()]) { if (e.state === 'held' || e.state === 'vault' || !hot.some(h => exposed(e.p, h.hazard))) continue; const stuck = !!this.surfaceAt(e.p)?.foes; this.fight.smite(e, { dmg: e.spawn.kind === 'brute' ? T.bake.great : T.bake.dmg, poise: T.bake.poise, react: 'flinch', push: 0 }, fwd(e.yaw), 'cast'); if (e.hp > 0) { this.rites.arsenal.cling(e.id, 'fire', T.bake.charge); if (stuck) this.rites.arsenal.of(e.id).feel('earth', 1); } } }
    }
    if (bite && this.ground.patches.length) { this.ground.step(DT, p => this.windAt(p)); const hot = this.grounded ? this.ground.heat(P.p) : 0; if (hot > dps) { dps = hot; by = 'burn'; words = null; sheer = false; } }
    if (bite && this.flame.step(dps > 0 && by === 'burn', sheer) && by === 'burn' && !sheer) return;
    if (!bite || !dps || P.state === 'dead' || P.state === 'dive' || P.state === 'finish' && !this.fight.freed /* he cannot step out of it, and no blow lands on him either */ || P.state === 'dodge' && P.t > T.iFrom && P.t < this.dodgeTo || this.dashing) return;
    P.hp -= dps * this.aid.hurt * DT; P.sinceHurt = 0; if (this.burnBeat <= 0) { this.burnBeat = 0.4; this.at(by === 'gaze' ? 'hurt' : 'burn'); }
    if (P.hp <= 0) { this.kill(by); this.words = words; }
  }
  /** Sieges and chases. */
  private encounters() {
    const P = this.player; if (P.state === 'dead') return;
    for (const x of this.sieges) {
      if (!x.on) continue; const S = x.siege, pool = this.enemies.filter(e => e.spawn.group === S.group); x.t += DT; x.next -= DT;
      if (x.t >= S.secs) { x.on = false; this.off.add(x.id); this.fired.add(x.id); for (const e of pool) if (e.state !== 'dead') e.state = 'dormant'; this.arrows = []; this.emit({ t: 'siege', p: { ...P.p }, id: x.id, phase: 'over' }); continue; }
      if (x.next > 0) continue;
      const up = pool.filter(e => e.state !== 'dead' && e.state !== 'dormant').length; let n = Math.min(S.size, Math.max(1, Math.round(S.max * Math.min(1, this.ease + 0.1))) - up); // fewer at once for whoever keeps falling here
      x.next = S.every; if (n <= 0) continue;
      const turns = pool.map((_, i) => pool[(i + x.wave * S.size) % pool.length]); /* those who have not come yet come before the fallen come again */ turns.sort((a, b) => +(a.state === 'dead') - +(b.state === 'dead'));
      for (let i = 0; i < pool.length && n > 0; i++) {
        const e = turns[i]; if (e.state !== 'dormant' && !(e.state === 'dead' && e.t > 2)) continue;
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
  /** Stone that comes up where he stands sets him down beside it, on the nearest free footing of the same height: pushed out of it he could end inside the wall behind. */
  private aside(id: string) {
    const P = this.player, p = P.p; if (P.climb?.s.id === id || this.world.depth(id, p, T.radius, T.height, T.step) <= 0) return;
    for (let l = 0.1; l <= 4; l += 0.1) for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, x = p.x + Math.sin(a) * l, z = p.z + Math.cos(a) * l, g = this.world.ground(x, z, p.y + T.step); if (!g || Math.abs(g.y - p.y) > T.step && this.grounded) continue;
      const y = this.grounded ? g.y : p.y; if (this.world.depth(id, { x, y, z }, T.radius, T.height, 0) > 0 || this.world.blocked(x, y + 0.1, z, T.radius, T.height - 0.1)) continue; p.x = x; p.y = y; p.z = z; return;
    }
  }
  private hunt(c: ChaseState) { c.u = c.path.near(this.player.p); c.s = c.u - c.chase.lead; c.p = c.path.at(c.s); c.yaw = c.path.yaw(c.s); }
  private flip(id: string, on: boolean) {
    if (this.isOn(id) === on) return; if (on) this.off.delete(id); else this.off.add(id); this.emit({ t: 'switch', p: { ...this.player.p }, id, on });
    if (this.solidIds.has(id)) { this.fallen.delete(id); this.crumbling.delete(id); this.present(id, on); if (on) this.aside(id); if (!on && this.player.climb?.s.id === id) this.letGo(); }
    for (const m of this.movers) if (m.id === id) m.on = on;
    if (on) this.ground.spark(id);
    for (const x of this.sieges) if (x.id === id) { x.on = on; if (on) { x.t = x.wave = 0; x.next = 0; this.emit({ t: 'siege', p: { ...this.player.p }, id, phase: 'start' }); } else for (const e of this.enemies) if (e.spawn.group === x.siege.group && e.state !== 'dead') e.state = 'dormant'; }
    for (const c of this.chases) if (c.id === id) { c.on = on; if (on) { this.hunt(c); this.emit({ t: 'chase', p: { ...c.p }, id, phase: 'start' }); } }
  }
  /** Where one of the many stands, for whoever shoots at them. None so near him that he is hit for it. */
  private prey(): V3 | null { const many = this.enemies.filter(e => e.common && e.state !== 'dead' && e.state !== 'dormant' && e.state !== 'vault' && hdist(e.p, this.player.p) > 3.2); if (!many.length) return null; const e = many[Math.floor(this.rand() * many.length)]!; return { ...e.p }; }
  /** Where he will be in so many seconds if he goes on as he is, no lower or higher than the floor there. */
  ahead(secs: number): V3 { const P = this.player, x = P.p.x + P.vel.x * secs, z = P.p.z + P.vel.z * secs, g = secs > 0.5 ? this.world.ground(x, z, P.p.y + 1.6, 0.1) : null; return { x, y: g && Math.abs(g.y - P.p.y) < 3 ? g.y : P.p.y, z }; }
  private dangers() {
    const P = this.player;
    if (P.fin && P.state === 'finish' && executionOf(P.fin.id)) { this.strikes = []; return; } // Nothing falls on him while he ends a man: he cannot step aside.
    for (const s of this.level.strikes) {
      const next = this.strikeOn.get(s.id); if (next === undefined || !inZone(P.p, s.zone) || s.beast && this.perils.busy) continue;
      if (next > s.every) { const p = s.hunts ? this.prey() : this.ahead(s.lead ?? 0.5); if (p && s.beast && !this.firm(p)) continue; /* she waits until he is over */ this.strikeOn.set(s.id, 0); if (!p) continue; this.strikes.push({ id: s.id, p, t: 0, dur: s.warn, r: s.radius, dmg: s.damage, what: s.what, all: s.all }); this.emit({ t: 'warn', p, r: s.radius, dur: s.warn, ...(s.beast ? { beast: true as const } : {}) }); }
      else this.strikeOn.set(s.id, next + DT);
    }
    for (const s of this.strikes) { s.t += DT; if (s.t >= s.dur) { this.emit({ t: 'strike', p: s.p, r: s.r, what: s.what }); if (hdist(s.p, P.p) < s.r && Math.abs(P.p.y - s.p.y) < 2.5) this.hurt(s.dmg * this.ease, s.p); if (s.all) this.fight.pierce(s.p, s.r); } }
    this.strikes = this.strikes.filter(s => s.t < s.dur);
    const g = this.level.winds.some(w => inZone(P.p, w.zone) && this.blowing(w)); if (g && !this.gusting) this.at('gust'); this.gusting = g;
  }
  /** Whether there is ground all the way from him to `p`. Nothing springs at a man who is about to leap, or is in the air over a drop: he has no way aside. */
  private firm(p: V3) { const P = this.player.p; for (const u of [0, 0.25, 0.5, 0.75, 1]) { const g = this.world.ground(P.x + (p.x - P.x) * u, P.z + (p.z - P.z) * u, P.y + 1, 0.2); if (!g || g.y < P.y - 2.6) return false; } return true; }
  /** Siege groups are endless, so they are never cleared. */
  groupCleared(group: string) { if (this.siegeGroups.has(group)) return false; const g = this.enemies.filter(e => e.spawn.group === group); return g.length > 0 && g.every(e => e.state === 'dead' && !this.breeds.tombs.unburied(e) || this.fight.left(e)); }
  /** Trigger waiting on the interact button here, if any: used for the prompt. */
  prompt(): Trigger | null { return this.guardians.prompt() ?? this.breeds.tombs.prompt() ?? this.level.triggers.find(t => t.interact && this.ready(t)) ?? null; }
  /** A false prompt here that sense has seen through. `prompt` skips it; draw it as a lie if you like. */
  falsePrompt(): Trigger | null { return this.sensing ? this.level.triggers.find(t => t.lie && t.interact && !this.fired.has(t.id) && (!t.zone || inZone(this.player.p, t.zone))) ?? null : null; }
  /** What he has done since the last step of a lesson, and what is asked of him now. */ readonly tally: Record<string, number> = {}; private lastCut: unknown = null;
  /** The step he is at, for the page and the bot: what is to be done, how often, and how often he has. */
  get step1(): { did: string[]; times: number; done: number } | null { const t = this.level.triggers.find(t => t.did && !this.fired.has(t.id)); if (!t) return null; const did = [t.did!].flat(); return { did, times: t.times ?? 1, done: Math.min(t.times ?? 1, did.reduce((n, d) => n + (this.tally[d] ?? 0), 0)) }; }
  /** In the yard, while a blow of his own is the lesson: nobody turns it aside. One who holds his blade before him does not leave the ground, and the lesson would say what is not so. How a guard is opened is a step of its own. */
  get shown(): boolean { return !!this.level.yard && !!this.step1?.did[0]!.startsWith('hit:'); }
  private count() {
    const one = (k: string) => { this.tally[k] = (this.tally[k] ?? 0) + 1; }, P = this.player;
    for (const e of this.events) { if (e.t === 'hit' || e.t === 'kill') { if (e.t === 'kill') one('kill'); const m = e.move, act = P.act ?? P.fin; if (m && act && act !== this.lastCut && !(e.t === 'hit' && e.blocked)) { this.lastCut = act; one(`hit:${m}`); } } else if (e.t === 'special') one(`special:${e.phase}`); else if (e.t === 'spear') one(`spear:${e.phase}`); else if (e.t === 'doom') { if (e.phase === 'let') one('doom'); } else one(e.t); }
    if (this.level.yard) { const G = this.arsenal.grace; G.have = Math.min(100, G.have + 9 * DT); if (P.hp < 30 && P.state !== 'dead') P.hp = 30; }
  }
  private ready(t: Trigger) {
    if (t.did && [t.did].flat().reduce((n, d) => n + (this.tally[d] ?? 0), 0) < (t.times ?? 1)) return false;
    return !this.fired.has(t.id) && !this.armed.has(t.id) && !(t.lie && this.sensing) && (!t.zone || inZone(this.player.p, t.zone)) && (!t.cleared || this.groupCleared(t.cleared)) && (!t.slain || this.horde.dead >= t.slain) && (!t.chose || (this.choices[t.chose.scene] ?? null) === t.chose.option) && (!t.after || [t.after].flat().every(a => this.seenScenes.has(a) || this.fired.has(a)));
  }
  private get teaches() { return this.level.yard; }
  private triggers() {
    if (this.buf.interact > 0 && this.breeds.tombs.near() && this.breeds.tombs.shove()) this.buf.interact = 0;
    for (const t of this.level.triggers) {
      if (this.cutscene || this.done || this.player.state === 'dead') return;
      if (this.armed.has(t.id)) { if (this.armed.get(t.id)! > 0) continue; this.armed.delete(t.id); }
      else if (!this.ready(t) || t.interact && !this.take('interact')) continue;
      else if (t.delay) { this.armed.set(t.id, t.delay); continue; }
      this.fired.add(t.id); if (t.did) for (const k in this.tally) delete this.tally[k]; for (const a of t.actions) this.act(a, t);
    }
  }
  private act(a: Action, by: Trigger) {
    const P = this.player;
    switch (a.do) {
      case 'talk': if (!this.viewed.has(a.id)) this.emit({ t: 'talk', p: { ...P.p }, id: a.id }); this.seenScenes.add(a.id); break;
      case 'cutscene': if (this.viewed.has(a.id)) { this.seenScenes.add(a.id); break; } this.cutscene = a.id; this.scenedBy = by.id; this.emit({ t: 'cutscene', p: { ...P.p }, id: a.id }); break;
      case 'checkpoint': this.cpWanted = true; break;
      case 'objective': this.objective = a.text; this.emit({ t: 'objective', p: { ...P.p }, text: a.text }); break;
      case 'hint': this.tell(a.text); break;
      case 'spawn': this.summon(a.group); break;
      case 'strikes': if (a.on) this.strikeOn.set(a.id, 0); else { this.strikeOn.delete(a.id); this.strikes = []; } break;
      case 'heal': P.hp = T.hp; break;
      case 'dive': this.dive(a.to); break;
      case 'switch': this.flip(a.id, a.on); break;
      case 'win': this.warrior.win(a.weapon, a.form); break;
      case 'pray': this.calling.grant(a.power); break;
      case 'way': if (!this.ways.has(a.way)) { this.ways.add(a.way); this.emit({ t: 'way', p: { ...this.player.p }, way: a.way }); } break;
      case 'wear': this.emit({ t: 'set', p: { ...this.player.p }, id: a.set }); break;
      case 'verb': if (a.on) this.taken.delete(a.verb); else this.taken.add(a.verb); this.emit({ t: 'verb', p: { ...P.p }, verb: a.verb, on: a.on }); break;
      case 'ire': P.ire = clamp(a.to, 0, 99); P.wrath = 0; break;
      case 'hurt': this.hurt(a.damage, null, 'script'); break;
      // The front end already knows 'next' to 'end' as the way out.
      case 'ending': this.done = true; this.ending = a.id; this.emit({ t: 'ending', p: { ...P.p }, id: a.id }); this.emit({ t: 'next', p: { ...P.p }, level: 'end' }); break;
      case 'next': this.done = true; this.going = { level: a.level, ...a.at ? { at: a.at } : {} }; this.emit({ t: 'next', p: { ...P.p }, level: a.level, ...circle(a.level) === circle(this.level.id) ? { on: true } : {} }); break;
    }
  }
  /** Compact fingerprint for replay determinism tests. */
  hash(): string {
    const P = this.player, n = [this.tick, P.p.x, P.p.y, P.p.z, P.hp, P.ire, P.sink, P.cold, this.clock, ...this.movers.flatMap(m => [m.c.x, m.c.y, m.c.z]), ...this.arrows.flatMap(a => [a.p.x, a.p.z]), ...this.chases.map(c => c.s), ...this.perils.hash(), ...this.enemies.flatMap(e => [e.p.x, e.p.z, e.hp]), ...this.guardians.hash(), ...this.flight.hash(), ...this.rites.hash(), ...this.warrior.hash()];
    let h = 2166136261; for (const c of n.map(x => x.toFixed(6)).join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(16);
  }
}
/** Seconds from take-off until coming down `dy` higher. */
const airTime = (dy: number, g = 1) => (T.jumpV + Math.sqrt(Math.max(0, T.jumpV ** 2 - 2 * T.gravity * g * dy))) / (T.gravity * g);
const approach = (a: number, b: number, d: number) => a < b ? Math.min(b, a + d) : Math.max(b, a - d);
