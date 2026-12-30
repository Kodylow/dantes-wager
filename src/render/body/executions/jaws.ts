import { takes, type Cut } from './kit.ts';
/** Dante drawn in Blender (`tools/blender/jaws_hero.py`) and acted by a motion model; the hound drawn whole in `jaws_foe.py`. His forearm in its mouth, his boot on the lower jaw and his hands on the upper are tied in `tools/assets/finishers.py`. */
export const jaws: Cut = { takes: takes('jaws', [[0, 0], [5, 5]]), prey: 'jaws', maw: [2.4, 2.94, 3.66], binds: [
  // It stands in the ground till he wants it.
  { do: 'sword', of: 'hero', frame: 'stage', from: 0.36, to: 4.4, in: 0.05, out: 0.08, keys: [[0.3, 0.5, 0.8, -0.2, 0.05, -1, -0.06], [5, 0.5, 0.8, -0.2, 0.05, -1, -0.06]] },
  { do: 'close', hand: 'hero.L', from: 0.8, to: 3.42, in: 0.1, out: 0.12 }, { do: 'close', hand: 'hero.R', k: 0.8, from: 1.04, to: 3.42, in: 0.08, out: 0.12 },
] };
