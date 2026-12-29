import type { EnemyKind } from '../../sim/types.ts';
import type { Clip } from './dsp.ts';
import type { Recipe } from './foley.ts';

/** Every blow is built on the spot from short layers, as shipped games of this kind do it: what the weapon does, what the body does, the weight under both, and the mess after. Recordings (names in `t_`) carry the first three; the lowest octave is drawn, because small microphones never caught it.
 *  Pure: numbers in, a list of layers out. A blow's force comes from the blow itself, so a retuned move is a retuned sound. */
export type Who = 'hero' | EnemyKind;
/** Each stronger than the last. `turned`: stopped by a guard. The same words as the combat's own. */
export type React = 'turned' | 'flinch' | 'stagger' | 'launch' | 'down' | 'broken';
export interface Contact { by: Who; on: Who; react: React; /** Health it took, or would have. */ dmg: number; kill?: boolean; /** Seconds both bodies hold still. */ stop?: number }
export interface Layer { n: string; /** Seconds after contact. */ at?: number; db: number; rate?: number; wet?: number; /** Low-pass in Hz. */ dull?: number }

const drop = (hz: number, dur: number, amp: number) => (c: Clip) => { c.tone({ dur, f: [hz * 2.6, hz], tau: dur * 0.22, amp, curve: 0.3 }); c.noise({ dur: 0.03, kind: 'lp', f: 420, tau: 0.008, amp: 0.7 }); c.drive(1.5); };
/** The weight. Nothing here is heard as a note; it is felt, and on small speakers its harmonics stand in for it. */
export const WEIGHTS: Record<string, Recipe> = {
  b_low: { dur: 0.22, db: -18, takes: 2, make: c => drop(c.r(62, 70), 0.2, 1.3)(c) },
  b_deep: { dur: 0.42, db: -16, takes: 2, make: c => drop(c.r(46, 52), 0.4, 1.4)(c) },
  b_vast: { dur: 0.9, db: -17, takes: 2, make: c => { drop(c.r(36, 40), 0.85, 1.5)(c); c.noise({ at: 0.01, dur: 0.7, kind: 'lp', f: [240, 70], tau: 0.16, amp: 0.6, rough: 22 }); } },
};
/** The recordings, for warming and tests. */
export const TAKES = ['t_flesh', 't_meat', 't_fall', 't_punch', 't_bone', 't_wet', 't_steel', 't_ring', 't_iron', 't_great', 't_scrape', 't_rattle', 't_leather', 't_swish', 't_stone', 't_block'] as const;

/** 0 for a flick, 1 for the heaviest thing in the game. */
export const force = (dmg: number) => Math.min(1, Math.max(0, (dmg - 8) / 42)) ** 0.8;
const IRON = new Set<Who>(['brute']), BARE = new Set<Who>(['hound']);
const low = (w: number): string => w < 0.3 ? 'b_low' : w < 0.72 ? 'b_deep' : 'b_vast';

/** What is heard when a blow lands. `rnd` is 0..1. */
export function contact(c: Contact, rnd: () => number): Layer[] {
  const w = force(c.dmg), out: Layer[] = [], slow = 1.08 - 0.26 * w, big = c.by === 'brute';
  const add = (n: string, db: number, o: Partial<Layer> = {}) => out.push({ n, ...o, db: db + (rnd() - 0.5) * 2, rate: (o.rate ?? 1) * (0.96 + rnd() * 0.08) });
  if (c.react === 'turned') {
    // Steel stops steel. No flesh in it at all: the ear must know at once that this one did nothing.
    add('t_steel', -2 + 2 * w, { rate: big ? 0.72 : 0.95 }); add('t_iron', -4 + 3 * w, { rate: big ? 0.7 : 0.92 }); add('t_block', -6 + 4 * w, { rate: 0.85 }); add('t_ring', -13 + 3 * w, { rate: 0.9, wet: 1.5 }); add('t_scrape', -15, { at: 0.02, rate: 1.1 }); add(low(w * 0.7), -9 + 5 * w); return out;
  }
  // The edge, for an instant, then the body it met.
  if (c.on === 'brute') { add('t_iron', -4 + 2 * w, { rate: 0.82 * slow }); add('t_rattle', -8 + 3 * w, { at: 0.012, rate: 0.85 }); add('t_meat', -6 + 4 * w, { rate: 0.8 }); }
  else { add(w > 0.45 ? 't_meat' : 't_flesh', -1 + 2 * w, { rate: slow }); add(w > 0.45 ? 't_flesh' : 't_meat', -8 + 5 * w, { rate: slow * 0.92 }); if (!BARE.has(c.on)) add('t_leather', -17 + 4 * w, { at: 0.008 }); }
  if (!BARE.has(c.by)) add(big ? 't_great' : 't_steel', big ? -6 : -19 + 5 * w, { rate: big ? 0.5 : 0.8 }); else add('t_wet', -10, { rate: 1.2 });
  add('t_bone', -15 + 11 * w + (c.kill ? 3 : 0), { at: 0.004, rate: 1.05 - 0.2 * w }); add(low(w), -8 + 7 * w, { rate: 1.05 - 0.1 * w });
  if (c.react !== 'flinch') add('t_punch', -9 + 7 * w, { rate: 0.95 - 0.15 * w });
  if (c.react === 'launch') add('t_swish', -9, { at: 0.07, rate: 0.55 });
  if (c.react === 'broken') { add('t_great', -4, { rate: 0.62, wet: 1.8 }); add('t_ring', -12, { rate: 0.6, wet: 2 }); add('t_stone', -11, { at: 0.03, rate: 0.8 }); if (w < 0.72) add('b_vast', -3); }
  if (c.kill) { add('t_wet', -7, { at: 0.02, rate: 0.9 }); add('t_punch', -4, { rate: 0.78 }); if (w < 0.72) add('b_vast', -5); }
  // Our own body, heard from the inside: duller, lower, nearer.
  if (c.on === 'hero') for (const l of out) if (l.n.startsWith('t_') && l.n !== 't_great') { l.dull = 2600; l.rate = l.rate! * 0.86; }
  return out;
}
/** A body meets the world. `v` in m/s. */
export function crash(on: Who, what: 'wall' | 'ground' | 'foe', v: number, rnd: () => number): Layer[] {
  const w = Math.min(1, Math.max(0, (v - 1) / 9)), iron = IRON.has(on), out: Layer[] = [], add = (n: string, db: number, o: Partial<Layer> = {}) => out.push({ n, ...o, db: db + (rnd() - 0.5) * 2, rate: (o.rate ?? 1) * (0.95 + rnd() * 0.1) });
  add('t_fall', -8 + 8 * w, { rate: iron ? 0.75 : 1 }); add(low(what === 'wall' ? w : w * 0.7), -10 + 8 * w); if (!BARE.has(on)) add('t_leather', -16); if (iron) { add('t_rattle', -5 + 3 * w, { rate: 0.8 }); add('t_iron', -8 + 4 * w, { rate: 0.7 }); }
  if (what === 'wall') { add('t_punch', -8 + 7 * w, { rate: 0.85 }); add('t_stone', -14 + 9 * w, { at: 0.02, rate: 0.85 }); add('t_bone', -14 + 8 * w); } if (what === 'foe') add('t_meat', -7 + 4 * w); return out;
}
/** The air a blade moves, placed so that it is loudest just before it lands. `lead`: seconds until contact. A heavier blow moves more air, lower. */
export function air(by: Who, dmg: number, lead: number, rnd: () => number): Layer[] {
  const w = by === 'brute' ? 1 : force(dmg), rate = (by === 'brute' ? 0.42 : 1.02 - 0.5 * w) * (0.95 + rnd() * 0.1), heavy = w > 0.35, to = (peak: number, r: number) => Math.max(0, lead - 0.045 - peak / r);
  const out: Layer[] = [{ n: heavy ? 'swing_2' : rnd() < 0.5 ? 'swing_0' : 'swing_1', db: -5 + 3 * w, rate: rate * (heavy ? 1.25 : 1), at: to(heavy ? 0.25 : 0.16, rate * (heavy ? 1.25 : 1)) }, { n: 't_swish', db: -16 + 6 * w, rate, at: to(0.03, rate) }, { n: 't_leather', db: -22 + 5 * w, rate: 0.95 + rnd() * 0.1, at: 0 }];
  if (by === 'hound') return [{ n: 't_swish', db: -14, rate: 0.7, at: to(0.03, 0.7) }]; return out;
}
/** How far, in dB, and for how long everything else steps back, so that a heavy blow is alone for an instant. */
export const room = (c: Contact) => { const w = c.kill ? Math.max(0.7, force(c.dmg)) : force(c.dmg); return c.react === 'flinch' && w < 0.25 && !c.kill ? { db: 2, sec: 0.06 } : { db: 3 + 7 * w, sec: 0.05 + (c.stop ?? 0.08 + 0.1 * w) }; };
