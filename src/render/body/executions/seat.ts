import { takes, type Cut } from './kit.ts';
/** Drawn and locked in `tools/assets/finishers.py`. */
export const seat: Cut = { takes: takes('seat', [[0, 0], [3.1, 3.1]], 2.3), binds: [
  // What he held goes out of his hand as he is pulled over.
  { do: 'sword', of: 'foe', frame: 'stage', from: 0.6, to: 99, in: 0.06, keys: [[0.6, 0.3, 0.85, -1.9, 0.2, -0.2, -0.95], [0.78, 0.5, 0.5, -2.2, 0.5, -0.35, -0.8], [0.92, 0.6, 0.05, -2.4, 0.62, -0.02, -0.78], [1.02, 0.62, 0.07, -2.44, 0.66, 0.05, -0.75], [1.14, 0.64, 0.03, -2.46, 0.68, 0, -0.73]] },
  { do: 'close', hand: 'foe.R', k: 0.25, from: 0.6, to: 99, in: 0.1 }, { do: 'close', hand: 'foe.L', k: 0.25, from: 0, to: 99 } ] };
