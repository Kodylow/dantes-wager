import type { Act, Take } from './takes.ts';

/** Seconds of `hero/combo` at which each cut passes through what it cuts, and between them the moments at which the follow-through of one has become the wind-up of the next. */
const L1 = 0.77, L2 = 1.3, L3 = 1.88, L4 = 2.2, L5 = 3.07, B1 = 1.04, B2 = 1.59, B4 = 2.5;
const cuts = (map: [number, number][], span: number): Take => ({ at: 0, clip: 'hero/combo', map, flow: true, span });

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
  'hero/wheel': { takes: [{ at: 0, clip: 'hero/wheel' }], go: [[0, 0], [0.14, 0, 0, -0.16, 0, -6, -6], [0.28, 0, 0, -0.14, -0.1, -5], [0.6, 0]] },
};
