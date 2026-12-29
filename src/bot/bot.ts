import type { Input } from '../sim/types.ts';
import { NO_INPUT } from '../sim/types.ts';
import { Sim } from '../sim/sim.ts';
import { DT, hdist, rng } from '../sim/math.ts';
import { T } from '../sim/tuning.ts';

/** skill 1 parries on time; lower skill reacts late or not at all. */
export interface Profile { skill: number; aggression: number }
export const EXPERT: Profile = { skill: 1, aggression: 1 };
export const NOVICE: Profile = { skill: 0.45, aggression: 0.6 };

/** Plays through the same Input a person uses. It may read the sim, but may never write to it. */
export class Bot {
  i = 0; stuck = 0; private best = Infinity; private r: () => number; private n = 0; private plan = new Map<string, boolean>();
  private sim: Sim; private pr: Profile;
  constructor(sim: Sim, profile = EXPERT, seed = 7) { this.sim = sim; this.pr = profile; this.r = rng(seed); }
  think(): Input {
    const s = this.sim, P = s.player, inp = { ...NO_INPUT }; this.n++;
    const wp = s.level.route[this.i]; if (P.state === 'dead') { this.best = Infinity; this.resync(); return inp; }
    const foes = s.enemies.filter(e => !['dead', 'dormant', 'idle'].includes(e.state) && hdist(e.p, P.p) < 14 && Math.abs(e.p.y - P.p.y) < 2.5);
    if (foes.length && P.state !== 'climb' && P.state !== 'move') { this.fight(inp); return inp; }
    if (!wp) return inp;
    const dx = wp.p.x - P.p.x, dz = wp.p.z - P.p.z, d = Math.hypot(dx, dz), dy = wp.p.y - P.p.y;
    const next = s.level.route[this.i + 1];
    if (d < (wp.r ?? 0.9) && Math.abs(dy) < 0.8 && P.state === 'ground' && (wp.mode !== 'interact' || !s.prompt()) && !(wp.mode === 'interact' && s.level.triggers.some(t => t.interact && !s.fired.has(t.id) && t.zone && hdist(t.zone.c, wp.p) < 4))) { this.i++; this.best = Infinity; this.stuck = 0; return inp; }
    const m = d + Math.abs(dy); if (m < this.best - 0.05) { this.best = m; this.stuck = 0; } else this.stuck += DT;
    inp.mx = d > 0.05 ? dx / d : 0; inp.mz = d > 0.05 ? dz / d : 0;
    if (P.state === 'climb') {
      const c = P.climb!;
      if (dy > 0.3) { const a = s.world.along(c.s, c.nx, c.nz, P.p), side = dx * a.tx + dz * a.tz, k = Math.abs(side) > 0.8 ? Math.sign(side) * 0.6 : 0; inp.mx = -c.nx + a.tx * k; inp.mz = -c.nz + a.tz * k; inp.sprint = true; }
      else inp.jump = this.n % 20 === 0;
      return inp;
    }
    if (wp.mode === 'interact' && s.prompt()) { inp.mx = inp.mz = 0; inp.interact = this.n % 20 < 2; return inp; }
    if (wp.mode === 'leap') { inp.jump = s.level.leaps.some(l => Math.abs(P.p.x - l.zone.c.x) <= l.zone.h.x && Math.abs(P.p.y - l.zone.c.y) <= l.zone.h.y && Math.abs(P.p.z - l.zone.c.z) <= l.zone.h.z) && this.n % 12 === 0; inp.sprint = !inp.jump; return inp; }
    if (wp.mode === 'gust' && P.state === 'ground') { const w = s.windAt(P.p); if (w.x * dx + w.z * dz <= 0 && !s.world.ground(P.p.x + inp.mx * 2, P.p.z + inp.mz * 2, P.p.y + 0.5)) { this.stuck = Math.min(this.stuck, 12); inp.mx = inp.mz = 0; return inp; } }
    inp.sprint = d > 2.2 || dy > 0.5 || (next !== undefined && wp.mode === 'climb');
    if (this.stuck > 1.5 || dy > 1.1 && d < 2.5) inp.jump = this.n % 30 < 2;
    return inp;
  }
  /** After a respawn, aim for the first route point past the checkpoint. */
  private resync() {
    const s = this.sim, cp = s.checkpoint; let b = 0, bd = Infinity;
    s.level.route.forEach((w, i) => { const d = hdist(w.p, cp) + Math.abs(w.p.y - cp.y) * 2; if (i <= this.i && d < bd) { bd = d; b = i; } }); this.i = b;
  }
  private fight(inp: Input) {
    const s = this.sim, P = s.player;
    const live = s.enemies.filter(e => !['dead', 'dormant'].includes(e.state)).sort((a, b) => hdist(a.p, P.p) - hdist(b.p, P.p));
    const threat = live.find(e => e.state === 'windup' && hdist(e.p, P.p) < 6);
    if (threat) {
      const key = threat.id + Math.round(s.time - threat.t); let ok = this.plan.get(key); if (ok === undefined) { ok = this.r() < this.pr.skill; this.plan.set(key, ok); }
      const ub = T.enemy[threat.spawn.kind].unblockable;
      if (ok) {
        if (ub) { if (threat.t < 0.14) { const d = hdist(threat.p, P.p) || 1; inp.mx = -(threat.p.z - P.p.z) / d; inp.mz = (threat.p.x - P.p.x) / d; inp.dodge = this.n % 2 === 0; } }
        else if (threat.t < 0.12) inp.parry = this.n % 2 === 0;
        return;
      }
    }
    const tgt = live.find(e => e.state === 'stagger') ?? live[0], d = hdist(tgt.p, P.p) || 1;
    inp.mx = (tgt.p.x - P.p.x) / d; inp.mz = (tgt.p.z - P.p.z) / d; inp.sprint = d > 6;
    if (d < 3.4) { if (this.r() < 0.35 * this.pr.aggression) inp.attack = this.n % 2 === 0; if (d < 1.6) inp.mx = inp.mz = 0; }
  }
}
export interface Run { ok: boolean; time: number; deaths: number; reached: number; total: number; at: { x: number; y: number; z: number }; why: string; hash: string; states: Record<string, number>; wrath: number; parries: number }
export function play(sim: Sim, profile = EXPERT, seed = 7, limit = 1800, onTick?: (i: Input) => void): Run {
  const bot = new Bot(sim, profile, seed), states: Record<string, number> = {}; let why = 'time limit', wrath = 0, parries = 0;
  while (sim.time < limit && sim.tick < limit * 90) {
    if (sim.cutscene) { sim.endCutscene(); continue; }
    if (sim.done) { why = 'finished'; break; } if (bot.stuck > 14) { why = 'stuck'; break; } if (sim.deaths > 25) { why = 'too many deaths'; break; }
    const inp = bot.think(); onTick?.(inp);
    for (const e of sim.step(inp)) { if (e.t === 'wrath') wrath++; if (e.t === 'parry') parries++; }
    states[sim.player.state] = (states[sim.player.state] ?? 0) + DT;
  }
  const P = sim.player.p, rd = (x: number) => Math.round(x * 100) / 100;
  for (const k in states) states[k] = rd(states[k]);
  return { ok: sim.done, time: rd(sim.time), deaths: sim.deaths, reached: bot.i, total: sim.level.route.length, at: { x: rd(P.x), y: rd(P.y), z: rd(P.z) }, why, hash: sim.hash(), states, wrath, parries };
}
