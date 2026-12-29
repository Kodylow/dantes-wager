/** The contract for weapons, powers and the elements. Data only: the sim plays it, effects and sound read it. Content belongs to the powers thread, looks to the elements thread, rules to the combat thread. */
import type { V3 } from '../types.ts';
import type { FoeKind, HeroMoveId, Hit, React } from './moves.ts';

export type Element = 'fire' | 'ice' | 'wind' | 'earth' | 'water' | 'light' | 'dark';
/** What an element does to a body once enough of it has built up (0 to 1). A hit adds its `charge`.
 *  burning: loses health, and panics if it is a shade. chilled: slower, then `frozen`: helpless, and the next strong blow shatters it. soaked: takes ice twice as fast, puts out burning.
 *  bound: earth holds its feet. dazzled: loses its aim and its turn. dread: will not take its turn, and gives ground. wound: opened by the spear; what closes it is the weapon's affair. */
export type Status = 'burning' | 'chilled' | 'frozen' | 'soaked' | 'bound' | 'dazzled' | 'dread' | 'wound';
/** One entry for each status a body bears. `k`: how much, 0 to 1. `t`: seconds left. Read `enemy.status` and `player.status`. */
export interface Ail { k: number; t: number }
export const BRINGS: Record<Element, Status | null> = { fire: 'burning', ice: 'chilled', wind: null, earth: 'bound', water: 'soaked', light: 'dazzled', dark: 'dread' };

/** A blow may carry an element. */
export interface Charged extends Hit { element?: Element; charge?: number }

/** What a power puts into the world. All are simple shapes, so that they are cheap, fair and the same on every machine.
 *  bolt: flies and stops at the first thing. wave: runs along the ground, widening. ring: bursts outward. field: stays on the ground. wall: stands, and stops bodies and shots. beam: held on a line. rain: falls on spots in an area. */
export type Shape =
  | { kind: 'bolt'; speed: number; r: number; life: number; home?: number }
  | { kind: 'wave'; speed: number; from: number; to: number; len: number }
  | { kind: 'ring'; r: number; secs: number }
  | { kind: 'field'; r: number; secs: number; every: number }
  | { kind: 'wall'; w: number; h: number; secs: number }
  | { kind: 'beam'; len: number; r: number; secs: number; every: number }
  | { kind: 'rain'; r: number; n: number; secs: number; spot: number };
export interface Cast { element: Element; shape: Shape; dmg: number; poise: number; react: React; /** Metres driven away from where it came. Negative pulls. */ push: number; charge: number;
  /** What it does to other casts it meets: `out` puts them out, `back` sends bolts home. By element. */
  meets?: Partial<Record<Element, 'out' | 'back'>>;
  /** Fields only: two that touch become one, up to this radius. `douse`: a plunge or a dodge through it puts it out while it is no wider than this. */
  joins?: number; douse?: number }
/** A cast that is out in the world: `sim.casts`. `by`: 'hero' or a foe's id. `t`: seconds since it was let go. */
export interface Live { id: number; power: string; by: string; cast: Cast; p: V3; yaw: number; t: number; met: string[] }

/** A power is a move that lets something go. It obeys the same cancels as a cut: `at` is when it leaves the hand. */
export interface Power {
  id: string; /** Seconds of the whole gesture, of letting go, and until a dodge or a cut may follow. */ dur: number; at: number; guard: number; light: number;
  /** Grace spent. Grace comes from parries, finishers and mercy, never from waiting. */
  cost: number; casts: readonly Cast[]; /** Kept by the hand rather than thrown: it charges the weapon's blows for this many seconds. */ imbue?: { element: Element; charge: number; secs: number };
  /** Where it comes from in the poem, for the poem test. */
  ref?: string;
}
/** A weapon is a set of moves. Any it leaves out falls back to the staff and blade the hero begins with. */
export interface Weapon { id: string; moves: Partial<Record<'light' | 'heavy' | 'dash' | 'turn' | 'plunge' | 'riposte', HeroMoveId>>; element?: Element; charge?: number; ref?: string }
/** How a kind of foe takes each element: 0 none, 1 plain, 2 double. A demon of the pitch does not burn. */
export type Nature = Partial<Record<Element, number>>;
export type Natures = Partial<Record<FoeKind, Nature>>;
