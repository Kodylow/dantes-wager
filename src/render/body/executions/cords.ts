import { takes, type Cut } from './kit.ts';
/** Drawn in Blender (`tools/blender/cords_hero.py`, `cords_foe.py`), acted by a motion model, and locked in `tools/assets/finishers.py`. The lash is a real rope the whole while (`fight/cord.ts`). */
export const cords: Cut = { takes: takes('cords', [[0, 0], [5.6, 5.6]], 3.7), cord: { crack: 0.26, caught: 0.48, cut: 1.18, throw: 1.72, round: 1.94, right: 1.96, bite: 2.5, through: 3.42, drop: 4.2 }, binds: [
  // It stands in the ground till he wants it.
  { do: 'sword', of: 'hero', frame: 'stage', from: 1.56, to: 4.56, in: 0.05, out: 0.08, keys: [[1.5, 0.52, 0.8, -0.46, 0.06, -1, -0.08], [5, 0.52, 0.8, -0.46, 0.06, -1, -0.08]] },
  { do: 'close', hand: 'hero.L', from: 0.5, to: 4.18, in: 0.05, out: 0.12 }, { do: 'close', hand: 'hero.R', from: 1.98, to: 4.18, in: 0.05, out: 0.12 },
] };
