import type { Input, Level, Solid, SimEvent, Trigger, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { Sim } from '../sim.ts';
import { World } from '../world.ts';
import { angDiff, DT, hdist, rng, v } from '../math.ts';
import { T } from '../tuning.ts';
import type { Guardian, GuardianEvent, GuardianSpec, Host } from './types.ts';
import { Cerberus } from './cerberus.ts';
import { Minotaur } from './minotaur.ts';
import { Malebranche } from './malebranche.ts';
import { Geryon } from './geryon.ts';
import { Lucifer } from './lucifer.ts';
export type * from './types.ts';

function make(s: GuardianSpec): Guardian {
  switch (s.kind) {
    case 'cerberus': return new Cerberus(s);
    case 'minotaur': return new Minotaur(s);
    case 'malebranche': return new Malebranche(s);
    case 'geryon': return new Geryon(s);
    case 'lucifer': return new Lucifer(s);
  }
}
/** The parts of Sim that are private today. The integration thread may make them public and drop this. */
interface Inner { hurt(d: number, from: V3 | null): void; kill(): void; addIre(d: number): void }
const BTNS = ['jump', 'attack', 'parry', 'dodge', 'interact'] as const;
type Btn = (typeof BTNS)[number];
interface Falling { p: V3; t: number; r: number; dmg: number }

/** Runs a level's guardians against its Sim. Call `tick` once after each sim step. */
export class Guardians implements Host {
  all: Guardian[]; events: GuardianEvent[] = []; noise = 0; blow: { p: V3; heavy: boolean } | null = null; support: Solid | null = null;
  private sim: Sim; private awake = new Set<Guardian>(); private r: () => number; private cur: Guardian | null = null;
  private held: Record<Btn, boolean> = { jump: false, attack: false, parry: false, dodge: false, interact: false };
  private down: Record<Btn, boolean> = { ...this.held };
  private last = -1; private stale = false; private seated = false; private hitWas = false; private falling: Falling[] = [];
  constructor(sim: Sim, seed = 1) {
    this.sim = sim; this.r = rng(seed * 7919 + 101); this.all = (sim.level.guardians ?? []).map(make);
    if (this.all.length) this.rebuild();
  }
  // --- Host -----------------------------------------------------------------
  get level(): Level { return this.sim.level; } get world() { return this.sim.world; } get player() { return this.sim.player; } get time() { return this.sim.time; } get checkpoint() { return this.sim.checkpoint; }
  rand() { return this.r(); }
  pressed(b: Btn) { return this.down[b]; }
  get parrying() { const P = this.player; return P.state === 'parry' && P.t <= (this.sim.level.ire && this.sim.band === 'righteous' ? T.parryWinRight : T.parryWin); }
  private get inner() { return this.sim as unknown as Inner; }
  hurt(dmg: number, from: V3 | null) {
    const P = this.player; if (P.state === 'dead') return;
    if (!this.seated) return this.inner.hurt(dmg, from);
    // A rider cannot dodge or be knocked back, and the sim spares anyone in a scripted move, so this is done by hand.
    P.hp -= dmg; P.sinceHurt = 0; this.sim.events.push({ t: 'hurt', p: { ...P.p } }); if (P.hp <= 0) this.kill();
  }
  kill() { this.seated = false; this.player.move = null; this.inner.kill(); }
  fling(vx: number, vy: number, vz: number) {
    const P = this.player; if (P.state === 'dead') return; this.seated = false;
    P.climb = null; P.move = null; P.assisted = false; P.vel = { x: vx, y: vy, z: vz }; P.state = 'air'; P.t = 0; P.p.y += 0.05;
  }
  seat(p: V3, yaw: number) {
    const P = this.player; if (P.state === 'dead') return;
    if (!this.seated) { P.climb = null; P.dive = null; P.state = 'move'; P.t = 0; }
    this.seated = true; P.p = { ...p }; P.yaw = yaw; P.vel = v(); P.move = { kind: 'hop', from: { ...p }, to: { ...p }, dur: 1e9, arc: 0 };
  }
  get riding() { return this.seated; }
  release(vx = 0, vy = 0, vz = 0) { if (this.seated) this.fling(vx, vy, vz); }
  cling() {
    const P = this.player, d = { x: -Math.sin(P.yaw), z: -Math.cos(P.yaw) }, f = this.world.face(P.p, d.x, d.z, 1); if (!f?.s.climb || P.state === 'dead') return false;
    this.seated = false; P.move = null; P.vel = v(); P.p.x += f.nx * (0.42 - f.dist); P.p.z += f.nz * (0.42 - f.dist); P.climb = { s: f.s, nx: f.nx, nz: f.nz }; P.yaw = Math.atan2(f.nx, f.nz); P.state = 'climb'; P.t = 0; return true;
  }
  place(p: V3, yaw?: number) { const P = this.player; P.p = { ...p }; P.vel = v(); P.climb = null; if (!this.seated) { P.move = null; P.state = 'air'; P.t = 0; } if (yaw !== undefined) P.yaw = yaw; }
  move(s: Solid, c: V3, yaw = s.yaw) {
    const P = this.player, d = angDiff(yaw, s.yaw), cos = Math.cos(d), sin = Math.sin(d), o = { ...s.c };
    if (d === 0 && o.x === c.x && o.y === c.y && o.z === c.z) return;
    const go = (q: V3) => { const x = q.x - o.x, z = q.z - o.z; q.x = c.x + x * cos + z * sin; q.z = c.z - x * sin + z * cos; q.y += c.y - o.y; };
    if (this.support === s && !this.seated && P.state !== 'dead') {
      go(P.p); if (P.move) { go(P.move.from); go(P.move.to); } P.yaw += d;
      if (P.climb) { const { nx, nz } = P.climb; P.climb.nx = nx * cos + nz * sin; P.climb.nz = -nx * sin + nz * cos; }
    }
    s.c = { ...c }; s.yaw = yaw; this.stale = true;
  }
  rebuild() { this.sim.world = new World([...this.sim.level.solids, ...this.all.flatMap(g => g.solids)]); this.stale = false; }
  strike(p: V3, r: number, dur: number, dmg: number) { this.falling.push({ p: { ...p }, t: dur, r, dmg }); this.sim.events.push({ t: 'warn', p: { ...p }, r, dur }); }
  flag(name: string) { this.sim.fired.add(name); }
  has(name: string) { return this.sim.fired.has(name) || this.sim.seenScenes.has(name); }
  say(e: 'hint' | 'objective', text: string) { if (e === 'hint') this.sim.hint = text; else this.sim.objective = text; this.sim.events.push({ t: e, p: { ...this.player.p }, text }); }
  cue(what: string, p: V3, k?: number) { const s = this.cur!.spec; this.events.push({ id: s.id, kind: s.kind, what, p: { ...p }, k }); }
  addIre(d: number) { if (this.sim.level.ire) this.inner.addIre(d); }

  // --- running --------------------------------------------------------------
  private sense() {
    const P = this.player, ev = this.sim.events; let n = 0;
    if (P.state === 'ground') { const s = Math.hypot(P.vel.x, P.vel.z); n = s > 5.5 ? 0.8 : s > 2 ? 0.25 : 0; }
    for (const e of ev) { if (e.t === 'land') n = Math.max(n, Math.min(1, e.speed / 10)); else if (e.t === 'swing' || e.t === 'vault') n = Math.max(n, 0.7); }
    this.noise = n;
    const hit = P.state === 'attack' && P.attackHit, f = { x: -Math.sin(P.yaw), z: -Math.cos(P.yaw) };
    this.blow = hit && !this.hitWas ? { p: { x: P.p.x + f.x * 1.4, y: P.p.y + 1.1, z: P.p.z + f.z * 1.4 }, heavy: P.combo === 2 } : null; this.hitWas = hit;
    const q = P.move && P.move.kind !== 'takedown' ? P.move.to : P.p, g = P.climb || P.state === 'air' || P.state === 'dive' ? null : this.world.ground(q.x, q.z, q.y + 0.12);
    this.support = P.climb?.s ?? (g && g.y > q.y - 0.12 ? g.s : null);
  }
  tick(inp: Input) {
    this.events = []; if (!this.all.length) return;
    // Presses during hit-stop or a scene still count as held, so they do not fire late.
    const moved = this.sim.time !== this.last; this.last = this.sim.time;
    for (const b of BTNS) { this.down[b] = inp[b] && !this.held[b]; this.held[b] = inp[b]; }
    if (!moved) return;
    if (this.sim.events.some(e => e.t === 'respawn')) { this.seated = false; this.falling = []; this.hitWas = false; for (const g of this.all) if (this.awake.has(g) && !g.won) { this.cur = g; g.reset(this); } this.rebuild(); }
    if (this.player.state === 'dead' || this.sim.done || this.sim.cutscene) return;
    this.sense();
    for (const g of this.all) {
      const s = g.spec; this.cur = g;
      if (!this.awake.has(g)) { if (s.wake && !this.has(s.wake)) continue; this.awake.add(g); this.flag(`${s.id}.awake`); this.cue('awake', this.player.p); }
      g.t += DT; const was = g.won; g.tick(this, inp);
      if (g.won && !was) { this.flag(`${s.id}.won`); this.cue('won', this.player.p); }
    }
    for (const f of this.falling) { f.t -= DT; if (f.t <= 0) { this.sim.events.push({ t: 'strike', p: f.p, r: f.r }); const P = this.player; if (hdist(f.p, P.p) < f.r && Math.abs(P.p.y - f.p.y) < 2.5) this.hurt(f.dmg, f.p); } }
    this.falling = this.falling.filter(f => f.t > 0);
    if (this.stale) this.rebuild();
  }
  /** The guardian being faced now, if any. */
  get active(): Guardian | null { return this.all.find(g => this.awake.has(g) && !g.won) ?? null; }
  get camera() { return this.active?.camera ?? null; }
  prompt(): Trigger | null { const g = this.active, t = g?.prompt(this); return g && t ? { id: `${g.spec.id}.prompt`, interact: t, actions: [] } : null; }
  advise(skill: number, n: number): Input | null { return this.player.state === 'dead' ? { ...NO_INPUT } : this.active?.advise(this, skill, n) ?? null; }
  hash() { return this.all.flatMap(g => [g.t, +g.won, ...g.hash()]); }
}

/** A Sim with its guardians joined on. Stands in for `Sim` until the integration thread adds the three calls to sim.ts. */
export class GuardedSim extends Sim {
  guardians: Guardians;
  constructor(level: Level, seed = 1) { super(level, seed); this.guardians = new Guardians(this, seed); }
  override step(inp: Input): SimEvent[] { super.step(inp); this.guardians.tick(inp); return this.events; }
  override prompt(): Trigger | null { return this.guardians.prompt() ?? super.prompt(); }
  override hash() { let h = parseInt(super.hash(), 16); for (const c of this.guardians.hash().map(x => x.toFixed(6)).join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(16); }
}
