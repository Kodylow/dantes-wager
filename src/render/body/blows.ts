import type { Act, Take } from './takes.ts';

/** Seconds of `hero/combo` at which each cut passes through what it cuts, and between them the moments at which the follow-through of one has become the wind-up of the next. */
const L1 = 0.77, L2 = 1.3, L3 = 1.88, L4 = 2.2, L5 = 3.07, B1 = 1.04, B2 = 1.59, B4 = 2.5;
const cuts = (map: [number, number][], span: number): Take => ({ at: 0, clip: 'hero/combo', map, flow: true, span });

const CRASH: [number, number][] = [[0, 2.9], [0.42, 3.32], [0.7, 3.6], [1.05, 3.95], [1.6, 4.5]];
const chain = (map: [number, number][], span: number, one = ''): Take => ({ at: 0, clip: 'hero/chain' + one, map, flow: true, span });

/** What his own blows need that no recording has: the hips that go down into a cut and the shoulders that go on round after it, so that each leaves him wound for the next. The clips are the plain ones and keep their contacts.
 *  Keys are against the move's own clock (moves.ts); the blade has passed when the turn is in its middle. */
export const BLOW_ACTS: Record<string, Act> = {
  // Nine metres in a quarter of a second. He is thrown flat out along the ground, one leg left behind, and comes up through the cut.
  'hero/dash': { takes: [{ at: 0, clip: 'hero/dash', span: 0.16 }], go: [[0, 0, 0, -0.06, 0, -12], [0.05, 16, 0, 0.02, 0, -38], [0.13, 14, 0, 0.02, 0, -32], [0.22, 0, 0, -0.1, -0.08, -10], [0.34, -28, 0, -0.12, -0.14, -6], [0.6, -10, 0, -0.04, -0.06]] },
  // From twice as far: the whole of him goes in behind the point, as low as a man can go, and it is the point that arrives.
  'hero/dash/far': { takes: [{ at: 0, clip: 'hero/sprint', map: [[0, 0.06], [0.1, 0.18]], span: 0.06, loose: true }, { at: 0.1, clip: 'hero/leap', map: [[0.1, 0.3], [0.22, 0.52], [0.34, 0.78], [0.6, 1.12]], span: 0.09 }], go: [[0, 0, 0, -0.06, 0, -12], [0.05, 10, 0, 0.04, 0, -38], [0.12, 6, 0, 0.04, 0, -26], [0.22, 0, 0, -0.04, -0.1, -8], [0.36, 0, 0, -0.06, -0.12, -4], [0.6, 0]] },
  // The other way of answering one at his back: the point goes first, under his own arm, and he comes round after it. The clip turns him itself (see `about` in skin.ts).
  'hero/turn/behind': { takes: [{ at: 0, clip: 'hero/behind', map: [[0, 0.17], [0.08, 0.3], [0.16, 0.46], [0.3, 0.68], [0.6, 1]], span: 0.13 }], go: [[0, 0, 0, -0.04], [0.16, 0, 0, -0.06, -0.06], [0.6, 0]] },
  'hero/turn': { takes: [{ at: 0, clip: 'hero/turn' }], go: [[0, 0, 0, -0.06], [0.1, 0, 0, -0.1, 0, -8, 8], [0.16, -2, 0, -0.09, -0.1, -6, 5], [0.3, -30, 0, -0.08, -0.14], [0.6, -8]] },
  // The four cuts are one take from end to end (tools/assets/combo.py): the hips begin each, and where one ends the next is already wound. A press goes on along it; without one he slows in the wound pose and comes back to his guard.
  'hero/light1': { takes: [cuts([[0, L1 - 0.3], [0.15, L1], [0.3, B1], [0.62, B1 + 0.1]], 0.13)] },
  'hero/light2': { takes: [cuts([[0, B1], [0.14, L2], [0.29, B2], [0.62, B2 + 0.1]], 0.1)] },
  'hero/light3': { takes: [cuts([[0, B2], [0.13, L3], [0.3, L4], [0.46, B4], [0.7, B4 + 0.08]], 0.1)] },
  'hero/light4': { takes: [cuts([[0, B4], [0.31, L5], [0.62, L5 + 0.5], [0.95, L5 + 0.85]], 0.1)] },
  // In the air the arms and the trunk cut as they do on the ground; the legs, with nothing under them, scissor against each cut, tuck for the round one and are thrown back before the one that goes down.
  'hero/sky1': { takes: [{ at: 0, clip: 'hero/combo', map: [[0, L1 - 0.26], [0.11, L1], [0.24, B1], [0.42, B1 + 0.06]], flow: true, span: 0.09, loose: true, legs: [[0, -0.1, -0.62, -0.28, 0.12, -0.72, 0.3], [0.11, -0.12, -0.78, 0.18, 0.12, -0.5, -0.3], [0.3, -0.1, -0.8, 0.3, 0.12, -0.55, -0.2], [0.42, -0.1, -0.78, 0.26, 0.12, -0.6, -0.1]] }], go: [[0, 0, 0, 0, 0, -6, -6], [0.11, 0, 0, 0, 0, -14, 8], [0.3, 0, 0, 0, 0, -8, 10], [0.42, 0]] },
  'hero/sky2': { takes: [{ at: 0, clip: 'hero/combo', map: [[0, B1], [0.11, L2], [0.24, B2], [0.42, B2 + 0.06]], flow: true, span: 0.07, loose: true, legs: [[0, -0.1, -0.8, 0.3, 0.12, -0.55, -0.2], [0.11, -0.12, -0.5, -0.32, 0.12, -0.78, 0.2], [0.3, -0.12, -0.52, -0.2, 0.12, -0.82, 0.3], [0.42, -0.12, -0.6, -0.1, 0.12, -0.78, 0.24]] }], go: [[0, 0, 0, 0, 0, -8, 8], [0.11, 0, 0, 0, 0, -14, -10], [0.3, 0, 0, 0, 0, -6, -10], [0.42, 0]] },
  'hero/sky3': { takes: [{ at: 0, clip: 'hero/combo', map: [[0, L4 - 0.16], [0.1, L4 - 0.06], [0.24, L4 + 0.03], [0.4, B4], [0.6, B4 + 0.05]], flow: true, span: 0.08, loose: true, legs: [[0, -0.12, -0.55, -0.1, 0.12, -0.8, 0.25], [0.16, -0.12, -0.4, -0.12, 0.14, -0.62, 0.3], [0.32, -0.16, -0.62, 0.3, 0.2, -0.45, -0.25], [0.6, -0.12, -0.8, 0.25, 0.12, -0.62, -0.1]] }], go: [[0, -30, 0, 0, 0, -10, 0], [0.14, 60, 0, 0.02, 0, -18, 14], [0.3, 320, 0, 0.02, 0, -14, 8], [0.42, 380, 0, 0, 0, -6], [0.6, 360]] },
  'hero/smash': { takes: [{ at: 0, clip: 'hero/combo', map: [[0, L5 - 0.38], [0.14, L5 - 0.2], [0.23, L5], [0.32, L5 + 0.12], [0.6, L5 + 0.2]], flow: true, span: 0.08, loose: true, legs: [[0, -0.12, -0.6, -0.1, 0.12, -0.7, 0.1], [0.13, -0.14, -0.5, 0.5, 0.14, -0.42, 0.52], [0.23, -0.14, -0.55, -0.3, 0.14, -0.62, -0.1], [0.6, -0.14, -0.6, -0.25, 0.14, -0.72, 0]] }], go: [[0, 0, 0, 0, 0, 6], [0.13, 0, 0, 0.12, 0, 24], [0.23, 0, 0, 0.04, 0, -34], [0.34, 0, 0, 0, 0, -30], [0.6, 0, 0, 0, 0, -12]] },
  // The chain of the gate: one performance from end to end (tools/blender/chain.py), at the game's own clock, so a second of the blow is a second of the clip. Each blow is a stretch of it, and where one ends the next has begun.
  'hero/ring1': { takes: [chain([[0, 0], [0.29, 0.29], [0.42, 0.42], [0.76, 0.5]], 0.13)] },
  'hero/ring2': { takes: [chain([[0, 0.42], [0.29, 0.71], [0.42, 0.84], [0.8, 0.92]], 0.11)] },
  'hero/ring3': { takes: [chain([[0, 0.84], [0.42, 1.26], [0.7, 1.54], [1.05, 1.64]], 0.13)] },
  'hero/mill': { takes: [chain([[0, 1.54], [0.41, 1.95], [0.73, 2.27], [1.06, 2.6], [1.36, 2.9], [1.75, 3]], 0.13)] },
  'hero/crash': { takes: [chain(CRASH, 0.13), { ...chain(CRASH, 0.04), at: 0.25, loose: true }, { ...chain(CRASH, 0.05), at: 0.66 }] },
  // The same circles with nothing under him: trunk, arms and chain are the performance's own, a little quicker; the legs scissor against each, spread for the whole one and are flung up before the one that comes down.
  'hero/airring1': { takes: [{ ...chain([[0, 0.12], [0.14, 0.29], [0.25, 0.42], [0.42, 0.47]], 0.08), loose: true, legs: [[0, -0.1, -0.62, -0.28, 0.12, -0.72, 0.3], [0.14, -0.12, -0.78, 0.22, 0.12, -0.5, -0.32], [0.42, -0.1, -0.78, 0.26, 0.12, -0.6, -0.14]] }] },
  'hero/airring2': { takes: [{ ...chain([[0, 0.47], [0.14, 0.71], [0.25, 0.84], [0.42, 0.89]], 0.07), loose: true, legs: [[0, -0.1, -0.78, 0.26, 0.12, -0.6, -0.14], [0.14, -0.12, -0.5, -0.34, 0.12, -0.78, 0.22], [0.42, -0.12, -0.6, -0.1, 0.12, -0.78, 0.24]] }] },
  'hero/airring3': { takes: [{ ...chain([[0, 0.89], [0.18, 1.08], [0.34, 1.29], [0.42, 1.42], [0.62, 1.54]], 0.08), loose: true, legs: [[0, -0.12, -0.6, -0.1, 0.12, -0.8, 0.24], [0.18, -0.24, -0.56, -0.14, 0.24, -0.6, 0.2], [0.34, -0.28, -0.62, 0.22, 0.26, -0.52, -0.2], [0.62, -0.12, -0.8, 0.22, 0.12, -0.62, -0.1]] }] },
  'hero/aircrash': { takes: [{ ...chain([[0, 3.2], [0.13, 3.42], [0.25, 3.6], [0.36, 3.68], [0.62, 3.95]], 0.09), loose: true, legs: [[0, -0.12, -0.6, -0.1, 0.12, -0.7, 0.1], [0.13, -0.16, -0.48, 0.5, 0.16, -0.4, 0.54], [0.25, -0.16, -0.52, -0.32, 0.16, -0.6, -0.1], [0.62, -0.14, -0.6, -0.22, 0.14, -0.72, 0]] }],
    /* The leap of the recording is taken out again: up there it is the game that carries him. */ go: [[0, 0, 0, -0.46], [0.03, 0, 0, -0.78], [0.06, 0, 0, -1.01], [0.09, 0, 0, -1.07], [0.12, 0, 0, -1.04], [0.15, 0, 0, -0.87], [0.18, 0, 0, -0.55], [0.21, 0, 0, -0.27], [0.24, 0, 0, 0.12], [0.27, 0, 0, 0.21], [0.4, 0, 0, 0.23], [0.62, 0, 0, 0.17]] },
  'hero/peel': { takes: [chain([[0, 0], [0.46, 0.46], [0.74, 0.74], [1.1, 1.1]], 0.13, '/peel')] },
  'hero/noose': { takes: [chain([[0, 0], [0.39, 0.39], [0.68, 0.68], [1.05, 1.05]], 0.13, '/noose')] },
  'hero/hook': { takes: [chain([[0, 0], [0.25, 0.25], [0.6, 0.6], [0.95, 0.95]], 0.12, '/hook')] },
  'hero/wheel': { takes: [{ at: 0, clip: 'hero/wheel' }], go: [[0, 0], [0.14, 0, 0, -0.16, 0, -6, -6], [0.28, 0, 0, -0.14, -0.1, -5], [0.6, 0]] },
};
