import type { Enemy, Sim } from '../sim.ts';
import { DT, angDiff, fwd, hdist, turn, yawOf } from '../math.ts';
import { BREED } from './moves.ts';

/** `open`: how much of his life stands open in the wound, and can come back. `since`: seconds since he was last cut. `torn`: seconds in which it will not close. */
export interface Cleft { mode: 'fight' | 'walk' | 'close'; t: number; was: number; open: number; since: number; torn: number; way: number; /** Turned aside by a wall: which way, and for how long yet. */ about: number; shun: number; /** Metres gone, for his feet. */ far: number }
const RUNS = new Set(['chase', 'circle', 'windup', 'strike', 'recover', 'idle']);
export const cloven = (e: Enemy) => e.spawn.breed === 'cloven';

/** "A devil is behind here, who doth cleave us / Thus cruelly ... / By reason that our wounds are closed again / Ere any one in front of him repass" (28.37-42). Let alone, he turns his back, goes his round, holding himself shut, and is whole. Cut on that walk he stays as he is; and a blow straight down finds the old place, and it is long in closing. */
export class Clefts {
  private s: Sim; private of_ = new WeakMap<Enemy, Cleft>(); private told = false;
  constructor(s: Sim) { this.s = s; }
  reset() { this.of_ = new WeakMap(); }
  of(e: Enemy): Cleft { let c = this.of_.get(e); if (!c) { c = { mode: 'fight', t: 0, was: e.hp, open: 0, since: 9, torn: 0, way: e.yaw, about: 0, shun: 0, far: 0 }; this.of_.set(e, c); } return c; }
  private say(e: Enemy, as: 'walk' | 'torn' | 'shut') { this.s.emit({ t: 'cleft', p: { ...e.p, y: e.p.y + 1.25 }, id: e.id, as }); }
  /** Once a tick, before they move: what has been cut open since. */
  step() {
    const s = this.s, C = BREED.cloven; for (const e of s.enemies) {
      if (!cloven(e) || e.state === 'dormant' || e.state === 'dead') continue; const c = this.of(e); c.since += DT; c.torn = Math.max(0, c.torn - DT); const cut = c.was - e.hp;
      if (cut > 0.5) { c.open += cut; c.since = 0; const walked = c.mode !== 'fight', down = e.pain?.way === 'down' && e.pain.t < 0.05; if (walked || down) { c.torn = C.torn; this.say(e, 'torn'); if (walked) { c.mode = 'fight'; c.t = 0; const more = Math.min(cut * C.more, e.hp - 1); if (more > 0) { e.hp -= more; c.open += more; } } } } c.was = e.hp;
    }
  }
  /** One of them, one tick. True: nothing else is to move it. */
  tick(e: Enemy): boolean {
    if (!cloven(e) || e.state === 'dormant' || e.state === 'dead') return false; const s = this.s, P = s.player, C = BREED.cloven, c = this.of(e);
    if (!RUNS.has(e.state) || s.arsenal.held(e.id)) { c.mode = 'fight'; c.t = 0; return false; }
    if (c.mode === 'fight') {
      if (e.act || e.state === 'idle' || e.state === 'recover' || c.open < C.least || c.since < C.waits || c.torn > 0 || s.enemies.some(o => o !== e && cloven(o) && this.of(o).mode !== 'fight')) return false;
      c.mode = 'walk'; c.t = 0; c.way = yawOf(e.p.x - P.p.x, e.p.z - P.p.z); this.say(e, 'walk'); if (!this.told) { this.told = true; s.tell('He goes his round, and his wounds close. Cut him down before he is back'); }
    }
    c.t += DT; e.calm += DT; e.state = 'recover'; e.t = 1; e.landed = false; e.speed = 0;
    if (c.mode === 'walk') {
      // Away, and then about, so that he comes back to where he was cut.
      const d = hdist(e.p, P.p), out = yawOf(e.p.x - P.p.x, e.p.z - P.p.z); c.way = turn(c.way, out + (e.side || 1) * (d > C.wide ? 1.9 : 0.7), 2.4 * DT); if (c.shun > 0) { c.shun -= DT; c.way = c.about; } const f = fwd(c.way), v = C.v * s.arsenal.slow(e.id), x = e.p.x, z = e.p.z; s.fight.nudge(e, f.x * v * DT, f.z * v * DT, false, 0.4); const gone = Math.hypot(e.p.x - x, e.p.z - z); e.speed = gone / DT; c.far += gone;
      // A wall: along it, then, the way that is open.
      if (gone < v * DT * 0.6) { c.about = c.way + (e.side || 1) * (0.6 + s.rand() * 0.5); c.way = c.about; c.shun = 0.5; }
      e.yaw = turn(e.yaw, c.way, 5 * DT); if (c.t >= C.round) { c.mode = 'close'; c.t = 0; } return true;
    }
    if (c.t - DT < C.shuts && c.t >= C.shuts) { e.hp += c.open; c.was = e.hp; c.open = 0; this.say(e, 'shut'); } if (c.t >= C.closes) { c.mode = 'fight'; c.t = 0; e.state = 'chase'; e.t = 0; } e.yaw += angDiff(yawOf(P.p.x - e.p.x, P.p.z - e.p.z), e.yaw) * Math.min(1, 4 * DT); return true;
  }
}
