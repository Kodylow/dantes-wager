import { executionOf, type ExecutionId } from '../../sim/combat/executions.ts';
import { FINISH, QUICK, type FinishId } from '../../sim/combat/moves.ts';
import type { EnemyKind, Lost } from '../../sim/types.ts';
import type { Clip } from './dsp.ts';
import type { Recipe } from './foley.ts';

/** Every blow is built on the spot from short layers, as shipped games of this kind do it: what the weapon does, what the body does, the weight under both, and the mess after. Recordings (names in `t_`) carry the first three; the lowest octave is drawn, because small microphones never caught it.
 *  Pure: numbers in, a list of layers out. A blow's force comes from the blow itself, so a retuned move is a retuned sound. */
export type Who = 'hero' | EnemyKind;
/** Each stronger than the last. `turned`: stopped by a guard. The same words as the combat's own. */
export type React = 'turned' | 'flinch' | 'stagger' | 'launch' | 'down' | 'broken';
export interface Contact { by: Who; on: Who; react: React; /** Health it took, or would have. */ dmg: number; kill?: boolean; /** Seconds both bodies hold still. */ stop?: number; /** What did it, if not a blade: a cord cracks, the horned ones' scourge too; what is thrown brings its own sound. */ arm?: Arm }
export type Arm = 'cord' | 'spear' | 'thrown';
export interface Layer { n: string; /** Seconds after contact. */ at?: number; db: number; rate?: number; wet?: number; /** Low-pass in Hz. */ dull?: number; /** Its pitch at the end, against its pitch at the start. */ slide?: number }

const drop = (hz: number, dur: number, amp: number) => (c: Clip) => { c.tone({ dur, f: [hz * 2.6, hz], tau: dur * 0.22, amp, curve: 0.3 }); c.noise({ dur: 0.03, kind: 'lp', f: 420, tau: 0.008, amp: 0.7 }); c.drive(1.5); };
/** Leather and air: the tip of a lash passing the speed of sound. */
const crack = (c: Clip) => { c.noise({ dur: 0.05, f: [900, 5200], q: 0.9, amp: 0.4, env: u => u ** 3 }); c.noise({ at: 0.05, dur: 0.012, kind: 'hp', f: 1500, tau: 0.004, amp: 3.4 }); c.noise({ at: 0.052, dur: 0.12, f: [2600, 900], q: 0.7, tau: 0.022, amp: 1 }); c.tone({ at: 0.05, dur: 0.03, f: [1500, 500], tau: 0.005, amp: 0.6 }); c.drive(1.6); };
/** The weight. Nothing here is heard as a note; it is felt, and on small speakers its harmonics stand in for it. */
export const WEIGHTS: Record<string, Recipe> = {
  w_crack: { dur: 0.2, db: -20, takes: 4, make: crack },
  /** Lower than a blow has any business going: for two at once, and for ground that breaks. */
  b_sub: { dur: 1.1, db: -15, takes: 2, make: c => { c.tone({ dur: 1.05, f: [c.r(84, 92), 29], tau: 0.36, amp: 1.7, curve: 0.45 }); c.tone({ dur: 0.5, f: [150, 58], tau: 0.09, amp: 0.7, curve: 0.3 }); c.drive(1.9); } },
  /** The drum that counts for him: a skin the size of a door, a long way under the city. */
  w_drum: { dur: 1.5, db: -17, takes: 3, make: c => { c.tone({ dur: 1.4, f: [c.r(92, 98), 54], tau: 0.3, amp: 1.4, curve: 0.12 }); c.tone({ dur: 0.5, f: [168, 121], tau: 0.09, amp: 0.5, curve: 0.2 }); c.noise({ dur: 0.05, f: 900, q: 0.6, tau: 0.012, amp: 1 }); c.noise({ dur: 0.9, kind: 'lp', f: [300, 90], tau: 0.22, amp: 0.4, rough: 14 }); c.drive(1.3); } },
  b_low: { dur: 0.22, db: -18, takes: 2, make: c => drop(c.r(62, 70), 0.2, 1.3)(c) },
  b_deep: { dur: 0.42, db: -16, takes: 2, make: c => drop(c.r(46, 52), 0.4, 1.4)(c) },
  b_vast: { dur: 0.9, db: -17, takes: 2, make: c => { drop(c.r(36, 40), 0.85, 1.5)(c); c.noise({ at: 0.01, dur: 0.7, kind: 'lp', f: [240, 70], tau: 0.16, amp: 0.6, rough: 22 }); } },
};
/** The recordings, for warming and tests. */
export const TAKES = ['t_flesh', 't_meat', 't_fall', 't_punch', 't_bone', 't_wet', 't_steel', 't_ring', 't_iron', 't_great', 't_scrape', 't_rattle', 't_leather', 't_swish', 't_stone', 't_block', 't_rip', 't_snap', 't_fire', 't_blaze', 't_water', 't_drip', 't_ice', 't_freeze', 't_rocks', 't_rubble', 't_steam', 'v_strain', 'v_ache', 'v_die', 'v_troll', 'v_trolldie', 'v_beast', 'v_yelp'] as const;

/** 0 for a flick, 1 for the heaviest thing in the game. */
export const force = (dmg: number) => Math.min(1, Math.max(0, (dmg - 8) / 42)) ** 0.8;
const IRON = new Set<Who>(['brute']), BARE = new Set<Who>(['hound']);
const low = (w: number): string => w < 0.3 ? 'b_low' : w < 0.72 ? 'b_deep' : 'b_vast';

/** What is heard when a blow lands. `rnd` is 0..1. */
export function contact(c: Contact, rnd: () => number): Layer[] {
  const w = force(c.dmg), out: Layer[] = [], slow = 1.08 - 0.26 * w, big = c.by === 'brute', under = c.kill ? 0 : (w - 1) * 5 - (c.react === 'turned' ? 2 : 0); // A flick has to leave room above it, or a fight is one long roar.
  const add = (n: string, db: number, o: Partial<Layer> = {}) => out.push({ n, ...o, db: db + under + (rnd() - 0.5) * 2, rate: (o.rate ?? 1) * (0.96 + rnd() * 0.08) });
  if (c.react === 'turned') {
    if (c.arm === 'thrown') { add('t_block', -3 + 4 * w, { rate: 0.8 }); add('t_leather', -8); add(low(w * 0.7), -9 + 5 * w); return out; }
    // Steel stops steel. No flesh in it at all: the ear must know at once that this one did nothing.
    add('t_steel', -2 + 2 * w, { rate: big ? 0.72 : 0.95 }); add('t_iron', -4 + 3 * w, { rate: big ? 0.7 : 0.92 }); add('t_block', -6 + 4 * w, { rate: 0.85 }); add('t_ring', -13 + 3 * w, { rate: 0.9, wet: 1.5 }); add('t_scrape', -15, { at: 0.02, rate: 1.1 }); add(low(w * 0.7), -9 + 5 * w); return out;
  }
  // The edge, for an instant, then the body it met.
  if (c.on === 'brute') { add('t_iron', -4 + 2 * w, { rate: 0.82 * slow }); add('t_rattle', -8 + 3 * w, { at: 0.012, rate: 0.85 }); add('t_meat', -6 + 4 * w, { rate: 0.8 }); }
  else { add(w > 0.45 ? 't_meat' : 't_flesh', -1 + 2 * w, { rate: slow }); add(w > 0.45 ? 't_flesh' : 't_meat', -8 + 5 * w, { rate: slow * 0.92 }); if (!BARE.has(c.on)) add('t_leather', -17 + 4 * w, { at: 0.008 }); }
  if (c.arm === 'cord') { add('t_rip', -8 + 5 * w); add('t_leather', -8, { rate: 1.2 }); } else if (c.arm === 'spear') { add('t_steel', -16 + 5 * w, { rate: 1.15 }); add('t_rip', -9 + 6 * w, { rate: 1.05 }); } else if (c.arm === 'thrown') { /* hand.ts has the rest */ }
  else if (!BARE.has(c.by)) add(big ? 't_great' : 't_steel', big ? -6 : -19 + 5 * w, { rate: big ? 0.5 : 0.8 }); else add('t_wet', -10, { rate: 1.2 });
  add('t_bone', -15 + 11 * w + (c.kill ? 3 : 0), { at: 0.004, rate: 1.05 - 0.2 * w }); add(low(w), -8 + 7 * w, { rate: 1.05 - 0.1 * w });
  if (c.react !== 'flinch') add('t_punch', -9 + 7 * w, { rate: 0.95 - 0.15 * w });
  if (c.react === 'launch') add('t_swish', -9, { at: 0.07, rate: 0.55 });
  if (c.kill) { add('t_wet', -7, { at: 0.02, rate: 0.9 }); add('t_snap', -9 + 6 * w, { at: 0.006, rate: 0.85 }); add('t_punch', -4, { rate: 0.78 }); if (w < 0.72) add('b_vast', -5); }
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
export function air(by: Who, dmg: number, lead: number, rnd: () => number, arm?: Arm): Layer[] {
  const w = by === 'brute' ? 1 : force(dmg), rate = (by === 'brute' ? 0.42 : 1.02 - 0.5 * w) * (0.95 + rnd() * 0.1), heavy = w > 0.35, to = (peak: number, r: number) => Math.max(0, lead - 0.045 - peak / r);
  const out: Layer[] = [{ n: heavy ? 'swing_2' : rnd() < 0.5 ? 'swing_0' : 'swing_1', db: -5 + 3 * w, rate: rate * (heavy ? 1.25 : 1), at: to(heavy ? 0.25 : 0.16, rate * (heavy ? 1.25 : 1)) }, { n: 't_swish', db: -16 + 6 * w, rate, at: to(0.03, rate) }, { n: 't_leather', db: -22 + 5 * w, rate: 0.95 + rnd() * 0.1, at: 0 }];
  // A lash cracks at the end of its reach whether or not anyone is there.
  if (arm === 'cord') return [{ n: 't_swish', db: -8 + 4 * w, rate: 0.62, at: to(0.09, 0.62) }, { n: 'w_crack', db: -2 + 4 * w, rate: 1.12 - 0.25 * w + rnd() * 0.08, at: Math.max(0, lead - 0.05), wet: 1.4 }, { n: 't_leather', db: -14, at: 0 }];
  if (by === 'ember') return [{ n: 't_fire', db: -7 + 3 * w, rate: 1.05, at: Math.max(0, lead - 0.12) }, { n: 't_swish', db: -13, rate: 0.6, at: to(0.03, 0.6) }];
  if (by === 'hound') return [{ n: 't_swish', db: -14, rate: 0.7, at: to(0.03, 0.7) }]; return out;
}
/** How far, in dB, and for how long everything else steps back, so that a heavy blow is alone for an instant. */
export const room = (c: Contact) => { const w = c.kill ? Math.max(0.7, force(c.dmg)) : force(c.dmg); return c.react === 'flinch' && w < 0.25 && !c.kill ? { db: 2, sec: 0.06 } : { db: 3 + 7 * w, sec: 0.05 + (c.stop ?? 0.08 + 0.1 * w) }; };
type Add = (n: string, db: number, o?: Partial<Layer>) => void;
export const layers = (rnd: () => number, f: (add: Add) => void) => { const out: Layer[] = []; f((n, db, o = {}) => out.push({ n, ...o, db: db + (rnd() - 0.5) * 2, rate: (o.rate ?? 1) * (0.96 + rnd() * 0.08) })); return out; };
/** A foe's poise is gone: something in it gives, and it rings like a struck door. It has to be heard through anything, since it is what the player has been working for. */
export const opened = (on: Who, rnd: () => number) => layers(rnd, add => { add('t_snap', 0, { rate: 0.75 }); add('t_great', IRON.has(on) ? 0 : -3, { rate: IRON.has(on) ? 0.46 : 0.62, wet: 1.8 }); add('t_ring', -10, { rate: 0.6, wet: 2 }); add('t_stone', -10, { at: 0.03, rate: 0.8 }); add('b_vast', 0); });
/** The hero's own guard gives way: his steel is knocked aside and his arms go with it. */
export const guardbreak = (rnd: () => number) => layers(rnd, add => { add('t_great', -1, { rate: 0.6, wet: 1.4 }); add('t_steel', -2, { rate: 0.62 }); add('t_punch', -2, { rate: 0.7, dull: 2600 }); add('t_rattle', -7, { at: 0.05, rate: 0.85 }); add('t_scrape', -9, { at: 0.03, rate: 0.75 }); add('b_vast', 0); });
/** The loudest `n` of them, what comes first before what comes after. In a crowd each death says one thing and gets out of the way of the next. */
export const thin = (ls: Layer[], n: number) => [...ls].sort((a, b) => (b.db - (b.at ?? 0) * 40) - (a.db - (a.at ?? 0) * 40)).slice(0, n);
/** What came off, and how: the edge going through, the bone it did not stop at, and what it let out. The wet of it comes a moment behind the blow, in the gap before the next. */
export const severed = (lost: readonly Lost[], rnd: () => number) => layers(rnd, add => {
  const half = lost.includes('half'), head = lost.includes('head'); if (!lost.length) { add('t_rip', -3, { rate: 0.95 }); add('t_wet', -5, { at: 0.05, rate: 0.95 }); return; }
  add('t_meat', half ? 3 : 1, { rate: half ? 0.6 : 0.78 }); add('t_rip', half ? 1 : -1, { rate: half ? 0.7 : 0.9 }); add('t_snap', head ? 1 : -1, { at: 0.004, rate: half ? 0.68 : head ? 1.05 : 0.85 });
  add('t_wet', half ? 1 : -2, { at: 0.055, rate: half ? 0.62 : 0.8 }); if (half) add('b_vast', -1); if (half || lost.length > 1) add('t_wet', -5, { at: 0.17, rate: 0.7 });
  // What was cut off comes down somewhere.
  add('t_fall', -13, { at: 0.42 + rnd() * 0.2, rate: half ? 0.9 : 1.5 });
});
/** Two on one stroke. */
export const twofold = (rnd: () => number) => layers(rnd, add => { add('b_sub', -1.5); add('t_punch', -3, { rate: 0.5 }); });
/** The ground gives way under the blow, and everyone standing on it knows. */
export const roar = (rnd: () => number) => [...quake(1, rnd), ...layers(rnd, add => { add('b_sub', 1); add('t_rubble', -3, { at: 0.03, rate: 0.85 }); add('t_rocks', -4, { at: 0.02, rate: 0.7 }); })];
/** One step deeper in: the drum, struck once more at each. */
export const step = (tier: number, rnd: () => number) => layers(rnd, add => { for (let k = 0; k < tier; k++) add('w_drum', -7 + tier * 0.3 + k * 0.8, { at: 0.06 + k * 0.17, rate: 1.06 - 0.08 * tier, wet: 1.8 }); if (tier > 2) add('b_sub', -4, { at: 0.06 + 0.17 * (tier - 1) }); });
/** A foe goes up a ledge after him, or off one. */
export const spring = (who: Who, up: boolean, rnd: () => number) => layers(rnd, add => { add('t_swish', -9, { rate: 0.6 }); if (who === 'hound') add('t_scrape', -16, { rate: 1.3 }); else { add('t_leather', -7, { rate: 0.85 }); if (up) add('t_block', -12, { at: 0.16, rate: 0.9 }); } add('t_stone', -15, { at: up ? 0.12 : 0, rate: 1.2 }); });
/** One of them has made up its mind. */
export const stir = (who: Who, rnd: () => number) => layers(rnd, add => { if (who === 'hound') add('t_scrape', -15, { rate: 1.5 }); else if (who === 'brute') add('t_rattle', -12, { rate: 0.7 }); else if (who === 'ember') add('t_fire', -13, { rate: 1.3 }); else add('t_leather', -9, { rate: 0.9 }); add('t_stone', -17, { at: 0.05, rate: 1.3 }); });
/** A great blow meets the floor, whoever was or was not under it. */
export const quake = (w: number, rnd: () => number) => layers(rnd, add => { add('b_vast', -5 + 6 * w); add('t_stone', -9 + 8 * w, { rate: 0.7 }); add('t_stone', -15 + 8 * w, { at: 0.09, rate: 1.05 }); add('t_iron', -13 + 6 * w, { rate: 0.55 }); add('t_punch', -8 + 6 * w, { rate: 0.6 }); });
/** Blade on blade, and it is the foe's that gives. */
export const parried = (big: boolean, rnd: () => number) => layers(rnd, add => { const k = big ? 0.78 : 1; add('t_steel', 0, { rate: 0.9 * k }); add('t_great', big ? -2 : -7, { rate: 0.8 * k }); add('t_scrape', -13, { at: 0.03 }); add('b_deep', big ? -2 : -6); });

/** Voices. The damned were people, so theirs are people's, slowed and heard through a hood; the great ones and the hounds were not. No words. `w`: 0 for a breath, 1 for all of it. */
export function cry(who: Who, what: 'strike' | 'pain' | 'die' | 'fall', w: number, rnd: () => number, at = 0): Layer[] {
  const v = (n: string, db: number, rate: number, o: Partial<Layer> = {}): Layer[] => [{ n, at, db: db - 3 + (rnd() - 0.5) * 2, rate: rate * (0.94 + rnd() * 0.12), ...o }];
  if (who === 'hero') return what === 'strike' ? v('v_strain', -13 + 6 * w, 0.86, { dull: 5200 }) : v('v_strain', -9 + 5 * w, 0.76, { dull: 4200 });
  if (who === 'brute') return what === 'strike' ? [...v('v_troll', -10 + 4 * w, 0.52, { wet: 1.4 }), ...v('v_beast', -12 + 4 * w, 0.46)] : what === 'pain' ? [...v('v_troll', -12 + 5 * w, 0.62), ...v('v_beast', -13 + 5 * w, 0.58)] : [...v('v_trolldie', -6, 0.52, { wet: 1.8, slide: 0.85 }), ...v('v_beast', -8, 0.4, { wet: 1.6 })];
  // Horned, and glad of its work; and the one that argues, whose voice is a man's from the bottom of a well.
  if (who === 'scourger') return what === 'strike' ? v('v_troll', -9 + 4 * w, 0.78) : what === 'pain' ? v('v_troll', -11 + 5 * w, 0.88) : v('v_trolldie', -5, 0.8, { wet: 1.6 });
  if (who === 'cherub') return what === 'strike' ? v('v_strain', -7 + 4 * w, 0.46, { dull: 2200, wet: 2.2 }) : what === 'pain' ? v('v_ache', -8 + 5 * w, 0.5, { dull: 2600, wet: 2 }) : v('v_die', -3, 0.46, { dull: 3000, wet: 2.4, slide: 0.7 });
  if (who === 'hound') return what === 'strike' ? v('v_beast', -7 + 4 * w, 0.82) : what === 'pain' ? v('v_yelp', -8 + 4 * w, 0.85) : v('v_yelp', -5, 0.6, { wet: 1.5, slide: 0.75 });
  return what === 'strike' ? v('v_strain', -9 + 4 * w, 0.62, { dull: 3000, wet: 1.4 }) : what === 'pain' ? v('v_ache', -10 + 6 * w, 0.7, { dull: 3400, wet: 1.2 }) : what === 'die' ? v('v_die', -5, 0.68, { dull: 3800, wet: 1.8, slide: 0.88 }) : v('v_die', -2, 0.78, { dull: 5000, wet: 2.4, slide: 0.55 });
}

/** One thing heard in a finisher. `t` is on the finisher's own clock, the one its two clips run on, which stands still at each stop. */
export interface Cue { t: number; ls: Layer[]; /** Everything else steps back by this many dB for this many seconds. */ hush?: [number, number] }
/** A finisher as it is heard. `stops[i]` sounds with the i-th stop, the last of them the death; `cues` are the hands, cloth, breath and steel between.
 *  Just before the last blow the world draws its breath in, so that the heaviest sound in the game falls into silence. The marks are those of render/body/finishcuts.ts. */
export function finisher(id: FinishId, on: Who, rnd: () => number): { cues: Cue[]; stops: Layer[][] } {
  const F = FINISH[id], q = (t: number, f: (add: Add) => void, more: Layer[] = []): Cue => ({ t, ls: [...layers(rnd, f), ...more] }), sweep = (t: number, dmg: number): Cue => { const lead = Math.min(t, 0.26); return { t: t - lead, ls: air('hero', dmg, lead, rnd) }; };
  const cut = (more: Layer[] = []) => [...contact({ by: 'hero', on, react: 'stagger', dmg: 38 }, rnd).map(l => ({ ...l, db: l.db - 2 })), ...more, ...cry(on, 'pain', 1, rnd, 0.05)];
  /** The weight under every last blow. */
  const end = (how: (add: Add) => void, great = false) => [...layers(rnd, add => { add('b_vast', 4, { rate: great ? 0.86 : 0.95 }); add('b_deep', 1); add('t_punch', 1, { rate: great ? 0.52 : 0.62 }); add('t_snap', 1, { at: 0.004, rate: 0.78 }); add('t_great', great ? 0 : -6, { rate: great ? 0.36 : 0.42, wet: 2.2 }); add('t_wet', -5, { at: 0.03, rate: 0.75 }); how(add); }), ...cry(on, id === 'ledge' ? 'fall' : 'die', 1, rnd, id === 'ledge' ? 0.12 : 0.09)];
  const thrust = (great = false) => end(add => { add('t_rip', 1, { rate: 0.82 }); add('t_meat', 1, { rate: 0.68 }); add('t_steel', -11, { rate: 0.7 }); add('t_scrape', -13, { at: 0.02, rate: 0.7 }); }, great);
  const grip = (t: number, db = -7) => q(t, add => { add('t_leather', db, { rate: 0.85 }); add('t_flesh', db - 9, { rate: 0.7 }); }), draw = (t: number) => q(t, add => { add('t_scrape', -12, { rate: 0.8, dull: 5000 }); add('t_leather', -13); }), out = (t: number) => q(t, add => { add('t_wet', -5, { rate: 1.05 }); add('t_rip', -11, { rate: 1.25 }); add('t_scrape', -14, { rate: 1.15 }); }), flick = (t: number) => q(t, add => { add('t_swish', -10, { rate: 0.9 }); add('t_leather', -15); });
  const falls = (t: number, v: number, what: 'ground' | 'wall' = 'ground'): Cue => ({ t, ls: crash(on, what, v, rnd).map(l => ({ ...l, db: l.db - 5 })) }), knees = (t: number) => q(t, add => { add('t_fall', -9, { rate: 1.15 }); add('b_low', -9); add('t_rattle', -17); });
  const breath = (t: number, w: number): Cue => ({ t, ls: cry('hero', 'strike', w, rnd) }), hush: Cue = { t: F.kill - 0.15, ls: [], hush: [14, 0.2] };
  const long = executionOf(id); if (long) { // Any of the long ones, from its own beats, until it has a voice written for it. Each contact is a blow, the death the heaviest.
    const pain = (w = 1) => cry(on, 'pain', w, rnd, 0.05), hit = (f: (add: Add) => void, w = 1) => [...layers(rnd, f), ...pain(w)], at = (t: number) => long.beats.find(b => b.at === t && b.ticks > 0)!, died = at(F.kill), rent = !!died?.lost?.length;
    const stop = (t: number): Layer[] => { const b = at(t); switch (b.lost?.length ? 'cut' : b.kind) {
      case 'pierce': case 'stab': return hit(add => { add('b_deep', -4); add('t_rip', -3, { rate: 0.82 }); add('t_meat', -3, { rate: 0.7 }); add('t_scrape', -12, { at: 0.02, rate: 0.7 }); add('t_wet', -8, { at: 0.06, rate: 0.8 }); });
      case 'slam': return hit(add => { add('b_deep', -4); add('t_punch', -3, { rate: 0.7 }); add('t_stone', -6, { at: 0.008, rate: 0.7 }); add('t_iron', -11, { at: 0.01, rate: 0.6 }); });
      case 'boot': case 'knee': return hit(add => { add('b_deep', -5); add('t_punch', -2, { rate: 0.75 }); add('t_leather', -7); add('t_rattle', -12, { at: 0.02 }); }, 0.7);
      case 'catch': case 'lift': return hit(add => { add('t_leather', -4, { rate: 0.8 }); add('t_flesh', -7, { rate: 0.7 }); add('t_rattle', -12, { at: 0.03 }); }, 0.4);
      case 'crack': case 'tear': case 'wrench': return hit(add => { add('b_low', -4); add('t_bone', -2, { rate: 0.85 }); add('t_snap', -3, { at: 0.004, rate: 0.9 }); add('t_wet', -7, { at: 0.05, rate: 0.8 }); });
      default: return cut(); } };
    const last = () => died?.kind === 'slam' ? [...end(add => { add('t_bone', 1, { rate: 0.75 }); add('t_fall', 0, { rate: 0.8 }); }), ...quake(0.7, rnd)] : died?.kind === 'boot' ? end(add => { add('t_punch', 3, { rate: 0.75 }); add('t_leather', -6); }) : rent ? end(add => { add('t_flesh', 2, { rate: 0.75 }); add('t_rip', 1, { rate: 0.9 }); add('t_steel', -6, { rate: 0.75 }); add('t_bone', 1, { rate: 0.8 }); }) : thrust();
    const stops = F.stops.map(s => s.at === F.kill ? last() : stop(s.at)), body = long.beats.find(b => b.kind === 'fall')?.at, swung = (k: string) => k === 'cut' || k === 'slice';
    return { cues: [...long.beats.flatMap(b => b.kind === 'catch' ? [grip(Math.max(0, b.at - 0.04), -5)] : b.kind === 'tear' || b.kind === 'take' ? [draw(b.at)] : b.kind === 'wrench' && !b.ticks ? [out(b.at)] : b.kind === 'crack' && !b.ticks ? [q(b.at, add => { add('t_bone', 1, { rate: 0.95 }); add('t_snap', -2); })] : b.kind === 'knee' && !b.ticks ? [knees(b.at)] : swung(b.kind) && b.at !== F.kill ? [sweep(b.at, 38)] : []), ...(died && !swung(died.kind) ? [] : [sweep(F.kill, 62)]), hush, breath(F.kill - 0.1, 1), ...(long.edge !== undefined ? [] : [falls(body ?? F.kill + 0.6, 6)])], stops };
  }
  switch (id as Exclude<FinishId, ExecutionId>) {
    // The quick kills: a rush of cloth and steel, a grip or a cut to open him, and the end of him almost at once. Those that take something off crack; those that go through him tear.
    case 'reap': case 'spit': case 'throat': case 'break': case 'skewer': case 'pass': case 'whirl': case 'hook': case 'pin': { const Q = QUICK[id as keyof typeof QUICK], crack = Q.lost.length > 0 || id === 'break', first = F.stops[0].at; return { cues: [q(0, add => { add('t_leather', -9); add('t_swish', -13, { rate: 0.6 }); }), sweep(first, 34), { ...hush, t: Math.max(0, F.kill - 0.15) }, breath(Math.max(0, F.kill - 0.08), 0.7), ...(crack ? [] : [out(F.kill + 0.12)]), falls(F.kill + 0.5, 5)],
      stops: F.stops.map((_, i) => i < F.stops.length - 1 ? cut() : crack ? end(add => { add('t_flesh', 1, { rate: 0.78 }); add('t_rip', 0, { rate: 0.95 }); add('t_bone', 1, { rate: 0.85 }); }) : thrust()) }; }
    // Across the hood; a hand on the shoulder; the blade in, and out.
    case 'front1': return { cues: [grip(0.02, -12), sweep(0.35, 34), grip(0.6), draw(0.8), hush, breath(0.98, 1), out(1.3), flick(1.44), falls(1.82, 6)], stops: [cut(), thrust()] };
    // A rising cut, right round, and the head-high answer.
    case 'front2': return { cues: [grip(0.02, -12), sweep(0.45, 34), knees(0.98), q(0.72, add => { add('t_leather', -9); add('t_swish', -13, { rate: 0.6 }); }), hush, { ...sweep(1.3, 62) }, breath(1.2, 1), flick(1.6), knees(1.72), falls(2.24, 6)], stops: [cut(), end(add => { add('t_flesh', 2, { rate: 0.75 }); add('t_rip', 0, { rate: 0.95 }); add('t_steel', -7, { rate: 0.75 }); add('t_bone', 0, { rate: 0.8 }); })] };
    // A hand over the shoulder, the blade through under it, and a boot to clear the steel.
    case 'back': return { cues: [grip(0.2, -5), { t: 0.32, ls: cry(on, 'pain', 0.3, rnd) }, draw(0.55), hush, breath(0.74, 1), q(1.08, add => { add('t_punch', -3, { rate: 0.8 }); add('t_leather', -8); }), out(1.1), falls(1.3, 7)], stops: [thrust()] };
    // Both hands, point down, all his weight.
    case 'ground': return { cues: [grip(0.05, -9), q(0.24, add => { add('t_scrape', -15, { rate: 0.9 }); add('t_leather', -12); }), { ...sweep(0.6, 62) }, hush, breath(0.52, 1), out(0.95), flick(1.04)], stops: [[...thrust(), ...layers(rnd, add => { add('t_stone', -3, { at: 0.012, rate: 0.75 }); add('t_steel', -5, { at: 0.012, rate: 0.6 }); })]] };
    // Shouldered into the stone, then nailed to it.
    case 'wall': return { cues: [q(0.06, add => { add('t_leather', -9); add('t_swish', -14, { rate: 0.6 }); }), grip(0.6), draw(0.74), hush, breath(0.88, 1), out(1.24), q(1.36, add => add('t_scrape', -15, { rate: 0.6, dull: 1800 })), falls(1.66, 4)], stops: [[...crash(on, 'wall', 9, rnd), ...layers(rnd, add => { add('t_punch', 0, { rate: 0.8 }); add('t_leather', -7); }), ...cry(on, 'pain', 1, rnd, 0.04)], [...thrust(), ...layers(rnd, add => { add('t_stone', 0, { at: 0.01, rate: 0.7 }); add('t_steel', -3, { at: 0.01, rate: 0.55, wet: 1.6 }); })]] };
    // Hauled up by the throat to be shown the drop, then the sole of the boot. The end of this one is a voice going away.
    case 'ledge': return { cues: [grip(0.18, -4), { t: 0.34, ls: cry(on, 'pain', 0.2, rnd) }, q(0.5, add => { add('t_leather', -8, { rate: 0.7 }); add('t_rattle', -16); }), hush, breath(0.76, 1)], stops: [end(add => { add('t_punch', 3, { rate: 0.75 }); add('t_fall', 0, { rate: 0.8 }); add('t_leather', -6); })] };
    // The tall one is brought down to him in three: the arm, the breast, and then he goes up it.
    case 'great': return { cues: [sweep(0.6, 40), q(0.88, add => { add('t_leather', -9); add('t_rattle', -13, { rate: 0.7 }); }), sweep(1.3, 48), q(1.58, add => { add('t_punch', -6, { rate: 0.9 }); add('t_iron', -10, { rate: 0.7 }); add('t_leather', -8); }), breath(1.62, 0.7), hush, breath(1.86, 1), out(2.24), q(2.4, add => { add('t_fall', -6); add('b_deep', -8); }), falls(3, 10), { t: 3.02, ls: quake(0.4, rnd) }], stops: [cut(), cut(layers(rnd, add => { add('t_iron', -1, { rate: 0.6 }); add('b_vast', -2); })), thrust(true)] };
  }
}
/** Seconds between the start of a finisher and `t` on its clock, once the stops before it are counted. The game asks its own clock; this is for tests and the reel. */
export const told = (id: FinishId, t: number) => t + FINISH[id].stops.reduce((n, s) => n + (s.at < t - 1e-6 ? s.ticks / 60 : 0), 0);
