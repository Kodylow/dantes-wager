import type { Act } from './takes.ts';

/** What his own blows need that no recording has: the hips that go down into a cut and the shoulders that go on round after it, so that each leaves him wound for the next. The clips are the plain ones and keep their contacts.
 *  Keys are against the move's own clock (moves.ts); the blade has passed when the turn is in its middle. */
export const BLOW_ACTS: Record<string, Act> = {
  // Nine metres in a quarter of a second. He is thrown flat out along the ground, one leg left behind, and comes up through the cut.
  'hero/dash': { takes: [{ at: 0, clip: 'hero/sprint', map: [[0, 0.06], [0.12, 0.2]], span: 0.06, loose: true }, { at: 0.12, clip: 'hero/dash', span: 0.1 }], go: [[0, 0, 0, -0.06, 0, -12], [0.06, 16, 0, -0.2, 0, -38], [0.13, 14, 0, -0.2, 0, -32], [0.22, 0, 0, -0.1, -0.08, -10], [0.34, -28, 0, -0.12, -0.14, -6], [0.6, -10, 0, -0.04, -0.06]] },
  'hero/turn': { takes: [{ at: 0, clip: 'hero/turn' }], go: [[0, 0, 0, -0.06], [0.1, 0, 0, -0.1, 0, -8, 8], [0.16, -2, 0, -0.09, -0.1, -6, 5], [0.3, -30, 0, -0.08, -0.14], [0.6, -8]] },
  'hero/light1': { takes: [{ at: 0, clip: 'hero/light1' }], go: [[0, -8], [0.07, -18, 0, -0.05, 0.04], [0.15, 4, 0, -0.12, -0.12, -5], [0.28, 30, 0, -0.1, -0.14, -4], [0.55, 6]] },
  'hero/light2': { takes: [{ at: 0, clip: 'hero/light2' }], go: [[0, 10], [0.07, 18, 0, -0.06, 0.03], [0.14, -4, 0, -0.14, -0.12, -5], [0.28, -30, 0, -0.1, -0.14, -4], [0.55, -6]] },
  'hero/light4': { takes: [{ at: 0, clip: 'hero/light4' }], go: [[0, 0], [0.18, -8, 0, 0.1, 0.04, 8], [0.31, 0, 0, -0.16, -0.16, -12], [0.45, 6, 0, -0.2, -0.18, -12], [0.75, 0]] },
  'hero/wheel': { takes: [{ at: 0, clip: 'hero/wheel' }], go: [[0, 0], [0.14, 0, 0, -0.16, 0, -6, -6], [0.28, 0, 0, -0.14, -0.1, -5], [0.6, 0]] },
};
