import type { V3 } from '../types.ts';
import type { Enemy, Sim } from '../sim.ts';
import { DT, angDiff, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { BREED } from './moves.ts';

/** What he has in him, and what he is about. `had`: bodies eaten since he came. `meal`: whom he goes for. `ripe`: seconds until what is in him comes out, once he is dead or can hold no more. */
export interface Belly { had: number; mode: 'hunt' | 'go' | 'kneel' | 'eat' | 'swell' | 'full'; t: number; meal: string | null; rest: number; ripe: number | null; done: boolean; /** Metres gone, for his feet. */ far: number; /** Seconds something has stood between him and his meal. */ balk: number }
const RUNS = new Set(['chase', 'circle', 'windup', 'strike', 'recover', 'idle']), BUSY = new Set(['kneel', 'eat', 'swell']);
export const gorged = (e: Enemy) => e.spawn.breed === 'gorged';

/** "For the pernicious sin of gluttony / I, as thou seest, am battered by this rain" (6.53-54). Food calls him before Dante does: he goes to whoever lies dead, kneels, and eats, and has his strength back and more; and with each he swells. Three, and he can hold no more: he runs at Dante with both arms about it, and bursts. Cut down with anybody in him, he bursts too, where he fell. So a man may let him eat, and choose who stands beside him then. That he eats the dead is ours. */
export class Gorge {
  private s: Sim; private of_ = new WeakMap<Enemy, Belly>(); private told = false; private eaten = new Set<string>();
  constructor(s: Sim) { this.s = s; }
  reset() { this.of_ = new WeakMap(); this.eaten.clear(); }
  of(e: Enemy): Belly { let b = this.of_.get(e); if (!b) { b = { had: 0, mode: 'hunt', t: 0, meal: null, rest: 1, ripe: null, done: false, far: 0, balk: 0 }; this.of_.set(e, b); } return b; }
  /** Where something is about to burst, how wide, and in how many seconds. */
  bursts(): { p: V3; r: number; t: number }[] { const out: { p: V3; r: number; t: number }[] = []; for (const e of this.s.enemies) if (gorged(e)) { const b = this.of_.get(e); if (b?.ripe != null) out.push({ p: e.p, r: this.wide(b), t: b.ripe }); } return out; }
  private wide(b: Belly) { return BREED.gorged.wide + b.had * BREED.gorged.wider; }
  private say(e: Enemy, as: 'bite' | 'swell' | 'full' | 'burst' | 'groan', meal?: string) { this.s.emit({ t: 'gorge', ...(meal && { meal }), p: { ...e.p, y: e.p.y + 1 }, id: e.id, as, had: this.of(e).had }); }
  /** Once a tick, before they move. */
  step() {
    const s = this.s; if (!s.level.enemies.some(e => e.breed === 'gorged')) return;
    for (const e of s.enemies) {
      if (!gorged(e) || e.state === 'dormant') continue; const b = this.of(e); if (b.done) continue;
      if (e.state === 'dead') { if (e.p.y < s.level.killY || e.spared || !b.had) { b.done = true; b.ripe = null; continue; } if (b.ripe === null) { b.ripe = BREED.gorged.after; this.say(e, 'groan'); } }
      if (b.ripe !== null && (b.ripe -= DT) <= 0) this.burst(e, b);
    }
  }
  private burst(e: Enemy, b: Belly) {
    const s = this.s, P = s.player, C = BREED.gorged, r = this.wide(b), at = { ...e.p }; b.done = true; b.ripe = null; this.say(e, 'burst'); s.hitstop = Math.max(s.hitstop, 6);
    if (e.state !== 'dead') s.fight.slay(e, 'ledge', e.hp, 'down'); e.p = { ...e.p, y: s.level.killY - 60 };
    for (const o of s.fight.live()) { const d = hdist(o.p, at); if (o === e || d > r || Math.abs(o.p.y - at.y) > 2) continue; const l = d || 1; s.fight.toss(o, { dmg: C.blast[1], poise: 60, push: 7, tears: true }, { x: (o.p.x - at.x) / l, z: (o.p.z - at.z) / l }, 5.5); }
    if (P.state !== 'dead' && Math.abs(P.p.y - at.y) < 2 && hdist(P.p, at) < r) s.hurt(C.blast[0] + b.had * C.each, at, 'blow', e.id, { react: 'down', way: 'thrust', push: 7, stop: 8 });
  }
  /** Whoever lies nearest and is not yet eaten. */
  private find(e: Enemy): Enemy | null {
    const s = this.s, C = BREED.gorged; let best: Enemy | null = null, bd = C.smells as number;
    for (const o of s.enemies) { if (o === e || o.state !== 'dead' || o.t < 0.7 || o.t > C.cold || o.spared || gorged(o) || this.eaten.has(o.id) || o.p.y < s.level.killY || o.hurled || Math.abs(o.p.y - e.p.y) > 0.6) continue; const d = hdist(o.p, e.p); if (d < bd && s.world.ray({ ...e.p, y: e.p.y + 1 }, { ...o.p, y: o.p.y + 1 }) >= 1 && !s.enemies.some(q => q !== e && gorged(q) && this.of_.get(q)?.meal === o.id)) { bd = d; best = o; } }
    return best;
  }
  /** One of them, one tick. True: nothing else is to move it. */
  tick(e: Enemy): boolean {
    if (!gorged(e) || e.state === 'dormant' || e.state === 'dead') return false; const s = this.s, P = s.player, C = BREED.gorged, b = this.of(e);
    if (!RUNS.has(e.state) || e.state === 'recover' && !e.act && !BUSY.has(b.mode) || s.arsenal.held(e.id)) { if (b.mode !== 'full') { b.mode = 'hunt'; b.meal = null; b.t = 0; b.rest = Math.max(b.rest, 0.4); } return false; }
    if (e.state === 'idle' || e.act) return false; b.t += DT; b.rest -= DT; e.calm += DT; e.speed = 0; const d = hdist(e.p, P.p), to = yawOf(P.p.x - e.p.x, P.p.z - e.p.z);
    if (b.mode === 'kneel' || b.mode === 'eat') {
      const o = s.enemies.find(q => q.id === b.meal); if (!o || o.state !== 'dead' || o.p.y < s.level.killY) { b.mode = 'hunt'; b.meal = null; e.state = 'chase'; return true; } e.state = 'recover'; e.t = 1; e.landed = false;
      if (b.mode === 'kneel') { if (b.t >= C.kneels) { b.mode = 'eat'; b.t = 0; if (!this.told) { this.told = true; s.tell('He eats the dead, and swells. Full, he bursts, and it does not matter to him on whom'); } } }
      else { if (Math.floor((b.t - DT) / 1.6 + 0.6) < Math.floor(b.t / 1.6 + 0.6)) this.say(e, 'bite'); if (b.t >= C.eats) { this.eaten.add(o.id); o.p = { ...o.p, y: s.level.killY - 60 }; b.had++; b.mode = 'swell'; b.t = 0; b.meal = null; e.hp = Math.min(T.enemy.brute.hp, e.hp + C.heals); this.say(e, 'swell', o.id); } }
      return true;
    }
    if (b.mode === 'swell') { e.state = 'recover'; e.t = 1; e.landed = false; if (b.t >= C.swells) { e.state = 'chase'; b.t = 0; b.mode = b.had >= C.most ? 'full' : 'hunt'; if (b.mode === 'full') this.say(e, 'full'); } return true; }
    if (b.mode === 'full') {
      e.state = 'chase'; if (b.ripe === null && (d < C.nigh && Math.abs(e.p.y - P.p.y) < 1.5 || b.t > C.holds)) { b.ripe = C.shakes; this.say(e, 'groan'); }
      if (b.ripe === null) this.go(e, to, C.runs); return true;
    }
    const food = b.had < C.most ? this.find(e) : null; e.state = 'chase';
    if (food) { b.meal = food.id; b.mode = 'go'; const l = hdist(food.p, e.p); if (l < 0.95) { b.mode = 'kneel'; b.t = 0; return true; } 
      // A stone in his way he goes round; what he can't come at in a while he lets lie.
      const was = this.go(e, yawOf(food.p.x - e.p.x, food.p.z - e.p.z) + (b.balk > 0 ? 1.1 * (e.side || 1) : 0), C.hastes); b.balk = was === 'ok' ? Math.max(0, b.balk - DT * 0.6) : b.balk + DT; if (b.balk > C.balks) { b.balk = 0; this.eaten.add(food.id); } return true; }
    b.mode = 'hunt'; b.meal = null; if (P.state === 'dead' || P.state === 'finish') return true;
    if (b.rest <= 0 && d < 2.9 && Math.abs(angDiff(to, e.yaw)) < 0.6 && Math.abs(e.p.y - P.p.y) < 1 && !s.enemies.some(o => o !== e && o.act)) { s.fight.start(e, d < 2.1 && s.rand() < 0.5 ? 'slam' : 'bump'); b.rest = (C.every[0] + s.rand() * (C.every[1] - C.every[0])) / s.ease; return true; }
    if (d > (b.rest > 0.6 ? 2.7 : 1.9)) this.go(e, to, C.v); else e.yaw = turn(e.yaw, to, C.turn * DT); return true;
  }
  private go(e: Enemy, to: number, v: number) { e.yaw = turn(e.yaw, to, BREED.gorged.turn * DT); const f = fwd(e.yaw), k = v * Math.max(0.25, Math.cos(angDiff(to, e.yaw))) * this.s.arsenal.slow(e.id), was = this.s.fight.nudge(e, f.x * k * DT, f.z * k * DT, false, 0.35); e.speed = was === 'ok' ? k : 0; this.of(e).far += e.speed * DT; return was; }
}
