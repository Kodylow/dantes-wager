import type { V3 } from '../types.ts';
import type { Enemy, Sim } from '../sim.ts';
import { DT, angDiff, clamp, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { BREED, BREED_MOVES } from './moves.ts';
import { roller } from './roll.ts';

/** A purse in the air. `back`: Dante has sent it home. */
export interface Purse { id: number; who: string; p: V3; v: V3; t: number; back: boolean }
/** What was in one, on the floor. `eats`: seconds a hoarder has been at it. */
export interface Gold { id: number; p: V3; t: number; eats: number }
interface Waste { left: number; wait: number; side: number; turn: number; away: number }
const RUNS = new Set(['chase', 'circle', 'windup', 'strike', 'recover', 'idle']);
export const waster = (e: Enemy) => e.spawn.breed === 'squanderer';

/** The squanderers: "Why squanderest thou?" (7.30). He flings away all he has, a purse at a time, and is the quicker for each one gone. What spills from them no hoarder can leave lying: he lets go of his weight and is on his knees in it. Sent back, a purse bursts upon its own master. The purses are ours. */
export class Purses {
  private s: Sim; private n = 0; private all_ = new WeakMap<Enemy, Waste>(); private lust = new WeakMap<Enemy, { gold: number; t: number; rest: number }>(); private told = false; private seen = false;
  air: Purse[] = []; gold: Gold[] = [];
  constructor(s: Sim) { this.s = s; }
  reset() { this.air = []; this.gold = []; this.all_ = new WeakMap(); this.lust = new WeakMap(); }
  private of(e: Enemy): Waste { let w = this.all_.get(e); if (!w) this.all_.set(e, w = { left: BREED.squanderer.purses, wait: 0.7, side: e.side || 1, turn: 2, away: 0 }); return w; }
  /** How many he has yet. */
  left(e: Enemy) { return waster(e) ? this.of(e).left : 0; }
  /** Metres a second: he has less to carry each time. */
  pace(e: Enemy) { const C = BREED.squanderer; return C.v[0] + (C.v[1] - C.v[0]) * (1 - this.of(e).left / C.purses); }
  /** On his knees in somebody's gold. */
  grubs(e: Enemy) { const l = this.lust.get(e); return !!l && l.t > 0; }
  /** He has eyes for nothing else, on the way to it or at it. */
  drawn(e: Enemy) { return (this.lust.get(e)?.gold ?? -1) >= 0; }
  private say(p: V3, id: string, as: 'throw' | 'burst' | 'back' | 'home' | 'greed') { this.s.emit({ t: 'purse', p: { ...p }, id, as }); }

  /** Once a tick, before they move. */
  step() {
    const s = this.s, P = s.player, C = BREED.squanderer; if (!this.air.length && !this.gold.length) return;
    for (const g of this.gold) g.t += DT; this.gold = this.gold.filter(g => g.t < C.lies && g.eats < C.eats);
    this.air = this.air.filter(a => {
      a.t += DT; const from = { ...a.p }, o = s.enemies.find(e => e.id === a.who);
      if (a.back && o && o.state !== 'dead' && o.state !== 'dormant') { const x = o.p.x - a.p.x, y = o.p.y + 1.1 - a.p.y, z = o.p.z - a.p.z, l = Math.hypot(x, y, z) || 1; a.v = { x: x / l * C.home, y: y / l * C.home, z: z / l * C.home }; } else a.v.y -= C.falls * DT;
      a.p = { x: a.p.x + a.v.x * DT, y: a.p.y + a.v.y * DT, z: a.p.z + a.v.z * DT };
      if (a.t > 4 || a.p.y < s.level.killY) return false;
      // A wall crossed this tick is between the throw and its endpoint, even
      // when the endpoint is already inside the victim or the thrower.
      const hit = s.world.ray(from, a.p);
      if (hit < 1) {
        this.spill({ x: from.x + (a.p.x - from.x) * hit, y: from.y + (a.p.y - from.y) * hit, z: from.z + (a.p.z - from.z) * hit });
        return false;
      }
      if (a.back) {
        const e = s.fight.live().find(e => hdist(e.p, a.p) < T.enemy[e.spawn.kind].r + 0.5 && Math.abs(e.p.y + 1.1 - a.p.y) < 1.3); if (e) { const l = Math.hypot(a.v.x, a.v.z) || 1; this.say(a.p, e.id, 'home'); e.act = null; e.struck = false; s.fight.smite(e, { dmg: C.own, poise: C.poise, react: 'stagger', push: 2.4, opens: true }, { x: a.v.x / l, z: a.v.z / l }); if (e.state === 'stagger') e.t = Math.max(e.t, C.dazed); this.spill(a.p); return false; }
      } else if (hdist(a.p, P.p) < T.radius + C.r && a.p.y > P.p.y - 0.1 && a.p.y < P.p.y + T.height + 0.1 && P.state !== 'dead' && P.state !== 'finish' && P.state !== 'move') {
        if (P.state === 'parry' && P.t <= s.parryWindow) { s.parried(from, 'thrust', a.who); a.back = true; a.t = 0; this.say(a.p, a.who, 'back'); return true; }
        if (P.state === 'dodge' && P.t > T.iFrom && P.t < s.dodgeTo) return true;
        if (P.state === 'guard' && Math.abs(angDiff(yawOf(from.x - P.p.x, from.z - P.p.z), P.yaw)) < T.block.arc) { P.guard -= C.guard; P.sinceGuard = 0; s.bruise(C.hurt * T.block.chip, a.who); s.emit({ t: 'clash', p: { ...P.p }, by: a.who, way: 'thrust' }); if (P.guard <= 0) { P.guard = T.block.most * 0.5; s.emit({ t: 'guardbreak', p: { ...P.p } }); } }
        else s.hurt(C.hurt, from, 'blow', a.who, { react: 'stagger', way: 'thrust', push: 2, stop: 5 });
        this.spill(a.p); return false;
      }
      if (s.breeds.rolls.stops(a.p)) { this.spill(a.p); return false; }
      const g = s.world.ground(a.p.x, a.p.z, from.y + 0.05, 0.05); if (g && a.p.y <= g.y + 0.1) { this.spill({ ...a.p, y: g.y }); return false; }
      return true;
    });
  }
  /** It bursts, and its gold is on the floor under it. */
  private spill(p: V3) {
    const s = this.s, C = BREED.squanderer; this.say(p, `${this.n}`, 'burst'); const g = s.world.ground(p.x, p.z, p.y + 0.3, 0.1); if (!g || p.y - g.y > 6) return;
    this.gold.push({ id: this.n++, p: { x: p.x, y: g.y, z: p.z }, t: 0, eats: 0 }); if (this.gold.length > C.most) this.gold.shift();
  }
  /** A squanderer, or a hoarder who has seen gold. True: nothing else is to move him. */
  tick(e: Enemy): boolean { return waster(e) ? this.waste(e) : roller(e) ? this.greed(e) : false; }

  private greed(e: Enemy): boolean {
    const s = this.s, C = BREED.squanderer; let l = this.lust.get(e); if (!l) this.lust.set(e, l = { gold: -1, t: 0, rest: 0 });
    if (!RUNS.has(e.state) || s.arsenal.held(e.id)) { if (l.gold >= 0) { l.gold = -1; l.t = 0; l.rest = C.sated; } return false; }
    l.rest -= DT; if (l.gold < 0) {
      if (e.act || l.rest > 0 || e.state === 'idle') return false;
      const g = this.gold.filter(g => g.t > 0.25 && Math.abs(g.p.y - e.p.y) < 0.8 && hdist(g.p, e.p) < C.smells && !s.enemies.some(o => this.lust.get(o)?.gold === g.id) && s.world.ray({ ...e.p, y: e.p.y + 0.6 }, { ...g.p, y: g.p.y + 0.6 }) >= 1).sort((a, b) => hdist(a.p, e.p) - hdist(b.p, e.p))[0]; if (!g) return false;
      l.gold = g.id; l.t = 0; s.breeds.rolls.leave(e); this.say(e.p, e.id, 'greed'); if (!this.seen) { this.seen = true; s.tell('Gold on the floor, and he has let go of his weight. Strike him while he gathers it'); }
    }
    const g = this.gold.find(g => g.id === l!.gold); if (!g) { l.gold = -1; l.t = 0; l.rest = C.sated; e.state = 'chase'; return false; }
    const d = hdist(g.p, e.p), to = yawOf(g.p.x - e.p.x, g.p.z - e.p.z); e.calm += DT; if (d > 0.3) e.yaw = turn(e.yaw, to, 7 * DT);
    if (d > C.kneels) { l.t = 0; e.state = 'chase'; const f = fwd(to); e.speed = C.greed; if (s.fight.nudge(e, f.x * C.greed * DT, f.z * C.greed * DT, false, 0.3) !== 'ok') { l.rest -= DT * 2; if (l.rest < -2) { l.gold = -1; l.rest = C.sated; } } else l.rest = 0; return true; }
    l.t += DT; g.eats += DT; e.speed = 0; e.state = 'recover'; e.landed = false; e.t = C.eats - g.eats; return true;
  }
  private waste(e: Enemy): boolean {
    const s = this.s, P = s.player, C = BREED.squanderer, w = this.of(e); if (e.state === 'dormant' || e.state === 'dead' || !RUNS.has(e.state) || e.state === 'recover' && !e.act || s.arsenal.held(e.id)) return false;
    const d = hdist(e.p, P.p), to = yawOf(P.p.x - e.p.x, P.p.z - e.p.z); if (e.state === 'idle') { if (d > 20 || Math.abs(e.p.y - P.p.y) > 5) return false; e.state = 'chase'; e.seen = 1; }
    if (e.act?.id === 'fling') return this.fling(e, w, to); if (e.act) return false;
    e.calm += DT; w.wait -= DT; w.turn -= DT; w.away -= DT; e.state = 'chase'; const v = this.pace(e), busy = s.enemies.some(o => o !== e && o.act);
    if (w.turn <= 0) { w.turn = 1.6 + s.rand() * 2; w.side = -w.side; }
    // Nothing more to throw: he comes with his hands, and is away again.
    const rich = w.left > 0, near = rich ? C.near : w.away > 0 ? C.near : 0, far = rich ? C.far : w.away > 0 ? C.far : 0;
    const out = d < near ? 1 : d > far ? -1 : 0, away = yawOf(e.p.x - P.p.x, e.p.z - P.p.z), way = !rich && w.away <= 0 ? to : out > 0 ? away + w.side * 0.7 : out < 0 ? to + w.side * 0.4 : away + w.side * Math.PI / 2, f = fwd(way);
    const was = s.fight.nudge(e, f.x * v * DT, f.z * v * DT, false, 0.3); e.speed = v; if (was !== 'ok') { w.side = -w.side; w.turn = 1.2; e.speed = v * 0.4; } e.yaw = turn(e.yaw, d < 7 || !rich ? to : way, 8 * DT);
    if (P.state === 'dead' || P.state === 'finish') return true;
    if (rich) { if (w.wait <= 0 && !busy && d > C.from && d < C.to && Math.abs(e.p.y - P.p.y) < 6 && s.world.ray({ ...e.p, y: e.p.y + 1.7 }, { ...P.p, y: P.p.y + 1.2 }) >= 1) { s.fight.start(e, 'fling'); w.wait = (C.every[0] + s.rand() * (C.every[1] - C.every[0])) / s.ease; } }
    else if (w.away <= 0 && !busy && d < 2.6 && Math.abs(e.p.y - P.p.y) < 1) { s.fight.start(e, 'snatch'); w.away = C.gone; }
    return true;
  }
  private fling(e: Enemy, w: Waste, to: number): boolean {
    const s = this.s, P = s.player.p, C = BREED.squanderer, A = e.act!, m = BREED_MOVES.squanderer.fling!; A.t += DT; e.speed = 0; if (A.t < m.track) e.yaw = turn(e.yaw, to, 9 * DT);
    if (A.t < C.loose) { e.state = 'windup'; e.t = C.loose - A.t; return true; } e.state = A.t < C.loose + 0.12 ? 'strike' : 'recover'; e.t = m.dur - A.t;
    if (!A.n) {
      A.n = 1; w.left--; const f = fwd(e.yaw), p = { x: e.p.x + f.x * 0.45, y: e.p.y + 1.75, z: e.p.z + f.z * 0.45 }, k = clamp(hdist(p, P) / C.speed, 0.35, 1.1), q = s.player.state === 'climb' ? { x: 0, z: 0 } : s.player.vel, x = P.x + q.x * k * 0.5, z = P.z + q.z * k * 0.5;
      this.air.push({ id: this.n++, who: e.id, p, v: { x: (x - p.x) / k, y: (P.y + 1.1 - p.y) / k + C.falls * k / 2, z: (z - p.z) / k }, t: 0, back: false }); this.say(p, e.id, 'throw');
      if (!this.told) { this.told = true; s.tell('He is the quicker for every purse he throws. {parry} sends one back'); }
    }
    if (A.t >= m.dur) { e.act = null; e.state = 'chase'; } return true;
  }
}
