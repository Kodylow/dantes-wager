/** What each wound makes of the man who comes back with it. Numbers in metres and seconds, as in combat/moves.ts. */
import { FOE, type FoeMove, type Hit, type React, type Way } from '../combat/moves.ts';
import { GUISES, type GuiseId } from '../arsenal/guises.ts';
import type { CastMove, Element, Nature } from '../arsenal/types.ts';
import type { Brand, Cut, Kind } from './record.ts';

const hit = (from: number, to: number, way: Way, dmg: number, poise: number, react: React, push: number, stop: number, reach: number, arc: number): Hit => ({ from, to, way, dmg, poise, react, push, stop, reach, arc });
const U = FOE.umbra, none = { from: 0, to: 0, m: 0 };
export interface Verse { text: string; ref: [canto: number, from: number, to: number] }
export interface Form {
  /** Ours. What people call him now. */ epithet: string; /** Ours. What the player should notice, said once in the record. */ reads: string;
  /** Longfellow's lines for it. A test checks them. */ verse: Verse;
  speed: number; keep: number; moves: Record<string, CastMove>;
  /** What only he does. He begins with it, so that nobody has to be told who he is. */ own: string;
}
/** His answer to a blow he has foreseen: quick, white, and meant to be parried. */
const therefore: FoeMove = { tell: 'white', near: 0, far: 3.2, dur: 1.35, hits: [hit(0.42, 0.5, 'thrust', 22, 26, 'stagger', 1.6, 6, 2.3, 0.7)], go: { from: 0.24, to: 0.44, m: 0.8 }, warp: 1.4, track: 0.36, open: 0.6, weight: 0 };
export const FORMS: Record<Cut, Form> = {
  head: {
    epithet: 'who carries his head', reads: 'He holds his head like a lantern, and sees behind him. Knock it from his hand and he is blind.',
    verse: { text: 'And by the hair it held the head dissevered,\nHung from the hand in fashion of a lantern,', ref: [28, 121, 122] }, speed: 1, keep: 3.4, own: 'lantern',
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
    verse: { text: 'The stumps uplifting through the murky air,\nSo that the blood made horrible his face,', ref: [28, 104, 105] }, speed: 1.1, keep: 3.2, own: 'club',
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
    verse: { text: 'Turned round, and never was a mastiff loosened\nIn so much hurry to pursue a thief.', ref: [21, 44, 45] }, speed: 1, keep: 4.6, own: 'stoop',
    moves: {
      /** From far off, down on top of him. */
      stoop: { tell: 'red', near: 2.6, far: 9, dur: 2, hits: [hit(0.92, 1.04, 'down', 28, 60, 'down', 2.4, 8, 1.9, Math.PI)], go: { from: 0.5, to: 0.94, m: 4 }, warp: 4.5, track: 0.5, open: 1.12, weight: 3 },
      cut: U.cut, lunge: { ...U.lunge, weight: 2.4 },
    },
  },
  half: {
    epithet: 'who is two', reads: 'You cut him through the middle, and it never closed. A level stroke goes through the gap. Strike down, or thrust.',
    verse: { text: 'And they were two in one, and one in two;\nHow that can be, He knows who so ordains it.', ref: [28, 125, 126] }, speed: 0.95, keep: 3.8, own: 'sunder',
    moves: {
      /** The upper half goes on without the lower. */
      sunder: { tell: 'white', near: 1.4, far: 5.6, dur: 2.1, hits: [hit(0.8, 0.94, 'left', 24, 34, 'stagger', 1.6, 6, 4.4, 0.75)], go: none, warp: 0, track: 0.7, open: 1.1, weight: 3 },
      pair: U.pair, high: U.high, sweep: { ...U.sweep, weight: 1.2 },
    },
  },
  whole: {
    epithet: 'who would not stay dead', reads: 'His wounds have closed. He remembers which blows made them.',
    verse: { text: 'The ashes drew together, and of themselves\nInto himself they instantly returned.', ref: [24, 104, 105] }, speed: 1.1, keep: 3.2, own: 'pair',
    moves: { cut: U.cut, pair: { ...U.pair, weight: 3 }, high: U.high, lunge: U.lunge, sweep: U.sweep },
  },
};
FORMS.armR = FORMS.armL;

/** When an archer lets go, by blow: seconds into it, and how far to the side of Dante in radians. */
export const SHOTS: Record<string, readonly { at: number; off: number }[]> = {
  shot: [{ at: 0.95, off: 0 }], volley: [{ at: 0.95, off: 0 }, { at: 1.4, off: 0 }, { at: 1.85, off: 0 }], foretold: [{ at: 0.95, off: 0 }, { at: 1.3, off: 0 }, { at: 1.65, off: 0 }], fan: [-0.15, 0, 0.15].map(off => ({ at: 1.05, off })),
};
/** A head sent on before him: when it leaves, how fast, how high it starts and is thrown, seconds it rolls, and what it does to whoever it meets. `tell` as for any blow. */
export interface Thrown { at: number; speed: number; from: number; up: number; roll: number; r: number; hit: Hit }
export const THROWN: Record<string, Thrown> = {
  bowl: { at: 0.98, speed: 13, from: 0.5, up: 0.4, roll: 1.1, r: 0.75, hit: hit(0, 0, 'thrust', 30, 70, 'down', 3, 9, 0, 0) },
  fetch: { at: 0.5, speed: 11, from: 0.9, up: 2.6, roll: 0.35, r: 0.55, hit: hit(0, 0, 'thrust', 20, 24, 'flinch', 1, 4, 0, 0) },
};
/** The moment it leaves him. It touches nobody itself: the head does that, wherever it is by then. */
const leaves = (at: number): Hit => hit(at, at + 0.04, 'thrust', 0, 0, 'flinch', 0, 0, -9, 0);
const G = FOE.brute, H = FOE.hound, A = FOE.archer, giants: Verse = { text: 'His face appeared to me as long and large\nAs is at Rome the pine-cone of Saint Peter’s,', ref: [31, 58, 59] };
const shove: FoeMove = { tell: 'white', near: 0, far: 3.8, dur: 1.9, hits: [hit(0.6, 0.7, 'thrust', 22, 45, 'stagger', 3, 7, 2.8, 0.8)], go: { from: 0.4, to: 0.62, m: 0.8 }, warp: 1.2, track: 0.5, open: 0.85, weight: 0 };
const bite: FoeMove = { ...H.snap, hits: [hit(0.3, 0.38, 'thrust', 15, 16, 'flinch', 0.6, 3, 1.3, 0.8)], weight: 0 }, kick: FoeMove = { ...A.kick, weight: 0 };
/** The other bodies. Each loses only what it can still fight without, and `whole` is for one whose wound has closed. */
const OTHERS: Record<Exclude<Kind, 'umbra'>, Partial<Record<Cut, Form>> & { whole: Form }> = {
  brute: {
    head: {
      epithet: 'who bowls his own head', reads: 'He bowls his head along the ground at you, and then he has to go and find it. Get out of its way, and strike while he gropes.', verse: giants, speed: 1, keep: 3.8, own: 'bowl',
      moves: { slam: { ...G.slam, weight: 2 }, swipes: G.swipes, stamp: G.stamp, bowl: { tell: 'red', near: 3, far: 13, dur: 1.75, hits: [leaves(0.98)], go: none, warp: 0, track: 0.86, open: 1.1, weight: 5 } },
    },
    armL: {
      epithet: 'whose arm you took', reads: 'He swings the arm you took, and it is as long as you are. Two strokes, and they reach far. Go in under them.', verse: { text: 'And one, who both his hands dissevered had,\nThe stumps uplifting through the murky air,', ref: [28, 103, 104] }, speed: 1.1, keep: 4.2, own: 'thrash',
      moves: { thrash: { ...G.swipes, far: 4.8, hits: [hit(0.8, 0.94, 'left', 23, 45, 'stagger', 2.4, 7, 3.7, 1.35), hit(1.4, 1.54, 'right', 25, 45, 'down', 3, 8, 3.7, 1.35)], weight: 3 }, slam: G.slam, charge: G.charge },
    },
    whole: {
      epithet: 'who shakes the ground', reads: 'His wounds have closed. When he stamps, the ground throws down everyone within five paces.', verse: { text: 'There never was an earthquake of such might\nThat it could shake a tower so violently,', ref: [31, 106, 107] }, speed: 1.1, keep: 3.6, own: 'quake',
      moves: { slam: G.slam, swipes: G.swipes, charge: G.charge, quake: { tell: 'red', near: 0, far: 5.4, dur: 2.5, hits: [hit(1.08, 1.18, 'round', 20, 60, 'down', 3, 9, 4.6, Math.PI)], go: none, warp: 0, track: 0.5, open: 1.35, weight: 2.4 } },
    },
  },
  hound: {
    head: {
      epithet: 'whose head hunts without it', reads: 'Its head comes for you first, and then the rest of it cannot see. Knock the head away and cut the body down.', verse: { text: 'On him who had crouched down they set their teeth,\nAnd him they lacerated piece by piece,', ref: [13, 127, 128] }, speed: 1, keep: 4.8, own: 'fetch',
      moves: { fetch: { tell: 'white', near: 1.6, far: 8, dur: 1.15, hits: [leaves(0.5)], go: none, warp: 0, track: 0.42, open: 0.6, weight: 5 }, snap: H.snap },
    },
    leg: {
      epithet: 'that runs on three legs', reads: 'It never stands still. Watch where it lands, and cut as it comes down.', verse: { text: 'She-mastiffs, ravenous, and swift of foot\nAs greyhounds, who are issuing from the chain.', ref: [13, 125, 126] }, speed: 1, keep: 4.4, own: 'leap',
      moves: { leap: { ...H.leap, near: 1.8, far: 6.5 }, snap: H.snap },
    },
    whole: {
      epithet: 'that will not lie down', reads: 'Its wounds have closed. When it howls, get out of reach of the sound.', verse: { text: 'With his three gullets like a dog is barking\nOver the people that are there submerged.', ref: [6, 14, 15] }, speed: 1.1, keep: 4.6, own: 'bay',
      moves: { leap: H.leap, snap: H.snap, bay: { tell: 'red', near: 0, far: 6, dur: 2, hits: [hit(0.95, 1.08, 'round', 10, 50, 'stagger', 3, 5, 4.4, Math.PI)], go: none, warp: 0, track: 0.8, open: 1.2, weight: 1.6 } },
    },
  },
  archer: {
    armL: {
      epithet: 'who draws with his teeth', reads: 'He looses three at once. Stand between two of them, or turn one back at him.', verse: { text: 'Chiron an arrow took, and with the notch\nBackward upon his jaws he put his beard.', ref: [12, 77, 78] }, speed: 1, keep: 9, own: 'fan',
      moves: { fan: { ...A.shot, tell: 'white', dur: 2.5, open: 1.2 }, kick: A.kick },
    },
    whole: {
      epithet: 'who kept the arrow', reads: 'He looses three, one after another. Turn the last one back.', verse: { text: 'Cord never shot an arrow from itself\nThat sped away athwart the air so swift,', ref: [8, 13, 14] }, speed: 1.1, keep: 9, own: 'volley',
      moves: { volley: { ...A.shot, tell: 'white', dur: 3, track: 1.75, open: 2 }, kick: A.kick },
    },
  },
};
for (const [k, answer] of [['brute', shove], ['hound', bite], ['archer', kick]] as const) for (const f of Object.values(OTHERS[k])) f.moves = { ...f.moves, therefore: answer };
/** How one of this body fights with this wound. A body that does not have the wound fights as one that has closed. */
export const formOf = (r: { kind: Kind; cut: Cut }): Form => r.kind === 'umbra' ? FORMS[r.cut] : OTHERS[r.kind][r.cut === 'armR' ? 'armL' : r.cut] ?? OTHERS[r.kind].whole;
/** Every one there is, for the tests and the lab. */
export const FORM_LIST: readonly Form[] = [...Object.values(FORMS), ...Object.values(OTHERS).flatMap(o => Object.values(o))];
/** The wounds each of the other bodies comes back with, likeliest first, and its health: they come alone, and must last as long as a man does. */
export const BODIES: Record<Exclude<Kind, 'umbra'>, { cuts: readonly Cut[]; hp: number; /** Weight of stance: what a blow must wear down before he is open. */ poise: number; /** Metres off he lands, when not as a man does. */ near?: number; far?: number; /** Seconds he comes on before he fights, when not as a man does. */ walk?: number }> = { brute: { cuts: ['head', 'armL'], hp: 270, poise: 230 }, hound: { cuts: ['head', 'leg'], hp: 200, poise: 170, walk: 0.35 }, archer: { cuts: ['armL', 'whole'], hp: 120, poise: 110, near: 8.5, far: 12.5, walk: 0.5 } };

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
export function movesFor(cut: Cut, brand: Brand | null, kind: Kind = 'umbra'): Record<string, CastMove> {
  const m = brand ? MARKS[brand] : null, out: Record<string, CastMove> = {}; for (const [k, v] of Object.entries({ therefore, ...formOf({ kind, cut }).moves })) out[k] = m?.charge && v.hits.length ? { ...v, element: m.element, charge: m.charge } : v;
  if (m?.guise && kind === 'umbra') out[m.guise] = { ...GUISES[m.guise].move, weight: 1.1 }; return out;
}
