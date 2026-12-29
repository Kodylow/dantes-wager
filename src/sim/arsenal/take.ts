import type { Cast, Element } from './types.ts';
import type { V3 } from '../types.ts';
import type { Casts } from './casts.ts';
import type { World } from '../world.ts';
import { angDiff, clamp, DT, fwd, hdist, v, yawOf } from '../math.ts';

/** What a level sets out to be turned: a brazier, a basin, loose stone, a vent, an ice face, a lamp. It is there already; Dante only takes it up.
 *  `mass`: how many times it can be taken before it is empty. `back`: seconds for one to return; 0 never. */
export interface Well { id: string; element: Exclude<Element, 'dark'>; p: V3; r: number; mass: number; back: number; off?: boolean }
export interface WellState { id: string; well: Well; left: number; t: number }
/** What is in the hand. `mass` 1 to 3, `heat` 0 to 1: how lately it burned. */
export interface Held { element: Exclude<Element, 'dark'>; mass: number; heat: number }
/** What could be taken from here. `flying`: it is on its way to him, and catching it is a parry with an open hand. */
export interface Reach { element: Held['element']; p: V3; mass: number; from: string; flying: boolean }
export type Give = 'throw' | 'sweep' | 'set';

export const H = { far: 7, arc: 1.25, max: 3, /** Something flying is noticed this near. */ catch: 4.5 } as const;
const F = (r: number, secs: number, element: Element, o: Partial<Cast> = {}): Cast => ({ element, shape: { kind: 'field', r, secs, every: 0.25 }, dmg: 0, poise: 0, react: 'turned', push: 0, charge: 0.12, ...o });
/** Each element answers a different question. Fire spreads, water undoes, ice holds, stone stops and breaks, wind moves, light opens. `m`: mass. */
export const GIVES: Record<Held['element'], Record<Give, (m: number) => Cast>> = {
  fire: {
    throw: m => ({ element: 'fire', shape: { kind: 'bolt', speed: 17, r: 0.22 + 0.1 * m, life: 1.4 }, dmg: 12 + 9 * m, poise: 18 + 14 * m, react: m > 2 ? 'down' : m > 1 ? 'stagger' : 'flinch', push: 0.4 + 0.6 * m, charge: 0.4 + 0.3 * m, leaves: F(0.8 + 0.4 * m, 5, 'fire', { dmg: 2, charge: 0.2, joins: 4.5, douse: 1.4 }) }),
    sweep: m => ({ element: 'fire', shape: { kind: 'wave', speed: 15, from: 1.6, to: 2.6 + m, len: 3 + m }, dmg: 6 + 4 * m, poise: 10 + 6 * m, react: 'flinch', push: 0.6, charge: 0.35 + 0.2 * m }),
    set: m => F(1.4 + 0.5 * m, 6 + m, 'fire', { dmg: 2, charge: 0.25, joins: 4.5, douse: 1.4 }),
  },
  water: {
    throw: m => ({ element: 'water', shape: { kind: 'bolt', speed: 15, r: 0.26 + 0.1 * m, life: 1.2 }, dmg: 2 + 2 * m, poise: 16 + 14 * m, react: m > 2 ? 'down' : 'stagger', push: 1 + 1.1 * m, charge: 0.6 + 0.3 * m, leaves: F(1.1 + 0.4 * m, 8, 'water', { charge: 0.2, meets: { fire: 'out' } }) }),
    sweep: m => ({ element: 'water', shape: { kind: 'wave', speed: 13, from: 2, to: 3 + m, len: 4 + m }, dmg: 2, poise: 14 + 8 * m, react: m > 2 ? 'down' : 'stagger', push: 1.4 + 0.8 * m, charge: 0.6 + 0.2 * m, meets: { fire: 'out' } }),
    set: m => F(1.6 + 0.6 * m, 10, 'water', { charge: 0.2, meets: { fire: 'out' } }),
  },
  ice: {
    throw: m => ({ element: 'ice', shape: { kind: 'bolt', speed: 19, r: 0.2 + 0.08 * m, life: 1.3 }, dmg: 14 + 8 * m, poise: 18 + 10 * m, react: m > 1 ? 'stagger' : 'flinch', push: 0.5, charge: 0.4 + 0.25 * m }),
    sweep: m => ({ element: 'ice', shape: { kind: 'wave', speed: 14, from: 1.8, to: 2.8 + m, len: 3 + m }, dmg: 5 + 3 * m, poise: 10 + 4 * m, react: 'flinch', push: 0.4, charge: 0.4 + 0.2 * m }),
    set: m => F(1.5 + 0.5 * m, 8, 'ice', { charge: 0.14 }),
  },
  earth: {
    throw: m => ({ element: 'earth', shape: { kind: 'bolt', speed: 14, r: 0.26 + 0.11 * m, life: 1.5 }, dmg: 16 + 12 * m, poise: 42 + 24 * m, react: m > 1 ? 'down' : 'stagger', push: 1.4 + 0.9 * m, charge: 0 }),
    sweep: m => ({ element: 'earth', shape: { kind: 'wave', speed: 11, from: 1.6, to: 2.2 + 0.6 * m, len: 3 + m }, dmg: 8 + 4 * m, poise: 30 + 10 * m, react: 'stagger', push: 1.2, charge: 0.3 + 0.15 * m }),
    set: m => ({ element: 'earth', shape: { kind: 'wall', w: 2 + 0.8 * m, h: 1.7 + 0.2 * m, secs: 9 }, dmg: 8, poise: 50, react: 'launch', push: 2, charge: 0, ahead: 1.8, hold: 40 + 30 * m }),
  },
  wind: {
    throw: m => ({ element: 'wind', shape: { kind: 'wave', speed: 20, from: 1.6, to: 3 + m, len: 7 + 1.5 * m }, dmg: 3, poise: 16 + 8 * m, react: 'stagger', push: 3 + 1.2 * m, charge: 0.4, meets: { fire: 'back', dark: 'back', ice: 'back', earth: 'back', water: 'out' } }),
    sweep: m => ({ element: 'wind', shape: { kind: 'wave', speed: 18, from: 3, to: 4 + m, len: 4 }, dmg: 4, poise: 14 + 6 * m, react: 'stagger', push: 2 + m, charge: 0.4, meets: { fire: 'back', dark: 'back', ice: 'back', earth: 'back' } }),
    set: m => ({ element: 'wind', shape: { kind: 'ring', r: 3 + 0.8 * m, secs: 0.3 }, dmg: 2, poise: 14 + 6 * m, react: 'stagger', push: 2.4 + m, charge: 0.4, meets: { fire: 'back', dark: 'back', ice: 'back', earth: 'back' } }),
  },
  light: {
    throw: m => ({ element: 'light', shape: { kind: 'bolt', speed: 26, r: 0.3, life: 1 }, dmg: 4 * m, poise: 16 + 10 * m, react: 'flinch', push: 0.2, charge: 0.5 + 0.25 * m, meets: { dark: 'out' } }),
    sweep: m => ({ element: 'light', shape: { kind: 'wave', speed: 22, from: 2, to: 3 + m, len: 5 + m }, dmg: 2 * m, poise: 12 + 6 * m, react: 'flinch', push: 0.2, charge: 0.5 + 0.2 * m, meets: { dark: 'out' } }),
    set: m => F(2 + 0.6 * m, 8, 'light', { charge: 0.1, meets: { dark: 'out' } }),
  },
};

/** What is there to be turned, and the turning of it. Knows nothing of buttons or bodies: the hand itself is `combat/grasp.ts`. */
export class Taking {
  wells: WellState[]; private casts: Casts; private world: World;
  constructor(casts: Casts, world: World, wells: readonly Well[] = []) { this.casts = casts; this.world = world; this.wells = wells.map(w => ({ id: w.id, well: w, left: w.off ? 0 : w.mass, t: 0 })); }
  tick() { for (const s of this.wells) { if (s.left >= s.well.mass || !s.well.back || s.well.off) { s.t = 0; continue; } s.t += DT; if (s.t >= s.well.back) { s.t = 0; s.left++; } } }
  /** The best thing within reach of someone standing at `p` and looking along `yaw`: first what is flying at him, then what is nearest the way he looks. */
  reach(p: V3, yaw: number, far: number = H.far): Reach | null {
    let best: Reach | null = null, bs = Infinity;
    const try_ = (r: Reach, near: number) => {
      const d = Math.max(0, hdist(r.p, p) - near), a = Math.abs(angDiff(yawOf(r.p.x - p.x, r.p.z - p.z), yaw)); if (d > (r.flying ? H.catch : far) || Math.abs(r.p.y - p.y) > 3 || !r.flying && a > H.arc && d > 1.2) return;
      const s = d + a * 2.5 - (r.flying ? 20 : 0); if (s >= bs) return; if (this.world.ray(v(p.x, p.y + 1.2, p.z), v(r.p.x, Math.max(r.p.y, p.y) + 1.2, r.p.z)) < 0.9 && d > 1) return; best = r; bs = s;
    };
    for (const o of this.casts.live) {
      const e = o.cast.element, k = o.cast.shape.kind; if (e === 'dark') continue;
      if (k === 'bolt' && !o.hero) { const f = fwd(o.yaw), l = hdist(o.p, p) || 1; if (((p.x - o.p.x) * f.x + (p.z - o.p.z) * f.z) / l > 0.7) try_({ element: e, p: { ...o.p }, mass: 1, from: `#${o.id}`, flying: true }, 0); }
      else if (k === 'field') try_({ element: e, p: { ...o.p }, mass: clamp(Math.round(o.r), 1, H.max), from: `#${o.id}`, flying: false }, o.r);
    }
    for (const s of this.wells) if (s.left > 0) try_({ element: s.well.element, p: { ...s.well.p }, mass: Math.min(H.max, s.left), from: s.id, flying: false }, s.well.r);
    return best;
  }
  /** Takes up one measure of it. What it came from is that much less. Hold on, and call again, for more. */
  take(p: V3, yaw: number, far: number = H.far, only?: Held['element']): Held | null {
    const r = this.reach(p, yaw, far); if (!r || only && r.element !== only) return null; const s = this.wells.find(x => x.id === r.from);
    if (s) s.left--; else this.casts.lift(+r.from.slice(1));
    return { element: r.element, mass: 1, heat: r.element === 'fire' ? 1 : 0 };
  }
  /** Lets it go again. `throw`: along `yaw`, or at `aim`. `sweep`: off the blade. `set`: down in front of him. */
  give(h: Held, how: Give, by: string, p: V3, yaw: number, aim?: V3 | null) {
    const m = clamp(h.mass, 1, H.max), c = GIVES[h.element][how](m), f = fwd(yaw), at = c.shape.kind === 'field' ? v(p.x + f.x * 1.6, p.y, p.z + f.z * 1.6) : p;
    return this.casts.let(c, `${h.element}/${how}`, by, at, aim && how === 'throw' ? yawOf(aim.x - p.x, aim.z - p.z) : yaw);
  }
  reset() { for (const s of this.wells) { s.left = s.well.off ? 0 : s.well.mass; s.t = 0; } }
}
