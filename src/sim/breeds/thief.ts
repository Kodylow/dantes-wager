import type { V3 } from '../types.ts';
import type { Hit } from '../combat/moves.ts';
import type { Enemy, Sim } from '../sim.ts';
import { DT, angDiff, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { BREED, BREED_MOVES } from './moves.ts';

/** `own`: the life of the serpent while the shape has its own. `loot`: what he has of Dante's. */
export interface Robber { mode: 'snake' | 'writhe' | 'melt' | 'man' | 'keep'; t: number; far: number; way: number; next: number; own: number; loot: number; /** Harm he has borne since his teeth met. */ parts: number; /** He has stood up in it before. */ worn: boolean; /** The serpent is killed: the shape is all the life he has. */ last: boolean; from: V3 }
const RUNS = new Set(['chase', 'circle', 'windup', 'strike', 'recover', 'idle']);
export const thief = (e: Enemy) => e.spawn.breed === 'thief';

/** "One through the wound, the other through the mouth / Smoked violently, and the smoke commingled"; and then "the one uprose and down the other fell" (25.91-92, 120): in the seventh ditch a man is robbed of the shape he stands in. The serpent bites, a smoke joins them, and what gets up out of it is Dante, in his red and with his sword and with the blood he has lost. It strikes as he last struck. Cut down before it has made that blood its own, it drops back into the serpent and gives up all it took. Cut down as a serpent it does the same through the wound, once: a thief is not dead until he has died in what he stole. */
export class Thieves {
  private s: Sim; private of_ = new WeakMap<Enemy, Robber>(); private told = 0; private wait = 1; /** Dante's last stroke was a strong one. */ private strong = false;
  constructor(s: Sim) { this.s = s; }
  reset() { this.of_ = new WeakMap(); this.wait = 1; this.strong = false; }
  of(e: Enemy): Robber { let g = this.of_.get(e); if (!g) { g = { mode: 'snake', t: 0, far: 0, way: e.side > 0 ? 1 : -1, next: 1.2, own: 0, loot: 0, parts: 0, worn: false, last: false, from: { ...e.p } }; this.of_.set(e, g); if (!e.common && e.hp === T.enemy.umbra.hp) e.hp = BREED.thief.hp; } return g; }
  /** Along the ground, or not yet up from it: no finisher and no hold for a man fits him. */ low(e: Enemy) { return thief(e) && this.of(e).mode !== 'man'; }
  private go(g: Robber, mode: Robber['mode']) { g.mode = mode; g.t = 0; }
  private say(e: Enemy, as: 'bite' | 'smoke' | 'rise' | 'fall' | 'back' | 'keep') { this.s.emit({ t: 'thief', p: { ...e.p }, id: e.id, as }); }
  private tell(n: number, line: string) { if (!(this.told & n)) { this.told |= n; this.s.tell(line); } }
  /** Dante has back what was taken. */
  private yields(e: Enemy, g: Robber) { if (g.loot <= 0) return; const P = this.s.player; if (P.state !== 'dead') P.hp = Math.min(T.hp, P.hp + g.loot); g.loot = 0; this.say(e, 'back'); }
  /** Dante has struck, at whatever. */ struck(h: Pick<Hit, 'poise'>) { this.strong = h.poise >= T.guard.breaks; }
  /** Out of the shape and down on the ground, open. */
  private shed(e: Enemy, g: Robber) { if (g.mode === 'man') e.hp = Math.max(1, g.own); this.yields(e, g); this.go(g, 'writhe'); e.act = null; e.struck = false; e.state = 'recover'; e.landed = false; e.t = BREED.thief.writhes; e.poise = T.enemy.umbra.poise; e.push = { x: 0, z: 0 }; g.next = BREED.thief.every[1]; this.say(e, 'fall'); }
  /** The shape is killed, not the thief. A finisher takes both. */
  cheats(e: Enemy): boolean { if (!thief(e) || e.state === 'dead') return false; const g = this.of(e);
    if (g.mode === 'man') { if (g.last) return false; } else { if (g.mode === 'melt' && g.last) return true; if (g.mode === 'melt' || g.worn || this.robbing(e)) return false; g.last = true; g.parts = 0; e.hp = 1; e.act = null; e.struck = false; e.state = 'recover'; e.seen = 1; e.push = { x: 0, z: 0 }; this.go(g, 'melt'); this.say(e, 'smoke'); this.s.fight.token = Math.max(this.s.fight.token, BREED.thief.melts); this.tell(1, 'Smoke, out of his wound and out of you. Stand back: there is nothing in it to strike'); return true; }
    this.shed(e, g); this.tell(4, 'He is a serpent again, and yours is yours. Kill him before he bites'); return true; }
  /** He is dead: whatever he had goes back. */ dead(e: Enemy) { if (thief(e)) this.yields(e, this.of(e)); }
  /** Harm to the serpent. True: it has been taken, and nothing else is to come of it. */
  smitten(e: Enemy, h: { dmg: number; poise: number }): boolean {
    if (!this.low(e) || e.state === 'dead') return false; const g = this.of(e), s = this.s, C = BREED.thief, strong = h.poise >= T.guard.breaks; /* A light edge slides on him while he goes; lying there or held to Dante by the smoke he is soft. */ const dmg = h.dmg * (g.mode === 'snake' && e.state !== 'recover' && !strong ? C.slick : 1); /* "While both of them the exhalation veils" (25.117): there is nothing in the smoke to strike. */ if (g.mode === 'melt' && g.last) return true; if (dmg >= e.hp) return this.cheats(e);
    e.hp -= dmg; e.seen = 1; e.calm = 0; s.emit({ t: 'hit', p: { ...e.p }, target: e.id, heavy: false, move: 'cast', dmg });
    /* Before he has stood up in it, a strong blow parts them, or a few. */ if (g.mode === 'melt') { g.parts += dmg; if (strong || g.parts >= C.parts) this.shed(e, g); } else if (g.mode === 'snake' && e.act && e.act.t < BREED_MOVES.thief.dart!.hits[0]!.from - 0.12) { e.act = null; e.struck = false; e.state = 'chase'; g.next = BREED.thief.every[0]; } return true;
  }
  /** One of them, one tick. True: nothing else is to move it. */
  tick(e: Enemy): boolean {
    if (!thief(e) || e.state === 'dormant') return false; if (e.state === 'dead') { if (this.of_.get(e)?.loot) this.dead(e); return false; } const s = this.s, P = s.player, C = BREED.thief, g = this.of(e), d = hdist(e.p, P.p), to = yawOf(P.p.x - e.p.x, P.p.z - e.p.z), here = P.state !== 'dead' && P.state !== 'finish'; g.t += DT;
    if (g.mode === 'man') {
      if (!g.last && e.hp > 0 && g.t > C.holds && !e.act && RUNS.has(e.state)) { this.keep(e, g); return true; }
      if (!RUNS.has(e.state) || s.arsenal.held(e.id)) return false; if (e.act) return false; g.next -= DT;
      /* What Dante did last. */ if (g.next <= 0 && here && d < C.reach && Math.abs(P.p.y - e.p.y) < 1 && Math.abs(angDiff(to, e.yaw)) < 0.7 && s.fight.token <= 0 && (e.state === 'chase' || e.state === 'circle') && !s.enemies.some(o => o !== e && o.act)) { s.fight.start(e, this.strong ? 'fell' : 'cuts'); g.next = (C.again[0] + s.rand() * (C.again[1] - C.again[0])) / s.ease; return true; }
      return false;
    }
    /* A serpent does not reel, sit or kneel. */ if (e.state === 'stagger' || e.state === 'broken' || e.state === 'kneel' || e.state === 'down') { if (g.mode === 'melt') { if (g.last) { e.state = 'recover'; e.poise = T.enemy.umbra.poise; } else this.shed(e, g); } else { this.go(g, 'writhe'); e.act = null; e.struck = false; e.poise = T.enemy.umbra.poise; g.next = C.every[0]; } }
    else if (!RUNS.has(e.state) || s.arsenal.held(e.id)) { if (g.mode === 'melt' && !g.last) { this.yields(e, g); this.go(g, 'snake'); } return false; }
    if (g.mode === 'writhe') { e.state = 'recover'; e.landed = false; e.speed = 0; e.t = Math.max(0.05, C.writhes - g.t); if (g.t >= C.writhes) { this.go(g, 'snake'); e.state = 'chase'; } return true; }
    if (g.mode === 'keep') { e.state = 'recover'; e.landed = true; e.speed = 0; e.t = 1; if (g.t >= C.melts) { this.go(g, 'snake'); e.state = 'chase'; g.next = C.every[1]; } return true; }
    if (g.mode === 'melt') {
      e.state = 'recover'; e.landed = false; e.speed = 0; e.t = 1; e.yaw = turn(e.yaw, to, 5 * DT); if (g.t < C.melts) return true;
      this.go(g, 'man'); g.worn = true; g.own = e.hp; e.hp = C.shape; e.poise = T.enemy.umbra.poise; e.state = 'chase'; e.landed = false; g.next = 0.5; this.say(e, 'rise'); this.tell(2, 'He has your shape, and strikes as you last struck. Cut him down to take back your blood'); return true;
    }
    if (e.act) { /* His teeth have met in him. */ if (e.act.id === 'dart' && e.landed && !this.robbing(e) && here) { g.loot = C.takes; g.parts = 0; P.hp = Math.max(1, P.hp - C.takes); e.act = null; e.struck = false; e.state = 'recover'; this.go(g, 'melt'); this.say(e, 'bite'); s.fight.token = Math.max(s.fight.token, C.melts); this.tell(1, 'A smoke joins you to him. Strike hard before he stands'); return true; } return false; }
    if (e.state === 'idle') { if (d > C.sees || Math.abs(P.p.y - e.p.y) > 4) return true; e.seen = 1; } if (e.state === 'recover') return false; e.state = 'chase'; e.calm += DT; g.next -= DT; this.wait = Math.max(this.wait, 0);
    if (g.next <= 0 && here && d > C.darts[0] && d < C.darts[1] && Math.abs(P.p.y - e.p.y) < 1 && s.fight.token <= 0 && !s.enemies.some(o => o !== e && o.act) && s.world.ray({ ...e.p, y: e.p.y + 0.4 }, { ...P.p, y: P.p.y + 0.4 }) >= 1) { g.next = (C.every[0] + s.rand() * (C.every[1] - C.every[0])) / s.ease; e.yaw = to; s.fight.start(e, 'dart'); return true; }
    // Round him in bends, and never straight at him.
    const near = g.next < 0.4 ? 0.9 : 0, ring = to + g.way * (Math.PI / 2 - Math.max(-0.9, Math.min(1.35, (d - C.r) * 0.45 + near))), want = ring + Math.sin(g.far * C.bends) * C.sways, v = (d > C.r + 4 ? C.runs : C.v) * s.arsenal.slow(e.id), x = e.p.x, z = e.p.z; e.yaw = turn(e.yaw, want, C.turn * DT); const f = fwd(e.yaw), was = s.fight.nudge(e, f.x * v * DT, f.z * v * DT, false, 0.3), gone = Math.hypot(e.p.x - x, e.p.z - z); e.speed = gone / DT; g.far += gone; if ((was !== 'ok' || gone < v * DT * 0.5) && g.t > 0.6) { g.way = -g.way; g.t = 0; } return true;
  }
  /** Another of them has his shape already. */ private robbing(e: Enemy) { return this.s.enemies.some(o => o !== e && thief(o) && o.state !== 'dead' && ['melt', 'man'].includes(this.of_.get(o)?.mode ?? '')); }
  /** Too long: it is his. */
  private keep(e: Enemy, g: Robber) { g.loot = 0; g.last = false; g.worn = false; e.hp = BREED.thief.hp; e.act = null; e.struck = false; this.go(g, 'keep'); this.say(e, 'keep'); this.tell(8, 'What he took he has kept'); }
}
