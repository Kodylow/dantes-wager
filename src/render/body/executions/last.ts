import { takes, type Cut } from './kit.ts';
/** Drawn in Blender (`tools/blender/last_hero.py`, `last_foe.py`), acted by a motion model, and locked in `tools/assets/finishers.py`. */
export const last: Cut = { takes: takes('last', [[0, 0], [6.3, 6.3]], 5.9), binds: [
  // His left hand has the helmet by the crown, the fingers over the far side of it, till he draws the sword.
  { do: 'reach', limb: 'hero.L', frame: 'foe.Head', from: 3.12, to: 4.42, in: 0.16, out: 0.2, flat: true, keys: [[3.1, 0.12, 0.225, -0.01, -0.35, -0.94, 0], [5, 0.12, 0.225, -0.01, -0.35, -0.94, 0]] },
  { do: 'close', hand: 'hero.L', k: 0.5, from: 3.18, to: 4.42, in: 0.1, out: 0.16 },
] };
