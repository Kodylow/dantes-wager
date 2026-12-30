import type { V3 } from '../types.ts';
import type { Enemy, Sim } from '../sim.ts';
import { DT, clamp, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { BREED, BREED_MOVES } from './moves.ts';

/** `up`: metres off the floor he came from. */
export interface Puppet { mode: 'crawl' | 'go' | 'climb' | 'cling' | 'drop' | 'limp' | 'jerk'; t: number; far: number; up: number; next: number; rakes: number; /** Harm taken on the floor since it was last off it. */ taken: number; lives: number; way: number; wall: { p: V3; yaw: number; top: number } | null; from: V3; to: V3 }
const RUNS = new Set(['chase', 'circle', 'windup', 'strike', 'recover', 'idle']);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const ruled = (e: Enemy) => e.spawn.breed === 'ruled';

/** "His body by a demon / Is taken from him, who thereafter rules it, / Until his time has wholly been revolved" (33.130-132). There is no man in it: the man is under the ice already. It goes on all four, up whatever stands, hangs there and looks round, and lets itself fall on Dante. Killed, it drops like a cut puppet, and is pulled up again by the breast, unless somebody strikes it while nobody holds it. */
export class Ruleds {
  private s: Sim; private of_ = new WeakMap<Enemy, Puppet>(); private told = 0;
  constructor(s: Sim) { this.s = s; }
  reset() { this.of_ = new WeakMap(); }
  of(e: Enemy): Puppet { let g = this.of_.get(e); if (!g) { g = { mode: 'crawl', t: 0, far: 0, up: 0, next: 0.2, rakes: 1.5, taken: 0, lives: BREED.ruled.lives, way: e.side > 0 ? 1 : -1, wall: null, from: { ...e.p }, to: { ...e.p } }; this.of_.set(e, g); if (!e.common && e.hp === T.enemy.umbra.hp) e.hp = BREED.ruled.hp; } return g; }
  /** Off the floor, on a wall or in the air. */ high(e: Enemy) { return ruled(e) && ['climb', 'cling', 'drop'].includes(this.of(e).mode) && e.state !== 'dead'; }
  /** On the floor, and nobody holds him. */ limp(e: Enemy) { return ruled(e) && this.of_.get(e)?.mode === 'limp' && e.state !== 'dead'; }
  private go(g: Puppet, mode: Puppet['mode']) { g.mode = mode; g.t = 0; }
  private say(e: Enemy, as: 'climb' | 'loose' | 'land' | 'shaken' | 'limp' | 'jerk' | 'free') { this.s.emit({ t: 'ruled', p: { ...e.p }, id: e.id, as }); }
  /** Killed: it lies like a cut puppet, once, and is not dead. */
  cheats(e: Enemy): boolean {
    if (!ruled(e) || e.state === 'dead') return false; const g = this.of(e), C = BREED.ruled; if (g.lives <= 0) return false; g.lives--; e.hp = 1; e.act = null; e.struck = false; e.seen = 1; e.push = { x: 0, z: 0 }; if (g.mode === 'climb' || g.mode === 'cling' || g.mode === 'drop') this.shake(e, g, 0); else { this.go(g, 'limp'); e.state = 'recover'; e.t = C.lies; e.landed = false; } this.say(e, 'limp'); if (!(this.told & 1)) { this.told |= 1; this.s.tell('What wears him has let go, not left. Strike him while he lies'); } return true;
  }
  /** Harm to him. True: it has been taken, and nothing else is to come of it. */
  smitten(e: Enemy, h: { dmg: number }): boolean {
    if (!ruled(e) || e.state === 'dead') return false; const g = this.of(e), C = BREED.ruled;
    if (g.mode === 'limp') { g.lives = 0; e.hp = Math.min(e.hp, h.dmg); this.say(e, 'free'); return false; }
    if (g.mode === 'jerk') return true;
    if (h.dmg >= e.hp) return this.cheats(e);
    if (g.mode === 'climb' || g.mode === 'cling' || g.mode === 'drop' && e.act && e.act.t < C.goes) { e.hp = Math.max(1, e.hp - h.dmg); this.shake(e, g, C.shaken); return true; }
    /* Cut on the floor, it wants to be off it, and nothing holds it then. */ g.taken += h.dmg; if (g.mode === 'crawl' && g.taken > C.bears && (g.wall = this.stone(e))) { g.taken = 0; this.go(g, 'go'); }
    if (g.mode !== 'go') return false; e.act = null; e.struck = false; e.state = 'chase'; e.hp = Math.max(1, e.hp - h.dmg); this.s.emit({ t: 'hit', p: { ...e.p }, target: e.id, heavy: false, move: 'cast', dmg: h.dmg }); return true;
  }
  /** Off the wall, and hard on the floor. */
  private shake(e: Enemy, g: Puppet, dmg: number) { const f = fwd((g.wall?.yaw ?? e.yaw) + Math.PI); g.wall = null; this.go(g, 'crawl'); g.next = BREED.ruled.every[1]; e.hp = Math.max(1, e.hp - dmg); e.act = null; e.struck = false; e.state = 'launch'; e.t = 9; e.vy = 1; e.lifted = 1; e.hurled = 1; e.push = { x: f.x * 2.4, z: f.z * 2.4 }; this.say(e, 'shaken'); }
  /** Something near that he can go up: how he stands against it, and how high it is. */
  private stone(e: Enemy): Puppet['wall'] {
    const s = this.s, C = BREED.ruled, P = s.player.p; let best: Puppet['wall'] = null, least = 99;
    for (let i = 0; i < 16; i++) { const yaw = i / 16 * Math.PI * 2 + 0.1, f = fwd(yaw), at = (y: number) => { const a = { x: P.x, y: P.y + y, z: P.z }, u = s.world.ray(a, { x: a.x + f.x * C.far, y: a.y, z: a.z + f.z * C.far }); return u >= 1 ? null : u * C.far; };
      const low = at(0.8), top = C.up.find(y => { const u = at(y + 1.7); return u !== null && low !== null && Math.abs(u - low) < 0.6; }); if (low === null || top === undefined || low < C.nigh) continue; const n = low + 0.02 - T.enemy.umbra.r - C.off, p = { x: P.x + f.x * n, y: P.y, z: P.z + f.z * n }, floor = s.world.ground(p.x, p.z, P.y + 0.6, 0.1); if (!floor || Math.abs(floor.y - P.y) > 0.8) continue;
      /* The way he goes there must be open, and nobody else on it. */ if (s.world.ray({ ...e.p, y: e.p.y + 0.6 }, { ...p, y: floor.y + 0.6 }) < 1 || s.enemies.some(o => o !== e && ruled(o) && o.state !== 'dead' && this.of(o).wall && hdist(this.of(o).wall!.p, p) < 3)) continue;
      const d = hdist(e.p, p) + Math.abs(n - 4.5) * 0.7; if (d < least) { least = d; best = { p: { ...p, y: floor.y }, yaw, top }; } }
    return best;
  }
  /** One of them, one tick. True: nothing else is to move it. */
  tick(e: Enemy): boolean {
    if (!ruled(e) || e.state === 'dormant' || e.state === 'dead') return false; const s = this.s, P = s.player, C = BREED.ruled, g = this.of(e);
    if (!RUNS.has(e.state) || s.arsenal.held(e.id)) { if (g.wall && e.state !== 'launch') { g.wall = null; if (g.up > 0.5) { e.state = 'fall'; e.vy = 0; e.from = e.p.y; } } if (e.state === 'stagger' || e.state === 'launch' || e.state === 'down') this.go(g, 'crawl'); return false; }
    g.t += DT; e.calm += DT; const d = hdist(e.p, P.p), to = yawOf(P.p.x - e.p.x, P.p.z - e.p.z), here = P.state !== 'dead' && P.state !== 'finish';
    const crawl = (yaw: number, v: number) => { v *= s.arsenal.slow(e.id); e.yaw = turn(e.yaw, yaw, 7 * DT); const f = fwd(e.yaw), x = e.p.x, z = e.p.z, was = s.fight.nudge(e, f.x * v * DT, f.z * v * DT, false, 0.4), n = Math.hypot(e.p.x - x, e.p.z - z); e.speed = n / DT; g.far += n; return was; };
    if (g.mode === 'limp') { e.state = 'recover'; e.landed = false; e.t = 1; e.speed = 0; if (g.t >= C.lies) { this.go(g, 'jerk'); this.say(e, 'jerk'); } return true; }
    if (g.mode === 'jerk') { e.state = 'recover'; e.landed = true; e.t = 1; e.speed = 0; if (g.t >= 1.1) { e.hp = BREED.ruled.hp * C.again; this.go(g, 'crawl'); g.next = 0.4; e.state = 'chase'; } return true; }
    if (g.mode === 'climb' || g.mode === 'cling') {
      const w = g.wall!; e.state = 'chase'; e.speed = 0; e.p.x = mix(e.p.x, w.p.x, 0.3); e.p.z = mix(e.p.z, w.p.z, 0.3); e.yaw = turn(e.yaw, w.yaw, 12 * DT);
      if (g.mode === 'climb') { g.up = Math.min(w.top, g.up + C.climbs * DT); e.p.y = w.p.y + g.up; if (g.up >= w.top) { this.go(g, 'cling'); if (!(this.told & 2)) { this.told |= 2; s.tell('It hangs there and looks. Whatever reaches it brings it down'); } } return true; }
      if (g.t > C.hangs && here && d < C.leaps && Math.abs(P.p.y - w.p.y) < 2 && !s.enemies.some(o => o !== e && o.act) && s.world.ray({ ...e.p, y: e.p.y + 1 }, { ...P.p, y: P.p.y + 1 }) >= 1) { this.go(g, 'drop'); s.fight.start(e, 'drop'); g.from = { ...e.p }; g.to = { ...P.p }; this.say(e, 'loose'); return true; }
      if (g.t > C.hangs + 5) { g.wall = null; g.next = 3; this.go(g, 'crawl'); e.state = 'fall'; e.vy = 0; e.from = e.p.y; g.up = 0; } return true;
    }
    if (g.mode === 'drop') {
      const A = e.act, m = BREED_MOVES.ruled.drop!, h = m.hits[0]!; if (!A) { this.go(g, 'crawl'); g.wall = null; g.up = 0; return false; } A.t += DT; e.speed = 0;
      if (A.t < m.track) g.to = { ...P.p }; if (A.t >= C.goes * 0.7) e.yaw = turn(e.yaw, yawOf(g.to.x - g.from.x, g.to.z - g.from.z), 14 * DT);
      if (A.t >= C.goes && A.t < h.from) { const u = clamp((A.t - C.goes) / (h.from - C.goes), 0, 1), n = { x: mix(g.from.x, g.to.x, u), y: 0, z: mix(g.from.z, g.to.z, u) }; s.world.push(n, T.enemy.umbra.r, 0.5, 0.1); const floor = s.world.ground(n.x, n.z, g.from.y + 0.5, 0.1)?.y ?? g.to.y; e.p = { x: n.x, z: n.z, y: Math.max(floor, mix(g.from.y, g.to.y, u * u) + Math.sin(u * Math.PI) * 0.7) }; }
      if (A.t < h.from) { e.state = 'windup'; e.t = h.from - A.t; }
      else if (A.t < h.to) { if (A.t - DT < h.from) { g.up = 0; g.wall = null; const f = s.world.ground(e.p.x, e.p.z, e.p.y + 0.6, 0.1); if (f && f.y > e.p.y - 1.2) e.p.y = f.y; this.say(e, 'land'); } e.state = 'strike'; e.t = h.to - A.t; if (!e.struck) s.fight.blow(e, h, m); if (e.act !== A) return true; }
      else { A.n = 1; e.state = 'recover'; e.t = m.dur - A.t; if (A.t < m.open) e.landed = true; else e.landed = false; }
      if (A.t >= m.dur) { e.act = null; e.state = 'chase'; this.go(g, 'crawl'); g.next = C.every[0] + s.rand() * (C.every[1] - C.every[0]); } return true;
    }
    if (e.act) return false; if (e.state === 'recover') return false;
    if (e.state === 'idle') { if (d > C.sees || Math.abs(P.p.y - e.p.y) > 5) return true; e.seen = 1; } e.state = 'chase'; e.seen = 1;
    if (g.mode === 'go') { const w = g.wall!; if (hdist(e.p, w.p) < 0.35) { this.go(g, 'climb'); g.up = 0; this.say(e, 'climb'); return true; } if (crawl(yawOf(w.p.x - e.p.x, w.p.z - e.p.z), C.runs) !== 'ok' && g.t > 0.6 && hdist(e.p, w.p) > 0.9 || g.t > 3.5) { g.wall = null; g.next = 2; this.go(g, 'crawl'); } return true; }
    g.next -= DT; if (g.next <= 0 && here && d < 14) { g.wall = this.stone(e); if (g.wall) { this.go(g, 'go'); return true; } g.next = 1.6; }
    // On the floor: round him sidelong, in, one arm, and off again.
    g.rakes -= DT; if (g.rakes <= 0 && here && d < C.rakes && Math.abs(P.p.y - e.p.y) < 1 && s.fight.token <= 0 && !s.enemies.some(o => o !== e && o.act)) { g.rakes = C.each[0] + s.rand() * (C.each[1] - C.each[0]); e.yaw = to; s.fight.start(e, 'rake'); return true; }
    const want = g.rakes < 0.5 ? to : to + g.way * (Math.PI / 2 + clamp((C.r - d) * 0.5, -1.4, 0.8)), was = d > 1.5 || g.rakes >= 0.5 ? crawl(want, d > C.r + 3 ? C.runs : g.rakes < 0.5 ? C.creeps * 2 : C.creeps) : 'ok'; if (was !== 'ok') { if (g.t > 0.8) { g.way = -g.way; g.t = 0; } } return true;
  }
}
