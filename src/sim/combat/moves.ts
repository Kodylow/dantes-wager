import { ARMS, type ArmsMoveId } from '../arsenal/weapons.ts';
import { FOES } from '../arsenal/foes.ts';
import type { FoeId } from '../arsenal/types.ts';
import type { Lost } from '../types.ts';
import { LONG } from './executions/index.ts';
/** Every blow in the game, as data. Seconds and metres. The sim plays these; the renderer finds a clip by the same id and bends its time to fit, so contact on screen is contact in the sim. */

/** The way a blade travels, seen by whoever holds it. */
export type Way = 'left' | 'right' | 'down' | 'up' | 'thrust' | 'round';
/** What a blow does to a body. Each is stronger than the last. `turned`: stopped by a guard. */
export type React = 'turned' | 'flinch' | 'stagger' | 'launch' | 'down' | 'broken';
/** Where a body was struck from, seen by the one struck. */
export type Side = 'front' | 'back' | 'left' | 'right';

export interface Hit {
  /** Dangerous from here to here. `at` in the clip marks is the middle. */
  from: number; to: number; way: Way; dmg: number;
  /** Taken off the target's poise. At none it is broken, and open to a finisher. */
  poise: number; react: React;
  /** Metres from centre to centre beyond the target's own radius, and half the angle covered. */
  reach: number; arc: number;
  /** It goes round, and each is struck as it comes to him: radians to the hero's left of straight ahead at `from`, and at `to`. Absent: everybody at once. */
  sweep?: readonly [number, number];
  /** Metres it drives the target. */
  push: number;
  /** Metres a second at which it throws one of the many upward as well. */
  fling?: number;
  /** Ticks both bodies hold still at contact. The rest of the world goes on. */
  stop: number;
}
/** Red blows go through a parry and must be dodged. White ones can be parried or blocked. */
export type Tell = 'white' | 'red';
interface Base { dur: number; hits: readonly Hit[]; /** Metres the body travels of its own accord, and when. */ go: { from: number; to: number; m: number } }

export interface HeroMove extends Base {
  /** Earliest moment each answer may cut in. Before it the press is remembered, not lost. */
  light: number; heavy: number; guard: number;
  /** It may stretch its travel by this much to arrive at its target. */
  warp: number;
  /** How far from his man he ends, body to body, if not where the others do. */ keep?: number;
  /** What the next press turns into. Absent: the chain starts again. */
  then?: { light?: HeroMoveId; heavy?: HeroMoveId };
  /** Blows weaker than a stagger do not stop it from here to here. */
  armour?: { from: number; to: number };
}
const hit = (from: number, to: number, way: Way, dmg: number, poise: number, react: React, push: number, stop: number, reach = 2.1, arc = 1.15): Hit => ({ from, to, way, dmg, poise, react, reach, arc, push, stop });

/** Light: three quick cuts that flow, and a fourth with weight. Heavy at any point in the chain ends it a different way, so that a chain is a choice. */
export const HERO = {
  light1: { dur: 0.62, hits: [hit(0.15, 0.22, 'left', 15, 12, 'flinch', 0.35, 4)], go: { from: 0.04, to: 0.17, m: 0.5 }, warp: 2.6, light: 0.3, heavy: 0.3, guard: 0.2, then: { light: 'light2', heavy: 'rise' } },
  light2: { dur: 0.62, hits: [hit(0.14, 0.21, 'right', 15, 12, 'flinch', 0.35, 4)], go: { from: 0.03, to: 0.16, m: 0.5 }, warp: 2.2, light: 0.29, heavy: 0.29, guard: 0.2, then: { light: 'light3', heavy: 'wheel' } },
  light3: { dur: 0.7, hits: [hit(0.13, 0.18, 'up', 9, 9, 'flinch', 0.2, 3), hit(0.3, 0.36, 'left', 13, 11, 'flinch', 0.4, 5)], go: { from: 0.03, to: 0.3, m: 0.8 }, warp: 2.2, keep: 0.78, light: 0.46, heavy: 0.46, guard: 0.38, then: { light: 'light4', heavy: 'drive' } },
  light4: { dur: 0.95, hits: [{ ...hit(0.31, 0.39, 'down', 30, 30, 'stagger', 1.1, 8, 2.3, 0.8), fling: 3.2 }], go: { from: 0.12, to: 0.33, m: 0.9 }, warp: 2.4, light: 0.62, heavy: 0.62, guard: 0.5 },
  /** Alone, a heavy breaks guards. Held, it gathers: see `gather`. */
  heavy: { dur: 1.0, hits: [hit(0.4, 0.48, 'down', 34, 48, 'stagger', 1.2, 9, 2.4, 0.9)], go: { from: 0.2, to: 0.42, m: 1.1 }, warp: 2.4, light: 0.68, heavy: 0.68, guard: 0.56, then: { light: 'light2', heavy: 'wheel' }, armour: { from: 0.25, to: 0.48 } },
  gathered: { dur: 1.05, hits: [{ ...hit(0.14, 0.24, 'down', 62, 90, 'down', 2.2, 13, 2.7, 1.1), fling: 6.5 }], go: { from: 0, to: 0.16, m: 1.6 }, warp: 3, light: 0.72, heavy: 0.72, guard: 0.58, armour: { from: 0, to: 0.24 } },
  /** Cut, heavy: takes one foe off its feet. */
  rise: { dur: 0.92, hits: [hit(0.24, 0.32, 'up', 20, 30, 'launch', 0.4, 8, 2.2, 0.8)], go: { from: 0.05, to: 0.25, m: 0.7 }, warp: 2.2, light: 0.46, heavy: 0.5, guard: 0.44, then: { light: 'light3', heavy: 'drive' } },
  /** Cut, cut, heavy: all round, for when they close in. */
  wheel: { dur: 1.0, hits: [{ ...hit(0.28, 0.46, 'round', 24, 34, 'stagger', 1.6, 7, 2.7, Math.PI), fling: 5 }], go: { from: 0.1, to: 0.3, m: 0.3 }, warp: 1, keep: 0.78, light: 0.66, heavy: 0.66, guard: 0.56, armour: { from: 0.2, to: 0.46 } },
  /** Cut, cut, cut, heavy: a thrust that carries a foe back, into its friends, a wall or the dark. */
  drive: { dur: 1.05, hits: [{ ...hit(0.3, 0.42, 'thrust', 38, 44, 'down', 5, 10, 2.8, 0.5), fling: 4.5 }], go: { from: 0.12, to: 0.34, m: 1.8 }, warp: 2.6, light: 0.72, heavy: 0.72, guard: 0.6 },
  /** Out of a sprint. */
  dash: { dur: 0.85, hits: [hit(0.22, 0.32, 'right', 24, 28, 'stagger', 1.4, 7, 2.4, 1.1)], go: { from: 0, to: 0.26, m: 2.6 }, warp: 3.2, light: 0.48, heavy: 0.48, guard: 0.42, then: { light: 'light2', heavy: 'wheel' } },
  /** Out of a dodge. */
  turn: { dur: 0.66, hits: [hit(0.16, 0.24, 'right', 15, 16, 'flinch', 0.5, 5, 2.3, 1.4)], go: { from: 0.02, to: 0.18, m: 0.9 }, warp: 2.8, light: 0.32, heavy: 0.32, guard: 0.28, then: { light: 'light2', heavy: 'rise' } },
  /** Out of the air. `from` counts from landing. */
  plunge: { dur: 0.8, hits: [hit(0, 0.08, 'down', 36, 50, 'down', 1.8, 10, 2.6, Math.PI)], go: { from: 0, to: 0.05, m: 0 }, warp: 0, light: 0.5, heavy: 0.5, guard: 0.4 },
  /** Into a foe opened by a parry. */
  riposte: { dur: 0.8, hits: [hit(0.2, 0.28, 'thrust', 46, 50, 'stagger', 0.6, 9, 2.4, 0.9)], go: { from: 0.02, to: 0.2, m: 0.8 }, warp: 3, light: 0.46, heavy: 0.46, guard: 0.4, then: { light: 'light2', heavy: 'drive' } },
  /** In the air, with a foe up there: two cuts that hold them both aloft, one all round that sends everybody off, and one straight down. See sky.ts. */
  sky1: { dur: 0.42, hits: [hit(0.11, 0.17, 'left', 9, 10, 'launch', 0.1, 4, 2.4, 1.4)], go: { from: 0, to: 0, m: 0 }, warp: 0, light: 0.25, heavy: 0.24, guard: 0 },
  sky2: { dur: 0.42, hits: [hit(0.11, 0.17, 'right', 9, 10, 'launch', 0.1, 4, 2.4, 1.4)], go: { from: 0, to: 0, m: 0 }, warp: 0, light: 0.25, heavy: 0.24, guard: 0 },
  sky3: { dur: 0.6, hits: [{ ...hit(0.18, 0.28, 'round', 16, 20, 'launch', 4.5, 7, 2.7, Math.PI), fling: 3 }], go: { from: 0, to: 0, m: 0 }, warp: 0, light: 0.36, heavy: 0.36, guard: 0 },
  smash: { dur: 0.6, hits: [hit(0.22, 0.27, 'down', 22, 40, 'launch', 0, 10, 2.6, 1.3)], go: { from: 0, to: 0, m: 0 }, warp: 0, light: 0.6, heavy: 0.6, guard: 0 },
} as const satisfies Record<string, Omit<HeroMove, 'then'> & { then?: { light?: string; heavy?: string } }>;
export type HeroMoveId = BladeMoveId | ArmsMoveId;
export type BladeMoveId = 'light1' | 'light2' | 'light3' | 'light4' | 'heavy' | 'gathered' | 'rise' | 'wheel' | 'drive' | 'dash' | 'turn' | 'plunge' | 'riposte' | 'sky1' | 'sky2' | 'sky3' | 'smash';
/** The blade's blows are above; those of the other weapons are in `arsenal/weapons.ts`. */
export const heroMove = (id: HeroMoveId): HeroMove => (id in HERO ? HERO[id as BladeMoveId] : ARMS[id as ArmsMoveId]) as HeroMove;

/** How high the steel goes through a man who stands before him: where it enters and where it leaves, for each hit of a blow. Read off the clips. */
const LINES: Partial<Record<HeroMoveId, readonly (readonly [number, number])[]>> = {
  light1: [[1.2, 1.12]], light2: [[1.24, 1.2]], light3: [[1.3, 1.5], [1.2, 1.12]], rise: [[0.92, 1.4]], wheel: [[1.2, 1.16]], dash: [[1.0, 1.06]], turn: [[0.95, 0.88]], sky1: [[0.95, 0.85]], sky2: [[1.0, 1.0]], sky3: [[1.1, 1.08]],
};
export const lineOf = (id: HeroMoveId | null, n: number, way: Way): readonly [number, number] => (id && LINES[id]?.[n]) || (way === 'round' ? [1.1, 1.1] : way === 'up' ? [0.8, 1.5] : [1.3, 1.2]);

/** Two bodies, one clip each, locked together. Nobody can touch either. `kill`: when it dies. `gap`: metres apart at the start. */
export interface Finisher { dur: number; kill: number; gap: number; stops: readonly { at: number; ticks: number }[] }
/** A kill for the many: under a second from the first touch to the next man. What comes off and how he goes is written with it. `needs`: from behind, on one who lies, with a second man near, or room for him to go past. */
export interface Quick extends Finisher { lost: readonly Lost[]; force: number; way: Hit['way']; needs?: 'back' | 'down' | 'second' | 'past' }
export const QUICK = {
  reap: { dur: 0.8, kill: 0.46, gap: 1.3, stops: [{ at: 0.17, ticks: 3 }, { at: 0.46, ticks: 5 }], lost: ['legL', 'head'], force: 1.4, way: 'left' },
  spit: { dur: 0.85, kill: 0.56, gap: 1.15, stops: [{ at: 0.18, ticks: 4 }, { at: 0.56, ticks: 5 }], lost: [], force: 4, way: 'thrust' },
  throat: { dur: 0.75, kill: 0.42, gap: 0.5, stops: [{ at: 0.14, ticks: 4 }, { at: 0.42, ticks: 4 }], lost: [], force: 1, way: 'right', needs: 'back' },
  break: { dur: 0.85, kill: 0.62, gap: 0.85, stops: [{ at: 0.22, ticks: 5 }, { at: 0.62, ticks: 7 }], lost: [], force: 0.6, way: 'down' },
  skewer: { dur: 0.75, kill: 0.44, gap: 1.05, stops: [{ at: 0.2, ticks: 6 }, { at: 0.44, ticks: 3 }], lost: [], force: 1.6, way: 'right', needs: 'second' },
  pass: { dur: 0.8, kill: 0.5, gap: -0.8, stops: [{ at: 0.13, ticks: 3 }, { at: 0.5, ticks: 6 }], lost: ['armR'], force: 1.2, way: 'down', needs: 'past' },
  whirl: { dur: 0.62, kill: 0.24, gap: 1.25, stops: [{ at: 0.24, ticks: 5 }], lost: ['head'], force: 1.6, way: 'left', needs: 'second' },
  hook: { dur: 0.85, kill: 0.58, gap: 1.1, stops: [{ at: 0.18, ticks: 4 }, { at: 0.58, ticks: 7 }], lost: ['half'], force: 0.8, way: 'down' },
  pin: { dur: 0.55, kill: 0.2, gap: 0.65, stops: [{ at: 0.2, ticks: 6 }], lost: [], force: 0.4, way: 'down', needs: 'down' },
} as const satisfies Record<string, Quick>;
export type QuickId = keyof typeof QUICK;
/** Those that need nothing but the man in front, in the order he goes through them. */
const PLAIN = ['reap', 'hook', 'spit', 'pass', 'break'] as const;
/** Chosen by what is there: a ledge to throw it from, a wall to pin it to, the ground it lies on, its back, or nothing. */
export const FINISH = {
  front1: { dur: 1.7, kill: 1.05, gap: 1.2, stops: [{ at: 0.35, ticks: 6 }, { at: 1.05, ticks: 12 }] },
  front2: { dur: 1.9, kill: 1.3, gap: 1.2, stops: [{ at: 0.45, ticks: 6 }, { at: 1.3, ticks: 12 }] },
  back: { dur: 1.4, kill: 0.8, gap: 0.9, stops: [{ at: 0.8, ticks: 12 }] },
  ground: { dur: 1.2, kill: 0.6, gap: 0.8, stops: [{ at: 0.6, ticks: 12 }] },
  wall: { dur: 1.6, kill: 0.95, gap: 1.1, stops: [{ at: 0.4, ticks: 7 }, { at: 0.95, ticks: 12 }] },
  ledge: { dur: 1.5, kill: 0.85, gap: 1.1, stops: [{ at: 0.85, ticks: 8 }] },
  great: { dur: 2.6, kill: 1.95, gap: 1.8, stops: [{ at: 0.6, ticks: 8 }, { at: 1.3, ticks: 8 }, { at: 1.95, ticks: 14 }] },
  ...QUICK, ...LONG,
} as const satisfies Record<string, Finisher>;
export type FinishId = keyof typeof FINISH;
export const quickOf = (id: FinishId): Quick | null => (id in QUICK ? QUICK[id as QuickId] : null);
/** The n-th kill of the many. `far`: how far behind this man the next one stands along the thrust, if he stands there; `beside`: one is within the blade's round; `past`: there is floor to go by him. */
export const quick = (n: number, at: { back: boolean; down: boolean; far: boolean; beside: boolean; past: boolean }): QuickId => { if (at.down) return 'pin'; if (n % 3 !== 2) { if (at.far) return 'skewer'; if (at.beside) return 'whirl'; } if (at.back) return 'throat'; const id = PLAIN[n % PLAIN.length]; return id === 'pass' && !at.past ? 'break' : id; };

export interface FoeMove extends Base {
  tell: Tell;
  /** Begun when the hero is between these many metres away. */
  near: number; far: number;
  /** It turns to follow the hero until this moment, then it is committed. Get out of the line after it. */
  track: number;
  /** It may stretch its travel by this much to arrive. */
  warp: number;
  /** How often it is picked against the others. */
  weight: number;
  /** From here to the end it is open: every blow bites. */
  open: number;
}
/** Each has its own rhythm: one that comes at once, one that waits, one that comes twice. Reading which is the fight. */
export const FOE = {
  umbra: {
    cut: { tell: 'white', near: 0, far: 3.4, dur: 1.45, hits: [hit(0.6, 0.68, 'left', 22, 22, 'flinch', 1.2, 4, 1.9, 0.9)], go: { from: 0.4, to: 0.62, m: 0.8 }, warp: 1.6, track: 0.5, open: 0.8, weight: 3 },
    pair: { tell: 'white', near: 0, far: 3.2, dur: 2.05, hits: [hit(0.55, 0.62, 'right', 16, 18, 'flinch', 0.8, 4, 1.9, 0.9), hit(1.02, 1.1, 'left', 19, 22, 'flinch', 1.2, 4, 2, 0.9)], go: { from: 0.38, to: 1.04, m: 1.7 }, warp: 1.6, track: 0.95, open: 1.25, weight: 2 },
    /** Held at the top until you have flinched. */
    high: { tell: 'white', near: 0, far: 3.6, dur: 2.1, hits: [hit(1.08, 1.17, 'down', 34, 40, 'stagger', 1.6, 6, 2, 0.6)], go: { from: 0.9, to: 1.1, m: 1.1 }, warp: 1.6, track: 0.98, open: 1.3, weight: 1.5 },
    lunge: { tell: 'white', near: 3.4, far: 6.5, dur: 1.75, hits: [hit(0.82, 0.95, 'thrust', 29, 30, 'stagger', 1.8, 5, 1.9, 0.45)], go: { from: 0.62, to: 0.88, m: 3.6 }, warp: 1.8, track: 0.66, open: 1.1, weight: 2 },
    sweep: { tell: 'red', near: 0, far: 2.8, dur: 1.9, hits: [hit(0.88, 1.02, 'round', 25, 40, 'down', 2, 6, 2.2, 2.2)], go: { from: 0.7, to: 0.9, m: 0.6 }, warp: 1, track: 0.8, open: 1.2, weight: 0.8 },
  },
  brute: {
    slam: { tell: 'red', near: 0, far: 4, dur: 2.3, hits: [hit(0.98, 1.08, 'down', 32, 70, 'down', 3, 9, 2.7, 0.7)], go: { from: 0.75, to: 1, m: 1.2 }, warp: 1.6, track: 0.82, open: 1.2, weight: 3 },
    swipes: { tell: 'white', near: 0, far: 3.6, dur: 2.7, hits: [hit(0.8, 0.92, 'left', 23, 45, 'stagger', 2, 7, 2.6, 1.2), hit(1.45, 1.57, 'right', 25, 45, 'stagger', 2.4, 7, 2.6, 1.2)], go: { from: 0.6, to: 1.5, m: 2.2 }, warp: 1.6, track: 1.3, open: 1.75, weight: 2 },
    charge: { tell: 'red', near: 5, far: 12, dur: 2.9, hits: [hit(0.95, 1.75, 'thrust', 24, 80, 'launch', 3.5, 8, 1.2, 0.9)], go: { from: 0.95, to: 1.75, m: 9.5 }, warp: 0, track: 0.9, open: 1.85, weight: 2 },
    stamp: { tell: 'red', near: 0, far: 2.2, dur: 1.6, hits: [hit(0.62, 0.7, 'round', 14, 50, 'stagger', 3, 6, 1.6, Math.PI)], go: { from: 0, to: 0, m: 0 }, warp: 0, track: 0.4, open: 1.0, weight: 1 },
  },
  hound: {
    leap: { tell: 'white', near: 2.4, far: 5.4, dur: 1.75, hits: [hit(0.42, 0.84, 'thrust', 21, 26, 'flinch', 1, 4, 0.85, 1)], go: { from: 0.42, to: 0.84, m: 5.2 }, warp: 0, track: 0.36, open: 0.86, weight: 3 },
    snap: { tell: 'white', near: 0, far: 2.6, dur: 1.15, hits: [hit(0.34, 0.42, 'thrust', 15, 16, 'flinch', 0.6, 3, 1.1, 0.7)], go: { from: 0.24, to: 0.36, m: 1 }, warp: 0.8, track: 0.3, open: 0.5, weight: 1 },
  },
  archer: {
    shot: { tell: 'white', near: 5, far: 18, dur: 2.4, hits: [], go: { from: 0, to: 0, m: 0 }, warp: 0, track: 0.85, open: 1.1, weight: 3 },
    kick: { tell: 'white', near: 0, far: 2.2, dur: 1.4, hits: [hit(0.4, 0.48, 'thrust', 6, 30, 'stagger', 2.6, 4, 1.4, 0.7)], go: { from: 0.3, to: 0.42, m: 0.4 }, warp: 0.6, track: 0.3, open: 0.6, weight: 1 },
  },
} as const satisfies Record<string, Record<string, FoeMove>>;
export type FoeKind = keyof typeof FOE | FoeId;
export const foeMoves = (k: FoeKind) => (k in FOE ? FOE[k as keyof typeof FOE] : FOES[k as FoeId].moves) as Record<string, FoeMove>;
