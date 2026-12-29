import { takes, type Cut } from './kit.ts';
/** Drawn and locked in `tools/assets/finishers.py`. While his hand is wanted for something gentler, the sword stands in the ground. */
export const pazzi: Cut = { takes: takes('pazzi', [[0, 0], [6.15, 6.15]], 5.1), binds: [
  // What he held goes out of his hand as the steel comes in.
  { do: 'sword', of: 'foe', frame: 'stage', from: 0.86, to: 99, in: 0.06, keys: [[0.86, -0.02, 0.78, -1.98, 0.05, -0.4, -0.9], [1.06, 0.2, 0.42, -2.12, 0.4, -0.35, -0.85], [1.2, 0.3, 0.05, -2.2, 0.62, -0.02, -0.78], [1.3, 0.32, 0.07, -2.22, 0.66, 0.05, -0.75], [1.42, 0.34, 0.03, -2.24, 0.68, 0, -0.73]] },
  { do: 'close', hand: 'foe.R', k: 0.25, from: 0.9, to: 99, in: 0.1 }, { do: 'close', hand: 'foe.L', k: 0.25, from: 0, to: 99 }, { do: 'close', hand: 'hero.R', k: 0.12, from: 2.3, to: 4.6, in: 0.2, out: 0.2 }, { do: 'close', hand: 'hero.L', k: 0.35, from: 0.4, to: 4.7, in: 0.15, out: 0.2 },
  { do: 'sword', of: 'hero', frame: 'stage', from: 2.14, to: 4.82, in: 0.08, out: 0.08, keys: [[2.14, 0.6, 0.7, -1.15, 0.21, -0.95, -0.2], [2.3, 0.6, 0.66, -1.15, 0.16, -0.97, -0.14], [4.7, 0.6, 0.66, -1.15, 0.16, -0.97, -0.14], [4.82, 0.605, 0.72, -1.166, 0.21, -0.95, -0.2]] }] };
