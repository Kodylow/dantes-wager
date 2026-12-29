/** Five kinds of player. Each presses the same Input a person does and never writes to the sim. */
import { Bot, EXPERT, NOVICE } from '../../src/bot/bot.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { NO_INPUT, type Input } from '../../src/sim/types.ts';
import { DT, hdist, rng } from '../../src/sim/math.ts';

export const KINDS = ['expert', 'novice', 'sprinter', 'wanderer', 'masher'] as const;
export type Kind = typeof KINDS[number];
export const ABOUT: Record<Kind, string> = {
  expert: 'plays the route cleanly; must always finish',
  novice: 'misses half its parries and answers threats 0.15 s late',
  sprinter: 'runs past every fight, and goes back only for one that locks the way',
  wanderer: 'strays from the route, drops off ledges, stands still to look',
  masher: 'follows the route while pressing random buttons',
};
export interface Player { bot: Bot; think(): Input }

class Expert implements Player {
  bot: Bot;
  constructor(sim: Sim, seed: number) { this.bot = new Bot(sim, EXPERT, seed); }
  think() { return this.bot.think(); }
}
class Novice implements Player {
  bot: Bot; private sim: Sim; private late: Input[] = [];
  constructor(sim: Sim, seed: number) { this.sim = sim; this.bot = new Bot(sim, NOVICE, seed); }
  think() {
    const now = this.bot.think(); if (!this.sim.inCombat) { this.late = []; return now; }
    this.late.push(now); return this.late.length > 9 ? this.late.shift()! : NO_INPUT;
  }
}
class Sprinter implements Player {
  bot: Bot; private sim: Sim; private view: Sim; private seed: number; private hunt: string | null = null; private hunts = 0; private far = 0; private goal = -1;
  constructor(sim: Sim, seed: number) {
    this.sim = sim; this.seed = seed; const self = this;
    // The bot sees the real sim, minus enemies, until something bars the way.
    this.view = Object.create(sim, { enemies: { get: () => self.fights() ? sim.enemies : [] } });
    this.bot = new Bot(this.view, EXPERT, seed);
  }
  /** Nowhere further to run: the bot stops counting itself stuck once its route is done. */
  private get arrived() { return this.bot.i >= this.sim.level.route.length; }
  private fights() { return !!this.bot && (!!this.hunt || this.bot.stuck > 2.5 || this.arrived); }
  think() {
    const s = this.sim; this.far = Math.max(this.far, this.bot.i);
    if (this.hunt && s.groupCleared(this.hunt)) this.hunt = null;
    // After a death the bot rejoins near its checkpoint, but only at points it already counts as passed.
    if (s.player.state === 'dead' && this.bot.i < this.far) { this.hunt = null; this.aim(this.far); }
    if ((this.bot.stuck > 5 || this.arrived && !s.inCombat) && s.player.state === 'ground' && this.hunts < 8) this.goBack();
    const last = s.level.route.at(-1); // a fight can carry it off the last point, and the bot stops there for good
    if (last && this.arrived && !s.inCombat && s.player.state === 'ground' && hdist(last.p, s.player.p) > 1.5) { this.bot = new Bot(this.view, EXPERT, ++this.seed).resume(this.bot, s.level.route.length - 1); }
    // The bot ignores a sleeping enemy, so walk up to the one being hunted.
    const P = s.player, prey = this.hunt && P.state === 'ground' ? s.enemies.find(e => e.spawn.group === this.hunt && e.state === 'idle' && hdist(e.p, P.p) < 12 && Math.abs(e.p.y - P.p.y) < 1) : undefined;
    if (prey) { const d = hdist(prey.p, P.p) || 1; return { ...NO_INPUT, mx: (prey.p.x - P.p.x) / d, mz: (prey.p.z - P.p.z) / d, attack: d < 2 && s.tick % 4 < 2 }; }
    const i = this.bot.i, inp = this.bot.think();
    if (this.goal >= 0 && this.bot.i > i) { if (i > this.goal && this.hunt) this.aim(i - 1); else this.goal = -1; }
    return { ...inp, sprint: true };
  }
  private aim(i: number) { this.bot = new Bot(this.view, EXPERT, ++this.seed).resume(this.bot, i); }
  /** Something is locked: retrace the route, point by point, towards a living enemy who holds a trigger shut. */
  private goBack() {
    const s = this.sim, held = new Set(s.level.triggers.filter(t => t.cleared && !s.fired.has(t.id)).map(t => t.cleared)), foe = s.enemies.find(e => held.has(e.spawn.group) && e.state !== 'dead' && e.state !== 'dormant'); if (!foe) return;
    const now = Math.min(this.bot.i, s.level.route.length - 1), d = (k: number) => { const w = s.level.route[k].p; return hdist(w, foe.p) + Math.abs(w.y - foe.p.y) * 4; }; let best = 0;
    for (let k = 0; k <= now; k++) if (d(k) < d(best)) best = k;
    this.hunts++; this.hunt = foe.spawn.group; this.goal = best; this.aim(Math.max(best, now - 1));
  }
}
class Wanderer implements Player {
  bot: Bot; private sim: Sim; private seed: number; private r: () => number; private t = 0; private until = 5; private mode: 'route' | 'stray' | 'rest' = 'route'; private dx = 0; private dz = 0; private retries = 0; private far = 0;
  constructor(sim: Sim, seed: number) { this.sim = sim; this.seed = seed; this.r = rng(seed * 7919 + 1); this.bot = new Bot(sim, EXPERT, seed); }
  think(): Input {
    const s = this.sim, P = s.player; this.t += DT;
    if (this.bot.i > this.far) { this.far = this.bot.i; this.retries = 0; }
    const wp = s.level.route[this.bot.i], aboard = wp?.mode === 'ride' && P.on?.id === wp.on; // nobody wanders off a boat under way
    if (s.inCombat || aboard || P.state === 'dead') { if (this.mode !== 'route') this.back(); return this.bot.think(); }
    if (this.mode === 'route') {
      if (this.bot.stuck > 5 && P.state === 'ground' && this.retries < 6) { this.retries++; this.back(this.retries); }
      if (this.t > this.until && P.state === 'ground' && this.retries < 6) {
        this.t = 0; if (this.r() < 0.3) { this.mode = 'rest'; this.until = 2 + this.r() * 5; }
        else { this.mode = 'stray'; this.until = 0.6 + this.r() * 1.8; const a = this.r() * Math.PI * 2; this.dx = Math.cos(a); this.dz = Math.sin(a); }
      } else return this.bot.think();
    }
    if (this.t > this.until && P.state === 'ground') { this.back(); return this.bot.think(); }
    if (this.mode === 'rest' || P.state !== 'ground') return NO_INPUT;
    // A curious person looks before stepping off: drops under 4 m only.
    const g = s.world.ground(P.p.x + this.dx, P.p.z + this.dz, P.p.y + 0.5);
    if (!g || g.y < P.p.y - 4) { this.t = this.until; return NO_INPUT; }
    return { ...NO_INPUT, mx: this.dx, mz: this.dz };
  }
  /** Rejoin at a route point already passed, as a person retraces their steps; each retry goes further back. */
  private back(skip = 0) {
    const s = this.sim, P = s.player.p, i = this.bot.i;
    const near = s.level.route.map((w, k) => ({ k, d: hdist(w.p, P) + Math.abs(w.p.y - P.y) * 4 })).filter(o => o.k <= i).sort((a, b) => a.d - b.d);
    this.bot = new Bot(s, EXPERT, ++this.seed).resume(this.bot, near.length ? near[skip % near.length].k : i);
    this.mode = 'route'; this.t = 0; this.until = 4 + this.r() * 6;
  }
}
const BUTTONS = (Object.keys(NO_INPUT) as (keyof Input)[]).filter(k => typeof NO_INPUT[k] === 'boolean' && k !== 'sprint');
class Masher implements Player {
  bot: Bot; private r: () => number; private t = 0; private press: keyof Input | null = null; private veer = 0;
  constructor(sim: Sim, seed: number) { this.r = rng(seed * 104729 + 3); this.bot = new Bot(sim, EXPERT, seed); }
  think(): Input {
    const inp = this.bot.think();
    if (--this.t <= 0) { this.t = 6 + this.r() * 40; this.press = this.r() < 0.5 ? BUTTONS[Math.floor(this.r() * BUTTONS.length)] : null; this.veer = this.r() < 0.2 ? (this.r() - 0.5) * 1.6 : 0; }
    const c = Math.cos(this.veer), n = Math.sin(this.veer), out: Input = { ...inp, mx: inp.mx * c - inp.mz * n, mz: inp.mx * n + inp.mz * c };
    if (this.press) Object.assign(out, { [this.press]: Math.floor(this.t) % 4 < 2 });
    return out;
  }
}
export const PLAYERS: Record<Kind, new (sim: Sim, seed: number) => Player> = { expert: Expert, novice: Novice, sprinter: Sprinter, wanderer: Wanderer, masher: Masher };
