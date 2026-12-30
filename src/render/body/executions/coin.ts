import { takes, type Cut } from './kit.ts';
/** Drawn and locked in `tools/assets/finishers.py`. */
export const coin: Cut = { takes: takes('coin', [[0, 0], [3.3, 3.3]], 2.6), coin: { from: 0.28, lands: 0.72, at: [-0.14, -2.5], high: 0.9 }, binds: [/* Through the neck, not before it. */ { do: 'shift', hand: 'hero.R', by: [-0.07, 0, -0.22], from: 1.6, to: 1.9, in: 0.22, out: 0.3 }] };
