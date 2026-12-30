import type { V3 } from '../types.ts';
import type { Hit } from '../combat/moves.ts';
import type { Enemy, Sim } from '../sim.ts';
import { DT, clamp, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { BREED } from './moves.ts';

/** `deep`: metres his feet are under the mire's floor. */
export interface Sunk { mode: 'sunk' | 'reach' | 'grip' | 'miss' | 'haul' | 'open' | 'sink'; t: number; deep: number; stir: number; rest: number }
const RUNS = new Set(['chase', 'circle', 'windup', 'strike', 'recover', 'idle', 'stagger']);
export const sullen = (e: Enemy) => e.spawn.breed === 'sullen';

/** "Beneath the water people are who sigh / And make this water bubble at the surface" (7.118-119). They want nothing but that somebody else should be down there too. A hand comes up where Dante stands still and shuts on his ankle. Let it, and it pulls; but he who tears himself loose, or cuts at the hand, has its man out to the waist in the air he would not have. */
export class Sullens {
  /** Who has Dante by the ankle. */ holds: string | null = null; private s: Sim; private of_ = new WeakMap<Enemy, Sunk>(); private told = false; private wait = 1;
  constructor(s: Sim) { this.s = s; }
  reset() { this.of_ = new WeakMap(); this.holds = null; this.wait = 1; }
  of(e: Enemy): Sunk { let g = this.of_.get(e); if (!g) { g = { mode: 'sunk', t: 0, deep: 0, stir: 0, rest: 0 }; this.of_.set(e, g); this.sink(e, g, BREED.sullen.deep); if (!e.common && e.hp === T.enemy.umbra.hp) e.hp = BREED.sullen.hp; } return g; }
  deep(e: Enemy) { return sullen(e) ? this.of_.get(e)?.deep ?? 0 : 0; }
  hidden(e: Enemy) { return sullen(e) && (this.of_.get(e)?.mode ?? 'sunk') === 'sunk'; }
  private mire(p: V3) { return this.s.surfaceAt(p)?.kind === 'mire' || this.s.matter.mud(p); }
  private sink(e: Enemy, g: Sunk, to: number) { e.p.y += g.deep - to; g.deep = to; }
  private say(e: Enemy, as: 'stir' | 'reach' | 'seize' | 'miss' | 'pull' | 'haul' | 'sink') { this.s.emit({ t: 'sullen', p: { ...e.p, y: e.p.y + this.deep(e) }, id: e.id, as }); }
  private go(g: Sunk, mode: Sunk['mode']) { g.mode = mode; g.t = 0; }
  private let_(e: Enemy) { if (this.holds === e.id) this.holds = null; }
  private haul(e: Enemy, g: Sunk) { this.let_(e); this.go(g, 'haul'); e.seen = 1; this.say(e, 'haul'); this.s.hitstop = Math.max(this.s.hitstop, 4); }
  /** Dante tears his foot out, and the other comes with it. */
  torn() { const e = this.s.enemies.find(o => o.id === this.holds); this.holds = null; if (e && e.state !== 'dead') this.haul(e, this.of(e)); }
  /** A stroke of Dante's, at a hand that is out. */
  struck(h: Pick<Hit, 'dmg'>) { const P = this.s.player; for (const e of this.s.enemies) { if (!sullen(e) || e.state === 'dead' || e.state === 'dormant') continue; const g = this.of(e); if ((g.mode === 'reach' && g.t > 0.2 || g.mode === 'grip' || g.mode === 'miss' && g.t < 0.6) && hdist(e.p, P.p) < BREED.sullen.cut) { e.hp = Math.max(1, e.hp - h.dmg * 0.5); this.haul(e, g); } } }
  /** Harm to him. True: it has been taken, and nothing else is to come of it. */
  smitten(e: Enemy, h: { dmg: number }): boolean {
    if (!sullen(e) || e.state === 'dead') return false; const g = this.of(e); if (g.mode !== 'haul' && g.mode !== 'open' && g.mode !== 'sink') return true; e.seen = 1; e.calm = 0;
    if (h.dmg >= e.hp) return false; e.hp -= h.dmg; if (g.mode === 'sink') this.go(g, 'open'); return true;
  }
  /** Once a tick, before they move. */
  step() { this.wait -= DT; const s = this.s; if (this.holds && (s.player.state === 'dead' || s.player.state === 'finish' || s.player.state === 'air' || !s.enemies.some(e => e.id === this.holds && e.state !== 'dead'))) this.holds = null; }
  /** One of them, one tick. True: nothing else is to move it. */
  tick(e: Enemy): boolean {
    if (!sullen(e) || e.state === 'dormant') return false; if (e.state === 'dead') { /* The mire gives up its dead. */ const g = this.of(e); if (!g.deep) return false; e.t += DT; this.sink(e, g, Math.max(0, g.deep - 5 * DT)); return true; } const s = this.s, P = s.player, C = BREED.sullen, g = this.of(e);
    if (!RUNS.has(e.state) || s.arsenal.held(e.id)) { this.let_(e); if (g.deep) this.sink(e, g, 0); g.mode = 'open'; g.t = 0; return false; }
    g.t += DT; g.rest -= DT; e.act = null; e.speed = 0; const x = P.p.x - e.p.x, z = P.p.z - e.p.z, d = Math.hypot(x, z), to = yawOf(x, z), up = e.p.y + g.deep, high = Math.abs(up - P.p.y);
    if (g.mode === 'sunk') {
      e.state = 'idle'; e.seen = 0; if (d > C.wakes || high > 2.5) return true; if ((g.stir -= DT) < 0) { g.stir = clamp(d * 0.16, 0.3, 1) * (0.8 + s.rand() * 0.5); this.say(e, 'stir'); }
      const f = fwd(to), n = { x: e.p.x + f.x * C.swims * DT, y: up, z: e.p.z + f.z * C.swims * DT }, floor = s.world.ground(n.x, n.z, n.y + 0.5, 0.05); if (d > C.near && floor && Math.abs(floor.y - n.y) < 0.4 && this.mire({ ...n, y: floor.y }) && !s.enemies.some(o => o !== e && sullen(o) && o.state !== 'dead' && hdist(o.p, n) < 1.1 && hdist(o.p, n) < hdist(o.p, e.p))) { e.p.x = n.x; e.p.z = n.z; e.p.y = floor.y - g.deep; } e.yaw = to;
      if (g.rest <= 0 && this.wait <= 0 && !this.holds && d < C.reach && high < 0.5 && (P.state === 'ground' || P.state === 'attack') && this.mire(P.p) && !s.enemies.some(o => o !== e && sullen(o) && this.of(o).mode === 'reach')) { this.go(g, 'reach'); this.sink(e, g, C.up); this.say(e, 'reach'); } return true;
    }
    e.state = 'recover'; e.t = 1; e.landed = g.mode !== 'open' && g.mode !== 'haul';
    /* His hand is where the ankle is. */ const near = () => { const go = clamp(d - C.arm, -2.5 * DT, 2.5 * DT); if (d > 0.05 && d < C.grips) { e.p.x += x / d * go; e.p.z += z / d * go; } };
    switch (g.mode) {
      case 'reach': e.yaw = turn(e.yaw, to, 5 * DT); if (g.t > 0.4 && Math.hypot(P.vel.x, P.vel.z) < 0.5) near(); if (g.t < C.shuts) return true;
        if (d < C.grips && high < 0.5 && (P.state === 'ground' || P.state === 'attack' || P.state === 'hurt')) { this.go(g, 'grip'); this.holds = e.id; this.say(e, 'seize'); if (!this.told) { this.told = true; s.tell('A hand has his ankle. {dodge} tears him loose and hauls it out; so does a blow'); } } else { this.go(g, 'miss'); this.say(e, 'miss'); } this.wait = C.every / s.ease; return true;
      case 'grip': e.yaw = turn(e.yaw, to, 8 * DT); near(); if (this.holds !== e.id) { this.go(g, 'sink'); return true; }
        if (g.t >= C.holds) { this.let_(e); this.say(e, 'pull'); s.hurt(C.dmg, { ...e.p, y: up }, 'blow', e.id, { react: 'stagger', way: 'down', push: 0, stop: 2 }); this.go(g, 'miss'); g.t = 0.3; } return true;
      case 'miss': if (g.t >= 0.9) this.under(e, g); return true;
      case 'haul': this.sink(e, g, C.up + (C.out - C.up) * Math.min(1, g.t / 0.3)); if (g.t >= 0.7) this.go(g, 'open'); return true;
      case 'open': if (g.deep !== C.out) this.sink(e, g, C.out); if (g.t >= C.lies) { this.go(g, 'sink'); this.say(e, 'sink'); } return true;
      case 'sink': if (g.t > 0.35) this.sink(e, g, Math.max(g.deep, C.out + (C.deep - C.out) * Math.min(1, (g.t - 0.35) / 0.65))); if (g.t >= 1) this.under(e, g); return true;
    }
  }
  private under(e: Enemy, g: Sunk) { this.go(g, 'sunk'); this.sink(e, g, BREED.sullen.deep); g.rest = BREED.sullen.rests; e.state = 'idle'; }
}
