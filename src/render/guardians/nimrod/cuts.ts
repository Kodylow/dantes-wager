import type { Beat, Opts } from '../../body/motion.ts';
import { Motion } from '../../body/motion.ts';
import { GUARD } from '../../body/herocuts.ts';
import { RIDE_CUTS, SADDLE, type Act } from '../../body/ridecuts.ts';
import { fit } from './fit.ts';

const M = (beats: [number, Beat][], o: Opts = {}) => new Motion(beats, { base: GUARD, own: true, ...o });
/** Sideways down a falling road, low, the sword out behind him cutting a line of sparks. */
const SURF: Beat = { y: 0.6, z: 0.04, pr: [-0.12, 0.75, 0.1], ch: [-0.34, 0.25, 0], hd: [0.3, -0.85, 0], L: [-0.52, 1.24, -0.42], R: [0.62, 0.72, 0.3], b: [0.35, -0.42, 0.84], curl: [0.15, 1], FL: [-0.2, 0.08, -0.48], FR: [0.2, 0.08, 0.36], fp: [0.05, 0.1], fy: [-0.9, -1], splay: [0.2, 0.2] };
/** All his weight on a strap that goes up before him to a mouth: soles on the jaw, back to the drop, both fists at the ring. */
const HAUL: Beat = { y: 0.74, z: 0.3, pr: [0.42, 0.1, 0], ch: [0.1, 0, 0], hd: [-0.35, 0, 0], L: [-0.04, 1.34, -0.5], R: [0.1, 1.26, -0.46], b: [0.45, 0.62, 0.62], curl: [1, 1], FL: [-0.2, 0.42, -0.46], FR: [0.22, 0.16, -0.4], fp: [-0.7, -0.5], fy: [0.2, -0.3], splay: [0.4, 0.5] };
/** Under the ring, with nothing beneath him. */
const HANG: Beat = { y: 0.94, z: 0.06, pr: [0.05, 0.1, 0], ch: [0.1, 0, 0], hd: [-0.4, 0, 0], L: [-0.06, 1.98, -0.12], R: [0.12, 1.94, -0.1], b: [0.5, 0.5, 0.7], curl: [1, 1], FL: [-0.14, 0.34, 0.12], FR: [0.16, 0.5, -0.2], fp: [0.9, 0.7], splay: [0.3, 0.4] };
/** As in ridecuts.ts: the left fist is on something over his head; the soles are on the breast before him. */
const HUNG: Beat = { y: 0.94, z: 0.16, pr: [0.2, 0.15, 0], ch: [0.04, 0.2, -0.1], hd: [0.1, -0.25, 0], L: [-0.1, 1.96, -0.26], R: [0.42, 1.2, -0.12], b: [0.3, 0.3, 0.9], curl: [1, 1], FL: [-0.18, 0.5, -0.42], FR: [0.2, 0.26, -0.36], fp: [-0.8, -0.6], fy: [0.2, -0.3], splay: [0.5, 0.6], sw: [-0.1, 0.1] }, WARD: Beat = { R: [0.3, 1.24, -0.36], b: [0.2, 0.9, -0.36] };
const DROP: Beat = { y: 0.46, z: 0.08, pr: [-0.5, 0.1, 0], ch: [-0.5, -0.1, 0], hd: [0.7, 0, 0], L: [-0.42, 0.98, -0.4], R: [0.6, 1.1, 0.12], b: [0.7, -0.1, 0.65], curl: [1, 1], FL: [-0.28, 0.08, -0.26], FR: [0.27, 0.08, 0.34], fp: [0, 0.4], fy: [0.35, -0.6], splay: [0.4, 0.45] };

/** What Dante does in the rides that belong to this fight alone. Seconds as in RIDES (sim/guardians/nimrod.ts). */
const CUTS: Record<string, Act> = {
  // Off the shoulder, heels over head, and round in time to see what is coming up at him.
  'pierce-fling': { m: M([
    [0, { ...DROP, y: 0.7 }],
    [0.16, { y: 0.95, pr: [0.6, 0.3, 0.2], ch: [0.4, 0.2, 0], L: [-0.6, 1.6, 0], R: [0.6, 1.5, 0.1], b: [0.8, 0.1, 0.5], FL: [-0.2, 0.2, -0.3], FR: [0.22, 0.36, -0.3], fp: [0.3, 0.2] }],
    [0.5, { y: 0.95, pr: [2.7, 0.5, 0.3], ch: [0.3, 0.2, 0], hd: [0.3, 0, 0], L: [-0.72, 1.6, 0], R: [0.7, 1.6, 0.1], b: [0.8, 0.2, 0.5], FL: [-0.3, 0.3, 0.05], FR: [0.24, 0.46, -0.24], fp: [0.8, 0.4] }],
    [0.9, { y: 0.95, pr: [5.2, 0.2, 0], ch: [-0.2, 0, 0], hd: [-0.3, 0, 0], L: [-0.6, 1.6, -0.3], R: [0.64, 1.7, -0.1], b: [0.8, 0.3, -0.4], FL: [-0.2, 0.34, -0.3], FR: [0.24, 0.2, 0], fp: [0.3, 0.7] }],
    [1.2, { y: 0.92, pr: [6.0, 0, 0], ch: [-0.24, 0, 0], hd: [-0.2, 0, 0], L: [-0.56, 1.5, -0.3], R: [0.62, 1.6, 0], b: [0.6, 0.2, 0.75], FL: [-0.2, 0.16, -0.24], FR: [0.22, 0.12, 0.1], fp: [0, 0.4] }],
    [1.35, { ...DROP, pr: [5.8, 0, 0] }]], { hips: true }) },
  // Flat on the stone as it takes him, and up off his hand while it is still climbing.
  'pierce-lift': { m: M([
    [0, { ...DROP, y: 0.4, L: [-0.26, 0.76, -0.46], palm: [1, 0], curl: [0.1, 1] }], [0.18, { ...DROP, y: 0.36, L: [-0.26, 0.74, -0.46], palm: [1, 0], curl: [0.1, 1] }],
    [0.48, { ...DROP, y: 0.56, pr: [-0.45, 0, 0], ch: [-0.3, 0.1, 0], hd: [0.8, 0, 0] }], [0.75, { ...DROP, y: 0.76, pr: [-0.4, 0, 0], ch: [-0.1, 0, 0], hd: [0.4, 0, 0], FL: [-0.18, 0.12, -0.44], FR: [0.18, 0.08, 0.4], fp: [0.1, 0.8] }]]), foot: true, sway: 0.09 },
  // The floor goes from level to a hill beneath him; he is running before he knows it.
  'pendent-break': { m: M([[0, GUARD], [1, GUARD]]), get run() { return Math.min(9, 2.5 + 9 * (SADDLE.now?.t ?? 0)); } },
  'pendent-slide': { m: M([
    [0, { ...SURF, y: 0.8, pr: [-0.3, 0.3, 0], L: [-0.4, 1.3, -0.4] }], [0.2, SURF], [0.45, { ...SURF, y: 0.5, pr: [0.05, 0.7, 0.24], L: [-0.6, 1.5, -0.2] }],
    [0.7, { ...SURF, y: 0.66, pr: [-0.1, 0.8, -0.2], ch: [-0.4, 0.2, 0.1], L: [-0.4, 1.0, -0.5], R: [0.66, 0.9, 0.2] }], [1, { ...SURF, y: 0.46, pr: [-0.3, 0.7, 0.05], hd: [0.7, -0.8, 0], L: [-0.5, 0.9, -0.44] }],
    [1.25, { ...SURF, y: 0.6, pr: [0.02, 0.7, 0.2], L: [-0.62, 1.4, -0.2] }], [1.5, SURF]]), foot: true, sway: 0.13 },
  // Three strides' worth of road left. Off both feet, sword back, the left hand open for the belt.
  'pendent-leap': { m: M([
    [0, { ...DROP, y: 0.52, FL: [-0.16, 0.08, -0.3], FR: [0.16, 0.08, 0.3], L: [-0.36, 0.9, 0.2], R: [0.5, 0.9, 0.34], b: [0.3, -0.1, 0.95], hd: [0.9, 0, 0] }],
    [0.12, { y: 1.02, pr: [-0.42, 0, 0], ch: [-0.05, 0.2, 0], hd: [0.4, 0, 0], L: [-0.3, 1.7, -0.4], R: [0.56, 1.5, 0.3], b: [0.3, 0.2, 0.93], curl: [0.1, 1], FL: [-0.14, 0.14, 0.6], FR: [0.15, 0.5, -0.3], fp: [1.4, 0.3] }],
    [0.45, { y: 1, pr: [-0.6, 0.2, 0], ch: [0.35, 0.35, 0], hd: [0.4, -0.3, 0], L: [-0.46, 1.62, -0.3], R: [0.6, 1.76, 0.24], b: [0.3, 0.5, 0.8], curl: [0.1, 1], FL: [-0.18, 0.3, 0.55], FR: [0.2, 0.46, 0.05], fp: [1.3, 1] }],
    [0.9, { y: 0.98, pr: [-0.1, 0.2, 0], ch: [0.1, 0.3, 0], hd: [0.2, -0.3, 0], L: [-0.14, 1.92, -0.44], R: [0.52, 1.6, 0.2], b: [0.3, 0.5, 0.8], curl: [0.1, 1], FL: [-0.18, 0.4, -0.2], FR: [0.2, 0.5, -0.34], fp: [0.2, 0] }],
    [1.2, { y: 0.92, z: 0.1, pr: [0.2, 0.15, 0], ch: [0.04, 0.2, -0.1], hd: [0.1, -0.25, 0], L: [-0.1, 1.96, -0.26], R: [0.42, 1.2, -0.12], b: [0.3, 0.3, 0.9], curl: [1, 1], FL: [-0.18, 0.5, -0.42], FR: [0.2, 0.26, -0.36], fp: [-0.8, -0.6] }]]) },
  // By one hand over nothing, and something the size of a cart coming at his back: the sword comes across before him, for all the good it will do.
  'strap-duck': { m: M([[0, HUNG], [0.16, { ...HUNG, ch: [0.05, -0.4, -0.1], hd: [0, -1.0, 0], ...WARD }], [0.6, { ...HUNG, y: 0.88, ch: [0, -0.5, -0.12], hd: [0, -1.1, 0], ...WARD }], [1.05, { ...HUNG, y: 0.86, ch: [0, -0.5, -0.12], hd: [0, -1.1, 0], ...WARD }]]), sway: 0.12 },
  // He kicks off the breast and swings out sideways on the one arm, legs flung level, and comes back on the same rope.
  'strap-duck2': { m: M([
    [0, { ...HUNG, ...WARD, y: 0.84, hd: [0, -0.8, 0] }],
    [0.14, { ...HUNG, ...WARD, x: 0.5, y: 1.02, z: 0.1, pr: [0.1, 0.2, 1.05], ch: [0, 0.1, 0.3], hd: [0, -0.5, -0.4], L: [-0.08, 2.04, -0.16], FL: [0.72, 0.62, -0.1], FR: [0.96, 0.86, 0.06], fp: [0.8, 1] }],
    [0.42, { ...HUNG, x: 0.56, y: 1.06, z: 0.08, pr: [0.05, 0.1, 1.2], ch: [0, 0.1, 0.35], hd: [0, -0.4, -0.5], L: [-0.08, 2.04, -0.16], R: [0.46, 1.3, -0.3], b: [0.5, 0.8, -0.2], FL: [0.84, 0.8, 0], FR: [1.02, 1.04, 0.1], fp: [1, 1.1] }],
    [0.72, { ...HUNG, ...WARD }]]) },
  // One hand on the ring, and the long way round: heavy at the bottom of it, thrown out flat at the end. As he goes he puts the sword away, for what comes next wants both fists.
  'ruin-swing': { m: M([
    [0, { ...HANG, y: 0.96, pr: [0, 0, -0.7], ch: [0.1, 0.1, -0.1], hd: [0.1, -0.2, 0], L: [-0.08, 2.03, -0.06], R: [0.5, 1.36, -0.12], b: [0.5, 0.1, 0.85], FL: [-0.62, 0.28, 0.12], FR: [-0.4, 0.2, 0.3], fp: [1.2, 1.4] }],
    [0.24, { ...HANG, y: 0.94, pr: [-0.06, 0, -0.5], ch: [-0.06, 0.24, -0.1], hd: [0.1, -0.2, 0], L: [-0.08, 2.03, -0.06], R: [0.14, 1.2, -0.34], b: [-0.5, -0.62, 0.6], FL: [-0.54, 0.16, 0.18], FR: [-0.28, 0.12, 0.34], fp: [1.4, 1.5] }],
    [0.42, { ...HANG, y: 0.93, pr: [-0.1, 0, -0.32], ch: [-0.1, 0.3, -0.06], hd: [0.1, -0.2, 0], L: [-0.08, 2.03, -0.06], R: [-0.1, 1.08, -0.24], b: [-0.42, -0.6, 0.68], FL: [-0.46, 0.12, 0.2], FR: [-0.18, 0.1, 0.36], fp: [1.4, 1.5] }],
    [0.68, { ...HANG, y: 0.92, pr: [-0.1, 0.2, 0.1], ch: [-0.1, 0.1, 0], hd: [0.2, 0, 0], L: [-0.08, 2.03, -0.06], R: [0.2, 1.4, -0.44], curl: [1, 0.4], FL: [-0.1, 0.46, -0.1], FR: [0.16, 0.36, 0.05], fp: [0.8, 1] }],
    [0.95, { ...HANG, y: 0.95, pr: [0.2, 0.2, 0.45], ch: [0.06, 0, 0.05], hd: [0, 0, 0], L: [-0.08, 2.0, -0.1], R: [0.1, 1.94, -0.22], curl: [1, 0.7], FL: [0.24, 0.5, -0.3], FR: [0.5, 0.5, -0.1], fp: [0.5, 0.7] }],
    [1.2, { ...HAUL, y: 0.92, z: 0.2, pr: [0.36, 0.2, 0.4], ch: [0.06, 0, 0.05], hd: [-0.2, 0, 0], L: [-0.06, 1.8, -0.36], R: [0.1, 1.76, -0.34], FL: [0.1, 0.4, -0.52], FR: [0.46, 0.4, -0.36], fp: [-0.3, -0.1] }]]) },
  // Feet on his jaw, and pull: each press is a whole heave from the heels.
  'ruin-turn': { m: M([
    [0, { ...HAUL, y: 0.62, z: 0.12, pr: [-0.1, 0.1, 0], ch: [-0.2, 0, 0], hd: [0.2, 0, 0], L: [-0.04, 1.4, -0.6], R: [0.1, 1.32, -0.56] }], [0.2, HAUL], [0.45, { ...HAUL, y: 0.8, z: 0.46, pr: [0.72, -0.1, 0.05], ch: [0.22, -0.1, 0], L: [-0.06, 1.24, -0.4], R: [0.08, 1.16, -0.36] }],
    [0.65, { ...HAUL, y: 0.78, z: 0.42, pr: [0.6, 0.15, -0.05] }], [0.9, { ...HAUL, y: 0.84, z: 0.55, pr: [0.9, 0, 0], ch: [0.3, 0, 0], hd: [-0.5, 0, 0], L: [-0.05, 1.3, -0.36], R: [0.08, 1.22, -0.32] }]]), strain: [0, 0.9, 0.024], sway: 0.05, heave: 0.45 },
  // And off the jaw, both feet, to hang on it with everything he has.
  'ruin-breath': { m: M([
    [0, { ...HAUL, y: 0.84, z: 0.5, pr: [0.8, 0, 0] }], [0.22, { ...HANG, y: 1, pr: [0.5, 0, 0.1], FL: [-0.2, 0.3, -0.5], FR: [0.22, 0.2, -0.44], fp: [0, 0] }], [0.42, { ...HANG, y: 0.9, pr: [-0.12, 0, 0], FL: [-0.14, 0.12, 0.3], FR: [0.16, 0.2, 0.2] }],
    [0.62, { ...HANG, y: 1, FL: [-0.16, 0.62, -0.3], FR: [0.18, 0.66, -0.26], fp: [0.3, 0.3], ch: [-0.15, 0, 0] }], [0.8, { ...HANG, y: 0.88, pr: [0.06, 0, 0.08], FL: [-0.14, 0.1, 0.1], FR: [0.16, 0.16, 0.05] }], [1, HANG]]), sway: 0.12, strain: [0.35, 1, 0.022] },
  // The ring tears out with him on the end of it.
  'ruin-burst': { m: M([
    [0, HANG], [0.34, { ...HANG, y: 0.9 }], [0.44, { y: 0.95, pr: [0.8, 0.2, 0.2], ch: [-0.6, 0, 0], hd: [-0.6, 0, 0], L: [-0.2, 1.7, -0.6], R: [0.46, 1.36, -0.5], b: [0.4, 0.1, -0.9], curl: [1, 1], FL: [-0.2, 0.1, -0.3], FR: [0.22, 0.2, -0.36], fp: [0, 0] }],
    [0.75, { y: 0.95, pr: [2.6, 0.4, 0.4], ch: [0.4, 0.2, 0], hd: [0.4, 0, 0], L: [-0.7, 1.7, 0], R: [0.7, 1.6, 0.1], b: [0.8, 0.2, 0.5], curl: [1, 1], FL: [-0.3, 0.2, 0.1], FR: [0.24, 0.42, -0.24], fp: [0.8, 0.4] }],
    [1.12, { y: 0.95, pr: [4.8, 0.4, 0], ch: [-0.3, -0.2, 0], hd: [-0.2, 0, 0], L: [-0.6, 1.4, -0.3], R: [0.66, 1.7, -0.1], b: [0.8, 0.3, -0.4], curl: [1, 1], FL: [-0.2, 0.44, -0.3], FR: [0.26, 0.16, 0.1], fp: [0.4, 0.8] }],
    [1.45, { y: 0.93, pr: [6.0, 0, 0], ch: [-0.1, 0, 0], hd: [-0.2, 0, 0], L: [-0.68, 1.6, -0.1], R: [0.64, 1.6, 0], b: [0.7, 0.1, 0.7], curl: [1, 1], FL: [-0.2, 0.16, -0.24], FR: [0.22, 0.12, 0.1], fp: [0, 0.4] }], [1.6, { ...DROP, pr: [5.9, 0, 0] }]], { hips: true }) },
  // Down with the stone: he lands on it, rides it, takes the shock of the court in his knees, and is off it before it has done breaking.
  'ruin-fall': { m: M([
    [0, DROP], [0.14, { ...DROP, y: 0.4 }], [0.5, { ...SURF, curl: [1, 1] }], [0.85, { ...SURF, y: 0.5, pr: [0.05, 0.7, 0.2], L: [-0.6, 1.5, -0.1], curl: [1, 1] }], [1.25, { ...SURF, y: 0.66, pr: [-0.2, 0.5, 0], curl: [1, 1] }],
    [1.38, { ...DROP, y: 0.4 }], [1.5, { ...DROP, y: 0.44, FL: [-0.16, 0.08, -0.3], FR: [0.16, 0.08, 0.3] }], [1.66, { y: 1, pr: [-0.36, 0, 0], ch: [-0.1, 0.2, 0], hd: [0.3, 0, 0], L: [-0.4, 1.3, -0.3], R: [0.5, 1.2, 0.2], b: [0.3, -0.2, 0.93], curl: [1, 1], FL: [-0.14, 0.16, 0.5], FR: [0.15, 0.4, -0.36], fp: [1.3, 0.2] }],
    [1.95, { y: 0.74, pr: [-0.34, 0, 0], ch: [-0.2, -0.1, 0], hd: [0.3, 0, 0], L: [-0.34, 1.1, -0.1], R: [0.4, 1, -0.1], b: [0.3, -0.6, 0.7], curl: [1, 1], FL: [-0.13, 0.3, 0.42], FR: [0.14, 0.08, -0.26], fp: [1, 0] }], [2.3, { y: 0.88, pr: [-0.18, 0.1, 0], ch: [-0.08, 0, 0], L: [-0.3, 1.06, -0.2], R: [0.34, 1, -0.1], b: [0.2, -0.75, 0.6], curl: [1, 1], FL: [-0.12, 0.08, -0.34], FR: [0.13, 0.08, 0.34], fp: [0, 0.7] }]]), foot: true, sway: 0.05 },
  // He does not stop. He walks out of the dust with it in his fist.
  'ruin-rest': { m: M([[0, GUARD], [1.5, GUARD]]), run: 1.9 },
  // Struck off a wall, or dropped: over once and down.
  tumbled: { m: M([
    [0, { y: 0.9, pr: [0.3, 0, 0.2], ch: [0.3, 0.2, 0], L: [-0.6, 1.5, 0], R: [0.6, 1.4, 0.1], b: [0.8, 0.1, 0.5], FL: [-0.2, 0.2, -0.3], FR: [0.22, 0.36, -0.3], fp: [0.3, 0.2] }], [0.5, { y: 0.95, pr: [3, 0.3, 0.2], ch: [0.2, 0.2, 0], L: [-0.72, 1.6, 0], R: [0.7, 1.6, 0.1], b: [0.8, 0.2, 0.5], FL: [-0.3, 0.3, 0.05], FR: [0.24, 0.46, -0.24], fp: [0.8, 0.4] }],
    [0.85, { y: 0.92, pr: [5.9, 0, 0], ch: [-0.2, 0, 0], L: [-0.56, 1.5, -0.3], R: [0.62, 1.6, 0], b: [0.6, 0.2, 0.75], FL: [-0.2, 0.16, -0.24], FR: [0.22, 0.12, 0.1], fp: [0, 0.4] }], [1, { ...DROP, pr: [5.8, 0, 0] }]], { hips: true }) },
};
/** Put with the others where his body looks for them, and every beat of this fight held to what an arm can do. Nothing here is asked for by another guardian. */
export const nimrodCuts = () => { Object.assign(RIDE_CUTS, CUTS); for (const [id, a] of Object.entries(RIDE_CUTS)) if (a.m instanceof Motion && (id in CUTS || /^(flay|pierce|strap)-/.test(id))) fit(a.m); };
