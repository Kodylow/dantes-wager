import type { V3 } from '../types.ts';
import type { Hit } from '../combat/moves.ts';
import type { Enemy, Sim } from '../sim.ts';
import { DT, angDiff, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { BREED } from './moves.ts';

interface Sore { nest: boolean; was: number; way: number; past: boolean; t: number; about: number; shun: number; /** Metres gone, for his feet. */ far: number; /** Seconds since he last lashed out with Dante near. */ dry: number }
/** Hornets that have nobody. `at`: whom they are after. `shy`: whom they have just lost, and for how long. */
export interface Swarm { id: string; p: V3; left: number; at: string | null; shy: string | null; quiet: number; next: number; sting: number }
const RUNS = new Set(['chase', 'circle', 'windup', 'strike', 'recover', 'idle']);
export const stung = (e: Enemy) => e.spawn.breed === 'stung';

/** "These miscreants, who never were alive, / Were naked, and were stung exceedingly / By gadflies and by hornets that were there" (3.64-66). They run because it is worse to stand. Cut one, and what stings him leaves him, and wants whoever is nearest; and that need not be Dante. */
export class Stings {
  readonly all: Swarm[] = []; private s: Sim; private of_ = new WeakMap<Enemy, Sore>(); private told = false; private wait = 1.2; private n = 0;
  constructor(s: Sim) { this.s = s; }
  reset() { this.all.length = 0; this.of_ = new WeakMap(); this.wait = 1.2; }
  of(e: Enemy): Sore { let q = this.of_.get(e); if (!q) { q = { nest: true, was: e.hp, way: e.yaw, past: false, t: 0, about: 0, shun: 0, far: 0, dry: 0 }; this.of_.set(e, q); } return q; }
  private say(p: V3, id: string, as: 'loose' | 'sting' | 'turn' | 'scatter') { this.s.emit({ t: 'swarm', p: { ...p }, id, as }); }
  private spill(e: Enemy, q: Sore) { q.nest = false; const w: Swarm = { id: `${e.id}-swarm-${++this.n}`, p: { x: e.p.x, y: e.p.y + 1.3, z: e.p.z }, left: BREED.stung.lives, at: null, shy: e.id, quiet: BREED.stung.loses, next: 0, sting: 0.6 }; this.all.push(w); this.say(w.p, w.id, 'loose'); if (!this.told) { this.told = true; this.s.tell('His hornets want whoever is nearest. Let that be somebody else'); } }
  /** Whoever is nearest to them now. */
  private near(w: Swarm): { id: string; p: V3 } | null {
    const s = this.s, C = BREED.stung; let best: { id: string; p: V3 } | null = null, bd = C.smells as number; const see = (id: string, p: V3) => { if (id === w.shy && w.quiet > 0 || Math.abs(p.y + 1.2 - w.p.y) > 5) return; const d = hdist(p, w.p) - (id === w.at ? C.keeps : 0); if (d < bd) { bd = d; best = { id, p }; } };
    if (s.player.state !== 'dead' && s.player.state !== 'finish') see('hero', s.player.p); for (const e of s.fight.live()) if (!(stung(e) && this.of(e).nest)) see(e.id, e.p); return best;
  }
  /** A wide or a strong stroke of Dante's goes through them; a burning blade ends them. */
  struck(h: Pick<Hit, 'poise' | 'way'>) { const P = this.s.player, C = BREED.stung; for (const w of this.all) if (hdist(w.p, P.p) < C.sweeps && Math.abs(w.p.y - P.p.y - 1.2) < 2) { const k = this.s.arsenal.lit > 0 ? 99 : h.way === 'round' || h.poise >= T.guard.breaks ? C.beats : C.beats * 0.3; w.left -= k; this.say(w.p, w.id, 'scatter'); } }
  /** Once a tick, before they move. */
  step() {
    const s = this.s, P = s.player, C = BREED.stung; if (!this.all.length && !s.level.enemies.some(e => e.breed === 'stung')) return; this.wait -= DT;
    for (const e of s.enemies) if (stung(e) && e.state !== 'dormant') { const q = this.of(e); if (q.nest && e.hp < q.was - 0.5) this.spill(e, q); q.was = e.hp; }
    for (const w of this.all) {
      w.left -= DT; w.next -= DT; if ((w.quiet -= DT) <= 0) w.shy = null; if (w.left <= 0) { this.say(w.p, w.id, 'scatter'); continue; }
      if (w.next <= 0 || !w.at) { w.next = 0.25; const was = w.at, b = this.near(w); w.at = b?.id ?? null; if (w.at && was && w.at !== was) this.say(w.p, w.id, 'turn'); }
      const o = w.at === 'hero' ? P : s.enemies.find(e => e.id === w.at); if (!o || o.state === 'dead') { w.at = null; continue; }
      const x = o.p.x - w.p.x, y = o.p.y + 1.35 - w.p.y, z = o.p.z - w.p.z, d = Math.max(1e-6, Math.hypot(x, y, z)), v = Math.min(d / DT, C.flies * Math.min(1, 0.35 + d)); w.p.x += x / d * v * DT; w.p.y += y / d * v * DT; w.p.z += z / d * v * DT;
      if (w.at === 'hero' && P.state === 'dodge' && d < 1.8) { w.shy = 'hero'; w.quiet = C.loses; w.at = null; w.next = 0; continue; }   // rolled out from under them
      if ((w.sting -= DT) > 0 || d > 0.75) continue; w.sting = C.every; this.say(w.p, w.id, 'sting');
      if (w.at === 'hero') s.hurt(C.dmg, { ...w.p }, 'blow', w.id, { react: 'turned', way: 'thrust', push: 0, stop: 1 }); else { const e = o as Enemy; s.fight.wear(e, C.bites, 16); if (!e.common && e.hp > 0 && !e.act && (e.state === 'chase' || e.state === 'circle')) { e.state = 'stagger'; e.t = C.flinch; } if (e.common) s.fight.wear(e, 99, 9); }
    }
    for (let i = this.all.length - 1; i >= 0; i--) if (this.all[i]!.left <= 0) this.all.splice(i, 1);
  }
  /** One of them, one tick. True: nothing else is to move it. */
  tick(e: Enemy): boolean {
    if (!stung(e) || e.state === 'dormant' || e.state === 'dead') return false; const s = this.s, P = s.player, C = BREED.stung, q = this.of(e);
    if (!RUNS.has(e.state) || e.state === 'recover' && !e.act || s.arsenal.held(e.id)) { q.way = e.yaw; q.past = false; q.t = 0; q.dry = 0; return false; } const d = hdist(e.p, P.p), to = yawOf(P.p.x - e.p.x, P.p.z - e.p.z);
    if (e.state === 'idle') { if (d > 20 || Math.abs(e.p.y - P.p.y) > 4) return false; e.state = 'chase'; e.seen = 1; } if (e.act) return false; e.state = 'chase'; e.calm += DT; q.t += DT; const off = angDiff(to, q.way); /* Two who keep their distance would go round each other for ever: then he makes straight for him. */ if (d < C.wide) q.dry += DT; const mad = q.dry > C.dry && d > C.lash[0]; if (mad) q.past = false;
    // At him, past him, and on; he can no more stop than turn round.
    if (q.past) { if (d > C.wide || q.t > C.by) { q.past = false; q.t = 0; } } else if (mad) q.way = turn(q.way, to, C.turn * 2 * DT); else if (d < 1.9 || Math.abs(off) > 1.6 && d < 4) { q.past = true; q.t = 0; } else q.way = turn(q.way, to + (e.side || 1) * (d > 5 ? 0.12 : 0.3), (d > 5 ? C.turn : C.turn * 0.4) * DT);
    if (q.shun > 0) { q.shun -= DT; q.way = q.about; } const f = fwd(q.way), v = C.v * (mad ? C.mad : q.nest ? 1 : C.eased) * s.arsenal.slow(e.id), x = e.p.x, z = e.p.z; s.fight.nudge(e, f.x * v * DT, f.z * v * DT, false, 0.35); const gone = Math.hypot(e.p.x - x, e.p.z - z); e.speed = gone / DT; q.far += gone; e.yaw = turn(e.yaw, q.way, 9 * DT); if (gone < v * DT * 0.6) { q.about = q.way + (e.side || 1) * (0.6 + s.rand() * 0.5); q.way = q.about; q.shun = 0.35; }
    if (!q.past && this.wait <= 0 && d < C.lash[1] && d > C.lash[0] && Math.abs(angDiff(to, e.yaw)) < 0.5 && Math.abs(e.p.y - P.p.y) < 1 && P.state !== 'dead' && P.state !== 'finish' && !s.enemies.some(o => o !== e && o.act)) { s.fight.start(e, 'lash'); q.past = true; q.t = 0; q.dry = 0; this.wait = (C.again[0] + s.rand() * (C.again[1] - C.again[0])) / s.ease; } return true;
  }
}
