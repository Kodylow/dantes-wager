/** How blows are begun, landed, answered and suffered. The blows themselves are in moves.ts, the numbers around them in tuning.ts. */
import type { Blow, Lost, V3 } from '../types.ts';
import type { Enemy, Sim } from '../sim.ts';
import { DT, angDiff, clamp, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { movesOf } from '../arsenal/keeper.ts';
import { HORDE } from '../horde/horde.ts';
import { formOf, SHOTS } from '../rivals/forms.ts';
import { RIVAL } from '../rivals/rivals.ts';
import { BREED, UNARMED } from '../breeds/moves.ts';
import { flying } from '../breeds/breeds.ts';
import { FOES } from '../arsenal/foes.ts';
import { sinOf } from '../arsenal/sins.ts';
import { foeOf } from '../arsenal/index.ts';
import type { ArmsMove, CastMove, Element, FoeId } from '../arsenal/types.ts';
import { PATHS, STEP } from './executions/paths.ts';
import { executionOf, eyes, fitting, pick, type ExecutionId, type Moment } from './executions.ts';
import { typeOfFoe } from '../known.ts';
import type { Thrown, When } from './executions/types.ts';
import { Close } from './close.ts';
import { Sky } from './sky.ts';
import { FINISH, heroMove, lineOf, quick, quickOf, type FinishId, type HeroMoveId, type Hit, type React, type Side } from './moves.ts';
const TAU = 2 * Math.PI;

/** A blow in progress. `n`: which of its hits comes next. `struck`: whom that hit has already met. */
export interface HeroAct { /** Begun from a press he made some time ago: until the blade is live, a parry or a dodge takes it back. */ late: boolean; /** When the next press may cut in because this blow has killed. */ free: number; id: HeroMoveId; t: number; n: number; struck: string[]; foe: string | null; /** Seconds a held heavy has gathered; negative once let go. */ gather: number; met: boolean; /** He ran into it. */ ran?: boolean; /** The move that last met a foe before this one. */ prev?: string | null }
export interface FoeAct { id: string; t: number; n: number; /** Which of its casts comes next. */ c?: number }
/** How a foe was met: parried, its blow stepped out of, borne on the guard, its shot caught, its own element given back, waited out. */
export type Answer = 'parry' | 'evade' | 'endure' | 'catch' | 'return' | 'wait' | Element;
/** The latest wound, for the body to answer. `t`: seconds since. */
export interface Pain { react: React; side: Side; way: Hit['way']; t: number; dur: number }

const ORDER: React[] = ['turned', 'flinch', 'stagger', 'launch', 'down', 'broken'];
const atLeast = (a: React, b: React) => ORDER.indexOf(a) >= ORDER.indexOf(b);
/** Which side of a body at `p` facing `yaw` a blow from `from` meets. */
export const sideOf = (from: V3, p: V3, yaw: number): Side => { const a = angDiff(yawOf(from.x - p.x, from.z - p.z), yaw); return Math.abs(a) < 0.8 ? 'front' : Math.abs(a) > 2.35 ? 'back' : a > 0 ? 'left' : 'right'; };
export const LIVE = (e: Enemy) => e.state !== 'dead' && e.state !== 'dormant' && !e.rival?.friend;
/** Off its feet or held: it neither acts nor is to be chosen for a turn. */
const HELPLESS = new Set(['stagger', 'launch', 'down', 'broken', 'kneel', 'held', 'fall', 'dead', 'dormant']);
export const helpless = (e: Enemy) => HELPLESS.has(e.state);
export const actOf = (e: Enemy): CastMove | null => e.act ? movesOf(e)[e.act.id] : null;
/** Seconds until the next hit of its present blow can land, or Infinity. Negative while it is landing. */
export const impact = (e: Enemy): number => { const m = actOf(e), h = m?.hits[e.act!.n]; return h ? h.from - e.act!.t : Infinity; };

/** A number from 0 to 1, the same for the same foe at the same tick. */
const lot = (tick: number, id: string) => { let h = Math.imul(tick + 1, 0x9e3779b1); for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0xc2b2ae35); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
export interface Contact {
  tick: number; move: string; target: string; dx: number; dz: number; dy: number;
  yaw: number; arc: number; reach: number; radius: number; height: number;
  result: 'already struck' | 'held' | 'fall' | 'range' | 'height' | 'arc' | 'sweep' | 'contact';
}
export class Fight {
  /** Optional observer for the combat lab. Only active frames reach this point. */
  inspect?: (contact: Contact) => void;
  private s: Sim; readonly sky: Sky; /** The way to the next man. */ readonly close: Close;
  /** Seconds until another foe may begin, and how many more of this phrase follow at once. */
  token = 0; phrase = 0;
  private trick = 0;
  constructor(s: Sim) { this.s = s; this.sky = new Sky(s); this.close = new Close(s); }
  reset() { this.token = this.phrase = 0; this.ended = -9; }

  // --- the slaughter ----------------------------------------------------------
  /** Something has just died by his hand and the next press may cut in at once. */
  /** With the sword he goes that much further in. Spear and chain strike from where their own reach puts him. */
  private get nearer() { return this.s.warrior.armed === 'blade' ? T.nearer : 0; }
  get freed() { const P = this.s.player, A = P.act, X = P.fin; return P.state === 'attack' && !!A && A.t >= A.free || P.state === 'finish' && !!X && X.killed && P.t >= FINISH[X.id].kill + (X.rate > 1 || quickOf(X.id) ? T.quick.free * X.rate : executionOf(X.id) ? Math.min(T.finish.leave, (FINISH[X.id].dur - FINISH[X.id].kill) / 2) /* a late death still leaves something to break off */ : 99); }
  /** The common foes about him. */
  many(r = 12) { const P = this.s.player; let count = 0; for (const e of this.s.enemies) if (e.common && LIVE(e) && e.state !== 'idle' && hdist(e.p, P.p) < r) count++; return count; }
  /** One tick of the streak. A finisher holds it. */
  count() { const S = this.s.player.streak, P = this.s.player; if (!S.n || P.state === 'finish') return; if ((S.t -= DT) <= 0 || P.state === 'dead') this.lose(0); }
  private lose(n: number) { const S = this.s.player.streak, was = S.n; S.n = n; S.tier = T.streak.tiers.filter(k => n >= k).length; if (n !== was) this.s.emit({ t: 'streak', p: { ...this.s.player.p }, n, tier: S.tier, was }); }
  /** He was hurt: a common hand costs him time, an elite one a whole step. */
  shaken(by: string) { const S = this.s.player.streak; if (!S.n) return; if (this.foe(by)?.common) S.t -= 1; else if (S.tier) this.lose(S.tier > 1 ? T.streak.tiers[S.tier - 2] : 0); else S.t -= 2; }
  /** Kills since the last finisher. */ private plain = 0;
  private tally() {
    this.plain++;
    const s = this.s, P = s.player, S = P.streak, C = T.streak, was = S.tier; S.n++; S.t = C.hold; S.best = Math.max(S.best, S.n); S.tier = C.tiers.filter(k => S.n >= k).length; P.hp = Math.min(T.hp, P.hp + C.heal[S.tier]);
    for (const o of s.enemies) if (o.common && o.state === 'idle' && hdist(o.p, P.p) < 15 && Math.abs(o.p.y - P.p.y) < 3) { o.state = 'chase'; o.t = 0; o.seen = 1; } // A killing is heard.
    if (S.tier > was) { s.emit({ t: 'streak', p: { ...P.p }, n: S.n, tier: S.tier, was: S.n - 1 }); this.awe(P.p, C.awe + S.tier); }
  }
  /** Those who saw it give ground. */
  private awe(p: V3, r: number, but?: string) { this.s.horde.dread(p, HORDE.fear.awe, r + 3); for (const o of this.live()) if (o.common && o.id !== but && !helpless(o) && o.state !== 'idle' && hdist(o.p, p) < r) { this.cease(o); o.state = 'recover'; o.t = 0.7 + this.s.rand() * 0.5; o.landed = false; this.drive(o, fwd(yawOf(o.p.x - p.x, o.p.z - p.z)), 1.2); } }
  /** What is torn off one who meets stone, or a force no body stands. */
  private tear(): Lost[] { const r = this.s.rand(), q = this.s.rand(); return r > 0.97 ? [] : q < 0.42 ? ['half'] : q < 0.62 ? ['head'] : q < 0.8 ? ['armR', 'head'] : q < 0.9 ? ['armR'] : ['legL']; }
  /** What this blow takes off a body: whatever lies in the way of the steel. It comes in on one side at one height and leaves on the other at another (`lineOf`), and every man stands a little otherwise. A light cut may stop in the trunk; a strong one, or a long streak, goes through. */
  private sever(way: Hit['way'], side: Side, strong: boolean, line: readonly [number, number] = lineOf(null, 0, way)): Lost[] {
    const r = this.s.rand(), q = this.s.rand(); if (way === 'thrust') return []; if (way !== 'down' && way !== 'up' && this.s.rivals.neck) return ['head'];
    // Cut from his right to his left it meets first the arm that hangs there: the left one of a man who faces him.
    const right = way === 'right' || way !== 'left' && q < 0.5, near: 'L' | 'R' = right === (side !== 'back') ? 'R' : 'L', arm: Lost = `arm${near}`, sway = (r - 0.5) * 0.52, through = strong || q < 0.35 + this.s.player.streak.tier * 0.2;
    // The great blow comes down through him to the hips, and most often there is nothing left to hold him together.
    if (way === 'down') return through ? r < 0.2 ? [arm, 'head'] : r < 0.4 ? [arm, `leg${near}`] : ['half'] : r < 0.3 ? ['head'] : [arm];
    const enter = line[0] + sway, mid = (line[0] + line[1]) / 2 + sway, out: Lost[] = []; if (enter > 0.95 && enter < 1.42) out.push(arm);
    if (mid > 1.4 && mid < 1.72) out.push('head'); else if (mid > 0.85 && mid <= 1.4) { if (through) { /* clean in two: the arm goes with the half it hangs from */ out.length = 0; out.push('half'); } } else if (mid <= 0.85) out.push(...(through ? ['legL', 'legR'] as const : [`leg${near}`] as const));
    if (!out.length) out.push(mid > 1.4 ? 'head' : arm); return out;
  }
  /** A blow meets one of the many. Nothing it does stops the blade. */
  private reap(o: Enemy, h: Hit, move: HeroMoveId, f: { x: number; z: number }): number {
    if (this.s.breeds.mad.burst(o)) return T.ire.clean; const s = this.s, P = s.player, S = P.streak, side = sideOf(P.p, o.p, o.yaw), strong = atLeast(h.react, 'stagger'), band = s.level.ire ? s.band : 'calm';
    const dmg = Math.min(o.hp, h.dmg * Math.max(1, T.band[band]) * T.streak.bite[S.tier] * (strong ? T.common.strong : 1), h.react === 'launch' && h.way !== 'round' && (h.way === 'up' || o.state === 'launch') ? Math.max(0, o.hp - 1) /* he lives until he is cut out of the air or comes down */ : Infinity); P.lastHit = move; o.hp -= dmg; o.seen = 1; o.calm = 0; o.poise = 1;
    const react: React = strong ? atLeast(h.react, 'launch') ? h.react : 'down' : 'stagger'; this.pain(o, react, side, h.way);
    if (o.hp <= 0) {
      o.lost = this.sever(h.way, side, strong, lineOf(move, P.act?.n ?? 0, h.way)); o.blow = { x: f.x, z: f.z, force: Math.max(1.4, h.push * 1.3) * (o.lost.length ? 1 : 1.7) /* whole, but thrown: every kill is plainly one thing or the other */, way: h.way }; P.still = Math.max(P.still, Math.min(9, h.stop + 2)); o.still = h.stop; if (P.act) P.act.free = Math.min(P.act.free, Math.max(P.act.t, h.to) + T.flow.free);
      this.slay(o, move, dmg, react, f, Math.max(1.4, h.push * 1.3)); if (h.fling) { o.vy = h.fling * (o.lost.length ? 0.6 : 1); o.hurled = 2; } return T.ire.clean;
    }
    P.still = Math.max(P.still, h.stop); o.still = h.stop + 2; s.emit({ t: 'hit', p: { ...o.p }, target: o.id, heavy: strong, move, n: P.act?.n ?? 0, dmg, react, side, way: h.way, stop: h.stop });
    this.fell(o, react, f, h.push); o.taken = 0; if (h.fling && strong) this.hurl(o, f, h.push, h.fling); if (o.state === 'stagger') o.t = T.common.reel; return T.ire.clean;
  }
  /** He leaves the ground and flies, and those he comes down among go over with him. Coming down kills him if there is little left in him. */
  private hurl(o: Enemy, f: { x: number; z: number }, push: number, up: number) { this.cease(o); o.state = 'launch'; o.t = 9; o.vy = up; o.lifted = 1; o.trod = []; this.drive(o, f, push * 1.3 + 1.2); o.hurled = 1; }
  /** At the third step a strong blow breaks the ground, and the many go down round it. */
  private quake(p: V3) { const s = this.s; s.emit({ t: 'roar', p: { ...p } }); for (const o of this.live()) { const d = hdist(o.p, p); if (!o.common || o.state === 'held' || d > T.streak.wave || Math.abs(o.p.y - p.y) > 1.5 || s.player.act?.struck.includes(o.id)) continue; const f = fwd(yawOf(o.p.x - p.x, o.p.z - p.z)); this.smite(o, { dmg: 16, poise: 50, react: 'down', push: 3.2 }, f); } }

  live() { return this.s.enemies.filter(LIVE); }
  foe(id: string | null | undefined): Enemy | undefined { return id ? this.s.enemies.find(e => e.id === id && LIVE(e)) : undefined; }

  // --- the hero -------------------------------------------------------------
  /** The foe a blow in this direction should go to. The pull weakens as a foe lies further off the line. */
  /** One who leapt down after him, lost him and has no way back up to his post: he is out of this fight, and nobody has to go and look for him. */ left(e: Enemy) { return e.state === 'idle' && e.calm > T.slam.lost && e.spawn.p.y - e.p.y > T.slam.below && hdist(e.p, this.s.player.p) > T.slam.gone; }
  /** The nearest man on the floor he is falling to, near enough to come down on. */
  below(floor: number, range = 3.4): Enemy | null { const P = this.s.player; let best: Enemy | null = null, bs = range; for (const e of this.live()) { const d = hdist(e.p, P.p); if (d < bs && Math.abs(e.p.y - floor) < 0.6) { bs = d; best = e; } } return best; }
  target(dx: number, dz: number, range: number = T.lunge, flow = false): Enemy | null {
    const P = this.s.player, stick = !!(dx || dz), f = stick ? { x: dx, z: dz } : fwd(P.yaw), held = this.foe(P.lock); let best: Enemy | null = null, bs = Infinity;
    // A neutral counter goes back to the attacker. Stick and lock always take priority.
    const counter = P.edge > 0 && !stick && !held ? P.counterFoe : undefined;
    for (const e of this.s.enemies) {
      if (!LIVE(e)) continue;
      const d = hdist(e.p, P.p); if (d > range || Math.abs(e.p.y - P.p.y) > (e.state === 'launch' ? 2.8 : 1.6)) continue;
      const ang = Math.acos(clamp(((e.p.x - P.p.x) * f.x + (e.p.z - P.p.z) * f.z) / (d || 1), -1, 1)); if (d > 1.7 && d > range * (1 - ang / (flow && !stick ? 6 : 2.6))) continue; if (flow && d > T.lunge && !e.common || e.state === 'held') continue;
      const s = d - (e.id === counter ? 3 : 0) + ang * (flow && !stick ? 0.7 : 2) - (e.id === this.s.player.act?.foe && e.state !== 'stagger' && e.common ? -1 : 0) - (e === held && (!stick || ang < 1) ? 4 : 0) - (e.state === 'broken' || e.state === 'kneel' ? 0.8 : 0) - (e.rival ? 1.2 : 0) /* the man who came for him, before any of the many */; if (s < bs && (this.s.world.ray({ ...P.p, y: P.p.y + 1.3 }, { ...e.p, y: e.p.y + 1.3 }) >= 1)) { bs = s; best = e; }
    }
    return best;
  }
  /** Begin whatever this press means here: a finisher, a riposte, the next of the chain, or a first cut. */
  begin(heavy: boolean, dx: number, dz: number, sprint: boolean) {
    this.s.warrior.press(heavy);
    const P = this.s.player, was = P.state === 'attack' && P.act ? heroMove(P.act.id) : null, flow = this.many() > 0, S = P.streak, e = this.target(dx, dz, flow ? T.flow.range + T.streak.range[S.tier] : T.lunge + (sprint ? 1.6 : 0), flow), d = e ? hdist(e.p, P.p) : 0;
    if (P.hand?.element === 'foe' && P.hand.phase === 'hold') { const h = this.foe(P.hand.foe); if (h?.common && !heavy) { P.hand = null; h.state = 'stagger'; h.t = 1; this.finish(h, 'throat'); return; } }
    if (e && this.finishable(e) && d < T.finish.range) { if (this.s.rivals.denies(e)) return; this.finish(e); return; }
    // From the first step of the streak on, a strong blow takes one of the many apart. So does the last of a chain. With the chain of the gate he does not stop for one while others stand round him: it goes on round.
    const cord = this.s.warrior.armed === 'chain', ringed = cord && this.many(4.5) > 2; if (!ringed) if (e?.common && S.tier > 0 && !helpless(e) || e?.common && (S.tier > 0 && e.state === 'stagger' || this.plain >= T.quick.every[S.tier] && e.state !== 'held' && e.state !== 'fall')) if ((this.plain >= T.quick.every[S.tier] || heavy && this.plain >= T.quick.ends ? was?.then?.heavy !== 'wheel' || this.many(3) < 3 : this.plain >= T.quick.ends && was?.then?.light === 'light4') && d < T.quick.range && e.p.y > this.floor(e) - 0.3) { this.finish(e); return; }
    const R = this.s.rites, arm = (slot: 'light' | 'heavy' | 'dash' | 'turn', plain: HeroMoveId) => R.move(slot, plain) as HeroMoveId; let id: HeroMoveId = heavy ? arm('heavy', 'heavy') : arm('light', 'light1');
    const next = was && !this.s.jarred ? heavy ? was.then?.heavy : was.then?.light : undefined;
    if (e?.common) {
      // The way to the next one is part of the blow: a rush if it is far, a turn if it is behind, otherwise the chain goes on.
      const off = Math.abs(angDiff(yawOf(e.p.x - P.p.x, e.p.z - P.p.z), P.yaw)); id = heavy ? next ?? (this.many(3) > 2 ? cord ? 'mill' : 'wheel' : id) : d > T.flow.dash ? arm('dash', 'dash') : off > 1.7 ? arm('turn', 'turn') : next ?? (P.lastHit === 'dash' || P.lastHit === 'turn' ? arm('light', 'light1') : id);
    } else if (P.edge > 0 && e && !was) {
      // Keep the fast counter on light. Heavy deliberately spends the opening
      // on the equipped weapon's slower, chargeable (where supported) blow.
      id = heavy ? arm('heavy', 'heavy') : 'riposte';
    } else if (e?.state === 'stagger' && P.act?.foe !== e.id) id = 'riposte';
    else if (next) id = next;
    else if (P.state === 'dodge' || P.sinceDodge < 0.25) id = heavy ? arm('heavy', 'heavy') : arm('turn', 'turn');
    else if (sprint && Math.hypot(P.vel.x, P.vel.z) > 5.5) id = arm('dash', 'dash');
    if (!this.close.sets(id, e)) this.play(id, e, dx, dz);
  }
  play(id: HeroMoveId, e: Enemy | null, dx = 0, dz = 0) {
    const P = this.s.player, m = heroMove(id); this.s.jarred = false; P.edge = 0;
    P.act = { late: this.s.stalePress, free: Infinity, id, t: 0, n: 0, struck: [], foe: e?.id ?? null, gather: 0, met: false, prev: P.lastHit }; P.ask = null; if (id === 'plunge') this.s.arsenal.casts.stamp(P.p, 1.2); P.combo = m.hits.some(h => atLeast(h.react, 'stagger')) ? 2 : P.combo === 0 ? 1 : 0; P.attackHit = false;
    const was = e && P.lock && P.lock !== e.id ? this.foe(P.lock) : null; if (was && (was.state === 'down' || was.state === 'launch') && hdist(was.p, P.p) > T.lock.lost) P.lock = e!.id;
    if (!e && (dx || dz)) P.yaw = yawOf(dx, dz); this.s.set('attack'); this.s.grasp.carry(); this.s.emit({ t: 'swing', p: { ...P.p }, move: id });
  }
  /** A blow in the air: he stays there. */
  aloftBlow(id: HeroMoveId, e: Enemy) { const P = this.s.player; this.s.jarred = false; P.edge = 0; P.act = { late: false, free: Infinity, id, t: 0, n: 0, struck: [], foe: e.id, gather: 0, met: false, prev: P.lastHit }; P.combo = heroMove(id).hits[0].way === 'round' || id === 'smash' ? 2 : P.combo === 0 ? 1 : 0; P.attackHit = false; this.s.emit({ t: 'swing', p: { ...P.p }, move: id }); }
  /** The blade is through the air: whom it meets up there. */
  cut(h: Hit) {
    const s = this.s, P = s.player, A = P.act!, f = fwd(P.yaw); P.attackHit = true;
    for (const o of this.live()) {
      const d = hdist(o.p, P.p); if (A.struck.includes(o.id) || o.state === 'held' || d > h.reach - this.nearer + T.enemy[o.spawn.kind].r || Math.abs(o.p.y - P.p.y) > 1.7 || d > 0.8 && Math.abs(angDiff(yawOf(o.p.x - P.p.x, o.p.z - P.p.z), P.yaw)) > h.arc) continue;
      A.struck.push(o.id); A.met = true; const g = h.way === 'round' && d > 0.1 ? { x: (o.p.x - P.p.x) / d, z: (o.p.z - P.p.z) / d } : f, ire = o.common ? this.reap(o, h, A.id, g) : this.land(o, h, A.id, g); if (s.level.ire && s.inCombat) s.addIre(ire);
    }
  }
  /** One tick of the hero's blow. */
  swing(dx: number, dz: number, holding: boolean, jump = false, striking = false) {
    const s = this.s, P = s.player, A = P.act; if (!A) { s.set('ground'); return; }
    // A held heavy waits at the top of its swing and gathers.
    if (A.id === 'heavy' && A.gather >= 0) {
      if (A.t >= T.gather2.at) {
        if (holding && A.gather < T.gather2.max) { A.gather += DT; P.t = A.t; P.vel.x *= 0.7; P.vel.z *= 0.7; const q = this.foe(A.foe); if (q) P.yaw = turn(P.yaw, yawOf(q.p.x - P.p.x, q.p.z - P.p.z), 6 * DT); return; }
        if (A.gather >= T.gather2.full) { this.play('gathered', this.target(dx, dz, T.lunge + 1), dx, dz); return; }
        A.gather = -1;
      }
    }
    if (s.warrior.hold(striking || s.calling.held)) return; A.t += DT; P.t = A.t;
    const m = heroMove(A.id), e = this.foe(A.foe), first = m.hits[0].from, last = m.hits[m.hits.length - 1];
    if (A.t <= last.from && e) P.yaw = turn(P.yaw, yawOf(e.p.x - P.p.x, e.p.z - P.p.z), (A.t < first ? 22 : 9) * DT);
    const f = fwd(P.yaw); let v = 0; if (e && A.t < m.go.from) v = clamp(P.vel.x * f.x + P.vel.z * f.z - T.close.brake * DT, 0, Math.max(0, this.close.gap(A.id, e)) / DT); /* He came running, and is not nailed down while he lifts the blade. */
    if (A.t >= m.go.from && A.t < m.go.to) {
      // He gathers speed and spends it: a rush that is there at once, and gone at once, throws his hips about. He has arrived by the time the steel is to bite.
      const from = m.go.from, to = Math.max(from + 4 * DT, Math.min(m.go.to, e && A.t < first ? first : m.go.to)), span = m.go.to - from, u0 = clamp((A.t - DT - from) / (to - from), 0, 1), u1 = clamp((A.t - from) / (to - from), 0, 1), run = (u: number) => 0.5 * u + 0.5 * u * u * (3 - 2 * u), share = u0 >= 1 ? 1 : (run(u1) - run(u0)) / (1 - run(u0)), gap = e ? hdist(e.p, P.p) - T.enemy[e.spawn.kind].r - ((m as ArmsMove).keep ?? T.stand + T.nearer - this.nearer) : 0;
      v = e ? clamp(gap * share / DT, m.warp ? -1.5 : 0, 1.6 * (m.go.m + m.warp + (e.common ? T.flow.warp + (A.id === 'dash' ? T.flow.rush : 0) : 0)) / span) : m.go.m / span; /* with nobody to reach, a plain step */
      const was = P.vel.x * f.x + P.vel.z * f.z; if (e && u1 < 0.5) v = Math.max(v, Math.min(was - 1.4, Math.max(0, gap) / DT)); // One who comes running does not stop to begin.
    }
    v = Math.min(v, T.flow.top); P.vel.x = f.x * v; P.vel.z = f.z * v; if (v > 0 || v < 0 && (m as ArmsMove).keep) this.s.lip(v > 0 ? f : { x: -f.x, z: -f.z });
    const h = m.hits[A.n];
    if (h && (m as ArmsMove).lets && A.t >= h.from && !A.met) s.warrior.let(A.id);
    if (h && A.t >= h.from) {
      if (A.n === 0) s.grasp.release(); if (h.poise >= T.guard.breaks) { s.rites.smash(P.p, P.yaw); s.breeds.tombs.struck(); } if (!P.attackHit) { s.breeds.rolls.struck(h); s.breeds.stings.struck(h); s.breeds.sullens.struck(h); s.breeds.thieves.struck(h); }
      if (!P.attackHit && P.streak.tier > 2 && h.poise >= T.guard.breaks) this.quake(P.p); P.attackHit = true; let ire = -1; const far = h.reach + T.streak.reach[P.streak.tier];
      for (const o of this.live()) {
        const radius = T.enemy[o.spawn.kind].r, reach = (o.common ? far : h.reach) - this.nearer;
        const d = hdist(o.p, P.p), dy = o.p.y - P.p.y, height = o.state === 'launch' ? 2.8 : 1.6;
        let result: Contact['result'] = A.struck.includes(o.id) ? 'already struck'
          : o.state === 'held' ? 'held' : o.state === 'fall' ? 'fall'
          : d > reach + radius ? 'range' : Math.abs(dy) > height ? 'height'
          : d > 0.8 && Math.abs(angDiff(yawOf(o.p.x - P.p.x, o.p.z - P.p.z), P.yaw)) > h.arc ? 'arc' : 'contact';
        let g = f;
        if (result === 'contact' && h.sweep) {
          const w = Math.sign(h.sweep[1] - h.sweep[0]), to = yawOf(o.p.x - P.p.x, o.p.z - P.p.z);
          const at = w * (angDiff(to, P.yaw) - h.sweep[0]), gone = w * (h.sweep[1] - h.sweep[0]) * clamp((A.t - h.from) / (h.to - h.from), 0, 1);
          if (((at % TAU) + TAU) % TAU > gone) result = 'sweep';
          else { const out = fwd(to), l = 0.8; g = { x: out.x * 0.6 + out.z * w * l, z: out.z * 0.6 - out.x * w * l }; }
        }
        this.inspect?.({ tick: s.tick, move: A.id, target: o.id, dx: o.p.x - P.p.x, dz: o.p.z - P.p.z,
          dy, yaw: P.yaw, arc: h.arc, reach, radius, height, result });
        if (result !== 'contact') continue;
        const again = A.struck.length > 0; A.struck.push(o.id); A.met = true; ire = Math.max(ire, o.common ? this.reap(o, h, A.id, g) : this.land(o, h, A.id, g)); if (h.sweep && again) P.still = Math.min(P.still, 1); /* Only the first of them holds it up. */
      }
      if (ire >= 0 && s.level.ire && s.inCombat) s.addIre(ire);
      if (A.t >= h.to) { A.n++; A.struck = []; if (!m.hits[A.n] && !A.met && s.level.ire && s.inCombat) s.addIre(T.ire.whiff); }
    }
    if (this.sky.rises(holding, jump)) return;
    // Feet are given back early to whoever wants to walk away.
    if (A.t >= m.dur || (dx || dz) && A.t >= m.light + T.leave) { P.act = null; s.set('ground'); }
  }
  /** Something that left his hand meets a foe: the same rules as a blow, and the same end. */
  strike(o: Enemy, h: Hit, move: HeroMoveId, f: { x: number; z: number }) { if (this.s.breeds.seers.foresees(o, f.x, f.z)) return 0; return o.common ? this.reap(o, h, move, f) : this.land(o, h, move, f); }
  /** One hit of the hero's meets one foe. Returns the ire it stirs: little into an opening, much for flailing at a guard. */
  private land(o: Enemy, h: Hit, move: HeroMoveId, f: { x: number; z: number }): number {
    // Two in one ice: it falls upon the ice, or goes in between them.
    { const q = this.s.breeds.leads.ward(o, h), w = q ? q === 'ring' ? 'ice' : 'in' : (this.s.breeds.sullens.smitten(o, h) || this.s.breeds.ruleds.smitten(o, h) || this.s.breeds.thieves.smitten(o, h) || this.s.breeds.lockeds.smitten(o, h)) ? 'in' : this.s.breeds.rams.ward(o, h), P = this.s.player; if (w) { P.lastHit = move; P.still = h.stop; const side = sideOf(P.p, o.p, o.yaw), react: React = w === 'ice' ? 'turned' : 'flinch'; /* no flinch: they hold each other up */ this.s.emit({ t: 'hit', p: { ...o.p }, target: o.id, heavy: atLeast(h.react, 'stagger'), blocked: w === 'ice' || undefined, move, n: P.act?.n ?? 0, dmg: h.dmg, react, side, way: h.way, stop: h.stop }); if (w === 'ice') this.s.jarred = true; return w === 'ice' ? T.ire.blocked : T.ire.clean; } }
    if (this.s.breeds.mad.burst(o)) return T.ire.clean; if (this.s.breeds.rolls.shields(o)) return T.ire.whiff; const s = this.s, P = s.player, kind = o.spawn.kind, band = s.level.ire ? s.band : 'calm', am = actOf(o), side = sideOf(P.p, o.p, o.yaw), mighty = h.poise >= T.guard.breaks;
    // It has heard this argument before.
    const twice = !helpless(o) && !mighty && s.rites.refutes(o, move, P.act?.prev ?? null); P.lastHit = move; const lost = s.rivals.blind(o);
    const open = !twice && (lost || helpless(o) || o.state === 'idle' || o.state === 'recover' && !o.landed || !!am && o.act!.t >= am.open && !o.landed), front = side === 'front' || o.landed || s.rivals.sees(o), eased = s.ease <= T.pity.guard || s.shown; if (s.rivals.through(o, h, open)) return T.ire.whiff; const read = !open && s.rivals.foresaw(o, move);
    const committed = !!o.act && !open && kind !== 'archer', ready = !open && !committed && front && !eased && !UNARMED.includes(o.spawn.breed);
    // A hound slips a cut it can see; a heavy blow is too wide to slip.
    if (kind === 'hound' && ready && !mighty) { s.jarred = true; this.drive(o, f, T.guard.slip); if (--o.guard <= 0) this.start(o, 'snap'); return T.ire.whiff; }
    const guards = kind === 'umbra' ? ['cut', 'pair'] : foeOf(kind)?.guards, turned = twice || read || !!guards && ready && !mighty && !lost, set = committed && !mighty && kind !== 'brute' ? T.guard.armour : 1, hide = kind === 'brute' && !open ? T.brute.hide : set;
    const dmg = Math.min(o.hp, h.dmg * T.band[band] * (P.act?.ran && P.act.n === 0 ? T.close.weight : 1) / Math.sqrt(s.ease) * (turned ? T.guard.chip : 1) * hide);
    const blow: Blow = move; o.hp -= dmg; o.seen = 1; o.poise -= h.poise * (turned ? T.guard.poise : 1) * set; o.calm = 0;
    let react: React = turned ? 'turned' : h.react;
    if (o.poise <= 0 && o.state !== 'broken' && o.state !== 'kneel' && o.state !== 'launch') react = 'broken';
    // Too heavy to lift, and moved at all only when it is open. A foe that has begun its blow ends it, unless the blow it meets is mighty.
    else if (kind === 'brute') react = open && o.state !== 'stagger' && atLeast(h.react, 'stagger') ? 'flinch' : 'turned';
    else if (!turned && committed && !mighty) react = 'turned';
    else if (o.state === 'launch') react = o.lifted < T.lift.most ? 'launch' : 'down';
    else if (o.state === 'down') react = 'down';
    else if (o.state === 'broken' || o.state === 'kneel') react = 'broken';
    if (!turned) s.rivals.bitten(o, move); if (!turned) { const x = s.rites.bit(o, move, (heroMove(move) as ArmsMove).wound, h.react); if (x) { const more = Math.min(o.hp, x.dmg); o.hp -= more; o.poise -= x.poise; if (o.poise <= 0 && o.state !== 'broken' && o.state !== 'kneel') react = 'broken'; } }
    this.pain(o, react, side, h.way);
    P.still = h.stop; o.still = h.stop + (atLeast(react, 'stagger') ? 2 : 0);
    if (o.hp <= 0) { if (this.due(o)) return T.ire.clean; if (kind === 'umbra' && !o.rival && !s.breeds.thieves.low(o)) o.lost = this.sever(h.way, side, atLeast(h.react, 'stagger'), lineOf(move, P.act?.n ?? 0, h.way)); o.blow = { x: f.x, z: f.z, force: h.push, way: h.way }; this.slay(o, blow, dmg, atLeast(react, 'launch') ? react : h.react, f, h.push); return T.ire.clean; }
    s.emit({ t: 'hit', p: { ...o.p }, target: o.id, heavy: atLeast(h.react, 'stagger'), blocked: turned || undefined, move: blow, n: P.act?.n ?? 0, dmg, react, side, way: h.way, stop: h.stop });
    if (turned) { // The blade jars, the chain breaks, and it will not stand for much more of this.
      s.jarred = true; this.drive(o, f, T.push.block); if (twice || read) this.start(o, 'therefore'); else if (--o.guard <= 0) this.start(o, this.near(o, guards!)); else if (o.state === 'circle') o.state = 'chase'; return T.ire.blocked;
    }
    if (react === 'broken') { if (o.state !== 'broken' && o.state !== 'kneel') this.shatter(o); else this.drive(o, f, 0.2); return T.ire.clean; }
    if (react === 'turned') { if (o.state === 'idle') { o.state = 'chase'; o.t = 0; } return open ? T.ire.clean : T.ire.swing; }
    this.fell(o, react, f, h.push); return open ? T.ire.clean : T.ire.swing;
  }
  /** What a blow or a cast does to a body that was not able to stop it. A push below 0 draws it in, to arm's length and no nearer. */
  private fell(o: Enemy, react: React, f: { x: number; z: number }, push: number) {
    if (push < 0) push = -Math.min(-push, Math.max(0, hdist(o.p, this.s.player.p) - T.stand - 0.5)); this.cease(o); o.taken++;
    if (o.taken > T.reel.max && (react === 'flinch' || react === 'stagger')) this.slip(o, f); // It will not be cut for ever.
    else if (react === 'launch') { o.state = 'launch'; o.t = 9; o.vy = o.lifted ? T.lift.again : T.lift.v; o.lifted++; this.drive(o, f, o.lifted > 1 && push < 2 ? 0.15 : push); }
    else if (react === 'down') { if (o.state !== 'down') { o.state = o.p.y > this.floor(o) + 0.2 ? 'launch' : 'down'; o.lifted = 99; o.t = T.down; } this.drive(o, f, push); }
    else if (react === 'stagger') { if (o.state !== 'stagger' || o.t < T.reel.stagger) { o.state = 'stagger'; o.t = T.reel.stagger; } this.drive(o, f, push); }
    else { if (o.state !== 'stagger') { o.state = 'recover'; o.t = T.reel.cut; o.landed = false; } this.drive(o, f, push); }
  }
  /** Something thrown, raised or asked for reaches a foe. The same rules as a blow, without the ire. `opens`: as a parry does. */
  smite(o: Enemy, h: { dmg: number; poise: number; react: React; push: number; opens?: boolean }, f: { x: number; z: number }, move: 'cast' = 'cast') {
    if (this.s.breeds.mad.burst(o) || this.s.breeds.rams.smitten(o, h) || this.s.breeds.leads.smitten(o, h) || (this.s.breeds.sullens.smitten(o, h) || this.s.breeds.ruleds.smitten(o, h) || this.s.breeds.thieves.smitten(o, h) || this.s.breeds.lockeds.smitten(o, h))) return;
    const s = this.s, brute = o.spawn.kind === 'brute', dmg = Math.min(o.hp, h.dmg * (brute && !helpless(o) ? T.brute.hide : 1)); o.hp -= dmg; o.poise -= h.poise; o.seen = 1; o.calm = 0; if (o.state === 'idle') { o.state = 'chase'; o.t = 0; }
    // A strong enough one stops a blow already begun; a lesser one does not.
    const low = o.state === 'broken' || o.state === 'kneel'; let react: React = o.poise <= 0 && !low ? 'broken' : h.opens ? 'stagger' : brute ? 'turned' : o.act && !helpless(o) && h.poise < T.guard.breaks ? 'turned' : h.react; if (low) react = 'broken';
    this.pain(o, react, sideOf({ x: o.p.x - f.x, y: 0, z: o.p.z - f.z }, o.p, o.yaw), 'thrust'); if (o.hp <= 0) { this.slay(o, move, dmg, react, f, h.push); return; }
    s.emit({ t: 'hit', p: { ...o.p }, target: o.id, heavy: atLeast(react, 'stagger'), move, dmg, react });
    if (react === 'broken') { if (!low) this.shatter(o); this.drive(o, f, h.push * 0.5); } else if (react === 'turned') { if (h.push && !brute) this.drive(o, f, h.push * 0.4); }
    else { this.fell(o, react, f, h.push); if (h.opens) { o.state = 'stagger'; o.t = T.stagger; } }
  }
  /** An arrow that was not his, and earns him nothing, falls at `p` and goes through whichever of the many stand there. The great ones it wounds. */
  pierce(p: V3, r: number) {
    this.shot = true; for (const o of this.live()) { if (o.state === 'held' || o.state === 'vault' || hdist(o.p, p) >= r + (o.common ? 0 : 0.5) || Math.abs(o.p.y - p.y) > 2.5) continue; const l = hdist(o.p, p) || 1; this.smite(o, o.common ? { ...T.shaft.many, react: 'down' } : { ...T.shaft.great, react: 'stagger' }, { x: (o.p.x - p.x) / l, z: (o.p.z - p.z) / l }); } this.shot = false;
  }
  private shot = false;
  /** Something greater than a blow takes it off its feet: nothing stands against that. Its speed over the ground is the sender's to keep up. */
  toss(o: Enemy, h: { dmg: number; poise: number; push: number; /** Whether it is torn as it dies. */ tears?: boolean; force?: number }, f: { x: number; z: number }, up: number) {
    if (this.s.breeds.mad.burst(o) || this.s.breeds.leads.smitten(o, h) || (this.s.breeds.sullens.smitten(o, h) || this.s.breeds.ruleds.smitten(o, h) || this.s.breeds.thieves.smitten(o, h) || this.s.breeds.lockeds.smitten(o, h))) return; const dmg = Math.min(o.hp, h.dmg); this.cease(o); o.hp -= dmg; o.poise = Math.max(1, o.poise - h.poise); o.seen = 1; o.calm = 0; o.taken = 0; this.pain(o, 'launch', sideOf({ x: o.p.x - f.x, y: 0, z: o.p.z - f.z }, o.p, o.yaw), 'thrust');
    if (o.hp <= 0) { if (h.tears) { o.lost = this.tear(); if (!o.lost.length) o.lost = [this.s.rand() < 0.5 ? 'armL' : 'legR']; } o.blow = { x: f.x, z: f.z, force: h.force ?? 2, way: 'left' }; this.slay(o, 'cast', dmg, 'launch', f, h.push); o.vy = up; o.hurled = 2; return; }
    this.s.emit({ t: 'hit', p: { ...o.p }, target: o.id, heavy: true, move: 'cast', dmg, react: 'launch' }); o.state = 'launch'; o.t = 9; o.vy = up; o.lifted = 99; o.mercy = 0; this.drive(o, f, h.push); o.hurled = 1;
  }
  /** Steady harm, such as fire that clings. It does not stagger. */
  wear(o: Enemy, dmg: number, poise: number) { if (this.s.breeds.mad.burst(o) || this.s.breeds.rams.warmed(o, dmg)) return; dmg = Math.min(o.hp, dmg); o.hp -= dmg; o.poise -= poise; if (o.hp <= 0) this.slay(o, 'burn', dmg, 'stagger'); else if (o.poise <= 0 && !helpless(o)) this.shatter(o); }
  /** It springs out of reach and is whole again. */
  private slip(o: Enemy, f: { x: number; z: number }) { o.state = 'chase'; o.taken = 0; o.guard = T.guard.hits; this.drive(o, f, 2.4); }
  /** Its blow is over before its time. */
  cease(e: Enemy) { const m = actOf(e); if (m?.hits[e.act!.n]) this.s.emit({ t: 'cease', p: { ...e.p }, by: e.id, move: e.act!.id }); e.act = null; e.struck = false; e.trod = []; }
  shatter(o: Enemy) { this.cease(o); o.state = 'broken'; o.t = T.broken; o.poise = 0; this.s.emit({ t: 'broken', p: { ...o.p }, target: o.id });
    // Nearly spent, it goes down on its knees and waits for the sentence.
    if (o.hp <= (o.rival?.full ?? T.enemy[o.spawn.kind].hp) * T.kneel.weak && o.spawn.kind !== 'hound' && o.p.y < this.floor(o) + 0.2) { o.state = 'kneel'; o.t = T.kneel.secs; o.mercy = 0; this.s.emit({ t: 'kneel', p: { ...o.p }, target: o.id }); } }
  /** The one on its knees beside him, if any. */
  kneeling(): Enemy | null { const P = this.s.player; return this.live().filter(e => e.state === 'kneel' && hdist(e.p, P.p) < T.kneel.range && Math.abs(e.p.y - P.p.y) < 1).sort((a, b) => hdist(a.p, P.p) - hdist(b.p, P.p))[0] ?? null; }
  /** Name its sin and let it go: it takes a breath in which anyone else may strike him. */
  judge(naming: boolean) {
    const s = this.s, P = s.player, still = P.state === 'ground' || P.state === 'guard', near = naming && still ? this.kneeling() : null;
    for (const e of s.enemies) if (e.mercy && e !== near && e.state !== 'dead') e.mercy = Math.max(0, e.mercy - DT * 2);
    if (!near) return; P.vel.x = P.vel.z = 0; P.yaw = turn(P.yaw, yawOf(near.p.x - P.p.x, near.p.z - P.p.z), 10 * DT); near.t = Math.max(near.t, 0.5);
    if ((near.mercy += DT * s.boons.haste / T.kneel.spare) < 1) return; near.mercy = 1; near.spared = true; s.rivals.spared(near); near.act = null; near.state = 'dead'; near.t = 0; near.hp = 0; near.push.x = near.push.z = 0; if (P.lock === near.id) P.lock = this.relock(near)?.id ?? null;
    s.rites.gain('spare'); s.emit({ t: 'spare', p: { ...near.p }, target: near.id }); if (s.level.ire && P.wrath <= 0) P.ire += (T.ire.parry - P.ire) * 0.7;
  }
  /** Each sin has its answer. `virtue`, once the powers have set it, says whether this was it; the right one opens the foe at a stroke. */
  virtue: ((e: Enemy, how: Answer) => boolean) | null = null;
  answer(e: Enemy | undefined, how: Answer) { if (e && LIVE(e) && !helpless(e) && this.virtue?.(e, how)) this.shatter(e); }
  private pain(o: Enemy, react: React, side: Side, way: Hit['way']) { o.pain = { react, side, way, t: 0, dur: 0 }; }
  /** Driven along the blow, bent a little towards the middle of the view so that it stays in sight. */
  drive(o: Enemy, f: { x: number; z: number }, m: number) {
    const g = fwd(this.s.gaze), dot = f.x * g.x + f.z * g.z, k = dot > 0 && m > 0 ? 0.35 : 0, x = f.x * (1 - k) + g.x * k, z = f.z * (1 - k) + g.z * k, l = Math.hypot(x, z) || 1; o.push.x = x / l * m * T.push.fade; o.push.z = z / l * m * T.push.fade; o.hurled = m >= 3 ? 1 : 0;
  }
  slay(e: Enemy, move: Blow, dmg: number, react: React = 'stagger', f?: { x: number; z: number }, push = 0.6) {
    const s = this.s, P = s.player, flew = Math.hypot(e.push.x, e.push.z); if (move !== 'finish' && move !== 'ledge' && (s.breeds.ruleds.cheats(e) || s.breeds.thieves.cheats(e))) return; s.breeds.thieves.dead(e); s.breeds.lockeds.dead(e); this.cease(e); e.state = 'dead'; e.t = 0; e.hp = 0; if (f) this.drive(e, f, Math.max(0.6, push)); else e.push.x = e.push.z = 0; if (e.p.y > this.floor(e) + 0.05) e.hurled = 2; /* killed in the air: it still has to come down */
    if (!e.blow) e.blow = { x: f?.x ?? 0, z: f?.z ?? 0, force: push, way: 'thrust' }; const his = !this.shot && (move !== 'ledge' || e.thrown || e.last > -9 && e.hp <= 0 && hdist(e.p, P.p) < 14); if (his) this.tally(); e.thrown = false;
    s.rivals.fell(e, move); if (!e.pain || e.pain.t > 0.05) e.pain = { react, side: sideOf(P.p, e.p, e.yaw), way: 'left', t: 0, dur: 0 }; if (P.lock === e.id) P.lock = this.relock(e)?.id ?? null;
    if (!this.shot) s.rites.gain(e.common ? 'common' : move === 'finish' ? 'finish' : 'kill');
    if (move !== 'takedown' && !s.inCombat && !(P.fin && executionOf(P.fin.id)) /* a long one has its own */) s.hitstop = T.stop.last; e.alight = move === 'burn' || (s.arsenal.ails.get(e.id)?.has('burning') ?? false); s.horde.rend(e, move, react, flew); s.emit({ t: 'kill', p: { ...e.p }, target: e.id, move, dmg, react, lost: e.lost, way: e.blow.way, streak: his ? P.streak.n : 0 }); if (e.common) s.horde.dread(e.p, HORDE.fear.kill * (e.lost.length ? 1.6 : 1)); s.arsenal.dead(e.id, e.spawn.kind, e.p);
  }

  // --- lock ----------------------------------------------------------------
  private relock(gone: Enemy) { const P = this.s.player; return this.live().filter(e => e !== gone && e.state !== 'idle' && hdist(e.p, P.p) < T.lock.next).sort((a, b) => hdist(a.p, P.p) - hdist(b.p, P.p))[0]; }
  /** Fix on the foe nearest the middle of the view, or let go. */
  lock() {
    const s = this.s, P = s.player; if (P.lock) { P.lock = null; return; } let best: Enemy | null = null, bs = Infinity;
    for (const e of this.live()) { const d = hdist(e.p, P.p), a = Math.abs(angDiff(yawOf(e.p.x - P.p.x, e.p.z - P.p.z), s.gaze)); if (d > T.lock.range || a > 1.2 || Math.abs(e.p.y - P.p.y) > 5) continue; const k = a * 6 + d * 0.4; if (k < bs) { bs = k; best = e; } }
    P.lock = best?.id ?? null;
  }
  /** Move the lock to the next foe on this side of the view. */
  shift(way: number) {
    const s = this.s, P = s.player, now = this.foe(P.lock); if (!now) return; const at = (e: Enemy) => angDiff(s.gaze, yawOf(e.p.x - P.p.x, e.p.z - P.p.z)), a = at(now); let best: Enemy | null = null, bs = Infinity;
    for (const e of this.live()) { const g = (at(e) - a) * way; if (e === now || g <= 0.02 || hdist(e.p, P.p) > T.lock.range) continue; if (g < bs) { bs = g; best = e; } } if (best) P.lock = best.id;
  }

  // --- finishers -------------------------------------------------------------
  /** No wall between two places on one floor. */
  private open(a: V3, b: V3) { return this.s.world.ray({ ...a, y: a.y + 1 }, { ...b, y: a.y + 1 }) >= 1; }
  finishable(e: Enemy) { return !this.s.breeds.thieves.low(e) && !this.s.breeds.lockeds.fast(e) && (e.state === 'broken' || e.state === 'kneel' || e.state === 'down' && e.hp < (e.rival?.full ?? T.enemy[e.spawn.kind].hp) * T.finish.weak && e.spawn.kind !== 'brute'); }
  /** The first of its sort that he cuts down does not simply fall: it is held where it stands, and he ends it at leisure. One that is out of his reach, off the ground, or without room about it dies like any other, and the debt stands. */
  private due(o: Enemy): boolean {
    if (this.s.breeds.thieves.low(o) || this.s.breeds.lockeds.fast(o)) return false;
    const s = this.s, P = s.player, type = typeOfFoe(o); if (this.first || P.sky || s.known.slain.has(type) || o.rival || P.state !== 'attack' || o.state === 'launch' || o.state === 'fall' || hdist(o.p, P.p) > T.first.reach || Math.abs(o.p.y - P.p.y) > 0.3 || !this.open(P.p, o.p)) return false;
    const id = this.debut(o, type); if (!id) return false; this.first = { foe: o.id, id }; o.hp = 1; this.shatter(o); return true;
  }
  /** What is kept for the first of this sort, if this is a place for it. */
  private debut(e: Enemy, type: string): ExecutionId | null { const m = this.moment(e, false, false, false); return (fitting({ ...m, tier: 3 }).find(([, x]) => x.first?.includes(type))?.[0] ?? null) as ExecutionId | null; }
  /** Begun a tick after the blow that would have killed, when all that blow does is done. */
  private first: { foe: string; id: ExecutionId } | null = null;
  debts() { const F = this.first, P = this.s.player; if (!F) return; this.first = null; const e = this.foe(F.foe); if (!e || !this.finishable(e) || P.fin || P.state !== 'attack' && P.state !== 'ground') return; this.finish(e, F.id); }
  /** One who does not know he is there: taken without a sound, if there is a way to do it here. */
  quietly(e: Enemy): boolean {
    const P = this.s.player; if (sideOf(P.p, e.p, e.yaw) !== 'back' || Math.abs(e.p.y - P.p.y) > 0.3 || !this.open(P.p, e.p)) return false; const id = this.long(e, false, false, true); if (!id || !executionOf(id)!.when?.includes('unaware')) return false; this.finish(e, id); return true;
  }
  finish(e: Enemy, as?: FinishId) {
    const s = this.s, P = s.player, d = hdist(e.p, P.p) || 1, f = { x: (e.p.x - P.p.x) / d, z: (e.p.z - P.p.z) / d }, chest = { ...e.p, y: e.p.y + 1 };
    const wall = s.world.ray(chest, { x: chest.x + f.x * 1.5, y: chest.y, z: chest.z + f.z * 1.5 }) < 1, over = s.world.ground(e.p.x + f.x * 2, e.p.z + f.z * 2, e.p.y + 0.5, 0.05), ledge = !wall && (!over || over.y < e.p.y - 3);
    const back = sideOf(P.p, e.p, e.yaw) === 'back', by = e.common ? this.live().filter(o => o.common && o !== e && o.state !== 'held' && o.state !== 'fall' && Math.abs(o.p.y - e.p.y) < 1 && hdist(o.p, e.p) < T.quick.also).sort((a, b) => hdist(a.p, e.p) - hdist(b.p, e.p)) : [];
    /** Along his thrust, and off to its side. */ const on = (o: Enemy) => (o.p.x - e.p.x) * f.x + (o.p.z - e.p.z) * f.z, off = (o: Enemy) => Math.abs((o.p.x - e.p.x) * f.z - (o.p.z - e.p.z) * f.x);
    const behind = by.find(o => on(o) > 0.3 && on(o) < T.quick.run && off(o) < 0.6), beside = by.find(o => on(o) > -0.6), spotOf = (g: number) => { const p = { x: e.p.x - f.x * g, y: P.p.y, z: e.p.z - f.z * g }, fl = s.world.ground(p.x, p.z, P.p.y + T.step, 0.05); return fl && Math.abs(fl.y - P.p.y) < 0.4 && s.clear({ ...p, y: fl.y }) && this.open(P.p, p) ? { ...p, y: fl.y } : null; };
    const long = as ? executionOf(as) ? as as ExecutionId : null /* asked for by name, it is no less a long one: it runs at its own pace, whoever dies of it */ : e.state === 'kneel' && !P.streak.n && this.s.known.slain.has(typeOfFoe(e)) /* one who yields in a duel gets one blow; in a slaughter no such luck */ ? null : this.long(e, wall, ledge, back); const id: FinishId = as ?? long ?? (e.spawn.kind === 'brute' ? 'great' : e.spawn.kind === 'hound' ? 'ground' : e.common && (e.state === 'down' || !ledge && !wall) ? quick(this.trick++, { back, down: e.state === 'down', far: !!behind, beside: !!beside && hdist(beside.p, e.p) < 1.7, past: !!spotOf(-0.8) && !!spotOf(-1.6) }) : e.state === 'down' ? 'ground' : ledge ? 'ledge' : wall ? 'wall' : back ? 'back' : this.trick++ % 2 ? 'front2' : 'front1'), F = FINISH[id], rate = long ? 1 : quickOf(id) ? T.quick.brisk : e.common ? T.quick.rate : 1;
    const also = id === 'skewer' ? behind : id === 'whirl' || rate === T.quick.rate ? beside : undefined, spot = spotOf(F.gap + (e.spawn.kind === 'brute' && !long ? 0.2 : 0)); if (long) { this.recent.push(long); this.longAt = s.time; }
    if (e.common) this.plain = -1 - (also ? 1 : 0); P.act = null; P.fin = { id, foe: e.id, from: { ...P.p }, to: spot ?? { ...P.p }, killed: false, stop: 0, at: { ...P.p }, rate, also: also?.id ?? null }; P.yaw = yawOf(f.x, f.z); P.vel.x = P.vel.y = P.vel.z = 0; P.lock = P.lock && e.id;
    e.act = null; e.state = 'held'; e.t = F.dur; e.push.x = e.push.z = 0; e.still = 0; if (executionOf(id)?.when?.includes('behind')) e.yaw = P.yaw; else if (id !== 'back' && id !== 'throat' && id !== 'ground' && id !== 'pin') e.yaw = P.yaw + Math.PI;
    /* Nobody aims a blow at a man who is ending another: it could not land. Who had begun one lets it go and gives ground. */ if (long || !e.common) for (const o of this.live()) if (o !== e && o.state === 'windup' && hdist(o.p, P.p) < 8) { this.cease(o); o.state = 'recover'; o.t = 1.3 /* no sooner back than if he had struck */; o.landed = false; }
    this.stage(id, e, f); s.set('finish'); s.emit({ t: 'finish', p: { ...e.p }, target: e.id, id, rate, also: P.fin!.also ?? undefined });
  }
  /** The long ones he has given of late, and when the last was. */ private recent: string[] = []; private longAt = -99;
  /** Whether this death is worth four seconds, and which. */
  private long(e: Enemy, wall: boolean, ledge: boolean, back: boolean): ExecutionId | null { const type = typeOfFoe(e); return (!back && !this.s.known.slain.has(type) && !e.rival ? this.debut(e, type) : null) ?? pick(this.moment(e, wall, ledge, back)); }
  private moment(e: Enemy, wall: boolean, ledge: boolean, back: boolean): Moment {
    const s = this.s, P = s.player, clear = (r: number) => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, x = e.p.x + Math.sin(a) * r, z = e.p.z + Math.cos(a) * r, g = s.world.ground(x, z, e.p.y + T.step, 0.05); if (!g || Math.abs(g.y - e.p.y) > 0.3 || !s.clear({ x, y: g.y, z })) return false; } return true; };
    let room = 0; for (const r of [1.4, 2.2, 2.6, 3, 3.4, 4]) if (clear(r)) room = r; else break;
    const near = this.live().filter(o => o !== e && o.state !== 'idle' && hdist(o.p, e.p) < 14), has = new Set<When>(); if (wall) has.add('wall'); if (ledge) has.add('ledge'); if (back) has.add('behind'); if (e.state === 'down') has.add('lying'); if (e.state === 'idle') has.add('unaware'); if (!near.length) has.add('last'); if (near.some(o => hdist(o.p, e.p) < 2.4)) has.add('pair'); if (near.filter(o => hdist(o.p, e.p) < 5).length >= 3) has.add('crowd'); const held = P.hand?.element; if (held === 'fire' || held === 'ice' || held === 'earth' || held === 'water' || held === 'wind') has.add(held); const f = fwd(yawOf(e.p.x - P.p.x, e.p.z - P.p.z)), at = this.behind(e, f);
    let nth = 0; /* each draw is a new one: the lot that says yes must not also say which */ return { kind: e.spawn.kind, name: e.spawn.name, sin: sinOf(e.spawn)?.id, common: !!e.common, room, tier: P.streak.tier, has, wall: at.wall, edge: at.edge, others: near.length, recent: this.recent, since: s.time - this.longAt, chance: () => lot(s.tick + 7919 * nth++, e.id) }; /* its own lot, not the fight's: or each new finisher in the table would change what every foe does after it */
  }
  /** Metres to the stone and to the drop behind a foe, up to 3. */
  private behind(e: Enemy, f: { x: number; z: number }) {
    const s = this.s, k = s.world.ray({ ...e.p, y: e.p.y + 1 }, { x: e.p.x + f.x * 3, y: e.p.y + 1, z: e.p.z + f.z * 3 }), wall = k < 1 ? k * 3 : undefined; let edge: number | undefined;
    for (let l = 0.1; l < (wall ?? 3) && edge === undefined; l += 0.1) { const g = s.world.ground(e.p.x + f.x * l, e.p.z + f.z * l, e.p.y + T.step, 0.02); if (!g || g.y < e.p.y - 3) edge = l; } return { wall, edge };
  }
  /** Sets the stage for a long one: the foe is slid to where its wall or drop is right, and a second one is brought in. */
  private stage(id: FinishId, e: Enemy, f: { x: number; z: number }) {
    const s = this.s, L = executionOf(id), P = s.player.p, X = s.player.fin!; if (!L) return; const at = this.behind(e, f), m = L.wall !== undefined && at.wall !== undefined ? at.wall - L.wall : L.edge !== undefined && at.edge !== undefined ? at.edge - L.edge : 0, to = { x: e.p.x + f.x * m, y: e.p.y, z: e.p.z + f.z * m }; const spot = { x: to.x - f.x * L.gap, y: P.y, z: to.z - f.z * L.gap }; if (!this.open(P, spot)) { to.x = e.p.x; to.z = e.p.z; } X.slid = [{ id: e.id, from: { ...e.p }, to }]; s.horde.clear(to, P, 1.1); // Those who stand too near start back from it.
    for (const o of this.live()) if (o.common && o !== e && !helpless(o) && o.state !== 'vault' && hdist(o.p, to) < 3) { this.cease(o); o.act = null; o.state = 'recover'; o.t = 0.5 + s.rand() * 0.4; o.landed = false; this.drive(o, fwd(yawOf(o.p.x - to.x, o.p.z - to.z)), 3.4 - hdist(o.p, to)); }
    X.to = { ...X.to, x: to.x - f.x * L.gap, z: to.z - f.z * L.gap };
    // Nor may a barrel stand between the two and whoever watches: it goes with the first rush.
    for (const [ex, , ez] of eyes(L)) { for (const u of [1, 0.65, 0.3]) s.horde.clear({ x: X.to.x + (-f.z * ex - f.x * ez) * u, y: P.y, z: X.to.z + (f.x * ex - f.z * ez) * u }, X.to, 0.7); }
    if (!L.second) return;
    const o = this.live().filter(q => q !== e && q.spawn.kind !== 'brute' && q.spawn.kind !== 'hound' && q.state !== 'held' && hdist(q.p, e.p) < 2.6).sort((a, b) => hdist(a.p, e.p) - hdist(b.p, e.p))[0]; if (!o) return; const [x, z, turn] = L.second.at;
    this.cease(o); o.act = null; o.state = 'held'; o.t = L.dur; o.still = 0; o.push.x = o.push.z = 0; o.yaw = angDiff(s.player.yaw + Math.PI + turn * Math.PI / 180, 0); X.also = o.id; X.slid.push({ id: o.id, from: { ...o.p }, to: { x: X.to.x - f.z * x - f.x * z, y: o.p.y, z: X.to.z + f.x * x - f.z * z } });
  }
  /** He is done with a long one, or breaks it off once the man is dead: he stands where it took him. */
  leave() {
    const s = this.s, P = s.player, X = P.fin; P.fin = null; const L = X && executionOf(X.id); if (!X || !L) return; if (L.first && X.killed) { /* They have all seen it. Nobody is the next to try, for a breath. */ this.token = Math.max(this.token, T.first.hush); s.breeds.hush(T.first.hush); } const o = X.also ? this.foe(X.also) : undefined; if (o?.state === 'held') { o.state = 'stagger'; o.t = T.stagger; } const f = fwd(P.yaw), gone = L.edge !== undefined && X.killed ? s.enemies.find(e => e.id === X.foe) : undefined; if (gone) { gone.p.x += f.x * (L.edge! + 1.4); gone.p.z += f.z * (L.edge! + 1.4); gone.hurled = 2; gone.vy = -18; }
    P.yaw = angDiff(P.yaw + L.end[2] * Math.PI / 180, 0); if (!X.far) return;
    // Broken off before its end, he stands where his feet are, if there is room there, and is not set down where he would have walked to.
    const g = P.t < FINISH[X.id].dur && this.trod(X.id, P.t) ? s.world.ground(P.p.x, P.p.z, P.p.y + T.step, 0.05) : null; if (g && Math.abs(g.y - P.p.y) < 0.4 && s.clear({ ...P.p, y: g.y }) && this.open(X.to, { ...P.p, y: g.y })) P.p.y = g.y; else P.p = { x: X.to.x + X.far.x, y: X.to.y + X.far.y, z: X.to.z + X.far.z };
  }
  /** How far from its stage a long one has taken him by then, as it was recorded; null for one that was not. */
  private trod(id: FinishId, t: number): { x: number; z: number } | null {
    const p = PATHS[id]; if (!p) return null; const f = fwd(this.s.player.yaw), u = clamp(t / STEP, 0, p.length - 1), i = Math.min(p.length - 2, Math.floor(u)), a = p[i], b = p[i + 1], x = a[0] + (b[0] - a[0]) * (u - i), z = a[1] + (b[1] - a[1]) * (u - i); return { x: -f.z * x - f.x * z, z: f.x * x - f.z * z };
  }
  /** How far from its stage a long one leaves him. Null if he cannot stand there. */
  private far(id: FinishId, to: V3): V3 | null {
    const s = this.s, L = executionOf(id), f = fwd(s.player.yaw); if (!L) return null; const x = to.x - f.z * L.end[0] - f.x * L.end[1], z = to.z + f.x * L.end[0] - f.z * L.end[1], g = s.world.ground(x, z, to.y + T.step, 0.05);
    return g && Math.abs(g.y - to.y) < 0.4 && s.clear({ x, y: g.y, z }) && this.open(to, { x, y: g.y, z }) ? { x: x - to.x, y: g.y - to.y, z: z - to.z } : null;
  }
  /** Those a swung body can take off their feet: anyone but who is in the air already. A great one goes too, lower and less far. */
  private about(r: number, but: Enemy) { const P = this.s.player; return this.live().filter(o => o !== but && !['launch', 'fall', 'held', 'dormant'].includes(o.state) && !o.rival?.friend && Math.abs(o.p.y - P.p.y) < 1 && hdist(o.p, P.p) < r + T.enemy[o.spawn.kind].r); }
  /** The many may die of it. One worth a fight of his own is only thrown. */
  private cost(o: Enemy, h: Thrown) { return { dmg: o.common ? h.dmg : Math.max(0, Math.min(h.dmg, o.hp - 1)), poise: 60, push: h.push * (o.spawn.kind === 'brute' ? 0.55 : 1) }; }
  private flail(w: Thrown & { turns: readonly (readonly [number, number])[] }, e: Enemy, from: number, to: number) {
    const k = w.turns, P = this.s.player, end = k[k.length - 1][0]; if (to < k[0][0] || from >= end) return; const at = (t: number) => { let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++; return k[i][1] + (k[i + 1][1] - k[i][1]) * clamp((t - k[i][0]) / (k[i + 1][0] - k[i][0]), 0, 1); }, a = at(from), by = at(to) - a; if (by <= 0) return;
    for (const o of this.about(w.r, e)) { const yaw = yawOf(o.p.x - P.p.x, o.p.z - P.p.z), rel = ((((yaw - P.yaw) * 180 / Math.PI - a) % 360) + 360) % 360; if (rel > by) continue; const r = fwd(yaw), f = { x: r.z * 0.6 + r.x * 0.8, z: -r.x * 0.6 + r.z * 0.8 }; this.toss(o, { ...this.cost(o, w), force: 2.4 }, f, w.up * (o.spawn.kind === 'brute' ? 0.55 : 1)); this.s.hitstop = Math.max(this.s.hitstop, 1); }
  }
  /** One tick of a finisher. Nobody may touch either of the two. */
  finishing() {
    const s = this.s, P = s.player, X = P.fin!, F = FINISH[X.id], e = s.enemies.find(o => o.id === X.foe)!; P.t += DT * (X.rate - 1); const u = clamp(P.t / (0.14 * X.rate), 0, 1); // On a moving deck both ends of the step go with it.
    for (const k of ['x', 'y', 'z'] as const) { const d = P.p[k] - X.at[k]; X.from[k] += d; X.to[k] += d; } P.p.x = X.from.x + (X.to.x - X.from.x) * u; P.p.z = X.from.z + (X.to.z - X.from.z) * u; P.p.y = X.from.y + (X.to.y - X.from.y) * u; 
    // A long one takes him along: whoever watches him, and the lens that waits for him, see him walk there and not leap at the end.
    if (X.far === undefined) X.far = this.far(X.id, X.to); if (X.far) { const w = clamp((P.t - 0.14) / (F.dur - 0.14), 0, 1), k = w * w * (3 - 2 * w), at = this.trod(X.id, P.t); P.p.x += at ? at.x : X.far.x * k; P.p.y += X.far.y * k; P.p.z += at ? at.z : X.far.z * k; } X.at = { ...P.p };
    for (const q of X.slid ?? []) { const o = s.enemies.find(k => k.id === q.id); if (o && u < 1) { o.p.x = q.from.x + (q.to.x - q.from.x) * u; o.p.z = q.from.z + (q.to.z - q.from.z) * u; } else if (o) { o.p.x = q.to.x; o.p.z = q.to.z; } }
    if (u >= 1) X.slid = undefined; const L = executionOf(X.id), two = L?.second && X.also && P.t >= L.second.dies ? this.foe(X.also) : undefined; if (two) { X.also = null; const f = fwd(P.yaw); two.lost = [...L!.beats.find(b => b.at === L!.second!.dies)?.lost2 ?? []]; two.blow = { x: f.x, z: f.z, force: 1, way: 'left' }; this.slay(two, 'finish', two.hp, 'broken'); }
    if (L?.swing) this.flail(L.swing, e, P.t - DT * X.rate, P.t);
    const next = F.stops[X.stop]; if (next && P.t >= next.at) { X.stop++; if (X.rate > 1 && e.common) P.still = Math.ceil(next.ticks * 0.4); /* the two of them hold; in a crowd these come every second, and the whole world must not stop for each */ else s.hitstop = X.rate > 1 ? Math.ceil(next.ticks * 0.4) : next.ticks; const Q = quickOf(X.id), o = X.also && !X.killed && !L ? this.foe(X.also) : undefined; if (o && hdist(o.p, P.p) < T.quick.also + 1.6) { const f = fwd(yawOf(o.p.x - P.p.x, o.p.z - P.p.z)); o.lost = X.id === 'skewer' ? [] : X.id === 'whirl' ? ['head'] : this.sever('left', 'front', true); o.blow = { x: f.x, z: f.z, force: Q ? Q.force : 2.6, way: X.id === 'skewer' ? 'thrust' : 'left' }; this.pain(o, 'down', 'front', 'left'); X.also = null; this.slay(o, 'finish', o.hp, 'down', f, 2.6); } s.emit({ t: 'hit', p: { ...e.p }, target: e.id, heavy: true, move: 'finish', dmg: 0, react: 'broken' }); }
    if (!X.killed && P.t >= F.kill) {
      X.killed = true; if (L && (L.first?.includes(typeOfFoe(e)) || L.when?.includes('unaware'))) s.known.slay(typeOfFoe(e)); if (L?.ring) s.horde.clear(P.p, P.p, L.ring.r); /* What men stood behind goes the same way. */ if (L?.ring) for (const o of this.about(L.ring.r, e)) this.toss(o, { ...this.cost(o, L.ring), force: 1.6 }, fwd(yawOf(o.p.x - P.p.x, o.p.z - P.p.z)), L.ring.up * (o.spawn.kind === 'brute' ? 0.55 : 1)); const f = fwd(P.yaw), dmg = e.hp, Q = quickOf(X.id); if (L) e.lost = [...L.beats.find(b => b.at === L.kill)?.lost ?? []]; else if (Q) e.lost = [...Q.lost]; else if (e.common || e.spawn.kind === 'umbra' && s.rand() < 0.5) e.lost = X.id === 'front1' || X.id === 'wall' ? ['head'] : X.id === 'front2' ? s.rand() < 0.5 ? ['half'] : ['armR', 'head'] : X.id === 'ground' ? ['head'] : []; e.blow = { x: f.x, z: f.z, force: X.id === 'ledge' ? 4.5 : Q ? Q.force : 1, way: X.id === 'back' ? 'thrust' : Q ? Q.way : 'left' }; if (e.common) this.awe(e.p, 4, e.id); this.slay(e, 'finish', dmg, 'broken', L ? undefined /* where a long one lays him, he lies */ : f, X.id === 'ledge' ? 4.5 : Q ? Math.max(0.3, Q.force * 0.7) : 0.3); if (X.id === 'ledge') e.hurled = 2;
      P.hp = Math.min(T.hp, P.hp + T.finish.heal); if (s.level.ire && P.wrath <= 0) P.ire += (T.ire.parry - P.ire) * 0.7;
    }
    if (P.t >= F.dur) { this.leave(); s.set('ground'); this.token = Math.max(this.token, X.rate > 1 || quickOf(X.id) ? 0.1 : T.finish.rest); }
  }

  // --- the foes --------------------------------------------------------------
  /** Where a melee fighter waits: those who press stand close in front, the rest in a wider ring. */
  private hold(e: Enemy) { if (e.common && e.spawn.kind !== 'archer') return this.s.horde.hold(e); if (e.rival) return formOf(e.rival.r).keep; const k = e.spawn.kind; return (k in FOES ? FOES[k as FoeId].keep : k === 'hound' ? T.hound.hold : k === 'brute' ? 3.6 : e.common ? T.common.ring : 3.2) + (e.common ? e.rank > 5 ? T.ring.back : e.rank > 2 ? 0.7 : 0 : e.rank > 1 ? T.ring.back : 0) - (e.eager ? 1.1 + clamp((-this.token - 1.5) * 0.6, 0, 1.4) /* it wants to strike and cannot from there: it walks in */ : 0) + Math.max(-0.6, this.heart(e) * 1.6) * clamp(1 + (this.token + 3) / 4, 0, 1) /* no fear lasts: if nobody has dared to strike for a few seconds, they come on in spite of it */; }
  /** What he holds in his hand: 1 it shrinks from it, -1 it is drawn to it. */
  private heart(e: Enemy) { const m = this.s.player.hand ? this.s.rites.minds(e) : null; return m === 'fears' ? 1 : m === 'wants' ? -1 : 0; }
  /** Blows this foe could begin from here. The one it used last comes up less. */
  private pick(e: Enemy, d: number): string | null {
    const M = movesOf(e), P = this.s.player, r0 = T.enemy[e.spawn.kind].r, q = fwd(e.yaw), clear = [-r0, r0].every(o => this.s.world.ray({ x: e.p.x + q.z * o, y: e.p.y + T.step + 0.05, z: e.p.z - q.x * o }, { x: P.p.x + q.z * o, y: P.p.y + T.step + 0.05, z: P.p.z - q.x * o }) >= 1), ids = Object.keys(M).filter(k => M[k].weight > 0 && d >= M[k].near && d <= M[k].far && (clear || M[k].near < 3 && d < 3)), w = (k: string) => M[k].weight * (k === e.lastMove ? 0.3 : 1) * (M[k].tell === 'red' && this.s.ease < 1 ? 0.5 : 1); let r = this.s.rand() * ids.reduce((n, k) => n + w(k), 0);
    for (const k of ids) { r -= w(k); if (r <= 0) return k; } return ids[ids.length - 1] ?? null;
  }
  private near(e: Enemy, of: readonly string[]) { const d = hdist(e.p, this.s.player.p), M = movesOf(e); if (e.rival) of = [...of.filter(k => M[k]), 'therefore']; return of.filter(k => d <= M[k].far)[this.s.rand() < 0.5 ? 0 : 1] ?? of[0]; }
  start(e: Enemy, id: string) {
    const s = this.s, R = T.rhythm, m = movesOf(e)[id]; e.act = { id, t: 0, n: 0 }; e.lastMove = id; e.eager = false; e.struck = false; e.trod = []; e.state = 'windup'; e.t = m.hits[0]?.from ?? m.casts?.[0]?.at ?? T.archer.loose; e.last = s.time; e.guard = T.guard.hits; e.landed = false; e.taken = 0; s.emit({ t: 'windup', p: { ...e.p }, by: e.id, move: id, tell: m.tell });
    if (e.spawn.kind === 'archer') return; if (e.common) { this.token = (T.common.lull + s.rand() * T.common.vary) * (s.ease < 1 ? 1 / s.ease : 1); return; }
    if (this.phrase > 0) this.phrase--; else { const n = this.live().filter(o => o.state !== 'idle' && o.spawn.kind !== 'archer').length; if (s.rand() < (n > 2 ? R.pairOf3 : n > 1 ? R.pairOf2 : 0)) this.phrase = 1; }
    const lands = m.hits[m.hits.length - 1]?.to ?? m.casts?.[m.casts.length - 1]?.at ?? 0.8; this.token = this.phrase > 0 ? R.beat : (lands + R.lull + s.rand() * R.vary) * (s.player.wrath > 0 ? R.wrath : 1);
  }
  /** Gives the turn to one fighter: the one that has waited longest among those the player can see. No more than two press at once, and no two blows land together. */
  /** Who strikes next, and in how many seconds. Known only just before it begins. */
  omen: { id: string; in: number } | null = null;
  private direct() {
    const s = this.s, P = s.player, R = T.rhythm, melee = s.enemies.filter(e => e.spawn.kind !== 'archer' && LIVE(e) && e.state !== 'idle' && !flying(e));
    // Ranks: who is in front stays in front, unless someone has come clearly nearer.
    const key = (e: Enemy) => hdist(e.p, P.p) + Math.abs(angDiff(yawOf(e.p.x - P.p.x, e.p.z - P.p.z), s.gaze)) * 0.8 - (e.rank < 2 ? 1.5 : 0) + (helpless(e) ? 6 : 0) + (e.act ? -9 : 0); melee.map(e => [key(e), e] as const).sort((a, b) => a[0] - b[0]).forEach(([, e], i) => { e.rank = i; });
    // Places are handed out by the side each already stands on, so that nobody has to cross in front of anybody.
    const here = (e: Enemy) => angDiff(yawOf(e.p.x - P.p.x, e.p.z - P.p.z), s.gaze), near = melee.filter(e => e.rank < 2).sort((a, b) => here(a) - here(b)), far = melee.filter(e => e.rank > 1).sort((a, b) => here(a) - here(b)), half = Math.ceil(far.length / 2), gap = Math.min(0.5, 1.7 / Math.max(1, half));
    if (near.length > 1) { near[0].place = -0.55; near[1].place = 0.55; } else if (near[0]) near[0].place = clamp(here(near[0]), -0.5, 0.5);
    far.forEach((e, i) => { e.place = i < half ? -1.4 - (half - 1 - i) * gap : 1.4 + (i - half) * gap; }); if (far.length === 1 && here(far[0]) > 0) far[0].place = 1.55;
    this.omen = null; if (P.state === 'finish' || P.state === 'dead') return; if (this.token > R.omen) return; if (this.token < -1) this.phrase = 0;
    const busy = melee.filter(e => e.act && impact(e) < Infinity); const mob = melee.filter(e => e.common && hdist(e.p, P.p) < 9).length, C = T.common, room = mob ? Math.min(s.rivals.here ? 2 : 9, C.press[Math.min(C.press.length - 1, mob)]) : 1; if (busy.length > (mob ? room - 1 : this.phrase > 0 ? 1 : 0)) return;
    let best: Enemy | null = null, bs = Infinity;
    for (const e of melee) {
      const d = hdist(e.p, P.p); if (UNARMED.includes(e.spawn.breed) || s.breeds.purses.drawn(e) || s.breeds.rolls.minds(e) || e.spawn.breed === 'harpy' /* she has no arms: on the ground she only waits for her wings */ || e.state !== 'chase' && e.state !== 'circle' || !s.rites.able(e) || s.horde.flees(e) || s.rivals.blind(e) || Math.abs(e.p.y - P.p.y) >= 1.5 || d > this.hold(e) + (e.spawn.kind === 'brute' ? 7 : 1.6)) continue;
      if (Math.abs(angDiff(yawOf(e.p.x - P.p.x, e.p.z - P.p.z), s.gaze)) > R.view && this.token > -R.behind) continue;
      const k = d * 0.3 - Math.min(8, s.time - e.last) + (e.rank > 1 ? 4 : 0) - (mob && !e.common ? R.great : 0) + this.heart(e) * 3 - (e.rival ? RIVAL.first : 0); if (k < bs) { bs = k; best = e; }
    }
    if (!best) return; if (this.token > 0) { this.omen = { id: best.id, in: this.token }; return; } const id = this.pick(best, hdist(best.p, P.p)); if (!id) { best.eager = true; return; }
    const lands = movesOf(best)[id].hits.map(h => h.from); if (busy.some(o => { const m = actOf(o)!; return m.hits.slice(o.act!.n).some(h => lands.some(l => Math.abs(h.from - o.act!.t - l) < (best!.common ? C.apart : R.apart))); })) return;
    this.start(best, id);
  }
  private floor(e: Enemy) { return this.s.world.ground(e.p.x, e.p.z, e.p.y + T.step, 0.12)?.y ?? -Infinity; }
  /** Moves a foe sideways. Feet hold at an edge unless it has been hurled; `foot`: how far short of it they stop. 'wall': stopped by stone. */
  nudge(e: Enemy, x: number, z: number, over = false, foot = 0): 'ok' | 'wall' | 'edge' {
    const s = this.s, n = { ...e.p, x: e.p.x + x, z: e.p.z + z }, r = T.enemy[e.spawn.kind].r, wx = n.x, wz = n.z; s.world.push(n, r, 1.8, T.step); const hit = Math.hypot(n.x - wx, n.z - wz) > Math.hypot(x, z) * 0.6;
    const g = s.world.ground(n.x, n.z, n.y + T.step + 0.02, 0.01), air = e.state === 'launch' || e.state === 'fall' || e.state === 'dead' && e.hurled === 2;
    const low = e.p.y - (e.state === 'chase' ? T.stepDown : 0.6), l = Math.hypot(x, z), toe = (c: number, q: number) => (s.world.ground(n.x + (x * c - z * q) / l * foot, n.z + (z * c + x * q) / l * foot, n.y + T.step + 0.02, 0.01)?.y ?? -Infinity) > low, sure = over || air || !foot || l < 1e-6 || toe(1, 0) && toe(0.64, 0.77) && toe(0.64, -0.77) /* a brink is not always straight ahead */;
    if (g && g.y > low && sure) { e.p.x = n.x; e.p.z = n.z; if (!air) e.p.y = Math.max(g.y, e.p.y - 0.14); return hit ? 'wall' : 'ok'; }
    if (over || air) { e.p.x = n.x; e.p.z = n.z; return 'ok'; } return 'edge';
  }
  /** Knocked back: into the dark, against stone, or into its friends. */
  private flung(e: Enemy) {
    const s0 = this.s, sp = Math.hypot(e.push.x, e.push.z); if (!sp) return;
    const was = this.nudge(e, e.push.x * DT, e.push.z * DT, e.hurled > 0, T.foot), hard = sp > T.slam.speed && e.state !== 'dead';
    if (was === 'wall') s0.horde.shove(e.p, e.push, sp); if (was === 'wall' && hard) { e.push.x = e.push.z = 0; this.bash(e, e.common ? 99 : T.slam.dmg, T.slam.poise, sp); return; }
    if (s0.horde.spit(e, sp)) return; if (s0.horde.crash(e, sp) && e.common && e.state !== 'dead') { this.bash(e, 99, T.slam.poise, sp, { x: e.push.x / sp, z: e.push.z / sp }); return; }
    if (e.common && !e.thrown && (e.state === 'dead' || e.state === 'launch' || e.state === 'down')) s0.horde.bowl(e, sp);
    if (e.thrown) { // A body thrown through a crowd takes the crowd with it.
      for (const o of this.live()) if (o !== e && o.state !== 'held' && !e.trod.includes(o.id) && Math.abs(o.p.y - e.p.y) < 1.8 && hdist(o.p, e.p) < T.enemy[o.spawn.kind].r + 0.75) { e.trod.push(o.id); const f = { x: e.push.x / sp, z: e.push.z / sp }; o.pain = null; if (o.common) { o.blow = { x: f.x, z: f.z, force: 4, way: 'thrust' }; s0.emit({ t: 'slam', p: { ...o.p }, target: o.id, on: 'foe', speed: sp }); this.smite(o, { dmg: e.trod.length < 3 ? T.shield.dmg : 14, poise: 50, react: 'down', push: 3.5 }, f); } else { this.bash(o, T.shield.dmg, T.slam.poise, sp, f); e.push.x *= 0.2; e.push.z *= 0.2; } }
    } else if (hard) for (const o of this.live()) if (o !== e && o.state !== 'held' && o.state !== 'idle' && !helpless(o) && Math.abs(o.p.y - e.p.y) < 1.2 && hdist(o.p, e.p) < T.enemy[o.spawn.kind].r + 0.55) { const f = { x: e.push.x / sp, z: e.push.z / sp }; this.bash(o, T.slam.dmg * 0.6, T.slam.poise * 0.7, sp, f); e.push.x *= 0.4; e.push.z *= 0.4; break; }
    const k = 1 - T.push.fade * DT; e.push.x *= k; e.push.z *= k; if (Math.hypot(e.push.x, e.push.z) < 0.1) { e.push.x = e.push.z = 0; if (e.hurled === 1) e.hurled = 0; }
    if (e.hurled && !(e.state === 'dead' && e.hurled === 2) /* he falls already: begun afresh every tick, he sank like a feather */ && e.state !== 'launch' && e.state !== 'fall' && this.floor(e) < e.p.y - 0.7) { if (e.state === 'dead') e.hurled = 2; else { e.state = 'fall'; e.act = null; } e.vy = 0; e.from = e.p.y; }
  }
  /** Struck by stone or by a body. */
  private bash(o: Enemy, dmg: number, poise: number, speed: number, f?: { x: number; z: number }) {
    if (this.s.breeds.mad.burst(o)) return; const s = this.s; dmg = Math.min(o.hp, dmg * (o.spawn.kind === 'brute' ? T.brute.hide : 1)); o.hp -= dmg; o.poise -= poise; o.calm = 0; this.pain(o, 'stagger', 'back', 'thrust'); s.emit({ t: 'slam', p: { ...o.p }, target: o.id, on: f ? 'foe' : 'wall', speed });
    if (o.hp <= 0) { /* Stone, at that speed, takes something off. */ if (o.common) { o.lost = this.tear(); if (!f) f = fwd(yawOf(-o.push.x, -o.push.z) + 0.01); } this.slay(o, 'slam', dmg, 'stagger', f); return; } s.emit({ t: 'hit', p: { ...o.p }, target: o.id, heavy: true, move: 'slam', dmg, react: o.poise <= 0 ? 'broken' : 'stagger' });
    if (o.poise <= 0) this.shatter(o); else if (o.spawn.kind !== 'brute' && !helpless(o)) { this.cease(o); o.state = 'stagger'; o.t = T.reel.stagger; } if (f && o.spawn.kind !== 'brute') this.drive(o, f, 0.8);
  }
  /** Driven into the ground from above. The ground answers, and whoever stands about is thrown. */
  private crater(e: Enemy) {
    const s = this.s, C = T.crash; e.crash = false; s.emit({ t: 'slam', p: { ...e.p }, target: e.id, on: 'floor', speed: T.sky.down }); s.hitstop = Math.max(s.hitstop, 5);
    for (const o of this.live()) {
      const d = hdist(o.p, e.p); if (o === e || o.state === 'held' || o.state === 'idle' || o.state === 'launch' || d > C.r || Math.abs(o.p.y - e.p.y) > 1.5) continue; const f = d > 0.1 ? { x: (o.p.x - e.p.x) / d, z: (o.p.z - e.p.z) / d } : fwd(o.yaw), k = 1 - d / C.r * 0.45;
      if (o.common) { this.toss(o, { dmg: Math.min(C.many, o.hp - 1), poise: C.poise, push: C.push * k }, f, C.up * k); o.lifted = 1; } else this.smite(o, { dmg: C.great, poise: C.poise * 0.5, react: 'stagger', push: 1.6 }, f);
    }
    const dmg = Math.min(e.hp, e.common ? 999 : C.dmg); e.hp -= dmg; if (e.hp <= 0) { const f = fwd(s.player.yaw); e.lost = e.common ? this.sever('down', 'front', true) : []; e.blow = { x: f.x, z: f.z, force: 0.6, way: 'down' }; this.slay(e, 'smash', dmg, 'down', f, 0.6); }
  }
  private aloft(e: Enemy) {
    this.s.breeds.lift(e); if (flying(e)) return;
    const s = this.s; if (e.float > 0) e.float -= DT; e.vy -= (e.float > 0 ? T.sky.g : T.lift.g) * DT; e.p.y += e.vy * DT; const g = s.world.ground(e.p.x, e.p.z, e.p.y - e.vy * DT + 0.1, 0.05);
    if (e.state !== 'dead' && (e.p.y < s.level.killY || e.from - e.p.y > T.slam.abyss && e.state === 'fall')) { this.slay(e, 'ledge', e.hp, 'down'); e.hurled = 2; return; }
    if (!g || e.p.y > g.y || e.vy > 0) return; const speed = -e.vy; const fell = e.state === 'fall' ? e.from - g.y : 0; e.p.y = g.y; e.vy = 0; if (e.state === 'dead') { if (Math.hypot(e.push.x, e.push.z) < 1) e.hurled = 0; return; } e.lifted = 0; e.float = 0; e.state = 'down'; e.t = T.down; if (e.crash) { this.crater(e); return; } if (e.thrown) { e.trod = []; s.emit({ t: 'slam', p: { ...e.p }, target: e.id, on: 'floor', speed: 12 }); this.slay(e, 'slam', e.hp, 'down', fwd(yawOf(e.push.x, e.push.z)), 1); return; }
    const dmg = e.common && e.hp <= T.common.weak ? e.hp : Math.min(e.hp, Math.max(0, fell - 1) * T.slam.fall); e.hp -= dmg; s.emit({ t: 'slam', p: { ...e.p }, target: e.id, on: 'floor', speed }); if (e.hp <= 0) this.slay(e, 'ledge', dmg, 'down');
  }
  /** One tick for every foe. */
  foes() {
    const s = this.s, P = s.player; if (P.state === 'finish') this.ended = s.time; s.horde.tick(); this.direct(); s.breeds.direct();
    for (const e of s.enemies) {
      if (e.pain) e.pain.t += DT; if (e.still > 0) { e.still--; continue; }
      // Special movement belongs to breeds and winged enemies. Leave ordinary foes on the common path.
      if ((e.spawn.breed || e.wing) && s.breeds.tick(e)) continue;
      if (e.state === 'dead') { e.t += DT; this.flung(e); if (e.hurled === 2 && e.t < 4) this.aloft(e); continue; } if (e.state === 'dormant' || e.state === 'held') continue; if (e.rival?.friend) { s.rivals.friend(e); continue; }
      const K = T.enemy[e.spawn.kind], d = hdist(e.p, P.p), to = yawOf(P.p.x - e.p.x, P.p.z - e.p.z); e.calm += DT; if (e.calm > T.poise.rest && e.state !== 'broken') { const most = e.rival?.stance ?? K.poise; e.poise = Math.min(most, e.poise + T.poise.back * most * DT); }
      if (e.state !== 'launch' && e.state !== 'fall') { const g = this.floor(e), over = e.p.y - g; if (over > 0.01 && over < T.stepDown) e.p.y = Math.max(g, e.p.y - 0.14); else if (over > T.stepDown && e.state !== 'idle' && e.state !== 'vault') { this.cease(e); e.act = null; e.state = 'fall'; e.vy = 0; e.from = e.p.y; } /* nothing under it any more */ }
      this.flung(e); if ((e.state as string) === 'dead') continue; const run = s.matter.current(e.p); if (run && e.state !== 'launch') this.nudge(e, run.x * Math.min(0.6, run.deep) * DT, run.z * Math.min(0.6, run.deep) * DT); e.speed = 0; const pace = s.rites.pace(e), walk = (yaw: number, sp: number) => { sp *= pace; const f = fwd(yaw), r = this.nudge(e, f.x * sp * DT, f.z * sp * DT, false, e.state === 'circle' ? T.foot : 0 /* going round him, he keeps his toes on the stone */); if (r !== 'edge') e.speed = sp; return r; };
      // Thrown down from its post with no way back up: the dark takes it, so that nobody has to go and look for the last one.
      const below = (e.state === 'chase' || e.state === 'circle') && e.spawn.kind !== 'archer' && P.p.y - e.p.y > T.slam.below; // it walks about under him and cannot come up
      if ((e.state === 'idle' || below) && e.calm > T.slam.lost && e.spawn.p.y - e.p.y > T.slam.below && e.hp < K.hp) { this.slay(e, 'ledge', e.hp, 'down'); continue; }
      if (e.state === 'idle') { s.idle(e, d, to, walk); continue; }
      if (s.arsenal.held(e.id) && e.state !== 'launch' && e.state !== 'fall' && e.state !== 'broken' && e.state !== 'down') { this.cease(e); if (e.state !== 'stagger' || e.t < 0.25) { e.state = 'stagger'; e.t = 0.25; } continue; } // ice has it
      if (e.act) { this.act(e, d, to, walk); continue; } e.t -= DT;
      switch (e.state) {
        case 'launch': case 'fall': this.aloft(e); break;
        case 'vault': this.vaulting(e); break;
        case 'chase': case 'circle': if (this.ledge(e, d, to)) break; { const way = e.skirt; if (this.walled(e, d)) this.s.approach(e, d, to, K.speed, walk); else { this.stalk(e, d, to, K.speed, walk); this.stranded(e, d, to); } if (way && e.skirt === -way) this.penned(e, d, to); } break;
        case 'down': if (e.t <= 0) { e.state = 'recover'; e.t = T.rise; e.landed = true; e.pain = null; } break;
        case 'kneel': case 'broken': if (e.t <= 0) { e.poise = (e.rival?.stance ?? K.poise) * 0.6; this.regroup(e); } break;
        default: if (e.t <= 0) this.regroup(e);
      }
    }
  }
  private regroup(e: Enemy) { e.state = 'chase'; e.taken = 0; e.lifted = 0; e.landed = false; e.guard = T.guard.hits; }
  /** He stands on a ledge over it, or has dropped off one: it goes after him, once it has looked. */
  private ledge(e: Enemy, d: number, to: number): boolean {
    /* what is too high for a step stops them as surely as a wall: among the many they go up on that too */ const s = this.s, P = s.player, V = T.vault, high = e.spawn.breed === 'entombed' ? BREED.entombed.wall : V.up, low = s.horde.on ? T.step + 0.1 : 0.9; if (!V.kinds.includes(e.spawn.kind) && !(s.horde.on && e.spawn.kind === 'brute') || Math.abs(P.p.y - e.p.y) < low || d > 16) { e.eye = 0; return false; }
    // Where he stands, or is about to: a hop does not save him.
    const at = s.world.ground(P.p.x, P.p.z, P.p.y + 0.1, 0.1), dy = (at?.y ?? Infinity) - e.p.y; if (!at || P.p.y - at.y > 1.6 || Math.abs(dy) < (low < 0.9 ? low : 1) || dy > high || dy < -(e.wing ? V.storm : V.down)) { e.eye = 0; return false; }
    const f = fwd(to), r = T.enemy[e.spawn.kind].r; let q: V3 | null = null;
    for (let l = 0.8; l <= V.reach && !q; l += 0.35) {
      // Well onto it, not on the lip.
      const x = e.p.x + f.x * l, z = e.p.z + f.z * l, y = Math.max(at.y, e.p.y) + 0.5, g = s.world.ground(x, z, y, 0.05), lip = s.world.ground(x - f.x * 0.3, z - f.z * 0.3, y, 0.05); if (!g || !lip || Math.abs(g.y - at.y) > 0.9 || Math.abs(lip.y - g.y) > 0.3) continue;
      const n = { x, y: g.y, z }; s.world.push(n, r, 1.8, T.step); if (Math.hypot(n.x - x, n.z - z) < 0.05) q = n;
    }
    if (!q) { e.eye = 0; return false; } e.eye += DT; if (e.eye < V.wait) return false;
    // Room over its head to go up, and nobody else in the air beside it.
    const top = Math.max(q.y, e.p.y), roof = s.world.ground(e.p.x, e.p.z, top + 1.8, r * 0.5); if (roof && roof.y > e.p.y + T.step || this.live().some(o => o.state === 'vault' && hdist(o.p, e.p) < 2)) return false;
    e.eye = 0; e.state = 'vault'; e.t = V.secs; e.vault = { from: { ...e.p }, to: q }; e.yaw = to; e.push.x = e.push.z = 0; return true;
  }
  /** In its place but with a wall between them: standing there helps neither. It comes round. */
  private walled(e: Enemy, d: number) {
    const s = this.s, P = s.player; if (e.spawn.kind === 'archer' || d > this.hold(e) + 0.15 || Math.abs(e.p.y - P.p.y) > 1.5) return false; if (e.skirt) return true; if ((s.tick + e.id.length * 3 + e.id.charCodeAt(e.id.length - 1)) % 10) return false;
    if (s.world.ray({ x: e.p.x, y: e.p.y + 1.1, z: e.p.z }, { x: P.p.x, y: P.p.y + 1.1, z: P.p.z }) < 1) e.skirt = e.side || 1; return !!e.skirt;
  }
  /** It walks to and fro along an edge, with nothing to tread on between itself and him. */
  private brim(e: Enemy, to: number) { const f = fwd(to); return [0.8, 1.4, 2].some(l => { const g = this.s.world.ground(e.p.x + f.x * l, e.p.z + f.z * l, e.p.y + 0.5, 0.05); return !g || g.y < e.p.y - T.vault.down; }); }
  /** The ground between them is gone. It leaps the gap; if nothing is near enough to leap to, it goes into the dark. */
  private stranded(e: Enemy, d: number, to: number) {
    /* Close by and yet a floor above him, on some block with no way off it, he is as much cut off. */ const near = d < 5; if (e.spawn.kind === 'archer' || e.spawn.kind === 'brute' || e.common && this.s.level.horde || e.state !== 'chase' || near && (e.p.y - this.s.player.p.y < 1 || this.s.player.state !== 'ground' && this.s.player.state !== 'attack') || e.act || !near && e.speed > 0.2 && !this.brim(e, to)) { if (!e.skirt) e.marooned = Math.max(0, e.marooned - DT * 2); return; }
    const V = T.vault; e.marooned += DT; if (e.speed > 0.2) e.marooned = Math.min(e.marooned, V.maroon * 2); if (e.marooned < V.maroon) return;
    if (this.over(e, d, to, near)) return; if (!near && e.marooned > V.maroon * 2.5) this.slay(e, 'ledge', e.hp, 'down');
  }
  /** Thrown down where there is no way out on foot, behind a tomb or among fallen stones: it has turned back from both ends, and again, and goes over. */
  private penned(e: Enemy, d: number, to: number) { if (e.spawn.kind !== 'brute' && (e.marooned += 0.5) > T.vault.maroon) this.over(e, d, to); }
  /** Leaps to the best ground within reach on the way to him. */
  private over(e: Enemy, d: number, to: number, /** Close by, and a floor below. */ near = false): boolean {
    const s = this.s, V = T.vault, r = T.enemy[e.spawn.kind].r;
    // To where he stands, if a leap goes so far; into the hollow between only when there is nothing else.
    let best = Infinity, on: V3 | null = null, way = 0, secs = 0;
    for (const turned of near ? [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3] : [0, 0.4, -0.4, 0.8, -0.8]) { const f = fwd(to + turned); for (let l = 2; l <= Math.min(near ? 4 : Math.max(2, d - 1), V.gap); l += 0.5) {
      const x = e.p.x + f.x * l, z = e.p.z + f.z * l, g = s.world.ground(x, z, e.p.y + V.up, 0.3); if (!g || g.y < e.p.y - V.down || g.y < s.level.killY + 2) continue; const score = Math.max(0, Math.abs(g.y - s.player.p.y) - 1.2) * 10 + l * 0.2 + Math.abs(turned); if (score >= best) continue;
      const n = { x, y: g.y, z }; s.world.push(n, r, 1.8, T.step); if (Math.hypot(n.x - x, n.z - z) > 0.05) continue;
      if (s.world.ray({ x: e.p.x, y: Math.max(e.p.y, g.y) + 1.4, z: e.p.z }, { x, y: Math.max(e.p.y, g.y) + 1.4, z }) < 1) break; best = score; on = n; way = to + turned; secs = V.secs + l * 0.06;
    } }
    if (on) { e.marooned = 0; e.state = 'vault'; e.t = secs; e.vault = { from: { ...e.p }, to: on, secs }; e.yaw = way; } return !!on;
  }
  /** Up and then over, or out and then down. */
  private vaulting(e: Enemy) {
    const v = e.vault; if (!v) { this.regroup(e); return; } if (v.arc) { if (this.s.horde.flying(e)) this.regroup(e); return; } const u = clamp(1 - e.t / (v.secs ?? T.vault.secs), 0, 1), up = v.to.y > v.from.y, h = v.secs ? u : up ? clamp((u - 0.35) / 0.65, 0, 1) : clamp(u / 0.6, 0, 1), y = up ? 1 - (1 - clamp(u / 0.7, 0, 1)) ** 2 : clamp((u - 0.25) / 0.75, 0, 1) ** 2;
    e.p.x = v.from.x + (v.to.x - v.from.x) * h; e.p.z = v.from.z + (v.to.z - v.from.z) * h; e.p.y = v.from.y + (v.to.y - v.from.y) * y + (v.secs ? 1.1 : up ? 0.12 : 0) * Math.sin(Math.PI * u);
    if (e.t <= 0) { e.p.y = v.to.y; e.vault = null; this.regroup(e); }
  }
  /** Waiting for its turn: close in, then keep its place around the player. */
  /** Each keeps time of his own. */ private pulse(e: Enemy) { let h = 0; for (let i = 0; i < e.id.length; i++) h = (h * 31 + e.id.charCodeAt(i)) % 628; return h / 100; }
  private stalk(e: Enemy, d: number, to: number, sp: number, walk: (yaw: number, sp: number) => string) {
    const s = this.s, P = s.player; e.yaw = turn(e.yaw, to, 6.5 * DT); if (e.rival && s.rivals.stray(e, d, to, walk)) return; if (e.spawn.kind === 'archer') { s.aim(e, d, to, walk); return; } if (e.common && (d <= 32 || s.level.horde) || s.horde.yields(e)) { s.horde.stalk(e, d, to, sp, walk); return; }
    // A great swing is seen coming. A ready umbra steps out of it now and then; one that is open cannot.
    const A = P.act; if (e.spawn.kind === 'umbra' && A?.id === 'heavy' && A.foe === e.id && A.gather <= 0 && A.t >= T.shy.at && A.t < T.shy.at + DT && s.ease > T.pity.guard && s.rand() < T.shy.odds) { A.foe = null; this.drive(e, fwd(to + Math.PI), T.shy.back); return; }
    if (!s.sieged(e) && !s.horde.leads(e) && !e.wing /* storm-born: a floor between them is nothing */ && (d > 32 || P.p.y - e.p.y > 7)) { e.state = 'idle'; e.seen = 0; return; } const hound = e.spawn.kind === 'hound', beat = this.pulse(e), /* while the wrath of God comes down they stop and stare */ calm = s.rites.dooms.busy ? 0 : 1, hold = this.hold(e) + (e.eager ? 0 : calm * T.ring.breathe * Math.sin(s.time * 0.83 + beat * 2));
    // A drop between them: no ring to keep. It comes to the edge nearest him, and over it when it can.
    if (e.state === 'circle' && d > hold + 2) e.state = 'chase'; /* he has gone off, and it is no longer in its place about him: a man it cannot follow counts as out of reach again */
    if (P.state !== 'air' && Math.abs(P.p.y - e.p.y) > 1.5) { if (d > 0.6) s.approach(e, d, to, sp, walk); }
    else if (d > hold + 0.15) s.approach(e, d, to, d > hold + 1 ? sp : Math.min(sp, 2.6), walk);
    else {
      e.state = 'circle'; const here = angDiff(yawOf(e.p.x - P.p.x, e.p.z - P.p.z), s.gaze), alone = this.live().length < 2, off = alone ? 0 : angDiff(e.place + calm * T.ring.sway * Math.sin(s.time * 0.61 + beat), here), tight = d < hold - 0.7, stray = Math.abs(here) > T.ring.seen;
      if (alone && s.rand() < DT * 0.35) e.side = -e.side;
      // Nobody stands and waits: each walks after a place that is never still, along the arc, and in and out.
      const arc = alone ? T.ring.lone * e.side : off * d, back = tight ? hold - d : 0, far = Math.hypot(arc, back), cap = hound || stray /* out from behind him, where the lens is */ ? T.ring.swift : tight ? 2.8 : Math.abs(off) > 0.5 ? 3 : 1.8;
      if (far > 0.12) walk(to + (arc > 0 && !alone || alone && arc < 0 ? -1 : 1) * Math.atan2(Math.abs(arc), -back), Math.min(cap, far * 1.5));
    }
    for (const o of this.live()) if (o !== e) { const q = hdist(o.p, e.p); if (q < 1.4 && q > 0.01) this.nudge(e, (e.p.x - o.p.x) / q * 2.4 * DT, (e.p.z - o.p.z) / q * 2.4 * DT); }
  }
  /** The last moment he was still ending somebody. */ private ended = -9;
  /** A blow in progress. State and `t` follow it: windup counts down to each hit, strike to the end of the danger, recover to the end. */
  private act(e: Enemy, d: number, to: number, walk: (yaw: number, sp: number) => string) {
    const s = this.s, A = e.act!, m = actOf(e)!, K = T.enemy[e.spawn.kind];
    // One who was already swinging while he ended another keeps it raised until he can answer it: it never lands as he turns from the dead.
    const due = m.hits[A.n], left = due ? due.from - A.t : 0; if (left > 0 && s.time - this.ended + left < T.rhythm.answer) { e.yaw = turn(e.yaw, to, 7 * DT); e.state = 'windup'; e.t = left; return; }
    A.t += DT;
    const shots = e.spawn.kind === 'archer' ? SHOTS[A.id] : undefined; if (shots) {
      if (A.t < m.track) e.yaw = turn(e.yaw, to, 6 * DT); while (shots[A.n] && A.t >= shots[A.n].at) s.loose(e, shots[A.n++].off); const next = shots[A.n], last = shots[shots.length - 1].at; if (next) { e.state = 'windup'; e.t = next.at - A.t; } else { e.state = A.t < last + 0.15 ? 'strike' : 'recover'; e.t = m.dur - A.t; }
    } else {
      if (A.t < m.track) e.yaw = turn(e.yaw, to, 7 * DT);
      if (A.t >= m.go.from && A.t < m.go.to) {
        const span = m.go.to - m.go.from, sp = m.warp ? clamp((d - T.radius - K.r - 0.55) / Math.max(DT, Math.min(m.go.to, m.hits[A.n]?.from ?? m.go.to) - A.t), 0, (m.go.m + m.warp) / span) : m.go.m / span, r = walk(e.yaw, sp);
        if (!m.warp && sp > 7 && r === 'wall') { this.cease(e); if (e.spawn.kind === 'brute') { this.bash(e, 0, T.brute.dash, sp); if ((e.state as string) !== 'broken') { e.state = 'stagger'; e.t = T.brute.dazed; } } else { e.state = 'recover'; e.t = 0.8; } return; }
      }
      const h = m.hits[A.n], c = m.casts?.[A.c ?? 0]; if (c && A.t >= c.at) { A.c = (A.c ?? 0) + 1; s.rites.let(e, c.cast, A.id); }
      if (h) { if (A.t < h.from) { e.state = 'windup'; e.t = h.from - A.t; } else { e.state = 'strike'; e.t = h.to - A.t; if (!e.struck) this.blow(e, h, m); if (e.act !== A) return; if (m.tell === 'red') this.trample(e, h); if (A.t - DT < h.from) s.rites.batter(e, h.reach, h.poise); if (A.t >= h.to) { A.n++; e.struck = false; e.trod = []; } } }
      else if (m.casts && A.t < m.open) { const n = m.casts[A.c ?? 0]; e.state = n ? 'windup' : 'strike'; e.t = (n ? n.at : m.open) - A.t; }
      else { e.state = 'recover'; e.t = m.dur - A.t; }
    }
    if (A.t >= m.dur) { e.act = null; this.regroup(e); }
  }
  /** One hit of a foe's meets the hero, or does not. */
  blow(e: Enemy, h: Hit, m: CastMove) {
    const s = this.s, P = s.player, low = e.spawn.kind === 'hound' ? T.hound.low : 1.5, away = Math.abs(angDiff(yawOf(P.p.x - e.p.x, P.p.z - e.p.z), e.yaw)), d = hdist(e.p, P.p);
    if (P.state === 'finish' || Math.abs(e.p.y - P.p.y) >= low || d > h.reach + T.hurtR || d > 0.7 && away > h.arc) return;
    // A wide sweep goes under anyone who has left the ground.
    e.struck = true; const face = Math.abs(angDiff(yawOf(e.p.x - P.p.x, e.p.z - P.p.z), P.yaw)) < T.block.arc;
    if (P.state === 'dodge' && P.t > T.iFrom && P.t < s.dodgeTo) { if (P.t > T.fine || s.dodgeTo < T.iTo) return; s.hitstop = T.stop.evade; P.edge = T.edge; P.counterFoe = e.id; s.rites.gain('evade'); s.at('evade'); if (s.level.ire && P.wrath <= 0) P.ire += (T.ire.parry - P.ire) * T.ire.evade; this.answer(e, 'evade'); return; }
    if (face && s.grasp.shield(h.dmg)) { e.still = 4; s.emit({ t: 'clash', p: { ...P.p }, by: e.id, way: h.way }); return; }
    if (m.tell === 'white' && P.state === 'parry' && P.t <= s.parryWindow) {
      const last = !m.hits[e.act!.n + 1]; s.parried(e.p, h.way, e.id); e.poise -= T.parryPoise; e.calm = 0; e.still = T.stop.parry; this.pain(e, 'stagger', 'front', h.way);
      if (e.poise <= 0) this.shatter(e); else if (last) { e.act = null; e.state = 'stagger'; e.t = T.stagger; e.struck = false; } this.answer(e, 'parry'); return;
    }
    if (m.tell === 'white' && face && P.state === 'guard') {
      P.guard -= h.poise; P.sinceGuard = 0; P.still = 3; e.still = 3; const f = fwd(e.yaw); P.vel.x = f.x * 3; P.vel.z = f.z * 3;
      if (P.guard > 0) { s.bruise(h.dmg * T.block.chip, e.id); s.emit({ t: 'clash', p: { ...P.p }, by: e.id, way: h.way }); this.answer(e, 'endure'); return; }
      P.guard = T.block.most * 0.5; s.emit({ t: 'guardbreak', p: { ...P.p } }); e.landed = s.hurt(h.dmg * 0.6, e.p, 'blow', e.id, { ...h, react: 'stagger' }) || e.landed; return;
    }
    if (m.tell === 'white' && face && s.rites.ward(e, h)) return;
    if (s.hurt(h.dmg * (e.common ? T.common.dmg : T.elite) * (e.spawn.breed === 'hurler' ? BREED.hurler.hand : 1), e.p, 'blow', e.id, h, { move: e.act!.id, n: e.act!.n })) { e.landed = true; e.still = h.stop; s.rites.bitten(e, m); }
  }
  /** A great blow does not look whom it falls on. Stand so that it falls on someone else. */
  private trample(b: Enemy, h: Hit) {
    if (b.spawn.kind !== 'brute') return;
    for (const o of this.live()) {
      if (o === b || o.spawn.kind === 'brute' || b.trod.includes(o.id) || o.state === 'idle' || o.state === 'held' || hdist(o.p, b.p) > h.reach + 0.4 || Math.abs(o.p.y - b.p.y) > 1.5 || Math.abs(angDiff(yawOf(o.p.x - b.p.x, o.p.z - b.p.z), b.yaw)) > Math.min(h.arc, 0.9)) continue;
      b.trod.push(o.id); const dmg = Math.min(o.hp, T.brute.bystander), f = fwd(b.yaw); o.hp -= dmg; o.poise -= T.slam.poise; this.pain(o, 'down', sideOf(b.p, o.p, o.yaw), h.way);
      if (o.hp <= 0) { this.slay(o, 'brute', dmg, 'down', f, 2); continue; } this.cease(o); if (o.poise <= 0) this.shatter(o); else { o.state = 'down'; o.t = T.down; } this.drive(o, f, 1.6); this.s.emit({ t: 'hit', p: { ...o.p }, target: o.id, heavy: true, move: 'brute', dmg, react: 'down' });
    }
  }
}
