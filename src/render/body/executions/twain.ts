import { takes, type Cut } from './kit.ts';
/** Drawn and locked in `tools/assets/finishers.py`. */
const t = takes('twain', [[0, 0], [3.3, 3.3]], 2.0);
export const twain: Cut = { takes: { ...t, foe2: { takes: [{ ...t.foe.takes[0], clip: 'finish/twain/foe2' }] } }, binds: [
  // The breath goes out of him, and what he held goes with it.
  { do: 'sword', of: 'foe', frame: 'stage', from: 0.44, to: 99, in: 0.06, keys: [[0.44, -0.42, 0.95, -1.35, -0.4, -0.3, 0.86], [0.62, -0.62, 0.45, -1.4, -0.6, -0.35, 0.7], [0.74, -0.72, 0.05, -1.42, -0.7, -0.02, 0.7], [0.84, -0.75, 0.08, -1.43, -0.72, 0.06, 0.68], [0.96, -0.78, 0.03, -1.44, -0.73, 0, 0.68]] }, { do: 'close', hand: 'foe.R', k: 0.25, from: 0.46, to: 99, in: 0.1 },
] };
