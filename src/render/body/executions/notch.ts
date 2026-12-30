import { takes, type Cut } from './kit.ts';
/** Drawn in Blender (`tools/blender/notch_hero.py`, `notch_foe.py`), acted by a motion model, and locked in `tools/assets/finishers.py`. The arrows are `fight/shaft.ts`. */
export const notch: Cut = { takes: takes('notch', [[0, 0], [4.8, 4.8]], 3.4), shaft: { loose: 0.36, turned: 0.44, nocked: [0.98, 1.22], take: 1.9, in: 2.26, driven: 2.76 }, binds: [{ do: 'close', hand: 'hero.L', from: 1.12, to: 2.44, in: 0.06, out: 0.1 }] };
