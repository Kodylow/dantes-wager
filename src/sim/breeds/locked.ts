import type { Enemy, Sim } from '../sim.ts';
import { DT, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { BREED, BREED_MOVES } from './moves.ts';

/** On the same ice, or as good as. */ const flat = (dy: number) => Math.abs(dy) < 0.5;
/** `floor`: height of the ice he is in. `numb`: seconds until he can bite again. */
export interface Fast { floor: number; numb: number; t: number; mode: 'still' | 'bite' | 'numb' | 'gnaw'; /** Whom he has in his teeth, of his own side. */ prey: string | null }
export const locked = (e: Enemy) => e.spawn.breed === 'locked';

/** "Livid, as far down as where shame appears, / Were the disconsolate shades within the ice, / Setting their teeth unto the note of storks" (32.33-35). A head in the floor. It goes nowhere, and bites whatever comes by, and does not ask whose foot it is; first its teeth are heard. So a man thrown down beside it is held there for Dante. A foot set hard on it, "if on my head a thousand times thou fall" (32.101), leaves it dazed. Killed, he is out of the ice at last. */
export class Lockeds {
  private s: Sim; private of_ = new WeakMap<Enemy, Fast>(); private wait = 0; private high = false; private told = 0;
  constructor(s: Sim) { this.s = s; }
  reset() { this.of_ = new WeakMap(); this.wait = 0; this.high = false; }
  of(e: Enemy): Fast { let g = this.of_.get(e); if (!g) { const y = this.s.world.ground(e.p.x, e.p.z, e.p.y + 0.6, 0.1)?.y ?? e.p.y; g = { floor: y, numb: 0, t: 0, mode: 'still', prey: null }; this.of_.set(e, g); if (!e.common && e.hp === T.enemy.umbra.hp) e.hp = BREED.locked.hp; } return g; }
  private go(g: Fast, mode: Fast['mode']) { g.mode = mode; g.t = 0; }
  private say(e: Enemy, as: 'chatter' | 'gnaw' | 'trod' | 'out') { this.s.emit({ t: 'locked', p: { ...e.p, y: this.of(e).floor }, id: e.id, as }); }
  /** He is in the ice: nothing throws him, trips him or has him by the collar. */
  fast(e: Enemy) { return locked(e) && e.state !== 'dead'; }
  /** Harm to him. True: it has been taken, and nothing else is to come of it. */
  smitten(e: Enemy, h: { dmg: number; poise: number }): boolean {
    if (!this.fast(e)) return false; const g = this.of(e), s = this.s; if (h.dmg >= e.hp) return false; e.hp -= h.dmg; e.seen = 1; e.calm = 0; s.emit({ t: 'hit', p: { ...e.p, y: g.floor }, target: e.id, heavy: h.poise >= T.guard.breaks, move: 'cast', dmg: h.dmg }); if (h.poise >= T.guard.breaks) this.daze(e, g); return true;
  }
  private daze(e: Enemy, g: Fast) { this.free(g); e.act = null; e.struck = false; g.numb = BREED.locked.numb; this.go(g, 'numb'); }
  private free(g: Fast) { const o = g.prey && this.s.enemies.find(q => q.id === g.prey); g.prey = null; if (o && o.state === 'stagger') o.t = Math.min(o.t, 0.3); }
  /** Killed: the ice lets go of him, and he flies as anyone does. */
  dead(e: Enemy) { if (!locked(e)) return; const g = this.of(e); this.free(g); e.p.y = g.floor + 0.1; this.say(e, 'out'); }
  /** Once a tick, before they move: his foot comes down on one of them. */
  step() {
    this.wait -= DT; const s = this.s, P = s.player, air = P.state === 'air', down = this.high && !air; this.high = air; if (!down) return;
    for (const e of s.enemies) if (locked(e) && e.state !== 'dead' && e.state !== 'dormant') { const g = this.of(e); if (hdist(e.p, P.p) < BREED.locked.tread && Math.abs(P.p.y - g.floor) < 0.9) { this.say(e, 'trod'); if (e.hp <= BREED.locked.foot) s.fight.slay(e, 'cast', e.hp, 'launch', { x: 0, z: 0 }, 1); else { e.hp -= BREED.locked.foot; this.daze(e, g); } } }
  }
  /** One of them, one tick. True: nothing else is to move it. */
  tick(e: Enemy): boolean {
    if (!locked(e) || e.state === 'dormant' || e.state === 'dead') return false; const s = this.s, P = s.player, C = BREED.locked, g = this.of(e); g.t += DT; g.numb -= DT; e.p.y = g.floor - C.deep; e.push = { x: 0, z: 0 }; e.vy = 0; e.lifted = 0; e.hurled = 0; e.speed = 0; e.poise = T.enemy.umbra.poise;
    const d = hdist(e.p, P.p), level = flat(P.p.y - g.floor), here = P.state !== 'dead' && P.state !== 'finish';
    if (g.mode === 'bite') {
      const A = e.act, m = BREED_MOVES.locked.bite!, h = m.hits[0]!; if (!A) { this.go(g, 'still'); g.numb = C.again; return true; } A.t += DT; if (A.t < m.track) e.yaw = turn(e.yaw, yawOf(P.p.x - e.p.x, P.p.z - e.p.z), 6 * DT);
      if (A.t < h.from) { e.state = 'windup'; e.t = h.from - A.t; } else if (A.t < h.to) { e.state = 'strike'; e.t = h.to - A.t; if (!e.struck && level) { e.p.y = g.floor; s.fight.blow(e, h, m); e.p.y = g.floor - C.deep; } if (e.act !== A) { /* turned with the blade */ e.state = 'recover'; g.numb = C.numb; this.go(g, 'numb'); return true; } } else { A.n = 1; e.state = 'recover'; e.t = m.dur - A.t; }
      if (A.t >= m.dur) { e.act = null; e.struck = false; g.numb = C.again; this.go(g, 'still'); } return true;
    }
    e.act = null; if (g.mode === 'numb') { e.state = 'recover'; e.landed = false; e.t = 1; if (g.numb <= 0) this.go(g, 'still'); return true; }
    if (g.mode === 'gnaw') { const o = s.enemies.find(q => q.id === g.prey); e.state = 'recover'; e.landed = false; e.t = 1; if (!o || o.state !== 'stagger' || g.t >= C.gnaws || hdist(o.p, e.p) > C.reach + 0.5) { this.free(g); g.numb = C.again; this.go(g, 'still'); } else o.t = Math.max(o.t, 0.2); return true; }
    const near = d < C.wakes && Math.abs(P.p.y - g.floor) < 3; e.state = near ? 'recover' : 'idle'; e.landed = false; e.t = 1; e.seen = near ? 1 : 0; if (near) e.calm += DT; if (g.numb > 0) return true;
    /* Whoever lies or reels beside him, of whichever side. */ const o = s.fight.live().find(q => q !== e && !locked(q) && !q.wing?.up && q.spawn.kind !== 'brute' && (q.state === 'down' || q.state === 'stagger') && hdist(q.p, e.p) < C.reach && flat(q.p.y - g.floor));
    if (o) { g.prey = o.id; this.go(g, 'gnaw'); e.yaw = yawOf(o.p.x - e.p.x, o.p.z - e.p.z); this.say(e, 'gnaw'); s.fight.wear(o, C.bites, 20); if (o.hp > 0) { o.act = null; o.state = 'stagger'; o.t = C.gnaws; o.push = { x: 0, z: 0 }; } if (!(this.told & 1)) { this.told |= 1; s.tell('The heads do not ask whose foot it is. Throw them another'); } return true; }
    if (here && near && level && d < C.from && this.wait <= 0 && !s.enemies.some(q => q !== e && q.act)) { this.wait = C.every / s.ease; this.go(g, 'bite'); s.fight.start(e, 'bite'); this.say(e, 'chatter'); if (!(this.told & 2)) { this.told |= 2; s.tell('Teeth, from the floor. Step off, or come down hard on the head'); } } return true;
  }
}
