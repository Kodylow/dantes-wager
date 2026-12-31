import type { Input, Level, Solid, Trigger, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import type { Sim } from '../sim.ts';
import { angDiff, DT, hdist, rng, v, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import type { Guardian, GuardianEvent, GuardianSpec, Host } from './types.ts';
import { Cerberus } from './cerberus.ts';
import { Minotaur } from './minotaur.ts';
import { Malebranche } from './malebranche.ts';
import { Geryon } from './geryon.ts';
import { Lucifer } from './lucifer.ts';
import { Nimrod } from './nimrod.ts';
import { Asterion } from './asterion.ts';
import { Emperor } from './emperor.ts';
import { GeryonFall } from './geryon-fall.ts';
import { Cacus } from './cacus.ts';
import { Minos } from './minos.ts';
import { Charon } from './charon.ts';
import { Worm } from './worm.ts';
export type * from './types.ts';

export function make(s: GuardianSpec): Guardian {
  switch (s.kind) {
    case 'cerberus': return new Cerberus(s);
    case 'minotaur': return new Minotaur(s);
    case 'malebranche': return new Malebranche(s);
    case 'geryon': return new Geryon(s);
    case 'lucifer': return new Lucifer(s);
    case 'nimrod': return new Nimrod(s);
    case 'asterion': return new Asterion(s);
    case 'emperor': return new Emperor(s);
    case 'geryon-fall': return new GeryonFall(s);
    case 'cacus': return new Cacus(s);
    case 'minos': return new Minos(s);
    case 'charon': return new Charon(s);
    case 'worm': return new Worm(s);
  }
}
const BTNS = ['jump', 'attack', 'parry', 'dodge', 'interact'] as const;
type Btn = (typeof BTNS)[number];
interface Falling { p: V3; t: number; r: number; dmg: number; what?: 'fire' | 'weight' | 'shaft' }

/** Runs a level's guardians against its Sim. Call `tick` once after each sim step. */
export class Guardians implements Host {
  all: Guardian[]; events: GuardianEvent[] = []; noise = 0; blow: { p: V3; heavy: boolean } | null = null; support: Solid | null = null;
  private sim: Sim; private awake = new Set<Guardian>(); private r: () => number; private cur: Guardian | null = null;
  private held: Record<Btn, boolean> = { jump: false, attack: false, parry: false, dodge: false, interact: false };
  private down: Record<Btn, boolean> = { ...this.held };
  private last = -1; private bodies = new Set<string>(); private flags = new Set<string>(); private seated = false; private hitWas = false; private falling: Falling[] = [];
  constructor(sim: Sim, seed = 1) {
    this.sim = sim; this.r = rng(seed * 7919 + 101); this.all = (sim.level.guardians ?? []).map(make);
    if (this.all.length) this.rebuild();
  }
  // --- Host -----------------------------------------------------------------
  get level(): Level { return this.sim.level; } get world() { return this.sim.world; } get matter() { return this.sim.matter; } get player() { return this.sim.player; } get time() { return this.sim.time; } get checkpoint() { return this.sim.checkpoint; }
  rand() { return this.r(); }
  get pressing() { const p = this.player.p; return this.sim.enemies.some(e => (e.state === 'windup' || e.state === 'strike' || e.state === 'chase' && hdist(e.p, p) < 2.6) && hdist(e.p, p) < 4.5 && Math.abs(e.p.y - p.y) < 2.5); }
  get untouchable() { return this.sim.untouchable; }
  pressed(b: Btn) { return this.down[b]; }
  get parrying() { const P = this.player; return P.state === 'parry' && P.t <= this.sim.parryWindow; }
  hurt(dmg: number, from: V3 | null) {
    dmg *= this.sim.ease;
    const P = this.player; if (P.state === 'dead') return;
    if (!this.seated) { this.sim.hurt(dmg, from); return; }
    // A rider cannot dodge or be knocked back, and the sim spares anyone in a scripted move, so this is done by hand.
    P.hp -= dmg; P.sinceHurt = 0; this.sim.events.push({ t: 'hurt', p: { ...P.p } }); if (P.hp <= 0) this.kill();
  }
  kill() { this.seated = false; this.player.move = null; this.sim.kill('blow'); }
  fling(vx: number, vy: number, vz: number) {
    const P = this.player; if (P.state === 'dead') return; this.seated = false;
    P.climb = null; P.move = null; P.assisted = false; P.vel = { x: vx, y: vy, z: vz }; this.sim.set('air'); P.air.ready = true; P.p.y += 0.05;
  }
  seat(p: V3, yaw: number) {
    const P = this.player; if (P.state === 'dead') return;
    if (!this.seated) { P.climb = null; P.dive = null; P.state = 'move'; P.t = 0; }
    this.seated = true; P.p = { ...p }; P.yaw = yaw; P.vel = v(); P.move = { kind: 'hop', from: { ...p }, to: { ...p }, dur: 1e9, arc: 0, on: null };
  }
  get riding() { return this.seated; }
  release(vx = 0, vy = 0, vz = 0) { if (this.seated) this.fling(vx, vy, vz); }
  cling() {
    const P = this.player, d = { x: -Math.sin(P.yaw), z: -Math.cos(P.yaw) }, f = this.world.face(P.p, d.x, d.z, 1); if (!f?.s.climb || P.state === 'dead') return false;
    this.seated = false; P.move = null; P.vel = v(); P.p.x += f.nx * (0.42 - f.dist); P.p.z += f.nz * (0.42 - f.dist); P.climb = { s: f.s, nx: f.nx, nz: f.nz }; P.yaw = Math.atan2(f.nx, f.nz); P.state = 'climb'; P.t = 0; return true;
  }
  place(p: V3, yaw?: number) { const P = this.player; P.p = { ...p }; P.vel = v(); P.climb = null; if (!this.seated) { P.move = null; this.sim.set('air'); } if (yaw !== undefined) P.yaw = yaw; }
  move(s: Solid, c: V3, yaw = s.yaw) {
    const P = this.player, d = angDiff(yaw, s.yaw), cos = Math.cos(d), sin = Math.sin(d), o = { ...s.c };
    if (d === 0 && o.x === c.x && o.y === c.y && o.z === c.z) return;
    const go = (q: V3) => { const x = q.x - o.x, z = q.z - o.z; q.x = c.x + x * cos + z * sin; q.z = c.z - x * sin + z * cos; q.y += c.y - o.y; };
    if (this.support === s && !this.seated && P.state !== 'dead') {
      go(P.p); if (P.move) { go(P.move.from); go(P.move.to); } P.yaw += d;
      if (P.climb) { const { nx, nz } = P.climb; P.climb.nx = nx * cos + nz * sin; P.climb.nz = -nx * sin + nz * cos; }
    }
    s.c = { ...c }; s.yaw = yaw; if (this.bodies.has(s.id)) this.world.place(s.id, s.c, yaw);
  }
  /** Put every guardian's body in the world as it is now. */
  rebuild() { for (const id of this.bodies) this.world.remove(id); this.bodies.clear(); for (const s of this.all.flatMap(g => g.solids)) { this.world.add(s); this.bodies.add(s.id); } }
  strike(p: V3, r: number, dur: number, dmg: number, what?: Falling['what']) { this.falling.push({ p: { ...p }, t: dur, r, dmg, what }); this.sim.events.push({ t: 'warn', p: { ...p }, r, dur }); }
  /** His own weight falls on his own people. */
  crush(p: V3, r: number) { const s = this.sim; for (const e of s.enemies) if (e.state !== 'dead' && e.state !== 'dormant' && Math.abs(e.p.y - p.y) < 3 && hdist(e.p, p) < r) { const d = hdist(e.p, p) || 1; s.fight.slay(e, 'slam', e.hp, 'launch', { x: (e.p.x - p.x) / d, z: (e.p.z - p.z) / d }, 7); } }
  raise(group: string, at: V3[]) { const s = this.sim, up = s.enemies.filter(e => e.spawn.group === group && e.state === 'dormant'); at.forEach((p, i) => { const e = up[i]; if (!e) return; e.p = { ...p }; e.from = p.y; e.state = 'chase'; e.t = 0; e.seen = 1; e.yaw = yawOf(s.player.p.x - p.x, s.player.p.z - p.z); s.emit({ t: 'alert', p: { ...p } }); }); }
  /** Health worn away without a blow: wind, heat. It can kill. */
  wear(d: number) { const P = this.player; if (P.state === 'dead') return; P.hp -= d * this.sim.ease; P.sinceHurt = Math.min(P.sinceHurt, 1); if (P.hp <= 0) this.kill(); }
  /** What was won from a guardian outlasts death, though the triggers that follow from it fire again. */
  flag(name: string) { this.flags.add(name); this.sim.fired.add(name); }
  has(name: string) { return this.sim.fired.has(name) || this.sim.seenScenes.has(name); }
  say(e: 'hint' | 'objective', text: string) { if (e === 'hint') this.sim.hint = text; else this.sim.objective = text; this.sim.events.push({ t: e, p: { ...this.player.p }, text }); }
  cue(what: string, p: V3, k?: number) { const s = this.cur!.spec; this.events.push({ id: s.id, kind: s.kind, what, p: { ...p }, k }); }
  rouse() { const P = this.player; if (this.sim.level.ire && P.wrath <= 0) P.ire = Math.max(P.ire, T.ire.sullen + 1); }
  addIre(d: number) { if (this.sim.level.ire) this.sim.addIre(d); }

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
  /** The sim has just gone back to its checkpoint. One roused since then sleeps again; the rest is remembered. */
  private recall() {
    for (const g of this.all) { const s = g.spec; if (this.awake.has(g) && !g.won && s.wake && !this.has(s.wake)) { this.cur = g; g.reset(this); this.awake.delete(g); this.flags.delete(`${s.id}.awake`); } }
    for (const f of this.flags) this.sim.fired.add(f);
  }
  /** The checkpoint that stood when each was beaten. Some of them carry him a long way as they are, and none will carry him again: a save waits for the next one. */ private wonAt = new Map<Guardian, V3>();
  /** What to write down of each, or null while one of them is in the middle of something that cannot be. */
  keep(): Record<string, object> | null { const out: Record<string, object> = {}; for (const g of this.all) if (this.awake.has(g)) { const x = this.wonAt.get(g) === this.checkpoint ? null : g.keep(this); if (!x) return null; if (g.won || Object.keys(x).length) out[g.spec.id] = x; } return out; }
  restartObjective(states: Record<string, unknown>): string | undefined {
    for (const g of this.all) {
      const saved = states[g.spec.id], text = g.restartDirections;
      if (!text || !saved || typeof saved !== 'object' || !('phase' in saved)) continue;
      if ('won' in saved && saved.won) continue;
      const phase = saved.phase;
      if (typeof phase === 'string' && Object.hasOwn(text, phase)) return text[phase];
    }
  }
  /** Just after the sim has gone back to a checkpoint from another day. One not yet beaten sleeps until what woke him wakes him again. */
  restore(was: Record<string, unknown>) {
    for (const g of this.all) { const x = was[g.spec.id]; if (!x || typeof x !== 'object') continue; this.cur = g; this.awake.add(g); this.flag(`${g.spec.id}.awake`); g.restore(this, x as Record<string, unknown>); if (g.won) this.flag(`${g.spec.id}.won`); }
    this.rebuild(); this.last = this.sim.time;
  }
  /** An arm or a body that has come down where Dante stands pushes him aside: out by the nearest side that is free and has a floor. */
  private shove() {
    const P = this.player, up = T.step + 0.1; if (this.seated || P.move || P.state === 'dead' || P.state === 'climb' || P.state === 'dive' || !this.world.blocked(P.p.x, P.p.y + up, P.p.z, 0.1, 1)) return;
    let best: V3 | null = null, far = 9;
    for (const g of this.all) for (const s of g.solids) {
      const c = Math.cos(s.yaw), n = Math.sin(s.yaw), dx = P.p.x - s.c.x, dz = P.p.z - s.c.z, x = dx * c - dz * n, z = dx * n + dz * c; if (Math.abs(x) > s.h.x + 0.15 || Math.abs(z) > s.h.z + 0.15 || s.c.y + s.h.y < P.p.y + up || s.c.y - s.h.y > P.p.y + up + 1) continue;
      for (const [a, b] of [[s.h.x + 0.5, z], [-s.h.x - 0.5, z], [x, s.h.z + 0.5], [x, -s.h.z - 0.5]]) { const q = v(s.c.x + a * c + b * n, P.p.y, s.c.z - a * n + b * c), d = hdist(q, P.p), y = this.world.ground(q.x, q.z, P.p.y + 0.5)?.y; if (d < far && y !== undefined && y > P.p.y - 1 && !this.world.blocked(q.x, P.p.y + up, q.z, 0.35, 1)) { best = q; far = d; } }
    }
    // Pressed between the arm and the stone: the nearest open floor, at once.
    if (!best) for (let r = 0.5; r < 6; r += 0.5) for (let i = 0; i < 16; i++) { const x = P.p.x + Math.cos(i * Math.PI / 8) * r, z = P.p.z + Math.sin(i * Math.PI / 8) * r, y = this.world.ground(x, z, P.p.y + 0.5)?.y; if (y !== undefined && y > P.p.y - 1 && !this.world.blocked(x, P.p.y + up, z, 0.35, 1)) { P.p.x = x; P.p.z = z; return; } }
    if (!best) return; const k = Math.min(1, 14 * DT / (far || 1)); P.p.x += (best.x - P.p.x) * k; P.p.z += (best.z - P.p.z) * k;
  }
  tick(inp: Input) {
    this.events = []; if (!this.all.length) return;
    // Presses during hit-stop or a scene still count as held, so they do not fire late.
    const moved = this.sim.time !== this.last; this.last = this.sim.time;
    for (const b of BTNS) { this.down[b] = inp[b] && !this.held[b]; this.held[b] = inp[b]; }
    if (!moved) return;
    if (this.sim.events.some(e => e.t === 'respawn')) { this.seated = false; this.falling = []; this.hitWas = false; this.recall(); for (const g of this.all) if (this.awake.has(g) && !g.won) { this.cur = g; g.reset(this); } this.rebuild(); }
    if (this.player.state === 'dead' || this.sim.done || this.sim.cutscene) return;
    this.sense();
    for (const g of this.all) {
      const s = g.spec; this.cur = g;
      if (!this.awake.has(g)) { if (s.wake && !this.has(s.wake)) continue; this.awake.add(g); this.flag(`${s.id}.awake`); this.cue('awake', this.player.p); }
      g.t += DT; const was = g.won; g.tick(this, inp);
      if (g.won && !was) { this.wonAt.set(g, this.checkpoint); this.flag(`${s.id}.won`); this.cue('won', this.player.p); }
    }
    this.shove();
    for (const f of this.falling) { f.t -= DT; if (f.t <= 0) { this.sim.events.push({ t: 'strike', p: f.p, r: f.r, what: f.what }); const P = this.player; if (hdist(f.p, P.p) < f.r && Math.abs(P.p.y - f.p.y) < 2.5) this.hurt(f.dmg, f.p); } }
    this.falling = this.falling.filter(f => f.t > 0);
  }
  /** The guardian being faced now, if any. */
  get active(): Guardian | null { return this.all.find(g => this.awake.has(g) && !g.won) ?? null; }
  /** One who is beaten may still have Dante and the picture, till he lets go of them. */ private get holding() { return this.active ?? this.all.find(g => g.won && (g.carry || g.camera)) ?? null; }
  /** He flies as the guardian has him fly, and not by his own weight. */ get flying() { return this.holding?.flying === true; }
  get carry() { return this.holding?.carry ?? null; }
  get camera() { return this.holding?.camera ?? null; }
  prompt(): Trigger | null { const g = this.active, t = g?.prompt(this); return g && t ? { id: `${g.spec.id}.prompt`, interact: t, actions: [] } : null; }
  advise(skill: number, n: number): Input | null { return this.player.state === 'dead' ? { ...NO_INPUT } : this.active?.advise(this, skill, n) ?? null; }
  hash() { return this.all.flatMap(g => [g.t, +g.won, ...g.hash()]); }
}

/** Every Sim has its guardians now; the old name still works. */
export { Sim as GuardedSim } from '../sim.ts';
