import { takes, type Cut } from './kit.ts';
/** Drawn in Blender (`tools/blender/miser_hero.py`, `miser_foe.py`), acted by a motion model, and locked in `tools/assets/finishers.py` against the road of the stone, which is `STONE` there. */
export const miser: Cut = { takes: takes('miser', [[0, 0], [5.6, 5.6]]), weight: { r: 0.46, over: [3.54, 4.12], flat: 0.5, keys: [[0, 0, -0.52, -1.72], [0.3, 0, 0.46, -1.72], [0.52, 0, 0.46, -1.56], [0.98, 0, 0.46, -0.3], [1.45, 0, 0.46, 0.72], [1.9, 0, 0.46, 1.05], [3.06, 0, 0.46, 1.05], [3.36, 0, 0.46, 0.72], [3.58, 0, 0.47, 0.22], [3.74, 0, 0.6, -0.22], [3.9, 0, 0.66, -0.66], [4.1, 0, 0.62, -1.16], [4.34, 0, 0.46, -1.66], [4.9, 0, 0.46, -2.28], [6, 0, 0.46, -2.32]] }, binds: [
  // Its axe goes down beside it: a stone wants both hands.
  { do: 'sword', of: 'foe', frame: 'stage', from: 0, to: 99, in: 0.16, roll: 0, keys: [[0, 0.9, 0.5, -2.2, 0.5, -0.3, -0.7], [0.18, 1.1, 0.04, -2.2, 0.62, 0, -0.78]] }, { do: 'leave', of: 'foe', from: 0.2, to: 99, in: 0.05 },
  { do: 'close', hand: 'foe.L', from: 0, to: 9, in: 0.01, out: 0.01, k: 1 }] };
