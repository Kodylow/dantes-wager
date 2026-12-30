/** Five kinds of player. Each presses the same Input a person does and never writes to the sim. */
import { Bot, EXPERT, NOVICE } from '../../src/bot/bot.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { NO_INPUT, type Input, type V3 } from '../../src/sim/types.ts';
import { DT, hdist, rng } from '../../src/sim/math.ts';

export const KINDS = ['expert', 'novice', 'sprinter', 'wanderer', 'masher'] as const;
/** Asked for by name only (`--kind leaper`): the first question for a level when Dante learns a new way to move. */ export const EXTRA = ['leaper'] as const;
export type Kind = typeof KINDS[number] | typeof EXTRA[number];
export const ABOUT: Record<Kind, string> = {
  expert: 'plays the route cleanly; must always finish',
  novice: 'misses half its parries and notices a coming blow 0.15 s late',
  sprinter: 'runs past every fight, and goes back only for one that locks the way',
  wanderer: 'strays from the route, drops off ledges, stands still to look',
  masher: 'follows the route while pressing random buttons',
  leaper: 'strays like the wanderer, but at a run, over edges and walls, with every leap he has learnt',
};
export interface Player { bot: Bot; think(): Input }

class Expert implements Player {
  bot: Bot;
  constructor(sim: Sim, seed: number) { this.bot = new Bot(sim, EXPERT, seed); }
  think() { return this.bot.think(); }
}
/** 0.15 s in ticks. */
const LATE = 9;
class Novice implements Player {
  bot: Bot; private sim: Sim; private began = new Map<string, number>(); private seen: Sim['enemies'] = [];
  constructor(sim: Sim, seed: number) {
    this.sim = sim; const self = this; this.seen = sim.enemies;
    this.bot = new Bot(Object.create(sim, { enemies: { get: () => self.seen } }), NOVICE, seed);
  }
  /** What is late is the noticing, not the hand: a raised arm still looks like a plain advance for the first moments. Delaying the
   *  buttons instead would put every parry after its blow, which is not a slow player but a blind one. */
  think() {
    const now = this.sim.tick;
    this.seen = this.sim.enemies.map(e => {
      if (e.state !== 'windup') { this.began.delete(e.id); return e; }
      if (!this.began.has(e.id)) this.began.set(e.id, now);
      return now - this.began.get(e.id)! < LATE ? Object.create(e, { state: { value: 'chase' } }) as typeof e : e;
    });
    return this.bot.think();
  }
}
class Sprinter implements Player {
  bot: Bot; private sim: Sim; private view: Sim; private seed: number; private hunt: string | null = null; private hunts = 0; private far = 0; private goal = -1;
  constructor(sim: Sim, seed: number) {
    this.sim = sim; this.seed = seed; const self = this;
    // The bot sees the real sim, minus enemies, until something bars the way. Whether a fight is won is still asked of the real one,
    // or a prompt that waits for it would never show.
    this.view = Object.create(sim, { enemies: { get: () => self.fights() ? sim.enemies : [] }, groupCleared: { value: (g: string) => sim.groupCleared(g) }, prompt: { value: () => sim.prompt() } });
    this.bot = new Bot(this.view, EXPERT, seed);
  }
  /** On a boat under way, or told to hold a place, there is nowhere to run; and the bot, waiting on purpose, never counts itself stuck. */
  private get rooted() {
    const s = this.sim, w = s.level.route[this.bot.i], P = s.player; if (w?.mode === 'ride') return P.on?.id === w.on;
    return w?.mode === 'wait' && !s.fired.has(w.until!) && hdist(w.p, P.p) < Math.max(14, w.r ?? 0) && Math.abs(w.p.y - P.p.y) < 2.5;
  }
  /** Nowhere further to run: the bot stops counting itself stuck once its route is done. */
  private get arrived() { return this.bot.i >= this.sim.level.route.length; }
  private fights() { return !!this.bot && (!!this.hunt || this.bot.stuck > 2.5 || this.arrived || this.rooted); }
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
  /** Something is locked: retrace the route, point by point, to the last fight run past that holds a trigger shut; one that holds a trigger here comes first. */
  private goBack() {
    const s = this.sim, now = Math.min(this.bot.i, s.level.route.length - 1), here = s.level.route[now].p, shut = s.level.triggers.filter(t => t.cleared && !t.lie && !s.fired.has(t.id));
    const near = new Set(shut.filter(t => t.zone && hdist(t.zone.c, here) < 10).map(t => t.cleared)), held = new Set(shut.map(t => t.cleared));
    // A group that has not risen yet cannot be fought: what calls it up is another fight, so go for that one.
    for (const g of near) if (s.enemies.some(e => e.spawn.group === g && e.state === 'dormant')) for (const t of shut) if (t.actions.some(a => a.do === 'spawn' && a.group === g)) near.add(t.cleared);
    const at = (p: V3) => { let best = 0, bd = Infinity; for (let k = 0; k <= now; k++) { const w = s.level.route[k].p, d = hdist(w, p) + Math.abs(w.y - p.y) * 4; if (d <= bd) { bd = d; best = k; } } return best; };
    const found = s.enemies.filter(e => held.has(e.spawn.group) && e.state !== 'dead' && e.state !== 'dormant').map(foe => ({ foe, best: at(foe.p), rank: near.has(foe.spawn.group) ? 1 : 0 })).sort((a, b) => b.rank - a.rank || b.best - a.best)[0];
    if (!found) return; const { foe, best } = found;
    this.hunts++; this.hunt = foe.spawn.group; this.goal = best; this.aim(Math.max(best, now - 1));
  }
}
class Wanderer implements Player {
  bot: Bot; protected sim: Sim; private seed: number; protected r: () => number; private t = 0; private until = 5; private mode: 'route' | 'stray' | 'rest' = 'route'; private dx = 0; private dz = 0; private retries = 0; private far = 0;
  constructor(sim: Sim, seed: number) { this.sim = sim; this.seed = seed; this.r = rng(seed * 7919 + 1); this.bot = new Bot(sim, EXPERT, seed); }
  think(): Input {
    const s = this.sim, P = s.player; this.t += DT;
    if (this.bot.i > this.far) { this.far = this.bot.i; this.retries = 0; }
    const wp = s.level.route[this.bot.i], aboard = wp?.mode === 'ride' && P.on?.id === wp.on; // nobody wanders off a boat under way
    if (P.state === 'dead') { if (this.mode !== 'route') { this.mode = 'route'; this.t = 0; this.until = 4 + this.r() * 6; } return this.bot.think(); } // he goes on from where he wakes, not from where the fall ended
    if (s.inCombat || aboard) { if (this.mode !== 'route') this.back(); return this.bot.think(); }
    if (this.mode === 'route') {
      if (this.bot.stuck > 5 && P.state === 'ground' && this.retries < 6) { this.retries++; this.back(this.retries); }
      if (this.t > this.until && P.state === 'ground' && this.retries < 6) {
        this.t = 0; if (this.r() < 0.3) { this.mode = 'rest'; this.until = 2 + this.r() * 5; }
        else { this.mode = 'stray'; this.until = 0.6 + this.r() * 1.8; const a = this.r() * Math.PI * 2; this.dx = Math.cos(a); this.dz = Math.sin(a); }
      } else return this.bot.think();
    }
    // On a wall it strayed onto, the bot knows whether to climb on or let go.
    if (this.t > this.until && (P.state === 'ground' || P.state === 'climb')) { this.back(); return this.bot.think(); }
    if (this.mode === 'stray' && this.leaps) return this.vault(this.dx, this.dz);
    if (this.mode === 'rest' || P.state !== 'ground') return NO_INPUT;
    // A curious person looks before stepping off: drops under 4 m only.
    const g = s.world.ground(P.p.x + this.dx, P.p.z + this.dz, P.p.y + 0.5);
    if (!g || g.y < P.p.y - 4) { this.t = this.until; return NO_INPUT; }
    return { ...NO_INPUT, mx: this.dx, mz: this.dz };
  }
  protected leaps = false; protected vault(_x: number, _z: number): Input { return NO_INPUT; }
  /** Rejoin at a route point already passed, as a person retraces their steps; each retry goes further back. */
  private back(skip = 0) {
    const s = this.sim, P = s.player.p, i = this.bot.i;
    const near = s.level.route.map((w, k) => ({ k, d: hdist(w.p, P) + Math.abs(w.p.y - P.y) * 4 + (i - k) * 0.2 /* a way that comes home to where it began is not begun again */ })).filter(o => o.k <= i).sort((a, b) => a.d - b.d);
    this.bot = new Bot(s, EXPERT, ++this.seed).resume(this.bot, near.length ? near[skip % near.length].k : i);
    this.mode = 'route'; this.t = 0; this.until = 4 + this.r() * 6;
  }
}
/** Wherever it strays it goes at a sprint and jumps, jumps again at the top of the leap, and holds on to any wall it meets: over railings, round gates and up on to what nobody was meant to stand on. */
class Leaper extends Wanderer {
  protected override leaps = true; private n = 0;
  protected override vault(x: number, z: number): Input {
    const P = this.sim.player, k = this.n++; if (P.state === 'climb') return { ...NO_INPUT, mx: x, mz: z, jump: k % 50 < 2 };
    return { ...NO_INPUT, mx: x, mz: z, sprint: true, jump: P.state === 'ground' ? k % 24 < 3 : P.air.wall ? P.t > 0.5 && k % 6 < 2 : !!P.air.wheel || P.vel.y < -3 && this.sim.has('wheel') || P.vel.y < 1.5 && P.air.leap && k % 6 < 2 };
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
export const PLAYERS: Record<Kind, new (sim: Sim, seed: number) => Player> = { expert: Expert, novice: Novice, sprinter: Sprinter, wanderer: Wanderer, masher: Masher, leaper: Leaper };
