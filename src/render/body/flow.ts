/** The sim moves sixty times a second; many screens show 120 pictures, and slow motion shows several of one tick. A body posed by the sim's own clocks would step, stand, step, stand, while the ground and the lens glide past it.
 *  So bodies are handed a look at their fighter in which those clocks run on between ticks, at the pace they last had. Everything else reads straight through, and nothing is written back. */
import type { Enemy, Player } from '../../sim/sim.ts';
import { DT } from '../../sim/math.ts';

/** A clock of the sim, and how fast it has been going. */
class Clock {
  private v = NaN; private tick = -1; private pace = NaN; private stood = false;
  /** What it says `on` seconds after tick `tick`, when it said `v`. `usual`: its pace when it has just been set anew. While it is held it says just that, and the tick that lets go of it starts it again. */
  at(v: number, tick: number, on: number, usual: number, held: boolean) {
    if (tick !== this.tick || v !== this.v) { const n = tick - this.tick, k = n > 0 && n < 5 ? (v - this.v) / (n * DT) : NaN, back = this.stood && v === this.v; /* Any other jump is somebody setting it. */ if (!back && !(held && k === 0) || this.pace !== this.pace) this.pace = Math.abs(k) < 2.5 && k * usual >= 0 && !back ? k : usual; this.v = v; this.tick = tick; this.stood = held; }
    return held ? v : v + this.pace * on;
  }
}
/** A speed of the sim, drawn between the last two ticks, as places are. One that leaps, as at a jump, is there at once: the pose has a cut of its own for that, and half a leap would be two. */
class Glide {
  private was = 0; private v = NaN; private tick = -9;
  at(v: number, tick: number, k: number) { if (tick !== this.tick) { this.was = tick - this.tick < 3 && Math.abs(v - this.v) < 2 ? this.v : v; this.v = v; this.tick = tick; } return this.was + (v - this.was) * k; }
}
/** Which tick was the last, seconds since it, whether the world holds still, and how far places are on their way to it, 0 to 1. The game writes it once a frame. */
export const NOW = { tick: 0, on: 0, k: 1, held: false };
type Keyed = { [k: string]: unknown };
/** `o` with the clocks named in `keys` running on. A look at the same thing is always the same look. */
function look<O extends object>(o: O, keys: Partial<Record<keyof O, (o: O) => number>>, still: () => boolean, more?: (l: Keyed) => void): O {
  const l = Object.create(o) as Keyed;
  for (const k of Object.keys(keys) as (keyof O & string)[]) { const c = new Clock(), usual = keys[k]!; Object.defineProperty(l, k, { get: () => c.at(o[k] as number, NOW.tick, NOW.on, usual(o), NOW.held || still()) }); }
  more?.(l); return l as O;
}
/** A part of a fighter that comes and goes, such as the blow in progress: a new one gets clocks of its own. */
function part<P extends object>(get: () => P | null, keys: Partial<Record<keyof P, (o: P) => number>>, still: () => boolean) { let was: P | null = null, now: P | null = null; return { get: () => { const p = get(); if (p !== was) { was = p; now = p && look(p, keys, still); } return now; } }; }

/** Flesh holds steel back, but does not stop it. While the sim holds the hero at contact his blow creeps on through the body it has met, slow in the middle and quicker at both skins; let go, it gives that time back a little at a time, so that nothing in it ever stands or leaps.
 *  `THROUGH`: seconds of the blow, at its own pace, that lie between the one skin and the other. */
export const THROUGH = 0.022, BACK = 0.16;
/** A quick cut is through in less. The counter is driven in to the hilt while the man hangs on it. */ const QUICKER: Record<string, number> = { riposte: 0.05, light1: 0.012, light2: 0.018, light3: 0.015, sky1: 0.012, sky2: 0.013, sky3: 0.014 };
export class Drag {
  private of: object | null = null; private was = 0; private n = 1; private from = 0; private t0 = 0; private last = 0;
  /** What to add to the blow's clock. `t`: that clock. `still`: ticks he is still to be held. `on`: how far on to the next tick, 0 to 1. */
  at(act: object, t: number, still: number, on: number, deep = THROUGH) {
    if (act !== this.of) { this.of = act; this.was = 0; this.from = this.last = 0; this.t0 = -9; }
    if (still > this.was) { this.from = this.last; this.n = still; this.t0 = t; } this.was = still;
    if (this.t0 < 0) return 0; const q = Math.min(1, Math.max(0, (this.n - still + on) / this.n)), held = still > 0;
    return this.last = held ? this.from + (deep - Math.min(deep, this.from)) * (q + 0.6 * Math.sin(2 * Math.PI * q) / (2 * Math.PI)) : Math.max(this.from, deep) * Math.max(0, 1 - (t - this.t0) / BACK);
  }
}
const up = () => 1, seen = new WeakMap<object, unknown>();
/** His blow, with the drag of what it cuts on its clock. */
function blow(p: Player, get: () => Player['act']) { const drag = new Drag(); let was: object | null = null, now: Player['act'] = null; return { get: () => { const a = get(); if (a !== was) { was = a; now = a && Object.create(a, { t: { get: () => a.t + (p.state === 'attack' || p.sky ? drag.at(a, a.t, p.still, NOW.on / DT, QUICKER[a.id]) : 0) } }) as Player['act']; } return now; } }; }
/** Dante, between ticks. */
export function heroNow(p: Player): Player {
  let l = seen.get(p) as Player | undefined; if (l) return l; const still = () => p.still > 0;
  l = look(p, { t: up, nest: o => o.nest > 0 ? 1 : 0, tumble: o => o.tumble > 0 ? -1 : 0, sinceGuard: up, sinceDodge: up, sinceHurt: up }, still, l => { const v = {}, G = ['x', 'y', 'z'] as const; for (const k of G) { const c = new Glide(); Object.defineProperty(v, k, { get: () => c.at(p.vel[k], NOW.tick, NOW.k) }); } Object.defineProperty(l, 'vel', { value: v }); Object.defineProperty(l, 'act', blow(p, part(() => p.act, { t: up }, still).get)); Object.defineProperty(l, 'ask', part(() => p.ask, { t: up }, still)); Object.defineProperty(l, 'hand', part(() => p.hand, { t: up }, still)); });
  seen.set(p, l); return l;
}
/** A foe, between ticks. Its own clock runs down to the end of what it is doing, but up once it is dead. */
export function foeNow(e: Enemy): Enemy {
  let l = seen.get(e) as Enemy | undefined; if (l) return l; const still = () => e.still > 0;
  l = look(e, { t: o => o.state === 'dead' ? 1 : o.state === 'held' || o.state === 'dormant' ? 0 : -1 }, still, l => { Object.defineProperty(l, 'act', part(() => e.act, { t: up }, still)); });
  seen.set(e, l); return l;
}
