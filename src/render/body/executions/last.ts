import { takes, type Cut } from './kit.ts';
/** Drawn in Blender (`tools/blender/last_hero.py`, `last_foe.py`), acted by a motion model, and locked in `tools/assets/finishers.py`. */
export const last: Cut = { takes: takes('last', [[0, 0], [6.3, 6.3]], 5.9), binds: [] };
