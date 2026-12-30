import { takes, type Cut } from './kit.ts';
/** Drawn and locked in `tools/assets/finishers.py`. */
const t = takes('shears', [[0, 0], [3.35, 3.35]], 1.9);
export const shears: Cut = { takes: { ...t, foe2: { takes: [{ ...t.foe.takes[0], clip: 'finish/shears/foe2' }] } }, binds: [] };
