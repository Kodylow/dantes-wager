import { ladder } from '../sim/ladder.ts';
import { flying } from '../sim/breeds/breeds.ts';
import { actOf, LIVE, helpless, impact } from '../sim/combat/fight.ts';
import type { Input, RoutePoint, V3 } from '../sim/types.ts';
import { NO_INPUT } from '../sim/types.ts';
import { Sim, type Enemy, type HazardState, type MoverState } from '../sim/sim.ts';
import { angDiff, clamp, DT, exposed, hdist, inZone, rng, yawOf } from '../sim/math.ts';
import { T } from '../sim/tuning.ts';
import { pupil, ward, wrath } from './casts.ts';
import { goesOn } from './through.ts';

/** skill 1 parries on time; lower skill reacts late or not at all. */
export interface Profile { skill: number; aggression: number }
export const EXPERT: Profile = { skill: 1, aggression: 1 };
export const NOVICE: Profile = { skill: 0.45, aggression: 0.6 };
const ASLEEP = ['dead', 'dormant'], CALM = ['dead', 'dormant', 'idle'];

/** Plays through the same Input a person uses. It may read the sim, but may never write to it. */
export class Bot {
  i = 0; stuck = 0; private best = Infinity; private r: () => number; private r2: () => number; private n = 0; private plan = new Map<string, boolean>();
  /** When a rolling weight last struck him, in ticks of his own; 0 when he has got over it. */ private swept = 0; private sim: Sim; private pr: Profile; private lies: V3[]; private weights: MoverState[]; private cp: V3; private cpI = 0; private waited = 0; private won = 0; private fell = -1; private lull = false;
  constructor(sim: Sim, profile = EXPERT, seed = 7) {
    this.sim = sim; this.pr = profile; this.r = rng(seed); this.r2 = rng(seed * 31 + 977); this.cp = sim.checkpoint; this.weights = sim.movers.filter(m => m.mover.hit);
    this.lies = [...sim.level.solids.filter(s => s.lie).map(s => s.c), ...sim.level.triggers.filter(t => t.lie && t.zone).map(t => t.zone!.c)];
  }
  /** A new bot that takes over from `other` at route point `i`, remembering its last checkpoint and the guardians already beaten: either one new to it would move it to another point. */
  resume(other: Bot, i: number) { this.i = i; this.cpI = Math.min(other.cpI, i); this.cp = other.cp; this.won = other.won; return this; }
  /** Put down at point `i`, where he has not come by himself. */ at(i: number) { this.i = this.cpI = i; this.cp = this.sim.checkpoint; this.best = Infinity; this.stuck = this.waited = 0; this.fell = -1; }
  /** The route point on the way to which he last died, and until when he is going round something. */
  private cost = -1; private died = -9; private round = 0;
  /** How long he has pushed at a wall he can neither climb nor jump, and the route point it stands before. Kills near by do not hide it, as they do `stuck`. */
  private pushed = 0; private about = 1; private walled = -1; private was = { x: 0, z: 0 };
  /** A jump judged by hand is held to the top, as a person would who wants all of it. */
  think(): Input { const inp = this.decide(), P = this.sim.player; if (P.state === 'air' && P.air.hand && P.vel.y > 0) inp.jump = true;
    // Once he has learnt to leap again or run on walls, a press in the air is no longer nothing, and the way round for bots uses neither: there he presses only for the wind (guardians still advise their own climbs).
    if (P.state === 'air' && inp.jump && !this.held && !this.sim.guardians.active && (this.sim.has('leap') || this.sim.has('walls')) && !this.sim.flight.reach({ x: P.p.x, y: P.p.y + 0.9, z: P.p.z }, T.fly.reach)) inp.jump = false; this.held = !!inp.jump; return inp; }
  private held = false;
  private decide(): Input {
    const s = this.sim, P = s.player, inp = { ...NO_INPUT }; this.n++;
    if (P.state === 'dead') { if (this.n - this.died > 1) this.cost = this.i; this.died = this.n; if (s.level.route[this.i]?.mode === 'gust') this.fell = this.i; this.lull = false; this.best = Infinity; this.waited = 0; this.i = Math.min(this.i, this.cpI); return inp; }
    if (s.checkpoint !== this.cp) { this.cp = s.checkpoint; this.cpI = this.i; }
    const won = s.guardians.all.filter(g => g.won).length;
    // A guardian may have carried us far from the route: pick it up at the nearest point still ahead.
    if (won > this.won) { this.won = won; let b = Infinity; s.level.route.forEach((w, i) => { const d = Math.hypot(w.p.x - P.p.x, w.p.y - P.p.y, w.p.z - P.p.z); if (i >= this.i && d < b) { b = d; this.i = i; } }); this.best = Infinity; }
    const told = s.guardians.advise(this.pr.skill, this.n); if (told) { this.stuck = 0; return told; }
    this.steer(inp); this.ward(inp); if (s.strikes.length && this.pr !== NOVICE) /* a novice does not look up */ this.under(inp); if (s.perils.ask && s.perils.left < 0.3 && this.will(`peril ${s.perils.now!.peril.id} ${s.deaths}`)) { inp.attack = inp.heavy = inp.jump = inp.dodge = false; inp[s.perils.ask] = this.n % 2 === 0; } if (s.arsenal.live.length) ward(s, inp, this.n, k => this.will(k)); wrath(s, inp, this.n, this.pr === NOVICE ? 4 : 3); if (s.level.yard) pupil(s, inp, this.n);
    this.flee(inp);
    inp.sense = this.lies.some(p => hdist(p, P.p) < 16);
    return inp;
  }
  /** A blow or a lunge has carried him into a burst of fire: nobody fights on in it. He rolls out by the nearest side that has ground, and the foe can wait. */
  private flee(inp: Input) {
    const s = this.sim, P = s.player; if (P.state === 'air' || P.state === 'climb' || P.state === 'dead') return;
    // One who has eaten too much, dead or about to be: away from him, whoever else is there.
    const b = s.breeds.gorge.bursts().find(b => hdist(b.p, P.p) < b.r + 0.4 && Math.abs(b.p.y - P.p.y) < 2); if (b && this.will(`burst ${Math.round((s.time + b.t) * 2)}`)) { const d = hdist(b.p, P.p) || 1; inp.mx = (P.p.x - b.p.x) / d; inp.mz = (P.p.z - b.p.z) / d; inp.sprint = true; inp.attack = inp.heavy = inp.parry = inp.jump = false; inp.dodge = this.n % 4 === 0; return; }
    if (!s.inCombat) return; const h = s.hazards.find(h => h.phase === 'on' && h.left > 0.15 && h.left < 60 && h.hazard.dps > 40 && s.isOn(h.id) && exposed(P.p, h.hazard)); if (!h) return;
    const z = h.hazard.zone; let best = 0, near = Infinity; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, x = Math.sin(a), y = Math.cos(a); let d = 0.4; while (d < 8 && exposed({ x: P.p.x + x * d, y: P.p.y, z: P.p.z + y * d }, h.hazard)) d += 0.4; const g = s.world.ground(P.p.x + x * (d + 0.5), P.p.z + y * (d + 0.5), P.p.y + 0.5); if (d < near && g && g.y > P.p.y - 0.7 && !s.world.face(P.p, x, y, d)) { near = d; best = a; } }
    if (near > z.h.x + z.h.z + 8) return; inp.mx = Math.sin(best); inp.mz = Math.cos(best); inp.sprint = true; inp.attack = inp.parry = inp.jump = false; inp.dodge = this.n % 4 === 0;
  }
  /** Stand still on purpose: not being stuck, up to a limit. */
  private hold(inp: Input, limit = 60) { inp.mx = inp.mz = 0; inp.sprint = inp.jump = false; this.waited += DT; if (this.waited < limit) this.stuck = 0; else this.stuck += DT; }
  /** Holds he has turned aside to, and those that led nowhere. */
  private holds: { id: string; p: V3; by: number } | null = null; private tried = '';
  private advance() { this.i++; this.best = Infinity; this.stuck = this.waited = 0; }
  private steer(inp: Input) {
    if (this.sim.breeds.talons.load) return this.hung(inp); if (this.wing(inp)) return; if (this.lid(inp)) return;
    if (this.sim.player.state === 'air') { const n = this.sim.enemies.find(e => e.wing?.up && e.wing.mode === 'nest' && LIVE(e)); if (n && this.sim.player.p.y > n.p.y - 4) return this.rise(inp, n.p); }
    const s = this.sim, P = s.player; let wp = s.level.route[this.i]; const hunted = s.chases.some(c => c.on);
    if (s.events.some(e => e.t === 'kill')) { this.best = Infinity; this.stuck = 0; } // a fight moves him off his way
    // What he was waiting for has come, and there is no end to those about him: out through them, also when he has woken further back.
    for (let j = this.i; j < this.i + 6; j++) { const w = s.level.route[j]; if (w?.mode === 'wait' && s.fired.has(w.until!) && s.level.route[j + 1]?.past) { this.i = j; this.advance(); return this.hold(inp); } }
    // He has come down from the leap, if into the middle of them: that is behind him, and after the fight he does not go back to where he landed.
    if (wp?.mode === 'leap' && P.state === 'ground' && hdist(wp.p, P.p) < (wp.r ?? 0.9) && Math.abs(wp.p.y - P.p.y) < 0.8) { this.advance(); wp = s.level.route[this.i]; }
    if (!hunted && !wp?.past && s.can('attack') && P.state !== 'climb' && P.state !== 'move' && s.enemies.some(e => !CALM.includes(e.state) && hdist(e.p, P.p) < (e.hp < T.enemy[e.spawn.kind].hp ? 26 : 14) /* one he has thrown is not yet beaten */ && (flying(e) || Math.abs(e.p.y - P.p.y) < 2.5) && (flying(e) || this.reachable(e)))) return this.fight(inp);
    if (!wp) return;
    const climb = ladder(s, wp);
    if (climb) wp = climb;
    // Thrown down a storey, with his way overhead: he looks about him for holds that lead up, the nearest first, and does not try the same ones twice running.
    if (this.stuck > 3 && !this.holds && P.state === 'ground' && wp.p.y - P.p.y > 4) {
      const up = s.level.solids.filter(h => h.climb && !s.hidden.has(h.id) && h.id !== this.tried && h.c.y + h.h.y - P.p.y > 2.6 && h.c.y + h.h.y < wp.p.y + 1 && h.c.y - h.h.y < P.p.y + 0.6 && hdist(h.c, P.p) < 16 && hdist(h.c, wp.p) < 24).sort((a, b) => hdist(a.c, P.p) - hdist(b.c, P.p))[0];
      if (up) { this.holds = { id: up.id, p: { x: up.c.x, y: up.c.y + up.h.y, z: up.c.z }, by: s.time + 12 }; this.best = Infinity; this.stuck = 0; }
    }
    if (this.holds) {
      const h = this.holds; if (P.state === 'dead' || s.time > h.by || P.state === 'ground' && P.p.y > h.p.y - 0.8) { this.tried = P.p.y > h.p.y - 0.8 ? '' : h.id; this.holds = null; this.best = Infinity; this.stuck = 0; }
      else wp = { p: h.p, mode: 'climb', r: 0.01 };
    }
    // A rolling weight has carried him back along its lane: he takes it up again from the nearest place on his way, not straight up the middle. It can also throw him on past the next corner, and then he does not go back for that: but only where he could walk to the next place in a straight clear line, and there is nothing to do on the way (`ahead`), so that he never misses a door, a fight or a wall by it.
    if (s.events.some(e => e.t === 'knock') && this.weights.some(m => m.on && hdist(m.c, P.p) < 6)) this.swept = this.n; if (this.swept && this.n - this.swept > 75 && P.state === 'ground') { this.swept = 0; let k = this.i; for (let j = Math.max(0, this.i - 6); j <= this.i + 2; j++) { if (j > this.i && !this.ahead(j)) continue; if (hdist(s.level.route[j].p, P.p) < hdist(s.level.route[k].p, P.p) && Math.abs(s.level.route[j].p.y - P.p.y) < 1) k = j; } if (k !== this.i) { this.i = k; this.best = Infinity; this.stuck = 0; return; } }
    // A fight can end on the very thing the way goes on by, already under way: nobody would leap off it to walk back to where the fight began.
    if (P.state === 'ground' && P.on && wp.mode !== 'ride') for (let j = this.i + 1; j <= this.i + 3; j++) { const w = s.level.route[j]; if (w?.mode === 'ride' && w.on === P.on.id && s.movers.some(m => m.solid === w.on && m.on && hdist(P.p, wp.p) > 8)) { this.i = j - 1; this.advance(); return this.hold(inp); } }
    // He missed the leap from what was carrying him and lies far below: he goes back and rides again.
    if (this.stuck > 3 && P.state === 'ground' && wp.p.y - P.p.y > 4 && s.level.route[this.i - 1]?.mode === 'ride') { this.i = Math.max(0, this.i - 2); this.best = Infinity; this.stuck = 0; return inp; }
    if (wp.mode === 'ride') return this.ride(inp, wp.on!, wp.p, wp.r ?? 1);
    const dx = wp.p.x - P.p.x, dz = wp.p.z - P.p.z, d = Math.hypot(dx, dz), dy = wp.p.y - P.p.y, next = s.level.route[this.i + 1];
    if (d < (wp.r ?? 0.9) && Math.abs(dy) < 0.8 && P.state === 'ground') {
      if (wp.mode === 'wait' && !s.fired.has(wp.until!)) { if (P.sink > 0.3) this.sway(inp); else this.hold(inp, 300); return; }
      if (wp.mode === 'warm' && P.cold > 0.02) return this.hold(inp);
      if (wp.mode === 'interact' && s.level.triggers.some(t => t.interact && !t.lie && !s.fired.has(t.id) && t.zone && hdist(t.zone.c, wp.p) < 4)) {
        const p = s.prompt(); if (p && !p.lie) { inp.interact = this.n % 20 < 2; this.hold(inp); return; }
        if ([...s.armed.keys()].length) return this.hold(inp);
      } else { this.advance(); return; }
    }
    // He asked from on top of a stone that lies there: it is done, and there is nothing to climb down for.
    if (wp.mode === 'interact' && d < (wp.r ?? 0.9) && dy < 0 && dy > -2 && P.state === 'ground' && s.level.triggers.some(t => t.interact && s.fired.has(t.id) && t.zone && inZone(P.p, t.zone)) && !s.level.triggers.some(t => t.interact && !t.lie && !s.fired.has(t.id) && t.zone && hdist(t.zone.c, wp.p) < 4)) { this.advance(); return; }
    const m = d + Math.abs(dy); if (m < this.best - 0.05) { this.best = m; this.stuck = 0; } else this.stuck += DT;
    inp.mx = d > 0.05 ? dx / d : 0; inp.mz = d > 0.05 ? dz / d : 0;
    if (P.state === 'climb') {
      const c = P.climb!;
      if (dy > 0.3) {
        if (this.scorched(inp.mx, inp.mz)) return this.hold(inp);
        const a = s.world.along(c.s, c.nx, c.nz, P.p), side = dx * a.tx + dz * a.tz, k = Math.abs(side) > 0.8 ? Math.sign(side) * 0.6 : 0; inp.mx = -c.nx + a.tx * k; inp.mz = -c.nz + a.tz * k; inp.sprint = true;
      } else if (this.cost === this.i && wp.mode === 'run' && dy > -4) { inp.mx = inp.mz = 0; inp.dodge = this.n % 4 === 0; } else inp.jump = this.n % 20 === 0;
      return;
    }
    const pr = s.prompt(); if (wp.mode === 'interact' && pr && !pr.lie) { inp.mx = inp.mz = 0; inp.interact = this.n % 20 < 2; return; }
    if (wp.mode === 'leap') { const l = s.level.leaps.filter(l => inZone(P.p, l.zone)).sort((a, b) => hdist(a.to, wp.p) - hdist(b.to, wp.p))[0]; if (l?.by) { const x = l.by.x - P.p.x, z = l.by.z - P.p.z, r = Math.hypot(x, z) || 1; inp.mx = x / r; inp.mz = z / r; } inp.jump = !!l && this.n % 12 === 0; inp.sprint = !inp.jump; return; }
    if (wp.mode === 'gust' && (P.state === 'ground' || P.state === 'parry')) {
      // Ground a long way below the lip is a fall, not a floor.
      const w = s.windAt(P.p), blows = w.x * dx + w.z * dz > 0, lip = (k: number) => { const g = s.world.ground(P.p.x + inp.mx * k, P.p.z + inp.mz * k, P.p.y + 0.5); return !g || g.y < P.p.y - 5; };
      // A wind that never comes: he has dropped below it, so he takes the road again from the nearest point already passed.
      if (!blows && lip(2) && ((this.waited += DT) > 20 || this.waited > 1 && !s.level.winds.some(q => inZone(P.p, q.zone)))) { let b = 14; for (let j = Math.max(0, this.i - 16); j < this.i; j++) { const q = s.level.route[j].p, k = Math.hypot(q.x - P.p.x, q.z - P.p.z) + Math.abs(q.y - P.p.y) * 2; if (k < b) { b = k; this.i = j; } } this.best = Infinity; this.waited = 0; this.lull = false; }
      if (!blows && lip(2)) { this.lull = true; this.stuck = Math.min(this.stuck, 12); inp.mx = inp.mz = 0; return; }
      // Having died here once, wait for the start of a gust instead of trusting whatever is left of this one.
      if (blows && lip(2) && this.fell === this.i && !this.lull && this.waited < 20) return this.hold(inp);
      // Nor does he trust the last breath of one: what is left must carry him over.
      if (blows && lip(1.7) && this.waited < 20 && s.level.winds.some(q => inZone(P.p, q.zone) && q.period > q.on && s.blowing(q) && q.on - (s.clock + q.phase) % q.period < Math.min(0.7, q.on * 0.35))) return this.hold(inp);
      if (blows && lip(1.7)) inp.jump = this.n % 10 === 0;
    } else if (P.state === 'air') this.lull = false;
    inp.sprint = d > 2.2 || dy > 0.5 || (next !== undefined && wp.mode === 'climb');
    // The brink of a great leap that leads away from where he is going: he steps back from it, and goes down another side.
    const leap = this.stuck > 0.3 && P.state === 'ground' ? s.level.leaps.find(l => inZone(P.p, l.zone) && hdist(l.to, wp.p) > d + 4) : undefined;
    if (leap) { const x = P.p.x - leap.to.x, z = P.p.z - leap.to.z, l = Math.hypot(x, z) || 1; inp.mx = x / l; inp.mz = z / l; inp.sprint = inp.jump = false; }
    else if (this.stuck > 1.5 || dy > 1.1 && d < 2.5) inp.jump = this.n % 30 < 2;
    // What stands between him and a point no higher has cost him his life once, over the top: this time he goes round it.
    if (this.cost === this.i && wp.mode === 'run' && dy < 0.3 && P.state === 'ground') { if (s.world.face(P.p, dx / d, dz / d, 1.4)?.s.climb) this.round = this.n + 50; if (this.n < this.round) { inp.mx = -dz / d; inp.mz = dx / d; inp.jump = false; } }
    if (wp.dash && P.state === 'air' && P.vel.y < 0.5) inp.dodge = this.n % 2 === 0;
    this.footing(inp);
    if (wp.mode === 'run' && wp.past) { // only through a fight that has thrown him off his way: elsewhere a wall may be a door about to open
      const f = s.world.face(P.p, dx / d, dz / d, 1.4)?.s, wall = !!f && !f.climb && f.c.y + f.h.y > P.p.y + 2.6 && d > 1.5; this.pushed = wall && Math.hypot(P.p.x - this.was.x, P.p.z - this.was.z) < 0.02 ? this.pushed + 1 : wall ? this.pushed : 0; this.was = { x: P.p.x, z: P.p.z };
      if (this.pushed > 90) { if (this.walled === this.i) this.about = -this.about; /* that way round led into a corner */ this.walled = this.i; this.pushed = 0; }
      if (this.walled === this.i && P.state === 'ground') { if (wall) this.round = this.n + 20; if (this.n < this.round) { inp.mx = -dz / d * this.about; inp.mz = dx / d * this.about; inp.jump = false; } }
    }
    if (P.state === 'ground' && this.scorched(inp.mx, inp.mz)) this.hold(inp);
    if (P.state === 'ground') this.dodgeWeights(inp);
  }
  /** Adjust for what is underfoot, and jump by hand when sprint is gone. */
  private footing(inp: Input) {
    const s = this.sim, P = s.player; if (P.state !== 'ground') return; const f = s.surfaceAt(P.p), { mx, mz } = inp;
    if (f?.kind === 'ice') { const side = P.vel.x * -mz + P.vel.z * mx; if (Math.abs(side) > 0.6) { inp.mx = mx + mz * side * 0.4; inp.mz = mz - mx * side * 0.4; } }
    if (f?.flow) { const sp = (inp.sprint ? T.sprint : T.walk) * (f.slow ?? T.river.slow); inp.mx = mx - f.flow.x / sp; inp.mz = mz - f.flow.z / sp; }
    const l = Math.hypot(inp.mx, inp.mz); if (l > 1) { inp.mx /= l; inp.mz /= l; }
    if (!s.can('sprint')) { const g = s.world.ground(P.p.x + mx * 0.4, P.p.z + mz * 0.4, P.p.y + 0.5, 0.05); if (!g || g.y < P.p.y - 1.3) inp.jump = this.n % 2 === 0; }
  }
  /** Is there fire just ahead that will not wait for us? */
  private scorched(dx: number, dz: number): boolean {
    const s = this.sim, P = s.player, up = P.state === 'climb'; if (!s.hazards.length || this.waited > 30) return false;
    const at = (k: number): V3 => up ? { x: P.p.x, y: P.p.y + k, z: P.p.z } : { x: P.p.x + dx * k, y: P.p.y + 0.1, z: P.p.z + dz * k };
    const leap = !up && !s.world.ground(P.p.x + dx, P.p.z + dz, P.p.y + 0.5), sp = up ? 3 : 6.5 * (P.surface === 'mire' || P.surface === 'river' ? 0.5 : 1) * (s.can('sprint') ? 1 : 0.5);
    const cross = (h: HazardState) => {
      if (!s.isOn(h.id) || exposed(P.p, h.hazard)) return false;
      const k = [0.5, 1, 1.6, ...(leap ? [2.5, 3.5, 4.5, 5.5, 6.5] : [])].find(q => exposed(at(q), h.hazard)); if (k === undefined || leap && h.hazard.ground) return false;
      let far = k; while (far < 14 && exposed(at(far), h.hazard)) far += 0.4;
      const need = far / sp + 0.35, z = h.hazard; if (h.left === Infinity) return h.phase === 'on' && z.dps * need > P.hp - 15 && P.hp < T.hp;
      const free = h.phase === 'rest' ? h.left + z.warn : h.phase === 'warn' ? h.left : 0;
      return z.rest + z.warn < need ? !(h.phase === 'rest' && h.left > z.rest - 0.1) : free < need;
    };
    return s.hazards.some(cross);
  }
  private backs = 0;
  /** Look a second ahead for rolling weights; keep going if clear, else stand, else step aside. */
  private dodgeWeights(inp: Input) {
    const s = this.sim, P = s.player, near = this.weights.filter(m => m.on && s.world.present(m.solid) && hdist(m.c, P.p) < 24); if (!near.length) return;
    const struck = (x: number, z: number, sp: number, secs: number) => {
      for (let t = 0.05; t <= secs; t += 0.08) for (const m of near) {
        const o = s.world.solid(m.solid)!, c = s.foresee(m.solid, t)!, px = P.p.x + x * sp * t - c.x, pz = P.p.z + z * sp * t - c.z, cos = Math.cos(o.yaw), sin = Math.sin(o.yaw);
        if (c.y + o.h.y > P.p.y + T.step && c.y - o.h.y < P.p.y + T.height && Math.abs(px * cos - pz * sin) < o.h.x + 0.5 && Math.abs(px * sin + pz * cos) < o.h.z + 0.5) return true;
      }
      return false;
    };
    const { mx, mz } = inp, sp = inp.sprint ? T.sprint : T.walk; if (!struck(mx, mz, sp, 1.1)) return;
    // From a corner no way past it may ever be free: after a while he walks back up the road, and comes at it from its middle.
    if (this.waited > 5) this.backs = this.n + 60; const was = s.level.route[this.i - 1]?.p; if (this.n < this.backs && was) { const x = was.x - P.p.x, z = was.z - P.p.z, l = Math.hypot(x, z); this.waited = 0; if (l > 0.8 && Math.abs(was.y - P.p.y) < 1 && !struck(x / l, z / l, T.walk, 0.7)) { inp.mx = x / l; inp.mz = z / l; inp.sprint = inp.jump = false; return; } }
    if (!struck(0, 0, 0, 0.7)) return this.hold(inp);
    for (const a of [0.8, -0.8, 1.57, -1.57, 2.3, -2.3, Math.PI]) {
      const x = mx * Math.cos(a) - mz * Math.sin(a), z = mx * Math.sin(a) + mz * Math.cos(a), g = s.world.ground(P.p.x + x * 2.5, P.p.z + z * 2.5, P.p.y + 0.5);
      if (g && g.y > P.p.y - 0.6 && !struck(x, z, T.sprint, 0.7)) { inp.mx = x; inp.mz = z; inp.sprint = true; inp.jump = false; return; }
    }
  }
  /** Board a mover when it comes within reach, and stay near its middle until its top gets to `to`. */
  private ride(inp: Input, solid: string, to: V3, r: number) {
    const s = this.sim, P = s.player, mine = P.on && P.on.id !== solid ? s.moverOf(P.on.id) : undefined;
    // Any car of a wheel or a chain of boats will do, so long as it too goes by the place to get off.
    if (mine?.on) { const c = s.level.solids.find(q => q.id === mine.solid)!; if (mine.mover.path.some(q => Math.hypot(c.c.x + q.x - to.x, c.c.y + q.y + c.h.y - to.y, c.c.z + q.z - to.z) < 0.6)) solid = mine.solid; }
    const o = s.world.solid(solid)!, top = o.c.y + o.h.y, dx = o.c.x - P.p.x, dz = o.c.z - P.p.z, d = Math.hypot(dx, dz) || 1;
    if (P.state === 'climb') { const c = P.climb!; inp.mx = -c.nx; inp.mz = -c.nz; inp.sprint = true; this.stuck += DT; return; }
    if (P.state !== 'ground') { inp.mx = dx / d; inp.mz = dz / d; return; }
    if (P.on?.id === solid) {
      if (hdist(o.c, to) < r && Math.abs(top - to.y) < 0.6) { this.advance(); return; }
      this.hold(inp); if (d > 0.7) { inp.mx = dx / d; inp.mz = dz / d; } return;
    }
    let gap = d; s.world.tops(P.p.x, P.p.z, 60, (x, _y, z, q) => { if (q === o) gap = Math.hypot(x - P.p.x, z - P.p.z); });
    const rise = top - P.p.y, climbs = o.climb && rise >= 0.9 && o.c.y - o.h.y < P.p.y + 1 && gap < 4.5, onto = rise < 0.9 && rise > -4 && gap < 5.8; if (!climbs && !onto) {
      // Wait at the edge nearest to it, but never where it will come down.
      const x = P.p.x + dx / d * 0.9, z = P.p.z + dz / d * 0.9, g = s.world.ground(x, z, P.p.y + 0.4, 0.05), walk = !!g && Math.abs(g.y - P.p.y) < 0.4 && !s.world.over(solid, x, z, 1);
      this.hold(inp); if (walk) { inp.mx = dx / d; inp.mz = dz / d; } return;
    }
    this.stuck += DT; inp.mx = dx / d; inp.mz = dz / d; inp.sprint = gap > 1; if (climbs) { const g = s.world.ground(P.p.x + dx / d * 0.5, P.p.z + dz / d * 0.5, P.p.y + 0.5, 0.05); inp.sprint = true; inp.jump = (!g || gap < 1.6) && this.n % 4 < 2; }
  }
  /** On the wind, or on the way to it. */
  private wing(inp: Input): boolean {
    const s = this.sim, P = s.player, F = s.flight; let wp = s.level.route[this.i]; if (!wp || wp.mode !== 'fly' && P.state !== 'fly') return false;
    const mid = { x: P.p.x, y: P.p.y + 0.9, z: P.p.z };
    if (P.state !== 'fly') {
      // Go to where a stream passes nearest, favouring one that goes on to the point, and press.
      let to: V3 | null = null, bs = Infinity; for (const a of F.airs) if (s.isOn(a.st.id)) { const q = a.near(mid); if (!q) continue; const on = a.near({ ...wp.p, y: wp.p.y + 0.9 }, Infinity, q.s), k = q.d + (on ? on.d : 30) * 2; if (k < bs) { bs = k; to = a.point(q.s); } }
      if (!to) return false; const dx = to.x - P.p.x, dz = to.z - P.p.z, d = Math.hypot(dx, dz) || 1;
      if (P.state === 'ground') { const g = s.world.ground(P.p.x + dx / d * 0.7, P.p.z + dz / d * 0.7, P.p.y + 0.5, 0.05), near = !!F.reach(mid, T.fly.reach - 0.2); this.stuck += DT; if (near) { inp.jump = this.n % 6 < 2; return true; } if (!g || g.y < P.p.y - 5) inp.jump = this.n % 30 < 2; }
      inp.mx = dx / d; inp.mz = dz / d; inp.sprint = d > 2; return true;
    }
    const a = F.air!, back = (w: RoutePoint) => { const q = a.near({ ...w.p, y: w.p.y + 0.9 }, Infinity, F.s); return !q || q.s <= F.s + 0.5; };
    // Points flown past are done with.
    while (wp?.mode === 'fly' && (Math.hypot(wp.p.x - P.p.x, wp.p.y - P.p.y, wp.p.z - P.p.z) < (wp.r ?? 2.5))) { this.advance(); wp = s.level.route[this.i]; } if (!wp) return true;
    const dx = wp.p.x - P.p.x, dz = wp.p.z - P.p.z, d = Math.hypot(dx, dz) || 1, dy = wp.p.y - P.p.y, m = d + Math.abs(dy); if (m < this.best - 0.05) { this.best = m; this.stuck = 0; } else this.stuck += DT;
    if (wp.mode !== 'fly') {
      const got = d < T.fly.leap.far && F.aim(dx / d, dz / d); if (got && got.ledge && hdist(got.to, wp.p) < 2.5 && Math.abs(got.to.y - wp.p.y) < 1) { inp.mx = dx / d; inp.mz = dz / d; inp.jump = this.n % 4 < 2; return true; }
    }
    const q = a.near({ ...wp.p, y: wp.p.y + 0.9 }, Infinity, F.s);
    if (wp.mode === 'fly' && (back(wp) || q!.d > a.radius + (wp.r ?? 2.5) * 0.8)) { const got = F.aim(dx / d, dz / d); if (got && !got.ledge && hdist(got.to, wp.p) < d) { inp.mx = dx / d; inp.mz = dz / d; inp.jump = this.n % 4 < 2; return true; } }
    // Lean so as to be on the right side when the stream passes the point; hold back while it is far.
    const at = a.point(q?.s ?? F.s), f = a.frame(q?.s ?? F.s, P.yaw), ox = wp.p.x - at.x, oy = wp.p.y + 0.9 - at.y, oz = wp.p.z - at.z, lim = a.radius - 1, fork = F.airs.some(o => o !== a && s.isOn(o.st.id) && (o.near({ ...wp.p, y: wp.p.y + 0.9 }, wp.r ?? 2.5)) && o.near(mid, a.radius)), cl = (x: number) => Math.max(-lim, Math.min(lim, x));
    const side = cl(ox * f.r.x + oy * f.r.y + oz * f.r.z) - F.side, up = cl(ox * f.u.x + oy * f.u.y + oz * f.u.z) - F.up, now = a.frame(F.s, P.yaw), h = Math.hypot(now.t.x, now.t.z), gx = fork ? Math.sign(side) : Math.max(-1, Math.min(1, (side - F.vSide * 0.25) / 1.2)), gy = Math.max(-1, Math.min(1, (up - F.vUp * 0.25) / 1.2));
    const hx = h > 0.05 ? now.t.x / h : -Math.sin(P.yaw), hz = h > 0.05 ? now.t.z / h : -Math.cos(P.yaw); inp.mx = now.r.x * gx + hx * gy; inp.mz = now.r.z * gx + hz * gy; return true;
  }
  /** In a Harpy's claws. Whoever has the wit cuts at her, and lets her come down where she took him; whoever has not is let fall where she nests. */
  /** One of the Entombed has fallen: to his tomb and shut it, unless somebody is about to strike or it is not on this floor. */
  private lid(inp: Input): boolean {
    const s = this.sim, P = s.player; if (!s.level.tombs || P.state === 'dead') return false;
    const g = s.breeds.tombs.all.filter(g => g.who && !g.closing && (g.mode === 'ash' || g.mode === 'stir' || g.mode === 'climb') && Math.abs(g.tomb.c.y - P.p.y) < 2.5).sort((a, b) => hdist(a.tomb.c, P.p) - hdist(b.tomb.c, P.p))[0];
    if (!g || s.fight.live().some(e => (e.act || e.state === 'chase' || e.state === 'circle') && e.state !== 'vault' && hdist(e.p, P.p) < 3.5 && Math.abs(e.p.y - P.p.y) < 2)) return false;
    const dx = g.tomb.c.x - P.p.x, dz = g.tomb.c.z - P.p.z, d = Math.hypot(dx, dz) || 1; inp.mx = dx / d; inp.mz = dz / d; inp.sprint = d > 5; if (s.breeds.tombs.near() && P.state === 'ground') { inp.sprint = false; inp.interact = this.n % 14 < 2; } this.stuck = 0; return true;
  }
  private hung(inp: Input) { const L = this.sim.breeds.talons.load!; this.stuck = 0; if (!L.broken && L.t > 0.5 && this.will(`hung${L.id}${Math.round(this.sim.time - L.t)}`)) inp.attack = this.n % 8 < 2; }
  private sway(inp: Input) { inp.mx = this.n % 90 < 45 ? 1 : -1; this.waited += DT; if (this.waited < 300) this.stuck = 0; }
  /** Parry an arrow about to land, whatever else is going on. */
  private ward(inp: Input) {
    const s = this.sim, P = s.player; if (P.state !== 'ground' && P.state !== 'attack') return;
    // A head that is on its way to him is met as an arrow is, or got out of the way of.
    const e = s.rivals.here, B = e?.rival, H = B?.sent ? B.head : null; if (e && B && H) { const d = hdist(H.p, P.p), sp = Math.hypot(H.v.x, H.v.z) || 1, t = (d - 0.9) / sp, comes = (H.v.x * (P.p.x - H.p.x) + H.v.z * (P.p.z - H.p.z)) / (sp * d || 1) > 0.85, red = B.moves[B.sent!.move]?.tell === 'red'; if (comes && t < (red ? 0.2 : 0.13) && this.will(`head${e.id}${B.r.met}${B.passed}`)) { if (!red && s.can('parry') && P.wrath <= 0) inp.parry = this.n % 2 === 0; else { inp.attack = inp.heavy = false; inp.dodge = this.n % 2 === 0; inp.mx = -H.v.z / sp; inp.mz = H.v.x / sp; } } }
    // A weight that rolls at him goes back where it came from, or he is out of its way.
    for (const w of s.breeds.rolls.all) {
      if (w.mode !== 'loose' || w.by !== 'foe') continue; const d = hdist(w.p, P.p), sp = Math.hypot(w.v.x, w.v.z), t = (d - w.r - T.radius) / (sp || 1); if (sp < 3 || t > 0.13 || t < 0 || Math.abs(w.p.y - P.p.y) > 1.5 || (w.v.x * (P.p.x - w.p.x) + w.v.z * (P.p.z - w.p.z)) / (sp * d || 1) < 0.8) continue;
      if (!this.will(`${w.id} ${Math.round((s.time - w.t) * 4)}`)) continue; inp.attack = inp.heavy = false; if (s.can('parry') && P.wrath <= 0) inp.parry = this.n % 2 === 0; else { inp.dodge = this.n % 2 === 0; inp.mx = -w.v.z / sp; inp.mz = w.v.x / sp; }
    }
    // Out from under the hornets, so that they take somebody else.
    if (s.breeds.sullens.holds && this.will(`ankle ${s.breeds.sullens.holds} ${Math.floor(s.time / 2)}`)) { inp.attack = inp.heavy = false; inp.dodge = this.n % 6 === 0; }
    for (const w of s.breeds.stings.all) if (w.at === 'hero' && hdist(w.p, P.p) < 1.5 && this.will(`hornets ${w.id} ${Math.floor(s.time)}`)) { inp.attack = inp.heavy = false; inp.dodge = this.n % 6 === 0; }
    // A purse is met as an arrow is.
    for (const a of s.breeds.purses.air) {
      if (a.back) continue; const d = hdist(a.p, P.p), sp = Math.hypot(a.v.x, a.v.z), t = (d - T.radius - 0.3) / (sp || 1); if (t > 0.13 || (a.v.x * (P.p.x - a.p.x) + a.v.z * (P.p.z - a.p.z)) / (sp * d || 1) < 0.8 || Math.abs(a.p.y - P.p.y - 0.9) > 1.6) continue;
      if (!this.will('purse' + a.id)) continue; inp.attack = inp.heavy = false; if (s.can('parry') && P.wrath <= 0) inp.parry = this.n % 2 === 0; else inp.dodge = this.n % 2 === 0;
    }
    for (const a of s.arrows) {
      if (a.returned) continue; const d = hdist(a.p, P.p), sp = Math.hypot(a.vel.x, a.vel.z), t = (d - T.arrow.r) / sp; if (t > 0.13 || (a.vel.x * (P.p.x - a.p.x) + a.vel.z * (P.p.z - a.p.z)) / (sp * d || 1) < 0.9) continue;
      if (!this.will('arrow' + a.id)) continue; if (s.can('parry') && P.wrath <= 0) inp.parry = this.n % 2 === 0; else inp.dodge = this.n % 2 === 0;
    }
  }
  /** Out from under what is about to come down on him, at the last moment, as he would from a red blow. */
  private under(inp: Input) {
    const s = this.sim, P = s.player; if (P.state !== 'ground' && P.state !== 'attack') return;
    for (const k of s.strikes) { const left = k.dur - k.t; if (left > 0.2 || left < 0.04 || Math.abs(k.p.y - P.p.y) > 2.5 || Math.hypot(k.p.x - P.p.x - P.vel.x * left, k.p.z - P.p.z - P.vel.z * left) > k.r + 0.1) continue; if (this.dare(`strike ${Math.round((s.time + left) * 10)}`) && this.floored(inp)) { inp.attack = inp.heavy = inp.jump = false; inp.dodge = this.n % 2 === 0; } }
  }
  /** Like `will`, by dice of its own, so that a strike overhead does not change what he does about everything else. */
  private dare(key: string) { let ok = this.plan.get(key); if (ok === undefined) { ok = this.r2() < this.pr.skill; this.plan.set(key, ok); } return ok; }
  /** Floor where a dodge would end, the way he leans: nobody rolls off a ledge to save his skin. */
  private floored(inp: Input) { const P = this.sim.player, l = Math.hypot(inp.mx, inp.mz), x = l > 0.1 ? inp.mx / l : -Math.sin(P.yaw), z = l > 0.1 ? inp.mz / l : -Math.cos(P.yaw); return [1.5, 3, 4.2].every(d => { const g = this.sim.world.ground(P.p.x + x * d, P.p.z + z * d, P.p.y + 1); return g && g.y > P.p.y - 1.2; }); }
  private will(key: string) { let ok = this.plan.get(key); if (ok === undefined) { ok = this.r() < this.pr.skill; this.plan.set(key, ok); } return ok; }
  /** Whether the way from here can go on at place `j`, further on: only running lies between, and he sees it and has floor all the way there. */
  private ahead(j: number) {
    const s = this.sim, R = s.level.route, P = s.player.p, to = R[j]?.p; if (!to || R.slice(this.i, j + 1).some(w => w.mode !== 'run' || w.past)) return false; if (s.world.ray({ ...P, y: P.y + 1 }, { ...to, y: to.y + 1 }) < 1) return false;
    const d = hdist(to, P); let y = P.y; for (let k = 0.5; k < d; k += 0.5) { const g = s.world.ground(P.x + (to.x - P.x) * k / d, P.z + (to.z - P.z) * k / d, y + 0.5); if (!g || Math.abs(g.y - y) > 0.5) return false; y = g.y; } return true;
  }
  /** Floor all the way there, so that chasing a foe never means running off an edge. */
  private reachable(e: Enemy) {
    const P = this.sim.player.p, d = hdist(e.p, P); let y = P.y;
    for (let k = 1; k < d + (flying(e) ? 1 : 0) /* and floor under one that flies: it may hang over nothing */; k++) { const u = Math.min(1, k / d), g = this.sim.world.ground(P.x + (e.p.x - P.x) * u, P.z + (e.p.z - P.z) * u, y + 1.3); if (!g || g.y < y - 1.3) return false; y = g.y; }
    return true;
  }
  /** Wading in: the nearest that is on its feet, a strong blow now and then, and a body to throw when they stand thick. */
  private wade(inp: Input, foes: Enemy[]) {
    const s = this.sim, P = s.player, wise = this.pr.skill >= 0.8, away = (e: Enemy) => hdist(e.p, P.p), few = foes.filter(e => e.common && e.state !== 'held'), tgt = few.filter(e => e.state !== 'launch' && e.state !== 'down').sort((a, b) => away(a) - away(b))[0] ?? few[0] ?? foes[0]; if (!tgt) return;
    const d = away(tgt) || 1; inp.mx = (tgt.p.x - P.p.x) / d; inp.mz = (tgt.p.z - P.p.z) / d; inp.sprint = d > 5; inp.look = yawOf(inp.mx, inp.mz);
    const throng = few.filter(e => away(e) < 5).length, H = P.hand;
    if (H?.element === 'foe') { inp.hand = H.phase !== 'hold' || H.t < 0.45; if (H.phase === 'hold' && H.t > 0.25 && Math.floor(s.time) % 2) { inp.hand = true; inp.attack = this.n % 2 === 0; } return; }
    const beat = P.streak.n % 9; if (wise && throng > 1 && d < 4.5 && P.state !== 'finish' && beat > 2 && beat < 6) { inp.hand = this.n % 14 < 11; if (d < 1.9) inp.mx = inp.mz = 0; return; }
    if (wise && throng > 2 && d > 2 && beat > 6 && P.state !== 'finish' && s.grasp.ready) { inp.hand = this.n % 24 < 12; return; }
    if (d > s.player.streak.tier * 0.8 + 7) return; if (!wise && this.r() > 0.35) return;
    const strong = wise ? throng > 3 && Math.floor(s.time * 1.3) % 3 === 0 || P.streak.tier > 0 && Math.floor(s.time * 1.1) % 3 === 1 : Math.floor(s.time) % 4 === 0;
    if (strong) inp.heavy = this.n % 3 === 0; else inp.attack = this.n % 2 === 0;
  }
  /** Up to a floor that no hand reaches: he stands in the nearest wind that rises beside it, and leans out of it when he is high enough. */
  private rise(inp: Input, to: V3) {
    const s = this.sim, P = s.player, go = (x: number, z: number, near: number) => { const dx = x - P.p.x, dz = z - P.p.z, d = Math.hypot(dx, dz); if (d > near) { inp.mx = dx / d; inp.mz = dz / d; } else inp.mx = inp.mz = 0; inp.sprint = d > 4; };
    if (P.p.y > to.y - 1.4) return go(to.x, to.z, 1);
    const w = s.level.winds.filter(q => q.id && s.isOn(q.id) && q.dir.y > 0.5 && q.zone.c.y + q.zone.h.y > to.y - 3).sort((a, b) => hdist(a.zone.c, to) - hdist(b.zone.c, to))[0]; if (w) { go(w.zone.c.x, w.zone.c.z, 0.4); if (P.state === 'ground' && inZone(P.p, w.zone) && s.blowing(w) && (s.clock + w.phase) % w.period < w.on * 0.4) inp.jump = this.n % 8 < 6; } this.stuck = 0;
  }
  private fight(inp: Input) {
    const s = this.sim, P = s.player, wise = this.pr.skill >= 0.8, away = (e: Enemy) => hdist(e.p, P.p), tap = this.n % 2 === 0; if (P.state === 'finish') return;
    const live = s.enemies.filter(e => !ASLEEP.includes(e.state)).sort((a, b) => away(a) - away(b)), foes = live.filter(e => (e.state === 'launch' || flying(e) && e.p.y - P.p.y < 1.4 || Math.abs(e.p.y - P.p.y) < 2.5) && e.state !== 'fall' && this.reachable(e));
    // A lunge or a charge is a threat from further off, and lands when it arrives.
    const due = (e: Enemy) => { const m = actOf(e)!, h = m.hits[e.act!.n]; return m.warp ? impact(e) : Math.max(impact(e), m.go.from - e.act!.t + Math.max(0, away(e) - h.reach - 0.35) / (m.go.m / Math.max(0.01, m.go.to - m.go.from) || 1)); };
    const reach = (e: Enemy) => { if (flying(e)) return 14; const m = actOf(e)!, h = m.hits[e.act!.n]; return h.reach + T.radius + 0.4 + Math.max(0, m.go.to - e.act!.t > 0 ? m.go.m + m.warp : 0); };
    const threat = live.filter(e => e.act && impact(e) < Infinity && !e.struck && away(e) < reach(e)).sort((a, b) => due(a) - due(b))[0], soon = threat ? due(threat) : 9;
    const seen = threat && this.will(`${threat.id} ${threat.act!.id} ${threat.act!.n} ${Math.round((s.time - threat.act!.t) * 4)}`), red = threat && actOf(threat)!.tell === 'red';
    // Among the many he does not wait for anybody: he goes from one to the next, and steps out only for what is red.
    // One that comes down on him out of the air: the practised strike it as it passes, the rest put up a blade, or do not see it.
    if (threat && flying(threat) && !red) { if (seen && soon < (wise ? 0.16 : 0.13)) { if (wise && this.n % 7 < 2 && P.state !== 'parry') inp.attack = tap; else inp.parry = tap; return; } if (seen && soon < 0.35) return; }
    if (s.enemies.some(e => e.common && LIVE(e) && !flying(e) && away(e) < 9) && !(seen && red && soon < 0.4)) { this.wade(inp, foes); return; }
    // A blow far enough off leaves time for one more cut into an opening; only the practised take it.
    if (seen && (soon < 0.45 || !wise && soon < 0.8)) {
      if (red || !s.can('parry') || P.wrath > 0) { if (soon < 0.15) { const d = away(threat) || 1; inp.mx = -(threat.p.z - P.p.z) / d; inp.mz = (threat.p.x - P.p.x) / d; inp.dodge = tap; } }
      else if (soon < 0.13) inp.parry = tap;
      if (P.sink > 0.4 && soon > 0.3) this.sway(inp); return;
    }
    // Those who mend far over his head are not left to it: up after them on the wind.
    const nest = live.find(e => e.wing?.up && e.wing.mode === 'nest'); if (nest && (nest.p.y - P.p.y > 2.2 || P.state === 'air') && !foes.some(e => !flying(e) && away(e) < 5 && helpless(e))) { this.rise(inp, nest.p); return; }
    const open = (e: Enemy) => helpless(e) || e.state === 'recover' && !e.landed && e.t > 0.15 || !!e.act && e.act.t >= actOf(e)!.open;
    const tgt = foes.find(e => s.breeds.ruleds.limp(e) && away(e) < 7) ?? foes.find(e => (e.state === 'broken' || e.state === 'kneel') && away(e) < 6) ?? foes.find(e => e.state === 'stagger' && away(e) < 5) ?? (wise ? foes.find(e => open(e) && away(e) < T.lunge) : undefined) ?? foes[0]; if (!tgt) return; const d = away(tgt) || 1;
    inp.mx = (tgt.p.x - P.p.x) / d; inp.mz = (tgt.p.z - P.p.z) / d; inp.sprint = d > 6;
    // Out of reach on a ledge above: climb up to it rather than swing at the stone.
    if (s.breeds.ruleds.high(tgt) && !(inp.dodge || inp.parry)) { inp.attack = inp.heavy = false; return; }
    if (tgt.state !== 'launch' && tgt.p.y > P.p.y + 1.5 && d < 4) { inp.jump = this.n % 24 === 0; return; }
    // Under the ledge he stands on: go on over the edge and drop to it.
    if (tgt.state !== 'launch' && tgt.p.y < P.p.y - 1.5 && d < 2.5) { inp.mx = -Math.sin(P.yaw); inp.mz = -Math.cos(P.yaw); return; }
    if (tgt.state === 'broken' || tgt.state === 'kneel') { if (d < T.finish.range) inp.attack = tap; return; }
    // Two in one ice: round to the side of them, and a strong blow between.
    const two = s.breeds.rams.of(tgt); if (two?.bound && two.mode !== 'ram' && two.mode !== 'whirl' && !(inp.dodge || inp.parry)) {
      const x = P.p.x - two.c.x, z = P.p.z - two.c.z, l = Math.hypot(x, z) || 1, off = angDiff(yawOf(x, z), two.yaw), side = Math.abs(Math.sin(off)), way = Math.sin(off) * Math.cos(off) > 0 ? 1 : -1, out = clamp((1.7 - l) * 1.5, -1, 1); if (side < 0.85) { inp.attack = inp.heavy = false; inp.mx = z / l * way + x / l * out; inp.mz = -x / l * way + z / l * out; } else { inp.mx = -x / l; inp.mz = -z / l; inp.attack = false; inp.heavy = tap && (wise || this.will(`seam ${Math.floor(s.time)}`)); } return;
    }
    // Lead: wait for him to swing it, or get behind him, and then a strong blow; and all he has while the man lies under it.
    if (tgt.spawn.breed === 'leaden' && !s.breeds.leads.of(tgt).split && !(inp.dodge || inp.parry)) {
      const L = s.breeds.leads, x = P.p.x - tgt.p.x, z = P.p.z - tgt.p.z, l = Math.hypot(x, z) || 1; inp.attack = inp.heavy = false; if (L.lies(tgt)) { inp.heavy = d < 2.6 && tap; return; }
      if (L.tips(tgt) && d < 2.8) { inp.heavy = tap && (wise || this.will(`tip ${Math.floor(s.time)}`)); return; } const k = clamp((2.5 - l) * 1.2, -1, 1), way = angDiff(yawOf(x, z), tgt.yaw) > 0 ? 1 : -1; if (d < 4) { inp.mx = z / l * way + x / l * k; inp.mz = -x / l * way + z / l * k; } return;
    }
    // Behind his weight nothing reaches him but the weight itself.
    if (s.breeds.rolls.holds(tgt)) { const w = s.breeds.rolls.of(tgt)!, near = hdist(w.p, P.p); if (near < w.r + 1.7) { inp.mx = (w.p.x - P.p.x) / near; inp.mz = (w.p.z - P.p.z) / near; inp.heavy = tap && (wise || this.will(`weight ${Math.floor(s.time)}`)); } return; }
    // A brute is worth hitting only while it rests or after its charge.
    if (wise && !open(tgt) && tgt.spawn.kind === 'brute' && d < 5) { if (P.sink > 0.3) this.sway(inp); else inp.mx = inp.mz = 0; return; }
    if (d >= 3.6) return; if (d < 1.6 && P.sink < 0.3) inp.mx = inp.mz = 0; if (this.r() >= 0.4 * this.pr.aggression) return;
    const crowd = foes.filter(e => away(e) < 3 && !helpless(e)).length, chain = P.state === 'attack' ? P.act?.id : undefined;
    // Heavies break guards and end chains. The practised pick the ending for what is there; others now and then.
    const heavy = wise ? !chain ? !open(tgt) && tgt.spawn.kind === 'umbra' : chain === 'light2' && crowd > 1 || chain === 'light3' && this.will(`end ${Math.floor(s.time)}`) && this.n % 3 === 0 : this.will(`heavy ${Math.floor(s.time)}`) && this.n % 5 === 0;
    if (heavy) inp.heavy = tap; else inp.attack = tap;
  }
}
export interface Run { ok: boolean; time: number; deaths: number; reached: number; total: number; at: { x: number; y: number; z: number }; why: string; cause: string; hash: string; states: Record<string, number>; wrath: number; parries: number }
export function play(sim: Sim, profile = EXPERT, seed = 7, limit = 1800, onTick?: (i: Input) => void): Run {
  const bot = new Bot(sim, profile, seed), states: Record<string, number> = {}; let why = 'time limit', wrath = 0, parries = 0;
  while (sim.time < limit && sim.tick < limit * 90) {
    if (sim.cutscene) { sim.endCutscene(); continue; }
    if (sim.done) { if (goesOn(sim, bot)) continue; why = 'finished'; break; } if (bot.stuck > 14) { why = 'stuck'; break; } if (sim.deaths > 25) { why = 'too many deaths'; break; }
    const inp = bot.think(); onTick?.(inp);
    for (const e of sim.step(inp)) { if (e.t === 'wrath') wrath++; if (e.t === 'parry') parries++; }
    states[sim.player.state] = (states[sim.player.state] ?? 0) + DT;
  }
  const P = sim.player.p, rd = (x: number) => Math.round(x * 100) / 100;
  for (const k in states) states[k] = rd(states[k]);
  return { ok: sim.done, time: rd(sim.time), deaths: sim.deaths, reached: bot.i, total: sim.level.route.length, at: { x: rd(P.x), y: rd(P.y), z: rd(P.z) }, why, cause: sim.cause, hash: sim.hash(), states, wrath, parries };
}
