import type { Hit } from '../combat/moves.ts';
import type { Enemy, Sim } from '../sim.ts';
import { DT, angDiff, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { BREED } from './moves.ts';

/** `up`: he stands under it. `topple`, `lie`: it has him. `rise`: once more under it. */
export interface Load { mode: 'up' | 'topple' | 'lie' | 'rise'; t: number; rest: number; /** Metres gone, for his feet. */ far: number; /** He threw himself down. */ own: boolean; /** The cloak is in pieces. */ split: boolean }
const RUNS = new Set(['chase', 'circle', 'windup', 'strike', 'recover', 'idle']);
export const leaden = (e: Enemy) => e.spawn.breed === 'leaden';

/** "Without, they gilded are so that it dazzles; / But inwardly all leaden and so heavy" (23.64-65). No blade goes through it. But he must hold it up, and when he strikes he can't: a strong blow then, or from behind, and it takes him to the floor and lies on him, and there it can be broken. */
export class Leads {
  private s: Sim; private of_ = new WeakMap<Enemy, Load>(); private told = false;
  constructor(s: Sim) { this.s = s; }
  reset() { this.of_ = new WeakMap(); }
  of(e: Enemy): Load { let l = this.of_.get(e); if (!l) { l = { mode: 'up', t: 0, rest: 1.2, far: 0, own: false, split: false }; this.of_.set(e, l); } return l; }
  /** Whether a strong blow would take him down now: he has let it swing, or he can't see who strikes. */
  tips(e: Enemy) { const l = this.of(e), P = this.s.player.p; return leaden(e) && !l.split && l.mode === 'up' && (!!e.act && e.act.t > BREED.leaden.sways || Math.abs(angDiff(yawOf(P.x - e.p.x, P.z - e.p.z), e.yaw)) > BREED.leaden.behind); }
  lies(e: Enemy) { const l = leaden(e) ? this.of(e) : null; return !!l && !l.split && (l.mode === 'lie' || l.mode === 'topple'); }
  private say(e: Enemy, as: 'ring' | 'topple' | 'land' | 'crack' | 'split') { this.s.emit({ t: 'lead', p: { ...e.p, y: e.p.y + (as === 'ring' ? 1.2 : 0.3) }, id: e.id, as, yaw: e.yaw }); }
  /** A blow of his meets the cloak. Null: it goes in as into anybody. */
  ward(e: Enemy, h: Pick<Hit, 'dmg' | 'poise'>): 'ring' | 'in' | null {
    if (!leaden(e)) return null; const l = this.of(e), s = this.s; if (l.split || !RUNS.has(e.state)) return null; const strong = h.poise >= T.guard.breaks;
    if (this.lies(e)) return this.bruise(e, l, h.dmg * (strong ? BREED.leaden.heavy : BREED.leaden.light), strong) ? null : 'in';
    if (strong && this.tips(e)) { this.topple(e, l); s.hitstop = Math.max(s.hitstop, 5); return 'in'; }
    this.say(e, 'ring'); if (!this.told) { this.told = true; s.tell('Lead under the gold. Strike him with {heavy} while he swings it, or from behind, and it will throw him down'); } return 'ring';
  }
  /** Something thrown or asked for. True: it is dealt with. */
  smitten(e: Enemy, h: { dmg: number; poise: number }): boolean {
    if (!leaden(e)) return false; const l = this.of(e); if (l.split || !RUNS.has(e.state)) return false;
    if (this.lies(e)) return !this.bruise(e, l, h.dmg, h.poise >= T.guard.breaks); if (l.mode === 'up' && h.poise >= T.guard.breaks) this.topple(e, l); else this.say(e, 'ring'); return true;
  }
  /** Harm to one who lies. True: this is the end of it, and of him, and the blow is to go in as into anybody. */
  private bruise(e: Enemy, l: Load, dmg: number, strong: boolean): boolean {
    const s = this.s; e.seen = 1; e.calm = 0; if (dmg >= e.hp) { l.split = true; this.say(e, 'split'); e.hp = Math.min(e.hp, 1); return true; } e.hp -= dmg; if (strong) { this.say(e, 'crack'); s.hitstop = Math.max(s.hitstop, 5); }
    if (e.hp < T.enemy.umbra.hp * BREED.leaden.splits) { l.split = true; this.say(e, 'split'); s.hitstop = Math.max(s.hitstop, 8); s.fight.shatter(e); } return false;
  }
  private topple(e: Enemy, l: Load) { l.mode = 'topple'; l.own = false; l.t = 0; e.act = null; e.struck = false; e.state = 'recover'; e.t = 1; e.landed = false; e.seen = 1; this.say(e, 'topple'); }
  /** All that lead comes down on whoever stands before him. */
  private land(e: Enemy) {
    const s = this.s, C = BREED.leaden, f = fwd(e.yaw); this.say(e, 'land'); s.hitstop = Math.max(s.hitstop, 3);
    for (const o of s.fight.live()) { const x = o.p.x - e.p.x, z = o.p.z - e.p.z, on = x * f.x + z * f.z; if (o !== e && !leaden(o) && on > -0.4 && on < 1.6 && Math.abs(x * f.z - z * f.x) < 0.8 && Math.abs(o.p.y - e.p.y) < 1) s.fight.smite(o, { dmg: C.crush, poise: 90, react: 'down', push: 1 }, f); }
  }
  /** One of them, one tick. True: nothing else is to move it. */
  tick(e: Enemy): boolean {
    if (!leaden(e) || e.state === 'dormant' || e.state === 'dead') return false; const s = this.s, P = s.player, C = BREED.leaden, l = this.of(e);
    if (!RUNS.has(e.state) || s.arsenal.held(e.id)) { if (l.mode !== 'up') { l.mode = 'up'; l.t = 0; } return false; } if (e.state === 'idle') return false; l.t += DT; e.calm += DT;
    // He let himself fall on Dante, and there he lies.
    if (e.act?.id === 'drop' && e.act.t >= C.falls) { e.act = null; e.struck = false; l.own = true; l.mode = 'lie'; l.t = 0; this.land(e); }
    if (e.act) { l.rest = Math.max(l.rest, C.every[0]); return false; } e.speed = 0;
    if (l.mode !== 'up') {
      e.state = 'recover'; e.t = 1; e.landed = l.mode === 'rise'; if (l.mode === 'topple') { const f = fwd(e.yaw); if (l.t > 0.14 && l.t < 0.62) s.fight.nudge(e, f.x * 1.7 * DT, f.z * 1.7 * DT, false, 0.3); if (l.t >= C.topples) { l.mode = 'lie'; l.t = 0; } else if (l.t >= 0.62 && l.t < 0.62 + DT) this.land(e); }
      else if (l.mode === 'lie' && l.t >= C.lies) { l.mode = 'rise'; l.t = 0; } else if (l.mode === 'rise' && l.t >= C.rises) { l.mode = 'up'; l.t = 0; e.state = 'chase'; e.landed = false; l.rest = 0.6; } return true;
    }
    l.rest -= DT; e.state = 'chase'; const d = hdist(e.p, P.p), to = yawOf(P.p.x - e.p.x, P.p.z - e.p.z), off = Math.abs(angDiff(to, e.yaw)); if (P.state === 'dead' || P.state === 'finish') return true;
    if (l.rest <= 0 && d < C.reach && Math.abs(e.p.y - P.p.y) < 1 && !s.enemies.some(o => o !== e && o.act)) { s.fight.start(e, off < 0.5 && s.rand() < C.drops ? 'drop' : 'sweep'); l.rest = (C.every[0] + s.rand() * (C.every[1] - C.every[0])) / s.ease; return true; }
    e.yaw = turn(e.yaw, to, C.turn * DT); if (d > 1.7) { const f = fwd(e.yaw), v = C.v * Math.max(0.3, Math.cos(angDiff(to, e.yaw))) * s.arsenal.slow(e.id); if (s.fight.nudge(e, f.x * v * DT, f.z * v * DT, false, 0.35) === 'ok') { e.speed = v; l.far += v * DT; } } return true;
  }
}
