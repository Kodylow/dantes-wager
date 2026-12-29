/** What each wound makes of the man who comes back with it. Numbers in metres and seconds, as in combat/moves.ts. */
import { FOE, type FoeMove, type Hit, type React, type Way } from '../combat/moves.ts';
import { GUISES, type GuiseId } from '../arsenal/guises.ts';
import type { CastMove, Element, Nature } from '../arsenal/types.ts';
import type { Brand, Cut } from './record.ts';

const hit = (from: number, to: number, way: Way, dmg: number, poise: number, react: React, push: number, stop: number, reach: number, arc: number): Hit => ({ from, to, way, dmg, poise, react, push, stop, reach, arc });
const U = FOE.umbra, none = { from: 0, to: 0, m: 0 };
export interface Verse { text: string; ref: [canto: number, from: number, to: number] }
export interface Form {
  /** Ours. What people call him now. */ epithet: string; /** Ours. What the player should notice, said once in the record. */ reads: string;
  /** Longfellow's lines for it. A test checks them. */ verse: Verse;
  speed: number; keep: number; moves: Record<string, CastMove>;
}
/** His answer to a blow he has foreseen: quick, white, and meant to be parried. */
const therefore: FoeMove = { tell: 'white', near: 0, far: 3.2, dur: 1.35, hits: [hit(0.42, 0.5, 'thrust', 22, 26, 'stagger', 1.6, 6, 2.3, 0.7)], go: { from: 0.24, to: 0.44, m: 0.8 }, warp: 1.4, track: 0.36, open: 0.6, weight: 0 };
export const FORMS: Record<Cut, Form> = {
  head: {
    epithet: 'who carries his head', reads: 'He holds his head like a lantern, and sees behind him. Knock it from his hand and he is blind.',
    verse: { text: 'And by the hair it held the head dissevered,\nHung from the hand in fashion of a lantern,', ref: [28, 121, 122] }, speed: 1, keep: 3.4,
    moves: {
      cut: U.cut, lunge: { ...U.lunge, weight: 1.6 },
      /** The head goes round on its hair, twice, at the length of his arm. */
      lantern: { tell: 'red', near: 0, far: 4.2, dur: 2.5, hits: [hit(0.92, 1.04, 'round', 20, 40, 'stagger', 1.4, 6, 3, 2.6), hit(1.4, 1.54, 'round', 26, 50, 'down', 2.4, 8, 3.3, 2.6)], go: { from: 0.8, to: 1.45, m: 2.4 }, warp: 1.4, track: 1.2, open: 1.7, weight: 3 },
      /** Lifted up, it cries out, and nobody near can stand it. */
      cry: { tell: 'red', near: 2.2, far: 7, dur: 2.4, hits: [hit(1.15, 1.3, 'round', 10, 60, 'stagger', 3, 5, 5, Math.PI)], go: none, warp: 0, track: 1, open: 1.5, weight: 1.3 },
    },
  },
  armL: {
    epithet: 'with one hand', reads: 'He beats you with the arm you took. It comes in threes.',
    verse: { text: 'The stumps uplifting through the murky air,\nSo that the blood made horrible his face,', ref: [28, 104, 105] }, speed: 1.1, keep: 3.2,
    moves: {
      /** Three, and the third comes late. */
      club: { tell: 'white', near: 0, far: 3.6, dur: 2.5, hits: [hit(0.56, 0.64, 'left', 14, 18, 'flinch', 0.6, 4, 2.3, 1), hit(0.92, 1, 'right', 14, 18, 'flinch', 0.6, 4, 2.3, 1), hit(1.5, 1.6, 'down', 26, 40, 'stagger', 1.6, 7, 2.4, 0.7)], go: { from: 0.4, to: 1.52, m: 2.2 }, warp: 1.8, track: 1.4, open: 1.75, weight: 3 },
      /** Thrown, and it comes back to him. */
      hurl: { tell: 'white', near: 3.6, far: 9, dur: 2.1, hits: [hit(0.8, 1, 'thrust', 20, 28, 'stagger', 1.6, 5, 8.6, 0.12)], go: none, warp: 0, track: 0.68, open: 1.15, weight: 2.4 },
      high: { ...U.high, weight: 1.2 }, sweep: U.sweep,
    },
  },
  armR: null as never,
  leg: {
    epithet: 'who goes upon one leg', reads: 'He cannot walk, so he leaps. Watch where he will come down.',
    verse: { text: 'Turned round, and never was a mastiff loosened\nIn so much hurry to pursue a thief.', ref: [21, 44, 45] }, speed: 1, keep: 4.6,
    moves: {
      /** From far off, down on top of him. */
      stoop: { tell: 'red', near: 2.6, far: 9, dur: 2, hits: [hit(0.92, 1.04, 'down', 28, 60, 'down', 2.4, 8, 1.9, Math.PI)], go: { from: 0.5, to: 0.94, m: 4 }, warp: 4.5, track: 0.5, open: 1.12, weight: 3 },
      cut: U.cut, lunge: { ...U.lunge, weight: 2.4 },
    },
  },
  half: {
    epithet: 'who is two', reads: 'You cut him through the middle, and it never closed. A level stroke goes through the gap. Strike down, or thrust.',
    verse: { text: 'And they were two in one, and one in two;\nHow that can be, He knows who so ordains it.', ref: [28, 125, 126] }, speed: 0.95, keep: 3.8,
    moves: {
      /** The upper half goes on without the lower. */
      sunder: { tell: 'white', near: 1.4, far: 5.6, dur: 2.1, hits: [hit(0.8, 0.94, 'left', 24, 34, 'stagger', 1.6, 6, 4.4, 0.75)], go: none, warp: 0, track: 0.7, open: 1.1, weight: 3 },
      pair: U.pair, high: U.high, sweep: { ...U.sweep, weight: 1.2 },
    },
  },
  whole: {
    epithet: 'who would not stay dead', reads: 'His wounds have closed. He remembers which blows made them.',
    verse: { text: 'The ashes drew together, and of themselves\nInto himself they instantly returned.', ref: [24, 104, 105] }, speed: 1.1, keep: 3.2,
    moves: { cut: U.cut, pair: { ...U.pair, weight: 3 }, high: U.high, lunge: U.lunge, sweep: U.sweep },
  },
};
FORMS.armR = FORMS.armL;

export interface Mark { epithet: string; verse: Verse; guise: GuiseId | null; element: Element; charge: number; takes: Nature; /** Ours. */ reads: string }
/** What he died of clings to every blow he strikes, and feeds him. Its contrary is what he fears. */
export const MARKS: Record<Brand, Mark> = {
  fire: { epithet: 'who burns', verse: { text: 'Each swathes himself with that wherewith he burns.”', ref: [26, 48, 48] }, guise: null, element: 'fire', charge: 0.3, takes: { fire: 0, water: 1.8, ice: 1.4 }, reads: 'The fire you gave him is still in him. Water puts it out.' },
  ice: { epithet: 'who is still cold', verse: { text: 'Thereby Cocytus wholly was congealed.', ref: [34, 52, 52] }, guise: 'frozen', element: 'ice', charge: 0.25, takes: GUISES.frozen.takes, reads: 'He never thawed. Bring fire.' },
  water: { epithet: 'who drowned', verse: { text: 'The other sank, and rose again face downward;', ref: [21, 46, 46] }, guise: 'drenched', element: 'water', charge: 0.25, takes: GUISES.drenched.takes, reads: 'He is full of water. Cold will hold him.' },
  earth: { epithet: 'who was broken on stone', verse: { text: 'Rolling weights forward by main force of chest.', ref: [7, 27, 27] }, guise: 'gilded', element: 'earth', charge: 0, takes: GUISES.gilded.takes, reads: 'The stone that killed him is in his skin. Break his stance, not his health.' },
  wind: { epithet: 'who fell', verse: { text: 'Hurtles the spirits onward in its rapine;', ref: [5, 32, 32] }, guise: 'windborne', element: 'wind', charge: 0, takes: GUISES.windborne.takes, reads: 'You gave him to the air, and he learned it. Stand firm, or set stone in his way.' },
};
/** Everything a man in this state can do. */
export function movesFor(cut: Cut, brand: Brand | null): Record<string, CastMove> {
  const m = brand ? MARKS[brand] : null, out: Record<string, CastMove> = {}; for (const [k, v] of Object.entries({ ...FORMS[cut].moves, therefore })) out[k] = m?.charge && v.hits.length ? { ...v, element: m.element, charge: m.charge } : v;
  if (m?.guise) out[m.guise] = { ...GUISES[m.guise].move, weight: 1.1 }; return out;
}
