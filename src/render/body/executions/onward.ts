import { takes, type Cut } from './kit.ts';
/** Drawn and locked in `tools/assets/finishers.py`. */
export const onward: Cut = { takes: takes('onward', [[0, 0], [2.95, 2.95]], 0.7), binds: [{ do: 'shift', hand: 'hero.R', by: [0.07, -0.26, -0.01], from: 1.14, to: 1.38, in: 0.2, out: 0.25 }] };
