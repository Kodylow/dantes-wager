import { takes, type Cut } from './kit.ts';
/** Drawn and locked in `tools/assets/finishers.py`. */
export const torn: Cut = { takes: takes('torn', [[0, 0], [3.8, 3.8]], 2.7), binds: [
  { do: 'wield', who: 'foe', part: 'armR', by: 'hero.LeftGrip', hand: 'hero.R', take: [1.36, 1.56], spin: 180, from: 1.22, to: 2.1, v: [-3.4, 1.6, -0.4] },
  // His own stands in the leg till he comes back for it.
  { do: 'sword', of: 'hero', frame: 'stage', from: 0.54, to: 2.62, in: 0.06, out: 0.06, keys: [[0.54, 0.362, 0.605, -0.667, -0.355, -0.628, -0.692], [2.42, 0.362, 0.605, -0.667, -0.355, -0.628, -0.692], [2.48, 0.335, 0.7, -0.66, -0.39, -0.625, -0.675], [2.64, 0.485, 0.901, -0.419, -0.284, -0.696, -0.659]] },
] };
