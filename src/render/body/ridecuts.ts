import type { Carry } from '../../sim/guardians/types.ts';
import type { Beat, Opts } from './motion.ts';
import { Motion } from './motion.ts';
import type { Take } from './ridetakes.ts';
import { GUARD } from './herocuts.ts';
import { BULL_CUTS } from './bullcuts.ts';
import { EMPEROR_CUTS } from './emperorcuts.ts';
import { CHARON_CUTS } from './charoncuts.ts';
import { WORM_CUTS } from './wormcuts.ts';
import { MINOS_CUTS } from './minoscuts.ts';

/** What Dante does on the body of a giant. Seconds are the sim's own beats, see RIDES in `sim/guardians/nimrod.ts`. The first key of a beat that asks for a button is the wind-up, and is held until it comes. */
/** Wind on Dante's cloak from what a guardian's place is like, metres a second; whoever sets it sets it back. */ export const GALE = { x: 0, z: 0 };
export const SADDLE: { /** Set every frame by the picture of the guardian that carries him; null when nothing does. */ now: Carry | null; /** Rise per metre of what he stands on, ahead of him. */ slope: number; /** Which step of the ride it is, and how many of the presses it takes have been given. */ step: number; n: number; of: number; /** Seconds since he threw himself out of the way of the other hand, or under 0. */ duck: number;
  /** 0 to 1: he has the hilt the other way up in his fist, to drive the point down. */ flip: number;
  /** Where the point of his sword is held, in the world, and how surely (`k`, 0 to 1): it is in something, and hands and blade work about it. */ steel: { k: number; x: number; y: number; z: number };
  /** Asked by his body before it takes a pose, with where he is about to be drawn: whoever carries him says where he sits, this tick and not the last. */ before: ((at: { x: number; y: number; z: number }, yaw: number, dt: number) => void) | null;
  /** He stands on his own feet and could walk off, and yet something has him, or he it: shown while he stays. */ free: boolean; /** He has opened his hand: the sword stays where it is. */ let: boolean; /** Cold light along his edges, 0 to 1, where all about him is as red as he. */ rim: number; /** The lens's own light on him, over and above what is his everywhere, 0 to 1: so that he is found at once before something huge and dark. */ fill: number;
  /** How high what he stands on is under a place in the world, near the height given. */ ground: ((x: number, z: number, y: number) => number) | null;
  /** His sword is gone. */ bare: boolean; /** He holds a horn in both fists instead of it. */ horn: boolean;
  /** Places in the world that his hands are on, how surely (`l`, `r`: 0 to 1), and how many metres he may be drawn from his seat to reach them. */ grab: { l: number; lx: number; ly: number; lz: number; r: number; rx: number; ry: number; rz: number; reach: number };
  /** Written by his body: where his right fist is from his feet, and which way what it holds points. Unturned by his yaw. */ fist: { x: number; y: number; z: number; bx: number; by: number; bz: number };
  /** How far from his seat he is drawn, metres across and back, unturned by his yaw; and, written by his body, how far his hips truly are from where they would be if he stood on it, in the world. A staged lens that rides with him goes by that. */ aside: { x: number; z: number; /** And up. */ y?: number }; at: { x: number; y: number; z: number } } = { now: null, slope: 0, step: 0, n: 0, of: 1, duck: -1, flip: 0, before: null, free: false, let: false, rim: 0, fill: 0, ground: null, steel: { k: 0, x: 0, y: 0, z: 0 }, bare: false, horn: false, grab: { l: 0, lx: 0, ly: 0, lz: 0, r: 0, rx: 0, ry: 0, rz: 0, reach: 0 }, fist: { x: 0, y: 1, z: 0, bx: 0, by: -1, bz: 0 }, aside: { x: 0, z: 0 }, at: { x: 0, y: 0, z: 0 } };
export interface Act {
  /** The moment his steel arrives: what it goes into drags at it, and him, for a tenth of a second. */ stick?: number;
  m: Motion | Take; /** He stands on something, and his feet follow its slope. */ foot?: boolean; /** Metres per second he runs. */ run?: number;
  /** How hard he is thrown about while he holds on: whole body, radians. */ sway?: number; /** Trembling with effort: from, to, how much. */ strain?: [number, number, number]; /** Repeats every so many seconds. */ loop?: number;
  /** How far into the cut each press before the last wrenches him, in seconds of it. `slash`: every press is a whole blow. */ heave?: number; slash?: boolean; /** Metres he stands above his seat, at the first of the beat and at the last: the depth of what grows there. */ rise?: [number, number];
}
const M = (beats: [number, Beat][], o: Opts = {}) => new Motion(beats, { base: GUARD, own: true, ...o });
/** Wide and low over a moving floor. */
const WIDE: Beat = { FL: [-0.27, 0.08, -0.26], FR: [0.27, 0.08, 0.34], fp: [0, 0.35], fy: [0.35, -0.6], splay: [0.4, 0.45] };
/** On the left knee, over what is under him. */
const OVER: Beat = { FL: [-0.2, 0.12, 0.42], FR: [0.27, 0.08, -0.3], fp: [1.25, 0], fy: [0.15, -0.3], splay: [0.3, 0.45] };
/** Blade sunk to a hand of the hilt, both fists on it, all of him above it. */
const SUNK: Beat = { ...OVER, y: 0.46, z: -0.1, pr: [-0.46, 0, 0], ch: [-0.5, 0, 0], hd: [0.6, 0, 0], R: [0.03, 1.16, -0.44], b: [0, -0.8, 0.52], two: 1, curl: [1, 1] };
const HIGH: Beat = { ...WIDE, y: 0.8, pr: [0.08, 0.1, 0], ch: [0.38, 0.08, 0], hd: [-0.85, -0.1, 0], R: [0.05, 1.98, -0.12], b: [0, -0.86, -0.5], two: 1, curl: [1, 1] };
/** The left fist is on something over his head; the soles are on the wall before him. */
const HUNG: Beat = { y: 0.94, z: 0.16, pr: [0.2, 0.15, 0], ch: [0.04, 0.2, -0.1], hd: [0.1, -0.25, 0], L: [-0.1, 1.96, -0.26], R: [0.42, 1.2, -0.12], b: [0.3, 0.3, 0.9], curl: [1, 1], FL: [-0.18, 0.5, -0.42], FR: [0.2, 0.26, -0.36], fp: [-0.8, -0.6], fy: [0.2, -0.3], splay: [0.5, 0.6], sw: [-0.1, 0.1] };

export const RIDE_CUTS: Record<string, Act> = {
  // On to the arm: off both feet, knees up, sword already back; he lands on all he has.
  'flay-mount': { m: M([
    [0, { y: 0.66, pr: [-0.42, 0, 0], ch: [-0.4, 0.3, 0], L: [-0.4, 1.0, 0.24], R: [0.42, 0.98, 0.26], b: [0.2, -0.2, 0.95], FL: [-0.14, 0.08, 0.3], FR: [0.14, 0.08, -0.18], fp: [0.8, 0.1] }],
    [0.13, { y: 1.02, pr: [-0.16, 0, 0], ch: [0.2, -0.3, 0], L: [-0.26, 1.84, -0.34], R: [0.42, 1.76, 0.1], b: [0.2, 0.2, 0.95], FL: [-0.12, 0.2, 0.5], FR: [0.14, 0.56, -0.36], fp: [1.4, 0.2] }],
    [0.36, { y: 1.0, pr: [-0.1, 0, 0], ch: [0.12, -0.4, 0], L: [-0.34, 1.5, -0.5], R: [0.44, 1.8, 0.14], b: [0.2, 0.3, 0.92], FL: [-0.17, 0.52, -0.2], FR: [0.17, 0.48, -0.42], fp: [0.4, 0.1] }],
    [0.56, { y: 0.5, pr: [-0.5, 0, 0], ch: [-0.55, -0.2, 0], hd: [0.8, 0, 0], L: [-0.2, 0.94, -0.52], R: [0.6, 1.3, 0.16], b: [0.7, 0.3, 0.6], ...WIDE, palm: [1, 0] }],
    [0.7, { y: 0.56, pr: [-0.46, 0, 0], ch: [-0.5, -0.16, 0], hd: [0.85, 0, 0], L: [-0.2, 0.96, -0.5], R: [0.58, 1.34, 0.14], b: [0.7, 0.3, 0.6], ...WIDE, palm: [1, 0] }]]), foot: true, sway: 0.1 },
  // Both hands, straight down, and then the whole weight again, and again.
  'flay-stab': { m: M([
    [0, HIGH],
    [0.09, { ...HIGH, y: 0.95, ch: [0.46, 0.05, 0], R: [0.05, 2.05, -0.02], FL: [-0.24, 0.12, -0.2], fp: [0.5, 0.9] }],
    [0.17, { ...SUNK, y: 0.66, pr: [-0.3, 0, 0], ch: [-0.3, 0, 0], R: [0.03, 1.34, -0.5], b: [0, -0.96, 0.05] }],
    [0.21, SUNK],
    [0.33, { ...SUNK, y: 0.52, pr: [-0.36, 0, 0], ch: [-0.36, 0.14, 0], R: [0.05, 1.2, -0.44] }],
    [0.41, { ...SUNK, y: 0.41, ch: [-0.62, -0.1, 0.1] }],
    [0.54, { ...SUNK, y: 0.48, ch: [-0.44, 0.2, -0.08], b: [0.25, -0.8, 0.5] }],
    [0.75, { ...SUNK, y: 0.44, ch: [-0.58, -0.12, 0.06], b: [-0.15, -0.82, 0.5] }]], { deep: true }), foot: true, sway: 0.13 },
  // The strip: blade under its lip for a lever, one boot against the edge of the wound. It will not come; it will not come; it comes.
  'flay-tear': { m: M([
    [0, { y: 0.6, z: 0.05, pr: [-0.4, 0.2, 0], ch: [-0.55, 0.05, 0], hd: [0.6, -0.2, 0], R: [0.04, 1.02, -0.5], b: [0, -0.62, -0.78], two: 1, curl: [1, 1], FL: [-0.2, 0.2, -0.56], FR: [0.24, 0.08, 0.26], fp: [-0.45, 0.3], fy: [0.1, -0.5], splay: [0.3, 0.45] }],
    [0.2, { y: 0.56, z: 0.18, pr: [-0.2, 0.15, 0], ch: [-0.32, 0.05, 0], hd: [0.2, -0.1, 0.1], R: [0.03, 1.14, -0.52], b: [0, -0.42, -0.9], two: 1, FL: [-0.2, 0.22, -0.58], FR: [0.26, 0.08, 0.3], fp: [-0.5, 0.2], fy: [0.1, -0.5], splay: [0.3, 0.45] }],
    [0.42, { y: 0.52, z: 0.34, pr: [0.12, 0.1, 0], ch: [0.02, 0, 0], hd: [-0.35, 0, 0.15], R: [0.03, 1.28, -0.54], b: [0, -0.12, -0.99], two: 1, FL: [-0.2, 0.24, -0.5], FR: [0.27, 0.08, 0.4], fp: [-0.6, 0.1], fy: [0.1, -0.5], splay: [0.3, 0.5] }],
    [0.58, { y: 0.56, z: 0.5, pr: [0.34, 0.05, 0], ch: [0.3, 0, 0], hd: [-0.2, 0, 0], R: [0.03, 1.5, -0.44], b: [0, 0.5, -0.86], two: 1, FL: [-0.2, 0.3, -0.3], FR: [0.28, 0.08, 0.55], fp: [-0.5, 0], fy: [0.1, -0.5] }],
    [0.7, { y: 0.74, z: 0.5, pr: [0.4, -0.35, 0], ch: [0.5, -0.5, -0.1], hd: [-0.2, 0.3, 0], R: [0.24, 1.92, -0.02], b: [0.25, 0.75, 0.6], two: 0.8, FL: [-0.22, 0.36, 0.1], FR: [0.3, 0.08, 0.72], fp: [0.2, 0.3] }],
    [0.88, { y: 0.78, z: 0.42, pr: [0.1, -0.8, 0], ch: [0.1, -0.8, -0.1], hd: [0, 0.9, 0], R: [0.52, 1.4, 0.24], b: [0.6, -0.1, 0.8], two: 0, L: [-0.12, 1.44, -0.46], FL: [-0.24, 0.08, 0.5], FR: [0.34, 0.08, 0.74], fp: [0, 0.4] }],
    [1.3, { ...WIDE, y: 0.68, z: 0.1, pr: [-0.3, 0.05, 0], ch: [-0.35, 0, 0], hd: [0.5, 0, 0], R: [0.36, 1.12, -0.3], b: [0.1, -0.4, -0.9], L: [-0.42, 1.1, -0.36] }]], { deep: true }), foot: true, sway: 0.11, strain: [0.02, 0.56, 0.018], heave: 0.5 },
  // The other hand. He knows by the shadow: still on his knee over the blade, the head goes round over the shoulder, and he looks for somewhere to be.
  'flay-duck': { m: M([
    [0, { ...SUNK, y: 0.5 }],
    [0.16, { ...SUNK, y: 0.58, pr: [-0.36, 0.25, 0], ch: [-0.24, 0.6, 0.1], hd: [0.2, 1.0, 0.1] }],
    [0.42, { ...SUNK, y: 0.56, pr: [-0.36, 0.3, 0], ch: [-0.2, 0.7, 0.12], hd: [0.0, 1.1, 0.12] }],
    [1.05, { ...SUNK, y: 0.44, pr: [-0.46, 0.3, 0], ch: [-0.34, 0.66, 0.12], hd: [0.0, 1.1, 0.12] }]]), foot: true, sway: 0.12 },
  // Flat. Cheek on the clay, both arms out along it, and the cloak goes with the wind of the thing.
  'flay-duck2': { m: M([
    [0, { ...SUNK, y: 0.44, hd: [0, 0.8, 0] }],
    [0.13, { y: 0.24, z: -0.05, pr: [-1.36, 0.1, 0.06], ch: [-0.1, 0.1, 0], hd: [0.3, 0.7, 0], L: [-0.34, 0.24, -0.72], R: [0.3, 0.26, -0.66], b: [0.15, 0.02, -0.98], palm: [1, 0], FL: [-0.24, 0.1, 0.72], FR: [0.3, 0.1, 0.62], fp: [1.4, 1.4], splay: [0.5, 0.6] }],
    [0.5, { y: 0.22, z: 0, pr: [-1.42, 0.05, 0.03], ch: [-0.06, 0.05, 0], hd: [0.2, 0.8, 0], L: [-0.36, 0.2, -0.74], R: [0.32, 0.22, -0.68], b: [0.12, 0.02, -0.98], palm: [1, 0], FL: [-0.26, 0.1, 0.78], FR: [0.3, 0.1, 0.7], fp: [1.45, 1.45], splay: [0.6, 0.7] }],
    [0.7, { ...SUNK, y: 0.5 }]]), foot: true },
  // Off him, over the edge, arms out, then everything under him for the ground.
  'flay-leave': { m: M([
    [0, { ...WIDE, y: 0.62, pr: [-0.45, 0, 0], ch: [-0.4, 0, 0], L: [-0.42, 1.0, 0.2], R: [0.44, 1.0, 0.24], b: [0.2, -0.1, 0.97] }],
    [0.15, { y: 1.02, pr: [-0.5, 0, 0], ch: [0.3, 0, 0], hd: [0.3, 0, 0], L: [-0.5, 1.7, -0.2], R: [0.52, 1.66, -0.1], b: [0.5, 0.3, 0.8], FL: [-0.12, 0.3, 0.62], FR: [0.13, 0.52, -0.2], fp: [1.5, 0.2] }],
    [0.42, { y: 1.0, pr: [-0.7, 0, 0.1], ch: [0.5, 0.15, 0], hd: [0.5, 0, 0], L: [-0.72, 1.5, 0.02], R: [0.72, 1.54, 0.06], b: [0.7, 0.2, 0.7], FL: [-0.16, 0.42, 0.72], FR: [0.17, 0.5, 0.42], fp: [1.6, 1.3] }],
    [0.78, { y: 0.96, pr: [-0.1, 0, 0], ch: [-0.2, 0, 0], hd: [-0.1, 0, 0], L: [-0.62, 1.66, -0.1], R: [0.5, 1.92, 0.0], b: [0.1, 0.4, 0.9], FL: [-0.17, 0.24, -0.34], FR: [0.17, 0.32, -0.12], fp: [0.1, 0.3] }],
    [1.02, { y: 0.8, pr: [-0.3, 0, 0], ch: [-0.35, 0, 0], L: [-0.6, 1.3, -0.1], R: [0.6, 1.5, 0.05], b: [0.4, 0.1, 0.9], FL: [-0.18, 0.08, -0.16], FR: [0.18, 0.08, 0.16], fp: [0, 0.3] }],
    [1.1, { y: 0.5, pr: [-0.5, 0, 0], ch: [-0.5, 0, 0], hd: [0.6, 0, 0], L: [-0.36, 0.86, -0.4], R: [0.62, 1.3, 0.1], b: [0.6, 0, 0.8], FL: [-0.2, 0.08, -0.24], FR: [0.2, 0.08, 0.26], fp: [0, 0.7], splay: [0.5, 0.5] }]]) },
  // Up the shaft, hand over hand, faster than a man climbs.
  'pierce-mount': { m: M([
    [0, { y: 0.6, pr: [-0.36, 0, 0], ch: [-0.3, 0, 0], hd: [0.8, 0, 0], L: [-0.36, 1.0, 0.2], R: [0.4, 1.0, 0.2], b: [0.1, -0.2, 0.97], FL: [-0.14, 0.08, 0.26], FR: [0.14, 0.08, -0.16], fp: [0.7, 0] }],
    [0.16, { y: 1.02, pr: [0, 0.1, 0], ch: [0.25, 0.3, 0], hd: [0.4, 0, 0], L: [-0.1, 2.0, -0.36], R: [0.46, 1.3, 0.06], b: [0.2, -0.3, 0.92], curl: [0.2, 1], FL: [-0.12, 0.16, 0.36], FR: [0.14, 0.62, -0.4], fp: [1.5, 0] }],
    [0.34, { y: 0.98, pr: [-0.16, 0.3, 0.1], ch: [-0.1, 0.2, 0.1], hd: [0.7, 0, 0], L: [-0.08, 1.5, -0.42], R: [0.2, 1.98, -0.36], b: [0.3, 0.1, 0.94], curl: [1, 1], FL: [-0.15, 0.62, -0.38], FR: [0.14, 0.22, -0.1], fp: [0, 1] }],
    [0.54, { y: 0.98, pr: [-0.16, -0.3, -0.1], ch: [-0.1, -0.25, -0.1], hd: [0.7, 0, 0], L: [-0.14, 2.02, -0.34], R: [0.16, 1.4, -0.44], b: [0.3, 0.1, 0.94], curl: [1, 1], FL: [-0.14, 0.2, -0.1], FR: [0.16, 0.64, -0.38], fp: [1, 0] }],
    [0.72, { y: 1.0, pr: [-0.2, 0.2, 0.1], ch: [-0.1, 0.2, 0.05], hd: [0.6, 0, 0], L: [-0.1, 1.3, -0.44], R: [0.3, 1.9, -0.2], b: [0.2, 0.2, 0.95], curl: [1, 1], FL: [-0.15, 0.7, -0.36], FR: [0.14, 0.24, 0], fp: [0, 1.1] }],
    [0.92, { y: 0.82, pr: [-0.4, 0, 0], ch: [-0.2, 0, 0], hd: [0.2, 0, 0], L: [-0.5, 1.4, -0.1], R: [0.3, 1.9, 0], b: [0, -0.2, 0.98], FL: [-0.14, 0.2, -0.12], FR: [0.14, 0.3, 0.1], fp: [0.2, 0.6] }],
    [1.1, { y: 0.56, pr: [-0.36, 0, 0], ch: [-0.2, 0, 0], hd: [-0.2, 0, 0], R: [0.05, 1.86, -0.24], b: [0, -0.94, -0.3], two: 1, FL: [-0.13, 0.08, -0.1], FR: [0.13, 0.08, 0.12], fp: [0, 0.6], splay: [0.7, 0.7] }]]) },
  // Off the top with the point beneath him, and down through the palm behind it.
  'pierce-through': { m: M([
    [0, { y: 0.56, pr: [-0.36, 0, 0], ch: [-0.2, 0, 0], hd: [-0.2, 0, 0], R: [0.05, 1.86, -0.24], b: [0, -0.94, -0.3], two: 1, FL: [-0.13, 0.08, -0.1], FR: [0.13, 0.08, 0.12], fp: [0, 0.6], splay: [0.7, 0.7] }],
    [0.12, { y: 1.04, pr: [0, 0, 0], ch: [0.34, 0, 0], hd: [-0.7, 0, 0], R: [0.05, 2.02, -0.12], b: [0, -0.96, -0.2], two: 1, FL: [-0.12, 0.4, 0.42], FR: [0.13, 0.46, 0.3], fp: [1.4, 1.2] }],
    [0.34, { y: 1.0, pr: [-0.08, 0, 0], ch: [-0.1, 0, 0], hd: [-0.4, 0, 0], R: [0.04, 1.3, -0.42], b: [0, -1, -0.02], two: 1, FL: [-0.08, 0.12, 0.06], FR: [0.08, 0.16, 0.12], fp: [1.2, 1.2], splay: [0.05, 0.05] }],
    [0.46, { ...SUNK, y: 0.42 }],
    [0.58, { ...SUNK, y: 0.44, b: [0, -0.7, 0.7] }],
    [0.7, { y: 0.72, pr: [-0.5, 0.2, 0], ch: [-0.3, -0.2, 0], hd: [0.6, 0, 0], R: [0.42, 1.0, 0.1], b: [0.2, -0.2, 0.95], two: 0, L: [-0.3, 1.4, -0.36], FL: [-0.13, 0.08, 0.42], FR: [0.14, 0.2, -0.34], fp: [1, 0] }]], { deep: true }), foot: true },
  'pierce-run': { m: M([[0, { y: 0.84, pr: [-0.36, 0, 0], ch: [-0.25, 0, 0], hd: [0.5, 0, 0], R: [0.46, 1.02, 0.2], b: [0.3, -0.2, 0.93] }], [1.5, { y: 0.84, pr: [-0.36, 0, 0], ch: [-0.25, 0, 0], hd: [0.5, 0, 0], R: [0.46, 1.02, 0.2], b: [0.3, -0.2, 0.93] }]], { own: undefined }), run: 7.6, foot: true },
  // Into the joint beside the neck, with the run still behind it.
  'pierce-stab': { m: M([
    [0, { ...HIGH, y: 0.72, pr: [0, -0.35, 0], ch: [0.34, -0.45, 0], hd: [-0.4, 0.5, 0], R: [0.3, 1.86, 0.02], b: [-0.1, -0.5, -0.86] }],
    [0.1, { y: 1.04, pr: [-0.05, -0.2, 0], ch: [0.5, -0.2, 0], hd: [-0.7, 0.1, 0], R: [0.1, 2.05, 0.02], b: [0, -0.8, -0.6], two: 1, FL: [-0.17, 0.44, 0.3], FR: [0.17, 0.36, 0.1], fp: [1.3, 0.8] }],
    [0.19, { ...SUNK, y: 0.62, R: [0.03, 1.3, -0.5], b: [0, -0.9, -0.2], ch: [-0.3, 0.1, 0] }],
    [0.23, { ...SUNK, y: 0.4 }],
    [0.42, { ...SUNK, y: 0.46, ch: [-0.4, 0.3, 0], b: [0.4, -0.78, 0.4] }],
    [0.55, { ...SUNK, y: 0.4, ch: [-0.66, -0.25, 0.1], b: [-0.3, -0.84, 0.4] }],
    [0.8, { ...SUNK, y: 0.44, ch: [-0.52, 0, 0] }]], { deep: true }), foot: true, sway: 0.1 },
  // He roars, and Dante is a rag on a nail: the hilt is all he has.
  'pierce-roar': { m: M([
    [0, { ...SUNK, y: 0.44 }],
    [0.24, { ...SUNK, y: 0.5, z: 0.12, pr: [-0.7, 0.3, 0.2], FL: [-0.4, 0.2, 0.7], FR: [0.05, 0.3, 0.72], fp: [1.4, 1.4] }],
    [0.52, { ...SUNK, y: 0.52, z: 0.16, pr: [-0.9, -0.45, -0.3], FL: [0.1, 0.36, 0.82], FR: [0.5, 0.3, 0.66], fp: [1.5, 1.5] }],
    [0.8, { ...SUNK, y: 0.5, z: 0.14, pr: [-0.8, 0.35, 0.25], FL: [-0.46, 0.34, 0.72], FR: [-0.02, 0.24, 0.8], fp: [1.5, 1.5] }],
    [1.2, { ...SUNK, y: 0.46 }]], { deep: true }), sway: 0.2 },
  // Out from the crown over nothing, laid flat on the air, and the belt takes him in the hand.
  'strap-mount': { m: M([
    [0, { y: 0.6, pr: [-0.5, 0, 0], ch: [-0.35, 0, 0], L: [-0.42, 1.0, 0.24], R: [0.44, 1.0, 0.26], b: [0.2, -0.1, 0.97], FL: [-0.13, 0.08, 0.34], FR: [0.14, 0.08, -0.2], fp: [0.9, 0] }],
    [0.12, { y: 1.0, pr: [-0.6, 0, 0], ch: [0.35, 0, 0], hd: [0.5, 0, 0], L: [-0.3, 1.8, -0.4], R: [0.46, 1.6, 0.1], b: [0.3, 0.1, 0.95], FL: [-0.12, 0.3, 0.72], FR: [0.14, 0.6, -0.1], fp: [1.6, 0.2] }],
    [0.45, { y: 1.0, pr: [-1.25, 0.1, 0.12], ch: [0.55, 0, 0], hd: [0.7, 0, 0], L: [-0.7, 1.6, 0.02], R: [0.66, 1.4, 0.2], b: [0.5, 0, 0.86], FL: [-0.16, 0.86, 0.84], FR: [0.17, 1.02, 0.74], fp: [2.2, 2.1] }],
    [0.76, { y: 1.0, pr: [-0.5, 0.1, 0], ch: [0.1, 0.3, 0], hd: [0.6, 0, 0], L: [-0.12, 1.98, -0.4], R: [0.5, 1.2, 0.1], b: [0.4, 0, 0.9], curl: [0, 1], FL: [-0.16, 0.42, -0.1], FR: [0.17, 0.3, 0.1], fp: [0.5, 0.8] }],
    [0.9, { ...HUNG, y: 0.84, z: -0.02, ch: [-0.35, 0.3, -0.2], hd: [-0.2, 0, 0], FL: [-0.18, 0.56, -0.3], FR: [0.2, 0.36, -0.28] }],
    [1, { ...HUNG, y: 0.88 }]]), sway: 0.16 },
  // Hanging by the left hand from what he is cutting.
  'strap-cut': { m: M([
    [0, { ...HUNG, ch: [0.1, -0.7, -0.2], pr: [0.2, -0.2, 0], hd: [0, 0.6, 0], R: [0.52, 1.72, 0.2], b: [0.4, 0.4, 0.82] }],
    [0.08, { ...HUNG, z: 0.24, ch: [0.16, -0.85, -0.25], pr: [0.26, -0.3, 0], hd: [0, 0.7, 0], R: [0.5, 1.84, 0.26], b: [0.3, 0.1, 0.94] }],
    [0.17, { ...HUNG, z: 0.1, ch: [-0.1, -0.1, 0], hd: [0.1, 0.1, 0], R: [0.16, 1.6, -0.56], b: [-0.1, 0.35, -0.93] }],
    [0.22, { ...HUNG, z: 0.06, ch: [-0.26, 0.4, 0.1], hd: [0.1, -0.2, 0], R: [-0.16, 1.2, -0.5], b: [-0.7, -0.5, -0.5] }],
    [0.34, { ...HUNG, z: 0.14, ch: [-0.2, 0.7, 0.15], hd: [0.1, -0.5, 0], R: [-0.3, 1.04, -0.24], b: [-0.85, -0.45, 0.2], FR: [0.3, 0.12, 0.05], fp: [-0.8, 0.8] }],
    [0.9, { ...HUNG, ch: [0, 0.3, 0] }]]), sway: 0.12, slash: true },
  // By one hand over nothing, and something the size of a cart coming at his back.
  'strap-duck': { m: M([
    [0, { ...HUNG }],
    [0.16, { ...HUNG, ch: [0.05, -0.5, -0.1], hd: [0, -1.0, 0] }],
    [0.6, { ...HUNG, y: 0.88, ch: [0.0, -0.6, -0.12], hd: [0, -1.1, 0], R: [0.44, 1.3, 0.1] }],
    [1.05, { ...HUNG, y: 0.86, ch: [0.0, -0.6, -0.12], hd: [0, -1.1, 0], R: [0.44, 1.3, 0.1] }]]), sway: 0.12 },
  // He kicks off the breast and swings out sideways on the one arm, legs flung level, and comes back on the same rope.
  'strap-duck2': { m: M([
    [0, { ...HUNG, y: 0.84, hd: [0, -0.8, 0] }],
    [0.14, { ...HUNG, x: 0.5, y: 1.02, z: 0.1, pr: [0.1, 0.2, 1.05], ch: [0, 0.1, 0.3], hd: [0, -0.5, -0.4], L: [-0.08, 2.04, -0.16], R: [0.74, 1.3, 0.1], b: [0.8, 0.2, 0.5], FL: [0.72, 0.62, -0.1], FR: [0.96, 0.86, 0.06], fp: [0.8, 1] }],
    [0.42, { ...HUNG, x: 0.56, y: 1.06, z: 0.08, pr: [0.05, 0.1, 1.2], ch: [0, 0.1, 0.35], hd: [0, -0.4, -0.5], L: [-0.08, 2.04, -0.16], R: [0.8, 1.44, 0.06], b: [0.8, 0.3, 0.4], FL: [0.84, 0.8, 0], FR: [1.02, 1.04, 0.1], fp: [1, 1.1] }],
    [0.72, { ...HUNG }]]) },
  'strap-cut2': { m: M([
    [0, { ...HUNG, ch: [0, 0.75, 0.15], hd: [0, -0.5, 0], R: [-0.3, 1.24, -0.2], b: [-0.75, -0.1, 0.66] }],
    [0.08, { ...HUNG, z: 0.22, ch: [0.06, 0.9, 0.2], hd: [0, -0.6, 0], R: [-0.32, 1.2, -0.12], b: [-0.6, -0.2, 0.8] }],
    [0.17, { ...HUNG, z: 0.1, ch: [0, 0.1, 0], hd: [0.2, -0.1, 0], R: [0.14, 1.5, -0.6], b: [0, 0.2, -0.98] }],
    [0.23, { ...HUNG, z: 0.1, ch: [0.15, -0.5, -0.15], hd: [0.1, 0.4, 0], R: [0.56, 1.7, -0.3], b: [0.75, 0.6, -0.2] }],
    [0.36, { ...HUNG, z: 0.18, ch: [0.2, -0.8, -0.2], hd: [0, 0.6, 0], R: [0.62, 1.74, 0.02], b: [0.7, 0.5, 0.5], FL: [-0.34, 0.2, 0.05], fp: [0.7, -0.6] }],
    [0.9, { ...HUNG, ch: [0.05, -0.2, 0] }]]), sway: 0.12, slash: true },
  // Soles against the breast, sword straight back over the head, and all of him goes into the last of the leather. Then there is nothing to stand on.
  'strap-part': { m: M([
    [0, { ...HUNG, y: 0.86, z: 0.26, pr: [0.3, 0, 0], ch: [0.42, -0.2, -0.1], hd: [-0.4, 0, 0], R: [0.24, 2.0, 0.1], b: [0.05, 0.1, 0.99] }],
    [0.11, { ...HUNG, y: 0.96, z: 0.34, pr: [0.34, 0, 0], ch: [0.55, -0.25, -0.1], hd: [-0.5, 0, 0], R: [0.22, 2.04, 0.18], b: [0.05, -0.3, 0.95] }],
    [0.22, { ...HUNG, y: 0.8, z: 0.1, pr: [-0.1, 0, 0], ch: [-0.3, 0.1, 0], hd: [0, 0, 0], R: [0.1, 1.5, -0.6], b: [0, 0.1, -0.99] }],
    [0.28, { ...HUNG, y: 0.7, z: 0.04, pr: [-0.2, 0.1, 0], ch: [-0.6, 0.2, 0], hd: [0.3, 0, 0], R: [0.06, 1.08, -0.5], b: [0, -0.7, -0.7] }],
    [0.5, { ...HUNG, y: 0.96, z: 0.2, pr: [0.2, 0.3, 0.35], ch: [0.1, 0.2, 0.1], L: [-0.08, 2.02, -0.1], R: [0.6, 1.1, 0.1], b: [0.6, -0.5, 0.6], FL: [0.1, 0.16, 0.4], FR: [0.44, 0.3, 0.5], fp: [1.4, 1.3] }],
    [0.9, { ...HUNG, y: 0.96, z: 0.1, pr: [-0.1, -0.2, -0.3], ch: [0.1, 0.2, 0], L: [-0.08, 2.02, -0.08], R: [0.62, 1.2, 0], b: [0.6, -0.4, 0.6], FL: [-0.5, 0.2, 0.2], FR: [-0.12, 0.12, 0.4], fp: [1.3, 1.4] }],
    [1.3, { ...HUNG, y: 0.96, z: 0.1, pr: [0.05, 0, 0.3], L: [-0.08, 2.02, -0.08], R: [0.56, 1.2, 0], b: [0.6, -0.4, 0.6], FL: [0.12, 0.2, 0.3], FR: [0.44, 0.3, 0.36], fp: [1.2, 1.2] }]]), sway: 0.1 },
  // One hand, and the long way round: heavy at the bottom of it, thrown out flat at the end.
  'ruin-swing': { m: M([
    [0, { ...HUNG, y: 0.96, pr: [0, 0, -0.7], ch: [0.1, 0.1, -0.1], L: [-0.08, 2.03, -0.06], R: [0.6, 1.4, 0.04], b: [0.7, 0.2, 0.6], FL: [-0.62, 0.28, 0.12], FR: [-0.4, 0.2, 0.3], fp: [1.2, 1.4] }],
    [0.4, { ...HUNG, y: 0.93, pr: [-0.1, 0, -0.35], ch: [0, 0, -0.1], L: [-0.08, 2.03, -0.06], R: [0.52, 1.0, 0.16], b: [0.4, -0.4, 0.8], FL: [-0.5, 0.12, 0.2], FR: [-0.22, 0.1, 0.36], fp: [1.4, 1.5] }],
    [0.68, { ...HUNG, y: 0.92, pr: [-0.1, 0.2, 0.1], ch: [-0.2, 0, 0], L: [-0.08, 2.03, -0.06], R: [0.42, 1.0, 0.2], b: [0.2, -0.4, 0.9], FL: [-0.1, 0.46, -0.1], FR: [0.16, 0.36, 0.05], fp: [0.8, 1] }],
    [1.2, { ...HUNG, y: 0.98, pr: [0.4, 0.3, 0.75], ch: [0.1, 0.2, 0.1], L: [-0.08, 2.03, -0.1], R: [0.62, 1.3, -0.1], b: [0.7, 0.3, 0.3], FL: [0.5, 0.52, -0.42], FR: [0.76, 0.66, -0.2], fp: [0.2, 0.4] }]]) },
  // Shoulder to the bell. It gives by the hand's breadth, then by the yard.
  'ruin-turn': { m: M([
    [0, { y: 0.66, pr: [-0.62, -0.5, 0.05], ch: [-0.2, -0.3, 0.1], hd: [0.2, 0.5, 0], L: [-0.26, 1.42, -0.4], R: [0.34, 1.46, -0.34], b: [0.3, 0.75, 0.5], palm: [0.6, 0], FL: [-0.14, 0.08, -0.12], FR: [0.17, 0.08, 0.66], fp: [0, 0.7], splay: [0.3, 0.3] }],
    [0.3, { y: 0.6, z: -0.06, pr: [-0.72, -0.5, 0.05], ch: [-0.24, -0.35, 0.1], hd: [-0.1, 0.4, 0], L: [-0.26, 1.42, -0.36], R: [0.34, 1.46, -0.3], b: [0.3, 0.75, 0.5], palm: [0.6, 0], FL: [-0.14, 0.08, 0.02], FR: [0.17, 0.08, 0.74], fp: [0, 0.8], splay: [0.3, 0.3] }],
    [0.55, { y: 0.62, z: -0.08, pr: [-0.72, -0.4, 0.05], ch: [-0.22, -0.4, 0.1], L: [-0.26, 1.42, -0.4], R: [0.34, 1.46, -0.34], b: [0.3, 0.75, 0.5], FL: [-0.14, 0.08, 0.5], FR: [0.17, 0.22, 0.2], fp: [0.6, 0.6], splay: [0.3, 0.3] }],
    [0.75, { y: 0.6, z: -0.08, pr: [-0.76, -0.4, 0.05], ch: [-0.2, -0.35, 0.1], L: [-0.26, 1.42, -0.4], R: [0.34, 1.46, -0.34], b: [0.3, 0.75, 0.5], FL: [-0.14, 0.08, 0.72], FR: [0.17, 0.08, -0.06], fp: [0.8, 0], splay: [0.3, 0.3] }],
    [1.0, { y: 0.63, z: -0.1, pr: [-0.72, -0.5, 0.05], ch: [-0.16, -0.35, 0.1], L: [-0.26, 1.42, -0.44], R: [0.34, 1.46, -0.38], b: [0.3, 0.75, 0.5], FL: [-0.14, 0.2, 0.2], FR: [0.17, 0.08, 0.46], fp: [0.6, 0.5], splay: [0.3, 0.3] }],
    [1.2, { y: 0.62, z: -0.12, pr: [-0.74, -0.45, 0], ch: [-0.1, -0.3, 0], L: [-0.26, 1.44, -0.5], R: [0.32, 1.46, -0.46], b: [0.3, 0.75, 0.5], FL: [-0.14, 0.08, -0.1], FR: [0.17, 0.08, 0.72], fp: [0, 0.8], splay: [0.3, 0.3] }],
    [1.6, { y: 0.76, z: -0.16, pr: [-0.6, -0.1, 0], ch: [0.05, 0, 0], hd: [0.3, 0, 0], L: [-0.24, 1.5, -0.56], R: [0.26, 1.48, -0.54], b: [0.4, 0.8, 0.2], FL: [-0.14, 0.08, -0.2], FR: [0.17, 0.08, 0.74], fp: [0, 0.8] }]]), strain: [0, 1.25, 0.02], sway: 0.03, heave: 0.8 },
  'ruin-breath': { m: M([
    [0, { ...WIDE, y: 0.62, pr: [-0.3, 0, 0], ch: [-0.2, 0.2, 0], hd: [0.3, 0, 0], L: [-0.1, 1.7, -0.44], R: [0.46, 1.1, 0.14], b: [0.3, -0.2, 0.93], curl: [1, 1] }],
    [1.5, { ...WIDE, y: 0.54, z: 0.16, pr: [0.1, 0, 0], ch: [0, 0.25, 0], hd: [-0.1, 0, 0], L: [-0.1, 1.62, -0.52], R: [0.5, 1.2, -0.2], b: [0.2, 0.3, -0.9], curl: [1, 1] }]]), sway: 0.07, strain: [0, 1.5, 0.012] },
  // Struck off the horn like a spark off a wheel.
  'ruin-burst': { m: M([
    [0, { ...WIDE, y: 0.5, pr: [-0.3, 0, 0], ch: [-0.4, 0, 0], L: [-0.14, 1.5, -0.44], R: [0.2, 1.5, -0.4], b: [-0.6, 0.6, -0.3] }],
    [0.34, { ...WIDE, y: 0.48, pr: [-0.36, 0, 0], ch: [-0.5, 0, 0], hd: [-0.4, 0, 0], L: [-0.14, 1.56, -0.4], R: [0.14, 1.54, -0.38], b: [-0.6, 0.6, -0.3] }],
    [0.44, { y: 0.95, pr: [0.7, 0.2, 0.2], ch: [-0.6, 0, 0], hd: [-0.6, 0, 0], L: [-0.4, 1.4, -0.6], R: [0.46, 1.36, -0.6], b: [0.4, 0.1, -0.9], FL: [-0.2, 0.1, -0.3], FR: [0.22, 0.2, -0.36], fp: [0, 0] }],
    [0.8, { y: 0.95, pr: [2.4, 0.4, 0.4], ch: [0.4, 0.2, 0], hd: [0.4, 0, 0], L: [-0.7, 1.7, 0], R: [0.7, 1.6, 0.1], b: [0.8, 0.2, 0.5], FL: [-0.3, 0.2, 0.1], FR: [0.24, 0.42, -0.24], fp: [0.8, 0.4] }],
    [1.3, { y: 0.95, pr: [4.6, 0.5, 0], ch: [-0.3, -0.2, 0], hd: [-0.2, 0, 0], L: [-0.6, 1.4, -0.3], R: [0.66, 1.7, -0.1], b: [0.8, 0.3, -0.4], FL: [-0.2, 0.44, -0.3], FR: [0.26, 0.16, 0.1], fp: [0.4, 0.8] }],
    [2, { y: 0.95, pr: [6.7, 0.2, 0], ch: [0.2, 0, 0], hd: [0.2, 0, 0], L: [-0.72, 1.7, -0.06], R: [0.7, 1.66, 0], b: [0.8, 0.4, 0.3], FL: [-0.22, 0.3, -0.2], FR: [0.2, 0.2, 0.06], fp: [0.6, 0.8] }]], { hips: true }) },
  // On his back in the air, the whole length of the fall to turn over in. Down on hand and knee, and still going.
  'ruin-fall': { m: M([
    [0, { y: 0.95, pr: [0.42, 0.2, 0], ch: [0.2, 0, 0], hd: [0.2, 0, 0], L: [-0.72, 1.7, -0.06], R: [0.7, 1.66, 0], b: [0.8, 0.4, 0.3], FL: [-0.22, 0.3, -0.2], FR: [0.2, 0.2, 0.06], fp: [0.6, 0.8] }],
    [1, { y: 0.95, pr: [0.9, -0.2, 0.2], ch: [-0.2, 0.2, 0], hd: [-0.4, 0, 0], L: [-0.6, 1.8, -0.34], R: [0.64, 1.74, -0.3], b: [0.6, 0.7, -0.2], FL: [-0.2, 0.46, -0.34], FR: [0.24, 0.3, -0.16], fp: [0.3, 0.5] }],
    [1.9, { y: 0.95, pr: [0.2, 0.1, -0.1], ch: [-0.2, 0, 0], hd: [-0.2, 0, 0], L: [-0.72, 1.6, -0.1], R: [0.6, 1.84, -0.04], b: [0.4, 0.5, 0.7], FL: [-0.18, 0.4, -0.16], FR: [0.2, 0.2, 0.05], fp: [0.5, 0.7] }],
    [2.6, { y: 0.94, pr: [-0.2, 0, 0], ch: [-0.2, 0, 0], hd: [0, 0, 0], L: [-0.6, 1.5, -0.2], R: [0.6, 1.7, 0], b: [0.4, 0.3, 0.85], FL: [-0.18, 0.18, -0.24], FR: [0.18, 0.12, 0.1], fp: [0.1, 0.5] }],
    [2.86, { y: 0.4, z: 0.1, pr: [-0.6, 0, 0], ch: [-0.6, -0.1, 0], hd: [0.6, 0, 0], L: [-0.24, 0.8, -0.44], R: [0.66, 1.2, 0.1], b: [0.7, -0.2, 0.6], FL: [-0.15, 0.12, 0.42], FR: [0.24, 0.08, -0.3], fp: [1.3, 0], splay: [0.2, 0.5], palm: [1, 0] }],
    [3, { y: 0.44, z: 0.1, pr: [-0.55, 0, 0], ch: [-0.55, 0, 0], hd: [0.5, 0, 0], L: [-0.22, 0.84, -0.44], R: [0.6, 1.14, 0], b: [0.6, -0.4, 0.5], FL: [-0.15, 0.12, 0.42], FR: [0.24, 0.08, -0.3], fp: [1.3, 0], splay: [0.2, 0.5], palm: [1, 0] }]]) },
  'ruin-rest': { m: M([
    [0, { ...OVER, y: 0.44, z: 0.08, pr: [-0.5, 0, 0], ch: [-0.5, 0, 0], hd: [0.3, 0, 0], L: [-0.22, 0.86, -0.44], R: [0.34, 1.1, -0.36], b: [0, -0.7, -0.6] }],
    [0.55, { ...OVER, y: 0.48, pr: [-0.3, 0, 0], ch: [-0.4, 0, 0], hd: [-0.2, 0, 0], R: [0.16, 1.24, -0.46], b: [0, -0.88, 0.2], L: [-0.2, 1.0, -0.36] }],
    [1.1, { ...OVER, y: 0.52, pr: [-0.24, 0, 0], ch: [-0.2, 0, 0], hd: [0.55, 0, 0], R: [0.16, 1.26, -0.46], b: [0, -0.92, 0.1], L: [-0.2, 1.0, -0.34] }],
    [2, { y: 0.9, pr: [-0.05, 0.1, 0], ch: [-0.06, 0, 0], hd: [0.45, 0, 0], R: [0.3, 1.0, -0.12], b: [0.1, -0.75, -0.65], L: [-0.3, 0.98, -0.1], FL: [-0.15, 0.08, 0.2], FR: [0.17, 0.08, -0.2] }]]), foot: true },
  // Shut in the fist to the ribs: what he has is one arm and the point.
  held: { m: M([
    [0, { y: 0.93, pr: [0.05, 0, 0.05], ch: [0.2, -0.5, -0.15], hd: [-0.5, 0.3, 0], L: [-0.46, 1.16, -0.32], palm: [1, 0], R: [0.4, 1.92, 0.04], b: [-0.1, -0.6, -0.8], FL: [-0.08, 0.12, 0.1], FR: [0.08, 0.2, 0.06], fp: [1, 1.1], splay: [0.05, 0.05] }],
    [0.12, { y: 0.93, pr: [-0.1, 0.1, 0], ch: [-0.42, 0.2, 0.05], hd: [0.1, 0, 0], L: [-0.44, 1.12, -0.36], palm: [1, 0], R: [0.16, 1.16, -0.46], b: [-0.1, -0.9, -0.3], FL: [-0.08, 0.12, 0.1], FR: [0.08, 0.2, 0.06], fp: [1, 1.1], splay: [0.05, 0.05] }],
    [0.24, { y: 0.93, pr: [-0.1, -0.1, 0], ch: [-0.46, 0.1, 0.05], hd: [0.1, 0, 0], L: [-0.44, 1.12, -0.36], palm: [1, 0], R: [0.14, 1.12, -0.44], b: [0.1, -0.92, -0.2], FL: [-0.08, 0.2, 0.1], FR: [0.08, 0.12, 0.06], fp: [1, 1.1], splay: [0.05, 0.05] }],
    [0.52, { y: 0.93, pr: [0.05, 0, 0.05], ch: [0.2, -0.5, -0.15], hd: [-0.5, 0.3, 0], L: [-0.46, 1.16, -0.32], palm: [1, 0], R: [0.4, 1.92, 0.04], b: [-0.1, -0.6, -0.8], FL: [-0.08, 0.12, 0.1], FR: [0.08, 0.2, 0.06], fp: [1, 1.1], splay: [0.05, 0.05] }]], { deep: true }), loop: 0.52, sway: 0.09 },
  ...BULL_CUTS,
  ...EMPEROR_CUTS,
  ...CHARON_CUTS, ...WORM_CUTS,
  ...MINOS_CUTS,
};
